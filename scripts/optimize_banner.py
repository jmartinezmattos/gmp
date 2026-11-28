"""Generate delivery variants from the original banner, preserving its source file."""

from pathlib import Path

from PIL import Image


def main():
    directory = Path(__file__).resolve().parents[1] / "frontend/public/images"
    with Image.open(directory / "rambla.png") as original:
        for width in (768, 1280, 1672):
            height = round(original.height * width / original.width)
            variant = original.resize((width, height), Image.Resampling.LANCZOS)
            path = directory / f"rambla-{width}.webp"
            variant.save(path, "WEBP", quality=84, method=6)
            print(f"{path.name}: {path.stat().st_size:,} bytes")


if __name__ == "__main__":
    main()
