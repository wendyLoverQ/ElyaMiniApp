"""Offline provenance and deterministic shader-port validation; no app/UI launch."""
import hashlib
import json
from pathlib import Path
from port_midivisualizer import REVISION, SHADERS, webgl

root = Path(__file__).resolve().parents[1]
vendor = root / 'vendor' / 'midivisualizer'
source = json.loads((vendor / 'source.json').read_text())
assert source['revision'] == REVISION
assert len(source['files']) == 13
for record in source['files']:
    path = vendor / record['file']
    assert hashlib.sha256(path.read_bytes()).hexdigest() == record['sha256'], path
for name in SHADERS:
    for extension in ['vert', 'frag']:
        filename = f'{name}.{extension}'
        assert (vendor / filename).read_text() == webgl((vendor / 'upstream' / filename).read_text()), filename
for name, width, height in [('flash',256,256),('particles',337,24),('noise',256,256)]:
    data = (vendor / f'{name}.png').read_bytes()
    assert data[:8] == b'\x89PNG\r\n\x1a\n'
    assert int.from_bytes(data[16:20],'big') == width
    assert int.from_bytes(data[20:24],'big') == height
assert 'MIT License' in (vendor / 'LICENSE').read_text()
print('PASS: 13 original source/asset hashes, five deterministic GLSL ports, atlas/data dimensions and MIT notice')

from port_zenith import REVISION as ZENITH_REVISION, shaders as zenith_shaders

zenith = root / 'vendor' / 'zenith'
source = json.loads((zenith / 'source.json').read_text())
assert source['revision'] == ZENITH_REVISION
assert len(source['files']) == 12
for record in source['files']:
    path = zenith / record['file']
    assert hashlib.sha256(path.read_bytes()).hexdigest() == record['sha256'], path
for name in ['note.png', 'noteEdge.png']:
    data = (zenith / name).read_bytes()
    assert data == (zenith / 'upstream/TexturedRender/Resources' / name).read_bytes()
    assert data[:8] == b'\x89PNG\r\n\x1a\n'
    assert int.from_bytes(data[16:20], 'big') == 12
    assert int.from_bytes(data[20:24], 'big') == 1
for extension, shader in zenith_shaders((zenith / 'upstream/TexturedRender/Render.cs').read_text()).items():
    assert (zenith / f'notes.{extension}').read_text() == shader
assert 'DON\'T BE A DICK PUBLIC LICENSE' in (zenith / 'LICENSE').read_text()
renderer = (root / 'src/note-renderer.js').read_text()
visuals = (root / 'src/visuals.js').read_text()
assert 'vendor/midivisualizer' not in renderer and 'midivisualizer-state' not in visuals
assert 'vendor/zenith' not in renderer and 'new Image' not in renderer
assert './src/shaders/neon.' in renderer and 'gl.ONE,gl.ONE_MINUS_SRC_ALPHA' in renderer
assert 'keyboardLayout' in visuals and 'keyColor' not in visuals
for extension in ['vert', 'frag']:
    shader = (root / f'src/shaders/neon.{extension}').read_text()
    assert shader.startswith('#version 300 es')
    assert 'sampler2D' not in shader
assert json.loads((root / 'manifest.json').read_text())['version'] == json.loads((root / 'package.json').read_text())['version']
print('PASS: archived Zenith hashes, textures, GLSL port and license; active procedural neon sources, premultiplied alpha and shared keyboard geometry')
