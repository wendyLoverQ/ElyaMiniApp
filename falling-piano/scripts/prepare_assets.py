"""TRAE / GPT-6 / 模型 ID 无法确认: rebuild score events, samples and cover.

Run with Python containing mido and Pillow. The complete MSCZ / MIDI inputs
and published reference sheets are recorded in ATTRIBUTION.md. Only the three
resolved piano sources are rebuilt; Komm and Liangzhu replacements are pending.
No rendered song audio is produced: only individual instrument samples.
"""
from pathlib import Path
import json
import hashlib
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]


def prepare_samples():
    manifest = json.loads((ROOT / 'audio/samples.json').read_text())
    if not isinstance(manifest, dict) or manifest.get('version') != 2:
        raise RuntimeError('Build the full instrument with prepare_piano_bank.py --source <extracted-source>')
    for sample in manifest['samples']:
        assert (ROOT / sample['file']).is_file(), sample['file']
    print(f'Keeping the packaged {len(manifest["velocityLayers"])}-layer piano bank ({len(manifest["samples"])} samples)')


def prepare_cover():
    # Preserve the official logo layer and its actual website background.
    # https://www.ghibli.jp/css/cover.css defines #slide-ghibli as #109CEB.
    source = ROOT / 'covers' / 'ghibli-official.png'
    expected = '5a69cffae2f8c86497ff3b20c2718c1ed58f27e85b883098fb8e6ef1509e66fe'
    assert hashlib.sha256(source.read_bytes()).hexdigest() == expected
    with Image.open(source) as logo:
        foreground = logo.convert('RGBA')
        background = Image.new('RGBA', foreground.size, '#109CEB')
        Image.alpha_composite(background, foreground).convert('RGB').save(ROOT / 'preview.png')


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
