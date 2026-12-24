// b2c mağaza sunucusu. Çalıştırma: node server.js
import http from 'node:http';
import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import { join, extname, normalize, sep } from 'node:path';
import { KOK, YUKLENEN } from './lib/db.js';
import { apiCalistir, oturumdakiKullanici, Hata } from './lib/api.js';

const PORT = Number(process.env.PORT) || 3000;
const HOST = process.env.HOST || '127.0.0.1';
const PUBLIC = join(KOK, 'public');
const YONETIM = join(KOK, 'admin');

const TUR = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.woff2': 'font/woff2', '.txt': 'text/plain; charset=utf-8',
};
const GUVENLIK = {
  'Content-Security-Policy': "default-src 'self'; img-src 'self' blob:; frame-ancestors 'none'; base-uri 'self'; form-action 'self'",
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'same-origin',
};

async function dosyaGonder(req, res, kok, yol) {
  const tam = normalize(join(kok, yol));
  if (!tam.startsWith(kok + sep)) return false;
  const bilgi = await stat(tam).catch(() => null);
  if (!bilgi?.isFile()) return false;
  const etiket = `"${bilgi.size}-${Math.trunc(bilgi.mtimeMs)}"`;
  res.setHeader('ETag', etiket);
  res.setHeader('Cache-Control', kok === YONETIM ? 'private, no-cache' : 'no-cache');
  if (req.headers['if-none-match'] === etiket) { res.writeHead(304).end(); return true; }
  res.writeHead(200, { 'Content-Type': TUR[extname(tam)] || 'application/octet-stream', 'Content-Length': bilgi.size });
  if (req.method === 'HEAD') res.end();
  else createReadStream(tam).on('error', () => res.destroy()).pipe(res);
  return true;
}

const yonlendir = (res, adres) => res.writeHead(302, { Location: adres, 'Cache-Control': 'no-store' }).end();

async function karsila(req, res) {
  for (const [k, v] of Object.entries(GUVENLIK)) res.setHeader(k, v);
  let yol, url;
  try {
    url = new URL(req.url, 'http://yerel');
    yol = decodeURIComponent(url.pathname);
  } catch { return res.writeHead(400).end(); }

  if (yol.startsWith('/api/')) return apiCalistir(req, res, yol, url.searchParams);
  if (req.method !== 'GET' && req.method !== 'HEAD') return res.writeHead(405).end();

  // Yönetim ekranı ve dosyaları yalnızca yönetici oturumuna gönderilir.
  if (yol === '/admin' || yol.startsWith('/admin/')) {
    const k = oturumdakiKullanici(req);
    if (!k) return yonlendir(res, '/yonetici-giris');
    if (k.rol !== 'admin') return yonlendir(res, '/?yetkisiz=1');
    if (yol.startsWith('/admin/_/') && await dosyaGonder(req, res, YONETIM, yol.slice(9))) return;
    if (extname(yol)) return res.writeHead(404).end();
    return dosyaGonder(req, res, YONETIM, 'index.html');
  }

  if (yol.startsWith('/yuklenen/') && await dosyaGonder(req, res, YUKLENEN, yol.slice(10))) return;
  if (yol !== '/' && await dosyaGonder(req, res, PUBLIC, yol)) return;
  if (extname(yol)) return res.writeHead(404).end();
  return dosyaGonder(req, res, PUBLIC, 'index.html');
}

http.createServer((req, res) => {
  karsila(req, res).catch((e) => {
    if (!(e instanceof Hata)) console.error(e);
    if (!res.headersSent) res.writeHead(500);
    res.end();
  });
}).listen(PORT, HOST, () => console.log(`b2c çalışıyor: http://localhost:${PORT}`));
