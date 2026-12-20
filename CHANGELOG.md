# Değişiklik Günlüğü

Bu dosya FinTrack deposundaki değişiklikleri tarihe ve özellik/faaliyet başlıklarına göre özetler.

## 2026-12-20

### Performans, Önbellekleme ve Paylaşımlı Redis Desteği

#### Eklendi

- Kullanıcı ve global sürüm anahtarlarına dayalı, bellek/varsayılan, Redis veya devre dışı (`memory`/`redis`/`none`) çalışabilen paylaşımlı önbellek altyapısı (`backend/services/cacheStore.js`).
- İsteğe bağlı Redis arka ucu: `CACHE_BACKEND=redis` ve `REDIS_URL` ile çoklu örnek (multi-instance) kurulumlarda sürümlenmiş API yanıt önbelleği, kategori önbelleği ve `rate-limit-redis` tabanlı paylaşımlı hız sınırı deposu; Redis erişilemezse bellek/devre dışı davranışa zarif geçiş.
- Docker Compose `cache` profili altında isteğe bağlı Redis servisi (`127.0.0.1:6379`, sağlık kontrolü, AOF kalıcılığı).
- NocoDB HTTP istekleri için yapılandırılabilir zaman aşımı (`NOCODB_TIMEOUT_MS`), GET isteklerinde bir kez yeniden deneme, kalıcı bağlantı (keep-alive) ajanları ve isteğe bağlı `NOCODB_RESOLVE_IP` DNS geçersiz kılması.
- Sunucu açılışında NocoDB ısınma sorgusu ve çalışma zamanı önbellek bağlantısı.
- Kurulum sayfasında aylık toplamlar ve ay başlıklarını açıp kapatma (chevron) desteği; varsayılan olarak yalnızca ilk ay açık.
- `YapıKredi` ve `QNB` banka rozet renkleri.
- Yeni testler: önbellek deposu, yanıt önbelleği, NocoDB istemcisi, anomali/zekâ servisleri ve kurulum görünümü.

#### Değişti

- Firebase kimlik belirteci normal API çağrılarında önbellekten kullanılır (`getIdToken(false)`); 401 yanıtında bir kez zorla yenileme (`getIdToken(true)`) ile yeniden denenir.
- Ön yüz API katmanı `cache: 'no-store'` kullanır, aynı anda yapılan GET isteklerini tekilleştirir, 30 saniyelik belirteç başına önbellek tutar ve mutasyonlarda/pencere odağında/sekme değişiminde temizlenir.
- API yanıtları `Cache-Control: private, no-cache` ve `X-Cache: HIT|MISS` başlıklarıyla döner; başarılı her mutasyon (kimlik doğrulamalı kullanıcı veya webhook) ilgili önbellek sürümünü artırır.
- Kategori önbelleği paylaşımlı önbellek deposuna taşındı; kategori değişikliklerinde sürüm artırılarak geçersiz kılınır.
- Dashboard sekmeleri tembel yüklenir; `advisory` yanıtı anomali listesini de içerdiğinden AnomalyAlerts aynı yanıtı yeniden kullanır.
- `intelligenceService` işlemleri tek sorguda çeker; anomali, eksik kayıt ve nakit akışı tahmini aynı veri kümesini paylaşır.
- Sıcak NocoDB sorgularında `fields` projeksiyonu kullanılır; tam veri kümesi gereken yerlerde sayfalı `getAllRecords` tercih edilir.
- Dokümantasyon güncellendi: README, AGENTS, CONFIGURATION, API, DATABASE, INTEGRATIONS, CONTRIBUTING, SECURITY ve CHANGELOG.

#### Düzeltildi

- NocoDB'nin sayfa başına 1.000 satır sınırı nedeniyle `limit: 10000` ile yalnızca ilk 1.000 satırın okunması sorunu (bütçe, tasarruf hedefleri, abonelikler ve nakit akışı tahmini) sayfalı okumaya geçirilerek giderildi.
- Önbelleklerin eski veri göstermesine yol açabilecek tarayıcı HTTP önbelleği ve kimlik doğrulamasız (ör. Telegram webhook) mutasyonlarda geçersiz kılınamama durumları giderildi.
- Anomali/öneri hesaplamasında işlemlerin birden fazla kez çekilmesi ve gereksiz ayarlar sorgusu giderildi.

### Arayüz Yenileme, Finans Asistanı ve Kurulum

#### Eklendi

- Yüzen Finans Asistanı sohbet bileşeni, onay kapısı ve istek yönlendirmesi.
- Sıcak taş/terracotta tasarım sistemi, açık/koyu tema geçişi ve üst çubukta hızlı tema düğmesi.
- Kurulum sihirbazı taslağının oturum boyunca korunması ve 11 başlangıç kategorisi.

#### Düzeltildi

- Kurulum akışında dayanıklılık ve taslak kaydetme ile ilgili sorunlar giderildi.

#### Değişti

