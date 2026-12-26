const path = require('node:path')
const fs = require('node:fs')
const bytes = fs.readFileSync(path.join(__dirname, 'app/fisher.glb'))
if (bytes.toString('ascii', 0, 4) !== 'glTF' || bytes.readUInt32LE(8) !== bytes.length) throw Error('Invalid fisher.glb')
const gltf = JSON.parse(bytes.toString('utf8',20,20+bytes.readUInt32LE(12)))
for (const name of ['Breathe','Cast','Strike','Haul','Proud','Puzzled','Miss']) {
  const clip=gltf.animations.find(a=>a.name===name)
  for (const part of ['Head','Torso']) {
    const track=clip?.channels.find(ch=>ch.target.path==='rotation' && gltf.nodes[ch.target.node].name===part)
    if(!track || gltf.accessors[clip.samplers[track.sampler].input].count<2) throw Error('Missing clip '+name+' / '+part)
  }
}
for(const [part,keys] of Object.entries({EyeL:['Blink','Squint'],EyeR:['Blink','Squint'],Smile:['Delight','Pout']})) {
  const mesh=gltf.meshes.find(m=>m.name===part)
  for(const key of keys)if(!mesh?.extras?.targetNames?.includes(key))throw Error('Missing morph '+part+' / '+key)
}
for(const part of ['PawL','PawR','Torso','FootL','FootR','Hat','EarL','EarR','Tail','Head']){
  const mesh=gltf.meshes.find(m=>m.name===part)
  if(!mesh?.primitives.length || mesh.primitives.some(p=>p.indices==null||p.attributes.COLOR_0==null))throw Error('Missing geometry '+part)
}
const modules = path.resolve(__dirname, '../../Elya/apps/desktop/node_modules')
const esbuild = require(path.join(modules, 'esbuild'))
esbuild.buildSync({
  absWorkingDir: __dirname,
  nodePaths: [modules],
  entryPoints: ['scene.js'],
  outfile: 'app/game.js',
  format: 'iife',
  bundle: true,
  minify: true,
  legalComments: 'eof',
  target: 'chrome120'
})
