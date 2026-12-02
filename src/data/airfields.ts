import type { MunitionId } from './munitions';

export type AirfieldFaction = 'RU' | 'UA';

export type RussianAircraftId =
  | 'mig31k'
  | 'tu95'
  | 'tu22m3'
  | 'tu160'
  | 'su57-x69'
  | 'orion'
  | 'mi28nm'
  | 'su35-cap'
  | 'mig31bm-cap'
  | 'ka52-hunter'
  | 'su24m'
  | 'mig29ua'
  | 'f16am'
  | 'f16-cap'
  | 'mirage2000-cap'
  | 'mi8-hunter';

export type AircraftId = RussianAircraftId;

export interface RussianAircraftSpec {
  id: RussianAircraftId;
  faction: AirfieldFaction;
  name: string;
  shortName: string;
  role: string;
  roleType: 'strike' | 'interceptor';
  isHelicopter?: boolean;
  canInterceptMissiles?: boolean;
  sortieCost: number;
  missileId: MunitionId;
  missileCount: number;
  patrolDurationSec?: number;
  interceptRangeKm?: number;
  interceptAmmo?: number;
  realSpeedKmh: number;
  simSpeedKmPerSec: number;
  accentColor: string;
  exhaustColor: string;
  summary: string;
}

export interface RussianAirbasePreset {
  id: string;
  faction: AirfieldFaction;
  name: string;
  region: string;
  lat: number;
  lng: number;
  defaultAircraftId: RussianAircraftId;
  availableAircraftIds: RussianAircraftId[];
  summary: string;
}

