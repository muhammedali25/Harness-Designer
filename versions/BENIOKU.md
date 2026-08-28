# versions/

Burada eskiden 25 sürümün tam kaynak kopyası dururdu. Bu işi git etiketleri
zaten yapıyor, o yüzden **22 tanesi kaldırıldı**: her biri için
`vX.Y.Z:app/src` ağacı ile `versions/vX.Y.Z/src` ağacının nesne kimliğine
kadar aynı olduğu tek tek doğrulandı, sonra silindi.

Bir sürümün kaynağını almak için:

```bash
git show v2.16.1:app/src/renderer/app.js     # tek dosya
git checkout v2.16.1 -- app/                 # sürümün tamamı, çalışma ağacına
git worktree add ../hd-2.16.1 v2.16.1        # ayrı klasörde, dokunmadan
```

## Neden üç tanesi hâlâ burada

Bu üçü silinmedi, çünkü etiketlerle **eşleşmiyorlar** — silinseler kaynağın
etiketten ulaşılabilen tek kopyası kaybolurdu:

| Sürüm | Durum |
|---|---|
| `v2.13.0` | **Etiketi yok** ve bu kaynak ağacı hiçbir commit'in `app/` ağacında bulunmuyor. Buradaki kopya tek kopyadır. |
| `v1.1.0` | Etiket var, ama etiketin `app/src` ağacı buradaki kopyadan farklı. |
| `v2.7.0` | Aynı durum. |

Üçünü de kaldırmadan önce ya eksik etiket atanmalı ya da farkın nereden
geldiği anlaşılmalıdır. `v2.13.0` için önce o kaynağı taşıyan bir commit
gerekir; bugün yok.

## Depo boyutu hakkında

Bu silme **klon boyutunu küçültmez.** Kaldırılan dosyalar git geçmişinde
duruyor ve normal bir `git clone` onları indirmeye devam eder; kazanç çalışma
ağacında (37 MB → 3 MB) ve depoda gezinme netliğindedir. Nesneleri paketten
gerçekten çıkarmak, bütün geçmişi yeniden yazmayı (`git filter-repo` + zorla
gönderim) gerektirir; bu ayrı ve geri dönüşü olmayan bir karardır.
