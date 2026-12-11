# Kütüphaneyi XML ile düzenleme — WIREx 2.21

**Kütüphane → Kütüphane Yöneticisi → XML Dışarı Aktar** yoluyla tüm parça gruplarını veya tek grubu indirin. Yalnız eklenen/güncellenen kayıtları da seçebilirsiniz. Dosyayı UTF-8 olarak düzenleyip **XML İçe Aktar → Önizle** ile açın. Önizleme yeni, güncellenecek, aynı kalan, atlanan ve hatalı kayıtları gösterir; rapor indirilebilir.

Varsayılan **Mevcut kayıtları koru** seçeneği yalnız yeni kimlikleri ekler. **Aynı kimlikteki kayıtları güncelle** seçeneği mevcut kaydın alanlarını dosyadaki alanlarla değiştirir. Tek bir hata/yetki sorunu varsa hiçbir kayıt yazılmaz. Aynı dosyanın tekrar alınması kopya üretmez. Önizleme ile uygulama arasında değişen kayıt için yeniden önizleme gerekir.

## Kapsam ve yetki

| Tür (`kind`) | XML kapsamı | Yerleşik kayıt sayısı |
|---|---|---:|
| `connector` | Konektör gövdeleri ve aileleri | 657 |
| `terminal` | Kablo terminalleri | 17 |
| `cable` | Konektörsüz kablo ve kablo şablonları | 73 |
| `contact` | Kontak boyutu referansları ve kullanıcı parçaları | 8 |
| `backshell` | Backshell / buşon parçaları | 13 |
| **Toplam** | | **768** |

Insert düzenleri, tel şartnameleri ve kıvırma değerleri ayrı mühendislik tablolarıdır; bu aktarım kapsamına girmez. Yerleşik sekiz kontak boyutu referansı dışarı alınabilir, aynı haliyle geri okunabilir, XML ile değiştirilemez. Kullanıcı kontak parçaları bu referans tablolarını değiştirmez.

Sunucu kullanılıyorsa aktarım ortak kütüphaneye gider. Kullanıcı yeni kayıt ekler ve kendi doğrulanmamış kaydını günceller. Yerleşik kayıtları, başkasının veya doğrulanmış kayıtları güncellemek yönetici yetkisi gerektirir. Stok numarasının mevcut yazma yetkisi ayrıca kontrol edilir. İçe alınan değişiklikler yönetici tarafından doğrulanana kadar **DOĞRULANMAMIŞ** işaretlidir; işaret konektör, terminal ve kablo BOM/CSV satırlarına taşınır. Bir XML dosyası kendisini doğrulanmış ilan edemez.

Sunucusuz kullanımda kayıtlar kullanılan tarayıcının/Electron'un yerel deposunda kalır. XML dosyası bu kütüphaneyi başka bilgisayara taşımak için kullanılabilir. Aktarım mevcut çizimleri otomatik değiştirmez; güncellenen parça sonraki seçim/eklemelerde kullanılır.

## Dosya biçimi

Bu **WIREx XML v1** biçimidir. Farklı üreticilerin veya başka CAD programlarının XML şemaları doğrudan eşdeğer sayılmaz; aşağıdaki yapıya dönüştürülmelidir. Kayıtların silinmesi XML'de bulunmamalarından çıkarılmaz.

```xml
<?xml version="1.0" encoding="UTF-8"?>
<wirex-library version="1">
  <record kind="cable" id="kurum-flat16">
    <field name="name">Kurum 16 damarlı şerit kablo şablonu</field>
    <field name="category">flat</field>
    <field name="schemaType">ribbon</field>
    <field name="conductorCount" type="number">16</field>
    <field name="template" type="boolean">true</field>
    <field name="awg" type="null"/>
    <field name="ehsimStockNo">00016</field>
    <field name="note">Biçim örneği; üretici parça numarası ve teknik özellikler henüz belirlenmedi.</field>
  </record>
</wirex-library>
```