export const RUSSIAN_AIRCRAFT: RussianAircraftSpec[] = [
  {
    id: 'mig31k',
    faction: 'RU',
    name: 'МиГ-31К',
    shortName: 'МиГ-31К',
    role: 'Носитель гиперзвукового «Кинжала»',
    roleType: 'strike',
    sortieCost: 480,
    missileId: 'kinzhal',
    missileCount: 1,
    realSpeedKmh: 2800,
    simSpeedKmPerSec: 52,
    accentColor: '#EF4444',
    exhaustColor: '#60A5FA',
    summary: 'Перехватчик с 1× гиперзвуковой аэробаллистической ракетой Х-47М2 «Кинжал»',
  },
  {
    id: 'tu95',
    faction: 'RU',
    name: 'Ту-95МС',
    shortName: 'Ту-95МС',
    role: 'Стратегический ракетоносец',
    roleType: 'strike',
    sortieCost: 360,
    missileId: 'kh101',
    missileCount: 4,
    realSpeedKmh: 830,
    simSpeedKmPerSec: 30,
    accentColor: '#A78BFA',
    exhaustColor: '#94A3B8',
    summary: 'Турбовинтовой стратег — несёт залп из 4× крылатых ракет Х-101',
  },
  {
    id: 'tu22m3',
    faction: 'RU',
    name: 'Ту-22М3',
    shortName: 'Ту-22М3',
    role: 'Дальний сверхзвуковой бомбардировщик',
    roleType: 'strike',
    sortieCost: 420,
    missileId: 'kh22',
    missileCount: 2,
    realSpeedKmh: 2000,
    simSpeedKmPerSec: 44,
    accentColor: '#F97316',
    exhaustColor: '#FB923C',
    summary: 'Сверхзвуковой ракетоносец — пуск 2× тяжёлых ракет Х-22/Х-32',
  },
  {
    id: 'tu160',
    faction: 'RU',
    name: 'Ту-160',
    shortName: 'Ту-160',
    role: 'Стратегический ракетоносец',
    roleType: 'strike',
    sortieCost: 460,
    missileId: 'kh101',
    missileCount: 6,
    realSpeedKmh: 2200,
    simSpeedKmPerSec: 46,
    accentColor: '#38BDF8',
    exhaustColor: '#FDE047',
    summary: '«Белый лебедь» — тяжёлый залп из 6× крылатых ракет Х-101',
  },
  {
    id: 'su57-x69',
    faction: 'RU',
    name: 'Су-57 (Х-69)',
    shortName: 'Су-57',
    role: 'Малозаметный истребитель',
    roleType: 'strike',
    sortieCost: 380,
    missileId: 'kh69',
    missileCount: 2,
    realSpeedKmh: 2100,
    simSpeedKmPerSec: 46,
    accentColor: '#C084FC',
    exhaustColor: '#60A5FA',
    summary: 'Стелс-носитель — скрытый пуск 2× малозаметных ракет Х-69',
  },
  {
    id: 'orion',
    faction: 'RU',
    name: 'БПЛА «Орион» (Иноходец)',
    shortName: 'Орион',
    role: 'Ударный БПЛА · носитель «Бандероли»',
    roleType: 'strike',
    sortieCost: 220,
    missileId: 'banderol',
    missileCount: 2,
    realSpeedKmh: 200,
    simSpeedKmPerSec: 12,
    accentColor: '#FB7185',
    exhaustColor: '#94A3B8',
    summary: 'Штатный носитель КР С-8000 «Бандероль» — подлетает на рубеж и запускает 2× ракеты',
  },
  {
    id: 'mi28nm',
    faction: 'RU',
    name: 'Ми-28НМ «Ночной охотник»',
    shortName: 'Ми-28НМ',
    role: 'Ударный вертолёт · «Бандероль»',
    roleType: 'strike',
    isHelicopter: true,
    sortieCost: 250,
    missileId: 'banderol',
    missileCount: 2,
    realSpeedKmh: 300,
    simSpeedKmPerSec: 15,
    accentColor: '#F43F5E',
    exhaustColor: '#94A3B8',
    summary: 'Ударный вертолёт с внешними пилонами для пуска до 2× ракет С-8000 «Бандероль»',
  },
  {
    id: 'su35-cap',
    faction: 'RU',
    name: 'Су-35С ПВО',
    shortName: 'Су-35 ПВО',
    role: 'Перехватчик БПЛА и КР',
    roleType: 'interceptor',
    canInterceptMissiles: true,
    sortieCost: 195,
    missileId: 'r77',
    missileCount: 8,
    patrolDurationSec: 44,
    interceptRangeKm: 205,
    interceptAmmo: 8,
    realSpeedKmh: 2400,
    simSpeedKmPerSec: 54,
    accentColor: '#FB923C',
    exhaustColor: '#60A5FA',
    summary: 'Истребитель ПВО с РЛС «Ирбис-Э» — сбивает БПЛА и крылатые ракеты ракетами Р-77-1',
  },
  {
    id: 'mig31bm-cap',
    faction: 'RU',
    name: 'МиГ-31БМ ПВО',
    shortName: 'МиГ-31БМ',
    role: 'Дальний перехватчик КР и БПЛА',
    roleType: 'interceptor',
    canInterceptMissiles: true,
    sortieCost: 260,
    missileId: 'r77',
    missileCount: 8,
    patrolDurationSec: 46,
    interceptRangeKm: 245,
    interceptAmmo: 8,
    realSpeedKmh: 3000,
    simSpeedKmPerSec: 60,
    accentColor: '#F43F5E',
    exhaustColor: '#60A5FA',
    summary: 'Высотный перехватчик с РЛС «Заслон-М» — перехватывает крылатые ракеты и БПЛА на большой дальности',
  },
  {
    id: 'ka52-hunter',
    faction: 'RU',
    name: 'Ка-52 ПВО',
    shortName: 'Ка-52 ПВО',
    role: 'Вертолёт-охотник за БПЛА',
    roleType: 'interceptor',
    isHelicopter: true,
    canInterceptMissiles: false,
    sortieCost: 90,
    missileId: 'heli-ammo',
    missileCount: 6,
    patrolDurationSec: 48,
    interceptRangeKm: 115,
    interceptAmmo: 6,
    realSpeedKmh: 300,
    simSpeedKmPerSec: 14,
    accentColor: '#F59E0B',
    exhaustColor: '#94A3B8',
    summary: 'Вертолёт-перехватчик БПЛА с пушкой и ПТУР/Игла — сбивает только дроны (не ракеты)',
  },
];

