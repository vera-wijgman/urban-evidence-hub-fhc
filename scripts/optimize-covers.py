"""Encode display-sized covers; keep source images untouched for future students."""
from pathlib import Path
from PIL import Image, ImageOps

ROOT = Path(__file__).resolve().parents[1]
COVERS = {
    'home-responsive-neighbourhood.jpeg': 'responsive-neighbourhood.webp',
    'home-living-superblocks.png': 'living-superblocks.webp',
    'home-health-islands.png': 'health-islands.webp',
    'assets/healthy-cities.jpg': 'healthy-cities.webp',
}
destination = ROOT / 'assets' / 'covers'
destination.mkdir(exist_ok=True)
for source, name in COVERS.items():
    with Image.open(ROOT / source) as image:
        image = ImageOps.exif_transpose(image).convert('RGB')
        image.thumbnail((1400, 1000), Image.Resampling.LANCZOS)
        image.save(destination / name, 'WEBP', quality=82, method=6)
    print(f'{source}: {(ROOT / source).stat().st_size:,} -> {(destination / name).stat().st_size:,} bytes')
