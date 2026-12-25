// Eski yapıdaki (birincil anahtarsız) veritabanının veri kaybetmeden taşınması.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { rmSync } from 'node:fs';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { sunucuBaslat, geciciKlasor, girisli, MUSTERI } from './yardimci.js';

/** Tabloları projenin ilk sürümündeki tanımlarına geri çevirir. */
function eskiYapiyaCevir(dosya) {
  const db = new DatabaseSync(dosya);
  db.exec(`
    CREATE TABLE k (siparis_id INTEGER NOT NULL REFERENCES siparis(id), urun_id INTEGER NOT NULL REFERENCES urun(id),
      ad TEXT NOT NULL, gorsel TEXT NOT NULL, fiyat INTEGER NOT NULL, adet INTEGER NOT NULL);
    INSERT INTO k SELECT siparis_id, urun_id, ad, gorsel, fiyat, adet FROM siparis_kalem ORDER BY id;
    DROP TABLE siparis_kalem; ALTER TABLE k RENAME TO siparis_kalem;
    CREATE TABLE o (siparis_id INTEGER NOT NULL REFERENCES siparis(id), durum TEXT NOT NULL, tarih TEXT NOT NULL);
    INSERT INTO o SELECT siparis_id, durum, tarih FROM siparis_olay ORDER BY id;
    DROP TABLE siparis_olay; ALTER TABLE o RENAME TO siparis_olay;`);
  db.close();
}
function oku(dosya) {
  const db = new DatabaseSync(dosya);
  const veri = {
    kalem: db.prepare('SELECT siparis_id, urun_id, ad, gorsel, fiyat, adet FROM siparis_kalem ORDER BY rowid').all(),
    olay: db.prepare('SELECT siparis_id, durum, tarih FROM siparis_olay ORDER BY rowid').all(),
    anahtar: ['siparis_kalem', 'siparis_olay'].map((t) => db.prepare(`PRAGMA table_info(${t})`).all().find((s) => s.pk)?.name),
    indeks: db.prepare("SELECT name FROM sqlite_master WHERE type = 'index' AND name LIKE 'ix_kalem%' ORDER BY name").all().map((x) => x.name),
    ihlal: db.prepare('PRAGMA foreign_key_check').all().length,
  };
  db.close();
  return veri;
}

test('eski veritabanı açılışta taşınır, siparişler aynen kalır', async (t) => {
  const veri = geciciKlasor(), dosya = join(veri, 'b2c.db');
  t.after(() => rmSync(veri, { recursive: true, force: true }));
  await (await sunucuBaslat({ veri })).kapat();
  eskiYapiyaCevir(dosya);
  const once = oku(dosya);
  assert.deepEqual(once.anahtar, [undefined, undefined]);

  const s = await sunucuBaslat({ veri });
  const { siparisler } = (await (await girisli(s, MUSTERI)).get('siparisler')).veri;
  await s.kapat();
  const sonra = oku(dosya);
  assert.deepEqual(sonra.anahtar, ['id', 'id']);
  assert.deepEqual(sonra.kalem, once.kalem);
  assert.deepEqual(sonra.olay, once.olay);
  assert.deepEqual(sonra.indeks, ['ix_kalem_siparis', 'ix_kalem_urun']);
  assert.equal(sonra.ihlal, 0);
  assert.equal(siparisler.length, 3);
});
