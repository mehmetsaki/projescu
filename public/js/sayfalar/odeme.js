// Ödeme adımları ve sipariş onay sayfası.
import { $, $$, kac, tl, ikon, api, bildir, alan, formKur, bekle } from '../ortak.js';
import { durumu, icerik } from '../durum.js';
import { girisIste, git, oturumBitti } from '../gezinme.js';
import { adresFormu, adresKurallari, adresYazi, hesapDokumu, kucukSahne } from '../parcalar.js';
import { sepet } from '../sepet.js';

/* ---------- Ödeme ---------- */
export async function odemeSayfasi() {
  if (!durumu.kullanici) return git('/giris?donus=/odeme', true);
  let [h, { adresler }] = await Promise.all([sepet.hesapla(), api('adresler')]);
  if (!h.satirlar.length) return git('/sepet', true);
  const s = { adim: 1, adresId: adresler[0]?.id, yeni: !adresler.length, odeme: 'kart', kart: null, anahtar: crypto.randomUUID?.() ?? [...crypto.getRandomValues(new Uint8Array(16))].map((b) => b.toString(16).padStart(2, '0')).join('') };
  const ADIM = ['Teslimat adresi', 'Ödeme yöntemi', 'Özet ve onay'];

  const govde = {
    1: () => `<h2>Teslimat adresi</h2>${adresler.length ? `<form id="adres-sec"><div class="secenekler kutular">${adresler.map((a) => `<label class="secenek"><input type="radio" name="adres" value="${a.id}" ${!s.yeni && a.id === s.adresId ? 'checked' : ''}><span><b>${kac(a.baslik)}</b>${adresYazi(a)}</span></label>`).join('')}
        <label class="secenek"><input type="radio" name="adres" value="yeni" ${s.yeni ? 'checked' : ''}><span><b>Yeni adres ekle</b></span></label></div></form>` : ''}
      ${s.yeni ? `<form class="form iki ust-bosluk" id="adres-form">${adresFormu()}<p class="hata form-hata tam" role="alert"></p><div class="tam adim-dugme"><a class="dugme sade" href="/sepet">Sepete Dön</a><button class="dugme ana">Adresi Kaydet ve Devam Et</button></div></form>`
    : '<div class="adim-dugme"><a class="dugme sade" href="/sepet">Sepete Dön</a><button class="dugme ana" id="ileri">Ödemeye Geç</button></div>'}`,
    2: () => `<h2>Ödeme yöntemi</h2><form id="odeme-form" class="form"><div class="secenekler">
        <label class="secenek"><input type="radio" name="odeme" value="kart" ${s.odeme === 'kart' ? 'checked' : ''}><span><b>Kredi ya da banka kartı</b></span></label>
        <label class="secenek"><input type="radio" name="odeme" value="kapida" ${s.odeme === 'kapida' ? 'checked' : ''}><span><b>Kapıda ödeme</b>Teslim alırken nakit ya da kartla ödersin.</span></label></div>
      ${s.odeme === 'kart' ? `<div class="uyari sari"><p>Mağaza test modunda, gerçek kart bilgisi girmeyin. Test kartı: <b>4242 4242 4242 4242</b>, ileri bir tarih ve herhangi bir CVV.</p></div>
        <div class="form iki">${alan({ ad: 'kartAd', etiket: 'Kart üzerindeki ad', sinif: 'tam', deger: s.kart?.ad, ozellik: 'autocomplete="off" maxlength="80"' })}
        ${alan({ ad: 'kartNo', etiket: 'Kart numarası', sinif: 'tam', deger: s.kart?.no, ozellik: 'inputmode="numeric" autocomplete="off" maxlength="19" placeholder="0000 0000 0000 0000"' })}
        ${alan({ ad: 'kartTarih', etiket: 'Son kullanma tarihi', deger: s.kart?.tarih, ipucu: 'Ay / yıl', ozellik: 'inputmode="numeric" autocomplete="off" maxlength="5" placeholder="AA/YY"' })}
        ${alan({ ad: 'kartCvv', etiket: 'CVV', tip: 'password', ipucu: 'Kartın arkasındaki 3 hane', ozellik: 'inputmode="numeric" autocomplete="off" maxlength="3"' })}</div>` : ''}
      <p class="hata form-hata" role="alert"></p><div class="adim-dugme"><button type="button" class="dugme sade" data-adim="1">Adrese Dön</button><button class="dugme ana">Özete Geç</button></div></form>`,
    3: () => {
      const a = adresler.find((x) => x.id === s.adresId);
      return `<h2>Sipariş özeti ve onay</h2>
      <div class="ozet-kutu"><div class="satir-arasi"><h3>Teslimat adresi</h3><button class="metin-dugme" data-adim="1">Adresi Değiştir</button></div><p>${adresYazi(a)}</p></div>
      <div class="ozet-kutu"><div class="satir-arasi"><h3>Ödeme</h3><button class="metin-dugme" data-adim="2">Ödemeyi Değiştir</button></div><p>${s.odeme === 'kart' ? `Kart, son dört hane ${kac(s.kart.no.slice(-4))}` : 'Kapıda ödeme'}</p></div>
      <div class="ozet-kutu"><h3>Ürünler</h3><ul>${h.satirlar.map((x) => `<li class="sepet-satir">${kucukSahne(x)}<div><b>${kac(x.ad)}</b><p class="ikincil-yazi">${x.adet} adet</p></div><p class="tutar">${tl(x.tutar)}</p></li>`).join('')}</ul></div>
      <p class="uyari kirmizi" id="siparis-hata" role="alert"></p>
      <div class="adim-dugme"><button class="dugme sade" data-adim="2">Ödemeye Dön</button><button class="dugme al" id="onayla">Siparişi Onayla</button></div>`;
    },
  };
  const cizim = () => `<div class="kap sayfa"><h1>Siparişi tamamla</h1><ol class="adimlar">${ADIM.map((a, i) => `<li ${i + 1 === s.adim ? 'aria-current="step"' : i + 1 < s.adim ? 'class="tamam"' : ''}>${a}</li>`).join('')}</ol>
    <div class="iki-sutun"><section id="adim" tabindex="-1">${govde[s.adim]()}</section><aside class="ozet" aria-label="Sipariş tutarı"><h2>${h.satirlar.reduce((t, x) => t + x.adet, 0)} ürün</h2>${hesapDokumu(h)}</aside></div></div>`;
  const gec = (n, odak = '#adim h2') => {
    s.adim = n;
    icerik.innerHTML = cizim();
    kur();
    if (odak === '#adim h2') scrollTo(0, 0);
    $(odak === '#adim h2' ? '#adim' : odak)?.focus({ preventScroll: true });
  };
  function kur() {
    $$('[data-adim]').forEach((b) => b.addEventListener('click', () => gec(Number(b.dataset.adim))));
    $('#adres-sec')?.addEventListener('change', (e) => {
      s.yeni = e.target.value === 'yeni';
      if (!s.yeni) s.adresId = Number(e.target.value);
      gec(1, `[name=adres][value="${e.target.value}"]`);
    });
    $('#ileri')?.addEventListener('click', () => gec(2));
    const af = $('#adres-form');
    if (af) formKur(af, adresKurallari, async (g) => {
      const { id } = await api('adresler', { yontem: 'POST', govde: g });
      ({ adresler } = await api('adresler'));
      Object.assign(s, { adresId: id, yeni: false });
      bildir('Adres kaydedildi.');
      gec(2);
    });
    const of = $('#odeme-form');
    if (of) {
      $$('[name=odeme]', of).forEach((r) => r.addEventListener('change', () => { s.odeme = r.value; gec(2, `[name=odeme][value=${r.value}]`); }));
      const no = $('#f-kartNo', of), tarih = $('#f-kartTarih', of), cvv = $('#f-kartCvv', of);
      no?.addEventListener('input', () => { no.value = no.value.replace(/\D/g, '').slice(0, 16).replace(/(\d{4})(?=\d)/g, '$1 '); });
      tarih?.addEventListener('input', () => { const r = tarih.value.replace(/\D/g, '').slice(0, 4); tarih.value = r.length > 2 ? r.slice(0, 2) + '/' + r.slice(2) : r; });
      cvv?.addEventListener('input', () => { cvv.value = cvv.value.replace(/\D/g, ''); });
      formKur(of, {
        kartNo: (v) => ['4242424242424242', '4000000000000002'].includes(v.replace(/\D/g, '')) || 'Mağaza test modunda. Lütfen yukarıdaki test kartını kullanınız.',
        kartTarih: (v) => { const [a, y] = v.split('/').map(Number); return (a >= 1 && a <= 12 && y >= 0 && new Date(2000 + y, a, 1) > new Date()) || 'Lütfen geçerli bir son kullanma tarihi giriniz.'; },
        kartCvv: (v) => /^\d{3}$/.test(v) || 'CVV 3 haneli olmalıdır.',
      }, async (g) => { if (s.odeme === 'kart') s.kart = { ad: g.kartAd, no: g.kartNo, tarih: g.kartTarih, cvv: g.kartCvv }; gec(3); });
    }
    $('#onayla')?.addEventListener('click', async (e) => {
      const birak = bekle(e.currentTarget);
      $('#siparis-hata').textContent = '';
      try {
        const { no } = await api('siparisler', { yontem: 'POST', govde: { anahtar: s.anahtar, adresId: s.adresId, odeme: s.odeme, kart: s.odeme === 'kart' ? s.kart : undefined, urunler: sepet.urunler, kupon: sepet.kupon, beklenenToplam: h.toplam } });
        s.kart = null;
        sepet.bosalt();
        git('/siparis-basarili/' + no, true);
      } catch (hata) {
        birak();
        if (hata.kod === 401) { oturumBitti(); return git('/giris?donus=/odeme'); }
        if (hata.kod === 409) {
          h = await sepet.hesapla().catch(() => h);
          if (!h.satirlar.length) { bildir(hata.message, { hatali: true }); return git('/sepet', true); }
          gec(3);
        }
        const k = $('#siparis-hata');
        k.textContent = hata.message;
        k.scrollIntoView({ block: 'center' });
      }
    });
  }
  return { baslik: 'Ödeme', html: cizim(), kur };
}

export async function basariSayfasi(no) {
  if (!durumu.kullanici) return girisIste();
  const { siparis: s } = await api('siparisler/' + no);
  return {
    baslik: 'Siparişiniz alındı',
    html: `<div class="kap sayfa"><div class="basari"><div class="buyuk-ikon">${ikon('tik')}</div><h1>Teşekkürler, siparişiniz alındı</h1><p class="no">Sipariş No: #${s.no}</p>
      <p>${s.kalemler.reduce((t, k) => t + k.adet, 0)} ürün, ${tl(s.toplam)}${s.odeme === 'kapida' ? ', kapıda ödenecek' : ''}. ${kac(s.adres.ilce)} / ${kac(s.adres.il)} adresine gönderilecek.</p>
      <div class="adim-dugme orta"><a class="dugme sade" href="/urunler">Alışverişe Devam Et</a><a class="dugme ana" href="/siparislerim/${s.no}">Siparişi Takip Et</a></div></div></div>`,
  };
}
