"""Live Blender main-thread editing. Codex / GPT / model ID cannot be confirmed.

Run inside a visible Blender session, after opening the portrait .blend.
Local JSON requests invoke source-directory edit scripts. No network listener.
Every command returns success or a full traceback; saving is explicit.
"""
import bpy
import json
import os
import runpy
import traceback
from pathlib import Path
from mathutils import Quaternion, Vector

SOURCE = Path(__file__).resolve().parent
ROOT = SOURCE.parent
SESSION = ROOT / 'live-session'
SESSION.mkdir(exist_ok=True)
QUEUE = SESSION / 'commands'
RESULTS = SESSION / 'results'
QUEUE.mkdir(exist_ok=True)
RESULTS.mkdir(exist_ok=True)
processed = set()

def write_json(path, value):
    pending = path.with_suffix('.tmp')
    pending.write_text(json.dumps(value, ensure_ascii=False, indent=2), encoding='utf-8')
    pending.replace(path)

def state():
    return {'pid': os.getpid(), 'file': bpy.data.filepath,
            'background': bpy.app.background, 'objects': len(bpy.data.objects),
            'windows': len(bpy.context.window_manager.windows),
            'viewports': sum(a.type == 'VIEW_3D' for w in bpy.context.window_manager.windows for a in w.screen.areas)}

def view_front():
    for window in bpy.context.window_manager.windows:
        area = max(window.screen.areas, key=lambda a: a.width * a.height)
        area.type = 'VIEW_3D'
        space = area.spaces.active
        space.shading.type = 'MATERIAL'
        space.overlay.show_floor = False
        space.region_3d.view_perspective = 'ORTHO'
        space.region_3d.view_location = Vector((0, 0, .8))
        space.region_3d.view_distance = 4.2
        space.region_3d.view_rotation = Quaternion((1, 0, 0), 1.5707963267948966)
        area.tag_redraw()
    bpy.ops.object.select_all(action='DESELECT')
    head = bpy.data.objects['HEAD / continuous high density sculpt surface']
    head.select_set(True)
    bpy.context.view_layer.objects.active = head

def poll():
    for request in sorted(QUEUE.glob('*.json')):
        if request.name in processed or (RESULTS/request.name).exists():
            continue
        processed.add(request.name)
        result = {'request': request.name, 'pid': os.getpid()}
        try:
            data = json.loads(request.read_text(encoding='utf-8-sig'))
            if data['operation'] == 'inspect':
                result['state'] = state()
            elif data['operation'] == 'front_view':
                view_front()
                result['state'] = state()
            elif data['operation'] == 'run_script':
                script = (SOURCE / data['script']).resolve()
                if not script.is_relative_to(SOURCE) or script.suffix != '.py':
                    raise ValueError('Edit scripts must be Python files inside this asset source directory')
                context = runpy.run_path(str(script), init_globals={'LIVE_ARGUMENTS': data.get('arguments', {})})
                result['details'] = context.get('LIVE_RESULT', {})
            elif data['operation'] == 'save':
                bpy.ops.wm.save_as_mainfile(filepath=str(SOURCE/'chen-duling-head.blend'))
            else:
                raise ValueError('Unknown live edit operation: '+str(data.get('operation')))
            bpy.context.view_layer.update()
            for window in bpy.context.window_manager.windows:
                for area in window.screen.areas:
                    area.tag_redraw()
            result['ok'] = True
        except Exception:
            result['ok'] = False
            result['error'] = traceback.format_exc()
            print(result['error'], flush=True)
        write_json(RESULTS/request.name, result)
    return .25

view_front()
write_json(SESSION/'ready.json', state())
bpy.app.timers.register(poll, first_interval=.25, persistent=True)
print('BLENDER_LIVE_EDIT_READY', json.dumps(state()), flush=True)
