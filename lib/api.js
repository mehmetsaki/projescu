// JSON arayüzü: bütün doğrulama, yetki ve sipariş kuralları burada uygulanır.
import { randomBytes, randomInt, randomUUID } from 'node:crypto';
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { tek, hepsi, calistir, islem, parolaOzetle, parolaDogru, ozetle, YUKLENEN } from './db.js';

export class Hata extends Error {
  constructor(kod, mesaj, alanlar) { super(mesaj); this.kod = kod; this.alanlar = alanlar; }
}

const KDV = 20;
const KARGO = 7990;
const UCRETSIZ_KARGO = 150000;
const KRITIK_STOK = 5;
const SIRA = ['alindi', 'hazirlaniyor', 'kargoda', 'dagitimda', 'teslim'];
const simdi = () => new Date().toISOString();

/* ---------- Oturum ---------- */
const CEREZ = 'b2c_oturum';
const cerezOku = (req) => (req.headers.cookie || '').split(';').map((c) => c.trim())
  .find((c) => c.startsWith(CEREZ + '='))?.slice(CEREZ.length + 1);

export function oturumdakiKullanici(req) {
  const jeton = cerezOku(req);
  if (!jeton) return null;
  return tek(`SELECT k.id, k.ad, k.eposta, k.telefon, k.rol FROM oturum o JOIN kullanici k ON k.id = o.kullanici_id
    WHERE o.ozet = ? AND o.bitis > ?`, ozetle(jeton), Date.now()) || null;
}
function cerezYaz(res, deger, omur) {
  const guvenli = process.env.HTTPS === '1' ? '; Secure' : '';
  res.setHeader('Set-Cookie', `${CEREZ}=${deger}; Path=/; HttpOnly; SameSite=Lax${guvenli}${omur === null ? '' : `; Max-Age=${omur}`}`);
}
function oturumAc(res, id, hatirla) {
  const jeton = randomBytes(32).toString('base64url');
  const gun = hatirla ? 30 : 1;
  calistir('DELETE FROM oturum WHERE bitis < ?', Date.now());
  calistir('INSERT INTO oturum VALUES (?,?,?)', ozetle(jeton), id, Date.now() + gun * 864e5);
  cerezYaz(res, jeton, hatirla ? gun * 86400 : null);
}

// Art arda hatalı girişleri yavaşlatır.
const denemeler = new Map();
function denemeKontrol(anahtar) {
  const d = denemeler.get(anahtar);
  if (d && d.bitis < Date.now()) denemeler.delete(anahtar);
  else if (d?.sayi >= 8) throw new Hata(429, 'Çok fazla hatalı deneme yapıldı. Lütfen 15 dakika sonra tekrar deneyiniz.');
}
function denemeYaz(anahtar) {
  if (denemeler.size > 5000) denemeler.clear();
  const d = denemeler.get(anahtar) || { sayi: 0 };
  denemeler.set(anahtar, { sayi: d.sayi + 1, bitis: Date.now() + 9e5 });
}

/* ---------- Doğrulama ---------- */
const metin = (v, enCok = 200) => (typeof v === 'string' ? v.trim().slice(0, enCok) : '');
const telefonDuzelt = (v) => {
  const r = metin(v, 30).replace(/\D/g, '').replace(/^90/, '').replace(/^0/, '');
  return /^5\d{9}$/.test(r) ? '0' + r : '';
};
const eposta = (v) => metin(v, 254).toLowerCase();
const epostaGecerli = (v) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v);
const M = {
  bos: 'Bu alan zorunludur.',
  eposta: 'Lütfen geçerli bir e-posta adresi giriniz.',
  telefon: 'Lütfen 05xx xxx xx xx biçiminde bir cep telefonu giriniz.',
  parola: 'Parola en az 8 karakter olmalı, en az bir harf ve bir rakam içermelidir.',
};
const parolaGecerli = (p) => typeof p === 'string' && p.length >= 8 && p.length <= 200 && /\p{L}/u.test(p) && /\d/.test(p);
function alanHatasi(alanlar) {
  const dolu = Object.fromEntries(Object.entries(alanlar).filter(([, v]) => v));
  if (Object.keys(dolu).length) throw new Hata(422, 'Lütfen işaretli alanları kontrol ediniz.', dolu);
}
/** "1.249,90" ya da "1249.90" yazımını kuruşa çevirir; geçersizse null döner. */
function kurus(v) {
  let s = String(v ?? '').trim();
  if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.');
  else if (/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '');
  return /^\d{1,7}(\.\d{1,2})?$/.test(s) ? Math.round(Number(s) * 100) : null;
}
const sadelestir = (s) => s.toLocaleLowerCase('tr').replace(/ı/g, 'i').normalize('NFD').replace(/\p{M}/gu, '');
const slugYap = (s) => sadelestir(s).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'kayit';
function bosSlug(tablo, ad) {
  const kok = slugYap(ad);
  let slug = kok;
  for (let i = 2; tek(`SELECT 1 FROM ${tablo} WHERE slug = ?`, slug); i++) slug = `${kok}-${i}`;
  return slug;
}

