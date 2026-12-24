from math import sin,cos,pi,exp,sqrt,atan2
import random
from mathutils import Vector
rng=random.Random(628)
fur='ab8871';light='cea781'; milk='fff0d7'; ink='30232b';mask='493533';nose='241e28';amber='e6a957';blue='334d67';denim='557895';red='c94d39'
parts={}
def v(p):return Vector((p[0],-p[2],p[1]))
def rgb(h):return tuple(((int(h[i:i+2],16)/255+.055)/1.055)**2.4 for i in (0,2,4))
def shade(c,k):return tuple(min(1,max(0,x*k)) for x in (rgb(c) if isinstance(c,str) else c))
def blend(a,b,t):
 t=min(1,max(0,t));return tuple(x+(y-x)*t for x,y in zip(rgb(a) if isinstance(a,str) else a,rgb(b) if isinstance(b,str) else b))
def part(name,origin=(0,0,0)):
 global vs,fs,cs
 vs,fs,cs=[],[],[];parts[name]=(origin,vs,fs,cs)
def put(p,c):
 vs.append(tuple(p));cs.append((*shade(c,1),1))
def grid(n,m,fn,loop=True):
 start=len(vs);width=n if loop else n+1
 for j in range(m+1):
  for i in range(width):
   p,c=fn(i/n,j/m)
   put(p,c)
   if j and (i or loop):
    a=start+j*width+i;b=start+j*width+(i-1)%width
    fs.append((b-width,a-width,a,b))
def sweep(points,r,c,n=8):
 points=[v(p) for p in points];frames=[]
 for j,p in enumerate(points):
  d=(points[min(j+1,len(points)-1)]-points[max(0,j-1)]).normalized()
  q=(d.orthogonal() if not j else q-d*q.dot(d)).normalized()
  frames.append((q,d.cross(q)))
 def ring(u,f):
  j=round(f*(len(points)-1));q,w=frames[j]
  return points[j]+(q*cos(2*pi*u)+w*sin(2*pi*u))*(r[j] if isinstance(r,list) else r),c
 grid(n,len(points)-1,ring)
def curve(a,b,c,r,col,n=12):
 def pt(t):return tuple((1-t)**2*x+2*t*(1-t)*y+t*t*z for x,y,z in zip(a,b,c))
 sweep([pt(i/n) for i in range(n+1)],[r*(.08+.92*sin(pi*i/n)**.54) for i in range(n+1)],col,6)
def oval(p,r,c,tilt=0,taper=0,n=22,m=14):
 def fn(u,f):
  a=2*pi*u;b=pi*(f-.5);y=sin(b)*r[1];x=sin(a)*cos(b)*r[0]*(1+taper*sin(b));z=cos(a)*cos(b)*r[2]
  return v(p)+v((x*cos(tilt)-y*sin(tilt),y*cos(tilt)+x*sin(tilt),z)),shade(c,.76+.33*f)
 grid(n,m,fn)
def lock(root,axis,side,normal,width,col):
 start=len(vs)
 for j in range(4):
  f=j/3;mid=root+axis*f+normal*(.018*sin(f*pi)-.005)
  for k in [-1,0,1]:
   put(mid+side*(k*width*(1-f**1.4))+normal*(.008*(1-abs(k))*(1-f)),shade(col,(.87+.21*f)*(1 if k else 1.07)))
  if j:
   a=start+j*3
   fs.extend([(a-3,a-2,a+1,a),(a-2,a-1,a+2,a+1)])
