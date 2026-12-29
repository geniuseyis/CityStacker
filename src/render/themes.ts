// Gökyüzü temaları. Her tema yükseklikle (alt 0 -> 1) değişen bir gökyüzü taşır.

export type BlockPalette = {
  face: string; // ön yüz üst
  faceLow: string; // ön yüz alt
  side: string; // sağ yan yüz
  slab: string; // döşeme bandı
};

export type SkyTheme = {
  key: string;
  unlockFloors: number;
  // [üst, alt] — yerde ve tepede
  skyLow: [string, string];
  skyHigh: [string, string];
  sun: string | null;
  far: string;
  mid: string;
  near: string;
  nearWindow: string;
  ground: string;
  groundEdge: string;
  glass: [string, string];
  lit: [string, string];
  blocks: BlockPalette[];
  crane: string;
  craneDark: string;
  cable: string;
  stars: boolean;
  accent: string;
};

export const THEMES: SkyTheme[] = [
  {
    // gündüz şantiyesi: beton, tuğla, taş, cam ve sarı vinç
    key: 'day',
    unlockFloors: 0,
    skyLow: ['#2F80CF', '#D6EBFA'],
    skyHigh: ['#174F93', '#7DB7E8'],
    sun: '#FFF7DE',
    far: '#BACFDF',
    mid: '#94AEC4',
    near: '#6E8AA3',
    nearWindow: '#E6F2FB',
    ground: '#5B6670',
    groundEdge: '#D5DBE0',
    glass: ['#4F7FA6', '#A3C9E2'],
    lit: ['#FFF4D2', '#FFE2A0'],
    blocks: [
      { face: '#F5F3EF', faceLow: '#DFDBD4', side: '#B8B3AA', slab: '#FFFFFF' },
      { face: '#C96B4B', faceLow: '#AD543A', side: '#84402C', slab: '#EBDCD0' },
      { face: '#E8D0A7', faceLow: '#D4B889', side: '#A98D62', slab: '#F8EDD7' },
      { face: '#8DB3CC', faceLow: '#6A94B0', side: '#4B7089', slab: '#DDEAF3' },
    ],
    crane: '#FFC20E',
    craneDark: '#C58C00',
    cable: '#37414A',
    stars: false,
    accent: '#0071E3',
  },
  {
    key: 'dawn',
    unlockFloors: 15,
    skyLow: ['#5C9FD6', '#FBE6D2'],
    skyHigh: ['#2A69AE', '#9CC8EC'],
    sun: '#FFF4E2',
    far: '#C3D2DE',
    mid: '#9DB3C5',
    near: '#768FA5',
    nearWindow: '#FFF1C9',
    ground: '#4F5B66',
    groundEdge: '#FFD37A',
    glass: ['#5D86AB', '#A5C6DE'],
    lit: ['#FFF6DA', '#FFE09A'],
    blocks: [
      { face: '#FFFFFF', faceLow: '#E8ECEF', side: '#C3CBD2', slab: '#FFFFFF' },
      { face: '#F2C6A9', faceLow: '#E2AC8C', side: '#C28C6C', slab: '#FFE3D1' },
      { face: '#D5E2EC', faceLow: '#B9CBDA', side: '#93A9BC', slab: '#F4F8FB' },
      { face: '#F4DE9A', faceLow: '#E3C877', side: '#C2A658', slab: '#FFF2C8' },
    ],
    crane: '#F26A2E',
    craneDark: '#B94C1B',
    cable: '#37414A',
    stars: false,
    accent: '#C2470C',
  },
  {
    key: 'dusk',
    unlockFloors: 30,
    skyLow: ['#33698F', '#FFC187'],
    skyHigh: ['#0D2438', '#447A9E'],
    sun: '#FFE3B5',
    far: '#A08F85',
    mid: '#6E6B6B',
    near: '#434A50',
    nearWindow: '#FFD596',
    ground: '#2B3238',
    groundEdge: '#FF9F4A',
    glass: ['#38505F', '#6C8898'],
    lit: ['#FFE2B3', '#FFB870'],
    blocks: [
      { face: '#EFE9DF', faceLow: '#D8CFC1', side: '#B0A595', slab: '#FFFFFF' },
      { face: '#D9774F', faceLow: '#BD5F3A', side: '#934628', slab: '#F6C9AE' },
      { face: '#C9B18A', faceLow: '#B0966C', side: '#86704D', slab: '#EADCC2' },
      { face: '#7FA0B3', faceLow: '#5F8296', side: '#436273', slab: '#CADBE4' },
    ],
    crane: '#FFB01F',
    craneDark: '#BD7C07',
    cable: '#232A30',
    stars: true,
    accent: '#B84A0B',
  },
  {
    key: 'night',
    unlockFloors: 50,
    skyLow: ['#071623', '#21415A'],
    skyHigh: ['#02060A', '#0B1D2C'],
    sun: null,
    far: '#1C3344',
    mid: '#132532',
    near: '#0B1820',
    nearWindow: '#FFD27D',
    ground: '#060C11',
    groundEdge: '#3E8EDE',
    glass: ['#0E1F2C', '#1C384C'],
    lit: ['#FFE6A8', '#FFC15E'],
    blocks: [
      { face: '#46606F', faceLow: '#344A57', side: '#22333D', slab: '#6B8896' },
      { face: '#70503F', faceLow: '#573C2E', side: '#3A271D', slab: '#94705B' },
      { face: '#2F5668', faceLow: '#244453', side: '#182F3A', slab: '#4C7A8F' },
      { face: '#5F5546', faceLow: '#494135', side: '#322C23', slab: '#837660' },
    ],
    crane: '#FFC20E',
    craneDark: '#A87700',
    cable: '#6B7F8C',
    stars: true,
    accent: '#0071E3',
  },
];

export function getTheme(key: string): SkyTheme {
  return THEMES.find((t) => t.key === key) ?? THEMES[0];
}

export function isUnlocked(t: SkyTheme, bestFloors: number) {
  return bestFloors >= t.unlockFloors;
}
