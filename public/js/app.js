// Mağaza arayüzü: gezinme, üst bölüm ve sayfalar.
import { $, $$, kac, tl, gun, ikon, durum, DURUM, SIRA, api, bildir, onayla, alan, KURAL, formKur, bekle } from './ortak.js';

const durumu = { kullanici: null, kategoriler: [], favoriler: new Set(), kart: null };
const icerik = $('#icerik'), ust = $('#ust');

/* ---------- Sepet (tarayıcıda yalnızca ürün no ve adet tutulur; fiyatı sunucu hesaplar) ---------- */
const oku = (a, v) => { try { return JSON.parse(localStorage.getItem(a)) ?? v; } catch { return v; } };
const yaz = (a, v) => { try { localStorage.setItem(a, JSON.stringify(v)); } catch { /* özel pencere: sepet bu sayfayla sınırlı kalır */ } };
const sepet = {
  urunler: oku('b2c-sepet', []), kupon: oku('b2c-kupon', ''),
  kaydet() { yaz('b2c-sepet', this.urunler); yaz('b2c-kupon', this.kupon); rozetCiz(); },
  adet(id) { return this.urunler.find((u) => u.id === id)?.adet || 0; },
  ata(id, adet) {
    const u = this.urunler.find((x) => x.id === id);
    if (!adet) this.urunler = this.urunler.filter((x) => x.id !== id);
    else if (u) u.adet = adet;
    else this.urunler.push({ id, adet });
    this.kaydet();
  },
  bosalt() { this.urunler = []; this.kupon = ''; this.kaydet(); },
  /** Sunucudaki güncel fiyat ve stokla karşılaştırır. */
  async hesapla() {
    const h = await api('sepet', { yontem: 'POST', govde: { urunler: this.urunler, kupon: this.kupon } });
    this.urunler = h.satirlar.map(({ id, adet }) => ({ id, adet }));
    if (h.kuponHatasi) this.kupon = '';
    this.kaydet();
    return h;
  },
};
window.addEventListener('storage', (e) => { if (e.key === 'b2c-sepet') { sepet.urunler = oku('b2c-sepet', []); rozetCiz(); } });

function sepeteEkle(u, adet = 1) {
  if (sepet.adet(u.id) + adet > u.stok) {
    return bildir(`Stok adedinden fazla ürün seçilemez. ${u.ad} için stokta ${u.stok} adet var.`, { hatali: true });
  }
  sepet.ata(u.id, sepet.adet(u.id) + adet);
  $('.rozet')?.classList.add('zipla');
  bildir('Ürün başarıyla sepete eklendi.', { bag: ['/sepet', 'Sepete git'] });
}
function rozetCiz() {
  const n = sepet.urunler.reduce((t, u) => t + u.adet, 0), b = $('#sepet-bag');
  if (!b) return;
  b.setAttribute('aria-label', `Sepetim, ${n} ürün`);
  b.innerHTML = ikon('sepet') + (n ? `<span class="rozet">${n}</span>` : '');
}

/* ---------- Üst ve alt bölüm ---------- */
const kokler = () => durumu.kategoriler.filter((k) => !k.ust_id);
const altlari = (id) => durumu.kategoriler.filter((k) => k.ust_id === id);
const kategoriSayisi = (k) => k.urun_sayisi + altlari(k.id).reduce((t, a) => t + kategoriSayisi(a), 0);
const agac = (liste, ciz) => liste.map((k) => { const a = altlari(k.id); return `<li>${ciz(k)}${a.length ? `<ul>${agac(a, ciz)}</ul>` : ''}</li>`; }).join('');

