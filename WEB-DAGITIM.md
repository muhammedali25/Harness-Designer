# İç Ağda Web Tabanlı Dağıtım — Yol Haritası

Hedef: uygulamayı internete kapalı iç ağda, tarayıcı üzerinden herkesin erişimine açmak.
Karar: **Electron sürümü kalacak**, web sürümü onun yanına gelecek.

> **Durum (v2.18.0).** Bu belge yol haritası olarak yazıldı ve büyük kısmı
> ARTIK YAZILDI. Aşama 0 ve Aşama 1'in sunucu tarafı `sunucu/` altında çalışıyor
> (bağımlılık sıfır, `node:sqlite`), ortak kütüphane ile merkezî proje deposu
> dahil. Kurulan mimarinin anlatımı `SUNUCU-MIMARI.md`'dedir; aşağıdaki metin
> gerekçeleri ve HÂLÂ AÇIK olan işleri (tek tıkla PDF, Nextcloud entegrasyonu)
> kaydetmek için duruyor.

---

## Kısa cevap

**Uygulama bugün zaten tarayıcıda çalışıyor.** Sıfırdan bir port işi değil bu; renderer
katmanı en baştan Electron'a bağımsız yazılmış. Yapılacak iş bir sunucu kurmak ve
üç boşluğu kapatmak.

Neden bu kadar hazır olduğunu görmek için `app.js`'teki tek satıra bakın:

```js
const isElectron = !!(window.harnessAPI);
```

Electron'a özgü her yerde bu bayrak var ve **her birinin tarayıcı karşılığı zaten
yazılmış durumda**:

| İşlem | Electron yolu | Tarayıcı yolu (mevcut) |
|---|---|---|
| Proje aç | `dialog.showOpenDialog` | `<input type="file">` |
| Proje kaydet | `dialog.showSaveDialog` | Blob indirme |
| PDF | `webContents.printToPDF` | Yeni sekme + Ctrl+P |

Electron'a bağlı yüzeyin tamamı `preload.js`'te **altı metot**. Bu kadar küçük olması
işi kolaylaştıran asıl etken.

---

## Aşama 0 — Bugün deneyebilirsiniz (yarım saat)

`app/src/renderer/` klasörünü statik olarak sunan küçük bir Node sunucusu yeter.
Denendi: uygulama tarayıcıda sorunsuz açılıyor, konsolda hata yok.

**Bu adım tamamlandı** — sunucu `sunucu/` altında, statik servisin yanı sıra
API uçlarını da veriyor:

```bash
node sunucu/sunucu.js --gelistirme ahmet --admin ahmet
```

Bunu bir makinede çalıştırıp iç ağ IP'sini paylaşırsanız, herkes tarayıcıdan girip
kullanmaya başlayabilir. **Aşama 0 tek başına bile iş görür** — sınırları aşağıda.

---

## Kapatılması gereken üç boşluk

### 1. Ortak kütüphane — en kritik olan bu

`data/library.js` kullanıcı kayıtlarını **`localStorage`'da** tutuyor. Tarayıcı başına.

Bunun anlamı: Ahmet kütüphaneye bir konektör eklerse **Mehmet onu göremez**. Herkesin
kendi ayrı kütüphanesi olur. Tam da istediğiniz "kütüphaneyi görebileyim, bileşen
ekleyebileyim" özelliğinin karşıtı.

Masaüstü uygulamada bu doğru bir karardı — tek kullanıcı, tek makine. Paylaşılan web
sürümünde **yanlış** hale geliyor.

Yapılacak: kütüphane sunucuya taşınacak. Küçük bir REST ucu ve sunucuda tek bir JSON
dosyası yeter — veritabanı şart değil:

```
GET  /api/library        → ortak kütüphane
POST /api/library        → yeni kayıt ekle
DELETE /api/library/:id  → kullanıcı kaydını sil
```

`data/library.js`'teki `getCustom/addCustom/removeCustom` fonksiyonları zaten tek
giriş noktası — depolama katmanını değiştirmek bu üç fonksiyonun içiyle sınırlı.
Electron sürümü `localStorage`'da kalmaya devam edebilir; aynı bayrak deseni.

Not: kütüphane yöneticisi arayüzü önce `localStorage` üzerine kuruldu. Sıra
doğruydu — önce arayüz, sonra depolama katmanı — ama web'e geçerken bu adım
atlanmamalıydı. **v2.17.0'da yapıldı:** kayıtlar artık `sunucu/` üzerindeki
ortak veritabanında.