/* ---------- Katalog ---------- */
const URUN_SQL = `SELECT u.*, k.ad AS kategori, k.slug AS kategori_slug,
  (SELECT COALESCE(SUM(sk.adet), 0) FROM siparis_kalem sk JOIN siparis s ON s.id = sk.siparis_id WHERE sk.urun_id = u.id AND s.durum <> 'iptal') AS satilan,
  (SELECT AVG(puan) FROM yorum y WHERE y.urun_id = u.id) AS puan,
  (SELECT COUNT(*) FROM yorum y WHERE y.urun_id = u.id) AS yorum_sayisi
  FROM urun u JOIN kategori k ON k.id = u.kategori_id WHERE u.aktif = 1`;
const urunler = () => hepsi(URUN_SQL);
const kart = ({ aciklama, ozellikler, aktif, ...u }) => u;

function kategoriler() {
  return hepsi(`SELECT k.*, (SELECT COUNT(*) FROM urun u WHERE u.kategori_id = k.id AND u.aktif = 1) AS urun_sayisi
    FROM kategori k ORDER BY k.id`);
}
function altKimlikler(liste, id) {
  const sonuc = new Set([id]);
  for (let boy = 0; boy !== sonuc.size;) {
    boy = sonuc.size;
    for (const k of liste) if (sonuc.has(k.ust_id)) sonuc.add(k.id);
  }
  return sonuc;
}

