// Yönetim paneli. Bu dosyayı sunucu yalnızca yönetici oturumuna gönderir.
import { $, $$, kac, tl, gun, ikon, durum, DURUM, SIRA, api, bildir, onayla, alan, formKur, bekle } from '/js/ortak.js';

const icerik = $('#icerik');
const MENU = [['/admin', 'Dashboard'], ['/admin/urunler', 'Ürünler'], ['/admin/kategoriler', 'Kategoriler'], ['/admin/siparisler', 'Siparişler'], ['/admin/musteriler', 'Müşteriler'], ['/admin/raporlar', 'Raporlar']];
const tablo = (basliklar, satirlar, bosYazi) => `<div class="tablo" tabindex="0" role="region" aria-label="Tablo"><table><thead><tr>${basliklar.map((b) => { const s = b.startsWith('#'); return `<th scope="col" ${s ? 'class="sayi"' : ''}>${s ? b.slice(1) : b || '<span class="gizli">İşlemler</span>'}</th>`; }).join('')}</tr></thead>
  <tbody>${satirlar.length ? satirlar.join('') : `<tr><td colspan="${basliklar.length}">${bosYazi}</td></tr>`}</tbody></table></div>`;
const urunHucre = (u, alt = '') => `<div class="urun-hucre"><img src="${u.gorsel}" alt=""><span>${kac(u.ad)}${alt ? `<small>${alt}</small>` : ''}</span></div>`;
const stokYazi = (n) => (n === 0 ? `<span class="stok yok">${ikon('carpi')}Tükendi</span>` : n <= 5 ? `<span class="stok az">${ikon('unlem')}${n} adet</span>` : `${n}`);
const girdi = (k) => (k / 100).toFixed(k % 100 ? 2 : 0).replace('.', ',');

function pencere(html) {
  const d = document.createElement('dialog');
  d.className = 'buyuk';
  d.innerHTML = html;
  d.addEventListener('close', () => d.remove());
  d.addEventListener('click', (e) => { if (e.target.closest('[data-kapat]')) d.close(); });
  document.body.append(d);
  d.showModal();
  return d;
}
/** Onay ister, işlemi yapar, sonucu bildirir ve ekranı yeniler. */
async function yap(is, mesaj) {
  try { await is(); bildir(mesaj); } catch (e) { bildir(e.message, { hatali: true }); }
  await ciz();
}

