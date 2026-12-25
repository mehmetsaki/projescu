// Sepet durumu ve sepete ekleme.
import { $, ikon, api, bildir } from './ortak.js';

/* ---------- Sepet (tarayıcıda yalnızca ürün no ve adet tutulur; fiyatı sunucu hesaplar) ---------- */
const oku = (a, v) => { try { return JSON.parse(localStorage.getItem(a)) ?? v; } catch { return v; } };
const yaz = (a, v) => { try { localStorage.setItem(a, JSON.stringify(v)); } catch { /* özel pencere: sepet bu sayfayla sınırlı kalır */ } };
export const sepet = {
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

export function sepeteEkle(u, adet = 1) {
  if (sepet.adet(u.id) + adet > u.stok) {
    return bildir(`Stok adedinden fazla ürün seçilemez. ${u.ad} için stokta ${u.stok} adet var.`, { hatali: true });
  }
  sepet.ata(u.id, sepet.adet(u.id) + adet);
  $('.rozet')?.classList.add('zipla');
  bildir('Ürün başarıyla sepete eklendi.', { bag: ['/sepet', 'Sepete git'] });
}
export function rozetCiz() {
  const n = sepet.urunler.reduce((t, u) => t + u.adet, 0), b = $('#sepet-bag');
  if (!b) return;
  b.setAttribute('aria-label', `Sepetim, ${n} ürün`);
  b.innerHTML = ikon('sepet') + (n ? `<span class="rozet">${n}</span>` : '');
}
