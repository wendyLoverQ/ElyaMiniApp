import Ajv2020 from 'ajv/dist/2020.js'
import { readFile, access } from 'node:fs/promises'
import assert from 'node:assert/strict'
const manifest = JSON.parse(await readFile('manifest.json', 'utf8'))
const schema = JSON.parse(await readFile('schema/web-pet-manifest.v2.schema.json', 'utf8'))
const presentation = JSON.parse(await readFile('schema/web-pet-presentation.v2.schema.json', 'utf8'))
const ajv = new Ajv2020({ allErrors: true, strict: false })
ajv.addFormat('uri', value => { try { return Boolean(new URL(value).protocol) } catch { return false } })
ajv.addSchema(presentation)
assert(ajv.validate(schema, manifest), JSON.stringify(ajv.errors))
for (const path of [manifest.entry, manifest.preview, 'app.js', 'app.css']) {
  assert(!path.startsWith('/') && !path.includes('..'))
  await access(path)
  await access(`dist/${path}`)
}
assert.equal(await readFile('dist/manifest.json', 'utf8'), await readFile('manifest.json', 'utf8'))
assert.deepEqual(manifest.permissions, ['hostInteraction', 'keyboardInput', 'clipboardAccess', 'networkAccess', 'systemControl'])
const code = await readFile('app.js', 'utf8')
assert(!/localStorage|indexedDB|window\.parent|ipcRenderer|eval\(/.test(code))
console.log('Manifest, paths, categories and sandbox source checks passed.')
