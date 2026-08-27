# Sunucu Mimarisi — Merkezî Proje Deposu ve Ortak Kütüphane

Bu belge `WEB-DAGITIM.md`'nin devamıdır. O belge "tarayıcıda nasıl çalıştırırız"ı
anlatıyordu; bu belge "sunucuda ne saklarız ve kim neyi değiştirebilir"i anlatır.

**Durum:** v2.17.0 ile **yazıldı ve yayınlandı.** Ortak kütüphane, merkezî
proje deposu, kilit modeli ve yetki kuralları çalışıyor. Yazılmayan tek
parça yönetici ekranıdır — işlemler API'den yapılabiliyor ama arayüzü yok.

---

## Verilen kararlar

| Konu | Karar |
|---|---|
| Proje deposu | **Bulutta.** Otomatik kayıt da buluta. |
| Yerel kayıt | **Farklı Kaydet** ile diske de kaydedilebilir |
| Eşzamanlı düzenleme | **Yok** — tek yazar |
| Eşzamanlı görüntüleme | **Var** — sınırsız okuyucu |
| Custom konektör | Kullanıcı doğrudan ekler, **DOĞRULANMAMIŞ** etiketiyle |
| Kütüphane kaydının üretici alanları | Normal kullanıcı **değiştiremez** |
| EHSİM stok no — boşken | Herkes doldurabilir, kütüphaneye de yazılır |
| EHSİM stok no — doluyken | Sadece **admin** (giren kişinin kısa düzeltme süresi hariç) |
| Kimlik ve veritabanı | **Nextcloud'un mevcut hesapları ve veritabanı sunucusu** |

---

## Önceki cevabımı düzeltiyorum: artık veritabanı gerekiyor

`WEB-DAGITIM.md`'de ve size verdiğim ilk cevapta "veritabanı şart değil, tek bir
JSON dosyası yeter" demiştim. **O cevap, projelerin kullanıcı diskinde kalacağı
varsayımına dayanıyordu.** Bu varsayım değişti, dolayısıyla cevap da değişiyor.

Veritabanını gerektiren şey projelerin JSON olması değil — üç yeni gereksinim:

**Eşzamanlı yazarlar.** Tek bir JSON dosyasına iki kişi aynı anda yazarsa biri
sessizce kaybolur. Kütüphane artık paylaşımlı ve stok numarası girişleri her
yönden gelecek. Dosya kilidi ile de çözülebilirdi ama kilidi doğru yazmak, hazır
bir veritabanı kullanmaktan zordur.

**Kim, ne zaman, neyi değiştirdi.** Kurduğunuz yetki kuralları ancak izi
tutulursa anlamlı olur. "Bu stok numarasını kim girdi" sorusunun cevabı yoksa
"sadece admin değiştirebilir" kuralı bir güvenlik kuralı değil, bir sürtünmedir.
Ekleme-yalnızca (append-only) bir denetim tablosu, veritabanının en iyi yaptığı
iştir.

**Liste sorguları.** "Benim projelerim", "son değişenler", "şu doküman
numarasını taşıyan", "şu an kim düzenliyor". Bunlar dosya sisteminde her seferinde
bütün dosyaları açıp okumayı gerektirir.

Buna karşılık **proje içeriğinin kendisi hâlâ bir belgedir** ve öyle saklanacak —
tablolara bölünmeyecek. Aşağıdaki modelde içerik tek bir JSON sütununda durur.

---

## Nereye kurulur

Nextcloud'un veritabanı sunucusunda **ayrı bir şema** (PostgreSQL) veya **ayrı bir
veritabanı** (MySQL/MariaDB). Nextcloud'un kendi tablolarına dokunulmaz.

Gerekçe: o sunucunun yedekleme, izleme ve bakım rutini zaten kurulu. Kapalı ağa
ikinci bir veritabanı sunucusu sokmak, kurulacak ve unutulmayacak bir şey daha
demektir.

**Kimlik doğrulama Nextcloud'dan gelir.** Kullanıcı Nextcloud oturumuyla girer,
ikinci parola yoktur. Uygulama parola saklamaz, sıfırlamaz, görmez.

