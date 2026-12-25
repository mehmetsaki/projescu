// HTTP hata kodları, kaynak (CSRF) denetimi, güvenlik başlıkları ve yayın ayarları.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { sunucuBaslat, MUSTERI, YONETICI } from './yardimci.js';

let s;
before(async () => { s = await sunucuBaslat(); });
after(() => s?.kapat());

const gonder = (sunucu, basliklar) => sunucu.istemci().post('sepet', { urunler: [] }, basliklar);

test('bilinmeyen yol 404, desteklenmeyen yöntem 405 döner', async () => {
  assert.equal((await s.istemci().get('olmayan')).kod, 404);
  assert.equal((await s.istemci().sil('urunler')).kod, 405);
});

test('bozuk JSON 400, yanlış içerik türü 415, büyük gövde 413 döner', async () => {
  const i = s.istemci();
  assert.equal((await i.post('sepet', '{bozuk', { 'content-type': 'application/json' })).kod, 400);
  assert.equal((await i.post('sepet', 'a=1', { 'content-type': 'application/x-www-form-urlencoded' })).kod, 415);
  assert.equal((await i.post('sepet', { x: 'a'.repeat(101 * 1024) })).kod, 413);
});

test('SQL enjeksiyonu denemesi veri sızdırmaz', async () => {
  assert.equal((await s.istemci().post('giris', { eposta: "' OR 1=1 --@x.com", parola: 'x' })).kod, 422);
  assert.equal((await s.istemci().post('giris', { eposta: "a'--@b.com", parola: "' OR '1'='1" })).kod, 401);
  assert.deepEqual((await s.istemci().get("urunler?q=' OR 1=1 --")).veri.urunler, []);
});

test('başka siteden gelen durum değiştiren istek 403 alır', async () => {
  assert.equal((await gonder(s, { origin: 'https://kotu.example' })).kod, 403);
  assert.equal((await gonder(s, { origin: 'null' })).kod, 403);
  assert.equal((await gonder(s, { origin: 'https://kotu.example', 'sec-fetch-site': 'cross-site' })).kod, 403);
  assert.equal((await gonder(s, { origin: 'https://alt.magaza.example', 'sec-fetch-site': 'same-site' })).kod, 403);
  // HTTPS=1 değilken X-Forwarded-Host dikkate alınmaz.
  assert.equal((await gonder(s, { origin: 'https://kotu.example', 'x-forwarded-host': 'kotu.example' })).kod, 403);
});

test('aynı kaynaktan ve Origin göndermeyen istemciden gelen istek kabul edilir', async () => {
  assert.equal((await gonder(s, { origin: s.taban })).kod, 200);
  assert.equal((await gonder(s, { origin: 'https://magaza.example', 'sec-fetch-site': 'same-origin' })).kod, 200);
  assert.equal((await gonder(s)).kod, 200);
});

test('güvenlik başlıkları gönderilir', async () => {
  const y = await fetch(s.taban + '/');
  assert.match(y.headers.get('content-security-policy'), /default-src 'self'/);
  assert.equal(y.headers.get('x-content-type-options'), 'nosniff');
});

test('HTTPS=1: vekil arkasında aynı kaynak kabul edilir, çerez Secure olur, örnek yönetici parolası çalışmaz', async (t) => {
  const yayin = await sunucuBaslat({ ortam: { HTTPS: '1' } });
  t.after(() => yayin.kapat());
  assert.equal((await gonder(yayin, { origin: 'https://magaza.example', 'x-forwarded-host': 'magaza.example' })).kod, 200);
  assert.equal((await gonder(yayin, { origin: 'https://kotu.example', 'x-forwarded-host': 'magaza.example' })).kod, 403);
  assert.equal((await yayin.istemci().post('giris', YONETICI)).kod, 401);
  const y = await yayin.istemci().post('giris', MUSTERI);
  assert.match(y.basliklar.get('set-cookie'), /; Secure/);
});

test('YONETICI_PAROLA verilirse yönetici yalnızca o parolayla girer', async (t) => {
  const parola = 'Testicin-Parola-9';
  const yayin = await sunucuBaslat({ ortam: { YONETICI_PAROLA: parola } });
  t.after(() => yayin.kapat());
  assert.equal((await yayin.istemci().post('giris', YONETICI)).kod, 401);
  assert.equal((await yayin.istemci().post('giris', { ...YONETICI, parola })).kod, 200);
});
