# Balıkçı Defteri

Balıkçı dükkanları için telefona yüklenen web uygulaması (PWA): deniz hava/dalga tahmini,
MarineTraffic bölge kısayolları, satış–masraf–stok–personel takibi ve aile içi canlı eşitleme (Firebase).

- Kurulum ve kullanım: [KURULUM.md](KURULUM.md)
- Geliştirme: `npm install`, `npm run dev`, `npm run build`
- Yayın: `main` dalına gönderilen her değişiklik GitHub Actions ile GitHub Pages'e yayınlanır.
- Firebase ayarları: `src/firebase-config.ts` (boşsa uygulama yerel modda çalışır), kurallar: `firestore.rules`.