**Kimliğin ASIL kaynağı LDAP'tır** — bir sonraki bölüme bakın. Nextcloud da
zaten LDAP'a doğrular; ikisi çelişmiyor. Uygulama açısından fark etmez: kim
doğrularsa doğrulasın, sonuç bir başlık olarak gelir.

---

## Kimlik: LDAP

Kullanıcılar ve yetkiler **LDAP'ta** durur. Uygulama LDAP'a **kendisi
bağlanmaz**; zinciri ters vekil kurar:

```
LDAP  ─→  ters vekil                    ─→  X-Remote-User      ─→  uygulama
          (nginx auth_request /             X-Remote-Groups
           Apache mod_authnz_ldap /
           SSO vekili)
```

**Neden doğrudan bağlanmıyor.** İki sebep:

- Node çekirdeğinde LDAP istemcisi yok. Paket eklemek "bağımlılık sıfır"
  kuralını bozar ve kapalı ağda o paketi bütün alt bağımlılıklarıyla elle
  taşımayı gerektirir.
- Kimlik doğrulama vekilde yapılırsa uygulama LDAP parolalarını **hiç
  görmez**. Görmediği şeyi sızdıramaz.

### Yönetici yetkisi LDAP grubundan gelir

`--admin-grup` ile ayarlanır, varsayılanı `harness-admin`. Yetkiyi uygulama
içinde ayrıca yönetmek, aynı kişiyi iki yerde tanımlamak olurdu; iki liste
zamanla ayrışır ve hangisinin doğru olduğu belli olmaz.

Grup adı karşılaştırması **büyük/küçük harf ayırmaz** ve LDAP'ın tam ayırt
edici adını da kabul eder:

```
harness-admin                                        ✓
Harness-Admin                                        ✓
CN=Harness-Admin,OU=Gruplar,DC=ehsim,DC=local        ✓
CN=Muhendisler,OU=Gruplar,DC=ehsim,DC=local          ✗ (yönetici değil)
```

Sebebi: bazı vekiller grubu kısa adıyla, bazıları DN olarak geçirir. Yalnızca
birini kabul etmek, yetkinin kurulumda **sessizce çalışmaması** demek olurdu —
kimse hata görmez, sadece yönetici yönetici olmaz.

### Başlık adları ayarlanabilir

| Ayar | Varsayılan | Ne zaman değişir |
|---|---|---|
| `--bas-user` | `x-remote-user` | Apache `REMOTE_USER`, bazı SSO vekilleri `x-forwarded-user` kullanır |
| `--bas-grup` | `x-remote-groups` | Vekile göre `x-forwarded-groups` olabilir |
| `--bas-ad` | `x-remote-name` | Görünen ad; yoksa kullanıcı kimliği kullanılır |

Grup listesi virgül **veya** noktalı virgülle ayrılmış olabilir; ikisi de kabul.

### nginx örneği

```nginx
location / {
    proxy_pass http://127.0.0.1:8099;

    # LDAP doğrulaması auth_request ile yapılır; kullanıcı adı oradan gelir.
    proxy_set_header X-Remote-User   $remote_user;
    proxy_set_header X-Remote-Groups $auth_groups;
    proxy_set_header Host            $host;
}
```

> **Kritik:** `proxy_set_header` istemciden gelen aynı adlı başlığın
> **üzerine yazar**. Bu satırlar olmadan istemci kendi `X-Remote-User`
> başlığını gönderip istediği kişi — ve `harness-admin` grubuyla, yönetici —
> olabilir. Uygulama süreci de yalnızca `127.0.0.1` dinlemelidir.

### LDAP olmadan deneme

Kurulumdan önce yetki kurallarını denemek için:

```bash
node sunucu/sunucu.js --gelistirme ahmet --admin ahmet
```

`--admin` listesi **yalnızca LDAP'sız kurulum ve deneme içindir**. Üretimde
yetkinin tek kaynağı LDAP grubudur.

---

## Denetçide alan durumları

