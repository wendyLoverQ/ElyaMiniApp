import bpy, math, os, random
from math import sin,cos,pi,sqrt
from mathutils import Vector
bpy.ops.wm.read_factory_settings(use_empty=True)
random.seed(24)
data={}
fur='a68c77'; light='c4a681'; milk='f8ebd5'; ink='342932'; mask='483939'; nose='211e29'; amber='d79a51'; blue='345268'; denim='587b92'; red='ba493b'
def v(p):return Vector((p[0],-p[2],p[1]))
def rgb(h):
 return tuple(((int(h[i:i+2],16)/255+.055)/1.055)**2.4 for i in (0,2,4))+(1,)
def part(name,origin=(0,0,0)):
 global verts,faces,colors
 verts,faces,colors=[],[],[]
 data[name]=(origin,verts,faces,colors)
def grid(rows,h,loop=True):
 start=len(verts);n=len(rows[0])
 for j,row in enumerate(rows):
  for i,p in enumerate(row):
   shade=h(j,i) if callable(h) else h
   albedo=rgb(shade)
   if shade in (fur,light,mask,milk,denim,blue,red,'dca450','f0bf67'):
    f=j/(len(rows)-1)
    lightness=.74+.34*f+.024*cos(7*i+3*j)
    albedo=tuple(min(1,c*lightness) for c in albedo[:3])+(1,)
   verts.append(tuple(p));colors.append(albedo)
   if j and (i or loop):
    a=start+j*n+i;b=start+j*n+(i-1)%n
    faces.append((b-n,a-n,a,b))
def egg(p,r,h,tilt=0,n=24,m=14,taper=0):
 rows=[]
 for j in range(m+1):
  t=pi*(j/m-.5);row=[]
  for i in range(n):
   u=2*pi*i/n;x=cos(t)*sin(u)*r[0]*(1+taper*sin(t));y=sin(t)*r[1];z=cos(t)*cos(u)*r[2]
   row.append(v(p)+v((x*cos(tilt)-y*sin(tilt),x*sin(tilt)+y*cos(tilt),z)))
  rows.append(row)
 grid(rows,h)
def line(points,r,h,n=10):
 path=[v(p) for p in points];rows=[]
 for i,p in enumerate(path):
  d=(path[min(len(path)-1,i+1)]-path[max(0,i-1)]).normalized()
  if i==0:q=d.orthogonal().normalized()
  q=(q-d*d.dot(q)).normalized();w=d.cross(q)
  rows.append([p+(q*cos(2*pi*k/n)+w*sin(2*pi*k/n))*(r[i] if isinstance(r,list) else r) for k in range(n)])
 grid(rows,h)
def hoop(y,rx,rz,r,h,z=0):
 line([(rx*sin(i*pi/32),y,z+rz*cos(i*pi/32)) for i in range(65)],r,h)
part('Torso')
egg((0,.64,0),(.69,.79,.55),fur,taper=-.16)
egg((0,.41,.01),(.72,.59,.58),blue,taper=-.18)
egg((0,.72,.405),(.49,.46,.162),denim)
for s in [-1,1]:
 line([(s*.4,1.26,.11),(s*.43,1.17,.31),(s*.37,.91,.505),(s*.35,.8,.52)],.087,blue)
 egg((s*.36,.88,.586),(.07,.07,.035),amber)
 egg((s*.36,.88,.616),(.032,.032,.012),'ffe796')
egg((0,.57,.55),(.24,.18,.047),blue)
line([(-.21,.605,.58),(0,.54,.606),(.21,.605,.58)],.013,'ffcf83')
hoop(1.26,.59,.48,.136,red)
hoop(1.18,.56,.465,.064,'842f32')
egg((-.43,1.17,.428),(.155,.13,.125),red)
for i in range(2):egg((-.65-i*.05,1.04+i*.14,.31),(.32,.104,.085),red,.63-i*.8,taper=.5)
for j in range(9):
 x=(j-4)*.044
 line([(x,.521+abs(x)*.28,.602),(x+.021,.521+abs(x+.021)*.28,.602)],.0049,'f5c997',6)
part('Head',(0,1.91,0))
egg((0,0,0),(.969,.796,.81),fur,n=48,m=32,taper=-.11)
egg((0,-.245,.214),(.946,.495,.633),milk,n=40)
for s in [-1,1]:
 for j in range(3):
  egg((s*(.84-.052*j),-.105-.126*j,.09),(.115,.26,.182),milk if j else light,-s*(1.19-.13*j),taper=.62)
 egg((s*.476,-.031,.606),(.469,.279,.181),mask,-s*.32,n=32)
 egg((s*.421,.291,.679),(.167,.049,.036),milk,-s*.18)
 egg((s*.608,-.261,.689),(.121,.047,.028),'de947f',s*.08)
 for j in range(3):egg((s*(.572+j*.039),-.256,.716),(.008,.022,.009),'ffcab0',-.3,n=8,m=6)
 for j in range(3):egg((s*(.261+j*.053),-.32-(j%2)*.052,.85-.013*j),(.014,.014,.01),'be875d',n=8,m=6)
