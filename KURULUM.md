# Balıkçı Defteri – Kurulum

Uygulama ücretsizdir. Play Store gerekmez, Claude hesabı gerekmez.

## 1. Telefona yükleme (herkes için)

1. Uygulamanın linkini telefonda **Chrome** ile açın.
2. Sağ üstteki **⋮** menüsünden **Ana ekrana ekle** ya da **Uygulamayı yükle**'ye basın.
   Uygulamanın içinde de *Ayarlar → Telefona yükle* düğmesi vardır.
3. Ana ekranda balık simgesi çıkar; normal bir uygulama gibi açılır.
   Yeni özellik eklendiğinde telefon güncellemeyi kendiliğinden alır.

iPhone'da: Safari ile açın → alttaki **Paylaş** → **Ana Ekrana Ekle**.

## 2. Eşitleme: abilerin girdiği kayıt babanın telefonunda görünsün (bir kez, ~10 dakika)

Firebase'in (Google) ücretsiz paketi kullanılır, kredi kartı istemez.

1. Bilgisayardan https://console.firebase.google.com adresine Google hesabınızla girin.
2. **Proje ekle / Create project** → ad: `balikci-defteri` → Google Analytics'i kapatın → **Oluştur**.
3. Sol menü **Build (Derleme) → Authentication → Başlayın (Get started)**
   → **Sign-in method** sekmesi → **E-posta/Şifre (Email/Password)** → Etkinleştir → Kaydet.
4. Aynı yerde **Users (Kullanıcılar)** sekmesi → **Kullanıcı ekle (Add user)**:
   tam olarak şu 3 e-postayla hesap açın: `kaan@balikci.com`, `burak@balikci.com`, `ugur@balikci.com`.
   Şifreyi (en az 6 karakter) her kişiye ayrı verin. Uygulamada kişi kendi adına dokunup yalnızca şifresini yazar.
5. Sol menü **Build → Firestore Database → Veritabanı oluştur (Create database)**
   → konum: **eur3 (Avrupa)** → **Üretim modu (production mode)** → Oluştur.
6. Firestore'da **Kurallar (Rules)** sekmesine, bu projedeki `firestore.rules` dosyasının içeriğini yapıştırın.
   → **Yayınla (Publish)**. (Dosyada bu 3 e-posta zaten yazılı.)
7. Sol üstte dişli → **Proje ayarları** → aşağıda **Uygulamalarınız** → **</>** (Web) simgesi
   → takma ad: `balikci` → **Uygulamayı kaydet**.
   Ekranda çıkan `firebaseConfig = { apiKey: ..., projectId: ... }` bilgilerini Claude'a gönderin.
   (Bu bilgiler gizli değildir; verileri 6. adımdaki kurallar korur.)

Claude bu bilgileri uygulamaya ekleyip yeniden yayınlayınca herkes kendi e-postasıyla giriş yapar
ve kayıtlar tüm telefonlarda anında görünür. İnternet yokken girilenler telefonda bekler,
bağlantı gelince gönderilir.

Ücretsiz paket sınırları (günde 50.000 okuma, 20.000 yazma) bir aile işletmesi için fazlasıyla yeterlidir.

## Uygulamada neler var?

- **Deniz:** İnebolu, Sinop, Samsun, Ereğli, İstanbul Boğazı, Gürpınar, Gölcük için 4 günlük rüzgâr ve dalga;
  her gün için “tekneler çıkar mı” (Uygun / Dikkat / Kötü), uygun saatler, sis uyarısı, deniz suyu sıcaklığı,
  ay durumu (dolunay/karanlık gece) ve av sezonu sayacı. 30 dakikada bir kendiliğinden yenilenir.
- **Tekneler:** her bölge için tek dokunuşla MarineTraffic haritası ve sadece balıkçı teknelerini gösterme ipucu.
- **Dükkan:** günlük satış (nakit / kart / havale / veresiye), masraflar, depo stoku (hal alımı, dükkana sevk,
  fire, sayım), personel maaş/avans takibi, aylık kâr özeti, son 14 gün grafiği, kimin ne girdiği.
- **Ayarlar:** dükkan, depo, ürün, masraf kategorisi düzenleme; liman ekleme; Excel'e aktarma ve yedek.
