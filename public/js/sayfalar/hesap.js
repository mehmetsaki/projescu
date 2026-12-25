// Profil, siparişler, adresler ve favoriler.
import { $, kac, tl, gun, ikon, durum, DURUM, SIRA, api, bildir, onayla, alan, KURAL, formKur } from '../ortak.js';
import { durumu, icerik } from '../durum.js';
import { ciz, girisIste } from '../gezinme.js';
import { adresFormu, adresKurallari, adresYazi, bos, hesapDokumu, kucukSahne, raf } from '../parcalar.js';
import { ustCiz } from '../ust.js';

/* ---------- Hesap ---------- */
const HESAP = [['/profilim', 'Profilim'], ['/siparislerim', 'Siparişlerim'], ['/adreslerim', 'Adres Defterim'], ['/favorilerim', 'Favorilerim']];
const hesap = (yol, baslik, html) => `<div class="kap sayfa"><div class="hesap-duzen"><nav class="hesap-menu" aria-label="Hesap"><ul>${HESAP.map(([y, a]) => `<li><a href="${y}" ${y === yol ? 'aria-current="page"' : ''}>${a}</a></li>`).join('')}<li><button data-cikis>Güvenli Çıkış</button></li></ul></nav><div class="hesap-icerik"><h1>${baslik}</h1>${html}</div></div></div>`;
const uyeye = (sayfa) => (...p) => (durumu.kullanici ? sayfa(...p) : girisIste());

export const profilSayfasi = uyeye(() => {
  const k = durumu.kullanici;
  return {
    baslik: 'Profilim',
    html: hesap('/profilim', 'Profilim', `<form class="form" id="profil">${alan({ ad: 'ad', etiket: 'Ad soyad', deger: k.ad, ozellik: 'autocomplete="name"' })}${alan({ ad: 'eposta', etiket: 'E-posta', tip: 'email', deger: k.eposta, ozellik: 'autocomplete="email"' })}${alan({ ad: 'telefon', etiket: 'Cep telefonu', tip: 'tel', deger: k.telefon, ozellik: 'autocomplete="tel"' })}<p class="hata form-hata" role="alert"></p><div><button class="dugme ana">Bilgileri Kaydet</button></div></form>
      <section class="bolum"><div class="bolum-bas"><h2>Parola değiştir</h2></div><form class="form" id="parola">${alan({ ad: 'mevcut', etiket: 'Mevcut parola', tip: 'password', ozellik: 'autocomplete="current-password"' })}${alan({ ad: 'parola', etiket: 'Yeni parola', tip: 'password', ipucu: 'En az 8 karakter, bir harf ve bir rakam', ozellik: 'autocomplete="new-password"' })}<p class="hata form-hata" role="alert"></p><div><button class="dugme ana">Parolayı Değiştir</button></div></form></section>`),
    kur() {
      formKur($('#profil'), { ad: KURAL.adSoyad, eposta: KURAL.eposta, telefon: KURAL.telefon }, async (g) => { durumu.kullanici = (await api('profil', { yontem: 'PUT', govde: g })).kullanici; ustCiz(); bildir('Bilgilerin kaydedildi.'); });
      formKur($('#parola'), { parola: KURAL.parola }, async (g, f) => { await api('parola', { yontem: 'PUT', govde: g }); f.reset(); bildir('Parolan değiştirildi.'); });
    },
  };
});

export const siparislerSayfasi = uyeye(async () => {
  const { siparisler } = await api('siparisler');
  return {
    baslik: 'Siparişlerim',
    html: hesap('/siparislerim', 'Siparişlerim', siparisler.length ? `<ul class="kutular">${siparisler.map((s) => `<li class="kutu"><div class="siparis-bas"><div><h2>#${s.no}</h2><p class="ikincil-yazi">${gun(s.tarih)}</p></div>${durum(s.durum)}<b class="tutar">${tl(s.toplam)}</b></div>
      <div class="siparis-urunler">${s.kalemler.slice(0, 4).map(kucukSahne).join('')}${s.kalemler.length > 4 ? `<span>+${s.kalemler.length - 4}</span>` : ''}<a class="dugme sade kucuk" href="/siparislerim/${s.no}" aria-label="#${s.no} numaralı siparişin detayı">Detay</a></div></li>`).join('')}</ul>`
      : bos('Henüz siparişin yok', 'Verdiğin siparişleri ve kargo durumunu buradan izlersin.', '<a class="dugme al" href="/urunler">Ürünleri incele</a>')),
  };
});

