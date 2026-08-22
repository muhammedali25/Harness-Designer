# Kütüphane Üretim Prompt'u

Bu dosyanın altındaki bloğu **başka bir oturuma** olduğu gibi yapıştırın.
Çıktı olarak `konektor-kutuphanesi.json` alacaksınız; onu bana verin, doğrulayıp
uygulamaya aktaracağım.

---

## Önce iki uyarı

**1. "%1" hedefi tutmuyor.** DigiKey'in "Connectors, Interconnects" kategorisinde
~5,4 milyon kalem var (yalnız dairesel konektörler 3,3 milyon). %1'i 54.000 parça
eder — ne üretilebilir ne de bir kablaj aracında işe yarar; aynı serinin yüzlerce
uzunluk/kaplama varyantından ibaret olur.

Değerli olan parça SAYISI değil **seri/tip KAPSAMI**. Aşağıdaki prompt ~230 kayıt
hedefliyor: askeri kablajda gerçekten karşınıza çıkan serilerin her biri, doğru
tanımıyla. Bu, mevcut kütüphanenin (78 kayıt) yaklaşık 3 katı ve kapsam olarak
"her kategoriden gerçek örnek" demek.

**2. Uydurma riski.** Prompt'u çalıştıran oturum DigiKey'e ve üretici sayfalarına
GERÇEKTEN bakmazsa, makul görünen ama var olmayan parça numaraları üretir. Bu bir
askeri kablaj aracı; uydurma bir parça numarası sipariş edilir. Prompt bu yüzden
her kayda **kaynak URL** yazmayı zorunlu kılıyor ve içe aktarma betiğim
**kaynaksız kaydı reddediyor**.

Prompt'u çalıştıracağınız oturumun **web erişimi açık** olmalı. Yoksa sonuç
kullanılamaz.

---

## PROMPT — buradan aşağısını kopyalayın

Sen bir askeri kablo demeti (harness) tasarım aracı için konektör kütüphanesi
hazırlıyorsun. Çıktın doğrudan üretim yazılımına aktarılacak ve oradan malzeme
listesine, sipariş evrakına ve imalat çizimine geçecek.

### EN ÖNEMLİ KURAL — UYDURMA YOK

Bu araçtan çıkan parça numarası sipariş edilir. Var olmayan bir numara uydurmak,
yanlış parçanın satın alınması demektir.

- **Her kayıt için gerçek bir kaynak sayfası AÇ ve OKU.** DigiKey ürün/kategori
  sayfaları, üretici veri sayfaları (Amphenol, ITT Cannon, Souriau, Glenair,
  TE Connectivity, Deutsch, Molex, JST, Harting, LEMO, Radiall, Positronic).
- **Her kayda `source` alanına gerçekten açtığın sayfanın URL'sini yaz.**
  Kaynağı olmayan kayıt içe aktarılmayacak, boşuna üretme.
- **Emin olmadığın hiçbir alanı doldurma — `null` bırak.** Eksik alan
  kabul edilir; yanlış alan edilmez.
- **Tam parça numarası UYDURMA.** `partPattern` alanına serinin numaralandırma
  DESENİNİ yaz ve değişken kısımları `__` ile göster:
  `"D38999/26W__ __"`, `"MS3106A__-__S"`, `"DT04-__P"`.
  Bilinmiyorsa `null`.
- Bir seriyi hiç doğrulayamıyorsan **o kaydı hiç üretme** ve raporunda "şu
  seriye ulaşamadım" diye yaz. Eksik kütüphane, yanlış kütüphaneden iyidir.

### KAPSAM

**Dahil edilecek kategoriler** (kablaj konektörleri — kabloya bağlanan):
Circular · D-Sub/D-Shaped · Rectangular · Heavy Duty · Coaxial (RF) ·
Terminal Blocks · Terminal Junction Systems · Modular/Ethernet · USB/DVI/HDMI ·
AC Power · Banana and Tip · Barrel · Blade Type Power · Pluggable · Fiber Optic ·
Between Series Adapters

**HARİÇ — bunlar PCB montajdır, kablaja girmez, ÜRETME:**
Backplane · Card Edge · FFC/FPC (Flat Flexible) · Memory · Sockets for
ICs/Transistors · Shunts/Jumpers · Solid State Lighting · Terminal Strips and
Turret Boards · Connector Kits · Keystone

