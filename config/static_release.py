"""Publish a filesystem collectstatic build without running Django against S3."""

import argparse
import hashlib
import json
import os
from pathlib import Path

from django.conf import settings
from django.core.files.base import ContentFile
from django.utils._os import safe_join
from dotenv import dotenv_values

from .storage import ManifestStaticFilesStorage, PublicAssetStorage, replace_static_file


def inventory(storage: PublicAssetStorage) -> dict[str, str]:
    prefix = storage.location.rstrip("/") + "/"
    pages = storage.connection.meta.client.get_paginator("list_objects_v2").paginate(
        Bucket=storage.bucket_name, Prefix=prefix,
    )
    return {
        obj["Key"][len(prefix):]: obj["ETag"].strip('"')
        for page in pages
        for obj in page.get("Contents", ())
    }


def validated_build(root: Path) -> ManifestStaticFilesStorage:
    build = ManifestStaticFilesStorage(location=root)
    if not build.hashed_files:
        raise ValueError("Missing or empty static build manifest")
    for original, hashed in build.hashed_files.items():
        if not build.exists(original):
            raise FileNotFoundError(original)
        with build.open(hashed) as content:
            if build.hashed_name(original, content) != hashed:
                raise ValueError(f"Invalid static build hash: {hashed}")
    return build


def content_etag(content: bytes) -> str:
    return hashlib.md5(content, usedforsecurity=False).hexdigest()


def manifest_is_current(mirror: Path, etag: str | None, staged: bytes) -> bool:
    # Finder order can change the serialized JSON even when every URL is identical.
    try:
        active = mirror.read_bytes()
        return content_etag(active) == etag and json.loads(active) == json.loads(staged)
    except (FileNotFoundError, ValueError):
        return False


def publish(root: Path, *, prepare: bool) -> int:
    build = validated_build(root)

    storage = None
    if settings.AWS_STORAGE_BUCKET_NAME:
        options = settings.STORAGES["staticfiles"]["OPTIONS"].copy()
        mirror = options.pop("local_manifest")
        storage = PublicAssetStorage(**options)
        remote = inventory(storage)
    elif prepare:
        return 0

    writes = 0

    def upload(name: str, content: bytes, *, immutable=False):
        nonlocal writes
        if storage is None:
            replace_static_file(Path(safe_join(settings.STATIC_ROOT, name)), content)
            return
        if name in remote:
            if remote[name] == content_etag(content):
                return
            if immutable:
                # Multipart and encrypted objects can have opaque ETags.
                with storage.open(name) as existing:
                    if existing.read() == content:
                        return
                raise ValueError(f"Existing immutable asset has different content: {name}")
        storage.save(name, ContentFile(content))
        writes += 1

    # Recheck on activation to cover missing objects or a changed deployment bucket.
    for hashed in build.hashed_files.values():
        upload(hashed, Path(build.path(hashed)).read_bytes(), immutable=True)
    if prepare:
        return writes

    for original in build.hashed_files:
        upload(original, Path(build.path(original)).read_bytes())
    manifest = Path(build.path(build.manifest_name)).read_bytes()
    if storage is not None and manifest_is_current(mirror, remote.get(build.manifest_name), manifest):
        return writes
    upload(build.manifest_name, manifest)
    if storage is not None:
        replace_static_file(mirror, manifest)
    return writes


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("root", type=Path)
    parser.add_argument("--prepare", type=Path, metavar="CURRENT_ENV")
    args = parser.parse_args()
    if args.prepare:
        # Never point candidate code at the live database before migrations.
        for key, value in dotenv_values(args.prepare).items():
            if key.startswith("AWS_") and value is not None:
                os.environ.setdefault(key, value)
    os.environ.setdefault("DJANGO_SETTINGS_MODULE", "config.settings")
    count = publish(args.root, prepare=args.prepare is not None)
    print(f"Static publication: {count} S3 writes")


if __name__ == "__main__":
    main()
