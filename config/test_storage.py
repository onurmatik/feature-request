import hashlib
import io
import json
import subprocess
import sys
from pathlib import Path
from tempfile import TemporaryDirectory
from textwrap import dedent
from unittest.mock import patch

from botocore.client import BaseClient
from django.conf import settings
from django.core.files.storage import FileSystemStorage
from django.core.management import call_command
from django.template.loader import render_to_string
from django.templatetags.static import static
from django.test import SimpleTestCase, override_settings

from .static_release import publish
from .storage import ManifestStaticFilesStorage, S3ManifestStaticFilesStorage


class StaticAssetVersioningTest(SimpleTestCase):
    def setUp(self):
        directory = TemporaryDirectory()
        self.addCleanup(directory.cleanup)
        self.root = Path(directory.name)
        self.source = self.root / "source"
        self.collected = self.root / "collected"
        self.source.mkdir()
        self.assets = self.source / "projects"
        self.assets.mkdir()
        project_assets = settings.BASE_DIR / "projects/static/projects"
        for name in (
            "app.js", "app.css", "favicon.svg", "embed-widget.js",
            "embed-loader.css", "embed-widget.css", "embed-panel.js",
        ):
            (self.assets / name).write_bytes((project_assets / name).read_bytes())
        self.override = override_settings(
            DEBUG=False,
            STATIC_URL="/static/",
            STATIC_ROOT=self.collected,
            STATICFILES_DIRS=[self.source],
            STATICFILES_FINDERS=["django.contrib.staticfiles.finders.FileSystemFinder"],
            STORAGES={"staticfiles": {"BACKEND": "config.storage.ManifestStaticFilesStorage"}},
        )
        self.override.enable()
        self.addCleanup(self.override.disable)

    def collect(self):
        call_command("collectstatic", interactive=False, verbosity=0, stdout=io.StringIO())
        return ManifestStaticFilesStorage()

    def publish_s3(self, *, prepare):
        options = {
            "bucket_name": "test-assets", "location": "static", "file_overwrite": True,
            "access_key": "test", "secret_key": "test", "region_name": "us-east-1",
            "local_manifest": self.root / "mirror.json",
        }
        backend = {"BACKEND": "config.storage.S3ManifestStaticFilesStorage", "OPTIONS": options}
        with override_settings(AWS_STORAGE_BUCKET_NAME="test-assets", STORAGES={"staticfiles": backend}):
            return publish(self.collected, prepare=prepare)

    def test_s3_release_uploads_only_deltas_and_activates_manifest_last(self):
        old = self.collect()
        objects = {
            "static/" + path.relative_to(self.collected).as_posix(): path.read_bytes()
            for path in self.collected.rglob("*") if path.is_file()
        }
        mirror = self.root / "mirror.json"
        mirror.write_bytes(objects["static/staticfiles.json"])
        previous = objects.copy()
        with (self.assets / "app.js").open("a") as asset:
            asset.write("\n// next release\n")
        # Deploys always build into a fresh directory, including within one second.
        self.collected = self.root / "next"
        with override_settings(STATIC_ROOT=self.collected):
            current = self.collect()
        versioned = "static/" + current.stored_name("projects/app.js")
        calls = []

        def s3(client, operation, params):
            self.assertEqual(params["Bucket"], "test-assets")
            if operation == "ListObjectsV2":
                self.assertEqual(params["Prefix"], "static/")
                calls.append("list")
                return {"IsTruncated": False, "Contents": [
                    {"Key": key, "ETag": '"' + hashlib.md5(data, usedforsecurity=False).hexdigest() + '"'}
                    for key, data in objects.items()
                ]}
            self.assertEqual(operation, "PutObject")
            key = params["Key"]
            calls.append(key)
            expected = "public, max-age=31536000, immutable" if key == versioned else "no-cache"
            self.assertEqual(params["CacheControl"], expected)
            objects[key] = params["Body"].read()
            return {}

        with patch.object(BaseClient, "_make_api_call", s3):
            self.assertEqual(self.publish_s3(prepare=True), 1)
            self.assertEqual(calls, ["list", versioned])
            self.assertEqual(objects, {**previous, versioned: (self.assets / "app.js").read_bytes()})
            self.assertEqual(mirror.read_bytes(), previous["static/staticfiles.json"])
            self.assertEqual(self.publish_s3(prepare=False), 2)
            self.assertEqual(calls[2:], ["list", "static/projects/app.js", "static/staticfiles.json"])
            self.assertIn("static/" + old.stored_name("projects/app.js"), objects)
            self.assertEqual(mirror.read_bytes(), objects["static/staticfiles.json"])
            self.assertEqual(mirror.read_bytes(), (self.collected / "staticfiles.json").read_bytes())
            calls.clear()
            # Different directory traversal order can reorder manifest keys.
            staged = self.collected / "staticfiles.json"
            staged.write_text(json.dumps(json.loads(staged.read_bytes()), sort_keys=True, indent=2))
            self.assertEqual(self.publish_s3(prepare=True), 0)
            self.assertEqual(self.publish_s3(prepare=False), 0)
            self.assertEqual(calls, ["list", "list"])
            self.assertEqual(mirror.read_bytes(), objects["static/staticfiles.json"])
            del objects[versioned]
            self.assertEqual(self.publish_s3(prepare=False), 1)
            self.assertEqual(calls[-2:], ["list", versioned])

    def test_failed_manifest_upload_preserves_active_local_copy(self):
        self.collect()
        mirror = self.root / "mirror.json"
        mirror.write_bytes(b"previous")

        def s3(client, operation, params):
            if operation == "ListObjectsV2":
                return {"IsTruncated": False}
            self.assertEqual(operation, "PutObject")
            if params["Key"] == "static/staticfiles.json":
                raise OSError("upload failed")
            return {}

        with patch.object(BaseClient, "_make_api_call", s3):
            with self.assertRaisesRegex(OSError, "upload failed"):
                self.publish_s3(prepare=False)
        self.assertEqual(mirror.read_bytes(), b"previous")

    def test_filesystem_activation_publishes_only_valid_builds_and_keeps_old_assets(self):
        build = self.collect()
        live = self.root / "live"
        with override_settings(STATIC_ROOT=live, AWS_STORAGE_BUCKET_NAME=""):
            publish(self.collected, prepare=True)
            self.assertFalse(live.exists())
            publish(self.collected, prepare=False)
            name = build.stored_name("projects/app.js")
            self.assertEqual((live / name).read_bytes(), (self.assets / "app.js").read_bytes())
            (self.collected / name).write_bytes(b"corrupt")
            with self.assertRaisesRegex(ValueError, "Invalid static build hash"):
                publish(self.collected, prepare=False)
            self.assertEqual((live / name).read_bytes(), (self.assets / "app.js").read_bytes())

    def test_templates_and_widget_dependencies_use_collected_hashes(self):
        storage = self.collect()
        html = render_to_string("projects/app.html", {"fr_bootstrap_json": "{}"})
        for name in ("app.js", "app.css", "favicon.svg", "embed-widget.js"):
            url = storage.url(f"projects/{name}")
            self.assertRegex(url, r"\.[0-9a-f]{12}\.")
            self.assertIn(url, html)
            self.assertTrue((self.collected / storage.stored_name(f"projects/{name}")).is_file())
        self.assertEqual(html.count(f'src="{static("projects/embed-widget.js")}"'), 1)
        loader = self.collected / storage.stored_name("projects/embed-widget.js")
        css_name = Path(storage.stored_name("projects/embed-loader.css")).name
        self.assertIn(f'new URL("{css_name}", scriptUrl)', loader.read_text())
        for template in ("embed_widget.html", "embed_verify.html"):
            embedded = render_to_string(f"projects/{template}")
            self.assertIn(storage.url("projects/embed-widget.css"), embedded)
        self.assertIn(
            storage.url("projects/embed-panel.js"),
            render_to_string("projects/embed_widget.html"),
        )

    def test_changed_content_gets_new_urls_and_old_assets_remain_available(self):
        first = self.collect()
        original_urls = {name: first.url(f"projects/{name}") for name in (
            "app.js", "app.css", "embed-widget.js", "embed-loader.css",
        )}
        with (self.assets / "app.js").open("a") as asset:
            asset.write("\n// next release\n")
        with (self.assets / "embed-loader.css").open("a") as asset:
            asset.write("\n.fr-widget { outline-offset: 1px; }\n")
        second = self.collect()
        for name in ("app.js", "embed-widget.js", "embed-loader.css"):
            self.assertNotEqual(original_urls[name], second.url(f"projects/{name}"))
            self.assertTrue((self.collected / first.stored_name(f"projects/{name}")).exists())
        self.assertEqual(original_urls["app.css"], second.url("projects/app.css"))
        third = self.collect()
        self.assertEqual(second.hashed_files, third.hashed_files)

    def test_s3_urls_use_the_same_manifest_and_distinguish_cache_policies(self):
        local = self.collect()
        s3 = S3ManifestStaticFilesStorage(
            manifest_storage=FileSystemStorage(location=self.collected),
            bucket_name="test-assets",
            custom_domain="assets.example.test",
            location="static",
            querystring_auth=False,
        )
        name = local.stored_name("projects/app.js")
        self.assertEqual(s3.url("projects/app.js"), f"https://assets.example.test/static/{name}")
        self.assertEqual(
            s3.get_object_parameters(f"static/{name}")["CacheControl"],
            "public, max-age=31536000, immutable",
        )
        for path in ("static/projects/embed-widget.js", "static/staticfiles.json"):
            self.assertEqual(s3.get_object_parameters(path)["CacheControl"], "no-cache")

    def test_s3_manifest_is_replaced_only_after_successful_publication(self):
        original = self.collect()
        remote = FileSystemStorage(location=self.collected)
        mirror = self.root / "local" / "test-assets.json"
        storage = S3ManifestStaticFilesStorage(
            manifest_storage=remote, local_manifest=mirror, bucket_name="test-assets",
        )
        # A missing mirror falls back to the previously published manifest.
        self.assertEqual(storage.hashed_files, original.hashed_files)
        storage.save_manifest()
        first = mirror.read_bytes()
        self.assertEqual(first, (self.collected / "staticfiles.json").read_bytes())

        storage.hashed_files["projects/app.js"] = "projects/app.123456789abc.js"
        with patch.object(remote, "_save", side_effect=OSError("upload failed")):
            with self.assertRaisesRegex(OSError, "upload failed"):
                storage.save_manifest()
        self.assertEqual(mirror.read_bytes(), first)
        storage.save_manifest()
        self.assertNotEqual(mirror.read_bytes(), first)
        self.assertEqual(mirror.read_bytes(), (self.collected / "staticfiles.json").read_bytes())

    def test_cold_homepage_uses_local_manifest_without_s3_clients_or_ai_sdks(self):
        original = self.collect()
        mirror = self.root / "test-assets.json"
        S3ManifestStaticFilesStorage(
            manifest_storage=FileSystemStorage(location=self.collected),
            local_manifest=mirror,
            bucket_name="test-assets",
        ).save_manifest()
        # Use a fresh interpreter so imports from other tests cannot mask startup work.
        probe = dedent("""
            import sys
            from unittest.mock import patch
            with patch("boto3.Session", side_effect=AssertionError("unexpected AWS session")):
                from featurerequest.wsgi import application
                from django.test import Client
                response = Client(HTTP_HOST="localhost").get("/", secure=True)
            assert response.status_code == 200
            assert "no-store" in response["Cache-Control"]
            assert "csrftoken" in response.cookies
            assert "openai" not in sys.modules and "mcp" not in sys.modules
            assert sys.argv[1].encode() in response.content
        """)
        url = "https://test-assets.s3.amazonaws.com/static/" + original.stored_name("projects/app.js")
        result = subprocess.run(
            [sys.executable, "-c", probe, url],
            cwd=settings.BASE_DIR,
            env={
                "PYTHONPATH": str(settings.BASE_DIR / "packages/django-embedded-mcp/src"),
                "PYTHON_DOTENV_DISABLED": "1",
                "DEBUG": "false",
                "STATIC_ROOT": str(self.root),
                "AWS_STORAGE_BUCKET_NAME": "test-assets",
                "DATABASE_URL": "sqlite:///:memory:",
            },
            capture_output=True, text=True, timeout=20,
        )
        self.assertEqual(result.returncode, 0, result.stderr)

    @override_settings(DEBUG=True)
    def test_development_does_not_require_collectstatic(self):
        self.assertEqual(static("projects/app.js"), "/static/projects/app.js")
