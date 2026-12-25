// Üst ve alt bölüm, menüler ve arama kutusu.
import { $, $$, kac, tl, ikon, api } from './ortak.js';
import { durumu, ust } from './durum.js';
import { rozetCiz } from './sepet.js';

/* ---------- Üst ve alt bölüm ---------- */
export const kokler = () => durumu.kategoriler.filter((k) => !k.ust_id);
export const altlari = (id) => durumu.kategoriler.filter((k) => k.ust_id === id);
export const kategoriSayisi = (k) => k.urun_sayisi + altlari(k.id).reduce((t, a) => t + kategoriSayisi(a), 0);
export const agac = (liste, ciz) => liste.map((k) => { const a = altlari(k.id); return `<li>${ciz(k)}${a.length ? `<ul>${agac(a, ciz)}</ul>` : ''}</li>`; }).join('');

export function ustCiz() {
  const k = durumu.kullanici;
  ust.innerHTML = `<div class="kap ust-ic">
    <button class="ikon-dugme menu-ac" aria-label="Menü" aria-expanded="false" aria-controls="ana-menu">${ikon('menu')}</button>
    <a class="logo" href="/" aria-label="b2c, ana sayfa">b2c</a>
    <nav id="ana-menu" aria-label="Kategoriler"><div class="acilir">
      <button aria-expanded="false">Kategoriler ${ikon('ok', 'ok')}</button>
      <ul class="panel kategori-panel" hidden>${agac(kokler(), (x) => `<a href="/urunler?kategori=${x.slug}">${kac(x.ad)}</a>`)}</ul>
    </div></nav>
    <form class="arama" role="search"><label class="gizli" for="ara">Ürün ara</label>
      <input id="ara" name="q" type="search" placeholder="Ürün ya da marka ara" autocomplete="off" maxlength="80">
      <button class="ikon-dugme" aria-label="Ara">${ikon('ara')}</button><div class="panel oneri" hidden></div></form>
    <div class="ust-sag">
      ${k ? `<div class="acilir"><button aria-expanded="false" aria-label="Hesabım, ${kac(k.ad)}">${ikon('kisi')}<span class="hesap-ad">${kac(k.ad.split(' ')[0])}</span></button>
        <ul class="panel sag" hidden>${k.yonetici ? '<li><a href="/admin">Yönetim paneli</a></li>' : ''}
          <li><a href="/profilim">Profilim</a></li><li><a href="/siparislerim">Siparişlerim</a></li><li><a href="/adreslerim">Kayıtlı Adreslerim</a></li><li><a href="/favorilerim">Favorilerim</a></li>
          <li><button data-cikis>Güvenli Çıkış</button></li></ul></div>`
    : '<a class="oturum-bag" href="/giris">Giriş Yap</a><a class="oturum-bag uye-ol" href="/uye-ol">Üye Ol</a>'}
      <a class="ikon-dugme" id="sepet-bag" href="/sepet"></a>
    </div></div>`;
  rozetCiz();
  aramaKur();
}
export function altCiz() {
  $('#alt').innerHTML = `<div class="kap alt-ic">
    <div><a class="logo" href="/">b2c</a><p>Ev, çalışma masası ve yol için ürünler.</p></div>
    <div><h2>Müşteri hizmetleri</h2><ul><li><a href="/iletisim">İletişim</a></li><li><a href="/teslimat-iade">Teslimat ve iade</a></li><li><a href="/siparislerim">Sipariş takibi</a></li></ul></div>
    <div><h2>Kurumsal</h2><ul><li><a href="/hakkimizda">Hakkımızda</a></li><li><a href="/gizlilik">Gizlilik politikası</a></li></ul></div>
    <div><h2>Bizi takip et</h2><ul><li><a href="https://www.instagram.com/" rel="noopener">Instagram</a></li><li><a href="https://www.youtube.com/" rel="noopener">YouTube</a></li></ul></div></div>`;
}
export function panelleriKapat(haric) {
  for (const b of $$('.acilir>button[aria-expanded=true]')) if (b !== haric) { b.setAttribute('aria-expanded', 'false'); b.nextElementSibling.hidden = true; }
  const o = $('.oneri'); if (o) o.hidden = true;
}
let aramayaGit = () => {};
export const aramayiBagla = (f) => { aramayaGit = f; };
export function menuKapat() { ust.classList.remove('menu-acik'); $('.menu-ac')?.setAttribute('aria-expanded', 'false'); }

function aramaKur() {
  const form = $('.arama'), giris = $('#ara'), kutu = $('.oneri');
  let sayac, istek = 0;
  giris.value = location.pathname === '/urunler' ? new URLSearchParams(location.search).get('q') || '' : '';
  giris.addEventListener('input', () => {
    clearTimeout(sayac);
    const q = giris.value.trim(), bu = ++istek;
    if (q.length < 2) { kutu.hidden = true; return; }
    sayac = setTimeout(async () => {
      const { urunler } = await api('urunler?q=' + encodeURIComponent(q)).catch(() => ({ urunler: null }));
      if (bu !== istek || !urunler) return;
      kutu.innerHTML = urunler.length
        ? urunler.slice(0, 5).map((u) => `<a href="/urun/${u.slug}"><img src="${u.gorsel}" alt="">${kac(u.ad)}<b>${tl(u.fiyat)}</b></a>`).join('') + (urunler.length > 5 ? `<a href="/urunler?q=${encodeURIComponent(q)}">Tüm sonuçları gör (${urunler.length})</a>` : '')
        : `<p>“${kac(q)}” için ürün bulunamadı.</p>`;
      kutu.hidden = false;
    }, 180);
  });
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    istek++; clearTimeout(sayac); kutu.hidden = true;
    const q = giris.value.trim();
    aramayaGit('/urunler' + (q ? '?q=' + encodeURIComponent(q) : ''));
  });
}
