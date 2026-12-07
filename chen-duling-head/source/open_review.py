"""Visible Blender rendering. Codex / GPT / model ID cannot be confirmed."""
import bpy
from pathlib import Path

root=Path(__file__).resolve().parents[1]
scene=bpy.context.scene
scene.camera=bpy.data.objects['CAMERA / front']
scene.render.filepath=str(root/'renders'/'front.png')
preview=bpy.data.images.load(str(root/'renders'/'front.png'),check_existing=True)
for window in bpy.context.window_manager.windows:
    area=max(window.screen.areas,key=lambda a:a.width*a.height)
    area.type='IMAGE_EDITOR'
    area.spaces.active.image=preview

def start_render():
    bpy.ops.render.render('INVOKE_DEFAULT',write_still=True)
    return None

bpy.app.timers.register(start_render,first_interval=1.0)
