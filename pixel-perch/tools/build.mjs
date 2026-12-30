import { build } from 'esbuild'
import { copyFile, cp, mkdir, readdir, readFile, writeFile } from 'node:fs/promises'
await build({ entryPoints: ['src/main.ts'], outfile: 'app.js', bundle: true, format: 'esm', target: 'chrome120', sourcemap: false, minify: true })
await copyFile('src/style.css', 'app.css')
await mkdir('dist', { recursive: true })
for (const file of ['manifest.json', 'index.html', 'app.js', 'app.css', 'preview.png', 'NOTICE.md']) await copyFile(file, `dist/${file}`)
await cp('assets', 'dist/assets', { recursive: true })
// TRAE / GPT-6 / 模型 ID 无法确认：两套外观只替换 currentColor，保留原版品牌渐变与彩色部分。
await mkdir('dist/assets/brands-light', { recursive: true })
for (const name of await readdir('assets/brands')) if (name.endsWith('.svg')) {
  const svg = await readFile(`assets/brands/${name}`, 'utf8')
  await writeFile(`dist/assets/brands/${name}`, svg.replaceAll('currentColor', '#ffffff'))
  await writeFile(`dist/assets/brands-light/${name}`, svg.replaceAll('currentColor', '#202430'))
}
