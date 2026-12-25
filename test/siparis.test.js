// Sipariş akışı: sepet hesabı, ödeme, stok, tekrar gönderim, durum değişikliği ve iptal.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { sunucuBaslat, girisli, MUSTERI, YONETICI } from './yardimci.js';

let s, musteri, yonetici, urun;
before(async () => {
  s = await sunucuBaslat();
  musteri = await girisli(s, MUSTERI);
  yonetici = await girisli(s, YONETICI);
  urun = (await s.istemci().get('urunler/seramik-kupa')).veri.urun;
});
after(() => s?.kapat());

const KART = { ad: 'Deniz Örnek', no: '4242 4242 4242 4242', tarih: '12/40', cvv: '123' };
const stok = async () => (await s.istemci().get('urunler/seramik-kupa')).veri.urun.stok;
let sayac = 0;
async function istek(ek = {}) {
  const urunler = [{ id: urun.id, adet: 2 }];
  const { toplam } = (await musteri.post('sepet', { urunler })).veri;
  return { anahtar: `test-siparis-anahtari-${++sayac}`, adresId: 1, odeme: 'kart', kart: KART, urunler, beklenenToplam: toplam, ...ek };
}

test('sepet tutarı sunucudaki fiyattan hesaplanır', async () => {
  const h = (await s.istemci().post('sepet', { urunler: [{ id: urun.id, adet: 2, fiyat: 1 }] })).veri;
  assert.equal(h.araToplam, urun.fiyat * 2);
  assert.equal(h.kargo, 7990);
  assert.equal(h.toplam, h.araToplam + h.kargo);
});

test('geçersiz kupon bildirilir, stoktan fazla adet kısılır', async () => {
  const h = (await s.istemci().post('sepet', { urunler: [{ id: urun.id, adet: 999 }], kupon: 'YOK' })).veri;
  assert.ok(h.kuponHatasi);
  assert.equal(h.satirlar[0].adet, urun.stok);
  assert.equal(h.uyarilar.length, 1);
});

test('sipariş 201 döner, stok düşer; aynı istek ikinci sipariş açmaz', async () => {
  const once = await stok(), govde = await istek();
  const ilk = await musteri.post('siparisler', govde);
  assert.equal(ilk.kod, 201);
  const tekrar = await musteri.post('siparisler', govde);
  assert.equal(tekrar.kod, 200);
  assert.equal(tekrar.veri.no, ilk.veri.no);
  assert.equal(await stok(), once - 2);
  const { siparis } = (await musteri.get(`siparisler/${ilk.veri.no}`)).veri;
  assert.equal(siparis.durum, 'alindi');
  assert.equal(siparis.kart_son4, '4242');
  assert.equal(siparis.kalemler[0].adet, 2);
  assert.deepEqual(siparis.olaylar.map((o) => o.durum), ['alindi']);
});

test('reddedilen kart 402, hatalı kart 422, eski tutar 409 döner ve stok değişmez', async () => {
  const once = await stok();
  assert.equal((await musteri.post('siparisler', await istek({ kart: { ...KART, no: '4000000000000002' } }))).kod, 402);
  assert.equal((await musteri.post('siparisler', await istek({ kart: { ...KART, no: '1111222233334444', cvv: '1' } }))).kod, 422);
  assert.equal((await musteri.post('siparisler', await istek({ beklenenToplam: 1 }))).kod, 409);
  assert.equal(await stok(), once);
});

test('eksik anahtar 400; adres ya da ödeme yöntemi yoksa 422 döner', async () => {
  assert.equal((await musteri.post('siparisler', await istek({ anahtar: 'kisa' }))).kod, 400);
  assert.equal((await musteri.post('siparisler', await istek({ adresId: 999 }))).kod, 422);
  assert.equal((await musteri.post('siparisler', await istek({ odeme: 'havale' }))).kod, 422);
});

test('yönetici durumu yalnızca ileri alabilir', async () => {
  const { no } = (await musteri.post('siparisler', await istek({ odeme: 'kapida' }))).veri;
  assert.equal((await yonetici.put(`admin/siparisler/${no}`, { durum: 'kargoda' })).kod, 200);
  assert.equal((await yonetici.put(`admin/siparisler/${no}`, { durum: 'alindi' })).kod, 409);
  assert.equal((await yonetici.put(`admin/siparisler/${no}`, { durum: 'ucuyor' })).kod, 422);
  assert.equal((await yonetici.put('admin/siparisler/1', { durum: 'teslim' })).kod, 404);
  const { siparis } = (await musteri.get(`siparisler/${no}`)).veri;
  assert.match(siparis.takip_no, /^B2C/);
  assert.deepEqual(siparis.olaylar.map((o) => o.durum), ['alindi', 'kargoda']);
  assert.equal((await musteri.post(`siparisler/${no}/iptal`)).kod, 409);
});

test('iptal edilen siparişin stoğu geri eklenir', async () => {
  const once = await stok();
  const { no } = (await musteri.post('siparisler', await istek())).veri;
  assert.equal((await musteri.post(`siparisler/${no}/iptal`)).kod, 200);
  assert.equal(await stok(), once);
  assert.equal((await yonetici.put(`admin/siparisler/${no}`, { durum: 'teslim' })).kod, 409);
});