/* ---------- Dashboard ---------- */
async function ozet() {
  const o = await api('admin/ozet');
  return { baslik: 'Dashboard', html: `<div class="bas"><h1>Dashboard</h1></div>
    <dl class="sayilar"><div><dt>Toplam satış</dt><dd>${tl(o.satis)}</dd></div><div><dt>Bekleyen sipariş</dt><dd>${o.bekleyen}</dd></div><div><dt>Kritik stok</dt><dd>${o.kritik.length} ürün</dd></div><div><dt>Müşteri</dt><dd>${o.musteri}</dd></div></dl>
    <div class="iki-pano"><section><div class="bas"><h2>Son siparişler</h2><a href="/admin/siparisler">Tüm siparişler</a></div>
      ${tablo(['No', 'Müşteri', 'Durum', '#Tutar'], o.son.map((s) => `<tr><td class="nowrap">#${s.no}<small>${gun(s.tarih)}</small></td><td>${kac(s.musteri)}</td><td>${durum(s.durum)}</td><td class="sayi">${tl(s.toplam)}</td></tr>`), 'Henüz sipariş yok.')}</section>
    <section><div class="bas"><h2>Kritik stok</h2><a href="/admin/urunler">Ürünlere git</a></div>
      ${tablo(['Ürün', '#Stok'], o.kritik.map((u) => `<tr><td>${urunHucre(u)}</td><td class="sayi">${stokYazi(u.stok)}</td></tr>`), 'Stoğu azalan ürün yok.')}</section></div>` };
}

/* ---------- Ürünler ---------- */
async function urunler() {
  const { urunler: liste, kategoriler } = await api('admin/urunler');
  const kaynak = [...new Set(liste.map((u) => u.gorsel))].sort();
  const satirlar = () => {
    const q = $('#ara')?.value.toLocaleLowerCase('tr') || '', k = Number($('#kat')?.value);
    return tablo(['Ürün', 'Kategori', '#Fiyat', '#Stok', ''], liste.filter((u) => (!k || u.kategori_id === k) && `${u.ad} ${u.marka}`.toLocaleLowerCase('tr').includes(q)).map((u) => `<tr><td>${urunHucre(u, kac(u.marka))}</td><td>${kac(u.kategori)}</td><td class="sayi">${tl(u.fiyat)}${u.eski_fiyat ? `<small><s>${tl(u.eski_fiyat)}</s></small>` : ''}</td><td class="sayi">${stokYazi(u.stok)}</td>
      <td><div class="islem"><button class="metin-dugme" data-duzenle="${u.id}" aria-label="${kac(u.ad)} ürününü düzenle">Düzenle</button><button class="metin-dugme kirmizi" data-sil="${u.id}" aria-label="${kac(u.ad)} ürününü sil">Sil</button></div></td></tr>`), 'Aramanıza uygun ürün yok.');
  };
  const form = (u = {}) => {
    const d = pencere(`<h2>${u.id ? 'Ürünü düzenle' : 'Yeni ürün'}</h2><form class="form iki">
      ${alan({ ad: 'ad', etiket: 'Ürün adı', deger: u.ad, ozellik: 'maxlength="120"' })}${alan({ ad: 'marka', etiket: 'Marka', deger: u.marka, ozellik: 'maxlength="60"' })}
      ${alan({ ad: 'kategori_id', etiket: 'Kategori', deger: u.kategori_id, secenekler: [['', 'Kategori seç'], ...kategoriler.map((k) => [k.id, k.ust_id ? `${kategoriler.find((x) => x.id === k.ust_id).ad} / ${k.ad}` : k.ad])] })}
      ${alan({ ad: 'stok', etiket: 'Stok adedi', deger: u.stok ?? '', ozellik: 'inputmode="numeric" maxlength="6"' })}
      ${alan({ ad: 'fiyat', etiket: 'Fiyat (TL)', deger: u.fiyat ? girdi(u.fiyat) : '', ipucu: 'KDV dahil. Örnek: 1249,90', ozellik: 'inputmode="decimal"' })}
      ${alan({ ad: 'eski_fiyat', etiket: 'İndirim öncesi fiyat (TL)', deger: u.eski_fiyat ? girdi(u.eski_fiyat) : '', zorunlu: false, ipucu: 'İndirim yoksa boş bırakın.', ozellik: 'inputmode="decimal"' })}
      ${alan({ ad: 'aciklama', etiket: 'Açıklama', tip: 'textarea', deger: u.aciklama, sinif: 'tam', ozellik: 'maxlength="2000"' })}
      ${alan({ ad: 'ozellikler', etiket: 'Teknik özellikler', tip: 'textarea', zorunlu: false, deger: (u.ozellikler || []).map((o) => o.join(': ')).join('\n'), sinif: 'tam', ipucu: 'Her satıra bir özellik yazın. Örnek: Malzeme: Seramik' })}
      <div class="gorsel-sec tam"><span class="kucuk-sahne"><img id="onizleme" alt="Seçilen görsel" ${u.gorsel ? `src="${u.gorsel}"` : 'hidden'}></span><div class="form">
        <div class="alan"><label for="dosya">Görsel yükle</label><input type="file" id="dosya" accept="image/png,image/jpeg,image/webp" aria-describedby="i-dosya"><span class="ipucu" id="i-dosya">PNG, JPG ya da WebP, en fazla 4 MB</span></div>
        ${alan({ ad: 'gorsel', etiket: 'ya da mevcut görsellerden seç', deger: u.gorsel, secenekler: [['', 'Görsel seç'], ...kaynak.map((g) => [g, g.split('/').pop()])] })}
        ${alan({ ad: 'alt', etiket: 'Görsel açıklaması', deger: u.alt, ipucu: 'Ekran okuyucular için görselde ne olduğunu yazın.', ozellik: 'maxlength="200"' })}</div></div>
      <label class="onay tam"><input type="checkbox" name="one_cikan" value="1" ${u.one_cikan ? 'checked' : ''}>Ana sayfada öne çıkar</label>
      <p class="hata form-hata tam" role="alert"></p><div class="dialog-dugme tam"><button type="button" class="dugme sade" data-kapat>Vazgeç</button><button class="dugme ana" type="submit">Ürünü Kaydet</button></div></form>`);
    const sec = $('#f-gorsel', d), oniz = $('#onizleme', d), kaydet = $('[type=submit]', d);
    const goster = () => { oniz.hidden = !sec.value; if (sec.value) oniz.src = sec.value; };
    sec.addEventListener('change', goster);
    $('#dosya', d).addEventListener('change', async (e) => {
      const dosya = e.target.files[0];
      if (!dosya) return;
      if (dosya.size > 4 * 1024 * 1024) { e.target.value = ''; return bildir('Görsel 4 MB’den büyük olamaz.', { hatali: true }); }
      const birak = bekle(kaydet);
      try {
        const { gorsel } = await api('admin/gorsel', { yontem: 'POST', dosya });
        sec.add(new Option(dosya.name, gorsel, true, true));
        goster();
        sec.dispatchEvent(new Event('input', { bubbles: true }));
      } catch (h) { bildir(h.message, { hatali: true }); e.target.value = ''; } finally { birak(); }
    });
    formKur($('form', d), {}, async (g) => {
      await api('admin/urunler' + (u.id ? '/' + u.id : ''), { yontem: u.id ? 'PUT' : 'POST', govde: g });
      d.close();
      bildir(u.id ? 'Ürün güncellendi.' : 'Ürün yayınlandı.');
      ciz();
    });
  };
  return {
    baslik: 'Ürünler',
    html: `<div class="bas"><h1>Ürünler</h1><button class="dugme ana" id="yeni">Yeni Ürün Ekle</button></div>
      <div class="suzme"><div class="alan genis"><label for="ara">Ürün ara</label><input id="ara" type="search" placeholder="Ad ya da marka"></div>
      <div class="alan"><label for="kat">Kategori</label><select id="kat"><option value="">Tümü</option>${kategoriler.filter((k) => k.urun_sayisi).map((k) => `<option value="${k.id}">${kac(k.ad)}</option>`).join('')}</select></div></div><div id="liste">${satirlar()}</div>`,
    kur() {
      $('#yeni').addEventListener('click', () => form());
      for (const s of ['#ara', '#kat']) $(s).addEventListener('input', () => { $('#liste').innerHTML = satirlar(); });
      $('#liste').addEventListener('click', async (e) => {
        const d = e.target.closest('[data-duzenle]'), s = e.target.closest('[data-sil]');
        const u = liste.find((x) => x.id === Number((d || s)?.dataset[d ? 'duzenle' : 'sil']));
        if (d) form(u);
        if (s && await onayla('Ürün silinsin mi?', `${u.ad} mağazadan kaldırılacak. Geçmiş siparişlerde görünmeye devam eder.`, 'Ürünü Sil')) yap(() => api('admin/urunler/' + u.id, { yontem: 'DELETE' }), 'Ürün silindi.');
      });
    },
  };
}

/* ---------- Kategoriler ---------- */
async function kategoriler() {
  const { kategoriler: liste } = await api('baslangic');
  const altlar = (id) => liste.filter((k) => (k.ust_id ?? null) === id);
  const kendisiVeAltlari = (id) => [id, ...altlar(id).flatMap((k) => kendisiVeAltlari(k.id))];
  const toplam = (k) => k.urun_sayisi + altlar(k.id).reduce((t, a) => t + toplam(a), 0);
  const agac = (ust) => altlar(ust).map((k) => `<li><div><span>${ust ? kac(k.ad) : `<b>${kac(k.ad)}</b>`}</span><span class="ikincil-yazi">${toplam(k)} ürün</span>
    <span class="islem"><button class="metin-dugme" data-duzenle="${k.id}" aria-label="${kac(k.ad)} kategorisini düzenle">Düzenle</button><button class="metin-dugme kirmizi" data-sil="${k.id}" aria-label="${kac(k.ad)} kategorisini sil">Sil</button></span></div>${altlar(k.id).length ? `<ul>${agac(k.id)}</ul>` : ''}</li>`).join('');
  const form = (k = {}) => {
    const yasak = k.id ? kendisiVeAltlari(k.id) : [];
    const d = pencere(`<h2>${k.id ? 'Kategoriyi düzenle' : 'Yeni kategori'}</h2><form class="form">${alan({ ad: 'ad', etiket: 'Kategori adı', deger: k.ad, ozellik: 'maxlength="60"' })}
      ${alan({ ad: 'ust_id', etiket: 'Üst kategori', zorunlu: false, deger: k.ust_id, secenekler: [['', 'Yok, ana kategori'], ...liste.filter((x) => !yasak.includes(x.id)).map((x) => [x.id, x.ad])] })}
      <p class="hata form-hata" role="alert"></p><div class="dialog-dugme"><button type="button" class="dugme sade" data-kapat>Vazgeç</button><button class="dugme ana" type="submit">Kategoriyi Kaydet</button></div></form>`);
    formKur($('form', d), {}, async (g) => { await api('admin/kategoriler' + (k.id ? '/' + k.id : ''), { yontem: k.id ? 'PUT' : 'POST', govde: g }); d.close(); bildir('Kategori kaydedildi.'); ciz(); });
  };
  return {
    baslik: 'Kategoriler', html: `<div class="bas"><h1>Kategoriler</h1><button class="dugme ana" id="yeni">Yeni Kategori Ekle</button></div><ul class="kategori-liste">${agac(null)}</ul>`,
    kur() {
      $('#yeni').addEventListener('click', () => form());
      $('.kategori-liste').addEventListener('click', async (e) => {
        const d = e.target.closest('[data-duzenle]'), s = e.target.closest('[data-sil]');
        if (d) form(liste.find((k) => k.id === Number(d.dataset.duzenle)));
        if (!s) return;
        const k = liste.find((x) => x.id === Number(s.dataset.sil));
        if (await onayla('Kategori silinsin mi?', `${k.ad} kategorisi silinecek.`, 'Kategoriyi Sil')) yap(() => api('admin/kategoriler/' + k.id, { yontem: 'DELETE' }), 'Kategori silindi.');
      });
    },
  };
}

/* ---------- Siparişler ---------- */
const suz = { durum: '', q: '', tarih: '' };
async function siparisler() {
  const { siparisler: liste } = await api('admin/siparisler');
  const satirlar = () => {
    const q = suz.q.toLocaleLowerCase('tr').replace('#', '');
    const sinir = suz.tarih && Date.now() - Number(suz.tarih) * 864e5;
    return tablo(['No', 'Müşteri', '#Tutar', 'Durum', ''], liste.filter((s) => (!suz.durum || s.durum === suz.durum) && (!sinir || new Date(s.tarih) >= sinir) && `${s.no} ${s.musteri} ${s.eposta}`.toLocaleLowerCase('tr').includes(q)).map((s) => {
      const i = SIRA.indexOf(s.durum), sonraki = i >= 0 && SIRA[i + 1];
      return `<tr><td class="nowrap"><button class="metin-dugme" data-detay="${s.no}" aria-label="#${s.no} numaralı siparişin detayı">#${s.no}</button><small>${gun(s.tarih)}</small></td><td>${kac(s.musteri)}<small>${kac(s.eposta)}</small></td><td class="sayi">${tl(s.toplam)}</td><td>${durum(s.durum)}</td>
        <td>${s.durum === 'iptal' ? '' : `<div class="durum-islem">${sonraki ? `<button class="dugme ana kucuk" data-no="${s.no}" data-durum="${sonraki}">${DURUM[sonraki][0]} yap</button>` : ''}
          <select class="kucuk-sec" data-no="${s.no}" aria-label="#${s.no} için başka bir durum seç"><option value="">Diğer</option>${SIRA.slice(i + 2).map((d) => `<option value="${d}">${DURUM[d][0]}</option>`).join('')}<option value="iptal">${DURUM.iptal[0]}</option></select></div>`}</td></tr>`;
    }), 'Bu filtrelere uygun sipariş yok.');
  };
  const degistir = async (no, d) => {
    if (d === 'iptal' && !await onayla('Sipariş iptal edilsin mi?', `#${no} iptal ya da iade olarak işaretlenecek ve ürünler stoğa geri eklenecek. Bu işlem geri alınamaz.`, 'Siparişi İptal Et', 'Siparişi Koru')) return ciz();
    yap(() => api('admin/siparisler/' + no, { yontem: 'PUT', govde: { durum: d } }), `#${no} durumu “${DURUM[d][0]}” yapıldı.`);
  };
  return {
    baslik: 'Siparişler',
    html: `<div class="bas"><h1>Siparişler</h1></div><div class="suzme"><div class="alan genis"><label for="q">Sipariş ara</label><input id="q" type="search" placeholder="Sipariş no, müşteri ya da e-posta" value="${kac(suz.q)}"></div>
      <div class="alan"><label for="durum">Durum</label><select id="durum"><option value="">Tümü</option>${Object.entries(DURUM).map(([k, [a]]) => `<option value="${k}" ${suz.durum === k ? 'selected' : ''}>${a}</option>`).join('')}</select></div>
      <div class="alan"><label for="tarih">Tarih</label><select id="tarih">${[['', 'Tümü'], ['7', 'Son 7 gün'], ['30', 'Son 30 gün']].map(([v, m]) => `<option value="${v}" ${suz.tarih === v ? 'selected' : ''}>${m}</option>`).join('')}</select></div></div><div id="liste">${satirlar()}</div>`,
    kur() {
      for (const a of ['q', 'durum', 'tarih']) $('#' + a).addEventListener('input', (e) => { suz[a] = e.target.value; $('#liste').innerHTML = satirlar(); });
      $('#liste').addEventListener('change', (e) => { if (e.target.matches('.kucuk-sec') && e.target.value) degistir(e.target.dataset.no, e.target.value); });
      $('#liste').addEventListener('click', (e) => {
        const b = e.target.closest('[data-durum]'), t = e.target.closest('[data-detay]');
        if (b) { bekle(b); degistir(b.dataset.no, b.dataset.durum); }
        if (!t) return;
        const s = liste.find((x) => x.no === t.dataset.detay);
        pencere(`<h2>Sipariş #${s.no}</h2><p class="satir-arasi"><span>${gun(s.tarih, true)}</span>${durum(s.durum)}</p>
          ${tablo(['Ürün', '#Adet', '#Tutar'], s.kalemler.map((k) => `<tr><td>${urunHucre(k)}</td><td class="sayi">${k.adet}</td><td class="sayi">${tl(k.fiyat * k.adet)}</td></tr>`))}
          <p class="ust-bosluk">${s.indirim ? `Kupon ${kac(s.kupon)}: −${tl(s.indirim)}. ` : ''}Kargo: ${s.kargo ? tl(s.kargo) : 'ücretsiz'}. <b>Toplam: ${tl(s.toplam)}</b></p>
          <p>Ödeme: ${s.odeme === 'kart' ? `kart, son dört hane ${kac(s.kart_son4)}` : 'kapıda'}${s.takip_no ? `. Takip no: ${kac(s.takip_no)}` : ''}</p>
          <p class="ust-bosluk"><b>Teslimat adresi</b><br>${kac(s.adres.ad)}, ${kac(s.adres.telefon)}<br>${kac(s.adres.satir)}, ${kac(s.adres.ilce)} / ${kac(s.adres.il)}</p>
          <div class="dialog-dugme"><button class="dugme sade" data-kapat>Kapat</button></div>`);
      });
    },
  };
}

