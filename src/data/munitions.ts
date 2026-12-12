export type MunitionId =
  | 'shahed-136'
  | 'shahed-238'
  | 'geran-5'
  | 'geran-5-k5k'
  | 'banderol'
  | 'kalibr'
  | 'iskander'
  | 'kh101'
  | 'neptune'
  | 'airstrike'
  | 'su57-kab'
  | 'kab'
  | 'lyutyi'
  | 'fp-1'
  | 'bober'
  | 'palyanytsya'
  | 'peklo'
  | 'sapsan'
  | 'flamingo'
  | 'kinzhal'
  | 'kh22'
  | 'kh69'
  | 'storm-shadow'
  | 'aasm-hammer'
  | 'aim9'
  | 'meteor'
  | 'r77'
  | 'heli-ammo'
  | 'recon-drone'
  | 'orlan-recon';

export type AirDefenseId =
  | 'patriot'
  | 'iris-t'
  | 'nasams'
  | 'buk-m1'
  | 'gepard'
  | 'skynex'
  | 'strela-10'
  | 's300'
  | 'mg-pickup'
  | 'radar'
  | 'pantsir-s1'
  | 'tunguska'
  | 'osa'
  | 'tor-m2'
  | 'buk-m3'
  | 's300vm'
  | 's400'
  | 'ru-radar'
  | 'ru-mg-pickup';

export type BuildingId =
  | 'residential'
  | 'factory'
  | 'gas-station'
  | 'oil-depot'
  | 'power-plant'
  | 'ammo-depot'
  | 'port'
  | 'military-base'
  | 'metallurgy'
  | 'railway-hub'
  | 'command-center'
  | 'bridge'
  | 'fire-station'
  | 'substation'
  | 'hub-substation'
  | 'dtek';

export type FlightProfile = 'prop-drone' | 'jet-drone' | 'cruise' | 'ballistic' | 'airstrike' | 'kab';

export type AltitudeMode = 'normal' | 'low' | 'ultra-low';

export interface MunitionSpec {
  id: MunitionId;
  name: string;
  shortName: string;
  category: string;
  launcherName: string;
  profile: FlightProfile;
  faction: 'RU' | 'UA';
  allowedTerritory?: 'UA' | 'RU';
  airLaunchedOnly?: boolean;
  seaLaunchedOnly?: boolean;
  canFlyLow?: boolean;
  realSpeedKmh: number;
  simSpeedKmPerSec: number;
  maxAmmo: number;
  damage: number;
  blastRadiusKm: number;
  maxRangeKm?: number;
  kabMaxRangeKm?: number;
  cost?: number;
  isRecon?: boolean;
  reconRadiusKm?: number;
  aiOnly?: boolean;
  accentColor: string;
  exhaustColor: string;
  summary: string;
}

export const MAX_DAILY_BUILDINGS = 6;
export const UA_AIRFIELD_AI_COST = 650;
export const RU_AIRFIELD_AI_COST = 700;
export const FIRE_STATION_RANGE_KM = 9;
export const POWER_PLANT_FEED_KM = 135;
export const HUB_SUBSTATION_FEED_KM = 115;
export const SUBSTATION_SUPPLY_KM = 32;
export const DTEK_RANGE_KM = 28;

export interface AirDefenseSpec {
  id: AirDefenseId;
  faction?: 'UA' | 'RU';
  name: string;
  shortName: string;
  category: string;
  rangeKm: number;
  maxAmmo: number;
  maxHp: number;
  cost: number;
  interceptorSpeedKmPerSec: number;
  cooldownSec: number;
  isGun: boolean;
  isMobile?: boolean;
  isRadar?: boolean;
  accentColor: string;
  summary: string;
}

export interface BuildingSpec {
  id: BuildingId;
  name: string;
  shortName: string;
  category: string;
  maxHp: number;
  cost: number;
  incomePerSec: number;
  secondaryBlastPower: number;
  secondaryBlastRadiusKm: number;
  accentColor: string;
  summary: string;
}

