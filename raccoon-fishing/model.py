import bpy, math, os, random
from math import sin,cos,pi,sqrt
from mathutils import Vector
bpy.ops.wm.read_factory_settings(use_empty=True)
root=os.path.dirname(os.path.abspath(__file__))
exec(compile(open(os.path.join(root,'sculpt.py'),encoding='utf8').read(),'sculpt.py','exec'))
data=parts
for name,(origin,vs,fs,cs) in data.items():
 mesh=bpy.data.meshes.new(name)
 mesh.from_pydata(vs,[],fs);mesh.update()
 att=mesh.color_attributes.new(name='Color',type='BYTE_COLOR',domain='POINT')
 for i,color in enumerate(cs):att.data[i].color=color
 mesh.color_attributes.active_color=att
 for poly in mesh.polygons:poly.use_smooth=True
 obj=bpy.data.objects.new(name,mesh);bpy.context.collection.objects.link(obj);obj.location=v(origin)
exec(compile(open(os.path.join(root,'motion.py'),encoding='utf8').read(),'motion.py','exec'))
prepare()
bpy.ops.export_scene.gltf(export_animation_mode='NLA_TRACKS',export_force_sampling=True,export_morph=True,filepath=os.path.join(os.path.dirname(os.path.abspath(__file__)),'app','fisher.glb'),export_format='GLB',export_vertex_color='ACTIVE',export_all_vertex_colors=True,export_materials='NONE',export_yup=True)


