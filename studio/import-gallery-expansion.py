"""Verify and import the combined historical gallery expansion into the owner preview."""
import argparse
import csv
from hashlib import sha256
from io import BytesIO
import json
from pathlib import Path
import re
from tempfile import TemporaryDirectory

from PIL import Image, ImageOps

ROOT = Path(__file__).resolve().parent
PHOTO_COUNT = 123
PHOTO_ID = re.compile(r"gallery-add-[0-9]{3}")


def verified_photos(source):
    manifest = json.loads((source / "gallery-expansion-manifest.json").read_text())
    if (manifest["schema_version"] != 1 or manifest["inventory_available"] is not False
            or manifest["photo_count"] != PHOTO_COUNT or len(manifest["items"]) != PHOTO_COUNT):
        raise ValueError("Expected the complete 123-photo historical expansion.")

    photos = {}
    paths = set()
    for item in manifest["items"]:
        key = item["id"]
        path = (source / item["path"]).resolve()
        if (not PHOTO_ID.fullmatch(key) or key in photos or path in paths
                or not path.is_relative_to(source / "photos")
                or item["availability"] != "not_available" or item["purchasable"] is not False):
            raise ValueError(f"Invalid historical photo record {key}.")
        data = path.read_bytes()
        if sha256(data).hexdigest() != item["sha256"]:
            raise ValueError(f"Original checksum mismatch for {key}.")
        with Image.open(BytesIO(data)) as image:
            if image.format not in {"JPEG", "WEBP"} or image.size != (item["width"], item["height"]):
                raise ValueError(f"Unexpected source format or dimensions for {key}.")
            image.verify()
        photos[key] = path
        paths.add(path)
    return photos


def optimize(path, folder, key):
    with Image.open(path) as source:
        image = ImageOps.exif_transpose(source).convert("RGB")
        # Preserve the color profile and omit EXIF, GPS and other source metadata.
        profile = source.info.get("icc_profile")
        image.thumbnail((1600, 1600), Image.Resampling.LANCZOS)
        folder.mkdir(parents=True, exist_ok=True)
        image.save(folder / f"{key}.webp", "WEBP", quality=88, method=6, icc_profile=profile)
        variants = []
        for width in (360, 720):
            if width >= image.width:
                continue
            height = round(image.height * width / image.width)
            filename = f"{key}-{width}w.webp"
            image.resize((width, height), Image.Resampling.LANCZOS).save(
                folder / filename, "WEBP", quality=83, method=6, icc_profile=profile
            )
            variants.append({"src": f"photos/{folder.name}/{filename}", "width": width})
        return {"width": image.width, "height": image.height, "variants": variants}


def import_expansion(source, destination):
    originals = verified_photos(source)
    with (ROOT / "content/gallery-expansion.tsv").open(encoding="utf-8", newline="") as file:
        review = {f"gallery-add-{row['id']}": row for row in csv.DictReader(file, delimiter="|")}
    if review.keys() != originals.keys():
        raise ValueError("The reviewed catalog must account for all 123 originals.")
    previous = json.loads((destination / "gallery.json").read_text())
    previous_ids = {record["id"] for record in previous if record["displayDefault"]}
    display_ids = {key for key, row in review.items() if not row["duplicate"]}
    records = []

    with TemporaryDirectory(dir=destination) as temporary:
        stage = Path(temporary)
        for key, row in review.items():
            if row["duplicate"]:
                if row["duplicate"] not in display_ids | previous_ids:
                    raise ValueError(f"No display copy is available for {key}.")
                continue
            category = row["category"]
            if not re.fullmatch(r"[a-z0-9-]+", category) or not row["title"] or not row["alt"]:
                raise ValueError(f"Missing gallery category or copy for {key}.")
            folder = stage / "photos" / category
            record = {
                "id": key, "src": f"photos/{category}/{key}.webp", "displayDefault": True,
                **{field: row[field] for field in ("title", "alt", "category", "design", "group", "collection") if row[field]},
                **optimize(originals[key], folder, key),
            }
            if row["position"]:
                record["position"] = int(row["position"])
            records.append(record)

        metadata = stage / "gallery-expansion.json"
        metadata.write_text(json.dumps(records, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
        for file in (stage / "photos").glob("*/*.webp"):
            target = destination / file.relative_to(stage)
            target.parent.mkdir(parents=True, exist_ok=True, mode=0o700)
            file.replace(target)
        metadata.replace(destination / metadata.name)
    return len(records)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source", type=Path, help="Private staging directory containing both extracted ZIP parts")
    count = import_expansion(parser.parse_args().source.resolve(), ROOT / "private-gallery")
    print(f"Verified {PHOTO_COUNT} originals and added {count} distinct preview photographs.")
