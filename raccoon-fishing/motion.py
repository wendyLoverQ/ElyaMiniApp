import bpy
from mathutils import Euler, Vector
from mathutils.bvhtree import BVHTree
from math import sin,cos,pi,sqrt

def occlusion(mesh):
 tree=BVHTree.FromPolygons([p.co.copy() for p in mesh.vertices],[tuple(f.vertices) for f in mesh.polygons])
 colors=mesh.color_attributes['Color'].data
 rays=[]
 for j in range(12):
  h=(j+.5)/12
  rays.append(Vector((cos(j*2.39996)*sqrt(1-h*h),sin(j*2.39996)*sqrt(1-h*h),h)))
 samples=[(point.index,point.normal.copy(),point.co.copy()) for point in mesh.vertices]
 for index,n,co in samples:
  if n.length_squared<.5:continue
  rot=n.to_track_quat('Z','Y')
  src=co+n*.004
  shade=0.
  for ray in rays:
   distance=tree.ray_cast(src,rot@ray,.138)[3]
   if distance is not None:shade+=1-distance/.138
  rgba=colors[index].color
  colors[index].color=tuple(c*(1-.49*shade/12) for c in rgba[:3])+(1,)

def expressions():
 for side in ('L','R'):
  eye=bpy.data.objects['Eye'+side]
  eye.shape_key_add(name='Basis')
  blink=eye.shape_key_add(name='Blink')
  smile=eye.shape_key_add(name='Squint')
  for j,vertex in enumerate(eye.data.vertices):
   x,y,z=vertex.co
   r=min(1.,abs(x)/.18)
   blink.data[j].co=(x,y*.68-.033,-.049+.053*r*r+z*.045)
   smile.data[j].co=(x,y,-.018+.062*(1-r*r)+z*.37)
 mouth=bpy.data.objects['Smile']
 mouth.shape_key_add(name='Basis')
 open_mouth=mouth.shape_key_add(name='Delight')
 pout=mouth.shape_key_add(name='Pout')
 for j,vertex in enumerate(mouth.data.vertices):
  x,y,z=vertex.co
  open_mouth.data[j].co=(x*1.09,y-.006,z*1.26-.01)
  pout.data[j].co=(x*.77,y-.002,z*.3+.029*(1-(x/.105)**2))
  mouth.data.shape_keys.key_blocks['Basis'].data[j].co=(x,y,z*.11+.008*(x/.105)**2)
  vertex.co=mouth.data.shape_keys.key_blocks['Basis'].data[j].co

motions={
 'Breathe':[(0,0,0,0,0,0),(21,-1,.65,-1.6,1,1),(43,.1,0,0,.5,.2),(68,1,-.46,1.3,-1.5,-1),(84,0,0,0,0,0)],
 'Cast':[(0,0,0,0,0,0),(6,3,1,5,3,-2),(14,-14,4,-15,-7,6),(19,-8,1,-6,0,2),(26,11,-4,8,6,-5),(33,6,-1,4,8,-2),(43,-2,.5,-3,2,1),(54,0,0,0,0,0)],
 'Strike':[(0,0,0,0,0,0),(4,-2,2,-7,5,3),(11,11,-4,7,11,-6),(20,6,-1,3,7,-1),(30,9,-3,4,8,-3)],
 'Haul':[(0,8,-3,4,8,-3),(6,12,-6,7,5,-5),(13,-13,6,-13,-3,4),(20,-7,3,-6,6,0),(27,-14,5,-9,10,3),(36,-5,-2,-4,1,-2),(45,-4,0,-7,-14,0)],
 'Proud':[(0,-4,0,-7,-14,0),(8,-10,1,-12,-18,-8),(18,-3,-1,-5,-12,2),(28,-6,0,-8,-17,-3),(45,-4,0,-7,-14,0)],
 'Puzzled':[(0,-4,0,-7,-14,0),(10,1,-5,6,9,15),(19,-2,-6,1,6,18),(33,0,-4,3,10,13),(45,-4,0,-7,-14,0)],
 'Miss':[(0,9,-3,4,8,-3),(9,-9,3,-9,1,6),(22,9,-4,14,-5,-10),(40,7,-2,12,-4,-8),(57,2,0,4,2,-2),(66,0,0,0,0,0)]}

def choreograph():
 scene=bpy.context.scene
 scene.render.fps=30
 scene.frame_start=0;scene.frame_end=84
 for name in ['Torso','Head']:
  obj=bpy.data.objects[name]
  obj.rotation_mode='QUATERNION'
  ad=obj.animation_data_create()
  for title,keys in motions.items():
   for frame,pitch,roll,hx,hy,hz in keys:
    x,y,z=(pitch,0,roll) if name=='Torso' else (hx,hy,hz)
    q=Euler(tuple(a*pi/180 for a in (x,y,z)),'XYZ').to_quaternion()
    obj.rotation_quaternion=(q.w,q.x,-q.z,q.y)
    obj.keyframe_insert(data_path='rotation_quaternion',frame=frame)
   action=ad.action
   action.name=name+'_'+title
   track=ad.nla_tracks.new();track.name=title
   strip=track.strips.new(title,0,action)
   strip.extrapolation='NOTHING'
   ad.action=None
   track.mute=True
  obj.rotation_quaternion=(1,0,0,0)
 scene.frame_set(0)

def prepare():
 for obj in bpy.context.scene.objects:
  if obj.type=='MESH' and obj.name not in ('EyeL','EyeR','Smile'):occlusion(obj.data)
 expressions()
 choreograph()
