// Ana sayfa, ürün listesi ve ürün ayrıntısı.
import { $, kac, tl, gun, api, bildir, alan, formKur } from '../ortak.js';
import { durumu } from '../durum.js';
import { ciz, gezinti } from '../gezinme.js';
import { bos, favDugme, gorulen, indirimOrani, raf, stok, yildizlar } from '../parcalar.js';
import { bulunamadi } from './bilgi.js';
import { sepeteEkle } from '../sepet.js';
import { agac, altlari, kategoriSayisi, kokler } from '../ust.js';

/* ---------- Genel sayfalar ---------- */
export async function anaSayfa() {
  const [{ urunler: one }, { urunler: yeni }] = await Promise.all([api('urunler?one=1'), api('urunler?sirala=yeni')]);
  const kapak = (k) => { const s = new Set([k.id, ...altlari(k.id).map((a) => a.id)]); return yeni.find((u) => s.has(u.kategori_id)); };
  if (new URLSearchParams(location.search).has('yetkisiz')) {
    bildir('Bu sayfayı görüntülemek için yönetici yetkiniz bulunmamaktadır.', { hatali: true });
    history.replaceState(null, '', '/');
  }
  return {
    html: `<section class="vitrin"><div class="kap"><div class="vitrin-yazi"><h1>Ev ve çalışma masası için yeni ürünler</h1><p>1.500 TL üzeri siparişlerde kargo ücretsiz.</p><a class="dugme al" href="/urunler?sirala=yeni">Yeni ürünleri gör</a></div>
      <img src="/img/vitrin.jpg" alt="Gri koltuk ve ahşap sehpalı aydınlık bir oturma odası" width="1600" height="1000"></div></section>
    <div class="kampanya"><div class="kap"><p>İlk siparişinde <span class="kod">MERHABA10</span> koduyla %10 indirim.</p><a href="/urunler?indirim=1">İndirimli ürünler</a></div></div>
    <div class="kap sayfa">
      <section><div class="bolum-bas"><h2>Popüler kategoriler</h2></div><ul class="kategoriler">${kokler().filter((k) => kategoriSayisi(k)).slice(0, 8).map((k) => { const u = kapak(k); return `<li><a href="/urunler?kategori=${k.slug}"><span>${kac(k.ad)}<small>${kategoriSayisi(k)} ürün</small></span>${u ? `<img src="${u.gorsel}" alt="" width="400" height="400">` : ''}</a></li>`; }).join('')}</ul></section>
      <section class="bolum"><div class="bolum-bas"><h2>Yeni gelenler</h2><a href="/urunler?sirala=yeni">Tüm yeniler</a></div>${raf(yeni.slice(0, 4))}</section>
      <section class="bolum"><div class="bolum-bas"><h2>Öne çıkanlar</h2><a href="/urunler">Tüm ürünler</a></div>${raf(one.filter((u) => !yeni.slice(0, 4).includes(u) && !yeni.slice(0, 4).some((y) => y.id === u.id)).slice(0, 4))}</section>
    </div>`,
  };
}

