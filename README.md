# b2c

E-ticaret sitesi. Node.js ve Node'un yerleşik SQLite veritabanıyla çalışır, ek paket kurulumu gerekmez.

## Çalıştırma

Node.js 22.13 ya da üstü gerekir.

```
npm start
```

Ardından http://localhost:3000 adresini aç. İlk açılışta örnek ürünler, hesaplar ve siparişler oluşturulur.

| Hesap | E-posta | Parola |
| --- | --- | --- |
| Müşteri | musteri@b2c.test | Musteri123 |
| Yönetici | yonetici@b2c.test | Yonetici123 |

Yönetim paneli: http://localhost:3000/admin

- Test kartı: `4242 4242 4242 4242`, ileri bir tarih, herhangi bir CVV
- Reddedilen kart: `4000 0000 0000 0002`
- Kupon: `MERHABA10` (ilk siparişte %10)
- Örnek veriye dönmek için sunucuyu durdurup `npm run sifirla` çalıştır. Bütün sipariş ve üyeler silinir.
- Aynı ağdaki telefondan denemek için sunucuyu `HOST=0.0.0.0` ortam değişkeniyle başlat.
- "Şifremi Unuttum" bağlantısı, e-posta servisi olmadığı için sunucu penceresine yazılır.

## Klasörler

| Yol | İçerik |
| --- | --- |
| `server.js` | Sunucu, dosya gönderimi, `/admin` yetki kontrolü |
| `lib/api.js` | Doğrulama, sepet, sipariş ve yönetim kuralları |
| `lib/db.js`, `lib/ornek-veri.js` | Tablolar ve örnek veri |
| `public/` | Mağaza arayüzü |
| `admin/` | Yönetim paneli (yalnızca yöneticiye gönderilir) |
| `data/` | Veritabanı ve yüklenen görseller |

## Yayına almadan önce

Örnek hesapların parolalarını değiştir, HTTPS arkasında `HTTPS=1` ile çalıştır, iletişim ve sosyal medya bağlantılarını güncelle, gerçek ödeme ve e-posta servisi bağla.

Ürün fotoğrafları Unsplash'ten alındı, kaynak listesi `public/img/KAYNAK.txt` dosyasında.
