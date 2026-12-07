"""Blender portrait study. Authored in Codex / GPT / model ID cannot be confirmed.

Manually shaped volume with frontal photo projection; this is not a scan,
multi-view reconstruction, animation-ready topology, or validated exact likeness.
"""
import bpy, math, random, json
from pathlib import Path
from mathutils import Vector

ROOT = Path(__file__).resolve().parents[1]
random.seed(71)
bpy.ops.object.select_all(action='SELECT')
bpy.ops.object.delete(use_global=False)
scene = bpy.context.scene
scene.render.engine = 'CYCLES'
scene.cycles.samples = 48
scene.cycles.use_denoising = True
scene.render.resolution_x = 1000
scene.render.resolution_y = 1200
scene.render.resolution_percentage = 100
scene.world.color = (0.14, 0.14, 0.14)
scene.view_settings.view_transform = 'AgX'

def material(name, color, roughness=.45):
    m = bpy.data.materials.new(name)
    m.diffuse_color = (*color, 1)
    m.use_nodes = True
    m.node_tree.nodes.clear()
    bs = m.node_tree.nodes.new('ShaderNodeBsdfPrincipled')
    bs.name = 'Principled BSDF'
    out = m.node_tree.nodes.new('ShaderNodeOutputMaterial')
    m.node_tree.links.new(bs.outputs[0], out.inputs['Surface'])
    bs.inputs['Base Color'].default_value = (*color, 1)
    bs.inputs['Roughness'].default_value = roughness
    return m

skin = material('Skin / warm neutral side and neck', (.54,.335,.245), .48)
skin.node_tree.nodes.get('Principled BSDF').inputs['Subsurface Weight'].default_value = .075
hair = material('Hair / dark chestnut', (.019,.010,.007), .34)
hair_light = material('Hair / scattered chestnut fibers', (.043,.026,.017), .37)
ear_inner = material('Ear / concha', (.32,.145,.105), .58)
stone = material('Plinth / warm graphite', (.047,.042,.037), .55)

face_mat = material('Face / reference projected color, sculpted depth', (.5,.3,.2))
nd = face_mat.node_tree.nodes
lk = face_mat.node_tree.links
bs = nd.get('Principled BSDF')
im = nd.new('ShaderNodeTexImage')
im.image = bpy.data.images.load(str(ROOT/'references'/'portrait.jpg'))
im.image.pack()
im.extension = 'EXTEND'
attr = nd.new('ShaderNodeAttribute'); attr.attribute_name = 'PhotoBlend'
mix = nd.new('ShaderNodeMixRGB'); mix.blend_type = 'MIX'
mix.inputs[1].default_value = (.54,.335,.245,1)
lk.new(attr.outputs['Fac'], mix.inputs[0]); lk.new(im.outputs['Color'], mix.inputs[2])
lk.new(mix.outputs[0],bs.inputs['Base Color'])
bs.inputs['Subsurface Weight'].default_value = .055
bs.inputs['Roughness'].default_value = .53
noise=nd.new('ShaderNodeTexNoise'); noise.inputs['Scale'].default_value=190
bump=nd.new('ShaderNodeBump'); bump.inputs['Strength'].default_value=.10; bump.inputs['Distance'].default_value=.002
lk.new(noise.outputs['Fac'],bump.inputs['Height']); lk.new(bump.outputs['Normal'],bs.inputs['Normal'])

def mesh(name, verts, faces, mat):
    me=bpy.data.meshes.new(name); me.from_pydata(verts, [], faces); me.update()
    ob=bpy.data.objects.new(name,me); scene.collection.objects.link(ob)
    ob.data.materials.append(mat)
    for p in me.polygons: p.use_smooth=True
    return ob

def ellipsoid(name, pos, scale, mat):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=64,ring_count=40,location=pos)
    ob=bpy.context.object; ob.name=name; ob.scale=scale; ob.data.materials.append(mat)
    for p in ob.data.polygons: p.use_smooth=True
    return ob

def curves(name, paths, radius, mat):
    cu=bpy.data.curves.new(name,'CURVE'); cu.dimensions='3D'
    cu.bevel_depth=radius; cu.bevel_resolution=2; cu.resolution_u=2
    for path in paths:
        sp=cu.splines.new('POLY'); sp.points.add(len(path)-1)
        for i,p in enumerate(path):
            sp.points[i].co=(*p,1)
            sp.points[i].radius=max(.06, math.sin(math.pi*(i+.4)/(len(path)+.3))**.28)
    ob=bpy.data.objects.new(name,cu); scene.collection.objects.link(ob); cu.materials.append(mat)
    return ob