function ustCiz() {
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
function altCiz() {
  $('#alt').innerHTML = `<div class="kap alt-ic">
    <div><a class="logo" href="/">b2c</a><p>Ev, çalışma masası ve yol için ürünler.</p></div>
    <div><h2>Müşteri hizmetleri</h2><ul><li><a href="/iletisim">İletişim</a></li><li><a href="/teslimat-iade">Teslimat ve iade</a></li><li><a href="/siparislerim">Sipariş takibi</a></li></ul></div>
    <div><h2>Kurumsal</h2><ul><li><a href="/hakkimizda">Hakkımızda</a></li><li><a href="/gizlilik">Gizlilik politikası</a></li></ul></div>
    <div><h2>Bizi takip et</h2><ul><li><a href="https://www.instagram.com/" rel="noopener">Instagram</a></li><li><a href="https://www.youtube.com/" rel="noopener">YouTube</a></li></ul></div></div>`;
}
function panelleriKapat(haric) {
  for (const b of $$('.acilir>button[aria-expanded=true]')) if (b !== haric) { b.setAttribute('aria-expanded', 'false'); b.nextElementSibling.hidden = true; }
  const o = $('.oneri'); if (o) o.hidden = true;
}
function menuKapat() { ust.classList.remove('menu-acik'); $('.menu-ac')?.setAttribute('aria-expanded', 'false'); }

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
    git('/urunler' + (q ? '?q=' + encodeURIComponent(q) : ''));
  });
}

/* ---------- Ortak parçalar ---------- */
const indirimOrani = (u) => Math.round((1 - u.fiyat / u.eski_fiyat) * 100);
function stok(u) {
  if (!u.stok) return `<span class="stok yok">${ikon('carpi')}Tükendi</span>`;
  if (u.stok <= 5) return `<span class="stok az">${ikon('unlem')}Son ${u.stok} ürün</span>`;
  return `<span class="stok var">${ikon('tik')}Stokta</span>`;
}
const favDugme = (u, sinif) => { const s = durumu.favoriler.has(u.id); return `<button class="ikon-dugme ${sinif}" data-favori="${u.id}" aria-pressed="${s}" aria-label="${kac(u.ad)}: favorilere ekle">${ikon('kalp')}</button>`; };
const yildizlar = (p) => `<span class="yildiz" role="img" aria-label="5 üzerinden ${p.toLocaleString('tr-TR', { maximumFractionDigits: 1 })}">${[1, 2, 3, 4, 5].map((i) => ikon('yildiz', i <= Math.round(p) ? 'dolu' : '')).join('')}</span>`;

const gorulen = new Map();
function urunKarti(u) {
  gorulen.set(u.id, u);
  return `<li class="urun ${u.stok ? '' : 'yok'}">
    <div class="urun-sahne"><img src="${u.gorsel}" alt="${kac(u.alt)}" loading="lazy" width="400" height="400"></div>
    ${u.eski_fiyat ? `<span class="indirim">%${indirimOrani(u)} indirim</span>` : ''}${favDugme(u, 'kalp')}
    <div class="urun-bilgi"><h3><a href="/urun/${u.slug}">${kac(u.ad)}</a></h3><p class="marka">${kac(u.marka)}</p><p class="etiket"><b>${tl(u.fiyat)}</b>${u.eski_fiyat ? `<s><span class="gizli">Eski fiyat </span>${tl(u.eski_fiyat)}</s>` : ''}</p>${stok(u)}
      <button class="dugme al kucuk" data-ekle="${u.id}" ${u.stok ? '' : 'disabled'} aria-label="${kac(u.ad)}: ${u.stok ? 'Sepete Ekle' : 'Tükendi'}">${u.stok ? 'Sepete Ekle' : 'Tükendi'}</button></div></li>`;
}
const raf = (liste) => `<ul class="raf">${liste.map(urunKarti).join('')}</ul>`;
const bos = (baslik, yazi, dugme = '') => `<div class="bos"><h2>${baslik}</h2><p>${yazi}</p>${dugme}</div>`;
const kucukSahne = (k) => `<span class="kucuk-sahne"><img src="${k.gorsel}" alt="${kac(k.alt || k.ad)}"></span>`;

function hesapDokumu(h) {
  return `<dl class="hesap"><div><dt>Ara toplam</dt><dd>${tl(h.araToplam)}</dd></div>
    ${h.indirim ? `<div><dt>Kupon ${h.kupon ? `(${kac(h.kupon.kod)})` : ''}</dt><dd>−${tl(h.indirim)}</dd></div>` : ''}
    <div><dt>Kargo</dt><dd>${h.kargo ? tl(h.kargo) : 'Ücretsiz'}</dd></div>
    <div class="genel"><dt>Genel toplam</dt><dd>${tl(h.toplam)}</dd></div>
    <div class="kucuk"><dt>Toplama dahil KDV (%${h.kdvOrani ?? 20})</dt><dd>${tl(h.kdv ?? h.toplam - Math.round(h.toplam / 1.2))}</dd></div></dl>`;
}

