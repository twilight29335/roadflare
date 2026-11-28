"""Builds labeled side-by-side comparison images (e.g. BEFORE | AFTER) from screenshots.

usage: python tools/screenshots/compare.py <out.png> <label1>=<image1> <label2>=<image2> [...]
example:
  python tools/screenshots/compare.py compare_garage.png BEFORE=before/panel_02_garage_customize.png AFTER=after/panel_02_garage_customize.png
needs: Pillow (`pip install pillow`)
"""
import sys

from PIL import Image, ImageDraw, ImageFont

TILE_W, TILE_H, BAR_H, GAP = 960, 540, 52, 16


def tile(path, label):
    image = Image.open(path).convert('RGB').resize((TILE_W, TILE_H))
    try:
        font = ImageFont.truetype('arialbd.ttf', 30)
    except OSError:
        font = ImageFont.load_default()
    out = Image.new('RGB', (TILE_W, TILE_H + BAR_H), (20, 22, 26))
    ImageDraw.Draw(out).text((18, 10), label, fill=(240, 240, 240), font=font)
    out.paste(image, (0, BAR_H))
    return out


def main():
    if len(sys.argv) < 3:
        sys.exit(__doc__)
    tiles = [tile(spec.split('=', 1)[1], spec.split('=', 1)[0]) for spec in sys.argv[2:]]
    width = sum(t.width for t in tiles) + GAP * (len(tiles) - 1)
    canvas = Image.new('RGB', (width, TILE_H + BAR_H), (255, 255, 255))
    x = 0
    for t in tiles:
        canvas.paste(t, (x, 0))
        x += t.width + GAP
    canvas.save(sys.argv[1])
    print('saved', sys.argv[1])


if __name__ == '__main__':
    main()
