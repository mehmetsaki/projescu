// Kayıt, giriş, çıkış, parola yenileme ve profil.
import { randomBytes, randomUUID } from 'node:crypto';
import { tek, calistir, islem, parolaOzetle, parolaDogru, ozetle } from './db.js';
import { M, alanHatasi, eposta, epostaGecerli, metin, parolaGecerli, telefonDuzelt } from './dogrulama.js';
import { Hata, olusturuldu } from './hata.js';
import { cerezOku, cerezYaz, denemeKontrol, denemeYaz, denemeler, oturumAc } from './oturum.js';
import { simdi } from './sabitler.js';

/* ---------- Üyelik ---------- */
export const gorunen = (k) => k && { id: k.id, ad: k.ad, eposta: k.eposta, telefon: k.telefon, ...(k.rol === 'admin' && { yonetici: true }) };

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
  olusturuldu(res);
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

export const uyelikYollari = [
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
];
