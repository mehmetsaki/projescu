// Veritabanını siler; sunucu bir sonraki açılışta örnek veriyi yeniden kurar.
import { rmSync } from 'node:fs';
import { join } from 'node:path';
rmSync(join(process.env.B2C_VERI || join(import.meta.dirname, '..', 'data'), 'b2c.db'), { force: true });
console.log('Veritabanı silindi. "npm start" örnek veriyi yeniden oluşturur.');
