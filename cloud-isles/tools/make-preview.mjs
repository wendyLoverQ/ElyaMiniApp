// 由 SVG 生成真实预览图：使用系统 Quick Look 渲染，再校验尺寸与签名。
// 作者：TRAE / DeepSeek / DeepSeek-V4.1-Flash

import { execFileSync } from 'node:child_process';
import { mkdtempSync, copyFileSync, rmSync, statSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const work = mkdtempSync(join(tmpdir(), 'cloud-isles-preview-'));
const source = join(root, 'tools', 'preview.svg');
try {
  execFileSync('qlmanage', ['-t', '-s', '1200', '-o', work, source], { stdio: 'ignore' });
  const rendered = join(work, 'preview.svg.png');
  const target = join(root, 'preview.png');
  copyFileSync(rendered, target);
  const size = statSync(target).size;
  const head = readFileSync(target);
  if (head.subarray(1, 4).toString('ascii') !== 'PNG') throw new Error('PREVIEW_NOT_PNG');
  const width = head.readUInt32BE(16);
  const height = head.readUInt32BE(20);
  console.log(JSON.stringify({ preview: target, width, height, bytes: size }, null, 2));
} finally {
  rmSync(work, { recursive: true, force: true });
}
