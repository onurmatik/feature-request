import re
from pathlib import Path
from tempfile import TemporaryDirectory

from django.contrib.staticfiles.storage import ManifestFilesMixin, StaticFilesStorage
from storages.backends.s3 import S3Storage


class AssetManifestMixin(ManifestFilesMixin):
    # The widget's shadow-root stylesheet is a JS dependency. Rewriting it also
    # changes the loader's hash when only its stylesheet changes.
    patterns = ManifestFilesMixin.patterns + (
        (
            "projects/embed-widget.js",
            (
                (
                    r'(?P<matched>new URL\("(?P<url>embed-loader\.css)", scriptUrl\))',
                    'new URL("%(url)s", scriptUrl)',
                ),
            ),
        ),
    )


class ManifestStaticFilesStorage(AssetManifestMixin, StaticFilesStorage):
    pass


def replace_static_file(path: Path, content: bytes):
    """Readers must see a complete old or new file, including during rollback."""
    path.parent.mkdir(parents=True, exist_ok=True)
    with TemporaryDirectory(dir=path.parent) as directory:
        staged = Path(directory) / path.name
        staged.write_bytes(content)
        staged.replace(path)


class PublicAssetStorage(S3Storage):
    def get_object_parameters(self, name):
        parameters = super().get_object_parameters(name).copy()
        # Unversioned embeds and the manifest must be revalidated.
        parameters["CacheControl"] = (
            "public, max-age=31536000, immutable"
            if re.search(r"\.[0-9a-f]{12}\.[^/]+$", name)
            else "no-cache"
        )
        return parameters


class S3ManifestStaticFilesStorage(AssetManifestMixin, PublicAssetStorage):
    def __init__(self, *args, local_manifest=None, **kwargs):
        self.local_manifest = Path(local_manifest) if local_manifest else None
        super().__init__(*args, **kwargs)

    def read_manifest(self):
        if self.local_manifest:
            try:
                return self.local_manifest.read_text(encoding="utf-8")
            except FileNotFoundError:
                pass
        return super().read_manifest()

    def save_manifest(self):
        super().save_manifest()
        if self.local_manifest:
            # Publish locally only after S3 succeeds. Workers starting during a
            # static-only release must see a complete old or new manifest.
            manifest = super().read_manifest()
            if manifest is None:
                raise FileNotFoundError(self.manifest_name)
            replace_static_file(self.local_manifest, manifest.encode("utf-8"))
