import { RUSSIAN_AIRCRAFT_BY_ID, type RussianAircraftId } from '../data/airfields';
import { MUNITION_BY_ID, type AltitudeMode, type BuildingId, type MunitionId } from '../data/munitions';
import { haversineDistanceKm } from './geoBoundaries';
import { getSimClockHours } from './i18n';

export type TelegramSceneMotif =
  | 'kyiv-river'
  | 'radar-city'
  | 'sea-port'
  | 'industrial'
  | 'west-peaks'
  | 'steppe-front';

export interface TelegramChannelMeta {
  country: 'UA' | 'RU';
  oblast: string;
  title: string;
  shortTitle: string;
  handle: string;
  tag: string;
  subscribersLabel: string;
  avatarUrl: string;
  isNational?: boolean;
}

export type TelegramIntelEventKind =
  | 'air_takeoff'
  | 'air_missile_launch'
  | 'entered'
  | 'tracking'
  | 'climbed'
  | 'dropped'
  | 'dropped_radar_lost'
  | 'redirect'
  | 'intercepted'
  | 'explosion'
  | 'dorozvedka'
  | 'alert_on'
  | 'alert_upgrade'
  | 'alert_off'
  | 'country_summary';

export type TelegramAlertSubtype = 'drone' | 'missile' | 'ballistic' | 'aircraft' | 'clear';

export type TelegramFirefighterStage = 'impact' | 'arrived' | 'update' | 'extinguished';

export interface TelegramTargetGroup {
  munitionId?: MunitionId;
  carrierAircraftId?: RussianAircraftId;
  count: number;
  targetCity?: string;
  nearCity?: string;
  transitOblast?: string;
  bearingDeg?: number;
  altitudeMode: AltitudeMode;
  isFerryFlight?: boolean;
  ferryTargetAirfieldName?: string;
  isInterceptorPatrol?: boolean;
}

export interface TelegramCountryOblastSummary {
  oblast: string;
  groups: TelegramTargetGroup[];
}

export interface TelegramPost {
  id: string;
  oblast: string;
  country?: 'UA' | 'RU';
  count?: number;
  munitionId?: MunitionId;
  carrierAircraftId?: RussianAircraftId;
  airfieldName?: string;
  ferryTargetAirfieldName?: string;
  isFerryFlight?: boolean;
  isInterceptorPatrol?: boolean;
  targetCity?: string;
  nearCity?: string;
  raionName?: string;
  transitOblast?: string;
  targetBuildingId?: BuildingId;
  targetBuildingName?: string;
  buildingDestroyed?: boolean;
  casualtiesKilled?: number;
  casualtiesWounded?: number;
  prevCasualtiesKilled?: number;
  prevCasualtiesWounded?: number;
  firefighterReportStage?: TelegramFirefighterStage;
  isNightStrike?: boolean;
  bearingDeg?: number;
  altitudeMode: AltitudeMode;
  eventKind: TelegramIntelEventKind;
  alertSubtype?: TelegramAlertSubtype;
  groups?: TelegramTargetGroup[];
  countrySummary?: TelegramCountryOblastSummary[];
  text: string;
  viewsLabel: string;
  simTimeMinutes: number;
  timestampMs: number;
}

