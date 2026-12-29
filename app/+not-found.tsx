import { Redirect } from 'expo-router';

// tanınmayan bir bağlantı hata ekranı yerine ana menüyü açar
export default function NotFound() {
  return <Redirect href="/" />;
}
