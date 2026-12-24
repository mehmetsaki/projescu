// Mağaza ve yönetim ekranının ortak yardımcıları.
export const $ = (s, k = document) => k.querySelector(s);
export const $$ = (s, k = document) => [...k.querySelectorAll(s)];
export const kac = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const tl = (k) => (k / 100).toLocaleString('tr-TR', { minimumFractionDigits: k % 100 ? 2 : 0, maximumFractionDigits: 2 }) + ' TL';
export const gun = (t, saat) => new Date(t).toLocaleString('tr-TR', { day: 'numeric', month: 'long', year: 'numeric', ...(saat && { hour: '2-digit', minute: '2-digit' }) });

const CIZIM = {
  ara: '<circle cx="11" cy="11" r="7"/><path d="m16.500 16.500 4.500 4.500"/>',
  sepet: '<path d="M4 9h16l-1.500 11h-13zM8.500 9V7a3.500 3.500 0 0 1 7 0v2"/>',
  kisi: '<circle cx="12" cy="8" r="4"/><path d="M4 21c1-5 4-7 8-7s7 2 8 7"/>',
  kalp: '<path d="M12 20.500C5 15.500 3 12 3 8.800 3 6 5 4 7.500 4 9.500 4 11 5 12 6.800 13 5 14.500 4 16.500 4 19 4 21 6 21 8.800c0 3.200-2 6.700-9 11.700z"/>',
  menu: '<path d="M4 7h16M4 12h16M4 17h16"/>', ok: '<path d="m6 9 6 6 6-6"/>', tik: '<path d="m5 12.500 4.500 4.500L19 7.500"/>',
  carpi: '<path d="M6 6l12 12M18 6 6 18"/>', unlem: '<path d="M12 4v10M12 19v.500"/>', cop: '<path d="M4 7h16M9 7V4h6v3M6 7l1 14h10l1-14"/>',
  goz: '<path d="M2 12c3-5 6-7 10-7s7 2 10 7c-3 5-6 7-10 7s-7-2-10-7z"/><circle cx="12" cy="12" r="3"/>',
  yildiz: '<path d="m12 3 2.700 5.800 6.300.700-4.700 4.300 1.300 6.200L12 16.900 6.400 20l1.300-6.200L3 9.500l6.300-.700z"/>',
  saat: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>', kamyon: '<path d="M2 6h12v11H2zM14 10h4l4 4v3h-8z"/><circle cx="7" cy="18" r="2"/><circle cx="18" cy="18" r="2"/>',
  kutu: '<path d="M3 7.500 12 3l9 4.500v9L12 21l-9-4.500zM3 7.500l9 4.500 9-4.500M12 12v9"/>',
};
export const ikon = (ad, sinif = '') => `<svg class="ikon ${sinif}" viewBox="0 0 24 24" aria-hidden="true">${CIZIM[ad]}</svg>`;

export const DURUM = {
  alindi: ['Sipariş Alındı', 'tik'], hazirlaniyor: ['Hazırlanıyor', 'saat'], kargoda: ['Kargoya Verildi', 'kamyon'],
  dagitimda: ['Dağıtımda', 'kamyon'], teslim: ['Teslim Edildi', 'tik'], iptal: ['İptal / İade Edildi', 'carpi'],
};
export const SIRA = ['alindi', 'hazirlaniyor', 'kargoda', 'dagitimda', 'teslim'];
export const durum = (d) => `<span class="durum ${d}">${ikon(DURUM[d][1])}${DURUM[d][0]}</span>`;

export async function api(yol, { yontem = 'GET', govde, dosya } = {}) {
  let y;
  try {
    y = await fetch('/api/' + yol, {
      method: yontem, body: dosya || (govde && JSON.stringify(govde)),
      headers: dosya ? { 'Content-Type': dosya.type || 'application/octet-stream' } : govde ? { 'Content-Type': 'application/json' } : {},
    });
  } catch {
    throw Object.assign(new Error('Mağazaya ulaşılamıyor. Lütfen bağlantınızı kontrol edip tekrar deneyiniz.'), { kod: 0 });
  }
  const veri = await y.json().catch(() => ({}));
  if (!y.ok) throw Object.assign(new Error(veri.hata || 'İşleminiz şu anda gerçekleştirilemiyor. Lütfen birkaç dakika sonra tekrar deneyiniz.'), { kod: y.status, alanlar: veri.alanlar });
  return veri;
}

export function bildir(mesaj, { hatali, bag } = {}) {
  const el = document.createElement('div');
  el.className = 'bildirim' + (hatali ? ' hatali' : '');
  el.innerHTML = `${ikon(hatali ? 'unlem' : 'tik')}<span>${kac(mesaj)}</span>${bag ? `<a href="${bag[0]}">${kac(bag[1])}</a>` : ''}`;
  $('#bildirimler').append(el);
  setTimeout(() => el.remove(), hatali ? 6000 : 4000);
}

/** Onay penceresi açar; kullanıcı onaylarsa true döner. */
export function onayla(baslik, aciklama, dugme, vazgec = 'Vazgeç') {
  return new Promise((bitir) => {
    const d = document.createElement('dialog');
    d.setAttribute('aria-labelledby', 'onay-baslik');
    d.innerHTML = `<h2 id="onay-baslik">${kac(baslik)}</h2><p>${kac(aciklama)}</p>
      <form method="dialog" class="dialog-dugme"><button class="dugme sade" value="">${kac(vazgec)}</button><button class="dugme sil" value="evet">${kac(dugme)}</button></form>`;
    d.addEventListener('close', () => { d.remove(); bitir(d.returnValue === 'evet'); });
    document.body.append(d);
    d.showModal();
  });
}

