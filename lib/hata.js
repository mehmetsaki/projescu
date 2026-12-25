// İstemciye durum koduyla dönen hata sınıfı.
export class Hata extends Error {
  constructor(kod, mesaj, alanlar) { super(mesaj); this.kod = kod; this.alanlar = alanlar; }
}

/** Yeni bir kayıt oluşturulduğunda yanıt kodunu 201 yapar. */
export const olusturuldu = (res) => { res.statusCode = 201; };
