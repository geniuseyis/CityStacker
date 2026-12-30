<div align="center">

<img src="docs/screenshots/app-icon.png" width="84" alt="CityStacker uygulama ikonu">

# CityStacker

**Doğru anda bırak, kuleni yükselt.**

<br>

<img src="docs/screenshots/hero.jpg" alt="CityStacker: Doğru anda bırak, kuleni yükselt" width="100%">

<br>
<br>

Vinçte sallanan katı doğru anda bırakıp kuleni yükselttiğin, gerçek fizikle çalışan,<br>
iPhone için bir kule oyunu.

<br>


**[Ekranlar](#ekranlar)** &nbsp;·&nbsp; **[Fizik](#fizik)** &nbsp;·&nbsp; **[Mimari](#mimari)** &nbsp;·&nbsp; **[Gizlilik](#güvenlik-ve-gizlilik)** &nbsp;·&nbsp; **[Yol haritası](#yol-haritası)**

</div>

<br>

<table>
  <tr>
    <td width="50%" valign="top">
      <h4>🏗️&nbsp; Gerçek fizik</h4>
      Sarkaç, momentum ve esneyen bir kule. Her kat alttakine oturur, kenarı aşarsa devrilir.
    </td>
    <td width="50%" valign="top">
      <h4>🌦️&nbsp; Her oyun başka bir gökyüzü</h4>
      Rüzgâr, fırtına ve sis fiziği etkiler; zorlaştıkça puan çarpanı artar.
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <h4>👻&nbsp; Rekorunla yarış</h4>
      Hayalet modunda en iyi oyunun aynı anda yanında yeniden oynanır. Günün Kulesi herkes için aynı.
    </td>
    <td width="50%" valign="top">
      <h4>🔒&nbsp; Cihazında, şifreli</h4>
      Hesap ya da sunucu yok. Kayıtlar AES-256 ile şifreli, anahtar Keychain / Keystore'da.
    </td>
  </tr>
</table>

<br>

## Ekranlar

<table>
  <tr>
    <td width="25%"><img src="docs/screenshots/01-birak.jpg" width="100%" alt="Doğru anda bırak, kuleni yükselt"></td>
    <td width="25%"><img src="docs/screenshots/02-kombo.jpg" width="100%" alt="Tam ortala, kombo yap"></td>
    <td width="25%"><img src="docs/screenshots/03-devrilen-kat.jpg" width="100%" alt="Kenarı aşan kat devrilir"></td>
    <td width="25%"><img src="docs/screenshots/04-firtina.jpg" width="100%" alt="Fırtınada kur, çok puan al"></td>
  </tr>
  <tr>
    <td width="25%"><img src="docs/screenshots/05-gokyuzu.jpg" width="100%" alt="Yükseldikçe yeni gökyüzü aç"></td>
    <td width="25%"><img src="docs/screenshots/06-kat-stilleri.jpg" width="100%" alt="Kuleni kendine göre giydir"></td>
    <td width="25%"><img src="docs/screenshots/07-rekor.jpg" width="100%" alt="Kendi rekorunla yarış"></td>
    <td width="25%"><img src="docs/screenshots/08-gorevler.jpg" width="100%" alt="Her gün yeni görevler"></td>
  </tr>
</table>

<p align="center"><sub>Telefon ekranları, uygulamanın Android emülatöründen alınmış gerçek görüntüleridir.</sub></p>

<details>
<summary><b>Tüm özellikler</b></summary>
<br>

| Alan | Özellikler |
| :-- | :-- |
| **Oynanış** | Gerçek sarkaç · bırakınca korunan momentum · kenarı aşan katın devrilmesi · esneyen kule · mükemmel / iyi / normal isabet ve kombo · nişan yardımı |
| **Modlar** | Sonsuz (kolay / normal / zor) · Günün Kulesi (herkes için aynı seed ve hava) · Hayalet (rekor koşusuyla yarış) |
| **Hava** | Açık · Rüzgârlı ×1,2 · Fırtına ×1,5 (esinti, yağmur, şimşek) · Sisli ×1,15 |
| **Haklar** | 3 kalple başlanır; bitince jetonla devam (1, 2, 3… jeton, oyun başına en fazla 5) · yanlışlıkla basmaya karşı korumalı |
| **Ana menü** | Seçilen oyun türü sahnede canlı görünür: günün gerçek havası, rekor kulenin saydam hayaleti · sahneye dokununca vinç katı bırakır |
| **Günlük** | 7 günlük sokak: her gün bir kat daha yüksek bir bina, 2 → 12 jeton · her gün 3 görev, dokununca uygun oyun açılır |
| **Mağaza** | 7 kat stili · 5 vinç rengi, almadan önce kulende denenir, alınca vinç katı yere bırakır · başlangıç paketi · dört jeton paketi · fiyatlar App Store'dan yerel para biriminde |
| **CityStacker Pro** | Aylık, yıllık ya da ömür boyu · her oyunda 1 ücretsiz hak · her hafta 10 jeton · tüm gökyüzleri ve altın kat stili |
| **Paylaşım** | Oyun sonunda 1080 × 1920 kule kartı, cihazda çizilir |
| **Ayarlar** | Zorluk, nişan yardımı ve gökyüzü, oyunun kendi sabitleriyle sallanan küçük bir vinçte anında görünür |
| **Görünüm** | 4 gökyüzü teması (kat rekoruyla açılır) · yükseldikçe değişen gökyüzü · parallax şehir · parçacıklar · yıkılma animasyonu |
| **Erişilebilirlik** | Hareketi azalt · ekran okuyucu etiketleri · Dynamic Type · Türkçe ve İngilizce |

</details>

<br>

## Fizik

Oyun mantığı `src/engine` altında, React'ten ve çizimden tamamen bağımsız, saf TypeScript.

| Kural | Nasıl |
| :-- | :-- |
| **Sarkaç** | θ'' = (−g · sin θ + a<sub>rüzgâr</sub> · cos θ) / L. Vinç katı hep kulenin hemen üstüne indirir; ilk katlarda ip uzun, salınım yavaş. |
| **Bırakış** | Kat ip ucunun hızıyla ayrılır, yerçekimi ve yan rüzgârla parabol çizer. |
| **Devrilme** | Kat alttakinin üstüne düz oturur. Merkezi alttaki katın kenarını aşarsa kenardan devrilir ve tepeden kat koparır: tepe düzse bir, zaten kaçıksa iki kat. |
| **Esneme** | Kule sönümlü bir yay gibi salınır; sehim yükseklikle büyür. Kaçık iniş sallar, tam oturan kat sakinleştirir. |

Fizik 390 × 844'lük sanal bir alanda, 1/120 sn sabit adımla çalışır; renderer bunu cihaza ölçekler, telefon ve tablette oyun aynıdır.

Oyun **deterministiktir**: aynı seed ve aynı bırakma anları her zaman aynı skoru verir. `Math.sin` JavaScript motorları arasında son basamakta farklı sonuç verebildiği için kendi `dsin` fonksiyonu kullanılır. Bu sayede bir oyun kaydı başka bir cihazda ya da sunucuda baştan oynatılıp doğrulanabilir (`verify`); Hayalet modu da aynı mekanizmayla çalışır.

<br>

## Mimari

```mermaid
flowchart LR
    UI["Ekranlar<br/>expo-router"] --> ST["Durum<br/>store · görevler · kozmetik"]
    UI --> RN["Renderer<br/>Skia sahnesi · kat stilleri<br/>paylaşım kartı"]
    RN --> EN["Motor<br/>fizik · hava · replay · hayalet"]
    UI --> SVC["Servisler<br/>MMKV · ses · haptik<br/>satın alma · reklam"]
    ST --> SVC
    ST --> EN
```

| Katman | Sorumluluk |
| :-- | :-- |
| **app/** | Ekranlar: ana menü, oyun, günlük, mağaza, Pro, rekorlar, ayarlar |
| **src/engine** | Sarkaç, düşüş, devrilme, kule esnemesi, hava, puan, replay ve hayalet. Platformdan bağımsız, birim testli |
| **src/render** | Skia sahnesi: her kare tek bir `SkPicture`; kat, silüet ve bulutlar önbellekli. Kat stilleri, önizlemeler, paylaşım kartı |
| **src/state** | Ayarlar ve ilerleme, şema doğrulaması, günlük seri, görevler, kozmetik kataloğu |
| **src/services** | Şifreli depolama, ses ve haptik, satın alma ve reklam arayüzleri, paylaşım |

<details>
<summary><b>Teknoloji yığını</b></summary>
<br>

| Alan | Teknoloji |
| :-- | :-- |
| Uygulama | Expo SDK 58, React Native 0.88 (New Architecture), TypeScript strict |
| Gezinme | expo-router |
| Çizim | @shopify/react-native-skia, react-native-reanimated |
| Depolama | react-native-mmkv (AES-256), expo-secure-store |
| Ses ve his | expo-audio, expo-haptics |
| Paylaşım | Skia offscreen yüzey, expo-file-system, expo-sharing |
| Dil | expo-localization, yerleşik TR / EN sözlükleri |
| Test | Vitest |
| Varlıklar | Ses, müzik ve ikon kodla üretilir (`scripts/`) |
| Satın alma | StoreKit 2, yerel Swift modülü |
| Derleme | EAS Build |

</details>

<details>
<summary><b>Proje yapısı</b></summary>
<br>

```text
.
├── app/                    # ekranlar (expo-router)
├── src/
│   ├── engine/             # fizik, hava, replay, hayalet + testler
│   ├── render/             # Skia sahnesi, kat stilleri, paylaşım kartı
│   ├── state/              # durum, şema, görevler, kozmetik
│   ├── services/           # depolama, ses, satın alma, reklam, paylaşım
│   ├── ui/                 # bileşenler, tasarım tokenları
│   └── i18n/               # Türkçe ve İngilizce
├── modules/city-store/     # StoreKit 2 köprüsü (Swift)
├── scripts/                # ses, müzik ve ikon üreticileri
├── assets/                 # ikon, açılış, ses ve müzik
└── docs/                   # gizlilik politikası, ekran görüntüleri
```

</details>

<br>

## Güvenlik ve gizlilik

- Hesap, sunucu, izleme yok; kişisel veri toplanmaz
- Kayıtlar MMKV'de AES-256 ile şifreli, anahtar Keychain / Keystore'da; keychain'e ulaşılamazsa veriler şifresiz diske değil yalnızca belleğe yazılır
- Diskten okunan her alan tip ve sınır kontrolünden geçer; hayalet kayıtları da doğrulanır (`src/state/schema.ts`)
- Android yedekleme kapalı (`allowBackup: false`), kayıt dosyası cihazdan çekilemez
- Günlük ödülde saat geri alınarak tekrar ödül toplanamaz
- Mikrofon, Face ID, konum ya da arka plan sesi istenmez; şifresiz bağlantıya izin yok
- iOS gizlilik bildirimi (`privacyManifests`) izleme ve veri toplama olmadığını beyan eder
- Satın almalar doğrudan StoreKit 2 ile yapılır (`modules/city-store`); araya sunucu ya da üçüncü taraf girmez, uygulamada gizli anahtar yoktur
- Apple imzası doğrulanamayan işlem hiçbir şey vermez; aynı ödeme iki kez sayılmaz, kayıt diske yazılmadan ödeme kapatılmaz
- Pro her açılışta mağazayla eşitlenir; biten ya da iade edilen alım kendiliğinden düşer
- Mağazada ürün yoksa satın alma ekranları hiç görünmez
- Süresi biten Pro ya da elle değiştirilen kayıt ücretli görünümü açık tutmaz (`src/state/look.ts`)
- Bağımlılıklarda `npm audit` temiz

Gizlilik politikası: [geniuseyis.github.io/citystacker/privacy](https://geniuseyis.github.io/citystacker/privacy/)

<br>

## Test

Motor, kayıt şeması, satın alma, görevler, kozmetik, renk yardımcıları ve dil sözlükleri için birim testleri var. Motorun testleri: sarkaç enerjisi ve periyodu, bırakılan katın momentumu, kusursuz kule, kenardan devrilme, kaçık katların kuleyi yıkmaması, devam hakları, rüzgârın düşen kata etkisi, her hava olayında replay doğrulaması, hayaletin rekoru birebir tekrar etmesi ve bozuk kayıtların reddedilmesi.

<br>

## Yol haritası

- [x] Fizik tabanlı motor ve deterministik replay
- [x] Hava olayları, hayalet modu, Günün Kulesi
- [x] Günlük seri, görevler, kozmetik mağaza, paylaşım kartı
- [x] Hak satın alma, jeton paketleri, CityStacker Pro arayüzü
- [x] Uygulama içi satın alma (StoreKit 2)
- [ ] AdMob (ödüllü + geçiş), UMP onayı ve iOS ATT
- [x] App Store hazırlığı: izinler, gizlilik bildirimi, erişilebilirlik
- [ ] iOS cihaz testi ve mağaza görselleri
- [ ] v1.1: Game Center / Play Games liderlik tabloları (skorlar replay ile doğrulanır)

<br>

## Lisans

Tüm hakları saklıdır. Kod yalnızca incelenmek üzere yayımlanmıştır; izin olmadan kullanılamaz, kopyalanamaz ya da yayımlanamaz. Ayrıntılar: [LICENSE](LICENSE)
