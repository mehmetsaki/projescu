# b2c API

Bütün adresler `/api/` ile başlar. Yol tablosu alan modüllerindedir (`lib/katalog.js`, `siparis.js`, `uyelik.js`, `hesap.js`, `yonetim.js`) ve `lib/api.js` içinde birleştirilir.

## Genel kurallar

- İstek ve yanıt gövdeleri JSON'dur (`Content-Type: application/json`). Tek istisna ham dosya alan `POST admin/gorsel`.
- Para tutarları yanıtlarda **kuruş** cinsinden tam sayıdır. Ürün eklerken fiyat `"1.249,90"` ya da `"1249.90"` biçiminde TL olarak gönderilir.
- Oturum `b2c_oturum` çereziyle (HttpOnly, SameSite=Lax, `HTTPS=1` iken Secure) taşınır.
- Roller: **herkes** (oturum gerekmez), **üye** (giriş yapmış kullanıcı), **admin**.

### Hata biçimi

```json
{ "hata": "Lütfen işaretli alanları kontrol ediniz.", "alanlar": { "eposta": "Lütfen geçerli bir e-posta adresi giriniz." } }
```

`alanlar` yalnızca alan doğrulaması hatalarında bulunur.

### Bütün uçlarda ortak durum kodları

| Kod | Ne zaman |
| --- | --- |
| 200 | İşlem başarılı |
| 201 | Yeni kayıt oluşturuldu |
| 400 | JSON okunamadı |
| 401 | Üye ya da admin ucuna oturumsuz istek |
| 403 | Admin ucuna müşteri isteği; ya da GET dışındaki istek başka bir siteden geliyor |
| 404 | Böyle bir yol yok |
| 405 | Yol var ama bu yöntem desteklenmiyor |
| 413 | Gövde 100 KB'den büyük (görselde 4 MB) |
| 415 | Gövde var ama `Content-Type` JSON değil |
| 500 | Beklenmeyen sunucu hatası |

Kaynak denetimi: tarayıcının `Sec-Fetch-Site` başlığı `same-origin` ya da `none` olmalıdır. Bu başlık yoksa `Origin`, `Host` ile (`HTTPS=1` iken `X-Forwarded-Host` ile de) eşleşmelidir. İkisini de göndermeyen istemciler kabul edilir.

## Katalog

| Yöntem ve yol | Rol | Gövde / sorgu | 200 yanıtı | Diğer kodlar |
| --- | --- | --- | --- | --- |
| `GET baslangic` | herkes | yok | `{ kullanici, kategoriler, favoriler }` (`kullanici` oturumsuzken `null`, `favoriler` ürün numaraları) | |
| `GET urunler` | herkes | sorgu (aşağıda) | `{ urunler, markalar }` | 404 kategori yok |
| `GET urunler/:slug` | herkes | yok | `{ urun, yorumlar, yorumYapabilir, benzer }` | 404 ürün satışta değil |

`GET urunler` sorgu parametreleri: `kategori` (slug, alt kategoriler dahil), `q` (arama), `one=1` (öne çıkan), `indirim=1`, `min`, `max` (TL), `marka` (birden çok verilebilir), `stok=1`, `sirala` (`artan`, `azalan`, `yeni`, `satan`).

## Sepet ve sipariş

| Yöntem ve yol | Rol | Gövde | Başarılı yanıt | Diğer kodlar |
| --- | --- | --- | --- | --- |
| `POST sepet` | herkes | `{ urunler: [{ id, adet }], kupon? }` | 200 `{ satirlar, uyarilar, araToplam, indirim, kargo, toplam, kdv, kdvOrani, ucretsizKargoya, kupon, kuponHatasi }` | |
| `POST siparisler` | üye | aşağıda | 201 `{ no }`; aynı `anahtar` yeniden gelirse 200 `{ no }` | 400, 402, 409, 422 |
| `GET siparisler` | üye | yok | 200 `{ siparisler }` (yalnızca kendi siparişleri) | |
| `GET siparisler/:no` | üye | yok | 200 `{ siparis }` (`kalemler` ve `olaylar` dahil) | 404 |
| `POST siparisler/:no/iptal` | üye | yok | 200 `{}`, stok geri eklenir | 404; 409 kargoya verilmiş ya da zaten iptal |

`POST siparisler` gövdesi:

```json
{
  "anahtar": "en az 16 karakterlik, isteğe özgü değer",
  "adresId": 1,
  "odeme": "kart",
  "kart": { "ad": "Deniz Örnek", "no": "4242424242424242", "tarih": "12/40", "cvv": "123" },
  "urunler": [{ "id": 4, "adet": 2 }],
  "kupon": "",
  "beklenenToplam": 55990
}
```

`odeme` `kart` ya da `kapida` olabilir; `kapida` iken `kart` gerekmez. `beklenenToplam`, `POST sepet` yanıtındaki `toplam` değeridir.