### ÖNCELİK: ASKERİ / HAVACILIK

Askeri kablajda en çok karşılaşılan seriler ÖNCE ve en ayrıntılı gelsin.
Hedef dağılım (yaklaşık, ±%20 serbest):

| Kategori (`category` değeri) | Hedef kayıt |
|---|---|
| `circular-mil` — MIL dairesel (38999 I/II/III/IV, 5015, 26482, 83723, 83733, 8STA, Mighty Mouse, EN2997/EN3645) | **60** |
| `rect-crimp` — Dikdörtgen kıvırmalı (Deutsch DT/DTM/DTP/DRC/HD30, TE, Molex, JST, Positronic) | **30** |
| `dsub` — D-Sub / Micro-D / Nano-D / kombine-D | **25** |
| `rf-coax` — BNC, TNC, SMA, SMB, N, MCX, MMCX, twinax, triax, MIL-DTL-38999 koaksiyel eklentiler | **25** |
| `circular-ind` — M12, M8, 7/8", LEMO/Fischer push-pull | **15** |
| `power` — Powerpole, blade, IEC, barel, ARINC güç | **15** |
| `data` — RJ45 (endüstriyel/askeri), USB, HDMI, ARINC 664 | **15** |
| `heavy-duty` — Harting Han ve muadilleri | **10** |
| `terminal-block` — klemens, baryer şeridi | **10** |
| `junction` — terminal bağlantı sistemleri (MIL-DTL-81714 vb.) | **10** |
| `audio` — XLR, jack, muz fişi, timsah | **8** |
| `fiber` — havacılık fiber optik (MIL-DTL-38999 fiber eklenti, ARINC 801) | **8** |

Toplam ~230.

**Aynı serinin varyantlarını çoğaltma.** D38999 Seri III için fiş + priz + kare
flanş priz + jam-nut priz yeterlidir; 128 kabuk/insert kombinasyonunu yazma.
Ölçüt: *"kullanıcı bu tipi seçebilmeli mi?"* — evetse bir kayıt yeter.

### ÇIKTI BİÇİMİ

Tek bir JSON dosyası: `konektor-kutuphanesi.json`

```json
{
  "schema": "harness-library-import/1",
  "generatedAt": "2026-08-21",
  "entries": [
    {
      "id": "d38999-4-plug",
      "name": "MIL-DTL-38999 Seri IV Fiş",
      "family": "MIL-DTL-38999 IV",
      "category": "circular-mil",
      "manufacturer": "Amphenol / ITT Cannon",
      "partPattern": "D38999/46W__ __",
      "symbol": "circular-plug",
      "faceLayout": "circular",
      "gender": "pin",
      "mountType": "plug",
      "insertFamily": "38999",
      "shell": {
        "present": true,
        "style": "MIL-DTL-38999 Seri IV",
        "material": "Alüminyum",
        "finish": null,
        "keying": null,
        "groundable": true
      },
      "numbering": { "scheme": "alphaMil", "order": "ring-cw" },
      "defaultBoot": "straight",
      "defaultBackshell": "emi-band",
      "commonPinCounts": [3, 6, 8, 10, 13, 19, 26, 37, 55],
      "ehsimStockNo": null,
      "source": "https://www.digikey.com/en/products/... (gerçekten açtığın sayfa)",
      "note": "Breech-lock kilitli. Kaplama ve keying kodu üretici veri sayfasından doğrulanmalıdır."
    }
  ]
}
```

### ALAN KURALLARI — İZİNLİ DEĞERLER

Aşağıdaki listelerin DIŞINDA değer yazma. Uyanı yoksa en yakınını seç ve
`note` alanında belirt.

**`category`** (yalnız bunlar):
`circular-mil` · `circular-ind` · `dsub` · `rect-crimp` · `heavy-duty` ·
`rf-coax` · `power` · `data` · `terminal-block` · `junction` · `audio` · `fiber`

**`symbol`** (yalnız bunlar):
`circular-plug` · `circular-receptacle` · `dsub` · `micro-d` · `nano-d` ·
`mini-circular` · `push-pull` · `rect-housing` · `header` · `rack-panel` ·
`coax` · `bnc` · `sma` · `twinax` · `triax` · `usb-a` · `usb-b` · `usb-mini` ·
`usb-micro` · `usb-c` · `rj45` · `rj11` · `m12` · `terminal-block` ·
`terminal-block-spring` · `terminal-block-plug` · `barrier-strip` · `iec-power` ·
`xlr` · `jack-trs` · `powerpole` · `fuse-holder` · `heavy-duty`

