# b2c ER Diyagramı

Veritabanı SQLite (`node:sqlite`) üzerinde çalışır, tablo ve indeks tanımları [`lib/db.js`](../lib/db.js) dosyasındadır. Tüm bağlantılarda `PRAGMA foreign_keys = ON` etkindir.

## Diyagram

```mermaid
erDiagram
    kullanici {
        INTEGER id PK
        TEXT ad
        TEXT eposta UK
        TEXT telefon
        TEXT parola "scrypt ozeti"
        TEXT rol "musteri | admin"
        TEXT tarih "ISO-8601"
    }

    oturum {
        TEXT ozet PK "SHA-256 jeton ozeti"
        INTEGER kullanici_id FK
        INTEGER bitis "epoch ms"
    }

    parola_sifirlama {
        TEXT ozet PK "SHA-256 jeton ozeti"
        INTEGER kullanici_id FK
        INTEGER bitis "epoch ms"
    }

    adres {
        INTEGER id PK
        INTEGER kullanici_id FK
        TEXT baslik
        TEXT ad
        TEXT telefon
        TEXT il
        TEXT ilce
        TEXT satir
    }

    kategori {
        INTEGER id PK
        TEXT ad
        TEXT slug UK
        INTEGER ust_id FK "NULL olabilir"
    }

    urun {
        INTEGER id PK
        TEXT ad
        TEXT slug UK
        TEXT marka
        INTEGER kategori_id FK
        INTEGER fiyat "kurus"
        INTEGER eski_fiyat "kurus, NULL olabilir"
        INTEGER stok "CHECK >= 0"
        TEXT aciklama
        TEXT ozellikler "JSON dizi"
        TEXT gorsel
        TEXT alt
        INTEGER one_cikan "0 | 1"
        INTEGER aktif "0 | 1"
        TEXT tarih "ISO-8601"
    }

    favori {
        INTEGER kullanici_id PK,FK
        INTEGER urun_id PK,FK
    }

    yorum {
        INTEGER id PK
        INTEGER urun_id FK,UK
        INTEGER kullanici_id FK,UK
        INTEGER puan "1..5"
        TEXT metin
        TEXT tarih "ISO-8601"
    }

    siparis {
        INTEGER id PK
        TEXT no UK
        TEXT anahtar UK "idempotency"
        INTEGER kullanici_id FK
        TEXT durum "alindi..teslim | iptal"
        TEXT adres "JSON kopya"
        TEXT odeme "kart | kapida"
        TEXT kart_son4 "NULL olabilir"
        INTEGER ara_toplam "kurus"
        INTEGER indirim "kurus"
        INTEGER kargo "kurus"
        INTEGER toplam "kurus"
        TEXT kupon "NULL olabilir"
        TEXT takip_no "NULL olabilir"
        TEXT tarih "ISO-8601"
    }

    siparis_kalem {
        INTEGER id PK
        INTEGER siparis_id FK
        INTEGER urun_id FK
        TEXT ad "siparis anindaki ad"
        TEXT gorsel "siparis anindaki gorsel"
        INTEGER fiyat "siparis anindaki fiyat, kurus"
        INTEGER adet
    }

    siparis_olay {
        INTEGER id PK
        INTEGER siparis_id FK
        TEXT durum
        TEXT tarih "ISO-8601"
    }

    kupon {
        TEXT kod PK
        INTEGER yuzde
        INTEGER ilk_siparis "0 | 1"
    }

    kullanici ||--o{ oturum : "açar"
    kullanici ||--o{ parola_sifirlama : "ister"
    kullanici ||--o{ adres : "kaydeder"
    kullanici ||--o{ siparis : "verir"
    kullanici ||--o{ favori : "ekler"
    kullanici ||--o{ yorum : "yazar"

    kategori |o--o{ kategori : "üst kategori"
    kategori ||--o{ urun : "içerir"

    urun ||--o{ favori : "favorilenir"
    urun ||--o{ yorum : "alır"
    urun ||--o{ siparis_kalem : "yer alır"

    siparis ||--|{ siparis_kalem : "içerir"
    siparis ||--|{ siparis_olay : "kaydeder"

    kupon |o..o{ siparis : "uygulanır (FK yok)"
```

## Tablolar