- 400: `anahtar` eksik ya da kısa
- 402: banka reddi (test kartı `4000000000000002`)
- 409: sepette ürün kalmadı, stok/fiyat/kupon değişti ya da `anahtar` başka bir üyeye ait
- 422: adres ya da ödeme yöntemi seçilmemiş, kart alanları hatalı

## Üyelik

| Yöntem ve yol | Rol | Gövde | Başarılı yanıt | Diğer kodlar |
| --- | --- | --- | --- | --- |
| `POST kayit` | herkes | `{ ad, eposta, telefon, parola }` | 201 `{ kullanici }`, oturum açılır | 422 |
| `POST giris` | herkes | `{ eposta, parola, hatirla? }` | 200 `{ kullanici }`, oturum açılır | 401; 422; 429 (aynı adres ve e-posta için 8 hatalı deneme) |
| `POST cikis` | herkes | yok | 200 `{}` | |
| `POST sifre-unuttum` | herkes | `{ eposta }` | 200 `{}` (hesap olsun olmasın); bağlantı sunucu penceresine yazılır | 422; 429 (adres başına 8 istek) |
| `POST sifre-yenile` | herkes | `{ jeton, parola }` | 200 `{}`, bütün oturumlar kapanır | 410 bağlantı geçersiz; 422 |
| `PUT profil` | üye | `{ ad, eposta, telefon }` | 200 `{ kullanici }` | 422 |
| `PUT parola` | üye | `{ mevcut, parola }` | 200 `{}`, diğer oturumlar kapanır | 422; 429 |

Kurallar: `ad` ad ve soyad içerir, `telefon` `05xx xxx xx xx` biçimindedir, `parola` en az 8 karakterdir ve en az bir harf ile bir rakam içerir.

## Adres, favori, yorum

| Yöntem ve yol | Rol | Gövde | Başarılı yanıt | Diğer kodlar |
| --- | --- | --- | --- | --- |
| `GET adresler` | üye | yok | 200 `{ adresler }` | |
| `POST adresler` | üye | `{ baslik, ad, telefon, il, ilce, satir }` | 201 `{ id }` | 422 (`satir` en az 10 karakter) |
| `PUT adresler/:id` | üye | aynı | 200 `{ id }` | 404; 422 |
| `DELETE adresler/:id` | üye | yok | 200 `{}` (kayıt yoksa da) | |
| `GET favoriler` | üye | yok | 200 `{ urunler }` | |
| `PUT favoriler/:urunId` | üye | yok | 201 `{}`; zaten favorideyse 200 | 404 |
| `DELETE favoriler/:urunId` | üye | yok | 200 `{}` (kayıt yoksa da) | |
| `POST yorumlar/:urunId` | üye | `{ puan: 1-5, metin }` (en az 5 karakter) | 201 `{}` | 403 ürün teslim alınmamış; 404; 409 daha önce yorum yapılmış; 422 |

## Yönetim

Hepsi **admin** rolü ister (oturumsuz 401, müşteri 403).

| Yöntem ve yol | Gövde | Başarılı yanıt | Diğer kodlar |
| --- | --- | --- | --- |
| `GET admin/ozet` | yok | 200 `{ satis, siparis, bekleyen, musteri, kritik, son }` | |
| `GET admin/urunler` | yok | 200 `{ urunler, kategoriler }` | |
| `POST admin/urunler` | ürün (aşağıda) | 201 `{}` | 422 |
| `PUT admin/urunler/:id` | ürün | 200 `{}` | 404; 422 |
| `DELETE admin/urunler/:id` | yok | 200 `{}` (silinmez, satıştan kaldırılır) | 404 |
| `POST admin/gorsel` | ham PNG, JPG ya da WebP (en fazla 4 MB) | 201 `{ gorsel }` | 413; 422 |
| `POST admin/kategoriler` | `{ ad, ust_id? }` | 201 `{}` | 422 |
| `PUT admin/kategoriler/:id` | `{ ad, ust_id? }` | 200 `{}` | 404; 422 (kendi altına taşınamaz) |
| `DELETE admin/kategoriler/:id` | yok | 200 `{}` | 404; 409 alt kategorisi ya da ürünü var |
| `GET admin/siparisler` | yok | 200 `{ siparisler }` | |
| `PUT admin/siparisler/:no` | `{ durum }`: `alindi`, `hazirlaniyor`, `kargoda`, `dagitimda`, `teslim`, `iptal` | 200 `{}` | 404; 409 geriye alma ya da iptal edilmiş sipariş; 422 |
| `GET admin/musteriler` | yok | 200 `{ musteriler }` | |
| `GET admin/raporlar` | yok | 200 `{ urunler, kategoriler, aylar }` | |

Ürün gövdesi: `{ ad, marka, kategori_id, fiyat, eski_fiyat?, stok, aciklama, ozellikler?, gorsel, alt, one_cikan? }`. `ozellikler` her satırı `Ad: Değer` olan metindir. `gorsel` `/img/urunler/` ya da `/yuklenen/` altında bir dosyadır. `eski_fiyat` verilirse `fiyat` değerinden yüksek olmalıdır.