export const MUNITIONS: MunitionSpec[] = [
  {
    id: 'shahed-136',
    name: 'Шахед-136',
    shortName: 'Шахед-136',
    category: 'БПЛА-камикадзе',
    launcherName: 'Рельсовая ПУ (катапульта)',
    profile: 'prop-drone',
    faction: 'RU',
    canFlyLow: true,
    realSpeedKmh: 185,
    simSpeedKmPerSec: 10,
    maxAmmo: 5,
    damage: 25,
    blastRadiusKm: 8,
    cost: 160,
    accentColor: '#F59E0B',
    exhaustColor: '#FBBF24',
    summary: 'Треугольное крыло, толкающий винт; может идти на сверхмалой высоте',
  },
  {
    id: 'shahed-238',
    name: 'Шахед-238',
    shortName: 'Шахед-238',
    category: 'Реактивный БПЛА',
    launcherName: 'Мобильная ТПК-установка',
    profile: 'jet-drone',
    faction: 'RU',
    canFlyLow: true,
    realSpeedKmh: 580,
    simSpeedKmPerSec: 21,
    maxAmmo: 4,
    damage: 35,
    blastRadiusKm: 10,
    cost: 240,
    accentColor: '#FB923C',
    exhaustColor: '#38BDF8',
    summary: 'Чёрный стелс-корпус, реактивный ТРД, маловысотный прорыв',
  },
  {
    id: 'geran-5',
    name: 'Герань-5',
    shortName: 'Герань-5',
    category: 'Реактивный БПЛА',
    launcherName: 'Пусковая платформа «Герань-5»',
    profile: 'jet-drone',
    faction: 'RU',
    canFlyLow: true,
    realSpeedKmh: 600,
    simSpeedKmPerSec: 22,
    maxAmmo: 4,
    damage: 50,
    blastRadiusKm: 13,
    cost: 300,
    accentColor: '#F43F5E',
    exhaustColor: '#38BDF8',
    summary: 'Прямое крыло (6.5×3.2 м), Н-хвост, ТРД Telefly, БЧ 90 кг, высота 5 км, до 600 км/ч',
  },
  {
    id: 'geran-5-k5k',
    name: 'Герань-5 К5-К',
    shortName: 'Герань-5 К5-К',
    category: 'Реактивный БПЛА',
    launcherName: 'Пусковая платформа «Герань-5 К5-К»',
    profile: 'jet-drone',
    faction: 'RU',
    canFlyLow: true,
    realSpeedKmh: 1000,
    simSpeedKmPerSec: 26,
    maxAmmo: 4,
    damage: 52,
    blastRadiusKm: 13,
    cost: 360,
    accentColor: '#E11D48',
    exhaustColor: '#38BDF8',
    summary: 'Крылатая схема К5-К (4×3 м), верхнеплан, ТРД-200, ТББЧ-90 (90 кг), высота 6 км, до 1000 км/ч',
  },
  {
    id: 'banderol',
    name: 'С-8000 «Бандероль»',
    shortName: 'Бандероль',
    category: 'КР воздушного старта',
    launcherName: 'БПЛА «Орион» / Ми-28НМ (воздушный старт)',
    profile: 'cruise',
    faction: 'RU',
    airLaunchedOnly: true,
    canFlyLow: true,
    realSpeedKmh: 620,
    simSpeedKmPerSec: 23,
    maxAmmo: 2,
    damage: 38,
    blastRadiusKm: 11,
    cost: 320,
    accentColor: '#FB7185',
    exhaustColor: '#FDE047',
    summary: 'Малозаметная реактивная КР С-8000 «Бандероль» воздушного старта с БПЛА «Орион» и Ми-28НМ',
  },
  {
    id: 'kalibr',
    name: 'Калибр 3М-14',
    shortName: 'Калибр',
    category: 'Крылатая ракета (ВМФ)',
    launcherName: 'Корабль ВМФ РФ (УКСК «Калибр»)',
    profile: 'cruise',
    faction: 'RU',
    seaLaunchedOnly: true,
    realSpeedKmh: 880,
    simSpeedKmPerSec: 30,
    maxAmmo: 8,
    damage: 50,
    blastRadiusKm: 15,
    cost: 820,
    accentColor: '#38BDF8',
    exhaustColor: '#F97316',
    summary: 'Дозвуковая КР морского базирования — запускается только с кораблей в море',
  },
  {
    id: 'iskander',
    name: 'Искандер-М',
    shortName: 'Искандер-М',
    category: 'Баллистическая ракета',
    launcherName: 'СПУ 9П78-1 (МЗКТ-7930)',
    profile: 'ballistic',
    faction: 'RU',
    realSpeedKmh: 7200,
    simSpeedKmPerSec: 64,
    maxAmmo: 2,
    damage: 70,
    blastRadiusKm: 20,
    cost: 780,
    accentColor: '#EF4444',
    exhaustColor: '#FDE047',
    summary: 'Высокая дуга полёта, сверхзвуковой удар',
  },
  {
    id: 'kh101',
    name: 'Ракета Х-101',
    shortName: 'Х-101',
    category: 'Стратегическая КР (ВКС)',
    launcherName: 'Ту-95МС / Ту-160 (воздушный старт)',
    profile: 'cruise',
    faction: 'RU',
    airLaunchedOnly: true,
    realSpeedKmh: 960,
    simSpeedKmPerSec: 33,
    maxAmmo: 4,
    damage: 55,
    blastRadiusKm: 16,
    cost: 400,
    accentColor: '#A78BFA',
    exhaustColor: '#FB923C',
    summary: 'Малозаметная гранёная КР воздушного старта с бортов Ту-95МС / Ту-160',
  },
  {
    id: 'neptune',
    name: 'Р-360 Нептун',
    shortName: 'Нептун',
    category: 'Украинская КР',
    launcherName: 'РК-360МЦ (шасси 8×8)',
    profile: 'cruise',
    faction: 'UA',
    allowedTerritory: 'UA',
    realSpeedKmh: 900,
    simSpeedKmPerSec: 31,
    maxAmmo: 4,
    damage: 45,
    blastRadiusKm: 14,
    cost: 520,
    accentColor: '#2DD4BF',
    exhaustColor: '#F59E0B',
    summary: 'Украинская противокорабельная и наземная крылатая ракета',
  },
  {
    id: 'airstrike',
    name: 'Авиаудар',
    shortName: 'Авиаудар',
    category: 'Ударная авиация',
    launcherName: 'Точка захода (Авиаудар)',
    profile: 'airstrike',
    faction: 'RU',
    airLaunchedOnly: true,
    realSpeedKmh: 1120,
    simSpeedKmPerSec: 36,
    maxAmmo: 1,
    damage: 30,
    blastRadiusKm: 12,
    cost: 500,
    accentColor: '#F43F5E',
    exhaustColor: '#FB923C',
    summary: 'Однократный пролёт по маршруту со сбросом 6 авиабомб',
  },
  {
    id: 'su57-kab',
    name: 'Су-57 (пуск КАБ)',
    shortName: 'Су-57 · КАБ',
    category: 'Стелс-истребитель · КАБ',
    launcherName: 'Аэродром Су-57',
    profile: 'airstrike',
    faction: 'RU',
    airLaunchedOnly: true,
    realSpeedKmh: 2100,
    simSpeedKmPerSec: 46,
    maxAmmo: 4,
    damage: 60,
    blastRadiusKm: 13,
    kabMaxRangeKm: 75,
    cost: 440,
    accentColor: '#38BDF8',
    exhaustColor: '#60A5FA',
    summary: 'Подлетает к рубежу ≤75 км, сбрасывает планирующий КАБ и уходит от ППО',
  },
  {
    id: 'kab',
    name: 'КАБ (УМПК)',
    shortName: 'КАБ · 75 км',
    category: 'Планирующая авиабомба',
    launcherName: 'Точка сброса КАБ (до 75 км)',
    profile: 'kab',
    faction: 'RU',
    airLaunchedOnly: true,
    realSpeedKmh: 850,
    simSpeedKmPerSec: 26,
    maxAmmo: 6,
    damage: 60,
    blastRadiusKm: 13,
    maxRangeKm: 75,
    cost: 280,
    accentColor: '#FB7185',
    exhaustColor: '#FDA4AF',
    summary: 'Обычный КАБ с УМПК — дальность планирования ограничена 75 км',
  },
  {
    id: 'lyutyi',
    name: 'БПЛА «Лютый» (АН-196)',
    shortName: 'Лютый',
    category: 'Украинский БПЛА',
    launcherName: 'Катапульта ВСУ «Лютый»',
    profile: 'prop-drone',
    faction: 'UA',
    allowedTerritory: 'UA',
    realSpeedKmh: 195,
    simSpeedKmPerSec: 11,
    maxAmmo: 6,
    damage: 30,
    blastRadiusKm: 9,
    cost: 220,
    accentColor: '#38BDF8',
    exhaustColor: '#FDE047',
    summary: 'Украинский дальнобойный дрон-камикадзе, ставится только в Украине',
  },
  {
    id: 'fp-1',
    name: 'БПЛА «FP-1»',
    shortName: 'FP-1',
    category: 'Украинский БПЛА',
    launcherName: 'Мобильная ПУ ВСУ «FP-1»',
    profile: 'prop-drone',
    faction: 'UA',
    allowedTerritory: 'UA',
    canFlyLow: true,
    realSpeedKmh: 205,
    simSpeedKmPerSec: 11.5,
    maxAmmo: 6,
    damage: 38,
    blastRadiusKm: 10,
    cost: 210,
    accentColor: '#38BDF8',
    exhaustColor: '#FACC15',
    summary: 'Украинский ударный БПЛА (размах 6 м, БЧ до 60 кг, до 2600 км, старт с грузовика)',
  },
  {
    id: 'bober',
    name: 'БПЛА «Бобер» (UJ-26)',
    shortName: 'Бобер',
    category: 'Украинский БПЛА',
    launcherName: 'Рампа ВСУ «Бобер»',
    profile: 'prop-drone',
    faction: 'UA',
    allowedTerritory: 'UA',
    realSpeedKmh: 165,
    simSpeedKmPerSec: 9.5,
    maxAmmo: 6,
    damage: 25,
    blastRadiusKm: 8,
    cost: 150,
    accentColor: '#60A5FA',
    exhaustColor: '#FACC15',
    summary: 'Украинский ударный БПЛА схемы «утка», ставится только в Украине',
  },
  {
    id: 'recon-drone',
    name: 'Разведчик (БПЛА «Лелека-100»)',
    shortName: 'Разведчик',
    category: 'Разведывательный БПЛА',
    launcherName: 'Пусковая катапульта «Разведчик»',
    profile: 'prop-drone',
    faction: 'UA',
    allowedTerritory: 'UA',
    canFlyLow: true,
    isRecon: true,
    reconRadiusKm: 65,
    realSpeedKmh: 260,
    simSpeedKmPerSec: 13.5,
    maxAmmo: 6,
    damage: 0,
    blastRadiusKm: 0,
    cost: 120,
    accentColor: '#22D3EE',
    exhaustColor: '#67E8F9',
    summary: 'Лёгкий и быстрый БПЛА разведки без вооружения — раскрывает скрытые вражеские ПВО, радары, базы и ПУ в радиусе 65 км',
  },
  {
    id: 'orlan-recon',
    name: 'Орлан-10 (Разведчик)',
    shortName: 'Орлан-10',
    category: 'Разведывательный БПЛА',
    launcherName: 'Катапульта «Орлан-10»',
    profile: 'prop-drone',
    faction: 'RU',
    allowedTerritory: 'RU',
    aiOnly: true,
    canFlyLow: true,
    isRecon: true,
    reconRadiusKm: 65,
    realSpeedKmh: 150,
    simSpeedKmPerSec: 12,
    maxAmmo: 4,
    damage: 0,
    blastRadiusKm: 0,
    cost: 110,
    accentColor: '#FB923C',
    exhaustColor: '#FDBA74',
    summary: 'Разведывательный БПЛА РФ без боевой части — вскрывает объекты игрока в радиусе 65 км',
  },
  {
    id: 'palyanytsya',
    name: '«Паляниця» (дрон-ракета)',
    shortName: 'Паляниця',
    category: 'Украинский реакт. БПЛА',
    launcherName: 'Наземная ПУ «Паляниця»',
    profile: 'jet-drone',
    faction: 'UA',
    allowedTerritory: 'UA',
    realSpeedKmh: 680,
    simSpeedKmPerSec: 24,
    maxAmmo: 4,
    damage: 40,
    blastRadiusKm: 11,
    cost: 320,
    accentColor: '#FACC15',
    exhaustColor: '#38BDF8',
    summary: 'Украинский реактивный дрон-ракета, ставится только в Украине',
  },
  {
    id: 'peklo',
    name: '«Пекло» (ракета-дрон)',
    shortName: 'Пекло',
    category: 'Украинская ракета-дрон',
    launcherName: 'Мобильная ПУ «Пекло»',
    profile: 'cruise',
    faction: 'UA',
    allowedTerritory: 'UA',
    realSpeedKmh: 760,
    simSpeedKmPerSec: 27,
    maxAmmo: 5,
    damage: 45,
    blastRadiusKm: 13,
    cost: 420,
    accentColor: '#38BDF8',
    exhaustColor: '#FBBF24',
    summary: 'Украинская крылатая ракета-дрон ВСУ, ставится только в Украине',
  },
  {
    id: 'sapsan',
    name: 'ОТРК «Сапсан» (Гром-2)',
    shortName: 'Сапсан',
    category: 'Украинская баллистика',
    launcherName: 'СПУ ОТРК «Сапсан» (10×10)',
    profile: 'ballistic',
    faction: 'UA',
    allowedTerritory: 'UA',
    realSpeedKmh: 6400,
    simSpeedKmPerSec: 58,
    maxAmmo: 2,
    damage: 75,
    blastRadiusKm: 20,
    cost: 850,
    accentColor: '#FDE047',
    exhaustColor: '#38BDF8',
    summary: 'Украинская оперативно-тактическая баллистическая ракета',
  },
  {
    id: 'flamingo',
    name: 'КР «Фламинго» (FP-5)',
    shortName: 'Фламинго',
    category: 'Украинская тяжёлая КР',
    launcherName: 'Пусковая рампа «Фламинго»',
    profile: 'cruise',
    faction: 'UA',
    allowedTerritory: 'UA',
    realSpeedKmh: 950,
    simSpeedKmPerSec: 34,
    maxAmmo: 2,
    damage: 85,
    blastRadiusKm: 18,
    cost: 780,
    accentColor: '#F472B6',
    exhaustColor: '#FDE047',
    summary: 'Тяжёлая дальнобойная украинская крылатая ракета (БЧ ~1000 кг)',
  },
  {
    id: 'kinzhal',
    name: 'Х-47М2 «Кинжал»',
    shortName: 'Кинжал',
    category: 'Гиперзвуковая ракета',
    launcherName: 'МиГ-31К (воздушный старт)',
    profile: 'ballistic',
    faction: 'RU',
    airLaunchedOnly: true,
    realSpeedKmh: 12000,
    simSpeedKmPerSec: 84,
    maxAmmo: 1,
    damage: 90,
    blastRadiusKm: 22,
    accentColor: '#EF4444',
    exhaustColor: '#FEF08A',
    summary: 'Гиперзвуковая аэробаллистическая ракета воздушного старта с МиГ-31К',
  },
  {
    id: 'kh22',
    name: 'Ракета Х-22 / Х-32',
    shortName: 'Х-22',
    category: 'Сверхзвуковая КР',
    launcherName: 'Ту-22М3 (воздушный старт)',
    profile: 'ballistic',
    faction: 'RU',
    airLaunchedOnly: true,
    realSpeedKmh: 4600,
    simSpeedKmPerSec: 54,
    maxAmmo: 2,
    damage: 75,
    blastRadiusKm: 18,
    accentColor: '#F97316',
    exhaustColor: '#FDE047',
    summary: 'Тяжёлая сверхзвуковая противокорабельная и ударная ракета с Ту-22М3',
  },
  {
    id: 'kh69',
    name: 'Ракета Х-69',
    shortName: 'Х-69',
    category: 'Малозаметная КР',
    launcherName: 'Су-57 (внутр. отсек)',
    profile: 'cruise',
    faction: 'RU',
    airLaunchedOnly: true,
    realSpeedKmh: 1000,
    simSpeedKmPerSec: 34,
    maxAmmo: 2,
    damage: 60,
    blastRadiusKm: 15,
    accentColor: '#C084FC',
    exhaustColor: '#60A5FA',
    summary: 'Новейшая малозаметная квадратная КР воздушного старта с Су-57',
  },
  {
    id: 'storm-shadow',
    name: 'Storm Shadow / SCALP',
    shortName: 'Storm Shadow',
    category: 'Крылатая ракета',
    launcherName: 'Су-24М / F-16AM',
    profile: 'cruise',
    faction: 'UA',
    allowedTerritory: 'UA',
    airLaunchedOnly: true,
    canFlyLow: true,
    realSpeedKmh: 1000,
    simSpeedKmPerSec: 34,
    maxAmmo: 2,
    damage: 70,
    blastRadiusKm: 15,
    accentColor: '#38BDF8',
    exhaustColor: '#60A5FA',
    summary: 'Авиационная малозаметная КР дальнего действия (пуск с Су-24М и F-16AM)',
  },
  {
    id: 'aasm-hammer',
    name: 'УАБ AASM Hammer',
    shortName: 'AASM Hammer',
    category: 'Планирующая УАБ',
    launcherName: 'МиГ-29 / F-16AM',
    profile: 'kab',
    faction: 'UA',
    allowedTerritory: 'UA',
    airLaunchedOnly: true,
    canFlyLow: false,
    realSpeedKmh: 920,
    simSpeedKmPerSec: 27,
    maxAmmo: 2,
    damage: 55,
    blastRadiusKm: 11,
    maxRangeKm: 75,
    kabMaxRangeKm: 75,
    accentColor: '#60A5FA',
    exhaustColor: '#93C5FD',
    summary: 'Корректируемая авиабомба с ускорителем (дальность сброса до 75 км)',
  },
  {
    id: 'aim9',
    name: 'Ракета AIM-9L (ПВО)',
    shortName: 'AIM-9L',
    category: 'Ракета воздух-воздух',
    launcherName: 'F-16AM ПВО (подвеска)',
    profile: 'cruise',
    faction: 'UA',
    allowedTerritory: 'UA',
    airLaunchedOnly: true,
    realSpeedKmh: 3000,
    simSpeedKmPerSec: 160,
    maxAmmo: 8,
    damage: 45,
    blastRadiusKm: 4,
    accentColor: '#38BDF8',
    exhaustColor: '#FEF08A',
    summary: 'Ракета воздух-воздух истребителей F-16AM ПВО для перехвата КР и БПЛА',
  },
  {
    id: 'meteor',
    name: 'Ракета Meteor (ПВО)',
    shortName: 'Meteor',
    category: 'Ракета воздух-воздух',
    launcherName: 'Mirage 2000-5 ПВО',
    profile: 'cruise',
    faction: 'UA',
    allowedTerritory: 'UA',
    airLaunchedOnly: true,
    realSpeedKmh: 4800,
    simSpeedKmPerSec: 195,
    maxAmmo: 8,
    damage: 50,
    blastRadiusKm: 4,
    accentColor: '#60A5FA',
    exhaustColor: '#FDE047',
    summary: 'Прямоточная ракета большой дальности для перехвата крылатых ракет и БПЛА',
  },
  {
    id: 'r77',
    name: 'Ракета Р-77-1 (ПВО)',
    shortName: 'Р-77-1',
    category: 'Ракета воздух-воздух',
    launcherName: 'Су-35С / МиГ-31БМ ПВО',
    profile: 'cruise',
    faction: 'RU',
    airLaunchedOnly: true,
    realSpeedKmh: 4200,
    simSpeedKmPerSec: 185,
    maxAmmo: 8,
    damage: 50,
    blastRadiusKm: 4,
    accentColor: '#FB923C',
    exhaustColor: '#FEF08A',
    summary: 'Управляемая ракета класса воздух-воздух для перехвата крылатых ракет и БПЛА',
  },
  {
    id: 'heli-ammo',
    name: 'Боекомплект 30мм / ПКТ (вертолёт ПВО)',
    shortName: 'Патроны ПВО',
    category: 'Авиационный боекомплект',
    launcherName: 'Ка-52 ПВО / Ми-8МТВ ПВО',
    profile: 'prop-drone',
    faction: 'UA',
    airLaunchedOnly: true,
    realSpeedKmh: 3100,
    simSpeedKmPerSec: 26,
    maxAmmo: 6,
    damage: 0,
    blastRadiusKm: 1,
    accentColor: '#FACC15',
    exhaustColor: '#FEF08A',
    summary: 'Ленты трассирующих патронов для перехвата ударных БПЛА с вертолёта ПВО',
  },
];

