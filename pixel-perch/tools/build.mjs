import { build } from 'esbuild'
import { copyFile, mkdir } from 'node:fs/promises'
await build({ entryPoints: ['src/main.ts'], outfile: 'app.js', bundle: true, format: 'esm', target: 'chrome120', sourcemap: false, minify: true })
await copyFile('src/style.css', 'app.css')
await mkdir('dist', { recursive: true })
for (const file of ['manifest.json', 'index.html', 'app.js', 'app.css', 'preview.png', 'NOTICE.md']) await copyFile(file, `dist/${file}`)