egg((0,-.264,.742),(.322,.216,.201),milk)
egg((0,-.199,.93),(.138,.086,.076),nose,taper=.32)
egg((-.03,-.169,.994),(.047,.016,.009),'a07c76')
line([(0,-.258,.947),(0,-.323,.943)],.012,mask)
for s in [-1,1]:
 line([(0,-.32,.944),(s*.052,-.354,.928),(s*.102,-.35,.923),(s*.14,-.315,.921)],[.012,.014,.014,.004],mask)
part('Smile',(0,-.351,.909))
egg((0,0,0),(.091,.076,.021),ink)
egg((0,-.028,.02),(.055,.035,.009),'ff9580')
for s,k in [(-1,'L'),(1,'R')]:
 part('Eye'+k,(s*.404,-.014,.803))
 egg((0,0,-.054),(.192,.223,.088),ink,-s*.12)
 egg((0,0,0),(.167,.202,.061),'fff6e2')
 egg((.022,0,.033),(.139,.194,.058),nose)
 egg((.026,-.038,.063),(.118,.145,.04),'853d23')
 egg((.03,-.093,.084),(.092,.076,.021),'e49749')
 egg((.03,.012,.092),(.087,.138,.033),nose)
 egg((-.02,.081,.12),(.046,.051,.022),'fffefa')
 egg((.072,-.057,.125),(.021,.021,.01),'fffeeb')
 part('Ear'+k,(s*.66,.436,-.04))
 egg((s*.117,.21,0),(.272,.376,.187),mask,-s*.5,taper=-.17)
 egg((s*.119,.224,.046),(.251,.342,.164),milk,-s*.5,taper=-.17)
 egg((s*.126,.223,.1),(.195,.27,.133),'72504a',-s*.5,taper=-.19)
 egg((s*.13,.215,.145),(.148,.191,.105),'d28e79',-s*.5,taper=-.19)
 part('Foot'+k,(s*.405,.234,.276))
 egg((0,.019,.26),(.343,.344,.447),blue)
 egg((0,.018,.518),(.35,.299,.211),denim)
 egg((0,-.184,.703),(.244,.344,.227),mask,-s*.13)
 egg((0,-.223,.915),(.126,.103,.029),'b5786e')
 for j in [-1,0,1]:egg((j*.113,-.074+.041*(1-abs(j)),.887),(.048,.054,.032),'db9483')
 part('Paw'+k)
 egg((0,0,0),(.167,.167,.182),mask)
 for j in [-1,0,1]:egg((j*.081,.017,.105),(.061,.12,.078),'5a4640',-.13)
 egg((-s*.111,.079,.081),(.093,.07,.102),mask)
part('Hat',(0,.483,0))
egg((0,.15,-.054),(.801,.462,.737),'dca450',n=48,taper=-.33)
hoop(.12,.802,.724,.065,'8b5333',-.025)
hoop(.153,.803,.724,.022,'f5d798',-.025)
rows=[]
for j in range(10):
 f=j/9
 rows.append([v(((.75+.378*f)*sin(u),.117-.18*f+.064*sin(3*u+.3)*f-.047*cos(u)*f,(.706+.377*f)*cos(u))) for u in [2*pi*i/64 for i in range(64)]])
grid(rows,'f0bf67')
line([(p.x,p.z,-p.y) for p in rows[-1]+rows[-1][:1]],.023,'b87739')
egg((.19,.29,.68),(.209,.11,.05),'fff2c8',.18)
egg((.164,.29,.727),(.102,.053,.025),'3c7894',.18)
egg((.289,.319,.721),(.038,.063,.021),'3c7894',.4)
egg((.113,.3,.748),(.012,.012,.008),ink)
for j in range(3):egg((-.53-j*.091,.233+.038*j,.60),(.067,.164,.048),['779333','a6bf46','527334'][j],.46+j*.36)
for j in range(68):
 def stitch(u):return (1.094*sin(u),.117-.167+.059*sin(3*u+.3)-.043*cos(u)+.006,1.046*cos(u))
 u=2*pi*j/68
 line([stitch(u),stitch(u+.053)],.007,'ffe2a1',6)
part('Tail')
for j in range(12):
 seg=[]
 for i in range(5):
  t=(j+i/4)/12;w=.152+.271*sin(pi*t)**.7
  if t>.83:w*=sqrt(max(.00001,1-((t-.83)/.17)**2))
  seg.append([v((-t*2.23,w*cos(u),-w*sin(u))) for u in [2*pi*k/32 for k in range(32)]])
 grid(seg,[fur,fur,mask,mask,light,light,mask,mask,light,light,mask,mask][j])
for name,(origin,vs,fs,cs) in data.items():
 mesh=bpy.data.meshes.new(name)
 mesh.from_pydata(vs,[],fs);mesh.update()
 att=mesh.color_attributes.new(name='Color',type='BYTE_COLOR',domain='POINT')
 for i,color in enumerate(cs):att.data[i].color=color
 mesh.color_attributes.active_color=att
 for poly in mesh.polygons:poly.use_smooth=True
 obj=bpy.data.objects.new(name,mesh);bpy.context.collection.objects.link(obj);obj.location=v(origin)
bpy.ops.export_scene.gltf(filepath=os.path.join(os.path.dirname(os.path.abspath(__file__)),'app','fisher.glb'),export_format='GLB',export_vertex_color='ACTIVE',export_all_vertex_colors=True,export_materials='NONE',export_yup=True)