export const AIR_DEFENSE_SYSTEMS: AirDefenseSpec[] = [
  {
    id: 'mg-pickup',
    faction: 'UA',
    name: 'МВГ «Пикап + Пулемёт»',
    shortName: 'Пулемёт МВГ',
    category: 'ППО · Пикап + турель',
    rangeKm: 32,
    maxAmmo: 180,
    maxHp: 35,
    cost: 150,
    interceptorSpeedKmPerSec: 130,
    cooldownSec: 3.4,
    isGun: true,
    isMobile: false,
    accentColor: '#84CC16',
    summary: 'Стационарный пикап с турелью: стреляет по 1 пуле очередями по 18 патр. (180 патр., перезарядка 3.4 с)',
  },
  {
    id: 'strela-10',
    faction: 'UA',
    name: 'ЗРК «Стрела-10»',
    shortName: 'Стрела-10',
    category: 'ППО · Малая дальность',
    rangeKm: 34,
    maxAmmo: 4,
    maxHp: 50,
    cost: 220,
    interceptorSpeedKmPerSec: 98,
    cooldownSec: 2.3,
    isGun: false,
    accentColor: '#A3E635',
    summary: 'Гусеничный комплекс на базе МТ-ЛБ с 4 ракетами 9М37 против низколетящих БПЛА',
  },
  {
    id: 'gepard',
    faction: 'UA',
    name: 'ЗСУ «Gepard»',
    shortName: 'Gepard',
    category: 'ППО · 2×35 мм пушка',
    rangeKm: 48,
    maxAmmo: 12,
    maxHp: 55,
    cost: 280,
    interceptorSpeedKmPerSec: 125,
    cooldownSec: 2.5,
    isGun: true,
    accentColor: '#FACC15',
    summary: 'Радарная 35 мм установка против Шахедов и крылатых ракет',
  },
  {
    id: 'skynex',
    faction: 'UA',
    name: 'ЗАК «Skynex» (35 мм)',
    shortName: 'Skynex',
    category: 'ППО · 35 мм AHEAD',
    rangeKm: 42,
    maxAmmo: 16,
    maxHp: 60,
    cost: 340,
    interceptorSpeedKmPerSec: 140,
    cooldownSec: 1.7,
    isGun: true,
    accentColor: '#FDE047',
    summary: 'Новейшая револьверная 35 мм пушка Rheinmetall на шасси HX 8×8 с РЛС X-TAR3D против БПЛА и КР',
  },
  {
    id: 'nasams',
    faction: 'UA',
    name: 'ЗРК «NASAMS»',
    shortName: 'NASAMS',
    category: 'ППО · Средняя дальность',
    rangeKm: 75,
    maxAmmo: 6,
    maxHp: 62,
    cost: 430,
    interceptorSpeedKmPerSec: 112,
    cooldownSec: 3.1,
    isGun: false,
    accentColor: '#34D399',
    summary: '6-контейнерная ПУ с ракетами AIM-120 AMRAAM — эффективна против крылатых ракет и БПЛА',
  },
  {
    id: 'buk-m1',
    faction: 'UA',
    name: 'ЗРК «Бук-М1» (ВСУ)',
    shortName: 'Бук-М1',
    category: 'ППО · Средняя дальность',
    rangeKm: 78,
    maxAmmo: 4,
    maxHp: 68,
    cost: 460,
    interceptorSpeedKmPerSec: 116,
    cooldownSec: 3.2,
    isGun: false,
    accentColor: '#10B981',
    summary: 'Гусеничная СОУ 9А310М1 с 4 открытыми ракетами 9М38М1 и штатной РЛС наведения',
  },
  {
    id: 'iris-t',
    faction: 'UA',
    name: 'ЗРК «IRIS-T SLM»',
    shortName: 'IRIS-T',
    category: 'ППО · Средняя дальность',
    rangeKm: 92,
    maxAmmo: 8,
    maxHp: 65,
    cost: 480,
    interceptorSpeedKmPerSec: 110,
    cooldownSec: 3.5,
    isGun: false,
    accentColor: '#22C55E',
    summary: '8-зарядная ПУ против БПЛА и КР (баллистику не перехватывает)',
  },
  {
    id: 'patriot',
    faction: 'UA',
    name: 'ЗРК «Patriot»',
    shortName: 'Patriot',
    category: 'ППО · ПРО / ПВО',
    rangeKm: 145,
    maxAmmo: 4,
    maxHp: 75,
    cost: 850,
    interceptorSpeedKmPerSec: 135,
    cooldownSec: 4.5,
    isGun: false,
    accentColor: '#38BDF8',
    summary: 'Единственный западный ЗРК, способный перехватывать «Искандер» и баллистические ракеты',
  },
  {
    id: 's300',
    faction: 'UA',
    name: 'ЗРК «С-300ПС»',
    shortName: 'С-300',
    category: 'ППО · Большая дальность',
    rangeKm: 135,
    maxAmmo: 4,
    maxHp: 70,
    cost: 620,
    interceptorSpeedKmPerSec: 125,
    cooldownSec: 5.0,
    isGun: false,
    accentColor: '#60A5FA',
    summary: '4-контейнерная ПУ против КР, авиации и БПЛА (баллистику не перехватывает)',
  },
  {
    id: 'radar',
    faction: 'UA',
    name: 'Радар ППО (РЛС 36Д6)',
    shortName: 'Радар ППО',
    category: 'ППО · ДРЛО и обзор',
    rangeKm: 260,
    maxAmmo: 0,
    maxHp: 50,
    cost: 250,
    interceptorSpeedKmPerSec: 0,
    cooldownSec: 0,
    isGun: false,
    isRadar: true,
    accentColor: '#22D3EE',
    summary: 'Раскрывает низколетящие Шахеды для всех ППО и расширяет радиус захвата (+45%)',
  },
  {
    id: 'ru-mg-pickup',
    faction: 'RU',
    name: 'МВГ РФ «Пикап + ЗУ/Пулемёт»',
    shortName: 'МВГ РФ',
    category: 'ПВО РФ · Передовой пост',
    rangeKm: 32,
    maxAmmo: 180,
    maxHp: 35,
    cost: 150,
    interceptorSpeedKmPerSec: 130,
    cooldownSec: 3.4,
    isGun: true,
    isMobile: false,
    accentColor: '#FB923C',
    summary: 'Лёгкий передовой расчёт ПВО на пикапе против дронов-камикадзе и разведчиков (180 патр., перезарядка 3.4 с)',
  },
  {
    id: 'osa',
    faction: 'RU',
    name: 'ЗРК «Оса-АКМ»',
    shortName: 'Оса-АКМ',
    category: 'ПВО РФ · Колёсная 6×6',
    rangeKm: 36,
    maxAmmo: 6,
    maxHp: 56,
    cost: 290,
    interceptorSpeedKmPerSec: 100,
    cooldownSec: 2.4,
    isGun: false,
    isMobile: false,
    accentColor: '#FDBA74',
    summary: 'Амфибийный ЗРК 9К33М3 на шасси БАЗ-5937 с 6 контейнерами и круговой РЛС обзора',
  },
  {
    id: 'tunguska',
    faction: 'RU',
    name: 'ЗРПК «Тунгуска-М1»',
    shortName: 'Тунгуска',
    category: 'ПВО РФ · 2×30 мм + ЗУР',
    rangeKm: 32,
    maxAmmo: 12,
    maxHp: 62,
    cost: 320,
    interceptorSpeedKmPerSec: 110,
    cooldownSec: 1.7,
    isGun: false,
    isMobile: false,
    accentColor: '#FB923C',
    summary: 'Гусеничный ЗРПК 2К22М1: спаренные 30 мм автоматы и 8 ракет 9М311 против БПЛА',
  },
  {
    id: 'pantsir-s1',
    faction: 'RU',
    name: 'ЗРПК «Панцирь-С1»',
    shortName: 'Панцирь-С1',
    category: 'ПВО РФ · ЗРПК 8×8',
    rangeKm: 28,
    maxAmmo: 12,
    maxHp: 60,
    cost: 340,
    interceptorSpeedKmPerSec: 95,
    cooldownSec: 1.5,
    isGun: false,
    isMobile: false,
    accentColor: '#FB923C',
    summary: 'ЗРПК на шасси КамАЗ: 12 ракет и 30 мм пушки против БПЛА и крылатых ракет',
  },
  {
    id: 'tor-m2',
    faction: 'RU',
    name: 'ЗРК «Тор-М2»',
    shortName: 'Тор-М2',
    category: 'ПВО РФ · Малая дальность',
    rangeKm: 38,
    maxAmmo: 16,
    maxHp: 65,
    cost: 420,
    interceptorSpeedKmPerSec: 105,
    cooldownSec: 2.0,
    isGun: false,
    isMobile: false,
    accentColor: '#F59E0B',
    summary: 'Гусеничный комплекс с вертикальным пуском 16 ракет 9М338 против БПЛА и КР',
  },
  {
    id: 'buk-m3',
    faction: 'RU',
    name: 'ЗРК «Бук-М3»',
    shortName: 'Бук-М3',
    category: 'ПВО РФ · Средняя дальность',
    rangeKm: 82,
    maxAmmo: 6,
    maxHp: 70,
    cost: 560,
    interceptorSpeedKmPerSec: 118,
    cooldownSec: 3.1,
    isGun: false,
    isMobile: false,
    accentColor: '#F97316',
    summary: 'Гусеничная 6-зарядная ПУ средней дальности против БПЛА, авиации и крылатых ракет',
  },
  {
    id: 's300vm',
    faction: 'RU',
    name: 'ЗРК «С-300В4»',
    shortName: 'С-300В4',
    category: 'ПВО РФ · Гусеничная ПРО',
    rangeKm: 165,
    maxAmmo: 4,
    maxHp: 82,
    cost: 820,
    interceptorSpeedKmPerSec: 136,
    cooldownSec: 4.5,
    isGun: false,
    isMobile: false,
    accentColor: '#F87171',
    summary: 'Гусеничный комплекс ПРО фронтового звена — перехватывает КР, БПЛА и баллистику',
  },
  {
    id: 's400',
    faction: 'RU',
    name: 'ЗРК «С-400 Триумф»',
    shortName: 'С-400',
    category: 'ПВО РФ · ПРО / Большая дальн.',
    rangeKm: 175,
    maxAmmo: 4,
    maxHp: 85,
    cost: 880,
    interceptorSpeedKmPerSec: 140,
    cooldownSec: 4.5,
    isGun: false,
    isMobile: false,
    accentColor: '#EF4444',
    summary: 'Дальнобойный комплекс ПРО/ПВО — перехватывает БПЛА, КР, авиацию и баллистику «Сапсан»',
  },
  {
    id: 'ru-radar',
    faction: 'RU',
    name: 'РЛС «Небо-М» (ПВО РФ)',
    shortName: 'РЛС Небо-М',
    category: 'ПВО РФ · ДРЛО и обзор',
    rangeKm: 245,
    maxAmmo: 0,
    maxHp: 50,
    cost: 260,
    interceptorSpeedKmPerSec: 0,
    cooldownSec: 0,
    isGun: false,
    isRadar: true,
    accentColor: '#FDBA74',
    summary: 'Раскрывает низколетящие БПЛА и расширяет радиус захвата российских ПВО (+45%)',
  },
];