- README ve AGENTS güncel mimariye göre yenilendi.

## 2026-12-19

### Kurulum, CSV İçe Aktarma ve Entegrasyonlar

#### Eklendi

- 4 adımlı kurulum sihirbazı ve yeni hesaplar için otomatik 11 başlangıç kategorisi.
- Dayanıklı CSV içe aktarma: ayırıcı/başlık/kodlama algılama, TR/ABD sayı ve tarih biçimleri, eşleme önizlemesi ve satır bazlı hata raporlama.
- İsteğe bağlı bulut yapay zekâsı (OpenAI uyumlu sağlayıcı, onay kapısı, PII redaksiyonu, aylık kullanım sınırı) ve Telegram botu.
- Tüm rota gruplarında `express-rate-limit` ve `TRUST_PROXY` desteği.

#### Değişti

- Proje yapısı ve dokümantasyon yeniden düzenlendi.

## 2026-12-18

### Bağımlılık Güncellemeleri

#### Değişti

- `nodemailer`, `vite` ve küçük yama bağımlılık grubu güncellendi.

## 2026-09-10

### Güvenlik ve Kullanıcı Deneyimi İncelemesi

#### Eklendi

- Kullanıcı gözüyle deneyim iyileştirmeleri (P0–P2).

#### Düzeltildi

- CSV yükleme yolunda yol enjeksiyonu (CodeQL) giderildi.
- IDOR, kaynak sızıntısı, bozuk güncelleme ve filtre enjeksiyonu kapatıldı.

#### Değişti

- `vitest` ve `morgan` bağımlılıkları güncellendi.

## 2026-08-07

### Kod Temizliği ve Bağımlılıklar

#### Düzeltildi

- Ölü ve kullanılmayan kod kaldırıldı.

#### Değişti

- `postcss` bağımlılık güncellemeleri yapıldı.

## 2026-08-06

### CI Bağımlılıkları

#### Değişti

- `actions/setup-node` sürümü güncellendi.

## 2026-06-29

### Bağımlılık Güncellemeleri

#### Değişti

- Küçük yama bağımlılık grubu (15 güncelleme) yükseltildi.

## 2026-06-26

### Kod Temizliği

#### Düzeltildi

- Eski ve kullanılmayan dosyalar kaldırıldı.

## 2026-06-25

### CI ve Bağımlılık Güncellemeleri

#### Değişti

- `actions/checkout`, `vite` ve `nodemailer` güncellendi.

## 2026-06-06

### Güvenlik, Performans ve Erişilebilirlik

#### Düzeltildi

- Abonelik API'sindeki yetkilendirme atlaması (IDOR) giderildi.

#### Değişti

- Kategori araması O(N) listeden O(1) özellik erişimine dönüştürüldü.

#### Eklendi

- Eksik form etiketleri eklendi.

## 2026-06-05

### Bağımlılık Güncellemesi

#### Değişti

- `nodemailer` güncellendi.

## 2026-06-03

### CI, Güvenlik ve Bağımlılıklar

#### Eklendi

- GitHub topluluk sağlık ve güvenlik yapılandırmaları eklendi.

#### Değişti

- GitHub Actions sürümleri (`pnpm/action-setup`, `actions/checkout`, `codeql-action`, `setup-node`) ve bağımlılıklar güncellendi.

## 2026-06-02

### Güvenlik, Performans ve Erişilebilirlik

#### Düzeltildi

- API'deki yetkilendirme atlaması (IDOR) kapatıldı.
- Parola sıfırlama uç noktasına hız sınırı eklendi.

#### Değişti

- NocoDB çağrıları `Promise.all` ile eşzamanlı hale getirildi; sayfalı istekler paralelleştirildi.

#### Eklendi

- Simge düğmelere ARIA etiketleri eklendi; gezinme avatarı ve işlem arama alanı erişilebilirliği iyileştirildi.

## 2026-06-01

### Anomali, Tahmin ve Kod Kalitesi

#### Düzeltildi

- Anomali tespitinde temel dönem ayrımı katı tarih karşılaştırmasıyla düzeltildi.
- Unicode kelime işleme hatası giderildi.

#### Değişti

- CSV içe aktarma NocoDB toplu işlemleriyle hızlandırıldı.
- Nakit akışı tahmini Map ön gruplama ve tarih önbelleğiyle optimize edildi.
- Kod tabanı gözden geçirilip temizlendi; simge düğmelere ARIA etiketleri eklendi.

## 2026-05-10

### Günlükleme ve Geliştirici Araçları

#### Düzeltildi

- Winston başlatılmadan önce günlük dizininin oluşturulması sağlandı.

#### Eklendi

- Yapay zekâ ajanı dokümantasyonu ve kod analiz araçları eklendi.

## 2026-04-24

### Proje Yönetimi

#### Değişti

- Durdurulan görev kaydı kapatıldı.

## 2026-04-13

### Performans ve Güvenlik