Kullanıcının konektöre tıkladığında gördüğü ekran. Kütüphaneden seçilmiş bir
konektörde hangi alanın açık, hangisinin kapalı olduğu **bakışta anlaşılmalı**
— bu yüzden kilitli alanlar kesikli kenar, ayrı zemin ve 🔒 simgesiyle
gösteriliyor. Yalnızca `disabled` koymak yetmiyordu: tarayıcının varsayılan
görünümü metni soluklaştırmakla kalıyor ve kullanıcı alanın **boş mu** yoksa
**dokunulamaz mı** olduğunu ayırt edemiyordu.

Her kilitli alan **sebebini** taşır (üstüne gelince görünür). Sebepsiz kilit,
kullanıcıyı kuralı dolanmanın yolunu aramaya iter — ve bu uygulamada o yol
vardır: kütüphane bağını koparmak. Kural anlaşılmazsa insanlar bağı koparır ve
korunmak istenen izlenebilirlik tam da o zaman kaybolur.

### Kütüphaneden seçilmiş konektör

| Alan | Normal kullanıcı | Yönetici |
|---|---|---|
| Ref Des | açık | açık |
| Ad / işlev | açık | açık |
| **Parça Numarası** | 🔒 | 🔒 |
| **Üretici** | 🔒 | 🔒 |
| **Aile / Seri** | 🔒 | 🔒 |
| Kütle | açık | açık |
| Pin adları | açık | açık |
| **EHSİM Stok No** | *duruma göre — aşağıda* | **açık** |

**Yönetici üretici alanlarından MUAF DEĞİLDİR.** Bu kasıtlı ve EHSİM stok
numarasından farklı:

- **Stok no** kuruma özgüdür, tek bir kaydın alanıdır, yönetici düzeltebilmeli.
- **Parça no / üretici / aile** katalogdan gelir. Bu ekrandan değiştirilmesi,
  o kaydı kullanan **bütün projelerin** malzeme listesini değiştirmek olur.

Yöneticinin bir kütüphane kaydını düzeltmesi gerekiyorsa yeri **Kütüphane
Yöneticisi** ekranıdır: orada hangi kaydı değiştirdiğini görür ve işlem denetim
izine yazılır. Konektör denetçisi bir **proje** ekranıdır; oradan ortak veriye
yazmak, yapılan işin kapsamını gizler.

Kütüphaneye **bağlı olmayan** (kullanıcının kendi oluşturduğu) konektörde
hiçbir alan kilitli değildir — orada kilitlenecek ortak veri yoktur.

### EHSİM Stok No — dört durum

| Durum | Normal kullanıcı | Yönetici |
|---|---|---|
| Boş | ✏️ açık | ✏️ açık |
| Dolu · **ben girdim** · < 15 dk | ✏️ açık *(kalan süre yazar)* | ✏️ açık |
| Dolu · **ben girdim** · > 15 dk | 🔒 kilitli | ✏️ açık |
| Dolu · **başkası girdi** | 🔒 kilitli | ✏️ açık |

Kilitli hâlde alan **kimin, ne zaman girdiğini** yazar:

> *Bu numara 27.08.2026 tarihinde ayse tarafından girildi. Değiştirmek için
> yöneticiye başvurun.*

Açık hâlde ne olacağını söyler:

> *Bu numara ORTAK kütüphaneye yazılır; girdikten sonra yalnızca kısa bir süre
> düzeltebilirsiniz.*

Düzeltme süresi içindeyken kalan süreyi sayar:

> *Kendi girdiğiniz numarayı düzeltiyorsunuz. Düzeltme süreniz 12 dakika sonra
> doluyor.*

**Kural sunucuda uygulanır.** İstemcideki kilit yalnızca arayüz içindir — alanı
kapalı göstermek ve sebebini yazmak için. Tarayıcı denetçisinden zorlanan bir
yazma sunucu tarafından reddedilir.

---

## Veri modeli

Tablo ve sütun adları Türkçe; kodun geri kalanıyla aynı çizgide.

### `kullanici`

Nextcloud kimliğinin yerel karşılığı. Parola **yoktur**.

```
uid            metin, birincil anahtar      Nextcloud kullanıcı kimliği
ad             metin                        görünen ad (girişte tazelenir)
admin          mantıksal                    Nextcloud grubundan türetilir, önbellek
son_giris      zaman
```

