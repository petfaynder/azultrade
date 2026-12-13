# Azul Global Trade (`https://www.azulglobaltrade.com`) — Dokploy VPS Canlı Yayın & Otonom SEO Rehberi

## 1. Altyapı Mimarisi
Ölü Supabase bağımlılığı tamamen kaldırılmış; kendi izole **`pgvector/pgvector:pg16`** veritabanı + Dokploy iç ağındaki paylaşımlı **`botas-litellm:4000`** yapay zeka konseyi ile tek çatı altına alınmıştır.

* **İzole Veritabanı & Vektör Hafıza:** `azultrade_db` içindeki `public` şeması tüm B2B çoklu-silo kataloğunu ve RFQ proforma taleplerini, `azul_seo` şeması ise 768-boyutlu HNSW vektör hafızasını tutar (`botas_ai` ve `amura_seo` veritabanlarına kesinlikle dokunmaz).
* **Kalıcı Medya Diski:** Container güncellemelerinde yüklenen ürün görsellerinin ve PDF katalogların korunması için `azul_uploads -> /app/public/uploads` volume tanımı `docker-compose.dokploy.yml` içine eklenmiştir.

## 2. Dokploy Environment Değişkenleri
```env
POSTGRES_PASSWORD="GUCLU_VERITABANI_SIFRESI"
JWT_SECRET="en-az-32-karakter-rastgele-guclu-jwt-anahtari"
CRON_SECRET="otonom-seo-vardiyasi-icin-gizli-anahtar"
ADMIN_INITIAL_EMAIL="admin@azulglobaltrade.com"
ADMIN_INITIAL_PASSWORD="GUCLU_YONETICI_SIFRESI"

# Paylaşımlı BOTAŞ / Amura LiteLLM İç Ağ Geçidi
LITELLM_BASE_URL="http://botas-litellm:4000"
LITELLM_API_KEY="sk-azul-virtual-key"

# Opsiyonel (Panelden /admin/seo-command üzerinden de girilebilir)
GSC_SITE_URL="sc-domain:azulglobaltrade.com"
DATAFORSEO_LOGIN=""
DATAFORSEO_PASSWORD=""
INDEXNOW_KEY="azul7f9e3c2a1b4d8e6f0a5c9b2d4e8f"
```

## 3. İlk Kurulum (Canlıya Alırken 1 Kez)
Container ayağa kalktıktan sonra Dokploy `azul-web` terminalinden:
```bash
pnpm db:push
pnpm db:seed
```
Bu komut 4 izole endüstri silosunu (%70 Tarım Makineleri lokomotif ağırlıklı), B2B örnek makineleri (üretici gizlilik kalkanı açık), ülke koridorlarını (Kenya, Cezayir, Özbekistan) ve yönetici hesabını oluşturur.

## 4. Otonom B2B SEO & 3'lü AI Konsey Cron Vardiyaları (Dokploy Schedules)
1. **Günlük Otonom SEO & 21 Günlük Auto-Rollback Vardiyası (`30 4 * * *`):**
   ```bash
   curl -sS -X POST "https://www.azulglobaltrade.com/api/cron/seo?task=seo_daily" \
     -H "Authorization: Bearer ${CRON_SECRET}"
   ```
2. **Haftalık 3'lü İhracat Strateji Konseyi & Çoklu-Pazar Taraması (`0 5 * * 1,4`):**
   ```bash
   curl -sS -X POST "https://www.azulglobaltrade.com/api/cron/seo?task=seo_weekly" \
     -H "Authorization: Bearer ${CRON_SECRET}"
   ```
