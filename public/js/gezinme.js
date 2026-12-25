// Adres değiştikçe sayfayı çizen yönlendirici ve oturum yardımcıları.
import { $, kac, api } from './ortak.js';
import { durumu, icerik } from './durum.js';
import { bos } from './parcalar.js';
import { aramayiBagla, menuKapat, panelleriKapat, ustCiz } from './ust.js';

export const donus = () => { const d = new URLSearchParams(location.search).get('donus') || ''; return /^\/(?![/\\])/.test(d) ? d : ''; };
export const girisIste = () => git('/giris?donus=' + encodeURIComponent(location.pathname), true);
export function oturumBitti() { durumu.kullanici = null; durumu.favoriler = new Set(); ustCiz(); }
export async function baslangic() {
  const v = await api('baslangic');
  Object.assign(durumu, { kullanici: v.kullanici, kategoriler: v.kategoriler, favoriler: new Set(v.favoriler) });
  ustCiz();
}


let sira = 0, temizle = null, yollar = [], bulunamadi = null;
export const gezinti = { sonYol: '' };
export function yollariKur(liste, yok) { yollar = liste; bulunamadi = yok; }

export function git(yol, yerine) {
  history[yerine ? 'replaceState' : 'pushState'](null, '', yol);
  ciz({ basa: true });
  return null;
}
aramayiBagla(git);
export async function ciz({ basa } = {}) {
  const bu = ++sira;
  gezinti.sonYol = location.pathname + location.search;
  temizle?.(); temizle = null;
  panelleriKapat(); menuKapat();
  const bekleme = setTimeout(() => { if (bu === sira) icerik.innerHTML = '<div class="yukleniyor" role="status"><span class="gizli">Yükleniyor</span></div>'; }, 250);
  let sayfa;
  try {
    const [, is, p] = yollar.map(([d, i]) => [d, i, location.pathname.match(d)]).find((x) => x[2]) || [0, bulunamadi, []];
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
addEventListener('popstate', () => { if (location.pathname + location.search !== gezinti.sonYol) ciz({ basa: true }); });

