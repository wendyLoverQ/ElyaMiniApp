"""Bundle the audited Zenith Textured source and mechanically port its shaders."""
import hashlib
import json
import re
import shutil
import sys
from pathlib import Path

REVISION = '36f8ba3c06a6b26b9616f31a6d973d0d676e2747'
REPOSITORY = 'https://github.com/arduano/Zenith-MIDI'
FILES = ['LICENSE', 'TexturedRender/Render.cs', 'TexturedRender/Pack.cs',
         'TexturedRender/Settings.cs', 'TexturedRender/SettingsCtrl.xaml.cs',
         'TexturedRender/SettingsCtrl.xaml', 'TexturedRender/README.md',
         'TexturedRender/Resources/pack.json', 'TexturedRender/Resources/note.png',
         'TexturedRender/Resources/noteEdge.png']


def shaders(source):
    result = {}
    for extension, field in [('vert', 'quadShaderVert'), ('frag', 'quadShaderFrag')]:
        match = re.search(r'string ' + field + r' = @"(.*?)";', source, re.S)
        assert match, field
        shader = match.group(1).replace('#version 330 core', '#version 300 es\nprecision highp float;\nprecision highp int;')
        shader = shader.replace('texture2D(', 'texture(')
        shader = re.sub(r'(\d+\.\d+)f\b', r'\1', shader)
        for axis in ['x', 'y']:
            shader = shader.replace(f'in_position.{axis} * 2 - 1', f'in_position.{axis} * 2.0 - 1.0')
        result[extension] = shader
    return result


def bundle(reference):
    root = Path(__file__).resolve().parents[1] / 'vendor' / 'zenith'
    records = []
    for name in [*FILES, 'BMEngine/NoteColorPalettePick.xaml.cs', 'BMEngine/NoteColorPalettePick.xaml']:
        src = reference / (Path(name).name if name.startswith('BMEngine/') else name)
        target = root / 'upstream' / name
        target.parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(src, target)
        records.append(dict(file=str(target.relative_to(root)), upstream=name,
                            sha256=hashlib.sha256(src.read_bytes()).hexdigest()))
    for name in ['note.png', 'noteEdge.png']:
        shutil.copyfile(reference / 'TexturedRender/Resources' / name, root / name)
    shutil.copyfile(reference / 'LICENSE', root / 'LICENSE')
    for extension, shader in shaders((reference / 'TexturedRender/Render.cs').read_text()).items():
        (root / f'notes.{extension}').write_text(shader)
    (root / 'source.json').write_text(json.dumps(dict(repository=REPOSITORY, revision=REVISION,
        license='DBAD 1.1', files=records), indent=2) + '\n')
    print(f'Bundled {len(records)} unchanged Zenith source/asset files and two GLSL ES shaders')


if __name__ == '__main__':
    bundle(Path(sys.argv[1]))
