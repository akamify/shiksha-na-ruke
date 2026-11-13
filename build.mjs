import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const result = spawnSync(process.execPath, [fileURLToPath(new URL('./node_modules/next/dist/bin/next', import.meta.url)), 'build'], { cwd: fileURLToPath(new URL('./', import.meta.url)), stdio: 'inherit' });
if (result.error) throw result.error;
process.exit(result.status ?? 1);
