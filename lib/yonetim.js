// Yönetim paneli: ürün, kategori, sipariş, müşteri ve rapor.
import { randomUUID } from 'node:crypto';
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { tek, hepsi, calistir, YUKLENEN } from './db.js';
import { M, alanHatasi, bosSlug, kurus, metin } from './dogrulama.js';
import { Hata, olusturuldu } from './hata.js';
import { SIRALAMA, altKimlikler, kategoriler, urunler } from './katalog.js';
import { KRITIK_STOK, SIRA, simdi } from './sabitler.js';
import { durumDegistir, siparisOku } from './siparis.js';

/* ---------- Yönetim ---------- */
function urunDogrula(g) {
  const fiyat = kurus(g.fiyat), eskiVar = metin(String(g.eski_fiyat ?? '')) !== '', eski = eskiVar ? kurus(g.eski_fiyat) : null;
  const stok = /^\d{1,6}$/.test(String(g.stok ?? '').trim()) ? Number(g.stok) : null;
  const u = {
    ad: metin(g.ad, 120), marka: metin(g.marka, 60), kategori_id: Number(g.kategori_id) || 0, aciklama: metin(g.aciklama, 2000),
    gorsel: metin(g.gorsel, 200), alt: metin(g.alt, 200),
  };
  alanHatasi({
    ad: !u.ad && M.bos, marka: !u.marka && M.bos, aciklama: !u.aciklama && M.bos, alt: !u.alt && 'Ekran okuyucular için görseli kısaca tarif ediniz.',
    kategori_id: !tek('SELECT 1 FROM kategori WHERE id = ?', u.kategori_id) && 'Lütfen bir kategori seçiniz.',
    fiyat: !fiyat && 'Lütfen 1249,90 biçiminde bir fiyat giriniz.',
    eski_fiyat: eskiVar && (!eski || eski <= fiyat) && 'Eski fiyat, satış fiyatından yüksek olmalıdır.',
    stok: stok === null && 'Stok 0 ya da daha büyük bir tam sayı olmalıdır.',
    gorsel: !/^\/(img\/urunler|yuklenen)\/[\w-]+\.(svg|png|jpg|webp)$/.test(u.gorsel) && 'Lütfen bir görsel seçiniz ya da yükleyiniz.',
  });
  const ozellikler = metin(g.ozellikler, 3000).split('\n').map((s) => s.split(':')).filter((s) => s.length > 1 && s[0].trim())
    .map(([a, ...b]) => [a.trim(), b.join(':').trim()]);
  return [u.ad, u.marka, u.kategori_id, fiyat, eski, stok, u.aciklama, JSON.stringify(ozellikler), u.gorsel, u.alt, g.one_cikan ? 1 : 0];
}
function kategoriDogrula(g, id) {
  const ad = metin(g.ad, 60), ust = g.ust_id ? Number(g.ust_id) : null;
  const liste = kategoriler();
  alanHatasi({
    ad: !ad && M.bos,
    ust_id: ust !== null && (!liste.some((k) => k.id === ust) || (id && altKimlikler(liste, id).has(ust))) && 'Bir kategori kendi altına taşınamaz.',
  });
  return [ad, ust];
}
export async function gorselYukle({ ham, res }) {
  const imza = ham.subarray(0, 12);
  const uzanti = imza.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])) ? 'png'
    : imza[0] === 0xff && imza[1] === 0xd8 && imza[2] === 0xff ? 'jpg'
      : imza.toString('latin1', 0, 4) === 'RIFF' && imza.toString('latin1', 8, 12) === 'WEBP' ? 'webp' : null;
  if (!uzanti) throw new Hata(422, 'Görsel PNG, JPG ya da WebP olmalıdır.');
  const ad = `${randomUUID()}.${uzanti}`;
  await writeFile(join(YUKLENEN, ad), ham);
  olusturuldu(res);
  return { gorsel: `/yuklenen/${ad}` };
}
export const urunVar = (id) => tek('SELECT id FROM urun WHERE id = ? AND aktif = 1', Number(id)) || (() => { throw new Hata(404, 'Ürün bulunamadı.'); })();
const kategoriVar = (id) => tek('SELECT id FROM kategori WHERE id = ?', Number(id)) || (() => { throw new Hata(404, 'Kategori bulunamadı.'); })();