/** Etiketi, ipucu ve hata satırı olan form alanı üretir. */
export function alan({ ad, etiket, tip = 'text', deger = '', zorunlu = true, ipucu = '', ozellik = '', secenekler, sinif = '' }) {
  const ortak = `id="f-${ad}" name="${ad}" aria-describedby="${ipucu ? `i-${ad} ` : ''}h-${ad}" ${zorunlu ? 'required' : ''} ${ozellik}`;
  let giris;
  if (secenekler) giris = `<select ${ortak}>${secenekler.map(([v, m]) => `<option value="${kac(v)}" ${String(v) === String(deger ?? '') ? 'selected' : ''}>${kac(m)}</option>`).join('')}</select>`;
  else if (tip === 'textarea') giris = `<textarea ${ortak}>${kac(deger)}</textarea>`;
  else giris = `<input type="${tip}" ${ortak} value="${kac(deger)}">`;
  if (tip === 'password') giris = `<div class="parola-kutu">${giris}<button type="button" class="ikon-dugme" data-goster="f-${ad}" aria-pressed="false" aria-label="Parolayı göster">${ikon('goz')}</button></div>`;
  return `<div class="alan ${sinif}"><label for="f-${ad}">${etiket}${zorunlu ? ' <span class="zorunlu" aria-hidden="true">*</span>' : ''}</label>${giris}
    ${ipucu ? `<span class="ipucu" id="i-${ad}">${ipucu}</span>` : ''}<span class="hata" id="h-${ad}"></span></div>`;
}

export const KURAL = {
  eposta: (v) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim()) || 'Lütfen geçerli bir e-posta adresi giriniz.',
  telefon: (v) => /^(90|0)?5\d{9}$/.test(v.replace(/\D/g, '')) || 'Lütfen 05xx xxx xx xx biçiminde bir cep telefonu giriniz.',
  parola: (v) => (v.length >= 8 && /\p{L}/u.test(v) && /\d/.test(v)) || 'Parola en az 8 karakter olmalı, en az bir harf ve bir rakam içermelidir.',
  adSoyad: (v) => /\S+\s+\S+/.test(v.trim()) || 'Lütfen adınızı ve soyadınızı yazınız.',
};

function hataGoster(form, ad, mesaj) {
  const el = form.elements[ad], h = $(`#h-${ad}`, form);
  if (h) h.textContent = mesaj || '';
  if (el?.setAttribute) mesaj ? el.setAttribute('aria-invalid', 'true') : el.removeAttribute('aria-invalid');
}

/** Anlık doğrulama, alan altı hata, ilk hataya odak ve çift gönderim kilidi. */
export function formKur(form, kurallar, gonder) {
  form.noValidate = true;
  const denetle = (ad) => {
    const el = form.elements[ad];
    if (!el) return true;
    const v = el.value;
    let mesaj = '';
    if (el.required && !v.trim()) mesaj = 'Bu alan zorunludur.';
    else if (v && kurallar[ad]) { const s = kurallar[ad](v, form); if (s !== true) mesaj = s; }
    hataGoster(form, ad, mesaj);
    return !mesaj;
  };
  const adlar = [...new Set([...form.elements].map((e) => e.name).filter(Boolean))];
  // Düğmeye basılırken hata satırı açılırsa düğme kayar ve tıklama kaybolur; o durumda denetimi gönderime bırak.
  let dugmede = false;
  form.addEventListener('pointerdown', (e) => { dugmede = !!e.target.closest('button'); });
  form.addEventListener('focusout', (e) => { if (!dugmede && e.target.name && e.target.value) denetle(e.target.name); dugmede = false; });
  form.addEventListener('input', (e) => { if (e.target.getAttribute('aria-invalid')) denetle(e.target.name); });
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const dugme = e.submitter || $('[type=submit],button:not([type])', form);
    if (dugme.disabled) return;
    const genel = $('.form-hata', form);
    if (genel) genel.textContent = '';
    const hatali = adlar.filter((ad) => !denetle(ad));
    if (hatali.length) return form.elements[hatali[0]].focus();
    const birak = bekle(dugme);
    try {
      await gonder(Object.fromEntries(new FormData(form)), form);
    } catch (h) {
      const alanlar = Object.entries(h.alanlar || {});
      for (const [ad, m] of alanlar) hataGoster(form, ad, m);
      const ilk = alanlar.map(([ad]) => form.elements[ad]).find((x) => x?.focus);
      if (ilk) ilk.focus();
      else if (genel) genel.textContent = h.message;
      else bildir(h.message, { hatali: true });
    } finally { birak(); }
  });
}
export function bekle(dugme) {
  dugme.disabled = true;
  dugme.classList.add('bekliyor');
  return () => { dugme.disabled = false; dugme.classList.remove('bekliyor'); };
}

document.addEventListener('click', (e) => {
  const g = e.target.closest('[data-goster]');
  if (!g) return;
  const i = document.getElementById(g.dataset.goster), ac = i.type === 'password';
  i.type = ac ? 'text' : 'password';
  g.setAttribute('aria-pressed', ac);
  g.setAttribute('aria-label', ac ? 'Parolayı gizle' : 'Parolayı göster');
});
