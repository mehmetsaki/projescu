// Sayfaların ortak parçaları: ürün kartı, hesap dökümü, adres formu.
import { kac, tl, ikon, alan, KURAL } from './ortak.js';
import { durumu } from './durum.js';

/* ---------- Ortak parçalar ---------- */
export const indirimOrani = (u) => Math.round((1 - u.fiyat / u.eski_fiyat) * 100);
export function stok(u) {
  if (!u.stok) return `<span class="stok yok">${ikon('carpi')}Tükendi</span>`;
  if (u.stok <= 5) return `<span class="stok az">${ikon('unlem')}Son ${u.stok} ürün</span>`;
  return `<span class="stok var">${ikon('tik')}Stokta</span>`;
}
export const favDugme = (u, sinif) => { const s = durumu.favoriler.has(u.id); return `<button class="ikon-dugme ${sinif}" data-favori="${u.id}" aria-pressed="${s}" aria-label="${kac(u.ad)}: favorilere ekle">${ikon('kalp')}</button>`; };
export const yildizlar = (p) => `<span class="yildiz" role="img" aria-label="5 üzerinden ${p.toLocaleString('tr-TR', { maximumFractionDigits: 1 })}">${[1, 2, 3, 4, 5].map((i) => ikon('yildiz', i <= Math.round(p) ? 'dolu' : '')).join('')}</span>`;

export const gorulen = new Map();
function urunKarti(u) {
  gorulen.set(u.id, u);
  return `<li class="urun ${u.stok ? '' : 'yok'}">
    <div class="urun-sahne"><img src="${u.gorsel}" alt="${kac(u.alt)}" loading="lazy" width="400" height="400"></div>
    ${u.eski_fiyat ? `<span class="indirim">%${indirimOrani(u)} indirim</span>` : ''}${favDugme(u, 'kalp')}
    <div class="urun-bilgi"><h3><a href="/urun/${u.slug}">${kac(u.ad)}</a></h3><p class="marka">${kac(u.marka)}</p><p class="etiket"><b>${tl(u.fiyat)}</b>${u.eski_fiyat ? `<s><span class="gizli">Eski fiyat </span>${tl(u.eski_fiyat)}</s>` : ''}</p>${stok(u)}
      <button class="dugme al kucuk" data-ekle="${u.id}" ${u.stok ? '' : 'disabled'} aria-label="${kac(u.ad)}: ${u.stok ? 'Sepete Ekle' : 'Tükendi'}">${u.stok ? 'Sepete Ekle' : 'Tükendi'}</button></div></li>`;
}
export const raf = (liste) => `<ul class="raf">${liste.map(urunKarti).join('')}</ul>`;
export const bos = (baslik, yazi, dugme = '') => `<div class="bos"><h2>${baslik}</h2><p>${yazi}</p>${dugme}</div>`;
export const kucukSahne = (k) => `<span class="kucuk-sahne"><img src="${k.gorsel}" alt="${kac(k.alt || k.ad)}"></span>`;

export function hesapDokumu(h) {
  return `<dl class="hesap"><div><dt>Ara toplam</dt><dd>${tl(h.araToplam)}</dd></div>
    ${h.indirim ? `<div><dt>Kupon ${h.kupon ? `(${kac(h.kupon.kod)})` : ''}</dt><dd>−${tl(h.indirim)}</dd></div>` : ''}
    <div><dt>Kargo</dt><dd>${h.kargo ? tl(h.kargo) : 'Ücretsiz'}</dd></div>
    <div class="genel"><dt>Genel toplam</dt><dd>${tl(h.toplam)}</dd></div>
    <div class="kucuk"><dt>Toplama dahil KDV (%${h.kdvOrani ?? 20})</dt><dd>${tl(h.kdv ?? h.toplam - Math.round(h.toplam / 1.2))}</dd></div></dl>`;
}

export const adresFormu = (a = {}) => `${alan({ ad: 'baslik', etiket: 'Adres başlığı', deger: a.baslik, ozellik: 'maxlength="40" placeholder="Ev, iş…"' })}
  ${alan({ ad: 'ad', etiket: 'Teslim alacak kişi', deger: a.ad ?? durumu.kullanici.ad, ozellik: 'autocomplete="name" maxlength="80"' })}
  ${alan({ ad: 'telefon', etiket: 'Cep telefonu', tip: 'tel', deger: a.telefon ?? durumu.kullanici.telefon, ipucu: 'Örnek: 05xx xxx xx xx', ozellik: 'autocomplete="tel"' })}
  ${alan({ ad: 'il', etiket: 'İl', deger: a.il, ozellik: 'autocomplete="address-level1" maxlength="40"' })}
  ${alan({ ad: 'ilce', etiket: 'İlçe', deger: a.ilce, ozellik: 'autocomplete="address-level2" maxlength="40"' })}
  ${alan({ ad: 'satir', etiket: 'Açık adres', tip: 'textarea', deger: a.satir, ipucu: 'Mahalle, sokak, kapı ve daire numarası', sinif: 'tam', ozellik: 'autocomplete="street-address" maxlength="300"' })}`;
export const adresKurallari = { telefon: KURAL.telefon, satir: (v) => v.trim().length >= 10 || 'Lütfen mahalle, sokak ve kapı numarasını yazınız.' };
export const adresYazi = (a) => `${kac(a.ad)}<br>${kac(a.satir)}<br>${kac(a.ilce)} / ${kac(a.il)}<br>${kac(a.telefon)}`;
