// Oturum çerezi ve hatalı giriş denemesi sınırı.
import { randomBytes } from 'node:crypto';
import { tek, calistir, ozetle } from './db.js';
import { Hata } from './hata.js';

/* ---------- Oturum ---------- */
const CEREZ = 'b2c_oturum';
export const cerezOku = (req) => (req.headers.cookie || '').split(';').map((c) => c.trim())
  .find((c) => c.startsWith(CEREZ + '='))?.slice(CEREZ.length + 1);

export function oturumdakiKullanici(req) {
  const jeton = cerezOku(req);
  if (!jeton) return null;
  return tek(`SELECT k.id, k.ad, k.eposta, k.telefon, k.rol FROM oturum o JOIN kullanici k ON k.id = o.kullanici_id
    WHERE o.ozet = ? AND o.bitis > ?`, ozetle(jeton), Date.now()) || null;
}
export function cerezYaz(res, deger, omur) {
  const guvenli = process.env.HTTPS === '1' ? '; Secure' : '';
  res.setHeader('Set-Cookie', `${CEREZ}=${deger}; Path=/; HttpOnly; SameSite=Lax${guvenli}${omur === null ? '' : `; Max-Age=${omur}`}`);
}
export function oturumAc(res, id, hatirla) {
  const jeton = randomBytes(32).toString('base64url');
  const gun = hatirla ? 30 : 1;
  calistir('DELETE FROM oturum WHERE bitis < ?', Date.now());
  calistir('INSERT INTO oturum VALUES (?,?,?)', ozetle(jeton), id, Date.now() + gun * 864e5);
  cerezYaz(res, jeton, hatirla ? gun * 86400 : null);
}

// Art arda hatalı girişleri yavaşlatır.
export const denemeler = new Map();
export function denemeKontrol(anahtar) {
  const d = denemeler.get(anahtar);
  if (d && d.bitis < Date.now()) denemeler.delete(anahtar);
  else if (d?.sayi >= 8) throw new Hata(429, 'Çok fazla hatalı deneme yapıldı. Lütfen 15 dakika sonra tekrar deneyiniz.');
}
export function denemeYaz(anahtar) {
  if (denemeler.size > 5000) denemeler.clear();
  const d = denemeler.get(anahtar) || { sayi: 0 };
  denemeler.set(anahtar, { sayi: d.sayi + 1, bitis: Date.now() + 9e5 });
}
