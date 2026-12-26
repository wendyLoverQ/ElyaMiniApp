import bpy, os
from mathutils import Vector
from math import radians
root=os.path.dirname(os.path.abspath(__file__))
exec(compile(open(os.path.join(root,'model.py'),encoding='utf8').read(),'model.py','exec'))
scene=bpy.context.scene
scene.render.engine='CYCLES';scene.cycles.samples=24;scene.cycles.use_denoising=True
scene.render.film_transparent=True
scene.render.resolution_x=960;scene.render.resolution_y=960;scene.render.resolution_percentage=100
scene.view_settings.view_transform='Standard'
mat=bpy.data.materials.new('paint');mat.use_nodes=True
tree=mat.node_tree;attr=tree.nodes.new('ShaderNodeVertexColor');attr.layer_name='Color'
tree.links.new(attr.outputs[0],tree.nodes.get('Principled BSDF').inputs[0])
for ob in list(scene.objects):
 ob.data.materials.append(mat)
 if ob.name.startswith(('Eye','Ear','Smile','Hat')):ob.parent=bpy.data.objects['Head']
 if ob.name=='Smile':ob.data.shape_keys.key_blocks['Delight'].value=.64
 if ob.name.startswith('Paw'):
  ob.location=v((-.22 if ob.name=='PawL' else .28,.86 if ob.name=='PawL' else 1.12,.79))
 if ob.name=='Tail':ob.hide_render=True
def limb(a,b,r,col):
 a,b=v(a),v(b)
 bpy.ops.mesh.primitive_cylinder_add(vertices=32,radius=r,depth=(a-b).length,location=(a+b)/2)
 ob=bpy.context.object;ob.rotation_euler=(b-a).to_track_quat('Z','Y').to_euler()
 material=bpy.data.materials.new('color');material.diffuse_color=(*rgb(col),1);ob.data.materials.append(material)
limb((-.81,.54,.79),(2.7,2.41,.79),.047,'bc7637')
limb((-.56,.98,.16),(-.22,.86,.79),.165,fur)
limb((.56,.98,.16),(.28,1.12,.79),.165,fur)
scene.world=bpy.data.worlds.new('ambient');scene.world.color=(.47,.53,.68)
bpy.ops.object.light_add(type='AREA',location=(-2,-4,6));key=bpy.context.object;key.data.energy=242;key.data.shape='DISK';key.data.size=4
key.rotation_euler=(Vector((0,0,1.6))-key.location).to_track_quat('-Z','Y').to_euler()
bpy.ops.object.camera_add(location=(-2.7,-9,3.25));cam=bpy.context.object;scene.camera=cam
cam.rotation_euler=(Vector((0,0,1.64))-cam.location).to_track_quat('-Z','Y').to_euler()
cam.data.type='ORTHO';cam.data.ortho_scale=3.65
scene.render.filepath=os.path.join(root,'app','preview.png')
bpy.ops.render.render(write_still=True)