export async function listeSayfasi() {
  const p = new URLSearchParams(location.search);
  const kat = durumu.kategoriler.find((k) => k.slug === p.get('kategori'));
  if (p.get('kategori') && !kat) return bulunamadi();
  const veri = await api('urunler?' + p);
  const q = p.get('q');
  const baslik = q ? `“${q}” için sonuçlar` : kat ? kat.ad : p.get('indirim') ? 'İndirimli ürünler' : 'Tüm ürünler';
  const katBag = (slug) => { const y = new URLSearchParams(p); y.delete('marka'); slug ? y.set('kategori', slug) : y.delete('kategori'); return '/urunler' + (y.size ? '?' + y : ''); };
  const sonuc = (v) => (v.urunler.length ? raf(v.urunler)
    : bos('Ürün bulunamadı', 'Arama kriterlerinize uygun ürün bulunamadı. Filtreleri temizleyebilirsiniz.', `<a class="dugme ana" href="${kat ? '/urunler?kategori=' + kat.slug : '/urunler'}">Filtreleri temizle</a>`));
  return {
    baslik,
    html: `<div class="kap sayfa"><h1>${kac(baslik)}</h1><div class="liste-duzen">
      <form class="suzgec" id="suzgec" aria-label="Ürün filtreleri">
        <section><h2>Kategori</h2><ul><li><a href="${kac(katBag())}" ${kat ? '' : 'aria-current="true"'}>Tümü</a></li>${agac(kokler(), (k) => `<a href="${kac(katBag(k.slug))}" ${k === kat ? 'aria-current="true"' : ''}>${kac(k.ad)}</a>`)}</ul></section>
        <section><h2>Fiyat aralığı (TL)</h2><div class="fiyat-aralik">
          <div class="alan"><label for="min">En az</label><input id="min" name="min" inputmode="numeric" maxlength="7" value="${kac(p.get('min'))}"></div>
          <div class="alan"><label for="max">En çok</label><input id="max" name="max" inputmode="numeric" maxlength="7" value="${kac(p.get('max'))}"></div></div></section>
        ${veri.markalar.length ? `<section><h2>Marka</h2>${veri.markalar.map((m) => `<label class="onay"><input type="checkbox" name="marka" value="${kac(m)}" ${p.getAll('marka').includes(m) ? 'checked' : ''}>${kac(m)}</label>`).join('')}</section>` : ''}
        <section><h2>Durum</h2><label class="onay"><input type="checkbox" name="stok" value="1" ${p.get('stok') ? 'checked' : ''}>Yalnızca stoktakiler</label>
          <label class="onay"><input type="checkbox" name="indirim" value="1" ${p.get('indirim') ? 'checked' : ''}>İndirimdekiler</label></section>
      </form>
      <div><div class="liste-ust"><p id="sayi" aria-live="polite">${veri.urunler.length} ürün</p>
        <button class="dugme sade kucuk suzgec-ac" aria-expanded="false" aria-controls="suzgec">Filtrele</button>
        <label>Sırala <select id="sirala">${[['', q ? 'En uygun' : 'Çok satanlar'], ...(q ? [['satan', 'Çok satanlar']] : []), ['yeni', 'En yeniler'], ['artan', 'Fiyata göre artan'], ['azalan', 'Fiyata göre azalan']].map(([v, m]) => `<option value="${v}" ${v === (p.get('sirala') || '') ? 'selected' : ''}>${m}</option>`).join('')}</select></label></div>
        <div class="liste-sonuc" id="sonuc">${sonuc(veri)}</div></div></div></div>`,
    kur() {
      const form = $('#suzgec'), kutu = $('#sonuc');
      let sayac, istek = 0;
      const guncelle = async () => {
        const y = new URLSearchParams();
        for (const a of ['q', 'kategori']) if (p.get(a)) y.set(a, p.get(a));
        for (const [a, v] of new FormData(form)) if (v.trim()) y.append(a, v.trim());
        if ($('#sirala').value) y.set('sirala', $('#sirala').value);
        const bu = ++istek;
        kutu.setAttribute('aria-busy', 'true');
        try {
          const v = await api('urunler?' + y);
          if (bu !== istek || !kutu.isConnected) return;
          history.replaceState(null, '', '/urunler' + (y.size ? '?' + y : ''));
          gezinti.sonYol = location.pathname + location.search;
          kutu.innerHTML = sonuc(v);
          $('#sayi').textContent = `${v.urunler.length} ürün`;
        } catch (e) { bildir(e.message, { hatali: true }); } finally { if (bu === istek) kutu.removeAttribute('aria-busy'); }
      };
      form.addEventListener('submit', (e) => { e.preventDefault(); guncelle(); });
      form.addEventListener('input', (e) => {
        clearTimeout(sayac);
        if (e.target.type !== 'checkbox') e.target.value = e.target.value.replace(/\D/g, '');
        sayac = setTimeout(guncelle, e.target.type === 'checkbox' ? 0 : 350);
      });
      $('#sirala').addEventListener('change', guncelle);
      $('.suzgec-ac').addEventListener('click', (e) => e.currentTarget.setAttribute('aria-expanded', form.classList.toggle('acik')));
    },
  };
}

