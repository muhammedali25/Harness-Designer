# Dokümanlar

EHSİM Harness Designer **v2.16.1** için hazırlanmış iki belge.

| Dosya | Ne | Boyut |
|---|---|---|
| `EHSIM-Harness-Designer-Kullanici-El-Kitabi.docx` | Kullanıcı el kitabı — 15 bölüm, 21 ekran görüntüsü, içindekiler | 7,4 MB |
| `EHSIM-Harness-Designer-Sunum.pptx` | Sunum — 72 slayt, 5 GIF + 5 video gömülü | 8,4 MB |
| `medya/` | GIF ve MP4'lerin ayrı kopyaları | ~4,6 MB |

## Görseller nasıl üretildi

Hepsi uygulamanın **çalışan sürümünden** alınmıştır. Yeniden çizilmiş ya da
temsilî tek bir görsel yoktur.

Yöntem: uygulama Electron ile açılır, senaryolar uygulamanın kendi API'siyle
sürülür ve her adımda `webContents.capturePage()` ile gerçek ekran görüntüsü
alınır. 57 kare çekildi; animasyon dizileri ffmpeg ile GIF ve H.264 MP4'e
dönüştürüldü.

Bu yol, önceki denemede tıkanan yerin çözümüdür: HTML panelleri (Malzeme
Listesi, DRC, Kıvırma, Cirris) SVG serileştirilerek yakalanamıyor —
`foreignObject` içeren bir SVG canvas'ı "tainted" yapar ve `toDataURL`
güvenlik hatası verir. `capturePage()` ise gerçek bir ekran görüntüsüdür.

## Animasyonlar

| Dizi | Ne anlatıyor |
|---|---|
| `a1-secim` | Konektöre / kabloya / çoklu tıklamada neyin yandığı, neyin söndüğü |
| `a2-kablo` | Pinden pine kablo çizme, sonra Ctrl+Z ile geri alma |
| `a3-dil` | Arayüz dilinin değişmesi — aynı proje, çevrilmiş arayüz |
| `a4-sayfalar` | On sayfanın turu |
| `a5-pinsayisi` | Pin sayısı kaydın desteklemediği bir sayıya çekilince kütüphane bağının ve parça numarasının düşmesi |

Sunumda hem GIF hem MP4 gömülüdür. GIF slaytta kendiliğinden döner; MP4 aynı
karelerden çıkar, daha keskindir ve oynatma denetimi verir. Sunumu hazırlayan
hangisini isterse onu tutar, öbürünü slayttan siler.

## Belgeler nasıl yeniden üretilir

Üretim betikleri depoda değildir (geçici çalışma klasöründe kaldılar). Belgeyi
güncellemek gerekirse metin ve biçim ayrı dosyalarda tutulmuştu:
`icerik.js` / `sunum-icerik.js` metni, `docxyap.js` / `pptxyap.js` biçimi
taşıyordu; `cekim.js` + `senaryolar.js` + `animasyonlar.js` kareleri çekiyordu.
