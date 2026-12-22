// 关卡可达性 CLI：node tools/audit-levels.mjs [--map]
// 作者：TRAE / DeepSeek / DeepSeek-V4.1-Flash

import { LEVELS } from '../levels.mjs';
import { auditLevels, auditLevel, levelMap } from './level-audit.mjs';

const report = auditLevels();
if (process.argv.includes('--map')) {
  for (const level of LEVELS) {
    const { world } = auditLevel(level);
    console.log(`\n=== L${level.id} ${level.name.en} ===\n${levelMap(level, world)}`);
  }
}
console.log(JSON.stringify(report, null, 2));
if (report.failures.length) process.exitCode = 1;
