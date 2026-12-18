import type { FirebaseOptions } from 'firebase/app';

// Firebase konsolu > Proje ayarları > "Uygulamalarınız" > Web uygulaması bölümündeki
// firebaseConfig değerleri buraya yazılır. Bu değerler gizli değildir: verileri
// kullanıcı girişi ve firestore.rules dosyasındaki kurallar korur.
//
// null kaldığı sürece uygulama "yerel modda" çalışır: veriler yalnızca o telefonda tutulur,
// diğer telefonlarla eşitlenmez.
export const firebaseConfig: FirebaseOptions | null = null;
