import { readdir } from 'node:fs/promises';
import { join } from 'node:path';
import { version } from '../package.json';

const platform = process.platform === 'darwin' ? 'macos' : process.platform === 'win32' ? 'win' : 'linux';
const target = `${platform}-${process.arch}`;
const filenames = (await readdir('artifacts')).filter(name =>
 (name.startsWith(`${target}-`) || name.startsWith(`stable-${target}-`)) &&
 /\.(dmg|zip|zst|json|gz)$/.test(name)
).sort();
if (!filenames.some(name => /\.(dmg|zip|gz)$/.test(name))) throw new Error(`No installer found for ${target}`);
const lines: string[] = [];
for (const name of filenames) {
 const bytes = await Bun.file(join('artifacts', name)).arrayBuffer();
 const hash = new Bun.CryptoHasher('sha256').update(bytes).digest('hex');
 lines.push(`${hash}  ${name}`);
}
const output = join('artifacts', `SHA256SUMS-${version}-${target}.txt`);
await Bun.write(output, lines.join('\n')+'\n');
console.log(`Checksums: ${output}`);