const SIRALAMA = {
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

function satinAldi(kullanici, urunId) {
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

/* ---------- Sepet ve sipariş ---------- */
function sepetHesapla(govde, kullanici) {
  const istenen = new Map();
  for (const s of Array.isArray(govde.urunler) ? govde.urunler.slice(0, 100) : []) {
    const id = Number(s?.id), adet = Number(s?.adet);
    if (Number.isInteger(id) && Number.isInteger(adet) && adet > 0) istenen.set(id, Math.min(adet, 999));
  }
  const satirlar = [], uyarilar = [];
  for (const [id, adet] of istenen) {
    const u = tek('SELECT id, ad, slug, marka, gorsel, alt, fiyat, stok FROM urun WHERE id = ? AND aktif = 1', id);
    if (!u) { uyarilar.push('Sepetinizdeki bir ürün satıştan kaldırıldığı için sepetten çıkarıldı.'); continue; }
    if (!u.stok) { uyarilar.push(`${u.ad} tükendiği için sepetten çıkarıldı.`); continue; }
    if (adet > u.stok) uyarilar.push(`${u.ad} için stokta ${u.stok} adet var, sepet buna göre güncellendi.`);
    const gecerli = Math.min(adet, u.stok);
    satirlar.push({ ...u, adet: gecerli, tutar: u.fiyat * gecerli });
  }
  const araToplam = satirlar.reduce((t, s) => t + s.tutar, 0);
  const kod = metin(govde.kupon, 40).toLocaleUpperCase('en');
  let kupon = null, kuponHatasi = null, indirim = 0;
  if (kod) {
    const k = tek('SELECT * FROM kupon WHERE kod = ?', kod);
    if (!k) kuponHatasi = 'Bu kupon kodu geçerli değil.';
    else if (k.ilk_siparis && kullanici && tek(`SELECT 1 FROM siparis WHERE kullanici_id = ? AND durum <> 'iptal'`, kullanici.id)) kuponHatasi = 'Bu kupon yalnızca ilk siparişte kullanılabilir.';
    else { kupon = { kod: k.kod, yuzde: k.yuzde }; indirim = Math.round(araToplam * k.yuzde / 100); }
  }
  const kargo = !satirlar.length || araToplam - indirim >= UCRETSIZ_KARGO ? 0 : KARGO;
  const toplam = araToplam - indirim + kargo;
  return {
    satirlar, uyarilar, araToplam, indirim, kargo, toplam, kdv: toplam - Math.round(toplam * 100 / (100 + KDV)),
    kdvOrani: KDV, ucretsizKargoya: kargo ? UCRETSIZ_KARGO - (araToplam - indirim) : 0, kupon, kuponHatasi,
  };
}

function adresDogrula(g) {
  const a = { baslik: metin(g.baslik, 40), ad: metin(g.ad, 80), telefon: telefonDuzelt(g.telefon), il: metin(g.il, 40), ilce: metin(g.ilce, 40), satir: metin(g.satir, 300) };
  alanHatasi({
    baslik: !a.baslik && M.bos, ad: !a.ad && M.bos, telefon: !a.telefon && M.telefon, il: !a.il && M.bos, ilce: !a.ilce && M.bos,
    satir: a.satir.length < 10 && 'Lütfen mahalle, sokak ve kapı numarasını yazınız.',
  });
  return a;
}

// Gerçek ödeme altyapısı yok: yalnızca bilinen test kartları kabul edilir, kart bilgisi saklanmaz.
const TEST_KARTI = '4242424242424242', RED_KARTI = '4000000000000002';
function kartDogrula(k = {}) {
  const no = metin(k?.no, 30).replace(/\D/g, '');
  const [, ay, yil] = metin(k?.tarih, 7).match(/^(\d{2})\s*\/\s*(\d{2})$/) || [];
  const bugun = new Date();
  const tarihGecerli = ay >= 1 && ay <= 12 && new Date(2000 + Number(yil), Number(ay), 1) > bugun;
  alanHatasi({
    kartAd: !metin(k?.ad, 80) && M.bos,
    kartNo: no !== TEST_KARTI && no !== RED_KARTI && 'Mağaza test modunda. Lütfen yukarıdaki test kartını kullanınız.',
    kartTarih: !tarihGecerli && 'Lütfen geçerli bir son kullanma tarihi giriniz.',
    kartCvv: !/^\d{3}$/.test(metin(k?.cvv, 5)) && 'CVV 3 haneli olmalıdır.',
  });
  if (no === RED_KARTI) throw new Hata(402, 'Ödeme bankanız tarafından reddedildi. Lütfen başka bir kart deneyiniz.');
  return no.slice(-4);
}

function siparisOku(s) {
  if (!s) throw new Hata(404, 'Sipariş bulunamadı.');
  const { anahtar, kullanici_id, ...kalan } = s;
  return {
    ...kalan, adres: JSON.parse(s.adres),
    kalemler: hepsi(`SELECT k.urun_id, k.ad, k.gorsel, k.fiyat, k.adet, u.slug, u.aktif FROM siparis_kalem k JOIN urun u ON u.id = k.urun_id WHERE k.siparis_id = ?`, s.id),
    olaylar: hepsi('SELECT durum, tarih FROM siparis_olay WHERE siparis_id = ? ORDER BY rowid', s.id),
  };
}

function siparisVer({ g, kullanici }) {
  const anahtar = metin(g.anahtar, 60);
  if (anahtar.length < 16) throw new Hata(400, 'Sipariş isteği eksik. Lütfen sayfayı yenileyip tekrar deneyiniz.');
  const onceki = tek('SELECT no, kullanici_id FROM siparis WHERE anahtar = ?', anahtar);
  if (onceki) {
    if (onceki.kullanici_id !== kullanici.id) throw new Hata(409, 'Lütfen sayfayı yenileyip tekrar deneyiniz.');
    return { no: onceki.no };
  }
  const adres = tek('SELECT baslik, ad, telefon, il, ilce, satir FROM adres WHERE id = ? AND kullanici_id = ?', Number(g.adresId) || 0, kullanici.id);
  if (!adres) throw new Hata(422, 'Lütfen bir teslimat adresi seçiniz.');
  if (g.odeme !== 'kart' && g.odeme !== 'kapida') throw new Hata(422, 'Lütfen bir ödeme yöntemi seçiniz.');

  return islem(() => {
    const s = sepetHesapla(g, kullanici);
    if (!s.satirlar.length) throw new Hata(409, 'Sepetinizde satın alınabilecek ürün kalmadı.');
    if (s.uyarilar.length || s.kuponHatasi || s.toplam !== g.beklenenToplam) {
      throw new Hata(409, s.uyarilar[0] || s.kuponHatasi || 'Sepetinizdeki fiyatlar değişti. Lütfen yeni tutarı kontrol ediniz.');
    }
    const son4 = g.odeme === 'kart' ? kartDogrula(g.kart) : null;
    let no;
    do no = String(randomInt(10000, 1000000)); while (tek('SELECT 1 FROM siparis WHERE no = ?', no));
    const tarih = simdi();
    const id = calistir(`INSERT INTO siparis (no, anahtar, kullanici_id, durum, adres, odeme, kart_son4, ara_toplam, indirim, kargo, toplam, kupon, tarih)
      VALUES (?,?,?,'alindi',?,?,?,?,?,?,?,?,?)`, no, anahtar, kullanici.id, JSON.stringify(adres), g.odeme, son4,
    s.araToplam, s.indirim, s.kargo, s.toplam, s.kupon?.kod ?? null, tarih).lastInsertRowid;
    for (const u of s.satirlar) {
      calistir('INSERT INTO siparis_kalem VALUES (?,?,?,?,?,?)', id, u.id, u.ad, u.gorsel, u.fiyat, u.adet);
      calistir('UPDATE urun SET stok = stok - ? WHERE id = ?', u.adet, u.id);
    }
    calistir('INSERT INTO siparis_olay VALUES (?,?,?)', id, 'alindi', tarih);
    return { no };
  });
}

function durumDegistir(s, durum) {
  if (s.durum === 'iptal') throw new Hata(409, 'İptal edilen siparişin durumu değiştirilemez.');
  if (durum !== 'iptal' && SIRA.indexOf(durum) <= SIRA.indexOf(s.durum)) throw new Hata(409, 'Sipariş yalnızca sonraki bir aşamaya alınabilir.');
  islem(() => {
    const takip = s.takip_no || (SIRA.indexOf(durum) >= 2 ? 'B2C' + randomInt(1e9, 1e10) : null);
    calistir('UPDATE siparis SET durum = ?, takip_no = ? WHERE id = ?', durum, takip, s.id);
    calistir('INSERT INTO siparis_olay VALUES (?,?,?)', s.id, durum, simdi());
    if (durum === 'iptal') {
      for (const k of hepsi('SELECT urun_id, adet FROM siparis_kalem WHERE siparis_id = ?', s.id)) calistir('UPDATE urun SET stok = stok + ? WHERE id = ?', k.adet, k.urun_id);
    }
  });
}

/* ---------- Üyelik ---------- */
const gorunen = (k) => k && { id: k.id, ad: k.ad, eposta: k.eposta, telefon: k.telefon, ...(k.rol === 'admin' && { yonetici: true }) };

async function kayit({ g, res }) {
  const ad = metin(g.ad, 80), ep = eposta(g.eposta), tel = telefonDuzelt(g.telefon);
  alanHatasi({
    ad: !/\S+\s+\S+/.test(ad) && 'Lütfen adınızı ve soyadınızı yazınız.', eposta: !epostaGecerli(ep) && M.eposta,
    telefon: !tel && M.telefon, parola: !parolaGecerli(g.parola) && M.parola,
  });
  const ozet = await parolaOzetle(g.parola);
  if (tek('SELECT 1 FROM kullanici WHERE eposta = ?', ep)) alanHatasi({ eposta: 'Bu e-posta ile bir hesap var. Giriş yapabilir ya da parolanızı yenileyebilirsiniz.' });
  const id = Number(calistir('INSERT INTO kullanici (ad, eposta, telefon, parola, tarih) VALUES (?,?,?,?,?)', ad, ep, tel, ozet, simdi()).lastInsertRowid);
  oturumAc(res, id, false);
  return { kullanici: gorunen({ id, ad, eposta: ep, telefon: tel }) };
}

const SAHTE_OZET = await parolaOzetle(randomUUID());
async function giris({ g, req, res }) {
  const ep = eposta(g.eposta), parola = typeof g.parola === 'string' ? g.parola.slice(0, 200) : '';
  alanHatasi({ eposta: !epostaGecerli(ep) && M.eposta, parola: !parola && M.bos });
  const anahtar = `${req.socket.remoteAddress}|${ep}`;
  denemeKontrol(anahtar);
  const k = tek('SELECT * FROM kullanici WHERE eposta = ?', ep);
  // Hesap yoksa da aynı süre harcanır; e-postanın kayıtlı olup olmadığı anlaşılmaz.
  const dogru = await parolaDogru(parola, k?.parola || SAHTE_OZET);
  if (!k || !dogru) { denemeYaz(anahtar); throw new Hata(401, 'E-posta ya da parola hatalı.'); }
  denemeler.delete(anahtar);
  oturumAc(res, k.id, !!g.hatirla);
  return { kullanici: gorunen(k) };
}

function sifreUnuttum({ g, req }) {
  const ep = eposta(g.eposta);
  alanHatasi({ eposta: !epostaGecerli(ep) && M.eposta });
  const anahtar = `sifre|${req.socket.remoteAddress}`;
  denemeKontrol(anahtar);
  denemeYaz(anahtar);
  const k = tek('SELECT id FROM kullanici WHERE eposta = ?', ep);
  if (k) {
    const jeton = randomBytes(32).toString('base64url');
    calistir('DELETE FROM parola_sifirlama WHERE kullanici_id = ?', k.id);
    calistir('INSERT INTO parola_sifirlama VALUES (?,?,?)', ozetle(jeton), k.id, Date.now() + 36e5);
    // E-posta servisi sonraki faza bırakıldı; bağlantı şimdilik sunucu penceresine yazılır.
    console.log(`Parola yenileme bağlantısı (1 saat geçerli): /sifre-yenile?jeton=${jeton}`);
  }
  return {};
}
async function sifreYenile({ g }) {
  alanHatasi({ parola: !parolaGecerli(g.parola) && M.parola });
  const ozet = await parolaOzetle(g.parola);
  const jeton = ozetle(metin(g.jeton, 100));
  const s = tek('SELECT kullanici_id FROM parola_sifirlama WHERE ozet = ? AND bitis > ?', jeton, Date.now());
  if (!s) throw new Hata(410, 'Bu bağlantının süresi dolmuş. Lütfen yeni bir bağlantı isteyiniz.');
  islem(() => {
    calistir('UPDATE kullanici SET parola = ? WHERE id = ?', ozet, s.kullanici_id);
    calistir('DELETE FROM parola_sifirlama WHERE kullanici_id = ?', s.kullanici_id);
    calistir('DELETE FROM oturum WHERE kullanici_id = ?', s.kullanici_id);
  });
  return {};
}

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
async function gorselYukle({ ham }) {
  const imza = ham.subarray(0, 12);
  const uzanti = imza.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])) ? 'png'
    : imza[0] === 0xff && imza[1] === 0xd8 && imza[2] === 0xff ? 'jpg'
      : imza.toString('latin1', 0, 4) === 'RIFF' && imza.toString('latin1', 8, 12) === 'WEBP' ? 'webp' : null;
  if (!uzanti) throw new Hata(422, 'Görsel PNG, JPG ya da WebP olmalıdır.');
  const ad = `${randomUUID()}.${uzanti}`;
  await writeFile(join(YUKLENEN, ad), ham);
  return { gorsel: `/yuklenen/${ad}` };
}
const urunVar = (id) => tek('SELECT id FROM urun WHERE id = ? AND aktif = 1', Number(id)) || (() => { throw new Hata(404, 'Ürün bulunamadı.'); })();
const kategoriVar = (id) => tek('SELECT id FROM kategori WHERE id = ?', Number(id)) || (() => { throw new Hata(404, 'Kategori bulunamadı.'); })();

