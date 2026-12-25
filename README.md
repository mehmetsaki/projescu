# b2c

Ev, çalışma masası ve yol ürünleri satan bir e-ticaret sitesi. İnternet programlama dersi projesidir; ürünler, markalar ve ödeme örnektir.

## Amaç

Küçük bir mağazanın temel akışını uçtan uca göstermek: ürünleri inceleme, sepet, sipariş, sipariş takibi ve yönetim. Fiyat, stok ve kupon hesabı sunucuda yapılır.

## Hedef kullanıcılar

- Ev, çalışma masası ve yol ürünlerini telefondan ya da bilgisayardan alışveriş yaparak edinmek isteyen Türkçe konuşan bireysel müşteriler
- Ürün, stok ve siparişleri tek panelden yöneten küçük mağaza yöneticisi

## Roller

| Rol | Yapabildikleri |
| --- | --- |
| Ziyaretçi | Ürünleri arama, filtreleme, sepete ekleme, üye olma |
| Müşteri | Sipariş verme, takip ve iptal, adresler, favoriler, teslim aldığı ürüne yorum |
| Yönetici | Ürün, kategori ve sipariş yönetimi, müşteri listesi, raporlar |

## Teknolojiler

- Sunucu: Node.js, yerleşik `node:http` (framework yok), JSON API
- Veritabanı: SQLite (`node:sqlite`)
- İstemci: HTML, CSS ve JavaScript (ES modülleri, `fetch`, History API)
- Test: `node:test`
- Ek npm paketi yoktur.

## Belgeler

- [API belgesi](docs/API.md)
- [ER diyagramı](docs/ER.md)
- [Test belgesi](docs/TEST.md)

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

## Test

```
npm test
```

Testler gerçek sunucuyu geçici bir veri klasörü ve boş bir portla başlatır; `data/` klasörüne dokunmaz. Kapsam ve son sonuçlar [docs/TEST.md](docs/TEST.md) dosyasındadır.

## Klasörler

| Yol | İçerik |
| --- | --- |
| `server.js` | Sunucu, dosya gönderimi, `/admin` yetki kontrolü |
| `lib/api.js` | Yolları birleştirme, yetki ve hata yanıtları |
| `lib/katalog.js`, `siparis.js`, `uyelik.js`, `hesap.js`, `yonetim.js` | Alan kuralları ve API yolları |
| `lib/oturum.js`, `koken.js`, `dogrulama.js`, `hata.js`, `sabitler.js` | Oturum, CSRF denetimi ve ortak yardımcılar |
| `lib/db.js`, `goc.js`, `ornek-veri.js` | Tablolar, eski veritabanını taşıma, örnek veri |
| `public/js/app.js` | Mağaza arayüzünün girişi ve yol tablosu |
| `public/js/sayfalar/` | Sayfalar |
| `admin/` | Yönetim paneli (yalnızca yöneticiye gönderilir) |
| `test/` | Otomatik testler |
| `docs/` | API, ER diyagramı ve test belgeleri |
| `data/` | Veritabanı ve yüklenen görseller (depoya eklenmez) |

## Yayına alma

| Ortam değişkeni | Varsayılan | Açıklama |
| --- | --- | --- |
| `HOST` | `127.0.0.1` | Dışarıdan erişim için `0.0.0.0` |
| `PORT` | `3000` | Dinlenen port |
| `HTTPS` | boş | HTTPS vekil sunucusu arkasında `1`: çerez `Secure` olur, `X-Forwarded-Host` kabul edilir |
| `YONETICI_PAROLA` | boş | Her açılışta yönetici parolası bu değer yapılır |
| `B2C_VERI` | `data/` | Veritabanı ve görsellerin klasörü; kalıcı bir diskte olmalıdır |

```
HOST=0.0.0.0 HTTPS=1 YONETICI_PAROLA='uzun-ve-gizli-bir-parola' npm start
```

- `HTTPS=1` iken `YONETICI_PAROLA` verilmezse yöneticiye her açılışta rastgele bir parola atanır ve panele kimse giremez.
- Örnek müşteri hesabının parolası bu belgede yazılıdır ve yayında da geçerlidir; gerekirse değiştirin.
- Güncellemeden önce veri klasörünü yedekleyin. Eski veritabanı ilk açılışta otomatik taşınır; taşınmış veritabanı eski sürümle sipariş alamaz.
- HTTPS'i Node sunucusu sağlamaz; vekil sunucu ya da barındırma hizmeti sağlamalıdır.
- Gerçek satış için ödeme ve e-posta servisi bağlanmalı, iletişim ve sosyal medya bağlantıları güncellenmelidir.

Ürün fotoğrafları Unsplash'ten alındı, kaynak listesi `public/img/KAYNAK.txt` dosyasında.
