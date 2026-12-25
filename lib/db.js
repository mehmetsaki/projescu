// Veritabanı bağlantısı, tablo tanımları ve ortak yardımcılar.
import { DatabaseSync } from 'node:sqlite';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { randomBytes, scrypt, timingSafeEqual, createHash } from 'node:crypto';
import { promisify } from 'node:util';
import { ornekVeri } from './ornek-veri.js';
import { birincilAnahtarEkle } from './goc.js';

export const KOK = join(import.meta.dirname, '..');
export const VERI = process.env.B2C_VERI || join(KOK, 'data');
export const YUKLENEN = join(VERI, 'yuklenen');
mkdirSync(YUKLENEN, { recursive: true });

export const db = new DatabaseSync(join(VERI, 'b2c.db'));
db.exec(`
PRAGMA foreign_keys = ON;
CREATE TABLE IF NOT EXISTS kullanici (
  id INTEGER PRIMARY KEY, ad TEXT NOT NULL, eposta TEXT NOT NULL UNIQUE, telefon TEXT NOT NULL,
  parola TEXT NOT NULL, rol TEXT NOT NULL DEFAULT 'musteri', tarih TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS oturum (
  ozet TEXT PRIMARY KEY, kullanici_id INTEGER NOT NULL REFERENCES kullanici(id), bitis INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS parola_sifirlama (
  ozet TEXT PRIMARY KEY, kullanici_id INTEGER NOT NULL REFERENCES kullanici(id), bitis INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS kategori (
  id INTEGER PRIMARY KEY, ad TEXT NOT NULL, slug TEXT NOT NULL UNIQUE, ust_id INTEGER REFERENCES kategori(id));
CREATE TABLE IF NOT EXISTS urun (
  id INTEGER PRIMARY KEY, ad TEXT NOT NULL, slug TEXT NOT NULL UNIQUE, marka TEXT NOT NULL,
  kategori_id INTEGER NOT NULL REFERENCES kategori(id), fiyat INTEGER NOT NULL, eski_fiyat INTEGER,
  stok INTEGER NOT NULL CHECK (stok >= 0), aciklama TEXT NOT NULL, ozellikler TEXT NOT NULL DEFAULT '[]',
  gorsel TEXT NOT NULL, alt TEXT NOT NULL, one_cikan INTEGER NOT NULL DEFAULT 0,
  aktif INTEGER NOT NULL DEFAULT 1, tarih TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS adres (
  id INTEGER PRIMARY KEY, kullanici_id INTEGER NOT NULL REFERENCES kullanici(id), baslik TEXT NOT NULL,
  ad TEXT NOT NULL, telefon TEXT NOT NULL, il TEXT NOT NULL, ilce TEXT NOT NULL, satir TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS siparis (
  id INTEGER PRIMARY KEY, no TEXT NOT NULL UNIQUE, anahtar TEXT NOT NULL UNIQUE,
  kullanici_id INTEGER NOT NULL REFERENCES kullanici(id), durum TEXT NOT NULL, adres TEXT NOT NULL,
  odeme TEXT NOT NULL, kart_son4 TEXT, ara_toplam INTEGER NOT NULL, indirim INTEGER NOT NULL,
  kargo INTEGER NOT NULL, toplam INTEGER NOT NULL, kupon TEXT, takip_no TEXT, tarih TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS siparis_kalem (
  id INTEGER PRIMARY KEY, siparis_id INTEGER NOT NULL REFERENCES siparis(id), urun_id INTEGER NOT NULL REFERENCES urun(id),
  ad TEXT NOT NULL, gorsel TEXT NOT NULL, fiyat INTEGER NOT NULL, adet INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS siparis_olay (
  id INTEGER PRIMARY KEY, siparis_id INTEGER NOT NULL REFERENCES siparis(id), durum TEXT NOT NULL, tarih TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS favori (
  kullanici_id INTEGER NOT NULL REFERENCES kullanici(id), urun_id INTEGER NOT NULL REFERENCES urun(id),
  PRIMARY KEY (kullanici_id, urun_id));
CREATE TABLE IF NOT EXISTS yorum (
  id INTEGER PRIMARY KEY, urun_id INTEGER NOT NULL REFERENCES urun(id),
  kullanici_id INTEGER NOT NULL REFERENCES kullanici(id), puan INTEGER NOT NULL CHECK (puan BETWEEN 1 AND 5),
  metin TEXT NOT NULL, tarih TEXT NOT NULL, UNIQUE (urun_id, kullanici_id));
CREATE TABLE IF NOT EXISTS kupon (
  kod TEXT PRIMARY KEY, yuzde INTEGER NOT NULL, ilk_siparis INTEGER NOT NULL DEFAULT 0);
`);
// İndeksler geçişten sonra kurulur: yeniden kurulan tablonun eski indeksleri silinmiş olur.
birincilAnahtarEkle(db);
db.exec(`
CREATE INDEX IF NOT EXISTS ix_siparis_kullanici ON siparis(kullanici_id);
CREATE INDEX IF NOT EXISTS ix_kalem_siparis ON siparis_kalem(siparis_id);
CREATE INDEX IF NOT EXISTS ix_kalem_urun ON siparis_kalem(urun_id);
`);

const onbellek = new Map();
const hazirla = (sql) => {
  if (!onbellek.has(sql)) onbellek.set(sql, db.prepare(sql));
  return onbellek.get(sql);
};
export const tek = (sql, ...p) => hazirla(sql).get(...p);
export const hepsi = (sql, ...p) => hazirla(sql).all(...p);
export const calistir = (sql, ...p) => hazirla(sql).run(...p);

/** Verilen işi tek bir veritabanı işlemi olarak yürütür; hata olursa hiçbir değişiklik kalmaz. */
export function islem(is) {
  db.exec('BEGIN IMMEDIATE');
  try {
    const sonuc = is();
    db.exec('COMMIT');
    return sonuc;
  } catch (e) {
    db.exec('ROLLBACK');
    throw e;
  }
}

const scryptA = promisify(scrypt);
export async function parolaOzetle(parola) {
  const tuz = randomBytes(16);
  return tuz.toString('hex') + ':' + (await scryptA(parola, tuz, 32)).toString('hex');
}
export async function parolaDogru(parola, kayit) {
  const [tuz, ozet] = kayit.split(':');
  return timingSafeEqual(Buffer.from(ozet, 'hex'), await scryptA(parola, Buffer.from(tuz, 'hex'), 32));
}
export const ozetle = (s) => createHash('sha256').update(s).digest('hex');

if (!tek('SELECT 1 FROM kategori')) await ornekVeri({ tek, calistir, islem, parolaOzetle });

// Yayında yönetici parolası README'deki örnek parola olamaz. YONETICI_PAROLA verilmişse o kullanılır;
// HTTPS=1 iken verilmemişse rastgele bir parola atanır ve yönetim paneline kimse giremez.
if (process.env.YONETICI_PAROLA || process.env.HTTPS === '1') {
  const parola = process.env.YONETICI_PAROLA || randomBytes(32).toString('base64url');
  calistir("UPDATE kullanici SET parola = ? WHERE rol = 'admin'", await parolaOzetle(parola));
  calistir("DELETE FROM oturum WHERE kullanici_id IN (SELECT id FROM kullanici WHERE rol = 'admin')");
}
