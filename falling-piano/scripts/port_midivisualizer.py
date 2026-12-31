"""Import the pinned MIDIVisualizer shaders/assets without redesigning them.

Usage: python scripts/port_midivisualizer.py /path/to/reference-resources
The input contains the original shader and PNG files at its top level.
"""
import hashlib
import json
import re
import shutil
import sys
from pathlib import Path

REVISION = '1c942137679bc1846fd278d1e57ff91c71e94b72'
ROOT = Path(__file__).resolve().parents[1] / 'vendor' / 'midivisualizer'
SHADERS = ['notes', 'flashes', 'particles', 'particlesblur', 'screenquad']


def webgl(source):
    source = source.replace('#version 330', '#version 300 es\n'
        '// MIDIVisualizer / Simon Rodriguez, MIT. Mechanical GLSL ES port.\n'
        'precision highp float;\nprecision highp int;\nprecision highp sampler2D;\nprecision highp sampler2DArray;')
    # ES 3.00 needs separate varying declarations instead of interface blocks.
    def interface(match):
        direction, body, instance = match.groups()
        declarations = []
        for field in body.split(';'):
            tokens = field.split()
            if not tokens:
                continue
            qualifier = 'flat ' if tokens[0] == 'flat' else ''
            declarations.append(f'{qualifier}{direction} {tokens[-2]} io_{tokens[-1]};')
        return '\n'.join(declarations)
    source = re.sub(r'(in|out) INTERFACE\s*\{(.*?)\}\s*(In|Out)\s*;', interface, source, flags=re.S)
    source = re.sub(r'\b(?:In|Out)\.', 'io_', source)
    # Defaults are supplied by the host adapter, using State::reset verbatim.
    source = re.sub(r'(uniform\s+[^;=]+?)\s*=\s*[^;]+;', r'\1;', source)
    source = re.sub(r'(\d+\.\d+)f\b', r'\1', source)
    source = re.sub(r'float\[\]\((.*?)\)', lambda match: 'float[](' +
        re.sub(r'(?<![\w.])(\d+)(?![\w.])', r'\1.0', match[1]) + ')', source, flags=re.S)
    source = source.replace('mod(atlasSpeed * time, texRowCount*texColCount)',
                            'mod(atlasSpeed * time, float(texRowCount*texColCount))')
    source = source.replace('particlePos.xy / screenScaling, 0)', 'particlePos.xy / screenScaling, 0.0)')
    return source


def main():
    inputs = Path(sys.argv[1])
    upstream = ROOT / 'upstream'
    upstream.mkdir(parents=True, exist_ok=True)
    records = []
    for name in SHADERS:
        for extension in ['vert', 'frag']:
            filename = f'{name}.{extension}'
            original = inputs / filename
            shutil.copyfile(original, upstream / filename)
            (ROOT / filename).write_text(webgl(original.read_text()))
            records.append({'path': f'resources/shaders/{filename}', 'file': f'upstream/{filename}',
                            'sha256': hashlib.sha256(original.read_bytes()).hexdigest()})
    for filename in ['flash.png', 'particles.png', 'noise.png']:
        original = inputs / filename
        shutil.copyfile(original, ROOT / filename)
        records.append({'path': f'resources/{filename}', 'file': filename,
                        'sha256': hashlib.sha256(original.read_bytes()).hexdigest()})
    (ROOT / 'source.json').write_text(json.dumps({'repository': 'kosua20/MIDIVisualizer',
        'revision': REVISION, 'license': 'MIT', 'files': records}, indent=2) + '\n')


if __name__ == '__main__':
    main()