export async function urunSayfasi(slug) {
  const { urun: u, yorumlar, yorumYapabilir, benzer } = await api('urunler/' + slug);
  gorulen.set(u.id, u);
  const zincir = [];
  for (let k = durumu.kategoriler.find((x) => x.id === u.kategori_id); k; k = durumu.kategoriler.find((x) => x.id === k.ust_id)) zincir.unshift(k);
  return {
    baslik: u.ad,
    html: `<div class="kap sayfa"><nav aria-label="Sayfa yolu"><ol class="yol"><li><a href="/">Ana sayfa</a></li>${zincir.map((k) => `<li><a href="/urunler?kategori=${k.slug}">${kac(k.ad)}</a></li>`).join('')}</ol></nav>
      <div class="detay"><div class="detay-sahne"><img src="${u.gorsel}" alt="${kac(u.alt)}" width="1200" height="1200">${u.eski_fiyat ? `<span class="indirim">%${indirimOrani(u)} indirim</span>` : ''}</div>
        <div class="detay-bilgi"><p class="ikincil-yazi">${kac(u.marka)}</p><h1>${kac(u.ad)}</h1>
          ${u.yorum_sayisi ? `<p>${yildizlar(u.puan)} <a href="#yorumlar">${u.yorum_sayisi} yorum</a></p>` : ''}
          <p class="detay-fiyat"><b>${tl(u.fiyat)}</b>${u.eski_fiyat ? `<s class="ikincil-yazi">${tl(u.eski_fiyat)}</s>` : ''}</p>${stok(u)}
          <p>${kac(u.aciklama)}</p>
          <div class="al-satir">${u.stok ? `<div class="adet" role="group" aria-label="Adet"><button data-a="-1" aria-label="Adedi azalt" disabled>−</button><output aria-live="polite">1</output><button data-a="1" aria-label="Adedi artır" ${u.stok < 2 ? 'disabled' : ''}>+</button></div>` : ''}
            <button class="dugme al" id="ekle" ${u.stok ? '' : 'disabled'}>${u.stok ? 'Sepete Ekle' : 'Tükendi'}</button>${favDugme(u, 'kalp-buyuk')}</div>
          ${u.stok ? `<p class="ikincil-yazi">${u.fiyat >= 150000 ? 'Bu ürünün kargosu ücretsiz.' : 'Kargo 79,90 TL, 1.500 TL üzeri siparişte ücretsiz.'} 14 gün içinde iade edebilirsin.</p>` : '<p class="uyari kirmizi">Bu ürün tükendi. Favorilerine ekleyip stok durumunu oradan takip edebilirsin.</p>'}
          ${u.ozellikler.length ? `<h2>Teknik özellikler</h2><dl class="ozellik">${u.ozellikler.map(([a, b]) => `<div><dt>${kac(a)}</dt><dd>${kac(b)}</dd></div>`).join('')}</dl>` : ''}</div></div>
      <section class="bolum yorumlar" id="yorumlar"><h2>Yorumlar</h2>
        ${yorumlar.length ? `<ul>${yorumlar.map((y) => `<li><p>${yildizlar(y.puan)}</p><p>${kac(y.metin)}</p><p class="ikincil-yazi">${kac(y.ad)}, ${gun(y.tarih)}</p></li>`).join('')}</ul>` : '<p class="ikincil-yazi">Henüz yorum yok. Ürünü teslim alan müşteriler buraya yorum yazabilir.</p>'}
        ${yorumYapabilir ? `<form class="form bolum" id="yorum-form"><h3>Bu ürünü değerlendir</h3>
          <fieldset class="alan duz"><legend class="alan-ad">Puanın <span class="zorunlu" aria-hidden="true">*</span></legend><div class="puan-sec">${[1, 2, 3, 4, 5].map((i) => `<label><input type="radio" name="puan" value="${i}">${i}</label>`).join('')}</div><span class="hata" id="h-puan"></span></fieldset>
          ${alan({ ad: 'metin', etiket: 'Yorumun', tip: 'textarea', ozellik: 'maxlength="1000"' })}<p class="hata form-hata" role="alert"></p><div><button class="dugme ana">Yorumu Gönder</button></div></form>` : ''}</section>
      ${benzer.length ? `<section class="bolum"><div class="bolum-bas"><h2>Benzer ürünler</h2></div>${raf(benzer)}</section>` : ''}</div>`,
    kur() {
      let adet = 1;
      $('.adet')?.addEventListener('click', (e) => {
        const b = e.target.closest('[data-a]');
        if (!b) return;
        adet = Math.min(u.stok, Math.max(1, adet + Number(b.dataset.a)));
        $('.adet output').textContent = adet;
        $('[data-a="-1"]').disabled = adet === 1;
        $('[data-a="1"]').disabled = adet === u.stok;
      });
      $('#ekle').addEventListener('click', () => sepeteEkle(u, adet));
      const f = $('#yorum-form');
      if (f) formKur(f, {}, async (g) => { await api('yorumlar/' + u.id, { yontem: 'POST', govde: { puan: Number(g.puan), metin: g.metin } }); bildir('Yorumunuz yayınlandı.'); ciz(); });
    },
  };
}
