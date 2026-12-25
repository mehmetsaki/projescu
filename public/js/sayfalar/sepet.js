// Sepet sayfası.
import { $, kac, tl, ikon, bildir, onayla } from '../ortak.js';
import { icerik } from '../durum.js';
import { bos, hesapDokumu, kucukSahne } from '../parcalar.js';
import { sepet } from '../sepet.js';

/* ---------- Sepet ---------- */
export async function sepetSayfasi() {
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