Aynı sorun daha küçük ölçekte: `ui/cirris.js` test parametreleri de `localStorage`'da.
Tema ve görünüm anahtarları da öyle, ama **onlar kalsın** — kişisel tercih olmaları
gerekiyor zaten.

### 2. PDF üretimi — sandığınızdan daha az sorun

Electron `printToPDF` kullanıyor, tarayıcıda o yok. Ama `pdf-template.js` çıktıyı
zaten gerçek baskı CSS'i ile üretiyor:

```css
@page { size: A4 landscape; margin: 0; }
.pdf-page { width: 297mm; min-height: 210mm; page-break-after: always; }
```

Yani tarayıcının **Ctrl+P → PDF olarak kaydet** yolu Electron'unkiyle neredeyse aynı
belgeyi üretir. Kullanıcının iki ayarı yapması gerekir: *üstbilgi/altbilgi kapalı*,
*kenar boşluğu yok*.

Üç seçenek, artan maliyet sırasıyla:

- **(a) Ctrl+P ile bırakın.** Sıfır iş. Kusuru: her kullanıcının tarayıcı ayarına
  bağımlı, "PDF Dışa Aktar" tek tıkla bitmiyor. Aşama 0/1 için yeterli.
- **(b) Sunucuda headless Chromium** (Puppeteer). Tek tıkla, Electron'la birebir aynı
  çıktı. Maliyeti: iç ağa ~200 MB'lık bir Chromium ikilisini çevrimdışı taşımak.
- **(c) Sunucuda Electron'u baş(sız) çalıştırın.** Zaten `printToPDF` kodunuz var,
  aynısını sunucuda koşarsınız. Yeni bağımlılık yok — Electron ikilisi elinizde.
  **Kapalı ağ için en zahmetsiz (b) alternatifi bu.**

### 3. Eşzamanlı çalışma — şimdilik kapsam dışı, ama bilin

Aşama 0/1'de projeler kullanıcının kendi diskinde `.hwproj.json` olarak durur; sunucu
sadece uygulamayı servis eder. İki kişi aynı projeyi açıp kaydederse birbirinin işini
ezer — sunucu bunu göremez bile.

Bu, seçtiğiniz yolun bilinçli sınırı. Merkezi proje deposu + kilitleme istediğinizde
Aşama 3'e geçilir; o ayrı bir proje büyüklüğünde.

---

## Nextcloud entegrasyonu

Hedef: Nextcloud üst çubuğunda **"Kablaj Tasarımı"** düğmesi; kullanıcı kendi hesabıyla
girmiş olacak, düğmeye basınca uygulama açılacak. **Kaydet** ve **PDF Aktar**
kullanıcının seçtiği **yerel** klasöre yazacak — buluta değil.

### Önce tuzak: iframe içinde yerel kayıt ÇALIŞMAZ

Nextcloud'a dış uygulama gömmenin standart yolu **External Sites** eklentisi ve o
eklenti sayfayı varsayılan olarak `<iframe>` içinde gösterir. Yerel klasöre yazmak için
gereken tarayıcı yeteneği (File System Access API — `showSaveFilePicker`) **çapraz
kaynaklı iframe içinde engellidir.**

Yani en doğal görünen kurulum, tam da istediğiniz özelliği kıran kurulumdur. Belirti
sinsi: uygulama açılır, çizim yapılır, "Kaydet" hiçbir şey yapmaz.

İki çıkış yolu var, ikisini birden yapmak en sağlamı:

1. **Düğme yeni sekmede açsın**, iframe'e gömmesin. Üst seviye sekmede kısıt yok.
   External Sites bunu destekler.
2. **Uygulamayı Nextcloud ile aynı kaynaktan (origin) sunun** — ayrı sunucu adı değil,
   aynı alan adının altında bir yol: `https://cloud.sirket.local/harness/`. Ters vekil
   (nginx/Apache) ile birkaç satır. Aynı kaynak olması iframe kısıtını da kaldırır,
   ayrıca aşağıdaki oturum devrini bedava getirir.

Bu kısıtı kendi ortamınızda **kurulumdan önce doğrulayın** — tarayıcı sürümüne göre
davranış değişebilir.

### Kurulum sırası

| | Adım | Not |
|---|---|---|
| 1 | Uygulamayı `cloud.sirket.local/harness/` altında yayınla | Ters vekil, aynı kaynak |
| 2 | External Sites ile üst çubuğa "Kablaj Tasarımı" düğmesi | Yeni sekmede açacak şekilde |
| 3 | HTTPS | File System Access API **güvenli bağlam şartı arar** — HTTP'de hiç çalışmaz |
| 4 | Yerel kayıt kodunu yaz | Aşağıda |

