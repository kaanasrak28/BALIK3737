import type { FirebaseOptions } from 'firebase/app';

// Firebase konsolu > Proje ayarları > "Uygulamalarınız" > Web uygulaması bölümündeki
// firebaseConfig değerleri buraya yazılır. Bu değerler gizli değildir: verileri
// kullanıcı girişi ve firestore.rules dosyasındaki kurallar korur.
//
// null kaldığı sürece uygulama "yerel modda" çalışır: veriler yalnızca o telefonda tutulur,
// diğer telefonlarla eşitlenmez.
export const firebaseConfig: FirebaseOptions | null = {
  apiKey: 'AIzaSyCBIlQ-vABKjYAps_cnYggcMNpf61vr5DU',
  authDomain: 'balikcim-f8b8a.firebaseapp.com',
  projectId: 'balikcim-f8b8a',
  storageBucket: 'balikcim-f8b8a.firebasestorage.app',
  messagingSenderId: '663295064077',
  appId: '1:663295064077:web:5cbcd05efc28026c397d44',
};
