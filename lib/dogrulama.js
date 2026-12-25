// Girdi temizleme ve doğrulama yardımcıları.
import { tek } from './db.js';
import { Hata } from './hata.js';

/* ---------- Doğrulama ---------- */
export const metin = (v, enCok = 200) => (typeof v === 'string' ? v.trim().slice(0, enCok) : '');
export const telefonDuzelt = (v) => {
  const r = metin(v, 30).replace(/\D/g, '').replace(/^90/, '').replace(/^0/, '');
  return /^5\d{9}$/.test(r) ? '0' + r : '';
};
export const eposta = (v) => metin(v, 254).toLowerCase();
export const epostaGecerli = (v) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v);
export const M = {
  bos: 'Bu alan zorunludur.',
  eposta: 'Lütfen geçerli bir e-posta adresi giriniz.',
  telefon: 'Lütfen 05xx xxx xx xx biçiminde bir cep telefonu giriniz.',
  parola: 'Parola en az 8 karakter olmalı, en az bir harf ve bir rakam içermelidir.',
};
export const parolaGecerli = (p) => typeof p === 'string' && p.length >= 8 && p.length <= 200 && /\p{L}/u.test(p) && /\d/.test(p);
export function alanHatasi(alanlar) {
  const dolu = Object.fromEntries(Object.entries(alanlar).filter(([, v]) => v));
  if (Object.keys(dolu).length) throw new Hata(422, 'Lütfen işaretli alanları kontrol ediniz.', dolu);
}
/** "1.249,90" ya da "1249.90" yazımını kuruşa çevirir; geçersizse null döner. */
export function kurus(v) {
  let s = String(v ?? '').trim();
  if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.');
  else if (/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '');
  return /^\d{1,7}(\.\d{1,2})?$/.test(s) ? Math.round(Number(s) * 100) : null;
}
export const sadelestir = (s) => s.toLocaleLowerCase('tr').replace(/ı/g, 'i').normalize('NFD').replace(/\p{M}/gu, '');
const slugYap = (s) => sadelestir(s).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'kayit';
export function bosSlug(tablo, ad) {
  const kok = slugYap(ad);
  let slug = kok;
  for (let i = 2; tek(`SELECT 1 FROM ${tablo} WHERE slug = ?`, slug); i++) slug = `${kok}-${i}`;
  return slug;
}
