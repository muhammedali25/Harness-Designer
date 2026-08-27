/* Yetki kuralları — SAF MANTIK.
 *
 * Veritabanına da HTTP'ye de dokunmaz; girdi olarak durumu alır, karar döner.
 * Ayrı durmasının sebebi test edilebilirliktir: bu kuralların yanlış olması,
 * yanlış parça sipariş edilmesi ya da bir kullanıcının başkasının verisini
 * ezmesi demektir. Sunucu koduna gömülü bir "if" satırını sınamak zordur.
 *
 * Her karar { izin: bool, sebep: metin } döner. SEBEP HER ZAMAN DOLU:
 * kullanıcıya "yapamazsınız" demek yetmez, NEDEN yapamadığı yazılmalıdır —
 * yoksa insanlar kuralı dolanmanın yolunu arar.
 */
'use strict';

/* Stok numarasını giren kişinin kendi yazdığını düzeltebileceği süre.
 * Yazım hatalarının çoğunu yöneticiye hiç uğratmadan çözer. Süre BİTTİKTEN
 * sonra düzeltme yönetici işidir — numara o noktada malzeme listelerine ve
 * sipariş belgelerine girmiş sayılır. */
const DUZELTME_SURESI_DK = 15;

/* Kilit canlılık sinyali kesilince kilidin düşmesi için geçmesi gereken süre.
 * Sekmeyi açık bırakıp eve giden birinin projeyi ertesi güne kilitlememesi
 * için var. */
const KILIT_ZAMAN_ASIMI_DK = 5;

function evet(sebep) { return { izin: true, sebep: sebep || '' }; }
function hayir(sebep) { return { izin: false, sebep: sebep }; }

function dakikaFarki(a, b) {
  const t1 = new Date(a).getTime();
  const t2 = new Date(b).getTime();
  if (!isFinite(t1) || !isFinite(t2)) return Infinity;
  return (t2 - t1) / 60000;
}

/* ================= Kilit ================= */

/* Kilit ÖLMÜŞ mü? Ölü kilit, kilit yokmuş gibi davranılır. */
function kilitOlu(kilit, simdi) {
  if (!kilit) return true;
  return dakikaFarki(kilit.son_canlilik, simdi) > KILIT_ZAMAN_ASIMI_DK;
}

/* Bu kullanıcı projeyi DÜZENLEYEBİLİR mi?
 *
 * Görüntüleme herkese açıktır ve buradan geçmez — kullanıcı "eşzamanlı
 * düzenleme olmasın ama görüntüleme olsun" dedi. */
function projeyiDuzenle(kullanici, proje, kilit, simdi) {
  if (!proje) return hayir('Proje bulunamadı.');
  if (proje.silindi) return hayir('Bu proje silinmiş.');

  if (kilitOlu(kilit, simdi)) return evet();
  if (kilit.uid === kullanici.uid) return evet();

  if (kullanici.admin) {
    return evet('Kilit ' + kilit.uid + ' kullanıcısında; yönetici olarak devralabilirsiniz.');
  }
  return hayir('Bu projeyi şu anda ' + kilit.uid + ' düzenliyor. Salt okunur açıldı.');
}

function projeyiSil(kullanici, proje) {
  if (!proje) return hayir('Proje bulunamadı.');
  if (kullanici.admin) return evet();
  if (proje.sahip_uid === kullanici.uid) return evet();
  return hayir('Yalnızca projenin sahibi (' + proje.sahip_uid + ') veya yönetici silebilir.');
}

/* ================= Kütüphane ================= */

/* Yeni kayıt ekleme. Herkes ekleyebilir; YÖNETİCİ olmayanın eklediği kayıt
 * DOĞRULANMAMIŞ durumda açılır ve bu rozet malzeme listesine kadar gider.
 * Kütüphanede kaydın olması, o kaydın doğru olduğu anlamına gelmez. */
function kutuphaneyeEkle(kullanici) {
  return {
    izin: true,
    durum: kullanici.admin ? 'dogrulanmis' : 'dogrulanmamis',
    sebep: kullanici.admin ? '' : 'Kayıt DOĞRULANMAMIŞ olarak eklenecek; yönetici onayına kadar bu rozetle görünür.'
  };
}

