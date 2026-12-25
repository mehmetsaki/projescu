// Üyelik: kayıt, giriş, çıkış, parola işlemleri, profil ve form doğrulaması.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { sunucuBaslat, girisli, MUSTERI } from './yardimci.js';

let s;
before(async () => { s = await sunucuBaslat(); });
after(() => s?.kapat());

const YENI = { ad: 'Ali Veli', eposta: 'ali@ornek.test', telefon: '0532 123 45 67', parola: 'Parola123' };

test('kayıt 201 döner, oturum açar ve güvenli çerez yazar', async () => {
  const i = s.istemci();
  const y = await i.post('kayit', YENI);
  assert.equal(y.kod, 201);
  assert.equal(y.veri.kullanici.telefon, '05321234567');
  assert.match(y.basliklar.get('set-cookie'), /HttpOnly; SameSite=Lax/);
  assert.equal((await i.get('baslangic')).veri.kullanici.eposta, YENI.eposta);
});

test('boş kayıt formu her alan için 422 ve hata mesajı döner', async () => {
  const y = await s.istemci().post('kayit', {});
  assert.equal(y.kod, 422);
  assert.deepEqual(Object.keys(y.veri.alanlar).sort(), ['ad', 'eposta', 'parola', 'telefon']);
});

test('geçersiz e-posta, telefon ve zayıf parola reddedilir', async () => {
  const y = await s.istemci().post('kayit', { ad: 'Tek', eposta: 'a@b', telefon: '123', parola: 'kisa' });
  assert.equal(y.kod, 422);
  assert.equal(Object.keys(y.veri.alanlar).length, 4);
});

test('aynı e-posta ile ikinci kayıt 422 döner', async () => {
  const y = await s.istemci().post('kayit', { ...YENI, eposta: MUSTERI.eposta });
  assert.equal(y.kod, 422);
  assert.ok(y.veri.alanlar.eposta);
});

test('doğru parola 200, yanlış parola ve olmayan hesap 401 döner', async () => {
  assert.equal((await s.istemci().post('giris', MUSTERI)).kod, 200);
  const yanlis = await s.istemci().post('giris', { ...MUSTERI, parola: 'yanlis123' });
  const yok = await s.istemci().post('giris', { eposta: 'yok@ornek.test', parola: 'yanlis123' });
  assert.equal(yanlis.kod, 401);
  assert.equal(yok.kod, 401);
  assert.equal(yanlis.veri.hata, yok.veri.hata);
});

test('art arda hatalı girişler 429 ile sınırlanır', async () => {
  const i = s.istemci(), deneme = { eposta: 'saldiri@ornek.test', parola: 'yanlis123' };
  for (let n = 0; n < 8; n++) assert.equal((await i.post('giris', deneme)).kod, 401);
  assert.equal((await i.post('giris', deneme)).kod, 429);
});

test('çıkıştan sonra eski çerez geçersizdir', async () => {
  const i = await girisli(s, MUSTERI);
  const eski = i.cerez;
  assert.equal((await i.post('cikis')).kod, 200);
  assert.equal((await s.istemci().get('adresler', { cookie: eski })).kod, 401);
});

test('profil güncellenir; geçersiz bilgi 422 döner', async () => {
  const i = await girisli(s, MUSTERI);
  const y = await i.put('profil', { ad: 'Deniz Yeni', eposta: MUSTERI.eposta, telefon: '05000000002' });
  assert.equal(y.kod, 200);
  assert.equal(y.veri.kullanici.ad, 'Deniz Yeni');
  assert.equal((await i.put('profil', { ad: 'x' })).kod, 422);
});

test('parola değiştirme mevcut parolayı ister', async () => {
  const i = s.istemci();
  await i.post('kayit', { ...YENI, eposta: 'parola@ornek.test' });
  assert.equal((await i.put('parola', { mevcut: 'yanlis123', parola: 'Yeniparola1' })).kod, 422);
  assert.equal((await i.put('parola', { mevcut: YENI.parola, parola: 'Yeniparola1' })).kod, 200);
  assert.equal((await s.istemci().post('giris', { eposta: 'parola@ornek.test', parola: 'Yeniparola1' })).kod, 200);
});

test('parola sıfırlama bağlantısı bir kez kullanılır ve eski oturumları kapatır', async () => {
  const i = s.istemci();
  await i.post('kayit', { ...YENI, eposta: 'sifirla@ornek.test' });
  assert.equal((await s.istemci().post('sifre-unuttum', { eposta: 'sifirla@ornek.test' })).kod, 200);
  await new Promise((r) => setTimeout(r, 100));
  const jeton = s.cikti().match(/jeton=([\w-]+)/)[1];
  assert.equal((await s.istemci().post('sifre-yenile', { jeton, parola: 'Sifirlanan1' })).kod, 200);
  assert.equal((await i.get('adresler')).kod, 401);
  assert.equal((await s.istemci().post('sifre-yenile', { jeton, parola: 'Sifirlanan2' })).kod, 410);
});