Adım 3 pazarlık konusu değil: sertifika yoksa özellik yok.

Daha ileri seçenek, gerçek bir Nextcloud eklentisi yazmak (PHP, `appinfo/info.xml`,
gezinme girdisi). Kazancı: Files uygulamasında bir `.hwproj.json` dosyasına tıklayınca
doğrudan editörde açılması. Ama v1 için gereksiz — External Sites ile başlayın, ihtiyaç
gerçekten doğarsa eklentiye geçin.

### Kimlik doğrulama bedava geliyor

Aynı kaynaktan sunulursa kullanıcı zaten Nextcloud oturumunda; sunucu tarafı
`/ocs/v2.php/cloud/user` çağrısıyla kimin bağlandığını öğrenir. Ayrı parola, ayrı
kullanıcı yönetimi yok. Ortak kütüphane API'sinin "kim ekledi / kim sildi" kaydını da
bu besler.

### Yerel kayıt — yazılacak kod

Şu an tarayıcı kipinde kaydet, blob'u **İndirilenler** klasörüne atıyor
(`app.js` `saveProject()`, satır ~554). Kullanıcının konum seçmesi ve **aynı dosyanın
üzerine** kaydedilmesi için File System Access API gerekiyor:

```js
// Farklı Kaydet — kullanıcı konumu seçer, tutamak saklanır
fileHandle = await window.showSaveFilePicker({
  suggestedName: name,
  types: [{ description: 'Harness Projesi', accept: { 'application/json': ['.json'] } }]
});
// Kaydet — aynı dosyaya, pencere açmadan
const w = await fileHandle.createWritable();
await w.write(json);
await w.close();
```

Dikkat edilecekler:

- **`isElectron` bayrağı üç yollu olmalı.** Electron / tarayıcı+FSA / tarayıcı-düz.
  Üçüncüsü mevcut blob indirme yolu olarak kalsın — API desteklenmezse uygulama
  çalışmaya devam etsin, sessizce ölmesin.
- **Tutamak kalıcılığı.** `fileHandle` IndexedDB'ye saklanabilir, ama uygulama yeniden
  açıldığında tarayıcı izni **yeniden ister** (tek tıklık). Bu kaçınılmaz; kullanıcıya
  neden sorulduğunu anlatan bir satır koyun, yoksa hata sanılır.
- **Kullanıcı hareketi şartı.** `showSaveFilePicker` yalnızca gerçek bir tıklamanın
  içinden çağrılabilir. Otomatik kayıt bu API ile sessizce yapılamaz — ilk konumu
  kullanıcı seçtikten SONRA aynı tutamağa yazmak serbesttir.
- **PDF de aynı yoldan.** Sunucuda üretilen PDF baytları `showSaveFilePicker` ile
  seçilen klasöre yazılır; böylece "PDF Aktar" tek tıkla, seçtiğiniz konuma biter.
  Sunucu tarafı PDF yoksa Ctrl+P yolu da konum sormaya devam eder — sadece fazladan
  bir pencere.

### Buluta kaydetmemenin bedeli — bir kez söylüyorum, karar sizin

Dosyalar buluta gitmeyince Nextcloud'un sürümleme, paylaşım ve yedekleme özellikleri
tasarım dosyalarına uygulanmaz. Kablaj verisi sınıflandırılmış olduğu için bu bilinçli
bir karar olabilir; öyleyse doğru karardır.

Orta yol isterseniz: Nextcloud masaüstü istemcisinin eşitlediği klasör **yereldir**.
Kullanıcı kayıt konumu olarak orayı seçerse dosya hem yerel diskte durur hem yedeklenir.
Hiçbir kod değişikliği gerektirmez — sadece kullanıcıya hangi klasörü seçeceğini
söylemek yeter. Sınıflandırma buna izin vermiyorsa görmezden gelin.

### Ortak kütüphane, Nextcloud ile

Yukarıdaki "ortak kütüphane" boşluğu burada daha kolay çözülüyor: kütüphane JSON'u
sunucuda tek dosya olarak durur, `/harness/api/library` ucundan servis edilir, kimlik
Nextcloud oturumundan gelir. Kütüphane **buluta yazılabilir** — o tasarım verisi değil,
ortak katalog; zaten paylaşılması gereken şey odur.

---

