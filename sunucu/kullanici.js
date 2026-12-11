/* Yerel hesap yönetimi — komut satırı.
 *
 * Yönetici ekranından da yapılır (Yönetim → Kullanıcılar); bu betik ilk root
 * hesabı yoksa, parola sıfırlamak gerekiyorsa ya da sunucuya SSH ile
 * bağlanmışken hızlıca bakmak için var. malzeme_talep/create_admin.py'nin
 * karşılığı.
 *
 * KULLANIM
 *   node sunucu/kullanici.js liste
 *   node sunucu/kullanici.js ekle   <kadi> "<Ad Soyad>" [rol]      rol: kullanici|yonetici|root
 *   node sunucu/kullanici.js parola <kadi>                          (parolayı sorar)
 *   node sunucu/kullanici.js rol    <kadi> <rol>
 *   node sunucu/kullanici.js pasif  <kadi>
 *   node sunucu/kullanici.js aktif  <kadi>
 *
 *   --vt <dosya>   veritabanı yolu (varsayılan sunucu/veri/harness.db)
 *
 * Parola gizli okunur (ekrana yazılmaz). Hash istemcidekiyle aynı: SHA-256.
 */
'use strict';

const path = require('path');
const readline = require('readline');
const VT = require('./veritabani.js');
const AUTH = require('./auth.js');

const arg = process.argv.slice(2);
let vt = path.join(__dirname, 'veri', 'harness.db');
const konum = [];
for (let i = 0; i < arg.length; i++) {
  if (arg[i] === '--vt') { vt = path.resolve(arg[++i]); }
  else konum.push(arg[i]);
}
const komut = konum[0];

/* Parolayı ekrana yazmadan okur (klasik readline mute tekniği). */
function gizliParolaSor(soru) {
  return new Promise((coz) => {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: true });
    let sessiz = false;
    rl._writeToOutput = function (s) {
      if (sessiz && s !== '\n' && s !== '\r\n' && s.indexOf(soru) === -1) return;
      rl.output.write(s);
    };
    rl.question(soru, (cevap) => { rl.close(); process.stdout.write('\n'); coz(cevap); });
    sessiz = true;
  });
}

function bit(mesaj, kod) {
  if (mesaj) console.log(mesaj);
  VT.kapat();
  process.exit(kod || 0);
}

async function calis() {
  VT.ac(vt);

  if (komut === 'liste' || !komut) {
    const l = VT.kullaniciListe();
    if (!l.length) return bit('(hiç kullanıcı yok)');
    console.log('kullanıcı            rol         durum    parola  son giriş');
    console.log('------------------------------------------------------------');
    l.forEach((u) => {
      console.log(
        (u.uid + '                    ').slice(0, 20) +
        (u.rol + '            ').slice(0, 12) +
        (u.aktif ? 'aktif    ' : 'PASİF    ') +
        (u.parola_var ? 'var     ' : 'YOK     ') +
        (u.son_giris || '-'));
    });
    return bit();
  }

  if (komut === 'ekle') {
    const kadi = String(konum[1] || '').trim().toLowerCase();
    const ad = String(konum[2] || konum[1] || '').trim();
    const rol = konum[3] || 'kullanici';
    if (!/^[a-z0-9._-]{2,}$/.test(kadi)) return bit('geçersiz kullanıcı adı (küçük harf, rakam, . _ -)', 1);
    if (!AUTH.rolGecerli(rol)) return bit('geçersiz rol: ' + rol, 1);
    if (VT.kullanici(kadi)) return bit('bu kullanıcı zaten var: ' + kadi, 1);
    const p1 = await gizliParolaSor('Parola: ');
    const p2 = await gizliParolaSor('Parola (tekrar): ');
    if (p1 !== p2) return bit('parolalar eşleşmedi', 1);
    if (p1.length < 4) return bit('parola çok kısa', 1);
    VT.kullaniciEkle(kadi, ad, AUTH.duzParolaHash(p1), rol, '');
    return bit('✓ eklendi: ' + kadi + ' (' + rol + ')');
  }

  if (komut === 'parola') {
    const kadi = String(konum[1] || '').trim().toLowerCase();
    if (!VT.kullanici(kadi)) return bit('kullanıcı yok: ' + kadi, 1);
    const p1 = await gizliParolaSor('Yeni parola: ');
    const p2 = await gizliParolaSor('Yeni parola (tekrar): ');
    if (p1 !== p2) return bit('parolalar eşleşmedi', 1);
    if (p1.length < 4) return bit('parola çok kısa', 1);
    VT.kullaniciGuncelle(kadi, { sifre_hash: AUTH.duzParolaHash(p1) });
    return bit('✓ parola değiştirildi: ' + kadi);
  }

  if (komut === 'rol') {
    const kadi = String(konum[1] || '').trim().toLowerCase();
    const rol = konum[2];
    const u = VT.kullanici(kadi);
    if (!u) return bit('kullanıcı yok: ' + kadi, 1);
    if (u.rol === 'root') return bit('root hesabının rolü değiştirilemez', 1);
    if (!AUTH.rolGecerli(rol)) return bit('geçersiz rol: ' + rol, 1);
    VT.kullaniciGuncelle(kadi, { rol: rol });
    return bit('✓ rol: ' + kadi + ' -> ' + rol);
  }

  if (komut === 'pasif' || komut === 'aktif') {
    const kadi = String(konum[1] || '').trim().toLowerCase();
    const u = VT.kullanici(kadi);
    if (!u) return bit('kullanıcı yok: ' + kadi, 1);
    if (u.rol === 'root' && komut === 'pasif') return bit('root hesabı pasifleştirilemez', 1);
    VT.kullaniciGuncelle(kadi, { aktif: komut === 'aktif' });
    return bit('✓ ' + kadi + ' -> ' + (komut === 'aktif' ? 'aktif' : 'PASİF'));
  }

  return bit('bilinmeyen komut: ' + komut + '\n(liste | ekle | parola | rol | pasif | aktif)', 1);
}

calis().catch((e) => { console.error('hata: ' + (e && e.message ? e.message : e)); VT.kapat(); process.exit(1); });