def gauss(x,z,cx,cz,sx,sz): return math.exp(-((x-cx)/sx)**2-((z-cz)/sz)**2)
def interp(z, values):
    if z <= values[0][0]: return values[0][1]
    for index,((a,v),(b,w)) in enumerate(zip(values,values[1:])):
        if z <= b:
            t=(z-a)/(b-a)
            prev=values[max(0,index-1)]; nxt=values[min(len(values)-1,index+2)]
            m0=(w-prev[1])/(b-prev[0]); m1=(nxt[1]-v)/(nxt[0]-a)
            return (2*t**3-3*t*t+1)*v+(t**3-2*t*t+t)*(b-a)*m0+(-2*t**3+3*t*t)*w+(t**3-t*t)*(b-a)*m1
    return values[-1][1]

widths=[(-.025,.025),(.025,.15),(.12,.28),(.30,.41),(.50,.49),(.75,.555),(1.00,.61),(1.25,.66),(1.50,.655),(1.80,.61),(2.03,.51),(2.20,.32),(2.30,.02)]
depths=[(-.025,.045),(.025,.22),(.15,.36),(.40,.46),(.75,.52),(1.10,.55),(1.45,.555),(1.8,.57),(2.05,.46),(2.30,.02)]

def front_depth(x,z):
    d=0.
    d += .095*gauss(x,z,0,1.055,.085,.30)
    d += .20*gauss(x,z,-.016,.69,.080,.21)
    d += .185*gauss(x,z,-.016,.605,.091,.069)
    d += .070*(gauss(x,z,-.093,.565,.050,.053)+gauss(x,z,.092,.565,.05,.053))
    d -= .027*(gauss(x,z,-.069,.554,.022,.015)+gauss(x,z,.076,.558,.022,.015))
    d += .028*(gauss(x,z,-.275,1.17,.19,.066)+gauss(x,z,.270,1.17,.19,.066))
    d -= .024*(gauss(x,z,-.276,1.015,.165,.10)+gauss(x,z,.27,1.0,.16,.10))
    d += .042*(gauss(x,z,-.29,1.015,.114,.050)+gauss(x,z,.271,1.0,.114,.05))
    d += .025*(gauss(x,z,-.40,.79,.15,.18)+gauss(x,z,.40,.79,.15,.18))
    d += .043*gauss(x,z,0,.355,.205,.088)
    upper=.390+.018*math.exp(-((abs(x)-.065)/.037)**2)-.014*math.exp(-(x/.025)**2)
    d += .042*math.exp(-(x/.191)**6-((z-upper)/.022)**2)
    d += .050*gauss(x,z,0,.311,.161,.032)
    d -= .018*gauss(x,z,0,.351,.18,.007)
    d -= .018*gauss(x,z,0,.23,.16,.03)
    d += .035*gauss(x,z,0,.13,.17,.09)
    d += .012*(gauss(x,z,-.027,.45,.011,.065)+gauss(x,z,.027,.45,.011,.065))
    return d

verts=[]; weights=[]; uvcoords=[]; faces=[]
NZ=320; NT=384
for j in range(NZ+1):
    z=-.025+2.325*j/NZ
    w=interp(z,widths); dep=interp(z,depths)
    for i in range(NT):
        t=2*math.pi*i/NT; c=math.cos(t); x=w*math.sin(t)
        y= .06 - dep*(max(c,0)**.43) if c>=0 else .06-dep*c*1.16
        if c>0: y-=front_depth(x,z)*min(1,c*4)
        verts.append((x,y,z))
        weights.append(max(0,min(1,(c-.22)/.32)))
        uvcoords.append(((690+x*400)/1280,1-(905-z*400)/1920))
for j in range(NZ):
    for i in range(NT):
        n=(i+1)%NT; a=j*NT+i; b=j*NT+n
        faces.append((a,b,b+NT,a+NT))
head=mesh('HEAD / continuous high density sculpt surface',verts,faces,face_mat)
hair_projected=face_mat.copy(); hair_projected.name='Hair / reference color blended to chestnut'
next(n for n in hair_projected.node_tree.nodes if n.type=='MIX_RGB').inputs[1].default_value=(.019,.010,.007,1)
head.data.materials.append(hair_projected)
for p in head.data.polygons:
    center=sum((Vector(verts[i]) for i in p.vertices),Vector())/len(p.vertices)
    hairline=interp(center.x,[(-.7,1.0),(-.5,1.16),(-.2,1.40),(.0,1.58),(.2,1.76),(.4,1.54),(.7,1.06)])
    if center.z > hairline: p.material_index=1
