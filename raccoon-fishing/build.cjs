const path = require('node:path')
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