/* ---------- Yollar: [yöntem, yol, yetki, işleyici] ---------- */
const YOLLAR = [
  ['GET', 'baslangic', 'herkes', ({ kullanici }) => ({
    kullanici: gorunen(kullanici), kategoriler: kategoriler(),
    favoriler: kullanici ? hepsi('SELECT urun_id FROM favori WHERE kullanici_id = ?', kullanici.id).map((f) => f.urun_id) : [],
  })],
  ['GET', 'urunler', 'herkes', urunListele],
  ['GET', 'urunler/([\\w-]+)', 'herkes', urunDetay],
  ['POST', 'sepet', 'herkes', ({ g, kullanici }) => sepetHesapla(g, kullanici)],
  ['POST', 'kayit', 'herkes', kayit],
  ['POST', 'giris', 'herkes', giris],
  ['POST', 'cikis', 'herkes', ({ req, res }) => {
    const j = cerezOku(req);
    if (j) calistir('DELETE FROM oturum WHERE ozet = ?', ozetle(j));
    cerezYaz(res, '', 0);
    return {};
  }],
  ['POST', 'sifre-unuttum', 'herkes', sifreUnuttum],
  ['POST', 'sifre-yenile', 'herkes', sifreYenile],

  ['PUT', 'profil', 'uye', ({ g, kullanici }) => {
    const ad = metin(g.ad, 80), ep = eposta(g.eposta), tel = telefonDuzelt(g.telefon);
    alanHatasi({ ad: !/\S+\s+\S+/.test(ad) && 'Lütfen adınızı ve soyadınızı yazınız.', eposta: !epostaGecerli(ep) && M.eposta, telefon: !tel && M.telefon });
    if (tek('SELECT 1 FROM kullanici WHERE eposta = ? AND id <> ?', ep, kullanici.id)) alanHatasi({ eposta: 'Bu e-posta başka bir hesapta kullanılıyor.' });
    calistir('UPDATE kullanici SET ad = ?, eposta = ?, telefon = ? WHERE id = ?', ad, ep, tel, kullanici.id);
    return { kullanici: gorunen({ ...kullanici, ad, eposta: ep, telefon: tel }) };
  }],
  ['PUT', 'parola', 'uye', async ({ g, req, kullanici }) => {
    alanHatasi({ mevcut: !g.mevcut && M.bos, parola: !parolaGecerli(g.parola) && M.parola });
    const anahtar = `parola|${kullanici.id}`;
    denemeKontrol(anahtar);
    const { parola } = tek('SELECT parola FROM kullanici WHERE id = ?', kullanici.id);
    if (!await parolaDogru(String(g.mevcut).slice(0, 200), parola)) { denemeYaz(anahtar); alanHatasi({ mevcut: 'Mevcut parolanız hatalı.' }); }
    calistir('UPDATE kullanici SET parola = ? WHERE id = ?', await parolaOzetle(g.parola), kullanici.id);
    calistir('DELETE FROM oturum WHERE kullanici_id = ? AND ozet <> ?', kullanici.id, ozetle(cerezOku(req)));
    return {};
  }],
  ['GET', 'adresler', 'uye', ({ kullanici }) => ({ adresler: hepsi('SELECT * FROM adres WHERE kullanici_id = ? ORDER BY id', kullanici.id) })],
  ['POST', 'adresler', 'uye', ({ g, kullanici }) => {
    const a = adresDogrula(g);
    return { id: Number(calistir('INSERT INTO adres (kullanici_id, baslik, ad, telefon, il, ilce, satir) VALUES (?,?,?,?,?,?,?)', kullanici.id, ...Object.values(a)).lastInsertRowid) };
  }],
  ['PUT', 'adresler/(\\d+)', 'uye', ({ g, p, kullanici }) => {
    const a = adresDogrula(g);
    const { changes } = calistir('UPDATE adres SET baslik=?, ad=?, telefon=?, il=?, ilce=?, satir=? WHERE id = ? AND kullanici_id = ?', ...Object.values(a), Number(p[0]), kullanici.id);
    if (!changes) throw new Hata(404, 'Adres bulunamadı.');
    return { id: Number(p[0]) };
  }],
  ['DELETE', 'adresler/(\\d+)', 'uye', ({ p, kullanici }) => { calistir('DELETE FROM adres WHERE id = ? AND kullanici_id = ?', Number(p[0]), kullanici.id); return {}; }],

  ['GET', 'favoriler', 'uye', ({ kullanici }) => {
    const f = new Set(hepsi('SELECT urun_id FROM favori WHERE kullanici_id = ?', kullanici.id).map((x) => x.urun_id));
    return { urunler: urunler().filter((u) => f.has(u.id)).map(kart) };
  }],
  ['PUT', 'favoriler/(\\d+)', 'uye', ({ p, kullanici }) => { calistir('INSERT OR IGNORE INTO favori VALUES (?,?)', kullanici.id, urunVar(p[0]).id); return {}; }],
  ['DELETE', 'favoriler/(\\d+)', 'uye', ({ p, kullanici }) => { calistir('DELETE FROM favori WHERE kullanici_id = ? AND urun_id = ?', kullanici.id, Number(p[0])); return {}; }],
  ['POST', 'yorumlar/(\\d+)', 'uye', ({ g, p, kullanici }) => {
    const { id } = urunVar(p[0]), puan = Number(g.puan), yazi = metin(g.metin, 1000);
    alanHatasi({ puan: !(Number.isInteger(puan) && puan >= 1 && puan <= 5) && 'Lütfen 1 ile 5 arasında bir puan seçiniz.', metin: yazi.length < 5 && 'Lütfen birkaç kelimelik bir yorum yazınız.' });
    if (!satinAldi(kullanici, id)) throw new Hata(403, 'Yalnızca teslim aldığınız ürünlere yorum yapabilirsiniz.');
    if (!calistir('INSERT OR IGNORE INTO yorum (urun_id, kullanici_id, puan, metin, tarih) VALUES (?,?,?,?,?)', id, kullanici.id, puan, yazi, simdi()).changes) throw new Hata(409, 'Bu ürüne daha önce yorum yaptınız.');
    return {};
  }],

  ['POST', 'siparisler', 'uye', siparisVer],
  ['GET', 'siparisler', 'uye', ({ kullanici }) => ({ siparisler: hepsi('SELECT * FROM siparis WHERE kullanici_id = ? ORDER BY tarih DESC', kullanici.id).map(siparisOku) })],
  ['GET', 'siparisler/(\\d+)', 'uye', ({ p, kullanici }) => ({ siparis: siparisOku(tek('SELECT * FROM siparis WHERE no = ? AND kullanici_id = ?', p[0], kullanici.id)) })],
  ['POST', 'siparisler/(\\d+)/iptal', 'uye', ({ p, kullanici }) => {
    const s = tek('SELECT * FROM siparis WHERE no = ? AND kullanici_id = ?', p[0], kullanici.id);
    if (!s) throw new Hata(404, 'Sipariş bulunamadı.');
    if (SIRA.indexOf(s.durum) > 1) throw new Hata(409, 'Kargoya verilen sipariş buradan iptal edilemez. Teslim aldıktan sonra iade edebilirsiniz.');
    durumDegistir(s, 'iptal');
    return {};
  }],

  ['GET', 'admin/ozet', 'admin', () => ({
    ...tek(`SELECT COALESCE(SUM(toplam), 0) AS satis, COUNT(*) AS siparis FROM siparis WHERE durum <> 'iptal'`),
    bekleyen: tek(`SELECT COUNT(*) AS n FROM siparis WHERE durum IN ('alindi','hazirlaniyor')`).n,
    musteri: tek(`SELECT COUNT(*) AS n FROM kullanici WHERE rol = 'musteri'`).n,
    kritik: hepsi('SELECT id, ad, gorsel, stok FROM urun WHERE aktif = 1 AND stok <= ? ORDER BY stok, ad', KRITIK_STOK),
    son: hepsi('SELECT s.no, s.durum, s.toplam, s.tarih, k.ad AS musteri FROM siparis s JOIN kullanici k ON k.id = s.kullanici_id ORDER BY s.tarih DESC LIMIT 6'),
  })],
  ['GET', 'admin/urunler', 'admin', () => ({ urunler: urunler().sort(SIRALAMA.yeni).map((u) => ({ ...u, ozellikler: JSON.parse(u.ozellikler) })), kategoriler: kategoriler() })],
  ['POST', 'admin/urunler', 'admin', ({ g }) => {
    const u = urunDogrula(g);
    calistir(`INSERT INTO urun (ad, marka, kategori_id, fiyat, eski_fiyat, stok, aciklama, ozellikler, gorsel, alt, one_cikan, slug, tarih)
      VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`, ...u, bosSlug('urun', u[0]), simdi());
    return {};
  }],
  ['PUT', 'admin/urunler/(\\d+)', 'admin', ({ g, p }) => {
    calistir('UPDATE urun SET ad=?, marka=?, kategori_id=?, fiyat=?, eski_fiyat=?, stok=?, aciklama=?, ozellikler=?, gorsel=?, alt=?, one_cikan=? WHERE id = ?', ...urunDogrula(g), urunVar(p[0]).id);
    return {};
  }],
  // Geçmiş siparişler bozulmasın diye ürün silinmez, satıştan kaldırılır.
  ['DELETE', 'admin/urunler/(\\d+)', 'admin', ({ p }) => { calistir('UPDATE urun SET aktif = 0 WHERE id = ?', urunVar(p[0]).id); return {}; }],
  ['POST', 'admin/gorsel', 'admin', gorselYukle],
  ['POST', 'admin/kategoriler', 'admin', ({ g }) => {
    const [ad, ust] = kategoriDogrula(g);
    calistir('INSERT INTO kategori (ad, slug, ust_id) VALUES (?,?,?)', ad, bosSlug('kategori', ad), ust);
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
].map(([yontem, yol, yetki, is]) => ({ yontem, desen: new RegExp(`^/api/${yol}$`), yetki, is }));

async function govdeOku(req, sinir) {
  const parcalar = [];
  let boy = 0;
  for await (const p of req) {
    boy += p.length;
    if (boy > sinir) throw new Hata(413, 'Gönderilen dosya çok büyük. En fazla 4 MB yükleyebilirsiniz.');
    parcalar.push(p);
  }
  return Buffer.concat(parcalar);
}

function gonder(res, kod, veri) {
  res.writeHead(kod, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(veri));
}

export async function apiCalistir(req, res, yol, sorgu) {
  try {
    const uyan = YOLLAR.filter((y) => y.desen.test(yol));
    const y = uyan.find((x) => x.yontem === req.method);
    if (!y) throw new Hata(uyan.length ? 405 : 404, 'İstenen işlem bulunamadı.');
    const kullanici = oturumdakiKullanici(req);
    if (y.yetki !== 'herkes' && !kullanici) throw new Hata(401, 'Devam etmek için lütfen giriş yapınız.');
    if (y.yetki === 'admin' && kullanici.rol !== 'admin') throw new Hata(403, 'Bu sayfayı görüntülemek için yönetici yetkiniz bulunmamaktadır.');

    let g = {}, ham;
    if (req.method !== 'GET') {
      // Başka sitelerden gelen istekleri reddet (CSRF).
      const koken = req.headers.origin;
      if (koken && URL.parse(koken)?.host !== req.headers.host) throw new Hata(403, 'İstek reddedildi.');
      const gorsel = y.is === gorselYukle;
      ham = await govdeOku(req, gorsel ? 4 * 1024 * 1024 : 100 * 1024);
      if (!gorsel && ham.length) {
        if (!req.headers['content-type']?.startsWith('application/json')) throw new Hata(415, 'İstek biçimi desteklenmiyor.');
        try { g = JSON.parse(ham.toString('utf8')); } catch { throw new Hata(400, 'İstek okunamadı.'); }
        if (!g || typeof g !== 'object') g = {};
      }
    }
    const p = yol.match(y.desen).slice(1);
    gonder(res, 200, await y.is({ req, res, g, ham, p, sorgu, kullanici }));
  } catch (e) {
    if (e instanceof Hata) return gonder(res, e.kod, { hata: e.message, alanlar: e.alanlar });
    console.error(e);
    gonder(res, 500, { hata: 'İşleminiz şu anda gerçekleştirilemiyor. Lütfen birkaç dakika sonra tekrar deneyiniz.' });
  }
}