Neden var: `sahip_uid`, `kilitleyen_uid`, `giren_uid` gibi alanların bağlanacağı
bir yer ve denetim izinde ismi göstermek için. Kimliğin kaynağı hâlâ Nextcloud'dur.

### `proje`

Projenin **künyesi**. İçerik burada değil.

```
id             uuid, birincil anahtar
ad             metin
dok_no         metin
revizyon       metin
sahip_uid      metin  -> kullanici
olusturma      zaman
guncelleme     zaman
guncelleyen    metin  -> kullanici
silindi        zaman, boş olabilir
```

`silindi` bir zaman damgasıdır, satır silinmez. Askerî belgede "vardı ve kaldırıldı"
ile "hiç olmadı" ayrı şeylerdir.

### `proje_surum`

İçerik burada ve **yalnızca eklenir**. Satır güncellenmez, silinmez.

```
id             uuid
proje_id       uuid   -> proje
surum_no       tamsayı            proje içinde artan
icerik         jsonb / longtext   projenin tamamı
tur            metin              'kayit' | 'otomatik'
yazan_uid      metin  -> kullanici
zaman          zaman
```

Neden sürüm listesi, tek ve değişen bir satır değil:

- Uygulamada **Revizyon Karşılaştır** zaten var (`core/diffproject.js`). Sunucu
  tarafı sürümlerle bu özellik kullanıcılar arasında da çalışır.
- Otomatik kayıt ile elle kayıt aynı mekanizma olur, farkları tek bir alan.
- Kurtarma bedava gelir: çöken oturumun son otomatik kaydı zaten orada durur.
- Kimin neyi ne zaman değiştirdiği sorusunun cevabı veri modelinin kendisidir.

**Budama kuralı.** Elle kayıtlar süresiz saklanır. Otomatik kayıtlardan bir sonraki
elle kayda kadar olanlar, o elle kayıt gelince silinir; ayrıca her projede son 20
otomatik kayıt her hâlükârda saklanır. Budama olmazsa depo dolar; budama kuralsız
olursa insanların güvendiği bir kurtarma noktası kaybolur.

### `proje_kilit`

Tek yazar kuralını uygulayan tablo.

```
proje_id       uuid, birincil anahtar  -> proje
uid            metin  -> kullanici
alindi         zaman
son_canlilik   zaman
```

Ayrıntı için "Kilit modeli" bölümüne bakın.

### `kutuphane_kayit`

Sunucuya eklenen konektör kayıtları. **Yerleşik 555 kayıt buraya girmez** —
onlar `data/library.js` ve `data/library-imported.js` içinde kodla birlikte gelmeye
devam eder.

```
id             metin, birincil anahtar
veri           jsonb              kütüphane kaydının kendisi
durum          metin              'dogrulanmamis' | 'dogrulanmis'
ekleyen_uid    metin  -> kullanici
eklenme        zaman
dogrulayan     metin, boş olabilir  -> kullanici
dogrulama      zaman, boş olabilir
silindi        zaman, boş olabilir
```

Neden yerleşikler tabloya taşınmıyor: o iki dosya kodun okunur parçasıdır ve her
kaydın gerekçesi ya da kaynak bağlantısı yanındadır. Veritabanına taşımak o
gerekçeleri görünmez kılar ve dosyaları yeniden üretilemez hale getirir. Ayrıca
`library.js`'te zaten yürürlükte olan kural korunur: **kimlik çakışmasında elle
yazılan kazanır.**

### `stok_no`

EHSİM stok numaraları. Kütüphane kaydının **üstüne binen** ayrı bir katman.

```
kayit_id       metin, birincil anahtar    yerleşik veya sunucu kaydının kimliği
deger          metin
giren_uid      metin  -> kullanici
giris          zaman
```

Neden ayrı tablo, `kutuphane_kayit`'ta bir sütun değil: **yerleşik kayıtlar
veritabanında yok.** Bir JS dosyasındaki nesneye sütun eklenemez. Bugün
`localStorage`'daki `harness_stockno_v1` üstyazım katmanı tam olarak bu işi
yapıyor; sunucu sürümü aynı katmanın paylaşılmış hâlidir.

