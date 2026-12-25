// JSON arayüzü: yolları birleştirir; yetki, gövde okuma ve hata yanıtlarını yönetir.
// İş kuralları alan modüllerindedir (katalog, siparis, uyelik, hesap, yonetim).
import { Hata } from './hata.js';
import { oturumdakiKullanici } from './oturum.js';
import { katalogYollari } from './katalog.js';
import { siparisYollari } from './siparis.js';
import { uyelikYollari } from './uyelik.js';
import { hesapYollari } from './hesap.js';
import { yonetimYollari, gorselYukle } from './yonetim.js';

export { Hata, oturumdakiKullanici };

/* ---------- Yollar: [yöntem, yol, yetki, işleyici] ---------- */
const YOLLAR = [...katalogYollari, ...siparisYollari, ...uyelikYollari, ...hesapYollari, ...yonetimYollari]
  .map(([yontem, yol, yetki, is]) => ({ yontem, desen: new RegExp(`^/api/${yol}$`), yetki, is }));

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
    const veri = await y.is({ req, res, g, ham, p, sorgu, kullanici });
    // Kayıt oluşturan işleyiciler res.statusCode değerini 201 yapar; diğerleri 200 döner.
    gonder(res, res.statusCode, veri);
  } catch (e) {
    if (e instanceof Hata) return gonder(res, e.kod, { hata: e.message, alanlar: e.alanlar });
    console.error(e);
    gonder(res, 500, { hata: 'İşleminiz şu anda gerçekleştirilemiyor. Lütfen birkaç dakika sonra tekrar deneyiniz.' });
  }
}