/* ---------- Müşteriler ve raporlar ---------- */
async function musteriler() {
  const { musteriler: m } = await api('admin/musteriler');
  return { baslik: 'Müşteriler', html: `<div class="bas"><h1>Müşteriler</h1></div>${tablo(['Ad soyad', 'Telefon', 'Üyelik', '#Sipariş', '#Harcama'], m.map((k) => `<tr><td>${kac(k.ad)}<small>${kac(k.eposta)}</small></td><td class="nowrap">${kac(k.telefon)}</td><td class="nowrap">${gun(k.tarih)}</td><td class="sayi">${k.siparis}</td><td class="sayi">${tl(k.harcama)}</td></tr>`), 'Henüz müşteri yok.')}` };
}
async function raporlar() {
  const r = await api('admin/raporlar');
  const s = (x, ad) => `<tr><td>${kac(ad)}</td><td class="sayi">${x.adet ?? x.siparis}</td><td class="sayi">${tl(x.tutar)}</td></tr>`;
  return { baslik: 'Raporlar', html: `<div class="bas"><h1>Raporlar</h1></div><p class="ikincil-yazi">İptal edilen siparişler dahil değildir. Ürün ve kategori tutarları kupon ve kargo öncesidir.</p><div class="rapor ust-bosluk">
    <section><h2>Aylara göre satış</h2>${tablo(['Ay', '#Sipariş', '#Tutar'], r.aylar.map((x) => s(x, new Date(x.ay + '-15').toLocaleDateString('tr-TR', { month: 'long', year: 'numeric' }))), 'Henüz satış yok.')}</section>
    <section><h2>Kategoriye göre satış</h2>${tablo(['Kategori', '#Adet', '#Tutar'], r.kategoriler.map((x) => s(x, x.ad)), 'Henüz satış yok.')}</section>
    <section><h2>En çok satan ürünler</h2>${tablo(['Ürün', '#Adet', '#Tutar'], r.urunler.map((x) => s(x, x.ad)), 'Henüz satış yok.')}</section></div>` };
}

