"""TRAE / GPT-6 / 模型 ID 无法确认: rebuild score events, samples and cover.

Run with Python containing mido and Pillow. The complete MSCZ / MIDI inputs
and published reference sheets are recorded in ATTRIBUTION.md. Only the three
resolved piano sources are rebuilt; Komm and Liangzhu replacements are pending.
No rendered song audio is produced: only individual instrument samples.
"""
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
import json
import urllib.request
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[1]


def prepare_samples():
    directory = ROOT / 'audio'
    directory.mkdir(exist_ok=True)
    samples = []
    for pitch in range(21, 109, 3):
        name = ['C', 'Cs', 'D', 'Ds', 'E', 'F', 'Fs', 'G', 'Gs', 'A', 'As', 'B'][pitch % 12] + str(pitch // 12 - 1)
        samples.append(dict(pitch=pitch, file=f'audio/{name}.mp3'))

    def download(sample):
        path = ROOT / sample['file']
        if not path.exists():
            url = 'https://tonejs.github.io/audio/salamander/' + path.name
            with urllib.request.urlopen(url, timeout=40) as response:
                data = response.read()
            assert len(data) > 1000
            path.write_bytes(data)

    with ThreadPoolExecutor(max_workers=6) as pool:
        list(pool.map(download, samples))
    (directory / 'samples.json').write_text(json.dumps(samples, indent=2) + '\n')
    print(f'{len(samples)} packaged Yamaha C5 sample notes')


def prepare_cover():
    # TRAE / GPT-6 / 模型 ID 无法确认: original native library cover artwork.
    size = 1024
    image = Image.new('RGB', (size, size), '#141621')
    draw = ImageDraw.Draw(image)
    for y in range(size):
        t = y / size
        draw.line((0, y, size, y), fill=(int(18 + 12*t), int(21 + 8*t), int(32 + 18*t)))
    mint = '#8ee0cb'
    lilac = '#c9b3fa'
    for index, (x, y, height, color) in enumerate([(146, 178, 124, mint), (232, 305, 158, mint), (318, 222, 100, mint), (576, 160, 190, lilac), (662, 305, 120, lilac), (748, 210, 164, lilac), (834, 370, 142, lilac)]):
        draw.rounded_rectangle((x, y, x+58, y+height), radius=16, fill=color)
    draw.line((84, 586, 940, 586), fill=mint, width=4)
    for i in range(10):
        x = 85 + i*86
        draw.rounded_rectangle((x, 602, x+80, 868), radius=9, fill='#f1ede5')
        draw.rounded_rectangle((x+4, 846, x+76, 864), radius=5, fill='#cfcbc8')
    for i in [0, 1, 3, 4, 5, 7, 8]:
        x = 144 + i*86
        draw.rounded_rectangle((x, 600, x+49, 758), radius=7, fill='#141721')
        draw.line((x+8, 610, x+40, 610), fill='#4b4e5d', width=3)
    try:
        font = ImageFont.truetype('/System/Library/Fonts/Supplemental/Avenir Next.ttc', 36)
    except OSError:
        font = ImageFont.load_default(size=36)
    draw.text((84, 74), 'F A L L I N G   P I A N O', fill='#ece7dd', font=font)
    image.save(ROOT / 'preview.png')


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