uv=head.data.uv_layers.new(name='Frontal reference projection')
for p in head.data.polygons:
    for li in p.loop_indices: uv.data[li].uv=uvcoords[head.data.loops[li].vertex_index]
at=head.data.attributes.new('PhotoBlend','FLOAT','POINT')
at.data.foreach_set('value',weights)
head['method']='Manual surface shaping plus one frontal photograph; side depth estimated using profile reference.'
head['limitations']='Eyes and brows are projected appearance on a shaped surface; not rigged or independent anatomical eyeballs. No claimed exact reconstruction.'

verts=[]; faces=[]
for j in range(81):
    z=-.83+j*.98/80
    rx=interp(z,[(-.83,.55),(-.65,.43),(-.36,.29),(-.05,.27),(.15,.31)])
    ry=interp(z,[(-.83,.36),(-.4,.27),(.15,.30)])
    for i in range(128):
        t=2*math.pi*i/128
        verts.append((rx*math.sin(t),.20+ry*math.cos(t),z))
for j in range(80):
    for i in range(128): faces.append((j*128+i,j*128+(i+1)%128,(j+1)*128+(i+1)%128,(j+1)*128+i))
mesh('NECK / tapered transition',verts,faces,skin)

for s in [-1,1]:
    ellipsoid('EAR / pinna '+str(s),(s*.635,.028,.79),(.093,.115,.205),skin)
    ellipsoid('EAR / concha '+str(s),(s*.692,-.033,.82),(.038,.059,.119),ear_inner)
    paths=[]
    for k in range(1):
        paths.append([(s*(.68+.042*math.sin(t)),.016-.077*math.sin(t),.80+.18*math.cos(t)) for t in [i*2*math.pi/90 for i in range(91)]])
    curves('EAR / helix rim '+str(s),paths,.018,skin)
    curves('EAR / antihelix '+str(s),[[(s*.708,-.053+.024*math.sin(i/30*math.pi),.71+i*.20/30) for i in range(31)]],.012,skin)

def boundary(t):
    front=max(0,math.cos(t))
    return 1.90 - front*.50 - .34*math.sin(t)*front

def scalp(t,p,offset=0):
    return ((.70+offset)*math.sin(p)*math.sin(t),.072-(.64+offset)*math.sin(p)*math.cos(t),1.21+(1.15+offset)*math.cos(p))

v=[]; f=[]; HS=192; HR=70
for j in range(HR+1):
    for i in range(HS):
        t=2*math.pi*i/HS; p=.006+(boundary(t)-.006)*j/HR
        v.append(scalp(t,p))
for j in range(HR):
    for i in range(HS): f.append((j*HS+i,j*HS+(i+1)%HS,(j+1)*HS+(i+1)%HS,(j+1)*HS+i))
cap=mesh('HAIR / scalp volume',v,f,face_mat)
cap.hide_render=True
cap.hide_viewport=True
uv=cap.data.uv_layers.new(name='Reference hair projection')
for p in cap.data.polygons:
    for li in p.loop_indices:
        x,y,z=v[cap.data.loops[li].vertex_index]
        uv.data[li].uv=((690+x*400)/1280,1-(905-z*400)/1920)
at=cap.data.attributes.new('PhotoBlend','FLOAT','POINT')
at.data.foreach_set('value',[max(0,min(1,(-y-.04)/.23)) for x,y,z in v])
cap.data.materials.append(hair)
for p in cap.data.polygons:
    if sum(v[i][1] for i in p.vertices)/len(p.vertices) > -.12: p.material_index=1
paths=[]
for k in range(2200):
    t=random.uniform(math.pi*.46,math.pi*1.54); end=boundary(t)+random.uniform(-.015,.025)
    start=random.uniform(.025,.16)
    paths.append([scalp(t+.045*math.sin(math.pi*i/39),start+(end-start)*i/39,.005+random.random()*.003) for i in range(40)])
curves('HAIR / individually modeled scalp fibers',paths,.0009,hair_light)