export const UKRAINIAN_AIRCRAFT: RussianAircraftSpec[] = [
  {
    id: 'su24m',
    faction: 'UA',
    name: 'Су-24М (ВСУ)',
    shortName: 'Су-24М',
    role: 'Фронтовой бомбардировщик',
    roleType: 'strike',
    sortieCost: 340,
    missileId: 'storm-shadow',
    missileCount: 2,
    realSpeedKmh: 1650,
    simSpeedKmPerSec: 40,
    accentColor: '#38BDF8',
    exhaustColor: '#FBBF24',
    summary: 'Носитель дальнобойных крылатых ракет Storm Shadow / SCALP (до 2×)',
  },
  {
    id: 'mig29ua',
    faction: 'UA',
    name: 'МиГ-29 (ВСУ)',
    shortName: 'МиГ-29',
    role: 'Тактический истребитель',
    roleType: 'strike',
    sortieCost: 220,
    missileId: 'aasm-hammer',
    missileCount: 2,
    realSpeedKmh: 1900,
    simSpeedKmPerSec: 44,
    accentColor: '#60A5FA',
    exhaustColor: '#38BDF8',
    summary: 'Маневренный носитель управляемых авиабомб AASM Hammer (до 2×)',
  },
  {
    id: 'f16am',
    faction: 'UA',
    name: 'F-16AM Fighting Falcon',
    shortName: 'F-16AM',
    role: 'Многоцелевой истребитель',
    roleType: 'strike',
    sortieCost: 360,
    missileId: 'storm-shadow',
    missileCount: 2,
    realSpeedKmh: 2100,
    simSpeedKmPerSec: 46,
    accentColor: '#FACC15',
    exhaustColor: '#60A5FA',
    summary: 'Западный истребитель ВСУ — пуск крылатых ракет Storm Shadow (до 2×)',
  },
  {
    id: 'f16-cap',
    faction: 'UA',
    name: 'F-16AM ПВО',
    shortName: 'F-16 ПВО',
    role: 'Перехватчик КР и БПЛА',
    roleType: 'interceptor',
    canInterceptMissiles: true,
    sortieCost: 195,
    missileId: 'aim9',
    missileCount: 8,
    patrolDurationSec: 44,
    interceptRangeKm: 205,
    interceptAmmo: 8,
    realSpeedKmh: 2150,
    simSpeedKmPerSec: 54,
    accentColor: '#38BDF8',
    exhaustColor: '#60A5FA',
    summary: 'Истребитель ПВО ВСУ с ракетами AIM-9L / AIM-120 — перехватывает крылатые ракеты и БПЛА',
  },
  {
    id: 'mirage2000-cap',
    faction: 'UA',
    name: 'Mirage 2000-5 ПВО',
    shortName: 'Mirage 2000',
    role: 'Перехватчик крылатых ракет и БПЛА',
    roleType: 'interceptor',
    canInterceptMissiles: true,
    sortieCost: 225,
    missileId: 'meteor',
    missileCount: 8,
    patrolDurationSec: 46,
    interceptRangeKm: 220,
    interceptAmmo: 8,
    realSpeedKmh: 2336,
    simSpeedKmPerSec: 56,
    accentColor: '#60A5FA',
    exhaustColor: '#FACC15',
    summary: 'Французский перехватчик с ракетами Meteor — специализируется на сбитии Х-101, «Калибр» и БПЛА',
  },
  {
    id: 'mi8-hunter',
    faction: 'UA',
    name: 'Ми-8МТВ ПВО',
    shortName: 'Ми-8 ПВО',
    role: 'Вертолёт-охотник за БПЛА',
    roleType: 'interceptor',
    isHelicopter: true,
    canInterceptMissiles: false,
    sortieCost: 85,
    missileId: 'heli-ammo',
    missileCount: 6,
    patrolDurationSec: 48,
    interceptRangeKm: 115,
    interceptAmmo: 6,
    realSpeedKmh: 250,
    simSpeedKmPerSec: 14,
    accentColor: '#22C55E',
    exhaustColor: '#94A3B8',
    summary: 'Вертолёт ПВО с бортовыми пулемётами — патрулирует и сбивает только дроны (не ракеты)',
  },
];