- `id` kalıcı ve tüm türler arasında benzersizdir. Yeni parça için yeni kimlik; güncelleme için aynı kimlik kullanılır. Harf/rakamla başlar; harf, rakam, `.`, `_`, `-` kullanılabilir. En fazla 180 karakter; `aktar` ayrılmıştır.
- `name` zorunludur. Güncelleme tam kayıt değişimidir: saklamak istediğiniz alanları dosyada bırakın. Eksik stok alanı boş stok anlamına gelir.
- `type` belirtilmezse metindir. Desteklenen türler `string`, `number`, `boolean`, `null`, `object`, `array`.
- Stok numarası, P/N ve AWG gibi kodlar metindir; `00016` baştaki sıfırlarını korur. Ölçüler gerçek sayıdır, ondalık ayıracı noktadır. Bilinmeyen değer için `null` kullanın; sıfır ölçü anlamına gelmez.
- Nesneler iç içe `field`, diziler `item` kullanır. Örneğin `shell` bir nesne; `commonPinCounts` bir sayı dizisidir. En güvenli başlangıç, uygulamadan benzer bir kayıt dışarı almaktır.
- Konektörde `fixedPinCount`/`commonPinCounts`, kabloda `conductorCount` 1–256 arasında tam sayı olmalıdır. Verilmişse `conductors` listesinin uzunluğu damar sayısına uymalı; `num` değerleri benzersiz olmalıdır. Damar rengi `{base, stripe}`, büküm grupları `pairs` ile taşınır.
- `source` varsa üreticinin `https://...` belge adresini girin. Metinde `&` için `&amp;`, `<` için `&lt;` kullanın. Yorumlar kabul edilir; DTD, dış varlıklar, ad alanları, CDATA ve çalıştırılabilir yönergeler desteklenmez.
- `catalogVerification` kaynak kaydın doğrulama işaretidir ve `verified` ya da `unverified` değerini alır. Alan bazlı kanıt için `checkedFields`, `source` ve varsa `sourceCheckedAt` taşınır. İçe alınan kaydın canlı onay durumu uygulamanın yetki kurallarına bağlıdır.
- `backshell` grubunda çizim tipi olarak `backshell:<tip>`, `boot:<tip>` ve `cover` kullanılabilir. `shellSizes` listesi veya `shellSize` alanı verilen aksesuar, gövde boyutu bilinen bir konektörde bu ölçülere göre denetlenir.
- Üst sınır **16 MB / 10.000 kayıt**. Dosya bozuksa, tür/değer geçersizse veya depolama kotası doluysa mevcut kayıtlar korunur. Yerel kayıt yazılamadığında hazırlanan kayıt taslak XML olarak indirilebilir.

## Eklenen üretici kayıtları

Bu sürümde **123** kaynaklı varyant eklendi. Kütle, bilinmeyen kontak veya uygulamaya göre değişen değerler tahmin edilmedi. Gövdeler kontaklar ve kart karşılıklarıyla birlikte satılan hazır kablaj sayılmaz.

| Aile | Eklenen gövdeler | Kaynak |
|---|---|---|
| JST PH, 2,0 mm | PHR-2…16 | [JST PH](https://www.jst-mfg.com/product/pdf/eng/ePH.pdf) |
| JST XH, 2,5 mm | XHP-1…16 ve XHP-20 | [JST XH](https://www.jst-mfg.com/product/pdf/eng/eXH.pdf) |
| JST ZH, 1,5 mm | ZHR-2…13 | [JST ZH](https://www.jst-mfg.com/product/pdf/eng/eZH.pdf) |
| JST GH, 1,25 mm | 2…15 pin standart; 2/4/5 pin anahtarlı varyantlar | [JST GH](https://www.jst-mfg.com/product/pdf/eng/eGH.pdf) |
| JST VH, 3,96 mm | N serisi 2…11; tabloda bulunan M ve retainer varyantları | [JST VH](https://www.jst-mfg.com/product/pdf/eng/eVH.pdf) |
| JST PA, 2,0 mm | PAP-02…16V-S | [JST PA](https://www.jst-mfg.com/product/pdf/eng/ePA-F.pdf) |
| 3M 3365 | 6/8/9/10/12/14/15/16/20/24/25/26/30/34/36/37/40/44/50/60/64 damar | [3M TS-0080](https://multimedia.3m.com/mws/media/22052O/3m-round-conductor-flat-cable-050in-3365-series-ts0080.pdf) |

JST toplamı 102 gövde; 3M toplamı 21 kablo. 3M kayıtları 28 AWG, 1,27 mm adım, standart gri PVC ve ilk damardaki kırmızı kenar işaretini taşır. Ülkeye/sertifikaya göre gerilim ve siparişe göre rulo/renk seçenekleri değiştiği için bunlara tek bir değer uydurulmadı. Kaynak kontrol tarihi: 9 Eylül 2026.