| Tablo | Birincil anahtar | Kısıtlar | Açıklama |
| --- | --- | --- | --- |
| `kullanici` | `id` | `UNIQUE(eposta)` | Müşteri ve yönetici hesapları (`rol`: `musteri`, `admin`) |
| `oturum` | `ozet` | `FK(kullanici_id)` | Aktif oturumlar; çerezdeki jetonun SHA-256 özeti saklanır |
| `parola_sifirlama` | `ozet` | `FK(kullanici_id)` | Süreli parola yenileme bağlantılarının SHA-256 özeti |
| `adres` | `id` | `FK(kullanici_id)` | Kullanıcıların kayıtlı teslimat adresleri |
| `kategori` | `id` | `UNIQUE(slug)`, `FK(ust_id)` | Kendine başvuran (`ust_id`) ağaç yapısında ürün kategorileri |
| `urun` | `id` | `UNIQUE(slug)`, `FK(kategori_id)`, `CHECK(stok >= 0)` | Katalog ürünleri; satıştan kaldırılanlar `aktif = 0` yapılır |
| `favori` | `(kullanici_id, urun_id)` | `FK(kullanici_id)`, `FK(urun_id)` | Kullanıcı–ürün çoka-çok favori ilişkisi |
| `yorum` | `id` | `UNIQUE(urun_id, kullanici_id)`, `CHECK(puan BETWEEN 1 AND 5)` | Teslim alınmış ürünlere yazılan kullanıcı değerlendirmeleri |
| `siparis` | `id` | `UNIQUE(no)`, `UNIQUE(anahtar)`, `FK(kullanici_id)` | Sipariş başlığı, tutar özeti, durum ve ödeme bilgisi |
| `siparis_kalem` | `id` | `FK(siparis_id)`, `FK(urun_id)` | Siparişteki ürün satırları ve sipariş anındaki fiyat/görsel kopyası |
| `siparis_olay` | `id` | `FK(siparis_id)` | Siparişin geçirdiği durum değişikliklerinin zaman çizelgesi |
| `kupon` | `kod` | — | İndirim kuponları (`ilk_siparis = 1` ise yalnızca ilk siparişte geçerli) |

## İlişkiler

| Kaynak | Hedef | Kardinalite | Tür | Açıklama |
| --- | --- | --- | --- | --- |
| `kullanici` | `oturum` | 1 : 0..N | FK | Bir kullanıcının birden fazla cihazda açık oturumu olabilir |
| `kullanici` | `parola_sifirlama` | 1 : 0..N | FK | Parola yenileme jetonları kullanıcıya bağlıdır (yeni istekte eskiler silinir) |
| `kullanici` | `adres` | 1 : 0..N | FK | Kullanıcının kayıtlı teslimat adresleri |
| `kullanici` | `siparis` | 1 : 0..N | FK | Kullanıcının verdiği siparişler |
| `kullanici` | `favori` | 1 : 0..N | FK | Kullanıcının favori listesi |
| `kullanici` | `yorum` | 1 : 0..N | FK | Kullanıcının yaptığı ürün yorumları (ürün başına en fazla bir) |
| `kategori` | `kategori` | 0..1 : 0..N | FK | Üst/alt kategori hiyerarşisi (`ust_id` kök kategorilerde `NULL`) |
| `kategori` | `urun` | 1 : 0..N | FK | Her ürün tam olarak bir kategoriye bağlıdır |
| `urun` | `favori` | 1 : 0..N | FK | Ürünü favorileyen kullanıcılar |
| `urun` | `yorum` | 1 : 0..N | FK | Ürüne yapılan değerlendirmeler |
| `urun` | `siparis_kalem` | 1 : 0..N | FK | Ürünün yer aldığı sipariş satırları |
| `siparis` | `siparis_kalem` | 1 : 1..N | FK | Her siparişte en az bir ürün kalemi bulunur |
| `siparis` | `siparis_olay` | 1 : 1..N | FK | Her sipariş `alindi` olayıyla başlar ve durum değiştikçe yeni kayıt eklenir |
| `kupon` | `siparis` | 0..1 : 0..N | Mantıksal | `siparis.kupon` uygulanan kupon kodunu metin olarak tutar; yabancı anahtar kısıtı yoktur |

## İndeksler

Birincil anahtar ve `UNIQUE` kısıtlarının oluşturduğu otomatik indekslere ek olarak şu indeksler tanımlıdır:

- `ix_siparis_kullanici` → `siparis(kullanici_id)`
- `ix_kalem_siparis` → `siparis_kalem(siparis_id)`
- `ix_kalem_urun` → `siparis_kalem(urun_id)`

## Tasarım notları

- **Para birimi:** `urun.fiyat`, `urun.eski_fiyat`, `siparis.ara_toplam`, `indirim`, `kargo`, `toplam` ve `siparis_kalem.fiyat` alanları yuvarlama hatasını önlemek için **kuruş** cinsinden tam sayı (`INTEGER`) olarak tutulur.
- **Geçmiş siparişlerin korunması:**
  - `siparis.adres` teslimat adresini JSON kopyası olarak saklar; kullanıcı adres defterini güncellese ya da silse eski sipariş etkilenmez.
  - `siparis_kalem` satırları ürünün sipariş anındaki `ad`, `gorsel` ve `fiyat` değerlerini kopyalar.
  - Ürünler yönetim panelinden silindiğinde tablodan kaldırılmaz, `aktif = 0` yapılır; böylece geçmiş sipariş kalemlerinin yabancı anahtar bütünlüğü bozulmaz.
- **Tekrar gönderim koruması:** `siparis.anahtar` benzersizdir; aynı isteğin ağ hatası nedeniyle tekrar gelmesi halinde ikinci sipariş açılmaz.
- **Güvenlik:** Parolalar `scrypt` ile tuzlanarak saklanır; oturum ve parola sıfırlama jetonlarının yalnızca SHA-256 özeti veritabanında tutulur.
- **Şema geçişi:** `siparis_kalem` ve `siparis_olay` tablolarında `id` sütunu bulunmayan eski veritabanları açılışta [`lib/goc.js`](../lib/goc.js) tarafından veri kaybı olmadan güncellenir.
