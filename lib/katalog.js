// Ürün listeleme, arama, ürün ayrıntısı ve kategori ağacı.
import { tek, hepsi } from './db.js';
import { kurus, metin, sadelestir } from './dogrulama.js';
import { Hata } from './hata.js';
import { gorunen } from './uyelik.js';

/* ---------- Katalog ---------- */
const URUN_SQL = `SELECT u.*, k.ad AS kategori, k.slug AS kategori_slug,
  (SELECT COALESCE(SUM(sk.adet), 0) FROM siparis_kalem sk JOIN siparis s ON s.id = sk.siparis_id WHERE sk.urun_id = u.id AND s.durum <> 'iptal') AS satilan,
  (SELECT AVG(puan) FROM yorum y WHERE y.urun_id = u.id) AS puan,
  (SELECT COUNT(*) FROM yorum y WHERE y.urun_id = u.id) AS yorum_sayisi
  FROM urun u JOIN kategori k ON k.id = u.kategori_id WHERE u.aktif = 1`;
export const urunler = () => hepsi(URUN_SQL);
export const kart = ({ aciklama, ozellikler, aktif, ...u }) => u;

export function kategoriler() {
  return hepsi(`SELECT k.*, (SELECT COUNT(*) FROM urun u WHERE u.kategori_id = k.id AND u.aktif = 1) AS urun_sayisi
    FROM kategori k ORDER BY k.id`);
}
export function altKimlikler(liste, id) {
  const sonuc = new Set([id]);
  for (let boy = 0; boy !== sonuc.size;) {
    boy = sonuc.size;
    for (const k of liste) if (sonuc.has(k.ust_id)) sonuc.add(k.id);
  }
  return sonuc;
}

export const SIRALAMA = {
  artan: (a, b) => a.fiyat - b.fiyat,
  azalan: (a, b) => b.fiyat - a.fiyat,
  yeni: (a, b) => b.tarih.localeCompare(a.tarih),
  satan: (a, b) => b.satilan - a.satilan || b.one_cikan - a.one_cikan,
};
function urunListele({ sorgu }) {
  let liste = urunler();
  const kategori = sorgu.get('kategori');
  if (kategori) {
    const hepsiK = kategoriler();
    const k = hepsiK.find((x) => x.slug === kategori);
    if (!k) throw new Hata(404, 'Aradığınız kategori bulunamadı.');
    const kimlikler = altKimlikler(hepsiK, k.id);
    liste = liste.filter((u) => kimlikler.has(u.kategori_id));
  }
  const q = sadelestir(metin(sorgu.get('q') || '', 80));
  if (q) {
    const kelimeler = q.split(/\s+/);
    liste = liste.filter((u) => {
      const alan = sadelestir(`${u.ad} ${u.marka} ${u.kategori} ${u.aciklama}`);
      return kelimeler.every((w) => alan.includes(w));
    });
    // Adında geçenler, yalnızca açıklamasında geçenlerden önce gelir.
    liste.sort((a, b) => sadelestir(b.ad).includes(q) - sadelestir(a.ad).includes(q));
  }
  if (sorgu.get('one') === '1') liste = liste.filter((u) => u.one_cikan);
  if (sorgu.get('indirim') === '1') liste = liste.filter((u) => u.eski_fiyat);
  const markalar = [...new Set(liste.map((u) => u.marka))].sort((a, b) => a.localeCompare(b, 'tr'));

  const enAz = kurus(sorgu.get('min')), enCok = kurus(sorgu.get('max'));
  const secili = sorgu.getAll('marka');
  if (enAz !== null) liste = liste.filter((u) => u.fiyat >= enAz);
  if (enCok !== null) liste = liste.filter((u) => u.fiyat <= enCok);
  if (secili.length) liste = liste.filter((u) => secili.includes(u.marka));
  if (sorgu.get('stok') === '1') liste = liste.filter((u) => u.stok > 0);
  const sirala = SIRALAMA[sorgu.get('sirala')] || (q ? null : SIRALAMA.satan);
  if (sirala) liste.sort(sirala);
  return { urunler: liste.map(kart), markalar };
}

export function satinAldi(kullanici, urunId) {
  return !!tek(`SELECT 1 FROM siparis s JOIN siparis_kalem k ON k.siparis_id = s.id
    WHERE s.kullanici_id = ? AND k.urun_id = ? AND s.durum = 'teslim'`, kullanici.id, urunId);
}
function urunDetay({ p, kullanici }) {
  const tum = urunler();
  const u = tum.find((x) => x.slug === p[0]);
  if (!u) throw new Hata(404, 'Bu ürün artık satışta değil.');
  const yorumlar = hepsi(`SELECT y.puan, y.metin, y.tarih, k.ad, y.kullanici_id FROM yorum y JOIN kullanici k ON k.id = y.kullanici_id
    WHERE y.urun_id = ? ORDER BY y.tarih DESC`, u.id);
  const yorumladi = !!kullanici && yorumlar.some((y) => y.kullanici_id === kullanici.id);
  const digerleri = tum.filter((x) => x.id !== u.id && x.stok > 0);
  const benzer = [...digerleri.filter((x) => x.kategori_id === u.kategori_id), ...digerleri.filter((x) => x.kategori_id !== u.kategori_id && x.marka === u.marka)].slice(0, 4);
  return {
    urun: { ...u, ozellikler: JSON.parse(u.ozellikler) },
    // Soyadı gizlenir: "Deniz Örnek" -> "Deniz Ö."
    yorumlar: yorumlar.map(({ kullanici_id, ad, ...y }) => ({ ...y, ad: ad.split(' ').map((s, i) => (i ? s[0] + '.' : s)).join(' ') })),
    yorumYapabilir: !!kullanici && !yorumladi && satinAldi(kullanici, u.id),
    benzer: benzer.map(kart),
  };
}

export const katalogYollari = [
  ['GET', 'baslangic', 'herkes', ({ kullanici }) => ({
    kullanici: gorunen(kullanici), kategoriler: kategoriler(),
    favoriler: kullanici ? hepsi('SELECT urun_id FROM favori WHERE kullanici_id = ?', kullanici.id).map((f) => f.urun_id) : [],
  })],
  ['GET', 'urunler', 'herkes', urunListele],
  ['GET', 'urunler/([\\w-]+)', 'herkes', urunDetay],
];