def bezier(a,b,c,d,t): return tuple((1-t)**3*a[i]+3*(1-t)**2*t*b[i]+3*(1-t)*t*t*c[i]+t**3*d[i] for i in range(3))
paths=[]
for k in range(1000):
    q=k/999; r=random.uniform(-.012,.012)
    a=(.18+q*.15,-.385+q*.13,2.105+q*.11)
    b=(-.18-q*.1,-.67,2.05+q*.17)
    c=(-.56-q*.06,-.61,1.59+q*.19)
    d=(-.64-q*.055,-.21+q*.06,1.08+q*.24)
    paths.append([(x+r,y-.003,z+r) for x,y,z in [bezier(a,b,c,d,i/39) for i in range(40)]])
fringe=curves('HAIR / side swept fringe fibers',paths,.0015,hair)
fringe.hide_render=True
fringe.hide_viewport=True
paths=[]
for k in range(160):
    q=random.random()
    a=(-.61+q*.08,-.34,1.35+q*.18); b=(-.75,-.45,.93); c=(-.68,-.40,.30); d=(-.66+q*.07,-.26,-.13-q*.28)
    paths.append([bezier(a,b,c,d,i/49) for i in range(50)])
curves('HAIR / loose temple strands',paths,.0010,hair_light)
ellipsoid('HAIR / low tied rear volume',(-.12,.62,.48),(.36,.31,.46),hair)
paths=[]
for k in range(1200):
    t=random.uniform(0,math.tau); rr=random.uniform(.04,.23)
    a=(-.12+rr*math.cos(t),.62+rr*math.sin(t),.64)
    b=(-.15+rr*math.cos(t),.77+rr*math.sin(t),.28)
    c=(-.30+rr*math.cos(t),.65+rr*math.sin(t),-.36)
    d=(-.26+rr*.55*math.cos(t),.53+rr*.5*math.sin(t),-.76-random.random()*.07)
    paths.append([bezier(a,b,c,d,i/39) for i in range(40)])
curves('HAIR / ponytail fibers',paths,.0016,hair_light)

bpy.ops.mesh.primitive_cylinder_add(vertices=128,radius=.59,depth=.095,location=(0,.13,-.88))
base=bpy.context.object; base.name='DISPLAY / portrait base'; base.data.materials.append(stone)
be=base.modifiers.new('Soft machined edge','BEVEL'); be.width=.025; be.segments=3
base.modifiers.new('Weighted normals','WEIGHTED_NORMAL')

def aim(ob,point): ob.rotation_euler=(Vector(point)-ob.location).to_track_quat('-Z','Y').to_euler()
def area(name,pos,power,size,color):
    da=bpy.data.lights.new(name,'AREA'); da.energy=power; da.shape='DISK'; da.size=size; da.color=color
    ob=bpy.data.objects.new(name,da); scene.collection.objects.link(ob); ob.location=pos; aim(ob,(0,0,.9))
area('LIGHT / large key',(-3,-4,5),230,4,(1,.87,.75))
area('LIGHT / fill',(3,-2,2),140,3,(.78,.86,1))
area('LIGHT / hair rim',(1,3,4),300,2,(1,.86,.68))
bg=material('STUDIO / taupe backdrop',(.105,.092,.080),1)
bpy.ops.mesh.primitive_plane_add(size=200,location=(0,0,-.94)); bpy.context.object.name='STUDIO / floor'; bpy.context.object.data.materials.append(bg)
cameras=[]
for name,pos in [('front',(0,-8,1.0)),('three-quarter',(4.1,-7.0,1.25)),('profile',(8,-.30,1.1))]:
    da=bpy.data.cameras.new(name); ob=bpy.data.objects.new('CAMERA / '+name,da); scene.collection.objects.link(ob)
    ob.location=pos; aim(ob,(0,0,.78)); da.type='ORTHO'; da.ortho_scale=3.55; cameras.append(ob)
scene.camera=cameras[0]
for screen in bpy.data.screens:
    for ar in screen.areas:
        if ar.type=='VIEW_3D':
            ar.spaces.active.region_3d.view_perspective='CAMERA'
            ar.spaces.active.shading.type='MATERIAL'
scene['asset_status']='Portrait study: manually shaped mesh with photo-projected face; exact likeness not validated.'
bpy.ops.wm.save_as_mainfile(filepath=str(ROOT/'source'/'chen-duling-head.blend'))
for cam in cameras:
    scene.camera=cam
    scene.render.filepath=str(ROOT/'renders'/(cam.data.name+'.png'))
    bpy.ops.render.render(write_still=True)
scene.camera=cameras[0]
bpy.ops.wm.save_as_mainfile(filepath=str(ROOT/'source'/'chen-duling-head.blend'))
print('PORTRAIT_STUDY_RENDERED', flush=True)