const adresFormu = (a = {}) => `${alan({ ad: 'baslik', etiket: 'Adres başlığı', deger: a.baslik, ozellik: 'maxlength="40" placeholder="Ev, iş…"' })}
  ${alan({ ad: 'ad', etiket: 'Teslim alacak kişi', deger: a.ad ?? durumu.kullanici.ad, ozellik: 'autocomplete="name" maxlength="80"' })}
  ${alan({ ad: 'telefon', etiket: 'Cep telefonu', tip: 'tel', deger: a.telefon ?? durumu.kullanici.telefon, ipucu: 'Örnek: 05xx xxx xx xx', ozellik: 'autocomplete="tel"' })}
  ${alan({ ad: 'il', etiket: 'İl', deger: a.il, ozellik: 'autocomplete="address-level1" maxlength="40"' })}
  ${alan({ ad: 'ilce', etiket: 'İlçe', deger: a.ilce, ozellik: 'autocomplete="address-level2" maxlength="40"' })}
  ${alan({ ad: 'satir', etiket: 'Açık adres', tip: 'textarea', deger: a.satir, ipucu: 'Mahalle, sokak, kapı ve daire numarası', sinif: 'tam', ozellik: 'autocomplete="street-address" maxlength="300"' })}`;
const adresKurallari = { telefon: KURAL.telefon, satir: (v) => v.trim().length >= 10 || 'Lütfen mahalle, sokak ve kapı numarasını yazınız.' };
const adresYazi = (a) => `${kac(a.ad)}<br>${kac(a.satir)}<br>${kac(a.ilce)} / ${kac(a.il)}<br>${kac(a.telefon)}`;

