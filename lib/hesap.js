// Üyeye ait adres, favori ve yorum işlemleri.
import { hepsi, calistir } from './db.js';
import { alanHatasi, metin } from './dogrulama.js';
import { Hata, olusturuldu } from './hata.js';
import { kart, satinAldi, urunler } from './katalog.js';
import { simdi } from './sabitler.js';
import { adresDogrula } from './siparis.js';
import { urunVar } from './yonetim.js';

export const hesapYollari = [
  ['GET', 'adresler', 'uye', ({ kullanici }) => ({ adresler: hepsi('SELECT * FROM adres WHERE kullanici_id = ? ORDER BY id', kullanici.id) })],
  ['POST', 'adresler', 'uye', ({ g, res, kullanici }) => {
    const a = adresDogrula(g);
    const id = Number(calistir('INSERT INTO adres (kullanici_id, baslik, ad, telefon, il, ilce, satir) VALUES (?,?,?,?,?,?,?)', kullanici.id, ...Object.values(a)).lastInsertRowid);
    olusturuldu(res);
    return { id };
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
  ['PUT', 'favoriler/(\\d+)', 'uye', ({ p, res, kullanici }) => {
    if (calistir('INSERT OR IGNORE INTO favori VALUES (?,?)', kullanici.id, urunVar(p[0]).id).changes) olusturuldu(res);
    return {};
  }],
  ['DELETE', 'favoriler/(\\d+)', 'uye', ({ p, kullanici }) => { calistir('DELETE FROM favori WHERE kullanici_id = ? AND urun_id = ?', kullanici.id, Number(p[0])); return {}; }],
  ['POST', 'yorumlar/(\\d+)', 'uye', ({ g, p, res, kullanici }) => {
    const { id } = urunVar(p[0]), puan = Number(g.puan), yazi = metin(g.metin, 1000);
    alanHatasi({ puan: !(Number.isInteger(puan) && puan >= 1 && puan <= 5) && 'Lütfen 1 ile 5 arasında bir puan seçiniz.', metin: yazi.length < 5 && 'Lütfen birkaç kelimelik bir yorum yazınız.' });
    if (!satinAldi(kullanici, id)) throw new Hata(403, 'Yalnızca teslim aldığınız ürünlere yorum yapabilirsiniz.');
    if (!calistir('INSERT OR IGNORE INTO yorum (urun_id, kullanici_id, puan, metin, tarih) VALUES (?,?,?,?,?)', id, kullanici.id, puan, yazi, simdi()).changes) throw new Hata(409, 'Bu ürüne daha önce yorum yaptınız.');
    olusturuldu(res);
    return {};
  }],
];
