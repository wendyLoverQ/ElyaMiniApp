"""TRAE / GPT-6 / 模型 ID 无法确认: rebuild score events, samples and cover.

Run with Python containing mido and Pillow. The complete MSCZ / MIDI inputs
and published reference sheets are recorded in ATTRIBUTION.md. Only the three
resolved piano sources are rebuilt; Komm and Liangzhu replacements are pending.
No rendered song audio is produced: only individual instrument samples.
"""
from pathlib import Path
import json
from PIL import Image, ImageDraw, ImageFont, ImageOps

ROOT = Path(__file__).resolve().parents[1]


def prepare_samples():
    manifest = json.loads((ROOT / 'audio/samples.json').read_text())
    if not isinstance(manifest, dict) or manifest.get('version') != 2:
        raise RuntimeError('Build the full instrument with prepare_piano_bank.py --source <extracted-source>')
    for sample in manifest['samples']:
        assert (ROOT / sample['file']).is_file(), sample['file']
    print(f'Keeping the packaged {len(manifest["velocityLayers"])}-layer piano bank ({len(manifest["samples"])} samples)')


def prepare_cover():
    # Package icon: sourced Ghibli artwork with a readable product title.
    # Original poster credits and licences remain in covers/SOURCES.md.
    size = 1024
    with Image.open(ROOT / 'covers' / 'totoro.jpg') as source:
        # Totoro is the sole focal image; exclude the original poster headline.
        art = source.convert('RGB').crop((0, round(source.height*.34), source.width, source.height))
        image = ImageOps.fit(art, (size, size), method=Image.Resampling.LANCZOS).convert('RGBA')
    overlay = Image.new('RGBA', image.size)
    shade = ImageDraw.Draw(overlay)
    for y in range(660, size):
        opacity = round(248 * min(1, (y - 660) / 310) ** 1.2)
        shade.line((0, y, size, y), fill=(18, 33, 38, opacity))
    image = Image.alpha_composite(image, overlay)
    draw = ImageDraw.Draw(image)
    font_paths = [
        '/System/Library/Fonts/Supplemental/Songti.ttc',
        '/System/Library/Fonts/STHeiti Medium.ttc',
        '/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc',
    ]
    font_path = next((path for path in font_paths if Path(path).is_file()), None)
    if font_path is None:
        raise RuntimeError('A CJK font is required to render the app title')
    font = ImageFont.truetype(font_path, 84)
    draw.text((512, 862), '吉卜力钢琴室', anchor='mm', fill='#f4efe2', font=font)
    try:
        subtitle_font = ImageFont.truetype('/System/Library/Fonts/Supplemental/Avenir Next.ttc', 28)
    except OSError:
        subtitle_font = ImageFont.load_default(size=28)
    draw.text((512, 944), 'Ghibli Piano Room', anchor='mm', fill='#c3d1c9', font=subtitle_font)
    image.convert('RGB').save(ROOT / 'preview.png')


if __name__ == '__main__':
    import argparse
    parser = argparse.ArgumentParser()
    parser.add_argument('--ocean', type=Path, default=ROOT / 'sources' / 'ocean-aquaral.mid')
    parser.add_argument('--scores-only', action='store_true')
    args = parser.parse_args()
    from prepare_midi import prepare_ocean
    prepare_ocean(args.ocean)
    from prepare_crave import main as prepare_crave
    prepare_crave()
    from prepare_canghai import main as prepare_canghai
    prepare_canghai()
    if not args.scores_only:
        prepare_samples()
        prepare_cover()