## Aşama 1 — İç ağa kurulum

1. `sunucu/` klasörü: statik sunucu + `/api/kutuphane` ucu. **(yapıldı)**
2. Windows servisi olarak kur (`node-windows`) ya da Görev Zamanlayıcı ile açılışta
   başlat — makine yeniden başlayınca uygulama kendiliğinden ayağa kalksın.
3. Sabit iç IP + DNS kaydı: `harness.sirket.local` gibi. Kullanıcı IP ezberlemesin.
4. HTTPS: iç ağda bile şart. Kurumsal CA'nız varsa ondan sertifika alın; yoksa
   self-signed sertifikayı domain politikasıyla makinelere dağıtın.
5. Kimlik doğrulama: kim ne değiştirdi sorusu er geç gelir. En ucuz doğru cevap
   **Windows entegre kimlik doğrulama** (IIS ters vekil + Negotiate) — kullanıcı
   zaten domain'de oturum açmış oluyor, ayrı parola yok.

### Kapalı ağa özgü hazırlık

- **npm bağımlılıkları.** Sunucu tarafını yazarken kullanacağınız her paket iç ağda
  yok. Ya sıfır bağımlılıkla yazın (statik sunucu + JSON için Node'un kendisi yeter,
  gerçekten), ya da `npm pack` ile çevrimdışı bir depo hazırlayın. Uygulamanın
  kendisinin çalışma zamanı bağımlılığı zaten yok — `package.json`'daki her şey
  `devDependencies`.
- **Tarayıcı sürümü.** Kod modern SVG ve CSS özel değişkenleri kullanıyor. İç ağda
  eski Internet Explorer / eski Edge dayatması varsa uygulama çalışmaz. Chrome veya
  Edge (Chromium) gerekiyor — kurum politikasını önceden teyit edin.
- **Lisans.** `package.json`'da `"license": "UNLICENSED"`, `"private": true`. Kurum içi
  dağıtım için sorun değil ama kimin kullanabileceğini yazılı hale getirin.

---

## Aşama 2 — Tek tıkla PDF

Yukarıdaki (b) veya (c). Aşama 1 oturduktan ve gerçek kullanım görüldükten sonra
yapılmalı — kullanıcılar Ctrl+P'den memnunsa hiç yapılmayabilir.

---

## Aşama 3 — Merkezi proje deposu (isterseniz)

- Projeler sunucuda saklanır, "Aç" penceresi dosya sistemi yerine sunucu listesini gösterir
- Kullanıcı hesapları, "kimin açtığı" kilidi
- Revizyon geçmişi — **bunun altyapısı zaten var:** `core/diffproject.js` iki proje
  durumunu karşılaştırıyor, tam yazılmış ve testli. (Şu an hiçbir arayüz onu
  çağırmıyor — ayrı bir eksik, aşağıda.)
- Kural denetimi ve PDF kapısı sunucuda da çalışır: `core/drc.js` ve
  `core/exportgate.js` saf mantık, DOM'a dokunmuyor. Node içinde doğrudan koşarlar.
  Böylece "kapıdan geçmemiş belge sunucuya yüklenemez" kuralı da konabilir.

---

## Ne YAPMAYIN

- **Uygulamayı React/Vue'ya çevirmeye kalkışmayın.** Çalışan 1.4 MB'lık bir renderer
  var, çerçeve dönüşümü hiçbir kullanıcı sorununu çözmez ve her şeyi riske atar.
- **Veritabanı kurmayın** — Aşama 3'e kadar JSON dosyası yeter. Kapalı ağda bakımı
  olmayan bir bileşen, olan bir bileşenden iyidir.
- **Electron sürümünü hemen emekliye ayırmayın.** Web sürümü gerçek kullanımda
  oturana kadar ikisi paralel gitsin.

---

## Önerilen sıra

| | İş | Süre |
|---|---|---|
| 1 | `server/` statik sunucu + iç ağda tek makinede yayına alma | yarım gün |
| 2 | Gerçek kullanıcılarla deneme, geri bildirim | 1–2 hafta |
| 3 | Ortak kütüphane API'si (`localStorage` → sunucu) | 1–2 gün |
| 4 | HTTPS + Windows kimlik doğrulama | yarım gün (BT ile) |
| 5 | Tek tıkla PDF | 1 gün |
| 6 | Merkezi proje deposu | ayrı proje |

Adım 2'yi atlamayın: gerçek kullanım, hangi adımın gerçekten gerektiğini
tahminden daha iyi söyler.