export const ALL_AIRCRAFT: RussianAircraftSpec[] = [...RUSSIAN_AIRCRAFT, ...UKRAINIAN_AIRCRAFT];

export const RUSSIAN_AIRCRAFT_BY_ID: Record<RussianAircraftId, RussianAircraftSpec> =
  ALL_AIRCRAFT.reduce(
    (acc, item) => {
      acc[item.id] = item;
      return acc;
    },
    {} as Record<RussianAircraftId, RussianAircraftSpec>,
  );

export const RUSSIAN_AIRBASE_PRESETS: RussianAirbasePreset[] = [
  {
    id: 'savasleyka',
    faction: 'RU',
    name: 'Саваслейка',
    region: 'Нижегородская обл.',
    lat: 55.435,
    lng: 42.309,
    defaultAircraftId: 'mig31k',
    availableAircraftIds: ['mig31k', 'mig31bm-cap', 'su35-cap'],
    summary: 'База носителей МиГ-31К «Кинжал», перехватчиков МиГ-31БМ и Су-35С',
  },
  {
    id: 'engels',
    faction: 'RU',
    name: 'Энгельс-2',
    region: 'Саратовская обл.',
    lat: 51.482,
    lng: 46.203,
    defaultAircraftId: 'tu95',
    availableAircraftIds: ['tu95', 'tu160', 'su35-cap', 'mig31bm-cap'],
    summary: 'База стратегической авиации Ту-95МС, Ту-160, Су-35С и МиГ-31БМ ПВО',
  },
  {
    id: 'shaykovka',
    faction: 'RU',
    name: 'Шайковка',
    region: 'Калужская обл.',
    lat: 54.226,
    lng: 34.369,
    defaultAircraftId: 'tu22m3',
    availableAircraftIds: ['tu22m3', 'orion', 'mi28nm', 'su35-cap', 'mig31bm-cap', 'ka52-hunter'],
    summary: 'Авиабаза Ту-22М3, БПЛА «Орион», Ми-28НМ («Бандероль»), Су-35С и Ка-52 ПВО',
  },
  {
    id: 'baltimore',
    faction: 'RU',
    name: 'Балтимор (Воронеж)',
    region: 'Воронежская обл.',
    lat: 51.622,
    lng: 39.152,
    defaultAircraftId: 'su35-cap',
    availableAircraftIds: ['orion', 'mi28nm', 'su35-cap', 'mig31bm-cap', 'ka52-hunter'],
    summary: 'Оперативный аэродром БПЛА «Орион», Ми-28НМ («Бандероль»), Су-35С и Ка-52',
  },
  {
    id: 'mozdok',
    faction: 'RU',
    name: 'Моздок',
    region: 'Сев. Осетия',
    lat: 43.791,
    lng: 44.6,
    defaultAircraftId: 'tu22m3',
    availableAircraftIds: ['su57-x69', 'tu22m3', 'mig31k', 'orion', 'mi28nm', 'mig31bm-cap', 'ka52-hunter'],
    summary: 'Южный аэродром Су-57 (Х-69), Ту-22М3, МиГ-31К, БПЛА «Орион», Ми-28НМ и Ка-52 ПВО',
  },
  {
    id: 'olenya',
    faction: 'RU',
    name: 'Оленья',
    region: 'Мурманская обл.',
    lat: 68.151,
    lng: 33.462,
    defaultAircraftId: 'tu160',
    availableAircraftIds: ['tu160', 'tu95', 'tu22m3', 'mig31bm-cap'],
    summary: 'Северная база Ту-160, Ту-95МС, Ту-22М3 и МиГ-31БМ',
  },
  {
    id: 'belbek',
    faction: 'RU',
    name: 'Бельбек (Севастополь)',
    region: 'Крым',
    lat: 44.692,
    lng: 33.575,
    defaultAircraftId: 'su35-cap',
    availableAircraftIds: ['su35-cap', 'mig31bm-cap', 'orion', 'mi28nm', 'ka52-hunter'],
    summary: 'Крымский аэродром Су-35С ПВО, МиГ-31БМ, БПЛА «Орион», Ми-28НМ и Ка-52',
  },
  {
    id: 'dzhankoy',
    faction: 'RU',
    name: 'Джанкой',
    region: 'Крым',
    lat: 45.701,
    lng: 34.419,
    defaultAircraftId: 'mi28nm',
    availableAircraftIds: ['mi28nm', 'orion', 'ka52-hunter', 'su35-cap'],
    summary: 'Передовой аэродром в Крыму: Ми-28НМ, БПЛА «Орион», Ка-52 ПВО и Су-35С',
  },
];

