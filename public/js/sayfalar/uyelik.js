// Giriş, üyelik ve parola sayfaları.
import { $, api, bildir, alan, KURAL, formKur } from '../ortak.js';
import { durumu } from '../durum.js';
import { baslangic, donus, git, oturumBitti } from '../gezinme.js';

/* ---------- Üyelik ---------- */
export function girisSayfasi(yonetici) {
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
export function uyeSayfasi() {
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
export const unuttumSayfasi = () => ({
  baslik: 'Şifremi unuttum',
  html: `<div class="kap sayfa"><div class="dar"><h1>Şifremi unuttum</h1><p>E-posta adresini yaz, parolanı yenilemen için bir bağlantı oluşturalım.</p><form class="form">${alan({ ad: 'eposta', etiket: 'E-posta', tip: 'email', ozellik: 'autocomplete="email"' })}<p class="hata form-hata" role="alert"></p><button class="dugme ana genis">Yenileme Bağlantısı İste</button></form></div></div>`,
  kur() {
    formKur($('.dar form'), { eposta: KURAL.eposta }, async (g) => {
      await api('sifre-unuttum', { yontem: 'POST', govde: g });
      $('.dar').innerHTML = '<h1>İsteğin alındı</h1><p>Bu e-posta ile bir hesap varsa yenileme bağlantısı oluşturuldu. Bağlantı 1 saat geçerlidir.</p><p class="uyari sari ust-bosluk">E-posta gönderimi henüz bağlı değil. Bağlantıyı mağaza yöneticisinden isteyebilirsin.</p>';
    });
  },
});
export const yenileSayfasi = () => ({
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