**`faceLayout`** (yalnız bunlar):
`circular` · `ring` · `ring-center` · `dsub` · `dsub3` · `microd` · `nanod` ·
`row` · `grid` · `header` · `rj` · `usb` · `usbb` · `usbc` · `single` · `coax` ·
`rack-panel` · `twinax`

**`gender`**: `pin` (erkek) · `socket` (dişi) · `herm` (hermafrodit)

**`mountType`**: `plug` · `receptacle` · `inline` · `panel`

**`defaultBoot`**: `none` · `straight` · `angle45` · `angle90` · `heatshrink` · `molded`

**`defaultBackshell`**: `none` · `straight` · `angle45` · `angle90` · `emi-band` ·
`emi-shrink` · `strain-relief` · `self-locking`

**`insertFamily`** — YALNIZCA şu dört değerden biri, ve yalnız gerçekten o kavite
düzeni tablosunu kullanıyorsa: `38999` · `dsub` · `microd` · `nanod`.
**Emin değilsen alanı hiç yazma.** MIL-DTL-5015 (MIL-STD-1651) ve MIL-DTL-26482
(MIL-STD-1669) BAŞKA düzen tablolarına dayanır; onlara bu alanı YAZMA.

**`numbering.scheme`**: `numeric` · `alphaMil` · `alphaNum`
**`numbering.order`**: `row` · `ring-cw` · `ring-ccw`

**`ehsimStockNo`**: her zaman `null` (kuruma özgü, kullanıcı sonra girecek)

**`id`**: küçük harf, tire ayraçlı, benzersiz. Ör. `ms3106a-plug`, `han-16e-male`.

**`commonPinCounts`**: serinin gerçekten üretildiği kavite sayıları dizisi.
Bilmiyorsan `null` — boş dizi `[]` YAZMA (o "hiç üretilmiyor" demek olur).

**`shell.present`**: metal kabuklu/ekranlanabilir konektörlerde `true`,
plastik gövdeli (Deutsch DT, Molex, JST) `false`.

### ÇALIŞMA YÖNTEMİ

1. Kategori kategori ilerle. Her kategori için önce DigiKey'in ilgili alt
   kategori sayfasını aç, üretici ve seri adlarını çıkar.
2. Askeri/havacılık serilerini önceliklendir.
3. Her seri için üretici veri sayfasına ya da DigiKey ürün sayfasına bak;
   numaralandırma desenini ve kavite sayılarını oradan al.
4. **Her 25-30 kayıtta bir ara ver ve o ana kadarki JSON'u yaz.** Tek seferde
   230 kayıt üretmeye çalışma; bağlam dolar ve son kayıtlar özensizleşir.
5. Bitince tek dosyada birleştir.

### RAPORUNDA ŞUNLARI VER

- Kategori kategori kaç kayıt ürettin
- **Hangi serilere ulaşamadın ve neden** (bu liste en az kayıtlar kadar değerli)
- Hangi alanları sık sık `null` bırakmak zorunda kaldın
- Kaynak olarak en çok hangi siteleri kullandın

---

## Dosya geldiğinde

Bana `konektor-kutuphanesi.json`'u verin. Şunları yapacağım:

1. **Doğrulama** — `tools/import-library.js` betiği her kaydı denetler:
   kaynaksız kayıt, izinli listede olmayan `symbol`/`faceLayout`/`category`,
   `__` içermeyen şüpheli parça numarası, çakışan `id`, mevcut kayıtla çakışma.
   Reddedilenler ayrı listelenir, sessizce atılmaz.
2. **Birleştirme** — geçenler `data/library.js` BUILTIN listesine eklenir;
   mevcut 78 kayıt korunur.
3. **Test** — `tests/libdata-connectors-test.js` zaten her `symbol` ve
   `faceLayout` değerinin gerçekten var olduğunu, `id`'lerin benzersizliğini ve
   uydurma parça numarası olmadığını bekçiliyor. Kütüphane büyüdükçe bu testler
   de büyüyecek.
