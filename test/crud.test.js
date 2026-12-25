// Ekleme, okuma, güncelleme ve silme işlemleri: ürün, kategori, görsel, adres, favori, yorum.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { sunucuBaslat, girisli, MUSTERI, YONETICI } from './yardimci.js';

let s, musteri, yonetici;
before(async () => {
  s = await sunucuBaslat();
  musteri = await girisli(s, MUSTERI);
  yonetici = await girisli(s, YONETICI);
});
after(() => s?.kapat());

const URUN = { ad: 'Test Ürünü', marka: 'Test', kategori_id: 2, aciklama: 'Açıklama', alt: 'Görsel tarifi', gorsel: '/img/urunler/sukulent.jpg', fiyat: '1.249,90', stok: '5', ozellikler: 'Renk: Mavi' };
const ADRES = { baslik: 'İş', ad: 'Deniz Örnek', telefon: '05000000002', il: 'Ankara', ilce: 'Çankaya', satir: 'Deneme Mahallesi No 5' };

test('ürün eklenir, okunur, güncellenir ve satıştan kaldırılır', async () => {
  assert.equal((await yonetici.post('admin/urunler', URUN)).kod, 201);
  const u = (await s.istemci().get('urunler/test-urunu')).veri.urun;
  assert.equal(u.fiyat, 124990);
  assert.equal((await yonetici.put(`admin/urunler/${u.id}`, { ...URUN, fiyat: '999' })).kod, 200);
  assert.equal((await s.istemci().get('urunler/test-urunu')).veri.urun.fiyat, 99900);
  assert.equal((await yonetici.sil(`admin/urunler/${u.id}`)).kod, 200);
  assert.equal((await s.istemci().get('urunler/test-urunu')).kod, 404);
  assert.equal((await yonetici.sil(`admin/urunler/${u.id}`)).kod, 404);
});

test('geçersiz ürün bilgisi 422 döner ve kayıt oluşmaz', async () => {
  const once = (await yonetici.get('admin/urunler')).veri.urunler.length;
  const y = await yonetici.post('admin/urunler', { ...URUN, ad: '', fiyat: 'bedava', stok: '-1', gorsel: 'http://baska.site/x.jpg', kategori_id: 999 });
  assert.equal(y.kod, 422);
  for (const alan of ['ad', 'fiyat', 'stok', 'gorsel', 'kategori_id']) assert.ok(y.veri.alanlar[alan], alan);
  const eski = await yonetici.post('admin/urunler', { ...URUN, eski_fiyat: '1' });
  assert.equal(eski.kod, 422);
  assert.ok(eski.veri.alanlar.eski_fiyat);
  assert.equal((await yonetici.get('admin/urunler')).veri.urunler.length, once);
});

test('kategori eklenir, güncellenir, silinir; kurallar korunur', async () => {
  assert.equal((await yonetici.post('admin/kategoriler', { ad: 'Bahçe' })).kod, 201);
  const bul = async () => (await s.istemci().get('baslangic')).veri.kategoriler.find((k) => k.slug === 'bahce');
  const { id } = await bul();
  assert.equal((await yonetici.put(`admin/kategoriler/${id}`, { ad: 'Balkon' })).kod, 200);
  assert.equal((await bul()).ad, 'Balkon');
  assert.equal((await yonetici.put(`admin/kategoriler/${id}`, { ad: 'Balkon', ust_id: id })).kod, 422);
  assert.equal((await yonetici.post('admin/kategoriler', { ad: '' })).kod, 422);
  assert.equal((await yonetici.sil('admin/kategoriler/1')).kod, 409);
  assert.equal((await yonetici.sil(`admin/kategoriler/${id}`)).kod, 200);
  assert.equal((await yonetici.sil(`admin/kategoriler/${id}`)).kod, 404);
});

test('görsel yükleme: PNG 201, başka dosya 422, büyük dosya 413', async () => {
  const png = Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), Buffer.alloc(32)]);
  const yukle = (g) => yonetici.post('admin/gorsel', g, { 'content-type': 'image/png' });
  const y = await yukle(png);
  assert.equal(y.kod, 201);
  assert.equal((await fetch(s.taban + y.veri.gorsel)).status, 200);
  assert.equal((await yukle(Buffer.from('<svg onload=alert(1)>'))).kod, 422);
  assert.equal((await yukle(Buffer.alloc(4 * 1024 * 1024 + 1))).kod, 413);
});

test('adres eklenir, listelenir, güncellenir ve silinir', async () => {
  const y = await musteri.post('adresler', ADRES);
  assert.equal(y.kod, 201);
  const { id } = y.veri;
  assert.equal((await musteri.put(`adresler/${id}`, { ...ADRES, il: 'İzmir' })).kod, 200);
  assert.equal((await musteri.get('adresler')).veri.adresler.find((a) => a.id === id).il, 'İzmir');
  assert.equal((await musteri.sil(`adresler/${id}`)).kod, 200);
  assert.ok(!(await musteri.get('adresler')).veri.adresler.some((a) => a.id === id));
  assert.equal((await musteri.post('adresler', { ...ADRES, telefon: '1', satir: 'kısa' })).kod, 422);
});

test('favori: ilk ekleme 201, tekrarı 200, silinince listeden çıkar', async () => {
  assert.equal((await musteri.put('favoriler/1')).kod, 201);
  assert.equal((await musteri.put('favoriler/1')).kod, 200);
  assert.deepEqual((await musteri.get('favoriler')).veri.urunler.map((u) => u.id), [1]);
  assert.equal((await musteri.sil('favoriler/1')).kod, 200);
  assert.equal((await musteri.get('favoriler')).veri.urunler.length, 0);
  assert.equal((await musteri.put('favoriler/999')).kod, 404);
});

test('yorum yalnızca teslim alınan ürüne ve bir kez yazılır', async () => {
  const id = async (slug) => (await s.istemci().get(`urunler/${slug}`)).veri.urun.id;
  const teslim = await id('seramik-kupa'), alinmamis = await id('duvar-saati');
  const yorum = { puan: 5, metin: 'Çok memnun kaldım.' };
  assert.equal((await musteri.post(`yorumlar/${teslim}`, { puan: 9, metin: 'a' })).kod, 422);
  assert.equal((await musteri.post(`yorumlar/${alinmamis}`, yorum)).kod, 403);
  assert.equal((await musteri.post(`yorumlar/${teslim}`, yorum)).kod, 201);
  assert.equal((await musteri.post(`yorumlar/${teslim}`, yorum)).kod, 409);
});

test('katalog araması, filtreler ve yönetim raporları çalışır', async () => {
  const i = s.istemci();
  assert.ok((await i.get('urunler?q=seramik')).veri.urunler.length > 0);
  const artan = (await i.get('urunler?sirala=artan&stok=1')).veri.urunler;
  assert.ok(artan.every((u, n) => u.stok > 0 && (!n || artan[n - 1].fiyat <= u.fiyat)));
  assert.equal((await i.get('urunler?kategori=yok')).kod, 404);
  for (const yol of ['ozet', 'siparisler', 'musteriler', 'raporlar']) assert.equal((await yonetici.get('admin/' + yol)).kod, 200, yol);
});