export const yonetimYollari = [
  ['GET', 'admin/ozet', 'admin', () => ({
    ...tek(`SELECT COALESCE(SUM(toplam), 0) AS satis, COUNT(*) AS siparis FROM siparis WHERE durum <> 'iptal'`),
    bekleyen: tek(`SELECT COUNT(*) AS n FROM siparis WHERE durum IN ('alindi','hazirlaniyor')`).n,
    musteri: tek(`SELECT COUNT(*) AS n FROM kullanici WHERE rol = 'musteri'`).n,
    kritik: hepsi('SELECT id, ad, gorsel, stok FROM urun WHERE aktif = 1 AND stok <= ? ORDER BY stok, ad', KRITIK_STOK),
    son: hepsi('SELECT s.no, s.durum, s.toplam, s.tarih, k.ad AS musteri FROM siparis s JOIN kullanici k ON k.id = s.kullanici_id ORDER BY s.tarih DESC LIMIT 6'),
  })],
  ['GET', 'admin/urunler', 'admin', () => ({ urunler: urunler().sort(SIRALAMA.yeni).map((u) => ({ ...u, ozellikler: JSON.parse(u.ozellikler) })), kategoriler: kategoriler() })],
  ['POST', 'admin/urunler', 'admin', ({ g, res }) => {
    const u = urunDogrula(g);
    calistir(`INSERT INTO urun (ad, marka, kategori_id, fiyat, eski_fiyat, stok, aciklama, ozellikler, gorsel, alt, one_cikan, slug, tarih)
      VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`, ...u, bosSlug('urun', u[0]), simdi());
    olusturuldu(res);
    return {};
  }],
  ['PUT', 'admin/urunler/(\\d+)', 'admin', ({ g, p }) => {
    calistir('UPDATE urun SET ad=?, marka=?, kategori_id=?, fiyat=?, eski_fiyat=?, stok=?, aciklama=?, ozellikler=?, gorsel=?, alt=?, one_cikan=? WHERE id = ?', ...urunDogrula(g), urunVar(p[0]).id);
    return {};
  }],
  // Geçmiş siparişler bozulmasın diye ürün silinmez, satıştan kaldırılır.
  ['DELETE', 'admin/urunler/(\\d+)', 'admin', ({ p }) => { calistir('UPDATE urun SET aktif = 0 WHERE id = ?', urunVar(p[0]).id); return {}; }],
  ['POST', 'admin/gorsel', 'admin', gorselYukle],
  ['POST', 'admin/kategoriler', 'admin', ({ g, res }) => {
    const [ad, ust] = kategoriDogrula(g);
    calistir('INSERT INTO kategori (ad, slug, ust_id) VALUES (?,?,?)', ad, bosSlug('kategori', ad), ust);
    olusturuldu(res);
    return {};
  }],
  ['PUT', 'admin/kategoriler/(\\d+)', 'admin', ({ g, p }) => {
    const { id } = kategoriVar(p[0]);
    calistir('UPDATE kategori SET ad = ?, ust_id = ? WHERE id = ?', ...kategoriDogrula(g, id), id);
    return {};
  }],
  ['DELETE', 'admin/kategoriler/(\\d+)', 'admin', ({ p }) => {
    const { id } = kategoriVar(p[0]);
    if (tek('SELECT 1 FROM kategori WHERE ust_id = ?', id)) throw new Hata(409, 'Önce alt kategorileri silmeli ya da taşımalısınız.');
    if (tek('SELECT 1 FROM urun WHERE kategori_id = ? AND aktif = 1', id)) throw new Hata(409, 'Bu kategoride ürün var. Önce ürünleri başka bir kategoriye taşıyınız.');
    if (tek('SELECT 1 FROM urun WHERE kategori_id = ?', id)) throw new Hata(409, 'Bu kategori geçmiş siparişlerdeki ürünlere bağlı olduğu için silinemez.');
    calistir('DELETE FROM kategori WHERE id = ?', id);
    return {};
  }],
  ['GET', 'admin/siparisler', 'admin', () => ({
    siparisler: hepsi('SELECT s.*, k.ad AS musteri, k.eposta FROM siparis s JOIN kullanici k ON k.id = s.kullanici_id ORDER BY s.tarih DESC').map(siparisOku),
  })],
  ['PUT', 'admin/siparisler/(\\d+)', 'admin', ({ g, p }) => {
    const s = tek('SELECT * FROM siparis WHERE no = ?', p[0]);
    if (!s) throw new Hata(404, 'Sipariş bulunamadı.');
    if (g.durum !== 'iptal' && !SIRA.includes(g.durum)) throw new Hata(422, 'Geçersiz sipariş durumu.');
    durumDegistir(s, g.durum);
    return {};
  }],
  ['GET', 'admin/musteriler', 'admin', () => ({
    musteriler: hepsi(`SELECT k.id, k.ad, k.eposta, k.telefon, k.tarih, COUNT(s.id) AS siparis, COALESCE(SUM(s.toplam), 0) AS harcama
      FROM kullanici k LEFT JOIN siparis s ON s.kullanici_id = k.id AND s.durum <> 'iptal' WHERE k.rol = 'musteri' GROUP BY k.id ORDER BY k.tarih DESC`),
  })],
  ['GET', 'admin/raporlar', 'admin', () => ({
    urunler: hepsi(`SELECT k.ad, SUM(k.adet) AS adet, SUM(k.adet * k.fiyat) AS tutar FROM siparis_kalem k JOIN siparis s ON s.id = k.siparis_id
      WHERE s.durum <> 'iptal' GROUP BY k.urun_id ORDER BY tutar DESC LIMIT 20`),
    kategoriler: hepsi(`SELECT c.ad, SUM(k.adet) AS adet, SUM(k.adet * k.fiyat) AS tutar FROM siparis_kalem k JOIN siparis s ON s.id = k.siparis_id
      JOIN urun u ON u.id = k.urun_id JOIN kategori c ON c.id = u.kategori_id WHERE s.durum <> 'iptal' GROUP BY c.id ORDER BY tutar DESC`),
    aylar: hepsi(`SELECT substr(tarih, 1, 7) AS ay, COUNT(*) AS siparis, SUM(toplam) AS tutar FROM siparis WHERE durum <> 'iptal' GROUP BY ay ORDER BY ay DESC LIMIT 12`),
  })],
];
