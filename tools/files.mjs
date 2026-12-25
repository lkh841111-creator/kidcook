// 배포되는 파일 목록. build 와 check 가 함께 쓴다.
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = fileURLToPath(new URL('..', import.meta.url)).replace(/[\\/]$/, '');
export const VERSION_FILE = 'js/core/version.js';
const TOP = ['index.html', 'manifest.webmanifest'];
const DIRS = ['css', 'js', 'data', 'assets'];
const SKIP = [/(^|\/)\./, /(^|\/)chars\.txt$/, /\.(md|map|orig|bak)$/];

export function gameFiles(root = ROOT) {
  const out = [...TOP];
  const walk = (d) => {
    for (const n of readdirSync(d).sort()) {
      const p = join(d, n), rel = relative(root, p).split(sep).join('/');
      if (SKIP.some((r) => r.test(rel))) continue;
      if (statSync(p).isDirectory()) walk(p); else out.push(rel);
    }
  };
  for (const d of DIRS) walk(join(root, d));
  return out;
}
export const read = (rel, root = ROOT) => readFileSync(join(root, rel));
export const hash = (data) => createHash('sha256').update(data).digest('hex').slice(0, 16);

// 내용 해시. 빌드가 바꾸는 줄(버전)은 빼고 계산해야 다시 빌드해도 번호가 오르지 않는다.
export const VERSION_LINE = /^const VERSION = '.*';$/m;
export function contentHash(root = ROOT) {
  const h = createHash('sha256');
  for (const f of gameFiles(root)) if (f !== VERSION_FILE) h.update(f + '\0').update(hash(read(f, root)) + '\n');
  h.update(read('sw.js', root).toString().replace(VERSION_LINE, ''));
  return h.digest('hex').slice(0, 8);
}
export function currentManifest(root = ROOT) {
  try {
    const s = read('sw-manifest.js', root).toString();
    return JSON.parse(s.slice(s.indexOf('{'), s.lastIndexOf('}') + 1));
  } catch { return null; }
}
