// Testlerin ortak yardımcıları: geçici veri klasörü ve boş bir portla gerçek sunucuyu başlatır.
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const SUNUCU = join(import.meta.dirname, '..', 'server.js');

const bosPort = () => new Promise((bitir, hata) => {
  const s = createServer().on('error', hata);
  s.listen(0, '127.0.0.1', () => { const { port } = s.address(); s.close(() => bitir(port)); });
});

export const geciciKlasor = () => mkdtempSync(join(tmpdir(), 'b2c-test-'));

/** Sunucuyu başlatır. `veri` verilirse o klasör kullanılır ve kapanışta silinmez. */
export async function sunucuBaslat({ veri, ortam = {} } = {}) {
  const klasor = veri || geciciKlasor();
  const port = await bosPort();
  const env = { ...process.env, B2C_VERI: klasor, PORT: String(port), HOST: '127.0.0.1' };
  delete env.HTTPS;
  delete env.YONETICI_PAROLA;
  const surec = spawn(process.execPath, [SUNUCU], { env: { ...env, ...ortam }, stdio: ['ignore', 'pipe', 'pipe'] });
  let cikti = '', hatalar = '';
  surec.stderr.on('data', (p) => { hatalar += p; });
  await new Promise((bitir, hata) => {
    const sure = setTimeout(() => { surec.kill(); hata(new Error('Sunucu başlamadı: ' + hatalar)); }, 15000);
    surec.stdout.on('data', (p) => { cikti += p; if (cikti.includes('çalışıyor')) { clearTimeout(sure); bitir(); } });
    surec.once('exit', (kod) => { clearTimeout(sure); hata(new Error(`Sunucu kapandı (${kod}): ${hatalar}`)); });
  });
  const taban = `http://127.0.0.1:${port}`;
  return {
    taban, veri: klasor,
    cikti: () => cikti,
    istemci: () => istemci(taban),
    async kapat() {
      if (surec.exitCode === null) await new Promise((bitir) => { surec.once('exit', bitir); surec.kill(); });
      if (!veri) rmSync(klasor, { recursive: true, force: true });
    },
  };
}

/** Oturum çerezini saklayan küçük bir istemci. */
export function istemci(taban) {
  let cerez = '';
  async function iste(yontem, yol, govde, basliklar = {}) {
    const ham = typeof govde === 'string' || Buffer.isBuffer(govde);
    const y = await fetch(`${taban}/api/${yol}`, {
      method: yontem, redirect: 'manual',
      headers: { ...(cerez && { cookie: cerez }), ...(govde !== undefined && !ham && { 'content-type': 'application/json' }), ...basliklar },
      body: govde === undefined ? undefined : ham ? govde : JSON.stringify(govde),
    });
    const yeni = y.headers.get('set-cookie');
    if (yeni) cerez = yeni.split(';')[0].endsWith('=') ? '' : yeni.split(';')[0];
    return { kod: y.status, veri: await y.json().catch(() => null), basliklar: y.headers };
  }
  return {
    iste,
    get cerez() { return cerez; },
    get: (yol, b) => iste('GET', yol, undefined, b),
    post: (yol, g, b) => iste('POST', yol, g, b),
    put: (yol, g, b) => iste('PUT', yol, g, b),
    sil: (yol, b) => iste('DELETE', yol, undefined, b),
  };
}

export const MUSTERI = { eposta: 'musteri@b2c.test', parola: 'Musteri123' };
export const YONETICI = { eposta: 'yonetici@b2c.test', parola: 'Yonetici123' };

export async function girisli(sunucu, hesap) {
  const i = sunucu.istemci();
  const y = await i.post('giris', hesap);
  if (y.kod !== 200) throw new Error('Giriş yapılamadı: ' + y.kod);
  return i;
}