/* ---------- Gezinme ---------- */
const SAYFA = { '/admin': ozet, '/admin/urunler': urunler, '/admin/kategoriler': kategoriler, '/admin/siparisler': siparisler, '/admin/musteriler': musteriler, '/admin/raporlar': raporlar };
let sira = 0;
async function ciz() {
  const bu = ++sira, yol = location.pathname.replace(/\/$/, '');
  if (!SAYFA[yol]) return location.replace('/admin');
  $('#menu').innerHTML = MENU.map(([y, a]) => `<li><a href="${y}" ${y === yol ? 'aria-current="page"' : ''}>${a}</a></li>`).join('');
  try {
    const s = await SAYFA[yol]();
    if (bu !== sira) return;
    document.title = `${s.baslik} | b2c yönetim`;
    icerik.innerHTML = s.html;
    s.kur?.();
  } catch (e) {
    if (e.kod === 401 || e.kod === 403) return location.assign('/yonetici-giris');
    if (bu !== sira) return;
    console.error(e);
    icerik.innerHTML = '<div class="bos"><h1>Sayfa açılamadı</h1><p>İşleminiz şu anda gerçekleştirilemiyor. Lütfen birkaç dakika sonra tekrar deneyiniz.</p></div>';
  }
}
document.addEventListener('click', (e) => {
  const a = e.target.closest('a[href^="/admin"]');
  if (!a || e.ctrlKey || e.metaKey || e.shiftKey) return;
  e.preventDefault();
  $$('dialog').forEach((d) => d.close());
  history.pushState(null, '', a.getAttribute('href'));
  scrollTo(0, 0);
  ciz();
});
addEventListener('popstate', ciz);
$('#cikis').addEventListener('click', async () => {
  try { await api('cikis', { yontem: 'POST' }); location.assign('/'); } catch (e) { bildir(e.message, { hatali: true }); }
});
ciz();
