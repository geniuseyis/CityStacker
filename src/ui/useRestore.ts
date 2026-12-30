import { Alert } from 'react-native';
import { useT } from '@/i18n';
import { restorePurchases } from '@/services/purchases';

// "Satın alımları geri yükle": mağaza, Pro ve ayarlarda aynı
export function useRestore() {
  const t = useT();
  return async () => {
    const r = await restorePurchases();
    Alert.alert(t('restore'), r.ok ? (r.restored ? t('thanks') : t('restoredNone')) : t('purchaseUnavailable'));
  };
}
