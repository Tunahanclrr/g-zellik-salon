# Güzellik Salonu Yönetim Sistemi

Güzellik salonu randevu, müşteri, paket ve ödeme yönetim sistemi. React + Vite + Supabase tabanlı PWA uygulaması.

## Özellikler

- 📅 Randevu yönetimi (liste ve takvim görünümü)
- 👥 Müşteri yönetimi
- 💇 Personel yönetimi
- ✂️ Hizmet yönetimi
- 📦 Paket satışı ve seans takibi
- 💳 Ödeme takibi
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
```

## Teknoloji

- React 19
- Vite 8
- Tailwind CSS 4
- Supabase (Auth, Database, Edge Functions, Realtime)
- TanStack Query
- date-fns
- lucide-react
