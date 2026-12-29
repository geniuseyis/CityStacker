import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';

const PREFIX = 'citystacker-';

// Eski kartlar önbellekte birikmesin. Paylaşılan uygulama dosyayı hâlâ okuyor
// olabileceği için hemen değil, bir sonraki paylaşımda silinir.
function clearOld() {
  try {
    for (const f of Paths.cache.list()) if (f instanceof File && f.name.startsWith(PREFIX)) f.delete();
  } catch {
    /* yok say */
  }
}

// Kartı önbellek klasörüne yazar ve sistemin paylaşım menüsünü açar.
export async function shareImage(bytes: Uint8Array, title: string): Promise<boolean> {
  if (!(await Sharing.isAvailableAsync())) return false;
  clearOld();
  const file = new File(Paths.cache, `${PREFIX}${Date.now()}.png`);
  try {
    file.create();
    await file.write(bytes);
    await Sharing.shareAsync(file.uri, { mimeType: 'image/png', dialogTitle: title, UTI: 'public.png' });
    return true;
  } catch {
    return false;
  }
}
