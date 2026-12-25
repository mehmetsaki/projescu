// Sepet hesabı, ödeme denetimi, sipariş verme ve sipariş durumu.
import { randomInt } from 'node:crypto';
import { tek, hepsi, calistir, islem } from './db.js';
import { M, alanHatasi, metin, telefonDuzelt } from './dogrulama.js';
import { Hata, olusturuldu } from './hata.js';
import { KARGO, KDV, SIRA, UCRETSIZ_KARGO, simdi } from './sabitler.js';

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

export function adresDogrula(g) {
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

export function siparisOku(s) {
  if (!s) throw new Hata(404, 'Sipariş bulunamadı.');
  const { anahtar, kullanici_id, ...kalan } = s;
  return {
    ...kalan, adres: JSON.parse(s.adres),
    kalemler: hepsi(`SELECT k.urun_id, k.ad, k.gorsel, k.fiyat, k.adet, u.slug, u.aktif FROM siparis_kalem k JOIN urun u ON u.id = k.urun_id WHERE k.siparis_id = ? ORDER BY k.id`, s.id),
    olaylar: hepsi('SELECT durum, tarih FROM siparis_olay WHERE siparis_id = ? ORDER BY id', s.id),
  };
}

function siparisVer({ g, res, kullanici }) {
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
      calistir('INSERT INTO siparis_kalem (siparis_id, urun_id, ad, gorsel, fiyat, adet) VALUES (?,?,?,?,?,?)', id, u.id, u.ad, u.gorsel, u.fiyat, u.adet);
      calistir('UPDATE urun SET stok = stok - ? WHERE id = ?', u.adet, u.id);
    }
    calistir('INSERT INTO siparis_olay (siparis_id, durum, tarih) VALUES (?,?,?)', id, 'alindi', tarih);
    olusturuldu(res);
    return { no };
  });
}

export function durumDegistir(s, durum) {
  if (s.durum === 'iptal') throw new Hata(409, 'İptal edilen siparişin durumu değiştirilemez.');
  if (durum !== 'iptal' && SIRA.indexOf(durum) <= SIRA.indexOf(s.durum)) throw new Hata(409, 'Sipariş yalnızca sonraki bir aşamaya alınabilir.');
  islem(() => {
    const takip = s.takip_no || (SIRA.indexOf(durum) >= 2 ? 'B2C' + randomInt(1e9, 1e10) : null);
    calistir('UPDATE siparis SET durum = ?, takip_no = ? WHERE id = ?', durum, takip, s.id);
    calistir('INSERT INTO siparis_olay (siparis_id, durum, tarih) VALUES (?,?,?)', s.id, durum, simdi());
    if (durum === 'iptal') {
      for (const k of hepsi('SELECT urun_id, adet FROM siparis_kalem WHERE siparis_id = ?', s.id)) calistir('UPDATE urun SET stok = stok + ? WHERE id = ?', k.adet, k.urun_id);
    }
  });
}

export const siparisYollari = [
  ['POST', 'sepet', 'herkes', ({ g, kullanici }) => sepetHesapla(g, kullanici)],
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
];
