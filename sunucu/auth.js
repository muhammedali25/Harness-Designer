/* Kimlik doğrulama — SAF MANTIK (parola tarafı).
 *
 * İKİ KİMLİK KAYNAĞI VAR, İKİSİ DE sunucu.js kimlik() içinde birleşir:
 *
 *   1. YEREL HESAP  — bu dosya + kullanici tablosundaki sifre_hash.
 *      Kullanıcı uygulamanın GİRİŞ EKRANINDAN girer, imzalı bir çerez alır.
 *      LDAP kurulana kadar EHSİM'in kullandığı yol budur.
 *
 *   2. TERS VEKİL   — X-Remote-User başlığı (LDAP / SSO). Vekil başlığı
 *      doldurursa yerel parolaya HİÇ bakılmaz; kimlik doğrudan güvenilir.
 *      Node çekirdeğinde LDAP istemcisi olmadığı için uygulama LDAP'a KENDİSİ
 *      bağlanmaz (bağımlılık sıfır kuralı) — doğrulamayı vekil yapar.
 *
 * PAROLA HASH'İ İSTEMCİDE ÜRETİLİR (tarayıcının SubtleCrypto'su, SHA-256) ve
 * buraya 64 karakterlik HEX olarak gelir. Bu, malzeme_talep/app/auth.py
 * local_auth ile AYNI biçimdir — ileride tek hesabın iki uygulamada
 * çalışması istenirse hash'ler uyumlu olur. Düz parola sunucuya hiç ulaşmaz.
 *
 * ROL: 'root' | 'yonetici' | 'kullanici'
 *   root      — ilk kurulumda .env'den oluşturulur, API'den silinemez/düşürülemez
 *   yonetici  — root ile aynı yetkiler (doğrulama kuyruğu, kilit, stok no…)
 *   kullanici — kendi projelerini yapar; başkasınınkini yalnız görüntüler
 */
'use strict';

const crypto = require('crypto');

const ROLLER = ['root', 'yonetici', 'kullanici'];
const YONETICI_ROLLER = ['root', 'yonetici'];

/* Düz metni SHA-256 HEX'e çevirir. Yalnızca .env'den gelen ilk root
 * parolası ve CLI (kullanici.js) için — normalde hash istemciden gelir. */
function duzParolaHash(duz) {
  return crypto.createHash('sha256').update(String(duz), 'utf8').digest('hex');
}

/* İstemciden (veya CLI'dan) gelen değerin gerçekten bir SHA-256 hex'i
 * olduğunu doğrular; küçük harfe indirir. Değilse null. */
function hashNormalize(h) {
  const s = String(h || '').trim().toLowerCase();
  return /^[0-9a-f]{64}$/.test(s) ? s : null;
}

/* Sabit zamanlı karşılaştırma. Hash uzunluğu sabit olduğu için güvenli;
 * erken çıkan bir === parola tahmininde zamanlama bilgisi sızdırır. */
function esitZamanGuvenli(a, b) {
  const ba = Buffer.from(String(a || ''), 'utf8');
  const bb = Buffer.from(String(b || ''), 'utf8');
  if (ba.length !== bb.length || ba.length === 0) return false;
  return crypto.timingSafeEqual(ba, bb);
}

/* Bu kullanıcı bu hash'le giriş yapabilir mi?
 * kullanici: veritabanı satırı (sifre_hash, aktif). */
function parolaDogru(kullanici, girenHash) {
  const g = hashNormalize(girenHash);
  if (!g) return false;
  if (!kullanici || !kullanici.aktif || !kullanici.sifre_hash) return false;
  return esitZamanGuvenli(kullanici.sifre_hash, g);
}

function rolGecerli(r) { return ROLLER.indexOf(r) !== -1; }
function yoneticiRol(r) { return YONETICI_ROLLER.indexOf(r) !== -1; }

module.exports = {
  ROLLER, YONETICI_ROLLER,
  duzParolaHash, hashNormalize, esitZamanGuvenli,
  parolaDogru, rolGecerli, yoneticiRol
};
