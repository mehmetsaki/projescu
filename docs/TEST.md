# Test belgesi

## Çalıştırma

```
npm test
```

`node:test` kullanılır, ek paket gerekmez. Her test dosyası sunucuyu geçici bir veri klasörü (`B2C_VERI`) ve boş bir portla başlatır; `data/` klasörüne dokunulmaz.

## Son sonuç

Tarih: 2026-12-25, Node.js v22.24.0, Linux.

| Testler | Geçen | Kalan | Atlanan | Süre |
| --- | --- | --- | --- | --- |
| 38 | 38 | 0 | 0 | yaklaşık 4,8 sn |

| Dosya | Test | Kapsam |
| --- | --- | --- |
| `test/uyelik.test.js` | 10 | Kayıt, giriş, çıkış, deneme sınırı, profil, parola değiştirme ve sıfırlama, form doğrulaması |
| `test/crud.test.js` | 8 | Ürün, kategori, görsel, adres, favori, yorum, arama ve rapor uçları |
| `test/guvenlik.test.js` | 8 | 400/404/405/413/415, SQL enjeksiyonu, kaynak (CSRF) denetimi, başlıklar, `HTTPS` ve `YONETICI_PAROLA` |
| `test/siparis.test.js` | 7 | Sepet hesabı, ödeme hataları, stok, tekrar gönderim, durum akışı, iptal |
| `test/yetki.test.js` | 4 | 401, 403, başka üyenin kayıtlarına erişim, `/admin` koruması |
| `test/goc.test.js` | 1 | Birincil anahtarsız eski veritabanının veri kaybetmeden taşınması |

## Elle yapılan denetimler (2026-12-25)

- Tarayıcı denemesi (Playwright, Chromium): mağaza ve yönetim sayfaları, sepet, sipariş, iptal, üyelik ve kategori ekleme; 41 adım tamamlandı, konsol hatası görülmedi. Bu deneme `npm test` içinde değildir.
- İlk sürümün koduyla oluşturulan veritabanı yeni kodla açıldı: satır sayıları ve içerikler aynı kaldı, yabancı anahtar ihlali yok, `integrity_check` sonucu `ok`.
- `Host` başlığını değiştiren bir vekil sunucu arkasında tarayıcıdan gönderilen POST isteği 200 döndü.

## Kapsam dışı

- Arayüz için depoda otomatik test yoktur.
- Node.js 22.13 ve Windows üzerinde çalıştırılmadı.