### `denetim`

Ekleme-yalnızca. Yetki kurallarını anlamlı kılan tablo.

```
id             büyük tamsayı
zaman          zaman
uid            metin
eylem          metin        'stok-no-yaz', 'kayit-dogrula', 'kilit-zorla-al', …
hedef_tur      metin        'proje' | 'kutuphane_kayit' | 'stok_no'
hedef_id       metin
eski           jsonb, boş olabilir
yeni           jsonb, boş olabilir
gerekce        metin, boş olabilir
```

---

## Yetki matrisi

| İşlem | Normal kullanıcı | Admin |
|---|---|---|
| Kendi projesini oluştur / düzenle | ✓ | ✓ |
| Kendi projesini sil | ✓ | ✓ |
| Başkasının projesini **görüntüle** | ✓ salt okunur | ✓ |
| Başkasının projesini düzenle | ✗ | ✓ |
| Kilidi zorla al | ✗ | ✓ |
| Diske Farklı Kaydet | ✓ | ✓ |
| Kütüphaneye yeni kayıt ekle | ✓ *doğrulanmamış* | ✓ *doğrulanmış* |
| Kaydı doğrula / doğrulamayı kaldır | ✗ | ✓ |
| Kütüphane kaydının üretici alanlarını **denetçiden** değiştir | ✗ | ✗ |
| Kütüphane kaydını **Kütüphane Yöneticisi'nden** düzelt | ✗ | ✓ |
| **Boş** EHSİM stok no doldur | ✓ | ✓ |
| **Kendi girdiği** stok no'yu düzelt | ✓ 15 dakika içinde | ✓ |
| **Dolu** stok no'yu değiştir | ✗ | ✓ |
| Kendi kaydını kütüphaneden sil | ✓ doğrulanmamışsa | ✓ |

**Varsayılan görünürlük:** kimliği doğrulanmış her kullanıcı bütün projeleri
görüntüleyebilir. Kapalı ağda ve aynı program içinde çalışan bir ekip için makul
başlangıç. Projeye göre kısıtlama isterseniz `proje` tablosuna bir görünürlük alanı
eklenir — ama gerekmedikçe eklemeyin, erişim listesi yönetmek kendi başına bir iştir.

---

## Kilit modeli — tek yazar, çok okuyucu

Bir projeyi açan ilk kişi **yazma kilidini** alır. Sonra açanlar salt okunur girer
ve üstte "**J. Yılmaz düzenliyor**" şeridini görür. Bütün düzenleme denetimleri
kapanır; gezinme, yakınlaştırma, sayfa değiştirme, PDF alma açık kalır.

**Canlılık sinyali.** İstemci 30 saniyede bir `son_canlilik` alanını tazeler.
Sinyal **5 dakika** kesilirse kilit düşer ve başkası alabilir.

Neden zaman aşımı şart: birisi sekmeyi açık bırakıp eve gider. Zaman aşımı olmasa o
proje ertesi güne kadar kilitli kalır ve tek çare admin olur. Bu, insanların
uygulamayı dolanmasına yol açar.

**Kilit düşerken kayıp olmaz.** Otomatik kayıt zaten sunucuya yazıyor; kilidi
kaybeden istemci salt okunur moda geçer ve elindeki değişiklikleri "diske farklı
kaydet" ile dışarı alabilir.

**Admin zorla alabilir.** Alma işlemi `denetim` tablosuna gerekçesiyle yazılır ve
kilidi kaybeden kullanıcının ekranında görünür — sessizce elinden alınmaz.

---

## Kütüphane yazma kuralları

Bunlar sizin verdiğiniz kuralların koda dönüşmüş hâli.

### Kütüphaneye bağlı bir konektörde

Denetçide **üretici alanları kilitlenir**: parça numarası, üretici, kabuk boyutu,
kavite düzen kodu, sembol, yüz düzeni.