/* Var olan bir kaydın ÜRETİCİ alanlarını değiştirme.
 *
 * Normal kullanıcı değiştiremez — kullanıcının koyduğu kural. Kaydın parça
 * numarası, üretici adı, kabuk boyutu gibi alanları katalogdan gelir ve tek
 * bir kullanıcının projesine göre değişemez; o alanları değiştirmek başka
 * herkesin malzeme listesini değiştirmek demektir. */
function kutuphaneyiDuzenle(kullanici, kayit) {
  if (!kayit) return hayir('Kütüphane kaydı bulunamadı.');
  if (kullanici.admin) return evet();

  /* Kendi eklediği ve HENÜZ DOĞRULANMAMIŞ kaydı düzeltebilir: o kayıt daha
     kimsenin güvendiği bir veri değildir ve sahibi hâlâ üzerinde çalışıyordur.
     Doğrulandıktan sonra ortak mal olur. */
  if (kayit.ekleyen_uid === kullanici.uid && kayit.durum === 'dogrulanmamis') {
    return evet('Kendi eklediğiniz, henüz doğrulanmamış kayıt.');
  }
  return hayir('Kütüphane kayıtlarının üretici bilgilerini yalnızca yönetici değiştirebilir. ' +
    'Bu konektörü farklı bir parça olarak kullanmak istiyorsanız kütüphane bağını koparıp yeni kayıt ekleyin.');
}

function kutuphaneDurumDegistir(kullanici) {
  if (kullanici.admin) return evet();
  return hayir('Kaydı doğrulama yetkisi yalnızca yöneticidedir.');
}

/* ================= EHSİM stok numarası =================
 *
 * Kullanıcının kuralları:
 *   boş                          -> herkes doldurabilir
 *   dolu, giren = ben, < 15 dk   -> düzeltebilirim
 *   dolu, giren = ben, > 15 dk   -> kilitli, yönetici
 *   dolu, giren = başkası        -> kilitli, yönetici
 */
function stokNoYaz(kullanici, mevcut, simdi) {
  if (kullanici.admin) return evet();

  if (!mevcut || !String(mevcut.deger || '').trim()) {
    return evet('Boş alan; ilk giren siz olacaksınız ve giriş kayda geçecek.');
  }

  if (mevcut.giren_uid === kullanici.uid) {
    const gecen = dakikaFarki(mevcut.giris, simdi);
    if (gecen <= DUZELTME_SURESI_DK) {
      const kalan = Math.max(1, Math.ceil(DUZELTME_SURESI_DK - gecen));
      return evet('Kendi girdiğiniz numarayı düzeltiyorsunuz. Düzeltme süreniz ' + kalan + ' dakika sonra doluyor.');
    }
    return hayir('Bu numarayı siz girdiniz ama ' + DUZELTME_SURESI_DK +
      ' dakikalık düzeltme süresi doldu. Değiştirmek için yöneticiye başvurun.');
  }

  return hayir('Bu numara ' + tarihMetni(mevcut.giris) + ' tarihinde ' + mevcut.giren_uid +
    ' tarafından girildi. Değiştirmek için yöneticiye başvurun.');
}

function tarihMetni(iso) {
  const d = new Date(iso);
  if (!isFinite(d.getTime())) return '?';
  const ik = (n) => String(n).padStart(2, '0');
  return ik(d.getDate()) + '.' + ik(d.getMonth() + 1) + '.' + d.getFullYear();
}

/* ================= Yönetim ================= */

function yonetici(kullanici) {
  if (kullanici.admin) return evet();
  return hayir('Bu işlem yönetici yetkisi gerektirir.');
}

module.exports = {
  DUZELTME_SURESI_DK, KILIT_ZAMAN_ASIMI_DK,
  kilitOlu, projeyiDuzenle, projeyiSil,
  kutuphaneyeEkle, kutuphaneyiDuzenle, kutuphaneDurumDegistir,
  stokNoYaz, yonetici,
  dakikaFarki, tarihMetni
};
