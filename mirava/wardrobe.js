// Codex / GPT-6 / 模型 ID 无法确认 — Compose the selected garment sheets in model coordinates before mesh deformation.
window.MiravaWardrobe=(()=>{
 const images={},W=724,H=2172
 function surface(w=W,h=H){
  const c=document.createElement('canvas')
  c.width=w;c.height=h
  return c.getContext('2d',{willReadFrequently:true})
 }
 const body=surface(),layer=surface(),mask=surface()
 let underwearMask
 const catalog={
  base:{sport:'运动背心',academy:'学院衬衫',rose:'针织衫',bikini:'比基尼',basic:'基础内衣'},
  bottom:{sport:'瑜伽裤',academy:'格纹百褶裙',rose:'牛仔短裤',basic:'基础内裤'},
  hose:{bare:'不穿',black:'薄黑丝',white:'白丝袜',skin:'肤色丝袜',smoke:'烟灰裤袜',thigh:'黑色过膝袜',knee:'白色及膝袜',mesh:'细网袜'},
  shoes:{sport:'运动鞋',academy:'乐福鞋',rose:'玛丽珍',bare:'赤脚'},
  face:{natural:'自然',rouge:'红唇',smile:'微笑'}
 }
 const sets={academy:['academy','academy','knee','academy'],sport:['sport','sport','bare','sport'],rose:['rose','rose','black','rose'],basic:['basic','basic','bare','bare']}
 const defaults={bottom:'sport',hose:'bare',shoes:'sport',face:'natural',density:45,stature:100,shoulders:100,waist:100,hips:100,legs:100}
 const sheets={
  academy:[[130,742,328,882,0.92],[744,1480,832,1415,0.78],[1958,2158,206,338,390,518]],
  sport:[[108,632,398,839,0.96],[636,1906,820,1978,0.96],[1908,2124,183,342,386,540]],
  rose:[[132,804,397,923,0.97],[814,1246,837,1240,0.88],[1838,2156,182,337,387,538]]
 }
 const faceCenters={rouge:[451,403],smile:[1335,411]}
 function face(id){
  if(id==='natural')return
  const [x,y]=faceCenters[id]
  const f=surface(224,215)
  f.drawImage(images.faces,x-297,y-196,594,627,0,0,224,215)
  f.globalCompositeOperation='destination-in'
  f.save();f.translate(112,104);f.scale(1,1.08)
  const blend=f.createRadialGradient(0,0,0,0,0,106)
  blend.addColorStop(0,'black');blend.addColorStop(.73,'black');blend.addColorStop(1,'transparent')
  f.fillStyle=blend;f.fillRect(-112,-110,224,225);f.restore()
  body.drawImage(f.canvas,247,119)
 }
 function flatten(channel){
  body.drawImage(layer.canvas,0,0)
  layer.globalCompositeOperation='source-in';layer.fillStyle=channel;layer.fillRect(0,0,W,H)
  mask.drawImage(layer.canvas,0,0)
  layer.globalCompositeOperation='source-over';layer.clearRect(0,0,W,H)
 }
 function cloth(id,slot){
  if(id==='bikini'){
   const cut=mask.getImageData(0,400,W,315),pixels=cut.data
   for(let i=0;i<pixels.length;i+=4){
    const cover=pixels[i]
    pixels[i]=39;pixels[i+1]=47;pixels[i+2]=77;pixels[i+3]=cover
   }
   layer.putImageData(cut,0,400)
   layer.globalCompositeOperation='source-atop'
   layer.globalAlpha=.38;layer.drawImage(images.model,0,0)
   layer.globalAlpha=1;layer.globalCompositeOperation='source-over'
   flatten('#f00')
   return
  }
  if(!sheets[id])return
  
  const anchors=slot===0?{
   sport:[[108,397,1.05],[340,590,.96],[480,710,.98],[632,819,1.01]],
   rose:[[132,395,.98],[370,585,.98],[510,704,1.04],[620,810,1.02],[804,951,1.04]],
   academy:[[130,320,.92],[235,405,.96],[477,617,.96],[575,710,1.01],[650,792,1.07],[742,884,1.11]]
  }[id]:{
   sport:[[636,818,.96],[740,927,.985],[910,1095,.96],[973,1160,.958],[1100,1250,.95],[1250,1410,.95],[1400,1540,.94],[1550,1670,.94],[1800,1880,.96],[1906,1987,.96]],
   academy:[[744,817,1.02],[810,875,1.055],[900,959,.99],[1010,1040,.91],[1210,1200,.843],[1480,1445,.81]],
   rose:[[814,823,.87],[960,954,.933],[1100,1100,.92],[1246,1240,.91]]
  }[id]
  for(let i=1;i<anchors.length;i++){
   const [sy,dy,a]=anchors[i-1], [ey,by,b]=anchors[i]
   for(let y=dy;y<by;y++){
    const k=(y-dy)/(by-dy),w=W*(a+(b-a)*k)
    layer.drawImage(images[id],0,sy+(ey-sy)*k,W,(ey-sy)/(by-dy),357-w/2,y,w,1)
   }
  }
  if(slot===1&&id==='sport'){
   body.clearRect(100,1050,510,260);body.clearRect(0,1310,W,646)
  }
  if(id==='academy'&&slot===0){
   layer.globalCompositeOperation='destination-out'
   layer.beginPath();layer.ellipse(357,305,68,84,0,0,Math.PI*2);layer.fill()
   layer.globalCompositeOperation='source-over'
  }
  if(!slot&&id==='sport'){
   body.drawImage(layer.canvas,0,0)
   const sample=layer.getImageData(0,390,W,435),p=sample.data
   for(let i=0;i<p.length;i+=4){
    const trim=p[i+1]>p[i]+22&&p[i+1]>p[i+2]+6
    p[i]=trim?0:255;p[i+1]=trim?255:0;p[i+2]=0
   }
   layer.putImageData(sample,0,390);mask.drawImage(layer.canvas,0,0);layer.clearRect(0,0,W,H)
  }else flatten(slot?'#00f':'#f00')
 }
 function shoes(id){
  if(id==='bare')return
  const [top,end,...feet]=sheets[id][2]
  const rise=id==='sport'?1970:id==='academy'?2003:1985
  for(let i=0;i<2;i++){
   const sx=feet[i*2],sw=feet[i*2+1]-sx
   const cx=i?460:254
   const width=id==='sport'?166:149
   body.clearRect(cx-88,2090,176,82)
   layer.drawImage(images[id],sx,top,sw,end-top,cx-width/2,rise,width,2171-rise)
  }
  flatten('#00f')
 }
 function hosiery(id,density){
  if(id==='bare')return
  const white=id==='white'||id==='knee', net=id==='mesh'
  const start=id==='thigh'?1320:id==='knee'?1570:978
  const color=white?'#fffafa':id==='skin'?'#ad6c46':id==='smoke'?'#504b55':'#130f19'
  layer.drawImage(body.canvas,0,0)
  layer.globalCompositeOperation='source-in'
  layer.fillStyle=color
  layer.globalAlpha=1
  layer.fillRect(0,start,W,H-start)
  layer.globalCompositeOperation='source-atop'
  layer.globalAlpha=net ? .93 : 1-density/100
  layer.drawImage(body.canvas,0,0)
  if(net){
   layer.globalAlpha=density/100;layer.strokeStyle=color;layer.lineWidth=1.7;layer.beginPath()
   for(let x=-1200;x<2000;x+=12)for(const dir of [1,-1]){
    layer.moveTo(x,start);layer.lineTo(x+dir*820,H)
   }
   layer.stroke()
  }
  layer.globalAlpha=1;layer.globalCompositeOperation='source-over'
  layer.clearRect(0,0,W,start)
  layer.save()
  if(start>1000){
   layer.globalCompositeOperation='source-atop';layer.fillStyle=color;layer.fillRect(0,start,W,30)
  }
  layer.restore()
  layer.globalCompositeOperation='destination-out'
  for(const x of [0,610])layer.fillRect(x,960,110,350)
  layer.fillRect(0,960,133,87);layer.fillRect(590,960,134,87)
  layer.globalCompositeOperation='source-over'
  flatten('#00f')
 }
 function underwear(){
  if(underwearMask){mask.putImageData(underwearMask,0,395);return}
  const data=body.getImageData(0,395,W,780),p=data.data
  for(let j=0;j<p.length;j+=4){
   const x=(j/4)%W,y=395+Math.floor(j/4/W),d=Math.abs(x-357)
   const top=y<713&&d<187,lower=y>955&&d<230
   const fabric=(top||lower)&&p[j+3]>128&&p[j]-p[j+1]>10&&p[j+1]-p[j+2]<17&&p[j]<199
   p[j]=fabric&&top?255:0;p[j+1]=0;p[j+2]=fabric&&lower?255:0;p[j+3]=255
  }
  underwearMask=data;mask.putImageData(data,0,395)
 }
 let loaded=false,last=''
 async function init(load){
  await Promise.all(['model','faces','sport','rose','academy'].map(async id=>{
   images[id]=await load('wardrobe/'+id+'.png')
   if(!images[id])throw Error('Mirava asset unavailable: '+id)
  }))
  loaded=true
 }
 function compose(L){
  if(!loaded)return
  const key=[L.face,L.base,L.bottom,L.hose,L.density,L.shoes].join('/')
  if(key===last)return
  body.clearRect(0,0,W,H);mask.clearRect(0,0,W,H)
  body.drawImage(images.model,0,0);face(L.face);underwear()
  hosiery(L.hose,L.density)
  cloth(L.base,0);cloth(L.bottom,1);shoes(L.shoes)
  last=key
  return [body.canvas,mask.canvas]
 }
 return {catalog,sets,defaults,init,compose}
})()
