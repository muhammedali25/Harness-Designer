# Değişiklik Günlüğü

Bu dosya `HARNESS/app` altındaki **Harness Designer** uygulamasının sürüm geçmişini tutar.
Her sürümün tam kaynak kopyası `HARNESS/versions/vX.Y.Z/` altında saklanır.

---

## [1.1.0] - 2026-08-18 — Faz 0: Versiyonlama altyapısı

### Eklendi
- `HARNESS/versions/` arşiv klasörü; v1.1.0 kaynağının tam kopyası alındı.
- Git deposu başlatıldı, taban (baseline) commit'i atıldı.
- `src/renderer/core/version.js` — sürüm numarası için tek kaynak. Arayüz rozeti
  ve PDF çıktısı artık bu dosyadan okur.
- Bu değişiklik günlüğü.

### Düzeltildi
- `package.json` sürümü `1.0.0` iken arayüzde `v1.1` yazıyordu; ikisi de `1.1.0`
  değerine hizalandı.

### Not
Bu sürüm işlevsel olarak v1.1 ile aynıdır; yalnızca sürüm yönetimi altyapısı kurulmuştur.
Asıl geliştirme Faz 1 (v2.0.0) ile başlar.
