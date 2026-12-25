// İlk açılışta yüklenen örnek katalog, hesaplar ve siparişler.
export async function ornekVeri({ tek, calistir, islem, parolaOzetle }) {
  const gunOnce = (g) => new Date(Date.now() - g * 864e5).toISOString();
  const yonetici = await parolaOzetle('Yonetici123');
  const musteri = await parolaOzetle('Musteri123');

  const agac = [
    ['Ev', 'ev', [['Aydınlatma', 'aydinlatma'], ['Mutfak', 'mutfak'], ['Dekorasyon', 'dekorasyon']]],
    ['Çalışma', 'calisma', [['Kırtasiye', 'kirtasiye'], ['Masaüstü', 'masaustu']]],
    ['Teknoloji', 'teknoloji', [['Kulaklık', 'kulaklik'], ['Hoparlör', 'hoparlor']]],
    ['Çanta', 'canta', [['Günlük', 'gunluk-canta'], ['Seyahat', 'seyahat']]],
  ];

  // slug, ad, marka, kategori, fiyat, eski fiyat, stok, öne çıkan, kaç gün önce, görsel açıklaması, açıklama, özellikler
  const urunler = [
    ['masa-lambasi', 'Metal Masa Lambası', 'Işıl', 'aydinlatma', 1290, 1590, 24, 1, 3, 'Beyaz duvar önünde gri metal masa lambası', 'Başlığı aşağı yukarı döner, ışığı masanın istediğin yerine verirsin. Düğmesi başlığın arkasındadır.', [['Malzeme', 'Boyalı metal'], ['Yükseklik', '52 cm'], ['Duy', 'E27, en fazla 40 W'], ['Ampul', 'Dahil değil']]],
    ['seramik-abajur', 'Seramik Ayaklı Abajur', 'Işıl', 'aydinlatma', 1450, null, 9, 1, 1, 'Ananas biçimli krem seramik ayaklı, kumaş başlıklı abajur', 'Kumaş başlığı ışığı yumuşatır. Komodin ve konsol için uygun boydadır.', [['Malzeme', 'Seramik, kumaş'], ['Yükseklik', '38 cm'], ['Duy', 'E14, en fazla 40 W'], ['Kablo', '1,5 m, anahtarlı']]],
    ['sarkit-lamba', 'Beyaz Sarkıt Lamba', 'Işıl', 'aydinlatma', 980, null, 14, 0, 19, 'Petrol yeşili duvar önünde beyaz sarkıt lamba', 'Yemek masası ya da mutfak tezgâhı üstü için metal sarkıt. Kablosu montajda kısaltılabilir.', [['Malzeme', 'Metal'], ['Çap', '38 cm'], ['Kablo', '1,4 m'], ['Duy', 'E27']]],
    ['seramik-kupa', 'Beyaz Seramik Kupa', 'Ocak', 'mutfak', 240, null, 120, 0, 40, 'Açık gri zeminde beyaz seramik kupa', 'Geniş kulplu, sade beyaz kupa. Günlük kullanım için kalın cidarlıdır.', [['Hacim', '350 ml'], ['Malzeme', 'Seramik'], ['Bulaşık makinesi', 'Uygun'], ['Mikrodalga', 'Uygun']]],
    ['french-press', 'French Press 800 ml', 'Ocak', 'mutfak', 690, 860, 32, 1, 12, 'Ahşap masada içi kahve dolu french press ve süzgeci', 'Metal süzgeci sökülüp yıkanır, cam haznesi çerçeveden çıkar.', [['Hacim', '800 ml'], ['Hazne', 'Borosilikat cam'], ['Süzgeç', 'Paslanmaz çelik'], ['Bardak', '6 fincan']]],
    ['celik-caydanlik', 'Çelik Çaydanlık', 'Ocak', 'mutfak', 1120, null, 4, 1, 6, 'Siyah saplı çelik çaydanlık', 'Isıya dayanıklı sapı elini yakmaz. Gazlı ve elektrikli ocakta kullanılır.', [['Hacim', '2,2 L'], ['Malzeme', 'Paslanmaz çelik'], ['Ocak', 'Gaz, elektrik'], ['Ağırlık', '900 g']]],
    ['seramik-tabak', 'Mavi Servis Tabağı, 6’lı', 'Ocak', 'mutfak', 1340, 1580, 18, 0, 10, 'Üst üste dizilmiş açık mavi seramik tabaklar', 'Sırlı yüzeyi çatal izini belli etmez. Kenarları el yapımı gibi hafif düzensizdir.', [['Çap', '26 cm'], ['Adet', '6'], ['Malzeme', 'Seramik'], ['Bulaşık makinesi', 'Uygun']]],
    ['seramik-bardak', 'Kulpsuz Seramik Bardak, 4’lü', 'Ocak', 'mutfak', 760, null, 26, 0, 15, 'Beyaz ve krem kulpsuz seramik bardaklar', 'Kahve, çay ve soğuk içecek için dört bardak. Üst üste konur, dolapta az yer tutar.', [['Hacim', '220 ml'], ['Adet', '4'], ['Malzeme', 'Seramik'], ['Mikrodalga', 'Uygun']]],
    ['seramik-vazo', 'Beyaz Seramik Vazo', 'Toprak', 'dekorasyon', 780, null, 15, 1, 9, 'Mermer sehpada beyaz seramik vazo', 'Tek başına da dalla da kullanılır. Dışı mat, içi sırlıdır. Bitki ürüne dahil değildir.', [['Yükseklik', '28 cm'], ['Çap', '22 cm'], ['Malzeme', 'Seramik'], ['Yüzey', 'Mat beyaz']]],
    ['sukulent', 'Saksılı Sukulent', 'Toprak', 'dekorasyon', 260, null, 0, 0, 20, 'Su yeşili saksıda sukulent', 'İki haftada bir sulamak yeter. Aydınlık bir pencere kenarını sever.', [['Boy', '15–18 cm'], ['Saksı', '11 cm, seramik'], ['Sulama', '2 haftada 1'], ['Işık', 'Aydınlık']]],
    ['bardak-mum', 'Bardak Mum, Vanilya', 'Toprak', 'dekorasyon', 320, 400, 60, 0, 16, 'Cam bardakta yanan mum', 'Hafif vanilya kokulu soya mumu. Fitili pamuktur, is yapmaz.', [['Ağırlık', '220 g'], ['Yanma süresi', '40 saat'], ['Fitil', 'Pamuk'], ['Kap', 'Cam']]],
    ['duvar-saati', 'Siyah Çerçeveli Duvar Saati', 'Kerte', 'dekorasyon', 640, null, 27, 0, 30, 'Beyaz kadranlı, siyah çerçeveli yuvarlak duvar saati', 'Büyük rakamları uzaktan okunur. Akar saniyeli mekanizması ses yapmaz.', [['Çap', '30 cm'], ['Mekanizma', 'Sessiz quartz'], ['Pil', '1 adet AA'], ['Çerçeve', 'Plastik']]],
    ['spiral-defter', 'Spiralli Defter, Çizgisiz', 'Kerte', 'kirtasiye', 180, null, 80, 0, 25, 'Beyaz zeminde beyaz kapaklı spiralli defter', 'Sayfaları tam arkaya döner, masada az yer kaplar.', [['Boyut', 'A5'], ['Yaprak', '96'], ['Kâğıt', '90 g'], ['Cilt', 'Tel spiral']]],
    ['kuru-boya', 'Kuru Boya Kalemi, 24’lü', 'Kerte', 'kirtasiye', 420, null, 45, 0, 18, 'Yan yana dizilmiş ahşap kuru boya kalemleri', 'Ucu kolay kırılmaz, renkler üst üste karışır.', [['Adet', '24 renk'], ['Gövde', 'Ahşap'], ['Uç', '3,3 mm'], ['Kutu', 'Karton']]],
    ['tukenmez-kalem', 'Metal Tükenmez Kalem', 'Kerte', 'kirtasiye', 350, 450, 3, 0, 22, 'Turkuaz zeminde lacivert ve çelik gövdeli tükenmez kalem', 'Basmalı, metal klipsli kalem. Standart yedek uçla kullanılır.', [['Gövde', 'Metal'], ['Uç', '1,0 mm'], ['Mürekkep', 'Mavi'], ['Yedek', 'Değiştirilebilir']]],
    ['kablosuz-fare', 'Kablosuz Fare', 'Kerte', 'masaustu', 590, null, 38, 0, 8, 'Gri ve siyah kablosuz bilgisayar faresi', 'USB alıcısını takınca kurulum istemeden çalışır. İki elle de kullanılır.', [['Bağlantı', '2,4 GHz USB alıcı'], ['Hassasiyet', '1600 DPI'], ['Pil', '1 adet AA'], ['Ağırlık', '85 g']]],
    ['kablosuz-kulaklik', 'Kablosuz Kulaklık', 'Tını', 'kulaklik', 3290, 3990, 18, 1, 5, 'Sarı zeminde siyah kablosuz kulak üstü kulaklık', 'Tek şarjla 30 saat çalar. Katlanıp çantaya sığar.', [['Bağlantı', 'Bluetooth 5.3, 3,5 mm'], ['Pil', '30 saat'], ['Şarj', 'USB-C'], ['Ağırlık', '248 g']]],
    ['kablolu-kulaklik', 'Kablolu Kulaklık', 'Tını', 'kulaklik', 1980, null, 11, 0, 13, 'Metal kapaklı, kahverengi yastıklı kablolu kulaklık', 'Metal kapaklı, deri yastıklı kulak üstü model. Şarj istemez.', [['Bağlantı', '3,5 mm jak'], ['Kablo', '1,8 m'], ['Yastık', 'Suni deri'], ['Ağırlık', '260 g']]],
    ['raf-hoparlor', 'Raf Tipi Hoparlör', 'Tını', 'hoparlor', 4150, null, 7, 1, 14, 'Ahşap yan panelli siyah raf tipi hoparlör', 'Ahşap kasalı, iki yollu hoparlör. Orta boy bir oda için yeterlidir.', [['Güç', '40 W'], ['Bağlantı', 'Bluetooth, AUX'], ['Boyut', '19 × 32 × 20 cm'], ['Ağırlık', '4,2 kg']]],
    ['sirt-cantasi', 'Lacivert Sırt Çantası 20 L', 'Yolda', 'seyahat', 1690, 1990, 22, 1, 4, 'Lacivert kumaş sırt çantası', '15 inç bilgisayar bölmesi ve su itici kumaşı vardır.', [['Hacim', '20 L'], ['Bilgisayar', '15 inç'], ['Kumaş', 'Polyester'], ['Ağırlık', '780 g']]],
    ['deri-sirt-cantasi', 'Kızıl Deri Sırt Çantası', 'Yolda', 'gunluk-canta', 3490, null, 0, 0, 11, 'Ön cepli kızıl kahve deri sırt çantası', 'Yumuşak deri kullandıkça koyulaşır. Ön cebi fermuarlıdır.', [['Hacim', '14 L'], ['Malzeme', 'Dana derisi'], ['Astar', 'Pamuk'], ['Ağırlık', '950 g']]],
    ['bez-canta', 'Kahverengi Alışveriş Çantası', 'Yolda', 'gunluk-canta', 290, null, 95, 0, 28, 'Gri zeminde kahverengi alışveriş çantası', 'Tabanı geniştir, dolu halde dik durur. Omuza takılacak kadar uzun sapı vardır.', [['Boyut', '38 × 40 × 12 cm'], ['Taşıma', '12 kg'], ['Sap', '60 cm'], ['Temizlik', 'Nemli bez']]],
    ['celik-matara', 'Yeşil Çelik Matara 500 ml', 'Yolda', 'seyahat', 590, 690, 48, 0, 7, 'Beyaz zeminde mat yeşil çelik matara', 'Çift cidarlı gövde soğuğu 24, sıcağı 12 saat korur.', [['Hacim', '500 ml'], ['Malzeme', 'Paslanmaz çelik'], ['Soğuk', '24 saat'], ['Sıcak', '12 saat']]],
    ['deri-cuzdan', 'Kahverengi Deri Cüzdan', 'Yolda', 'gunluk-canta', 850, null, 33, 1, 2, 'Kahverengi deri katlanır cüzdan', 'İkiye katlanır, ön cebe sığar. Altı kart bölmesi ve bir banknot gözü vardır.', [['Malzeme', 'Dana derisi'], ['Kart', '6 bölme'], ['Boyut', '11 × 9 cm'], ['Renk', 'Kahverengi']]],
  ];

  islem(() => {
    const kullanici = 'INSERT INTO kullanici (ad, eposta, telefon, parola, rol, tarih) VALUES (?,?,?,?,?,?)';
    calistir(kullanici, 'Mağaza Yöneticisi', 'yonetici@b2c.test', '05000000001', yonetici, 'admin', gunOnce(60));
    const m = calistir(kullanici, 'Deniz Örnek', 'musteri@b2c.test', '05000000002', musteri, 'musteri', gunOnce(45)).lastInsertRowid;

    for (const [ad, slug, altlar] of agac) {
      const ust = calistir('INSERT INTO kategori (ad, slug) VALUES (?,?)', ad, slug).lastInsertRowid;
      for (const [a, s] of altlar) calistir('INSERT INTO kategori (ad, slug, ust_id) VALUES (?,?,?)', a, s, ust);
    }
    for (const [slug, ad, marka, kat, fiyat, eski, stok, one, gun, alt, aciklama, ozellik] of urunler) {
      calistir(`INSERT INTO urun (ad, slug, marka, kategori_id, fiyat, eski_fiyat, stok, aciklama, ozellikler, gorsel, alt, one_cikan, tarih)
        VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`, ad, slug, marka, tek('SELECT id FROM kategori WHERE slug = ?', kat).id,
      fiyat * 100, eski && eski * 100, stok, aciklama, JSON.stringify(ozellik), `/img/urunler/${slug}.jpg`, alt, one, gunOnce(gun));
    }

    calistir(`INSERT INTO kupon (kod, yuzde, ilk_siparis) VALUES ('MERHABA10', 10, 1)`);
    const adres = { baslik: 'Ev', ad: 'Deniz Örnek', telefon: '05000000002', il: 'İstanbul', ilce: 'Kadıköy', satir: 'Örnek Mah. Deneme Sok. No: 1 D: 2' };
    calistir('INSERT INTO adres (kullanici_id, baslik, ad, telefon, il, ilce, satir) VALUES (?,?,?,?,?,?,?)', m, ...Object.values(adres));

    const sira = ['alindi', 'hazirlaniyor', 'kargoda', 'dagitimda', 'teslim'];
    const siparisler = [
      ['41206', 'teslim', 21, [['seramik-kupa', 4], ['french-press', 1]]],
      ['43871', 'kargoda', 3, [['masa-lambasi', 1], ['spiral-defter', 2]]],
      ['45530', 'hazirlaniyor', 1, [['celik-matara', 1]]],
    ];
    for (const [no, durum, gun, kalemler] of siparisler) {
      const satirlar = kalemler.map(([slug, adet]) => ({ ...tek('SELECT id, ad, gorsel, fiyat FROM urun WHERE slug = ?', slug), adet }));
      const ara = satirlar.reduce((t, s) => t + s.fiyat * s.adet, 0);
      const kargo = ara >= 150000 ? 0 : 7990;
      const adim = sira.indexOf(durum);
      const id = calistir(`INSERT INTO siparis (no, anahtar, kullanici_id, durum, adres, odeme, kart_son4, ara_toplam, indirim, kargo, toplam, takip_no, tarih)
        VALUES (?,?,?,?,?,'kart','4242',?,0,?,?,?,?)`, no, 'ornek-' + no, m, durum, JSON.stringify(adres), ara, kargo, ara + kargo,
      adim >= 2 ? 'B2C' + no + '00' : null, gunOnce(gun)).lastInsertRowid;
      for (const s of satirlar) calistir('INSERT INTO siparis_kalem (siparis_id, urun_id, ad, gorsel, fiyat, adet) VALUES (?,?,?,?,?,?)', id, s.id, s.ad, s.gorsel, s.fiyat, s.adet);
      for (let i = 0; i <= adim; i++) calistir('INSERT INTO siparis_olay (siparis_id, durum, tarih) VALUES (?,?,?)', id, sira[i], gunOnce(gun - i * 0.6));
    }
  });
}