def head():
 part('Head',(0,1.84,.035))
 def face(u,f):
  a=u*2*pi;b=(f-.5)*pi;h=sin(b)
  x=sin(a)*cos(b)*(.972-.092*h+.089*exp(-((h+.26)**2)/.063))
  y=.784*h;z=.79*cos(a)*cos(b)*(1-.08*h)
  q=abs(x);front=max(0,cos(a))
  z+=front*(.161*exp(-((y+.216)/.191)**2-(x/.375)**2)+.074*exp(-((q-.49)/.304)**2-((y+.252)/.206)**2))
  edge=.011*sin(a*49+h*11)+.006*sin(103*a+h*35)
  base=blend(fur,light,.5+.45*h)
  base=blend(base,milk,(-y-.19+.097*q+edge)*33+.5)
  ring=((q-.497)/.433)**2+((y-.019+.305*(q-.4))/.231)**2
  brow=exp(-((q-.442)/.321)**2-((y-.21+.24*(q-.38))/.109)**2)
  base=blend(base,milk,brow*front*1.4)
  base=blend(base,blend(mask,'2c232b',.28+.66*exp(-((q-.42)/.24)**2)),(1+edge*6-ring)*8*front)
  base=blend(base,milk,exp(-((y+.26)/.205)**2-(x/.316)**2)*front*1.6)
  base=blend(base,'eb9976',.56*exp(-((q-.596)/.118)**2-((y+.23)/.058)**2)*front)
  return v((x,y,z)),shade(base,(.94+.072*sin(a*32+h*19)*sin(a*71+h*14))*(1-.25*max(0,h)))
 grid(160,84,face)
 for j in range(2100):
  u=rng.random();f=rng.uniform(.27,.78);p,col=face(u,f)
  if abs(p.x)<.205 and p.y<0:continue
  sign=1 if p.x>0 else -1
  normal=p.normalized();direction=v((sign*.87,-.48,-.24))
  direction=(direction-direction.dot(normal)*normal).normalized()
  side=direction.cross(normal).normalized()
  length=rng.uniform(.028,.093) if abs(p.x)<.825 else rng.uniform(.075,.167)
  lock(p,direction*length+normal*length*.25,side,normal,length*.19,shade(col,rng.uniform(.82,1.17)))
 for s in [-1,1]:
  for j in range(7):
   y=.056-j*.074;x=.85-.014*j
   curve((s*x,y,.36),(s*1.044,y-.065,.203),(s*(1.136-.038*j),y+.011-.018*j,.04),.077,milk if j>=3 else fur)
  for j in range(3):
   curve((s*.27,-.265-j*.049,.854),(s*.709,-.159-j*.091,.897),(s*(.91+.092*j),-.165-j*.128,.832),.0068,'8b624e')
   oval((s*(.174+j*.046),-.264-j%2*.042,.916-j*.016),(.011,.011,.009),'8d6958',n=9,m=6)
  curve((s*.197,.232,.737),(s*.38,.343,.691),(s*.587,.209,.601),.038,milk)
 oval((0,-.167,.957),(.122,.08,.071),nose,taper=.36,n=32)
 oval((-.032,-.133,1.014),(.038,.014,.012),'b9a0a0',.16)
 sweep([(0,-.201,.979),(0,-.298,.964)],.011,ink)
 for s in [-1,1]:curve((0,-.292,.963),(s*.068,-.375,.943),(s*.151,-.29,.931),.014,ink)
 part('Smile',(0,-.328,.941))
 oval((0,-.007,0),(.101,.078,.019),'632a32')
 oval((0,-.042,.013),(.067,.036,.012),'f5897a')
 for s,k in [(-1,'L'),(1,'R')]:
  part('Eye'+k,(s*.401,.005,.751))
  def eye(u,f):
   a=-2*pi*u;x=.171*cos(a)*f;y=.181*sin(a)*f+s*x*.19+.024*f*f
   z=.089*(1-f*f)-s*x*.357
   dx=x-.024;dy=y+.007;radius=sqrt((dx/.139)**2+(dy/.178)**2)
   c=blend('512633','eda54b',.34-4.1*dy)
   c=shade(c,1+.15*sin(atan2(dy,dx)*27))
   c=blend(c,'211724',(.655-radius)*32)
   c=blend(c,'30202a',(radius-.898)*14)
   c=blend(c,'fff2d5',(radius-1)*19)
   c=blend(c,ink,(f-.895+.33*y)*37)
   return v((x,y,z)),c
  grid(72,28,eye)
  for x,y,r in [(-.033,.073,.038),(.076,-.064,.017),(-.078,.015,.012)]:
   oval((x,y,.091-s*x*.357-.02),(r,r,.016),'fffef7',n=14,m=9)
  curve((-s*.16,-.01,.052),(s*.012,.302,.039),(s*.205,.094,-.078),.021,ink)
  part('Ear'+k,(s*.628,.436,-.048))
  def ear(u,f):
   a=-u*pi*2;x=cos(a)*(.256-.04*sin(a))*f;y=sin(a)*.356*f
   depth=.064+.124*exp(-((f-.74)/.235)**2)-.075*f**8
   c=blend('9e5451','f3aa8e',.47-y*2)
   c=blend(c,mask,(f-.47)*16);c=blend(c,milk,(f-.699)*21)
   c=blend(c,fur,(f-.88)*16)
   return v((s*.127+x+s*y*.36,.209+y,depth)),c
  grid(48,22,ear)
  oval((s*.127,.22,-.015),(.264,.358,.12),fur,-s*.39,-.16)
  for j in range(8):
   x=s*(.026+j*.024)
   curve((x,.029,.164),(x,.152,.203),(x+s*.031,.182+.083*sin(j*9),.143),.023,'f2cfaa')