#### Değişti

- Bütçe harcama hesaplaması O(B*T) bellek birleştirmesinden O(B+T) yapısına dönüştürüldü.
- Bütçe denetleyicisindeki verimsiz bellek birleştirmesi yeniden düzenlendi.

#### Düzeltildi

- Ön yüz günlükleme uç noktası güvenli hale getirildi.

#### Eklendi

- Ayar ve iletişim kutularındaki simge düğmelere ARIA etiketleri eklendi.

## 2026-04-11

### Güvenlik, Testler ve Kod Sağlığı

#### Düzeltildi

- Profil resmi proxy'sindeki SSRF açığı giderildi.
- Var olmayan işlem ve kayıt erişimlerindeki TypeError ve sahiplik kontrolleri düzeltildi.
- NocoDB sorgularındaki filtre enjeksiyonu riski kapatıldı.

#### Değişti

- Dosya silme işlemi `fs.promises.unlink` ile eşzamansız hale getirildi.
- Toplu ekleme mantığı denetleyiciden ayrıştırıldı; yorumlanmış kod temizlendi.
- Tarih formatlama ve Türkçe karakter büyük/küçük harf hataları düzeltildi.

#### Eklendi

- Kurulum işlemci testleri ve erişilebilirlik etiketleri eklendi.

## 2026-04-09

### Güvenlik, Performans, Testler ve Yeniden Düzenleme

#### Eklendi

- Tarih, kategori, kurulum hesaplayıcı, kimlik doğrulama deposu, hata yakalama, grafikler ve finans composable'ı için kapsamlı testler eklendi.

#### Düzeltildi

- NocoDB null kayıt erişimi, filtre enjeksiyonu ve profil resmi SSRF sorunları giderildi.
- İşlem uç noktalarındaki TypeError ve işlem güvenliği hataları giderildi.
- Tarih yardımcılarındaki ilkel değer hatası düzeltildi.

#### Değişti

- CSV içe aktarma ve işlem güncellemelerinde eşzamanlı dosya işlemleri kaldırıldı.
- NocoDB toplu ekleme, sayfalama ve kategori eşlemesi optimize edildi.
- Ön yüz API servisi parçalara ayrıldı; kırılma noktası mantığı composable'a taşındı; yorumlanmış kod temizlendi.
- Simge düğmelere ARIA etiketleri eklendi.

## 2026-03-21

### Lint, CI, Dokümantasyon ve Anomali Tespiti

#### Eklendi

- Markdown, CSS, JSON ve JavaScript için kapsamlı linting ve CI entegrasyonu.
- Zaman sızıntısı düzeltmesi ve eksik kayıt tespitiyle gelişmiş anomali tespiti.
- Kalite kapısı dokümantasyonu ve otomatik kancalar.

#### Değişti

- pnpm çalışma alanı, ESLint yapılandırması ve GitHub Actions güncellendi; bağımlılıklar senkronize edildi.
- `.firebaserc` sürüm kontrolünden çıkarıldı; yerel Firebase kurulumu dokümante edildi.

#### Düzeltildi

- Harcama analizi hazır tarih aralığı yenileme akışı düzeltildi.
- Çeşitli ön yüz bileşenlerinde biçimlendirme tutarlılığı sağlandı.

## 2026-03-20

### Tarih Aralığı Seçici

#### Düzeltildi

- Tarih Aralığı Seçici'deki tutarsız tarih tipleri ve tüketici çökmeleri giderildi.

## 2026-03-19

### CI, API ve CSV İçe Aktarma

#### Eklendi

- Kurulum planı oluşturma uç noktası.
- CSV şablonu indirme, geliştirilmiş hata yönetimi ve arka uç rota kayıt duman testleri.
- CI için Firebase hizmet hesabı taklidi ve base64 çözümleme desteği.

#### Değişti

- Katkı dokümantasyonu yerel test doğrulamasını zorunlu kılacak şekilde güncellendi.

## 2026-01-30

### Günlükleme, Bağımlılıklar ve Yapı

#### Değişti

- Arka uç ve ön yüzde `console` çağrıları Winston günlükleyiciye taşındı.
- Kalan npm kullanımları pnpm'e geçirildi; proje yapısı okunabilirlik için düzenlendi.

#### Düzeltildi

- Eksik `@primevue/core` bağımlılığı eklendi.

## 2026-01-25

### İlk Herkese Açık Sürüm

#### Eklendi

- FinTrack ilk herkese açık sürümü yayınlandı.

#### Değişti

- CI Node 20.x/22.x sürümlerine yükseltildi; NocoDB tablo kimlikleri ve ESM gereksinimleri düzeltildi.
- Dokümantasyon biçimi düzeltildi.

## Notlar

- Bu değişiklik günlüğü depo geçmişindeki sürümlerden geriye dönük olarak derlenmiştir; yeni değişiklikler en üstteki tarih bölümüne eklenmelidir.