export const UKRAINIAN_AIRBASE_PRESETS: RussianAirbasePreset[] = [
  {
    id: 'starokonstantinov',
    faction: 'UA',
    name: 'Староконстантинов',
    region: 'Хмельницкая обл.',
    lat: 49.748,
    lng: 27.272,
    defaultAircraftId: 'su24m',
    availableAircraftIds: ['su24m', 'f16am', 'f16-cap', 'mirage2000-cap', 'mi8-hunter'],
    summary: 'Ключевая база Су-24М, F-16AM, Mirage 2000-5 ПВО и Ми-8МТВ',
  },
  {
    id: 'mirgorod',
    faction: 'UA',
    name: 'Миргород',
    region: 'Полтавская обл.',
    lat: 49.932,
    lng: 33.638,
    defaultAircraftId: 'mig29ua',
    availableAircraftIds: ['mig29ua', 'su24m', 'f16-cap', 'mirage2000-cap', 'mi8-hunter'],
    summary: 'Оперативный аэродром МиГ-29, Су-24М и перехватчиков КР и БПЛА',
  },
  {
    id: 'ozernoe',
    faction: 'UA',
    name: 'Озёрное',
    region: 'Житомирская обл.',
    lat: 50.158,
    lng: 28.738,
    defaultAircraftId: 'f16am',
    availableAircraftIds: ['f16am', 'mig29ua', 'f16-cap', 'mirage2000-cap', 'mi8-hunter'],
    summary: 'Авиабаза истребителей F-16AM, Mirage 2000-5, МиГ-29 и ПВО',
  },
  {
    id: 'vasylkiv',
    faction: 'UA',
    name: 'Васильков',
    region: 'Киевская обл.',
    lat: 50.233,
    lng: 30.3,
    defaultAircraftId: 'mig29ua',
    availableAircraftIds: ['mig29ua', 'f16-cap', 'mirage2000-cap', 'mi8-hunter'],
    summary: 'Аэродром прикрытия Киевского направления (F-16 ПВО, Mirage 2000-5, Ми-8)',
  },
  {
    id: 'kulbakino',
    faction: 'UA',
    name: 'Кульбакино',
    region: 'Николаевская обл.',
    lat: 46.938,
    lng: 32.1,
    defaultAircraftId: 'su24m',
    availableAircraftIds: ['su24m', 'f16-cap', 'mirage2000-cap', 'mi8-hunter'],
    summary: 'Южный аэродром Су-24М, F-16 ПВО, Mirage 2000-5 и вертолётов Ми-8',
  },
  {
    id: 'ivano_frankivsk',
    faction: 'UA',
    name: 'Ивано-Франковск',
    region: 'Ивано-Франковская обл.',
    lat: 48.884,
    lng: 24.686,
    defaultAircraftId: 'f16am',
    availableAircraftIds: ['f16am', 'su24m', 'f16-cap', 'mirage2000-cap', 'mi8-hunter'],
    summary: 'Западная база F-16AM, Mirage 2000-5 ПВО, Су-24М и перехватчиков',
  },
];