function buildChannelAvatarDataUri(params: {
  bgTop: string;
  bgBottom: string;
  accent: string;
  motif: TelegramSceneMotif;
  tag: string;
}): string {
  const { bgTop, bgBottom, accent, motif, tag } = params;

  let sceneSvg = '';
  if (motif === 'kyiv-river') {
    sceneSvg = `
      <circle cx="48" cy="24" r="14" fill="${accent}" fill-opacity="0.22"/>
      <path d="M0 54 L12 42 L18 42 L20 34 L25 34 L27 42 L38 42 L43 26 L47 26 L52 42 L68 42 L74 36 L82 42 L96 42 L96 96 L0 96 Z" fill="#0B1320"/>
      <path d="M0 68 Q32 61 62 70 T96 67 L96 96 L0 96 Z" fill="${accent}" fill-opacity="0.35"/>
      <path d="M12 63 L84 63" stroke="#E2E8F0" stroke-opacity="0.55" stroke-width="1.5"/>
      <line x1="45" y1="16" x2="45" y2="26" stroke="${accent}" stroke-width="2"/>
    `;
  } else if (motif === 'sea-port') {
    sceneSvg = `
      <circle cx="72" cy="24" r="11" fill="${accent}" fill-opacity="0.32"/>
      <path d="M0 56 L16 56 L22 36 L26 36 L30 56 L46 56 L46 46 L62 46 L62 56 L96 56 L96 96 L0 96 Z" fill="#0A1524"/>
      <path d="M24 38 L42 28 L44 31 L27 40" stroke="#94A3B8" stroke-width="1.6" fill="none"/>
      <path d="M0 64 Q24 58 48 64 T96 64 L96 96 L0 96 Z" fill="${accent}" fill-opacity="0.38"/>
      <path d="M0 74 Q24 68 48 74 T96 74" stroke="#E0F2FE" stroke-opacity="0.45" stroke-width="1.4" fill="none"/>
    `;
  } else if (motif === 'west-peaks') {
    sceneSvg = `
      <path d="M0 68 L22 34 L42 54 L64 26 L96 66 L96 96 L0 96 Z" fill="#0D1726"/>
      <path d="M56 36 L64 26 L73 37 L67 39 L64 35 L60 39 Z" fill="#E2E8F0" fill-opacity="0.72"/>
      <path d="M0 72 L30 58 L54 70 L78 55 L96 68 L96 96 L0 96 Z" fill="${accent}" fill-opacity="0.28"/>
    `;
  } else if (motif === 'industrial') {
    sceneSvg = `
      <path d="M0 60 L14 60 L14 34 L20 34 L20 60 L28 60 L28 28 L34 28 L34 60 L46 60 L46 42 L68 42 L68 60 L76 60 L76 36 L82 36 L82 60 L96 60 L96 96 L0 96 Z" fill="#0A111C"/>
      <circle cx="31" cy="20" r="6" fill="${accent}" fill-opacity="0.25"/>
      <circle cx="79" cy="26" r="5" fill="${accent}" fill-opacity="0.2"/>
      <rect x="49" y="47" width="4" height="4" fill="${accent}"/>
      <rect x="57" y="47" width="4" height="4" fill="${accent}"/>
    `;
  } else if (motif === 'steppe-front') {
    sceneSvg = `
      <circle cx="48" cy="46" r="24" stroke="${accent}" stroke-opacity="0.4" stroke-width="1.4" fill="none"/>
      <circle cx="48" cy="46" r="14" stroke="${accent}" stroke-opacity="0.6" stroke-width="1.2" fill="none"/>
      <path d="M48 46 L68 30" stroke="${accent}" stroke-width="2" stroke-linecap="round"/>
      <path d="M0 66 Q48 56 96 68 L96 96 L0 96 Z" fill="#0A121D"/>
    `;
  } else {
    sceneSvg = `
      <circle cx="48" cy="42" r="26" stroke="${accent}" stroke-opacity="0.34" stroke-width="1.4" fill="none"/>
      <circle cx="48" cy="42" r="16" stroke="${accent}" stroke-opacity="0.52" stroke-width="1.2" fill="none"/>
      <path d="M48 42 L67 24" stroke="${accent}" stroke-width="2" stroke-linecap="round"/>
      <path d="M0 62 L12 62 L12 48 L22 48 L22 62 L30 62 L30 40 L42 40 L42 62 L56 62 L56 44 L66 44 L66 62 L76 62 L76 50 L86 50 L86 62 L96 62 L96 96 L0 96 Z" fill="#09101B"/>
    `;
  }

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96" viewBox="0 0 96 96">
    <defs>
      <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="${bgTop}"/>
        <stop offset="100%" stop-color="${bgBottom}"/>
      </linearGradient>
    </defs>
    <rect width="96" height="96" fill="url(#g)"/>
    ${sceneSvg}
    <rect x="6" y="70" width="84" height="20" rx="4" fill="#050912" fill-opacity="0.72"/>
    <text x="48" y="84" text-anchor="middle" font-family="Arial, sans-serif" font-weight="700" font-size="13" fill="#F8FAFC" letter-spacing="1">${tag}</text>
  </svg>`;

  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

interface RawChannelSpec {
  oblast: string;
  title: string;
  shortTitle: string;
  handle: string;
  tag: string;
  subscribersLabel: string;
  bgTop: string;
  bgBottom: string;
  accent: string;
  motif: TelegramSceneMotif;
  isNational?: boolean;
}

export const NATIONAL_UA_OBLAST_KEY = 'Вся Україна';
export const NATIONAL_RU_OBLAST_KEY = 'Вся Россия';

const RAW_CHANNELS: RawChannelSpec[] = [
  { oblast: NATIONAL_UA_OBLAST_KEY, title: 'Мониторинг Украины | Все цели', shortTitle: 'Вся Украина', handle: '@ukraine_radar_all', tag: 'УКРАИНА', subscribersLabel: '1.2M', bgTop: '#0284C7', bgBottom: '#071426', accent: '#FACC15', motif: 'radar-city', isNational: true },
  { oblast: 'м. Київ', title: 'Киев INFO | Радар ППО', shortTitle: 'Киев INFO', handle: '@kyiv_radar_info', tag: 'КИЕВ', subscribersLabel: '542K', bgTop: '#1D4ED8', bgBottom: '#0B1324', accent: '#38BDF8', motif: 'kyiv-river' },
  { oblast: 'Київська область', title: 'Киевщина | Воздушная тревога', shortTitle: 'Киевщина', handle: '@kyiv_obl_sky', tag: 'КВ·ОБЛ', subscribersLabel: '218K', bgTop: '#0369A1', bgBottom: '#08121E', accent: '#7DD3FC', motif: 'radar-city' },
  { oblast: 'Харківська область', title: 'Харьков | Где летит?', shortTitle: 'Харьков ППО', handle: '@kharkiv_where_fly', tag: 'ХАРЬКОВ', subscribersLabel: '384K', bgTop: '#B91C1C', bgBottom: '#130A12', accent: '#FCA5A5', motif: 'industrial' },
  { oblast: 'Дніпропетровська область', title: 'Днепр Оперативный | ППО', shortTitle: 'Днепр ППО', handle: '@dnipro_pvo_live', tag: 'ДНЕПР', subscribersLabel: '312K', bgTop: '#0F766E', bgBottom: '#08141A', accent: '#5EEAD4', motif: 'kyiv-river' },
  { oblast: 'Одеська область', title: 'Одесса INFO | Море и Небо', shortTitle: 'Одесса INFO', handle: '@odesa_sky_monitor', tag: 'ОДЕССА', subscribersLabel: '346K', bgTop: '#1E40AF', bgBottom: '#061423', accent: '#60A5FA', motif: 'sea-port' },
  { oblast: 'Запорізька область', title: 'Запорожье | Почему тревога?', shortTitle: 'Запорожье', handle: '@zp_alarm_radar', tag: 'ЗП', subscribersLabel: '204K', bgTop: '#B45309', bgBottom: '#140E08', accent: '#FCD34D', motif: 'industrial' },
  { oblast: 'Миколаївська область', title: 'Николаевский Монитор', shortTitle: 'Николаев', handle: '@niko_monitor_sky', tag: 'НИКО', subscribersLabel: '465K', bgTop: '#0E7490', bgBottom: '#08131E', accent: '#22D3EE', motif: 'sea-port' },
  { oblast: 'Полтавська область', title: 'Полтава | Радар Онлайн', shortTitle: 'Полтава', handle: '@poltava_radar_24', tag: 'ПОЛТ', subscribersLabel: '154K', bgTop: '#4338CA', bgBottom: '#0C0E20', accent: '#A5B4FC', motif: 'radar-city' },
  { oblast: 'Сумська область', title: 'Сумы | Граница и Небо', shortTitle: 'Сумы Небо', handle: '@sumy_border_sky', tag: 'СУМЫ', subscribersLabel: '176K', bgTop: '#991B1B', bgBottom: '#140B10', accent: '#F87171', motif: 'steppe-front' },
  { oblast: 'Чернігівська область', title: 'Чернигов | Северный Радар', shortTitle: 'Чернигов', handle: '@chernihiv_north', tag: 'ЧЕРН', subscribersLabel: '139K', bgTop: '#1E3A8A', bgBottom: '#09101D', accent: '#93C5FD', motif: 'radar-city' },
  { oblast: 'Черкаська область', title: 'Черкассы | Почему тревога?', shortTitle: 'Черкассы', handle: '@cherkasy_pvo_live', tag: 'ЧЕРК', subscribersLabel: '122K', bgTop: '#047857', bgBottom: '#071411', accent: '#6EE7B7', motif: 'kyiv-river' },
  { oblast: 'Житомирська область', title: 'Житомир INFO | ППО', shortTitle: 'Житомир', handle: '@zhytomyr_sky_radar', tag: 'ЖИТ', subscribersLabel: '114K', bgTop: '#3730A3', bgBottom: '#0B0D1D', accent: '#818CF8', motif: 'radar-city' },
  { oblast: 'Вінницька область', title: 'Винница | Подолье Монитор', shortTitle: 'Винница', handle: '@vinnytsia_radar', tag: 'ВИНН', subscribersLabel: '131K', bgTop: '#0369A1', bgBottom: '#09131F', accent: '#38BDF8', motif: 'radar-city' },
  { oblast: 'Кіровоградська область', title: 'Кропивницкий | Центр ППО', shortTitle: 'Кропивницкий', handle: '@krop_center_pvo', tag: 'КРОП', subscribersLabel: '98K', bgTop: '#6D28D9', bgBottom: '#100B1F', accent: '#C4B5FD', motif: 'steppe-front' },
  { oblast: 'Хмельницька область', title: 'Хмельницкий | Радар Запад', shortTitle: 'Хмельницкий', handle: '@khmel_sky_watch', tag: 'ХМЕЛ', subscribersLabel: '119K', bgTop: '#0F766E', bgBottom: '#091519', accent: '#2DD4BF', motif: 'radar-city' },
  { oblast: 'Рівненська область', title: 'Ровно | Полесье Тревога', shortTitle: 'Ровно', handle: '@rivne_polissya', tag: 'РОВНО', subscribersLabel: '92K', bgTop: '#1D4ED8', bgBottom: '#0A1120', accent: '#60A5FA', motif: 'west-peaks' },
  { oblast: 'Волинська область', title: 'Луцк | Волынь Монитор', shortTitle: 'Луцк', handle: '@lutsk_volyn_sky', tag: 'ЛУЦК', subscribersLabel: '85K', bgTop: '#0284C7', bgBottom: '#08131E', accent: '#7DD3FC', motif: 'radar-city' },
  { oblast: 'Львівська область', title: 'Львовский Радар | ППО', shortTitle: 'Львов', handle: '@lviv_radar_pvo', tag: 'ЛЬВОВ', subscribersLabel: '264K', bgTop: '#1D4ED8', bgBottom: '#0B1224', accent: '#93C5FD', motif: 'west-peaks' },
  { oblast: 'Тернопільська область', title: 'Тернополь | Воздух 24/7', shortTitle: 'Тернополь', handle: '@ternopil_air', tag: 'ТЕРН', subscribersLabel: '79K', bgTop: '#4F46E5', bgBottom: '#0D0E20', accent: '#A5B4FC', motif: 'west-peaks' },
  { oblast: 'Івано-Франківська область', title: 'Франковск | Карпаты Небо', shortTitle: 'Франковск', handle: '@if_karpaty_sky', tag: 'ИВ-ФР', subscribersLabel: '94K', bgTop: '#0369A1', bgBottom: '#091421', accent: '#38BDF8', motif: 'west-peaks' },
  { oblast: 'Чернівецька область', title: 'Черновцы | Буковина Радар', shortTitle: 'Черновцы', handle: '@chernivtsi_pvo', tag: 'ЧЕРНВ', subscribersLabel: '67K', bgTop: '#047857', bgBottom: '#081612', accent: '#34D399', motif: 'west-peaks' },
  { oblast: 'Закарпатська область', title: 'Ужгород | Закарпатье Небо', shortTitle: 'Закарпатье', handle: '@zakarpattia_radar', tag: 'УЖГ', subscribersLabel: '74K', bgTop: '#0E7490', bgBottom: '#071419', accent: '#67E8F9', motif: 'west-peaks' },
  { oblast: 'Херсонська область', title: 'Херсон | Южный Фронт ППО', shortTitle: 'Херсон', handle: '@kherson_south_sky', tag: 'ХЕРС', subscribersLabel: '126K', bgTop: '#C2410C', bgBottom: '#160D09', accent: '#FDBA74', motif: 'steppe-front' },
  { oblast: 'Донецька область', title: 'Донбасс | Небо и Фронт', shortTitle: 'Донбасс', handle: '@donbas_sky_watch', tag: 'ДОНБ', subscribersLabel: '148K', bgTop: '#9A3412', bgBottom: '#140B09', accent: '#FB923C', motif: 'industrial' },
  { oblast: 'Луганська область', title: 'Луганск | Восток Монитор', shortTitle: 'Луганск', handle: '@luhansk_east_sky', tag: 'ЛУГ', subscribersLabel: '71K', bgTop: '#7C2D12', bgBottom: '#120A08', accent: '#FDBA74', motif: 'steppe-front' },
  { oblast: 'АР Крим', title: 'Крымский Ветер | Небо', shortTitle: 'Крымский Ветер', handle: '@crimea_wind_sky', tag: 'КРЫМ', subscribersLabel: '234K', bgTop: '#0369A1', bgBottom: '#071422', accent: '#38BDF8', motif: 'sea-port' },
  { oblast: 'м. Севастополь', title: 'Севастополь | Бухта Радар', shortTitle: 'Севастополь', handle: '@sevastopol_radar', tag: 'СЕВ', subscribersLabel: '151K', bgTop: '#1E40AF', bgBottom: '#071222', accent: '#60A5FA', motif: 'sea-port' },
];

export const UKRAINE_TELEGRAM_CHANNELS: TelegramChannelMeta[] = RAW_CHANNELS.map((c) => ({
  country: 'UA' as const,
  oblast: c.oblast,
  title: c.title,
  shortTitle: c.shortTitle,
  handle: c.handle,
  tag: c.tag,
  subscribersLabel: c.subscribersLabel,
  avatarUrl: buildChannelAvatarDataUri(c),
  isNational: c.isNational,
}));

const RUSSIA_RAW_CHANNELS: RawChannelSpec[] = [
  { oblast: NATIONAL_RU_OBLAST_KEY, title: 'Мониторинг РФ | Все цели ПВО', shortTitle: 'Вся Россия', handle: '@russia_pvo_all', tag: 'РОССИЯ', subscribersLabel: '980K', bgTop: '#991B1B', bgBottom: '#0B111E', accent: '#38BDF8', motif: 'radar-city', isNational: true },
  { oblast: 'Крым', title: 'Крым | ПВО и Монитор', shortTitle: 'Крым ПВО', handle: '@crimea_pvo_monitor', tag: 'КРЫМ', subscribersLabel: '364K', bgTop: '#0369A1', bgBottom: '#071422', accent: '#38BDF8', motif: 'sea-port' },
  { oblast: 'Луганск', title: 'Луганск | ПВО и Обстановка', shortTitle: 'Луганск ПВО', handle: '@luhansk_pvo_live', tag: 'ЛНР', subscribersLabel: '182K', bgTop: '#9A3412', bgBottom: '#140B09', accent: '#FB923C', motif: 'steppe-front' },
  { oblast: 'Белгородская область', title: 'Белгород | Тревога и ПВО', shortTitle: 'Белгород', handle: '@belgorod_pvo_live', tag: 'БЕЛГ', subscribersLabel: '412K', bgTop: '#B91C1C', bgBottom: '#130A12', accent: '#FCA5A5', motif: 'steppe-front' },
  { oblast: 'Курская область', title: 'Курск | Монитор Небо', shortTitle: 'Курск', handle: '@kursk_sky_watch', tag: 'КУРСК', subscribersLabel: '328K', bgTop: '#991B1B', bgBottom: '#140B10', accent: '#F87171', motif: 'steppe-front' },
  { oblast: 'Брянская область', title: 'Брянск | Воздух и ПВО', shortTitle: 'Брянск', handle: '@bryansk_air_24', tag: 'БРЯН', subscribersLabel: '245K', bgTop: '#C2410C', bgBottom: '#160D09', accent: '#FDBA74', motif: 'radar-city' },
  { oblast: 'Воронежская область', title: 'Воронеж | Радар ПВО', shortTitle: 'Воронеж', handle: '@voronezh_radar', tag: 'ВОРНЖ', subscribersLabel: '289K', bgTop: '#1E40AF', bgBottom: '#081220', accent: '#60A5FA', motif: 'radar-city' },
  { oblast: 'Ростовская область', title: 'Ростов-на-Дону | Небо Юга', shortTitle: 'Ростов', handle: '@rostov_sky_south', tag: 'РОСТОВ', subscribersLabel: '356K', bgTop: '#0F766E', bgBottom: '#08141A', accent: '#5EEAD4', motif: 'industrial' },
  { oblast: 'Краснодарский край', title: 'Кубань | Краснодар ПВО', shortTitle: 'Краснодар', handle: '@kuban_pvo_monitor', tag: 'КУБАНЬ', subscribersLabel: '374K', bgTop: '#0369A1', bgBottom: '#071422', accent: '#38BDF8', motif: 'sea-port' },
  { oblast: 'Волгоградская область', title: 'Волгоград | Мониторинг', shortTitle: 'Волгоград', handle: '@volgograd_sky', tag: 'ВОЛГ', subscribersLabel: '198K', bgTop: '#B45309', bgBottom: '#140E08', accent: '#FCD34D', motif: 'kyiv-river' },
  { oblast: 'Саратовская область', title: 'Саратов / Энгельс | ПВО', shortTitle: 'Саратов', handle: '@saratov_engels_pvo', tag: 'САРАТ', subscribersLabel: '215K', bgTop: '#4338CA', bgBottom: '#0C0E20', accent: '#A5B4FC', motif: 'industrial' },
  { oblast: 'Орловская область', title: 'Орёл | Радар Области', shortTitle: 'Орёл', handle: '@orel_radar_info', tag: 'ОРЁЛ', subscribersLabel: '142K', bgTop: '#1D4ED8', bgBottom: '#0B1324', accent: '#7DD3FC', motif: 'radar-city' },
  { oblast: 'Липецкая область', title: 'Липецк | Воздушная тревога', shortTitle: 'Липецк', handle: '@lipetsk_air_alert', tag: 'ЛИПЕЦК', subscribersLabel: '164K', bgTop: '#9A3412', bgBottom: '#140B09', accent: '#FB923C', motif: 'industrial' },
  { oblast: 'Тульская область', title: 'Тула | Монитор Неба', shortTitle: 'Тула', handle: '@tula_pvo_radar', tag: 'ТУЛА', subscribersLabel: '172K', bgTop: '#047857', bgBottom: '#071411', accent: '#6EE7B7', motif: 'industrial' },
  { oblast: 'Калужская область', title: 'Калуга | ПВО Онлайн', shortTitle: 'Калуга', handle: '@kaluga_sky_24', tag: 'КАЛУГА', subscribersLabel: '149K', bgTop: '#3730A3', bgBottom: '#0B0D1D', accent: '#818CF8', motif: 'radar-city' },
  { oblast: 'Рязанская область', title: 'Рязань | Сводка ПВО', shortTitle: 'Рязань', handle: '@ryazan_pvo', tag: 'РЯЗАНЬ', subscribersLabel: '138K', bgTop: '#0E7490', bgBottom: '#08131E', accent: '#22D3EE', motif: 'radar-city' },
  { oblast: 'Тамбовская область', title: 'Тамбов | Контроль Неба', shortTitle: 'Тамбов', handle: '@tambov_sky', tag: 'ТАМБОВ', subscribersLabel: '112K', bgTop: '#6D28D9', bgBottom: '#100B1F', accent: '#C4B5FD', motif: 'steppe-front' },
  { oblast: 'Смоленская область', title: 'Смоленск | Запад ПВО', shortTitle: 'Смоленск', handle: '@smolensk_pvo', tag: 'СМОЛ', subscribersLabel: '129K', bgTop: '#1E3A8A', bgBottom: '#09101D', accent: '#93C5FD', motif: 'radar-city' },
  { oblast: 'Тверская область', title: 'Тверь | Монитор Неба', shortTitle: 'Тверь', handle: '@tver_sky_radar', tag: 'ТВЕРЬ', subscribersLabel: '118K', bgTop: '#0369A1', bgBottom: '#09131F', accent: '#38BDF8', motif: 'kyiv-river' },
  { oblast: 'Московская область', title: 'Подмосковье | Радар ПВО', shortTitle: 'Подмосковье', handle: '@msk_oblast_pvo', tag: 'МОС·ОБЛ', subscribersLabel: '485K', bgTop: '#1D4ED8', bgBottom: '#0B1324', accent: '#38BDF8', motif: 'radar-city' },
  { oblast: 'г. Москва', title: 'Москва | Воздушный Радар', shortTitle: 'Москва', handle: '@moscow_sky_live', tag: 'МОСКВА', subscribersLabel: '790K', bgTop: '#1E40AF', bgBottom: '#070E1E', accent: '#60A5FA', motif: 'kyiv-river' },
  { oblast: 'Ленинградская область', title: 'Ленобласть | Северо-Запад', shortTitle: 'Ленобласть', handle: '@lenobl_sky', tag: 'ЛЕНОБЛ', subscribersLabel: '234K', bgTop: '#0E7490', bgBottom: '#071419', accent: '#67E8F9', motif: 'sea-port' },
  { oblast: 'г. Санкт-Петербург', title: 'Петербург | Небо и ПВО', shortTitle: 'Петербург', handle: '@spb_pvo_watch', tag: 'СПБ', subscribersLabel: '420K', bgTop: '#0369A1', bgBottom: '#061423', accent: '#7DD3FC', motif: 'sea-port' },
  { oblast: 'Псковская область', title: 'Псков | Граница ПВО', shortTitle: 'Псков', handle: '@pskov_pvo_live', tag: 'ПСКОВ', subscribersLabel: '124K', bgTop: '#4F46E5', bgBottom: '#0D0E20', accent: '#A5B4FC', motif: 'radar-city' },
  { oblast: 'Нижегородская область', title: 'Нижний Новгород | ПВО', shortTitle: 'Н. Новгород', handle: '@nn_pvo_radar', tag: 'НИЖН', subscribersLabel: '205K', bgTop: '#0F766E', bgBottom: '#091519', accent: '#2DD4BF', motif: 'industrial' },
  { oblast: 'Татарстан', title: 'Татарстан | Казань Небо', shortTitle: 'Татарстан', handle: '@tatarstan_sky', tag: 'КАЗАНЬ', subscribersLabel: '268K', bgTop: '#047857', bgBottom: '#081612', accent: '#34D399', motif: 'industrial' },
  { oblast: 'Самарская область', title: 'Самара | Поволжье ПВО', shortTitle: 'Самара', handle: '@samara_pvo_live', tag: 'САМАРА', subscribersLabel: '186K', bgTop: '#0284C7', bgBottom: '#08131E', accent: '#7DD3FC', motif: 'kyiv-river' },
  { oblast: 'Ульяновская область', title: 'Ульяновск | Монитор', shortTitle: 'Ульяновск', handle: '@ulyanovsk_sky', tag: 'УЛЬЯН', subscribersLabel: '94K', bgTop: '#3730A3', bgBottom: '#0B0D1D', accent: '#818CF8', motif: 'radar-city' },
  { oblast: 'Пензенская область', title: 'Пенза | Небо и ПВО', shortTitle: 'Пенза', handle: '@penza_pvo', tag: 'ПЕНЗА', subscribersLabel: '89K', bgTop: '#4338CA', bgBottom: '#0C0E20', accent: '#A5B4FC', motif: 'radar-city' },
  { oblast: 'Ярославская область', title: 'Ярославль | ПВО', shortTitle: 'Ярославль', handle: '@yaroslavl_pvo', tag: 'ЯРОСЛ', subscribersLabel: '108K', bgTop: '#1D4ED8', bgBottom: '#0A1120', accent: '#60A5FA', motif: 'kyiv-river' },
  { oblast: 'Новгородская область', title: 'Новгород | Радар ПВО', shortTitle: 'В. Новгород', handle: '@novgorod_sky', tag: 'НОВГ', subscribersLabel: '78K', bgTop: '#0E7490', bgBottom: '#08131E', accent: '#22D3EE', motif: 'radar-city' },
  { oblast: 'Астраханская область', title: 'Астрахань | Каспий ПВО', shortTitle: 'Астрахань', handle: '@astrakhan_pvo', tag: 'АСТР', subscribersLabel: '115K', bgTop: '#B45309', bgBottom: '#140E08', accent: '#FCD34D', motif: 'sea-port' },
  { oblast: 'Ставропольский край', title: 'Ставрополье | Кавказ ПВО', shortTitle: 'Ставрополье', handle: '@stavropol_pvo', tag: 'СТАВР', subscribersLabel: '144K', bgTop: '#047857', bgBottom: '#071411', accent: '#6EE7B7', motif: 'west-peaks' },
  { oblast: 'Республика Северная Осетия-Алания', title: 'Сев. Осетия | Моздок ПВО', shortTitle: 'Сев. Осетия', handle: '@alania_pvo', tag: 'ОСЕТИЯ', subscribersLabel: '92K', bgTop: '#0369A1', bgBottom: '#091421', accent: '#38BDF8', motif: 'west-peaks' },
  { oblast: 'Мурманская область', title: 'Мурманск | Заполярье ПВО', shortTitle: 'Мурманск', handle: '@murmansk_pvo', tag: 'МУРМ', subscribersLabel: '121K', bgTop: '#1E3A8A', bgBottom: '#071222', accent: '#93C5FD', motif: 'sea-port' },
  { oblast: 'Калининградская область', title: 'Калининград | Балтика', shortTitle: 'Калининград', handle: '@kaliningrad_pvo', tag: 'КАЛИН', subscribersLabel: '158K', bgTop: '#0E7490', bgBottom: '#071422', accent: '#67E8F9', motif: 'sea-port' },
  { oblast: 'Адыгея', title: 'Адыгея | Монитор ПВО', shortTitle: 'Адыгея', handle: '@adygea_pvo', tag: 'АДЫГ', subscribersLabel: '64K', bgTop: '#047857', bgBottom: '#081612', accent: '#34D399', motif: 'west-peaks' },
  { oblast: 'Чувашия', title: 'Чувашия | Чебоксары ПВО', shortTitle: 'Чувашия', handle: '@chuvashia_pvo', tag: 'ЧУВАШ', subscribersLabel: '82K', bgTop: '#0F766E', bgBottom: '#08141A', accent: '#5EEAD4', motif: 'industrial' },
  { oblast: 'Мордовия', title: 'Мордовия | Саранск ПВО', shortTitle: 'Мордовия', handle: '@mordovia_pvo', tag: 'САРАНСК', subscribersLabel: '76K', bgTop: '#6D28D9', bgBottom: '#100B1F', accent: '#C4B5FD', motif: 'radar-city' },
  { oblast: 'Республика Башкортостан', title: 'Башкортостан | Уфа ПВО', shortTitle: 'Башкортостан', handle: '@ufa_pvo_live', tag: 'УФА', subscribersLabel: '194K', bgTop: '#047857', bgBottom: '#071411', accent: '#6EE7B7', motif: 'industrial' },
  { oblast: 'Ивановская область', title: 'Иваново | Монитор Неба', shortTitle: 'Иваново', handle: '@ivanovo_pvo', tag: 'ИВАН', subscribersLabel: '88K', bgTop: '#1D4ED8', bgBottom: '#0A1120', accent: '#60A5FA', motif: 'radar-city' },
  { oblast: 'Владимирская область', title: 'Владимир | Небо ПВО', shortTitle: 'Владимир', handle: '@vladimir_pvo', tag: 'ВЛАД', subscribersLabel: '96K', bgTop: '#4338CA', bgBottom: '#0C0E20', accent: '#A5B4FC', motif: 'radar-city' },
  { oblast: 'Костромская область', title: 'Кострома | ПВО', shortTitle: 'Кострома', handle: '@kostroma_pvo', tag: 'КОСТР', subscribersLabel: '71K', bgTop: '#0E7490', bgBottom: '#08131E', accent: '#22D3EE', motif: 'kyiv-river' },
  { oblast: 'Вологодская область', title: 'Вологда | Север ПВО', shortTitle: 'Вологда', handle: '@vologda_sky', tag: 'ВОЛОГ', subscribersLabel: '84K', bgTop: '#0369A1', bgBottom: '#091421', accent: '#38BDF8', motif: 'radar-city' },
  { oblast: 'Карелия', title: 'Карелия | Небо и ПВО', shortTitle: 'Карелия', handle: '@karelia_pvo', tag: 'КАРЕЛ', subscribersLabel: '69K', bgTop: '#0F766E', bgBottom: '#091519', accent: '#2DD4BF', motif: 'west-peaks' },
  { oblast: 'Калмыкия', title: 'Калмыкия | Степь ПВО', shortTitle: 'Калмыкия', handle: '@kalmykia_pvo', tag: 'ЭЛИСТА', subscribersLabel: '54K', bgTop: '#B45309', bgBottom: '#140E08', accent: '#FCD34D', motif: 'steppe-front' },
  { oblast: 'Дагестан', title: 'Дагестан | Каспий ПВО', shortTitle: 'Дагестан', handle: '@dagestan_pvo', tag: 'ДАГ', subscribersLabel: '132K', bgTop: '#047857', bgBottom: '#081612', accent: '#34D399', motif: 'sea-port' },
  { oblast: 'Чечня', title: 'Чечня | Грозный ПВО', shortTitle: 'Чечня', handle: '@grozny_pvo', tag: 'ГРОЗН', subscribersLabel: '118K', bgTop: '#0F766E', bgBottom: '#08141A', accent: '#5EEAD4', motif: 'west-peaks' },
  { oblast: 'Карачаево-Черкесия', title: 'КЧР | Черкесск ПВО', shortTitle: 'КЧР', handle: '@kchr_pvo', tag: 'КЧР', subscribersLabel: '48K', bgTop: '#047857', bgBottom: '#071411', accent: '#6EE7B7', motif: 'west-peaks' },
  { oblast: 'Ингушетия', title: 'Ингушетия | Монитор ПВО', shortTitle: 'Ингушетия', handle: '@ingushetia_pvo', tag: 'ИНГУШ', subscribersLabel: '46K', bgTop: '#0F766E', bgBottom: '#08141A', accent: '#5EEAD4', motif: 'west-peaks' },
  { oblast: 'Кабардино-Балкария', title: 'КБР | Нальчик ПВО', shortTitle: 'КБР', handle: '@kbr_pvo_live', tag: 'КБР', subscribersLabel: '74K', bgTop: '#0369A1', bgBottom: '#091421', accent: '#38BDF8', motif: 'west-peaks' },
  { oblast: 'Архангельская область', title: 'Архангельск | Север ПВО', shortTitle: 'Архангельск', handle: '@arkhangelsk_pvo', tag: 'АРХАНГ', subscribersLabel: '91K', bgTop: '#1E3A8A', bgBottom: '#071222', accent: '#93C5FD', motif: 'sea-port' },
  { oblast: 'Ненецкий автономный округ', title: 'НАО | Нарьян-Мар ПВО', shortTitle: 'Ненецкий АО', handle: '@nao_pvo', tag: 'НАО', subscribersLabel: '32K', bgTop: '#0E7490', bgBottom: '#071419', accent: '#67E8F9', motif: 'sea-port' },
  { oblast: 'Республика Коми', title: 'Коми | Сыктывкар ПВО', shortTitle: 'Коми', handle: '@komi_sky_pvo', tag: 'КОМИ', subscribersLabel: '78K', bgTop: '#0F766E', bgBottom: '#091519', accent: '#2DD4BF', motif: 'industrial' },
  { oblast: 'Кировская область', title: 'Киров | Вятка ПВО', shortTitle: 'Киров', handle: '@kirov_pvo', tag: 'КИРОВ', subscribersLabel: '86K', bgTop: '#1D4ED8', bgBottom: '#0A1120', accent: '#60A5FA', motif: 'radar-city' },
  { oblast: 'Марий Эл', title: 'Марий Эл | Небо ПВО', shortTitle: 'Марий Эл', handle: '@mariel_pvo', tag: 'МАРИЙ', subscribersLabel: '57K', bgTop: '#047857', bgBottom: '#081612', accent: '#34D399', motif: 'radar-city' },
  { oblast: 'Удмуртия', title: 'Удмуртия | Ижевск ПВО', shortTitle: 'Удмуртия', handle: '@udmurtia_pvo', tag: 'ИЖЕВСК', subscribersLabel: '134K', bgTop: '#4338CA', bgBottom: '#0C0E20', accent: '#A5B4FC', motif: 'industrial' },
  { oblast: 'Пермский край', title: 'Пермь | Урал ПВО', shortTitle: 'Пермский край', handle: '@perm_pvo_live', tag: 'ПЕРМЬ', subscribersLabel: '162K', bgTop: '#0E7490', bgBottom: '#08131E', accent: '#22D3EE', motif: 'industrial' },
  { oblast: 'Оренбургская область', title: 'Оренбург | Степь ПВО', shortTitle: 'Оренбург', handle: '@orenburg_pvo', tag: 'ОРЕНБ', subscribersLabel: '148K', bgTop: '#B45309', bgBottom: '#140E08', accent: '#FCD34D', motif: 'steppe-front' },
  { oblast: 'Свердловская область', title: 'Екатеринбург | Урал ПВО', shortTitle: 'Свердловская', handle: '@ural_ekb_pvo', tag: 'ЕКБ', subscribersLabel: '245K', bgTop: '#1D4ED8', bgBottom: '#0B1324', accent: '#38BDF8', motif: 'industrial' },
  { oblast: 'Челябинская область', title: 'Челябинск | Юж. Урал ПВО', shortTitle: 'Челябинск', handle: '@chelyabinsk_pvo', tag: 'ЧЕЛЯБ', subscribersLabel: '188K', bgTop: '#9A3412', bgBottom: '#140B09', accent: '#FB923C', motif: 'industrial' },
  { oblast: 'Курганская область', title: 'Курган | Зауралье ПВО', shortTitle: 'Курган', handle: '@kurgan_pvo', tag: 'КУРГАН', subscribersLabel: '68K', bgTop: '#6D28D9', bgBottom: '#100B1F', accent: '#C4B5FD', motif: 'steppe-front' },
  { oblast: 'Тюменская область', title: 'Тюмень | Сибирь ПВО', shortTitle: 'Тюмень', handle: '@tyumen_pvo', tag: 'ТЮМЕНЬ', subscribersLabel: '142K', bgTop: '#0369A1', bgBottom: '#09131F', accent: '#38BDF8', motif: 'industrial' },
  { oblast: 'Ханты-Мансийский автономный округ — Югра', title: 'ХМАО Югра | Монитор ПВО', shortTitle: 'ХМАО — Югра', handle: '@yugra_pvo', tag: 'ЮГРА', subscribersLabel: '116K', bgTop: '#0F766E', bgBottom: '#08141A', accent: '#5EEAD4', motif: 'industrial' },
  { oblast: 'Ямало-Ненецкий автономный округ', title: 'Ямал | Салехард ПВО', shortTitle: 'ЯНАО', handle: '@yamal_pvo', tag: 'ЯМАЛ', subscribersLabel: '64K', bgTop: '#1E3A8A', bgBottom: '#071222', accent: '#93C5FD', motif: 'sea-port' },
  { oblast: 'Омская область', title: 'Омск | Иртыш ПВО', shortTitle: 'Омск', handle: '@omsk_pvo_live', tag: 'ОМСК', subscribersLabel: '139K', bgTop: '#4F46E5', bgBottom: '#0D0E20', accent: '#A5B4FC', motif: 'industrial' },
  { oblast: 'Томская область', title: 'Томск | Сибирь ПВО', shortTitle: 'Томск', handle: '@tomsk_pvo', tag: 'ТОМСК', subscribersLabel: '92K', bgTop: '#047857', bgBottom: '#071411', accent: '#6EE7B7', motif: 'radar-city' },
  { oblast: 'Новосибирская область', title: 'Новосибирск | Сибирь ПВО', shortTitle: 'Новосибирск', handle: '@nsk_pvo_radar', tag: 'НСК', subscribersLabel: '218K', bgTop: '#1D4ED8', bgBottom: '#0B1324', accent: '#7DD3FC', motif: 'industrial' },
  { oblast: 'Кемеровская область', title: 'Кузбасс | Кемерово ПВО', shortTitle: 'Кузбасс', handle: '@kuzbass_pvo', tag: 'КУЗБАСС', subscribersLabel: '126K', bgTop: '#9A3412', bgBottom: '#140B09', accent: '#FB923C', motif: 'industrial' },
  { oblast: 'Алтайский край', title: 'Барнаул | Алтай ПВО', shortTitle: 'Алтайский край', handle: '@altai_krai_pvo', tag: 'АЛТАЙ', subscribersLabel: '104K', bgTop: '#B45309', bgBottom: '#140E08', accent: '#FCD34D', motif: 'steppe-front' },
  { oblast: 'Республика Алтай', title: 'Горный Алтай | ПВО', shortTitle: 'Респ. Алтай', handle: '@gorny_altai_pvo', tag: 'Г·АЛТ', subscribersLabel: '39K', bgTop: '#047857', bgBottom: '#081612', accent: '#34D399', motif: 'west-peaks' },
  { oblast: 'Хакасия', title: 'Хакасия | Абакан ПВО', shortTitle: 'Хакасия', handle: '@khakassia_pvo', tag: 'ХАКАС', subscribersLabel: '52K', bgTop: '#0E7490', bgBottom: '#08131E', accent: '#22D3EE', motif: 'west-peaks' },
  { oblast: 'Тыва', title: 'Тыва | Кызыл ПВО', shortTitle: 'Тыва', handle: '@tyva_pvo', tag: 'ТЫВА', subscribersLabel: '38K', bgTop: '#B45309', bgBottom: '#140E08', accent: '#FCD34D', motif: 'west-peaks' },
  { oblast: 'Красноярский край', title: 'Красноярск | Енисей ПВО', shortTitle: 'Красноярск', handle: '@krasnoyarsk_pvo', tag: 'КРАСН', subscribersLabel: '184K', bgTop: '#0369A1', bgBottom: '#091421', accent: '#38BDF8', motif: 'industrial' },
  { oblast: 'Иркутская область', title: 'Иркутск | Байкал ПВО', shortTitle: 'Иркутск', handle: '@irkutsk_pvo_live', tag: 'ИРКУТ', subscribersLabel: '152K', bgTop: '#1E40AF', bgBottom: '#070E1E', accent: '#60A5FA', motif: 'west-peaks' },
  { oblast: 'Бурятия', title: 'Бурятия | Улан-Удэ ПВО', shortTitle: 'Бурятия', handle: '@buryatia_pvo', tag: 'БУРЯТ', subscribersLabel: '74K', bgTop: '#0F766E', bgBottom: '#091519', accent: '#2DD4BF', motif: 'west-peaks' },
  { oblast: 'Забайкальский край', title: 'Забайкалье | Чита ПВО', shortTitle: 'Забайкалье', handle: '@chita_pvo', tag: 'ЧИТА', subscribersLabel: '69K', bgTop: '#6D28D9', bgBottom: '#100B1F', accent: '#C4B5FD', motif: 'steppe-front' },
  { oblast: 'Амурская область', title: 'Благовещенск | Амур ПВО', shortTitle: 'Амурская обл.', handle: '@amur_pvo', tag: 'АМУР', subscribersLabel: '77K', bgTop: '#0E7490', bgBottom: '#08131E', accent: '#22D3EE', motif: 'kyiv-river' },
  { oblast: 'Якутия', title: 'Якутия | Саха ПВО', shortTitle: 'Якутия', handle: '@yakutia_pvo', tag: 'ЯКУТ', subscribersLabel: '83K', bgTop: '#1E3A8A', bgBottom: '#071222', accent: '#93C5FD', motif: 'radar-city' },
  { oblast: 'Еврейская автономная область', title: 'ЕАО | Биробиджан ПВО', shortTitle: 'ЕАО', handle: '@eao_pvo', tag: 'ЕАО', subscribersLabel: '29K', bgTop: '#4338CA', bgBottom: '#0C0E20', accent: '#A5B4FC', motif: 'radar-city' },
  { oblast: 'Хабаровский край', title: 'Хабаровск | ДВ ПВО', shortTitle: 'Хабаровск', handle: '@khabarovsk_pvo', tag: 'ХАБАР', subscribersLabel: '136K', bgTop: '#0369A1', bgBottom: '#061423', accent: '#7DD3FC', motif: 'kyiv-river' },
  { oblast: 'Приморский край', title: 'Владивосток | Тихий ПВО', shortTitle: 'Приморье', handle: '@primorye_pvo', tag: 'ПРИМ', subscribersLabel: '164K', bgTop: '#0284C7', bgBottom: '#071422', accent: '#38BDF8', motif: 'sea-port' },
  { oblast: 'Сахалинская область', title: 'Сахалин | Остров ПВО', shortTitle: 'Сахалин', handle: '@sakhalin_pvo', tag: 'САХАЛ', subscribersLabel: '72K', bgTop: '#0E7490', bgBottom: '#071422', accent: '#67E8F9', motif: 'sea-port' },
  { oblast: 'Магаданская область', title: 'Магадан | Колыма ПВО', shortTitle: 'Магадан', handle: '@magadan_pvo', tag: 'МАГАД', subscribersLabel: '34K', bgTop: '#1E3A8A', bgBottom: '#071222', accent: '#93C5FD', motif: 'sea-port' },
  { oblast: 'Камчатский край', title: 'Камчатка | ПВО Восток', shortTitle: 'Камчатка', handle: '@kamchatka_pvo', tag: 'КАМЧ', subscribersLabel: '66K', bgTop: '#0369A1', bgBottom: '#071422', accent: '#38BDF8', motif: 'sea-port' },
  { oblast: 'Чукотский автономный округ', title: 'Чукотка | Анадырь ПВО', shortTitle: 'Чукотка', handle: '@chukotka_pvo', tag: 'ЧУКОТ', subscribersLabel: '24K', bgTop: '#0E7490', bgBottom: '#071419', accent: '#67E8F9', motif: 'sea-port' },
];

export const RUSSIA_TELEGRAM_CHANNELS: TelegramChannelMeta[] = RUSSIA_RAW_CHANNELS.map((c) => ({
  country: 'RU' as const,
  oblast: c.oblast,
  title: c.title,
  shortTitle: c.shortTitle,
  handle: c.handle,
  tag: c.tag,
  subscribersLabel: c.subscribersLabel,
  avatarUrl: buildChannelAvatarDataUri(c),
  isNational: c.isNational,
}));

export const ALL_TELEGRAM_CHANNELS: TelegramChannelMeta[] = [
  ...UKRAINE_TELEGRAM_CHANNELS,
  ...RUSSIA_TELEGRAM_CHANNELS,
];

const CHANNEL_BY_OBLAST = new Map<string, TelegramChannelMeta>(
  ALL_TELEGRAM_CHANNELS.map((c) => [c.oblast, c]),
);

export function getTelegramChannelByOblast(oblast: string): TelegramChannelMeta | null {
  return CHANNEL_BY_OBLAST.get(oblast) ?? null;
}

export function resolveTelegramChannelForRegion(
  regionKey: string,
  threatFaction?: 'UA' | 'RU',
): TelegramChannelMeta | null {
  if (threatFaction === 'UA') {
    if (regionKey === 'АР Крим' || regionKey === 'м. Севастополь') {
      return CHANNEL_BY_OBLAST.get('Крым') ?? null;
    }
    if (regionKey === 'Луганська область') {
      return CHANNEL_BY_OBLAST.get('Луганск') ?? null;
    }
  }
  return CHANNEL_BY_OBLAST.get(regionKey) ?? null;
}

const CHANNEL_ANCHOR_COORDS: Record<string, { lat: number; lng: number }> = {
  'м. Київ': { lat: 50.45, lng: 30.52 },
  'Київська область': { lat: 50.25, lng: 30.35 },
  'Харківська область': { lat: 49.99, lng: 36.23 },
  'Дніпропетровська область': { lat: 48.46, lng: 35.05 },
  'Одеська область': { lat: 46.48, lng: 30.72 },
  'Запорізька область': { lat: 47.84, lng: 35.14 },
  'Миколаївська область': { lat: 46.97, lng: 32.0 },
  'Полтавська область': { lat: 49.59, lng: 34.55 },
  'Сумська область': { lat: 50.91, lng: 34.8 },
  'Чернігівська область': { lat: 51.5, lng: 31.29 },
  'Черкаська область': { lat: 49.44, lng: 32.06 },
  'Житомирська область': { lat: 50.25, lng: 28.66 },
  'Вінницька область': { lat: 49.23, lng: 28.47 },
  'Кіровоградська область': { lat: 48.51, lng: 32.26 },
  'Хмельницька область': { lat: 49.42, lng: 26.99 },
  'Рівненська область': { lat: 50.62, lng: 26.25 },
  'Волинська область': { lat: 50.75, lng: 25.32 },
  'Львівська область': { lat: 49.84, lng: 24.03 },
  'Тернопільська область': { lat: 49.55, lng: 25.59 },
  'Івано-Франківська область': { lat: 48.92, lng: 24.71 },
  'Чернівецька область': { lat: 48.29, lng: 25.94 },
  'Закарпатська область': { lat: 48.62, lng: 22.3 },
  'Херсонська область': { lat: 46.64, lng: 32.62 },
  'Донецька область': { lat: 48.02, lng: 37.8 },
  'Луганська область': { lat: 48.57, lng: 39.31 },
  'АР Крим': { lat: 44.95, lng: 34.1 },
  'м. Севастополь': { lat: 44.61, lng: 33.52 },
  'Крым': { lat: 44.95, lng: 34.1 },
  'Луганск': { lat: 48.57, lng: 39.31 },
  'Белгородская область': { lat: 50.6, lng: 36.59 },
  'Курская область': { lat: 51.74, lng: 36.19 },
  'Брянская область': { lat: 53.25, lng: 34.37 },
  'Воронежская область': { lat: 51.67, lng: 39.21 },
  'Ростовская область': { lat: 47.24, lng: 39.72 },
  'Краснодарский край': { lat: 45.04, lng: 38.98 },
  'Волгоградская область': { lat: 48.71, lng: 44.51 },
  'Саратовская область': { lat: 51.53, lng: 46.03 },
  'Орловская область': { lat: 52.97, lng: 36.06 },
  'Липецкая область': { lat: 52.61, lng: 39.59 },
  'Тульская область': { lat: 54.19, lng: 37.62 },
  'Калужская область': { lat: 54.51, lng: 36.26 },
  'Рязанская область': { lat: 54.63, lng: 39.74 },
  'Тамбовская область': { lat: 52.72, lng: 41.45 },
  'Смоленская область': { lat: 54.78, lng: 32.05 },
  'Тверская область': { lat: 56.86, lng: 35.91 },
  'Московская область': { lat: 55.65, lng: 37.6 },
  'г. Москва': { lat: 55.75, lng: 37.62 },
  'Ленинградская область': { lat: 59.85, lng: 30.35 },
  'г. Санкт-Петербург': { lat: 59.93, lng: 30.36 },
  'Псковская область': { lat: 57.82, lng: 28.33 },
  'Нижегородская область': { lat: 56.33, lng: 44.01 },
  'Татарстан': { lat: 55.8, lng: 49.11 },
  'Самарская область': { lat: 53.2, lng: 50.1 },
  'Ульяновская область': { lat: 54.31, lng: 48.4 },
  'Пензенская область': { lat: 53.2, lng: 45.0 },
  'Ярославская область': { lat: 57.63, lng: 39.87 },
  'Новгородская область': { lat: 58.52, lng: 31.27 },
  'Астраханская область': { lat: 46.35, lng: 48.03 },
  'Ставропольский край': { lat: 45.04, lng: 41.97 },
  'Республика Северная Осетия-Алания': { lat: 43.02, lng: 44.68 },
  'Мурманская область': { lat: 68.96, lng: 33.08 },
  'Калининградская область': { lat: 54.71, lng: 20.45 },
  'Адыгея': { lat: 44.61, lng: 40.1 },
  'Чувашия': { lat: 56.13, lng: 47.25 },
  'Мордовия': { lat: 54.18, lng: 45.18 },
  'Республика Башкортостан': { lat: 54.73, lng: 55.96 },
  'Ивановская область': { lat: 57.0, lng: 40.97 },
  'Владимирская область': { lat: 56.13, lng: 40.4 },
  'Костромская область': { lat: 57.77, lng: 40.93 },
  'Вологодская область': { lat: 59.22, lng: 39.89 },
  'Карелия': { lat: 61.78, lng: 34.35 },
  'Калмыкия': { lat: 46.31, lng: 44.26 },
  'Дагестан': { lat: 42.98, lng: 47.5 },
  'Чечня': { lat: 43.32, lng: 45.69 },
  'Карачаево-Черкесия': { lat: 44.22, lng: 42.05 },
  'Ингушетия': { lat: 43.17, lng: 44.81 },
  'Кабардино-Балкария': { lat: 43.48, lng: 43.61 },
  'Архангельская область': { lat: 64.54, lng: 40.54 },
  'Ненецкий автономный округ': { lat: 67.64, lng: 53.0 },
  'Республика Коми': { lat: 61.67, lng: 50.82 },
  'Кировская область': { lat: 58.6, lng: 49.66 },
  'Марий Эл': { lat: 56.63, lng: 47.89 },
  'Удмуртия': { lat: 56.85, lng: 53.21 },
  'Пермский край': { lat: 58.01, lng: 56.25 },
  'Оренбургская область': { lat: 51.77, lng: 55.1 },
  'Свердловская область': { lat: 56.84, lng: 60.6 },
  'Челябинская область': { lat: 55.16, lng: 61.4 },
  'Курганская область': { lat: 55.44, lng: 65.34 },
  'Тюменская область': { lat: 57.15, lng: 65.53 },
  'Ханты-Мансийский автономный округ — Югра': { lat: 61.0, lng: 69.0 },
  'Ямало-Ненецкий автономный округ': { lat: 66.53, lng: 66.6 },
  'Омская область': { lat: 54.99, lng: 73.37 },
  'Томская область': { lat: 56.49, lng: 84.95 },
  'Новосибирская область': { lat: 55.01, lng: 82.93 },
  'Кемеровская область': { lat: 55.35, lng: 86.09 },
  'Алтайский край': { lat: 53.35, lng: 83.77 },
  'Республика Алтай': { lat: 51.96, lng: 85.96 },
  'Хакасия': { lat: 53.72, lng: 91.43 },
  'Тыва': { lat: 51.72, lng: 94.45 },
  'Красноярский край': { lat: 56.02, lng: 92.87 },
  'Иркутская область': { lat: 52.29, lng: 104.3 },
  'Бурятия': { lat: 51.83, lng: 107.58 },
  'Забайкальский край': { lat: 52.03, lng: 113.5 },
  'Амурская область': { lat: 50.29, lng: 127.53 },
  'Якутия': { lat: 62.03, lng: 129.73 },
  'Еврейская автономная область': { lat: 48.79, lng: 132.92 },
  'Хабаровский край': { lat: 48.48, lng: 135.07 },
  'Приморский край': { lat: 43.12, lng: 131.89 },
  'Сахалинская область': { lat: 46.96, lng: 142.73 },
  'Магаданская область': { lat: 59.56, lng: 150.8 },
  'Камчатский край': { lat: 53.02, lng: 158.65 },
  'Чукотский автономный округ': { lat: 64.73, lng: 177.51 },
};

export function findNearestTelegramChannelByCountry(
  lat: number,
  lng: number,
  country: 'UA' | 'RU',
): TelegramChannelMeta {
  const pool = (country === 'RU' ? RUSSIA_TELEGRAM_CHANNELS : UKRAINE_TELEGRAM_CHANNELS).filter(
    (ch) => !ch.isNational,
  );
  let best = pool[0];
  let bestDist = Infinity;
  for (const ch of pool) {
    if (ch.isNational) continue;
    const coords = CHANNEL_ANCHOR_COORDS[ch.oblast];
    if (!coords) continue;
    const d = haversineDistanceKm(lat, lng, coords.lat, coords.lng);
    if (d < bestDist) {
      bestDist = d;
      best = ch;
    }
  }
  return best;
}

export interface SettlementPoint {
  name: string;
  kind: 'г.' | 'пгт' | 'с.';
  lat: number;
  lng: number;
  isMajor?: boolean;
}

// Major cities + 140+ small towns, urban-type settlements (пгт), and villages (с.) across Ukraine
export const UKRAINE_SETTLEMENTS: SettlementPoint[] = [
  // Київ та Київщина
  { name: 'Киев', kind: 'г.', lat: 50.4501, lng: 30.5234, isMajor: true },
  { name: 'Бровары', kind: 'г.', lat: 50.5111, lng: 30.7903 },
  { name: 'Борисполь', kind: 'г.', lat: 50.3526, lng: 30.9551 },
  { name: 'Васильков', kind: 'г.', lat: 50.1774, lng: 30.321 },
  { name: 'Вышгород', kind: 'г.', lat: 50.583, lng: 30.486 },
  { name: 'Ирпень', kind: 'г.', lat: 50.5218, lng: 30.2506 },
  { name: 'Боярка', kind: 'г.', lat: 50.319, lng: 30.296 },
  { name: 'Украинка', kind: 'г.', lat: 50.149, lng: 30.743 },
  { name: 'Обухов', kind: 'г.', lat: 50.11, lng: 30.62 },
  { name: 'Фастов', kind: 'г.', lat: 50.075, lng: 29.918 },
  { name: 'Белая Церковь', kind: 'г.', lat: 49.7968, lng: 30.131 },
  { name: 'Переяслав', kind: 'г.', lat: 50.073, lng: 31.445 },
  { name: 'Яготин', kind: 'г.', lat: 50.257, lng: 31.782 },
  { name: 'Березань', kind: 'г.', lat: 50.308, lng: 31.482 },
  { name: 'Кагарлык', kind: 'г.', lat: 49.863, lng: 30.822 },
  { name: 'Богуслав', kind: 'г.', lat: 49.547, lng: 30.874 },
  { name: 'Тараща', kind: 'г.', lat: 49.561, lng: 30.499 },
  { name: 'Сквира', kind: 'г.', lat: 49.731, lng: 29.666 },
  { name: 'Тетиев', kind: 'г.', lat: 49.371, lng: 29.69 },
  { name: 'Бородянка', kind: 'пгт', lat: 50.644, lng: 29.92 },
  { name: 'Макаров', kind: 'пгт', lat: 50.464, lng: 29.811 },
  { name: 'Иванков', kind: 'пгт', lat: 50.935, lng: 29.898 },
  { name: 'Дымер', kind: 'пгт', lat: 50.783, lng: 30.304 },
  { name: 'Барышевка', kind: 'пгт', lat: 50.359, lng: 31.326 },
  { name: 'Згуровка', kind: 'пгт', lat: 50.492, lng: 31.781 },
  { name: 'Рокитное', kind: 'пгт', lat: 49.688, lng: 30.478 },
  { name: 'Ставище', kind: 'пгт', lat: 49.389, lng: 30.189 },
  { name: 'Клавдиево-Тарасово', kind: 'с.', lat: 50.583, lng: 30.008 },
  { name: 'Вита-Почтовая', kind: 'с.', lat: 50.312, lng: 30.388 },
  { name: 'Вороньков', kind: 'с.', lat: 50.219, lng: 30.896 },

  // Чернігівщина
  { name: 'Чернигов', kind: 'г.', lat: 51.4982, lng: 31.2893, isMajor: true },
  { name: 'Нежин', kind: 'г.', lat: 51.0428, lng: 31.8869 },
  { name: 'Прилуки', kind: 'г.', lat: 50.589, lng: 32.386 },
  { name: 'Бахмач', kind: 'г.', lat: 51.182, lng: 32.833 },
  { name: 'Борзна', kind: 'г.', lat: 51.253, lng: 32.429 },
  { name: 'Мена', kind: 'г.', lat: 51.522, lng: 32.221 },
  { name: 'Корюковка', kind: 'г.', lat: 51.771, lng: 32.253 },
  { name: 'Городня', kind: 'г.', lat: 51.89, lng: 31.595 },
  { name: 'Ичня', kind: 'г.', lat: 50.863, lng: 32.393 },
  { name: 'Бобровица', kind: 'г.', lat: 50.746, lng: 31.394 },
  { name: 'Носовка', kind: 'г.', lat: 50.931, lng: 31.584 },
  { name: 'Остёр', kind: 'г.', lat: 50.949, lng: 30.881 },
  { name: 'Новгород-Северский', kind: 'г.', lat: 52.008, lng: 33.272 },
  { name: 'Сосница', kind: 'пгт', lat: 51.525, lng: 32.499 },
  { name: 'Козелец', kind: 'пгт', lat: 50.913, lng: 31.116 },
  { name: 'Репки', kind: 'пгт', lat: 51.797, lng: 31.089 },
  { name: 'Куликовка', kind: 'пгт', lat: 51.373, lng: 31.646 },
  { name: 'Короп', kind: 'пгт', lat: 51.566, lng: 32.961 },
  { name: 'Варва', kind: 'пгт', lat: 50.495, lng: 32.719 },
  { name: 'Кипти', kind: 'с.', lat: 51.059, lng: 31.163 },

  // Сумщина
  { name: 'Сумы', kind: 'г.', lat: 50.9077, lng: 34.7981, isMajor: true },
  { name: 'Конотоп', kind: 'г.', lat: 51.2392, lng: 33.2044 },
  { name: 'Шостка', kind: 'г.', lat: 51.862, lng: 33.4694 },
  { name: 'Ахтырка', kind: 'г.', lat: 50.309, lng: 34.899 },
  { name: 'Ромны', kind: 'г.', lat: 50.742, lng: 33.488 },
  { name: 'Глухов', kind: 'г.', lat: 51.678, lng: 33.913 },
  { name: 'Лебедин', kind: 'г.', lat: 50.583, lng: 34.488 },
  { name: 'Тростянец', kind: 'г.', lat: 50.481, lng: 34.965 },
  { name: 'Белополье', kind: 'г.', lat: 51.148, lng: 34.307 },
  { name: 'Кролевец', kind: 'г.', lat: 51.552, lng: 33.379 },
  { name: 'Путивль', kind: 'г.', lat: 51.335, lng: 33.868 },
  { name: 'Бурынь', kind: 'г.', lat: 51.196, lng: 33.829 },
  { name: 'Краснополье', kind: 'пгт', lat: 50.771, lng: 35.258 },
  { name: 'Недригайлов', kind: 'пгт', lat: 50.835, lng: 33.878 },
  { name: 'Липовая Долина', kind: 'пгт', lat: 50.562, lng: 33.788 },
  { name: 'Великая Писаревка', kind: 'пгт', lat: 50.422, lng: 35.479 },
  { name: 'Ямполь', kind: 'пгт', lat: 51.946, lng: 33.79 },
  { name: 'Степановка', kind: 'пгт', lat: 50.946, lng: 34.61 },

  // Харківщина
  { name: 'Харьков', kind: 'г.', lat: 49.9935, lng: 36.2304, isMajor: true },
  { name: 'Чугуев', kind: 'г.', lat: 49.835, lng: 36.686 },
  { name: 'Балаклея', kind: 'г.', lat: 49.464, lng: 36.86 },
  { name: 'Лозовая', kind: 'г.', lat: 48.889, lng: 36.316 },
  { name: 'Изюм', kind: 'г.', lat: 49.212, lng: 37.256 },
  { name: 'Богодухов', kind: 'г.', lat: 50.161, lng: 35.524 },
  { name: 'Валки', kind: 'г.', lat: 49.839, lng: 35.619 },
  { name: 'Мерефа', kind: 'г.', lat: 49.814, lng: 36.054 },
  { name: 'Красноград', kind: 'г.', lat: 49.373, lng: 35.456 },
  { name: 'Златополь', kind: 'г.', lat: 49.392, lng: 36.216 },
  { name: 'Барвенково', kind: 'г.', lat: 48.905, lng: 37.018 },
  { name: 'Печенеги', kind: 'пгт', lat: 49.873, lng: 36.939 },
  { name: 'Шевченково', kind: 'пгт', lat: 49.694, lng: 37.172 },
  { name: 'Новая Водолага', kind: 'пгт', lat: 49.719, lng: 35.875 },
  { name: 'Кегичёвка', kind: 'пгт', lat: 49.286, lng: 35.764 },
  { name: 'Сахновщина', kind: 'пгт', lat: 49.149, lng: 35.876 },
  { name: 'Золочев', kind: 'пгт', lat: 50.278, lng: 35.979 },
  { name: 'Старый Салтов', kind: 'пгт', lat: 50.079, lng: 36.798 },

  // Полтавщина
  { name: 'Полтава', kind: 'г.', lat: 49.5883, lng: 34.5514, isMajor: true },
  { name: 'Кременчуг', kind: 'г.', lat: 49.0658, lng: 33.41 },
  { name: 'Миргород', kind: 'г.', lat: 49.9658, lng: 33.6114 },
  { name: 'Лубны', kind: 'г.', lat: 50.016, lng: 32.999 },
  { name: 'Гадяч', kind: 'г.', lat: 50.367, lng: 33.99 },
  { name: 'Зеньков', kind: 'г.', lat: 50.206, lng: 34.365 },
  { name: 'Хорол', kind: 'г.', lat: 49.786, lng: 33.271 },
  { name: 'Пирятин', kind: 'г.', lat: 50.242, lng: 32.51 },
  { name: 'Гребёнка', kind: 'г.', lat: 50.119, lng: 32.437 },
  { name: 'Кобеляки', kind: 'г.', lat: 49.141, lng: 34.201 },
  { name: 'Карловка', kind: 'г.', lat: 49.454, lng: 35.125 },
  { name: 'Глобино', kind: 'г.', lat: 49.389, lng: 33.255 },
  { name: 'Лохвица', kind: 'г.', lat: 50.358, lng: 33.268 },
  { name: 'Диканька', kind: 'пгт', lat: 49.821, lng: 34.533 },
  { name: 'Опошня', kind: 'пгт', lat: 49.957, lng: 34.614 },
  { name: 'Шишаки', kind: 'пгт', lat: 49.893, lng: 34.006 },
  { name: 'Новые Санжары', kind: 'пгт', lat: 49.333, lng: 34.316 },
  { name: 'Решетиловка', kind: 'г.', lat: 49.566, lng: 34.072 },
  { name: 'Великая Багачка', kind: 'пгт', lat: 49.786, lng: 33.719 },
  { name: 'Семёновка', kind: 'пгт', lat: 49.589, lng: 33.177 },

  // Черкащина
  { name: 'Черкассы', kind: 'г.', lat: 49.4444, lng: 32.0598, isMajor: true },
  { name: 'Умань', kind: 'г.', lat: 48.7484, lng: 30.2218 },
  { name: 'Смела', kind: 'г.', lat: 49.226, lng: 31.865 },
  { name: 'Золотоноша', kind: 'г.', lat: 49.669, lng: 32.043 },
  { name: 'Канев', kind: 'г.', lat: 49.754, lng: 31.461 },
  { name: 'Корсунь-Шевченковский', kind: 'г.', lat: 49.424, lng: 31.277 },
  { name: 'Шпола', kind: 'г.', lat: 49.007, lng: 31.394 },
  { name: 'Звенигородка', kind: 'г.', lat: 49.08, lng: 30.967 },
  { name: 'Тальное', kind: 'г.', lat: 48.887, lng: 30.703 },
  { name: 'Жашков', kind: 'г.', lat: 49.245, lng: 30.107 },
  { name: 'Чигирин', kind: 'г.', lat: 49.077, lng: 32.658 },
  { name: 'Городище', kind: 'г.', lat: 49.289, lng: 31.454 },
  { name: 'Чернобай', kind: 'пгт', lat: 49.666, lng: 32.323 },
  { name: 'Драбов', kind: 'пгт', lat: 49.961, lng: 32.145 },
  { name: 'Лысянка', kind: 'пгт', lat: 49.252, lng: 30.824 },
  { name: 'Мошны', kind: 'с.', lat: 49.519, lng: 31.737 },

  // Дніпропетровщина
  { name: 'Днепр', kind: 'г.', lat: 48.4647, lng: 35.0462, isMajor: true },
  { name: 'Кривой Рог', kind: 'г.', lat: 47.9105, lng: 33.3918 },
  { name: 'Каменское', kind: 'г.', lat: 48.5162, lng: 34.6143 },
  { name: 'Павлоград', kind: 'г.', lat: 48.5343, lng: 35.871 },
  { name: 'Никополь', kind: 'г.', lat: 47.5772, lng: 34.3965 },
  { name: 'Самар', kind: 'г.', lat: 48.634, lng: 35.257 },
  { name: 'Синельниково', kind: 'г.', lat: 48.321, lng: 35.512 },
  { name: 'Пятихатки', kind: 'г.', lat: 48.414, lng: 33.704 },
  { name: 'Вольногорск', kind: 'г.', lat: 48.481, lng: 34.028 },
  { name: 'Апостолово', kind: 'г.', lat: 47.658, lng: 33.719 },
  { name: 'Перещепино', kind: 'г.', lat: 49.013, lng: 35.362 },
  { name: 'Подгородное', kind: 'г.', lat: 48.574, lng: 35.107 },
  { name: 'Софиевка', kind: 'пгт', lat: 48.055, lng: 33.868 },
  { name: 'Покровское', kind: 'пгт', lat: 47.982, lng: 36.228 },
  { name: 'Васильковка', kind: 'пгт', lat: 48.209, lng: 36.028 },
  { name: 'Магдалиновка', kind: 'пгт', lat: 48.921, lng: 34.918 },
  { name: 'Царичанка', kind: 'пгт', lat: 48.941, lng: 34.481 },
  { name: 'Петриковка', kind: 'пгт', lat: 48.729, lng: 34.634 },
  { name: 'Солёное', kind: 'пгт', lat: 48.204, lng: 34.868 },
  { name: 'Томаковка', kind: 'пгт', lat: 47.817, lng: 34.749 },

  // Запоріжжя, Херсонщина, Миколаївщина, Одещина
  { name: 'Запорожье', kind: 'г.', lat: 47.8388, lng: 35.1396, isMajor: true },
  { name: 'Вольнянск', kind: 'г.', lat: 47.943, lng: 35.435 },
  { name: 'Орехов', kind: 'г.', lat: 47.567, lng: 35.788 },
  { name: 'Новониколаевка', kind: 'пгт', lat: 47.977, lng: 35.915 },
  { name: 'Николаев', kind: 'г.', lat: 46.975, lng: 31.9946, isMajor: true },
  { name: 'Вознесенск', kind: 'г.', lat: 47.5649, lng: 31.3308 },
  { name: 'Первомайск', kind: 'г.', lat: 48.044, lng: 30.85 },
  { name: 'Южноукраинск', kind: 'г.', lat: 47.8242, lng: 31.1828 },
  { name: 'Баштанка', kind: 'г.', lat: 47.405, lng: 32.441 },
  { name: 'Новый Буг', kind: 'г.', lat: 47.684, lng: 32.515 },
  { name: 'Снигирёвка', kind: 'г.', lat: 47.071, lng: 32.801 },
  { name: 'Новая Одесса', kind: 'г.', lat: 47.302, lng: 31.787 },
  { name: 'Березнеговатое', kind: 'пгт', lat: 47.311, lng: 32.849 },
  { name: 'Березанка', kind: 'пгт', lat: 46.854, lng: 31.391 },
  { name: 'Веселиново', kind: 'пгт', lat: 47.358, lng: 31.236 },
  { name: 'Казанка', kind: 'пгт', lat: 47.839, lng: 32.825 },
  { name: 'Доманёвка', kind: 'пгт', lat: 47.63, lng: 30.988 },
  { name: 'Кривое Озеро', kind: 'пгт', lat: 47.949, lng: 30.336 },
  { name: 'Коблево', kind: 'с.', lat: 46.663, lng: 31.209 },
  { name: 'Херсон', kind: 'г.', lat: 46.6354, lng: 32.6169, isMajor: true },
  { name: 'Берислав', kind: 'г.', lat: 46.842, lng: 33.428 },
  { name: 'Великая Александровка', kind: 'пгт', lat: 47.316, lng: 33.307 },
  { name: 'Белозёрка', kind: 'пгт', lat: 46.625, lng: 32.44 },
  { name: 'Одесса', kind: 'г.', lat: 46.4825, lng: 30.7233, isMajor: true },
  { name: 'Черноморск', kind: 'г.', lat: 46.3017, lng: 30.6569 },
  { name: 'Южный', kind: 'г.', lat: 46.623, lng: 31.101 },
  { name: 'Измаил', kind: 'г.', lat: 45.3497, lng: 28.8367 },
  { name: 'Белгород-Днестровский', kind: 'г.', lat: 46.197, lng: 30.351 },
  { name: 'Раздельная', kind: 'г.', lat: 46.849, lng: 30.075 },
  { name: 'Балта', kind: 'г.', lat: 47.939, lng: 29.621 },
  { name: 'Подольск', kind: 'г.', lat: 47.742, lng: 29.535 },
  { name: 'Арциз', kind: 'г.', lat: 45.992, lng: 29.427 },
  { name: 'Килия', kind: 'г.', lat: 45.455, lng: 29.265 },
  { name: 'Овидиополь', kind: 'пгт', lat: 46.249, lng: 30.439 },
  { name: 'Доброслав', kind: 'пгт', lat: 46.819, lng: 30.946 },
  { name: 'Ширяево', kind: 'пгт', lat: 47.384, lng: 30.189 },
  { name: 'Любашёвка', kind: 'пгт', lat: 47.837, lng: 30.26 },

  // Кіровоградщина, Вінниччина, Житомирщина
  { name: 'Кропивницкий', kind: 'г.', lat: 48.5079, lng: 32.2623, isMajor: true },
  { name: 'Александрия', kind: 'г.', lat: 48.6696, lng: 33.1159 },
  { name: 'Знаменка', kind: 'г.', lat: 48.713, lng: 32.671 },
  { name: 'Светловодск', kind: 'г.', lat: 49.051, lng: 33.214 },
  { name: 'Долинская', kind: 'г.', lat: 48.109, lng: 32.765 },
  { name: 'Бобринец', kind: 'г.', lat: 48.057, lng: 32.161 },
  { name: 'Новоукраинка', kind: 'г.', lat: 48.323, lng: 31.529 },
  { name: 'Смолино', kind: 'пгт', lat: 48.599, lng: 31.186 },
  { name: 'Голованевск', kind: 'пгт', lat: 48.383, lng: 30.453 },
  { name: 'Винница', kind: 'г.', lat: 49.2331, lng: 28.4682, isMajor: true },
  { name: 'Жмеринка', kind: 'г.', lat: 49.037, lng: 28.112 },
  { name: 'Козятин', kind: 'г.', lat: 49.717, lng: 28.833 },
  { name: 'Калиновка', kind: 'г.', lat: 49.45, lng: 28.523 },
  { name: 'Хмельник', kind: 'г.', lat: 49.557, lng: 27.957 },
  { name: 'Немиров', kind: 'г.', lat: 48.979, lng: 28.844 },
  { name: 'Тульчин', kind: 'г.', lat: 48.674, lng: 28.849 },
  { name: 'Ладыжин', kind: 'г.', lat: 48.686, lng: 29.242 },
  { name: 'Гайсин', kind: 'г.', lat: 48.811, lng: 29.384 },
  { name: 'Погребище', kind: 'г.', lat: 49.489, lng: 29.271 },
  { name: 'Житомир', kind: 'г.', lat: 50.2547, lng: 28.6587, isMajor: true },
  { name: 'Бердичев', kind: 'г.', lat: 49.892, lng: 28.602 },
  { name: 'Коростень', kind: 'г.', lat: 50.953, lng: 28.647 },
  { name: 'Малин', kind: 'г.', lat: 50.77, lng: 29.246 },
  { name: 'Радомышль', kind: 'г.', lat: 50.494, lng: 29.233 },
  { name: 'Овруч', kind: 'г.', lat: 51.324, lng: 28.807 },
  { name: 'Звягель', kind: 'г.', lat: 50.59, lng: 27.621 },
  { name: 'Коростышев', kind: 'г.', lat: 50.319, lng: 29.055 },
  { name: 'Озерное', kind: 'пгт', lat: 50.175, lng: 28.738 },
  { name: 'Любар', kind: 'пгт', lat: 49.921, lng: 27.764 },

  // Захід, Крим, Донбас
  { name: 'Хмельницкий', kind: 'г.', lat: 49.4229, lng: 26.9871, isMajor: true },
  { name: 'Староконстантинов', kind: 'г.', lat: 49.7556, lng: 27.2206 },
  { name: 'Шепетовка', kind: 'г.', lat: 50.184, lng: 27.065 },
  { name: 'Славута', kind: 'г.', lat: 50.303, lng: 26.867 },
  { name: 'Каменец-Подольский', kind: 'г.', lat: 48.683, lng: 26.583 },
  { name: 'Ровно', kind: 'г.', lat: 50.6199, lng: 26.2516, isMajor: true },
  { name: 'Дубно', kind: 'г.', lat: 50.417, lng: 25.735 },
  { name: 'Сарны', kind: 'г.', lat: 51.337, lng: 26.602 },
  { name: 'Луцк', kind: 'г.', lat: 50.7472, lng: 25.3254, isMajor: true },
  { name: 'Ковель', kind: 'г.', lat: 51.215, lng: 24.709 },
  { name: 'Львов', kind: 'г.', lat: 49.8397, lng: 24.0297, isMajor: true },
  { name: 'Стрый', kind: 'г.', lat: 49.262, lng: 23.851 },
  { name: 'Дрогобыч', kind: 'г.', lat: 49.354, lng: 23.514 },
  { name: 'Броды', kind: 'г.', lat: 50.084, lng: 25.151 },
  { name: 'Тернополь', kind: 'г.', lat: 49.5535, lng: 25.5948, isMajor: true },
  { name: 'Чортков', kind: 'г.', lat: 49.017, lng: 25.798 },
  { name: 'Ивано-Франковск', kind: 'г.', lat: 48.9226, lng: 24.7111, isMajor: true },
  { name: 'Коломыя', kind: 'г.', lat: 48.53, lng: 25.039 },
  { name: 'Черновцы', kind: 'г.', lat: 48.2921, lng: 25.9358, isMajor: true },
  { name: 'Ужгород', kind: 'г.', lat: 48.6208, lng: 22.2879, isMajor: true },
  { name: 'Мукачево', kind: 'г.', lat: 48.442, lng: 22.714 },
  { name: 'Краматорск', kind: 'г.', lat: 48.7389, lng: 37.5844 },
  { name: 'Славянск', kind: 'г.', lat: 48.853, lng: 37.606 },
  { name: 'Донецк', kind: 'г.', lat: 48.0159, lng: 37.8028 },
  { name: 'Мариуполь', kind: 'г.', lat: 47.0971, lng: 37.5434 },
  { name: 'Мелитополь', kind: 'г.', lat: 46.8489, lng: 35.3653 },
  { name: 'Симферополь', kind: 'г.', lat: 44.9521, lng: 34.1024, isMajor: true },
  { name: 'Севастополь', kind: 'г.', lat: 44.6166, lng: 33.5254, isMajor: true },
  { name: 'Керчь', kind: 'г.', lat: 45.3573, lng: 36.4709, isMajor: true },
  { name: 'Евпатория', kind: 'г.', lat: 45.1904, lng: 33.3669 },
  { name: 'Ялта', kind: 'г.', lat: 44.4952, lng: 34.1663 },
  { name: 'Феодосия', kind: 'г.', lat: 45.0319, lng: 35.3824 },
  { name: 'Джанкой', kind: 'г.', lat: 45.7094, lng: 34.3933 },
  { name: 'Армянск', kind: 'г.', lat: 46.1072, lng: 33.6933 },
  { name: 'Саки', kind: 'г.', lat: 45.1336, lng: 33.5772 },
  { name: 'Бахчисарай', kind: 'г.', lat: 44.7528, lng: 33.8608 },
  { name: 'Судак', kind: 'г.', lat: 44.8515, lng: 34.9744 },
  { name: 'Алушта', kind: 'г.', lat: 44.6764, lng: 34.4103 },
  { name: 'Черноморское', kind: 'пгт', lat: 45.5053, lng: 32.7031 },

  // Дополнительные малые города, ПГТ и районные центры по всей Украине
  { name: 'Буча', kind: 'г.', lat: 50.5434, lng: 30.212 },
  { name: 'Гостомель', kind: 'пгт', lat: 50.5692, lng: 30.2656 },
  { name: 'Вишнёвое', kind: 'г.', lat: 50.3869, lng: 30.3694 },
  { name: 'Славутич', kind: 'г.', lat: 51.5222, lng: 30.7525 },
  { name: 'Теплодар', kind: 'г.', lat: 46.5039, lng: 30.3247 },
  { name: 'Беляевка', kind: 'г.', lat: 46.4819, lng: 30.2014 },
  { name: 'Болград', kind: 'г.', lat: 45.6806, lng: 28.6131 },
  { name: 'Рени', kind: 'г.', lat: 45.4575, lng: 28.2711 },
  { name: 'Татарбунары', kind: 'г.', lat: 45.8472, lng: 29.6119 },
  { name: 'Ананьев', kind: 'г.', lat: 47.7169, lng: 29.9692 },
  { name: 'Очаков', kind: 'г.', lat: 46.6186, lng: 31.5494 },
  { name: 'Скадовск', kind: 'г.', lat: 46.1186, lng: 32.9108 },
  { name: 'Новая Каховка', kind: 'г.', lat: 46.7544, lng: 33.3606 },
  { name: 'Каховка', kind: 'г.', lat: 46.8136, lng: 33.4872 },
  { name: 'Геническ', kind: 'г.', lat: 46.1769, lng: 34.7994 },
  { name: 'Алёшки', kind: 'г.', lat: 46.6203, lng: 32.7244 },
  { name: 'Бердянск', kind: 'г.', lat: 46.7556, lng: 36.7989 },
  { name: 'Энергодар', kind: 'г.', lat: 47.4989, lng: 34.6558 },
  { name: 'Токмак', kind: 'г.', lat: 47.2519, lng: 35.7061 },
  { name: 'Пологи', kind: 'г.', lat: 47.4792, lng: 36.2656 },
  { name: 'Гуляйполе', kind: 'г.', lat: 47.6611, lng: 36.2647 },
  { name: 'Васильевка', kind: 'г.', lat: 47.4369, lng: 35.2764 },
  { name: 'Марганец', kind: 'г.', lat: 47.6419, lng: 34.6042 },
  { name: 'Покров', kind: 'г.', lat: 47.6542, lng: 34.0842 },
  { name: 'Жёлтые Воды', kind: 'г.', lat: 48.3522, lng: 33.5025 },
  { name: 'Терновка', kind: 'г.', lat: 48.5239, lng: 36.0772 },
  { name: 'Шахтёрское', kind: 'г.', lat: 48.3497, lng: 36.4044 },
  { name: 'Верхнеднепровск', kind: 'г.', lat: 48.6419, lng: 34.3422 },
  { name: 'Малая Виска', kind: 'г.', lat: 48.6406, lng: 31.6272 },
  { name: 'Новомиргород', kind: 'г.', lat: 48.8147, lng: 31.6486 },
  { name: 'Гайворон', kind: 'г.', lat: 48.3422, lng: 29.8669 },
  { name: 'Помошная', kind: 'г.', lat: 48.2422, lng: 31.4056 },
  { name: 'Могилёв-Подольский', kind: 'г.', lat: 48.4453, lng: 27.8014 },
  { name: 'Бар', kind: 'г.', lat: 49.0775, lng: 27.6822 },
  { name: 'Бершадь', kind: 'г.', lat: 48.3728, lng: 29.5325 },
  { name: 'Ямполь (Винн.)', kind: 'г.', lat: 48.245, lng: 28.2781 },
  { name: 'Ильинцы', kind: 'г.', lat: 49.1047, lng: 29.2089 },
  { name: 'Волочиск', kind: 'г.', lat: 49.5364, lng: 26.1786 },
  { name: 'Городок (Хмельн.)', kind: 'г.', lat: 49.1669, lng: 26.5789 },
  { name: 'Изяслав', kind: 'г.', lat: 50.1189, lng: 26.8214 },
  { name: 'Полонное', kind: 'г.', lat: 50.1233, lng: 27.5103 },
  { name: 'Красилов', kind: 'г.', lat: 49.6514, lng: 26.9708 },
  { name: 'Дунаевцы', kind: 'г.', lat: 48.8897, lng: 26.8569 },
  { name: 'Кременец', kind: 'г.', lat: 50.1042, lng: 25.7278 },
  { name: 'Бережаны', kind: 'г.', lat: 49.4464, lng: 24.9381 },
  { name: 'Бучач', kind: 'г.', lat: 49.0608, lng: 25.3944 },
  { name: 'Теребовля', kind: 'г.', lat: 49.3006, lng: 25.6989 },
  { name: 'Збараж', kind: 'г.', lat: 49.6625, lng: 25.7764 },
  { name: 'Здолбунов', kind: 'г.', lat: 50.5094, lng: 26.2597 },
  { name: 'Костополь', kind: 'г.', lat: 50.8781, lng: 26.4472 },
  { name: 'Вараш', kind: 'г.', lat: 51.3442, lng: 25.8506 },
  { name: 'Березно', kind: 'г.', lat: 50.9986, lng: 26.7489 },
  { name: 'Острог', kind: 'г.', lat: 50.3292, lng: 26.5142 },
  { name: 'Владимир', kind: 'г.', lat: 50.8481, lng: 24.3222 },
  { name: 'Нововолынск', kind: 'г.', lat: 50.7272, lng: 24.1653 },
  { name: 'Камень-Каширский', kind: 'г.', lat: 51.6228, lng: 24.9603 },
  { name: 'Киверцы', kind: 'г.', lat: 50.8331, lng: 25.4614 },
  { name: 'Рожище', kind: 'г.', lat: 50.9136, lng: 25.2703 },
  { name: 'Шептицкий', kind: 'г.', lat: 50.3867, lng: 24.2289 },
  { name: 'Самбор', kind: 'г.', lat: 49.5167, lng: 23.2036 },
  { name: 'Трускавец', kind: 'г.', lat: 49.2778, lng: 23.5056 },
  { name: 'Золочев (Львов.)', kind: 'г.', lat: 49.8075, lng: 24.9019 },
  { name: 'Яворов', kind: 'г.', lat: 49.9469, lng: 23.3931 },
  { name: 'Жолква', kind: 'г.', lat: 50.055, lng: 23.9722 },
  { name: 'Калуш', kind: 'г.', lat: 49.0136, lng: 24.3653 },
  { name: 'Долина', kind: 'г.', lat: 48.9725, lng: 24.0108 },
  { name: 'Надворная', kind: 'г.', lat: 48.6331, lng: 24.5786 },
  { name: 'Снятын', kind: 'г.', lat: 48.4508, lng: 25.5669 },
  { name: 'Сторожинец', kind: 'г.', lat: 48.1611, lng: 25.7131 },
  { name: 'Хотин', kind: 'г.', lat: 48.5067, lng: 26.4942 },
  { name: 'Новоднестровск', kind: 'г.', lat: 48.5819, lng: 27.4394 },
  { name: 'Берегово', kind: 'г.', lat: 48.2056, lng: 22.6442 },
  { name: 'Хуст', kind: 'г.', lat: 48.1742, lng: 23.2897 },
  { name: 'Виноградов', kind: 'г.', lat: 48.1497, lng: 23.0253 },
  { name: 'Тячев', kind: 'г.', lat: 48.0114, lng: 23.5722 },
  { name: 'Свалява', kind: 'г.', lat: 48.5469, lng: 22.9889 },
  { name: 'Рахов', kind: 'г.', lat: 48.0539, lng: 24.2056 },
  { name: 'Покровск', kind: 'г.', lat: 48.282, lng: 37.1758 },
  { name: 'Доброполье', kind: 'г.', lat: 48.4689, lng: 37.0828 },
  { name: 'Константиновка', kind: 'г.', lat: 48.5278, lng: 37.7072 },
  { name: 'Дружковка', kind: 'г.', lat: 48.6175, lng: 37.5278 },
  { name: 'Бахмут', kind: 'г.', lat: 48.5956, lng: 37.9997 },
  { name: 'Лиман', kind: 'г.', lat: 48.9867, lng: 37.8017 },
  { name: 'Волноваха', kind: 'г.', lat: 47.5961, lng: 37.4939 },
  { name: 'Селидово', kind: 'г.', lat: 48.15, lng: 37.3039 },
  { name: 'Макеевка', kind: 'г.', lat: 48.0478, lng: 37.9658 },
  { name: 'Горловка', kind: 'г.', lat: 48.3069, lng: 38.0539 },
  { name: 'Енакиево', kind: 'г.', lat: 48.2211, lng: 38.2067 },
  { name: 'Луганск', kind: 'г.', lat: 48.574, lng: 39.3078 },
  { name: 'Алчевск', kind: 'г.', lat: 48.4778, lng: 38.7978 },
  { name: 'Северодонецк', kind: 'г.', lat: 48.9481, lng: 38.4933 },
  { name: 'Лисичанск', kind: 'г.', lat: 48.9044, lng: 38.4314 },
  { name: 'Старобельск', kind: 'г.', lat: 49.2775, lng: 38.9125 },
  { name: 'Сватово', kind: 'г.', lat: 49.4089, lng: 38.1558 },
  { name: 'Купянск', kind: 'г.', lat: 49.7131, lng: 37.6156 },
  { name: 'Волчанск', kind: 'г.', lat: 50.2881, lng: 36.9461 },
  { name: 'Чугуевка', kind: 'пгт', lat: 49.845, lng: 36.71 },
  { name: 'Пятихатки (Запор.)', kind: 'с.', lat: 47.508, lng: 35.465 },
  { name: 'Берёзовка', kind: 'г.', lat: 47.1986, lng: 30.9169 },
];

export const RUSSIA_SETTLEMENTS: SettlementPoint[] = [
  // Белгородская область
  { name: 'Белгород', kind: 'г.', lat: 50.5997, lng: 36.5983, isMajor: true },
  { name: 'Старый Оскол', kind: 'г.', lat: 51.2967, lng: 37.8417 },
  { name: 'Губкин', kind: 'г.', lat: 51.2817, lng: 37.5411 },
  { name: 'Шебекино', kind: 'г.', lat: 50.4094, lng: 36.8906 },
  { name: 'Валуйки', kind: 'г.', lat: 50.2119, lng: 38.1072 },
  { name: 'Алексеевка', kind: 'г.', lat: 50.6303, lng: 38.6889 },
  { name: 'Строитель', kind: 'г.', lat: 50.7847, lng: 36.4836 },
  { name: 'Грайворон', kind: 'г.', lat: 50.4792, lng: 35.6761 },
  { name: 'Короча', kind: 'г.', lat: 50.8075, lng: 37.1942 },
  { name: 'Новый Оскол', kind: 'г.', lat: 50.7647, lng: 37.8686 },
  { name: 'Ракитное', kind: 'пгт', lat: 50.8386, lng: 35.8506 },
  { name: 'Чернянка', kind: 'пгт', lat: 50.9358, lng: 37.8047 },
  { name: 'Волоконовка', kind: 'пгт', lat: 50.4914, lng: 37.8681 },
  { name: 'Прохоровка', kind: 'пгт', lat: 51.0369, lng: 36.7314 },
  { name: 'Борисовка', kind: 'пгт', lat: 50.6061, lng: 36.0206 },
  { name: 'Разумное', kind: 'пгт', lat: 50.5436, lng: 36.6872 },

  // Курская область
  { name: 'Курск', kind: 'г.', lat: 51.7373, lng: 36.1873, isMajor: true },
  { name: 'Железногорск', kind: 'г.', lat: 52.3372, lng: 35.3672 },
  { name: 'Курчатов', kind: 'г.', lat: 51.6606, lng: 35.6572 },
  { name: 'Льгов', kind: 'г.', lat: 51.6639, lng: 35.2653 },
  { name: 'Рыльск', kind: 'г.', lat: 51.5689, lng: 34.6778 },
  { name: 'Суджа', kind: 'г.', lat: 51.1908, lng: 35.2719 },
  { name: 'Обоянь', kind: 'г.', lat: 51.2097, lng: 36.2783 },
  { name: 'Щигры', kind: 'г.', lat: 51.8744, lng: 36.9061 },
  { name: 'Дмитриев', kind: 'г.', lat: 52.1269, lng: 35.0756 },
  { name: 'Глушково', kind: 'пгт', lat: 51.3458, lng: 34.6419 },
  { name: 'Коренево', kind: 'пгт', lat: 51.4094, lng: 34.9019 },
  { name: 'Хомутовка', kind: 'пгт', lat: 51.9086, lng: 34.5683 },

  // Брянская и Орловская области
  { name: 'Брянск', kind: 'г.', lat: 53.2435, lng: 34.3634, isMajor: true },
  { name: 'Клинцы', kind: 'г.', lat: 52.7525, lng: 32.2389 },
  { name: 'Новозыбков', kind: 'г.', lat: 52.5361, lng: 31.9303 },
  { name: 'Дятьково', kind: 'г.', lat: 53.6003, lng: 34.3358 },
  { name: 'Унеча', kind: 'г.', lat: 52.8453, lng: 32.6775 },
  { name: 'Карачев', kind: 'г.', lat: 53.1233, lng: 34.9839 },
  { name: 'Стародуб', kind: 'г.', lat: 52.5831, lng: 32.7628 },
  { name: 'Трубчевск', kind: 'г.', lat: 52.5808, lng: 33.7706 },
  { name: 'Севск', kind: 'г.', lat: 52.1489, lng: 34.4875 },
  { name: 'Климово', kind: 'пгт', lat: 52.3831, lng: 32.1922 },
  { name: 'Суземка', kind: 'пгт', lat: 52.3236, lng: 34.0792 },
  { name: 'Орёл', kind: 'г.', lat: 52.9651, lng: 36.0785, isMajor: true },
  { name: 'Ливны', kind: 'г.', lat: 52.4267, lng: 37.6061 },
  { name: 'Мценск', kind: 'г.', lat: 53.2775, lng: 36.5719 },
  { name: 'Болхов', kind: 'г.', lat: 53.4428, lng: 36.0044 },
  { name: 'Кромы', kind: 'пгт', lat: 52.6881, lng: 35.7689 },

  // Воронежская, Липецкая, Тамбовская, Волгоградская, Саратовская
  { name: 'Воронеж', kind: 'г.', lat: 51.672, lng: 39.1843, isMajor: true },
  { name: 'Борисоглебск', kind: 'г.', lat: 51.3667, lng: 42.0833 },
  { name: 'Россошь', kind: 'г.', lat: 50.1972, lng: 39.5756 },
  { name: 'Лиски', kind: 'г.', lat: 50.985, lng: 39.5153 },
  { name: 'Острогожск', kind: 'г.', lat: 50.8658, lng: 39.0764 },
  { name: 'Бутурлиновка', kind: 'г.', lat: 50.8286, lng: 40.5878 },
  { name: 'Павловск', kind: 'г.', lat: 50.4578, lng: 40.1078 },
  { name: 'Кантемировка', kind: 'пгт', lat: 49.6967, lng: 39.8581 },
  { name: 'Анна', kind: 'пгт', lat: 51.4875, lng: 40.4272 },
  { name: 'Липецк', kind: 'г.', lat: 52.6031, lng: 39.5708, isMajor: true },
  { name: 'Елец', kind: 'г.', lat: 52.6239, lng: 38.5019 },
  { name: 'Грязи', kind: 'г.', lat: 52.4958, lng: 39.9469 },
  { name: 'Лебедянь', kind: 'г.', lat: 53.0197, lng: 39.1464 },
  { name: 'Тамбов', kind: 'г.', lat: 52.7212, lng: 41.4523, isMajor: true },
  { name: 'Мичуринск', kind: 'г.', lat: 52.8978, lng: 40.4919 },
  { name: 'Котовск', kind: 'г.', lat: 52.5831, lng: 41.5039 },
  { name: 'Моршанск', kind: 'г.', lat: 53.4436, lng: 41.8106 },
  { name: 'Волгоград', kind: 'г.', lat: 48.708, lng: 44.5133, isMajor: true },
  { name: 'Волжский', kind: 'г.', lat: 48.7858, lng: 44.7758 },
  { name: 'Камышин', kind: 'г.', lat: 50.0983, lng: 45.4167 },
  { name: 'Калач-на-Дону', kind: 'г.', lat: 48.6911, lng: 43.5339 },
  { name: 'Ахтубинск', kind: 'г.', lat: 48.2789, lng: 46.1714 },
  { name: 'Саратов', kind: 'г.', lat: 51.5336, lng: 46.0343, isMajor: true },
  { name: 'Энгельс', kind: 'г.', lat: 51.4833, lng: 46.1167 },
  { name: 'Балаково', kind: 'г.', lat: 52.0272, lng: 47.7956 },
  { name: 'Балашов', kind: 'г.', lat: 51.55, lng: 43.1667 },

  // Ростовская область и Краснодарский край
  { name: 'Ростов-на-Дону', kind: 'г.', lat: 47.2357, lng: 39.7015, isMajor: true },
  { name: 'Таганрог', kind: 'г.', lat: 47.2362, lng: 38.8969 },
  { name: 'Шахты', kind: 'г.', lat: 47.7091, lng: 40.2144 },
  { name: 'Новочеркасск', kind: 'г.', lat: 47.4141, lng: 40.1104 },
  { name: 'Волгодонск', kind: 'г.', lat: 47.5136, lng: 42.1514 },
  { name: 'Батайск', kind: 'г.', lat: 47.1397, lng: 39.7518 },
  { name: 'Миллерово', kind: 'г.', lat: 48.9219, lng: 40.3961 },
  { name: 'Морозовск', kind: 'г.', lat: 48.3528, lng: 41.8258 },
  { name: 'Каменск-Шахтинский', kind: 'г.', lat: 48.3164, lng: 40.2589 },
  { name: 'Азов', kind: 'г.', lat: 47.1078, lng: 39.4169 },
  { name: 'Матвеев Курган', kind: 'пгт', lat: 47.5719, lng: 38.8672 },
  { name: 'Чертково', kind: 'пгт', lat: 49.3769, lng: 40.1592 },
  { name: 'Краснодар', kind: 'г.', lat: 45.0355, lng: 38.9753, isMajor: true },
  { name: 'Новороссийск', kind: 'г.', lat: 44.7239, lng: 37.7689 },
  { name: 'Сочи', kind: 'г.', lat: 43.6028, lng: 39.7342 },
  { name: 'Анапа', kind: 'г.', lat: 44.8949, lng: 37.3162 },
  { name: 'Геленджик', kind: 'г.', lat: 44.5611, lng: 38.0772 },
  { name: 'Туапсе', kind: 'г.', lat: 44.0997, lng: 39.0761 },
  { name: 'Ейск', kind: 'г.', lat: 46.7111, lng: 38.2739 },
  { name: 'Приморско-Ахтарск', kind: 'г.', lat: 46.0467, lng: 38.1731 },
  { name: 'Тихорецк', kind: 'г.', lat: 45.8539, lng: 40.1253 },
  { name: 'Славянск-на-Кубани', kind: 'г.', lat: 45.2564, lng: 38.1261 },
  { name: 'Крымск', kind: 'г.', lat: 44.9289, lng: 37.9917 },
  { name: 'Афипский', kind: 'пгт', lat: 44.9061, lng: 38.8289 },
  { name: 'Ильский', kind: 'пгт', lat: 44.8536, lng: 38.5736 },
  { name: 'Тамань', kind: 'с.', lat: 45.2111, lng: 36.7153 },

  // Крым
  { name: 'Симферополь', kind: 'г.', lat: 44.9521, lng: 34.1024, isMajor: true },
  { name: 'Севастополь', kind: 'г.', lat: 44.6166, lng: 33.5254, isMajor: true },
  { name: 'Керчь', kind: 'г.', lat: 45.3573, lng: 36.4709, isMajor: true },
  { name: 'Евпатория', kind: 'г.', lat: 45.1904, lng: 33.3669 },
  { name: 'Ялта', kind: 'г.', lat: 44.4952, lng: 34.1663 },
  { name: 'Феодосия', kind: 'г.', lat: 45.0319, lng: 35.3824 },
  { name: 'Джанкой', kind: 'г.', lat: 45.7094, lng: 34.3933 },
  { name: 'Армянск', kind: 'г.', lat: 46.1072, lng: 33.6933 },
  { name: 'Саки', kind: 'г.', lat: 45.1336, lng: 33.5772 },
  { name: 'Бахчисарай', kind: 'г.', lat: 44.7528, lng: 33.8608 },
  { name: 'Судак', kind: 'г.', lat: 44.8515, lng: 34.9744 },
  { name: 'Алушта', kind: 'г.', lat: 44.6764, lng: 34.4103 },
  { name: 'Черноморское', kind: 'пгт', lat: 45.5053, lng: 32.7031 },

  // Центр, Москва, Питер, Поволжье, Север и Кавказ
  { name: 'Калуга', kind: 'г.', lat: 54.5138, lng: 36.2612, isMajor: true },
  { name: 'Обнинск', kind: 'г.', lat: 55.0968, lng: 36.6101 },
  { name: 'Киров (Калуж.)', kind: 'г.', lat: 54.0867, lng: 34.3036 },
  { name: 'Тула', kind: 'г.', lat: 54.1931, lng: 37.6173, isMajor: true },
  { name: 'Новомосковск', kind: 'г.', lat: 54.0111, lng: 38.2911 },
  { name: 'Рязань', kind: 'г.', lat: 54.6292, lng: 39.7364, isMajor: true },
  { name: 'Смоленск', kind: 'г.', lat: 54.7826, lng: 32.0453, isMajor: true },
  { name: 'Рославль', kind: 'г.', lat: 53.9522, lng: 32.8639 },
  { name: 'Москва', kind: 'г.', lat: 55.7558, lng: 37.6173, isMajor: true },
  { name: 'Подольск', kind: 'г.', lat: 55.4312, lng: 37.5458 },
  { name: 'Коломна', kind: 'г.', lat: 55.0938, lng: 38.7684 },
  { name: 'Раменское', kind: 'г.', lat: 55.5673, lng: 38.2258 },
  { name: 'Серпухов', kind: 'г.', lat: 54.9136, lng: 37.4172 },
  { name: 'Можайск', kind: 'г.', lat: 55.5022, lng: 36.0289 },
  { name: 'Тверь', kind: 'г.', lat: 56.8587, lng: 35.9176, isMajor: true },
  { name: 'Торопец', kind: 'г.', lat: 56.4981, lng: 31.6353 },
  { name: 'Псков', kind: 'г.', lat: 57.8193, lng: 28.3318, isMajor: true },
  { name: 'Великие Луки', kind: 'г.', lat: 56.3403, lng: 30.5256 },
  { name: 'Санкт-Петербург', kind: 'г.', lat: 59.9311, lng: 30.3609, isMajor: true },
  { name: 'Усть-Луга', kind: 'пгт', lat: 59.6331, lng: 28.2939 },
  { name: 'Кириши', kind: 'г.', lat: 59.4481, lng: 32.0189 },
  { name: 'Выборг', kind: 'г.', lat: 60.7105, lng: 28.7495 },
  { name: 'Нижний Новгород', kind: 'г.', lat: 56.3269, lng: 44.0059, isMajor: true },
  { name: 'Дзержинск', kind: 'г.', lat: 56.2414, lng: 43.4614 },
  { name: 'Кулебаки', kind: 'г.', lat: 55.4192, lng: 42.5228 },
  { name: 'Кстово', kind: 'г.', lat: 56.1517, lng: 44.1981 },
  { name: 'Казань', kind: 'г.', lat: 55.7961, lng: 49.1064, isMajor: true },
  { name: 'Нижнекамск', kind: 'г.', lat: 55.6367, lng: 51.8244 },
  { name: 'Елабуга', kind: 'г.', lat: 55.7581, lng: 52.0497 },
  { name: 'Альметьевск', kind: 'г.', lat: 54.9014, lng: 52.2972 },
  { name: 'Самара', kind: 'г.', lat: 53.1959, lng: 50.1002, isMajor: true },
  { name: 'Сызрань', kind: 'г.', lat: 53.1558, lng: 48.4681 },
  { name: 'Тольятти', kind: 'г.', lat: 53.5078, lng: 49.4204 },
  { name: 'Ульяновск', kind: 'г.', lat: 54.3142, lng: 48.4031, isMajor: true },
  { name: 'Астрахань', kind: 'г.', lat: 46.3476, lng: 48.0302, isMajor: true },
  { name: 'Ставрополь', kind: 'г.', lat: 45.0445, lng: 41.9691, isMajor: true },
  { name: 'Моздок', kind: 'г.', lat: 43.7444, lng: 44.6589 },
  { name: 'Мурманск', kind: 'г.', lat: 68.9585, lng: 33.0827, isMajor: true },
  { name: 'Оленегорск', kind: 'г.', lat: 68.1444, lng: 33.2778 },
  { name: 'Калининград', kind: 'г.', lat: 54.7104, lng: 20.4522, isMajor: true },
  { name: 'Ярославль', kind: 'г.', lat: 57.6261, lng: 39.8845, isMajor: true },
  { name: 'Иваново', kind: 'г.', lat: 56.9972, lng: 40.9714, isMajor: true },
  { name: 'Владимир', kind: 'г.', lat: 56.129, lng: 40.4066, isMajor: true },
  { name: 'Кострома', kind: 'г.', lat: 57.7679, lng: 40.9269, isMajor: true },
  { name: 'Вологда', kind: 'г.', lat: 59.2205, lng: 39.8915, isMajor: true },
  { name: 'Череповец', kind: 'г.', lat: 59.1226, lng: 37.9034 },
  { name: 'Великий Новгород', kind: 'г.', lat: 58.5215, lng: 31.2755, isMajor: true },
  { name: 'Петрозаводск', kind: 'г.', lat: 61.7849, lng: 34.3469, isMajor: true },
  { name: 'Архангельск', kind: 'г.', lat: 64.5401, lng: 40.5433, isMajor: true },
  { name: 'Сыктывкар', kind: 'г.', lat: 61.6688, lng: 50.8357, isMajor: true },
  { name: 'Киров', kind: 'г.', lat: 58.6036, lng: 49.668, isMajor: true },
  { name: 'Чебоксары', kind: 'г.', lat: 56.1439, lng: 47.2489, isMajor: true },
  { name: 'Йошкар-Ола', kind: 'г.', lat: 56.6344, lng: 47.8998, isMajor: true },
  { name: 'Саранск', kind: 'г.', lat: 54.1871, lng: 45.1749, isMajor: true },
  { name: 'Пенза', kind: 'г.', lat: 53.1959, lng: 45.0183, isMajor: true },
  { name: 'Ижевск', kind: 'г.', lat: 56.8527, lng: 53.2115, isMajor: true },
  { name: 'Уфа', kind: 'г.', lat: 54.7388, lng: 55.9721, isMajor: true },
  { name: 'Салават', kind: 'г.', lat: 53.3616, lng: 55.9244 },
  { name: 'Оренбург', kind: 'г.', lat: 51.7682, lng: 55.0969, isMajor: true },
  { name: 'Орск', kind: 'г.', lat: 51.2049, lng: 58.5668 },
  { name: 'Пермь', kind: 'г.', lat: 58.0105, lng: 56.2502, isMajor: true },
  { name: 'Екатеринбург', kind: 'г.', lat: 56.8389, lng: 60.6057, isMajor: true },
  { name: 'Нижний Тагил', kind: 'г.', lat: 57.9194, lng: 59.965 },
  { name: 'Челябинск', kind: 'г.', lat: 55.1644, lng: 61.4368, isMajor: true },
  { name: 'Магнитогорск', kind: 'г.', lat: 53.4071, lng: 58.9791 },
  { name: 'Курган', kind: 'г.', lat: 55.441, lng: 65.3411, isMajor: true },
  { name: 'Тюмень', kind: 'г.', lat: 57.1522, lng: 65.5272, isMajor: true },
  { name: 'Сургут', kind: 'г.', lat: 61.254, lng: 73.3962 },
  { name: 'Ханты-Мансийск', kind: 'г.', lat: 61.0042, lng: 69.0019 },
  { name: 'Салехард', kind: 'г.', lat: 66.5299, lng: 66.6145 },
  { name: 'Омск', kind: 'г.', lat: 54.9885, lng: 73.3242, isMajor: true },
  { name: 'Томск', kind: 'г.', lat: 56.4846, lng: 84.9476, isMajor: true },
  { name: 'Новосибирск', kind: 'г.', lat: 55.0084, lng: 82.9357, isMajor: true },
  { name: 'Кемерово', kind: 'г.', lat: 55.3547, lng: 86.0861, isMajor: true },
  { name: 'Новокузнецк', kind: 'г.', lat: 53.7596, lng: 87.1216 },
  { name: 'Барнаул', kind: 'г.', lat: 53.3474, lng: 83.7788, isMajor: true },
  { name: 'Красноярск', kind: 'г.', lat: 56.0153, lng: 92.8932, isMajor: true },
  { name: 'Абакан', kind: 'г.', lat: 53.7211, lng: 91.4424 },
  { name: 'Кызыл', kind: 'г.', lat: 51.7191, lng: 94.4378 },
  { name: 'Иркутск', kind: 'г.', lat: 52.2869, lng: 104.305, isMajor: true },
  { name: 'Улан-Удэ', kind: 'г.', lat: 51.8348, lng: 107.5845, isMajor: true },
  { name: 'Чита', kind: 'г.', lat: 52.0336, lng: 113.501, isMajor: true },
  { name: 'Благовещенск', kind: 'г.', lat: 50.2907, lng: 127.5272, isMajor: true },
  { name: 'Якутск', kind: 'г.', lat: 62.0355, lng: 129.6755, isMajor: true },
  { name: 'Хабаровск', kind: 'г.', lat: 48.4802, lng: 135.0719, isMajor: true },
  { name: 'Владивосток', kind: 'г.', lat: 43.1155, lng: 131.8855, isMajor: true },
  { name: 'Южно-Сахалинск', kind: 'г.', lat: 46.9591, lng: 142.738, isMajor: true },
  { name: 'Магадан', kind: 'г.', lat: 59.5612, lng: 150.8301, isMajor: true },
  { name: 'Петропавловск-Камчатский', kind: 'г.', lat: 53.0245, lng: 158.6435, isMajor: true },
  { name: 'Майкоп', kind: 'г.', lat: 44.6098, lng: 40.1007 },
  { name: 'Черкесск', kind: 'г.', lat: 44.2269, lng: 42.0468 },
  { name: 'Нальчик', kind: 'г.', lat: 43.4853, lng: 43.6071 },
  { name: 'Владикавказ', kind: 'г.', lat: 43.0246, lng: 44.6818 },
  { name: 'Магас', kind: 'г.', lat: 43.1669, lng: 44.8127 },
  { name: 'Грозный', kind: 'г.', lat: 43.3178, lng: 45.6949, isMajor: true },
  { name: 'Махачкала', kind: 'г.', lat: 42.9849, lng: 47.5046, isMajor: true },
  { name: 'Элиста', kind: 'г.', lat: 46.3077, lng: 44.2697 },
];

export function formatSettlementLabel(s: SettlementPoint): string {
  return `${s.kind} ${s.name}`;
}

export function findNearestSettlementInfo(
  lat: number,
  lng: number,
  country?: 'UA' | 'RU',
): { fullLabel: string; name: string; distKm: number } {
  const pool = country === 'RU' ? RUSSIA_SETTLEMENTS : UKRAINE_SETTLEMENTS;
  let best = pool[0];
  let bestDist = Infinity;
  for (const item of pool) {
    const d = haversineDistanceKm(lat, lng, item.lat, item.lng);
    if (d < bestDist) {
      bestDist = d;
      best = item;
    }
  }
  return {
    fullLabel: formatSettlementLabel(best),
    name: best.name,
    distKm: bestDist,
  };
}

function normalizeBearingDiffDeg(a: number, b: number): number {
  let d = ((a - b + 540) % 360) - 180;
  if (d < -180) d += 360;
  return Math.abs(d);
}

function bearingBetweenDeg(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const r1 = (lat1 * Math.PI) / 180;
  const r2 = (lat2 * Math.PI) / 180;
  const dl = ((lng2 - lng1) * Math.PI) / 180;
  const y = Math.sin(dl) * Math.cos(r2);
  const x = Math.cos(r1) * Math.sin(r2) - Math.sin(r1) * Math.cos(r2) * Math.cos(dl);
  return ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
}

/**
 * Projects forward along `bearingDeg` from `(lat, lng)` to find the most likely
 * target city/settlement ahead on course (used during manual flight steering).
 */
export function findProjectedCityAlongCourse(
  lat: number,
  lng: number,
  bearingDeg: number,
  country: 'UA' | 'RU',
  maxAheadKm = 135,
  excludeLabel?: string,
  suppressFarFallback = false,
): string | undefined {
  const pool = country === 'RU' ? RUSSIA_SETTLEMENTS : UKRAINE_SETTLEMENTS;

  const pickInCone = (maxDist: number, maxAngle: number, maxPerpNormal: number, maxPerpMajor: number) => {
    let best: SettlementPoint | null = null;
    let bestScore = Infinity;
    for (const item of pool) {
      if (excludeLabel && formatSettlementLabel(item) === excludeLabel) continue;
      const d = haversineDistanceKm(lat, lng, item.lat, item.lng);
      if (d < 3 || d > maxDist) continue;
      const toDeg = bearingBetweenDeg(lat, lng, item.lat, item.lng);
      const diff = normalizeBearingDiffDeg(toDeg, bearingDeg);
      if (diff > maxAngle) continue;
      const perpKm = d * Math.sin((diff * Math.PI) / 180);
      const perpLimit = item.isMajor ? maxPerpMajor : maxPerpNormal;
      if (perpKm > perpLimit) continue;
      const score = perpKm * 1.8 + d * 0.25 - (item.isMajor ? 7 : 0);
      if (score < bestScore) {
        bestScore = score;
        best = item;
      }
    }
    return best;
  };

  const tight = pickInCone(maxAheadKm, 26, 18, 28);
  if (tight) return formatSettlementLabel(tight);

  const wide = pickInCone(suppressFarFallback ? maxAheadKm : maxAheadKm + 55, 46, 42, 58);
  if (wide) return formatSettlementLabel(wide);

  if (suppressFarFallback) return undefined;

  const broad = pickInCone(Math.min(260, maxAheadKm + 115), 68, 120, 165);
  if (broad) return formatSettlementLabel(broad);

  const far = pickInCone(440, 84, 240, 300);
  return far ? formatSettlementLabel(far) : undefined;
}

const OBLAST_TRANSIT_NAME_RU: Record<string, { acc: string; short: string; nom?: string }> = {
  'м. Київ': { acc: 'г. Киев', short: 'Киев', nom: 'г. Киев' },
  'Київська область': { acc: 'Киевскую область', short: 'Киевскую обл.', nom: 'Киевская область' },
  'Харківська область': { acc: 'Харьковскую область', short: 'Харьковскую обл.', nom: 'Харьковская область' },
  'Дніпропетровська область': { acc: 'Днепропетровскую область', short: 'Днепропетровскую обл.', nom: 'Днепропетровская область' },
  'Одеська область': { acc: 'Одесскую область', short: 'Одесскую обл.', nom: 'Одесская область' },
  'Запорізька область': { acc: 'Запорожскую область', short: 'Запорожскую обл.', nom: 'Запорожская область' },
  'Миколаївська область': { acc: 'Николаевскую область', short: 'Николаевскую обл.', nom: 'Николаевская область' },
  'Полтавська область': { acc: 'Полтавскую область', short: 'Полтавскую обл.', nom: 'Полтавская область' },
  'Сумська область': { acc: 'Сумскую область', short: 'Сумскую обл.', nom: 'Сумская область' },
  'Чернігівська область': { acc: 'Черниговскую область', short: 'Черниговскую обл.', nom: 'Черниговская область' },
  'Черкаська область': { acc: 'Черкасскую область', short: 'Черкасскую обл.', nom: 'Черкасская область' },
  'Житомирська область': { acc: 'Житомирскую область', short: 'Житомирскую обл.', nom: 'Житомирская область' },
  'Вінницька область': { acc: 'Винницкую область', short: 'Винницкую обл.', nom: 'Винницкая область' },
  'Кіровоградська область': { acc: 'Кировоградскую область', short: 'Кировоградскую обл.', nom: 'Кировоградская область' },
  'Хмельницька область': { acc: 'Хмельницкую область', short: 'Хмельницкую обл.', nom: 'Хмельницкая область' },
  'Рівненська область': { acc: 'Ровенскую область', short: 'Ровенскую обл.', nom: 'Ровенская область' },
  'Волинська область': { acc: 'Волынскую область', short: 'Волынскую обл.', nom: 'Волынская область' },
  'Львівська область': { acc: 'Львовскую область', short: 'Львовскую обл.', nom: 'Львовская область' },
  'Тернопільська область': { acc: 'Тернопольскую область', short: 'Тернопольскую обл.', nom: 'Тернопольская область' },
  'Івано-Франківська область': { acc: 'Ивано-Франковскую область', short: 'Ивано-Франковскую обл.', nom: 'Ивано-Франковская область' },
  'Чернівецька область': { acc: 'Черновицкую область', short: 'Черновицкую обл.', nom: 'Черновицкая область' },
  'Закарпатська область': { acc: 'Закарпатскую область', short: 'Закарпатскую обл.', nom: 'Закарпатская область' },
  'Херсонська область': { acc: 'Херсонскую область', short: 'Херсонскую обл.', nom: 'Херсонская область' },
  'Донецька область': { acc: 'Донецкую область', short: 'Донецкую обл.', nom: 'Донецкая область' },
  'Луганська область': { acc: 'Луганскую область', short: 'Луганскую обл.', nom: 'Луганская область' },
  'АР Крим': { acc: 'Крым', short: 'Крым', nom: 'Крым' },
  'м. Севастополь': { acc: 'г. Севастополь', short: 'Севастополь', nom: 'г. Севастополь' },

  // Россия
  'Крым': { acc: 'Крым', short: 'Крым', nom: 'Крым' },
  'Луганск': { acc: 'Луганскую область', short: 'Луганск', nom: 'Луганск' },
  'Белгородская область': { acc: 'Белгородскую область', short: 'Белгородскую обл.' },
  'Курская область': { acc: 'Курскую область', short: 'Курскую обл.' },
  'Брянская область': { acc: 'Брянскую область', short: 'Брянскую обл.' },
  'Воронежская область': { acc: 'Воронежскую область', short: 'Воронежскую обл.' },
  'Ростовская область': { acc: 'Ростовскую область', short: 'Ростовскую обл.' },
  'Краснодарский край': { acc: 'Краснодарский край', short: 'Краснодарский край' },
  'Волгоградская область': { acc: 'Волгоградскую область', short: 'Волгоградскую обл.' },
  'Саратовская область': { acc: 'Саратовскую область', short: 'Саратовскую обл.' },
  'Орловская область': { acc: 'Орловскую область', short: 'Орловскую обл.' },
  'Липецкая область': { acc: 'Липецкую область', short: 'Липецкую обл.' },
  'Тульская область': { acc: 'Тульскую область', short: 'Тульскую обл.' },
  'Калужская область': { acc: 'Калужскую область', short: 'Калужскую обл.' },
  'Рязанская область': { acc: 'Рязанскую область', short: 'Рязанскую обл.' },
  'Тамбовская область': { acc: 'Тамбовскую область', short: 'Тамбовскую обл.' },
  'Смоленская область': { acc: 'Смоленскую область', short: 'Смоленскую обл.' },
  'Тверская область': { acc: 'Тверскую область', short: 'Тверскую обл.' },
  'Ярославская область': { acc: 'Ярославскую область', short: 'Ярославскую обл.' },
  'Московская область': { acc: 'Московскую область', short: 'Московскую обл.' },
  'г. Москва': { acc: 'г. Москва', short: 'Москва' },
  'Ленинградская область': { acc: 'Ленинградскую область', short: 'Ленобласть' },
  'г. Санкт-Петербург': { acc: 'г. Санкт-Петербург', short: 'Санкт-Петербург' },
  'Псковская область': { acc: 'Псковскую область', short: 'Псковскую обл.' },
  'Новгородская область': { acc: 'Новгородскую область', short: 'Новгородскую обл.' },
  'Нижегородская область': { acc: 'Нижегородскую область', short: 'Нижегородскую обл.' },
  'Татарстан': { acc: 'Республику Татарстан', short: 'Татарстан' },
  'Самарская область': { acc: 'Самарскую область', short: 'Самарскую обл.' },
  'Ульяновская область': { acc: 'Ульяновскую область', short: 'Ульяновскую обл.' },
  'Пензенская область': { acc: 'Пензенскую область', short: 'Пензенскую обл.' },
  'Астраханская область': { acc: 'Астраханскую область', short: 'Астраханскую обл.' },
  'Ставропольский край': { acc: 'Ставропольский край', short: 'Ставропольский край' },
  'Республика Северная Осетия-Алания': { acc: 'Северную Осетию', short: 'Сев. Осетия' },
  'Мурманская область': { acc: 'Мурманскую область', short: 'Мурманскую обл.' },
  'Калининградская область': { acc: 'Калининградскую область', short: 'Калининградскую обл.' },
  'Адыгея': { acc: 'Республику Адыгея', short: 'Адыгея' },
  'Чувашия': { acc: 'Чувашию', short: 'Чувашия' },
  'Мордовия': { acc: 'Мордовию', short: 'Мордовия' },
  'Республика Башкортостан': { acc: 'Башкортостан', short: 'Башкортостан' },
  'Ивановская область': { acc: 'Ивановскую область', short: 'Ивановскую обл.' },
  'Владимирская область': { acc: 'Владимирскую область', short: 'Владимирскую обл.' },
  'Костромская область': { acc: 'Костромскую область', short: 'Костромскую обл.' },
  'Вологодская область': { acc: 'Вологодскую область', short: 'Вологодскую обл.' },
  'Карелия': { acc: 'Карелию', short: 'Карелия' },
  'Калмыкия': { acc: 'Калмыкию', short: 'Калмыкия' },
  'Дагестан': { acc: 'Дагестан', short: 'Дагестан' },
  'Чечня': { acc: 'Чечню', short: 'Чечня' },
  'Карачаево-Черкесия': { acc: 'Карачаево-Черкесию', short: 'КЧР' },
  'Ингушетия': { acc: 'Ингушетию', short: 'Ингушетия' },
  'Кабардино-Балкария': { acc: 'Кабардино-Балкарию', short: 'КБР' },
  'Архангельская область': { acc: 'Архангельскую область', short: 'Архангельскую обл.' },
  'Ненецкий автономный округ': { acc: 'Ненецкий АО', short: 'НАО' },
  'Республика Коми': { acc: 'Республику Коми', short: 'Коми' },
  'Кировская область': { acc: 'Кировскую область', short: 'Кировскую обл.' },
  'Марий Эл': { acc: 'Марий Эл', short: 'Марий Эл' },
  'Удмуртия': { acc: 'Удмуртию', short: 'Удмуртия' },
  'Пермский край': { acc: 'Пермский край', short: 'Пермский край' },
  'Оренбургская область': { acc: 'Оренбургскую область', short: 'Оренбургскую обл.' },
  'Свердловская область': { acc: 'Свердловскую область', short: 'Свердловскую обл.' },
  'Челябинская область': { acc: 'Челябинскую область', short: 'Челябинскую обл.' },
  'Курганская область': { acc: 'Курганскую область', short: 'Курганскую обл.' },
  'Тюменская область': { acc: 'Тюменскую область', short: 'Тюменскую обл.' },
  'Ханты-Мансийский автономный округ — Югра': { acc: 'ХМАО — Югру', short: 'ХМАО — Югра' },
  'Ямало-Ненецкий автономный округ': { acc: 'Ямало-Ненецкий АО', short: 'ЯНАО' },
  'Омская область': { acc: 'Омскую область', short: 'Омскую обл.' },
  'Томская область': { acc: 'Томскую область', short: 'Томскую обл.' },
  'Новосибирская область': { acc: 'Новосибирскую область', short: 'Новосибирскую обл.' },
  'Кемеровская область': { acc: 'Кемеровскую область', short: 'Кемеровскую обл.' },
  'Алтайский край': { acc: 'Алтайский край', short: 'Алтайский край' },
  'Республика Алтай': { acc: 'Республику Алтай', short: 'Респ. Алтай' },
  'Хакасия': { acc: 'Хакасию', short: 'Хакасия' },
  'Тыва': { acc: 'Тыву', short: 'Тыва' },
  'Красноярский край': { acc: 'Красноярский край', short: 'Красноярский край' },
  'Иркутская область': { acc: 'Иркутскую область', short: 'Иркутскую обл.' },
  'Бурятия': { acc: 'Бурятию', short: 'Бурятия' },
  'Забайкальский край': { acc: 'Забайкальский край', short: 'Забайкалье' },
  'Амурская область': { acc: 'Амурскую область', short: 'Амурскую обл.' },
  'Якутия': { acc: 'Якутию', short: 'Якутия' },
  'Еврейская автономная область': { acc: 'Еврейскую АО', short: 'ЕАО' },
  'Хабаровский край': { acc: 'Хабаровский край', short: 'Хабаровский край' },
  'Приморский край': { acc: 'Приморский край', short: 'Приморье' },
  'Сахалинская область': { acc: 'Сахалинскую область', short: 'Сахалин' },
  'Магаданская область': { acc: 'Магаданскую область', short: 'Магаданскую обл.' },
  'Камчатский край': { acc: 'Камчатский край', short: 'Камчатка' },
  'Чукотский автономный округ': { acc: 'Чукотский АО', short: 'Чукотка' },
};

export function formatOblastTransitAccusative(oblast: string): string {
  return OBLAST_TRANSIT_NAME_RU[oblast]?.acc ?? oblast;
}

export function formatOblastShortLabel(oblast: string): string {
  return OBLAST_TRANSIT_NAME_RU[oblast]?.short ?? oblast;
}

export function formatOblastDisplayRu(oblast: string): string {
  return OBLAST_TRANSIT_NAME_RU[oblast]?.nom ?? oblast;
}

export function computeCompassDirectionRu(bearingDeg: number): string {
  const b = ((bearingDeg % 360) + 360) % 360;
  if (b >= 337.5 || b < 22.5) return 'север';
  if (b < 67.5) return 'северо-восток';
  if (b < 112.5) return 'восток';
  if (b < 157.5) return 'юго-восток';
  if (b < 202.5) return 'юг';
  if (b < 247.5) return 'юго-запад';
  if (b < 292.5) return 'запад';
  return 'северо-запад';
}

function formatThreatLabelWithCount(
  munitionId: MunitionId | undefined,
  count: number,
  isShahed: boolean,
  forceOnePrefix = false,
): string {
  const mSpec = munitionId ? MUNITION_BY_ID[munitionId] : null;
  if (count <= 1) {
    if (munitionId === 'geran-5' || munitionId === 'geran-5-k5k') {
      const prefix = forceOnePrefix ? '1х ' : '';
      return munitionId === 'geran-5-k5k'
        ? `${prefix}реактивный «Герань-5 К5-К»`
        : `${prefix}реактивный «Герань-5»`;
    }
    if (munitionId === 'harpy-a1') {
      const prefix = forceOnePrefix ? '1х ' : '';
      return `${prefix}ударный «Гарпия-А1»`;
    }
    if (
      munitionId === 'gerbera-warhead' ||
      munitionId === 'gerbera-foam' ||
      munitionId === 'gerbera-2' ||
      munitionId === 'gerbera-2-foam'
    ) {
      const prefix = forceOnePrefix ? '1х ' : '';
      return munitionId === 'gerbera-2' || munitionId === 'gerbera-2-foam'
        ? `${prefix}БПЛА «Гербера-2»`
        : `${prefix}БПЛА «Гербера»`;
    }
    if (munitionId === 'parodya') {
      const prefix = forceOnePrefix ? '1х ' : '';
      return `${prefix}БПЛА-приманка «Пародия»`;
    }
    if (isShahed) {
      const prefix = forceOnePrefix ? '1х ' : '';
      if (munitionId === 'shahed-238') return `${prefix}реактивный «Шахед»`;
      return `${prefix}«Шахед»`;
    }
    return forceOnePrefix
      ? `1х ${mSpec?.shortName ?? mSpec?.name ?? 'Цель'}`
      : (mSpec?.name ?? 'Воздушная цель');
  }
  if (munitionId === 'geran-5' || munitionId === 'geran-5-k5k') {
    const label = munitionId === 'geran-5-k5k' ? 'реактивных «Герань-5 К5-К»' : 'реактивных «Герань-5»';
    return `${count}х ${label}`;
  }
  if (munitionId === 'harpy-a1') {
    return `${count}х «Гарпия-А1»`;
  }
  if (munitionId === 'gerbera-warhead' || munitionId === 'gerbera-foam') {
    return `${count}х «Гербера»`;
  }
  if (munitionId === 'gerbera-2' || munitionId === 'gerbera-2-foam') {
    return `${count}х «Гербера-2»`;
  }
  if (munitionId === 'parodya') {
    return `${count}х «Пародия»`;
  }
  if (isShahed) {
    const word = count <= 4 ? '«Шахеда»' : '«Шахедов»';
    if (munitionId === 'shahed-238') {
      return `${count}х реактивных ${word}`;
    }
    return `${count}х ${word}`;
  }
  if (mSpec) {
    return `${count}х ${mSpec.shortName}`;
  }
  return `${count}х целей`;
}

function formatGroupedTargetLine(
  g: TelegramTargetGroup,
  isRu: boolean,
  includeNearCity: boolean,
  isNational = false,
): string {
  const count = Math.max(1, g.count);
  const isGroup = count > 1;
  const flyVerb = isGroup ? 'летят' : 'летит';
  const dirLabel =
    !isNational && g.bearingDeg !== undefined
      ? computeCompassDirectionRu(g.bearingDeg)
      : null;
  const transitAcc =
    !isNational && g.transitOblast
      ? formatOblastTransitAccusative(g.transitOblast)
      : null;

  const fromCity = includeNearCity && g.nearCity ? g.nearCity : undefined;
  const toCity =
    g.targetCity && g.targetCity !== fromCity ? g.targetCity : undefined;

  if (g.carrierAircraftId) {
    const carrier = RUSSIAN_AIRCRAFT_BY_ID[g.carrierAircraftId];
    const mSpec = g.munitionId ? MUNITION_BY_ID[g.munitionId] : null;
    const label = `${count}х ${carrier.shortName}${mSpec ? ` (${mSpec.shortName})` : ''}`;
    const dest =
      fromCity && toCity
        ? `${flyVerb} с ${fromCity} → ${toCity}`
        : toCity
          ? `${flyVerb} → ${toCity}`
          : fromCity
            ? `в районе ${fromCity}`
            : transitAcc
              ? `транзит в ${transitAcc}`
              : dirLabel
                ? `курс на ${dirLabel}`
                : 'в воздухе';
    return `${label} ${dest}`;
  }

  const isShahed =
    g.munitionId === 'shahed-136' ||
    g.munitionId === 'shahed-238';
  const threatLabel = formatThreatLabelWithCount(g.munitionId, count, isShahed, true);

  let routeText = '';
  if (fromCity && toCity) {
    routeText = `${flyVerb} с ${fromCity} → ${toCity}`;
  } else if (toCity) {
    routeText = `${flyVerb} → ${toCity}`;
  } else if (fromCity) {
    routeText = `в районе ${fromCity}`;
  } else if (transitAcc) {
    routeText = `транзит в ${transitAcc}`;
  } else if (dirLabel) {
    routeText = `курс на ${dirLabel}`;
  } else {
    routeText = isRu ? 'в регионе' : 'в области';
  }

  const extraParts: string[] = [];
  if (transitAcc && (fromCity || toCity)) {
    extraParts.push(`транзит в ${transitAcc}`);
  }
  if (!toCity && !transitAcc && dirLabel && fromCity) {
    extraParts.push(`курс на ${dirLabel}`);
  }

  const altNote =
    g.altitudeMode === 'ultra-low'
      ? ' (45 м, вне РЛС)'
      : g.altitudeMode === 'low'
        ? ' (180 м)'
        : '';

  const extraSuffix = extraParts.length > 0 ? `, ${extraParts.join(', ')}` : '';
  return `${threatLabel} ${routeText}${extraSuffix}${altNote}`;
}

interface BuildingCasualtyProfile {
  dativeLabel: string;
  dayKilled: [number, number];
  dayWounded: [number, number];
  nightKilled: [number, number];
  nightWounded: [number, number];
  dayZeroKilledChance: number;
  dayZeroWoundedChance: number;
  nightZeroKilledChance: number;
  nightZeroWoundedChance: number;
}

const BUILDING_CASUALTY_PROFILES: Record<BuildingId, BuildingCasualtyProfile> = {
  residential: {
    dativeLabel: 'жилому кварталу',
    dayKilled: [1, 5],
    dayWounded: [4, 16],
    nightKilled: [0, 3],
    nightWounded: [1, 8],
    dayZeroKilledChance: 0.15,
    dayZeroWoundedChance: 0,
    nightZeroKilledChance: 0.45,
    nightZeroWoundedChance: 0.18,
  },
  factory: {
    dativeLabel: 'промышленному заводу',
    dayKilled: [1, 5],
    dayWounded: [5, 16],
    nightKilled: [0, 1],
    nightWounded: [0, 3],
    dayZeroKilledChance: 0.15,
    dayZeroWoundedChance: 0,
    nightZeroKilledChance: 0.82,
    nightZeroWoundedChance: 0.55,
  },
  metallurgy: {
    dativeLabel: 'меткомбинату',
    dayKilled: [2, 7],
    dayWounded: [6, 19],
    nightKilled: [0, 2],
    nightWounded: [0, 5],
    dayZeroKilledChance: 0.1,
    dayZeroWoundedChance: 0,
    nightZeroKilledChance: 0.65,
    nightZeroWoundedChance: 0.35,
  },
  port: {
    dativeLabel: 'портовой инфраструктуре',
    dayKilled: [1, 4],
    dayWounded: [3, 12],
    nightKilled: [0, 1],
    nightWounded: [0, 3],
    dayZeroKilledChance: 0.25,
    dayZeroWoundedChance: 0.05,
    nightZeroKilledChance: 0.85,
    nightZeroWoundedChance: 0.55,
  },
  'railway-hub': {
    dativeLabel: 'ж/д узлу',
    dayKilled: [1, 4],
    dayWounded: [3, 11],
    nightKilled: [0, 1],
    nightWounded: [0, 3],
    dayZeroKilledChance: 0.25,
    dayZeroWoundedChance: 0.05,
    nightZeroKilledChance: 0.82,
    nightZeroWoundedChance: 0.55,
  },
  'military-base': {
    dativeLabel: 'военной базе',
    dayKilled: [3, 11],
    dayWounded: [6, 22],
    nightKilled: [0, 4],
    nightWounded: [1, 8],
    dayZeroKilledChance: 0.08,
    dayZeroWoundedChance: 0,
    nightZeroKilledChance: 0.4,
    nightZeroWoundedChance: 0.2,
  },
  'command-center': {
    dativeLabel: 'командному пункту',
    dayKilled: [2, 7],
    dayWounded: [4, 13],
    nightKilled: [0, 3],
    nightWounded: [0, 5],
    dayZeroKilledChance: 0.12,
    dayZeroWoundedChance: 0,
    nightZeroKilledChance: 0.45,
    nightZeroWoundedChance: 0.25,
  },
  'ammo-depot': {
    dativeLabel: 'складу БК',
    dayKilled: [0, 3],
    dayWounded: [1, 7],
    nightKilled: [0, 1],
    nightWounded: [0, 2],
    dayZeroKilledChance: 0.4,
    dayZeroWoundedChance: 0.12,
    nightZeroKilledChance: 0.88,
    nightZeroWoundedChance: 0.65,
  },
  'oil-depot': {
    dativeLabel: 'нефтебазе / НПЗ',
    dayKilled: [0, 3],
    dayWounded: [2, 8],
    nightKilled: [0, 1],
    nightWounded: [0, 2],
    dayZeroKilledChance: 0.4,
    dayZeroWoundedChance: 0.1,
    nightZeroKilledChance: 0.88,
    nightZeroWoundedChance: 0.65,
  },
  'power-plant': {
    dativeLabel: 'ТЭС',
    dayKilled: [0, 3],
    dayWounded: [2, 9],
    nightKilled: [0, 1],
    nightWounded: [0, 3],
    dayZeroKilledChance: 0.35,
    dayZeroWoundedChance: 0.08,
    nightZeroKilledChance: 0.82,
    nightZeroWoundedChance: 0.5,
  },
  'hub-substation': {
    dativeLabel: 'узловой ПС 750 кВ',
    dayKilled: [0, 2],
    dayWounded: [1, 5],
    nightKilled: [0, 1],
    nightWounded: [0, 2],
    dayZeroKilledChance: 0.55,
    dayZeroWoundedChance: 0.22,
    nightZeroKilledChance: 0.92,
    nightZeroWoundedChance: 0.72,
  },
  substation: {
    dativeLabel: 'подстанции 330 кВ',
    dayKilled: [0, 1],
    dayWounded: [0, 3],
    nightKilled: [0, 0],
    nightWounded: [0, 1],
    dayZeroKilledChance: 0.72,
    dayZeroWoundedChance: 0.38,
    nightZeroKilledChance: 1,
    nightZeroWoundedChance: 0.85,
  },
  'gas-station': {
    dativeLabel: 'АЗС',
    dayKilled: [0, 2],
    dayWounded: [1, 6],
    nightKilled: [0, 0],
    nightWounded: [0, 2],
    dayZeroKilledChance: 0.45,
    dayZeroWoundedChance: 0.15,
    nightZeroKilledChance: 0.96,
    nightZeroWoundedChance: 0.75,
  },
  bridge: {
    dativeLabel: 'мосту',
    dayKilled: [0, 3],
    dayWounded: [1, 7],
    nightKilled: [0, 0],
    nightWounded: [0, 1],
    dayZeroKilledChance: 0.45,
    dayZeroWoundedChance: 0.18,
    nightZeroKilledChance: 0.95,
    nightZeroWoundedChance: 0.82,
  },
  'fire-station': {
    dativeLabel: 'пожарной части',
    dayKilled: [0, 2],
    dayWounded: [1, 6],
    nightKilled: [0, 1],
    nightWounded: [0, 3],
    dayZeroKilledChance: 0.42,
    dayZeroWoundedChance: 0.12,
    nightZeroKilledChance: 0.75,
    nightZeroWoundedChance: 0.42,
  },
  dtek: {
    dativeLabel: 'базе ДТЭК',
    dayKilled: [0, 2],
    dayWounded: [1, 6],
    nightKilled: [0, 0],
    nightWounded: [0, 2],
    dayZeroKilledChance: 0.45,
    dayZeroWoundedChance: 0.15,
    nightZeroKilledChance: 0.92,
    nightZeroWoundedChance: 0.72,
  },
};

export function computeObjectStrikeCasualties(params: {
  buildingId: BuildingId;
  damage: number;
  nextHp: number;
  simMinutes: number;
}): {
  killed: number;
  wounded: number;
  isNight: boolean;
} {
  const profile = BUILDING_CASUALTY_PROFILES[params.buildingId];
  const hour = getSimClockHours(params.simMinutes);
  const isNight = hour >= 18.0 || hour < 5.5;
  const isDestroyed = params.nextHp <= 0;
  const powerFactor = Math.max(
    0.45,
    Math.min(1.45, (params.damage / 65) * (isDestroyed ? 1.28 : 0.92)),
  );

  const [kMin, kMax] = isNight ? profile.nightKilled : profile.dayKilled;
  const [wMin, wMax] = isNight ? profile.nightWounded : profile.dayWounded;
  const zeroKChance = (isNight ? profile.nightZeroKilledChance : profile.dayZeroKilledChance) * (isDestroyed ? 0.78 : 1.0);
  const zeroWChance = (isNight ? profile.nightZeroWoundedChance : profile.dayZeroWoundedChance) * (isDestroyed ? 0.75 : 1.0);

  let killed = 0;
  if (kMax > 0 && Math.random() >= zeroKChance) {
    const rawK = kMin + Math.random() * Math.max(0.25, kMax - kMin);
    killed = Math.max(1, Math.round(rawK * powerFactor));
  }

  let wounded = 0;
  if (wMax > 0 && Math.random() >= zeroWChance) {
    const rawW = wMin + Math.random() * Math.max(0.25, wMax - wMin);
    wounded = Math.max(1, Math.round(rawW * powerFactor));
  }

  if (killed > 0 && wMax > 0 && wounded === 0) {
    wounded = 1;
  }

  return { killed, wounded, isNight };
}

export function buildTelegramMessageText(params: {
  country?: 'UA' | 'RU';
  count?: number;
  munitionId?: MunitionId;
  carrierAircraftId?: RussianAircraftId;
  airfieldName?: string;
  ferryTargetAirfieldName?: string;
  isFerryFlight?: boolean;
  isInterceptorPatrol?: boolean;
  targetCity?: string;
  nearCity?: string;
  transitOblast?: string;
  targetBuildingId?: BuildingId;
  targetBuildingName?: string;
  buildingDestroyed?: boolean;
  casualtiesKilled?: number;
  casualtiesWounded?: number;
  prevCasualtiesKilled?: number;
  prevCasualtiesWounded?: number;
  firefighterReportStage?: TelegramFirefighterStage;
  isNightStrike?: boolean;
  altitudeMode: AltitudeMode;
  eventKind: TelegramIntelEventKind;
  alertSubtype?: TelegramAlertSubtype;
  alertRaionNames?: string[];
  bearingDeg?: number;
  raionName?: string;
  groups?: TelegramTargetGroup[];
  countrySummary?: TelegramCountryOblastSummary[];
}): string {
  const isRu = params.country === 'RU';
  const count = Math.max(1, params.count ?? 1);
  const isGroup = count > 1;
  const pvoWord = isRu ? 'ПВО' : 'ППО';
  const enemyTag = isRu ? 'ВСУ' : 'РФ';

  if (params.eventKind === 'country_summary') {
    const summary = params.countrySummary ?? [];
    if (summary.length === 0) {
      return isRu
        ? '🟢 По России небо чистое — активные воздушные цели не фиксируются.'
        : '🟢 По Украине небо чистое — активные воздушные цели не фиксируются.';
    }
    const header = isRu
      ? '🛰 Общая сводка ПВО по России (все цели):'
      : '📡 Общая сводка по Украине (все воздушные цели):';
    const blocks: string[] = [header];
    for (const ob of summary) {
      const obName = formatOblastDisplayRu(ob.oblast);
      if (ob.groups.length === 1) {
        blocks.push(`📍 ${obName}: ${formatGroupedTargetLine(ob.groups[0], isRu, true, true)}`);
      } else if (ob.groups.length > 1) {
        blocks.push(`📍 ${obName}:`);
        for (const g of ob.groups) {
          blocks.push(`  • ${formatGroupedTargetLine(g, isRu, true, true)}`);
        }
      }
    }
    return blocks.join('\n');
  }

  if (
    params.groups &&
    params.groups.length > 1 &&
    (params.eventKind === 'entered' ||
      params.eventKind === 'tracking' ||
      params.eventKind === 'redirect')
  ) {
    const header = isRu ? '📡 Цели в регионе по направлениям:' : '📡 Цели в области по направлениям:';
    const lines = params.groups.map(
      (g) => `• ${formatGroupedTargetLine(g, isRu, true, false)}`,
    );
    return `${header}\n${lines.join('\n')}`;
  }

  if (params.eventKind === 'alert_off') {
    return isRu
      ? '🟢 Небо чистое! ОТБОЙ воздушной опасности. Режим тревоги снят.'
      : '🟢 Область чистая! ОТБОЙ воздушной тревоги. Можно покидать укрытия.';
  }

  if (params.eventKind === 'dorozvedka') {
    return isRu
      ? '🔎 Доразведка в регионе — новые воздушные цели не фиксируются. Дождитесь официального отбоя.'
      : '🔎 Дорозведка в области — воздушные цели больше не фиксируются. Оставайтесь в укрытиях до отбоя!';
  }

  if (params.eventKind === 'alert_on' || params.eventKind === 'alert_upgrade') {
    const raionList =
      params.alertRaionNames && params.alertRaionNames.length > 0
        ? ` (${params.alertRaionNames.slice(0, 3).join(', ')})`
        : '';
    if (params.alertSubtype === 'ballistic') {
      return isRu
        ? `🔴 ВНИМАНИЕ! БАЛЛИСТИЧЕСКАЯ УГРОЗА${raionList}! Немедленно пройдите в укрытия!`
        : `🔴 ВНИМАНИЕ! УГРОЗА ПРИМЕНЕНИЯ БАЛЛИСТИКИ${raionList}! Срочно в укрытия!`;
    }
    if (params.alertSubtype === 'aircraft') {
      return isRu
        ? `🔴 ОПАСНОСТЬ ПО АВИАЦИИ ВСУ${raionList} — возможен пуск крылатых ракет / УАБ!`
        : `🔴 ВОЗДУШНАЯ ТРЕВОГА — взлёт ракетоносителя РФ / ракетная опасность${raionList}!`;
    }
    if (params.alertSubtype === 'missile') {
      return isRu
        ? `🔴 РАКЕТНАЯ ОПАСНОСТЬ в регионе${raionList}! Соблюдайте меры безопасности!`
        : `🔴 РАКЕТНАЯ ОПАСНОСТЬ по области${raionList}! Находитесь в безопасных местах!`;
    }
    return isRu
      ? `🟡 ОПАСНОСТЬ АТАКИ БПЛА${raionList}. Дежурные средства ${pvoWord} в готовности.`
      : `🟡 ВОЗДУШНАЯ ТРЕВОГА (угроза ударных БПЛА)${raionList}. Следите за курсом!`;
  }

  if (params.eventKind === 'intercepted') {
    const isShahedInt =
      params.munitionId === 'shahed-136' ||
      params.munitionId === 'shahed-238';
    const targetNameInt = formatThreatLabelWithCount(params.munitionId, count, isShahedInt);
    const wherePlaceInt = params.nearCity
      ? params.raionName && !isRu
        ? `в районе ${params.nearCity} (${params.raionName})`
        : `в районе ${params.nearCity}`
      : params.raionName
        ? `в ${params.raionName}`
        : isRu
          ? 'в регионе'
          : 'в области';
    return isGroup
      ? `✅ Отработало ${pvoWord} — сбиты ${targetNameInt} ${wherePlaceInt}!`
      : `✅ Отработало ${pvoWord} — сбита цель (${targetNameInt}) ${wherePlaceInt}!`;
  }

  if (params.eventKind === 'explosion') {
    const wherePlace = params.nearCity
      ? params.raionName && !isRu
        ? `в районе ${params.nearCity} (${params.raionName})`
        : `в районе ${params.nearCity}`
      : params.raionName
        ? `в ${params.raionName}`
        : isRu
          ? 'в регионе'
          : 'в области';
    if (params.targetBuildingName) {
      const buildingDative = params.targetBuildingId
        ? BUILDING_CASUALTY_PROFILES[params.targetBuildingId]?.dativeLabel
        : undefined;
      const targetPhrase = buildingDative
        ? `по ${buildingDative}`
        : `по объекту («${params.targetBuildingName}»)`;
      const destroyedNote = params.buildingDestroyed ? ' (объект разрушен)' : '';
      const stage = params.firefighterReportStage;

      if (
        stage === 'impact' ||
        params.casualtiesKilled === undefined ||
        params.casualtiesWounded === undefined
      ) {
        return `💥 Прилёт ${targetPhrase}${destroyedNote} ${wherePlace}.\nНа месте возник пожар, направлены пожарно-спасательные службы.`;
      }

      const k = Math.max(0, Math.round(params.casualtiesKilled));
      const w = Math.max(0, Math.round(params.casualtiesWounded));
      const prevK =
        params.prevCasualtiesKilled !== undefined
          ? Math.max(0, Math.round(params.prevCasualtiesKilled))
          : undefined;
      const prevW =
        params.prevCasualtiesWounded !== undefined
          ? Math.max(0, Math.round(params.prevCasualtiesWounded))
          : undefined;
      const grew =
        (prevK !== undefined && k > prevK) || (prevW !== undefined && w > prevW);
      const nightNote = params.isNightStrike ? ' (ночное время)' : '';

      let casualtySummary = '';
      if (k === 0 && w === 0) {
        casualtySummary = `погибших и раненых нет${nightNote}`;
      } else if (k === 0) {
        casualtySummary = `погибших нет, раненых — ${w}${nightNote}`;
      } else if (w === 0) {
        casualtySummary = `погибших — ${k}, раненых нет`;
      } else {
        casualtySummary = `погибших — ${k}, раненых — ${w}`;
      }

      if (stage === 'arrived') {
        return `🚒 Пожарные прибыли на место прилёта ${targetPhrase} ${wherePlace} и ведут тушение.\nПервые данные спасателей: ${casualtySummary}.`;
      }
      if (stage === 'update') {
        const prefix = grew
          ? 'Число пострадавших увеличилось'
          : 'Обновление данных спасателей';
        return `🚒 Пожарные продолжают тушение и разбор завалов на месте прилёта ${targetPhrase} ${wherePlace}.\n${prefix}: ${casualtySummary}.`;
      }
      if (stage === 'extinguished') {
        const prefix = grew
          ? 'Число пострадавших к концу тушения возросло'
          : 'Итоговые данные спасателей';
        return `✅ Пожарные полностью потушили возгорание на месте прилёта ${targetPhrase} ${wherePlace}.\n${prefix}: ${casualtySummary}.`;
      }
      return `💥 Прилёт ${targetPhrase}${destroyedNote} ${wherePlace}.\nПо предварительным данным: ${casualtySummary}.`;
    }
    return `💥 Прогремел взрыв ${wherePlace}! Находитесь в укрытиях!`;
  }

  const mSpec = params.munitionId ? MUNITION_BY_ID[params.munitionId] : null;
  const isShahed =
    params.munitionId === 'shahed-136' ||
    params.munitionId === 'shahed-238';
  const dirLabel =
    params.bearingDeg !== undefined ? computeCompassDirectionRu(params.bearingDeg) : null;
  const transitAcc = params.transitOblast
    ? formatOblastTransitAccusative(params.transitOblast)
    : null;

  if (params.eventKind === 'air_takeoff' && params.carrierAircraftId) {
    const carrier = RUSSIAN_AIRCRAFT_BY_ID[params.carrierAircraftId];
    const fromPart = params.airfieldName ? ` с аэродрома «${params.airfieldName}»` : '';
    if (params.isFerryFlight) {
      const destPart = params.ferryTargetAirfieldName
        ? ` — перелёт на аэродром «${params.ferryTargetAirfieldName}»`
        : ' — перелёт на другой аэродром';
      return `✈️ Зафиксирован взлёт ${isGroup ? `${count}х ` : ''}${carrier.shortName} (${enemyTag})${fromPart}${destPart}.`;
    }
    if (params.isInterceptorPatrol) {
      return `✈️ Вылет ${isGroup ? `${count}х ` : ''}${carrier.shortName} (${enemyTag})${fromPart} — патрулирование ${pvoWord === 'ПВО' ? 'ППО ВСУ' : 'ВКС РФ'}${
        params.targetCity ? ` в районе ${params.targetCity}` : dirLabel ? ` (курс на ${dirLabel})` : ''
      }.`;
    }
    return `✈️ ВНИМАНИЕ! Вылет ${isGroup ? `${count}х ` : ''}${carrier.shortName} (${enemyTag})${fromPart} — возможны пуски ракет ${mSpec?.shortName ?? ''}${
      params.targetCity
        ? ` в направлении ${params.targetCity}`
        : transitAcc
          ? ` (курс через ${transitAcc})`
          : dirLabel
            ? ` (курс на ${dirLabel})`
            : ''
    }!`;
  }

  if (params.eventKind === 'air_missile_launch' && params.carrierAircraftId && mSpec) {
    const carrier = RUSSIAN_AIRCRAFT_BY_ID[params.carrierAircraftId];
    return `🚀 ПУСКИ РАКЕТ (${enemyTag})! Борт ${carrier.shortName} выполнил пуск ${count > 1 ? `${count}× ` : ''}${mSpec.shortName}${
      params.targetCity
        ? ` в направлении ${params.targetCity}`
        : transitAcc
          ? ` — курс через ${transitAcc}`
          : dirLabel
            ? ` — курс на ${dirLabel}`
            : ''
    }!`;
  }

  if (params.carrierAircraftId && mSpec) {
    const carrier = RUSSIAN_AIRCRAFT_BY_ID[params.carrierAircraftId];
    if (params.isFerryFlight) {
      return `✈️ ${isGroup ? `${count}х ` : ''}${carrier.shortName} (${enemyTag})${
        transitAcc ? ` — транзит в ${transitAcc}` : dirLabel ? ` — курс на ${dirLabel}` : ''
      }, перелёт${params.ferryTargetAirfieldName ? ` на аэродром «${params.ferryTargetAirfieldName}»` : ''}.`;
    }
    if (params.isInterceptorPatrol) {
      return `✈️ В воздухе ${isGroup ? `${count}х ` : ''}${carrier.shortName} (${enemyTag}, патруль)${
        transitAcc ? ` — транзит в ${transitAcc}` : dirLabel ? ` — курс на ${dirLabel}` : ''
      }.`;
    }
    return `✈️ В воздухе ${isGroup ? `${count}х ` : ''}${carrier.shortName} (${enemyTag}, носитель ${mSpec.shortName})${
      transitAcc
        ? ` — транзит в ${transitAcc}`
        : dirLabel
          ? ` — курс на ${dirLabel}`
          : ''
    } — возможны пуски ракет!`;
  }

  const threatLabel = formatThreatLabelWithCount(params.munitionId, count, isShahed);
  const flyVerb = isGroup ? 'летят' : 'летит';
  const fromCity = params.nearCity;
  const toCity =
    params.targetCity && params.targetCity !== fromCity ? params.targetCity : undefined;

  const arrowRoute =
    fromCity && toCity
      ? `${flyVerb} с ${fromCity} → ${toCity}`
      : toCity
        ? `${flyVerb} → ${toCity}`
        : fromCity
          ? `в районе ${fromCity}`
          : params.raionName
            ? isRu
              ? `над ${params.raionName}`
              : `через ${params.raionName}`
            : isRu
              ? 'в регионе'
              : 'в области';

  const extraSuffixParts: string[] = [];
  if (transitAcc) {
    extraSuffixParts.push(`транзит в ${transitAcc}`);
  }
  if (!toCity && !transitAcc && dirLabel) {
    extraSuffixParts.push(`курс на ${dirLabel}`);
  }
  const extraSuffix =
    extraSuffixParts.length > 0 ? `, ${extraSuffixParts.join(', ')}` : '';

  if (params.eventKind === 'climbed') {
    const radarStatus =
      params.altitudeMode === 'low'
        ? isGroup
          ? `набрали высоту и появились на радарах ${pvoWord} (180 м)`
          : `набрала высоту и появилась на радарах ${pvoWord} (180 м)`
        : isGroup
          ? `набрали высоту и уже фиксируются радарами ${pvoWord}`
          : `набрала высоту и уже фиксируется радарами ${pvoWord}`;
    return `📡 ${threatLabel} ${radarStatus} — ${arrowRoute}${extraSuffix}!`;
  }

  if (params.eventKind === 'dropped_radar_lost') {
    return `🔇 ${threatLabel} ${isGroup ? 'снизились' : 'снизилась'} до 45 м и ${isGroup ? 'пропали' : 'пропала'} с радаров ${pvoWord} — ${arrowRoute}${extraSuffix}.`;
  }

  if (params.eventKind === 'dropped') {
    return `📉 ${threatLabel} ${isGroup ? 'снизились' : 'снизилась'} до 180 м (в зоне РЛС) — ${arrowRoute}${extraSuffix}.`;
  }

  if (params.eventKind === 'redirect') {
    return `↪️ ${threatLabel} ${isGroup ? 'сменили направление' : 'сменил направление'}: ${arrowRoute}${extraSuffix}!`;
  }

  if (params.altitudeMode === 'ultra-low') {
    return isShahed
      ? `🛵 ${threatLabel} ${arrowRoute}${extraSuffix}. Высота 45 м — радары не фиксируют!`
      : `⚠️ ${threatLabel} ${arrowRoute}${extraSuffix}. Высота ~45 м (вне РЛС)!`;
  }

  if (params.altitudeMode === 'low') {
    return isShahed
      ? `🛵 ${threatLabel} ${arrowRoute}${extraSuffix} (высота 180 м).`
      : `⚠️ ${threatLabel} ${arrowRoute}${extraSuffix} (высота 180 м).`;
  }

  if (mSpec?.profile === 'ballistic') {
    return `🔴 БЫСТРАЯ ЦЕЛЬ! ${threatLabel} ${arrowRoute}${extraSuffix}! Немедленно в укрытия!`;
  }

  if (params.eventKind === 'tracking') {
    return isShahed
      ? `🛵 ${threatLabel} ${arrowRoute}${extraSuffix}.`
      : `🚀 ${threatLabel} ${arrowRoute}${extraSuffix}.`;
  }

  return isShahed
    ? `⚠️ ${threatLabel} ${arrowRoute}${extraSuffix}.`
    : `🚀 ${threatLabel} ${arrowRoute}${extraSuffix}.`;
}