export const BUILDINGS: BuildingSpec[] = [
  {
    id: 'residential',
    name: 'Жилой квартал',
    shortName: 'Квартал',
    category: 'Городская застройка',
    maxHp: 140,
    cost: 280,
    incomePerSec: 2,
    secondaryBlastPower: 0,
    secondaryBlastRadiusKm: 0,
    accentColor: '#94A3B8',
    summary: 'Многоэтажный жилой или административный корпус',
  },
  {
    id: 'factory',
    name: 'Промышленный завод',
    shortName: 'Завод',
    category: 'Промышленность',
    maxHp: 200,
    cost: 420,
    incomePerSec: 4,
    secondaryBlastPower: 0.75,
    secondaryBlastRadiusKm: 10,
    accentColor: '#60A5FA',
    summary: 'Производственные цеха, при поражении — детонация цеха',
  },
  {
    id: 'gas-station',
    name: 'АЗС (Заправка)',
    shortName: 'Заправка',
    category: 'Топливный узел',
    maxHp: 100,
    cost: 300,
    incomePerSec: 2,
    secondaryBlastPower: 0.95,
    secondaryBlastRadiusKm: 12,
    accentColor: '#F59E0B',
    summary: 'Топливные колонки и цистерны — огненная вспышка при ударе',
  },
  {
    id: 'oil-depot',
    name: 'Нефтебаза / НПЗ',
    shortName: 'НПЗ',
    category: 'Топливно-энерг. узел',
    maxHp: 190,
    cost: 540,
    incomePerSec: 5,
    secondaryBlastPower: 1.4,
    secondaryBlastRadiusKm: 16,
    accentColor: '#FB923C',
    summary: 'Резервуары ГСМ — мощный вторичный взрыв при прилёте',
  },
  {
    id: 'power-plant',
    name: 'ТЭС (Электростанция)',
    shortName: 'ТЭС',
    category: 'Генерация энергии',
    maxHp: 170,
    cost: 440,
    incomePerSec: 4,
    secondaryBlastPower: 0.85,
    secondaryBlastRadiusKm: 12,
    accentColor: '#FACC15',
    summary: 'Питает только узлы 750 кВ и ПС 330 кВ; при повреждении или перегрузке падает свет и доход объектов',
  },
  {
    id: 'ammo-depot',
    name: 'Склад БК / Арсенал',
    shortName: 'Склад БК',
    category: 'Логистика и арсенал',
    maxHp: 220,
    cost: 460,
    incomePerSec: 4,
    secondaryBlastPower: 1.65,
    secondaryBlastRadiusKm: 18,
    accentColor: '#F87171',
    summary: 'Арсенал боеприпасов — мощная вторичная детонация',
  },
  {
    id: 'port',
    name: 'Морской / речной порт',
    shortName: 'Порт',
    category: 'Портовая инфраструктура',
    maxHp: 240,
    cost: 550,
    incomePerSec: 5,
    secondaryBlastPower: 1.35,
    secondaryBlastRadiusKm: 15,
    accentColor: '#0EA5E9',
    summary: 'Причалы, портовые краны, склады и топливные терминалы',
  },
  {
    id: 'military-base',
    name: 'Военная база',
    shortName: 'Воен. база',
    category: 'Оборонный объект',
    maxHp: 250,
    cost: 560,
    incomePerSec: 5,
    secondaryBlastPower: 1.45,
    secondaryBlastRadiusKm: 14,
    accentColor: '#84CC16',
    summary: 'Укреплённый гарнизон, боксы техники и узел связи',
  },
  {
    id: 'metallurgy',
    name: 'Меткомбинат',
    shortName: 'Меткомбинат',
    category: 'Тяжёлая металлургия',
    maxHp: 230,
    cost: 520,
    incomePerSec: 5,
    secondaryBlastPower: 0.9,
    secondaryBlastRadiusKm: 11,
    accentColor: '#F97316',
    summary: 'Доменные печи, прокатные цеха и сталеплавильный узел',
  },
  {
    id: 'railway-hub',
    name: 'Ж/Д узел / Депо',
    shortName: 'Ж/Д узел',
    category: 'Транспортная логистика',
    maxHp: 175,
    cost: 410,
    incomePerSec: 4,
    secondaryBlastPower: 0.85,
    secondaryBlastRadiusKm: 10,
    accentColor: '#38BDF8',
    summary: 'Сортировочная станция, эшелоны и локомотивное депо',
  },
  {
    id: 'command-center',
    name: 'Командный пункт',
    shortName: 'Штаб / КП',
    category: 'Управление и связь',
    maxHp: 210,
    cost: 480,
    incomePerSec: 4,
    secondaryBlastPower: 0.95,
    secondaryBlastRadiusKm: 11,
    accentColor: '#A78BFA',
    summary: 'Защищённый штаб управления, РЛС связи и вертолётная площадка',
  },
  {
    id: 'bridge',
    name: 'Стратегический мост',
    shortName: 'Мост',
    category: 'Переправа и логистика',
    maxHp: 260,
    cost: 430,
    incomePerSec: 4,
    secondaryBlastPower: 0.45,
    secondaryBlastRadiusKm: 6,
    accentColor: '#2DD4BF',
    summary: 'Опорный речной переход, связывающий транспортные коридоры',
  },
  {
    id: 'fire-station',
    name: 'Пожарная часть',
    shortName: 'Пож. часть',
    category: 'Служба спасения',
    maxHp: 180,
    cost: 390,
    incomePerSec: 2,
    secondaryBlastPower: 0.25,
    secondaryBlastRadiusKm: 5,
    accentColor: '#EF4444',
    summary: 'Высылает пожарные машины (до 9 км), тушит огонь водой на ближайших объектах',
  },
  {
    id: 'substation',
    name: 'Подстанция 330 кВ',
    shortName: 'ПС 330 кВ',
    category: 'Электросеть · 330 кВ',
    maxHp: 150,
    cost: 340,
    incomePerSec: 2,
    secondaryBlastPower: 0.65,
    secondaryBlastRadiusKm: 8,
    accentColor: '#38BDF8',
    summary: 'Получает питание от ТЭС или узла 750 кВ и раздаёт свет объектам (32 км)',
  },
  {
    id: 'hub-substation',
    name: 'Узловая ПС 750 кВ',
    shortName: 'Узловая 750',
    category: 'Магистраль · 750 кВ',
    maxHp: 210,
    cost: 620,
    incomePerSec: 4,
    secondaryBlastPower: 1.1,
    secondaryBlastRadiusKm: 12,
    accentColor: '#0EA5E9',
    summary: 'Узловой энергохаб (до 115 км): питает ПС 330 кВ; при выбивании гасит свет в 2–4 областях',
  },
  {
    id: 'dtek',
    name: 'База ДТЭК (Ремонт)',
    shortName: 'ДТЭК',
    category: 'Энергоремонт',
    maxHp: 140,
    cost: 460,
    incomePerSec: 0,
    secondaryBlastPower: 0.35,
    secondaryBlastRadiusKm: 5,
    accentColor: '#FACC15',
    summary: 'Высылает ремонтные бригады ДТЭК (до 28 км): восстанавливает ТЭС, узлы 750 и ПС 330 кВ (в игровых часах/днях)',
  },
];

