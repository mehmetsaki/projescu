// İstemciye durum koduyla dönen hata sınıfı.
export class Hata extends Error {
  constructor(kod, mesaj, alanlar) { super(mesaj); this.kod = kod; this.alanlar = alanlar; }
}
