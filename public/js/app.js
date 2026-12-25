// Mağaza arayüzünün giriş noktası: yol tablosu ve genel olaylar.
import { $, $$, api, bildir } from './ortak.js';
import { durumu, ust } from './durum.js';
import { baslangic, ciz, git, oturumBitti, yollariKur } from './gezinme.js';
import { gorulen } from './parcalar.js';
import { bulunamadi, gizlilik, hakkimizda, iletisim, teslimat } from './sayfalar/bilgi.js';
import { adreslerSayfasi, favorilerSayfasi, profilSayfasi, siparisSayfasi, siparislerSayfasi } from './sayfalar/hesap.js';
import { anaSayfa, listeSayfasi, urunSayfasi } from './sayfalar/katalog.js';
import { basariSayfasi, odemeSayfasi } from './sayfalar/odeme.js';
import { sepetSayfasi } from './sayfalar/sepet.js';
import { girisSayfasi, unuttumSayfasi, uyeSayfasi, yenileSayfasi } from './sayfalar/uyelik.js';
import { sepet, sepeteEkle } from './sepet.js';
import { altCiz, menuKapat, panelleriKapat, ustCiz } from './ust.js';

const YOLLAR = [
  [/^\/$/, anaSayfa], [/^\/urunler$/, listeSayfasi], [/^\/urun\/([\w-]+)$/, urunSayfasi], [/^\/sepet$/, sepetSayfasi], [/^\/odeme$/, odemeSayfasi],
  [/^\/siparis-basarili\/(\d+)$/, basariSayfasi], [/^\/giris$/, () => girisSayfasi()], [/^\/yonetici-giris$/, () => girisSayfasi(true)], [/^\/uye-ol$/, uyeSayfasi],
  [/^\/sifremi-unuttum$/, unuttumSayfasi], [/^\/sifre-yenile$/, yenileSayfasi], [/^\/profilim$/, profilSayfasi], [/^\/siparislerim$/, siparislerSayfasi],
  [/^\/siparislerim\/(\d+)$/, siparisSayfasi], [/^\/adreslerim$/, adreslerSayfasi], [/^\/favorilerim$/, favorilerSayfasi],
  [/^\/hakkimizda$/, hakkimizda], [/^\/iletisim$/, iletisim], [/^\/teslimat-iade$/, teslimat], [/^\/gizlilik$/, gizlilik],
];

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

yollariKur(YOLLAR, bulunamadi);
altCiz();
try { await baslangic(); } catch { ustCiz(); }
ciz();
