// CSRF koruması: durum değiştiren istekler yalnızca mağazanın kendi sayfalarından kabul edilir.

/**
 * Sec-Fetch-Site ve Origin başlıklarını tarayıcı yazar; başka bir sitenin betiği bunları değiştiremez.
 * HTTPS vekil sunucusu arkasında Host değişebileceği için önce Sec-Fetch-Site'a bakılır, HTTPS=1 iken
 * X-Forwarded-Host da kabul edilir (başka bir site bu başlığı CORS izni olmadan gönderemez).
 * Origin göndermeyen istemciler (curl, testler) tarayıcı kaynaklı CSRF riski taşımaz.
 */
export function kokenUygun(basliklar) {
  const site = basliklar['sec-fetch-site'];
  if (site) return site === 'same-origin' || site === 'none';
  const koken = basliklar.origin;
  if (!koken) return true;
  const adres = URL.parse(koken)?.host;
  const vekil = process.env.HTTPS === '1' ? basliklar['x-forwarded-host']?.split(',')[0].trim() : undefined;
  return !!adres && (adres === basliklar.host || adres === vekil);
}
