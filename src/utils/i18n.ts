import {
  AIR_DEFENSE_BY_ID,
  BUILDING_BY_ID,
  MUNITION_BY_ID,
  type AirDefenseId,
  type BuildingId,
  type MunitionId,
} from '../data/munitions';
import { RUSSIAN_AIRCRAFT_BY_ID, type RussianAircraftId } from '../data/airfields';

export type AppLang = 'ru' | 'uk' | 'en';

export const APP_LANG_STORAGE_KEY = 'airdef_lang_v1';

export const APP_LANG_OPTIONS: Array<{ id: AppLang; short: string; label: string }> = [
  { id: 'ru', short: 'RU', label: 'Русский' },
  { id: 'uk', short: 'UK', label: 'Українська' },
  { id: 'en', short: 'EN', label: 'English' },
];

export function loadAppLang(): AppLang {
  if (typeof window === 'undefined') return 'ru';
  try {
    const raw = window.localStorage.getItem(APP_LANG_STORAGE_KEY);
    if (raw === 'ru' || raw === 'uk' || raw === 'en') return raw;
  } catch {
    // ignore storage errors
  }
  return 'ru';
}

export function saveAppLang(lang: AppLang): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(APP_LANG_STORAGE_KEY, lang);
  } catch {
    // ignore storage errors
  }
}

const SIM_BASE_UTC_MS = Date.UTC(2026, 10, 23, 8, 0, 0);

const MONTHS_BY_LANG: Record<AppLang, string[]> = {
  ru: ['янв', 'фев', 'мар', 'апр', 'май', 'июн', 'июл', 'авг', 'сен', 'окт', 'ноя', 'дек'],
  uk: ['січ', 'лют', 'бер', 'кві', 'тра', 'чер', 'лип', 'сер', 'вер', 'жов', 'лис', 'гру'],
  en: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
};

export function formatSimClock(simTimeMinutes: number, lang: AppLang = 'ru'): string {
  const totalMins = Math.max(0, Math.floor(simTimeMinutes));
  const d = new Date(SIM_BASE_UTC_MS + totalMins * 60_000);
  const dayNum = Math.floor(totalMins / (24 * 60)) + 1;
  const dd = String(d.getUTCDate()).padStart(2, '0');
  const mon = MONTHS_BY_LANG[lang][d.getUTCMonth()];
  const yyyy = d.getUTCFullYear();
  const hh = String(d.getUTCHours()).padStart(2, '0');
  const mm = String(d.getUTCMinutes()).padStart(2, '0');
  const dayAbbr = lang === 'en' ? 'D.' : 'Д.';
  return `${dd} ${mon} ${yyyy} · ${hh}:${mm} (${dayAbbr}${dayNum})`;
}

export function getSimClockHours(simTimeMinutes: number): number {
  const totalMins = Math.max(0, simTimeMinutes);
  return ((480 + totalMins) % 1440) / 60;
}

export function formatSimTimeShort(simTimeMinutes: number): string {
  const totalMins = Math.max(0, Math.floor(simTimeMinutes));
  const d = new Date(SIM_BASE_UTC_MS + totalMins * 60_000);
  const hh = String(d.getUTCHours()).padStart(2, '0');
  const mm = String(d.getUTCMinutes()).padStart(2, '0');
  return `${hh}:${mm}`;
}

export function formatSimDateShort(simTimeMinutes: number, lang: AppLang = 'ru'): string {
  const totalMins = Math.max(0, Math.floor(simTimeMinutes));
  const d = new Date(SIM_BASE_UTC_MS + totalMins * 60_000);
  const dd = String(d.getUTCDate()).padStart(2, '0');
  const mon = MONTHS_BY_LANG[lang][d.getUTCMonth()];
  const dayNum = Math.floor(totalMins / (24 * 60)) + 1;
  const dayAbbr = lang === 'en' ? 'D.' : 'Д.';
  return `${dd} ${mon} (${dayAbbr}${dayNum})`;
}

