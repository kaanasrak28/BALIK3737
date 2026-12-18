// Dükkan kamerası için bağlantı. "tuya" yazılıysa telefondaki Tuya Smart uygulaması açılır
// (Android: com.tuya.smart; yüklü değilse Play Store sayfası açılır. iPhone: tuyasmart://).
// Belirli bir kameranın görüntüsüne doğrudan gidilemez; uygulama açılır, kamera oradan seçilir.
export const TUYA = 'tuya';

export function camHref(cam: string) {
  if (cam !== TUYA) return cam;
  const ua = navigator.userAgent;
  if (/android/i.test(ua))
    return `intent://#Intent;package=com.tuya.smart;S.browser_fallback_url=${encodeURIComponent('https://play.google.com/store/apps/details?id=com.tuya.smart')};end`;
  if (/iphone|ipad|ipod/i.test(ua)) return 'tuyasmart://';
  return 'https://apps.apple.com/app/id1034649547';
}
