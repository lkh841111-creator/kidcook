// 오프라인용 파일 목록과 버전을 만든다. 배포 직전에 한 번 실행한다: npm run build
// 버전은 "번호-내용 해시". 내용이 바뀌면 번호가 1 오른다. 이전 내용으로 되돌려 배포해도 새 번호가 된다.
import { writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { ROOT, VERSION_FILE, VERSION_LINE, contentHash, currentManifest, gameFiles, hash, read } from './files.mjs';

const root = process.argv[2] ? resolve(process.argv[2]) : ROOT;
const old = currentManifest(root), content = contentHash(root);
const number = old ? (old.content === content ? old.number : old.number + 1) : 1;
const version = `v${number}-${content}`;

writeFileSync(join(root, VERSION_FILE), `// tools/build.mjs 가 만든다\nexport const VERSION = '${version}';\n`);
const sw = read('sw.js', root).toString();
if (!VERSION_LINE.test(sw)) throw new Error('sw.js 에 VERSION 줄이 없음(비상용 파일이 덮여 있는지 확인)');
writeFileSync(join(root, 'sw.js'), sw.replace(VERSION_LINE, `const VERSION = '${version}';`));

const files = Object.fromEntries(gameFiles(root).map((f) => [f, hash(read(f, root))]));
writeFileSync(join(root, 'sw-manifest.js'),
  `// tools/build.mjs 가 만든다. 손으로 고치지 않는다.\nself.KIDCOOK = ${JSON.stringify({ version, number, content, files }, null, 1)};\n`);
console.log(`${version}  파일 ${Object.keys(files).length}개`);