export const siparisSayfasi = uyeye(async (no) => {
  let { siparis: s } = await api('siparisler/' + no);
  const cizim = () => {
    const adim = SIRA.indexOf(s.durum), zaman = Object.fromEntries(s.olaylar.map((o) => [o.durum, o.tarih]));
    return hesap('/siparislerim', `Sipariş #${s.no}`, `<div class="satir-arasi"><p class="ikincil-yazi">${gun(s.tarih, true)}</p><span aria-live="polite">${durum(s.durum)}</span></div>
      ${s.durum === 'iptal' ? `<p class="uyari kirmizi ust-bosluk">Bu sipariş ${gun(zaman.iptal)} tarihinde iptal ya da iade edildi.</p>`
    : `<ol class="takip">${SIRA.map((d, i) => `<li class="${i <= adim ? 'gecti' : ''} ${i === adim ? 'simdi' : ''}" ${i === adim ? 'aria-current="step"' : ''}><span class="nokta">${i <= adim ? ikon('tik') : ''}</span><b>${DURUM[d][0]}</b>${zaman[d] ? `<small>${gun(zaman[d])}</small>` : ''}</li>`).join('')}</ol>`}
      ${s.takip_no ? `<p>Kargo takip numarası: <b>${kac(s.takip_no)}</b></p>` : ''}
      <div class="iki-sutun"><ul>${s.kalemler.map((k) => `<li class="sepet-satir">${kucukSahne(k)}<div><h2>${k.aktif ? `<a href="/urun/${k.slug}">${kac(k.ad)}</a>` : kac(k.ad)}</h2><p class="ikincil-yazi">${k.adet} adet, birim ${tl(k.fiyat)}</p></div><p class="tutar">${tl(k.fiyat * k.adet)}</p></li>`).join('')}</ul>
      <aside class="ozet"><h2>Tutar</h2>${hesapDokumu({ araToplam: s.ara_toplam, indirim: s.indirim, kupon: s.kupon && { kod: s.kupon }, kargo: s.kargo, toplam: s.toplam })}
        <h3 class="ust-bosluk">Ödeme</h3><p>${s.odeme === 'kart' ? `Kart, son dört hane ${kac(s.kart_son4)}` : 'Kapıda ödeme'}</p><h3 class="ust-bosluk">Teslimat adresi</h3><p>${adresYazi(s.adres)}</p>
        ${adim >= 0 && adim <= 1 ? '<button class="dugme sil genis" id="iptal">Siparişi İptal Et</button>' : ''}</aside></div>`);
  };
  const yenile = async () => {
    const v = await api('siparisler/' + no).catch(() => null);
    if (!v || v.siparis.durum === s.durum || !location.pathname.endsWith('/' + no)) return;
    s = v.siparis;
    icerik.innerHTML = cizim();
    iptalKur();
  };
  const iptalKur = () => $('#iptal')?.addEventListener('click', async () => {
    if (!await onayla('Sipariş iptal edilsin mi?', `#${s.no} numaralı siparişin iptal edilecek. Bu işlem geri alınamaz.`, 'Siparişi İptal Et', 'Siparişi Koru')) return;
    try { await api(`siparisler/${no}/iptal`, { yontem: 'POST' }); bildir('Siparişiniz iptal edildi.'); } catch (e) { bildir(e.message, { hatali: true }); }
    yenile();
  });
  return {
    baslik: `Sipariş #${s.no}`, html: cizim(),
    kur() {
      iptalKur();
      // Yönetici durumu değiştirince ekran kendiliğinden güncellenir.
      const z = setInterval(() => { if (!document.hidden && !$('dialog[open]')) yenile(); }, 4000);
      return () => clearInterval(z);
    },
  };
});

export const adreslerSayfasi = uyeye(async () => {
  const { adresler } = await api('adresler');
  return {
    baslik: 'Adres Defterim',
    html: hesap('/adreslerim', 'Adres Defterim', `${adresler.length ? `<ul class="kutular adresler">${adresler.map((a) => `<li class="kutu"><h2>${kac(a.baslik)}</h2><p>${adresYazi(a)}</p><button class="metin-dugme" data-duzenle="${a.id}">Düzenle</button> <button class="metin-dugme kirmizi" data-adres-sil="${a.id}">Sil</button></li>`).join('')}</ul>` : '<p class="ikincil-yazi">Kayıtlı adresin yok. Eklediğin adresi ödeme sırasında seçebilirsin.</p>'}
      <section class="ust-bosluk" id="adres-kutu"><button class="dugme ana" data-duzenle="">Yeni Adres Ekle</button></section>`),
    kur() {
      $('.hesap-icerik').addEventListener('click', async (e) => {
        const d = e.target.closest('[data-duzenle]'), s = e.target.closest('[data-adres-sil]');
        if (d) {
          const a = adresler.find((x) => x.id === Number(d.dataset.duzenle));
          $('#adres-kutu').innerHTML = `<h2>${a ? 'Adresi düzenle' : 'Yeni adres'}</h2><form class="form iki ust-bosluk">${adresFormu(a)}<p class="hata form-hata tam" role="alert"></p><div class="tam al-satir"><button class="dugme ana">Adresi Kaydet</button><button type="button" class="dugme sade" data-vazgec>Vazgeç</button></div></form>`;
          formKur($('#adres-kutu form'), adresKurallari, async (g) => { await api('adresler' + (a ? '/' + a.id : ''), { yontem: a ? 'PUT' : 'POST', govde: g }); bildir('Adres kaydedildi.'); ciz(); });
          $('[data-vazgec]').addEventListener('click', () => ciz());
          $('#f-baslik').focus();
        }
        if (s && await onayla('Adres silinsin mi?', 'Bu adres adres defterinden silinecek.', 'Adresi Sil')) {
          try { await api('adresler/' + s.dataset.adresSil, { yontem: 'DELETE' }); bildir('Adres silindi.'); ciz(); } catch (h) { bildir(h.message, { hatali: true }); }
        }
      });
    },
  };
});

export const favorilerSayfasi = uyeye(async () => {
  const { urunler } = await api('favoriler');
  return { baslik: 'Favorilerim', html: hesap('/favorilerim', 'Favorilerim', urunler.length ? `<div class="liste-duzen tek">${raf(urunler)}</div>` : bos('Favori ürünün yok', 'Ürünlerin üzerindeki kalp simgesiyle buraya ekleyebilirsin.', '<a class="dugme al" href="/urunler">Ürünleri incele</a>')) };
});