def clothing():
 part('Torso')
 def bib(u,f):
  a=u*pi*2;w=.409+.307*sin(pi*f)**.86-.081*f
  y=f*1.31-.094
  w+=.017*sin(19*f+sin(a*5))*sin(pi*f)
  return v((w*sin(a),y,w*.849*cos(a))),blend(blue,denim,.33+.25*cos(a)+.12*sin(a*12+4*f))
 grid(64,32,bib)
 for s in [-1,1]:
  sweep([(s*.305,1.203,.127),(s*.416,1.091,.302),(s*.383,.899,.447),(s*.33,.735,.537)],[.115,.111,.096,.088],blue)
  oval((s*.333,.786,.568),(.075,.073,.038),'955525')
  oval((s*.333,.79,.596),(.058,.058,.022),amber)
  oval((s*.348,.817,.612),(.021,.012,.009),'fff4bc')
  for j in range(6):
   x=.31+j*.012;y=.85+j*.039
   sweep([(s*x,y,.555-j*.026),(s*(x+.006),y+.022,.541-j*.026)],.006,'e4bd89',5)
 oval((0,.493,.55),(.245,.191,.078),blue)
 for s in [-1,1]:
  curve((0,.381,.618),(s*.163,.398,.621),(s*.209,.579,.601),.009,'f8cd8a')
 sweep([(-.227,.571,.597),(0,.55,.636),(.227,.571,.597)],.016,denim)
 for j in range(9):
  x=(j-4)*.044
  sweep([(x,.532,.635-abs(x)*.12),(x+.025,.532,.635-abs(x)*.12)],.005,'ffdaa1',5)
 for k in range(3):
  sweep([(.555*sin(a),1.12+k*.082+.039*sin(2*a)-.112*cos(a),.516*cos(a)) for a in [2*pi*j/64 for j in range(65)]],.096,[red,'a43731','df5b43'][k],12)
 oval((-.473,1.053,.43),(.144,.145,.13),red)
 for j in range(2):
  curve((-.473,1.021,.39),(-.77,1.022-j*.22,.28),(-.99+j*.188,1.017-j*.39,.151),.117,red)
 for s,k in [(-1,'L'),(1,'R')]:
  part('Foot'+k,(s*.424,.237,.25))
  def cuff(u,f):
   a=u*2*pi;r=.24+.105*sin(pi*f)**.6+.017*sin(14*f+sin(3*a))
   if f>.68:r+=.037
   return v((r*sin(a)+s*.061*f,r*cos(a)+.088*sin(f*pi)-.097*f,.724*f)),blend(blue,denim,.52+.23*cos(a) if f<.68 else .97)
  grid(40,28,cuff)
  for z,r in [(.51,.368),(.657,.335)]:
   sweep([(s*.048+r*sin(a),r*cos(a)-.033,z) for a in [j*pi/24 for j in range(49)]],.018,blue)
  oval((.058*s,-.198,.745),(.254,.353,.236),mask,-s*.161,-.045)
  oval((.037*s,-.264,.961),(.128,.098,.025),'b97668')
  for j in [-1,0,1]:
   x=.079*s+j*.117
   oval((x,-.051-.042*abs(j),.865),(.088,.106,.09),'523934')
   oval((x,-.061-.042*abs(j),.946),(.051,.059,.018),'d78d77')
  part('Paw'+k)
  oval((0,0,-.036),(.156,.161,.155),mask)
  for j in [-1,0,1]:
   oval((j*.086,-.016,.09),(.059,.117,.081),'60463f',-.135)
   oval((j*.086,-.06,.164),(.023,.026,.008),'ac7866',n=10,m=6)
  oval((-s*.118,.084,.079),(.097,.073,.106),mask)

