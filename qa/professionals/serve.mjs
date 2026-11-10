/** Standalone QA only: synthetic GET fixtures + static export. Never imported by the production app. */
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { resolve, extname } from 'node:path';
const root = resolve('.arena/professionals-preview');
const fixtures = JSON.parse(await readFile('qa/professionals/fixtures.json', 'utf8'));
const mime = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.json': 'application/json', '.css': 'text/css', '.png': 'image/png', '.webp': 'image/webp', '.woff': 'font/woff', '.woff2': 'font/woff2', '.ttf': 'font/ttf' };
const server = createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://fixture.invalid');
    const json = (data, code = 200) => { res.writeHead(code, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }); res.end(JSON.stringify(data)); };
    if (url.pathname === '/professionals') {
      const referer = new URL(req.headers.referer ?? 'http://fixture.invalid');
      if (referer.searchParams.get('state') === 'error') return json({ code: 'QA_ERROR', message: 'Synthetic QA failure' }, 503);
      const q = url.searchParams.get('q')?.toLowerCase();
      const items = referer.searchParams.get('state') === 'empty' ? [] : fixtures.filter((p) => (!url.searchParams.get('role') || p.role === url.searchParams.get('role')) && (!url.searchParams.get('specialty') || p.specialties.includes(url.searchParams.get('specialty'))) && (!url.searchParams.get('city') || p.city === url.searchParams.get('city')) && (!q || `${p.display_name} ${p.headline}`.toLowerCase().includes(q)));
      return json({ items, total: items.length, page: Number(url.searchParams.get('page') ?? 1), limit: Number(url.searchParams.get('limit') ?? 20) });
    }
    const media = url.pathname.match(/^\/professionals\/([a-f0-9-]+)\/media\/(avatar|banner)$/);
    if (media) {
      const profile = fixtures.find((p) => p.id === media[1]);
      if (!profile) return json({ code: 'NOT_FOUND' }, 404);
      res.writeHead(200, { 'Content-Type': 'image/webp', 'Cache-Control': 'no-store' });
      return res.end(await readFile(`qa/professionals/assets/${media[2] === 'banner' ? 'banner' : profile.role}.webp`));
    }
    if (url.pathname.startsWith('/professionals/')) return json(fixtures.find((p) => p.id === url.pathname.split('/')[2]) ?? { code: 'NOT_FOUND' });
    let file = resolve(root, '.' + decodeURIComponent(url.pathname));
    if (file !== root && !file.startsWith(root + '/')) { res.writeHead(403); return res.end(); }
    if ((await stat(file)).isDirectory()) file = resolve(file, 'index.html');
    res.writeHead(200, { 'Content-Type': mime[extname(file)] ?? 'application/octet-stream' }); res.end(await readFile(file));
  } catch { res.writeHead(404); res.end('Not found'); }
});
server.listen(8080, '0.0.0.0', () => console.log('Professional profile visual QA on port 8080 (synthetic data only)'));