export const MUNITION_BY_ID: Record<MunitionId, MunitionSpec> = MUNITIONS.reduce(
  (acc, item) => {
    acc[item.id] = item;
    return acc;
  },
  {} as Record<MunitionId, MunitionSpec>,
);

export const AIR_DEFENSE_BY_ID: Record<AirDefenseId, AirDefenseSpec> = AIR_DEFENSE_SYSTEMS.reduce(
  (acc, item) => {
    acc[item.id] = item;
    return acc;
  },
  {} as Record<AirDefenseId, AirDefenseSpec>,
);

export const BUILDING_BY_ID: Record<BuildingId, BuildingSpec> = BUILDINGS.reduce(
  (acc, item) => {
    acc[item.id] = item;
    return acc;
  },
  {} as Record<BuildingId, BuildingSpec>,
);

export type BuildingLevel = 1 | 2 | 3;
export const MAX_BUILDING_LEVEL: BuildingLevel = 3;

export function getBuildingLevelStats(
  buildingId: BuildingId,
  level = 1,
): { level: BuildingLevel; maxHp: number; incomePerSec: number } {
  const spec = BUILDING_BY_ID[buildingId];
  const lvl = Math.max(1, Math.min(3, Math.round(level))) as BuildingLevel;
  if (lvl === 1) {
    return { level: 1, maxHp: spec.maxHp, incomePerSec: spec.incomePerSec };
  }
  if (lvl === 2) {
    return {
      level: 2,
      maxHp: Math.round(spec.maxHp * 1.4),
      incomePerSec: Math.round(spec.incomePerSec * 1.75),
    };
  }
  return {
    level: 3,
    maxHp: Math.round(spec.maxHp * 1.9),
    incomePerSec: Math.round(spec.incomePerSec * 2.75),
  };
}

export function getBuildingUpgradeCost(
  buildingId: BuildingId,
  currentLevel = 1,
): number | null {
  const spec = BUILDING_BY_ID[buildingId];
  const lvl = Math.max(1, Math.min(3, Math.round(currentLevel)));
  if (lvl >= MAX_BUILDING_LEVEL) return null;
  // Level 2 costs 1.5x base cost; Level 3 costs 2.5x base cost (strictly L3 > L2 > L1)
  if (lvl === 1) return Math.round(spec.cost * 1.5);
  return Math.round(spec.cost * 2.5);
}

export function getBuildingRepairCost(
  buildingId: BuildingId,
  level: number,
  hp: number,
  maxHp: number,
): number {
  const spec = BUILDING_BY_ID[buildingId];
  const missingFrac = Math.max(0, Math.min(1, (maxHp - hp) / Math.max(1, maxHp)));
  if (missingFrac <= 0) return 0;
  const lvlMult = level >= 3 ? 1.7 : level === 2 ? 1.3 : 1;
  return Math.max(15, Math.round(spec.cost * lvlMult * 0.45 * missingFrac));
}

