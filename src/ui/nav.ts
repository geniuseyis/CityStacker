import { router } from 'expo-router';

// Uygulama bir bağlantıyla doğrudan alt ekranda açıldıysa dönülecek yer yoktur,
// kapatma düğmesi o zaman ana menüye götürür.
export function leave() {
  if (router.canGoBack()) router.back();
  else router.replace('/');
}
