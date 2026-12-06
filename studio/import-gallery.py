"""Import the owner's historical WebP package into the private preview source."""
import argparse
import json
from io import BytesIO
from pathlib import Path
import re
from tempfile import TemporaryDirectory
from zipfile import ZipFile

from PIL import Image


def import_package(archive, destination):
    with ZipFile(archive) as package, TemporaryDirectory(dir=destination.parent) as staging:
        staging = Path(staging)
        manifest = json.loads(package.read("gallery-manifest.json"))
        if manifest["schema_version"] != 1 or manifest["inventory_available"] is not False:
            raise ValueError("Expected a historical gallery package with no sale inventory.")

        records = []
        seen_ids = set()
        seen_paths = set()
        for item in manifest["items"]:
            item_id = item["id"]
            path = item["path"]
            category = item["category"]

            if not re.fullmatch(r"gallery-[0-9]{3}", item_id) or item_id in seen_ids:
                raise ValueError(f"Invalid or duplicate gallery record {item_id}.")
            if not re.fullmatch(r"[a-z0-9-]+", category) or not re.fullmatch(
                rf"photos/{category}/[a-z0-9-]+\.webp", path
            ) or path in seen_paths:
                raise ValueError(f"Invalid or duplicate gallery photo for {item_id}.")
            if item["availability"] != "not_available" or item["purchasable"] is not False:
                raise ValueError(f"{item_id} must be historical and unavailable.")
            seen_ids.add(item_id)
            seen_paths.add(path)

            photo = package.read(path)
            original = staging / path
            original.parent.mkdir(parents=True, exist_ok=True)
            variants = []
            with Image.open(BytesIO(photo)) as image:
                if image.format != "WEBP" or image.size != (item["width"], item["height"]):
                    raise ValueError(f"Unexpected format or dimensions for {item_id}.")
                image.load()
                original.write_bytes(photo)
                for width in (360, 720):
                    if image.width <= width:
                        continue
                    variant = original.with_name(f"{original.stem}-{width}w.webp")
                    height = round(image.height * width / image.width)
                    image.resize((width, height), Image.Resampling.LANCZOS).save(
                        variant, "WEBP", quality=82, method=6
                    )
                    variants.append({
                        "src": variant.relative_to(staging).as_posix(),
                        "width": width,
                    })

            # Copy only fields the gallery renders or uses for placement.
            record = {field: item[field] for field in (
                "id", "category", "title", "alt", "width", "height",
            )}
            record.update(
                src=path,
                variants=variants,
                displayDefault=item["display_default"],
                group=item.get("collection_group"),
            )
            records.append(record)

        (staging / "gallery.json").write_text(
            json.dumps(records, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
        )
        destination.mkdir(exist_ok=True, mode=0o700)
        for file in sorted((staging / "photos").rglob("*")):
            if file.is_file():
                target = destination / file.relative_to(staging)
                target.parent.mkdir(parents=True, exist_ok=True, mode=0o700)
                file.replace(target)
        (staging / "gallery.json").replace(destination / "gallery.json")
        return len(records)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("archive", type=Path, help="The owner's gallery ZIP")
    args = parser.parse_args()
    root = Path(__file__).resolve().parent
    count = import_package(args.archive, root / "private-gallery")
    print(f"Imported {count} historical photos into the private gallery.")