export function formatSavedAtLabel(ts: number, lang: AppLang = 'ru'): string {
  try {
    const locale = lang === 'uk' ? 'uk-UA' : lang === 'en' ? 'en-US' : 'ru-RU';
    return new Intl.DateTimeFormat(locale, {
      day: '2-digit',
      month: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(ts));
  } catch {
    return '';
  }
}

export interface UiText {
  appName: string;
  tagline: string;
  playBtn: string;
  playSub: string;
  leadersTitle: string;
  leadersSub: string;
  telegramChannelTitle: string;
  telegramChannelSub: string;
  nicknameLabel: string;
  nicknamePlaceholder: string;
  randomNickBtn: string;
  yourPlaytimeLabel: string;
  playerCol: string;
  playtimeCol: string;
  youBadge: string;
  leadersEmpty: string;
  leadersHint: string;
  authTabRegister: string;
  authTabLogin: string;
  passwordLabel: string;
  passwordPlaceholder: string;
  passwordHint: string;
  registerBtn: string;
  loginBtn: string;
  logoutBtn: string;
  switchOrCreateNickBtn: string;
  cancelCreateAnotherBtn: string;
  keepOldAccountNote: (nick: string, time: string) => string;
  passwordProtectedBadge: string;
  activeAccountNote: string;
  deleteAccountBtn: string;
  deleteConfirmPrompt: (nick: string) => string;
  deleteConfirmYes: string;
  deleteConfirmCancel: string;
  accountCreatedBadge: string;
  accountLoggedInBadge: string;
  accountDeletedBadge: string;
  errInvalidNick: string;
  errInvalidPassword: string;
  errNicknameTaken: (nick: string) => string;
  errAccountNotFound: (nick: string) => string;
  errWrongPassword: string;
  errTooManyAttempts: string;
  errAuthGeneric: string;
  goToLoginAction: string;
  goToRegisterAction: string;
  clickRowHint: string;
  featurePvo: string;
  featureAir: string;
  featureManual: string;
  back: string;
  chooseMode: string;
  chooseModeSub: string;
  sandboxTitle: string;
  sandboxOpenMap: string;
  sandboxDesc: string;
  sandboxTag1: string;
  sandboxTag2: string;
  sandboxSavedPrefix: string;
  sandboxSavedDesc: string;
  sandboxResumeBtn: string;
  sandboxNewMapBtn: string;
  deleteBtn: string;
  aiTitle: string;
  aiStartBtn: string;
  aiDesc: (playerCount: number, enemyCount: number) => string;
  aiZeroStartDesc: (money: number, dailyCap: number) => string;
  aiStartBudget: (money: number) => string;
  aiIncomeTag: string;
  dailyLimitLabel: (used: number, max: number) => string;
  dailyLimitReached: (max: number) => string;
  unlimitedTag: string;
  pvoUaTitle: string;
  pvoRuTitle: string;
  dronesOnlyBadge: string;
  dronesAndMissilesBadge: string;
  patrolShort: string;
  interceptorPatrolHint: string;
  interceptorMissileHint: string;
  sortieCostLabel: (cost: number) => string;
  levelShort: (lvl: number) => string;
  upgradeBtn: (nextLevel: number, cost: number) => string;
  maxLevelBadge: string;
  aiEnemyPvoSection: string;
  launchersShort: string;
  pvoShort: string;
  objectsShort: string;
  enemyObjectsShort: string;
  airfieldsShort: string;
  targetsShort: string;
  interceptedShort: string;
  explosionsShort: string;
  menuBtn: string;
  headerTitleAi: string;
  headerTitleSandbox: string;
  objectsWord: string;
  waveWord: string;
  waveAbbr: string;
  frontBtn: string;
  frontTitle: string;
  regionsBtn: string;
  regionsTitle: string;
  labelsBtn: string;
  nightBtn: string;
  nightTitle: string;
  nightModeLabel: string;
  nightModeSub: string;
  alertBtn: string;
  alertTitle: string;
  soundBtn: string;
  mutedBtn: string;
  saveBtn: string;
  saveTitle: string;
  restartBtn: string;
  clearBtn: string;
  restartTitle: string;
  clearTitle: string;
  phoneBtn: string;
  phoneTitle: string;
  statsBtn: string;
  statsTitle: string;
  tabAll: string;
  tabStrike: string;
  tabPvo: string;
  tabInfra: string;
  tabObjects: string;
  tabMap: string;
  tabAlert: string;
  tabTech: string;
  tabSummary: string;
  sirensAndAlerts: string;
  statusMissile: string;
  statusDrone: string;
  statusQuiet: string;
  yellowAlert: string;
  redAlert: string;
  raionUnit: string;
  airRaidSiren: string;
  airRaidSirenSub: string;
  autoOnInRaions: string;
  sirenVolume: string;
  targetAndPvoVolume: string;
  droneVolume: string;
  missileAndInterceptVolume: string;
  missileVolumeShort: string;
  alertHoldover: string;
  alertHoldoverDesc: string;
  alertRadius: string;
  alertRadiusDesc: string;
  languageLabel: string;
  onWord: string;
  offWord: string;
  secShort: string;
  kmShort: string;
  kmhShort: string;
  perSecShort: string;
  ammoShort: string;
  unitsShort: string;
  ruCarriersTitle: string;
  krKabBadge: string;
  ruAirfieldsTitle: string;
  basesCount: (n: number) => string;
  hideWord: string;
  showOnMap: string;
  goToWord: string;
  onMapWord: string;
  onUaMapWord: string;
  inSeaWord: string;
  placeCustomRuAirfield: string;
  clickRuOrOccupied: string;
  ruNavalShip: string;
  ruNavalShipSub: string;
  ruGroundTitle: string;
  groundLaunchersTag: string;
  uaSectionTitle: string;
  uaTerritoryTag: string;
  uaAirfieldsTitle: string;
  placeCustomUaAirfield: string;
  clickControlledUa: string;
  pvoSectionTitle: string;
  autoInterceptTag: string;
  radarOverview: (km: number) => string;
  pvoSpecsLine: (rangeKm: number, ammo: number, unitWord: string, cd: number) => string;
  roundsShort: string;
  burstsShort: string;
  missilesShort: string;
  defendedObjectsTitle: string;
  enemyTargetsTitle: string;
  infraAndObjectsTitle: string;
  typesCount: (n: number) => string;
  buildingScaleLabel: string;
  deployedOnMapTitle: string;
  emptyMapHint: string;
  emptyMapHintShort: string;
  territoryUa: string;
  territoryRu: string;
  territoryOccupied: string;
  territorySea: string;
  shipLabel: string;
  launcherLabel: string;
  sortieDone: string;
  ammoEmpty: string;
  reloadBtn: string;
  repairBtn: string;
  sellTooltip: (refund: number) => string;
  radarLabel: string;
  rangeWord: string;
  overviewWord: string;
  statsDrawerTitle: string;
  statsSummaryTab: string;
  pvoSummaryTab: string;
  journalTab: string;
  tempoWord: string;
  pauseBtn: string;
  resumeBtn: string;
  pausedBadge: string;
  pvoEfficiency: string;
  interceptedCount: string;
  missesCount: string;
  defenseWave: string;
  totalLaunches: string;
  shotDownInAir: string;
  missedHits: string;
  impactsExplosions: string;
  integrityLabel: string;
  destroyedUnitsLabel: string;
  radarPicture: string;
  uavsWord: string;
  missilesAndKabWord: string;
  aviationWord: string;
  objectsInOrder: string;
  pvoAndRadars: string;
  damagedShort: string;
  noAmmoShort: string;
  incomeFromObjects: string;
  alertsDroneMissile: string;
  filterAll: string;
  filterIntercepts: string;
  filterImpacts: string;
  filterMisses: string;
  filterLaunches: string;
  journalEmpty: string;
  tagIntercept: string;
  tagMiss: string;
  tagImpact: string;
  tagLaunch: string;
  tgTitle: string;
  tgReadAll: string;
  tgUkraine: string;
  tgRussia: string;
  tgSearchUa: string;
  tgSearchRu: string;
  tgQuiet: string;
  tgSubscribers: string;
  tgNoMessages: string;
  tgMonitoringFooter: string;
  tgHomeTitle: string;
  tgHomeHint: string;
  tgPvoSummaryBtn: string;
  tgChannelsBtn: string;
  tgMissileThreat: (n: number) => string;
  tgDroneThreat: (n: number) => string;
  tgAlertOff: string;
  tgAlertBallistic: string;
  tgAlertAircraft: string;
  tgAlertMissile: string;
  tgAlertDrone: string;
  tgShotDownRu: string;
  tgShotDownUa: string;
  tgDorozvedka: string;
  tgExplosion: string;
  tgAirTakeoff: string;
  tgAirFerry: string;
  tgAirMissileLaunch: string;
  tgOnTarget: string;
  tgTransit: string;
  tgCourse: string;
  tgInOblast: string;
  exitModalTitle: string;
  exitModalBody: string;
  saveAndExit: string;
  exitWithoutSave: string;
  cancelBtn: string;
  defeatSubtitle: string;
  defeatTitle: string;
  victorySubtitle: string;
  victoryTitle: string;
  wavesRepelled: string;
  shotDownPvo: string;
  pvoAccuracy: string;
  simTimeLabel: string;
  realTimeDefense: (sec: number, explosions: number) => string;
  playAgainBtn: string;
  toMenuBtn: string;
  restartShortBtn: string;
  airfieldBasePrefixUa: string;
  airfieldBasePrefixRu: string;
  aircraftOfBase: (n: number) => string;
  howManyBombs: string;
  howManyMissiles: string;
  boardsBack: string;
  upToWord: string;
  totalDmgLabel: (dmg: number) => string;
  mobileMapTab: string;
  mobileTechTab: string;
  mobileTelegramTab: string;
  mobileSummaryTab: string;
  afTabOrder: string;
  afTabAttack: string;
  afTabTransfer: string;
  afAviationCol: string;
  afMissilesCol: string;
  afFreePrice: string;
  afPriceWord: string;
  afInHangar: string;
  afInStock: string;
  afOrderBtn: string;
  afReadyWord: string;
  afNoAircraftHint: string;
  afNoMissilesHint: string;
  afEquipLaunchBtn: string;
  afLaunchPatrolBtn: string;
  afQueueBuilding: string;
  afInQueueWord: string;
  afTransferTarget: string;
  afNoOtherAirfields: string;
  afFerryPlaneBtn: string;
  afSendMissileOne: string;
  afSendMissileAll: string;
  afHangarEmpty: string;
  afStockEmpty: string;
  afBuiltInWeapon: string;
  afIncomingFerries: string;
  afArrivedFerries: string;
  afFromBasePrefix: string;
  afInFlightBadge: string;
  afUseInAttackBtn: string;
  afNoArrivedFerries: string;
  aiEvadePvoBtn: string;
  aiEvadePvoAutoOn: string;
  aiEvadePvoTitle: string;
  aiHuntBtn: string;
  aiHuntTitle: string;
  handOverToAiBtn: string;
  aiHuntManualBtn: string;
  aiHuntPatrolBadge: string;
  aiHuntAttackBadge: string;
  aiHuntFallbackBadge: string;
  aiRouteClearMsg: string;
  aiRouteDirectMsg: string;
  multiLaunchersLabel: (n: number) => string;
  mobileMultiSelectBtn: string;
  mobileMultiSelectHint: string;
  pcControlsLegend: string;
  satScanBtn: string;
  satScanHint: string;
  satScanCostLabel: string;
  reconDescBadge: string;
  reconDoneMsg: string;
  decoyPoppedMsg: string;
  lastSeenPrefix: string;
  firingFlashTag: string;
  metersShort: string;
  altHighLabel: string;
  altLowLabel: string;
  altUltraLowLabel: string;
  etaShortLabel: string;
  joystickBtn: string;
  exitTrackBtn: string;
  holidayTreeMenuTitle: string;
  holidayTreeMenuSub: string;
  holidayTreeModalTitle: string;
  holidayTreeModalSub: string;
  holidayGiftLockedHint: string;
  holidayLockedBadge: string;
  holidayOpenGiftHint: string;
  holidayGiftDecoyMsg: string;
  holidayGiftWinTitle: string;
  holidayGiftWinDesc: string;
  holidayAlreadyUnlockedTitle: string;
  holidayAlreadyUnlockedDesc: string;
  holidayPlayWithGeran5Btn: string;
  holidaySecretPopupTitle: string;
  holidaySecretCoolBtn: string;
  holidayGiftCrateTag: string;
  holidayGiftBoxLabel: (n: number) => string;
  holidaySeasonBanner: string;
  holidayGarlandLabel: string;
  holidayModeTwinkle: string;
  holidayModeWave: string;
  holidayConfettiBtn: string;
  holidaySecretHintShort: string;
  holidayUnlockedShort: string;
  holidaySantaWishes: string[];
  holidayGarlandHint: string;
  holidaySantaAria: string;
  holidayPostcardContinueBtn: string;
  holidayPostcardCloseBtn: string;
  holidayPostcardKicker: (boxNum: number) => string;
  holidayPostcards: Record<
    'st_nicholas' | 'new_year' | 'winter_christmas',
    {
      label: string;
      title: string;
      wish: string;
      signoff: string;
      stampCode: string;
    }
  >;
  loadingBootSub: string;
  loadingMapSandboxTitle: string;
  loadingMapAiTitle: string;
  loadingMapFrontlineTitle: string;
  frontlineTitle: string;
  frontlineDesc: string;
  frontlineTag1: string;
  frontlineTag2: string;
  frontlineOpenBtn: string;
  headerTitleFrontline: string;
  frontlineBlueLabel: string;
  frontlineGreyLabel: string;
  frontlineRedLabel: string;
  frontlinePlayAsLabel: string;
  frontlineSpeedLabel: string;
  frontlineCapturedLabel: string;
  frontlineResetBtn: string;
  frontlineDrawBtn: string;
  frontlinePanBtn: string;
  frontlineLegendHint: string;
  frontlineGreyWidthLabel: string;
  frontlineCaptureTimeLabel: string;
  frontlineGameDayLabel: string;
  loadingStageTiles: string;
  loadingStageModels: string;
  loadingStageSystems: string;
  loadingStageReady: string;
  hudTreeBtn: string;
  hudTreeTooltip: string;
  hudPopperTooltip: string;
  hudWinterTag: string;
  newShahedsSectionTitle: string;
  perLaunchCostTag: string;
  bothSidesTag: string;
  gerberaCatalogName: string;
  gerberaCatalogHint: string;
  gerberaModalTitle: string;
  gerberaModalSub: string;
  gerberaOptWarheadTitle: string;
  gerberaOptWarheadDesc: string;
  gerberaOptFoamTitle: string;
  gerberaOptFoamDesc: string;
  gerbera2CatalogName: string;
  gerbera2CatalogHint: string;
  gerbera2ModalTitle: string;
  gerbera2ModalSub: string;
  gerbera2OptWarheadTitle: string;
  gerbera2OptWarheadDesc: string;
  gerbera2OptFoamTitle: string;
  gerbera2OptFoamDesc: string;
  pvoFireControlTitle: string;
  pvoFireAllowedBtn: string;
  pvoFireHoldBtn: string;
  pvoReloadBtn: (cost?: number) => string;
  pvoRadarOkBadge: string;
  pvoRadarNoLinkBadge: string;
}

const UI_TEXT: Record<AppLang, UiText> = {
  ru: {
    appName: 'Оперативный штаб ПВО',
    tagline: 'Тактический симулятор противовоздушной обороны, пусков БПЛА, крылатых и баллистических ракет',
    playBtn: 'Играть',
    playSub: 'Против ИИ или в песочнице',
    leadersTitle: 'Лидеры',
    leadersSub: 'Рекорды и время в игре',
    telegramChannelTitle: 'Наш Telegram-канал',
    telegramChannelSub: 'Новости и обновления',
    nicknameLabel: 'Никнейм',
    nicknamePlaceholder: 'Введите любой или рандомный ник...',
    randomNickBtn: 'Рандомный ник',
    yourPlaytimeLabel: 'Время в игре',
    playerCol: 'Игрок',
    playtimeCol: 'Время в игре',
    youBadge: 'Вы',
    leadersEmpty: 'Список пока пуст. Придумайте ник и пароль выше, чтобы занять первое место.',
    leadersHint: 'Создайте ник и свой пароль — оба останутся в базе. Если позже создадите другой ник, старый аккаунт никуда не пропадёт.',
    authTabRegister: 'Создать аккаунт',
    authTabLogin: 'Войти по паролю',
    passwordLabel: 'Пароль (придумайте сами)',
    passwordPlaceholder: 'От 4 символов...',
    passwordHint: 'Минимум 4 символа. По этому нику и паролю можно будет войти в любое время.',
    registerBtn: 'Создать и сохранить',
    loginBtn: 'Войти в аккаунт',
    logoutBtn: 'Выйти',
    switchOrCreateNickBtn: 'Создать другой ник',
    cancelCreateAnotherBtn: 'Назад к аккаунту',
    keepOldAccountNote: (nick, time) =>
      `Аккаунт «${nick}» (${time}) останется сохранён со своим паролем — вы сможете войти в него снова в любой момент.`,
    passwordProtectedBadge: 'Защищён паролем',
    activeAccountNote: 'Время копится на этот аккаунт во время игры. Если создадите другой ник — этот аккаунт останется в таблице со своим паролем.',
    deleteAccountBtn: 'Удалить аккаунт',
    deleteConfirmPrompt: (nick) => `Удалить аккаунт «${nick}» из лидеров?`,
    deleteConfirmYes: 'Да, удалить',
    deleteConfirmCancel: 'Отмена',
    accountCreatedBadge: 'Аккаунт создан и виден всем',
    accountLoggedInBadge: 'Вход выполнен',
    accountDeletedBadge: 'Аккаунт удалён',
    errInvalidNick: 'Введите никнейм от 1 до 24 символов.',
    errInvalidPassword: 'Пароль должен быть от 4 до 64 символов (не только пробелы).',
    errNicknameTaken: (nick) => `Ник «${nick}» уже занят. Если это ваш аккаунт — войдите по его паролю.`,
    errAccountNotFound: (nick) => `Аккаунт «${nick}» не найден. Вы можете создать его во вкладке «Создать аккаунт».`,
    errWrongPassword: 'Неверный пароль для этого ника.',
    errTooManyAttempts: 'Слишком много попыток входа. Подождите минуту.',
    errAuthGeneric: 'Не удалось выполнить запрос. Попробуйте ещё раз.',
    goToLoginAction: 'Перейти ко входу →',
    goToRegisterAction: 'Создать этот ник →',
    clickRowHint: 'Подсказка: нажмите на любой ник в таблице, чтобы быстро подставить его для входа.',
    featurePvo: 'Системы ППО и РЛС',
    featureAir: 'Авиация и ракеты',
    featureManual: 'Ручное управление',
    back: 'Назад',
    chooseMode: 'Выбор режима',
    chooseModeSub: 'Выберите формат тактической операции на карте',
    sandboxTitle: 'Песочница',
    sandboxOpenMap: 'Открыть карту →',
    sandboxDesc: 'Свободное размещение любых пусковых установок, аэродромов, систем ППО, радаров и объектов без ограничений по ресурсам.',
    sandboxTag1: 'Все виды техники',
    sandboxTag2: 'Без лимита $',
    sandboxSavedPrefix: 'Сохр.',
    sandboxSavedDesc: 'Найдена сохранённая расстановка на карте. Можно продолжить с неё или начать заново.',
    sandboxResumeBtn: 'Продолжить сохранение →',
    sandboxNewMapBtn: 'Новая карта',
    deleteBtn: 'Удалить',
    aiTitle: 'Против ИИ',
    aiStartBtn: 'Начать операцию →',
    aiDesc: (p, e) => `Развивайте экономику с нуля (${p} наш. / ${e} враж. объектов), стройте ППО и бейте по целям ИИ.`,
    aiZeroStartDesc: (m, d) => `Обе стороны начинают с нуля со стартом $${m}: стройте до ${d} объектов в день (ППО и аэродромы без лимита).`,
    aiStartBudget: (m) => `Старт: $${m}`,
    aiIncomeTag: 'С нуля · Доход',
    dailyLimitLabel: (u, m) => `Лимит/день: ${u}/${m}`,
    dailyLimitReached: (m) => `Дневной лимит объектов (${m}/${m}) исчерпан`,
    unlimitedTag: 'Без лимита',
    pvoUaTitle: 'ППО Украины и Запада',
    pvoRuTitle: 'Российское ПВО',
    dronesOnlyBadge: 'Только БПЛА',
    dronesAndMissilesBadge: 'БПЛА и ракеты',
    patrolShort: 'Патруль',
    interceptorPatrolHint: 'Выберите точку патруля — перехват только БПЛА',
    interceptorMissileHint: 'Выберите точку патруля — перехват БПЛА и крылатых ракет',
    sortieCostLabel: (c) => `Вылет: $${c}`,
    levelShort: (lvl) => `Ур.${lvl}`,
    upgradeBtn: (nextLevel, cost) => `Ур.${nextLevel} ($${cost})`,
    maxLevelBadge: 'Ур.3 MAX',
    aiEnemyPvoSection: 'ПВО противника',
    launchersShort: 'ПУ',
    pvoShort: 'ППО',
    objectsShort: 'Объекты',
    enemyObjectsShort: 'Цели ИИ',
    airfieldsShort: 'Аэродромы',
    targetsShort: 'Цели',
    interceptedShort: 'Сбито',
    explosionsShort: 'Взрывы',
    menuBtn: 'Меню',
    headerTitleAi: 'Против ИИ',
    headerTitleSandbox: 'Оперативный штаб',
    objectsWord: 'Объекты',
    waveWord: 'Волна',
    waveAbbr: 'В',
    frontBtn: 'Фронт',
    frontTitle: 'Линия фронта',
    regionsBtn: 'Регионы',
    regionsTitle: 'Районы и воздушные тревоги',
    labelsBtn: 'Названия',
    nightBtn: 'Ночь',
    nightTitle: 'Включить или отключить ночной цикл на карте',
    nightModeLabel: 'Ночной режим карты',
    nightModeSub: 'Спутниковая карта ночью (NASA) с 17:00 до 05:00',
    alertBtn: 'Тревога',
    alertTitle: 'Настройки сирен, тревог и языка',
    soundBtn: 'Звук',
    mutedBtn: 'Без звука',
    saveBtn: 'Сохранить',
    saveTitle: 'Сохранить расстановку песочницы',
    restartBtn: 'Рестарт',
    clearBtn: 'Очистить',
    restartTitle: 'Начать заново',
    clearTitle: 'Очистить карту',
    phoneBtn: 'Телефон',
    phoneTitle: 'Телефон · Telegram-каналы областей',
    statsBtn: 'Статистика',
    statsTitle: 'Статистика и журнал событий',
    tabAll: 'Все',
    tabStrike: 'Удар',
    tabPvo: 'ППО',
    tabInfra: 'Здания',
    tabObjects: 'Объекты',
    tabMap: 'Карта',
    tabAlert: 'Тревога',
    tabTech: 'Техника',
    tabSummary: 'Сводка',
    sirensAndAlerts: 'Сирены, тревоги и язык',
    statusMissile: 'Ракетная',
    statusDrone: 'Дроновая',
    statusQuiet: 'Тихо',
    yellowAlert: 'Жёлтая тревога (БПЛА)',
    redAlert: 'Красная тревога (Ракеты)',
    raionUnit: 'р-н',
    airRaidSiren: 'Сирена воздушной тревоги',
    airRaidSirenSub: 'Автозапуск при входе целей в районы',
    autoOnInRaions: 'Автозапуск при угрозе в районах',
    sirenVolume: 'Громкость сирены',
    targetAndPvoVolume: 'Громкость целей и ППО',
    droneVolume: 'Звук БПЛА (Шахеды)',
    missileAndInterceptVolume: 'Ракеты, перехваты и взрывы',
    missileVolumeShort: 'Ракеты и перехваты',
    alertHoldover: 'Задержка отбоя тревоги',
    alertHoldoverDesc: 'Сколько секунд район остаётся под тревогой после вылета или сбития цели.',
    alertRadius: 'Радиус включения тревоги',
    alertRadiusDesc: 'Дистанция упреждения до границы района при подлёте воздушной цели.',
    languageLabel: 'Язык интерфейса',
    onWord: 'ВКЛ',
    offWord: 'ВЫКЛ',
    secShort: 'с',
    kmShort: 'км',
    kmhShort: 'км/ч',
    perSecShort: '/с',
    ammoShort: 'Б/К',
    unitsShort: 'ед.',
    ruCarriersTitle: 'Носители РФ · Авиация и флот',
    krKabBadge: 'КР / КАБ',
    ruAirfieldsTitle: 'Аэродромы ВКС РФ',
    basesCount: (n) => `${n} баз`,
    hideWord: 'Скрыть',
    showOnMap: 'На карту',
    goToWord: 'Перейти',
    onMapWord: 'На карту',
    onUaMapWord: 'На карту UA',
    inSeaWord: 'В море…',
    placeCustomRuAirfield: '+ Разместить произвольный аэродром РФ',
    clickRuOrOccupied: 'Кликните на карту РФ или оккуп. территорию…',
    ruNavalShip: 'Корабль ВМФ РФ',
    ruNavalShipSub: 'Чёрное и Азовское море · Морской ракетоносец',
    ruGroundTitle: 'РФ и оккуп. · БПЛА и ракеты',
    groundLaunchersTag: 'Наземные ПУ',
    uaSectionTitle: 'ВСУ · Авиация, БПЛА и ракеты',
    uaTerritoryTag: 'Территория UA',
    uaAirfieldsTitle: 'Аэродромы ВСУ',
    placeCustomUaAirfield: '+ Разместить произвольный аэродром ВСУ',
    clickControlledUa: 'Нажмите на подконтрольную Украину…',
    pvoSectionTitle: 'Средства ППО и РЛС',
    autoInterceptTag: 'Автоперехват',
    radarOverview: (km) => `РЛС обзор ${km} км · +45% дальности ППО`,
    pvoSpecsLine: (r, a, u, cd) => `R ${r} км · Б/К ${a} ${u} · ${cd}с`,
    roundsShort: 'патр.',
    burstsShort: 'очер.',
    missilesShort: 'ракет',
    defendedObjectsTitle: 'Наши объекты (защита)',
    enemyTargetsTitle: 'Объекты противника (цели)',
    infraAndObjectsTitle: 'Инфраструктура и объекты',
    typesCount: (n) => `${n} типов`,
    buildingScaleLabel: 'Масштаб объектов на карте',
    deployedOnMapTitle: 'Развёрнуто на карте',
    emptyMapHint: 'Выберите ППО, ударное средство или объект и разместите кликом по карте.',
    emptyMapHintShort: 'Выберите ППО, ударное средство или объект и разместите на карте.',
    territoryUa: 'Украина',
    territoryRu: 'Россия',
    territoryOccupied: 'Оккуп. терр.',
    territorySea: 'Море (Чёрное/Азовское)',
    shipLabel: 'Корабль',
    launcherLabel: 'ПУ',
    sortieDone: 'Вылет выполнен',
    ammoEmpty: 'Б/К пуст',
    reloadBtn: 'Б/К',
    repairBtn: 'Ремонт',
    sellTooltip: (r) => `Продать (+$${r})`,
    radarLabel: 'РЛС',
    rangeWord: 'Радиус',
    overviewWord: 'Обзор',
    statsDrawerTitle: 'Оперативная сводка и ЖБД',
    statsSummaryTab: 'Сводка ППО',
    pvoSummaryTab: 'Сводка',
    journalTab: 'Журнал',
    tempoWord: 'Темп',
    pauseBtn: 'Пауза',
    resumeBtn: 'Продолжить',
    pausedBadge: 'ПАУЗА',
    pvoEfficiency: 'Эффективность ППО',
    interceptedCount: 'Перехвачено',
    missesCount: 'Промахи',
    defenseWave: 'Волна',
    totalLaunches: 'Всего запусков',
    shotDownInAir: 'Сбито в воздухе',
    missedHits: 'Пропущено ударов',
    impactsExplosions: 'Прилётов / Взрывов',
    integrityLabel: 'Живучесть',
    destroyedUnitsLabel: 'Поражено ПУ и ППО',
    radarPicture: 'Обстановка на радарах',
    uavsWord: 'БПЛА',
    missilesAndKabWord: 'Ракеты и КАБ',
    aviationWord: 'Авиация',
    objectsInOrder: 'Наши объекты в строю',
    pvoAndRadars: 'Средства ППО и РЛС',
    damagedShort: 'повр.',
    noAmmoShort: 'б/к',
    incomeFromObjects: 'Доход от объектов',
    alertsDroneMissile: 'Тревоги (БПЛА / Ракеты)',
    filterAll: 'Все',
    filterIntercepts: 'Сбития',
    filterImpacts: 'Прилёты',
    filterMisses: 'Промахи',
    filterLaunches: 'Пуски',
    journalEmpty: 'Дежурный журнал чист — пуски, перехваты ППО, промахи и зафиксированные удары появятся здесь в реальном времени.',
    tagIntercept: 'СБИТО',
    tagMiss: 'ПРОМАХ',
    tagImpact: 'ПРИЛЁТ',
    tagLaunch: 'ПУСК',
    tgTitle: 'Telegram · Каналы ПВО',
    tgReadAll: 'Прочитать все',
    tgUkraine: 'Украина',
    tgRussia: 'Россия',
    tgSearchUa: 'Поиск каналов Украины...',
    tgSearchRu: 'Поиск каналов РФ...',
    tgQuiet: 'тихо',
    tgSubscribers: 'подписчиков',
    tgNoMessages: 'Сообщений пока нет. Когда «Шахед» или ракета войдут в область, канал сразу опубликует курс.',
    tgMonitoringFooter: 'Канал мониторинга · сообщения обновляются автоматически',
    tgHomeTitle: 'Экран смартфона · Мониторинг',
    tgHomeHint: 'Нажмите на Telegram для чтения каналов областей',
    tgPvoSummaryBtn: 'Сводка ПВО',
    tgChannelsBtn: 'Каналы',
    tgMissileThreat: (n) => `Ракетная угроза · ${n} р-н`,
    tgDroneThreat: (n) => `Угроза БПЛА · ${n} р-н`,
    tgAlertOff: 'Отбой тревоги',
    tgAlertBallistic: 'Тревога: Баллистика',
    tgAlertAircraft: 'Тревога: Ракетоноситель',
    tgAlertMissile: 'Тревога: Ракетная',
    tgAlertDrone: 'Тревога: Угроза БПЛА',
    tgShotDownRu: 'Сбито ПВО',
    tgShotDownUa: 'Сбито ППО',
    tgDorozvedka: 'Дорозведка',
    tgExplosion: 'Взрыв',
    tgAirTakeoff: 'Вылет авиации',
    tgAirFerry: 'Перелёт',
    tgAirMissileLaunch: 'Пуски ракет',
    tgOnTarget: 'На цель',
    tgTransit: 'Транзит',
    tgCourse: 'Курс',
    tgInOblast: 'в области',
    exitModalTitle: 'Сохранить расстановку?',
    exitModalBody: 'На карте песочницы размещены объекты и техника. Сохранить текущую расстановку, чтобы продолжить позже?',
    saveAndExit: 'Сохранить и выйти',
    exitWithoutSave: 'Выйти без сохранения',
    cancelBtn: 'Отмена',
    defeatSubtitle: 'Оборона прорвана',
    defeatTitle: 'Все наши объекты уничтожены',
    victorySubtitle: 'Операция завершена',
    victoryTitle: 'Все цели противника уничтожены',
    wavesRepelled: 'Волн пройдено',
    shotDownPvo: 'Сбито ППО',
    pvoAccuracy: 'Точность ППО',
    simTimeLabel: 'Игровое время',
    realTimeDefense: (s, e) => `Реальное время: ${s} с · Прилётов: ${e}`,
    playAgainBtn: 'Играть снова',
    toMenuBtn: 'В меню',
    restartShortBtn: 'Заново',
    airfieldBasePrefixUa: 'Аэродром ВСУ',
    airfieldBasePrefixRu: 'Аэродром',
    aircraftOfBase: (n) => `Самолёты базы (${n})`,
    howManyBombs: 'Сколько бомб?',
    howManyMissiles: 'Сколько ракет?',
    boardsBack: '← Борта',
    upToWord: 'до',
    totalDmgLabel: (d) => `Суммарно -${d} HP`,
    mobileMapTab: 'Карта',
    mobileTechTab: 'Техника',
    mobileTelegramTab: 'Telegram',
    mobileSummaryTab: 'Сводка',
    afTabOrder: 'Заказать',
    afTabAttack: 'Атака',
    afTabTransfer: 'Перелёт',
    afAviationCol: 'Авиация',
    afMissilesCol: 'Ракеты и боекомплект',
    afFreePrice: 'бесплатно',
    afPriceWord: 'Цена',
    afInHangar: 'В ангаре',
    afInStock: 'На складе',
    afOrderBtn: 'Заказать',
    afReadyWord: 'Готово',
    afNoAircraftHint: 'Самолётов нет. Закажите во вкладке «Заказать».',
    afNoMissilesHint: 'Нет боеприпасов на складе. Закажите справа в «Заказать».',
    afEquipLaunchBtn: 'Снарядить и выбрать цель',
    afLaunchPatrolBtn: 'Вылет на патруль ПВО',
    afQueueBuilding: 'Сборка',
    afInQueueWord: 'в очереди',
    afTransferTarget: 'Куда перегнать / передать',
    afNoOtherAirfields: 'Нет других союзных аэродромов на карте.',
    afFerryPlaneBtn: 'Перегнать борт',
    afSendMissileOne: 'Передать ×1',
    afSendMissileAll: 'Передать все',
    afHangarEmpty: 'В ангаре пусто',
    afStockEmpty: 'Склад пуст',
    afBuiltInWeapon: 'Штатное вооружение ПВО',
    afIncomingFerries: 'В пути на этот аэродром',
    afArrivedFerries: 'Прибывшие с других аэродромов',
    afFromBasePrefix: 'из',
    afInFlightBadge: 'В полёте',
    afUseInAttackBtn: 'К атаке',
    afNoArrivedFerries: 'С других аэродромов борты пока не прилетали.',
    aiEvadePvoBtn: 'ИИ облёт ПВО',
    aiEvadePvoAutoOn: 'ИИ-облёт ВКЛ',
    aiEvadePvoTitle: 'ИИ строит маршрут вперёд в обход ПВО (или прямо при плотной обороне)',
    aiHuntBtn: 'ИИ-охота',
    aiHuntTitle: 'Запустить под управлением ИИ: баражирует в небе врага, атакует замеченные разведкой объекты или бьёт по истечении времени',
    handOverToAiBtn: 'Передать ИИ',
    aiHuntManualBtn: 'Отключить ИИ',
    aiHuntPatrolBadge: 'ИИ · Поиск цели',
    aiHuntAttackBadge: 'ИИ · Наведение',
    aiHuntFallbackBadge: 'ИИ · Свободный удар',
    aiRouteClearMsg: 'Маршрут в обход ПВО построен',
    aiRouteDirectMsg: 'ПВО перекрывает все проходы — курс вперёд напрямую',
    multiLaunchersLabel: (n) => `Выбрано ${n} ПУ`,
    mobileMultiSelectBtn: 'Выбор ПУ',
    mobileMultiSelectHint: 'Выбирайте несколько ПУ на карте — пуск по цели пойдёт сразу со всех',
    pcControlsLegend: 'ЛКМ — карта и цели · ПКМ — выделение ПУ',
    satScanBtn: 'Спутник',
    satScanHint: 'Нажмите на карту для спутникового снимка (120×120 км)',
    satScanCostLabel: 'Снимок $450',
    reconDescBadge: 'Разведка · R 65 км',
    reconDoneMsg: 'Разведчик завершил доразведку',
    decoyPoppedMsg: 'Макет ПВО уничтожен — ложная позиция',
    lastSeenPrefix: 'Посл. контакт',
    firingFlashTag: 'ЗАСЕЧЁН ПУСК',
    metersShort: 'м',
    altHighLabel: '1200 м',
    altLowLabel: '180 м',
    altUltraLowLabel: '45 м',
    etaShortLabel: 'Подлёт',
    joystickBtn: 'Джойстик',
    exitTrackBtn: 'Закрыть',
    holidayTreeMenuTitle: 'Новогодняя ёлка',
    holidayTreeMenuSub: 'Подарки под ёлкой · Секретный БПЛА',
    holidayTreeModalTitle: 'Новогодняя ёлка',
    holidayTreeModalSub: 'Нажимайте на подарки под ёлкой — в одном из них спрятан новый реактивный БПЛА «Герань-5».',
    holidayGiftLockedHint: 'Откройте подарок под новогодней ёлкой, чтобы разблокировать «Герань-5»!',
    holidayLockedBadge: 'Под ёлкой',
    holidayOpenGiftHint: 'Выберите любую коробку под ёлкой',
    holidayGiftDecoyMsg: 'Здесь праздничная игрушка и пожелание удачи! Откройте другой подарок под ёлкой.',
    holidayGiftWinTitle: 'Подарок найден: БПЛА «Герань-5»!',
    holidayGiftWinDesc: 'Реактивный дрон с прямым крылом (600 км/ч, БЧ 90 кг) теперь разблокирован и доступен в игре.',
    holidayAlreadyUnlockedTitle: '«Герань-5» уже разблокирована',
    holidayAlreadyUnlockedDesc: 'Вы уже забрали свой новогодний подарок — «Герань-5» доступна в списке ударных средств.',
    holidayPlayWithGeran5Btn: 'К игре',
    holidaySecretPopupTitle: 'Ты нашёл секретный подарок!',
    holidaySecretCoolBtn: 'Крутяк!',
    holidayGiftCrateTag: 'БК',
    holidayGiftBoxLabel: (n) => `Подарок #${n}`,
    holidaySeasonBanner: 'С Рождеством и Новым годом',
    holidayGarlandLabel: 'Гирлянда',
    holidayModeTwinkle: 'Мерцание',
    holidayModeWave: 'Волна',
    holidayConfettiBtn: 'Хлопушка',
    holidaySecretHintShort: 'Секрет под ёлкой',
    holidayUnlockedShort: 'Герань-5 открыта',
    holidaySantaWishes: [
      'Санта ППО на связи: желаем чистого неба и 100% перехватов!',
      'С Рождеством! Пусть все подарки под ёлкой будут только праздничными.',
      'Экспресс Санты с эскортом: тёплого Нового года и метких пусков!',
      'Праздничный радар: обнаружено отличное настроение!',
    ],
    holidayGarlandHint: 'Нажимайте на лампочки гирлянды и сани Санты!',
    holidaySantaAria: 'Сани Санты в небе — нажмите для поздравления',
    holidayPostcardContinueBtn: 'Искать «Герань-5» дальше',
    holidayPostcardCloseBtn: 'Закрыть открытку',
    holidayPostcardKicker: (boxNum) => `Зимняя открытка · Подарок #${boxNum}`,
    holidayPostcards: {
      st_nicholas: {
        label: 'Ко Дню Святого Николая',
        title: 'Светлого праздника Святого Николая!',
        wish: 'Пусть Святой Николай принесёт в дом тепло, тихий сон под звёздным небом, добрые вести и оберегает вас и ваших близких в каждый зимний вечер.',
        signoff: 'С теплом и верой в чудо',
        stampCode: '19.12',
      },
      new_year: {
        label: 'Новогоднее пожелание',
        title: 'Счастливого и мирного Нового года!',
        wish: 'Пусть бой курантов принесёт мирное небо, крепкое здоровье, свет в каждом окне и исполнение самых заветных желаний в новом году!',
        signoff: 'С наилучшими пожеланиями из-под ёлочки',
        stampCode: '2026',
      },
      winter_christmas: {
        label: 'Зимняя рождественская открытка',
        title: 'С Рождеством и зимней сказкой!',
        wish: 'Пусть мягкий декабрьский снег укроет все тревоги, рождественская звезда осветит дорогу домой, а в сердце всегда будет светло и уютно.',
        signoff: 'Тёплой и доброй зимы',
        stampCode: 'ЗИМА',
      },
    },
    loadingBootSub: 'Инициализация командного пункта и ресурсов...',
    loadingMapSandboxTitle: 'Загрузка карты · Песочница',
    loadingMapAiTitle: 'Загрузка карты · Против ИИ',
    loadingMapFrontlineTitle: 'Загрузка карты · Режим Фронт',
    frontlineTitle: 'Фронт',
    frontlineDesc: 'Тактическая карта линии соприкосновения в стиле DeepStateMap: обводите участки наступления ЛКМ от фронта и наблюдайте плавную волну захвата.',
    frontlineTag1: 'Обводка ЛКМ · Без ИИ',
    frontlineTag2: 'DeepStateMap · Серая зона',
    frontlineOpenBtn: 'Открыть фронт',
    headerTitleFrontline: 'Режим Фронт',
    frontlineBlueLabel: 'Украина',
    frontlineGreyLabel: 'Серая зона',
    frontlineRedLabel: 'РФ',
    frontlinePlayAsLabel: 'Сторона',
    frontlineSpeedLabel: 'Скорость',
    frontlineCapturedLabel: 'Занято',
    frontlineResetBtn: 'Сброс фронта',
    frontlineDrawBtn: 'Рисовать',
    frontlinePanBtn: 'Карта',
    frontlineLegendHint: 'ЛКМ от фронта — захват · ПКМ — двигать карту',
    frontlineGreyWidthLabel: 'Серая зона',
    frontlineCaptureTimeLabel: 'Время захвата',
    frontlineGameDayLabel: 'День',
    loadingStageTiles: 'Прогрузка спутниковых тайлов и рельефа...',
    loadingStageModels: 'Подготовка 3D-моделей ракет, ППО и авиации...',
    loadingStageSystems: 'Калибровка радаров, ПУ и зон тревоги...',
    loadingStageReady: 'Сектор готов к вылету',
    hudTreeBtn: 'Ёлка',
    hudTreeTooltip: 'Новогодняя ёлка и подарки',
    hudPopperTooltip: 'Запустить праздничную хлопушку',
    hudWinterTag: 'Зимний штаб',
    newShahedsSectionTitle: 'Новые модели БПЛА',
    perLaunchCostTag: 'Оплата за пуск',
    bothSidesTag: 'ВСУ и РФ · Свободно',
    gerberaCatalogName: 'Гербера',
    gerberaCatalogHint: 'Выбор оснащения: с БЧ или без БЧ («пенопласт»)',
    gerberaModalTitle: 'Настройка БПЛА «Гербера»',
    gerberaModalSub: 'Выберите вариант полезной нагрузки перед размещением пусковой установки',
    gerberaOptWarheadTitle: 'С боевой частью (БЧ)',
    gerberaOptWarheadDesc: 'Боевая часть (-24 HP), дальность до 600 км · взрывается при поражении цели',
    gerberaOptFoamTitle: 'Без БЧ («пенопласт»)',
    gerberaOptFoamDesc: 'Облегчённая фальш-цель (0 HP), дальность до 600 км · истощает ПВО, не взрывается',
    gerbera2CatalogName: 'Гербера-2',
    gerbera2CatalogHint: 'Выбор оснащения: с БЧ или без БЧ',
    gerbera2ModalTitle: 'Настройка БПЛА «Гербера-2»',
    gerbera2ModalSub: 'Выберите вариант оснащения для модернизированной «Герберы-2»',
    gerbera2OptWarheadTitle: 'С боевой частью (БЧ)',
    gerbera2OptWarheadDesc: 'Усиленная БЧ (-32 HP), дальность до 1000 км · взрывается при поражении цели',
    gerbera2OptFoamTitle: 'Без БЧ (фальш-цель)',
    gerbera2OptFoamDesc: 'Облегчённый вариант без БЧ (0 HP), дальность до 1200 км · отвлекает и истощает ПВО',
    pvoFireControlTitle: 'Управление огнём ПВО',
    pvoFireAllowedBtn: 'Огонь разрешён',
    pvoFireHoldBtn: 'Не стрелять',
    pvoReloadBtn: (cost) => (cost && cost > 0 ? `Перезарядить ПВО ($${cost})` : 'Перезарядить ПВО'),
    pvoRadarOkBadge: 'РЛС активна',
    pvoRadarNoLinkBadge: 'Нет связи с РЛС',
  },
  uk: {
    appName: 'Оперативний штаб ППО',
    tagline: 'Тактичний симулятор протиповітряної оборони, пусків БПЛА, крилатих і балістичних ракет',
    playBtn: 'Грати',
    playSub: 'Проти ШІ або в пісочниці',
    leadersTitle: 'Лідери',
    leadersSub: 'Рекорди та час у грі',
    telegramChannelTitle: 'Наш Telegram-канал',
    telegramChannelSub: 'Новини та оновлення',
    nicknameLabel: 'Нікнейм',
    nicknamePlaceholder: 'Введіть будь-який або випадковий нік...',
    randomNickBtn: 'Випадковий нік',
    yourPlaytimeLabel: 'Час у грі',
    playerCol: 'Гравець',
    playtimeCol: 'Час у грі',
    youBadge: 'Ви',
    leadersEmpty: 'Список поки порожній. Придумайте нік і пароль вище, щоб посісти перше місце.',
    leadersHint: 'Створіть нік і свій пароль — усе збережеться. Якщо пізніше створите інший нік, старий акаунт залишиться зі своїм паролем.',
    authTabRegister: 'Створити акаунт',
    authTabLogin: 'Увійти за паролем',
    passwordLabel: 'Пароль (вигадуєте самі)',
    passwordPlaceholder: 'Від 4 символів...',
    passwordHint: 'Мінімум 4 символи. За цим ніком і паролем можна буде увійти будь-коли.',
    registerBtn: 'Створити і зберегти',
    loginBtn: 'Увійти в акаунт',
    logoutBtn: 'Вийти',
    switchOrCreateNickBtn: 'Створити інший нік',
    cancelCreateAnotherBtn: 'Назад до акаунта',
    keepOldAccountNote: (nick, time) =>
      `Акаунт «${nick}» (${time}) залишиться збереженим зі своїм паролем — ви зможете повернутися до нього пізніше.`,
    passwordProtectedBadge: 'Захищено паролем',
    activeAccountNote: 'Час накопичується на цей акаунт під час гри. Якщо створите інший нік — цей акаунт залишиться в таблиці зі своїм паролем.',
    deleteAccountBtn: 'Видалити акаунт',
    deleteConfirmPrompt: (nick) => `Видалити акаунт «${nick}» з лідерів?`,
    deleteConfirmYes: 'Так, видалити',
    deleteConfirmCancel: 'Скасувати',
    accountCreatedBadge: 'Акаунт створено та видно всім',
    accountLoggedInBadge: 'Вхід виконано',
    accountDeletedBadge: 'Акаунт видалено',
    errInvalidNick: 'Введіть нікнейм від 1 до 24 символів.',
    errInvalidPassword: 'Пароль має містити від 4 до 64 символів (не лише пробіли).',
    errNicknameTaken: (nick) => `Нік «${nick}» уже зайнятий. Якщо це ваш акаунт — увійдіть за його паролем.`,
    errAccountNotFound: (nick) => `Акаунт «${nick}» не знайдено. Можете створити його у вкладці «Створити акаунт».`,
    errWrongPassword: 'Невірний пароль для цього ніка.',
    errTooManyAttempts: 'Забагато невдалих спроб входу. Зачекайте хвилину.',
    errAuthGeneric: 'Не вдалося виконати запит. Спробуйте ще раз.',
    goToLoginAction: 'Перейти до входу →',
    goToRegisterAction: 'Створити цей нік →',
    clickRowHint: 'Підказка: натисніть на будь-який нік у таблиці, щоб швидко підставити його для входу.',
    featurePvo: 'Системи ППО та РЛС',
    featureAir: 'Авіація та ракети',
    featureManual: 'Ручне керування',
    back: 'Назад',
    chooseMode: 'Вибір режиму',
    chooseModeSub: 'Оберіть формат тактичної операції на мапі',
    sandboxTitle: 'Пісочниця',
    sandboxOpenMap: 'Відкрити мапу →',
    sandboxDesc: 'Вільне розміщення будь-яких пускових установок, аеродромів, систем ППО, радарів та об’єктів без обмежень за ресурсами.',
    sandboxTag1: 'Усі види техніки',
    sandboxTag2: 'Без ліміту $',
    sandboxSavedPrefix: 'Збер.',
    sandboxSavedDesc: 'Знайдено збережену розстановку на мапі. Можна продовжити з неї або почати заново.',
    sandboxResumeBtn: 'Продовжити збереження →',
    sandboxNewMapBtn: 'Нова мапа',
    deleteBtn: 'Видалити',
    aiTitle: 'Проти ШІ',
    aiStartBtn: 'Почати операцію →',
    aiDesc: (p, e) => `Розвивайте економіку з нуля (${p} наш. / ${e} ворож. об’єктів), будуйте ППО та бийте по цілях ШІ.`,
    aiZeroStartDesc: (m, d) => `Обидві сторони починають з нуля зі стартом $${m}: будуйте до ${d} об’єктів на день (ППО та аеродроми без ліміту).`,
    aiStartBudget: (m) => `Старт: $${m}`,
    aiIncomeTag: 'З нуля · Дохід',
    dailyLimitLabel: (u, m) => `Ліміт/день: ${u}/${m}`,
    dailyLimitReached: (m) => `Денний ліміт об’єктів (${m}/${m}) вичерпано`,
    unlimitedTag: 'Без ліміту',
    pvoUaTitle: 'ППО України та Заходу',
    pvoRuTitle: 'Російське ППО',
    dronesOnlyBadge: 'Тільки БПЛА',
    dronesAndMissilesBadge: 'БПЛА та ракети',
    patrolShort: 'Патруль',
    interceptorPatrolHint: 'Оберіть точку патруля — перехоплення лише БПЛА',
    interceptorMissileHint: 'Оберіть точку патруля — перехоплення БПЛА та крилатих ракет',
    sortieCostLabel: (c) => `Виліт: $${c}`,
    levelShort: (lvl) => `Рів.${lvl}`,
    upgradeBtn: (nextLevel, cost) => `Рів.${nextLevel} ($${cost})`,
    maxLevelBadge: 'Рів.3 MAX',
    aiEnemyPvoSection: 'ППО ворога',
    launchersShort: 'ПУ',
    pvoShort: 'ППО',
    objectsShort: 'Об’єкти',
    enemyObjectsShort: 'Цілі ШІ',
    airfieldsShort: 'Аеродроми',
    targetsShort: 'Цілі',
    interceptedShort: 'Збито',
    explosionsShort: 'Вибухи',
    menuBtn: 'Меню',
    headerTitleAi: 'Проти ШІ',
    headerTitleSandbox: 'Оперативний штаб',
    objectsWord: 'Об’єкти',
    waveWord: 'Хвиля',
    waveAbbr: 'Х',
    frontBtn: 'Фронт',
    frontTitle: 'Лінія фронту',
    regionsBtn: 'Регіони',
    regionsTitle: 'Райони та повітряні тривоги',
    labelsBtn: 'Назви',
    nightBtn: 'Ніч',
    nightTitle: 'Увімкнути або вимкнути нічний цикл на мапі',
    nightModeLabel: 'Нічний режим мапи',
    nightModeSub: 'Супутникова мапа вночі (NASA) з 17:00 до 05:00',
    alertBtn: 'Тривога',
    alertTitle: 'Налаштування сирен, тривог і мови',
    soundBtn: 'Звук',
    mutedBtn: 'Без звуку',
    saveBtn: 'Зберегти',
    saveTitle: 'Зберегти розстановку пісочниці',
    restartBtn: 'Рестарт',
    clearBtn: 'Очистити',
    restartTitle: 'Почати заново',
    clearTitle: 'Очистити мапу',
    phoneBtn: 'Телефон',
    phoneTitle: 'Телефон · Telegram-канали областей',
    statsBtn: 'Статистика',
    statsTitle: 'Статистика та журнал подій',
    tabAll: 'Усі',
    tabStrike: 'Удар',
    tabPvo: 'ППО',
    tabInfra: 'Будівлі',
    tabObjects: 'Об’єкти',
    tabMap: 'Мапа',
    tabAlert: 'Тривога',
    tabTech: 'Техніка',
    tabSummary: 'Зведення',
    sirensAndAlerts: 'Сирени, тривоги та мова',
    statusMissile: 'Ракетна',
    statusDrone: 'Дронова',
    statusQuiet: 'Тихо',
    yellowAlert: 'Жовта тривога (БПЛА)',
    redAlert: 'Червона тривога (Ракети)',
    raionUnit: 'р-н',
    airRaidSiren: 'Сирена повітряної тривоги',
    airRaidSirenSub: 'Автозапуск при вході цілей у райони',
    autoOnInRaions: 'Автозапуск при загрозі в районах',
    sirenVolume: 'Гучність сирени',
    targetAndPvoVolume: 'Гучність цілей і ППО',
    droneVolume: 'Звук БПЛА (Шахеди)',
    missileAndInterceptVolume: 'Ракети, перехоплення та вибухи',
    missileVolumeShort: 'Ракети й перехоплення',
    alertHoldover: 'Затримка відбою тривоги',
    alertHoldoverDesc: 'Скільки секунд район залишається під тривогою після виходу або збиття цілі.',
    alertRadius: 'Радіус увімкнення тривоги',
    alertRadiusDesc: 'Дистанція упередження до межі району при підльоті повітряної цілі.',
    languageLabel: 'Мова інтерфейсу',
    onWord: 'УВІМК',
    offWord: 'ВИМК',
    secShort: 'с',
    kmShort: 'км',
    kmhShort: 'км/год',
    perSecShort: '/с',
    ammoShort: 'Б/К',
    unitsShort: 'од.',
    ruCarriersTitle: 'Носії РФ · Авіація та флот',
    krKabBadge: 'КР / КАБ',
    ruAirfieldsTitle: 'Аеродроми ПКС РФ',
    basesCount: (n) => `${n} баз`,
    hideWord: 'Сховати',
    showOnMap: 'На мапу',
    goToWord: 'Перейти',
    onMapWord: 'На мапу',
    onUaMapWord: 'На мапу UA',
    inSeaWord: 'У море…',
    placeCustomRuAirfield: '+ Розмістити довільний аеродром РФ',
    clickRuOrOccupied: 'Натисніть на мапу РФ або окуп. територію…',
    ruNavalShip: 'Корабель ВМФ РФ',
    ruNavalShipSub: 'Чорне та Азовське море · Морський ракетоносій',
    ruGroundTitle: 'РФ та окуп. · БПЛА й ракети',
    groundLaunchersTag: 'Наземні ПУ',
    uaSectionTitle: 'ЗСУ · Авіація, БПЛА та ракети',
    uaTerritoryTag: 'Територія UA',
    uaAirfieldsTitle: 'Аеродроми ЗСУ',
    placeCustomUaAirfield: '+ Розмістити довільний аеродром ЗСУ',
    clickControlledUa: 'Натисніть на підконтрольну Україну…',
    pvoSectionTitle: 'Засоби ППО та РЛС',
    autoInterceptTag: 'Автоперехоплення',
    radarOverview: (km) => `РЛС огляд ${km} км · +45% дальності ППО`,
    pvoSpecsLine: (r, a, u, cd) => `R ${r} км · Б/К ${a} ${u} · ${cd}с`,
    roundsShort: 'патр.',
    burstsShort: 'черг',
    missilesShort: 'ракет',
    defendedObjectsTitle: 'Наші об’єкти (захист)',
    enemyTargetsTitle: 'Об’єкти ворога (цілі)',
    infraAndObjectsTitle: 'Інфраструктура та об’єкти',
    typesCount: (n) => `${n} типів`,
    buildingScaleLabel: 'Масштаб об’єктів на мапі',
    deployedOnMapTitle: 'Розгорнуто на мапі',
    emptyMapHint: 'Оберіть ППО, ударний засіб або об’єкт та розмістіть кліком по мапі.',
    emptyMapHintShort: 'Оберіть ППО, ударний засіб або об’єкт та розмістіть на мапі.',
    territoryUa: 'Україна',
    territoryRu: 'Росія',
    territoryOccupied: 'Окуп. тер.',
    territorySea: 'Море (Чорне/Азовське)',
    shipLabel: 'Корабель',
    launcherLabel: 'ПУ',
    sortieDone: 'Виліт виконано',
    ammoEmpty: 'Б/К порожній',
    reloadBtn: 'Б/К',
    repairBtn: 'Ремонт',
    sellTooltip: (r) => `Продати (+$${r})`,
    radarLabel: 'РЛС',
    rangeWord: 'Радіус',
    overviewWord: 'Огляд',
    statsDrawerTitle: 'Оперативне зведення та ЖБД',
    statsSummaryTab: 'Зведення ППО',
    pvoSummaryTab: 'Зведення',
    journalTab: 'Журнал',
    tempoWord: 'Темп',
    pauseBtn: 'Пауза',
    resumeBtn: 'Продовжити',
    pausedBadge: 'ПАУЗА',
    pvoEfficiency: 'Ефективність ППО',
    interceptedCount: 'Перехоплено',
    missesCount: 'Промахи',
    defenseWave: 'Хвиля',
    totalLaunches: 'Усього пусків',
    shotDownInAir: 'Збито в повітрі',
    missedHits: 'Пропущено ударів',
    impactsExplosions: 'Прильотів / Вибухів',
    integrityLabel: 'Живучість',
    destroyedUnitsLabel: 'Уражено ПУ та ППО',
    radarPicture: 'Обстановка на радарах',
    uavsWord: 'БПЛА',
    missilesAndKabWord: 'Ракети та КАБ',
    aviationWord: 'Авіація',
    objectsInOrder: 'Наші об’єкти в строю',
    pvoAndRadars: 'Засоби ППО та РЛС',
    damagedShort: 'ушк.',
    noAmmoShort: 'б/к',
    incomeFromObjects: 'Дохід від об’єктів',
    alertsDroneMissile: 'Тривоги (БПЛА / Ракети)',
    filterAll: 'Усі',
    filterIntercepts: 'Збиття',
    filterImpacts: 'Прильоти',
    filterMisses: 'Промахи',
    filterLaunches: 'Пуски',
    journalEmpty: 'Черговий журнал порожній — пуски, перехоплення ППО, промахи та зафіксовані удари з’являться тут у реальному часі.',
    tagIntercept: 'ЗБИТО',
    tagMiss: 'ПРОМАХ',
    tagImpact: 'ПРИЛІТ',
    tagLaunch: 'ПУСК',
    tgTitle: 'Telegram · Канали ППО',
    tgReadAll: 'Прочитати всі',
    tgUkraine: 'Україна',
    tgRussia: 'Росія',
    tgSearchUa: 'Пошук каналів України...',
    tgSearchRu: 'Пошук каналів РФ...',
    tgQuiet: 'тихо',
    tgSubscribers: 'підписників',
    tgNoMessages: 'Повідомлень поки немає. Коли «Шахед» або ракета увійдуть в область, канал одразу опублікує курс.',
    tgMonitoringFooter: 'Канал моніторингу · повідомлення оновлюються автоматично',
    tgHomeTitle: 'Екран смартфона · Моніторинг',
    tgHomeHint: 'Натисніть Telegram для читання каналів областей',
    tgPvoSummaryBtn: 'Зведення ППО',
    tgChannelsBtn: 'Канали',
    tgMissileThreat: (n) => `Ракетна загроза · ${n} р-н`,
    tgDroneThreat: (n) => `Загроза БПЛА · ${n} р-н`,
    tgAlertOff: 'Відбій тривоги',
    tgAlertBallistic: 'Тривога: Балістика',
    tgAlertAircraft: 'Тривога: Ракетоносій',
    tgAlertMissile: 'Тривога: Ракетна',
    tgAlertDrone: 'Тривога: Загроза БПЛА',
    tgShotDownRu: 'Збито ППО',
    tgShotDownUa: 'Збито ППО',
    tgDorozvedka: 'Дорозвідка',
    tgExplosion: 'Вибух',
    tgAirTakeoff: 'Зліт авіації',
    tgAirFerry: 'Переліт',
    tgAirMissileLaunch: 'Пуски ракет',
    tgOnTarget: 'На ціль',
    tgTransit: 'Транзит',
    tgCourse: 'Курс',
    tgInOblast: 'в області',
    exitModalTitle: 'Зберегти розстановку?',
    exitModalBody: 'На мапі пісочниці розміщено об’єкти та техніку. Зберегти поточну розстановку, щоб продовжити пізніше?',
    saveAndExit: 'Зберегти та вийти',
    exitWithoutSave: 'Вийти без збереження',
    cancelBtn: 'Скасувати',
    defeatSubtitle: 'Оборону прорвано',
    defeatTitle: 'Усі наші об’єкти знищено',
    victorySubtitle: 'Операцію завершено',
    victoryTitle: 'Усі цілі ворога знищено',
    wavesRepelled: 'Хвиль пройдено',
    shotDownPvo: 'Збито ППО',
    pvoAccuracy: 'Точність ППО',
    simTimeLabel: 'Ігровий час',
    realTimeDefense: (s, e) => `Реальний час: ${s} с · Прильотів: ${e}`,
    playAgainBtn: 'Грати знову',
    toMenuBtn: 'У меню',
    restartShortBtn: 'Заново',
    airfieldBasePrefixUa: 'Аеродром ЗСУ',
    airfieldBasePrefixRu: 'Аеродром',
    aircraftOfBase: (n) => `Літаки бази (${n})`,
    howManyBombs: 'Скільки бомб?',
    howManyMissiles: 'Скільки ракет?',
    boardsBack: '← Борти',
    upToWord: 'до',
    totalDmgLabel: (d) => `Сумарно -${d} HP`,
    mobileMapTab: 'Мапа',
    mobileTechTab: 'Техніка',
    mobileTelegramTab: 'Telegram',
    mobileSummaryTab: 'Зведення',
    afTabOrder: 'Замовити',
    afTabAttack: 'Атака',
    afTabTransfer: 'Переліт',
    afAviationCol: 'Авіація',
    afMissilesCol: 'Ракети та боєкомплект',
    afFreePrice: 'безкоштовно',
    afPriceWord: 'Ціна',
    afInHangar: 'В ангарі',
    afInStock: 'На складі',
    afOrderBtn: 'Замовити',
    afReadyWord: 'Готово',
    afNoAircraftHint: 'Літаків немає. Замовте у вкладці «Замовити».',
    afNoMissilesHint: 'Немає боєприпасів на складі. Замовте у вкладці «Замовити».',
    afEquipLaunchBtn: 'Спорядити й обрати ціль',
    afLaunchPatrolBtn: 'Виліт на патруль ППО',
    afQueueBuilding: 'Збирання',
    afInQueueWord: 'у черзі',
    afTransferTarget: 'Куди перегнати / передати',
    afNoOtherAirfields: 'Немає інших союзних аеродромів на мапі.',
    afFerryPlaneBtn: 'Перегнати борт',
    afSendMissileOne: 'Передати ×1',
    afSendMissileAll: 'Передати всі',
    afHangarEmpty: 'В ангарі порожньо',
    afStockEmpty: 'Склад порожній',
    afBuiltInWeapon: 'Штатне озброєння ППО',
    afIncomingFerries: 'У польоті на цей аеродром',
    afArrivedFerries: 'Прибулі з інших аеродромів',
    afFromBasePrefix: 'з',
    afInFlightBadge: 'У польоті',
    afUseInAttackBtn: 'До атаки',
    afNoArrivedFerries: 'З інших аеродромів борти ще не прилітали.',
    aiEvadePvoBtn: 'ШІ обліт ППО',
    aiEvadePvoAutoOn: 'ШІ-обліт УВІМК',
    aiEvadePvoTitle: 'ШІ будує маршрут уперед в обхід ППО (або напряму при щільній обороні)',
    aiHuntBtn: 'ШІ-полювання',
    aiHuntTitle: 'Запустити під керуванням ШІ: баражує у небі ворога, атакує помічені розвідкою обʼєкти або бʼє після таймера',
    handOverToAiBtn: 'Передати ШІ',
    aiHuntManualBtn: 'Вимкнути ШІ',
    aiHuntPatrolBadge: 'ШІ · Пошук цілі',
    aiHuntAttackBadge: 'ШІ · Наведення',
    aiHuntFallbackBadge: 'ШІ · Вільний удар',
    aiRouteClearMsg: 'Маршрут в обхід ППО побудовано',
    aiRouteDirectMsg: 'ППО перекриває всі проходи — курс уперед напряму',
    multiLaunchersLabel: (n) => `Обрано ${n} ПУ`,
    mobileMultiSelectBtn: 'Вибір ПУ',
    mobileMultiSelectHint: 'Обирайте кілька ПУ на мапі — пуск по цілі піде одразу з усіх',
    pcControlsLegend: 'ЛКМ — мапа й цілі · ПКМ — вибір ПУ',
    satScanBtn: 'Супутник',
    satScanHint: 'Натисніть на мапу для супутникового знімка (120×120 км)',
    satScanCostLabel: 'Знімок $450',
    reconDescBadge: 'Розвідка · R 65 км',
    reconDoneMsg: 'Розвідник завершив дорозвідку',
    decoyPoppedMsg: 'Макет ППО знищено — хибна позиція',
    lastSeenPrefix: 'Ост. контакт',
    firingFlashTag: 'ЗАФІКСОВАНО ПУСК',
    metersShort: 'м',
    altHighLabel: '1200 м',
    altLowLabel: '180 м',
    altUltraLowLabel: '45 м',
    etaShortLabel: 'Підліт',
    joystickBtn: 'Джойстик',
    exitTrackBtn: 'Закрити',
    holidayTreeMenuTitle: 'Новорічна ялинка',
    holidayTreeMenuSub: 'Подарунки під ялинкою · Секретний БПЛА',
    holidayTreeModalTitle: 'Новорічна ялинка',
    holidayTreeModalSub: 'Натискайте на подарунки під ялинкою — в одному з них схований новий реактивний БПЛА «Герань-5».',
    holidayGiftLockedHint: 'Відкрийте подарунок під новорічною ялинкою, щоб розблокувати «Герань-5»!',
    holidayLockedBadge: 'Під ялинкою',
    holidayOpenGiftHint: 'Оберіть будь-яку коробку під ялинкою',
    holidayGiftDecoyMsg: 'Тут новорічна іграшка та побажання удачі! Відкрийте інший подарунок під ялинкою.',
    holidayGiftWinTitle: 'Подарунок знайдено: БПЛА «Герань-5»!',
    holidayGiftWinDesc: 'Реактивний дрон із прямим крилом (600 км/год, БЧ 90 кг) тепер розблоковано й доступно в грі.',
    holidayAlreadyUnlockedTitle: '«Герань-5» уже розблоковано',
    holidayAlreadyUnlockedDesc: 'Ви вже забрали свій новорічний подарунок — «Герань-5» доступна в списку ударних засобів.',
    holidayPlayWithGeran5Btn: 'До гри',
    holidaySecretPopupTitle: 'Ти знайшов секретний подарунок!',
    holidaySecretCoolBtn: 'Крутяк!',
    holidayGiftCrateTag: 'БК',
    holidayGiftBoxLabel: (n) => `Подарунок #${n}`,
    holidaySeasonBanner: 'З Різдвом та Новим роком',
    holidayGarlandLabel: 'Гірлянда',
    holidayModeTwinkle: 'Мерехтіння',
    holidayModeWave: 'Хвиля',
    holidayConfettiBtn: 'Хлопавка',
    holidaySecretHintShort: 'Секрет під ялинкою',
    holidayUnlockedShort: 'Герань-5 відкрита',
    holidaySantaWishes: [
      'Санта ППО на зв’язку: бажаємо чистого неба та 100% перехоплень!',
      'З Різдвом! Нехай усі подарунки під ялинкою будуть лише святковими.',
      'Експрес Санти з ескортом: теплого Нового року та влучних пусків!',
      'Святковий радар: зафіксовано чудовий настрій!',
    ],
    holidayGarlandHint: 'Натискайте на вогники гірлянди та сани Санти!',
    holidaySantaAria: 'Сани Санти в небі — натисніть для привітання',
    holidayPostcardContinueBtn: 'Шукати «Герань-5» далі',
    holidayPostcardCloseBtn: 'Закрити листівку',
    holidayPostcardKicker: (boxNum) => `Зимова листівка · Подарунок #${boxNum}`,
    holidayPostcards: {
      st_nicholas: {
        label: 'До Дня Святого Миколая',
        title: 'Зі святом Святого Миколая!',
        wish: 'Нехай Святий Миколай принесе в оселю затишок, тихе небо, добрі новини та береже вас і ваших близьких у кожен зимовий вечір.',
        signoff: 'З теплом та вірою в диво',
        stampCode: '06.12',
      },
      new_year: {
        label: 'Новорічне привітання',
        title: 'Щасливого та мирного Нового року!',
        wish: 'Нехай новорічна ніч подарує чисте небо, міцне здоров’я, світло в кожному вікні та здійснення найзаповітніших мрій!',
        signoff: 'З найкращими побажаннями з-під ялинки',
        stampCode: '2026',
      },
      winter_christmas: {
        label: 'Зимова різдвяна листівка',
        title: 'З Різдвом та зимовим дивом!',
        wish: 'Нехай лагідний зимовий сніг вкриє всі тривоги, різдвяна зірка освітить шлях додому, а в серці завжди панують світло й тепло.',
        signoff: 'Теплої та доброї зими',
        stampCode: 'ЗИМА',
      },
    },
    loadingBootSub: 'Ініціалізація командного пункту та ресурсів...',
    loadingMapSandboxTitle: 'Завантаження мапи · Пісочниця',
    loadingMapAiTitle: 'Завантаження мапи · Проти ШІ',
    loadingMapFrontlineTitle: 'Завантаження мапи · Режим Фронт',
    frontlineTitle: 'Фронт',
    frontlineDesc: 'Тактична мапа лінії зіткнення у стилі DeepStateMap: обводьте ділянки наступу ЛКМ від фронту та спостерігайте плавну хвилю захоплення.',
    frontlineTag1: 'Обвід ЛКМ · Без ШІ',
    frontlineTag2: 'DeepStateMap · Сіра зона',
    frontlineOpenBtn: 'Відкрити фронт',
    headerTitleFrontline: 'Режим Фронт',
    frontlineBlueLabel: 'Україна',
    frontlineGreyLabel: 'Сіра зона',
    frontlineRedLabel: 'РФ',
    frontlinePlayAsLabel: 'Сторона',
    frontlineSpeedLabel: 'Швидкість',
    frontlineCapturedLabel: 'Зайнято',
    frontlineResetBtn: 'Скинути фронт',
    frontlineDrawBtn: 'Малювати',
    frontlinePanBtn: 'Мапа',
    frontlineLegendHint: 'ЛКМ від фронту — захоплення · ПКМ — рухати мапу',
    frontlineGreyWidthLabel: 'Сіра зона',
    frontlineCaptureTimeLabel: 'Час захоплення',
    frontlineGameDayLabel: 'День',
    loadingStageTiles: 'Провантаження супутникових тайлів і рельєфу...',
    loadingStageModels: 'Підготовка 3D-моделей ракет, ППО й авіації...',
    loadingStageSystems: 'Калібрування радарів, ПУ та зон тривоги...',
    loadingStageReady: 'Сектор готовий до вильоту',
    hudTreeBtn: 'Ялинка',
    hudTreeTooltip: 'Новорічна ялинка та подарунки',
    hudPopperTooltip: 'Запустити святкову хлопавку',
    hudWinterTag: 'Зимовий штаб',
    newShahedsSectionTitle: 'Нові моделі БПЛА',
    perLaunchCostTag: 'Оплата за пуск',
    bothSidesTag: 'ЗСУ і РФ · Вільно',
    gerberaCatalogName: 'Гербера',
    gerberaCatalogHint: 'Вибір оснащення: з БЧ або без БЧ («пінопласт»)',
    gerberaModalTitle: 'Налаштування БПЛА «Гербера»',
    gerberaModalSub: 'Оберіть варіант спорядження перед розміщенням пускової установки',
    gerberaOptWarheadTitle: 'З бойовою частиною (БЧ)',
    gerberaOptWarheadDesc: 'Бойова частина (-24 HP), дальність до 600 км · вибухає при влучанні',
    gerberaOptFoamTitle: 'Без БЧ («пінопласт»)',
    gerberaOptFoamDesc: 'Полегшена хибна ціль (0 HP), дальність до 600 км · виснажує ППО, не вибухає',
    gerbera2CatalogName: 'Гербера-2',
    gerbera2CatalogHint: 'Вибір оснащення: з БЧ або без БЧ',
    gerbera2ModalTitle: 'Налаштування БПЛА «Гербера-2»',
    gerbera2ModalSub: 'Оберіть варіант спорядження для модернізованої «Гербери-2»',
    gerbera2OptWarheadTitle: 'З бойовою частиною (БЧ)',
    gerbera2OptWarheadDesc: 'Посилена БЧ (-32 HP), дальність до 1000 км · вибухає при влучанні',
    gerbera2OptFoamTitle: 'Без БЧ (хибна ціль)',
    gerbera2OptFoamDesc: 'Полегшений варіант без БЧ (0 HP), дальність до 1200 км · відволікає та виснажує ППО',
    pvoFireControlTitle: 'Управління вогнем ППО',
    pvoFireAllowedBtn: 'Вогонь дозволено',
    pvoFireHoldBtn: 'Не стріляти',
    pvoReloadBtn: (cost) => (cost && cost > 0 ? `Перезарядити ППО ($${cost})` : 'Перезарядити ППО'),
    pvoRadarOkBadge: 'РЛС активна',
    pvoRadarNoLinkBadge: 'Немає звʼязку з РЛС',
  },
  en: {
    appName: 'Air Defense HQ',
    tagline: 'Tactical air defense, UAV, cruise missile, and ballistic strike simulator',
    playBtn: 'Play',
    playSub: 'Vs AI or in Sandbox',
    leadersTitle: 'Leaders',
    leadersSub: 'Records and time played',
    telegramChannelTitle: 'Our Telegram Channel',
    telegramChannelSub: 'News and updates',
    nicknameLabel: 'Nickname',
    nicknamePlaceholder: 'Enter any or random nickname...',
    randomNickBtn: 'Random Nick',
    yourPlaytimeLabel: 'Time Played',
    playerCol: 'Player',
    playtimeCol: 'Time Played',
    youBadge: 'You',
    leadersEmpty: 'No players yet. Pick a nickname and password above to claim the top spot.',
    leadersHint: 'Create a nickname with your own password. If you create another nickname later, your old account stays saved with its password.',
    authTabRegister: 'Create Account',
    authTabLogin: 'Sign In',
    passwordLabel: 'Password (your choice)',
    passwordPlaceholder: 'At least 4 characters...',
    passwordHint: 'Minimum 4 characters. Use this nickname and password to sign back in anytime.',
    registerBtn: 'Create & Save',
    loginBtn: 'Sign In',
    logoutBtn: 'Sign Out',
    switchOrCreateNickBtn: 'Create Another Nick',
    cancelCreateAnotherBtn: 'Back to Account',
    keepOldAccountNote: (nick, time) =>
      `Account "${nick}" (${time}) will stay saved with its password — you can sign back in anytime.`,
    passwordProtectedBadge: 'Password protected',
    activeAccountNote: 'Playtime is tracked to this account automatically. Creating another nickname leaves this account saved with its password.',
    deleteAccountBtn: 'Delete Account',
    deleteConfirmPrompt: (nick) => `Delete account "${nick}" from leaderboard?`,
    deleteConfirmYes: 'Yes, delete',
    deleteConfirmCancel: 'Cancel',
    accountCreatedBadge: 'Account created & visible to all',
    accountLoggedInBadge: 'Signed in',
    accountDeletedBadge: 'Account deleted',
    errInvalidNick: 'Enter a nickname from 1 to 24 characters.',
    errInvalidPassword: 'Password must be 4 to 64 characters (not spaces only).',
    errNicknameTaken: (nick) => `Nickname "${nick}" is already taken. If it is yours, sign in with its password.`,
    errAccountNotFound: (nick) => `Account "${nick}" was not found. You can create it under Create Account.`,
    errWrongPassword: 'Incorrect password for this nickname.',
    errTooManyAttempts: 'Too many failed attempts. Please wait a minute.',
    errAuthGeneric: 'Request failed. Please try again.',
    goToLoginAction: 'Go to Sign In →',
    goToRegisterAction: 'Create this nick →',
    clickRowHint: 'Tip: click any player in the table to pre-fill their nickname for sign in.',
    featurePvo: 'SAM & Radar Grid',
    featureAir: 'Aviation & Missiles',
    featureManual: 'Manual Control',
    back: 'Back',
    chooseMode: 'Select Mode',
    chooseModeSub: 'Choose the tactical operation format on the map',
    sandboxTitle: 'Sandbox',
    sandboxOpenMap: 'Open Map →',
    sandboxDesc: 'Freely place launchers, airbases, air defense systems, radars, and targets with unlimited resources.',
    sandboxTag1: 'All units',
    sandboxTag2: 'Unlimited $',
    sandboxSavedPrefix: 'Saved',
    sandboxSavedDesc: 'A saved map layout was found. Resume from your last position or start fresh.',
    sandboxResumeBtn: 'Resume Saved →',
    sandboxNewMapBtn: 'New Map',
    deleteBtn: 'Delete',
    aiTitle: 'Vs AI',
    aiStartBtn: 'Start Operation →',
    aiDesc: (p, e) => `Build from scratch (${p} friendly / ${e} enemy sites), deploy ADS, and strike AI targets.`,
    aiZeroStartDesc: (m, d) => `Both sides start from zero with $${m}: place up to ${d} sites/day (ADS & airbases unlimited).`,
    aiStartBudget: (m) => `Start: $${m}`,
    aiIncomeTag: 'Zero Start · Income',
    dailyLimitLabel: (u, m) => `Daily cap: ${u}/${m}`,
    dailyLimitReached: (m) => `Daily site limit (${m}/${m}) reached`,
    unlimitedTag: 'Unlimited',
    pvoUaTitle: 'Ukraine & Western ADS',
    pvoRuTitle: 'Russian Air Defense',
    dronesOnlyBadge: 'Drones Only',
    dronesAndMissilesBadge: 'UAVs & Missiles',
    patrolShort: 'Patrol',
    interceptorPatrolHint: 'Pick patrol point — intercepts UAVs only',
    interceptorMissileHint: 'Pick patrol point — intercepts UAVs & cruise missiles',
    sortieCostLabel: (c) => `Sortie: $${c}`,
    levelShort: (lvl) => `Lv.${lvl}`,
    upgradeBtn: (nextLevel, cost) => `Lv.${nextLevel} ($${cost})`,
    maxLevelBadge: 'Lv.3 MAX',
    aiEnemyPvoSection: 'Enemy ADS',
    launchersShort: 'Launchers',
    pvoShort: 'ADS',
    objectsShort: 'Sites',
    enemyObjectsShort: 'Enemy',
    airfieldsShort: 'Airbases',
    targetsShort: 'Tracks',
    interceptedShort: 'Hit',
    explosionsShort: 'Impacts',
    menuBtn: 'Menu',
    headerTitleAi: 'Vs AI',
    headerTitleSandbox: 'Operations HQ',
    objectsWord: 'Sites',
    waveWord: 'Wave',
    waveAbbr: 'W',
    frontBtn: 'Front',
    frontTitle: 'Frontline layer',
    regionsBtn: 'Regions',
    regionsTitle: 'Districts & air raid alerts',
    labelsBtn: 'Labels',
    nightBtn: 'Night',
    nightTitle: 'Enable or disable night cycle on map',
    nightModeLabel: 'Night map cycle',
    nightModeSub: 'NASA night satellite lights from 17:00 to 05:00',
    alertBtn: 'Alerts',
    alertTitle: 'Siren, alert radius & language settings',
    soundBtn: 'Audio',
    mutedBtn: 'Muted',
    saveBtn: 'Save',
    saveTitle: 'Save sandbox layout',
    restartBtn: 'Restart',
    clearBtn: 'Clear',
    restartTitle: 'Restart scenario',
    clearTitle: 'Clear map',
    phoneBtn: 'Phone',
    phoneTitle: 'Phone · Regional Telegram channels',
    statsBtn: 'Stats',
    statsTitle: 'Statistics & combat log',
    tabAll: 'All',
    tabStrike: 'Strike',
    tabPvo: 'ADS',
    tabInfra: 'Sites',
    tabObjects: 'Sites',
    tabMap: 'Map',
    tabAlert: 'Alerts',
    tabTech: 'Units',
    tabSummary: 'Stats',
    sirensAndAlerts: 'Sirens, Alerts & Language',
    statusMissile: 'Missile',
    statusDrone: 'UAV',
    statusQuiet: 'Quiet',
    yellowAlert: 'Yellow Alert (UAV)',
    redAlert: 'Red Alert (Missiles)',
    raionUnit: 'dist.',
    airRaidSiren: 'Air Raid Siren',
    airRaidSirenSub: 'Auto-trigger when threats enter districts',
    autoOnInRaions: 'Auto-trigger on district threat',
    sirenVolume: 'Siren volume',
    targetAndPvoVolume: 'Targets & ADS volume',
    droneVolume: 'UAV sound (Shahed)',
    missileAndInterceptVolume: 'Missiles, intercepts & blasts',
    missileVolumeShort: 'Missiles & intercepts',
    alertHoldover: 'Alert holdover delay',
    alertHoldoverDesc: 'Seconds a district remains on alert after a threat exits or is intercepted.',
    alertRadius: 'Alert trigger radius',
    alertRadiusDesc: 'Early-warning distance ahead of district borders.',
    languageLabel: 'Interface Language',
    onWord: 'ON',
    offWord: 'OFF',
    secShort: 's',
    kmShort: 'km',
    kmhShort: 'km/h',
    perSecShort: '/s',
    ammoShort: 'Ammo',
    unitsShort: 'units',
    ruCarriersTitle: 'RU Carriers · Air & Naval',
    krKabBadge: 'CM / FAB',
    ruAirfieldsTitle: 'RU Aerospace Airbases',
    basesCount: (n) => `${n} bases`,
    hideWord: 'Hide',
    showOnMap: 'Deploy',
    goToWord: 'Focus',
    onMapWord: 'Place',
    onUaMapWord: 'Place UA',
    inSeaWord: 'At sea…',
    placeCustomRuAirfield: '+ Place custom RU airbase',
    clickRuOrOccupied: 'Click RU or occupied territory…',
    ruNavalShip: 'RU Navy Missile Ship',
    ruNavalShipSub: 'Black & Azov Sea · Naval cruise carrier',
    ruGroundTitle: 'RU & Occupied · UAVs & Missiles',
    groundLaunchersTag: 'Ground Launchers',
    uaSectionTitle: 'UA Forces · Air, UAVs & Missiles',
    uaTerritoryTag: 'UA Territory',
    uaAirfieldsTitle: 'UA Airbases',
    placeCustomUaAirfield: '+ Place custom UA airbase',
    clickControlledUa: 'Click UA-controlled territory…',
    pvoSectionTitle: 'Air Defense & Radars',
    autoInterceptTag: 'Auto-engage',
    radarOverview: (km) => `Radar scan ${km} km · +45% ADS range`,
    pvoSpecsLine: (r, a, u, cd) => `R ${r} km · Ammo ${a} ${u} · ${cd}s`,
    roundsShort: 'rds',
    burstsShort: 'bursts',
    missilesShort: 'msl',
    defendedObjectsTitle: 'Friendly Sites (Defend)',
    enemyTargetsTitle: 'Enemy Sites (Targets)',
    infraAndObjectsTitle: 'Infrastructure & Sites',
    typesCount: (n) => `${n} types`,
    buildingScaleLabel: 'Map object scale',
    deployedOnMapTitle: 'Deployed on Map',
    emptyMapHint: 'Select an ADS, strike asset, or object and click on the map to place.',
    emptyMapHintShort: 'Select an ADS, strike asset, or site to place on the map.',
    territoryUa: 'Ukraine',
    territoryRu: 'Russia',
    territoryOccupied: 'Occupied',
    territorySea: 'Sea (Black/Azov)',
    shipLabel: 'Ship',
    launcherLabel: 'Launcher',
    sortieDone: 'Sortie complete',
    ammoEmpty: 'Out of ammo',
    reloadBtn: 'Reload',
    repairBtn: 'Repair',
    sellTooltip: (r) => `Sell (+$${r})`,
    radarLabel: 'Radar',
    rangeWord: 'Range',
    overviewWord: 'Scan',
    statsDrawerTitle: 'Operations Summary & Log',
    statsSummaryTab: 'ADS Summary',
    pvoSummaryTab: 'Summary',
    journalTab: 'Log',
    tempoWord: 'Speed',
    pauseBtn: 'Pause',
    resumeBtn: 'Resume',
    pausedBadge: 'PAUSED',
    pvoEfficiency: 'ADS Efficiency',
    interceptedCount: 'Intercepted',
    missesCount: 'Misses',
    defenseWave: 'Wave',
    totalLaunches: 'Total Launches',
    shotDownInAir: 'Intercepted',
    missedHits: 'Impacts Taken',
    impactsExplosions: 'Impacts / Blasts',
    integrityLabel: 'Integrity',
    destroyedUnitsLabel: 'Units Destroyed',
    radarPicture: 'Radar Picture',
    uavsWord: 'UAVs',
    missilesAndKabWord: 'Missiles & Glide Bombs',
    aviationWord: 'Aviation',
    objectsInOrder: 'Friendly Sites Active',
    pvoAndRadars: 'ADS & Radars',
    damagedShort: 'dmg',
    noAmmoShort: 'empty',
    incomeFromObjects: 'Site Income',
    alertsDroneMissile: 'Alerts (UAV / Missile)',
    filterAll: 'All',
    filterIntercepts: 'Hits',
    filterImpacts: 'Impacts',
    filterMisses: 'Misses',
    filterLaunches: 'Launches',
    journalEmpty: 'Combat log is empty — launches, intercepts, misses, and impacts will appear here in real time.',
    tagIntercept: 'HIT',
    tagMiss: 'MISS',
    tagImpact: 'IMPACT',
    tagLaunch: 'LAUNCH',
    tgTitle: 'Telegram · ADS Channels',
    tgReadAll: 'Read all',
    tgUkraine: 'Ukraine',
    tgRussia: 'Russia',
    tgSearchUa: 'Search UA channels...',
    tgSearchRu: 'Search RU channels...',
    tgQuiet: 'quiet',
    tgSubscribers: 'subscribers',
    tgNoMessages: 'No posts yet. When a UAV or missile enters the region, the channel will publish its heading.',
    tgMonitoringFooter: 'Monitoring channel · updates automatically',
    tgHomeTitle: 'Phone Screen · Monitoring',
    tgHomeHint: 'Tap Telegram to read regional channels',
    tgPvoSummaryBtn: 'ADS Stats',
    tgChannelsBtn: 'Channels',
    tgMissileThreat: (n) => `Missile Threat · ${n} dist.`,
    tgDroneThreat: (n) => `UAV Threat · ${n} dist.`,
    tgAlertOff: 'All clear',
    tgAlertBallistic: 'Alert: Ballistic',
    tgAlertAircraft: 'Alert: Missile Carrier',
    tgAlertMissile: 'Alert: Missile',
    tgAlertDrone: 'Alert: UAV Threat',
    tgShotDownRu: 'Intercepted',
    tgShotDownUa: 'Intercepted',
    tgDorozvedka: 'Recon sweep',
    tgExplosion: 'Explosion',
    tgAirTakeoff: 'Aircraft Takeoff',
    tgAirFerry: 'Airfield Ferry',
    tgAirMissileLaunch: 'Missile Launches',
    tgOnTarget: 'On target',
    tgTransit: 'Transit',
    tgCourse: 'Heading',
    tgInOblast: 'in region',
    exitModalTitle: 'Save Layout?',
    exitModalBody: 'There are units and sites placed on the sandbox map. Save your current layout to resume later?',
    saveAndExit: 'Save & Exit',
    exitWithoutSave: 'Exit Without Saving',
    cancelBtn: 'Cancel',
    defeatSubtitle: 'Defense Breached',
    defeatTitle: 'All Friendly Sites Destroyed',
    victorySubtitle: 'Operation Complete',
    victoryTitle: 'All Enemy Targets Destroyed',
    wavesRepelled: 'Waves Survived',
    shotDownPvo: 'Intercepted',
    pvoAccuracy: 'ADS Accuracy',
    simTimeLabel: 'Sim Time',
    realTimeDefense: (s, e) => `Real time: ${s} s · Impacts: ${e}`,
    playAgainBtn: 'Play Again',
    toMenuBtn: 'Menu',
    restartShortBtn: 'Restart',
    airfieldBasePrefixUa: 'UA Airbase',
    airfieldBasePrefixRu: 'Airbase',
    aircraftOfBase: (n) => `Base Aircraft (${n})`,
    howManyBombs: 'How many bombs?',
    howManyMissiles: 'How many missiles?',
    boardsBack: '← Aircraft',
    upToWord: 'up to',
    totalDmgLabel: (d) => `Total -${d} HP`,
    mobileMapTab: 'Map',
    mobileTechTab: 'Units',
    mobileTelegramTab: 'Telegram',
    mobileSummaryTab: 'Stats',
    afTabOrder: 'Order',
    afTabAttack: 'Attack',
    afTabTransfer: 'Transfer',
    afAviationCol: 'Aviation',
    afMissilesCol: 'Missiles & Ammo',
    afFreePrice: 'free',
    afPriceWord: 'Price',
    afInHangar: 'In hangar',
    afInStock: 'In stock',
    afOrderBtn: 'Order',
    afReadyWord: 'Ready',
    afNoAircraftHint: 'No aircraft ready. Order in the Order tab.',
    afNoMissilesHint: 'No munitions in stock. Order in the Order tab.',
    afEquipLaunchBtn: 'Arm & pick target',
    afLaunchPatrolBtn: 'Launch ADS patrol',
    afQueueBuilding: 'Building',
    afInQueueWord: 'queued',
    afTransferTarget: 'Destination airbase',
    afNoOtherAirfields: 'No other allied airfields on the map.',
    afFerryPlaneBtn: 'Ferry aircraft',
    afSendMissileOne: 'Send ×1',
    afSendMissileAll: 'Send all',
    afHangarEmpty: 'Hangar is empty',
    afStockEmpty: 'Depot is empty',
    afBuiltInWeapon: 'Built-in A2A / gun loadout',
    afIncomingFerries: 'Inbound to this airbase',
    afArrivedFerries: 'Arrived from other airbases',
    afFromBasePrefix: 'from',
    afInFlightBadge: 'En route',
    afUseInAttackBtn: 'Attack',
    afNoArrivedFerries: 'No aircraft ferried here from other bases yet.',
    aiEvadePvoBtn: 'AI Evade SAM',
    aiEvadePvoAutoOn: 'AI Evade ON',
    aiEvadePvoTitle: 'AI plots forward route avoiding SAM zones (or cuts direct if blocked)',
    aiHuntBtn: 'AI Hunt',
    aiHuntTitle: 'Launch under AI control: loiters over enemy territory, strikes recon-spotted targets, or dives anywhere on timeout',
    handOverToAiBtn: 'Hand to AI',
    aiHuntManualBtn: 'Disable AI',
    aiHuntPatrolBadge: 'AI · Hunting',
    aiHuntAttackBadge: 'AI · Engaging',
    aiHuntFallbackBadge: 'AI · Free Strike',
    aiRouteClearMsg: 'Forward SAM evasion route plotted',
    aiRouteDirectMsg: 'SAM wall blocks detours — direct forward corridor',
    multiLaunchersLabel: (n) => `${n} Launchers`,
    mobileMultiSelectBtn: 'Multi-PU',
    mobileMultiSelectHint: 'Tap multiple launchers on the map — all fire together at your target',
    pcControlsLegend: 'LMB — map & targets · RMB — select launchers',
    satScanBtn: 'Satellite',
    satScanHint: 'Click map for satellite scan (120×120 km)',
    satScanCostLabel: 'Scan $450',
    reconDescBadge: 'Recon · R 65 km',
    reconDoneMsg: 'Recon UAV completed sweep',
    decoyPoppedMsg: 'Decoy ADS popped — dummy site',
    lastSeenPrefix: 'Last seen',
    firingFlashTag: 'FIRING DETECTED',
    metersShort: 'm',
    altHighLabel: '1200 m',
    altLowLabel: '180 m',
    altUltraLowLabel: '45 m',
    etaShortLabel: 'ETA',
    joystickBtn: 'Joystick',
    exitTrackBtn: 'Close',
    holidayTreeMenuTitle: 'New Year Tree',
    holidayTreeMenuSub: 'Gifts under the tree · Secret UAV',
    holidayTreeModalTitle: 'New Year Tree & Gifts',
    holidayTreeModalSub: 'Open the gift boxes under the tree — one contains the new jet UAV "Geran-5".',
    holidayGiftLockedHint: 'Open a gift under the New Year tree to unlock Geran-5!',
    holidayLockedBadge: 'Locked Gift',
    holidayOpenGiftHint: 'Click any gift box beneath the tree',
    holidayGiftDecoyMsg: 'A festive ornament and warm wishes! Try another gift box under the tree.',
    holidayGiftWinTitle: 'Gift Unlocked: Geran-5 UAV!',
    holidayGiftWinDesc: 'Straight-wing jet UAV (600 km/h, 90 kg warhead) is now unlocked and ready in-game.',
    holidayAlreadyUnlockedTitle: 'Geran-5 Already Unlocked',
    holidayAlreadyUnlockedDesc: 'You have already claimed your gift — Geran-5 is available in the strike catalog.',
    holidayPlayWithGeran5Btn: 'Back to Game',
    holidaySecretPopupTitle: 'You Found a Secret Gift!',
    holidaySecretCoolBtn: 'Awesome!',
    holidayGiftCrateTag: 'AMMO',
    holidayGiftBoxLabel: (n) => `Gift #${n}`,
    holidaySeasonBanner: 'Merry Christmas & Happy New Year',
    holidayGarlandLabel: 'Garland',
    holidayModeTwinkle: 'Twinkle',
    holidayModeWave: 'Wave',
    holidayConfettiBtn: 'Party Popper',
    holidaySecretHintShort: 'Secret under tree',
    holidayUnlockedShort: 'Geran-5 unlocked',
    holidaySantaWishes: [
      'Santa ADS on patrol: wishing you clear skies and 100% intercepts!',
      'Merry Christmas! May every gift beneath the tree bring joy.',
      'Santa Express with drone escort: warm holidays and sharp radar sweeps!',
      'Holiday Radar Sweep: maximum festive cheer detected!',
    ],
    holidayGarlandHint: 'Tap the glowing garland bulbs or Santa’s sleigh!',
    holidaySantaAria: 'Santa sleigh in the sky — click for a holiday wish',
    holidayPostcardContinueBtn: 'Keep Looking for Geran-5',
    holidayPostcardCloseBtn: 'Close Postcard',
    holidayPostcardKicker: (boxNum) => `Winter Postcard · Gift #${boxNum}`,
    holidayPostcards: {
      st_nicholas: {
        label: 'St. Nicholas Day',
        title: 'Warm Wishes for St. Nicholas Day!',
        wish: 'May St. Nicholas bring quiet peace, warmth to every home, bright stars overhead, and gentle protection for you and your loved ones.',
        signoff: 'With warmth and holiday wonder',
        stampCode: 'DEC',
      },
      new_year: {
        label: 'New Year Greeting',
        title: 'Happy & Peaceful New Year!',
        wish: 'May the midnight chimes bring clear skies, lasting health, warm lights in every window, and every heartfelt wish come true!',
        signoff: 'Best wishes from under the tree',
        stampCode: '2026',
      },
      winter_christmas: {
        label: 'Winter Christmas Card',
        title: 'Merry Christmas & Winter Joy!',
        wish: 'May soft winter snow quiet every worry, may the Christmas star guide every journey home, and may warmth fill every winter evening.',
        signoff: 'Wishing you a cozy winter season',
        stampCode: 'SNOW',
      },
    },
    loadingBootSub: 'Initializing command center & visual assets...',
    loadingMapSandboxTitle: 'Loading Tactical Map · Sandbox',
    loadingMapAiTitle: 'Loading Tactical Map · Vs AI',
    loadingMapFrontlineTitle: 'Loading Tactical Map · Frontline',
    frontlineTitle: 'Frontline',
    frontlineDesc: 'DeepStateMap-style tactical frontline: draw offensive contours with LMB from your active front and watch territory advance in smooth waves.',
    frontlineTag1: 'LMB Draw · Manual Only',
    frontlineTag2: 'DeepStateMap · Grey Zone',
    frontlineOpenBtn: 'Launch Frontline',
    headerTitleFrontline: 'Frontline Mode',
    frontlineBlueLabel: 'Ukraine',
    frontlineGreyLabel: 'Grey Zone',
    frontlineRedLabel: 'Russia',
    frontlinePlayAsLabel: 'Faction',
    frontlineSpeedLabel: 'Speed',
    frontlineCapturedLabel: 'Net Area',
    frontlineResetBtn: 'Reset Front',
    frontlineDrawBtn: 'Draw',
    frontlinePanBtn: 'Pan Map',
    frontlineLegendHint: 'LMB from front — capture · RMB — pan map',
    frontlineGreyWidthLabel: 'Grey Zone',
    frontlineCaptureTimeLabel: 'Capture Time',
    frontlineGameDayLabel: 'Day',
    loadingStageTiles: 'Streaming satellite terrain tiles...',
    loadingStageModels: 'Warming 3D missile, ADS & aircraft models...',
    loadingStageSystems: 'Calibrating radars & air-raid zones...',
    loadingStageReady: 'Theater ready for deployment',
    hudTreeBtn: 'Tree',
    hudTreeTooltip: 'Holiday tree & gifts',
    hudPopperTooltip: 'Fire holiday confetti popper',
    hudWinterTag: 'Winter HQ',
    newShahedsSectionTitle: 'New UAV Models',
    perLaunchCostTag: 'Pay per launch',
    bothSidesTag: 'UA & RU · Free',
    gerberaCatalogName: 'Gerbera',
    gerberaCatalogHint: 'Configure payload: Warhead or No Warhead (Foam)',
    gerberaModalTitle: 'Configure Gerbera UAV',
    gerberaModalSub: 'Select payload configuration before deploying launcher',
    gerberaOptWarheadTitle: 'With Warhead',
    gerberaOptWarheadDesc: 'Explosive warhead (-24 HP), 600 km range · detonates on impact',
    gerberaOptFoamTitle: 'No Warhead (Foam)',
    gerberaOptFoamDesc: 'Lightweight foam decoy (0 HP), 600 km range · drains ADS ammo, no blast',
    gerbera2CatalogName: 'Gerbera-2',
    gerbera2CatalogHint: 'Configure payload: With or Without Warhead',
    gerbera2ModalTitle: 'Configure Gerbera-2 UAV',
    gerbera2ModalSub: 'Select payload option for upgraded Gerbera-2 airframe',
    gerbera2OptWarheadTitle: 'With Warhead',
    gerbera2OptWarheadDesc: 'Upgraded warhead (-32 HP), 1000 km range · detonates on impact',
    gerbera2OptFoamTitle: 'No Warhead (Decoy)',
    gerbera2OptFoamDesc: 'Unarmed decoy configuration (0 HP), 1200 km range · draws ADS interceptors',
    pvoFireControlTitle: 'ADS Fire Control',
    pvoFireAllowedBtn: 'Weapons Free',
    pvoFireHoldBtn: 'Hold Fire',
    pvoReloadBtn: (cost) => (cost && cost > 0 ? `Reload ADS ($${cost})` : 'Reload ADS'),
    pvoRadarOkBadge: 'Radar Link OK',
    pvoRadarNoLinkBadge: 'No Radar Link',
  },
};

export function getUiText(lang: AppLang): UiText {
  return UI_TEXT[lang];
}

const MUNITION_TRANSLATIONS: Partial<
  Record<MunitionId, { uk?: { name: string; shortName: string; category: string }; en?: { name: string; shortName: string; category: string } }>
> = {
  'shahed-136': {
    uk: { name: 'Шахед-136', shortName: 'Шахед-136', category: 'БПЛА-камікадзе' },
    en: { name: 'Shahed-136', shortName: 'Shahed-136', category: 'Kamikaze UAV' },
  },
  'shahed-238': {
    uk: { name: 'Шахед-238', shortName: 'Шахед-238', category: 'Реактивний БПЛА' },
    en: { name: 'Shahed-238', shortName: 'Shahed-238', category: 'Jet UAV' },
  },
  'gerbera-warhead': {
    uk: { name: 'Гербера (з БЧ)', shortName: 'Гербера (БЧ)', category: 'Компактний ударний БПЛА' },
    en: { name: 'Gerbera (Warhead)', shortName: 'Gerbera (WH)', category: 'Compact Strike UAV' },
  },
  'gerbera-foam': {
    uk: { name: 'Гербера (без БЧ)', shortName: 'Гербера (без БЧ)', category: 'Хибна ціль (пінопласт)' },
    en: { name: 'Gerbera (No WH)', shortName: 'Gerbera (Foam)', category: 'Foam Decoy UAV' },
  },
  'gerbera-2': {
    uk: { name: 'Гербера-2 (з БЧ)', shortName: 'Гербера-2 (БЧ)', category: 'Модернізований ударний БПЛА' },
    en: { name: 'Gerbera-2 (Warhead)', shortName: 'Gerbera-2 (WH)', category: 'Upgraded Strike UAV' },
  },
  'gerbera-2-foam': {
    uk: { name: 'Гербера-2 (без БЧ)', shortName: 'Гербера-2 (без БЧ)', category: 'Модернізована хибна ціль' },
    en: { name: 'Gerbera-2 (No WH)', shortName: 'Gerbera-2 (Decoy)', category: 'Upgraded Decoy UAV' },
  },
  'harpy-a1': {
    uk: { name: 'Гарпія-А1', shortName: 'Гарпія-А1', category: 'Ударний БПЛА' },
    en: { name: 'Harpy-A1', shortName: 'Harpy-A1', category: 'Long-Range Strike UAV' },
  },
  parodya: {
    uk: { name: 'Пародія', shortName: 'Пародія', category: 'БПЛА-приманка (РЛС)' },
    en: { name: 'Parodya', shortName: 'Parodya', category: 'Radar Decoy UAV' },
  },
  'geran-5': {
    uk: { name: 'Герань-5', shortName: 'Герань-5', category: 'Реактивний БПЛА' },
    en: { name: 'Geran-5', shortName: 'Geran-5', category: 'Jet UAV' },
  },
  'geran-5-k5k': {
    uk: { name: 'Герань-5 К5-К', shortName: 'Герань-5 К5-К', category: 'Реактивний БПЛА' },
    en: { name: 'Geran-5 K5-K', shortName: 'Geran-5 K5-K', category: 'Jet Cruise UAV' },
  },
  banderol: {
    uk: { name: 'С-8000 «Бандероль»', shortName: 'Бандероль', category: 'Реактивна КР / БПЛА' },
    en: { name: 'S-8000 Banderol', shortName: 'Banderol', category: 'Jet Cruise / UAV' },
  },
  kalibr: {
    uk: { name: 'Калібр 3М-14', shortName: 'Калібр', category: 'Крилата ракета (ВМФ)' },
    en: { name: 'Kalibr 3M-14', shortName: 'Kalibr', category: 'Naval Cruise Missile' },
  },
  iskander: {
    uk: { name: 'Іскандер-М', shortName: 'Іскандер-М', category: 'Балістична ракета' },
    en: { name: 'Iskander-M', shortName: 'Iskander-M', category: 'Ballistic Missile' },
  },
  kh101: {
    uk: { name: 'Ракета Х-101', shortName: 'Х-101', category: 'Стратегічна КР' },
    en: { name: 'Kh-101 Missile', shortName: 'Kh-101', category: 'Air-Launched Cruise' },
  },
  neptune: {
    uk: { name: 'Р-360 Нептун', shortName: 'Нептун', category: 'Українська КР' },
    en: { name: 'R-360 Neptune', shortName: 'Neptune', category: 'UA Cruise Missile' },
  },
  airstrike: {
    uk: { name: 'Авіаудар', shortName: 'Авіаудар', category: 'Ударна авіація' },
    en: { name: 'Airstrike', shortName: 'Airstrike', category: 'Strike Aviation' },
  },
  'su57-kab': {
    uk: { name: 'Су-57 (пуск КАБ)', shortName: 'Су-57 · КАБ', category: 'Стелс-винищувач · КАБ' },
    en: { name: 'Su-57 (Glide Bomb)', shortName: 'Su-57 · FAB', category: 'Stealth Fighter · Glide' },
  },
  kab: {
    uk: { name: 'КАБ (УМПК)', shortName: 'КАБ · 75 км', category: 'Плануюча авіабомба' },
    en: { name: 'KAB (UMPK)', shortName: 'KAB · 75 km', category: 'Guided Glide Bomb' },
  },
  lyutyi: {
    uk: { name: 'БПЛА «Лютий» (АН-196)', shortName: 'Лютий', category: 'Український БПЛА' },
    en: { name: 'Lyutyi UAV (AN-196)', shortName: 'Lyutyi', category: 'UA Long-Range UAV' },
  },
  'fp-1': {
    uk: { name: 'БПЛА «FP-1»', shortName: 'FP-1', category: 'Український БПЛА' },
    en: { name: 'FP-1 Strike UAV', shortName: 'FP-1', category: 'UA Long-Range UAV' },
  },
  bober: {
    uk: { name: 'БПЛА «Бобер» (UJ-26)', shortName: 'Бобер', category: 'Український БПЛА' },
    en: { name: 'Bober UAV (UJ-26)', shortName: 'Bober', category: 'UA Strike UAV' },
  },
  'recon-drone': {
    uk: { name: 'Розвідник (БПЛА «Лелека-100»)', shortName: 'Розвідник', category: 'Розвідувальний БПЛА' },
    en: { name: 'Recon UAV (Leleka-100)', shortName: 'Recon UAV', category: 'Reconnaissance UAV' },
  },
  'orlan-recon': {
    uk: { name: 'Орлан-10 (Розвідник)', shortName: 'Орлан-10', category: 'Розвідувальний БПЛА' },
    en: { name: 'Orlan-10 (Recon)', shortName: 'Orlan-10', category: 'Reconnaissance UAV' },
  },
  palyanytsya: {
    uk: { name: '«Паляниця» (дрон-ракета)', shortName: 'Паляниця', category: 'Реакт. БПЛА ЗСУ' },
    en: { name: 'Palyanytsya Drone-Missile', shortName: 'Palyanytsya', category: 'UA Jet Drone-Missile' },
  },
  peklo: {
    uk: { name: '«Пекло» (ракета-дрон)', shortName: 'Пекло', category: 'Українська ракета-дрон' },
    en: { name: 'Peklo Missile-Drone', shortName: 'Peklo', category: 'UA Cruise Drone' },
  },
  sapsan: {
    uk: { name: 'ОТРК «Сапсан» (Грім-2)', shortName: 'Сапсан', category: 'Українська балістика' },
    en: { name: 'Sapsan OTRK (Hrim-2)', shortName: 'Sapsan', category: 'UA Ballistic Missile' },
  },
  flamingo: {
    uk: { name: 'КР «Фламінго» (FP-5)', shortName: 'Фламінго', category: 'Важка українська КР' },
    en: { name: 'Flamingo (FP-5)', shortName: 'Flamingo', category: 'Heavy UA Cruise Missile' },
  },
  kinzhal: {
    uk: { name: 'Х-47М2 «Кинджал»', shortName: 'Кинджал', category: 'Гіперзвукова ракета' },
    en: { name: 'Kh-47M2 Kinzhal', shortName: 'Kinzhal', category: 'Hypersonic Missile' },
  },
  kh22: {
    uk: { name: 'Ракета Х-22 / Х-32', shortName: 'Х-22', category: 'Надзвукова КР' },
    en: { name: 'Kh-22 / Kh-32', shortName: 'Kh-22', category: 'Supersonic Cruise' },
  },
  kh69: {
    uk: { name: 'Ракета Х-69', shortName: 'Х-69', category: 'Малопомітна КР' },
    en: { name: 'Kh-69 Missile', shortName: 'Kh-69', category: 'Stealth Cruise' },
  },
  'storm-shadow': {
    uk: { name: 'Storm Shadow / SCALP', shortName: 'Storm Shadow', category: 'Крилата ракета' },
    en: { name: 'Storm Shadow / SCALP', shortName: 'Storm Shadow', category: 'Stealth Cruise Missile' },
  },
  'aasm-hammer': {
    uk: { name: 'КАБ AASM Hammer', shortName: 'AASM Hammer', category: 'Плануюча КАБ' },
    en: { name: 'AASM Hammer', shortName: 'AASM Hammer', category: 'Guided Glide Bomb' },
  },
  aim9: {
    uk: { name: 'Ракета AIM-9L (ППО)', shortName: 'AIM-9L', category: 'Ракета повітря-повітря' },
    en: { name: 'AIM-9L Sidewinder', shortName: 'AIM-9L', category: 'Air-to-Air Missile' },
  },
  meteor: {
    uk: { name: 'Ракета Meteor (ППО)', shortName: 'Meteor', category: 'Ракета повітря-повітря' },
    en: { name: 'Meteor BVRAAM', shortName: 'Meteor', category: 'Air-to-Air Missile' },
  },
  r77: {
    uk: { name: 'Ракета Р-77-1 (ППО)', shortName: 'Р-77-1', category: 'Ракета повітря-повітря' },
    en: { name: 'R-77-1 Adder', shortName: 'R-77-1', category: 'Air-to-Air Missile' },
  },
  'heli-ammo': {
    uk: { name: 'Боєкомплект 30мм / ПКТ (ППО)', shortName: 'Набої ППО', category: 'Боєкомплект гелікоптера' },
    en: { name: '30mm / MG Gun Ammo (Heli)', shortName: 'Gun Ammo', category: 'Helicopter Ammo' },
  },
};

export function getMunitionLocalized(id: MunitionId, lang: AppLang) {
  const base = MUNITION_BY_ID[id];
  if (lang === 'ru') return base;
  const ov = MUNITION_TRANSLATIONS[id]?.[lang];
  return ov ? { ...base, ...ov } : base;
}

const PVO_TRANSLATIONS: Record<
  AirDefenseId,
  { uk: { name: string; shortName: string }; en: { name: string; shortName: string } }
> = {
  'mg-pickup': {
    uk: { name: 'МВГ «Пікап + Кулемет»', shortName: 'Кулемет МВГ' },
    en: { name: 'Mobile Fire Team (MG)', shortName: 'MG Pickup' },
  },
  'strela-10': {
    uk: { name: 'ЗРК «Стріла-10»', shortName: 'Стріла-10' },
    en: { name: 'Strela-10 SAM', shortName: 'Strela-10' },
  },
  gepard: {
    uk: { name: 'ЗСУ «Gepard»', shortName: 'Gepard' },
    en: { name: 'SPAAG Gepard', shortName: 'Gepard' },
  },
  skynex: {
    uk: { name: 'ЗАК «Skynex» (35 мм)', shortName: 'Skynex' },
    en: { name: 'Skynex 35mm SPAAG', shortName: 'Skynex' },
  },
  nasams: {
    uk: { name: 'ЗРК «NASAMS»', shortName: 'NASAMS' },
    en: { name: 'NASAMS SAM', shortName: 'NASAMS' },
  },
  'buk-m1': {
    uk: { name: 'ЗРК «Бук-М1» (ЗСУ)', shortName: 'Бук-М1' },
    en: { name: 'Buk-M1 SAM (UAF)', shortName: 'Buk-M1' },
  },
  'iris-t': {
    uk: { name: 'ЗРК «IRIS-T SLM»', shortName: 'IRIS-T' },
    en: { name: 'IRIS-T SLM SAM', shortName: 'IRIS-T' },
  },
  patriot: {
    uk: { name: 'ЗРК «Patriot»', shortName: 'Patriot' },
    en: { name: 'Patriot PAC-3', shortName: 'Patriot' },
  },
  s300: {
    uk: { name: 'ЗРК «С-300ПС»', shortName: 'С-300' },
    en: { name: 'S-300PS SAM', shortName: 'S-300' },
  },
  radar: {
    uk: { name: 'Радар ППО (РЛС 36Д6)', shortName: 'Радар ППО' },
    en: { name: '36D6 Air Radar', shortName: 'Radar' },
  },
  osa: {
    uk: { name: 'ЗРК «Оса-АКМ»', shortName: 'Оса-АКМ' },
    en: { name: '9K33 Osa-AKM SAM', shortName: 'Osa-AKM' },
  },
  tunguska: {
    uk: { name: 'ЗРПК «Тунгуска-М1»', shortName: 'Тунгуска' },
    en: { name: '2K22 Tunguska-M1', shortName: 'Tunguska' },
  },
  'pantsir-s1': {
    uk: { name: 'ЗРПК «Панцир-С1»', shortName: 'Панцир-С1' },
    en: { name: 'Pantsir-S1 SPAAGM', shortName: 'Pantsir-S1' },
  },
  'tor-m2': {
    uk: { name: 'ЗРК «Тор-М2»', shortName: 'Тор-М2' },
    en: { name: 'Tor-M2 SAM', shortName: 'Tor-M2' },
  },
  'buk-m3': {
    uk: { name: 'ЗРК «Бук-М3»', shortName: 'Бук-М3' },
    en: { name: 'Buk-M3 SAM', shortName: 'Buk-M3' },
  },
  s300vm: {
    uk: { name: 'ЗРК «С-300В4»', shortName: 'С-300В4' },
    en: { name: 'S-300V4 SAM', shortName: 'S-300V4' },
  },
  s400: {
    uk: { name: 'ЗРК «С-400 Тріумф»', shortName: 'С-400' },
    en: { name: 'S-400 Triumf SAM', shortName: 'S-400' },
  },
  'ru-radar': {
    uk: { name: 'РЛС «Небо-М» (ППО РФ)', shortName: 'РЛС Небо-М' },
    en: { name: 'Nebo-M Radar (RU)', shortName: 'Nebo-M' },
  },
  'ru-mg-pickup': {
    uk: { name: 'МВГ РФ «Пікап + Кулемет»', shortName: 'МВГ РФ' },
    en: { name: 'RU Mobile MG Post', shortName: 'RU MG Post' },
  },
};

export function getPvoLocalized(id: AirDefenseId, lang: AppLang) {
  const base = AIR_DEFENSE_BY_ID[id];
  if (lang === 'ru') return base;
  return { ...base, ...PVO_TRANSLATIONS[id][lang] };
}

const BUILDING_TRANSLATIONS: Record<
  BuildingId,
  {
    uk: { name: string; shortName: string; category: string; summary: string };
    en: { name: string; shortName: string; category: string; summary: string };
  }
> = {
  residential: {
    uk: { name: 'Житловий квартал', shortName: 'Квартал', category: 'Міська забудова', summary: 'Багатоповерховий житловий або адміністративний корпус' },
    en: { name: 'Residential Block', shortName: 'District', category: 'Urban Zone', summary: 'Multi-story residential or administrative block' },
  },
  factory: {
    uk: { name: 'Промисловий завод', shortName: 'Завод', category: 'Промисловість', summary: 'Виробничі цехи, при ураженні — детонація цеху' },
    en: { name: 'Industrial Plant', shortName: 'Factory', category: 'Industry', summary: 'Manufacturing workshops with secondary explosion risk' },
  },
  'gas-station': {
    uk: { name: 'АЗС (Заправка)', shortName: 'Заправка', category: 'Паливний вузол', summary: 'Паливні колонки та цистерни — вогняний спалах при ударі' },
    en: { name: 'Fuel Station', shortName: 'Fuel Stn', category: 'Fuel Node', summary: 'Fuel dispensers and tanks — fireball on impact' },
  },
  'oil-depot': {
    uk: { name: 'Нафтобаза / НПЗ', shortName: 'НПЗ', category: 'Паливно-енерг. вузол', summary: 'Резервуари ПММ — потужний вторинний вибух при прильоті' },
    en: { name: 'Oil Depot / Refinery', shortName: 'Refinery', category: 'Fuel & Energy', summary: 'Fuel storage tanks — large secondary detonation' },
  },
  'power-plant': {
    uk: { name: 'ТЕС (Електростанція)', shortName: 'ТЕС', category: 'Генерація енергії', summary: 'Живить лише вузли 750 кВ і ПС 330 кВ; пошкодження чи перевантаження знижує світло і дохід' },
    en: { name: 'Thermal Power Plant', shortName: 'Power Plant', category: 'Power Generation', summary: 'Feeds only 750 kV hubs & 330 kV substations; damage or overload drops power & income' },
  },
  'ammo-depot': {
    uk: { name: 'Склад БК / Арсенал', shortName: 'Склад БК', category: 'Логістика та арсенал', summary: 'Арсенал боєприпасів — потужна вторинна детонація' },
    en: { name: 'Ammo Depot / Arsenal', shortName: 'Ammo Depot', category: 'Logistics', summary: 'Munitions depot with severe secondary blasts' },
  },
  port: {
    uk: { name: 'Морський / річковий порт', shortName: 'Порт', category: 'Портова інфраструктура', summary: 'Причали, крани, склади та паливні термінали' },
    en: { name: 'Sea / River Port', shortName: 'Port', category: 'Maritime Hub', summary: 'Piers, cranes, warehouses, and fuel terminals' },
  },
  'military-base': {
    uk: { name: 'Військова база', shortName: 'Військ. база', category: 'Оборонний об’єкт', summary: 'Укріплений гарнізон, бокси техніки та вузол зв’язку' },
    en: { name: 'Military Base', shortName: 'Mil. Base', category: 'Defense Facility', summary: 'Fortified garrison, vehicle bays, and comms hub' },
  },
  metallurgy: {
    uk: { name: 'Меткомбінат', shortName: 'Меткомбінат', category: 'Важка металургія', summary: 'Доменні печі, прокатні цехи та сталеплавильний вузол' },
    en: { name: 'Steel Works', shortName: 'Steelworks', category: 'Heavy Industry', summary: 'Blast furnaces and rolling mill complex' },
  },
  'railway-hub': {
    uk: { name: 'Залізничний вузол / Депо', shortName: 'З/Д вузол', category: 'Транспортна логістика', summary: 'Сортувальна станція, ешелони та локомотивне депо' },
    en: { name: 'Railway Hub / Depot', shortName: 'Rail Hub', category: 'Rail Logistics', summary: 'Marshaling yard, rolling stock, and depot' },
  },
  'command-center': {
    uk: { name: 'Командний пункт', shortName: 'Штаб / КП', category: 'Управління та зв’язок', summary: 'Захищений штаб управління, РЛС зв’язку та майданчик' },
    en: { name: 'Command Center', shortName: 'HQ / CP', category: 'C2 & Comms', summary: 'Hardened command bunker and communications node' },
  },
  bridge: {
    uk: { name: 'Стратегічний міст', shortName: 'Міст', category: 'Переправа та логістика', summary: 'Опорний річковий перехід, що з’єднує транспортні коридори' },
    en: { name: 'Strategic Bridge', shortName: 'Bridge', category: 'Crossing', summary: 'Major river crossing linking transport corridors' },
  },
  'fire-station': {
    uk: { name: 'Пожежна частина', shortName: 'Пож. частина', category: 'Служба порятунку', summary: 'Висилає пожежні машини (до 9 км), гасить вогонь водою на сусідніх об’єктах' },
    en: { name: 'Fire Station', shortName: 'Fire Stn', category: 'Emergency Response', summary: 'Dispatches fire engines (up to 9 km) to extinguish nearby burning buildings' },
  },
  substation: {
    uk: { name: 'Підстанція 330 кВ', shortName: 'ПС 330 кВ', category: 'Електромережа · 330 кВ', summary: 'Отримує живлення від ТЕС або вузлової ПС і подає світло об’єктам (32 км)' },
    en: { name: '330 kV Substation', shortName: '330 kV Sub', category: 'Power Grid · 330 kV', summary: 'Receives power from TPPs or 750 kV hubs and feeds facilities (32 km)' },
  },
  'hub-substation': {
    uk: { name: 'Вузлова ПС 750 кВ', shortName: 'Вузлова 750', category: 'Магістраль · 750 кВ', summary: 'Магістральний вузол (до 115 км): при знищенні зникає світло в 2–4 областях' },
    en: { name: '750 kV Hub Substation', shortName: '750 kV Hub', category: 'Backbone · 750 kV', summary: 'Major grid hub (up to 115 km); destroying it plunges 2–4 oblasts into blackout' },
  },
  dtek: {
    uk: { name: 'База ДТЕК (Ремонт)', shortName: 'ДТЕК', category: 'Енергоремонт', summary: 'Висилає ремонтні бригади ДТЕК (до 28 км): відновлює ТЕС, вузли 750 та ПС 330 кВ' },
    en: { name: 'DTEK Repair Depot', shortName: 'DTEK', category: 'Grid Repair', summary: 'Dispatches DTEK crews (up to 28 km) to repair TPPs, 750 kV hubs, and substations' },
  },
};

export function getBuildingLocalized(id: BuildingId, lang: AppLang) {
  const base = BUILDING_BY_ID[id];
  if (lang === 'ru') return base;
  return { ...base, ...BUILDING_TRANSLATIONS[id][lang] };
}

const AIRCRAFT_TRANSLATIONS: Partial<
  Record<RussianAircraftId, { uk?: { name: string; shortName: string; role: string }; en?: { name: string; shortName: string; role: string } }>
> = {
  mig31k: {
    uk: { name: 'МіГ-31К', shortName: 'МіГ-31К', role: 'Носій гіперзвукового «Кинджала»' },
    en: { name: 'MiG-31K', shortName: 'MiG-31K', role: 'Hypersonic Kinzhal Carrier' },
  },
  tu95: {
    uk: { name: 'Ту-95МС', shortName: 'Ту-95МС', role: 'Стратегічний ракетоносець' },
    en: { name: 'Tu-95MS', shortName: 'Tu-95MS', role: 'Strategic Missile Bomber' },
  },
  tu22m3: {
    uk: { name: 'Ту-22М3', shortName: 'Ту-22М3', role: 'Дальній надзвуковий бомбардувальник' },
    en: { name: 'Tu-22M3', shortName: 'Tu-22M3', role: 'Supersonic Bomber' },
  },
  tu160: {
    uk: { name: 'Ту-160', shortName: 'Ту-160', role: 'Стратегічний ракетоносець' },
    en: { name: 'Tu-160', shortName: 'Tu-160', role: 'Strategic Heavy Bomber' },
  },
  'su57-x69': {
    uk: { name: 'Су-57 (Х-69)', shortName: 'Су-57', role: 'Малопомітний винищувач' },
    en: { name: 'Su-57 (Kh-69)', shortName: 'Su-57', role: 'Stealth Fighter' },
  },
  orion: {
    uk: { name: 'БПЛА «Оріон» (Іноходець)', shortName: 'Оріон', role: 'Ударний БПЛА · носій «Бандеролі»' },
    en: { name: 'Orion UAV (Inokhodets)', shortName: 'Orion', role: 'MALE Strike UAV · Banderol Carrier' },
  },
  mi28nm: {
    uk: { name: 'Мі-28НМ «Нічний мисливець»', shortName: 'Мі-28НМ', role: 'Ударний вертоліт · «Бандероль»' },
    en: { name: 'Mi-28NM Havoc', shortName: 'Mi-28NM', role: 'Attack Helicopter · Banderol Carrier' },
  },
  su24m: {
    uk: { name: 'Су-24М (ЗСУ)', shortName: 'Су-24М', role: 'Фронтовий бомбардувальник' },
    en: { name: 'Su-24M (UAF)', shortName: 'Su-24M', role: 'Tactical Bomber' },
  },
  mig29ua: {
    uk: { name: 'МіГ-29 (ЗСУ)', shortName: 'МіГ-29', role: 'Тактичний винищувач' },
    en: { name: 'MiG-29 (UAF)', shortName: 'MiG-29', role: 'Tactical Fighter' },
  },
  f16am: {
    uk: { name: 'F-16AM Fighting Falcon', shortName: 'F-16AM', role: 'Багатоцільовий винищувач' },
    en: { name: 'F-16AM Fighting Falcon', shortName: 'F-16AM', role: 'Multirole Fighter' },
  },
  'su35-cap': {
    uk: { name: 'Су-35С ППО', shortName: 'Су-35 ППО', role: 'Перехоплювач КР та БПЛА' },
    en: { name: 'Su-35S Air Defense', shortName: 'Su-35 CAP', role: 'Cruise Missile & UAV Interceptor' },
  },
  'mig31bm-cap': {
    uk: { name: 'МіГ-31БМ ППО', shortName: 'МіГ-31БМ', role: 'Дальній перехоплювач КР та БПЛА' },
    en: { name: 'MiG-31BM Interceptor', shortName: 'MiG-31BM', role: 'Long-Range Missile & UAV Interceptor' },
  },
  'ka52-hunter': {
    uk: { name: 'Ка-52 ППО', shortName: 'Ка-52 ППО', role: 'Вертоліт-мисливець за БПЛА' },
    en: { name: 'Ka-52 Drone Hunter', shortName: 'Ka-52 CAP', role: 'Anti-UAV Helicopter' },
  },
  'f16-cap': {
    uk: { name: 'F-16AM ППО', shortName: 'F-16 ППО', role: 'Перехоплювач КР та БПЛА' },
    en: { name: 'F-16AM Air Defense', shortName: 'F-16 CAP', role: 'Cruise Missile & UAV Interceptor' },
  },
  'mirage2000-cap': {
    uk: { name: 'Mirage 2000-5 ППО', shortName: 'Mirage 2000', role: 'Перехоплювач крилатих ракет і БПЛА' },
    en: { name: 'Mirage 2000-5F CAP', shortName: 'Mirage 2000', role: 'Cruise Missile & UAV Interceptor' },
  },
  'mi8-hunter': {
    uk: { name: 'Мі-8МТВ ППО', shortName: 'Мі-8 ППО', role: 'Вертоліт-мисливець за БПЛА' },
    en: { name: 'Mi-8MTV Drone Hunter', shortName: 'Mi-8 CAP', role: 'Anti-UAV Helicopter' },
  },
};

export function getAircraftLocalized(id: RussianAircraftId, lang: AppLang) {
  const base = RUSSIAN_AIRCRAFT_BY_ID[id];
  if (lang === 'ru') return base;
  const ov = AIRCRAFT_TRANSLATIONS[id]?.[lang];
  return ov ? { ...base, ...ov } : base;
}
