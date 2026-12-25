// Eski veritabanlarını veri kaybetmeden güncel tablo yapısına taşır.

/**
 * siparis_kalem ve siparis_olay tablolarına birincil anahtar ekler. SQLite mevcut tabloya birincil anahtar
 * ekleyemediği için tablo yeniden kurulur; eski satır sırası (rowid) yeni id olarak korunur.
 */
export function birincilAnahtarEkle(db) {
  const tablolar = {
    siparis_kalem: {
      sutunlar: 'siparis_id, urun_id, ad, gorsel, fiyat, adet',
      tanim: `id INTEGER PRIMARY KEY, siparis_id INTEGER NOT NULL REFERENCES siparis(id), urun_id INTEGER NOT NULL REFERENCES urun(id),
        ad TEXT NOT NULL, gorsel TEXT NOT NULL, fiyat INTEGER NOT NULL, adet INTEGER NOT NULL`,
    },
    siparis_olay: {
      sutunlar: 'siparis_id, durum, tarih',
      tanim: 'id INTEGER PRIMARY KEY, siparis_id INTEGER NOT NULL REFERENCES siparis(id), durum TEXT NOT NULL, tarih TEXT NOT NULL',
    },
  };
  const eskiler = Object.entries(tablolar).filter(([ad]) => !db.prepare(`PRAGMA table_info(${ad})`).all().some((s) => s.name === 'id'));
  if (!eskiler.length) return;
  db.exec('BEGIN IMMEDIATE');
  try {
    for (const [ad, { sutunlar, tanim }] of eskiler) {
      db.exec(`CREATE TABLE ${ad}_yeni (${tanim});
        INSERT INTO ${ad}_yeni (id, ${sutunlar}) SELECT rowid, ${sutunlar} FROM ${ad};
        DROP TABLE ${ad};
        ALTER TABLE ${ad}_yeni RENAME TO ${ad};`);
    }
    db.exec('COMMIT');
  } catch (e) {
    db.exec('ROLLBACK');
    throw e;
  }
}
