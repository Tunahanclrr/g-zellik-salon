# Güzellik Salonu Yönetim Sistemi

Güzellik salonu randevu, müşteri, paket ve ödeme yönetim sistemi. React + Vite + Supabase tabanlı PWA uygulaması.

## Özellikler

- 📅 Randevu yönetimi (liste ve takvim görünümü)
- 👥 Müşteri yönetimi
- 💇 Personel yönetimi
- ✂️ Hizmet yönetimi
- 📦 Paket satışı ve seans takibi
- 💳 Ödeme takibi
- 🔔 Bildirim sistemi (uygulama içi + PWA push)
- 📱 PWA desteği (mobil cihazlara kurulabilir)

## Kurulum

```bash
npm install
npm run dev
```

## Ortam Değişkenleri

`.env` dosyası oluşturun:

```env
VITE_SUPABASE_URL=https://xpbfrlgbxcxqeavadxty.supabase.co
VITE_SUPABASE_ANON_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
VITE_VAPID_PUBLIC_KEY=BHtzz4h4fJEoVtBWjJC66iiFPWJO_Jo6MpVOytG4C__eqiKoCGMeAANpO8ZIQ1hvDaVlMkjvoxhZduGO8-Ok4Xo
```

## PWA Push Bildirim Sistemi

Uygulama kapalıyken bile push bildirimleri almak için:

### 1. VAPID Anahtarları Oluştur

```bash
npx web-push generate-vapid-keys
```

Çıktıdaki **public key**'i `VITE_VAPID_PUBLIC_KEY` olarak `.env` dosyasına ekleyin.

### 2. Supabase Edge Function Secrets

Supabase Dashboard → Edge Functions → Secrets bölümüne ekleyin:

- `VAPID_PUBLIC_KEY` - Yukarıda oluşturduğunuz public key
- `VAPID_PRIVATE_KEY` - Yukarıda oluşturduğunuz private key
- `VAPID_SUBJECT` - `mailto:admin@example.com` formatında

### 3. Database Migration'ı Çalıştır

Sırasıyla `supabase/migrations/20260818_pwa_push_notifications.sql`,
`supabase/migrations/20260819_appointment_notifications.sql` ve
`supabase/migrations/20260819_complaint_and_complete_push_notifications.sql`
dosyalarını Supabase SQL Editor'da çalıştırın. Bu migration'lar:

- `push_subscriptions` tablosunu oluşturur
- RLS politikalarını ekler
- `notifications` tablosuna INSERT olduğunda edge function'ı çağıran trigger ekler
- Randevu oluşturma, iptal ve tüm güncellemelerde otomatik bildirim oluşturan trigger ekler
- Yeni şikâyet kaydında otomatik bildirim oluşturan trigger ekler

### 4. Edge Function'ı Deploy Et

```bash
supabase functions deploy rapid-function
```

### 5. Vault Anahtarı

Supabase Dashboard → Project Settings → Vault bölümünde `push_function_api_key`
adlı bir secret oluşturun. Değer olarak Project Settings → API Keys içindeki
**Secret key** değerini girin. Bu değer yalnızca veritabanı tetikleyicisinin
`rapid-function` Edge Function'ını güvenli biçimde çağırması için kullanılır.

### 6. Bildirimleri Aç

Uygulamada **Ayarlar → Bildirimler** bölümünden bildirimleri açın. Tarayıcı izin istediğinde "İzin Ver" deyin.

## Nasıl Çalışır?

1. Kullanıcı **Ayarlar → Bildirimler**'den bildirimleri açar
2. Tarayıcı push subscription oluşturur ve `push_subscriptions` tablosuna kaydedilir
3. Yeni randevu oluşturulduğunda, iptal/güncelleme yapıldığında veya yeni şikâyet kaydı geldiğinde:
   - `reservations` trigger'ı `notifications` tablosuna kayıt ekler
   - `notifications` trigger'ı `rapid-function` edge function'ını çağırır
   - Edge function tüm abonelere push bildirimi gönderir
4. Uygulama kapalı olsa bile tarayıcı bildirimi gösterir
5. Bildirime tıklanınca uygulama açılır ve ilgili randevuya gider

## Teknoloji

- React 19
- Vite 8
- Tailwind CSS 4
- Supabase (Auth, Database, Edge Functions, Realtime)
- TanStack Query
- date-fns
- lucide-react