def costume():
 part('Hat',(0,.487,-.014))
 def crown(u,f):
  a=2*pi*u;r=.794*sqrt(1-f**3.15)*(1-.132*f)+.007*sin(a*8)*sin(pi*f)
  return v((r*sin(a),.072+.564*f,.939*r*cos(a))),blend('bc7333','ffce67',.25+.74*f+.051*cos(a*8))
 grid(80,25,crown)
 def brim(u,f):
  a=2*pi*u;y=.148-.198*f+.077*sin(3*a+.16)*f-.032*cos(a)*f+.031*sin(f*4)
  return v(((.712+.438*f)*sin(a),y,(.68+.388*f)*cos(a))),blend('be7438','f8bd52',.38+.55*f+.09*sin(a*4))
 grid(108,16,lambda u,f:brim(1-u,f))
 def xyz(p):return (p.x,p.z,-p.y)
 sweep([xyz(brim(j/108,1)[0]) for j in range(109)],.021,'b47532')
 for f in [.755,.92]:
  for j in range(68):
   sweep([xyz(brim((j+k)/68,f)[0]+v((0,.005,0))) for k in (0,.61)],.006,'ffdf93',5)
 for y,r,c in [(.158,.777,'7b4827'),(.209,.765,'995831'),(.242,.753,'e8a74c')]:
  sweep([(r*sin(a),y,r*.95*cos(a)) for a in [2*pi*j/72 for j in range(73)]],.034,c)
 oval((.173,.358,.667),(.221,.121,.047),'835633',.19)
 oval((.173,.358,.682),(.208,.109,.045),'fff0cb',.19)
 oval((.148,.358,.722),(.107,.055,.02),'438191',.18)
 oval((.275,.384,.718),(.04,.059,.022),'267582',.38)
 oval((.105,.37,.744),(.014,.014,.009),ink)
 curve((.131,.327,.742),(.19,.338,.745),(.207,.345,.742),.007,'b4ece2')
 sweep([(-.586,.128,.549),(-.501,.254,.606),(-.37,.476,.547)],.015,'634d25')
 for j in range(4):
  x=-.582+.046*j
  oval((x+(-1)**j*.067,.225+.068*j,.592),(.057,.134,.024),['79953d','a8bc45','516e2d','91ad38'][j],(-1)**j*.96)
  curve((x,.18+.069*j,.62),(x+.039*(-1)**j,.227+.068*j,.62),(x+.147*(-1)**j,.304+.068*j,.61),.006,'d8dc7d')
 part('Tail')
 def plume(u,t):
  a=2*pi*u;w=.146+.309*sin(t*pi*.936)**.83
  if t>.827:w*=sqrt(max(0,1-((t-.827)/.173)**2))
  w*=1+.024*sin(a*7+8*t)+.019*sin(a*14-12*t)
  d=t+.008*sin(4*a+t*13)+.004*cos(9*a)
  c=blend('c19874','453532',.5+sin(d*7.2*pi-1.9)*4)
  return v((-2.31*t,w*cos(a),-w*sin(a))),shade(c,.88+.145*cos(a))
 grid(44,110,plume)
 for j in range(1320):
  u=rng.random();t=rng.uniform(.018,.99)
  p,c=plume(u,t);normal=v((0,cos(u*pi*2),-sin(u*pi*2)))
  side=v((0,sin(u*pi*2),cos(u*pi*2)))
  length=rng.uniform(.057,.18)
  lock(p,-v((length,0,0))+normal*(length*.34)+side*rng.uniform(-.035,.035),side,normal,length*.21,shade(c,rng.uniform(.77,1.22)))
head()
clothing()
costume()