Bunun için yeni bir arayüz deseni yazmaya gerek yok — [`lockedInput(değer, gerekçe)`](app/src/renderer/ui/inspector.js:84)
zaten var ve kablolarda kullanılıyor: bir kablo kataloğa bağlıysa AWG ve parça
numarası kilitli görünür, üstüne gelince neden kilitli olduğu yazar. Konektör için
aynı desen, aynı gerekçe cümlesi biçimi.

**Kilidi kaldırmanın tek yolu kütüphane bağını koparmaktır** — o da zaten var ve
parça numarasını temizler (bkz. `core/connectorfit.js` `detachPlan`). Yani kullanıcı
"bu kaydın numarasını değiştireyim" diyemez; "bu artık o kayıt değil" diyebilir, o
da izli bir işlemdir.

### EHSİM stok numarası

Denetçideki bu tek alan yazılabilir kalır ve **kütüphaneye yazar**:

```
boş                          -> herkes doldurabilir
dolu, giren = ben, < 15 dk   -> düzeltebilirim
dolu, giren = ben, > 15 dk   -> kilitli, admin
dolu, giren = başkası        -> kilitli, admin
```

Kilitli hâlde alan yine `lockedInput` ile gösterilir ve gerekçesi yazar:
*"12.08.2026'da A. Demir tarafından girildi. Değiştirmek için yöneticiye başvurun."*

**Proje kendi kopyasını saklamaya devam eder.** `conn.ehsimStockNo` alanı
kalkmaz. Sebebi: yayımlanmış bir çizimin malzeme listesi, kütüphanede sonradan
yapılan bir değişiklikle geriye dönük değişmemelidir. Kütüphanedeki değer projedeki
kopyadan farklılaşırsa denetçi bunu **söyler** ve tek tıkla güncelleme sunar —
sessizce ne birini ne öbürünü uygular.

### Yeni kayıt ekleme

[Denetçideki "Kütüphaneye Ekle" düğmesi](app/src/renderer/ui/inspector.js:711)
zaten yazılmış durumda; bugün `localStorage`'a yazıyor. Sunucuya yönlendirilecek ve
kayıt `durum = 'dogrulanmamis'` ile açılacak.

Doğrulanmamış kayıt:

- Kütüphane listesinde ve seçim menüsünde **DOĞRULANMAMIŞ** rozetiyle görünür
- Malzeme listesinde de aynı rozeti taşır
- DRC'de mevcut `library-link-missing` kuralının kardeşi bir **uyarı** üretir —
  hata değil, çünkü kayıt vardır; ama doğrulanmamıştır
- Admin doğrulayınca rozet kalkar

Rozetin BOM'a kadar gitmesi şart: kütüphanede kaydın olması, o kaydın *doğru*
olduğu anlamına gelmez. Bugün BOM'un **TANIMSIZ** rozetini taşıması aynı
gerekçeyledir — bu haliyle sipariş verilemeyeceğini söyler.

---

## İstemci tarafında ne değişir

### Bağlantı noktası: `harnessAPI`

`app.js` Electron'a özgü her yerde tek bir bayrağa bakıyor:

```js
const isElectron = !!(window.harnessAPI);
```

Electron'a bağlı yüzeyin tamamı `preload.js`'te altı metot. **Üçüncü bir dal
açmayın.** Sunucu tarafını aynı arayüzü karşılayan bir uyarlayıcı olarak yazın:
`window.harnessAPI` tarayıcıda da dolu gelsin, içi `fetch` olsun. O zaman
`app.js`'in büyük kısmı hangi ortamda olduğunu bilmek zorunda kalmaz.

Bayrağın adı `isElectron`'dan `hasHostAPI`'ye döner — çünkü artık ölçtüğü şey
Electron değil, "bir konak API'si var mı".

| Metot | Sunucu karşılığı |
|---|---|
| `project:open` | Proje listesinden seç *(yeni ekran)* veya diskten aç |
| `project:save` | `PUT /api/proje/:id/surum` |
| `project:save-as` | **Buluta yeni proje** veya **diske indir** *(yeni soru)* |
| `autosave:write/read/clear` | Aynı sürüm ucuna `tur='otomatik'` ile |
| `pdf:export` | Tarayıcı yazdırma yolu — değişmez |
| `app:set-dirty` | Yerel kalır |

