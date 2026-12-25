// 로컬 확인용 서버. GitHub Pages 처럼 하위 경로에서 띄운다: http://localhost:8080/kidcook/
// 사용: node tools/serve.mjs [포트] [--root 폴더] [--base /kidcook/]
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, join, normalize, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { ROOT } from './files.mjs';

const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.m4a': 'audio/mp4', '.txt': 'text/plain; charset=utf-8', '.md': 'text/plain; charset=utf-8',
};
// rootOf 를 함수로 주면 요청마다 폴더를 바꿀 수 있다(업데이트 시험)
export function serve({ port = 8080, root = ROOT, base = '/kidcook/', cache = 'no-cache', host = '127.0.0.1' } = {}) {
  const server = createServer(async (req, res) => {
    const path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (path + '/' === base) { res.writeHead(301, { location: base }).end(); return; }
    if (!path.startsWith(base)) { res.writeHead(404).end('404'); return; }
    const dir = resolve(typeof root === 'function' ? root() : root);
    let file = join(dir, normalize('/' + path.slice(base.length)));
    try {
      if (file !== dir && !file.startsWith(dir + '/')) throw new Error('밖');
      if ((await stat(file)).isDirectory()) file = join(file, 'index.html');
      const body = await readFile(file);
      res.writeHead(200, { 'content-type': MIME[extname(file)] ?? 'application/octet-stream', 'cache-control': cache });
      res.end(req.method === 'HEAD' ? undefined : body);
    } catch { res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' }).end('404'); }
  });
  return new Promise((ok, no) => {
    server.once('error', no);
    server.listen(port, host, () => ok({ url: `http://localhost:${server.address().port}${base}`, close: () => new Promise((r) => { server.close(r); server.closeAllConnections(); }) }));
  });
}
if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const a = process.argv.slice(2), opt = (n) => { const i = a.indexOf(n); return i >= 0 ? a[i + 1] : undefined; };
  const s = await serve({ port: +(/^\d+$/.test(a[0] ?? '') ? a[0] : 8080), root: opt('--root'), base: opt('--base') });
  console.log(s.url);
}
