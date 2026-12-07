"""Inspect live geometry without modifying it. Codex / GPT / model ID cannot be confirmed."""
import bpy
head = bpy.data.objects['HEAD / continuous high density sculpt surface']
LIVE_RESULT = {
    'head': head.name,
    'vertices': len(head.data.vertices),
    'polygons': len(head.data.polygons),
    'active_object': bpy.context.view_layer.objects.active.name,
    'visible': head.visible_get(),
}