**Farklı Kaydet artık bir soru soruyor:** buluta mı, diske mi? Sizin istediğiniz
davranış bu. Küçük bir seçim kipi gerekiyor.

### Kütüphane katmanı — buradaki asıl maliyet

`data/library.js` içindeki `getCustom / addCustom / removeCustom / setStockNo /
getStockNo` **şu anda eşzamanlı (senkron)**. Sunucuya taşınırsa eşzamansız olurlar
ve eşzamansızlık çağrı zincirinde yukarı doğru yayılır — bu, tahmin edilenden çok
daha geniş bir değişikliktir.

**Bunu yaymayın.** Kütüphane küçük (birkaç yüz KB). Açılışta bir kez tamamını
belleğe alın:

- **Okumalar eşzamanlı kalır** — mevcut çağrı yerlerinin hiçbiri değişmez
- **Yalnızca yazmalar eşzamansız olur** — bunlar zaten kullanıcı eylemidir,
  düğmeye basılan yerdir ve sayıları azdır
- Yazma başarılı olunca bellekteki kopya tazelenir

Bu ayrım, değişiklik yüzeyini beş fonksiyonun içiyle sınırlı tutar.

### Yeni yazılacak arayüz parçaları

- **Proje listesi ekranı** — aç, ara, kimin düzenlediğini gör
- **Salt okunur kip** — düzenleme denetimlerini kapatan üst şerit
- **Farklı Kaydet hedef seçimi** — bulut / disk
- **Admin ekranı** — doğrulama kuyruğu, stok no düzeltme, kilit yönetimi, denetim izi
- **Doğrulanmamış rozeti** — kütüphane listesi, seçim menüsü, BOM

### Ne değişmez

Çizim, DRC, PDF, malzeme listesi, kesim boyu, kıvırma çizelgesi, konektör yüzleri —
hepsi tarayıcıda çalışmaya devam eder. Sunucu dosya servis eder ve veri saklar,
hesap yapmaz.

---

## Boyutlandırma

Bir proje sürümü sıkıştırılmamış ~30–80 KB JSON.

| | |
|---|---|
| 200 proje × 50 sürüm × 60 KB | ~600 MB |
| Budama kuralıyla | çok daha az |
| Kütüphane tablosu | birkaç MB'ı geçmez |
| Uygulama sunucusu | 1 vCPU / 1 GB yeter |

Ağır iş kullanıcının tarayıcısında dönüyor; uygulama sunucusu 3 MB statik dosya
veriyor ve JSON okuyup yazıyor.

---

## Kurulum sırası

Her adım kendi başına kullanılabilir bir şey bırakır.

1. **Statik sunucu + HTTPS.** Veritabanı yok. Uygulama tarayıcıda açılır, projeler
   diskte kalır. Bugünkü hâliyle çalışır.
2. **Nextcloud oturumu.** Giriş çalışır, `kullanici` tablosu dolar. Henüz kimse
   bir şey saklamıyor.
3. **Proje deposu.** `proje`, `proje_surum`, `proje_kilit`. Aç / kaydet / otomatik
   kaydet / liste / salt okunur kip. **Buradan sonrası şart değil** — bu noktada
   istediğiniz ana özellik çalışıyor olur.
4. **Ortak kütüphane.** `kutuphane_kayit`, `stok_no`, `denetim`. Kilitli alanlar,
   doğrulanmamış rozeti.
5. **Admin ekranı.** Doğrulama kuyruğu, düzeltme, kilit yönetimi.

---

## Açık kalan kararlar

- **Nextcloud'unuz PostgreSQL mi MySQL/MariaDB mi kullanıyor?** Şema aynı, tip
  adları değişir (`jsonb` / `longtext`).
- **Nextcloud sürümünüz OIDC sağlayıcı olabiliyor mu?** Olamıyorsa alternatif
  ters vekil (reverse proxy) üzerinden başlık tabanlı kimliktir; daha basit ama
  daha az sağlam.
- **Admin grubunun adı** ne olsun (`harness-admin` öneri).
- **Test örneği var mı?** Kilit ve yetki kurallarını canlı sistemde denemek
  istemezsiniz.
