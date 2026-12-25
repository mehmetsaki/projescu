// Yetkilendirme: oturumsuz isteklere 401, müşterinin yönetim isteklerine 403.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { sunucuBaslat, girisli, MUSTERI, YONETICI } from './yardimci.js';

let s, musteri;
before(async () => { s = await sunucuBaslat(); musteri = await girisli(s, MUSTERI); });
after(() => s?.kapat());

const UYE = [['PUT', 'profil'], ['PUT', 'parola'], ['GET', 'adresler'], ['POST', 'adresler'], ['PUT', 'adresler/1'], ['DELETE', 'adresler/1'],
  ['GET', 'favoriler'], ['PUT', 'favoriler/1'], ['DELETE', 'favoriler/1'], ['POST', 'yorumlar/1'], ['POST', 'siparisler'], ['GET', 'siparisler'],
  ['GET', 'siparisler/41206'], ['POST', 'siparisler/41206/iptal']];
const YONETIM = [['GET', 'admin/ozet'], ['GET', 'admin/urunler'], ['POST', 'admin/urunler'], ['PUT', 'admin/urunler/1'], ['DELETE', 'admin/urunler/1'],
  ['POST', 'admin/gorsel'], ['POST', 'admin/kategoriler'], ['PUT', 'admin/kategoriler/1'], ['DELETE', 'admin/kategoriler/1'],
  ['GET', 'admin/siparisler'], ['PUT', 'admin/siparisler/41206'], ['GET', 'admin/musteriler'], ['GET', 'admin/raporlar']];

test('oturumsuz üye ve yönetim istekleri 401 döner', async () => {
  for (const [m, y] of [...UYE, ...YONETIM]) assert.equal((await s.istemci().iste(m, y)).kod, 401, `${m} ${y}`);
});

test('müşteri yönetim isteklerinde 403 alır', async () => {
  for (const [m, y] of YONETIM) assert.equal((await musteri.iste(m, y)).kod, 403, `${m} ${y}`);
});

test('üye başkasının siparişini ve adresini göremez, değiştiremez', async () => {
  const baska = s.istemci();
  await baska.post('kayit', { ad: 'Ayşe Kaya', eposta: 'ayse@ornek.test', telefon: '05331112233', parola: 'Parola123' });
  assert.equal((await baska.get('siparisler/41206')).kod, 404);
  assert.equal((await baska.post('siparisler/43871/iptal')).kod, 404);
  const adres = { baslik: 'Ev', ad: 'Ayşe Kaya', telefon: '05331112233', il: 'Sivas', ilce: 'Merkez', satir: 'Deneme Mahallesi No 1' };
  assert.equal((await baska.put('adresler/1', adres)).kod, 404);
  await baska.sil('adresler/1');
  assert.equal((await musteri.get('adresler')).veri.adresler.length, 1);
});

test('/admin sayfası ve dosyaları yalnızca yöneticiye gönderilir', async () => {
  const al = (cerez, yol) => fetch(s.taban + yol, { redirect: 'manual', headers: cerez ? { cookie: cerez } : {} });
  for (const yol of ['/admin', '/admin/_/admin.js']) {
    const misafir = await al('', yol), uye = await al(musteri.cerez, yol);
    assert.equal(misafir.status, 302);
    assert.equal(misafir.headers.get('location'), '/yonetici-giris');
    assert.equal(uye.status, 302);
  }
  const yonetici = await girisli(s, YONETICI);
  assert.equal((await al(yonetici.cerez, '/admin')).status, 200);
  assert.equal((await al(yonetici.cerez, '/admin/_/admin.js')).status, 200);
});