/* ---------- Genel sayfalar ---------- */
async function anaSayfa() {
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

async function listeSayfasi() {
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
          sonYol = location.pathname + location.search;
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

async function urunSayfasi(slug) {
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

/* ---------- Sepet ---------- */
async function sepetSayfasi() {
  let h = await sepet.hesapla();
  const cizim = (kuponHata = h.kuponHatasi || '') => `<div class="kap sayfa"><h1>Sepetim</h1>
    ${h.uyarilar.map((u) => `<p class="uyari sari">${kac(u)}</p>`).join('')}
    ${!h.satirlar.length ? bos('Sepetin boş', 'Beğendiğin ürünleri sepete eklediğinde burada görürsün.', '<a class="dugme al" href="/">Alışverişe Başla</a>') : `<div class="iki-sutun">
      <ul>${h.satirlar.map((s) => `<li class="sepet-satir"><a href="/urun/${s.slug}" tabindex="-1">${kucukSahne(s)}</a>
        <div><h2><a href="/urun/${s.slug}">${kac(s.ad)}</a></h2><p class="ikincil-yazi">Birim fiyat ${tl(s.fiyat)}</p>
          <div class="sepet-islem"><div class="adet" role="group" aria-label="${kac(s.ad)} adedi"><button data-id="${s.id}" data-a="-1" aria-label="Adedi azalt" ${s.adet === 1 ? 'disabled' : ''}>−</button><output>${s.adet}</output><button data-id="${s.id}" data-a="1" aria-label="Adedi artır" ${s.adet >= s.stok ? 'disabled' : ''}>+</button></div>
          <button class="metin-dugme kirmizi" data-sil="${s.id}" aria-label="${kac(s.ad)} ürününü sil">${ikon('cop')}Sil</button></div>
          ${s.adet >= s.stok ? `<p class="ipucu">Stokta ${s.stok} adet var.</p>` : ''}</div>
        <p class="tutar">${tl(s.tutar)}</p></li>`).join('')}</ul>
      <aside class="ozet" aria-label="Sepet özeti"><h2>Sepet özeti</h2><div aria-live="polite">${hesapDokumu(h)}</div>
        ${h.ucretsizKargoya ? `<p class="ipucu">${tl(h.ucretsizKargoya)} daha eklersen kargo ücretsiz.</p>` : ''}
        ${h.kupon ? `<p class="satir-arasi"><span><span class="kod">${kac(h.kupon.kod)}</span> uygulandı</span><button class="metin-dugme" id="kupon-kaldir">Kaldır</button></p>`
    : `<form class="kupon" id="kupon"><label for="kod">Kupon kodu</label><input id="kod" name="kod" maxlength="40" autocomplete="off" aria-describedby="kupon-h" ${kuponHata ? 'aria-invalid="true"' : ''}><button class="dugme sade">Uygula</button><span class="hata" id="kupon-h" role="alert">${kac(kuponHata)}</span></form>`}
        <a class="dugme al genis" href="/odeme">Siparişi Tamamla</a><a class="dugme sade genis" href="/urunler">Alışverişe Devam Et</a></aside></div>`}</div>`;
  const yenile = async (odak) => {
    try { h = await sepet.hesapla(); } catch (e) { return bildir(e.message, { hatali: true }); }
    if (location.pathname !== '/sepet') return;
    icerik.innerHTML = cizim();
    kur();
    const o = odak && $(odak);
    if (o && !o.disabled) o.focus();
  };
  function kur() {
    $('.iki-sutun>ul')?.addEventListener('click', async (e) => {
      const a = e.target.closest('[data-a]'), s = e.target.closest('[data-sil]');
      if (a) { const id = Number(a.dataset.id); sepet.ata(id, sepet.adet(id) + Number(a.dataset.a)); yenile(`[data-id="${id}"][data-a="${a.dataset.a}"]`); }
      if (s) {
        const u = h.satirlar.find((x) => x.id === Number(s.dataset.sil));
        if (!await onayla('Ürün sepetten silinsin mi?', `${u.ad} sepetinden çıkarılacak.`, 'Ürünü Sil')) return;
        sepet.ata(u.id, 0);
        await yenile();
        bildir('Ürün sepetten silindi.');
      }
    });
    $('#kupon')?.addEventListener('submit', (e) => { e.preventDefault(); sepet.kupon = $('#kod').value.trim(); if (sepet.kupon) yenile('#kod'); });
    $('#kupon-kaldir')?.addEventListener('click', () => { sepet.kupon = ''; yenile('#kod'); });
  }
  return { baslik: 'Sepetim', html: cizim(), kur };
}

/* ---------- Ödeme ---------- */
async function odemeSayfasi() {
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

async function basariSayfasi(no) {
  if (!durumu.kullanici) return girisIste();
  const { siparis: s } = await api('siparisler/' + no);
  return {
    baslik: 'Siparişiniz alındı',
    html: `<div class="kap sayfa"><div class="basari"><div class="buyuk-ikon">${ikon('tik')}</div><h1>Teşekkürler, siparişiniz alındı</h1><p class="no">Sipariş No: #${s.no}</p>
      <p>${s.kalemler.reduce((t, k) => t + k.adet, 0)} ürün, ${tl(s.toplam)}${s.odeme === 'kapida' ? ', kapıda ödenecek' : ''}. ${kac(s.adres.ilce)} / ${kac(s.adres.il)} adresine gönderilecek.</p>
      <div class="adim-dugme orta"><a class="dugme sade" href="/urunler">Alışverişe Devam Et</a><a class="dugme ana" href="/siparislerim/${s.no}">Siparişi Takip Et</a></div></div></div>`,
  };
}

/* ---------- Üyelik ---------- */
const donus = () => { const d = new URLSearchParams(location.search).get('donus') || ''; return /^\/(?![/\\])/.test(d) ? d : ''; };
const girisIste = () => git('/giris?donus=' + encodeURIComponent(location.pathname), true);
function oturumBitti() { durumu.kullanici = null; durumu.favoriler = new Set(); ustCiz(); }
async function baslangic() {
  const v = await api('baslangic');
  Object.assign(durumu, { kullanici: v.kullanici, kategoriler: v.kategoriler, favoriler: new Set(v.favoriler) });
  ustCiz();
}

function girisSayfasi(yonetici) {
  if (durumu.kullanici && !yonetici) return git(donus() || '/', true);
  if (durumu.kullanici?.yonetici) { location.replace('/admin'); return { html: '' }; }
  const d = donus();
  return {
    baslik: yonetici ? 'Yönetici girişi' : 'Giriş yap',
    html: `<div class="kap sayfa"><div class="dar"><h1>${yonetici ? 'Yönetici girişi' : 'Giriş yap'}</h1>${d === '/odeme' ? '<p>Siparişini tamamlamak için giriş yap. Sepetin seni bekliyor.</p>' : ''}
      <form class="form">${alan({ ad: 'eposta', etiket: 'E-posta', tip: 'email', ozellik: 'autocomplete="email" placeholder="ornek@eposta.com"' })}
        ${alan({ ad: 'parola', etiket: 'Parola', tip: 'password', ozellik: 'autocomplete="current-password"' })}
        <div class="satir-arasi"><label class="onay"><input type="checkbox" name="hatirla" value="1">Beni Hatırla</label><a href="/sifremi-unuttum">Şifremi Unuttum</a></div>
        <p class="hata form-hata" role="alert"></p><button class="dugme ana genis">Giriş Yap</button></form>
      ${yonetici ? '' : `<p class="ust-bosluk">Hesabın yok mu? <a href="/uye-ol${d ? '?donus=' + encodeURIComponent(d) : ''}">Üye Ol</a></p>`}</div></div>`,
    kur() {
      formKur($('.dar form'), { eposta: KURAL.eposta }, async (g) => {
        const { kullanici } = await api('giris', { yontem: 'POST', govde: g });
        if (kullanici.yonetici && !d) { location.assign('/admin'); return; }
        await baslangic();
        bildir(`Hoş geldin, ${kullanici.ad.split(' ')[0]}.`);
        git(d || '/', true);
        if (yonetici) bildir('Bu sayfayı görüntülemek için yönetici yetkiniz bulunmamaktadır.', { hatali: true });
      });
    },
  };
}
function uyeSayfasi() {
  if (durumu.kullanici) return git(donus() || '/', true);
  const d = donus();
  return {
    baslik: 'Üye ol',
    html: `<div class="kap sayfa"><div class="dar"><h1>Üye ol</h1><p class="ikincil-yazi">* işaretli alanlar zorunludur.</p><form class="form">
      ${alan({ ad: 'ad', etiket: 'Ad soyad', ozellik: 'autocomplete="name" maxlength="80"' })}${alan({ ad: 'eposta', etiket: 'E-posta', tip: 'email', ozellik: 'autocomplete="email" placeholder="ornek@eposta.com"' })}
      ${alan({ ad: 'telefon', etiket: 'Cep telefonu', tip: 'tel', ipucu: 'Örnek: 05xx xxx xx xx', ozellik: 'autocomplete="tel"' })}${alan({ ad: 'parola', etiket: 'Parola', tip: 'password', ipucu: 'En az 8 karakter, bir harf ve bir rakam', ozellik: 'autocomplete="new-password"' })}
      <p class="hata form-hata" role="alert"></p><button class="dugme ana genis">Kayıt Ol</button></form><p class="ust-bosluk">Zaten üye misin? <a href="/giris${d ? '?donus=' + encodeURIComponent(d) : ''}">Giriş Yap</a></p></div></div>`,
    kur() {
      formKur($('.dar form'), { ad: KURAL.adSoyad, eposta: KURAL.eposta, telefon: KURAL.telefon, parola: KURAL.parola }, async (g) => {
        await api('kayit', { yontem: 'POST', govde: g });
        await baslangic();
        bildir('Üyeliğin oluşturuldu, giriş yapıldı.');
        git(d || '/', true);
      });
    },
  };
}
const unuttumSayfasi = () => ({
  baslik: 'Şifremi unuttum',
  html: `<div class="kap sayfa"><div class="dar"><h1>Şifremi unuttum</h1><p>E-posta adresini yaz, parolanı yenilemen için bir bağlantı oluşturalım.</p><form class="form">${alan({ ad: 'eposta', etiket: 'E-posta', tip: 'email', ozellik: 'autocomplete="email"' })}<p class="hata form-hata" role="alert"></p><button class="dugme ana genis">Yenileme Bağlantısı İste</button></form></div></div>`,
  kur() {
    formKur($('.dar form'), { eposta: KURAL.eposta }, async (g) => {
      await api('sifre-unuttum', { yontem: 'POST', govde: g });
      $('.dar').innerHTML = '<h1>İsteğin alındı</h1><p>Bu e-posta ile bir hesap varsa yenileme bağlantısı oluşturuldu. Bağlantı 1 saat geçerlidir.</p><p class="uyari sari ust-bosluk">E-posta gönderimi henüz bağlı değil. Bağlantıyı mağaza yöneticisinden isteyebilirsin.</p>';
    });
  },
});
const yenileSayfasi = () => ({
  baslik: 'Yeni parola belirle',
  html: `<div class="kap sayfa"><div class="dar"><h1>Yeni parola belirle</h1><form class="form">${alan({ ad: 'parola', etiket: 'Yeni parola', tip: 'password', ipucu: 'En az 8 karakter, bir harf ve bir rakam', ozellik: 'autocomplete="new-password"' })}<p class="hata form-hata" role="alert"></p><button class="dugme ana genis">Parolayı Kaydet</button></form></div></div>`,
  kur() {
    formKur($('.dar form'), { parola: KURAL.parola }, async (g) => {
      await api('sifre-yenile', { yontem: 'POST', govde: { ...g, jeton: new URLSearchParams(location.search).get('jeton') } });
      oturumBitti();
      bildir('Parolan yenilendi. Yeni parolanla giriş yapabilirsin.');
      git('/giris', true);
    });
  },
});

/* ---------- Hesap ---------- */
const HESAP = [['/profilim', 'Profilim'], ['/siparislerim', 'Siparişlerim'], ['/adreslerim', 'Adres Defterim'], ['/favorilerim', 'Favorilerim']];
const hesap = (yol, baslik, html) => `<div class="kap sayfa"><div class="hesap-duzen"><nav class="hesap-menu" aria-label="Hesap"><ul>${HESAP.map(([y, a]) => `<li><a href="${y}" ${y === yol ? 'aria-current="page"' : ''}>${a}</a></li>`).join('')}<li><button data-cikis>Güvenli Çıkış</button></li></ul></nav><div class="hesap-icerik"><h1>${baslik}</h1>${html}</div></div></div>`;
const uyeye = (sayfa) => (...p) => (durumu.kullanici ? sayfa(...p) : girisIste());

const profilSayfasi = uyeye(() => {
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

const siparislerSayfasi = uyeye(async () => {
  const { siparisler } = await api('siparisler');
  return {
    baslik: 'Siparişlerim',
    html: hesap('/siparislerim', 'Siparişlerim', siparisler.length ? `<ul class="kutular">${siparisler.map((s) => `<li class="kutu"><div class="siparis-bas"><div><h2>#${s.no}</h2><p class="ikincil-yazi">${gun(s.tarih)}</p></div>${durum(s.durum)}<b class="tutar">${tl(s.toplam)}</b></div>
      <div class="siparis-urunler">${s.kalemler.slice(0, 4).map(kucukSahne).join('')}${s.kalemler.length > 4 ? `<span>+${s.kalemler.length - 4}</span>` : ''}<a class="dugme sade kucuk" href="/siparislerim/${s.no}" aria-label="#${s.no} numaralı siparişin detayı">Detay</a></div></li>`).join('')}</ul>`
      : bos('Henüz siparişin yok', 'Verdiğin siparişleri ve kargo durumunu buradan izlersin.', '<a class="dugme al" href="/urunler">Ürünleri incele</a>')),
  };
});

const siparisSayfasi = uyeye(async (no) => {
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

const adreslerSayfasi = uyeye(async () => {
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

const favorilerSayfasi = uyeye(async () => {
  const { urunler } = await api('favoriler');
  return { baslik: 'Favorilerim', html: hesap('/favorilerim', 'Favorilerim', urunler.length ? `<div class="liste-duzen tek">${raf(urunler)}</div>` : bos('Favori ürünün yok', 'Ürünlerin üzerindeki kalp simgesiyle buraya ekleyebilirsin.', '<a class="dugme al" href="/urunler">Ürünleri incele</a>')) };
});

/* ---------- Bilgi sayfaları ---------- */
const yaziSayfasi = (baslik, html) => () => ({ baslik, html: `<div class="kap sayfa"><article class="yazi-sayfa"><h1>${baslik}</h1>${html}</article></div>` });
const hakkimizda = yaziSayfasi('Hakkımızda', '<p class="ust-bosluk">b2c; ev, çalışma masası ve yol için ürünler satan bir çevrim içi mağazadır. Kataloğu küçük tutuyoruz: her kategoride az sayıda ürün, her üründe ölçü, malzeme ve stok bilgisi var.</p><p>Bu site bir internet programlama projesi olarak hazırlandı. Ürünler, markalar ve ödeme işlemleri örnektir.</p>');
const iletisim = yaziSayfasi('İletişim', '<h2>E-posta</h2><p><a href="mailto:destek@b2c.test">destek@b2c.test</a></p><h2>Siparişinle ilgili yazarken</h2><p>Sipariş numaranı eklersen daha hızlı yardımcı olabiliriz. Numarayı <a href="/siparislerim">Siparişlerim</a> sayfasında bulabilirsin.</p>');
const teslimat = yaziSayfasi('Teslimat ve iade', '<h2>Kargo ücreti</h2><p>Kargo 79,90 TL’dir. 1.500 TL ve üzeri siparişlerde ücretsizdir.</p><h2>Sipariş takibi</h2><p>Siparişin kargoya verildiğinde takip numarası sipariş detayında görünür.</p><h2>İptal</h2><p>Kargoya verilmemiş siparişi, sipariş detayındaki “Siparişi İptal Et” düğmesiyle iptal edebilirsin.</p><h2>İade</h2><p>Teslim aldığın ürünü 14 gün içinde iade edebilirsin. İade için sipariş numaranla <a href="/iletisim">bize yaz</a>.</p>');
const gizlilik = yaziSayfasi('Gizlilik politikası', '<h2>Hangi bilgileri saklıyoruz?</h2><p>Ad, e-posta, telefon, teslimat adresi ve sipariş geçmişi. Parolan geri döndürülemeyecek biçimde özetlenerek saklanır.</p><h2>Kart bilgileri</h2><p>Kart numaranın yalnızca son dört hanesi siparişle birlikte saklanır. Tam numara ve CVV kaydedilmez.</p><h2>Çerezler</h2><p>Yalnızca oturumunu açık tutan zorunlu çerez kullanılır. Sepetin kendi tarayıcında tutulur.</p>');
const bulunamadi = () => ({ baslik: 'Sayfa bulunamadı', html: `<div class="kap sayfa">${bos('Bu sayfa bulunamadı', 'Bağlantı eski olabilir ya da ürün satıştan kalkmış olabilir.', '<a class="dugme ana" href="/">Ana Sayfaya Dön</a>')}</div>` });

/* ---------- Gezinme ---------- */
const YOLLAR = [
  [/^\/$/, anaSayfa], [/^\/urunler$/, listeSayfasi], [/^\/urun\/([\w-]+)$/, urunSayfasi], [/^\/sepet$/, sepetSayfasi], [/^\/odeme$/, odemeSayfasi],
  [/^\/siparis-basarili\/(\d+)$/, basariSayfasi], [/^\/giris$/, () => girisSayfasi()], [/^\/yonetici-giris$/, () => girisSayfasi(true)], [/^\/uye-ol$/, uyeSayfasi],
  [/^\/sifremi-unuttum$/, unuttumSayfasi], [/^\/sifre-yenile$/, yenileSayfasi], [/^\/profilim$/, profilSayfasi], [/^\/siparislerim$/, siparislerSayfasi],
  [/^\/siparislerim\/(\d+)$/, siparisSayfasi], [/^\/adreslerim$/, adreslerSayfasi], [/^\/favorilerim$/, favorilerSayfasi],
  [/^\/hakkimizda$/, hakkimizda], [/^\/iletisim$/, iletisim], [/^\/teslimat-iade$/, teslimat], [/^\/gizlilik$/, gizlilik],
];
let sira = 0, temizle = null, sonYol = '';

function git(yol, yerine) {
  history[yerine ? 'replaceState' : 'pushState'](null, '', yol);
  ciz({ basa: true });
  return null;
}
async function ciz({ basa } = {}) {
  const bu = ++sira;
  sonYol = location.pathname + location.search;
  temizle?.(); temizle = null;
  panelleriKapat(); menuKapat();
  const bekleme = setTimeout(() => { if (bu === sira) icerik.innerHTML = '<div class="yukleniyor" role="status"><span class="gizli">Yükleniyor</span></div>'; }, 250);
  let sayfa;
  try {
    const [, is, p] = YOLLAR.map(([d, i]) => [d, i, location.pathname.match(d)]).find((x) => x[2]) || [0, bulunamadi, []];
    sayfa = await is(...p.slice(1));
  } catch (e) {
    if (bu !== sira) return;
    if (e.kod === 401) { oturumBitti(); clearTimeout(bekleme); return girisIste(); }
    if (e.kod === 404) sayfa = bulunamadi();
    else {
      if (!e.kod && e.kod !== 0) console.error(e);
      sayfa = { baslik: 'Bir sorun oluştu', html: `<div class="kap sayfa">${bos('Sayfa açılamadı', kac(e.kod === undefined ? 'İşleminiz şu anda gerçekleştirilemiyor. Lütfen birkaç dakika sonra tekrar deneyiniz.' : e.message), '<button class="dugme ana" data-yenile>Tekrar Dene</button>')}</div>` };
    }
  } finally { clearTimeout(bekleme); }
  if (bu !== sira || !sayfa) return;
  document.title = sayfa.baslik ? `${sayfa.baslik} | b2c` : 'b2c | Ev, masa ve yol için ürünler';
  icerik.innerHTML = sayfa.html;
  const ara = $('#ara');
  if (ara && document.activeElement !== ara) ara.value = location.pathname === '/urunler' ? new URLSearchParams(location.search).get('q') || '' : '';
  temizle = sayfa.kur?.() || null;
  if (basa) { scrollTo(0, 0); icerik.focus({ preventScroll: true }); }
}
addEventListener('popstate', () => { if (location.pathname + location.search !== sonYol) ciz({ basa: true }); });

document.addEventListener('click', async (e) => {
  const h = e.target;
  const ac = h.closest('.acilir>button');
  panelleriKapat(ac);
  if (ac) { const a = ac.getAttribute('aria-expanded') !== 'true'; ac.setAttribute('aria-expanded', a); ac.nextElementSibling.hidden = !a; return; }
  const m = h.closest('.menu-ac');
  if (m) { m.setAttribute('aria-expanded', ust.classList.toggle('menu-acik')); return; }
  const ekle = h.closest('[data-ekle]');
  if (ekle) return sepeteEkle(gorulen.get(Number(ekle.dataset.ekle)));
  if (h.closest('[data-yenile]')) return ciz();
  if (h.closest('[data-cikis]')) {
    try { await api('cikis', { yontem: 'POST' }); } catch (x) { return bildir(x.message, { hatali: true }); }
    sepet.bosalt(); oturumBitti(); git('/', true); bildir('Güvenli çıkış yapıldı.');
    return;
  }
  const f = h.closest('[data-favori]');
  if (f) {
    if (!durumu.kullanici) return bildir('Favorilere eklemek için giriş yapmalısın.', { hatali: true, bag: ['/giris?donus=' + encodeURIComponent(location.pathname + location.search), 'Giriş Yap'] });
    const id = Number(f.dataset.favori), var_ = durumu.favoriler.has(id);
    try {
      await api('favoriler/' + id, { yontem: var_ ? 'DELETE' : 'PUT' });
      var_ ? durumu.favoriler.delete(id) : durumu.favoriler.add(id);
      $$(`[data-favori="${id}"]`).forEach((b) => b.setAttribute('aria-pressed', !var_));
      bildir(var_ ? 'Favorilerden çıkarıldı.' : 'Favorilere eklendi.');
      if (location.pathname === '/favorilerim') ciz();
    } catch (x) { bildir(x.message, { hatali: true }); }
    return;
  }
  const a = h.closest('a[href^="/"]');
  if (a && !e.defaultPrevented && !e.ctrlKey && !e.metaKey && !e.shiftKey && !a.getAttribute('href').startsWith('/admin')) { e.preventDefault(); git(a.getAttribute('href')); }
});
document.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape') return;
  const b = $('.acilir>button[aria-expanded=true]');
  panelleriKapat(); menuKapat(); b?.focus();
});

altCiz();
try { await baslangic(); } catch { ustCiz(); }
ciz();
