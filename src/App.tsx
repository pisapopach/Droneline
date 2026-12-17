import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import {
  ArrowLeft,
  ArrowUpCircle,
  ArrowUpRight,
  BarChart3,
  BatteryFull,
  BellRing,
  Building2,
  Check,
  ChevronRight,
  Clock,
  Coins,
  Compass,
  Copy,
  Crosshair,
  Dices,
  Eye,
  EyeOff,
  Hand,
  Joystick,
  KeyRound,
  Layers,
  Lock,
  LogOut,
  Map as MapIcon,
  Menu,
  Minus,
  Moon,
  Navigation,
  Pause,
  PenLine,
  Plane,
  Play,
  Plus,
  Radar,
  Redo2,
  RefreshCw,
  RotateCcw,
  Route,
  Save,
  ScrollText,
  Search,
  Shield,
  ShieldAlert,
  SlidersHorizontal,
  Smartphone,
  Sparkles,
  Sun,
  Swords,
  Timer,
  Trash2,
  Trophy,
  Undo2,
  UserPlus,
  Volume2,
  VolumeX,
  Wifi,
  Wrench,
  X,
  Zap,
} from 'lucide-react';
import menuHeroSkyImg from './assets/images/menu_hero_sky_1796205659159.jpg';
import modeSandboxMapImg from './assets/images/mode_sandbox_map_1796206078257.jpg';
import modeAiDefenseImg from './assets/images/mode_ai_defense_1796206080584.jpg';
import {
  AirDefenseIcon,
  AirfieldIcon,
  BuildingIcon,
  FlyingMunitionIcon,
  MunitionIcon,
  RussianAircraftIcon,
  ShipIcon,
} from './components/MunitionIcon';
import {
  AirfieldModal,
  AIRCRAFT_ORDER_DURATION_SEC,
  getAirfieldAircraftOrderCost,
  getAirfieldMissileUnitCost,
  MISSILE_BATCH_ORDER_DURATION_SEC,
  MISSILE_SINGLE_ORDER_DURATION_SEC,
  type AirfieldModalTab,
  type InTransitFerryItem,
} from './components/AirfieldModal';
import { MobileHud } from './components/MobileHud';
import { SettlementSearchBox } from './components/SettlementSearchBox';
import type { SearchPinState, SettlementSearchResult } from './utils/settlementSearch';
import {
  ButtonHollySprig,
  ChristmasAuroraSky,
  HeroCardChristmasGarland,
  HudWinterGarlandBar,
  SantaSleighFlyby,
  SubmenuChristmasTrim,
  TopMusicalGarland,
} from './components/FestiveMenuDecor';
import { MainMenuSnowfall } from './components/MainMenuSnowfall';
import { TacticalLoadingOverlay } from './components/TacticalLoadingOverlay';
import { prewarmBootAssets, prewarmMapAssets } from './utils/assetWarmup';
import {
  TacticalMap,
  type AiIntelPatch,
  type AirfieldOrderItem,
  type MapStats,
  type PendingPlacement,
  type PlacedAirDefense,
  type PlacedAirfield,
  type PlacedBuilding,
  type PlacedLauncher,
  type RoutePoint,
  type SelectedFlightInfo,
  type TacticalEventPayload,
  type TelegramIntelPayload,
} from './components/TacticalMap';
import {
  RUSSIAN_AIRBASE_PRESETS,
  RUSSIAN_AIRCRAFT_BY_ID,
  UKRAINIAN_AIRBASE_PRESETS,
  type RussianAirbasePreset,
  type RussianAircraftId,
} from './data/airfields';
import {
  AI_DECOY_POP_BOUNTY,
  AI_DECOY_PVO_COST,
  AI_LAUNCHER_KILL_BOUNTY,
  AI_PVO_KILL_BOUNTY,
  AI_STARTING_MONEY,
  getAiBuildingBounty,
  pickAiAirfieldCandidate,
  pickAiBuildingCandidate,
  pickAiDecoyPvoCandidate,
  pickAiImmediateStrike,
  pickAiReconSortie,
  pickAiRussianPvoCandidate,
  pickRelocatedCoordsRu,
  planAiInterceptorSortie,
  type AiAirfieldSortieOrder,
  type AiWaveStrikeOrder,
} from './data/aiScenario';
import {
  AIR_DEFENSE_BY_ID,
  AIR_DEFENSE_SYSTEMS,
  BUILDING_BY_ID,
  BUILDINGS,
  getBuildingLevelStats,
  getBuildingRepairCost,
  getBuildingUpgradeCost,
  MAX_BUILDING_LEVEL,
  MAX_DAILY_BUILDINGS,
  MUNITION_BY_ID,
  MUNITIONS,
  UA_AIRFIELD_AI_COST,
  type AirDefenseId,
  type AltitudeMode,
  type BuildingId,
  type BuildingLevel,
  type MunitionId,
} from './data/munitions';
import {
  AI_FORWARD_BELT_MIN_KM,
  AI_MID_REAR_MIN_KM,
  isFactionPlacementAllowed,
  isPointInOccupiedTerritory,
} from './utils/frontline2026';
import {
  buildThreateningPvoCircles,
  computeAiEvadePvoRoute,
} from './utils/aiRoutePlanner';
import { getTerritoryAt, haversineDistanceKm } from './utils/geoBoundaries';
import {
  APP_LANG_OPTIONS,
  formatSavedAtLabel,
  formatSimClock,
  formatSimDateShort,
  formatSimTimeShort,
  getAircraftLocalized,
  getBuildingLocalized,
  getMunitionLocalized,
  getPvoLocalized,
  getUiText,
  loadAppLang,
  saveAppLang,
  type AppLang,
} from './utils/i18n';
import { publishSimTimeMinutes } from './utils/simClockStore';
import { LiveSimClock } from './components/LiveSimClock';
import { soundFx } from './utils/soundFx';
import {
  RUSSIA_TELEGRAM_CHANNELS,
  UKRAINE_TELEGRAM_CHANNELS,
  buildTelegramMessageText,
  computeCompassDirectionRu,
  formatOblastShortLabel,
  getTelegramChannelByOblast,
  type TelegramPost,
} from './utils/telegramIntel';
import {
  clearSandboxSave,
  computeSandboxFingerprint,
  countSandboxUnits,
  loadSandboxState,
  saveSandboxState,
  type SandboxSaveData,
} from './utils/sandboxStorage';
import {
  deleteAuthenticatedAccount,
  fetchLeaderboardEntries,
  fetchSessionLeaderboardProfile,
  formatPlayDuration,
  generateRandomNickname,
  hasSavedAuthSession,
  isValidPasswordInput,
  loadCachedLeaderboard,
  loadEmptyPlayerProfile,
  loadLocalPlayerProfile,
  loginPasswordAccount,
  logoutPasswordAccount,
  registerPasswordAccount,
  sanitizeNicknameInput,
  saveLocalPlayerProfile,
  syncAuthenticatedPlaytime,
  upsertLocalLeaderboardEntry,
  type AuthErrorCode,
  type LeaderboardEntry,
  type LocalPlayerProfile,
} from './utils/leaderboard';
import {
  computePowerGridState,
  UKRAINE_POWER_GRID_PRESET,
} from './utils/powerGrid';
import type {
  FrontlineCombatEvent,
  FrontlineFaction,
  FrontlineSpeed,
  FrontlineState,
  FrontlineStats,
} from './utils/frontlineEngine';
import {
  CaptureFrontlineCommand,
  CommandManager,
  type EditorHistorySnapshot,
} from './editor/CommandManager';

type GameMode = 'sandbox' | 'ai' | 'frontline';
type GameScreen = 'menu' | 'playing' | 'gameover';
type CatalogFilter = 'all' | 'strike' | 'pvo' | 'infra' | 'units' | 'settings';
type DrawerTab = 'stats' | 'log';
type JournalFilter = 'all' | 'intercept' | 'impact' | 'miss' | 'launch';

interface TacticalEventEntry extends TacticalEventPayload {
  id: string;
  timestampMs: number;
  simTimeMinutes: number;
}

const MANUAL_AIRFIELD_SQUADRONS: RussianAircraftId[][] = [
  ['orion', 'mi28nm', 'mig31k', 'su57-x69', 'su35-cap', 'mig31bm-cap', 'ka52-hunter'],
  ['tu95', 'tu160', 'orion', 'su35-cap', 'mig31bm-cap', 'ka52-hunter'],
  ['tu22m3', 'mig31k', 'mi28nm', 'su35-cap', 'mig31bm-cap', 'ka52-hunter'],
  ['su57-x69', 'tu22m3', 'orion', 'mi28nm', 'su35-cap', 'mig31bm-cap', 'ka52-hunter'],
  ['tu160', 'tu95', 'orion', 'su35-cap', 'mig31bm-cap', 'ka52-hunter'],
];
const MANUAL_UA_AIRFIELD_SQUADRONS: RussianAircraftId[][] = [
  ['su24m', 'f16am', 'f16-cap', 'mirage2000-cap', 'mi8-hunter'],
  ['mig29ua', 'su24m', 'f16-cap', 'mirage2000-cap', 'mi8-hunter'],
  ['f16am', 'mig29ua', 'f16-cap', 'mirage2000-cap', 'mi8-hunter'],
];

function formatEtaSec(sec: number, lang: AppLang): string {
  const s = Math.max(0, Math.round(sec));
  const secUnit = lang === 'en' ? 's' : 'с';
  const minUnit = lang === 'uk' ? 'хв' : lang === 'en' ? 'm' : 'м';
  if (s < 60) return `${s} ${secUnit}`;
  const mins = Math.floor(s / 60);
  const remS = s % 60;
  return `${mins}${minUnit} ${remS}${secUnit}`;
}

function detectMobileViewport(): boolean {
  if (typeof window === 'undefined') return false;
  const w = window.innerWidth;
  const coarse = window.matchMedia?.('(pointer: coarse)').matches ?? false;
  return w < 1024 || (coarse && w < 1200);
}
const INITIAL_SIM_MINUTES = 120; // 23 ноя 2026 · 02:00 (Д.1)
const SIM_MINUTES_PER_REAL_SEC = 10; // 10 минут игровых = 1 секунда в реальной жизни
const CIRCLE_RADIUS_STEPS = [0, 5, 10, 15, 25, 40, 60, 80, 100, 120];
function stepCircleRadiusKm(current: number, dir: -1 | 1): number {
  if (dir < 0) {
    for (let i = CIRCLE_RADIUS_STEPS.length - 1; i >= 0; i -= 1) {
      if (CIRCLE_RADIUS_STEPS[i] < current) return CIRCLE_RADIUS_STEPS[i];
    }
    return 0;
  }
  for (let i = 0; i < CIRCLE_RADIUS_STEPS.length; i += 1) {
    if (CIRCLE_RADIUS_STEPS[i] > current) return CIRCLE_RADIUS_STEPS[i];
  }
  return CIRCLE_RADIUS_STEPS[CIRCLE_RADIUS_STEPS.length - 1];
}

function findLastTelegramPost(posts: TelegramPost[], oblast: string): TelegramPost | undefined {
  for (let i = posts.length - 1; i >= 0; i -= 1) {
    if (posts[i].oblast === oblast) return posts[i];
  }
  return undefined;
}

const EMPTY_STATS: MapStats = {
  activeFlights: 0,
  activeDrones: 0,
  activeMissiles: 0,
  activeAircraft: 0,
  totalLaunches: 0,
  explosions: 0,
  intercepts: 0,
  misses: 0,
  destroyedByStrikes: 0,
  droneAlertRaions: 0,
  missileAlertRaions: 0,
};

export default function App() {
  const [lang, setLang] = useState<AppLang>(() => loadAppLang());
  const t = getUiText(lang);
  const handleChangeLang = useCallback((nextLang: AppLang) => {
    setLang(nextLang);
    saveAppLang(nextLang);
    soundFx.playUiClick('tap');
  }, []);

  const [gameScreen, setGameScreen] = useState<GameScreen>('menu');
  const [bootLoading, setBootLoading] = useState<boolean>(true);
  const [bootFadeOut, setBootFadeOut] = useState<boolean>(false);
  const [bootProgress, setBootProgress] = useState<number>(8);
  const [mapLoadingActive, setMapLoadingActive] = useState<boolean>(false);
  const [mapLoadingFadeOut, setMapLoadingFadeOut] = useState<boolean>(false);
  const [mapLoadingProgress, setMapLoadingProgress] = useState<number>(0);
  const [mapLoadingMode, setMapLoadingMode] = useState<GameMode>('sandbox');
  const mapAssetReadyRef = useRef<boolean>(false);
  const mapTileReadyRef = useRef<boolean>(false);
  const mapMinTimeReadyRef = useRef<boolean>(false);
  const mapLoadingSessionRef = useRef<number>(0);
  const mapLoadingTimersRef = useRef<number[]>([]);
  const [menuStep, setMenuStep] = useState<'title' | 'modes' | 'leaders'>('title');
  const [santaWishMsg, setSantaWishMsg] = useState<string | null>(null);
  const santaWishIdxRef = useRef<number>(0);
  const santaWishTimerRef = useRef<number | null>(null);
  const [gameMode, setGameMode] = useState<GameMode>('sandbox');
  const [aiOutcome, setAiOutcome] = useState<'defeat' | 'victory'>('defeat');
  const [savedSandbox, setSavedSandbox] = useState<SandboxSaveData | null>(() => loadSandboxState());
  const [playerProfile, setPlayerProfile] = useState<LocalPlayerProfile>(() => loadLocalPlayerProfile());
  const [leaderboardSessionActive, setLeaderboardSessionActive] = useState<boolean>(() =>
    hasSavedAuthSession() && Boolean(loadLocalPlayerProfile().nickname),
  );
  const [authMode, setAuthMode] = useState<'register' | 'login'>('register');
  const [creatingAnotherAccount, setCreatingAnotherAccount] = useState<boolean>(false);
  const [nicknameDraft, setNicknameDraft] = useState<string>('');
  const [passwordDraft, setPasswordDraft] = useState<string>('');
  const [showPassword, setShowPassword] = useState<boolean>(false);
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState<boolean>(false);
  const [leaderboardEntries, setLeaderboardEntries] = useState<LeaderboardEntry[]>(() => loadCachedLeaderboard());
  const [leaderboardLoading, setLeaderboardLoading] = useState<boolean>(false);
  const [authBusy, setAuthBusy] = useState<boolean>(false);
  const [authStatusMsg, setAuthStatusMsg] = useState<{
    text: string;
    tone: 'ok' | 'warn';
    quickAction?: 'login' | 'register';
  } | null>(null);
  const pendingPlaySyncSecRef = useRef<number>(0);
  const playerProfileRef = useRef<LocalPlayerProfile>(playerProfile);
  playerProfileRef.current = playerProfile;
  const leaderboardSessionActiveRef = useRef<boolean>(leaderboardSessionActive);
  leaderboardSessionActiveRef.current = leaderboardSessionActive;
  const [sandboxExitPromptOpen, setSandboxExitPromptOpen] = useState<boolean>(false);
  const [restoreStatsTrigger, setRestoreStatsTrigger] = useState<{
    seq: number;
    stats: MapStats;
  } | null>(null);
  const lastSavedFingerprintRef = useRef<string | null>(null);

  const [catalogFilter, setCatalogFilter] = useState<CatalogFilter>('all');
  const [gerberaConfigKind, setGerberaConfigKind] = useState<'gerbera' | 'gerbera-2' | null>(null);
  const [pendingPlacement, setPendingPlacement] = useState<PendingPlacement | null>(null);
  const [launchers, setLaunchers] = useState<PlacedLauncher[]>([]);
  const [airfields, setAirfields] = useState<PlacedAirfield[]>([]);
  const [airDefenses, setAirDefenses] = useState<PlacedAirDefense[]>([]);
  const [buildings, setBuildings] = useState<PlacedBuilding[]>([]);

  const [selectedLauncherIds, setSelectedLauncherIds] = useState<string[]>([]);
  const [isMobileMultiSelect, setIsMobileMultiSelect] = useState<boolean>(false);
  const [aiEvadePvo, setAiEvadePvo] = useState<boolean>(false);
  const selectedLauncherId = selectedLauncherIds[0] ?? null;
  const [selectedPvoId, setSelectedPvoId] = useState<string | null>(null);
  const [selectedAirfieldId, setSelectedAirfieldId] = useState<string | null>(null);
  const [airfieldLaunchPoint, setAirfieldLaunchPoint] = useState<RoutePoint | null>(null);
  const [airfieldMissileWaypoints, setAirfieldMissileWaypoints] = useState<RoutePoint[]>([]);
  const [launchAirfieldSignal, setLaunchAirfieldSignal] = useState<number>(0);
  const [airfieldMenuOpen, setAirfieldMenuOpen] = useState<boolean>(false);
  const [uaAirfieldMenuOpen, setUaAirfieldMenuOpen] = useState<boolean>(false);
  const [airfieldModalTab, setAirfieldModalTab] = useState<AirfieldModalTab | null>(null);
  const [ferryOrder, setFerryOrder] = useState<{
    seq: number;
    fromAirfieldId: string;
    toAirfieldId: string;
    aircraftId: RussianAircraftId;
  } | null>(null);
  const [inTransitFerries, setInTransitFerries] = useState<InTransitFerryItem[]>([]);
  const shouldDeselectAfterLaunchRef = useRef<boolean>(false);
  const [su57DropPoint, setSu57DropPoint] = useState<RoutePoint | null>(null);

  const [isMobile, setIsMobile] = useState<boolean>(() => detectMobileViewport());
  const [mobileSteerDir, setMobileSteerDir] = useState<-1 | 0 | 1>(0);
  const [mobileThrottleDir, setMobileThrottleDir] = useState<-1 | 0 | 1>(0);
  const [mobileAltDir, setMobileAltDir] = useState<-1 | 0 | 1>(0);
  const [flightControlPulse, setFlightControlPulse] = useState<{
    id: string;
    altDeltaM?: number;
    spdDeltaKmh?: number;
    seq: number;
  } | null>(null);
  const [desktopJoystickOpen, setDesktopJoystickOpen] = useState<boolean>(false);

  // Mid-flight dynamic route steering & Shahed nose follow-cam
  const [selectedFlight, setSelectedFlight] = useState<SelectedFlightInfo | null>(null);
  const [detonatedFlightPreview, setDetonatedFlightPreview] = useState<SelectedFlightInfo | null>(null);
  const detonatedPreviewTimerRef = useRef<number | null>(null);
  const [followCamActive, setFollowCamActive] = useState<boolean>(false);
  const [exitFollowCamSignal, setExitFollowCamSignal] = useState<number>(0);
  const [detonateFlightSignal, setDetonateFlightSignal] = useState<number>(0);
  const [isPlottingFlightRoute, setIsPlottingFlightRoute] = useState<boolean>(false);
  const [flightRouteWaypoints, setFlightRouteWaypoints] = useState<RoutePoint[]>([]);
  const [applyFlightRouteSignal, setApplyFlightRouteSignal] = useState<number>(0);
  const [flightAltitudeCommand, setFlightAltitudeCommand] = useState<{
    id: string;
    altitudeMode: AltitudeMode;
    seq: number;
  } | null>(null);

  const triggerFlightControlPulse = useCallback(
    (id: string, deltas: { altDeltaM?: number; spdDeltaKmh?: number }) => {
      setFlightControlPulse((prev) => ({
        id,
        altDeltaM: deltas.altDeltaM,
        spdDeltaKmh: deltas.spdDeltaKmh,
        seq: (prev?.seq ?? 0) + 1,
      }));
    },
    [],
  );

  // Drawer: Statistics & Event Log + Smartphone Telegram Monitor
  const [eventLog, setEventLog] = useState<TacticalEventEntry[]>([]);
  const [eventDrawerOpen, setEventDrawerOpen] = useState<boolean>(false);
  const [drawerTab, setDrawerTab] = useState<DrawerTab>('stats');
  const [journalFilter, setJournalFilter] = useState<JournalFilter>('all');
  const [telegramOpen, setTelegramOpen] = useState<boolean>(false);
  const [phoneScreen, setPhoneScreen] = useState<'telegram' | 'home'>('telegram');
  const [telegramCountryFilter, setTelegramCountryFilter] = useState<'UA' | 'RU'>('UA');
  const [selectedTelegramOblast, setSelectedTelegramOblast] = useState<string | null>(null);
  const [telegramSearch, setTelegramSearch] = useState<string>('');
  const [telegramPosts, setTelegramPosts] = useState<TelegramPost[]>([]);
  const [telegramUnreadByOblast, setTelegramUnreadByOblast] = useState<Record<string, number>>({});
  const telegramChatEndRef = useRef<HTMLDivElement | null>(null);

  // Launcher route plotting
  const [isPlottingRoute, setIsPlottingRoute] = useState<boolean>(false);
  const [routeWaypoints, setRouteWaypoints] = useState<RoutePoint[]>([]);
  const [routeLaunchCount, setRouteLaunchCount] = useState<number>(1);
  const [routeRadiusKm, setRouteRadiusKm] = useState<number>(0);
  const [routeAltitudeMode, setRouteAltitudeMode] = useState<AltitudeMode>('normal');
  const [launchRouteSignal, setLaunchRouteSignal] = useState<number>(0);
  const [launchAiHuntSignal, setLaunchAiHuntSignal] = useState<number>(0);
  const [handOverFlightToAiSignal, setHandOverFlightToAiSignal] = useState<number>(0);

  // AI Mode Economy, Airbases & Autonomous Director State
  const [money, setMoney] = useState<number>(AI_STARTING_MONEY);
  const [dailyBuilt, setDailyBuilt] = useState<{ day: number; count: number }>({ day: 1, count: 0 });
  const [aiWaveNumber, setAiWaveNumber] = useState<number>(0);
  const [aiWaveCountdownSec, setAiWaveCountdownSec] = useState<number>(12);
  const [aiWaveSignal, setAiWaveSignal] = useState<number>(0);
  const [pendingAiWaveOrders, setPendingAiWaveOrders] = useState<AiWaveStrikeOrder[]>([]);
  const [pendingAiSorties, setPendingAiSorties] = useState<AiAirfieldSortieOrder[]>([]);
  const [aiSurvivedSec, setAiSurvivedSec] = useState<number>(0);
  const [simTimeMinutes, setSimTimeMinutes] = useState<number>(INITIAL_SIM_MINUTES);

  const [buildingScale, setBuildingScale] = useState<number>(1);
  const [timeScale, setTimeScale] = useState<number>(1);
  const [frontlineFaction, setFrontlineFaction] = useState<FrontlineFaction>('blue');
  const [frontlineSpeed, setFrontlineSpeed] = useState<FrontlineSpeed>(1);
  const [frontlinePaused, setFrontlinePaused] = useState<boolean>(false);
  const [frontlineMobileTool, setFrontlineMobileTool] = useState<'draw' | 'pan'>('draw');
  const [frontlineGreyWidthKm, setFrontlineGreyWidthKm] = useState<number>(2.0);
  const [frontlineCaptureDurationSec, setFrontlineCaptureDurationSec] = useState<number>(4);
  const [frontlineResetSignal, setFrontlineResetSignal] = useState<number>(0);
  const [frontlineAdvanceDaySignal, setFrontlineAdvanceDaySignal] = useState<number>(0);

  // Frontline territory capture Undo / Redo history (50 steps)
  const frontlineCommandManager = useMemo(() => new CommandManager(), []);
  const [frontlineHistory, setFrontlineHistory] = useState<EditorHistorySnapshot>(() =>
    frontlineCommandManager.getSnapshot(),
  );

  useEffect(() => {
    return frontlineCommandManager.subscribe(() => {
      setFrontlineHistory(frontlineCommandManager.getSnapshot());
    });
  }, [frontlineCommandManager]);

  const handleFrontlineUndo = useCallback(() => {
    if (frontlineCommandManager.undo()) {
      soundFx.playUiClick('tab');
    }
  }, [frontlineCommandManager]);

  const handleFrontlineRedo = useCallback(() => {
    if (frontlineCommandManager.redo()) {
      soundFx.playUiClick('tab');
    }
  }, [frontlineCommandManager]);

  const handleFrontlineCapture = useCallback(
    (
      prevState: FrontlineState,
      nextState: FrontlineState,
      applyState: (state: FrontlineState) => void,
      faction: FrontlineFaction,
    ) => {
      frontlineCommandManager.execute(
        new CaptureFrontlineCommand(prevState, nextState, applyState, faction),
      );
    },
    [frontlineCommandManager],
  );

  const handleFrontlineToolSwitch = useCallback((mode: 'draw' | 'pan') => {
    setFrontlineMobileTool(mode);
  }, []);
  const handleAdvanceFrontlineDay = useCallback(() => {
    setFrontlineAdvanceDaySignal((n) => n + 1);
  }, []);

  const [frontlineStats, setFrontlineStats] = useState<FrontlineStats>({
    bluePct: 50,
    greyPct: 1,
    redPct: 49,
    blueKm2: 0,
    redKm2: 0,
    greyKm2: 0,
    ruCapturedKm2: 0,
    capturedNetKm2: 0,
    activeWavesCount: 0,
    activeCauldronsCount: 0,
    activeTerrainHint: null,
    gameDay: 1,
    gameHour: 0,
    gameMinute: 0,
  });
  const [frontlineBanner, setFrontlineBanner] = useState<FrontlineCombatEvent | null>(null);
  const frontlineBannerTimerRef = useRef<number | null>(null);
  const [showLabels, setShowLabels] = useState<boolean>(true);
  const [showRaions, setShowRaions] = useState<boolean>(true);
  const [showFrontline, setShowFrontline] = useState<boolean>(true);
  const [nightEnabled, setNightEnabled] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem('airdef_night_enabled_v1');
      return saved === null ? true : saved !== '0';
    } catch {
      return true;
    }
  });
  const toggleNightEnabled = useCallback(() => {
    setNightEnabled((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('airdef_night_enabled_v1', next ? '1' : '0');
      } catch {
        // Ignore storage write errors
      }
      return next;
    });
  }, []);
  const [sirenEnabled, setSirenEnabled] = useState<boolean>(true);
  const [sirenVolume, setSirenVolume] = useState<number>(0.65);
  const [droneVolume, setDroneVolume] = useState<number>(0.75);
  const [missileVolume, setMissileVolume] = useState<number>(0.75);
  const [alertHoldoverSec, setAlertHoldoverSec] = useState<number>(6);
  const [alertRadiusKm, setAlertRadiusKm] = useState<number>(50);
  const [muted, setMuted] = useState<boolean>(false);
  const [sidebarOpen, setSidebarOpen] = useState<boolean>(true);
  const [clearSignal, setClearSignal] = useState<number>(0);
  const [focusCoords, setFocusCoords] = useState<{
    lat: number;
    lng: number;
    zoom?: number;
  } | null>(null);
  const [searchPin, setSearchPin] = useState<SearchPinState | null>(null);
  const [stats, setStats] = useState<MapStats>(EMPTY_STATS);
  const [warning, setWarning] = useState<string | null>(null);
  const warningTimerRef = useRef<number | null>(null);

  const langRef = useRef(lang);
  langRef.current = lang;
  const gameModeRef = useRef(gameMode);
  gameModeRef.current = gameMode;
  const moneyRef = useRef(money);
  moneyRef.current = money;
  const dailyBuiltRef = useRef(dailyBuilt);
  dailyBuiltRef.current = dailyBuilt;
  const launchersRef = useRef(launchers);
  launchersRef.current = launchers;
  const airfieldsRef = useRef(airfields);
  airfieldsRef.current = airfields;
  const buildingsRef = useRef(buildings);
  buildingsRef.current = buildings;
  const powerGrid = useMemo(() => computePowerGridState(buildings), [buildings]);
  const powerGridRef = useRef(powerGrid);
  powerGridRef.current = powerGrid;
  const airDefensesRef = useRef(airDefenses);
  airDefensesRef.current = airDefenses;
  const statsRef = useRef(stats);
  statsRef.current = stats;
  const timeScaleRef = useRef(timeScale);
  timeScaleRef.current = timeScale;
  const lastActiveTimeScaleRef = useRef<number>(1);
  if (timeScale > 0) {
    lastActiveTimeScaleRef.current = timeScale;
  }

  useEffect(() => {
    if (!searchPin) return;
    const delayMs = Math.max(0, searchPin.expiresAtMs - Date.now());
    const tId = window.setTimeout(() => {
      setSearchPin(null);
    }, delayMs);
    return () => window.clearTimeout(tId);
  }, [searchPin]);

  const handleSelectSettlement = useCallback((item: SettlementSearchResult) => {
    const now = Date.now();
    setFocusCoords({ lat: item.lat, lng: item.lng, zoom: item.zoom });
    setSearchPin({
      name: item.name,
      kind: item.kind,
      oblast: item.oblast,
      raion: item.raion,
      country: item.country,
      lat: item.lat,
      lng: item.lng,
      createdAtMs: now,
      expiresAtMs: now + 11500,
    });
  }, []);

  const togglePause = useCallback(() => {
    soundFx.playUiClick('tab');
    setTimeScale((prev) => (prev <= 0 ? lastActiveTimeScaleRef.current || 1 : 0));
  }, []);
  const simTimeMinutesRef = useRef(simTimeMinutes);
  const syncSimTimeMinutes = useCallback((nextMin: number) => {
    simTimeMinutesRef.current = nextMin;
    publishSimTimeMinutes(nextMin);
    setSimTimeMinutes(nextMin);
  }, []);
  const aiMoneyRef = useRef(AI_STARTING_MONEY);
  const aiDailyBuiltRef = useRef<{ day: number; count: number }>({ day: 1, count: 0 });
  const aiDirectorCooldownRef = useRef(1.8);
  const aiDecoyCooldownRef = useRef(8.0);
  const aiRelocateCooldownRef = useRef(12.0);
  const aiInterceptorCooldownRef = useRef(4.0);
  const aiReconCooldownRef = useRef(8.0);
  const aiWaveNumberRef = useRef(aiWaveNumber);
  aiWaveNumberRef.current = aiWaveNumber;
  const aiWaveCountdownRef = useRef(aiWaveCountdownSec);
  const aiHadPlayerBuildingsRef = useRef(false);
  const aiHadEnemyBuildingsRef = useRef(false);
  const telegramOpenRef = useRef(telegramOpen);
  telegramOpenRef.current = telegramOpen;
  const selectedTelegramOblastRef = useRef(selectedTelegramOblast);
  selectedTelegramOblastRef.current = selectedTelegramOblast;

  const showWarning = useCallback((msg: string) => {
    setWarning(msg);
    if (warningTimerRef.current) {
      window.clearTimeout(warningTimerRef.current);
    }
    warningTimerRef.current = window.setTimeout(() => {
      setWarning(null);
    }, 3200);
  }, []);

  const handleFrontlineCombatEvent = useCallback((ev: FrontlineCombatEvent) => {
    setFrontlineBanner(ev);
    if (frontlineBannerTimerRef.current) {
      window.clearTimeout(frontlineBannerTimerRef.current);
    }
    frontlineBannerTimerRef.current = window.setTimeout(() => {
      setFrontlineBanner(null);
    }, 3800);
  }, []);

  const handleResetFrontline = useCallback(() => {
    soundFx.playUiClick('back');
    setFrontlinePaused(false);
    setFrontlineBanner(null);
    frontlineCommandManager.clear();
    setFrontlineResetSignal((n) => n + 1);
  }, [frontlineCommandManager]);

  useEffect(() => {
    const onResize = () => setIsMobile(detectMobileViewport());
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  useEffect(() => {
    if (!selectedFlight) {
      setMobileSteerDir(0);
      setMobileThrottleDir(0);
      setMobileAltDir(0);
      setDesktopJoystickOpen(false);
    }
  }, [selectedFlight]);

  const toggleMute = useCallback(() => {
    setMuted((prev) => {
      const next = !prev;
      soundFx.setMuted(next);
      return next;
    });
  }, []);

  useEffect(() => {
    soundFx.setSirenEnabled(sirenEnabled);
  }, [sirenEnabled]);

  useEffect(() => {
    soundFx.setSirenVolume(sirenVolume);
  }, [sirenVolume]);

  useEffect(() => {
    soundFx.setDroneVolume(droneVolume);
  }, [droneVolume]);

  useEffect(() => {
    soundFx.setMissileVolume(missileVolume);
  }, [missileVolume]);

  useEffect(() => {
    const onButtonClick = (e: MouseEvent) => {
      if (e.button !== 0) return;
      soundFx.unlockAudio();
      const target = e.target;
      if (!(target instanceof Element)) return;
      if (target.closest('button:not(:disabled)')) {
        soundFx.playUiClickAuto();
      }
    };
    document.addEventListener('click', onButtonClick);
    return () => document.removeEventListener('click', onButtonClick);
  }, []);

  useEffect(() => {
    soundFx.setMenuMusicPlaying(gameScreen === 'menu' && !mapLoadingActive);
    return () => {
      soundFx.setMenuMusicPlaying(false);
    };
  }, [gameScreen, mapLoadingActive]);

  // Tick airfield production queues (aircraft 4.5s, missile batches 1.2s / single 0.5s concurrently)
  useEffect(() => {
    if (gameScreen !== 'playing') return;
    const tickMs = 200;
    const dtSec = tickMs / 1000;
    const id = window.setInterval(() => {
      const currentAfs = airfieldsRef.current;
      const hasAnyQueue = currentAfs.some((af) => !af.isAi && (af.productionQueue?.length ?? 0) > 0);
      if (!hasAnyQueue) return;

      let completedAny = false;
      setAirfields((prev) =>
        prev.map((af) => {
          if (af.isAi || !af.productionQueue || af.productionQueue.length === 0) return af;
          let activeAircraftAdvanced = false;
          let activeMissileAdvanced = false;
          const nextQueue: AirfieldOrderItem[] = [];
          const nextHangar = { ...(af.hangarAircraft ?? {}) };
          const nextStock = { ...(af.missileStock ?? {}) };

          for (const item of af.productionQueue) {
            if (item.kind === 'aircraft' && !activeAircraftAdvanced) {
              activeAircraftAdvanced = true;
              const nextRem = item.remainingSec - dtSec;
              if (nextRem <= 0.001) {
                const acKey = item.itemId as RussianAircraftId;
                nextHangar[acKey] = (nextHangar[acKey] ?? 0) + item.quantity;
                completedAny = true;
              } else {
                nextQueue.push({ ...item, remainingSec: nextRem });
              }
            } else if (item.kind === 'missile' && !activeMissileAdvanced) {
              activeMissileAdvanced = true;
              const nextRem = item.remainingSec - dtSec;
              if (nextRem <= 0.001) {
                const mKey = item.itemId as MunitionId;
                nextStock[mKey] = (nextStock[mKey] ?? 0) + item.quantity;
                completedAny = true;
              } else {
                nextQueue.push({ ...item, remainingSec: nextRem });
              }
            } else {
              nextQueue.push(item);
            }
          }

          return {
            ...af,
            hangarAircraft: nextHangar,
            missileStock: nextStock,
            productionQueue: nextQueue,
          };
        }),
      );
      if (completedAny) {
        soundFx.playSelectLauncher();
      }
    }, tickMs);
    return () => window.clearInterval(id);
  }, [gameScreen]);

  // Initial site boot warmup + brief loading screen before showing main menu
  useEffect(() => {
    let cancelled = false;
    const minTimerReady = new Promise<void>((resolve) => {
      window.setTimeout(resolve, 920);
    });
    const progressTick = window.setInterval(() => {
      setBootProgress((prev) => (prev < 92 ? Math.min(92, prev + 7) : prev));
    }, 85);

    Promise.all([
      prewarmBootAssets(
        [menuHeroSkyImg, modeSandboxMapImg, modeAiDefenseImg],
        (pct) => {
          if (!cancelled) {
            setBootProgress((prev) => Math.max(prev, Math.min(96, pct)));
          }
        },
      ),
      minTimerReady,
    ]).then(() => {
      if (cancelled) return;
      window.clearInterval(progressTick);
      setBootProgress(100);
      window.setTimeout(() => {
        if (cancelled) return;
        setBootFadeOut(true);
        window.setTimeout(() => {
          if (!cancelled) setBootLoading(false);
        }, 310);
      }, 140);
    });

    const hardGuard = window.setTimeout(() => {
      if (cancelled) return;
      window.clearInterval(progressTick);
      setBootProgress(100);
      setBootFadeOut(true);
      window.setTimeout(() => {
        if (!cancelled) setBootLoading(false);
      }, 310);
    }, 2200);

    return () => {
      cancelled = true;
      window.clearInterval(progressTick);
      window.clearTimeout(hardGuard);
    };
  }, []);

  const clearMapLoadingTimers = useCallback(() => {
    for (const id of mapLoadingTimersRef.current) {
      window.clearTimeout(id);
      window.clearInterval(id);
    }
    mapLoadingTimersRef.current = [];
  }, []);

  const finishMapLoading = useCallback(
    (sessionId: number, force = false) => {
      if (sessionId !== mapLoadingSessionRef.current) return;
      if (
        !force &&
        (!mapAssetReadyRef.current || !mapTileReadyRef.current || !mapMinTimeReadyRef.current)
      ) {
        return;
      }
      clearMapLoadingTimers();
      setMapLoadingProgress(100);
      const t1 = window.setTimeout(() => {
        if (sessionId !== mapLoadingSessionRef.current) return;
        setMapLoadingFadeOut(true);
        const t2 = window.setTimeout(() => {
          if (sessionId !== mapLoadingSessionRef.current) return;
          setMapLoadingActive(false);
        }, 310);
        mapLoadingTimersRef.current.push(t2);
      }, 120);
      mapLoadingTimersRef.current.push(t1);
    },
    [clearMapLoadingTimers],
  );

  const beginMapLoading = useCallback(
    (mode: GameMode, onReadyToMountMap?: () => void) => {
      clearMapLoadingTimers();
      const sessionId = ++mapLoadingSessionRef.current;
      mapAssetReadyRef.current = false;
      mapTileReadyRef.current = false;
      mapMinTimeReadyRef.current = false;
      setMapLoadingMode(mode);
      setMapLoadingProgress(6);
      setMapLoadingFadeOut(false);
      setMapLoadingActive(true);

      let mounted = false;
      const mountPlaying = () => {
        if (mounted || sessionId !== mapLoadingSessionRef.current) return;
        mounted = true;
        onReadyToMountMap?.();
      };

      const pulseId = window.setInterval(() => {
        if (sessionId !== mapLoadingSessionRef.current) return;
        setMapLoadingProgress((prev) => (prev < 92 ? Math.min(92, prev + 2) : prev));
      }, 110);
      mapLoadingTimersRef.current.push(pulseId);

      const minTimerId = window.setTimeout(() => {
        mapMinTimeReadyRef.current = true;
        finishMapLoading(sessionId);
      }, 1350);
      mapLoadingTimersRef.current.push(minTimerId);

      const guardTimerId = window.setTimeout(() => {
        mountPlaying();
        finishMapLoading(sessionId, true);
      }, 5500);
      mapLoadingTimersRef.current.push(guardTimerId);

      // Yield 2 animation frames so TacticalLoadingOverlay paints IMMEDIATELY on click
      // before running WebGL/3D sprite prewarm and mounting TacticalMap + Sidebar.
      window.requestAnimationFrame(() => {
        if (sessionId !== mapLoadingSessionRef.current) return;
        window.requestAnimationFrame(() => {
          if (sessionId !== mapLoadingSessionRef.current) return;
          void prewarmMapAssets((pct) => {
            if (sessionId !== mapLoadingSessionRef.current) return;
            setMapLoadingProgress((prev) =>
              Math.max(prev, Math.min(78, Math.round(8 + pct * 0.7))),
            );
          }).then(() => {
            if (sessionId !== mapLoadingSessionRef.current) return;
            mapAssetReadyRef.current = true;
            setMapLoadingProgress((prev) => Math.max(prev, 80));
            mountPlaying();
            finishMapLoading(sessionId);
          });
        });
      });
    },
    [clearMapLoadingTimers, finishMapLoading],
  );

  const handleTacticalMapReady = useCallback(() => {
    mapTileReadyRef.current = true;
    finishMapLoading(mapLoadingSessionRef.current);
  }, [finishMapLoading]);

  useEffect(() => clearMapLoadingTimers, [clearMapLoadingTimers]);

  // In-game clock: 10 in-game minutes = 1 real second (scaled by timeScale)
  useEffect(() => {
    if (gameScreen !== 'playing' || mapLoadingActive) return;
    const tickMs = 500;
    const id = window.setInterval(() => {
      if (timeScaleRef.current <= 0) return;
      const prevMin = simTimeMinutesRef.current;
      const nextMin = prevMin + SIM_MINUTES_PER_REAL_SEC * (tickMs / 1000) * timeScaleRef.current;
      const prevDay = Math.floor(Math.max(0, prevMin) / 1440);
      const nextDay = Math.floor(Math.max(0, nextMin) / 1440);
      simTimeMinutesRef.current = nextMin;
      publishSimTimeMinutes(nextMin);
      if (nextDay !== prevDay) {
        setSimTimeMinutes(nextMin);
      }
    }, tickMs);
    return () => window.clearInterval(id);
  }, [gameScreen, mapLoadingActive]);

  const refreshLeaderboard = useCallback(async () => {
    setLeaderboardLoading(true);
    try {
      const entries = await fetchLeaderboardEntries();
      setLeaderboardEntries(entries);
    } finally {
      setLeaderboardLoading(false);
    }
  }, []);

  const flushPlaytimeSync = useCallback(async () => {
    if (!leaderboardSessionActiveRef.current) return;
    const prof = playerProfileRef.current;
    if (!prof.nickname || !prof.playerId) return;
    const pending = pendingPlaySyncSecRef.current;
    if (pending <= 0) return;
    pendingPlaySyncSecRef.current = 0;

    const serverRes = await syncAuthenticatedPlaytime(pending);
    if (!serverRes) return;

    const nextProfile: LocalPlayerProfile = {
      playerId: serverRes.entry.playerId,
      nickname: serverRes.entry.nickname,
      totalSeconds: serverRes.entry.totalSeconds,
    };
    playerProfileRef.current = nextProfile;
    setPlayerProfile(nextProfile);
    saveLocalPlayerProfile(nextProfile);
    setLeaderboardEntries(
      serverRes.entries.length > 0
        ? serverRes.entries
        : upsertLocalLeaderboardEntry([], nextProfile),
    );
  }, []);

  const mapAuthErrorToMessage = useCallback(
    (code: AuthErrorCode | undefined, nick: string): { text: string; quickAction?: 'login' | 'register' } => {
      switch (code) {
        case 'INVALID_NICKNAME':
          return { text: t.errInvalidNick };
        case 'INVALID_PASSWORD':
          return { text: t.errInvalidPassword };
        case 'NICKNAME_TAKEN':
          return { text: t.errNicknameTaken(nick), quickAction: 'login' };
        case 'ACCOUNT_NOT_FOUND':
          return { text: t.errAccountNotFound(nick), quickAction: 'register' };
        case 'WRONG_PASSWORD':
          return { text: t.errWrongPassword };
        case 'TOO_MANY_ATTEMPTS':
          return { text: t.errTooManyAttempts };
        default:
          return { text: t.errAuthGeneric };
      }
    },
    [t],
  );

  const handleSubmitPasswordAuth = useCallback(async () => {
    const cleanedNick = sanitizeNicknameInput(nicknameDraft);
    if (!cleanedNick) {
      soundFx.playUiClick('back');
      setAuthStatusMsg({ text: t.errInvalidNick, tone: 'warn' });
      return;
    }
    if (!isValidPasswordInput(passwordDraft)) {
      soundFx.playUiClick('back');
      setAuthStatusMsg({ text: t.errInvalidPassword, tone: 'warn' });
      return;
    }

    soundFx.playUiClick('confirm');
    setAuthBusy(true);
    setAuthStatusMsg(null);
    setDeleteConfirmOpen(false);
    try {
      if (leaderboardSessionActiveRef.current && pendingPlaySyncSecRef.current > 0) {
        await flushPlaytimeSync();
      }

      const res =
        authMode === 'register'
          ? await registerPasswordAccount(cleanedNick, passwordDraft)
          : await loginPasswordAccount(cleanedNick, passwordDraft);

      if (!res.ok || !res.entry) {
        const mapped = mapAuthErrorToMessage(res.error, cleanedNick);
        setAuthStatusMsg({
          text: mapped.text,
          tone: 'warn',
          quickAction: mapped.quickAction,
        });
        return;
      }

      const nextProfile: LocalPlayerProfile = {
        playerId: res.entry.playerId,
        nickname: res.entry.nickname,
        totalSeconds: res.entry.totalSeconds,
      };
      pendingPlaySyncSecRef.current = 0;
      leaderboardSessionActiveRef.current = true;
      setLeaderboardSessionActive(true);
      setCreatingAnotherAccount(false);
      playerProfileRef.current = nextProfile;
      setPlayerProfile(nextProfile);
      saveLocalPlayerProfile(nextProfile);
      setNicknameDraft('');
      setPasswordDraft('');
      setShowPassword(false);
      if (res.entries && res.entries.length > 0) {
        setLeaderboardEntries(res.entries);
      } else {
        setLeaderboardEntries((prev) => upsertLocalLeaderboardEntry(prev, nextProfile));
      }
      setAuthStatusMsg({
        text: authMode === 'register' ? t.accountCreatedBadge : t.accountLoggedInBadge,
        tone: 'ok',
      });
    } finally {
      setAuthBusy(false);
    }
  }, [
    authMode,
    flushPlaytimeSync,
    mapAuthErrorToMessage,
    nicknameDraft,
    passwordDraft,
    t.accountCreatedBadge,
    t.accountLoggedInBadge,
    t.errInvalidNick,
    t.errInvalidPassword,
  ]);

  const handleLogoutPasswordAccount = useCallback(async () => {
    soundFx.playUiClick('back');
    setAuthBusy(true);
    setAuthStatusMsg(null);
    setDeleteConfirmOpen(false);
    try {
      if (leaderboardSessionActiveRef.current && pendingPlaySyncSecRef.current > 0) {
        await flushPlaytimeSync();
      }
      await logoutPasswordAccount();
      const emptyProf = loadEmptyPlayerProfile();
      pendingPlaySyncSecRef.current = 0;
      leaderboardSessionActiveRef.current = false;
      setLeaderboardSessionActive(false);
      setCreatingAnotherAccount(false);
      playerProfileRef.current = emptyProf;
      setPlayerProfile(emptyProf);
      saveLocalPlayerProfile(emptyProf);
      setNicknameDraft('');
      setPasswordDraft('');
      setAuthMode('login');
    } finally {
      setAuthBusy(false);
    }
  }, [flushPlaytimeSync]);

  const handleDeletePasswordAccount = useCallback(async () => {
    if (!leaderboardSessionActiveRef.current) return;
    soundFx.playUiClick('back');
    setAuthBusy(true);
    setAuthStatusMsg(null);
    try {
      const res = await deleteAuthenticatedAccount();
      if (!res.ok) {
        setAuthStatusMsg({ text: t.errAuthGeneric, tone: 'warn' });
        return;
      }
      const emptyProf = loadEmptyPlayerProfile();
      pendingPlaySyncSecRef.current = 0;
      leaderboardSessionActiveRef.current = false;
      setLeaderboardSessionActive(false);
      setCreatingAnotherAccount(false);
      setDeleteConfirmOpen(false);
      playerProfileRef.current = emptyProf;
      setPlayerProfile(emptyProf);
      saveLocalPlayerProfile(emptyProf);
      setNicknameDraft('');
      setPasswordDraft('');
      setAuthMode('register');
      if (res.entries) {
        setLeaderboardEntries(res.entries);
      }
      setAuthStatusMsg({ text: t.accountDeletedBadge, tone: 'ok' });
    } finally {
      setAuthBusy(false);
    }
  }, [t.accountDeletedBadge, t.errAuthGeneric]);

  const handleRandomNickname = useCallback(() => {
    soundFx.playUiClick('tap');
    const randomNick = generateRandomNickname(lang);
    setNicknameDraft(randomNick);
    setAuthStatusMsg(null);
  }, [lang]);

  // Restore active password session (via HttpOnly session cookie) on startup
  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const sessionRes = await fetchSessionLeaderboardProfile();
      if (cancelled) return;
      if (sessionRes.authenticated && sessionRes.entry) {
        const nextProfile: LocalPlayerProfile = {
          playerId: sessionRes.entry.playerId,
          nickname: sessionRes.entry.nickname,
          totalSeconds: sessionRes.entry.totalSeconds,
        };
        leaderboardSessionActiveRef.current = true;
        setLeaderboardSessionActive(true);
        playerProfileRef.current = nextProfile;
        setPlayerProfile(nextProfile);
        saveLocalPlayerProfile(nextProfile);
      } else if (sessionRes.reachable) {
        const emptyProf = loadEmptyPlayerProfile();
        leaderboardSessionActiveRef.current = false;
        setLeaderboardSessionActive(false);
        playerProfileRef.current = emptyProf;
        setPlayerProfile(emptyProf);
        saveLocalPlayerProfile(emptyProf);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  // Load global leaderboard on menu title and Leaders screen
  useEffect(() => {
    if (gameScreen !== 'menu' || (menuStep !== 'title' && menuStep !== 'leaders')) return;
    void refreshLeaderboard();
  }, [gameScreen, menuStep, refreshLeaderboard]);

  // Track real active time played in game and sync periodically for authenticated password accounts
  useEffect(() => {
    if (gameScreen !== 'playing') return;
    const id = window.setInterval(() => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
      if (!leaderboardSessionActiveRef.current || !playerProfileRef.current.nickname) return;

      const nextProfile: LocalPlayerProfile = {
        ...playerProfileRef.current,
        totalSeconds: playerProfileRef.current.totalSeconds + 1,
      };
      playerProfileRef.current = nextProfile;
      setPlayerProfile(nextProfile);
      saveLocalPlayerProfile(nextProfile);
      pendingPlaySyncSecRef.current += 1;

      if (pendingPlaySyncSecRef.current >= 20) {
        void flushPlaytimeSync();
      }
    }, 1000);

    const handlePageFlush = () => {
      if (
        (typeof document === 'undefined' || document.visibilityState === 'hidden') &&
        pendingPlaySyncSecRef.current > 0 &&
        leaderboardSessionActiveRef.current
      ) {
        void flushPlaytimeSync();
      }
    };
    window.addEventListener('pagehide', handlePageFlush);
    document.addEventListener('visibilitychange', handlePageFlush);

    return () => {
      window.clearInterval(id);
      window.removeEventListener('pagehide', handlePageFlush);
      document.removeEventListener('visibilitychange', handlePageFlush);
      if (pendingPlaySyncSecRef.current > 0 && leaderboardSessionActiveRef.current) {
        void flushPlaytimeSync();
      }
    };
  }, [flushPlaytimeSync, gameScreen]);

  // AI Mode Economy (+$/sec per surviving building) & Autonomous AI Director (starts from zero)
  useEffect(() => {
    if (gameScreen !== 'playing' || gameMode !== 'ai' || mapLoadingActive) return;
    const tickMs = 500;
    const id = window.setInterval(() => {
      if (timeScaleRef.current <= 0) return;
      const now = Date.now();
      const simDt = (tickMs / 1000) * timeScaleRef.current;
      const currentDay = Math.floor(Math.max(0, simTimeMinutesRef.current) / 1440) + 1;

      const currentPlayerBuildings = buildingsRef.current.filter((b) => !b.isAi && b.hp > 0);
      const currentAiBuildings = buildingsRef.current.filter((b) => Boolean(b.isAi) && b.hp > 0);
      const tickGrid = powerGridRef.current;

      // Passive income: level-scaled building income * electricity supply ratio + small $3/s base trickle when 0 buildings
      const playerIncomePerSec =
        currentPlayerBuildings.reduce((sum, b) => {
          const baseInc = getBuildingLevelStats(b.buildingId, b.level ?? 1).incomePerSec;
          const pRatio = tickGrid.buildingPowerById[b.id] ?? 1;
          return sum + baseInc * pRatio;
        }, 0) + (currentPlayerBuildings.length === 0 ? 3 : 0);
      const aiIncomePerSecVal =
        currentAiBuildings.reduce((sum, b) => {
          const baseInc = getBuildingLevelStats(b.buildingId, b.level ?? 1).incomePerSec;
          const pRatio = tickGrid.buildingPowerById[b.id] ?? 1;
          return sum + baseInc * pRatio;
        }, 0) + (currentAiBuildings.length === 0 ? 3 : 0);

      setMoney((prev) => prev + playerIncomePerSec * simDt);
      aiMoneyRef.current += aiIncomePerSecVal * simDt;
      setAiSurvivedSec((prev) => prev + simDt);

      // Remove depleted AI launchers ~7s after their final launch
      setLaunchers((prev) => {
        const hasExpired = prev.some(
          (l) => l.isAi && l.ammo <= 0 && l.lastLaunchAt > 0 && now - l.lastLaunchAt >= 7000,
        );
        if (!hasExpired) return prev;
        return prev.filter(
          (l) => !(l.isAi && l.ammo <= 0 && l.lastLaunchAt > 0 && now - l.lastLaunchAt >= 7000),
        );
      });

      // Reset daily AI build counter when a new game day starts
      if (aiDailyBuiltRef.current.day !== currentDay) {
        aiDailyBuiltRef.current = { day: currentDay, count: 0 };
      }
      const aiDailyRemaining = Math.max(0, MAX_DAILY_BUILDINGS - aiDailyBuiltRef.current.count);

      // Autonomous AI Builder: buildings (daily capped), Russian-only PVO (unlimited), RU airfields (unlimited)
      aiDirectorCooldownRef.current -= simDt;
      if (aiDirectorCooldownRef.current <= 0) {
        aiDirectorCooldownRef.current = 2.0 + Math.random() * 1.4;
        const aiPvo = airDefensesRef.current.filter((p) => Boolean(p.isAi) && p.hp > 0);
        const aiAfs = airfieldsRef.current.filter((a) => Boolean(a.isAi));
        const hasActiveAiRadar = aiPvo.some((p) => AIR_DEFENSE_BY_ID[p.airDefenseId].isRadar);
        let builtSomething = false;

        // 0. Critical priority: if AI has no active Radar, buy/rebuild 'ru-radar' FIRST before anything else
        if (!hasActiveAiRadar && currentAiBuildings.length > 0) {
          const rCand = pickAiRussianPvoCandidate(
            currentAiBuildings,
            aiPvo.map((p) => ({
              airDefenseId: p.airDefenseId,
              lat: p.lat,
              lng: p.lng,
              isRadar: Boolean(AIR_DEFENSE_BY_ID[p.airDefenseId].isRadar),
            })),
            aiAfs,
            aiMoneyRef.current,
          );
          if (rCand) {
            aiMoneyRef.current = Math.max(0, aiMoneyRef.current - rCand.cost);
            const pSpec = AIR_DEFENSE_BY_ID[rCand.airDefenseId];
            setAirDefenses((prev) => [
              ...prev,
              {
                id: `ai_pvo_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
                airDefenseId: rCand.airDefenseId,
                lat: rCand.lat,
                lng: rCand.lng,
                ammo: pSpec.maxAmmo,
                maxAmmo: pSpec.maxAmmo,
                hp: pSpec.maxHp,
                maxHp: pSpec.maxHp,
                headingDeg: 225,
                isAi: true,
                isRevealed: false,
              },
            ]);
            builtSomething = true;
          }
        }

        // 1. Expand economy with RU buildings up to daily limit (hold off if Radar is missing and funds are needed)
        if (
          !builtSomething &&
          (hasActiveAiRadar || currentAiBuildings.length === 0) &&
          aiDailyRemaining > 0 &&
          (currentAiBuildings.length < 2 ||
            (currentAiBuildings.length < 6 && Math.random() < 0.58) ||
            Math.random() < 0.32)
        ) {
          const bCand = pickAiBuildingCandidate(currentAiBuildings, aiMoneyRef.current, aiDailyRemaining);
          if (bCand) {
            aiMoneyRef.current = Math.max(0, aiMoneyRef.current - bCand.cost);
            aiDailyBuiltRef.current = {
              day: currentDay,
              count: aiDailyBuiltRef.current.count + 1,
            };
            aiHadEnemyBuildingsRef.current = true;
            const bSpec = BUILDING_BY_ID[bCand.buildingId];
            setBuildings((prev) => [
              ...prev,
              {
                id: `ai_bldg_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
                buildingId: bCand.buildingId,
                lat: bCand.lat,
                lng: bCand.lng,
                hp: bSpec.maxHp,
                maxHp: bSpec.maxHp,
                level: 1,
                isAi: true,
                isRevealed: false,
              },
            ]);
            builtSomething = true;
          }
        }

        // 1.5. AI can repair damaged RU buildings or upgrade existing RU buildings (up to Lv.3)
        if (!builtSomething && hasActiveAiRadar) {
          const damagedAiBldg = currentAiBuildings.find((b) => b.hp < b.maxHp * 0.72);
          if (damagedAiBldg) {
            const repCost = getBuildingRepairCost(
              damagedAiBldg.buildingId,
              damagedAiBldg.level ?? 1,
              damagedAiBldg.hp,
              damagedAiBldg.maxHp,
            );
            if (aiMoneyRef.current >= repCost + 180) {
              aiMoneyRef.current = Math.max(0, aiMoneyRef.current - repCost);
              setBuildings((prev) =>
                prev.map((b) => (b.id === damagedAiBldg.id ? { ...b, hp: b.maxHp } : b)),
              );
              builtSomething = true;
            }
          }
        }
        if (!builtSomething && hasActiveAiRadar && currentAiBuildings.length >= 3 && Math.random() < 0.25) {
          const upgradable = currentAiBuildings.find((b) => {
            const lvl = b.level ?? 1;
            const upCost = getBuildingUpgradeCost(b.buildingId, lvl);
            return lvl < MAX_BUILDING_LEVEL && upCost !== null && aiMoneyRef.current >= upCost + 240;
          });
          if (upgradable) {
            const curLvl = upgradable.level ?? 1;
            const upCost = getBuildingUpgradeCost(upgradable.buildingId, curLvl)!;
            const nextLvl = (curLvl + 1) as BuildingLevel;
            const nextStats = getBuildingLevelStats(upgradable.buildingId, nextLvl);
            aiMoneyRef.current = Math.max(0, aiMoneyRef.current - upCost);
            setBuildings((prev) =>
              prev.map((b) => {
                if (b.id !== upgradable.id) return b;
                const hpGain = Math.max(0, nextStats.maxHp - b.maxHp);
                return {
                  ...b,
                  level: nextLvl,
                  maxHp: nextStats.maxHp,
                  hp: Math.min(nextStats.maxHp, b.hp + hpGain),
                };
              }),
            );
            builtSomething = true;
          }
        }

        // 2. Place Russian-only PVO (unlimited, paid) to defend RU assets & ambush cleared corridors (only inside Radar coverage)
        if (!builtSomething && (aiPvo.length < currentAiBuildings.length + aiAfs.length + 3 || Math.random() < 0.42)) {
          const destroyedBreachSpots = airDefensesRef.current
            .filter(
              (p) =>
                Boolean(p.isAi) &&
                !p.isDecoy &&
                p.hp <= 0 &&
                !AIR_DEFENSE_BY_ID[p.airDefenseId].isRadar,
            )
            .map((p) => ({
              lat: p.lat,
              lng: p.lng,
              reconConfirmed: Boolean(p.reconDestroyedConfirmed),
            }));
          const pCand = pickAiRussianPvoCandidate(
            currentAiBuildings,
            aiPvo.map((p) => ({
              airDefenseId: p.airDefenseId,
              lat: p.lat,
              lng: p.lng,
              isRadar: Boolean(AIR_DEFENSE_BY_ID[p.airDefenseId].isRadar),
            })),
            aiAfs,
            aiMoneyRef.current,
            destroyedBreachSpots,
          );
          if (pCand) {
            aiMoneyRef.current = Math.max(0, aiMoneyRef.current - pCand.cost);
            const pSpec = AIR_DEFENSE_BY_ID[pCand.airDefenseId];
            setAirDefenses((prev) => [
              ...prev,
              {
                id: `ai_pvo_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
                airDefenseId: pCand.airDefenseId,
                lat: pCand.lat,
                lng: pCand.lng,
                ammo: pSpec.maxAmmo,
                maxAmmo: pSpec.maxAmmo,
                hp: pSpec.maxHp,
                maxHp: pSpec.maxHp,
                headingDeg: 225,
                isAi: true,
                isRevealed: false,
              },
            ]);
            builtSomething = true;
          }
        }

        // 3. Purchase RU Airfield once economy is established
        if (
          !builtSomething &&
          ((aiAfs.length === 0 && currentAiBuildings.length >= 2) ||
            (aiAfs.length < 2 && currentAiBuildings.length >= 5 && Math.random() < 0.3))
        ) {
          const afCand = pickAiAirfieldCandidate(
            aiAfs.map((a) => a.presetId ?? ''),
            aiMoneyRef.current,
          );
          if (afCand) {
            aiMoneyRef.current = Math.max(0, aiMoneyRef.current - afCand.cost);
            const acSpec = RUSSIAN_AIRCRAFT_BY_ID[afCand.defaultAircraftId];
            setAirfields((prev) => [
              ...prev,
              {
                id: `ai_af_${afCand.presetId}_${Date.now().toString(36)}`,
                name: afCand.name,
                presetId: afCand.presetId,
                faction: 'RU',
                lat: afCand.lat,
                lng: afCand.lng,
                selectedAircraftId: afCand.defaultAircraftId,
                availableAircraftIds: afCand.availableAircraftIds,
                salvoCount: Math.min(2, acSpec.missileCount),
                isAi: true,
                isRevealed: false,
              },
            ]);
          }
        }
      }

      // 4. Periodically deploy cheap inflatable PVO decoys to bait strikes
      aiDecoyCooldownRef.current -= simDt;
      if (aiDecoyCooldownRef.current <= 0) {
        aiDecoyCooldownRef.current = 15 + Math.random() * 9;
        const existingAiPvos = airDefensesRef.current.filter((p) => Boolean(p.isAi));
        const activeDecoys = existingAiPvos.filter(
          (p) => p.isDecoy && !p.decoyPopped && p.hp > 0,
        );
        const aiAfsNow = airfieldsRef.current.filter((a) => Boolean(a.isAi));
        if (activeDecoys.length < 3 && (currentAiBuildings.length > 0 || aiAfsNow.length > 0)) {
          const decoyCand = pickAiDecoyPvoCandidate(
            currentAiBuildings,
            aiAfsNow,
            existingAiPvos,
            aiMoneyRef.current,
          );
          if (decoyCand) {
            aiMoneyRef.current = Math.max(0, aiMoneyRef.current - decoyCand.cost);
            setAirDefenses((prev) => [
              ...prev,
              {
                id: `ai_decoy_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
                airDefenseId: decoyCand.airDefenseId,
                lat: decoyCand.lat,
                lng: decoyCand.lng,
                ammo: 0,
                maxAmmo: 0,
                hp: 1,
                maxHp: 1,
                headingDeg: Math.round(Math.random() * 359),
                isAi: true,
                isRevealed: false,
                isDecoy: true,
                decoyPopped: false,
              },
            ]);
          }
        }
      }

      // 5. Periodically relocate surviving non-decoy AI PVOs & unfired ground launchers (leave stale ghost at lastSeenLat/Lng)
      aiRelocateCooldownRef.current -= simDt;
      if (aiRelocateCooldownRef.current <= 0) {
        aiRelocateCooldownRef.current = 20 + Math.random() * 10;
        const activeAiRadars = airDefensesRef.current
          .filter((r) => r.isAi && r.hp > 0 && AIR_DEFENSE_BY_ID[r.airDefenseId].isRadar)
          .map((r) => ({
            lat: r.lat,
            lng: r.lng,
            rangeKm: AIR_DEFENSE_BY_ID[r.airDefenseId].rangeKm,
          }));
        const relocPvos = airDefensesRef.current.filter(
          (p) =>
            p.isAi &&
            p.hp > 0 &&
            !p.isDecoy &&
            !AIR_DEFENSE_BY_ID[p.airDefenseId].isRadar &&
            (p.airDefenseId !== 'ru-mg-pickup' || Boolean(p.intelStale)),
        );
        if (relocPvos.length > 0) {
          const staleOrRevealedPvos = relocPvos.filter((p) => Boolean(p.isRevealed));
          const candidatePool =
            staleOrRevealedPvos.length > 0 && Math.random() < 0.72
              ? staleOrRevealedPvos
              : relocPvos;
          const pickPvo = candidatePool[Math.floor(Math.random() * candidatePool.length)];
          const isForwardType =
            pickPvo.airDefenseId === 'tunguska' || pickPvo.airDefenseId === 'ru-mg-pickup';
          const nextPos = pickRelocatedCoordsRu(pickPvo.lat, pickPvo.lng, {
            minFrontKm: isForwardType ? AI_FORWARD_BELT_MIN_KM : AI_MID_REAR_MIN_KM,
            radarAnchors: activeAiRadars,
            ...(pickPvo.isRevealed
              ? {
                  evadeAnchor: {
                    lat: pickPvo.lastSeenLat ?? pickPvo.lat,
                    lng: pickPvo.lastSeenLng ?? pickPvo.lng,
                    evadeRadiusKm: Math.round(AIR_DEFENSE_BY_ID[pickPvo.airDefenseId].rangeKm * 1.35),
                  },
                }
              : {}),
          });
          if (nextPos) {
            setAirDefenses((prev) =>
              prev.map((p) =>
                p.id === pickPvo.id
                  ? {
                      ...p,
                      lat: nextPos.lat,
                      lng: nextPos.lng,
                      ...(p.isRevealed && p.lastSeenLat === undefined
                        ? { lastSeenLat: p.lat, lastSeenLng: p.lng }
                        : {}),
                    }
                  : p,
              ),
            );
          }
        }
        const relocLaunchers = launchersRef.current.filter(
          (l) => l.isAi && !l.isNavalShip && l.ammo > 0,
        );
        if (relocLaunchers.length > 0) {
          const pickL = relocLaunchers[Math.floor(Math.random() * relocLaunchers.length)];
          const nextPos = pickRelocatedCoordsRu(pickL.lat, pickL.lng, {
            minFrontKm: AI_MID_REAR_MIN_KM,
          });
          if (nextPos) {
            setLaunchers((prev) =>
              prev.map((l) =>
                l.id === pickL.id ? { ...l, lat: nextPos.lat, lng: nextPos.lng } : l,
              ),
            );
          }
        }
      }

      // Autonomous AI Drone-Interceptor Scramble (planes & helicopters shoot down player drones only)
      aiInterceptorCooldownRef.current -= simDt;
      if (aiInterceptorCooldownRef.current <= 0) {
        const aiAfs = airfieldsRef.current.filter((a) => Boolean(a.isAi));
        const incomingDrones = statsRef.current.activePlayerDrones ?? [];
        const activeCaps = statsRef.current.activeAiInterceptors ?? 0;
        if (aiAfs.length > 0 && incomingDrones.length > 0 && activeCaps < 2) {
          const capPlan = planAiInterceptorSortie(aiAfs, incomingDrones, aiMoneyRef.current);
          if (capPlan) {
            aiMoneyRef.current = Math.max(0, aiMoneyRef.current - capPlan.cost);
            aiInterceptorCooldownRef.current = 7.5;
            setPendingAiSorties((prev) => [...prev, capPlan.sortie]);
            setAiWaveSignal((n) => n + 1);
          } else {
            aiInterceptorCooldownRef.current = 2.5;
          }
        } else {
          aiInterceptorCooldownRef.current = 2.5;
        }
      }

      // Autonomous AI Orlan-10 Reconnaissance UAV Sorties (discovers player objects in AI mode)
      aiReconCooldownRef.current -= simDt;
      if (aiReconCooldownRef.current <= 0) {
        const activeAiReconLauncher = launchersRef.current.some(
          (l) => Boolean(l.isAi) && l.munitionId === 'orlan-recon',
        );
        const playerAssetsForRecon = [
          ...currentPlayerBuildings.map((b) => ({
            lat: b.lat,
            lng: b.lng,
            isRevealedToAi: Boolean(b.isRevealedToAi),
          })),
          ...airDefensesRef.current
            .filter((p) => !p.isAi && p.hp > 0)
            .map((p) => ({
              lat: p.lat,
              lng: p.lng,
              isRevealedToAi: Boolean(p.isRevealedToAi),
            })),
          ...airfieldsRef.current
            .filter((a) => !a.isAi)
            .map((a) => ({
              lat: a.lat,
              lng: a.lng,
              isRevealedToAi: Boolean(a.isRevealedToAi),
            })),
          ...launchersRef.current
            .filter((l) => !l.isAi)
            .map((l) => ({
              lat: l.lat,
              lng: l.lng,
              isRevealedToAi: Boolean(l.isRevealedToAi),
            })),
        ];
        const hasUnrevealedAssets = playerAssetsForRecon.some((a) => !a.isRevealedToAi);
        const shouldSendRecon =
          !activeAiReconLauncher &&
          (currentAiBuildings.length >= 1 || aiMoneyRef.current >= 260) &&
          (hasUnrevealedAssets || (currentAiBuildings.length >= 2 && aiMoneyRef.current >= 220));
        if (shouldSendRecon) {
          const reconPlan = pickAiReconSortie(
            aiMoneyRef.current,
            playerAssetsForRecon,
            aiWaveNumberRef.current + 1,
          );
          if (reconPlan) {
            aiMoneyRef.current = Math.max(0, aiMoneyRef.current - reconPlan.cost);
            aiReconCooldownRef.current = 24 + Math.random() * 10;
            const rl = reconPlan.launcher;
            setLaunchers((prev) => [
              ...prev,
              {
                id: rl.id,
                munitionId: rl.munitionId,
                lat: rl.lat,
                lng: rl.lng,
                ammo: rl.ammo,
                maxAmmo: rl.ammo,
                lastLaunchAt: 0,
                headingDeg: rl.headingDeg,
                isAi: true,
                factionOverride: 'RU',
                isRevealed: false,
              },
            ]);
            setPendingAiWaveOrders((prev) => [...prev, ...reconPlan.orders]);
            setAiWaveSignal((n) => n + 1);
          } else {
            aiReconCooldownRef.current = 4.5;
          }
        } else {
          aiReconCooldownRef.current = activeAiReconLauncher ? 12.0 : 5.0;
        }
      }

      // Autonomous AI Immediate Strike Purchases & Launches
      aiWaveCountdownRef.current -= simDt;
      if (aiWaveCountdownRef.current <= 0) {
        const playerPvoSummary = airDefensesRef.current
          .filter((p) => !p.isAi && p.hp > 0)
          .map((p) => ({
            id: p.id,
            airDefenseId: p.airDefenseId,
            lat: p.lat,
            lng: p.lng,
            hp: p.hp,
            ammo: p.ammo,
            isRadar: Boolean(AIR_DEFENSE_BY_ID[p.airDefenseId].isRadar),
            isRevealedToAi: Boolean(p.isRevealedToAi),
          }));

        // Allow AI to build a couple buildings first before spending on first strike, unless it already has surplus funds
        const aiAfsForStrike = airfieldsRef.current.filter((a) => Boolean(a.isAi));
        const canStrikeNow = currentAiBuildings.length >= 1 || aiMoneyRef.current >= 420;
        const strikePlan = canStrikeNow
          ? pickAiImmediateStrike(
              aiMoneyRef.current,
              currentPlayerBuildings,
              playerPvoSummary,
              currentAiBuildings.length,
              aiWaveNumberRef.current + 1,
              aiAfsForStrike,
            )
          : null;

        if (strikePlan) {
          aiMoneyRef.current = Math.max(0, aiMoneyRef.current - strikePlan.cost);
          const nextWave = aiWaveNumberRef.current + 1;
          aiWaveNumberRef.current = nextWave;
          setAiWaveNumber(nextWave);
          const nextCd = Math.max(8, 13 - Math.min(5, Math.floor(currentAiBuildings.length * 0.7))) + Math.random() * 4;
          aiWaveCountdownRef.current = nextCd;
          setAiWaveCountdownSec(nextCd);

          if (strikePlan.sortie) {
            setPendingAiSorties((prev) => [...prev, strikePlan.sortie!]);
          } else if (strikePlan.launcher) {
            const wl = strikePlan.launcher;
            setLaunchers((prev) => [
              ...prev,
              {
                id: wl.id,
                munitionId: wl.munitionId,
                lat: wl.lat,
                lng: wl.lng,
                ammo: wl.ammo,
                maxAmmo: wl.ammo,
                lastLaunchAt: 0,
                headingDeg: wl.headingDeg,
                isAi: true,
                factionOverride: 'RU',
                isNavalShip: wl.isNavalShip,
                isRevealed: false,
              },
            ]);
            setPendingAiWaveOrders((prev) => [...prev, ...strikePlan.orders]);
          }
          setAiWaveSignal((n) => n + 1);
        } else {
          const retryCd = 4;
          aiWaveCountdownRef.current = retryCd;
          setAiWaveCountdownSec(retryCd);
        }
      } else {
        setAiWaveCountdownSec(Math.max(0, aiWaveCountdownRef.current));
      }
    }, tickMs);
    return () => window.clearInterval(id);
  }, [gameScreen, gameMode, mapLoadingActive, showWarning]);

  // Track AI mode Defeat / Victory when all friendly or all enemy buildings are destroyed
  useEffect(() => {
    if (gameScreen !== 'playing' || gameMode !== 'ai') return;
    const alivePlayer = buildings.filter((b) => !b.isAi && b.hp > 0).length;
    const aliveEnemy = buildings.filter((b) => Boolean(b.isAi) && b.hp > 0).length;
    if (alivePlayer > 0) {
      aiHadPlayerBuildingsRef.current = true;
    }
    if (aliveEnemy > 0) {
      aiHadEnemyBuildingsRef.current = true;
    }
    if (aiHadPlayerBuildingsRef.current && alivePlayer === 0) {
      setPendingPlacement(null);
      setSelectedFlight(null);
      setIsPlottingFlightRoute(false);
      setFlightRouteWaypoints([]);
      setAiOutcome('defeat');
      setGameScreen('gameover');
    } else if (aiHadEnemyBuildingsRef.current && aliveEnemy === 0) {
      setPendingPlacement(null);
      setSelectedFlight(null);
      setIsPlottingFlightRoute(false);
      setFlightRouteWaypoints([]);
      setAiOutcome('victory');
      setGameScreen('gameover');
    }
  }, [gameScreen, gameMode, buildings]);

  const handleStartGame = (mode: GameMode) => {
    aiHadPlayerBuildingsRef.current = false;
    aiHadEnemyBuildingsRef.current = false;
    setAiOutcome('defeat');
    lastSavedFingerprintRef.current = null;
    setSandboxExitPromptOpen(false);
    setLaunchers([]);
    setAirDefenses([]);
    setBuildings([]);
    setAirfields([]);
    setPendingPlacement(null);
    setSelectedLauncherIds([]);
    setIsMobileMultiSelect(false);
    setAiEvadePvo(mode === 'ai');
    setSelectedPvoId(null);
    setSelectedAirfieldId(null);
    setSelectedFlight(null);
    setMobileSteerDir(0);
    setFollowCamActive(false);
    setFlightAltitudeCommand(null);
    setIsPlottingFlightRoute(false);
    setFlightRouteWaypoints([]);
    setAirfieldLaunchPoint(null);
    setAirfieldMissileWaypoints([]);
    setAirfieldModalTab(null);
    setFerryOrder(null);
    setInTransitFerries([]);
    setSu57DropPoint(null);
    setIsPlottingRoute(false);
    setRouteWaypoints([]);
    setRouteLaunchCount(1);
    setEventLog([]);
    setJournalFilter('all');
    setTelegramOpen(false);
    setSelectedTelegramOblast(null);
    setTelegramSearch('');
    setTelegramPosts([]);
    setTelegramUnreadByOblast({});
    setPendingAiWaveOrders([]);
    setPendingAiSorties([]);
    setStats(EMPTY_STATS);
    syncSimTimeMinutes(INITIAL_SIM_MINUTES);
    setTimeScale(1);
    setSearchPin(null);
    setClearSignal((n) => n + 1);

    setGameMode(mode);
    beginMapLoading(mode, () => setGameScreen('playing'));

    if (mode === 'ai') {
      // Zero-start economy: both sides start with 0 objects, 0 airfields, 0 PVO, and AI_STARTING_MONEY ($850)
      setMoney(AI_STARTING_MONEY);
      aiMoneyRef.current = AI_STARTING_MONEY;
      setDailyBuilt({ day: 1, count: 0 });
      dailyBuiltRef.current = { day: 1, count: 0 };
      aiDailyBuiltRef.current = { day: 1, count: 0 };
      aiDirectorCooldownRef.current = 1.4;
      aiDecoyCooldownRef.current = 8.0;
      aiRelocateCooldownRef.current = 12.0;
      aiInterceptorCooldownRef.current = 4.0;
      aiReconCooldownRef.current = 8.0;
      aiWaveNumberRef.current = 0;
      setAiWaveNumber(0);
      aiWaveCountdownRef.current = 12;
      setAiWaveCountdownSec(12);
      setAiSurvivedSec(0);
      setCatalogFilter('infra');
      setSidebarOpen(true);
      setShowRaions(true);
      setShowFrontline(true);
      setFocusCoords({ lat: 48.9, lng: 31.4, zoom: 6 });
    } else if (mode === 'frontline') {
      setFrontlinePaused(false);
      setFrontlineSpeed(1);
      setFrontlineMobileTool('draw');
      setFrontlineBanner(null);
      setFrontlineResetSignal((n) => n + 1);
      frontlineCommandManager.clear();
      setSidebarOpen(false);
      setShowRaions(false);
      setShowLabels(true);
      setFocusCoords({ lat: 48.35, lng: 35.8, zoom: 6 });
    } else {
      setDailyBuilt({ day: 1, count: 0 });
      dailyBuiltRef.current = { day: 1, count: 0 };
      setCatalogFilter('all');
      setSidebarOpen(true);
      setFocusCoords({ lat: 49.4, lng: 34.8, zoom: 5 });
    }
    soundFx.playUiClick('confirm');
  };

  const handleReturnToMenu = () => {
    clearMapLoadingTimers();
    mapLoadingSessionRef.current += 1;
    setMapLoadingActive(false);
    setMapLoadingFadeOut(false);
    aiHadPlayerBuildingsRef.current = false;
    aiHadEnemyBuildingsRef.current = false;
    setAiOutcome('defeat');
    lastSavedFingerprintRef.current = null;
    setSandboxExitPromptOpen(false);
    setLaunchers([]);
    setAirfields([]);
    setAirDefenses([]);
    setBuildings([]);
    setDailyBuilt({ day: 1, count: 0 });
    dailyBuiltRef.current = { day: 1, count: 0 };
    aiDailyBuiltRef.current = { day: 1, count: 0 };
    aiMoneyRef.current = AI_STARTING_MONEY;
    aiDecoyCooldownRef.current = 8.0;
    aiRelocateCooldownRef.current = 12.0;
    aiReconCooldownRef.current = 8.0;
    setPendingPlacement(null);
    setSelectedLauncherIds([]);
    setIsMobileMultiSelect(false);
    setAiEvadePvo(false);
    setSelectedPvoId(null);
    setSelectedAirfieldId(null);
    setSelectedFlight(null);
    setMobileSteerDir(0);
    setFollowCamActive(false);
    setFlightAltitudeCommand(null);
    setIsPlottingFlightRoute(false);
    setFlightRouteWaypoints([]);
    setAirfieldLaunchPoint(null);
    setAirfieldMissileWaypoints([]);
    setAirfieldModalTab(null);
    setFerryOrder(null);
    setInTransitFerries([]);
    setSu57DropPoint(null);
    setIsPlottingRoute(false);
    setRouteWaypoints([]);
    setRouteLaunchCount(1);
    setPendingAiWaveOrders([]);
    setPendingAiSorties([]);
    setEventLog([]);
    setJournalFilter('all');
    setTelegramOpen(false);
    setSelectedTelegramOblast(null);
    setTelegramSearch('');
    setTelegramPosts([]);
    setTelegramUnreadByOblast({});
    setStats(EMPTY_STATS);
    setFrontlinePaused(false);
    setFrontlineBanner(null);
    syncSimTimeMinutes(INITIAL_SIM_MINUTES);
    setTimeScale(1);
    setClearSignal((n) => n + 1);
    setMenuStep('title');
    setGameScreen('menu');
  };

  const handleSaveCurrentSandbox = (options?: { silent?: boolean }): boolean => {
    const cleanLaunchers = launchers.filter((l) => !l.isAi);
    const cleanAirfields = airfields.filter((a) => !a.isAi);
    const cleanBuildings = buildings.filter((b) => !b.isAi);
    const totalUnits = countSandboxUnits({
      launchers: cleanLaunchers,
      airfields: cleanAirfields,
      airDefenses,
      buildings: cleanBuildings,
    });
    if (totalUnits === 0) {
      clearSandboxSave();
      setSavedSandbox(null);
      lastSavedFingerprintRef.current = null;
      if (!options?.silent) {
        showWarning(
          lang === 'uk'
            ? 'На мапі немає об’єктів для збереження'
            : lang === 'en'
              ? 'No objects on map to save'
              : 'На карте нет объектов для сохранения',
        );
      }
      return false;
    }

    const payload: SandboxSaveData = {
      version: 1,
      savedAt: Date.now(),
      simTimeMinutes: simTimeMinutesRef.current,
      buildingScale,
      mapStyle: 'arcgis-sat',
      showFrontline,
      showRaions,
      showLabels,
      launchers: cleanLaunchers,
      airfields: cleanAirfields,
      airDefenses,
      buildings: cleanBuildings,
      stats: {
        totalLaunches: stats.totalLaunches,
        explosions: stats.explosions,
        intercepts: stats.intercepts,
        misses: stats.misses,
        destroyedByStrikes: stats.destroyedByStrikes,
      },
      eventLog: eventLog.slice(0, 40),
    };
    const savedOk = saveSandboxState(payload);
    if (!savedOk) {
      if (!options?.silent) {
        showWarning(
          lang === 'uk'
            ? 'Не вдалося зберегти розстановку в пам’ять браузера'
            : lang === 'en'
              ? 'Failed to save layout to browser storage'
              : 'Не удалось сохранить расстановку в память браузера',
        );
      }
      return false;
    }
    setSavedSandbox(payload);
    lastSavedFingerprintRef.current = computeSandboxFingerprint({
      launchers: cleanLaunchers,
      airfields: cleanAirfields,
      airDefenses,
      buildings: cleanBuildings,
      buildingScale,
    });
    if (!options?.silent) {
      soundFx.playUiClick('confirm');
      showWarning(
        lang === 'uk'
          ? 'Розстановку пісочниці збережено'
          : lang === 'en'
            ? 'Sandbox layout saved'
            : 'Расстановка песочницы сохранена',
      );
    }
    return true;
  };

  const handleRequestReturnToMenu = () => {
    if (gameMode === 'sandbox' && gameScreen === 'playing') {
      const unitCount = countSandboxUnits({
        launchers,
        airfields,
        airDefenses,
        buildings,
      });
      const currentFp = computeSandboxFingerprint({
        launchers,
        airfields,
        airDefenses,
        buildings,
        buildingScale,
      });
      if (unitCount > 0 && currentFp !== lastSavedFingerprintRef.current) {
        setSandboxExitPromptOpen(true);
        return;
      }
    }
    handleReturnToMenu();
  };

  const handleResumeSavedSandbox = () => {
    const save = savedSandbox ?? loadSandboxState();
    if (!save) {
      handleStartGame('sandbox');
      return;
    }
    aiHadPlayerBuildingsRef.current = false;
    aiHadEnemyBuildingsRef.current = false;
    setAiOutcome('defeat');
    setSandboxExitPromptOpen(false);
    setPendingPlacement(null);
    setSelectedLauncherIds([]);
    setIsMobileMultiSelect(false);
    setAiEvadePvo(false);
    setSelectedPvoId(null);
    setSelectedAirfieldId(null);
    setSelectedFlight(null);
    setMobileSteerDir(0);
    setFollowCamActive(false);
    setFlightAltitudeCommand(null);
    setIsPlottingFlightRoute(false);
    setFlightRouteWaypoints([]);
    setAirfieldLaunchPoint(null);
    setAirfieldMissileWaypoints([]);
    setAirfieldModalTab(null);
    setSu57DropPoint(null);
    setIsPlottingRoute(false);
    setRouteWaypoints([]);
    setRouteLaunchCount(1);
    setJournalFilter('all');
    setTelegramOpen(false);
    setSelectedTelegramOblast(null);
    setTelegramSearch('');
    setTelegramPosts([]);
    setTelegramUnreadByOblast({});
    setPendingAiWaveOrders([]);
    setPendingAiSorties([]);
    setClearSignal((n) => n + 1);

    setGameMode('sandbox');
    setLaunchers(save.launchers);
    setAirfields(save.airfields);
    setAirDefenses(save.airDefenses);
    setBuildings(save.buildings);
    setBuildingScale(save.buildingScale);
    syncSimTimeMinutes(save.simTimeMinutes);
    setShowFrontline(save.showFrontline);
    setShowRaions(save.showRaions);
    setShowLabels(save.showLabels);
    setEventLog(save.eventLog);

    const restoredStats: MapStats = {
      ...EMPTY_STATS,
      ...save.stats,
    };
    setStats(restoredStats);
    setRestoreStatsTrigger((prev) => ({
      seq: (prev?.seq ?? 0) + 1,
      stats: restoredStats,
    }));
    lastSavedFingerprintRef.current = computeSandboxFingerprint({
      launchers: save.launchers,
      airfields: save.airfields,
      airDefenses: save.airDefenses,
      buildings: save.buildings,
      buildingScale: save.buildingScale,
    });

    const allUnits = [
      ...save.launchers,
      ...save.airfields,
      ...save.airDefenses,
      ...save.buildings,
    ];
    if (allUnits.length > 0) {
      const avgLat = allUnits.reduce((sum, u) => sum + u.lat, 0) / allUnits.length;
      const avgLng = allUnits.reduce((sum, u) => sum + u.lng, 0) / allUnits.length;
      setFocusCoords({ lat: avgLat, lng: avgLng, zoom: allUnits.length === 1 ? 7 : 6 });
    } else {
      setFocusCoords({ lat: 49.4, lng: 34.8, zoom: 5 });
    }

    setCatalogFilter('all');
    setSidebarOpen(true);
    beginMapLoading('sandbox', () => setGameScreen('playing'));
    soundFx.playUiClick('confirm');
  };

  const handleDeleteSavedSandbox = () => {
    clearSandboxSave();
    setSavedSandbox(null);
    lastSavedFingerprintRef.current = null;
    soundFx.playUiClick('back');
  };

  const handleCancelAirfieldSelection = useCallback(() => {
    setAirfieldModalTab(null);
    setAirfieldLaunchPoint(null);
    setAirfieldMissileWaypoints([]);
    setSelectedAirfieldId(null);
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (sandboxExitPromptOpen) {
          setSandboxExitPromptOpen(false);
        } else if (pendingPlacement) {
          setPendingPlacement(null);
        } else if (airfieldModalTab !== null) {
          handleCancelAirfieldSelection();
        } else if (isPlottingFlightRoute) {
          setIsPlottingFlightRoute(false);
          setFlightRouteWaypoints([]);
        } else if (selectedFlight) {
          setSelectedFlight(null);
        } else if (isPlottingRoute) {
          setIsPlottingRoute(false);
          setRouteWaypoints([]);
          setRouteLaunchCount(1);
        } else if (airfieldMissileWaypoints.length > 0) {
          setAirfieldMissileWaypoints([]);
        } else if (airfieldLaunchPoint) {
          setAirfieldLaunchPoint(null);
        } else if (selectedAirfieldId) {
          setSelectedAirfieldId(null);
        } else if (su57DropPoint) {
          setSu57DropPoint(null);
        } else if (selectedLauncherIds.length > 0) {
          setSelectedLauncherIds([]);
          setAiEvadePvo(false);
        } else if (selectedPvoId) {
          setSelectedPvoId(null);
        } else if (selectedTelegramOblast) {
          setSelectedTelegramOblast(null);
        } else if (telegramOpen) {
          setTelegramOpen(false);
        }
      } else if (
        e.key === 'Enter' &&
        selectedFlight &&
        isPlottingFlightRoute &&
        flightRouteWaypoints.length > 0
      ) {
        setApplyFlightRouteSignal((n) => n + 1);
      } else if (e.key === 'Enter' && isPlottingRoute && routeWaypoints.length > 0) {
        setLaunchRouteSignal((n) => n + 1);
      } else if (
        e.key === 'Enter' &&
        selectedAirfieldId &&
        airfieldLaunchPoint &&
        airfieldMissileWaypoints.length > 0
      ) {
        setLaunchAirfieldSignal((n) => n + 1);
      } else if (
        (e.ctrlKey || e.metaKey) &&
        !e.altKey &&
        gameScreen === 'playing' &&
        gameMode === 'frontline' &&
        !(e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement)
      ) {
        const lower = e.key.toLowerCase();
        if (lower === 'z' && !e.shiftKey) {
          e.preventDefault();
          handleFrontlineUndo();
          return;
        }
        if (lower === 'y' || (lower === 'z' && e.shiftKey)) {
          e.preventDefault();
          handleFrontlineRedo();
          return;
        }
      } else if (
        (e.key === 'm' || e.key === 'M') &&
        !(e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement)
      ) {
        toggleMute();
      } else if (
        (e.code === 'Space' || e.key === ' ') &&
        gameScreen === 'playing' &&
        !(
          e.target instanceof HTMLInputElement ||
          e.target instanceof HTMLTextAreaElement ||
          e.target instanceof HTMLSelectElement ||
          e.target instanceof HTMLButtonElement
        )
      ) {
        e.preventDefault();
        if (gameMode === 'frontline') {
          setFrontlinePaused((p) => !p);
        } else {
          togglePause();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    gameScreen,
    gameMode,
    sandboxExitPromptOpen,
    pendingPlacement,
    airfieldModalTab,
    isPlottingFlightRoute,
    flightRouteWaypoints.length,
    selectedFlight,
    isPlottingRoute,
    routeWaypoints.length,
    airfieldMissileWaypoints.length,
    airfieldLaunchPoint,
    selectedAirfieldId,
    su57DropPoint,
    selectedLauncherIds.length,
    selectedPvoId,
    selectedTelegramOblast,
    telegramOpen,
    toggleMute,
    togglePause,
    handleCancelAirfieldSelection,
    handleFrontlineUndo,
    handleFrontlineRedo,
  ]);

  const clearSelectionModes = () => {
    setSelectedLauncherIds([]);
    setIsMobileMultiSelect(false);
    setAiEvadePvo(false);
    setSelectedPvoId(null);
    setSelectedAirfieldId(null);
    setSelectedFlight(null);
    setMobileSteerDir(0);
    setIsPlottingFlightRoute(false);
    setFlightRouteWaypoints([]);
    setAirfieldLaunchPoint(null);
    setAirfieldMissileWaypoints([]);
    setAirfieldModalTab(null);
    setSu57DropPoint(null);
    setIsPlottingRoute(false);
    setRouteWaypoints([]);
    setRouteLaunchCount(1);
  };

  const handleSelectStrikeCatalog = (id: MunitionId) => {
    const spec = MUNITION_BY_ID[id];
    const isAlreadyPending = pendingPlacement?.kind === 'strike' && pendingPlacement.id === id;
    if (gameMode === 'ai') {
      if (spec.faction !== 'UA' || spec.airLaunchedOnly) {
        soundFx.playBlocked();
        return;
      }
      const strikeCost = spec.perLaunchCost ? 0 : spec.cost ?? 0;
      if (!isAlreadyPending && strikeCost > 0 && money < strikeCost) {
        soundFx.playBlocked();
        showWarning(
          lang === 'uk'
            ? `Недостатньо коштів: потрібно $${strikeCost} (доступно $${Math.floor(money)})`
            : lang === 'en'
              ? `Insufficient funds: need $${strikeCost} ($${Math.floor(money)} available)`
              : `Недостаточно средств: нужно $${strikeCost} (доступно $${Math.floor(money)})`,
        );
        return;
      }
    }
    clearSelectionModes();
    setPendingPlacement((prev) =>
      prev?.kind === 'strike' && prev.id === id ? null : { kind: 'strike', id },
    );
    soundFx.playSelectLauncher();
    if (window.innerWidth < 768) {
      setSidebarOpen(false);
    }
  };

  const handleSelectPvoCatalog = (id: AirDefenseId) => {
    const spec = AIR_DEFENSE_BY_ID[id];
    if (gameMode === 'ai' && spec.faction === 'RU') {
      soundFx.playBlocked();
      return;
    }
    const isAlreadyPending = pendingPlacement?.kind === 'pvo' && pendingPlacement.id === id;
    if (!isAlreadyPending && gameMode === 'ai' && money < spec.cost) {
      soundFx.playBlocked();
      showWarning(
        lang === 'uk'
          ? `Недостатньо коштів: потрібно $${spec.cost} (доступно $${Math.floor(money)})`
          : lang === 'en'
            ? `Insufficient funds: need $${spec.cost} ($${Math.floor(money)} available)`
            : `Недостаточно средств: нужно $${spec.cost} (доступно $${Math.floor(money)})`,
      );
      return;
    }
    clearSelectionModes();
    setPendingPlacement((prev) =>
      prev?.kind === 'pvo' && prev.id === id ? null : { kind: 'pvo', id },
    );
    soundFx.playSelectLauncher();
    if (window.innerWidth < 768) {
      setSidebarOpen(false);
    }
  };

  const handleSelectInfraCatalog = (id: BuildingId) => {
    const spec = BUILDING_BY_ID[id];
    const isAlreadyPending = pendingPlacement?.kind === 'infra' && pendingPlacement.id === id;
    if (!isAlreadyPending && gameMode === 'ai') {
      const currentDay = Math.floor(Math.max(0, simTimeMinutesRef.current) / 1440) + 1;
      const usedToday = dailyBuilt.day === currentDay ? dailyBuilt.count : 0;
      if (usedToday >= MAX_DAILY_BUILDINGS) {
        soundFx.playBlocked();
        showWarning(t.dailyLimitReached(MAX_DAILY_BUILDINGS));
        return;
      }
      if (money < spec.cost) {
        soundFx.playBlocked();
        showWarning(
          lang === 'uk'
            ? `Недостатньо коштів: потрібно $${spec.cost} (доступно $${Math.floor(money)})`
            : lang === 'en'
              ? `Insufficient funds: need $${spec.cost} ($${Math.floor(money)} available)`
              : `Недостаточно средств: нужно $${spec.cost} (доступно $${Math.floor(money)})`,
        );
        return;
      }
    }
    clearSelectionModes();
    setPendingPlacement((prev) =>
      prev?.kind === 'infra' && prev.id === id ? null : { kind: 'infra', id },
    );
    soundFx.playSelectLauncher();
    if (window.innerWidth < 768) {
      setSidebarOpen(false);
    }
  };

  const handleStartManualAirfieldPlacement = () => {
    clearSelectionModes();
    setPendingPlacement((prev) => (prev?.kind === 'airfield' ? null : { kind: 'airfield' }));
    soundFx.playUiClick('tap');
    if (window.innerWidth < 768) {
      setSidebarOpen(false);
    }
  };

  const handleStartManualUaAirfieldPlacement = () => {
    const isAlreadyPending = pendingPlacement?.kind === 'airfield-ua';
    if (!isAlreadyPending && gameMode === 'ai' && money < UA_AIRFIELD_AI_COST) {
      soundFx.playBlocked();
      showWarning(
        lang === 'uk'
          ? `Для розгортання аеродрому ЗСУ потрібно $${UA_AIRFIELD_AI_COST}`
          : lang === 'en'
            ? `Need $${UA_AIRFIELD_AI_COST} to deploy a UA airbase`
            : `Для развёртывания аэродрома ВСУ нужно $${UA_AIRFIELD_AI_COST}`,
      );
      return;
    }
    clearSelectionModes();
    setPendingPlacement((prev) => (prev?.kind === 'airfield-ua' ? null : { kind: 'airfield-ua' }));
    soundFx.playUiClick('tap');
    if (window.innerWidth < 768) {
      setSidebarOpen(false);
    }
  };

  const handleStartNavalShipPlacement = () => {
    clearSelectionModes();
    setPendingPlacement((prev) => (prev?.kind === 'ship' ? null : { kind: 'ship' }));
    soundFx.playUiClick('tap');
    if (window.innerWidth < 768) {
      setSidebarOpen(false);
    }
  };

  const handlePlaceNavalShip = useCallback((lat: number, lng: number) => {
    const newShip: PlacedLauncher = {
      id: `ship_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      munitionId: 'kalibr',
      lat,
      lng,
      ammo: 8,
      maxAmmo: 8,
      lastLaunchAt: 0,
      headingDeg: 315,
      isNavalShip: true,
      isRevealedToAi: false,
    };
    setLaunchers((prev) => [...prev, newShip]);
    setPendingPlacement(null);
    setSelectedLauncherIds([]);
    setAiEvadePvo(false);
  }, []);

  const handleDeployPresetAirbase = (preset: RussianAirbasePreset) => {
    setPendingPlacement(null);
    clearSelectionModes();

    const existing = airfields.find((a) => a.presetId === preset.id);
    if (existing) {
      setFocusCoords({ lat: existing.lat, lng: existing.lng, zoom: 6 });
      soundFx.playSelectLauncher();
      if (window.innerWidth < 768) {
        setSidebarOpen(false);
      }
      return;
    }

    if (gameMode === 'ai') {
      if (preset.faction !== 'UA') {
        soundFx.playBlocked();
        return;
      }
      if (money < UA_AIRFIELD_AI_COST) {
        soundFx.playBlocked();
        showWarning(
          lang === 'uk'
            ? `Для розгортання аеродрому ЗСУ потрібно $${UA_AIRFIELD_AI_COST}`
            : lang === 'en'
              ? `Need $${UA_AIRFIELD_AI_COST} to deploy a UA airbase`
              : `Для развёртывания аэродрома ВСУ нужно $${UA_AIRFIELD_AI_COST}`,
        );
        return;
      }
      setMoney((prev) => Math.max(0, prev - UA_AIRFIELD_AI_COST));
    }

    const defaultSpec = RUSSIAN_AIRCRAFT_BY_ID[preset.defaultAircraftId];
    const newAirfield: PlacedAirfield = {
      id: `af_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      name: preset.name,
      presetId: preset.id,
      faction: preset.faction,
      lat: preset.lat,
      lng: preset.lng,
      selectedAircraftId: preset.defaultAircraftId,
      availableAircraftIds: preset.availableAircraftIds,
      salvoCount: defaultSpec.missileCount,
      hangarAircraft: {},
      missileStock: {},
      productionQueue: [],
      isRevealedToAi: false,
    };
    setAirfields((prev) => [...prev, newAirfield]);
    setFocusCoords({ lat: preset.lat, lng: preset.lng, zoom: 6 });
    soundFx.playPlaceLauncher();
    if (window.innerWidth < 768) {
      setSidebarOpen(false);
    }
  };

  const handlePlaceAirfield = useCallback(
    (lat: number, lng: number, faction: 'RU' | 'UA' = 'RU') => {
      if (gameModeRef.current === 'ai' && faction === 'UA') {
        if (moneyRef.current < UA_AIRFIELD_AI_COST) {
          soundFx.playBlocked();
          showWarning(
            langRef.current === 'uk'
              ? `Для розгортання аеродрому ЗСУ потрібно $${UA_AIRFIELD_AI_COST}`
              : langRef.current === 'en'
                ? `Need $${UA_AIRFIELD_AI_COST} to deploy a UA airbase`
                : `Для развёртывания аэродрома ВСУ нужно $${UA_AIRFIELD_AI_COST}`,
          );
          setPendingPlacement(null);
          return;
        }
        setMoney((prev) => Math.max(0, prev - UA_AIRFIELD_AI_COST));
      }
      const id = `af_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      setAirfields((prev) => {
        const isUa = faction === 'UA';
        const sameFactionCount = prev.filter((a) => (a.faction ?? 'RU') === faction).length;
        const squadrons = isUa ? MANUAL_UA_AIRFIELD_SQUADRONS : MANUAL_AIRFIELD_SQUADRONS;
        const roster = squadrons[sameFactionCount % squadrons.length];
        const defaultAircraftId = roster[0];
        const defaultSpec = RUSSIAN_AIRCRAFT_BY_ID[defaultAircraftId];
        const curText = getUiText(langRef.current);
        return [
          ...prev,
          {
            id,
            name: isUa
              ? `${curText.airfieldBasePrefixUa} #${sameFactionCount + 1}`
              : `${curText.airfieldBasePrefixRu} #${sameFactionCount + 1}`,
            faction,
            lat,
            lng,
            selectedAircraftId: defaultAircraftId,
            availableAircraftIds: roster,
            salvoCount: defaultSpec.missileCount,
            hangarAircraft: {},
            missileStock: {},
            productionQueue: [],
            isRevealedToAi: false,
          },
        ];
      });
      setPendingPlacement(null);
      setSelectedLauncherIds([]);
      setAiEvadePvo(false);
      setSelectedFlight(null);
      setIsPlottingFlightRoute(false);
      setFlightRouteWaypoints([]);
      setSu57DropPoint(null);
      setAirfieldLaunchPoint(null);
      setAirfieldMissileWaypoints([]);
      setSelectedAirfieldId(null);
      setAirfieldModalTab(null);
    },
    [showWarning],
  );

  const handleSelectAirfield = useCallback((id: string | null) => {
    setPendingPlacement(null);
    setSelectedLauncherIds([]);
    setIsMobileMultiSelect(false);
    setAiEvadePvo(false);
    setSelectedPvoId(null);
    setSelectedFlight(null);
    setIsPlottingFlightRoute(false);
    setFlightRouteWaypoints([]);
    setSu57DropPoint(null);
    setIsPlottingRoute(false);
    setRouteWaypoints([]);
    setRouteLaunchCount(1);
    setAirfieldLaunchPoint(null);
    setAirfieldMissileWaypoints([]);
    setSelectedAirfieldId(id);
    if (!id) {
      setAirfieldModalTab(null);
      return;
    }
    const targetAf = airfieldsRef.current.find((a) => a.id === id);
    const totalReady = targetAf
      ? Object.values(targetAf.hangarAircraft ?? {}).reduce((sum, n) => sum + (n ?? 0), 0)
      : 0;
    setAirfieldModalTab(totalReady > 0 ? 'attack' : 'order');
  }, []);

  const handleAddAirfieldWaypoint = useCallback((lat: number, lng: number) => {
    setAirfieldMissileWaypoints((prev) => [...prev, { lat, lng }]);
  }, []);

  const handleAirfieldLaunched = useCallback(() => {
    setAirfieldLaunchPoint(null);
    setAirfieldMissileWaypoints([]);
    if (shouldDeselectAfterLaunchRef.current) {
      shouldDeselectAfterLaunchRef.current = false;
      setSelectedAirfieldId(null);
    }
  }, []);

  const handleSelectFlight = useCallback((info: SelectedFlightInfo | null) => {
    if (info && info.flightStatus === 'DETONATED') {
      if (detonatedPreviewTimerRef.current) {
        window.clearTimeout(detonatedPreviewTimerRef.current);
      }
      setDetonatedFlightPreview(info);
      detonatedPreviewTimerRef.current = window.setTimeout(() => {
        setDetonatedFlightPreview(null);
      }, 2600);
      setSelectedFlight(null);
      setIsPlottingFlightRoute(false);
      setFlightRouteWaypoints([]);
      setMobileSteerDir(0);
      setMobileThrottleDir(0);
      setMobileAltDir(0);
      return;
    }

    if (info) {
      if (detonatedPreviewTimerRef.current) {
        window.clearTimeout(detonatedPreviewTimerRef.current);
        detonatedPreviewTimerRef.current = null;
      }
      setDetonatedFlightPreview(null);
      setPendingPlacement(null);
      setSelectedLauncherIds([]);
      setIsMobileMultiSelect(false);
      setAiEvadePvo(false);
      setSelectedPvoId(null);
      setSelectedAirfieldId(null);
      setAirfieldLaunchPoint(null);
      setAirfieldMissileWaypoints([]);
      setAirfieldModalTab(null);
      setSu57DropPoint(null);
      setIsPlottingRoute(false);
      setRouteWaypoints([]);
      setRouteLaunchCount(1);
      setSelectedFlight((prev) => {
        if (!prev || prev.id !== info.id) {
          setIsPlottingFlightRoute(false);
          setFlightRouteWaypoints([]);
        }
        return info;
      });
    } else {
      setSelectedFlight(null);
      setIsPlottingFlightRoute(false);
      setFlightRouteWaypoints([]);
    }
  }, []);

  const handleAddFlightWaypoint = useCallback((lat: number, lng: number) => {
    setFlightRouteWaypoints((prev) => [...prev, { lat, lng }]);
  }, []);

  const handleFlightRouteApplied = useCallback(() => {
    setIsPlottingFlightRoute(false);
    setFlightRouteWaypoints([]);
  }, []);

  const handleOrderAirfieldAircraft = useCallback(
    (airfieldId: string, aircraftId: RussianAircraftId) => {
      const spec = RUSSIAN_AIRCRAFT_BY_ID[aircraftId];
      if (!spec) return;
      const legacyMode = gameModeRef.current === 'ai' ? 'ai' : gameModeRef.current === 'frontline' ? 'frontline' : 'sandbox';
      const cost = getAirfieldAircraftOrderCost(spec, legacyMode);
      if (gameModeRef.current === 'ai' && moneyRef.current < cost) {
        soundFx.playBlocked();
        showWarning(
          langRef.current === 'uk'
            ? `Недостатньо коштів: потрібно $${cost}`
            : langRef.current === 'en'
              ? `Insufficient funds: need $${cost}`
              : `Недостаточно средств: нужно $${cost}`,
        );
        return;
      }
      if (cost > 0) {
        setMoney((prev) => Math.max(0, prev - cost));
      }
      const orderItem: AirfieldOrderItem = {
        id: `ord_ac_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        kind: 'aircraft',
        itemId: aircraftId,
        quantity: 1,
        durationSec: AIRCRAFT_ORDER_DURATION_SEC,
        remainingSec: AIRCRAFT_ORDER_DURATION_SEC,
      };
      setAirfields((prev) =>
        prev.map((a) =>
          a.id === airfieldId
            ? { ...a, productionQueue: [...(a.productionQueue ?? []), orderItem] }
            : a,
        ),
      );
      soundFx.playUiClick('confirm');
    },
    [showWarning],
  );

  const handleOrderAirfieldMissiles = useCallback(
    (airfieldId: string, missileId: MunitionId, quantity: number) => {
      const qty = Math.max(1, Math.round(quantity));
      const legacyMode = gameModeRef.current === 'ai' ? 'ai' : gameModeRef.current === 'frontline' ? 'frontline' : 'sandbox';
      const unitCost = getAirfieldMissileUnitCost(missileId, legacyMode);
      const totalCost = unitCost * qty;
      if (gameModeRef.current === 'ai' && moneyRef.current < totalCost) {
        soundFx.playBlocked();
        showWarning(
          langRef.current === 'uk'
            ? `Недостатньо коштів: потрібно $${totalCost}`
            : langRef.current === 'en'
              ? `Insufficient funds: need $${totalCost}`
              : `Недостаточно средств: нужно $${totalCost}`,
        );
        return;
      }
      if (totalCost > 0) {
        setMoney((prev) => Math.max(0, prev - totalCost));
      }
      const durationSec =
        qty <= 1 ? MISSILE_SINGLE_ORDER_DURATION_SEC : MISSILE_BATCH_ORDER_DURATION_SEC;
      const orderItem: AirfieldOrderItem = {
        id: `ord_msl_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        kind: 'missile',
        itemId: missileId,
        quantity: qty,
        durationSec,
        remainingSec: durationSec,
      };
      setAirfields((prev) =>
        prev.map((a) =>
          a.id === airfieldId
            ? { ...a, productionQueue: [...(a.productionQueue ?? []), orderItem] }
            : a,
        ),
      );
      soundFx.playUiClick('confirm');
    },
    [showWarning],
  );

  const handleSelectSortieForAttack = useCallback(
    (airfieldId: string, aircraftId: RussianAircraftId, salvoCount: number) => {
      const spec = RUSSIAN_AIRCRAFT_BY_ID[aircraftId];
      if (!spec) return;
      const maxCap =
        spec.roleType === 'interceptor'
          ? (spec.interceptAmmo ?? spec.missileCount)
          : spec.missileCount;
      const clampedSalvo = Math.max(1, Math.min(maxCap, salvoCount));
      setAirfields((prev) =>
        prev.map((a) =>
          a.id === airfieldId
            ? { ...a, selectedAircraftId: aircraftId, salvoCount: clampedSalvo }
            : a,
        ),
      );
      setAirfieldLaunchPoint(null);
      setAirfieldMissileWaypoints([]);
      setSelectedAirfieldId(airfieldId);
      setAirfieldModalTab(null);
      soundFx.playSelectLauncher();
    },
    [],
  );

  const handleFerryAircraft = useCallback(
    (fromAirfieldId: string, toAirfieldId: string, aircraftId: RussianAircraftId) => {
      if (fromAirfieldId === toAirfieldId) return;
      const srcAf = airfieldsRef.current.find((a) => a.id === fromAirfieldId && !a.isAi);
      const dstAf = airfieldsRef.current.find((a) => a.id === toAirfieldId && !a.isAi);
      if (!srcAf || !dstAf) return;
      const count = srcAf.hangarAircraft?.[aircraftId] ?? 0;
      if (count <= 0) {
        soundFx.playBlocked();
        return;
      }
      setAirfields((prev) =>
        prev.map((a) => {
          if (a.id !== fromAirfieldId) return a;
          const nextHangar = { ...(a.hangarAircraft ?? {}) };
          const nextQty = Math.max(0, (nextHangar[aircraftId] ?? 0) - 1);
          nextHangar[aircraftId] = nextQty;
          let nextFerried = a.ferriedArrivals;
          if (nextFerried && nextFerried.some((e) => e.aircraftId === aircraftId)) {
            const totalFerried = nextFerried
              .filter((e) => e.aircraftId === aircraftId)
              .reduce((sum, e) => sum + e.count, 0);
            if (totalFerried > nextQty) {
              let toTrim = totalFerried - nextQty;
              nextFerried = nextFerried
                .map((e) => {
                  if (e.aircraftId !== aircraftId || toTrim <= 0) return e;
                  const take = Math.min(e.count, toTrim);
                  toTrim -= take;
                  return { ...e, count: e.count - take };
                })
                .filter((e) => e.count > 0);
            }
          }
          return { ...a, hangarAircraft: nextHangar, ferriedArrivals: nextFerried };
        }),
      );
      setInTransitFerries((prev) => [
        ...prev,
        {
          id: `tr_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
          aircraftId,
          fromAirfieldId,
          fromAirfieldName: srcAf.name,
          toAirfieldId,
        },
      ]);
      setFerryOrder((prev) => ({
        seq: (prev?.seq ?? 0) + 1,
        fromAirfieldId,
        toAirfieldId,
        aircraftId,
      }));
      soundFx.playLaunch('airstrike');
    },
    [],
  );

  const handleTransferMissiles = useCallback(
    (
      fromAirfieldId: string,
      toAirfieldId: string,
      missileId: MunitionId,
      quantity: number,
    ) => {
      if (fromAirfieldId === toAirfieldId || quantity <= 0) return;
      const srcAf = airfieldsRef.current.find((a) => a.id === fromAirfieldId && !a.isAi);
      const dstAf = airfieldsRef.current.find((a) => a.id === toAirfieldId && !a.isAi);
      if (!srcAf || !dstAf) return;
      const available = srcAf.missileStock?.[missileId] ?? 0;
      const moved = Math.min(available, quantity);
      if (moved <= 0) {
        soundFx.playBlocked();
        return;
      }
      setAirfields((prev) =>
        prev.map((a) => {
          if (a.id === fromAirfieldId) {
            const nextStock = { ...(a.missileStock ?? {}) };
            nextStock[missileId] = Math.max(0, (nextStock[missileId] ?? 0) - moved);
            return { ...a, missileStock: nextStock };
          }
          if (a.id === toAirfieldId) {
            const nextStock = { ...(a.missileStock ?? {}) };
            nextStock[missileId] = (nextStock[missileId] ?? 0) + moved;
            return { ...a, missileStock: nextStock };
          }
          return a;
        }),
      );
      soundFx.playUiClick('confirm');
    },
    [],
  );

  const handleAirfieldAircraftReturned = useCallback(
    (airfieldId: string, aircraftId: RussianAircraftId, ferryFromAirfieldId?: string) => {
      if (ferryFromAirfieldId) {
        setInTransitFerries((prev) => {
          const idx = prev.findIndex(
            (item) =>
              item.toAirfieldId === airfieldId &&
              item.fromAirfieldId === ferryFromAirfieldId &&
              item.aircraftId === aircraftId,
          );
          if (idx === -1) return prev;
          return [...prev.slice(0, idx), ...prev.slice(idx + 1)];
        });
      }
      const fromName = ferryFromAirfieldId
        ? airfieldsRef.current.find((a) => a.id === ferryFromAirfieldId)?.name ?? ferryFromAirfieldId
        : undefined;
      setAirfields((prev) =>
        prev.map((a) => {
          if (a.id !== airfieldId || a.isAi) return a;
          const nextHangar = { ...(a.hangarAircraft ?? {}) };
          nextHangar[aircraftId] = (nextHangar[aircraftId] ?? 0) + 1;
          const nextAvail = a.availableAircraftIds
            ? a.availableAircraftIds.includes(aircraftId)
              ? a.availableAircraftIds
              : [...a.availableAircraftIds, aircraftId]
            : undefined;
          let nextFerried = a.ferriedArrivals;
          if (ferryFromAirfieldId && fromName) {
            const existing = [...(a.ferriedArrivals ?? [])];
            const foundIdx = existing.findIndex(
              (e) => e.fromAirfieldId === ferryFromAirfieldId && e.aircraftId === aircraftId,
            );
            if (foundIdx >= 0) {
              existing[foundIdx] = {
                ...existing[foundIdx],
                fromAirfieldName: fromName,
                count: existing[foundIdx].count + 1,
              };
            } else {
              existing.push({
                aircraftId,
                fromAirfieldId: ferryFromAirfieldId,
                fromAirfieldName: fromName,
                count: 1,
              });
            }
            nextFerried = existing;
          }
          return {
            ...a,
            hangarAircraft: nextHangar,
            ...(nextAvail ? { availableAircraftIds: nextAvail } : {}),
            ...(nextFerried ? { ferriedArrivals: nextFerried } : {}),
          };
        }),
      );
    },
    [],
  );

  const handleLaunchAirfieldSortie = useCallback(
    (airfieldId: string, aircraftId: RussianAircraftId): boolean => {
      const af = airfieldsRef.current.find((a) => a.id === airfieldId);
      const spec = RUSSIAN_AIRCRAFT_BY_ID[aircraftId];
      if (!af || !spec) return false;
      if (af.isAi) return true;

      const hangarCount = af.hangarAircraft?.[aircraftId] ?? 0;
      if (hangarCount <= 0) {
        soundFx.playBlocked();
        showWarning(getUiText(langRef.current).afNoAircraftHint);
        return false;
      }

      const isInterceptor = spec.roleType === 'interceptor';
      const maxCap = isInterceptor ? (spec.interceptAmmo ?? spec.missileCount) : spec.missileCount;
      const salvo = Math.max(1, Math.min(maxCap, af.salvoCount || maxCap));
      const stockCount = af.missileStock?.[spec.missileId] ?? 0;
      if (stockCount < salvo) {
        soundFx.playBlocked();
        showWarning(getUiText(langRef.current).afNoMissilesHint);
        return false;
      }

      const nextHangarCount = hangarCount - 1;
      const nextStockCount = stockCount - salvo;
      shouldDeselectAfterLaunchRef.current = nextHangarCount <= 0 || nextStockCount <= 0;

      setAirfields((prev) =>
        prev.map((a) => {
          if (a.id !== airfieldId) return a;
          const nextHangar = { ...(a.hangarAircraft ?? {}) };
          nextHangar[aircraftId] = Math.max(0, (nextHangar[aircraftId] ?? 0) - 1);
          let nextFerried = a.ferriedArrivals;
          if (nextFerried && nextFerried.some((e) => e.aircraftId === aircraftId)) {
            const totalFerried = nextFerried
              .filter((e) => e.aircraftId === aircraftId)
              .reduce((sum, e) => sum + e.count, 0);
            if (totalFerried > nextHangarCount) {
              let toTrim = totalFerried - nextHangarCount;
              nextFerried = nextFerried
                .map((e) => {
                  if (e.aircraftId !== aircraftId || toTrim <= 0) return e;
                  const take = Math.min(e.count, toTrim);
                  toTrim -= take;
                  return { ...e, count: e.count - take };
                })
                .filter((e) => e.count > 0);
            }
          }
          const nextStock = { ...(a.missileStock ?? {}) };
          nextStock[spec.missileId] = Math.max(0, (nextStock[spec.missileId] ?? 0) - salvo);
          const nextSalvo =
            nextStockCount > 0 && a.salvoCount > nextStockCount ? nextStockCount : a.salvoCount;
          return {
            ...a,
            hangarAircraft: nextHangar,
            ferriedArrivals: nextFerried,
            missileStock: nextStock,
            salvoCount: nextSalvo,
          };
        }),
      );
      return true;
    },
    [showWarning],
  );

  const handleRemoveAirfield = (id: string) => {
    const target = airfieldsRef.current.find((a) => a.id === id && !a.isAi);
    if (target && gameModeRef.current === 'ai' && target.faction === 'UA') {
      const refund = Math.round(UA_AIRFIELD_AI_COST * 0.5);
      setMoney((prev) => prev + refund);
    }
    setAirfields((prev) => prev.filter((a) => !(a.id === id && !a.isAi)));
    if (selectedAirfieldId === id) {
      setSelectedAirfieldId(null);
      setAirfieldLaunchPoint(null);
      setAirfieldMissileWaypoints([]);
      setAirfieldModalTab(null);
    }
  };

  const handlePlaceStrikeLauncher = useCallback(
    (munitionId: MunitionId, lat: number, lng: number) => {
      const spec = MUNITION_BY_ID[munitionId];
      if (gameModeRef.current === 'ai') {
        const strikeCost = spec.perLaunchCost ? 0 : spec.cost ?? 0;
        if (strikeCost > 0 && moneyRef.current < strikeCost) {
          soundFx.playBlocked();
          showWarning(
            langRef.current === 'uk'
              ? `Недостатньо коштів: потрібно $${strikeCost}`
              : langRef.current === 'en'
                ? `Insufficient funds: need $${strikeCost}`
                : `Недостаточно средств: нужно $${strikeCost}`,
          );
          setPendingPlacement(null);
          return;
        }
        if (strikeCost > 0) {
          setMoney((prev) => Math.max(0, prev - strikeCost));
        }
      }
      const newLauncher: PlacedLauncher = {
        id: `lnch_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        munitionId,
        lat,
        lng,
        ammo: spec.maxAmmo,
        maxAmmo: spec.maxAmmo,
        lastLaunchAt: 0,
        headingDeg: 45,
        isRevealedToAi: false,
      };
      setLaunchers((prev) => [...prev, newLauncher]);
      setPendingPlacement(null);
      setSelectedLauncherIds([]);
      setSelectedPvoId(null);
      setAiEvadePvo(false);
    },
    [showWarning],
  );

  const handlePlaceAirDefense = useCallback(
    (airDefenseId: AirDefenseId, lat: number, lng: number) => {
      const spec = AIR_DEFENSE_BY_ID[airDefenseId];
      const placeCheck = isFactionPlacementAllowed(spec.faction ?? 'UA', lat, lng);
      if (!placeCheck.allowed) {
        soundFx.playBlocked();
        showWarning(placeCheck.reason ?? 'Недопустимая зона для размещения ПВО');
        return;
      }
      if (gameModeRef.current === 'ai') {
        if (spec.faction === 'RU') {
          soundFx.playBlocked();
          setPendingPlacement(null);
          return;
        }
        if (moneyRef.current < spec.cost) {
          soundFx.playBlocked();
          showWarning(
            langRef.current === 'uk'
              ? `Недостатньо коштів: потрібно $${spec.cost}`
              : langRef.current === 'en'
                ? `Insufficient funds: need $${spec.cost}`
                : `Недостаточно средств: нужно $${spec.cost}`,
          );
          setPendingPlacement(null);
          return;
        }
        setMoney((prev) => Math.max(0, prev - spec.cost));
      }
      const newPvo: PlacedAirDefense = {
        id: `pvo_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        airDefenseId,
        lat,
        lng,
        ammo: spec.maxAmmo,
        maxAmmo: spec.maxAmmo,
        hp: spec.maxHp,
        maxHp: spec.maxHp,
        headingDeg: 0,
        isRevealedToAi: false,
      };
      setAirDefenses((prev) => [...prev, newPvo]);
      if (!spec.isRadar) {
        const hasCoveringRadar = airDefensesRef.current.some((r) => {
          const rSpec = AIR_DEFENSE_BY_ID[r.airDefenseId];
          if (!rSpec.isRadar || r.hp <= 0) return false;
          const sameSide =
            gameModeRef.current === 'ai'
              ? !r.isAi
              : (rSpec.faction ?? 'UA') === (spec.faction ?? 'UA');
          return sameSide && haversineDistanceKm(lat, lng, r.lat, r.lng) <= rSpec.rangeKm;
        });
        if (!hasCoveringRadar) {
          showWarning(
            langRef.current === 'uk'
              ? 'Немає звʼязку з РЛС — поставте поруч Радар для активації ППО'
              : langRef.current === 'en'
                ? 'No Radar Link — place an allied Radar nearby to activate air defense'
                : 'Нет связи с РЛС — поставьте рядом Радар, чтобы ПВО активировалось',
          );
        }
      }
      setPendingPlacement(null);
    },
    [showWarning],
  );

  const handlePlaceBuilding = useCallback(
    (buildingId: BuildingId, lat: number, lng: number) => {
      const spec = BUILDING_BY_ID[buildingId];
      if (gameModeRef.current === 'ai') {
        const currentDay = Math.floor(Math.max(0, simTimeMinutesRef.current) / 1440) + 1;
        const usedToday = dailyBuiltRef.current.day === currentDay ? dailyBuiltRef.current.count : 0;
        if (usedToday >= MAX_DAILY_BUILDINGS) {
          soundFx.playBlocked();
          showWarning(getUiText(langRef.current).dailyLimitReached(MAX_DAILY_BUILDINGS));
          setPendingPlacement(null);
          return;
        }
        if (moneyRef.current < spec.cost) {
          soundFx.playBlocked();
          showWarning(
            langRef.current === 'uk'
              ? `Недостатньо коштів: потрібно $${spec.cost}`
              : langRef.current === 'en'
                ? `Insufficient funds: need $${spec.cost}`
                : `Недостаточно средств: нужно $${spec.cost}`,
          );
          setPendingPlacement(null);
          return;
        }
        setMoney((prev) => Math.max(0, prev - spec.cost));
        const nextDaily = { day: currentDay, count: usedToday + 1 };
        dailyBuiltRef.current = nextDaily;
        setDailyBuilt(nextDaily);
        aiHadPlayerBuildingsRef.current = true;
      }
      const newBuilding: PlacedBuilding = {
        id: `bldg_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        buildingId,
        lat,
        lng,
        hp: spec.maxHp,
        maxHp: spec.maxHp,
        level: 1,
        isRevealedToAi: false,
      };
      setBuildings((prev) => [...prev, newBuilding]);
      setPendingPlacement(null);
    },
    [showWarning],
  );

  const handleSelectLauncher = useCallback((id: string | null) => {
    setPendingPlacement(null);
    setSelectedPvoId(null);
    setSelectedAirfieldId(null);
    setSelectedFlight(null);
    setIsPlottingFlightRoute(false);
    setFlightRouteWaypoints([]);
    setAirfieldLaunchPoint(null);
    setAirfieldMissileWaypoints([]);
    setAirfieldModalTab(null);
    setSu57DropPoint(null);
    setIsPlottingRoute(false);
    setRouteWaypoints([]);
    setRouteLaunchCount(1);
    setRouteRadiusKm(0);
    if (!id) {
      setSelectedLauncherIds([]);
      setAiEvadePvo(false);
    } else {
      setSelectedLauncherIds([id]);
    }
  }, []);

  const handleSelectLaunchers = useCallback((ids: string[]) => {
    const unique = Array.from(new Set(ids));
    setPendingPlacement(null);
    setSelectedPvoId(null);
    setSelectedAirfieldId(null);
    setSelectedFlight(null);
    setIsPlottingFlightRoute(false);
    setFlightRouteWaypoints([]);
    setAirfieldLaunchPoint(null);
    setAirfieldMissileWaypoints([]);
    setAirfieldModalTab(null);
    setSu57DropPoint(null);
    setIsPlottingRoute(false);
    setRouteWaypoints([]);
    setRouteLaunchCount(1);
    setRouteRadiusKm(0);
    setSelectedLauncherIds(unique);
    if (unique.length === 0) {
      setAiEvadePvo(false);
    }
  }, []);

  const handleToggleSelectLauncher = useCallback((id: string) => {
    setPendingPlacement(null);
    setSelectedPvoId(null);
    setSelectedAirfieldId(null);
    setSelectedFlight(null);
    setIsPlottingFlightRoute(false);
    setFlightRouteWaypoints([]);
    setAirfieldLaunchPoint(null);
    setAirfieldMissileWaypoints([]);
    setAirfieldModalTab(null);
    setSu57DropPoint(null);
    setIsPlottingRoute(false);
    setRouteWaypoints([]);
    setRouteLaunchCount(1);
    setRouteRadiusKm(0);
    setSelectedLauncherIds((prev) => {
      const next = prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id];
      if (next.length === 0) {
        setAiEvadePvo(false);
      }
      return next;
    });
  }, []);

  useEffect(() => {
    setSelectedLauncherIds((prev) => {
      if (prev.length === 0) return prev;
      const aliveIds = new Set(launchers.filter((l) => !l.isAi).map((l) => l.id));
      const next = prev.filter((id) => aliveIds.has(id));
      if (next.length === prev.length) return prev;
      if (next.length === 0) {
        setIsPlottingRoute(false);
        setRouteWaypoints([]);
        setRouteLaunchCount(1);
        setRouteRadiusKm(0);
        setAiEvadePvo(false);
      }
      return next;
    });
  }, [launchers]);

  const handleLaunchStarted = useCallback((launcherId: string, headingDeg: number) => {
    const now = Date.now();
    setLaunchers((prev) =>
      prev.map((l) =>
        l.id === launcherId
          ? {
              ...l,
              ammo: Math.max(0, l.ammo - 1),
              lastLaunchAt: now,
              headingDeg: l.isNavalShip ? l.headingDeg : headingDeg,
            }
          : l,
      ),
    );
  }, []);

  const handlePvoFired = useCallback((pvoId: string, headingDeg: number) => {
    setAirDefenses((prev) =>
      prev.map((p) =>
        p.id === pvoId ? { ...p, ammo: Math.max(0, p.ammo - 1), headingDeg } : p,
      ),
    );
  }, []);

  const handleAddWaypoint = useCallback((lat: number, lng: number) => {
    setRouteWaypoints((prev) => [...prev, { lat, lng }]);
  }, []);

  const handleRouteLaunched = useCallback(() => {
    setIsPlottingRoute(false);
    setRouteWaypoints([]);
    setRouteLaunchCount(1);
    setRouteRadiusKm(0);
  }, []);

  const handleRemoveLauncher = useCallback((id: string) => {
    const target = launchersRef.current.find((l) => l.id === id && !l.isAi);
    if (target && gameModeRef.current === 'ai') {
      const targetSpec = MUNITION_BY_ID[target.munitionId];
      const cost = targetSpec.perLaunchCost ? 0 : targetSpec.cost ?? 0;
      if (cost > 0) {
        setMoney((prev) => prev + Math.round(cost * 0.5));
      }
    }
    setLaunchers((prev) => prev.filter((l) => !(l.id === id && !l.isAi)));
    setSelectedLauncherIds((prev) => {
      if (!prev.includes(id)) return prev;
      const next = prev.filter((item) => item !== id);
      if (next.length === 0) {
        setIsPlottingRoute(false);
        setRouteWaypoints([]);
        setRouteLaunchCount(1);
        setRouteRadiusKm(0);
        setAiEvadePvo(false);
      }
      return next;
    });
  }, []);

  const handleReloadLauncher = useCallback(
    (id: string) => {
      const target = launchersRef.current.find((l) => l.id === id && !l.isAi);
      if (!target || target.ammo >= target.maxAmmo) return;
      const spec = MUNITION_BY_ID[target.munitionId];
      const reloadCost = spec.perLaunchCost ? 0 : Math.round((spec.cost ?? 150) * 0.35);
      if (gameModeRef.current === 'ai' && reloadCost > 0) {
        if (moneyRef.current < reloadCost) {
          soundFx.playBlocked();
          showWarning(
            langRef.current === 'uk'
              ? `Для поповнення Б/К потрібно $${reloadCost}`
              : langRef.current === 'en'
                ? `Need $${reloadCost} to reload launcher`
                : `Для пополнения Б/К нужно $${reloadCost}`,
          );
          return;
        }
        setMoney((prev) => Math.max(0, prev - reloadCost));
      }
      setLaunchers((prev) =>
        prev.map((l) => (l.id === id ? { ...l, ammo: l.maxAmmo } : l)),
      );
      soundFx.playPlaceLauncher();
    },
    [showWarning],
  );

  const handleRemovePvo = useCallback((id: string) => {
    const target = airDefensesRef.current.find((p) => p.id === id && !p.isAi);
    if (!target) return;
    if (gameModeRef.current === 'ai') {
      const refund = target.hp > 0 ? Math.round(AIR_DEFENSE_BY_ID[target.airDefenseId].cost * 0.5) : 0;
      if (refund > 0) setMoney((prev) => prev + refund);
    }
    setAirDefenses((prev) => prev.filter((p) => p.id !== id));
    setSelectedPvoId((prev) => (prev === id ? null : prev));
  }, []);

  const handleReloadPvo = useCallback(
    (id: string) => {
      const target = airDefensesRef.current.find((p) => p.id === id && !p.isAi);
      if (!target || target.hp <= 0) return;
      const spec = AIR_DEFENSE_BY_ID[target.airDefenseId];
      if (target.ammo >= target.maxAmmo) return;
      const reloadCost = Math.round(spec.cost * 0.35);
      if (gameModeRef.current === 'ai') {
        if (moneyRef.current < reloadCost) {
          soundFx.playBlocked();
          showWarning(
            langRef.current === 'uk'
              ? `Для поповнення Б/К потрібно $${reloadCost}`
              : langRef.current === 'en'
                ? `Need $${reloadCost} to reload`
                : `Для пополнения Б/К нужно $${reloadCost}`,
          );
          return;
        }
        setMoney((prev) => Math.max(0, prev - reloadCost));
      }
      setAirDefenses((prev) =>
        prev.map((p) => (p.id === id ? { ...p, ammo: p.maxAmmo } : p)),
      );
      soundFx.playPlaceLauncher();
    },
    [showWarning],
  );

  const handleRepairPvo = useCallback(
    (id: string) => {
      const target = airDefensesRef.current.find((p) => p.id === id && !p.isAi);
      if (!target || target.hp <= 0) return;
      const spec = AIR_DEFENSE_BY_ID[target.airDefenseId];
      if (target.hp >= target.maxHp) return;
      const repairCost = Math.round(spec.cost * 0.25);
      if (gameModeRef.current === 'ai') {
        if (moneyRef.current < repairCost) {
          soundFx.playBlocked();
          showWarning(
            langRef.current === 'uk'
              ? `Для ремонту ППО потрібно $${repairCost}`
              : langRef.current === 'en'
                ? `Need $${repairCost} to repair`
                : `Для ремонта ППО нужно $${repairCost}`,
          );
          return;
        }
        setMoney((prev) => Math.max(0, prev - repairCost));
      }
      setAirDefenses((prev) =>
        prev.map((p) => (p.id === id ? { ...p, hp: p.maxHp } : p)),
      );
      soundFx.playPlaceLauncher();
    },
    [showWarning],
  );

  const handleSelectPvo = useCallback((id: string | null) => {
    if (id) {
      setPendingPlacement(null);
      setSelectedLauncherIds([]);
      setIsMobileMultiSelect(false);
      setAiEvadePvo(false);
      setSelectedAirfieldId(null);
      setAirfieldLaunchPoint(null);
      setAirfieldMissileWaypoints([]);
      setAirfieldModalTab(null);
      setSu57DropPoint(null);
      setIsPlottingRoute(false);
      setRouteWaypoints([]);
      setRouteLaunchCount(1);
      setRouteRadiusKm(0);
      setSelectedFlight(null);
      setIsPlottingFlightRoute(false);
      setFlightRouteWaypoints([]);
    }
    setSelectedPvoId(id);
  }, []);

  const handleTogglePvoFireDisabled = useCallback((id: string) => {
    setAirDefenses((prev) =>
      prev.map((p) => (p.id === id ? { ...p, fireDisabled: !p.fireDisabled } : p)),
    );
    soundFx.playUiClick('toggle');
  }, []);

  const handleConsumeLaunchBudget = useCallback((cost: number) => {
    if (cost <= 0) return;
    setMoney((prev) => Math.max(0, prev - cost));
  }, []);

  const handleRemoveBuilding = useCallback((id: string) => {
    if (gameModeRef.current === 'ai') return;
    setBuildings((prev) => prev.filter((b) => b.id !== id));
  }, []);

  const handleRepairBuilding = useCallback(
    (id: string) => {
      const target = buildingsRef.current.find((b) => b.id === id && !b.isAi);
      if (!target || target.hp <= 0 || target.hp >= target.maxHp) return;
      const lvl = target.level ?? 1;
      const repairCost = getBuildingRepairCost(target.buildingId, lvl, target.hp, target.maxHp);
      if (gameModeRef.current === 'ai' && repairCost > 0) {
        if (moneyRef.current < repairCost) {
          soundFx.playBlocked();
          showWarning(
            langRef.current === 'uk'
              ? `Для відновлення об’єкта потрібно $${repairCost}`
              : langRef.current === 'en'
                ? `Need $${repairCost} to repair building`
                : `Для восстановления объекта нужно $${repairCost}`,
          );
          return;
        }
        setMoney((prev) => Math.max(0, prev - repairCost));
      }
      setBuildings((prev) =>
        prev.map((b) => (b.id === id ? { ...b, hp: b.maxHp } : b)),
      );
      soundFx.playPlaceLauncher();
    },
    [showWarning],
  );

  const handleUpgradeBuilding = useCallback(
    (id: string) => {
      const target = buildingsRef.current.find((b) => b.id === id && !b.isAi);
      if (!target || target.hp <= 0) return;
      const curLvl = target.level ?? 1;
      if (curLvl >= MAX_BUILDING_LEVEL) return;
      const upgradeCost = getBuildingUpgradeCost(target.buildingId, curLvl);
      if (upgradeCost === null) return;
      if (gameModeRef.current === 'ai') {
        if (moneyRef.current < upgradeCost) {
          soundFx.playBlocked();
          showWarning(
            langRef.current === 'uk'
              ? `Для покращення до рів.${curLvl + 1} потрібно $${upgradeCost}`
              : langRef.current === 'en'
                ? `Need $${upgradeCost} to upgrade to Lv.${curLvl + 1}`
                : `Для улучшения до ур.${curLvl + 1} нужно $${upgradeCost}`,
          );
          return;
        }
        setMoney((prev) => Math.max(0, prev - upgradeCost));
      }
      const nextLvl = (curLvl + 1) as BuildingLevel;
      const nextStats = getBuildingLevelStats(target.buildingId, nextLvl);
      setBuildings((prev) =>
        prev.map((b) => {
          if (b.id !== id) return b;
          const hpGain = Math.max(0, nextStats.maxHp - b.maxHp);
          return {
            ...b,
            level: nextLvl,
            maxHp: nextStats.maxHp,
            hp: Math.min(nextStats.maxHp, b.hp + hpGain),
          };
        }),
      );
      soundFx.playPlaceLauncher();
    },
    [showWarning],
  );

  const handleUnitsDestroyed = useCallback((launcherIds: string[], _pvoIds: string[]) => {
    if (launcherIds.length > 0) {
      const removed = new Set(launcherIds);
      if (gameModeRef.current === 'ai') {
        const enemyKills = launchersRef.current.filter(
          (l) => removed.has(l.id) && Boolean(l.isAi),
        ).length;
        if (enemyKills > 0) {
          setMoney((prev) => prev + enemyKills * AI_LAUNCHER_KILL_BOUNTY);
        }
      }
      setLaunchers((prev) => prev.filter((l) => !removed.has(l.id)));
      setSelectedLauncherIds((prevSelected) => {
        const next = prevSelected.filter((id) => !removed.has(id));
        if (next.length !== prevSelected.length && next.length === 0) {
          setIsPlottingRoute(false);
          setRouteWaypoints([]);
        }
        return next;
      });
    }
  }, []);

  const handleAirDefensesDamaged = useCallback(
    (updates: Array<{ id: string; hp: number }>) => {
      if (updates.length === 0) return;
      const updateMap = new Map(updates.map((u) => [u.id, u.hp]));
      if (gameModeRef.current === 'ai') {
        let pvoBounty = 0;
        for (const p of airDefensesRef.current) {
          if (!p.isAi || p.hp <= 0 || p.isDecoy) continue;
          const nextHp = updateMap.get(p.id);
          if (nextHp !== undefined && nextHp <= 0) {
            pvoBounty += AI_PVO_KILL_BOUNTY;
          }
        }
        if (pvoBounty > 0) {
          setMoney((prev) => prev + pvoBounty);
        }
      }
      setAirDefenses((prev) =>
        prev.map((p) => {
          const nextHp = updateMap.get(p.id);
          return nextHp === undefined ? p : { ...p, hp: Math.max(0, nextHp) };
        }),
      );
    },
    [],
  );

  const handleDecoyPopped = useCallback((pvoId: string) => {
    setAirDefenses((prev) =>
      prev.map((p) =>
        p.id === pvoId ? { ...p, hp: 0, ammo: 0, decoyPopped: true } : p,
      ),
    );
    if (gameModeRef.current === 'ai') {
      setMoney((prev) => prev + AI_DECOY_POP_BOUNTY);
    }
  }, []);

  const handleAiIntelSync = useCallback((patch: AiIntelPatch) => {
    if (
      (patch.buildings && patch.buildings.length > 0) ||
      (patch.playerBuildings && patch.playerBuildings.length > 0)
    ) {
      const byId = new Map((patch.buildings ?? []).map((u) => [u.id, u]));
      const byPlayerId = new Map((patch.playerBuildings ?? []).map((u) => [u.id, u]));
      setBuildings((prev) =>
        prev.map((b) => {
          const u = byId.get(b.id);
          const pu = byPlayerId.get(b.id);
          if (!u && !pu) return b;
          return {
            ...b,
            ...(u
              ? {
                  isRevealed: u.isRevealed,
                  reconRemainingSec: u.reconRemainingSec,
                  lastSeenLat: u.lastSeenLat,
                  lastSeenLng: u.lastSeenLng,
                  lastSeenAtSimMin: u.lastSeenAtSimMin,
                }
              : {}),
            ...(pu ? { isRevealedToAi: pu.isRevealedToAi } : {}),
          };
        }),
      );
    }
    if (
      (patch.airDefenses && patch.airDefenses.length > 0) ||
      (patch.playerAirDefenses && patch.playerAirDefenses.length > 0)
    ) {
      const byId = new Map((patch.airDefenses ?? []).map((u) => [u.id, u]));
      const byPlayerId = new Map((patch.playerAirDefenses ?? []).map((u) => [u.id, u]));
      setAirDefenses((prev) =>
        prev.map((p) => {
          const u = byId.get(p.id);
          const pu = byPlayerId.get(p.id);
          if (!u && !pu) return p;
          return {
            ...p,
            ...(u
              ? {
                  isRevealed: u.isRevealed,
                  intelStale: u.intelStale,
                  reconDestroyedConfirmed: u.reconDestroyedConfirmed,
                  reconRemainingSec: u.reconRemainingSec,
                  lastSeenLat: u.lastSeenLat,
                  lastSeenLng: u.lastSeenLng,
                  lastSeenAtSimMin: u.lastSeenAtSimMin,
                }
              : {}),
            ...(pu ? { isRevealedToAi: pu.isRevealedToAi } : {}),
          };
        }),
      );
    }
    if (
      (patch.airfields && patch.airfields.length > 0) ||
      (patch.playerAirfields && patch.playerAirfields.length > 0)
    ) {
      const byId = new Map((patch.airfields ?? []).map((u) => [u.id, u]));
      const byPlayerId = new Map((patch.playerAirfields ?? []).map((u) => [u.id, u]));
      setAirfields((prev) =>
        prev.map((a) => {
          const u = byId.get(a.id);
          const pu = byPlayerId.get(a.id);
          if (!u && !pu) return a;
          return {
            ...a,
            ...(u
              ? {
                  isRevealed: u.isRevealed,
                  reconRemainingSec: u.reconRemainingSec,
                  lastSeenLat: u.lastSeenLat,
                  lastSeenLng: u.lastSeenLng,
                  lastSeenAtSimMin: u.lastSeenAtSimMin,
                }
              : {}),
            ...(pu ? { isRevealedToAi: pu.isRevealedToAi } : {}),
          };
        }),
      );
    }
    if (
      (patch.launchers && patch.launchers.length > 0) ||
      (patch.playerLaunchers && patch.playerLaunchers.length > 0)
    ) {
      const byId = new Map((patch.launchers ?? []).map((u) => [u.id, u]));
      const byPlayerId = new Map((patch.playerLaunchers ?? []).map((u) => [u.id, u]));
      setLaunchers((prev) =>
        prev.map((l) => {
          const u = byId.get(l.id);
          const pu = byPlayerId.get(l.id);
          if (!u && !pu) return l;
          return {
            ...l,
            ...(u
              ? {
                  isRevealed: u.isRevealed,
                  reconRemainingSec: u.reconRemainingSec,
                  lastSeenLat: u.lastSeenLat,
                  lastSeenLng: u.lastSeenLng,
                  lastSeenAtSimMin: u.lastSeenAtSimMin,
                }
              : {}),
            ...(pu ? { isRevealedToAi: pu.isRevealedToAi } : {}),
          };
        }),
      );
    }
  }, []);

  const handleBuildingsDamaged = useCallback(
    (updates: Array<{ id: string; hp: number }>) => {
      if (updates.length === 0) return;
      const updateMap = new Map(updates.map((u) => [u.id, u.hp]));
      if (gameModeRef.current === 'ai') {
        let totalBounty = 0;
        for (const b of buildingsRef.current) {
          if (!b.isAi || b.hp <= 0) continue;
          const nextHp = updateMap.get(b.id);
          if (nextHp !== undefined && nextHp <= 0) {
            totalBounty += getAiBuildingBounty(b.buildingId);
          }
        }
        if (totalBounty > 0) {
          setMoney((prev) => prev + totalBounty);
        }
      }
      setBuildings((prev) =>
        prev.map((b) => {
          const nextHp = updateMap.get(b.id);
          return nextHp === undefined ? b : { ...b, hp: Math.min(b.maxHp, Math.max(0, nextHp)) };
        }),
      );
    },
    [],
  );

  const handleTacticalEvent = useCallback((payload: TacticalEventPayload) => {
    const entry: TacticalEventEntry = {
      ...payload,
      id: `evt_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      timestampMs: Date.now(),
      simTimeMinutes: simTimeMinutesRef.current,
    };
    setEventLog((prev) => [entry, ...prev].slice(0, 40));
  }, []);

  const handleTelegramIntel = useCallback((intel: TelegramIntelPayload) => {
    const chMeta = getTelegramChannelByOblast(intel.oblast);
    if (!chMeta) return;
    const intelFaction = intel.carrierAircraftId
      ? RUSSIAN_AIRCRAFT_BY_ID[intel.carrierAircraftId].faction
      : intel.munitionId
        ? MUNITION_BY_ID[intel.munitionId].faction
        : undefined;
    // UA channels never report UA aircraft/weapons, and RU channels never report RU aircraft/weapons
    if (intel.eventKind !== 'country_summary' && intelFaction && chMeta.country === intelFaction) {
      return;
    }
    const text = buildTelegramMessageText({
      country: chMeta.country,
      count: intel.count,
      munitionId: intel.munitionId,
      carrierAircraftId: intel.carrierAircraftId,
      airfieldName: intel.airfieldName,
      ferryTargetAirfieldName: intel.ferryTargetAirfieldName,
      isFerryFlight: intel.isFerryFlight,
      isInterceptorPatrol: intel.isInterceptorPatrol,
      targetCity: intel.targetCity,
      nearCity: intel.nearCity,
      transitOblast: intel.transitOblast,
      targetBuildingId: intel.targetBuildingId,
      targetBuildingName: intel.targetBuildingName,
      buildingDestroyed: intel.buildingDestroyed,
      casualtiesKilled: intel.casualtiesKilled,
      casualtiesWounded: intel.casualtiesWounded,
      prevCasualtiesKilled: intel.prevCasualtiesKilled,
      prevCasualtiesWounded: intel.prevCasualtiesWounded,
      firefighterReportStage: intel.firefighterReportStage,
      isNightStrike: intel.isNightStrike,
      altitudeMode: intel.altitudeMode,
      eventKind: intel.eventKind,
      alertSubtype: intel.alertSubtype,
      alertRaionNames: intel.alertRaionNames,
      bearingDeg: intel.bearingDeg,
      raionName: intel.raionName,
      groups: intel.groups,
      countrySummary: intel.countrySummary,
    });
    const viewsNum = (4.2 + Math.random() * 28.5).toFixed(1);
    const post: TelegramPost = {
      id: `tg_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      oblast: intel.oblast,
      country: chMeta.country,
      count: intel.count,
      munitionId: intel.munitionId,
      carrierAircraftId: intel.carrierAircraftId,
      airfieldName: intel.airfieldName,
      ferryTargetAirfieldName: intel.ferryTargetAirfieldName,
      isFerryFlight: intel.isFerryFlight,
      isInterceptorPatrol: intel.isInterceptorPatrol,
      targetCity: intel.targetCity,
      nearCity: intel.nearCity,
      raionName: intel.raionName,
      transitOblast: intel.transitOblast,
      targetBuildingId: intel.targetBuildingId,
      targetBuildingName: intel.targetBuildingName,
      buildingDestroyed: intel.buildingDestroyed,
      casualtiesKilled: intel.casualtiesKilled,
      casualtiesWounded: intel.casualtiesWounded,
      prevCasualtiesKilled: intel.prevCasualtiesKilled,
      prevCasualtiesWounded: intel.prevCasualtiesWounded,
      firefighterReportStage: intel.firefighterReportStage,
      isNightStrike: intel.isNightStrike,
      bearingDeg: intel.bearingDeg,
      altitudeMode: intel.altitudeMode,
      eventKind: intel.eventKind,
      alertSubtype: intel.alertSubtype,
      groups: intel.groups,
      countrySummary: intel.countrySummary,
      text,
      viewsLabel: `${viewsNum}K`,
      simTimeMinutes: simTimeMinutesRef.current,
      timestampMs: Date.now(),
    };
    setTelegramPosts((prev) => [...prev.slice(-179), post]);
    if (!(telegramOpenRef.current && selectedTelegramOblastRef.current === intel.oblast)) {
      setTelegramUnreadByOblast((prev) => ({
        ...prev,
        [intel.oblast]: (prev[intel.oblast] ?? 0) + 1,
      }));
    }
  }, []);

  const handleOpenTelegramChannel = (oblast: string) => {
    setSelectedTelegramOblast(oblast);
    setTelegramUnreadByOblast((prev) => {
      if (!prev[oblast]) return prev;
      const next = { ...prev };
      delete next[oblast];
      return next;
    });
  };

  useEffect(() => {
    if (telegramOpen && selectedTelegramOblast) {
      telegramChatEndRef.current?.scrollIntoView({ behavior: 'auto' });
    }
  }, [telegramOpen, selectedTelegramOblast, telegramPosts.length]);

  const handleClearAll = () => {
    if (gameMode === 'frontline') {
      handleResetFrontline();
      return;
    }
    if (gameMode === 'ai') {
      handleStartGame('ai');
      return;
    }
    lastSavedFingerprintRef.current = null;
    setSandboxExitPromptOpen(false);
    setLaunchers([]);
    setAirfields([]);
    setFerryOrder(null);
    setInTransitFerries([]);
    setAirDefenses([]);
    setBuildings([]);
    setPendingPlacement(null);
    clearSelectionModes();
    setMobileSteerDir(0);
    setFollowCamActive(false);
    setFlightAltitudeCommand(null);
    setEventLog([]);
    setTelegramPosts([]);
    setTelegramUnreadByOblast({});
    setSelectedTelegramOblast(null);
    setStats(EMPTY_STATS);
    syncSimTimeMinutes(INITIAL_SIM_MINUTES);
    setClearSignal((n) => n + 1);
  };

  const handleDeployUkrainePowerGrid = useCallback(() => {
    soundFx.playUiClick('confirm');
    const now = Date.now();
    setBuildings((prev) => {
      const additions: PlacedBuilding[] = [];
      for (let i = 0; i < UKRAINE_POWER_GRID_PRESET.length; i++) {
        const node = UKRAINE_POWER_GRID_PRESET[i];
        const existsNearby = prev.some(
          (b) =>
            b.buildingId === node.buildingId &&
            Math.hypot(b.lat - node.lat, b.lng - node.lng) < 0.08,
        );
        if (existsNearby) continue;
        const spec = BUILDING_BY_ID[node.buildingId];
        additions.push({
          id: `ua_grid_${node.buildingId}_${now}_${i}`,
          buildingId: node.buildingId,
          lat: node.lat,
          lng: node.lng,
          hp: spec.maxHp,
          maxHp: spec.maxHp,
          level: 1,
        });
      }
      return additions.length > 0 ? [...prev, ...additions] : prev;
    });
  }, []);

  const handleAiWaveOrdersConsumed = useCallback(() => {
    setPendingAiWaveOrders([]);
    setPendingAiSorties([]);
  }, []);

  const handleCancelPending = useCallback(() => {
    setPendingPlacement(null);
  }, []);

  const formatSimDateLocalized = useCallback((m: number) => formatSimDateShort(m, lang), [lang]);
  const formatSimClockLocalized = useCallback((m: number) => formatSimClock(m, lang), [lang]);

  const pendingStrikeSpec =
    pendingPlacement?.kind === 'strike' ? getMunitionLocalized(pendingPlacement.id, lang) : null;
  const pendingPvoSpec =
    pendingPlacement?.kind === 'pvo' ? getPvoLocalized(pendingPlacement.id, lang) : null;
  const pendingInfraSpec =
    pendingPlacement?.kind === 'infra' ? getBuildingLocalized(pendingPlacement.id, lang) : null;
  const pendingAirfield = pendingPlacement?.kind === 'airfield';
  const pendingAirfieldUa = pendingPlacement?.kind === 'airfield-ua';
  const pendingShip = pendingPlacement?.kind === 'ship';

  const selectedLaunchers = useMemo(
    () =>
      selectedLauncherIds
        .map((id) => launchers.find((l) => l.id === id))
        .filter((l): l is PlacedLauncher => Boolean(l)),
    [selectedLauncherIds, launchers],
  );
  const selectedLauncher = selectedLaunchers[0] ?? null;
  const selectedSpec = selectedLauncher
    ? getMunitionLocalized(selectedLauncher.munitionId, lang)
    : null;
  const maxSelectedLauncherAmmo = useMemo(
    () =>
      selectedLaunchers.length > 0
        ? Math.max(1, ...selectedLaunchers.map((l) => l.ammo))
        : 1,
    [selectedLaunchers],
  );
  const totalSelectedLauncherAmmo = useMemo(
    () => selectedLaunchers.reduce((sum, l) => sum + l.ammo, 0),
    [selectedLaunchers],
  );
  const anySelectedCanFlyLow = useMemo(
    () => selectedLaunchers.some((l) => MUNITION_BY_ID[l.munitionId].canFlyLow),
    [selectedLaunchers],
  );
  const anySelectedCanAiHunt = useMemo(
    () =>
      selectedLaunchers.some((l) => {
        if (l.ammo <= 0) return false;
        const s = MUNITION_BY_ID[l.munitionId];
        return (
          !s.isRecon &&
          (s.profile === 'prop-drone' || s.profile === 'jet-drone' || s.profile === 'cruise')
        );
      }),
    [selectedLaunchers],
  );
  const selectedPvo = useMemo(
    () =>
      selectedPvoId
        ? airDefenses.find((p) => p.id === selectedPvoId && !p.isAi && p.hp > 0) ?? null
        : null,
    [selectedPvoId, airDefenses],
  );
  const selectedPvoSpec = selectedPvo
    ? getPvoLocalized(selectedPvo.airDefenseId, lang)
    : null;
  useEffect(() => {
    if (!selectedPvoId) return;
    const stillAlive = airDefenses.some(
      (p) => p.id === selectedPvoId && !p.isAi && p.hp > 0,
    );
    if (!stillAlive) {
      setSelectedPvoId(null);
    }
  }, [selectedPvoId, airDefenses]);

  const selectedAirfield = selectedAirfieldId
    ? airfields.find((a) => a.id === selectedAirfieldId) ?? null
    : null;
  const selectedAircraftSpec = selectedAirfield
    ? getAircraftLocalized(selectedAirfield.selectedAircraftId, lang)
    : null;
  const selectedAircraftMissileSpec = selectedAircraftSpec
    ? getMunitionLocalized(selectedAircraftSpec.missileId, lang)
    : null;
  const effectiveRouteLaunchCount = selectedLauncher
    ? Math.max(1, Math.min(routeLaunchCount, maxSelectedLauncherAmmo))
    : 1;

  const handleAiEvadePvoAction = useCallback(() => {
    const primary = selectedLaunchers[0];
    if (!primary) return;
    const text = getUiText(langRef.current);
    if (isPlottingRoute && routeWaypoints.length > 0) {
      const legacyMode = gameModeRef.current === 'ai' ? 'ai' : gameModeRef.current === 'frontline' ? 'frontline' : 'sandbox';
      const circles = buildThreateningPvoCircles(
        primary,
        airDefensesRef.current,
        legacyMode,
      );
      const maxKm = MUNITION_BY_ID[primary.munitionId].maxRangeKm;
      const result = computeAiEvadePvoRoute(
        { lat: primary.lat, lng: primary.lng },
        routeWaypoints,
        circles,
        maxKm,
      );
      setRouteWaypoints(result.waypoints);
      setAiEvadePvo(true);
      soundFx.playUiClick('confirm');
      showWarning(result.clearOfPvo ? text.aiRouteClearMsg : text.aiRouteDirectMsg);
      return;
    }
    setAiEvadePvo((prev) => {
      const next = !prev;
      soundFx.playUiClick('toggle');
      if (next) {
        showWarning(text.aiEvadePvoAutoOn);
      }
      return next;
    });
  }, [selectedLaunchers, isPlottingRoute, routeWaypoints, showWarning]);
  const playerAirfields = airfields.filter((a) => !a.isAi);
  const playerLaunchers = launchers.filter((l) => !l.isAi);
  const playerAirDefenses = airDefenses.filter((p) => !p.isAi);
  const alivePlayerAirDefenses = playerAirDefenses.filter((p) => p.hp > 0);
  const aiEnemyPvo = airDefenses.filter(
    (p) =>
      Boolean(p.isAi) &&
      (gameMode !== 'ai' || (Boolean(p.isRevealed) && !p.decoyPopped && !p.reconDestroyedConfirmed)),
  );
  const aliveAiEnemyPvo = aiEnemyPvo.filter((p) => p.hp > 0);
  const playerBuildings = buildings.filter((b) => !b.isAi);
  const alivePlayerBuildings = playerBuildings.filter((b) => b.hp > 0);
  const aiEnemyBuildings = buildings.filter(
    (b) => Boolean(b.isAi) && (gameMode !== 'ai' || Boolean(b.isRevealed)),
  );
  const aliveAiEnemyBuildings = aiEnemyBuildings.filter((b) => b.hp > 0);
  const visibleAiAirfields = airfields.filter(
    (a) => Boolean(a.isAi) && (gameMode !== 'ai' || Boolean(a.isRevealed)),
  );
  const visibleAiLaunchers = launchers.filter(
    (l) => Boolean(l.isAi) && (gameMode !== 'ai' || Boolean(l.isRevealed)),
  );

  const currentGameDay = Math.floor(Math.max(0, simTimeMinutes) / 1440) + 1;
  const dailyBuildingsUsed = dailyBuilt.day === currentGameDay ? dailyBuilt.count : 0;

  const aiIncomePerSec =
    gameMode === 'ai'
      ? Math.round(
          (alivePlayerBuildings.reduce((sum, b) => {
            const baseInc = getBuildingLevelStats(b.buildingId, b.level ?? 1).incomePerSec;
            const pRatio = powerGrid.buildingPowerById[b.id] ?? 1;
            return sum + baseInc * pRatio;
          }, 0) +
            (alivePlayerBuildings.length === 0 ? 3 : 0)) *
            10,
        ) / 10
      : 0;

  const playerUnitsCount =
    playerLaunchers.length + playerAirfields.length + alivePlayerAirDefenses.length + alivePlayerBuildings.length;

  const totalBuildingsMaxHp = playerBuildings.reduce((sum, b) => sum + b.maxHp, 0);
  const totalBuildingsHp = playerBuildings.reduce((sum, b) => sum + Math.max(0, b.hp), 0);
  const buildingsIntegrityPct =
    totalBuildingsMaxHp > 0 ? Math.round((totalBuildingsHp / totalBuildingsMaxHp) * 100) : 0;

  const interceptAttempts = stats.intercepts + stats.misses;
  const interceptAccuracyPct =
    interceptAttempts > 0 ? Math.round((stats.intercepts / interceptAttempts) * 100) : 0;

  const totalTelegramUnread = Object.values(telegramUnreadByOblast).reduce((sum, n) => sum + n, 0);
  const telegramUnreadUa = UKRAINE_TELEGRAM_CHANNELS.reduce(
    (sum, ch) => sum + (telegramUnreadByOblast[ch.oblast] ?? 0),
    0,
  );
  const telegramUnreadRu = RUSSIA_TELEGRAM_CHANNELS.reduce(
    (sum, ch) => sum + (telegramUnreadByOblast[ch.oblast] ?? 0),
    0,
  );
  const activeTelegramChannel = selectedTelegramOblast
    ? getTelegramChannelByOblast(selectedTelegramOblast)
    : null;
  const activeTelegramMessages = selectedTelegramOblast
    ? telegramPosts.filter((p) => p.oblast === selectedTelegramOblast)
    : [];
  const activeCountryChannels =
    telegramCountryFilter === 'RU' ? RUSSIA_TELEGRAM_CHANNELS : UKRAINE_TELEGRAM_CHANNELS;
  const filteredTelegramChannels = activeCountryChannels.filter((ch) => {
    const q = telegramSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      ch.title.toLowerCase().includes(q) ||
      ch.oblast.toLowerCase().includes(q) ||
      ch.handle.toLowerCase().includes(q)
    );
  }).sort((a, b) => {
    const na = a.isNational ? 1 : 0;
    const nb = b.isNational ? 1 : 0;
    if (na !== nb) return nb - na;
    const ua = telegramUnreadByOblast[a.oblast] ?? 0;
    const ub = telegramUnreadByOblast[b.oblast] ?? 0;
    if (ua !== ub) return ub - ua;
    const la = findLastTelegramPost(telegramPosts, a.oblast)?.timestampMs ?? 0;
    const lb = findLastTelegramPost(telegramPosts, b.oblast)?.timestampMs ?? 0;
    return lb - la;
  });

  if (gameScreen === 'menu') {
    const activePlayerId = leaderboardSessionActive ? playerProfile.playerId : '';
    const myRankIndex =
      leaderboardSessionActive && playerProfile.nickname
        ? leaderboardEntries.findIndex((entry) => entry.playerId === activePlayerId)
        : -1;

    const handleTriggerSantaWish = () => {
      const wishes = t.holidaySantaWishes;
      const msg = wishes[santaWishIdxRef.current % wishes.length];
      santaWishIdxRef.current += 1;
      setSantaWishMsg(msg);
      if (santaWishTimerRef.current !== null) {
        window.clearTimeout(santaWishTimerRef.current);
      }
      santaWishTimerRef.current = window.setTimeout(() => {
        setSantaWishMsg(null);
        santaWishTimerRef.current = null;
      }, 4600);
    };

    return (
      <div className="relative flex h-[100dvh] w-screen flex-col items-center overflow-y-auto overflow-x-hidden bg-[#080D14] text-[#F1F5F9] select-none px-4 pt-16 pb-8 lg:py-8 touch-pan-y">
        {/* Atmospheric Night Winter Sky, Northern Aurora, Warm Glow & Video-Style Snowfall */}
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0"
          style={{
            background:
              'radial-gradient(circle at 92% 8%, rgba(250, 204, 21, 0.24) 0%, rgba(168, 120, 76, 0.10) 26%, rgba(15, 23, 36, 0) 56%), radial-gradient(ellipse at 48% 42%, rgba(22, 58, 74, 0.52) 0%, rgba(11, 20, 34, 0.90) 55%, rgba(6, 10, 17, 0.98) 100%)',
          }}
        />
        <ChristmasAuroraSky />
        <MainMenuSnowfall />
        <SantaSleighFlyby ariaLabel={t.holidaySantaAria} onSantaClick={handleTriggerSantaWish} />
        <TopMusicalGarland mode="twinkle" hintTitle={t.holidayGarlandHint} />

        {santaWishMsg && (
          <div
            role="status"
            aria-live="polite"
            className="pointer-events-none fixed top-16 left-1/2 -translate-x-1/2 z-30 max-w-[90vw] sm:max-w-md rounded-xl border border-[#FACC15]/45 bg-[#11241E]/95 px-4 py-2.5 text-center text-xs sm:text-sm font-medium text-[#FEF9C3] shadow-[0_14px_40px_rgba(0,0,0,0.65)] backdrop-blur-md"
          >
            <span className="inline-flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-[#FACC15] shrink-0" />
              <span>{santaWishMsg}</span>
            </span>
          </div>
        )}
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 flex items-center justify-center overflow-hidden opacity-25"
        >
          <div
            className="menu-radar-sweep h-[135vmax] w-[135vmax] rounded-full"
            style={{
              background:
                'conic-gradient(from 0deg, rgba(234, 179, 8, 0.14) 0deg, rgba(56, 189, 248, 0.06) 22deg, rgba(56, 189, 248, 0) 68deg, rgba(0, 0, 0, 0) 360deg)',
            }}
          />
        </div>
        <svg
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 h-full w-full opacity-55"
          viewBox="0 0 1440 900"
          preserveAspectRatio="xMidYMid slice"
          fill="none"
        >
          <defs>
            <pattern id="menuSatGrid" width="72" height="72" patternUnits="userSpaceOnUse">
              <path d="M 72 0 L 0 0 0 72" stroke="#334155" strokeWidth="0.6" strokeOpacity="0.24" />
            </pattern>
            <radialGradient id="menuCityGlow" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#FBBF24" stopOpacity="0.72" />
              <stop offset="45%" stopColor="#F59E0B" stopOpacity="0.22" />
              <stop offset="100%" stopColor="#F59E0B" stopOpacity="0" />
            </radialGradient>
          </defs>
          <rect width="1440" height="900" fill="url(#menuSatGrid)" />

          {/* Faint Radar Range Rings */}
          <circle cx="720" cy="450" r="185" stroke="#475569" strokeWidth="0.75" strokeOpacity="0.28" />
          <circle cx="720" cy="450" r="340" stroke="#475569" strokeWidth="0.75" strokeOpacity="0.22" strokeDasharray="4 7" />
          <circle cx="720" cy="450" r="515" stroke="#334155" strokeWidth="0.75" strokeOpacity="0.2" />

          {/* Cartographic Contours & Night City Illumination */}
          <path
            d="M 110 245 Q 340 175 560 220 T 990 275 Q 1160 325 1315 415"
            stroke="#64748B"
            strokeWidth="1.1"
            strokeOpacity="0.26"
          />
          <path
            d="M 160 660 C 350 590, 520 695, 725 615 C 905 550, 1040 645, 1220 585"
            stroke="#475569"
            strokeWidth="1"
            strokeOpacity="0.24"
            strokeDasharray="6 6"
          />

          <circle cx="430" cy="275" r="32" fill="url(#menuCityGlow)" />
          <circle cx="430" cy="275" r="2.5" fill="#FDE68A" fillOpacity="0.75" />
          <circle cx="965" cy="290" r="28" fill="url(#menuCityGlow)" />
          <circle cx="965" cy="290" r="2.4" fill="#FDE68A" fillOpacity="0.7" />
          <circle cx="815" cy="495" r="24" fill="url(#menuCityGlow)" />
          <circle cx="815" cy="495" r="2" fill="#FDE68A" fillOpacity="0.65" />
          <circle cx="520" cy="625" r="26" fill="url(#menuCityGlow)" />
          <circle cx="520" cy="625" r="2.2" fill="#FDE68A" fillOpacity="0.65" />
          <circle cx="245" cy="340" r="18" fill="url(#menuCityGlow)" />
          <circle cx="245" cy="340" r="1.8" fill="#FDE68A" fillOpacity="0.55" />
          <circle cx="1110" cy="540" r="20" fill="url(#menuCityGlow)" />
          <circle cx="1110" cy="540" r="1.8" fill="#FDE68A" fillOpacity="0.55" />
        </svg>

        {/* Top Bar Utility Controls: Sound Toggle & Language Switcher */}
        <div className="absolute top-4 right-4 z-20 flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              const nextMuted = !muted;
              setMuted(nextMuted);
              soundFx.setMuted(nextMuted);
              if (!nextMuted) soundFx.playUiClick('tap');
            }}
            aria-label={muted ? t.mutedBtn : t.soundBtn}
            title={muted ? t.mutedBtn : t.soundBtn}
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-emerald-300/25 bg-[#0D1622]/95 text-[#94A3B8] hover:text-white hover:border-[#FACC15]/50 shadow-lg backdrop-blur-sm transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EAB308]"
          >
            {muted ? <VolumeX className="h-4 w-4 text-rose-400" /> : <Volume2 className="h-4 w-4 text-[#EAB308]" />}
          </button>

          <div
            className="flex items-center rounded-xl border border-emerald-300/25 bg-[#0D1622]/95 p-1 shadow-lg backdrop-blur-sm"
            role="group"
            aria-label={t.languageLabel}
          >
            {APP_LANG_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => handleChangeLang(opt.id)}
                className={`rounded-lg px-2.5 py-1 text-[11px] font-mono-tabular font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EAB308] ${
                  lang === opt.id
                    ? 'bg-[#EAB308] text-[#111410]'
                    : 'text-[#94A3B8] hover:text-white hover:bg-white/5'
                }`}
              >
                {opt.short}
              </button>
            ))}
          </div>
        </div>

        <div className="relative z-10 w-full flex flex-col items-center my-auto">
        {menuStep === 'title' ? (
          <div className="relative z-10 w-full max-w-2xl">
            <div className="relative rounded-2xl border border-emerald-300/20 bg-[#0F1724]/92 shadow-[0_30px_90px_rgba(0,0,0,0.82)] backdrop-blur-md overflow-hidden">
              <HeroCardChristmasGarland mode="twinkle" />

              {/* Hero Key-Art Banner with Winter Frost Scrim */}
              <div className="relative h-[195px] sm:h-[232px] w-full overflow-hidden bg-gradient-to-br from-[#19283E] via-[#111C2D] to-[#0A1019]">
                <img
                  src={menuHeroSkyImg}
                  alt={t.appName}
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover object-center"
                />
                <div
                  aria-hidden="true"
                  className="absolute inset-0 bg-gradient-to-t from-[#0F1724] via-[#0F1724]/60 to-[#0B2219]/30"
                />

                <div className="absolute inset-x-0 bottom-0 px-6 pb-5 pt-12 flex flex-col justify-end">
                  <div className="mb-1 flex items-center gap-2 text-[11px] font-mono-tabular font-bold uppercase tracking-[0.14em] text-[#FDE047] drop-shadow-[0_1px_8px_rgba(0,0,0,0.8)]">
                    <Sparkles className="h-3.5 w-3.5 text-[#FACC15] shrink-0" />
                    <span className="truncate">{t.holidaySeasonBanner}</span>
                  </div>
                  <h1
                    className="font-display text-3xl sm:text-5xl font-bold uppercase tracking-wide text-white drop-shadow-[0_2px_16px_rgba(0,0,0,0.8)]"
                    style={{ textWrap: 'balance' }}
                  >
                    {t.appName}
                  </h1>
                  <div className="mt-1.5 flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
                    <p className="max-w-xl text-xs sm:text-sm leading-relaxed text-[#CBD5E1]">
                      {t.tagline}
                    </p>
                    {leaderboardSessionActive && playerProfile.nickname && (
                      <span className="text-xs font-mono-tabular text-[#EAB308] whitespace-nowrap shrink-0">
                        {playerProfile.nickname} · {formatPlayDuration(playerProfile.totalSeconds, lang)}
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {/* Three Festive Christmas-Themed Menu Buttons */}
              <div className="p-5 sm:p-6">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  {/* Primary Action 1: Играть (Golden Gift Ribbon & Holly Berry Style) */}
                  <button
                    type="button"
                    onClick={() => {
                      soundFx.playUiClick('confirm');
                      setMenuStep('modes');
                    }}
                    className="group relative overflow-hidden sm:col-span-2 flex items-center justify-between gap-4 rounded-xl border-t border-white/65 border-b-[3px] border-b-[#92400E] bg-gradient-to-r from-[#FEF08A] via-[#FACC15] to-[#D97706] hover:from-[#FEF9C3] hover:via-[#FDE047] hover:to-[#EAB308] px-5 py-4 text-left text-[#111410] shadow-[0_14px_34px_rgba(234,179,8,0.28)] transition-all duration-200 hover:-translate-y-0.5 active:translate-y-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
                  >
                    {/* Subtle snow-glaze top highlight & crimson ribbon edge */}
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-x-0 top-0 h-2 bg-gradient-to-b from-white/40 to-transparent"
                    />
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute -right-5 -top-5 h-16 w-16 rotate-45 bg-[#DC2626]/20"
                    />

                    <div className="relative z-10 flex items-center gap-4 min-w-0">
                      <div className="flex h-11 w-11 items-center justify-center rounded-lg bg-[#991B1B] border border-[#FEF08A]/55 shadow-inner shrink-0 transition-transform duration-200 group-hover:scale-105 group-hover:-rotate-3">
                        <Play className="h-5 w-5 translate-x-[1px] text-[#FEF08A] fill-[#FEF08A]" />
                      </div>
                      <div className="min-w-0">
                        <span className="block font-display text-2xl sm:text-[26px] font-bold uppercase tracking-wide leading-none text-[#111410]">
                          {t.playBtn}
                        </span>
                        <span className="mt-1 block text-xs font-semibold text-[#1F241C]/85 truncate">
                          {t.playSub}
                        </span>
                      </div>
                    </div>

                    <div className="relative z-10 flex items-center gap-2 shrink-0">
                      {savedSandbox && (
                        <span className="hidden sm:inline text-[11px] font-mono-tabular font-bold text-[#78350F] whitespace-nowrap">
                          {t.sandboxTitle}
                        </span>
                      )}
                      <ButtonHollySprig variant="gold" />
                      <ChevronRight className="h-5 w-5 text-[#111410] transition-transform duration-200 group-hover:translate-x-1" />
                    </div>
                  </button>

                  {/* Secondary Action 2: Лидеры (Evergreen Spruce Pine & Brushed Gold) */}
                  <button
                    type="button"
                    onClick={() => {
                      soundFx.playUiClick('confirm');
                      setMenuStep('leaders');
                    }}
                    className="group relative overflow-hidden flex items-center justify-between gap-3 rounded-xl border border-emerald-400/25 border-b-[3px] border-b-[#052E16] bg-gradient-to-br from-[#112A21] via-[#133226] to-[#0C1E17] hover:from-[#15352A] hover:via-[#173D2E] hover:to-[#0F261D] hover:border-[#FACC15]/55 px-4 py-4 text-left shadow-[0_10px_26px_rgba(0,0,0,0.35)] transition-all duration-200 hover:-translate-y-0.5 active:translate-y-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EAB308]"
                  >
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-x-3 top-0 h-[2px] rounded-full bg-gradient-to-r from-transparent via-white/35 to-transparent"
                    />
                    <div className="flex items-center gap-3.5 min-w-0">
                      <div className="flex h-11 w-11 items-center justify-center rounded-lg border border-[#FACC15]/35 bg-[#7F1D1D]/70 shrink-0 transition-transform duration-200 group-hover:scale-105">
                        <Trophy className="h-5 w-5 text-[#FDE047]" />
                      </div>
                      <div className="min-w-0">
                        <span className="block text-base font-bold tracking-tight text-white truncate">
                          {t.leadersTitle}
                        </span>
                        <span className="mt-0.5 block text-xs text-emerald-100/70 truncate">
                          {t.leadersSub}
                        </span>
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <ButtonHollySprig variant="pine" />
                      <ChevronRight className="h-4 w-4 text-emerald-200/60 group-hover:text-[#FACC15] transition-all duration-200 group-hover:translate-x-0.5 shrink-0" />
                    </div>
                  </button>

                  {/* Secondary Action 3: Наш Telegram-канал (Frosted Winter Ice & Midnight Sapphire) */}
                  <a
                    href="https://t.me/dronelines"
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => soundFx.playUiClick('confirm')}
                    className="group relative overflow-hidden flex items-center justify-between gap-3 rounded-xl border border-sky-300/25 border-b-[3px] border-b-[#082F49] bg-gradient-to-br from-[#10243C] via-[#132C4A] to-[#0B192B] hover:from-[#142D4B] hover:via-[#17365B] hover:to-[#0E2138] hover:border-sky-300/65 px-4 py-4 text-left shadow-[0_10px_26px_rgba(0,0,0,0.35)] transition-all duration-200 hover:-translate-y-0.5 active:translate-y-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
                  >
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-x-3 top-0 h-[2px] rounded-full bg-gradient-to-r from-transparent via-sky-100/50 to-transparent"
                    />
                    <div className="flex items-center gap-3.5 min-w-0">
                      <div className="flex h-11 w-11 items-center justify-center rounded-lg border border-sky-200/35 bg-[#123357] shrink-0 transition-transform duration-200 group-hover:scale-105">
                        <span className="flex h-6 w-6 items-center justify-center rounded-md bg-[#229ED9] text-white shadow">
                          <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 -translate-x-[0.5px] fill-current" aria-hidden="true">
                            <path d="M9.78 18.65l.28-4.23 7.68-6.92c.34-.31-.07-.46-.52-.19L7.74 13.3 3.64 12c-.88-.25-.89-.86.2-1.3l15.97-6.16c.73-.33 1.43.18 1.15 1.3l-2.72 12.81c-.19.91-.74 1.13-1.5.71L12.6 16.3l-1.99 1.93c-.23.23-.42.42-.83.42z" />
                          </svg>
                        </span>
                      </div>
                      <div className="min-w-0">
                        <span className="block text-base font-bold tracking-tight text-white truncate">
                          {t.telegramChannelTitle}
                        </span>
                        <span className="mt-0.5 block text-xs text-sky-100/70 truncate">
                          {t.telegramChannelSub}
                        </span>
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <ButtonHollySprig variant="frost" />
                      <ArrowUpRight className="h-4 w-4 text-sky-200/60 group-hover:text-sky-300 transition-all duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 shrink-0" />
                    </div>
                  </a>
                </div>
              </div>
            </div>
          </div>
        ) : menuStep === 'leaders' ? (
          <div className="relative z-10 w-full max-w-2xl rounded-2xl border border-emerald-300/20 bg-[#111722]/95 shadow-[0_28px_72px_rgba(0,0,0,0.72)] overflow-hidden">
            <SubmenuChristmasTrim />
            {/* Top Navigation Row */}
            <div className="flex items-center justify-between gap-4 border-b border-white/10 bg-[#0E131D] px-6 py-4">
              <div className="flex items-center gap-3 min-w-0">
                <button
                  type="button"
                  onClick={() => {
                    soundFx.playUiClick('back');
                    setMenuStep('title');
                  }}
                  aria-label={t.back}
                  className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/10 bg-[#171F2C] hover:border-[#EAB308]/60 text-slate-200 transition-colors shrink-0 cursor-pointer"
                >
                  <ArrowLeft className="h-4 w-4" />
                </button>
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/10 bg-[#212B3B] shrink-0">
                    <Trophy className="h-4 w-4 text-[#EAB308]" />
                  </div>
                  <div className="min-w-0">
                    <h1 className="font-display text-2xl font-bold uppercase tracking-wide text-white truncate">
                      {t.leadersTitle}
                    </h1>
                    <p className="text-xs text-[#94A3B8] truncate">
                      {t.leadersSub}
                    </p>
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  soundFx.playUiClick('tap');
                  void refreshLeaderboard();
                }}
                aria-label={t.leadersTitle}
                className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/10 bg-[#171F2C] hover:border-white/25 text-slate-300 hover:text-white transition-colors shrink-0 cursor-pointer"
              >
                <RefreshCw className={`h-4 w-4 ${leaderboardLoading ? 'animate-spin' : ''}`} />
              </button>
            </div>

            <div className="p-6 space-y-4">
              {/* Password Account Panel (Create / Login / Active Switch) — No Email Required */}
              {leaderboardSessionActive && playerProfile.nickname && !creatingAnotherAccount ? (
                <div className="rounded-xl border border-white/10 bg-[#151C28] p-4 space-y-3.5">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-emerald-400/25 bg-emerald-500/10 shrink-0">
                        <Lock className="h-4 w-4 text-emerald-400" />
                      </div>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2 min-w-0">
                          <span className="text-base font-bold text-white truncate">
                            {playerProfile.nickname}
                          </span>
                          <span className="text-[11px] font-mono-tabular font-semibold text-emerald-400 whitespace-nowrap shrink-0">
                            · {t.passwordProtectedBadge}
                          </span>
                        </div>
                        <div className="mt-0.5 flex items-center gap-1.5 text-xs text-[#94A3B8] font-mono-tabular">
                          <Clock className="h-3.5 w-3.5 text-[#EAB308] shrink-0" />
                          <span>{t.yourPlaytimeLabel}:</span>
                          <strong className="text-white">
                            {formatPlayDuration(playerProfile.totalSeconds, lang)}
                          </strong>
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <button
                        type="button"
                        disabled={authBusy}
                        onClick={() => {
                          soundFx.playUiClick('confirm');
                          setAuthStatusMsg(null);
                          setDeleteConfirmOpen(false);
                          setNicknameDraft('');
                          setPasswordDraft('');
                          setAuthMode('register');
                          setCreatingAnotherAccount(true);
                        }}
                        className="flex items-center justify-center gap-1.5 rounded-xl bg-[#EAB308] hover:bg-[#FACC15] disabled:opacity-45 px-3.5 py-2 text-xs font-bold text-[#111410] transition-colors cursor-pointer whitespace-nowrap shrink-0"
                      >
                        <UserPlus className="h-3.5 w-3.5 shrink-0" />
                        <span>{t.switchOrCreateNickBtn}</span>
                      </button>

                      <button
                        type="button"
                        disabled={authBusy}
                        onClick={() => void handleLogoutPasswordAccount()}
                        className="flex items-center justify-center gap-1.5 rounded-xl border border-white/10 bg-[#1D2736] hover:bg-[#243043] disabled:opacity-45 px-3.5 py-2 text-xs font-semibold text-slate-200 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                      >
                        <LogOut className="h-3.5 w-3.5 text-slate-300 shrink-0" />
                        <span>{t.logoutBtn}</span>
                      </button>

                      {!deleteConfirmOpen ? (
                        <button
                          type="button"
                          disabled={authBusy}
                          onClick={() => {
                            soundFx.playUiClick('tap');
                            setDeleteConfirmOpen(true);
                          }}
                          title={t.deleteAccountBtn}
                          aria-label={t.deleteAccountBtn}
                          className="flex items-center justify-center gap-1.5 rounded-xl border border-rose-500/35 bg-rose-500/10 hover:bg-rose-500/20 disabled:opacity-45 px-3 py-2 text-xs font-semibold text-rose-300 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                        >
                          <Trash2 className="h-3.5 w-3.5 shrink-0" />
                          <span>{t.deleteAccountBtn}</span>
                        </button>
                      ) : (
                        <div className="flex items-center gap-1.5 rounded-xl border border-rose-500/40 bg-rose-500/10 px-2.5 py-1.5">
                          <span className="text-[11px] font-medium text-rose-200 whitespace-nowrap">
                            {t.deleteConfirmPrompt(playerProfile.nickname)}
                          </span>
                          <button
                            type="button"
                            disabled={authBusy}
                            onClick={() => void handleDeletePasswordAccount()}
                            className="rounded-lg bg-rose-500 hover:bg-rose-400 px-2.5 py-1 text-[11px] font-bold text-white transition-colors cursor-pointer whitespace-nowrap"
                          >
                            {t.deleteConfirmYes}
                          </button>
                          <button
                            type="button"
                            disabled={authBusy}
                            onClick={() => setDeleteConfirmOpen(false)}
                            className="rounded-lg border border-white/10 bg-[#171F2C] hover:bg-[#212B3B] px-2.5 py-1 text-[11px] font-semibold text-slate-200 transition-colors cursor-pointer whitespace-nowrap"
                          >
                            {t.deleteConfirmCancel}
                          </button>
                        </div>
                      )}
                    </div>
                  </div>

                  <p className="text-[11px] leading-relaxed text-[#8A98AA]">
                    {t.activeAccountNote}
                  </p>

                  {authStatusMsg && (
                    <p
                      className={`text-xs font-medium ${
                        authStatusMsg.tone === 'ok' ? 'text-emerald-400' : 'text-[#FACC15]'
                      }`}
                    >
                      {authStatusMsg.text}
                    </p>
                  )}
                </div>
              ) : (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    void handleSubmitPasswordAuth();
                  }}
                  className="rounded-xl border border-white/10 bg-[#151C28] p-4 space-y-3"
                >
                  {/* Keep old account info banner when creating/logging into another account */}
                  {creatingAnotherAccount && playerProfile.nickname && (
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-emerald-400/25 bg-emerald-500/10 px-3 py-2">
                      <span className="text-[11px] leading-relaxed text-emerald-200">
                        {t.keepOldAccountNote(
                          playerProfile.nickname,
                          formatPlayDuration(playerProfile.totalSeconds, lang),
                        )}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          soundFx.playUiClick('back');
                          setCreatingAnotherAccount(false);
                          setAuthStatusMsg(null);
                        }}
                        className="rounded-lg border border-white/15 bg-[#171F2C] hover:bg-[#212B3B] px-2.5 py-1 text-[11px] font-semibold text-slate-100 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                      >
                        {t.cancelCreateAnotherBtn}
                      </button>
                    </div>
                  )}

                  {/* Mode Switcher: Create Account vs Sign In */}
                  <div className="flex items-center gap-1.5 rounded-xl border border-white/10 bg-[#0D131D] p-1">
                    <button
                      type="button"
                      onClick={() => {
                        soundFx.playUiClick('tap');
                        setAuthMode('register');
                        setAuthStatusMsg(null);
                      }}
                      className={`flex-1 flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                        authMode === 'register'
                          ? 'bg-[#EAB308] text-[#111410] font-bold'
                          : 'text-[#94A3B8] hover:text-white hover:bg-white/5'
                      }`}
                    >
                      <UserPlus className="h-3.5 w-3.5 shrink-0" />
                      <span>{t.authTabRegister}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        soundFx.playUiClick('tap');
                        setAuthMode('login');
                        setAuthStatusMsg(null);
                      }}
                      className={`flex-1 flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                        authMode === 'login'
                          ? 'bg-[#EAB308] text-[#111410] font-bold'
                          : 'text-[#94A3B8] hover:text-white hover:bg-white/5'
                      }`}
                    >
                      <KeyRound className="h-3.5 w-3.5 shrink-0" />
                      <span>{t.authTabLogin}</span>
                    </button>
                  </div>

                  {/* Nickname + Password Fields */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1.5">
                      <label
                        htmlFor="leaderboard-nickname-input"
                        className="block text-xs font-semibold text-slate-200"
                      >
                        {t.nicknameLabel}
                      </label>
                      <div className="flex gap-2">
                        <input
                          id="leaderboard-nickname-input"
                          type="text"
                          maxLength={24}
                          autoComplete="username"
                          value={nicknameDraft}
                          onChange={(e) => {
                            setNicknameDraft(e.target.value);
                            if (authStatusMsg) setAuthStatusMsg(null);
                          }}
                          placeholder={t.nicknamePlaceholder}
                          className="flex-1 min-w-0 rounded-xl border border-white/10 bg-[#0D131D] px-3.5 py-2.5 text-sm text-white placeholder:text-[#64748B] focus:border-[#EAB308]/60 focus:outline-none"
                        />
                        {authMode === 'register' && (
                          <button
                            type="button"
                            onClick={handleRandomNickname}
                            title={t.randomNickBtn}
                            aria-label={t.randomNickBtn}
                            className="flex items-center justify-center rounded-xl border border-white/10 bg-[#1D2736] hover:bg-[#243043] px-3 py-2.5 text-xs font-semibold text-slate-200 transition-colors cursor-pointer shrink-0"
                          >
                            <Dices className="h-4 w-4 text-[#EAB308]" />
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <label
                        htmlFor="leaderboard-password-input"
                        className="block text-xs font-semibold text-slate-200"
                      >
                        {t.passwordLabel}
                      </label>
                      <div className="relative">
                        <input
                          id="leaderboard-password-input"
                          type={showPassword ? 'text' : 'password'}
                          maxLength={64}
                          autoComplete={authMode === 'register' ? 'new-password' : 'current-password'}
                          value={passwordDraft}
                          onChange={(e) => {
                            setPasswordDraft(e.target.value);
                            if (authStatusMsg) setAuthStatusMsg(null);
                          }}
                          placeholder={t.passwordPlaceholder}
                          className="w-full rounded-xl border border-white/10 bg-[#0D131D] pl-3.5 pr-10 py-2.5 text-sm text-white placeholder:text-[#64748B] focus:border-[#EAB308]/60 focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword((prev) => !prev)}
                          aria-label={showPassword ? 'Hide password' : 'Show password'}
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 flex h-7 w-7 items-center justify-center rounded-lg text-[#94A3B8] hover:text-white transition-colors cursor-pointer"
                        >
                          {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                        </button>
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pt-0.5">
                    <p className="text-[11px] text-[#7D8A99]">
                      {authMode === 'register' ? t.passwordHint : t.clickRowHint}
                    </p>
                    <button
                      type="submit"
                      disabled={authBusy || !sanitizeNicknameInput(nicknameDraft) || !isValidPasswordInput(passwordDraft)}
                      className="flex items-center justify-center gap-1.5 rounded-xl bg-[#EAB308] hover:bg-[#FACC15] disabled:opacity-45 disabled:pointer-events-none px-4 py-2.5 text-xs font-bold text-[#111410] transition-colors cursor-pointer whitespace-nowrap shrink-0"
                    >
                      {authMode === 'register' ? (
                        <Check className="h-4 w-4 shrink-0" />
                      ) : (
                        <KeyRound className="h-4 w-4 shrink-0" />
                      )}
                      <span>{authMode === 'register' ? t.registerBtn : t.loginBtn}</span>
                    </button>
                  </div>

                  {authStatusMsg && (
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-white/10 bg-[#0D131D] px-3 py-2">
                      <p
                        className={`text-xs font-medium ${
                          authStatusMsg.tone === 'ok' ? 'text-emerald-400' : 'text-[#FACC15]'
                        }`}
                      >
                        {authStatusMsg.text}
                      </p>
                      {authStatusMsg.quickAction && (
                        <button
                          type="button"
                          onClick={() => {
                            soundFx.playUiClick('tap');
                            setAuthMode(authStatusMsg.quickAction!);
                            setAuthStatusMsg(null);
                          }}
                          className="text-xs font-bold text-[#EAB308] hover:text-[#FACC15] transition-colors cursor-pointer whitespace-nowrap"
                        >
                          {authStatusMsg.quickAction === 'login' ? t.goToLoginAction : t.goToRegisterAction}
                        </button>
                      )}
                    </div>
                  )}
                </form>
              )}

              {/* Leaderboard Table */}
              <div className="rounded-xl border border-white/10 bg-[#151C28] overflow-hidden">
                <div className="grid grid-cols-[48px_1fr_auto] items-center gap-3 border-b border-white/10 bg-[#101620] px-4 py-2.5 text-[11px] font-semibold uppercase tracking-wider text-[#94A3B8]">
                  <span>#</span>
                  <span>{t.playerCol}</span>
                  <span className="text-right">{t.playtimeCol}</span>
                </div>

                {leaderboardEntries.length === 0 ? (
                  <div className="px-4 py-8 text-center text-xs leading-relaxed text-[#94A3B8]">
                    {t.leadersEmpty}
                  </div>
                ) : (
                  <div className="max-h-[280px] overflow-y-auto tac-scroll divide-y divide-white/5">
                    {leaderboardEntries.map((entry, idx) => {
                      const isMe = Boolean(activePlayerId) && entry.playerId === activePlayerId;
                      const rankColor =
                        idx === 0
                          ? 'text-[#FACC15]'
                          : idx === 1
                            ? 'text-slate-200'
                            : idx === 2
                              ? 'text-amber-500'
                              : 'text-[#64748B]';
                      const canSelectForLogin = !leaderboardSessionActive || creatingAnotherAccount;
                      return (
                        <div
                          key={entry.playerId}
                          onClick={() => {
                            if (!canSelectForLogin) return;
                            soundFx.playUiClick('tap');
                            setAuthMode('login');
                            setNicknameDraft(entry.nickname);
                            setAuthStatusMsg(null);
                          }}
                          className={`grid grid-cols-[48px_1fr_auto] items-center gap-3 px-4 py-3 text-sm transition-colors ${
                            isMe
                              ? 'bg-[#EAB308]/10'
                              : canSelectForLogin
                                ? 'hover:bg-white/[0.05] cursor-pointer'
                                : 'hover:bg-white/[0.03]'
                          }`}
                        >
                          <span className={`font-mono-tabular font-bold ${rankColor}`}>
                            {idx + 1}
                          </span>
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="font-semibold text-white truncate">
                              {entry.nickname}
                            </span>
                            {isMe && (
                              <span className="text-[11px] font-mono-tabular font-bold text-[#FACC15] shrink-0">
                                · {t.youBadge}
                              </span>
                            )}
                          </div>
                          <span className="font-mono-tabular text-xs sm:text-sm font-semibold text-slate-200 text-right whitespace-nowrap shrink-0">
                            {formatPlayDuration(entry.totalSeconds, lang)}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {myRankIndex >= 0 && (
                <div className="flex items-center justify-between text-xs text-[#94A3B8] px-1 font-mono-tabular">
                  <span>{playerProfile.nickname}</span>
                  <span>#{myRankIndex + 1} · {formatPlayDuration(playerProfile.totalSeconds, lang)}</span>
                </div>
              )}

              <p className="text-[11px] text-[#7D8A99] px-0.5">
                {t.leadersHint}
              </p>
            </div>
          </div>
        ) : (
          <div className="relative z-10 w-full max-w-6xl rounded-2xl border border-emerald-300/20 bg-[#111722]/95 shadow-[0_30px_80px_rgba(0,0,0,0.75)] overflow-hidden">
            <SubmenuChristmasTrim />
            {/* Header Bar */}
            <div className="flex items-center gap-3.5 border-b border-white/10 bg-[#0D131D] px-5 sm:px-6 py-4">
              <button
                type="button"
                onClick={() => {
                  soundFx.playUiClick('back');
                  setMenuStep('title');
                }}
                aria-label={t.back}
                className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/10 bg-[#171F2C] hover:border-[#EAB308]/60 text-slate-200 transition-colors shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EAB308]"
              >
                <ArrowLeft className="h-4 w-4" />
              </button>
              <div className="min-w-0">
                <h1 className="font-display text-2xl sm:text-3xl font-bold uppercase tracking-wide text-white leading-none truncate">
                  {t.chooseMode}
                </h1>
                <p className="mt-1 text-xs text-[#94A3B8] truncate">
                  {t.chooseModeSub}
                </p>
              </div>
            </div>

            {/* Three Tactical Modes: Песочница, Против ИИ & Фронт */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-5 p-5 sm:p-6 items-stretch">
              {savedSandbox ? (
                <div className="flex flex-col rounded-xl border border-teal-400/35 bg-[#141C28] overflow-hidden shadow-[0_14px_34px_rgba(0,0,0,0.4)]">
                  <div className="relative h-40 sm:h-44 w-full overflow-hidden bg-[#0E1520]">
                    <img
                      src={modeSandboxMapImg}
                      alt={t.sandboxTitle}
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover object-center"
                    />
                    <div
                      aria-hidden="true"
                      className="absolute inset-0 bg-gradient-to-t from-[#141C28] via-[#141C28]/45 to-black/15"
                    />
                    <div className="absolute inset-x-0 bottom-0 px-5 pb-3 pt-8 flex items-end justify-between gap-3">
                      <h2 className="font-display text-2xl sm:text-3xl font-bold uppercase tracking-wide text-white leading-none drop-shadow">
                        {t.sandboxTitle}
                      </h2>
                      <span className="text-[11px] font-mono-tabular text-teal-300 whitespace-nowrap shrink-0">
                        {t.sandboxSavedPrefix} {formatSavedAtLabel(savedSandbox.savedAt, lang)}
                      </span>
                    </div>
                  </div>

                  <div className="flex-1 flex flex-col justify-between p-5 pt-2.5">
                    <div>
                      <p className="text-xs sm:text-[13px] leading-relaxed text-[#CBD5E1]">
                        {t.sandboxSavedDesc}
                      </p>

                      <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-white/10 pt-3 text-xs font-mono-tabular text-[#94A3B8]">
                        <span>
                          {t.launchersShort} <strong className="text-white">{savedSandbox.launchers.length}</strong>
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>
                          {t.pvoShort} <strong className="text-teal-300">{savedSandbox.airDefenses.length}</strong>
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>
                          {t.objectsShort} <strong className="text-white">{savedSandbox.buildings.length}</strong>
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>
                          {t.airfieldsShort} <strong className="text-white">{savedSandbox.airfields.length}</strong>
                        </span>
                      </div>
                    </div>

                    <div className="mt-5 flex flex-col gap-2">
                      <button
                        type="button"
                        onClick={handleResumeSavedSandbox}
                        className="w-full flex items-center justify-between gap-2 rounded-lg bg-teal-400 hover:bg-teal-300 text-[#091215] font-bold text-sm px-4 py-2.5 transition-colors cursor-pointer"
                      >
                        <span>{t.sandboxResumeBtn.replace(' →', '')}</span>
                        <ChevronRight className="h-4 w-4 shrink-0" />
                      </button>
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => handleStartGame('sandbox')}
                          className="flex items-center justify-center rounded-lg border border-white/10 bg-[#1B2433] hover:border-teal-400/50 text-slate-200 text-xs font-semibold px-3 py-2 transition-colors cursor-pointer"
                        >
                          {t.sandboxNewMapBtn}
                        </button>
                        <button
                          type="button"
                          onClick={handleDeleteSavedSandbox}
                          className="flex items-center justify-center gap-1.5 rounded-lg border border-rose-500/25 bg-[#1F171C] hover:border-rose-500/60 text-rose-300 text-xs font-semibold px-3 py-2 transition-colors cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5 shrink-0" />
                          <span>{t.deleteBtn}</span>
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => handleStartGame('sandbox')}
                  className="group flex flex-col rounded-xl border border-white/10 bg-[#141C28] hover:border-teal-400/55 text-left overflow-hidden shadow-[0_14px_34px_rgba(0,0,0,0.4)] transition-all duration-200 hover:-translate-y-0.5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-400"
                >
                  <div className="relative h-40 sm:h-44 w-full overflow-hidden bg-[#0E1520]">
                    <img
                      src={modeSandboxMapImg}
                      alt={t.sandboxTitle}
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover object-center transition-transform duration-300 group-hover:scale-[1.04]"
                    />
                    <div
                      aria-hidden="true"
                      className="absolute inset-0 bg-gradient-to-t from-[#141C28] via-[#141C28]/45 to-black/15"
                    />
                    <div className="absolute inset-x-0 bottom-0 px-5 pb-3 pt-8">
                      <h2 className="font-display text-2xl sm:text-3xl font-bold uppercase tracking-wide text-white leading-none drop-shadow">
                        {t.sandboxTitle}
                      </h2>
                    </div>
                  </div>

                  <div className="flex-1 w-full flex flex-col justify-between p-5 pt-2.5">
                    <div>
                      <p className="text-xs sm:text-[13px] leading-relaxed text-[#CBD5E1]">
                        {t.sandboxDesc}
                      </p>
                      <p className="mt-3 text-xs font-mono-tabular text-[#94A3B8]">
                        {t.sandboxTag1} · <span className="text-teal-300">{t.sandboxTag2}</span>
                      </p>
                    </div>

                    <div className="mt-5 w-full flex items-center justify-between gap-2 rounded-lg border border-teal-400/35 bg-teal-400/12 group-hover:bg-teal-400 group-hover:text-[#091215] px-4 py-2.5 text-sm font-bold text-teal-200 transition-colors">
                      <span>{t.sandboxOpenMap.replace(' →', '')}</span>
                      <ChevronRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5 shrink-0" />
                    </div>
                  </div>
                </button>
              )}

              <button
                type="button"
                onClick={() => handleStartGame('ai')}
                className="group flex flex-col rounded-xl border border-white/10 bg-[#141C28] hover:border-[#EAB308]/60 text-left overflow-hidden shadow-[0_14px_34px_rgba(0,0,0,0.4)] transition-all duration-200 hover:-translate-y-0.5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EAB308]"
              >
                <div className="relative h-40 sm:h-44 w-full overflow-hidden bg-[#0E1520]">
                  <img
                    src={modeAiDefenseImg}
                    alt={t.aiTitle}
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover object-center transition-transform duration-300 group-hover:scale-[1.04]"
                  />
                  <div
                    aria-hidden="true"
                    className="absolute inset-0 bg-gradient-to-t from-[#141C28] via-[#141C28]/45 to-black/15"
                  />
                  <div className="absolute inset-x-0 bottom-0 px-5 pb-3 pt-8">
                    <h2 className="font-display text-2xl sm:text-3xl font-bold uppercase tracking-wide text-white leading-none drop-shadow">
                      {t.aiTitle}
                    </h2>
                  </div>
                </div>

                <div className="flex-1 w-full flex flex-col justify-between p-5 pt-2.5">
                  <div>
                    <p className="text-xs sm:text-[13px] leading-relaxed text-[#CBD5E1]">
                      {t.aiZeroStartDesc(AI_STARTING_MONEY, MAX_DAILY_BUILDINGS)}
                    </p>
                    <p className="mt-3 text-xs font-mono-tabular text-[#94A3B8]">
                      {t.aiStartBudget(AI_STARTING_MONEY)} · <span className="text-[#EAB308]">{t.aiIncomeTag}</span>
                    </p>
                  </div>

                  <div className="mt-5 w-full flex items-center justify-between gap-2 rounded-lg bg-[#EAB308] group-hover:bg-[#FACC15] px-4 py-2.5 text-sm font-bold text-[#111410] transition-colors">
                    <span>{t.aiStartBtn.replace(' →', '')}</span>
                    <ChevronRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5 shrink-0" />
                  </div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => handleStartGame('frontline')}
                className="group flex flex-col rounded-xl border border-white/10 bg-[#141C28] hover:border-sky-400/65 text-left overflow-hidden shadow-[0_14px_34px_rgba(0,0,0,0.4)] transition-all duration-200 hover:-translate-y-0.5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
              >
                <div className="relative h-40 sm:h-44 w-full overflow-hidden bg-[#0E1520]">
                  <img
                    src={modeSandboxMapImg}
                    alt={t.frontlineTitle}
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover object-center transition-transform duration-300 group-hover:scale-[1.04] hue-rotate-15 contrast-125"
                  />
                  {/* Blue vs Red tactical split overlay */}
                  <div
                    aria-hidden="true"
                    className="absolute inset-0"
                    style={{
                      background:
                        'linear-gradient(122deg, rgba(37,99,235,0.42) 0%, rgba(37,99,235,0.28) 46%, rgba(122,130,142,0.50) 49.5%, rgba(195,24,24,0.38) 53%, rgba(195,24,24,0.48) 100%)',
                    }}
                  />
                  <div
                    aria-hidden="true"
                    className="absolute inset-0 bg-gradient-to-t from-[#141C28] via-[#141C28]/45 to-black/15"
                  />
                  <div className="absolute inset-x-0 bottom-0 px-5 pb-3 pt-8 flex items-end justify-between gap-2">
                    <h2 className="font-display text-2xl sm:text-3xl font-bold uppercase tracking-wide text-white leading-none drop-shadow">
                      {t.frontlineTitle}
                    </h2>
                    <Swords className="h-5 w-5 text-sky-300 shrink-0 drop-shadow" />
                  </div>
                </div>

                <div className="flex-1 w-full flex flex-col justify-between p-5 pt-2.5">
                  <div>
                    <p className="text-xs sm:text-[13px] leading-relaxed text-[#CBD5E1]">
                      {t.frontlineDesc}
                    </p>
                    <p className="mt-3 text-xs font-mono-tabular text-[#94A3B8]">
                      {t.frontlineTag1} · <span className="text-sky-300">{t.frontlineTag2}</span>
                    </p>
                  </div>

                  <div className="mt-5 w-full flex items-center justify-between gap-2 rounded-lg border border-sky-400/40 bg-sky-500/18 group-hover:bg-sky-400 group-hover:text-[#08111E] px-4 py-2.5 text-sm font-bold text-sky-100 transition-colors">
                    <span>{t.frontlineOpenBtn}</span>
                    <ChevronRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5 shrink-0" />
                  </div>
                </div>
              </button>
            </div>
          </div>
        )}
        </div>
        {mapLoadingActive && (
          <TacticalLoadingOverlay
            variant="map"
            mode={mapLoadingMode}
            lang={lang}
            progress={mapLoadingProgress}
            visible={!mapLoadingFadeOut}
          />
        )}
        {bootLoading && (
          <TacticalLoadingOverlay
            variant="boot"
            lang={lang}
            progress={bootProgress}
            visible={!bootFadeOut}
          />
        )}
      </div>
    );
  }

  const sandboxExitModal = sandboxExitPromptOpen ? (
    <div
      onClick={() => setSandboxExitPromptOpen(false)}
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-labelledby="sandbox-exit-modal-title"
        className="w-full max-w-md rounded-lg border border-white/15 bg-[#0F151E] shadow-2xl overflow-hidden text-slate-100"
      >
        <div className="flex items-center justify-between gap-2 border-b border-white/10 bg-[#090D12] px-4 py-3">
          <div className="flex items-center gap-2 min-w-0">
            <Save className="h-4 w-4 text-emerald-400 shrink-0" />
            <h2
              id="sandbox-exit-modal-title"
              className="text-sm font-bold text-slate-100 truncate"
            >
              {t.exitModalTitle}
            </h2>
          </div>
          <button
            type="button"
            onClick={() => setSandboxExitPromptOpen(false)}
            aria-label={t.cancelBtn}
            className="flex h-7 w-7 items-center justify-center rounded border border-white/10 bg-[#161F2C] text-slate-400 hover:text-white cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-4 space-y-3.5">
          <p className="text-xs leading-relaxed text-slate-300">
            {t.exitModalBody}
          </p>

          <div className="grid grid-cols-2 gap-2 rounded border border-white/10 bg-[#090D12] px-3 py-2.5 text-xs font-mono-tabular text-slate-300">
            <span>
              {t.launchersShort}: <strong className="text-slate-100">{playerLaunchers.length}</strong>
            </span>
            <span>
              {t.pvoShort}: <strong className="text-emerald-300">{alivePlayerAirDefenses.length}</strong>
            </span>
            <span>
              {t.objectsShort}: <strong className="text-slate-100">{alivePlayerBuildings.length}</strong>
            </span>
            <span>
              {t.airfieldsShort}: <strong className="text-slate-100">{playerAirfields.length}</strong>
            </span>
          </div>

          <div className="flex flex-col gap-2 pt-0.5">
            <button
              type="button"
              onClick={() => {
                handleSaveCurrentSandbox({ silent: true });
                handleReturnToMenu();
              }}
              className="w-full flex items-center justify-center gap-2 rounded bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-sm py-2.5 px-4 transition-colors cursor-pointer"
            >
              <Save className="h-4 w-4 shrink-0" />
              <span>{t.saveAndExit}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                soundFx.playUiClick('back');
                handleReturnToMenu();
              }}
              className="w-full flex items-center justify-center rounded border border-red-500/45 bg-red-950/30 hover:bg-red-950/55 hover:border-red-400 text-rose-200 font-semibold text-sm py-2.5 px-4 transition-colors cursor-pointer"
            >
              {t.exitWithoutSave}
            </button>
            <button
              type="button"
              onClick={() => setSandboxExitPromptOpen(false)}
              className="w-full flex items-center justify-center rounded border border-slate-700 bg-[#0E1726] hover:border-slate-500 text-slate-200 font-medium text-sm py-2 px-4 transition-colors cursor-pointer"
            >
              {t.cancelBtn}
            </button>
          </div>
        </div>
      </div>
    </div>
  ) : null;

  const airfieldModalNode =
    selectedAirfield && !selectedAirfield.isAi && airfieldModalTab !== null ? (
      <AirfieldModal
        airfield={selectedAirfield}
        allAirfields={airfields}
        inTransitFerries={inTransitFerries.filter((f) => f.toAirfieldId === selectedAirfield.id)}
        activeTab={airfieldModalTab}
        onChangeTab={setAirfieldModalTab}
        onClose={handleCancelAirfieldSelection}
        gameMode={gameMode === 'ai' ? 'ai' : gameMode === 'frontline' ? 'frontline' : 'sandbox'}
        money={money}
        lang={lang}
        onOrderAircraft={handleOrderAirfieldAircraft}
        onOrderMissiles={handleOrderAirfieldMissiles}
        onSelectSortieForAttack={handleSelectSortieForAttack}
        onFerryAircraft={handleFerryAircraft}
        onTransferMissiles={handleTransferMissiles}
      />
    ) : null;

  const gerberaWarheadSpec = MUNITION_BY_ID['gerbera-warhead'];
  const gerberaFoamSpec = MUNITION_BY_ID['gerbera-foam'];
  const gerberaWarheadCost = gerberaWarheadSpec.cost ?? 145;
  const gerberaFoamCost = gerberaFoamSpec.cost ?? 55;
  const gerbera2WarheadSpec = MUNITION_BY_ID['gerbera-2'];
  const gerbera2FoamSpec = MUNITION_BY_ID['gerbera-2-foam'];
  const gerbera2WarheadCost = gerbera2WarheadSpec.cost ?? 185;
  const gerbera2FoamCost = gerbera2FoamSpec.cost ?? 75;

  const isV2Modal = gerberaConfigKind === 'gerbera-2';
  const activeWarheadId: MunitionId = isV2Modal ? 'gerbera-2' : 'gerbera-warhead';
  const activeFoamId: MunitionId = isV2Modal ? 'gerbera-2-foam' : 'gerbera-foam';
  const activeWarheadSpec = isV2Modal ? gerbera2WarheadSpec : gerberaWarheadSpec;
  const activeFoamSpec = isV2Modal ? gerbera2FoamSpec : gerberaFoamSpec;
  const activeWarheadCost = isV2Modal ? gerbera2WarheadCost : gerberaWarheadCost;
  const activeFoamCost = isV2Modal ? gerbera2FoamCost : gerberaFoamCost;
  const cantAffordActiveWarhead = gameMode === 'ai' && money < activeWarheadCost;
  const cantAffordActiveFoam = gameMode === 'ai' && money < activeFoamCost;

  const gerberaConfigModal = gerberaConfigKind ? (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
      onClick={() => setGerberaConfigKind(null)}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="gerbera-config-title"
        className="w-full max-w-md rounded-2xl border border-rose-400/35 bg-[#0F1724] shadow-[0_24px_80px_rgba(0,0,0,0.85)] overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-3 border-b border-white/10 bg-[#0B121D] px-4 py-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <MunitionIcon id={activeWarheadId} className="w-11 h-7 shrink-0" />
            <div className="min-w-0">
              <h2 id="gerbera-config-title" className="text-sm font-bold text-slate-100 truncate">
                {isV2Modal ? t.gerbera2ModalTitle : t.gerberaModalTitle}
              </h2>
              <p className="text-[11px] text-slate-400 truncate">
                {isV2Modal ? t.gerbera2ModalSub : t.gerberaModalSub}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setGerberaConfigKind(null)}
            aria-label={t.cancelBtn}
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 bg-[#162030] text-slate-300 hover:text-white cursor-pointer shrink-0"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-4 space-y-2.5">
          {/* Option 1: Warhead */}
          <button
            type="button"
            onClick={() => {
              if (cantAffordActiveWarhead) {
                soundFx.playBlocked();
              } else {
                soundFx.playUiClick('confirm');
              }
              setGerberaConfigKind(null);
              handleSelectStrikeCatalog(activeWarheadId);
            }}
            className={`w-full flex items-center gap-3 rounded-xl border p-3 text-left transition-all cursor-pointer ${
              pendingPlacement?.kind === 'strike' && pendingPlacement.id === activeWarheadId
                ? 'border-rose-400/80 bg-rose-500/15'
                : cantAffordActiveWarhead
                  ? 'border-white/10 bg-[#121C2B]/70 opacity-65 hover:border-white/20'
                  : 'border-rose-400/35 bg-[#121C2B] hover:border-rose-400/70 hover:bg-[#172336]'
            }`}
          >
            <MunitionIcon id={activeWarheadId} className="w-14 h-9 shrink-0" />
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-slate-100">
                  {isV2Modal ? t.gerbera2OptWarheadTitle : t.gerberaOptWarheadTitle}
                </span>
                {gameMode === 'ai' && (
                  <span
                    className={`font-mono-tabular text-xs font-bold whitespace-nowrap shrink-0 ${
                      cantAffordActiveWarhead ? 'text-rose-400' : 'text-amber-300'
                    }`}
                  >
                    ${activeWarheadCost}
                  </span>
                )}
              </div>
              <p className="mt-1 text-[11px] leading-snug text-slate-300">
                {isV2Modal ? t.gerbera2OptWarheadDesc : t.gerberaOptWarheadDesc}
              </p>
              <div className="mt-1.5 font-mono-tabular text-[10.5px] text-rose-300">
                {activeWarheadSpec.realSpeedKmh} {t.kmhShort} · ≤{activeWarheadSpec.maxRangeKm} {t.kmShort} · -{activeWarheadSpec.damage} HP
              </div>
            </div>
          </button>

          {/* Option 2: No Warhead (Foam Decoy) */}
          <button
            type="button"
            onClick={() => {
              if (cantAffordActiveFoam) {
                soundFx.playBlocked();
              } else {
                soundFx.playUiClick('confirm');
              }
              setGerberaConfigKind(null);
              handleSelectStrikeCatalog(activeFoamId);
            }}
            className={`w-full flex items-center gap-3 rounded-xl border p-3 text-left transition-all cursor-pointer ${
              pendingPlacement?.kind === 'strike' && pendingPlacement.id === activeFoamId
                ? 'border-amber-400/80 bg-amber-500/15'
                : cantAffordActiveFoam
                  ? 'border-white/10 bg-[#121C2B]/70 opacity-65 hover:border-white/20'
                  : 'border-amber-400/35 bg-[#121C2B] hover:border-amber-400/70 hover:bg-[#172336]'
            }`}
          >
            <MunitionIcon id={activeFoamId} className="w-14 h-9 shrink-0" />
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-slate-100">
                  {isV2Modal ? t.gerbera2OptFoamTitle : t.gerberaOptFoamTitle}
                </span>
                {gameMode === 'ai' && (
                  <span
                    className={`font-mono-tabular text-xs font-bold whitespace-nowrap shrink-0 ${
                      cantAffordActiveFoam ? 'text-rose-400' : 'text-amber-300'
                    }`}
                  >
                    ${activeFoamCost}
                  </span>
                )}
              </div>
              <p className="mt-1 text-[11px] leading-snug text-slate-300">
                {isV2Modal ? t.gerbera2OptFoamDesc : t.gerberaOptFoamDesc}
              </p>
              <div className="mt-1.5 font-mono-tabular text-[10.5px] text-amber-200/90">
                {activeFoamSpec.realSpeedKmh} {t.kmhShort} · ≤{activeFoamSpec.maxRangeKm} {t.kmShort} · 0 HP
              </div>
            </div>
          </button>
        </div>
      </div>
    </div>
  ) : null;

  if (isMobile) {
    return (
      <div className="flex h-[100dvh] w-screen flex-col bg-[#090D12] text-slate-100 select-none overflow-hidden">
        <main className="relative flex-1 min-w-0 h-full">
          <TacticalMap
            isMobile={true}
            mobileSteerDir={mobileSteerDir}
            mobileThrottleDir={mobileThrottleDir}
            mobileAltDir={mobileAltDir}
            flightControlPulse={flightControlPulse}
            gameMode={gameMode}
            frontlineFaction={frontlineFaction}
            frontlineSpeed={frontlineSpeed}
            frontlinePaused={frontlinePaused}
            frontlineResetSignal={frontlineResetSignal}
            frontlineAdvanceDaySignal={frontlineAdvanceDaySignal}
            frontlineMobileTool={frontlineMobileTool}
            frontlineGreyWidthKm={frontlineGreyWidthKm}
            frontlineCaptureDurationSec={frontlineCaptureDurationSec}
            onFrontlineCapture={handleFrontlineCapture}
            onFrontlineStatsChange={setFrontlineStats}
            onFrontlineCombatEvent={handleFrontlineCombatEvent}
            launchers={launchers}
            airfields={airfields}
            airDefenses={airDefenses}
            buildings={buildings}
            pendingPlacement={pendingPlacement}
            selectedLauncherId={selectedLauncherId}
            selectedLauncherIds={selectedLauncherIds}
            selectedPvoId={selectedPvoId}
            money={money}
            isMobileMultiSelect={isMobileMultiSelect}
            aiEvadePvo={aiEvadePvo}
            lang={lang}
            selectedAirfieldId={selectedAirfieldId}
            selectedFlightId={selectedFlight?.id ?? null}
            airfieldLaunchPoint={airfieldLaunchPoint}
            airfieldMissileWaypoints={airfieldMissileWaypoints}
            launchAirfieldSignal={launchAirfieldSignal}
            su57DropPoint={su57DropPoint}
            isPlottingRoute={isPlottingRoute}
            routeWaypoints={routeWaypoints}
            routeLaunchCount={effectiveRouteLaunchCount}
            routeRadiusKm={routeRadiusKm}
            routeAltitudeMode={routeAltitudeMode}
            launchRouteSignal={launchRouteSignal}
            isPlottingFlightRoute={isPlottingFlightRoute}
            flightRouteWaypoints={flightRouteWaypoints}
            applyFlightRouteSignal={applyFlightRouteSignal}
            flightAltitudeCommand={flightAltitudeCommand}
            exitFollowCamSignal={exitFollowCamSignal}
            detonateFlightSignal={detonateFlightSignal}
            launchAiHuntSignal={launchAiHuntSignal}
            handOverFlightToAiSignal={handOverFlightToAiSignal}
            aiWaveSignal={aiWaveSignal}
            pendingAiWaveOrders={pendingAiWaveOrders}
            pendingAiSorties={pendingAiSorties}
            buildingScale={buildingScale}
            timeScale={timeScale}
            simTimeMinutes={simTimeMinutes}
            showLabels={showLabels}
            showRaions={showRaions}
            showFrontline={showFrontline}
            nightEnabled={nightEnabled}
            alertRadiusKm={alertRadiusKm}
            alertHoldoverSec={alertHoldoverSec}
            clearSignal={clearSignal}
            restoreStatsTrigger={restoreStatsTrigger}
            focusCoords={focusCoords}
            searchPin={searchPin}
            onPlaceStrikeLauncher={handlePlaceStrikeLauncher}
            onPlaceNavalShip={handlePlaceNavalShip}
            onPlaceAirfield={handlePlaceAirfield}
            onPlaceAirDefense={handlePlaceAirDefense}
            onPlaceBuilding={handlePlaceBuilding}
            onSelectLauncher={handleSelectLauncher}
            onSelectLaunchers={handleSelectLaunchers}
            onToggleSelectLauncher={handleToggleSelectLauncher}
            onSelectPvo={handleSelectPvo}
            onConsumeLaunchBudget={handleConsumeLaunchBudget}
            onSelectAirfield={handleSelectAirfield}
            onSelectFlight={handleSelectFlight}
            onFollowCamChange={setFollowCamActive}
            onAddFlightWaypoint={handleAddFlightWaypoint}
            onFlightRouteApplied={handleFlightRouteApplied}
            onSetAirfieldLaunchPoint={setAirfieldLaunchPoint}
            onAddAirfieldWaypoint={handleAddAirfieldWaypoint}
            onAirfieldLaunched={handleAirfieldLaunched}
            onAiWaveOrdersConsumed={handleAiWaveOrdersConsumed}
            onRemoveLauncher={handleRemoveLauncher}
            onRemoveAirfield={handleRemoveAirfield}
            onRemovePvo={handleRemovePvo}
            onRemoveBuilding={handleRemoveBuilding}
            onSetSu57DropPoint={setSu57DropPoint}
            onCancelPending={handleCancelPending}
            onAddWaypoint={handleAddWaypoint}
            onRouteLaunched={handleRouteLaunched}
            onLaunchStarted={handleLaunchStarted}
            onPvoFired={handlePvoFired}
            onUnitsDestroyed={handleUnitsDestroyed}
            onAirDefensesDamaged={handleAirDefensesDamaged}
            onBuildingsDamaged={handleBuildingsDamaged}
            onTacticalEvent={handleTacticalEvent}
            onTelegramIntel={handleTelegramIntel}
            onWarning={showWarning}
            onLaunchAirfieldSortie={handleLaunchAirfieldSortie}
            onAirfieldAircraftReturned={handleAirfieldAircraftReturned}
            ferryOrder={ferryOrder}
            onStatsChange={setStats}
            onAiIntelSync={handleAiIntelSync}
            onDecoyPopped={handleDecoyPopped}
            onMapReady={handleTacticalMapReady}
          />
          {airfieldModalNode}
          <MobileHud
            lang={lang}
            onChangeLang={handleChangeLang}
            gameMode={gameMode}
            frontlineFaction={frontlineFaction}
            onChangeFrontlineFaction={setFrontlineFaction}
            frontlineSpeed={frontlineSpeed}
            onChangeFrontlineSpeed={setFrontlineSpeed}
            frontlinePaused={frontlinePaused}
            onToggleFrontlinePaused={() => setFrontlinePaused((p) => !p)}
            frontlineMobileTool={frontlineMobileTool}
            onChangeFrontlineMobileTool={handleFrontlineToolSwitch}
            frontlineGreyWidthKm={frontlineGreyWidthKm}
            onChangeFrontlineGreyWidthKm={setFrontlineGreyWidthKm}
            frontlineCaptureDurationSec={frontlineCaptureDurationSec}
            onChangeFrontlineCaptureDurationSec={setFrontlineCaptureDurationSec}
            onResetFrontline={handleResetFrontline}
            onAdvanceFrontlineDay={handleAdvanceFrontlineDay}
            frontlineStats={frontlineStats}
            frontlineBanner={frontlineBanner}
            frontlineCanUndo={frontlineHistory.canUndo}
            frontlineCanRedo={frontlineHistory.canRedo}
            onFrontlineUndo={handleFrontlineUndo}
            onFrontlineRedo={handleFrontlineRedo}
            gameScreen={gameScreen === 'gameover' ? 'gameover' : 'playing'}
            aiOutcome={aiOutcome}
            simTimeMinutes={simTimeMinutes}
            formatSimDateShort={formatSimDateLocalized}
            formatSimTimeShort={formatSimTimeShort}
            formatSimClock={formatSimClockLocalized}
            money={money}
            aiIncomePerSec={aiIncomePerSec}
            dailyBuildingsUsed={dailyBuildingsUsed}
            dailyBuildingsMax={MAX_DAILY_BUILDINGS}
            aiWaveNumber={aiWaveNumber}
            aiWaveCountdownSec={aiWaveCountdownSec}
            aiSurvivedSec={aiSurvivedSec}
            timeScale={timeScale}
            onChangeTimeScale={setTimeScale}
            muted={muted}
            onToggleMute={toggleMute}
            showFrontline={showFrontline}
            onToggleFrontline={() => setShowFrontline((v) => !v)}
            showRaions={showRaions}
            onToggleRaions={() => setShowRaions((v) => !v)}
            showLabels={showLabels}
            onToggleLabels={() => setShowLabels((v) => !v)}
            nightEnabled={nightEnabled}
            onToggleNight={toggleNightEnabled}
            onReturnToMenu={handleRequestReturnToMenu}
            onSaveSandbox={() => handleSaveCurrentSandbox()}
            onClearAll={handleClearAll}
            onStartAiAgain={() => handleStartGame('ai')}
            stats={stats}
            buildingsIntegrityPct={buildingsIntegrityPct}
            interceptAccuracyPct={interceptAccuracyPct}
            launchers={launchers}
            playerLaunchers={playerLaunchers}
            airfields={airfields}
            playerAirfields={playerAirfields}
            airDefenses={airDefenses}
            buildings={buildings}
            pendingPlacement={pendingPlacement}
            onCancelPending={() => setPendingPlacement(null)}
            onSelectStrikeCatalog={handleSelectStrikeCatalog}
            onSelectPvoCatalog={handleSelectPvoCatalog}
            onSelectInfraCatalog={handleSelectInfraCatalog}
            onStartNavalShipPlacement={handleStartNavalShipPlacement}
            onStartManualAirfieldPlacement={handleStartManualAirfieldPlacement}
            onStartManualUaAirfieldPlacement={handleStartManualUaAirfieldPlacement}
            onDeployPresetAirbase={handleDeployPresetAirbase}
            selectedLauncher={selectedLauncher}
            selectedLaunchers={selectedLaunchers}
            selectedLauncherIds={selectedLauncherIds}
            maxSelectedLauncherAmmo={maxSelectedLauncherAmmo}
            totalSelectedLauncherAmmo={totalSelectedLauncherAmmo}
            anySelectedCanFlyLow={anySelectedCanFlyLow}
            anySelectedCanAiHunt={anySelectedCanAiHunt}
            onLaunchAiHunt={() => setLaunchAiHuntSignal((n) => n + 1)}
            isMobileMultiSelect={isMobileMultiSelect}
            onToggleMobileMultiSelect={() => {
              soundFx.playUiClick('toggle');
              setIsMobileMultiSelect((v) => !v);
            }}
            onSelectLaunchers={handleSelectLaunchers}
            onToggleSelectLauncher={handleToggleSelectLauncher}
            aiEvadePvo={aiEvadePvo}
            onAiEvadePvoClick={handleAiEvadePvoAction}
            selectedSpec={selectedSpec}
            selectedPvo={selectedPvo}
            onSelectPvo={handleSelectPvo}
            onTogglePvoFireDisabled={handleTogglePvoFireDisabled}
            onSelectLauncher={handleSelectLauncher}
            onRemoveLauncher={handleRemoveLauncher}
            onReloadLauncher={handleReloadLauncher}
            selectedAirfield={selectedAirfield}
            selectedAircraftSpec={selectedAircraftSpec}
            selectedAircraftMissileSpec={selectedAircraftMissileSpec}
            airfieldLaunchPoint={airfieldLaunchPoint}
            airfieldMissileWaypoints={airfieldMissileWaypoints}
            onOpenAirfieldModal={() => setAirfieldModalTab('attack')}
            onCancelAirfieldSelection={handleCancelAirfieldSelection}
            onSelectAirfield={handleSelectAirfield}
            onRemoveAirfield={handleRemoveAirfield}
            onLaunchAirfield={() => setLaunchAirfieldSignal((n) => n + 1)}
            onUndoAirfieldWaypoint={() =>
              setAirfieldMissileWaypoints((prev) => prev.slice(0, -1))
            }
            onResetAirfieldPoints={() => {
              setAirfieldLaunchPoint(null);
              setAirfieldMissileWaypoints([]);
            }}
            su57DropPoint={su57DropPoint}
            onResetSu57DropPoint={() => setSu57DropPoint(null)}
            isPlottingRoute={isPlottingRoute}
            onSetIsPlottingRoute={setIsPlottingRoute}
            routeWaypoints={routeWaypoints}
            onUndoRouteWaypoint={() => setRouteWaypoints((prev) => prev.slice(0, -1))}
            onClearRouteWaypoints={() => setRouteWaypoints([])}
            effectiveRouteLaunchCount={effectiveRouteLaunchCount}
            onChangeRouteLaunchCount={setRouteLaunchCount}
            routeRadiusKm={routeRadiusKm}
            onChangeRouteRadiusKm={setRouteRadiusKm}
            routeAltitudeMode={routeAltitudeMode}
            onChangeRouteAltitudeMode={setRouteAltitudeMode}
            onLaunchRoute={() => setLaunchRouteSignal((n) => n + 1)}
            selectedFlight={selectedFlight ?? detonatedFlightPreview}
            followCamActive={followCamActive}
            onExitFollowCam={() => setExitFollowCamSignal((n) => n + 1)}
            onDetonateFlight={() => setDetonateFlightSignal((n) => n + 1)}
            onHandOverFlightToAi={() => setHandOverFlightToAiSignal((n) => n + 1)}
            onDeselectFlight={() => {
              if (followCamActive) {
                setExitFollowCamSignal((n) => n + 1);
              }
              setFollowCamActive(false);
              setSelectedFlight(null);
              setDetonatedFlightPreview(null);
              setIsPlottingFlightRoute(false);
              setFlightRouteWaypoints([]);
              setMobileSteerDir(0);
              setMobileThrottleDir(0);
              setMobileAltDir(0);
            }}
            isPlottingFlightRoute={isPlottingFlightRoute}
            onSetIsPlottingFlightRoute={(v) => {
              setIsPlottingFlightRoute(v);
              if (!v) setFlightRouteWaypoints([]);
            }}
            flightRouteWaypoints={flightRouteWaypoints}
            onUndoFlightRouteWaypoint={() =>
              setFlightRouteWaypoints((prev) => prev.slice(0, -1))
            }
            onClearFlightRouteWaypoints={() => setFlightRouteWaypoints([])}
            onApplyFlightRoute={() => setApplyFlightRouteSignal((n) => n + 1)}
            onSetFlightAltitude={(id, mode) =>
              setFlightAltitudeCommand((prev) => ({
                id,
                altitudeMode: mode,
                seq: (prev?.seq ?? 0) + 1,
              }))
            }
            onMobileSteerChange={setMobileSteerDir}
            onMobileThrottleDirChange={setMobileThrottleDir}
            onMobileAltDirChange={setMobileAltDir}
            onFlightControlPulse={triggerFlightControlPulse}
            onFocusCoords={setFocusCoords}
            onSelectSettlement={handleSelectSettlement}
            onRemovePvo={handleRemovePvo}
            onReloadPvo={handleReloadPvo}
            onRepairPvo={handleRepairPvo}
            onRemoveBuilding={handleRemoveBuilding}
            onRepairBuilding={handleRepairBuilding}
            onUpgradeBuilding={handleUpgradeBuilding}
            buildingScale={buildingScale}
            onChangeBuildingScale={setBuildingScale}
            sirenEnabled={sirenEnabled}
            onToggleSiren={() => setSirenEnabled((v) => !v)}
            sirenVolume={sirenVolume}
            onChangeSirenVolume={setSirenVolume}
            droneVolume={droneVolume}
            onChangeDroneVolume={setDroneVolume}
            missileVolume={missileVolume}
            onChangeMissileVolume={setMissileVolume}
            alertHoldoverSec={alertHoldoverSec}
            onChangeAlertHoldoverSec={setAlertHoldoverSec}
            alertRadiusKm={alertRadiusKm}
            onChangeAlertRadiusKm={setAlertRadiusKm}
            telegramOpen={telegramOpen}
            onSetTelegramOpen={setTelegramOpen}
            telegramCountryFilter={telegramCountryFilter}
            onChangeTelegramCountryFilter={setTelegramCountryFilter}
            telegramUnreadUa={telegramUnreadUa}
            telegramUnreadRu={telegramUnreadRu}
            selectedTelegramOblast={selectedTelegramOblast}
            onSelectTelegramOblast={setSelectedTelegramOblast}
            onOpenTelegramChannel={handleOpenTelegramChannel}
            telegramSearch={telegramSearch}
            onChangeTelegramSearch={setTelegramSearch}
            telegramPosts={telegramPosts}
            telegramUnreadByOblast={telegramUnreadByOblast}
            totalTelegramUnread={totalTelegramUnread}
            onMarkAllTelegramRead={() => setTelegramUnreadByOblast({})}
            onClearChannelPosts={(oblast) =>
              setTelegramPosts((prev) => prev.filter((p) => p.oblast !== oblast))
            }
            eventLog={eventLog}
            onClearEventLog={() => setEventLog([])}
            warning={warning}
            onOpenGerberaConfig={(kind) => setGerberaConfigKind(kind)}
          />
          {sandboxExitModal}
          {gerberaConfigModal}
          {mapLoadingActive && (
            <TacticalLoadingOverlay
              variant="map"
              mode={mapLoadingMode}
              lang={lang}
              progress={mapLoadingProgress}
              visible={!mapLoadingFadeOut}
            />
          )}
          {bootLoading && (
            <TacticalLoadingOverlay
              variant="boot"
              lang={lang}
              progress={bootProgress}
              visible={!bootFadeOut}
            />
          )}
        </main>
      </div>
    );
  }

  return (
    <div className="flex h-screen w-screen flex-col bg-[#090D12] text-slate-100 select-none overflow-hidden">
      {/* Top Command Bar (Laptop / Desktop) */}
      <header className="relative flex h-13 items-center justify-between gap-2 border-b border-emerald-400/20 bg-gradient-to-r from-[#0C1726] via-[#112236] to-[#0C1D26] px-2.5 lg:px-3.5 pt-[2.5px] shrink-0 z-30 overflow-hidden shadow-[0_6px_26px_rgba(0,0,0,0.48)]">
        <HudWinterGarlandBar />
        <div className="flex flex-1 items-center gap-2 min-w-0 overflow-hidden">
          {gameMode !== 'frontline' && (
            <button
              type="button"
              onClick={() => {
                soundFx.playUiClick('toggle');
                setSidebarOpen((v) => !v);
              }}
              aria-label={t.tabTech}
              className={`flex h-9 w-9 items-center justify-center rounded-lg border transition-all shrink-0 cursor-pointer active:scale-95 ${
                sidebarOpen
                  ? 'border-sky-400/55 bg-sky-500/20 text-sky-100 shadow-[0_0_14px_rgba(56,189,248,0.2)]'
                  : 'border-white/15 bg-[#152235] text-slate-200 hover:border-sky-400/45 hover:text-white'
              }`}
            >
              {sidebarOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              soundFx.playUiClick('back');
              handleRequestReturnToMenu();
            }}
            className="flex h-9 items-center gap-1.5 rounded-lg border border-white/15 bg-[#152235] hover:border-amber-300/45 hover:bg-[#1B2B42] hover:text-white px-2.5 text-xs font-semibold text-slate-200 transition-all whitespace-nowrap shrink-0 cursor-pointer active:scale-95"
          >
            <ArrowLeft className="h-3.5 w-3.5 text-amber-300 shrink-0" />
            <span>{t.menuBtn}</span>
          </button>

          <div className="hidden 2xl:flex flex-col min-w-0 max-w-[165px] ml-0.5 leading-none">
            <span className="text-[9.5px] font-mono-tabular font-bold uppercase tracking-[0.14em] text-emerald-300/90 truncate">
              {t.hudWinterTag}
            </span>
            <h1 className="font-display text-[15px] font-bold tracking-wide text-white truncate mt-0.5">
              {gameMode === 'ai'
                ? t.headerTitleAi
                : gameMode === 'frontline'
                  ? t.headerTitleFrontline
                  : t.headerTitleSandbox}
            </h1>
          </div>

          {/* In-Game Clock */}
          {gameMode !== 'frontline' && (
            <div
              className={`hidden md:flex items-center gap-1.5 border-l border-white/12 pl-2.5 ml-0.5 text-xs font-mono-tabular whitespace-nowrap shrink-0 ${
                timeScale <= 0 ? 'text-amber-300' : 'text-sky-200'
              }`}
            >
              <Clock className={`h-3.5 w-3.5 shrink-0 ${timeScale <= 0 ? 'text-amber-400' : 'text-sky-400'}`} />
              <span className={`font-semibold ${timeScale <= 0 ? 'text-amber-200' : 'text-slate-100'}`}>
                <span className="2xl:hidden">
                  <LiveSimClock mode="dateTime" lang={lang} fallbackMinutes={simTimeMinutes} />
                </span>
                <span className="hidden 2xl:inline">
                  <LiveSimClock mode="full" lang={lang} fallbackMinutes={simTimeMinutes} />
                </span>
              </span>
            </div>
          )}

          {gameMode === 'ai' ? (
            <div className="flex items-center gap-2.5 border-l border-white/12 pl-2.5 text-xs font-mono-tabular whitespace-nowrap shrink-0">
              <span className="flex items-center gap-1 font-bold text-amber-300">
                <Coins className="h-3.5 w-3.5 shrink-0 text-amber-400" />
                ${Math.floor(money)}
                <span className="text-[11px] font-semibold text-emerald-400">
                  +{aiIncomePerSec}{t.perSecShort}
                </span>
              </span>
              <span className="hidden md:inline text-slate-400">
                {t.objectsWord}{' '}
                <strong className="text-emerald-300">
                  {alivePlayerBuildings.length}
                </strong>
                <span className="hidden xl:inline text-slate-500">
                  {' '}({dailyBuildingsUsed}/{MAX_DAILY_BUILDINGS})
                </span>
              </span>
              <span className="hidden lg:inline text-slate-400">
                {t.waveAbbr} <strong className="text-sky-300">#{aiWaveNumber}</strong>{' '}
                <span className="text-slate-400">({Math.ceil(aiWaveCountdownSec)}{t.secShort})</span>
              </span>
              <span className="hidden 2xl:inline text-slate-400">
                {t.interceptedShort} <strong className="text-emerald-400">{stats.intercepts}</strong>
              </span>
            </div>
          ) : gameMode === 'frontline' ? (
            <div className="flex items-center gap-3 border-l border-white/12 pl-3 text-xs font-mono-tabular whitespace-nowrap shrink-0">
              <span className="text-sky-300 font-bold">
                {t.frontlineBlueLabel} {frontlineStats.bluePct.toFixed(1)}%
              </span>
              <span className="text-slate-300">
                {t.frontlineGreyLabel} {frontlineStats.greyPct.toFixed(1)}%
              </span>
              <span className="text-rose-300 font-bold">
                {t.frontlineRedLabel} {frontlineStats.redPct.toFixed(1)}%
              </span>
              <span className="hidden xl:inline text-slate-500" aria-hidden="true">·</span>
              <span className="hidden xl:inline text-slate-300">
                {t.frontlineCapturedLabel}:{' '}
                <strong className={frontlineStats.capturedNetKm2 >= 0 ? 'text-emerald-300' : 'text-rose-300'}>
                  {frontlineStats.capturedNetKm2 >= 0 ? '+' : ''}
                  {Math.round(frontlineStats.capturedNetKm2).toLocaleString('ru-RU')} {t.kmShort}²
                </strong>
              </span>
            </div>
          ) : (
            <div className="hidden lg:flex items-center gap-2 border-l border-white/12 pl-2.5 text-xs font-mono-tabular text-slate-400 whitespace-nowrap shrink-0">
              <span>
                {t.launchersShort} <strong className="text-amber-300">{launchers.length}</strong>
              </span>
              <span aria-hidden="true">·</span>
              <span>
                {t.pvoShort} <strong className="text-emerald-300">{alivePlayerAirDefenses.length}</strong>
              </span>
              <span aria-hidden="true">·</span>
              <span>
                {t.targetsShort} <strong className="text-sky-300">{stats.activeFlights}</strong>
              </span>
              <span className="hidden 2xl:inline" aria-hidden="true">·</span>
              <span className="hidden 2xl:inline">
                {t.interceptedShort} <strong className="text-emerald-400">{stats.intercepts}</strong>
              </span>
              <span className="hidden 2xl:inline" aria-hidden="true">·</span>
              <span className="hidden 2xl:inline">
                {t.explosionsShort} <strong className="text-rose-300">{stats.explosions}</strong>
              </span>
            </div>
          )}
        </div>

        <div className="flex items-center gap-1 lg:gap-1.5 shrink-0">
          <SettlementSearchBox
            lang={lang}
            variant="desktop"
            onSelect={handleSelectSettlement}
          />
          {gameMode !== 'frontline' && (
            <>
              <div
                className="hidden sm:flex items-center rounded-lg border border-white/15 bg-[#08101A]/90 p-0.5 gap-0.5"
                role="group"
                aria-label={t.tempoWord}
              >
                <button
                  type="button"
                  onClick={togglePause}
                  title={timeScale <= 0 ? `${t.resumeBtn} (Space)` : `${t.pauseBtn} (Space)`}
                  aria-label={timeScale <= 0 ? t.resumeBtn : t.pauseBtn}
                  className={`flex h-7 w-7 items-center justify-center rounded-md transition-all shrink-0 cursor-pointer ${
                    timeScale <= 0
                      ? 'bg-amber-400 text-slate-950 shadow-[0_0_12px_rgba(251,191,36,0.45)]'
                      : 'text-slate-300 hover:text-white hover:bg-white/10'
                  }`}
                >
                  {timeScale <= 0 ? (
                    <Play className="h-3.5 w-3.5 fill-current" />
                  ) : (
                    <Pause className="h-3.5 w-3.5" />
                  )}
                </button>
                {[0.5, 1, 2, 4].map((mult) => (
                  <button
                    key={mult}
                    type="button"
                    onClick={() => {
                      soundFx.playUiClick('tab');
                      setTimeScale(mult);
                    }}
                    className={`px-1.5 lg:px-2 py-1 text-[11px] font-mono-tabular font-bold rounded-md transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                      timeScale === mult
                        ? 'bg-gradient-to-r from-sky-400 to-cyan-400 text-slate-950 shadow'
                        : 'text-slate-300 hover:text-white hover:bg-white/5'
                    }`}
                  >
                    {mult}×
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() => {
                  soundFx.playUiClick('toggle');
                  setShowFrontline((v) => !v);
                }}
                title={t.frontTitle}
                className={`flex h-9 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-semibold transition-all whitespace-nowrap shrink-0 cursor-pointer active:scale-95 ${
                  showFrontline
                    ? 'border-rose-400/65 bg-rose-500/20 text-rose-100 shadow-[0_0_14px_rgba(244,63,94,0.2)]'
                    : 'border-white/12 bg-[#152235] text-slate-300 hover:border-white/25 hover:text-white'
                }`}
              >
                <Swords className="h-3.5 w-3.5 shrink-0 text-rose-300" />
                <span className="hidden xl:inline">{t.frontBtn}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  soundFx.playUiClick('toggle');
                  setShowRaions((v) => !v);
                }}
                title={t.regionsTitle}
                className={`flex h-9 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-semibold transition-all whitespace-nowrap shrink-0 cursor-pointer active:scale-95 ${
                  showRaions
                    ? 'border-amber-400/60 bg-amber-500/18 text-amber-100 shadow-[0_0_14px_rgba(245,158,11,0.18)]'
                    : 'border-white/12 bg-[#152235] text-slate-300 hover:border-white/25 hover:text-white'
                }`}
              >
                <MapIcon className="h-3.5 w-3.5 shrink-0 text-amber-300" />
                <span className="hidden xl:inline">{t.regionsBtn}</span>
              </button>
            </>
          )}

          <button
            type="button"
            onClick={() => {
              soundFx.playUiClick('toggle');
              setShowLabels((v) => !v);
            }}
            title={t.labelsBtn}
            className={`flex h-9 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-semibold transition-all whitespace-nowrap shrink-0 cursor-pointer active:scale-95 ${
              showLabels
                ? 'border-sky-400/60 bg-sky-500/18 text-sky-100 shadow-[0_0_14px_rgba(56,189,248,0.18)]'
                : 'border-white/12 bg-[#152235] text-slate-300 hover:border-white/25 hover:text-white'
            }`}
          >
            <Layers className="h-3.5 w-3.5 shrink-0 text-sky-300" />
            <span className="hidden 2xl:inline">{t.labelsBtn}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              soundFx.playUiClick('toggle');
              toggleNightEnabled();
            }}
            title={t.nightTitle}
            aria-label={t.nightTitle}
            className={`flex h-9 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-semibold transition-all whitespace-nowrap shrink-0 cursor-pointer active:scale-95 ${
              nightEnabled
                ? 'border-indigo-400/65 bg-indigo-500/22 text-indigo-100 shadow-[0_0_14px_rgba(129,140,248,0.2)]'
                : 'border-amber-400/55 bg-amber-500/16 text-amber-100 hover:border-amber-300/75'
            }`}
          >
            {nightEnabled ? (
              <Moon className="h-3.5 w-3.5 shrink-0 text-indigo-300" />
            ) : (
              <Sun className="h-3.5 w-3.5 shrink-0 text-amber-300" />
            )}
            <span className="hidden 2xl:inline">{t.nightBtn}</span>
          </button>

          {gameMode !== 'frontline' && (
            <button
              type="button"
              onClick={() => {
                soundFx.playUiClick('tab');
                setSidebarOpen(true);
                setCatalogFilter((prev) => (prev === 'settings' ? (gameMode === 'ai' ? 'pvo' : 'all') : 'settings'));
              }}
              title={t.alertTitle}
              className={`flex h-9 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-semibold transition-all whitespace-nowrap shrink-0 cursor-pointer active:scale-95 ${
                catalogFilter === 'settings' && sidebarOpen
                  ? 'border-rose-400/65 bg-rose-500/20 text-rose-100'
                  : 'border-white/12 bg-[#152235] text-slate-300 hover:border-white/25 hover:text-white'
              }`}
            >
              <SlidersHorizontal className="h-3.5 w-3.5 shrink-0 text-amber-300" />
              <span className="hidden 2xl:inline">{t.alertBtn}</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              const idx = APP_LANG_OPTIONS.findIndex((o) => o.id === lang);
              const nextOpt = APP_LANG_OPTIONS[(idx + 1) % APP_LANG_OPTIONS.length];
              handleChangeLang(nextOpt.id);
            }}
            title={t.languageLabel}
            className="flex h-9 items-center rounded-lg border border-white/12 bg-[#152235] hover:border-sky-400/60 px-2.5 font-mono-tabular text-[11px] font-bold text-sky-300 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {APP_LANG_OPTIONS.find((o) => o.id === lang)?.short ?? 'RU'}
          </button>

          <button
            type="button"
            onClick={() => {
              soundFx.playUiClick('toggle');
              toggleMute();
            }}
            title={muted ? t.mutedBtn : t.soundBtn}
            aria-label={muted ? t.mutedBtn : t.soundBtn}
            className={`flex h-9 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-semibold transition-all whitespace-nowrap shrink-0 cursor-pointer active:scale-95 ${
              muted
                ? 'border-rose-400/50 bg-rose-500/15 text-rose-200'
                : 'border-white/12 bg-[#152235] text-slate-200 hover:border-white/25'
            }`}
          >
            {muted ? <VolumeX className="h-3.5 w-3.5 text-rose-400 shrink-0" /> : <Volume2 className="h-3.5 w-3.5 text-emerald-300 shrink-0" />}
            <span className="hidden 2xl:inline">{muted ? t.mutedBtn : t.soundBtn}</span>
          </button>

          {gameMode === 'sandbox' && (
            <button
              type="button"
              onClick={() => handleSaveCurrentSandbox()}
              disabled={playerUnitsCount === 0}
              title={t.saveTitle}
              className={`flex h-9 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-semibold transition-all whitespace-nowrap shrink-0 ${
                playerUnitsCount === 0
                  ? 'border-white/8 bg-[#0A111C] text-slate-600 cursor-not-allowed'
                  : 'border-emerald-400/55 bg-emerald-500/18 hover:border-emerald-300 hover:bg-emerald-500/28 text-emerald-100 cursor-pointer active:scale-95'
              }`}
            >
              <Save className="h-3.5 w-3.5 shrink-0" />
              <span className="hidden 2xl:inline">{t.saveBtn}</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              soundFx.playUiClick('back');
              handleClearAll();
            }}
            title={
              gameMode === 'frontline'
                ? t.frontlineResetBtn
                : gameMode === 'ai'
                  ? t.restartTitle
                  : t.clearTitle
            }
            className="flex h-9 items-center gap-1.5 rounded-lg border border-white/12 bg-[#152235] hover:border-rose-400/60 hover:bg-rose-500/15 hover:text-rose-100 px-2.5 text-xs font-semibold text-slate-200 transition-all whitespace-nowrap shrink-0 cursor-pointer active:scale-95"
          >
            <RotateCcw className="h-3.5 w-3.5 shrink-0 text-rose-300" />
            <span className="hidden xl:inline">
              {gameMode === 'frontline'
                ? t.frontlineResetBtn
                : gameMode === 'ai'
                  ? t.restartBtn
                  : t.clearBtn}
            </span>
          </button>

          {gameMode !== 'frontline' && (
            <>
              <button
                type="button"
                onClick={() => {
                  soundFx.playUiClick('tap');
                  setTelegramOpen((v) => {
                    const next = !v;
                    if (next) {
                      setEventDrawerOpen(false);
                      setPhoneScreen('telegram');
                    }
                    return next;
                  });
                }}
                title={t.phoneTitle}
                className={`flex h-9 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-semibold transition-all whitespace-nowrap shrink-0 cursor-pointer active:scale-95 ${
                  telegramOpen
                    ? 'border-[#38BDF8] bg-[#24A1DE]/25 text-sky-100 shadow-[0_0_16px_rgba(56,189,248,0.22)]'
                    : totalTelegramUnread > 0
                      ? 'border-amber-400/65 bg-amber-500/18 text-amber-100 hover:border-amber-300'
                      : 'border-white/12 bg-[#152235] text-slate-200 hover:border-sky-400/50'
                }`}
              >
                <Smartphone className="h-3.5 w-3.5 shrink-0 text-[#38BDF8]" />
                <span className="hidden xl:inline">{t.phoneBtn}</span>
                {totalTelegramUnread > 0 && (
                  <span className="font-mono-tabular text-[11px] font-bold text-amber-300">
                    {totalTelegramUnread}
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={() => {
                  soundFx.playUiClick('tab');
                  setEventDrawerOpen((v) => {
                    const next = !v;
                    if (next) setTelegramOpen(false);
                    return next;
                  });
                }}
                title={t.statsTitle}
                className={`flex h-9 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-semibold transition-all whitespace-nowrap shrink-0 cursor-pointer active:scale-95 ${
                  eventDrawerOpen
                    ? 'border-emerald-400/70 bg-emerald-500/20 text-emerald-100 shadow-[0_0_16px_rgba(16,185,129,0.2)]'
                    : 'border-white/12 bg-[#152235] text-slate-200 hover:border-emerald-400/50'
                }`}
              >
                <BarChart3 className="h-3.5 w-3.5 shrink-0 text-emerald-300" />
                <span className="hidden xl:inline">{t.statsBtn}</span>
                {eventLog.length > 0 && (
                  <span className="font-mono-tabular text-[11px] font-semibold text-sky-300">
                    {eventLog.length}
                  </span>
                )}
              </button>
            </>
          )}
        </div>
      </header>

      {/* Main Content: Left Tactical Panel & Map */}
      <div className="relative flex flex-1 min-h-0 overflow-hidden">
        {gameMode !== 'frontline' && (
        <aside
          className={`${
            sidebarOpen ? 'translate-x-0 w-80 xl:w-[344px]' : '-translate-x-full w-0 border-r-0'
          } absolute md:relative inset-y-0 left-0 z-30 flex flex-col border-r border-emerald-300/15 bg-gradient-to-b from-[#0D1726]/98 via-[#0B131E]/98 to-[#091018]/98 backdrop-blur-md transition-all duration-200 overflow-hidden shrink-0 shadow-[12px_0_32px_rgba(0,0,0,0.45)]`}
        >
          {/* Category Filter Tabs (Vibrant Color-Coded Strip) */}
          <div className="border-b border-white/10 bg-[#08101A]/95 shrink-0">
            <div
              className={`grid divide-x divide-white/8 ${
                gameMode === 'ai' ? 'grid-cols-5' : 'grid-cols-6'
              }`}
            >
              {(
                gameMode === 'ai'
                  ? ([
                      { id: 'strike', label: t.tabStrike, activeClass: 'bg-amber-500/16 text-amber-100 border-b-2 border-amber-400' },
                      { id: 'pvo', label: t.tabPvo, activeClass: 'bg-emerald-500/16 text-emerald-100 border-b-2 border-emerald-400' },
                      { id: 'infra', label: t.tabObjects, activeClass: 'bg-cyan-500/16 text-cyan-100 border-b-2 border-cyan-400' },
                      { id: 'units', label: `${t.tabMap} (${playerUnitsCount})`, activeClass: 'bg-violet-500/16 text-violet-100 border-b-2 border-violet-400' },
                      { id: 'settings', label: t.tabAlert, activeClass: 'bg-rose-500/16 text-rose-100 border-b-2 border-rose-400' },
                    ] as const)
                  : ([
                      { id: 'all', label: t.tabAll, activeClass: 'bg-sky-500/16 text-sky-100 border-b-2 border-sky-400' },
                      { id: 'strike', label: t.tabStrike, activeClass: 'bg-amber-500/16 text-amber-100 border-b-2 border-amber-400' },
                      { id: 'pvo', label: t.tabPvo, activeClass: 'bg-emerald-500/16 text-emerald-100 border-b-2 border-emerald-400' },
                      { id: 'infra', label: t.tabInfra, activeClass: 'bg-cyan-500/16 text-cyan-100 border-b-2 border-cyan-400' },
                      { id: 'units', label: `${t.tabMap} (${playerUnitsCount})`, activeClass: 'bg-violet-500/16 text-violet-100 border-b-2 border-violet-400' },
                      { id: 'settings', label: t.tabAlert, activeClass: 'bg-rose-500/16 text-rose-100 border-b-2 border-rose-400' },
                    ] as const)
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    soundFx.playUiClick('tab');
                    setCatalogFilter(tab.id);
                  }}
                  className={`py-2.5 px-1 text-[11px] font-bold tracking-tight transition-colors whitespace-nowrap truncate cursor-pointer ${
                    catalogFilter === tab.id
                      ? tab.activeClass
                      : 'text-slate-400 hover:text-slate-100 hover:bg-white/[0.04]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          <div className="tac-scroll flex-1 overflow-y-auto p-3 space-y-4">
            {catalogFilter === 'settings' && (
              <section className="space-y-4">
                <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-800">
                  <div className="flex items-center gap-2">
                    <BellRing className="h-4 w-4 text-amber-400 shrink-0" />
                    <h2 className="text-sm font-semibold text-slate-100">{t.sirensAndAlerts}</h2>
                  </div>
                  <span
                    className={`font-mono-tabular text-xs font-semibold ${
                      stats.missileAlertRaions > 0
                        ? 'text-red-400'
                        : stats.droneAlertRaions > 0
                          ? 'text-yellow-300'
                          : 'text-slate-500'
                    }`}
                  >
                    {stats.missileAlertRaions > 0
                      ? t.statusMissile
                      : stats.droneAlertRaions > 0
                        ? t.statusDrone
                        : t.statusQuiet}
                  </span>
                </div>

                {/* Language Switcher */}
                <div className="border border-white/12 rounded-xl bg-[#0D1827]/95 p-3 space-y-2 shadow-sm">
                  <div className="text-xs font-semibold text-slate-100">{t.languageLabel}</div>
                  <div className="grid grid-cols-3 border border-white/12 rounded-lg overflow-hidden divide-x divide-white/12">
                    {APP_LANG_OPTIONS.map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => handleChangeLang(opt.id)}
                        className={`py-1.5 px-1 text-[11px] font-semibold transition-colors truncate cursor-pointer ${
                          lang === opt.id
                            ? 'bg-sky-500/25 text-sky-100'
                            : 'bg-[#0B1422] text-slate-400 hover:text-slate-100'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Live Alert Summary */}
                <div className="border border-white/12 rounded-xl bg-[#0D1827]/95 divide-y divide-white/10 shadow-sm overflow-hidden">
                  <div className="flex items-center justify-between px-3 py-2 text-xs">
                    <span className="text-slate-300">{t.yellowAlert}</span>
                    <strong className="font-mono-tabular text-yellow-300">
                      {stats.droneAlertRaions} {t.raionUnit}
                    </strong>
                  </div>
                  <div className="flex items-center justify-between px-3 py-2 text-xs">
                    <span className="text-slate-300">{t.redAlert}</span>
                    <strong className="font-mono-tabular text-rose-400">
                      {stats.missileAlertRaions} {t.raionUnit}
                    </strong>
                  </div>
                </div>

                {/* Night Mode Toggle */}
                <div className="border border-white/12 rounded-xl bg-[#0D1827]/95 p-3 flex items-center justify-between gap-3 shadow-sm">
                  <div>
                    <div className="text-xs font-semibold text-slate-100">
                      {t.nightModeLabel}
                    </div>
                    <div className="text-[11px] text-slate-400">
                      {t.nightModeSub}
                    </div>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={nightEnabled}
                    onClick={() => {
                      soundFx.playUiClick('toggle');
                      toggleNightEnabled();
                    }}
                    className={`relative inline-flex h-5 w-10 shrink-0 items-center rounded-md border transition-colors cursor-pointer ${
                      nightEnabled
                        ? 'border-indigo-400/70 bg-indigo-500/80'
                        : 'border-slate-700 bg-slate-800'
                    }`}
                  >
                    <span
                      className={`inline-block h-3.5 w-3.5 transform rounded-xs bg-white transition-transform ${
                        nightEnabled ? 'translate-x-5' : 'translate-x-1'
                      }`}
                    />
                  </button>
                </div>

                {/* Auto Siren Switch & Volume */}
                <div className="border border-white/12 rounded-xl bg-[#0D1827]/95 p-3 space-y-3 shadow-sm">
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <div className="text-xs font-semibold text-slate-100">
                        {t.airRaidSiren}
                      </div>
                      <div className="text-[11px] text-slate-400">
                        {t.autoOnInRaions}
                      </div>
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={sirenEnabled}
                      onClick={() => {
                        soundFx.playUiClick('toggle');
                        setSirenEnabled((v) => !v);
                      }}
                      className={`relative inline-flex h-5 w-10 shrink-0 items-center rounded-md border transition-colors cursor-pointer ${
                        sirenEnabled
                          ? 'border-emerald-400/70 bg-emerald-500/80'
                          : 'border-slate-700 bg-slate-800'
                      }`}
                    >
                      <span
                        className={`inline-block h-3.5 w-3.5 transform rounded-xs bg-white transition-transform ${
                          sirenEnabled ? 'translate-x-5' : 'translate-x-1'
                        }`}
                      />
                    </button>
                  </div>

                  <div className="space-y-1 pt-1 border-t border-white/10">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="text-slate-300">{t.sirenVolume}</span>
                      <span className="font-mono-tabular font-semibold text-amber-300">
                        {Math.round(sirenVolume * 100)}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      step={5}
                      value={Math.round(sirenVolume * 100)}
                      onChange={(e) => setSirenVolume(Number(e.target.value) / 100)}
                      style={{ '--slider-accent': '#F59E0B' } as CSSProperties}
                      className="tac-slider"
                    />
                  </div>
                </div>

                {/* Acoustic Channels */}
                <div className="border border-white/12 rounded-xl bg-[#0D1827]/95 p-3 space-y-3 shadow-sm">
                  <div className="text-xs font-semibold text-slate-100">{t.targetAndPvoVolume}</div>

                  <div className="space-y-1">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="text-slate-300">{t.droneVolume}</span>
                      <span className="font-mono-tabular font-semibold text-amber-300">
                        {Math.round(droneVolume * 100)}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      step={5}
                      value={Math.round(droneVolume * 100)}
                      onChange={(e) => setDroneVolume(Number(e.target.value) / 100)}
                      style={{ '--slider-accent': '#F59E0B' } as CSSProperties}
                      className="tac-slider"
                    />
                  </div>

                  <div className="space-y-1 pt-2 border-t border-white/10">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="text-slate-300">{t.missileAndInterceptVolume}</span>
                      <span className="font-mono-tabular font-semibold text-sky-300">
                        {Math.round(missileVolume * 100)}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      step={5}
                      value={Math.round(missileVolume * 100)}
                      onChange={(e) => setMissileVolume(Number(e.target.value) / 100)}
                      style={{ '--slider-accent': '#38BDF8' } as CSSProperties}
                      className="tac-slider"
                    />
                  </div>
                </div>

                {/* Alert Holdover Delay */}
                <div className="border border-white/12 rounded-xl bg-[#0D1827]/95 p-3 space-y-2 shadow-sm">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-slate-100">
                      {t.alertHoldover}
                    </span>
                    <span className="font-mono-tabular text-xs font-bold text-amber-300 whitespace-nowrap">
                      {alertHoldoverSec} {t.secShort}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={60}
                    step={1}
                    value={alertHoldoverSec}
                    onChange={(e) => setAlertHoldoverSec(Number(e.target.value))}
                    style={{ '--slider-accent': '#F59E0B' } as CSSProperties}
                    className="tac-slider"
                  />
                  <div className="grid grid-cols-4 border border-white/12 rounded-lg overflow-hidden divide-x divide-white/12">
                    {[0, 5, 15, 30].map((sec) => (
                      <button
                        key={sec}
                        type="button"
                        onClick={() => setAlertHoldoverSec(sec)}
                        className={`py-1 text-[11px] font-mono-tabular font-medium transition-colors cursor-pointer ${
                          alertHoldoverSec === sec
                            ? 'bg-amber-500/25 text-amber-100'
                            : 'bg-[#0B1422] text-slate-400 hover:text-slate-100'
                        }`}
                      >
                        {sec}{t.secShort}
                      </button>
                    ))}
                  </div>
                  <p className="text-[11px] leading-relaxed text-slate-400">
                    {t.alertHoldoverDesc}
                  </p>
                </div>

                {/* Alert Trigger Radius */}
                <div className="border border-white/12 rounded-xl bg-[#0D1827]/95 p-3 space-y-2 shadow-sm">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-slate-100">
                      {t.alertRadius}
                    </span>
                    <span className="font-mono-tabular text-xs font-bold text-sky-300 whitespace-nowrap">
                      {alertRadiusKm} {t.kmShort}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={200}
                    step={5}
                    value={alertRadiusKm}
                    onChange={(e) => setAlertRadiusKm(Number(e.target.value))}
                    style={{ '--slider-accent': '#38BDF8' } as CSSProperties}
                    className="tac-slider"
                  />
                  <div className="grid grid-cols-4 border border-white/12 rounded-lg overflow-hidden divide-x divide-white/12">
                    {[0, 30, 60, 120].map((km) => (
                      <button
                        key={km}
                        type="button"
                        onClick={() => setAlertRadiusKm(km)}
                        className={`py-1 text-[11px] font-mono-tabular font-medium transition-colors cursor-pointer ${
                          alertRadiusKm === km
                            ? 'bg-sky-500/25 text-sky-100'
                            : 'bg-[#0B1422] text-slate-400 hover:text-slate-100'
                        }`}
                      >
                        {km} {t.kmShort}
                      </button>
                    ))}
                  </div>
                  <p className="text-[11px] leading-relaxed text-slate-400">
                    {t.alertRadiusDesc}
                  </p>
                </div>
              </section>
            )}

            {/* Strike Munitions: RU+UA in Sandbox, UA in AI mode */}
            {((gameMode === 'sandbox' && (catalogFilter === 'all' || catalogFilter === 'strike')) ||
              (gameMode === 'ai' && catalogFilter === 'strike')) && (
              <section className="space-y-3.5">
                {gameMode === 'sandbox' && (
                  <>
                    {/* Russian Military Airfield & Naval Platforms */}
                    <div className="space-y-1.5">
                      <div className="flex items-baseline justify-between">
                        <h2 className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                          {t.ruCarriersTitle}
                        </h2>
                        <span className="text-[10.5px] font-mono-tabular text-amber-300">{t.krKabBadge}</span>
                      </div>

                      <div className="border border-amber-400/20 rounded-xl bg-[#111D2D]/90 divide-y divide-white/10 overflow-hidden shadow-sm">
                        <button
                          type="button"
                          onClick={() => {
                            soundFx.playUiClick('toggle');
                            setAirfieldMenuOpen((v) => !v);
                          }}
                          className="w-full flex items-center gap-2.5 px-2.5 py-2 text-left hover:bg-[#1D2838] transition-colors cursor-pointer"
                        >
                          <AirfieldIcon className="w-12 h-8 shrink-0" />
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-xs font-semibold text-amber-100 truncate">
                                {t.ruAirfieldsTitle}
                              </span>
                              <span className="text-[10.5px] font-mono-tabular text-amber-300 whitespace-nowrap shrink-0">
                                {airfieldMenuOpen ? t.hideWord : t.basesCount(RUSSIAN_AIRBASE_PRESETS.length)}
                              </span>
                            </div>
                          </div>
                        </button>

                        {airfieldMenuOpen && (
                          <div className="bg-[#090D12] divide-y divide-white/10">
                            {RUSSIAN_AIRBASE_PRESETS.map((preset) => {
                              const isPlaced = airfields.some((a) => a.presetId === preset.id);
                              const aircraft = getAircraftLocalized(preset.defaultAircraftId, lang);
                              return (
                                <button
                                  key={preset.id}
                                  type="button"
                                  onClick={() => handleDeployPresetAirbase(preset)}
                                  className={`w-full flex items-center justify-between gap-2 px-3 py-2 text-left transition-colors cursor-pointer ${
                                    isPlaced ? 'bg-amber-500/12' : 'hover:bg-[#1D2838]'
                                  }`}
                                >
                                  <div className="min-w-0 flex-1 flex items-center gap-1.5">
                                    <Plane
                                      className="h-3 w-3 shrink-0"
                                      style={{ color: aircraft.accentColor }}
                                    />
                                    <span className="text-xs font-medium text-slate-100 truncate">
                                      {preset.name}
                                    </span>
                                    <span className="text-[10px] text-slate-500 truncate">
                                      {preset.region}
                                    </span>
                                  </div>
                                  <span
                                    className={`text-[10.5px] font-mono-tabular font-semibold whitespace-nowrap shrink-0 ${
                                      isPlaced ? 'text-amber-300' : 'text-sky-300'
                                    }`}
                                  >
                                    {isPlaced ? t.goToWord : t.showOnMap}
                                  </span>
                                </button>
                              );
                            })}

                            <button
                              type="button"
                              onClick={handleStartManualAirfieldPlacement}
                              className={`w-full px-3 py-2 text-left text-[11px] font-semibold transition-colors cursor-pointer ${
                                pendingAirfield
                                  ? 'bg-amber-500/18 text-amber-200'
                                  : 'text-slate-300 hover:bg-[#1D2838] hover:text-amber-200'
                              }`}
                            >
                              {pendingAirfield ? t.clickRuOrOccupied : t.placeCustomRuAirfield}
                            </button>
                          </div>
                        )}

                        <button
                          type="button"
                          onClick={handleStartNavalShipPlacement}
                          className={`w-full flex items-center gap-2.5 px-2.5 py-2 text-left transition-colors cursor-pointer ${
                            pendingShip ? 'bg-sky-500/16' : 'hover:bg-[#1D2838]'
                          }`}
                        >
                          <ShipIcon className="w-12 h-8 shrink-0" />
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-xs font-semibold text-sky-100 truncate">
                                {t.ruNavalShip}
                              </span>
                              <span className="font-mono-tabular text-[10.5px] font-semibold text-amber-300 whitespace-nowrap shrink-0">
                                {pendingShip ? t.inSeaWord : `8× ${getMunitionLocalized('kalibr', lang).shortName}`}
                              </span>
                            </div>
                            <div className="mt-0.5 text-[10.5px] text-slate-400 truncate">
                              {t.ruNavalShipSub}
                            </div>
                          </div>
                        </button>
                      </div>
                    </div>

                    {/* RU Ground Launchers */}
                    <div className="space-y-1.5">
                      <div className="flex items-baseline justify-between">
                        <h2 className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                          {t.ruGroundTitle}
                        </h2>
                        <span className="text-[10.5px] font-mono-tabular text-rose-300">{t.groundLaunchersTag}</span>
                      </div>

                      <div className="border border-rose-400/20 rounded-xl bg-[#111D2D]/90 divide-y divide-white/10 overflow-hidden shadow-sm">
                        {MUNITIONS.filter(
                          (m) =>
                            m.faction !== 'UA' &&
                            !m.aiOnly &&
                            !m.airLaunchedOnly &&
                            !m.seaLaunchedOnly &&
                            m.id !== 'gerbera-foam' &&
                            m.id !== 'gerbera-2-foam',
                        ).map((rawItem) => {
                          const isGerberaEntry = rawItem.id === 'gerbera-warhead';
                          const isGerbera2Entry = rawItem.id === 'gerbera-2';
                          const isConfigurableGerbera = isGerberaEntry || isGerbera2Entry;
                          const item = getMunitionLocalized(rawItem.id, lang);
                          const isPending =
                            pendingPlacement?.kind === 'strike' &&
                            (isGerberaEntry
                              ? pendingPlacement.id === 'gerbera-warhead' ||
                                pendingPlacement.id === 'gerbera-foam'
                              : isGerbera2Entry
                                ? pendingPlacement.id === 'gerbera-2' ||
                                  pendingPlacement.id === 'gerbera-2-foam'
                                : pendingPlacement.id === item.id);
                          return (
                            <button
                              key={item.id}
                              type="button"
                              onClick={() => {
                                if (isGerberaEntry) {
                                  soundFx.playUiClick('tap');
                                  setGerberaConfigKind('gerbera');
                                } else if (isGerbera2Entry) {
                                  soundFx.playUiClick('tap');
                                  setGerberaConfigKind('gerbera-2');
                                } else {
                                  handleSelectStrikeCatalog(item.id);
                                }
                              }}
                              className={`w-full flex items-center gap-2.5 px-2.5 py-2 text-left transition-colors cursor-pointer ${
                                isPending ? 'bg-amber-500/14' : 'hover:bg-[#1D2838]'
                              }`}
                            >
                              <div className="relative w-12 h-8 shrink-0">
                                <MunitionIcon id={item.id} className="w-12 h-8" />
                              </div>
                              <div className="min-w-0 flex-1">
                                <div className="flex items-center justify-between gap-2">
                                  <span className="text-xs font-semibold text-slate-100 truncate">
                                    {isGerberaEntry
                                      ? t.gerberaCatalogName
                                      : isGerbera2Entry
                                        ? t.gerbera2CatalogName
                                        : item.name}
                                  </span>
                                  <span
                                    className={`font-mono-tabular text-[11px] font-semibold whitespace-nowrap shrink-0 ${
                                      isPending
                                        ? 'text-amber-300'
                                        : isConfigurableGerbera
                                          ? 'text-amber-200'
                                          : rawItem.noWarhead
                                            ? 'text-amber-200/90'
                                            : 'text-rose-300'
                                    }`}
                                  >
                                    {isPending
                                      ? t.onMapWord
                                      : isConfigurableGerbera
                                        ? 'БЧ / без БЧ'
                                        : rawItem.noWarhead
                                          ? rawItem.isRadarDecoy
                                            ? 'РЛС-приманка'
                                            : '0 HP'
                                          : `-${item.damage} HP`}
                                  </span>
                                </div>
                                <div className="mt-0.5 text-[10.5px] font-mono-tabular text-slate-400 truncate">
                                  {isGerberaEntry ? (
                                    <span className="text-amber-200/85">{t.gerberaCatalogHint}</span>
                                  ) : isGerbera2Entry ? (
                                    <span className="text-amber-200/85">{t.gerbera2CatalogHint}</span>
                                  ) : (
                                    <>
                                      {item.category} · {item.realSpeedKmh} {t.kmhShort} · {t.ammoShort} {item.maxAmmo}
                                      {item.maxRangeKm
                                        ? ` · ≤${item.maxRangeKm} ${t.kmShort}`
                                        : item.kabMaxRangeKm
                                          ? ` · ≤${item.kabMaxRangeKm} ${t.kmShort}`
                                          : ''}
                                      {rawItem.noWarhead && rawItem.isRadarDecoy ? ' · РЛС-приманка' : ''}
                                    </>
                                  )}
                                </div>
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </>
                )}

                {/* UA Airfields & Strike (available in both Sandbox and AI mode) */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <span className="flex h-2.5 w-1.5 flex-col overflow-hidden rounded-xs shrink-0" aria-hidden="true">
                        <span className="h-1.5 w-full bg-blue-500" />
                        <span className="h-1.5 w-full bg-yellow-400" />
                      </span>
                      <h2 className="text-[11px] font-semibold uppercase tracking-wider text-sky-300">
                        {t.uaSectionTitle}
                      </h2>
                    </div>
                    <span className="text-[10.5px] font-mono-tabular text-sky-400 whitespace-nowrap">
                      {t.uaTerritoryTag}
                    </span>
                  </div>

                  <div className="border border-sky-400/25 rounded-xl bg-[#111D2D]/90 divide-y divide-white/10 overflow-hidden shadow-sm">
                    <button
                      type="button"
                      onClick={() => {
                        soundFx.playUiClick('toggle');
                        setUaAirfieldMenuOpen((v) => !v);
                      }}
                      className="w-full flex items-center gap-2.5 px-2.5 py-2 text-left hover:bg-[#1D2838] transition-colors cursor-pointer"
                    >
                      <AirfieldIcon className="w-12 h-8 shrink-0" />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-sky-100 truncate">
                            {t.uaAirfieldsTitle}
                          </span>
                          <span className="text-[10.5px] font-mono-tabular text-sky-300 whitespace-nowrap shrink-0">
                            {uaAirfieldMenuOpen
                              ? t.hideWord
                              : gameMode === 'ai'
                                ? `$${UA_AIRFIELD_AI_COST}`
                                : t.basesCount(UKRAINIAN_AIRBASE_PRESETS.length)}
                          </span>
                        </div>
                      </div>
                    </button>

                    {uaAirfieldMenuOpen && (
                      <div className="bg-[#090D12] divide-y divide-white/10">
                        {UKRAINIAN_AIRBASE_PRESETS.map((preset) => {
                          const isPlaced = airfields.some((a) => a.presetId === preset.id);
                          const aircraft = getAircraftLocalized(preset.defaultAircraftId, lang);
                          const cantAffordAf = gameMode === 'ai' && !isPlaced && money < UA_AIRFIELD_AI_COST;
                          return (
                            <button
                              key={preset.id}
                              type="button"
                              onClick={() => handleDeployPresetAirbase(preset)}
                              className={`w-full flex items-center justify-between gap-2 px-3 py-2 text-left transition-colors cursor-pointer ${
                                isPlaced
                                  ? 'bg-sky-500/14'
                                  : cantAffordAf
                                    ? 'opacity-50 hover:bg-[#1D2838]'
                                    : 'hover:bg-[#1D2838]'
                              }`}
                            >
                              <div className="min-w-0 flex-1 flex items-center gap-1.5">
                                <Plane
                                  className="h-3 w-3 shrink-0"
                                  style={{ color: aircraft.accentColor }}
                                />
                                <span className="text-xs font-medium text-slate-100 truncate">
                                  {preset.name}
                                </span>
                                <span className="text-[10px] text-slate-500 truncate">
                                  {preset.region}
                                </span>
                              </div>
                              <span
                                className={`text-[10.5px] font-mono-tabular font-semibold whitespace-nowrap shrink-0 ${
                                  isPlaced
                                    ? 'text-sky-300'
                                    : cantAffordAf
                                      ? 'text-red-400'
                                      : gameMode === 'ai'
                                        ? 'text-amber-300'
                                        : 'text-blue-300'
                                }`}
                              >
                                {isPlaced
                                  ? t.goToWord
                                  : gameMode === 'ai'
                                    ? `$${UA_AIRFIELD_AI_COST}`
                                    : t.showOnMap}
                              </span>
                            </button>
                          );
                        })}

                        <button
                          type="button"
                          onClick={handleStartManualUaAirfieldPlacement}
                          className={`w-full px-3 py-2 text-left text-[11px] font-semibold transition-colors cursor-pointer flex items-center justify-between gap-2 ${
                            pendingAirfieldUa
                              ? 'bg-sky-500/20 text-sky-200'
                              : gameMode === 'ai' && money < UA_AIRFIELD_AI_COST
                                ? 'opacity-50 text-slate-400 hover:bg-[#1D2838]'
                                : 'text-slate-300 hover:bg-[#1D2838] hover:text-sky-200'
                          }`}
                        >
                          <span className="truncate">
                            {pendingAirfieldUa ? t.clickControlledUa : t.placeCustomUaAirfield}
                          </span>
                          {gameMode === 'ai' && !pendingAirfieldUa && (
                            <span
                              className={`font-mono-tabular shrink-0 ${
                                money < UA_AIRFIELD_AI_COST ? 'text-red-400' : 'text-amber-300'
                              }`}
                            >
                              ${UA_AIRFIELD_AI_COST}
                            </span>
                          )}
                        </button>
                      </div>
                    )}

                    {MUNITIONS.filter(
                      (m) =>
                        m.faction === 'UA' &&
                        !m.aiOnly &&
                        !m.airLaunchedOnly,
                    ).map((rawItem) => {
                      const item = getMunitionLocalized(rawItem.id, lang);
                      const isPending =
                        pendingPlacement?.kind === 'strike' &&
                        pendingPlacement.id === item.id;
                      const itemCost = rawItem.cost ?? 0;
                      const cantAfford =
                        gameMode === 'ai' &&
                        itemCost > 0 &&
                        money < itemCost;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => handleSelectStrikeCatalog(item.id)}
                          className={`w-full flex items-center gap-2.5 px-2.5 py-2 text-left transition-colors cursor-pointer ${
                            isPending
                              ? 'bg-sky-500/16'
                              : cantAfford
                                ? 'opacity-50 hover:bg-[#1D2838]'
                                : 'hover:bg-[#1D2838]'
                          }`}
                        >
                          <MunitionIcon id={item.id} className="w-12 h-8 shrink-0" />
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-xs font-semibold text-slate-100 truncate">
                                {item.name}
                              </span>
                              {isPending ? (
                                <span className="font-mono-tabular text-[11px] font-semibold text-sky-300 whitespace-nowrap shrink-0">
                                  {t.onUaMapWord}
                                </span>
                              ) : gameMode === 'ai' && itemCost > 0 ? (
                                <span
                                  className={`font-mono-tabular text-[11px] font-bold whitespace-nowrap shrink-0 ${
                                    cantAfford ? 'text-red-400' : 'text-amber-300'
                                  }`}
                                >
                                  ${itemCost}
                                </span>
                              ) : rawItem.isRecon ? (
                                <span className="font-mono-tabular text-[11px] font-semibold text-cyan-300 whitespace-nowrap shrink-0">
                                  R {rawItem.reconRadiusKm ?? 65} {t.kmShort}
                                </span>
                              ) : rawItem.noWarhead ? (
                                <span className="font-mono-tabular text-[11px] font-semibold text-amber-200/90 whitespace-nowrap shrink-0">
                                  {rawItem.isRadarDecoy ? 'РЛС-приманка' : '0 HP'}
                                </span>
                              ) : (
                                <span className="font-mono-tabular text-[11px] font-semibold text-rose-300 whitespace-nowrap shrink-0">
                                  -{item.damage} HP
                                </span>
                              )}
                            </div>
                            <div className="mt-0.5 text-[10.5px] font-mono-tabular text-slate-400 truncate">
                              {item.category} · {item.realSpeedKmh} {t.kmhShort} · {t.ammoShort} {item.maxAmmo}
                              {item.maxRangeKm ? ` · ≤${item.maxRangeKm} ${t.kmShort}` : ''}
                              {rawItem.isRecon
                                ? gameMode === 'ai'
                                  ? ` · ${t.reconDescBadge}`
                                  : ''
                                : rawItem.noWarhead
                                  ? ` · ${rawItem.isRadarDecoy ? 'РЛС-приманка · 0 HP' : 'Без БЧ · 0 HP'}`
                                  : gameMode === 'ai'
                                    ? ` · -${item.damage} HP`
                                    : ''}
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </section>
            )}

            {/* ППО / Air Defense Section */}
            {(catalogFilter === 'all' || catalogFilter === 'pvo') && (
              <section className={catalogFilter === 'all' ? 'pt-3 border-t border-slate-800 space-y-2' : 'space-y-2'}>
                <div className="flex items-baseline justify-between gap-2">
                  <h2 className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    {t.pvoSectionTitle}
                  </h2>
                  <span className="text-[10.5px] font-mono-tabular text-emerald-400">
                    {gameMode === 'ai' ? `${t.autoInterceptTag} · ${t.unlimitedTag}` : t.autoInterceptTag}
                  </span>
                </div>

                {(gameMode === 'ai'
                  ? [{ title: t.pvoUaTitle, items: AIR_DEFENSE_SYSTEMS.filter((rawPvo) => rawPvo.faction !== 'RU') }]
                  : [
                      { title: t.pvoUaTitle, items: AIR_DEFENSE_SYSTEMS.filter((rawPvo) => rawPvo.faction !== 'RU') },
                      { title: t.pvoRuTitle, items: AIR_DEFENSE_SYSTEMS.filter((rawPvo) => rawPvo.faction === 'RU') },
                    ]
                ).map((group) => (
                  <div key={group.title} className="space-y-1">
                    {gameMode === 'sandbox' && (
                      <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 px-0.5">
                        {group.title}
                      </div>
                    )}
                    <div className="border border-emerald-400/20 rounded-xl bg-[#111D2D]/90 divide-y divide-white/10 overflow-hidden shadow-sm">
                      {group.items.map((rawPvo) => {
                        const pvo = getPvoLocalized(rawPvo.id, lang);
                        const isPending =
                          pendingPlacement?.kind === 'pvo' && pendingPlacement.id === pvo.id;
                        const cantAfford = gameMode === 'ai' && money < pvo.cost;
                        const unitWord =
                          pvo.id === 'mg-pickup' || pvo.id === 'ru-mg-pickup'
                            ? t.roundsShort
                            : pvo.isGun
                              ? t.burstsShort
                              : t.missilesShort;
                        return (
                          <button
                            key={pvo.id}
                            type="button"
                            onClick={() => handleSelectPvoCatalog(pvo.id)}
                            className={`w-full flex items-center gap-2.5 px-2.5 py-2 text-left transition-colors cursor-pointer ${
                              isPending
                                ? 'bg-emerald-500/14'
                                : cantAfford
                                  ? 'opacity-50 hover:bg-[#1D2838]'
                                  : 'hover:bg-[#1D2838]'
                            }`}
                          >
                            <AirDefenseIcon id={pvo.id} className="w-12 h-8 shrink-0" />
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-xs font-semibold text-slate-100 truncate">
                                  {pvo.name}
                                </span>
                                {isPending ? (
                                  <span className="text-[11px] font-mono-tabular font-semibold text-emerald-300 whitespace-nowrap shrink-0">
                                    {t.onMapWord}
                                  </span>
                                ) : gameMode === 'ai' ? (
                                  <span
                                    className={`font-mono-tabular text-[11px] font-bold whitespace-nowrap shrink-0 ${
                                      cantAfford ? 'text-red-400' : 'text-amber-300'
                                    }`}
                                  >
                                    ${pvo.cost}
                                  </span>
                                ) : (
                                  <span className="font-mono-tabular text-[11px] font-semibold text-slate-300 whitespace-nowrap shrink-0">
                                    {pvo.maxHp} HP
                                  </span>
                                )}
                              </div>
                              <div className="mt-0.5 text-[10.5px] font-mono-tabular text-slate-400 truncate">
                                {pvo.isRadar
                                  ? t.radarOverview(pvo.rangeKm)
                                  : t.pvoSpecsLine(pvo.rangeKm, pvo.maxAmmo, unitWord, pvo.cooldownSec)}
                              </div>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </section>
            )}

            {/* Buildings & Infrastructure Objects */}
            {(catalogFilter === 'all' || catalogFilter === 'infra') && (
              <section className={catalogFilter === 'all' ? 'pt-3 border-t border-slate-800 space-y-2' : 'space-y-2'}>
                <div className="flex items-baseline justify-between">
                  <h2 className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    {gameMode === 'ai' ? t.defendedObjectsTitle : t.infraAndObjectsTitle}
                  </h2>
                  <span className="text-[10.5px] font-mono-tabular text-amber-300">
                    {gameMode === 'ai' ? `+$${aiIncomePerSec}${t.perSecShort}` : t.typesCount(BUILDINGS.length)}
                  </span>
                </div>

                {/* Building Size Control */}
                <div className="border border-cyan-400/20 rounded-xl bg-[#0D1827]/95 p-3 space-y-2 shadow-sm">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="text-slate-200 font-medium">{t.buildingScaleLabel}</span>
                    <span className="font-mono-tabular font-bold text-cyan-300">
                      {Math.round(buildingScale * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={50}
                    max={200}
                    step={5}
                    value={Math.round(buildingScale * 100)}
                    onChange={(e) => setBuildingScale(Number(e.target.value) / 100)}
                    style={{ '--slider-accent': '#38BDF8' } as CSSProperties}
                    className="tac-slider"
                  />
                  <div className="grid grid-cols-3 border border-white/12 rounded-lg overflow-hidden divide-x divide-white/12">
                    {[0.75, 1, 1.5].map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => setBuildingScale(preset)}
                        className={`py-1 text-[10.5px] font-mono-tabular font-medium transition-colors cursor-pointer ${
                          Math.abs(buildingScale - preset) < 0.02
                            ? 'bg-cyan-500/25 text-cyan-100'
                            : 'bg-[#0B1422] text-slate-400 hover:text-slate-100'
                        }`}
                      >
                        {Math.round(preset * 100)}%
                      </button>
                    ))}
                  </div>
                </div>

                {gameMode === 'ai' && (
                  <div className="space-y-2.5">
                    {/* Daily Building Limit & Paid Infrastructure Catalog */}
                    <div className="flex items-center justify-between rounded-xl border border-white/12 bg-[#0D1827]/95 px-3 py-2 text-[11px] font-mono-tabular">
                      <span className={dailyBuildingsUsed >= MAX_DAILY_BUILDINGS ? 'text-rose-300 font-semibold' : 'text-sky-300 font-semibold'}>
                        {t.dailyLimitLabel(dailyBuildingsUsed, MAX_DAILY_BUILDINGS)}
                      </span>
                      <span className="text-slate-400">{BUILDINGS.length}</span>
                    </div>

                    <div className="border border-cyan-400/20 rounded-xl bg-[#111D2D]/90 divide-y divide-white/10 overflow-hidden shadow-sm">
                      {BUILDINGS.map((rawBldg) => {
                        const bldg = getBuildingLocalized(rawBldg.id, lang);
                        const isPending =
                          pendingPlacement?.kind === 'infra' && pendingPlacement.id === bldg.id;
                        const cantAfford = money < bldg.cost;
                        const limitReached = dailyBuildingsUsed >= MAX_DAILY_BUILDINGS;
                        return (
                          <button
                            key={bldg.id}
                            type="button"
                            onClick={() => handleSelectInfraCatalog(bldg.id)}
                            className={`w-full flex items-center gap-2.5 px-2.5 py-2 text-left transition-colors cursor-pointer ${
                              isPending
                                ? 'bg-sky-500/14'
                                : cantAfford || limitReached
                                  ? 'opacity-50 hover:bg-[#1D2838]'
                                  : 'hover:bg-[#1D2838]'
                            }`}
                          >
                            <BuildingIcon id={bldg.id} className="w-12 h-8 shrink-0" />
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-xs font-semibold text-slate-100 truncate">
                                  {bldg.name}
                                </span>
                                {isPending ? (
                                  <span className="text-[11px] font-mono-tabular font-semibold text-sky-300 whitespace-nowrap shrink-0">
                                    {t.onMapWord}
                                  </span>
                                ) : (
                                  <span
                                    className={`font-mono-tabular text-[11px] font-bold whitespace-nowrap shrink-0 ${
                                      cantAfford || limitReached ? 'text-red-400' : 'text-amber-300'
                                    }`}
                                  >
                                    ${bldg.cost}
                                  </span>
                                )}
                              </div>
                              <div className="mt-0.5 text-[10.5px] font-mono-tabular text-slate-400 truncate">
                                +${bldg.incomePerSec}{t.perSecShort} · {bldg.maxHp} HP · {bldg.category}
                              </div>
                            </div>
                          </button>
                        );
                      })}
                    </div>

                    {/* Friendly Defended Objects */}
                    {playerBuildings.length > 0 && (
                      <div className="border border-emerald-400/20 rounded-xl bg-[#111D2D]/90 divide-y divide-white/10 overflow-hidden shadow-sm">
                        {playerBuildings.map((b, idx) => {
                          const spec = getBuildingLocalized(b.buildingId, lang);
                          const isDead = b.hp <= 0;
                          const bLvl = b.level ?? 1;
                          const lvlStats = getBuildingLevelStats(b.buildingId, bLvl);
                          const upgradeCost = getBuildingUpgradeCost(b.buildingId, bLvl);
                          const repairCost = getBuildingRepairCost(b.buildingId, bLvl, b.hp, b.maxHp);
                          const hpRatio = Math.max(0, Math.min(1, b.hp / Math.max(1, b.maxHp)));
                          const hpColor = isDead ? '#64748B' : hpRatio > 0.55 ? '#22C55E' : hpRatio > 0.25 ? '#F59E0B' : '#EF4444';
                          const pRatio = isDead ? 0 : (powerGrid.buildingPowerById[b.id] ?? 1);
                          const pStatus = powerGrid.buildingStatusById[b.id];
                          const effIncome = isDead
                            ? 0
                            : Math.round(lvlStats.incomePerSec * pRatio * 10) / 10;
                          const pPct = Math.round(pRatio * 100);
                          return (
                            <div key={b.id} className={`px-2.5 py-2 space-y-1.5 ${isDead ? 'opacity-65 bg-[#05080D]' : 'hover:bg-[#0D1624]'}`}>
                              <button
                                type="button"
                                onClick={() => setFocusCoords({ lat: b.lat, lng: b.lng })}
                                className="w-full flex items-center gap-2 text-left cursor-pointer"
                              >
                                <Building2 className="h-3.5 w-3.5 shrink-0" style={{ color: isDead ? '#475569' : spec.accentColor }} />
                                <div className="min-w-0 flex-1">
                                  <div className="flex items-center justify-between gap-1.5">
                                    <span className={`text-xs font-semibold truncate ${isDead ? 'text-slate-400 line-through' : 'text-slate-100'}`}>
                                      #{idx + 1} · {spec.name}{' '}
                                      <span className="font-mono-tabular text-[10px] text-sky-300">
                                        {t.levelShort(bLvl)}
                                      </span>
                                    </span>
                                    <span className="font-mono-tabular text-[11px] font-semibold shrink-0" style={{ color: hpColor }}>
                                      +${effIncome}{t.perSecShort} · {Math.max(0, Math.ceil(b.hp))}/{b.maxHp}
                                    </span>
                                  </div>
                                  {!isDead && (
                                    <div className="mt-0.5 flex items-center justify-between text-[10px] font-mono-tabular">
                                      <span
                                        className={
                                          pStatus === 'blackout' || pPct <= 1
                                            ? 'text-red-400 font-semibold'
                                            : pPct < 88
                                              ? 'text-amber-300'
                                              : 'text-sky-300'
                                        }
                                      >
                                        {pStatus === 'blackout'
                                          ? '⚡ БЛЭКАУТ (0%)'
                                          : `⚡ Свет ${pPct}%`}
                                      </span>
                                      {pRatio < 0.99 && lvlStats.incomePerSec > 0 && (
                                        <span className="text-slate-500">
                                          база +${lvlStats.incomePerSec}
                                        </span>
                                      )}
                                    </div>
                                  )}
                                  <div className="mt-1 h-1 w-full bg-slate-800 overflow-hidden">
                                    <div className="h-full transition-all" style={{ width: `${Math.round(hpRatio * 100)}%`, backgroundColor: hpColor }} />
                                  </div>
                                </div>
                              </button>
                              {isDead ? (
                                <div className="font-mono-tabular text-[10px] font-semibold text-rose-400/90">
                                  0/{b.maxHp} HP
                                </div>
                              ) : (
                                <div className="flex items-center gap-1.5">
                                  {b.hp < b.maxHp && (
                                    <button
                                      type="button"
                                      onClick={() => handleRepairBuilding(b.id)}
                                      className="flex-1 flex items-center justify-center gap-1 rounded border border-emerald-500/45 bg-emerald-500/15 hover:bg-emerald-500/25 px-2 py-1 text-[10.5px] font-semibold text-emerald-200 transition-colors cursor-pointer"
                                    >
                                      <Wrench className="h-3 w-3 shrink-0" />
                                      <span>{t.repairBtn} {gameMode === 'ai' ? `($${repairCost})` : ''}</span>
                                    </button>
                                  )}
                                  {upgradeCost !== null ? (
                                    <button
                                      type="button"
                                      onClick={() => handleUpgradeBuilding(b.id)}
                                      className="flex-1 flex items-center justify-center gap-1 rounded border border-amber-500/45 bg-amber-500/15 hover:bg-amber-500/25 px-2 py-1 text-[10.5px] font-semibold text-amber-200 transition-colors cursor-pointer"
                                    >
                                      <ArrowUpCircle className="h-3 w-3 shrink-0" />
                                      <span>
                                        {gameMode === 'ai'
                                          ? t.upgradeBtn(bLvl + 1, upgradeCost)
                                          : t.levelShort(bLvl + 1)}
                                      </span>
                                    </button>
                                  ) : (
                                    <span className="rounded border border-slate-700 bg-slate-800/70 px-1.5 py-0.5 font-mono-tabular text-[10px] font-semibold text-amber-300">
                                      {t.maxLevelBadge}
                                    </span>
                                  )}
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}

                    {/* Enemy AI Targets */}
                    {aiEnemyBuildings.length > 0 && (
                      <div className="pt-2 border-t border-slate-800 space-y-1.5">
                        <div className="flex items-baseline justify-between">
                          <h2 className="text-[11px] font-semibold uppercase tracking-wider text-rose-300">
                            {t.enemyTargetsTitle}
                          </h2>
                          <span className="text-[10.5px] font-mono-tabular text-rose-300">
                            {aliveAiEnemyBuildings.length}
                          </span>
                        </div>
                        <div className="border border-rose-500/25 rounded bg-[#070B12] divide-y divide-slate-800/80 overflow-hidden">
                          {aiEnemyBuildings.map((b, idx) => {
                            const spec = getBuildingLocalized(b.buildingId, lang);
                            const isDead = b.hp <= 0;
                            const hpRatio = Math.max(0, Math.min(1, b.hp / Math.max(1, b.maxHp)));
                            const bounty = getAiBuildingBounty(b.buildingId);
                            return (
                              <button
                                key={b.id}
                                type="button"
                                onClick={() => setFocusCoords({ lat: b.lat, lng: b.lng, zoom: 7 })}
                                className={`w-full flex items-center gap-2 px-2.5 py-2 text-left cursor-pointer ${
                                  isDead ? 'opacity-60 bg-[#05080D]' : 'hover:bg-rose-950/20'
                                }`}
                              >
                                <Crosshair className={`h-3.5 w-3.5 shrink-0 ${isDead ? 'text-slate-500' : 'text-rose-400'}`} />
                                <div className="min-w-0 flex-1">
                                  <div className="flex items-center justify-between gap-2">
                                    <span className={`text-xs font-semibold truncate ${isDead ? 'text-slate-400 line-through' : 'text-rose-100'}`}>
                                      #{idx + 1} · {spec.name}
                                    </span>
                                    <span className={`font-mono-tabular text-[11px] font-semibold shrink-0 ${isDead ? 'text-slate-500' : 'text-amber-300'}`}>
                                      {isDead ? `0/${b.maxHp}` : `+$${bounty} · ${Math.ceil(b.hp)}/${b.maxHp}`}
                                    </span>
                                  </div>
                                  <div className="mt-1 h-1 w-full bg-slate-800 overflow-hidden">
                                    <div className="h-full bg-rose-500 transition-all" style={{ width: `${Math.round(hpRatio * 100)}%` }} />
                                  </div>
                                </div>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {gameMode === 'sandbox' && (
                    <div className="space-y-2">
                    <button
                      type="button"
                      onClick={handleDeployUkrainePowerGrid}
                      className="w-full flex items-center justify-center gap-1.5 rounded-xl border border-sky-400/45 bg-gradient-to-r from-sky-500/18 to-cyan-500/15 hover:from-sky-500/28 hover:to-cyan-500/25 px-3 py-2.5 text-[11.5px] font-bold text-sky-100 transition-colors cursor-pointer"
                    >
                      <Zap className="h-3.5 w-3.5 text-sky-300 shrink-0" />
                      <span>Развернуть энергосистему Украины</span>
                    </button>
                    <div className="border border-cyan-400/20 rounded-xl bg-[#111D2D]/90 divide-y divide-white/10 overflow-hidden shadow-sm">
                      {BUILDINGS.map((rawBldg) => {
                        const bldg = getBuildingLocalized(rawBldg.id, lang);
                        const isPending =
                          pendingPlacement?.kind === 'infra' && pendingPlacement.id === bldg.id;
                        return (
                          <button
                            key={bldg.id}
                            type="button"
                            onClick={() => handleSelectInfraCatalog(bldg.id)}
                            className={`w-full flex items-center gap-2.5 px-2.5 py-2 text-left transition-colors cursor-pointer ${
                              isPending ? 'bg-sky-500/14' : 'hover:bg-[#1D2838]'
                            }`}
                          >
                            <BuildingIcon id={bldg.id} className="w-12 h-8 shrink-0" />
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-xs font-semibold text-slate-100 truncate">
                                  {bldg.name}
                                </span>
                                <span
                                  className={`font-mono-tabular text-[11px] font-semibold whitespace-nowrap shrink-0 ${
                                    isPending ? 'text-sky-300' : 'text-emerald-300'
                                  }`}
                                >
                                  {isPending ? t.onMapWord : `${bldg.maxHp} HP`}
                                </span>
                              </div>
                              <div className="mt-0.5 text-[10.5px] text-slate-400 truncate">
                                {bldg.category} · {bldg.summary}
                              </div>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </section>
            )}

            {/* Placed Player Units List */}
            {(catalogFilter === 'units' || catalogFilter === 'all') && (
              <section
                className={
                  catalogFilter === 'units' ? 'space-y-2.5' : 'pt-3 border-t border-slate-800 space-y-2.5'
                }
              >
                <div className="flex items-baseline justify-between">
                  <h2 className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    {t.deployedOnMapTitle}
                  </h2>
                  <span className="font-mono-tabular text-[11px] font-semibold text-slate-300">
                    {playerUnitsCount} {t.unitsShort}
                  </span>
                </div>

                {playerUnitsCount === 0 ? (
                  <p className="border border-slate-800/80 rounded bg-[#070B12] p-3 text-xs text-slate-500 leading-relaxed">
                    {t.emptyMapHint}
                  </p>
                ) : (
                  <div className="border border-white/12 rounded-xl divide-y divide-white/10 overflow-hidden bg-[#111D2D]/90 shadow-sm">
                    {playerAirfields.map((af) => {
                      const acSpec = getAircraftLocalized(af.selectedAircraftId, lang);
                      const isSelected = selectedAirfieldId === af.id;
                      const isUa = af.faction === 'UA';
                      const territory = getTerritoryAt(af.lat, af.lng);
                      const occupied = territory === 'UA' && isPointInOccupiedTerritory(af.lat, af.lng);
                      const afRefund = Math.round(UA_AIRFIELD_AI_COST * 0.5);
                      const readyBoards = Object.values(af.hangarAircraft ?? {}).reduce((s, n) => s + (n ?? 0), 0);
                      return (
                        <div
                          key={af.id}
                          className={`flex items-center justify-between gap-2 px-2.5 py-2 transition-colors ${
                            isSelected
                              ? isUa
                                ? 'bg-sky-500/14'
                                : 'bg-amber-500/12'
                              : 'hover:bg-[#0D1624]'
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => {
                              handleSelectAirfield(af.id);
                              setFocusCoords({ lat: af.lat, lng: af.lng });
                              soundFx.playSelectLauncher();
                            }}
                            className="flex flex-1 items-center gap-2 min-w-0 text-left cursor-pointer"
                          >
                            <Plane
                              className="h-3.5 w-3.5 shrink-0"
                              style={{ color: acSpec.accentColor }}
                            />
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-xs font-semibold text-slate-100 truncate">
                                  {af.name}
                                </span>
                                <span
                                  className={`font-mono-tabular text-[10.5px] font-semibold shrink-0 ${
                                    isUa ? 'text-sky-300' : 'text-amber-300'
                                  }`}
                                >
                                  {t.afInHangar}: {readyBoards}
                                </span>
                              </div>
                              <div className="mt-0.5 font-mono-tabular text-[10px] text-slate-400 truncate">
                                {occupied ? t.territoryOccupied : territory === 'RU' ? t.territoryRu : t.territoryUa}
                              </div>
                            </div>
                          </button>

                          <button
                            type="button"
                            onClick={() => handleRemoveAirfield(af.id)}
                            title={
                              gameMode === 'ai' && isUa ? t.sellTooltip(afRefund) : t.deleteBtn
                            }
                            aria-label={t.deleteBtn}
                            className="flex h-7 w-7 items-center justify-center rounded text-slate-400 hover:text-red-300 hover:bg-red-950/50 transition-colors shrink-0 cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      );
                    })}

                    {playerLaunchers.map((l, idx) => {
                      const spec = getMunitionLocalized(l.munitionId, lang);
                      const selPos = selectedLauncherIds.indexOf(l.id);
                      const isSelected = selPos >= 0;
                      const territory = getTerritoryAt(l.lat, l.lng);
                      const occupied = territory === 'UA' && isPointInOccupiedTerritory(l.lat, l.lng);
                      const isPayPerLaunch = Boolean(spec.perLaunchCost);
                      const launcherCost = isPayPerLaunch ? 0 : spec.cost ?? 0;
                      const reloadCost = isPayPerLaunch ? 0 : Math.round((spec.cost ?? 150) * 0.35);
                      return (
                        <div
                          key={l.id}
                          className={`px-2.5 py-2 space-y-1.5 transition-colors ${
                            isSelected ? 'bg-[#161F2C] ring-1 ring-inset ring-amber-400/45' : 'hover:bg-[#131B27]'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-1.5">
                            <button
                              type="button"
                              onClick={(e) => {
                                if (e.shiftKey || e.ctrlKey || e.metaKey) {
                                  handleToggleSelectLauncher(l.id);
                                } else {
                                  handleSelectLauncher(l.id);
                                  setFocusCoords({ lat: l.lat, lng: l.lng });
                                }
                                soundFx.playSelectLauncher();
                              }}
                              className="flex flex-1 items-center gap-2 min-w-0 text-left cursor-pointer"
                            >
                              <Crosshair
                                className="h-3.5 w-3.5 shrink-0"
                                style={{ color: spec.accentColor }}
                              />
                              <div className="min-w-0 flex-1">
                                <div className="flex items-center justify-between gap-2">
                                  <span className="text-xs font-semibold text-slate-100 truncate">
                                    {l.isNavalShip
                                      ? `${t.shipLabel} #${idx + 1} · ${spec.shortName}`
                                      : `${t.launcherLabel} #${idx + 1} · ${spec.shortName}`}
                                  </span>
                                  <span
                                    className={`font-mono-tabular text-[11px] font-semibold shrink-0 ${
                                      l.ammo > 0 ? 'text-slate-200' : 'text-red-400'
                                    }`}
                                  >
                                    {l.ammo}/{l.maxAmmo}
                                  </span>
                                </div>
                                <div className="mt-1 flex items-center gap-0.5">
                                  {Array.from({ length: l.maxAmmo }).map((_, slotIdx) => (
                                    <span
                                      key={slotIdx}
                                      className="h-1 flex-1 transition-colors"
                                      style={{
                                        backgroundColor:
                                          slotIdx < l.ammo ? spec.accentColor : 'rgba(51, 65, 85, 0.7)',
                                      }}
                                    />
                                  ))}
                                </div>
                                <div className="mt-1 font-mono-tabular text-[10px] text-slate-400 truncate">
                                  {l.isNavalShip
                                    ? t.territorySea
                                    : occupied
                                      ? t.territoryOccupied
                                      : territory === 'UA'
                                        ? t.territoryUa
                                        : t.territoryRu}{' '}
                                  ·{' '}
                                  {l.ammo > 0
                                    ? `${l.lat.toFixed(2)}, ${l.lng.toFixed(2)}`
                                    : l.munitionId === 'airstrike'
                                      ? t.sortieDone
                                      : t.ammoEmpty}
                                </div>
                              </div>
                            </button>

                            <button
                              type="button"
                              onClick={() => {
                                soundFx.playSelectLauncher();
                                handleToggleSelectLauncher(l.id);
                              }}
                              title={t.mobileMultiSelectHint}
                              className={`flex h-7 min-w-7 items-center justify-center rounded border px-1 font-mono-tabular text-[10px] font-bold transition-colors shrink-0 cursor-pointer ${
                                isSelected
                                  ? 'border-amber-400/75 bg-amber-500/20 text-amber-200'
                                  : 'border-white/10 bg-[#161F2C] text-slate-400 hover:text-white hover:border-white/25'
                              }`}
                            >
                              {isSelected ? `#${selPos + 1}` : '+'}
                            </button>

                            <button
                              type="button"
                              onClick={() => handleRemoveLauncher(l.id)}
                              title={
                                gameMode === 'ai' && launcherCost > 0
                                  ? t.sellTooltip(Math.round(launcherCost * 0.5))
                                  : t.deleteBtn
                              }
                              aria-label={t.deleteBtn}
                              className="flex h-7 w-7 items-center justify-center rounded text-slate-400 hover:text-red-300 hover:bg-red-950/50 transition-colors shrink-0 cursor-pointer"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>

                          {l.ammo < l.maxAmmo && (
                            <button
                              type="button"
                              onClick={() => handleReloadLauncher(l.id)}
                              className="w-full flex items-center justify-center gap-1 rounded border border-sky-500/40 bg-sky-500/10 hover:bg-sky-500/20 px-2 py-1 text-[10.5px] font-medium text-sky-200 cursor-pointer"
                            >
                              <RefreshCw className="h-3 w-3" />
                              <span>{t.reloadBtn} {gameMode === 'ai' && reloadCost > 0 ? `($${reloadCost})` : ''}</span>
                            </button>
                          )}
                        </div>
                      );
                    })}

                    {playerAirDefenses.map((p, idx) => {
                      const spec = getPvoLocalized(p.airDefenseId, lang);
                      const isDead = p.hp <= 0;
                      const hasRadarLink =
                        isDead ||
                        Boolean(spec.isRadar) ||
                        airDefenses.some((r) => {
                          const rSpec = AIR_DEFENSE_BY_ID[r.airDefenseId];
                          if (!rSpec.isRadar || r.hp <= 0) return false;
                          const sameSide =
                            gameMode === 'ai'
                              ? !r.isAi
                              : (rSpec.faction ?? 'UA') === (spec.faction ?? 'UA');
                          return (
                            sameSide &&
                            haversineDistanceKm(p.lat, p.lng, r.lat, r.lng) <= rSpec.rangeKm
                          );
                        });
                      const territory = getTerritoryAt(p.lat, p.lng);
                      const hpRatio = Math.max(0, Math.min(1, p.hp / Math.max(1, p.maxHp)));
                      const hpColor =
                        isDead ? '#64748B' : hpRatio > 0.55 ? '#22C55E' : hpRatio > 0.25 ? '#F59E0B' : '#EF4444';
                      const reloadCost = Math.round(spec.cost * 0.35);
                      const repairCost = Math.round(spec.cost * 0.25);
                      const isPvoSelected = selectedPvoId === p.id;
                      const isFireHold = Boolean(p.fireDisabled);
                      return (
                        <div
                          key={p.id}
                          className={`px-2.5 py-2 space-y-1.5 transition-colors ${
                            isDead
                              ? 'opacity-65 bg-[#05080D]'
                              : isPvoSelected
                                ? 'bg-[#132234] ring-1 ring-inset ring-emerald-400/50'
                                : 'hover:bg-[#0D1624]'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                handleSelectPvo(isPvoSelected ? null : p.id);
                                setFocusCoords({ lat: p.lat, lng: p.lng });
                                soundFx.playUiClick('tab');
                              }}
                              className="flex flex-1 items-center gap-2 min-w-0 text-left cursor-pointer"
                            >
                              {isFireHold && !isDead ? (
                                <ShieldAlert className="h-3.5 w-3.5 shrink-0 text-amber-400" />
                              ) : (
                                <Shield
                                  className="h-3.5 w-3.5 shrink-0"
                                  style={{ color: isDead ? '#475569' : hasRadarLink ? spec.accentColor : '#F59E0B' }}
                                />
                              )}
                              <div className="min-w-0 flex-1">
                                <div className="flex items-center justify-between gap-2">
                                  <span className={`text-xs font-semibold truncate ${isDead ? 'text-slate-400 line-through' : 'text-slate-100'}`}>
                                    {t.pvoShort} #{idx + 1} · {spec.shortName}
                                  </span>
                                  {isDead ? (
                                    <span className="font-mono-tabular text-[11px] font-semibold text-rose-400/90 shrink-0">
                                      0/{p.maxHp} HP
                                    </span>
                                  ) : spec.isRadar ? (
                                    <span className="font-mono-tabular text-[11px] font-semibold text-cyan-300 shrink-0">
                                      {t.radarLabel} · {Math.ceil(p.hp)}/{p.maxHp}
                                    </span>
                                  ) : (
                                    <span
                                      className={`font-mono-tabular text-[11px] font-semibold shrink-0 ${
                                        isFireHold || !hasRadarLink
                                          ? 'text-amber-300'
                                          : p.ammo > 0
                                            ? 'text-emerald-300'
                                            : 'text-red-400'
                                      }`}
                                    >
                                      {p.ammo}/{p.maxAmmo} · {Math.ceil(p.hp)} HP
                                    </span>
                                  )}
                                </div>
                                <div className="mt-1 h-1 w-full bg-slate-800 overflow-hidden">
                                  <div
                                    className="h-full transition-all"
                                    style={{
                                      width: `${Math.round(hpRatio * 100)}%`,
                                      backgroundColor: hpColor,
                                    }}
                                  />
                                </div>
                                <div className="mt-1 flex items-center justify-between gap-1 font-mono-tabular text-[10px] text-slate-400 truncate">
                                  <span className="truncate">
                                    {territory === 'UA' ? t.territoryUa : t.territoryRu} ·{' '}
                                    {spec.isRadar
                                      ? `${t.overviewWord} ${spec.rangeKm} ${t.kmShort} (+45% ${t.pvoShort})`
                                      : `${t.rangeWord} ${spec.rangeKm} ${t.kmShort}`}
                                  </span>
                                  {!isDead && !spec.isRadar && isFireHold ? (
                                    <span className="text-amber-300 font-semibold shrink-0">
                                      {t.pvoFireHoldBtn}
                                    </span>
                                  ) : !isDead && !spec.isRadar && !hasRadarLink ? (
                                    <span className="text-amber-300 font-semibold shrink-0">
                                      ⚠ Нет связи с РЛС
                                    </span>
                                  ) : null}
                                </div>
                              </div>
                            </button>

                            <button
                              type="button"
                              onClick={() => handleRemovePvo(p.id)}
                              title={
                                gameMode === 'ai' && !isDead
                                  ? t.sellTooltip(Math.round(spec.cost * 0.5))
                                  : t.deleteBtn
                              }
                              aria-label={t.deleteBtn}
                              className="flex h-7 w-7 items-center justify-center rounded text-slate-400 hover:text-red-300 hover:bg-red-950/50 transition-colors shrink-0 cursor-pointer"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>

                          {!isDead && (!spec.isRadar || p.hp < p.maxHp) && (
                            <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                              {!spec.isRadar && (
                                <button
                                  type="button"
                                  onClick={() => handleTogglePvoFireDisabled(p.id)}
                                  className={`flex-1 flex items-center justify-center gap-1 rounded border px-2 py-1 text-[10.5px] font-medium cursor-pointer ${
                                    isFireHold
                                      ? 'border-amber-400/60 bg-amber-500/18 text-amber-200 hover:bg-amber-500/28'
                                      : 'border-emerald-500/40 bg-emerald-500/10 text-emerald-200 hover:bg-emerald-500/20'
                                  }`}
                                >
                                  {isFireHold ? (
                                    <ShieldAlert className="h-3 w-3 shrink-0" />
                                  ) : (
                                    <Shield className="h-3 w-3 shrink-0" />
                                  )}
                                  <span className="truncate">
                                    {isFireHold ? t.pvoFireHoldBtn : t.pvoFireAllowedBtn}
                                  </span>
                                </button>
                              )}
                              {!spec.isRadar && p.ammo < p.maxAmmo && (
                                <button
                                  type="button"
                                  onClick={() => handleReloadPvo(p.id)}
                                  className="flex-1 flex items-center justify-center gap-1 rounded border border-sky-500/40 bg-sky-500/10 hover:bg-sky-500/20 px-2 py-1 text-[10.5px] font-medium text-sky-200 cursor-pointer"
                                >
                                  <RefreshCw className="h-3 w-3 shrink-0" />
                                  <span className="truncate">
                                    {t.pvoReloadBtn(gameMode === 'ai' ? reloadCost : undefined)}
                                  </span>
                                </button>
                              )}
                              {p.hp < p.maxHp && (
                                <button
                                  type="button"
                                  onClick={() => handleRepairPvo(p.id)}
                                  className="flex-1 flex items-center justify-center gap-1 rounded border border-emerald-500/40 bg-emerald-500/10 hover:bg-emerald-500/20 px-2 py-1 text-[10.5px] font-medium text-emerald-200 cursor-pointer"
                                >
                                  <Wrench className="h-3 w-3 shrink-0" />
                                  <span>{t.repairBtn} {gameMode === 'ai' ? `($${repairCost})` : ''}</span>
                                </button>
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })}

                    {playerBuildings.map((b, idx) => {
                      const spec = getBuildingLocalized(b.buildingId, lang);
                      const isDead = b.hp <= 0;
                      const territory = getTerritoryAt(b.lat, b.lng);
                      const bLvl = b.level ?? 1;
                      const lvlStats = getBuildingLevelStats(b.buildingId, bLvl);
                      const upgradeCost = getBuildingUpgradeCost(b.buildingId, bLvl);
                      const repairCost = getBuildingRepairCost(b.buildingId, bLvl, b.hp, b.maxHp);
                      const hpRatio = Math.max(0, Math.min(1, b.hp / Math.max(1, b.maxHp)));
                      const hpColor =
                        isDead ? '#64748B' : hpRatio > 0.55 ? '#22C55E' : hpRatio > 0.25 ? '#F59E0B' : '#EF4444';
                      return (
                        <div
                          key={b.id}
                          className={`px-2.5 py-2 space-y-1.5 ${isDead ? 'opacity-65 bg-[#05080D]' : 'hover:bg-[#0D1624]'}`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <button
                              type="button"
                              onClick={() => setFocusCoords({ lat: b.lat, lng: b.lng })}
                              className="flex flex-1 items-center gap-2 min-w-0 text-left cursor-pointer"
                            >
                              <Building2
                                className="h-3.5 w-3.5 shrink-0"
                                style={{ color: isDead ? '#475569' : spec.accentColor }}
                              />
                              <div className="min-w-0 flex-1">
                                {(() => {
                                  const pRatio = isDead ? 0 : (powerGrid.buildingPowerById[b.id] ?? 1);
                                  const pStatus = powerGrid.buildingStatusById[b.id];
                                  const effIncome = isDead
                                    ? 0
                                    : Math.round(lvlStats.incomePerSec * pRatio * 10) / 10;
                                  const pPct = Math.round(pRatio * 100);
                                  return (
                                    <>
                                      <div className="flex items-center justify-between gap-2">
                                        <span className={`text-xs font-semibold truncate ${isDead ? 'text-slate-400 line-through' : 'text-slate-100'}`}>
                                          #{idx + 1} · {spec.name}{' '}
                                          <span className="font-mono-tabular text-[10px] text-sky-300">
                                            {t.levelShort(bLvl)}
                                          </span>
                                        </span>
                                        <span
                                          className="font-mono-tabular text-[11px] font-semibold shrink-0"
                                          style={{ color: hpColor }}
                                        >
                                          {gameMode === 'ai' ? `+$${effIncome}${t.perSecShort} · ` : ''}
                                          {Math.max(0, Math.ceil(b.hp))}/{b.maxHp}
                                        </span>
                                      </div>
                                      <div className="mt-1 h-1 w-full bg-slate-800 overflow-hidden">
                                        <div
                                          className="h-full transition-all"
                                          style={{
                                            width: `${Math.round(hpRatio * 100)}%`,
                                            backgroundColor: hpColor,
                                          }}
                                        />
                                      </div>
                                      <div className="mt-1 flex items-center justify-between gap-1 font-mono-tabular text-[10px] text-slate-400 truncate">
                                        <span>
                                          {territory === 'UA' ? t.territoryUa : t.territoryRu} ·{' '}
                                          {b.lat.toFixed(2)}, {b.lng.toFixed(2)}
                                        </span>
                                        {!isDead && (
                                          <span
                                            className={
                                              pStatus === 'blackout' || pPct <= 1
                                                ? 'text-red-400 font-semibold'
                                                : pPct < 88
                                                  ? 'text-amber-300'
                                                  : 'text-sky-300'
                                            }
                                          >
                                            {pStatus === 'blackout' ? '⚡БЛЭКАУТ' : `⚡${pPct}%`}
                                          </span>
                                        )}
                                      </div>
                                    </>
                                  );
                                })()}
                              </div>
                            </button>

                            {gameMode !== 'ai' && (
                              <button
                                type="button"
                                onClick={() => handleRemoveBuilding(b.id)}
                                aria-label={t.deleteBtn}
                                className="flex h-7 w-7 items-center justify-center rounded text-slate-400 hover:text-red-300 hover:bg-red-950/50 transition-colors shrink-0 cursor-pointer"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            )}
                          </div>

                          {!isDead && (
                            <div className="flex items-center gap-1.5">
                              {b.hp < b.maxHp && (
                                <button
                                  type="button"
                                  onClick={() => handleRepairBuilding(b.id)}
                                  className="flex-1 flex items-center justify-center gap-1 rounded border border-emerald-500/45 bg-emerald-500/15 hover:bg-emerald-500/25 px-2 py-1 text-[10.5px] font-semibold text-emerald-200 transition-colors cursor-pointer"
                                >
                                  <Wrench className="h-3 w-3 shrink-0" />
                                  <span>{t.repairBtn} {gameMode === 'ai' ? `($${repairCost})` : ''}</span>
                                </button>
                              )}
                              {upgradeCost !== null ? (
                                <button
                                  type="button"
                                  onClick={() => handleUpgradeBuilding(b.id)}
                                  className="flex-1 flex items-center justify-center gap-1 rounded border border-amber-500/45 bg-amber-500/15 hover:bg-amber-500/25 px-2 py-1 text-[10.5px] font-semibold text-amber-200 transition-colors cursor-pointer"
                                >
                                  <ArrowUpCircle className="h-3 w-3 shrink-0" />
                                  <span>
                                    {gameMode === 'ai'
                                      ? t.upgradeBtn(bLvl + 1, upgradeCost)
                                      : t.levelShort(bLvl + 1)}
                                  </span>
                                </button>
                              ) : (
                                <span className="rounded border border-slate-700 bg-slate-800/70 px-1.5 py-0.5 font-mono-tabular text-[10px] font-semibold text-amber-300">
                                  {t.maxLevelBadge}
                                </span>
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
                {gameMode === 'ai' && (visibleAiAirfields.length > 0 || visibleAiLaunchers.length > 0 || aiEnemyPvo.length > 0) && (
                  <div className="space-y-2 pt-1">
                    <div className="flex items-baseline justify-between">
                      <h3 className="text-[10.5px] font-semibold uppercase tracking-wider text-rose-300/90">
                        {lang === 'uk'
                          ? 'Техніка ШІ (на мапі)'
                          : lang === 'en'
                            ? 'AI Assets (On Map)'
                            : 'Техника ИИ (на карте)'}
                      </h3>
                      <span className="font-mono-tabular text-[10.5px] font-semibold text-rose-300">
                        {visibleAiAirfields.length + visibleAiLaunchers.length + aliveAiEnemyPvo.length} {t.unitsShort}
                      </span>
                    </div>

                    <div className="border border-rose-400/30 rounded-xl divide-y divide-white/10 overflow-hidden bg-[#161018]/90 shadow-sm">
                      {visibleAiAirfields.map((af) => {
                          const acSpec = getAircraftLocalized(af.selectedAircraftId, lang);
                          const mSpec = getMunitionLocalized(acSpec.missileId, lang);
                          return (
                            <button
                              key={af.id}
                              type="button"
                              onClick={() => setFocusCoords({ lat: af.lat, lng: af.lng })}
                              className="w-full flex items-center gap-2 px-2.5 py-2 text-left hover:bg-[#0D1624] cursor-pointer"
                            >
                              <Plane className="h-3.5 w-3.5 text-rose-400 shrink-0" />
                              <div className="min-w-0 flex-1">
                                <div className="flex items-center justify-between gap-2">
                                  <span className="text-xs font-semibold text-slate-100 truncate">
                                    {af.name}
                                  </span>
                                  <span className="font-mono-tabular text-[10.5px] font-semibold text-rose-300 shrink-0">
                                    {acSpec.roleType === 'interceptor'
                                      ? `${acSpec.shortName} · ${t.patrolShort}`
                                      : `${acSpec.shortName} · ${af.salvoCount}× ${mSpec.shortName}`}
                                  </span>
                                </div>
                                <div className="mt-0.5 flex items-center justify-between gap-1 font-mono-tabular text-[10px] text-slate-400 truncate">
                                  <span>{t.airfieldBasePrefixRu} · {af.lat.toFixed(2)}, {af.lng.toFixed(2)}</span>
                                  {af.reconRemainingSec !== undefined && af.reconRemainingSec > 0 && (
                                    <span className="text-amber-300 font-semibold shrink-0">
                                      Засвет {Math.ceil(af.reconRemainingSec)}с
                                    </span>
                                  )}
                                </div>
                              </div>
                            </button>
                          );
                        })}

                      {visibleAiLaunchers.map((l, idx) => {
                          const spec = getMunitionLocalized(l.munitionId, lang);
                          return (
                            <button
                              key={l.id}
                              type="button"
                              onClick={() => setFocusCoords({ lat: l.lat, lng: l.lng })}
                              className="w-full flex items-center gap-2 px-2.5 py-2 text-left hover:bg-[#0D1624] cursor-pointer"
                            >
                              <Crosshair className="h-3.5 w-3.5 text-rose-400 shrink-0" />
                              <div className="min-w-0 flex-1">
                                <div className="flex items-center justify-between gap-2">
                                  <span className="text-xs font-semibold text-slate-100 truncate">
                                    {l.isNavalShip ? t.shipLabel : t.launcherLabel} #{idx + 1} · {spec.shortName}
                                  </span>
                                  <span className="font-mono-tabular text-[10.5px] font-semibold text-rose-300 shrink-0">
                                    {l.ammo}/{l.maxAmmo}
                                  </span>
                                </div>
                                <div className="mt-0.5 flex items-center justify-between gap-1 font-mono-tabular text-[10px] text-slate-400 truncate">
                                  <span>{l.isNavalShip ? t.territorySea : t.territoryRu} · {l.lat.toFixed(2)}, {l.lng.toFixed(2)}</span>
                                  {l.reconRemainingSec !== undefined && l.reconRemainingSec > 0 && (
                                    <span className="text-amber-300 font-semibold shrink-0">
                                      Засвет {Math.ceil(l.reconRemainingSec)}с
                                    </span>
                                  )}
                                </div>
                              </div>
                            </button>
                          );
                        })}

                      {aiEnemyPvo.map((p, idx) => {
                        const spec = getPvoLocalized(p.airDefenseId, lang);
                        const dispLat = gameMode === 'ai' ? (p.lastSeenLat ?? p.lat) : p.lat;
                        const dispLng = gameMode === 'ai' ? (p.lastSeenLng ?? p.lng) : p.lng;
                        const isDead =
                          gameMode === 'ai' ? Boolean(p.reconDestroyedConfirmed) : p.hp <= 0;
                        const isStale = gameMode === 'ai' && Boolean(p.intelStale);
                        const territory = getTerritoryAt(dispLat, dispLng);
                        return (
                          <button
                            key={p.id}
                            type="button"
                            onClick={() => setFocusCoords({ lat: dispLat, lng: dispLng })}
                            className={`w-full flex items-center gap-2 px-2.5 py-2 text-left cursor-pointer ${
                              isDead ? 'opacity-60 bg-[#05080D]' : 'hover:bg-[#0D1624]'
                            }`}
                          >
                            <Shield className={`h-3.5 w-3.5 shrink-0 ${isDead ? 'text-slate-500' : isStale ? 'text-amber-400' : 'text-rose-400'}`} />
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center justify-between gap-2">
                                <span className={`text-xs font-semibold truncate ${isDead ? 'text-slate-400 line-through' : 'text-slate-100'}`}>
                                  {t.pvoShort} #{idx + 1} · {spec.shortName}
                                </span>
                                <span className={`font-mono-tabular text-[10.5px] font-semibold shrink-0 ${isDead ? 'text-slate-500' : isStale ? 'text-amber-300' : 'text-rose-300'}`}>
                                  {isDead
                                    ? `0/${p.maxHp} HP`
                                    : spec.isRadar
                                      ? t.radarLabel
                                      : isStale
                                        ? `${spec.rangeKm} ${t.kmShort}?`
                                        : `${p.ammo}/${p.maxAmmo} · ${Math.ceil(p.hp)} HP`}
                                </span>
                              </div>
                              <div className="mt-0.5 flex items-center justify-between gap-1 font-mono-tabular text-[10px] text-slate-400 truncate">
                                <span>{territory === 'UA' ? t.territoryOccupied : t.territoryRu} · {spec.rangeKm} {t.kmShort}</span>
                                {isStale ? (
                                  <span className="text-amber-300 font-semibold shrink-0">
                                    Давно не провер.
                                  </span>
                                ) : (
                                  p.reconRemainingSec !== undefined &&
                                  p.reconRemainingSec > 0 && (
                                    <span className="text-amber-300 font-semibold shrink-0">
                                      Засвет {Math.ceil(p.reconRemainingSec)}с
                                    </span>
                                  )
                                )}
                              </div>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </section>
            )}
          </div>
        </aside>
        )}

        {/* Satellite Map Viewport */}
        <main className="relative flex-1 min-w-0 h-full overflow-hidden">
          <TacticalMap
            mobileSteerDir={mobileSteerDir}
            mobileThrottleDir={mobileThrottleDir}
            mobileAltDir={mobileAltDir}
            flightControlPulse={flightControlPulse}
            gameMode={gameMode}
            frontlineFaction={frontlineFaction}
            frontlineSpeed={frontlineSpeed}
            frontlinePaused={frontlinePaused}
            frontlineResetSignal={frontlineResetSignal}
            frontlineAdvanceDaySignal={frontlineAdvanceDaySignal}
            frontlineMobileTool={frontlineMobileTool}
            frontlineGreyWidthKm={frontlineGreyWidthKm}
            frontlineCaptureDurationSec={frontlineCaptureDurationSec}
            onFrontlineCapture={handleFrontlineCapture}
            onFrontlineStatsChange={setFrontlineStats}
            onFrontlineCombatEvent={handleFrontlineCombatEvent}
            launchers={launchers}
            airfields={airfields}
            airDefenses={airDefenses}
            buildings={buildings}
            pendingPlacement={pendingPlacement}
            selectedLauncherId={selectedLauncherId}
            selectedLauncherIds={selectedLauncherIds}
            selectedPvoId={selectedPvoId}
            money={money}
            isMobileMultiSelect={false}
            aiEvadePvo={aiEvadePvo}
            lang={lang}
            selectedAirfieldId={selectedAirfieldId}
            selectedFlightId={selectedFlight?.id ?? null}
            airfieldLaunchPoint={airfieldLaunchPoint}
            airfieldMissileWaypoints={airfieldMissileWaypoints}
            launchAirfieldSignal={launchAirfieldSignal}
            su57DropPoint={su57DropPoint}
            isPlottingRoute={isPlottingRoute}
            routeWaypoints={routeWaypoints}
            routeLaunchCount={effectiveRouteLaunchCount}
            routeRadiusKm={routeRadiusKm}
            routeAltitudeMode={routeAltitudeMode}
            launchRouteSignal={launchRouteSignal}
            isPlottingFlightRoute={isPlottingFlightRoute}
            flightRouteWaypoints={flightRouteWaypoints}
            applyFlightRouteSignal={applyFlightRouteSignal}
            flightAltitudeCommand={flightAltitudeCommand}
            exitFollowCamSignal={exitFollowCamSignal}
            detonateFlightSignal={detonateFlightSignal}
            launchAiHuntSignal={launchAiHuntSignal}
            handOverFlightToAiSignal={handOverFlightToAiSignal}
            aiWaveSignal={aiWaveSignal}
            pendingAiWaveOrders={pendingAiWaveOrders}
            pendingAiSorties={pendingAiSorties}
            buildingScale={buildingScale}
            timeScale={timeScale}
            simTimeMinutes={simTimeMinutes}
            showLabels={showLabels}
            showRaions={showRaions}
            showFrontline={showFrontline}
            nightEnabled={nightEnabled}
            alertRadiusKm={alertRadiusKm}
            alertHoldoverSec={alertHoldoverSec}
            clearSignal={clearSignal}
            restoreStatsTrigger={restoreStatsTrigger}
            focusCoords={focusCoords}
            searchPin={searchPin}
            onPlaceStrikeLauncher={handlePlaceStrikeLauncher}
            onPlaceNavalShip={handlePlaceNavalShip}
            onPlaceAirfield={handlePlaceAirfield}
            onPlaceAirDefense={handlePlaceAirDefense}
            onPlaceBuilding={handlePlaceBuilding}
            onSelectLauncher={handleSelectLauncher}
            onSelectLaunchers={handleSelectLaunchers}
            onToggleSelectLauncher={handleToggleSelectLauncher}
            onSelectPvo={handleSelectPvo}
            onConsumeLaunchBudget={handleConsumeLaunchBudget}
            onSelectAirfield={handleSelectAirfield}
            onSelectFlight={handleSelectFlight}
            onFollowCamChange={setFollowCamActive}
            onAddFlightWaypoint={handleAddFlightWaypoint}
            onFlightRouteApplied={handleFlightRouteApplied}
            onSetAirfieldLaunchPoint={setAirfieldLaunchPoint}
            onAddAirfieldWaypoint={handleAddAirfieldWaypoint}
            onAirfieldLaunched={handleAirfieldLaunched}
            onAiWaveOrdersConsumed={handleAiWaveOrdersConsumed}
            onRemoveLauncher={handleRemoveLauncher}
            onRemoveAirfield={handleRemoveAirfield}
            onRemovePvo={handleRemovePvo}
            onRemoveBuilding={handleRemoveBuilding}
            onSetSu57DropPoint={setSu57DropPoint}
            onCancelPending={handleCancelPending}
            onAddWaypoint={handleAddWaypoint}
            onRouteLaunched={handleRouteLaunched}
            onLaunchStarted={handleLaunchStarted}
            onPvoFired={handlePvoFired}
            onUnitsDestroyed={handleUnitsDestroyed}
            onAirDefensesDamaged={handleAirDefensesDamaged}
            onBuildingsDamaged={handleBuildingsDamaged}
            onTacticalEvent={handleTacticalEvent}
            onTelegramIntel={handleTelegramIntel}
            onWarning={showWarning}
            onLaunchAirfieldSortie={handleLaunchAirfieldSortie}
            onAirfieldAircraftReturned={handleAirfieldAircraftReturned}
            ferryOrder={ferryOrder}
            onStatsChange={setStats}
            onAiIntelSync={handleAiIntelSync}
            onDecoyPopped={handleDecoyPopped}
            onMapReady={handleTacticalMapReady}
          />

          {/* Frontline Tactical HUD Strip (Desktop) */}
          {gameMode === 'frontline' && (
            <div className="pointer-events-none absolute top-3 left-3 right-3 z-20 flex flex-col items-center gap-2">
              <div className="pointer-events-auto flex flex-wrap items-center justify-center gap-3 rounded-xl border border-sky-400/25 bg-[#0D1726]/94 backdrop-blur-md shadow-[0_14px_38px_rgba(0,0,0,0.65)] px-3.5 py-2 text-xs text-slate-100 max-w-5xl w-full sm:w-auto">
                {/* Force Balance Bar */}
                <div className="flex flex-col gap-1 min-w-[215px]">
                  <div className="flex items-center justify-between gap-3 font-mono-tabular text-[11px] font-bold">
                    <span className="text-emerald-300">{t.frontlineBlueLabel} {frontlineStats.bluePct.toFixed(1)}%</span>
                    <span className="text-slate-300">{frontlineStats.greyPct.toFixed(1)}%</span>
                    <span className="text-rose-300">{t.frontlineRedLabel} {frontlineStats.redPct.toFixed(1)}%</span>
                  </div>
                  <div className="flex h-2 w-full overflow-hidden rounded-full bg-slate-900 border border-white/10">
                    <div
                      className="h-full bg-gradient-to-r from-emerald-500 to-sky-400 transition-[width] duration-150"
                      style={{ width: `${frontlineStats.bluePct}%` }}
                    />
                    <div
                      className="h-full bg-[#7a828e]/85 transition-[width] duration-150"
                      style={{ width: `${frontlineStats.greyPct}%` }}
                    />
                    <div
                      className="h-full bg-gradient-to-r from-rose-500 to-red-600 transition-[width] duration-150"
                      style={{ width: `${frontlineStats.redPct}%` }}
                    />
                  </div>
                </div>

                <div className="h-6 w-px bg-white/10 hidden sm:block" aria-hidden="true" />

                {/* Map vs Draw Mode Switcher (LMB Pan vs Draw) */}
                <div className="flex items-center gap-0.5 rounded-lg border border-white/12 bg-[#08101A]/90 p-0.5">
                  <button
                    type="button"
                    onClick={() => {
                      soundFx.playUiClick('tab');
                      handleFrontlineToolSwitch('draw');
                    }}
                    title="Рисовать захват территории левой кнопкой мыши"
                    className={`flex items-center gap-1.5 rounded-md px-2.5 py-1 text-[11px] font-bold transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                      frontlineMobileTool === 'draw'
                        ? 'bg-sky-400 text-slate-950 shadow'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    <PenLine className="h-3.5 w-3.5 shrink-0" />
                    <span>{t.frontlineDrawBtn}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      soundFx.playUiClick('tab');
                      handleFrontlineToolSwitch('pan');
                    }}
                    title="Двигать карту левой кнопкой мыши"
                    className={`flex items-center gap-1.5 rounded-md px-2.5 py-1 text-[11px] font-bold transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                      frontlineMobileTool === 'pan'
                        ? 'bg-emerald-400 text-slate-950 shadow'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    <Hand className="h-3.5 w-3.5 shrink-0" />
                    <span>{t.frontlinePanBtn}</span>
                  </button>
                </div>

                {/* Faction Switcher */}
                <div className="flex items-center gap-1 rounded-lg border border-white/12 bg-[#08101A]/90 p-0.5">
                  <button
                    type="button"
                    onClick={() => {
                      soundFx.playUiClick('tab');
                      setFrontlineFaction('blue');
                    }}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                      frontlineFaction === 'blue'
                        ? 'bg-emerald-400 text-slate-950 shadow'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    {t.frontlineBlueLabel}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      soundFx.playUiClick('tab');
                      setFrontlineFaction('red');
                    }}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                      frontlineFaction === 'red'
                        ? 'bg-rose-500 text-white shadow'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    {t.frontlineRedLabel}
                  </button>
                </div>

                {/* Frontline Tempo (1x, 2x, 5x + Pause) */}
                <div className="flex items-center gap-0.5 rounded-lg border border-white/12 bg-[#08101A]/90 p-0.5">
                  <button
                    type="button"
                    onClick={() => {
                      soundFx.playUiClick('tab');
                      setFrontlinePaused((p) => !p);
                    }}
                    aria-label={frontlinePaused ? t.resumeBtn : t.pauseBtn}
                    className={`flex h-7 w-7 items-center justify-center rounded-md transition-all cursor-pointer ${
                      frontlinePaused
                        ? 'bg-amber-400 text-slate-950'
                        : 'text-slate-300 hover:text-white hover:bg-white/10'
                    }`}
                  >
                    {frontlinePaused ? <Play className="h-3.5 w-3.5 fill-current" /> : <Pause className="h-3.5 w-3.5" />}
                  </button>
                  {([1, 2, 5] as FrontlineSpeed[]).map((spd) => (
                    <button
                      key={spd}
                      type="button"
                      onClick={() => {
                        soundFx.playUiClick('tab');
                        setFrontlinePaused(false);
                        setFrontlineSpeed(spd);
                      }}
                      className={`px-2 py-1 rounded-md font-mono-tabular text-[11px] font-bold transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                        !frontlinePaused && frontlineSpeed === spd
                          ? 'bg-sky-400 text-slate-950 shadow'
                          : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      {spd}×
                    </button>
                  ))}
                  <div className="mx-1 h-4 w-px bg-white/10" aria-hidden="true" />
                  <span
                    className="px-1.5 font-mono-tabular text-[11px] font-bold text-amber-200 whitespace-nowrap"
                    title="Игровые дни: захваченная в Украине территория становится зелёной через 1 игровой день"
                  >
                    {t.frontlineGameDayLabel} {frontlineStats.gameDay} ·{' '}
                    {String(frontlineStats.gameHour).padStart(2, '0')}:
                    {String(frontlineStats.gameMinute).padStart(2, '0')}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      soundFx.playUiClick('tab');
                      handleAdvanceFrontlineDay();
                    }}
                    title="Промотать +1 игровой день"
                    className="px-1.5 py-1 rounded-md border border-emerald-400/35 bg-emerald-500/15 hover:bg-emerald-500/30 font-mono-tabular text-[11px] font-bold text-emerald-200 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    +1д
                  </button>
                </div>

                {/* Grey Zone Width & Capture Duration Controls */}
                <div className="flex items-center gap-3 rounded-lg border border-white/12 bg-[#08101A]/90 px-2.5 py-1">
                  <label className="flex items-center gap-1.5 text-[11px] text-slate-300 whitespace-nowrap">
                    <span>{t.frontlineGreyWidthLabel}</span>
                    <input
                      type="range"
                      min={0}
                      max={6}
                      step={0.5}
                      value={frontlineGreyWidthKm}
                      onChange={(e) => setFrontlineGreyWidthKm(Number(e.target.value))}
                      className="w-16 accent-slate-300 cursor-pointer"
                    />
                    <span className="font-mono-tabular font-bold text-slate-100 w-10 text-right">
                      {frontlineGreyWidthKm.toFixed(1)} {t.kmShort}
                    </span>
                  </label>
                  <div className="h-4 w-px bg-white/10" aria-hidden="true" />
                  <label className="flex items-center gap-1.5 text-[11px] text-slate-300 whitespace-nowrap">
                    <span>{t.frontlineCaptureTimeLabel}</span>
                    <input
                      type="range"
                      min={1}
                      max={15}
                      step={1}
                      value={frontlineCaptureDurationSec}
                      onChange={(e) => setFrontlineCaptureDurationSec(Number(e.target.value))}
                      className="w-16 accent-sky-400 cursor-pointer"
                    />
                    <span className="font-mono-tabular font-bold text-sky-300 w-7 text-right">
                      {frontlineCaptureDurationSec}{t.secShort}
                    </span>
                  </label>
                </div>

                {/* Captured Area Counter */}
                <div className="flex items-center gap-2 font-mono-tabular text-[11px] text-slate-300 whitespace-nowrap shrink-0">
                  <span>
                    {t.frontlineCapturedLabel}:{' '}
                    <strong className={frontlineStats.capturedNetKm2 >= 0 ? 'text-emerald-300' : 'text-rose-300'}>
                      {frontlineStats.capturedNetKm2 >= 0 ? '+' : ''}
                      {Math.round(frontlineStats.capturedNetKm2).toLocaleString('ru-RU')} {t.kmShort}²
                    </strong>
                  </span>
                  {frontlineStats.ruCapturedKm2 >= 1 && (
                    <span className="rounded border border-sky-400/40 bg-sky-500/15 px-1.5 py-0.5 text-[10.5px] font-bold text-sky-300">
                      РФ +{Math.round(frontlineStats.ruCapturedKm2).toLocaleString('ru-RU')} {t.kmShort}²
                    </span>
                  )}
                </div>

                {/* Undo / Redo for territory capture */}
                <div className="flex items-center gap-1 rounded-lg border border-white/12 bg-[#08101A]/90 p-0.5">
                  <button
                    type="button"
                    disabled={!frontlineHistory.canUndo}
                    onClick={handleFrontlineUndo}
                    title={
                      frontlineHistory.undoLabel
                        ? `Отменить: ${frontlineHistory.undoLabel} (Ctrl+Z)`
                        : 'Отменить (Ctrl+Z)'
                    }
                    className="flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-semibold text-slate-200 hover:bg-white/10 disabled:opacity-35 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Undo2 className="h-3.5 w-3.5" />
                    <span>Отмена</span>
                  </button>
                  <button
                    type="button"
                    disabled={!frontlineHistory.canRedo}
                    onClick={handleFrontlineRedo}
                    title={
                      frontlineHistory.redoLabel
                        ? `Повторить: ${frontlineHistory.redoLabel} (Ctrl+Y)`
                        : 'Повтор (Ctrl+Y)'
                    }
                    className="flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-semibold text-slate-200 hover:bg-white/10 disabled:opacity-35 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Redo2 className="h-3.5 w-3.5" />
                    <span>Повтор</span>
                  </button>
                </div>

                {/* Reset Button */}
                <button
                  type="button"
                  onClick={handleResetFrontline}
                  className="flex items-center gap-1 rounded-lg border border-white/15 bg-[#152235] hover:border-rose-400/55 hover:text-rose-200 px-2.5 py-1 text-[11px] font-semibold text-slate-200 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <RotateCcw className="h-3 w-3 text-rose-300" />
                  <span>{t.frontlineResetBtn}</span>
                </button>
              </div>

              {(frontlineBanner || frontlineStats.activeTerrainHint) && (
                <div className="pointer-events-none flex items-center gap-2 rounded-lg border border-amber-400/40 bg-[#0D1726]/92 px-3 py-1 text-[11px] font-medium text-amber-200 shadow-lg">
                  <Swords className="h-3.5 w-3.5 text-amber-300 shrink-0" />
                  <span>{frontlineBanner?.message ?? frontlineStats.activeTerrainHint}</span>
                </div>
              )}
            </div>
          )}

          {/* Floating Command Bar (hidden on Desktop while tracking an airborne target or in Frontline mode) */}
          {gameMode !== 'frontline' && (pendingPlacement || !selectedFlight) && (
            <div className="pointer-events-none absolute top-3 left-3 right-3 z-20 flex justify-center">
              <div className="pointer-events-auto flex flex-wrap items-center gap-2 rounded-xl border border-emerald-300/20 bg-[#0D1726]/92 backdrop-blur-md shadow-[0_14px_38px_rgba(0,0,0,0.62)] px-3.5 py-2 text-xs text-slate-100 max-w-4xl">
                {pendingShip ? (
                <>
                  <span className="font-medium">
                    {lang === 'uk' ? (
                      <>
                        Розміщення <strong className="text-sky-300">корабля ВМФ РФ</strong> (8× КР «Калібр») — натисніть на Чорне або Азовське море
                      </>
                    ) : lang === 'en' ? (
                      <>
                        Deploying <strong className="text-sky-300">RU Navy Ship</strong> (8× Kalibr) — click Black or Azov Sea
                      </>
                    ) : (
                      <>
                        Установка <strong className="text-sky-300">корабля ВМФ РФ</strong> (8× КР «Калибр») — нажмите на Чёрное или Азовское море
                      </>
                    )}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      soundFx.playUiClick('back');
                      setPendingPlacement(null);
                    }}
                    className="rounded border border-white/15 bg-[#161F2C] hover:border-white/25 px-2.5 py-1 text-[11px] font-medium text-slate-300 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {t.cancelBtn}
                  </button>
                </>
              ) : pendingAirfield ? (
                <>
                  <span className="font-medium">
                    {lang === 'uk' ? (
                      <>
                        Розміщення <strong className="text-amber-300">аеродрому ПКС РФ</strong> — натисніть на територію РФ або окуп. зону
                      </>
                    ) : lang === 'en' ? (
                      <>
                        Deploying <strong className="text-amber-300">RU Airbase</strong> — click RU or occupied territory
                      </>
                    ) : (
                      <>
                        Установка <strong className="text-amber-300">аэродрома ВКС РФ</strong> — нажмите на территорию РФ или оккуп. зону
                      </>
                    )}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      soundFx.playUiClick('back');
                      setPendingPlacement(null);
                    }}
                    className="rounded border border-white/15 bg-[#161F2C] hover:border-white/25 px-2.5 py-1 text-[11px] font-medium text-slate-300 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {t.cancelBtn}
                  </button>
                </>
              ) : pendingAirfieldUa ? (
                <>
                  <span className="font-medium">
                    {lang === 'uk' ? (
                      <>
                        Розміщення <strong className="text-sky-300">аеродрому ЗСУ</strong> — натисніть на підконтрольну територію України
                      </>
                    ) : lang === 'en' ? (
                      <>
                        Deploying <strong className="text-sky-300">UA Airbase</strong> — click UA-controlled territory
                      </>
                    ) : (
                      <>
                        Установка <strong className="text-sky-300">аэродрома ВСУ</strong> — нажмите на подконтрольную территорию Украины
                      </>
                    )}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      soundFx.playUiClick('back');
                      setPendingPlacement(null);
                    }}
                    className="rounded border border-white/15 bg-[#161F2C] hover:border-white/25 px-2.5 py-1 text-[11px] font-medium text-slate-300 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {t.cancelBtn}
                  </button>
                </>
              ) : pendingStrikeSpec ? (
                <>
                  <span className="font-medium">
                    {lang === 'uk' ? 'Розміщення' : lang === 'en' ? 'Deploying' : 'Установка'}{' '}
                    <strong
                      className={
                        pendingStrikeSpec.faction === 'UA' ? 'text-sky-300' : 'text-amber-300'
                      }
                    >
                      {lang === 'ru' ? pendingStrikeSpec.launcherName : pendingStrikeSpec.name}
                    </strong>{' '}
                    {pendingStrikeSpec.isRecon ? (
                      <span className="text-cyan-300 font-mono-tabular">
                        ({t.reconDescBadge})
                      </span>
                    ) : pendingStrikeSpec.noWarhead ? (
                      <span className="text-amber-300 font-mono-tabular">
                        (Без БЧ · 0 HP)
                      </span>
                    ) : (
                      <span className="text-rose-300 font-mono-tabular">
                        (-{pendingStrikeSpec.damage} HP)
                      </span>
                    )}{' '}
                    —{' '}
                    {pendingStrikeSpec.faction === 'UA'
                      ? t.clickControlledUa
                      : t.clickRuOrOccupied}
                  </span>
                  <button
                    type="button"
                    onClick={() => setPendingPlacement(null)}
                    className="rounded border border-white/15 bg-[#161F2C] hover:border-white/25 px-2.5 py-1 text-[11px] font-medium text-slate-300 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {t.cancelBtn}
                  </button>
                </>
              ) : pendingPvoSpec ? (
                <>
                  <span className="font-medium">
                    {pendingPvoSpec.isRadar ? (
                      lang === 'uk' ? (
                        <>
                          Розміщення <strong className="text-cyan-300">{pendingPvoSpec.name}</strong> (огляд {pendingPvoSpec.rangeKm} км, +45% до ППО) — натисніть на мапу
                        </>
                      ) : lang === 'en' ? (
                        <>
                          Deploying <strong className="text-cyan-300">{pendingPvoSpec.name}</strong> (scan {pendingPvoSpec.rangeKm} km, +45% ADS) — click map
                        </>
                      ) : (
                        <>
                          Установка <strong className="text-cyan-300">{pendingPvoSpec.name}</strong> (обзор {pendingPvoSpec.rangeKm} км, +45% к ППО) — нажмите на карту
                        </>
                      )
                    ) : lang === 'uk' ? (
                      <>
                        Розміщення ППО <strong className="text-emerald-300">{pendingPvoSpec.name}</strong> (радіус {pendingPvoSpec.rangeKm} км) — натисніть на мапу
                      </>
                    ) : lang === 'en' ? (
                      <>
                        Deploying ADS <strong className="text-emerald-300">{pendingPvoSpec.name}</strong> (range {pendingPvoSpec.rangeKm} km) — click map
                      </>
                    ) : (
                      <>
                        Установка ППО <strong className="text-emerald-300">{pendingPvoSpec.name}</strong> (радиус {pendingPvoSpec.rangeKm} км) — нажмите на карту
                      </>
                    )}
                  </span>
                  <button
                    type="button"
                    onClick={() => setPendingPlacement(null)}
                    className="rounded border border-white/15 bg-[#161F2C] hover:border-white/25 px-2.5 py-1 text-[11px] font-medium text-slate-300 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {t.cancelBtn}
                  </button>
                </>
              ) : pendingInfraSpec ? (
                <>
                  <span className="font-medium">
                    {lang === 'uk' ? 'Розміщення' : lang === 'en' ? 'Deploying' : 'Установка'}{' '}
                    <strong style={{ color: pendingInfraSpec.accentColor }}>{pendingInfraSpec.name}</strong>{' '}
                    <span className="text-emerald-300 font-mono-tabular">({pendingInfraSpec.maxHp} HP)</span> —{' '}
                    {lang === 'uk'
                      ? 'натисніть на мапу'
                      : lang === 'en'
                        ? 'click map'
                        : 'нажмите на карту'}
                  </span>
                  <button
                    type="button"
                    onClick={() => setPendingPlacement(null)}
                    className="rounded border border-white/15 bg-[#161F2C] hover:border-white/25 px-2.5 py-1 text-[11px] font-medium text-slate-300 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {t.cancelBtn}
                  </button>
                </>
              ) : selectedPvo && selectedPvoSpec ? (
                (() => {
                  const hasRadarLink =
                    Boolean(selectedPvoSpec.isRadar) ||
                    airDefenses.some((r) => {
                      const rSpec = AIR_DEFENSE_BY_ID[r.airDefenseId];
                      if (!rSpec.isRadar || r.hp <= 0) return false;
                      const sameSide =
                        gameMode === 'ai'
                          ? !r.isAi
                          : (rSpec.faction ?? 'UA') === (selectedPvoSpec.faction ?? 'UA');
                      return (
                        sameSide &&
                        haversineDistanceKm(selectedPvo.lat, selectedPvo.lng, r.lat, r.lng) <= rSpec.rangeKm
                      );
                    });
                  const reloadCost = Math.round(selectedPvoSpec.cost * 0.35);
                  const repairCost = Math.round(selectedPvoSpec.cost * 0.25);
                  const isFireHold = Boolean(selectedPvo.fireDisabled);
                  return (
                    <>
                      <div className="flex items-center gap-2 min-w-0">
                        {isFireHold ? (
                          <ShieldAlert className="h-4 w-4 text-amber-400 shrink-0" />
                        ) : (
                          <Shield
                            className="h-4 w-4 shrink-0"
                            style={{ color: hasRadarLink ? selectedPvoSpec.accentColor : '#F59E0B' }}
                          />
                        )}
                        <span className="font-semibold text-slate-100 truncate">
                          {selectedPvoSpec.name}
                        </span>
                        <span className="font-mono-tabular text-[11px] font-semibold text-slate-300 whitespace-nowrap shrink-0">
                          {Math.ceil(selectedPvo.hp)}/{selectedPvo.maxHp} HP
                        </span>
                        {!selectedPvoSpec.isRadar && (
                          <span
                            className={`font-mono-tabular text-[11px] font-semibold whitespace-nowrap shrink-0 ${
                              selectedPvo.ammo > 0 ? 'text-emerald-300' : 'text-red-400'
                            }`}
                          >
                            {selectedPvo.ammo}/{selectedPvo.maxAmmo}
                          </span>
                        )}
                        {!selectedPvoSpec.isRadar && (
                          <span
                            className={`rounded border px-1.5 py-0.5 text-[10.5px] font-semibold whitespace-nowrap shrink-0 ${
                              hasRadarLink
                                ? 'border-cyan-400/40 bg-cyan-500/15 text-cyan-200'
                                : 'border-amber-400/45 bg-amber-500/15 text-amber-200'
                            }`}
                          >
                            {hasRadarLink ? t.pvoRadarOkBadge : t.pvoRadarNoLinkBadge}
                          </span>
                        )}
                      </div>

                      {!selectedPvoSpec.isRadar && (
                        <button
                          type="button"
                          onClick={() => handleTogglePvoFireDisabled(selectedPvo.id)}
                          className={`flex items-center gap-1 rounded border px-2.5 py-1 text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                            isFireHold
                              ? 'border-amber-400/70 bg-amber-500/20 text-amber-200 hover:bg-amber-500/30'
                              : 'border-emerald-400/60 bg-emerald-500/18 text-emerald-200 hover:bg-emerald-500/28'
                          }`}
                        >
                          {isFireHold ? (
                            <ShieldAlert className="h-3.5 w-3.5 shrink-0" />
                          ) : (
                            <Shield className="h-3.5 w-3.5 shrink-0" />
                          )}
                          <span>{isFireHold ? t.pvoFireHoldBtn : t.pvoFireAllowedBtn}</span>
                        </button>
                      )}

                      {!selectedPvoSpec.isRadar && selectedPvo.ammo < selectedPvo.maxAmmo && (
                        <button
                          type="button"
                          onClick={() => handleReloadPvo(selectedPvo.id)}
                          className="flex items-center gap-1 rounded border border-sky-400/60 bg-sky-500/18 hover:bg-sky-500/28 px-2.5 py-1 text-[11px] font-semibold text-sky-200 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          <RefreshCw className="h-3.5 w-3.5 shrink-0" />
                          <span>{t.pvoReloadBtn(gameMode === 'ai' ? reloadCost : undefined)}</span>
                        </button>
                      )}

                      {selectedPvo.hp < selectedPvo.maxHp && (
                        <button
                          type="button"
                          onClick={() => handleRepairPvo(selectedPvo.id)}
                          className="flex items-center gap-1 rounded border border-emerald-400/55 bg-emerald-500/15 hover:bg-emerald-500/25 px-2.5 py-1 text-[11px] font-semibold text-emerald-200 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          <Wrench className="h-3.5 w-3.5 shrink-0" />
                          <span>{t.repairBtn} {gameMode === 'ai' ? `($${repairCost})` : ''}</span>
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => handleRemovePvo(selectedPvo.id)}
                        title={
                          gameMode === 'ai'
                            ? t.sellTooltip(Math.round(selectedPvoSpec.cost * 0.5))
                            : t.deleteBtn
                        }
                        className="flex items-center gap-1 rounded border border-rose-400/45 bg-rose-500/10 hover:bg-rose-500/22 px-2 py-1 text-[11px] font-medium text-rose-200 whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <Trash2 className="h-3 w-3 shrink-0" />
                      </button>

                      <button
                        type="button"
                        onClick={() => handleSelectPvo(null)}
                        className="rounded border border-white/15 bg-[#161F2C] hover:border-white/25 px-2.5 py-1 text-[11px] font-medium text-slate-300 whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        {lang === 'uk' ? 'Зняти вибір' : lang === 'en' ? 'Deselect' : 'Снять выбор'}
                      </button>
                    </>
                  );
                })()
              ) : selectedSpec && selectedLauncher ? (
                isPlottingRoute ? (
                  <>
                    {selectedLaunchers.length > 1 && (
                      <span className="rounded border border-amber-400/55 bg-amber-500/15 px-2 py-0.5 font-mono-tabular text-[11px] font-bold text-amber-200 whitespace-nowrap shrink-0">
                        {t.multiLaunchersLabel(selectedLaunchers.length)} · {totalSelectedLauncherAmmo}
                      </span>
                    )}
                    <span className="font-medium">
                      {lang === 'en' ? 'Route' : 'Маршрут'} (<strong style={{ color: selectedSpec.accentColor }}>{selectedSpec.shortName}</strong> ·{' '}
                      {selectedSpec.isRecon ? (
                        <span className="text-cyan-300 font-mono-tabular">{t.reconDescBadge}</span>
                      ) : (
                        <span className="text-rose-300 font-mono-tabular">-{selectedSpec.damage} HP</span>
                      )}) · {lang === 'uk' ? 'Точок' : lang === 'en' ? 'Points' : 'Точек'}:{' '}
                      <strong className="font-mono-tabular text-white">{routeWaypoints.length}</strong>
                    </span>

                    {maxSelectedLauncherAmmo > 1 && (
                      <div className="flex items-center gap-1 rounded border border-white/10 bg-[#090D12] px-1.5 py-0.5">
                        <span className="text-[11px] text-slate-400 mr-0.5">
                          {lang === 'uk' ? 'Цілей:' : lang === 'en' ? 'Salvo:' : 'Целей:'}
                        </span>
                        <button
                          type="button"
                          onClick={() => setRouteLaunchCount((c) => Math.max(1, c - 1))}
                          disabled={effectiveRouteLaunchCount <= 1}
                          aria-label="-"
                          className="flex h-5 w-5 items-center justify-center rounded-xs bg-[#161F2C] hover:bg-[#1E293B] disabled:opacity-35 text-slate-200 cursor-pointer"
                        >
                          <Minus className="h-3 w-3" />
                        </button>
                        <span className="font-mono-tabular text-[11px] font-bold text-amber-300 min-w-6 text-center">
                          {effectiveRouteLaunchCount}/{maxSelectedLauncherAmmo}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            setRouteLaunchCount((c) => Math.min(maxSelectedLauncherAmmo, c + 1))
                          }
                          disabled={effectiveRouteLaunchCount >= maxSelectedLauncherAmmo}
                          aria-label="+"
                          className="flex h-5 w-5 items-center justify-center rounded-xs bg-[#161F2C] hover:bg-[#1E293B] disabled:opacity-35 text-slate-200 cursor-pointer"
                        >
                          <Plus className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setRouteLaunchCount(maxSelectedLauncherAmmo)}
                          className={`ml-0.5 rounded-xs px-1.5 py-0.5 text-[10px] font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                            effectiveRouteLaunchCount === maxSelectedLauncherAmmo
                              ? 'bg-amber-500/25 text-amber-200'
                              : 'bg-[#161F2C] text-slate-300 hover:bg-[#1E293B]'
                          }`}
                        >
                          {t.filterAll}
                        </button>
                      </div>
                    )}

                    {maxSelectedLauncherAmmo > 1 && effectiveRouteLaunchCount > 1 && (
                      <div className="flex items-center gap-1 rounded border border-white/10 bg-[#090D12] px-1.5 py-0.5">
                        <span className="text-[11px] text-slate-400 mr-0.5">
                          {lang === 'uk' ? 'Коло:' : lang === 'en' ? 'Circle:' : 'Круг:'}
                        </span>
                        <button
                          type="button"
                          onClick={() => setRouteRadiusKm((r) => stepCircleRadiusKm(r, -1))}
                          disabled={routeRadiusKm <= 0}
                          aria-label="-"
                          className="flex h-5 w-5 items-center justify-center rounded-xs bg-[#161F2C] hover:bg-[#1E293B] disabled:opacity-35 text-slate-200 cursor-pointer"
                        >
                          <Minus className="h-3 w-3" />
                        </button>
                        <span
                          className={`font-mono-tabular text-[11px] font-bold min-w-11 text-center ${
                            routeRadiusKm > 0 ? 'text-amber-300' : 'text-slate-400'
                          }`}
                        >
                          {routeRadiusKm > 0
                            ? `${routeRadiusKm} ${t.kmShort}`
                            : lang === 'en'
                              ? 'Point'
                              : 'Точка'}
                        </span>
                        <button
                          type="button"
                          onClick={() => setRouteRadiusKm((r) => stepCircleRadiusKm(r, 1))}
                          disabled={routeRadiusKm >= CIRCLE_RADIUS_STEPS[CIRCLE_RADIUS_STEPS.length - 1]}
                          aria-label="+"
                          className="flex h-5 w-5 items-center justify-center rounded-xs bg-[#161F2C] hover:bg-[#1E293B] disabled:opacity-35 text-slate-200 cursor-pointer"
                        >
                          <Plus className="h-3 w-3" />
                        </button>
                      </div>
                    )}

                    {anySelectedCanFlyLow && (
                      <div className="flex items-center rounded border border-white/10 bg-[#090D12] divide-x divide-white/10 overflow-hidden shrink-0">
                        {(
                          [
                            { id: 'normal', label: t.altHighLabel },
                            { id: 'low', label: t.altLowLabel },
                            { id: 'ultra-low', label: t.altUltraLowLabel },
                          ] as const
                        ).map((opt) => (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => setRouteAltitudeMode(opt.id)}
                            className={`px-2 py-1 text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                              routeAltitudeMode === opt.id
                                ? opt.id === 'ultra-low'
                                  ? 'bg-emerald-500/25 text-emerald-200'
                                  : opt.id === 'low'
                                    ? 'bg-cyan-500/25 text-cyan-200'
                                    : 'bg-slate-700 text-white'
                                : 'text-slate-400 hover:text-slate-200'
                            }`}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                    )}

                    <button
                      type="button"
                      onClick={handleAiEvadePvoAction}
                      title={t.aiEvadePvoTitle}
                      className={`flex items-center gap-1.5 rounded border px-2.5 py-1 text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        aiEvadePvo
                          ? 'border-sky-400 bg-sky-500/20 text-sky-100'
                          : 'border-sky-400/50 bg-[#161F2C] hover:bg-sky-500/15 text-sky-300'
                      }`}
                    >
                      <Compass className="h-3.5 w-3.5 shrink-0" />
                      <span>{t.aiEvadePvoBtn}</span>
                    </button>

                    <button
                      type="button"
                      disabled={routeWaypoints.length === 0 || totalSelectedLauncherAmmo <= 0}
                      onClick={() => setLaunchRouteSignal((n) => n + 1)}
                      className="flex items-center gap-1.5 rounded bg-[#E5A93B] hover:bg-amber-400 disabled:opacity-45 disabled:pointer-events-none px-3 py-1 text-[11px] font-bold text-slate-950 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <Play className="h-3 w-3" />
                      <span>
                        {effectiveRouteLaunchCount > 1
                          ? `${lang === 'uk' ? 'Запустити' : lang === 'en' ? 'Launch' : 'Запустить'} (×${effectiveRouteLaunchCount})`
                          : lang === 'uk'
                            ? 'Запустити за маршрутом'
                            : lang === 'en'
                              ? 'Launch Route'
                              : 'Запустить по маршруту'}
                      </span>
                    </button>

                    <button
                      type="button"
                      disabled={routeWaypoints.length === 0}
                      onClick={() => setRouteWaypoints((prev) => prev.slice(0, -1))}
                      className="flex items-center gap-1 rounded border border-white/10 bg-[#161F2C] hover:border-white/25 disabled:opacity-40 disabled:pointer-events-none px-2.5 py-1 text-[11px] font-medium text-slate-300 whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <Undo2 className="h-3 w-3" />
                      <span>{t.back}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setIsPlottingRoute(false);
                        setRouteWaypoints([]);
                        setRouteLaunchCount(1);
                        setRouteRadiusKm(0);
                      }}
                      className="rounded border border-white/10 bg-[#161F2C] hover:border-white/25 px-2.5 py-1 text-[11px] font-medium text-slate-300 whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      {t.cancelBtn}
                    </button>
                  </>
                ) : (
                  <>
                    {selectedLaunchers.length > 1 ? (
                      <span className="font-medium flex items-center gap-2">
                        <span className="rounded border border-amber-400/55 bg-amber-500/15 px-2 py-0.5 font-mono-tabular text-[11px] font-bold text-amber-200 whitespace-nowrap shrink-0">
                          {t.multiLaunchersLabel(selectedLaunchers.length)} · {totalSelectedLauncherAmmo} {t.ammoShort}
                        </span>
                        <span className="text-slate-300">
                          {lang === 'uk'
                            ? 'оберіть ціль для спільного пуску'
                            : lang === 'en'
                              ? 'select target for synchronized strike'
                              : 'выберите цель для совместного пуска'}
                        </span>
                      </span>
                    ) : (
                      <span className="font-medium">
                        {selectedLauncher.ammo > 0 ? (
                          selectedSpec.id === 'airstrike' ? (
                            lang === 'uk' ? (
                              <>
                                Авіаудар (<strong style={{ color: selectedSpec.accentColor }}>1 виліт · 6 бомб · -{selectedSpec.damage} HP</strong>) — оберіть ціль або прокладіть маршрут
                              </>
                            ) : lang === 'en' ? (
                              <>
                                Airstrike (<strong style={{ color: selectedSpec.accentColor }}>1 sortie · 6 bombs · -{selectedSpec.damage} HP</strong>) — pick target or plot route
                              </>
                            ) : (
                              <>
                                Авиаудар (<strong style={{ color: selectedSpec.accentColor }}>1 вылет · 6 бомб · -{selectedSpec.damage} HP/бомба</strong>) — выберите цель или проложите маршрут
                              </>
                            )
                          ) : selectedSpec.id === 'su57-kab' ? (
                            su57DropPoint ? (
                              <>
                                {lang === 'en' ? 'Su-57 → drop point set' : 'Су-57 → точка сброса задана'} ·{' '}
                                <strong className="text-rose-300">
                                  {lang === 'uk'
                                    ? `Крок 2: оберіть ціль у радіусі ${selectedSpec.kabMaxRangeKm} км`
                                    : lang === 'en'
                                      ? `Step 2: select target within ${selectedSpec.kabMaxRangeKm} km`
                                      : `Шаг 2: выберите цель в радиусе ${selectedSpec.kabMaxRangeKm} км`}
                                </strong>
                              </>
                            ) : (
                              <>
                                {lang === 'en' ? 'Su-57' : 'Су-57'} (
                                <strong style={{ color: selectedSpec.accentColor }}>
                                  {selectedLauncher.ammo}/{selectedLauncher.maxAmmo} · -{selectedSpec.damage} HP
                                </strong>
                                ) —{' '}
                                {lang === 'uk'
                                  ? 'Крок 1: точка скидання КАБ на мапі'
                                  : lang === 'en'
                                    ? 'Step 1: set KAB drop point on map'
                                    : 'Шаг 1: точка сброса КАБ на карте'}
                              </>
                            )
                          ) : selectedSpec.id === 'kab' ? (
                            <>
                              {selectedSpec.shortName} (
                              <strong style={{ color: selectedSpec.accentColor }}>
                                {selectedLauncher.ammo}/{selectedLauncher.maxAmmo} · ≤{selectedSpec.maxRangeKm} {t.kmShort}
                              </strong>
                              ) —{' '}
                              {lang === 'uk'
                                ? 'оберіть ціль усередині червоного кільця'
                                : lang === 'en'
                                  ? 'select target inside red ring'
                                  : 'выберите цель внутри красного кольца'}
                            </>
                          ) : (
                            <>
                              {t.launcherLabel} (
                              <strong style={{ color: selectedSpec.accentColor }}>
                                {selectedSpec.shortName} · {selectedLauncher.ammo}/{selectedLauncher.maxAmmo}
                              </strong>{' '}
                              ·{' '}
                              {selectedSpec.isRecon ? (
                                <span className="text-cyan-300 font-mono-tabular">{t.reconDescBadge}</span>
                              ) : selectedSpec.noWarhead ? (
                                <span className="text-amber-300 font-mono-tabular">Без БЧ</span>
                              ) : (
                                <span className="text-rose-300 font-mono-tabular">-{selectedSpec.damage} HP</span>
                              )}
                              {gameMode === 'ai' && selectedSpec.perLaunchCost && selectedSpec.cost ? (
                                <span className="text-amber-300 font-mono-tabular"> · ${selectedSpec.cost}/пуск</span>
                              ) : null}
                              ) —{' '}
                              {lang === 'uk'
                                ? 'оберіть ціль або маршрут'
                                : lang === 'en'
                                  ? 'click target or plot route'
                                  : 'выберите цель или маршрут'}
                            </>
                          )
                        ) : (
                          <>
                            {t.ammoShort} (
                            <strong className="text-red-400">
                              {selectedSpec.shortName} · 0/{selectedLauncher.maxAmmo}
                            </strong>
                            ) — {t.ammoEmpty}
                          </>
                        )}
                      </span>
                    )}

                    {maxSelectedLauncherAmmo > 1 && (
                      <div className="flex items-center gap-1 rounded border border-white/10 bg-[#090D12] px-1.5 py-0.5">
                        <span className="text-[11px] text-slate-400 mr-0.5">
                          {lang === 'uk' ? 'Цілей:' : lang === 'en' ? 'Salvo:' : 'Целей:'}
                        </span>
                        <button
                          type="button"
                          onClick={() => setRouteLaunchCount((c) => Math.max(1, c - 1))}
                          disabled={effectiveRouteLaunchCount <= 1}
                          aria-label="-"
                          className="flex h-5 w-5 items-center justify-center rounded-xs bg-[#161F2C] hover:bg-[#1E293B] disabled:opacity-35 text-slate-200 cursor-pointer"
                        >
                          <Minus className="h-3 w-3" />
                        </button>
                        <span className="font-mono-tabular text-[11px] font-bold text-amber-300 min-w-6 text-center">
                          {effectiveRouteLaunchCount}/{maxSelectedLauncherAmmo}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            setRouteLaunchCount((c) => Math.min(maxSelectedLauncherAmmo, c + 1))
                          }
                          disabled={effectiveRouteLaunchCount >= maxSelectedLauncherAmmo}
                          aria-label="+"
                          className="flex h-5 w-5 items-center justify-center rounded-xs bg-[#161F2C] hover:bg-[#1E293B] disabled:opacity-35 text-slate-200 cursor-pointer"
                        >
                          <Plus className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setRouteLaunchCount(maxSelectedLauncherAmmo)}
                          className={`ml-0.5 rounded-xs px-1.5 py-0.5 text-[10px] font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                            effectiveRouteLaunchCount === maxSelectedLauncherAmmo
                              ? 'bg-amber-500/25 text-amber-200'
                              : 'bg-[#161F2C] text-slate-300 hover:bg-[#1E293B]'
                          }`}
                        >
                          {t.filterAll}
                        </button>
                      </div>
                    )}

                    {maxSelectedLauncherAmmo > 1 && effectiveRouteLaunchCount > 1 && (
                      <div className="flex items-center gap-1 rounded border border-white/10 bg-[#090D12] px-1.5 py-0.5">
                        <span className="text-[11px] text-slate-400 mr-0.5">
                          {lang === 'uk' ? 'Коло:' : lang === 'en' ? 'Circle:' : 'Круг:'}
                        </span>
                        <button
                          type="button"
                          onClick={() => setRouteRadiusKm((r) => stepCircleRadiusKm(r, -1))}
                          disabled={routeRadiusKm <= 0}
                          aria-label="-"
                          className="flex h-5 w-5 items-center justify-center rounded-xs bg-[#161F2C] hover:bg-[#1E293B] disabled:opacity-35 text-slate-200 cursor-pointer"
                        >
                          <Minus className="h-3 w-3" />
                        </button>
                        <span
                          className={`font-mono-tabular text-[11px] font-bold min-w-11 text-center ${
                            routeRadiusKm > 0 ? 'text-amber-300' : 'text-slate-400'
                          }`}
                        >
                          {routeRadiusKm > 0
                            ? `${routeRadiusKm} ${t.kmShort}`
                            : lang === 'en'
                              ? 'Point'
                              : 'Точка'}
                        </span>
                        <button
                          type="button"
                          onClick={() => setRouteRadiusKm((r) => stepCircleRadiusKm(r, 1))}
                          disabled={routeRadiusKm >= CIRCLE_RADIUS_STEPS[CIRCLE_RADIUS_STEPS.length - 1]}
                          aria-label="+"
                          className="flex h-5 w-5 items-center justify-center rounded-xs bg-[#161F2C] hover:bg-[#1E293B] disabled:opacity-35 text-slate-200 cursor-pointer"
                        >
                          <Plus className="h-3 w-3" />
                        </button>
                      </div>
                    )}

                    {selectedLaunchers.length === 1 && selectedSpec.id === 'su57-kab' && su57DropPoint && (
                      <button
                        type="button"
                        onClick={() => setSu57DropPoint(null)}
                        className="rounded border border-sky-400/50 bg-sky-500/15 hover:bg-sky-500/25 px-2.5 py-1 text-[11px] font-medium text-sky-200 whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        {lang === 'uk' ? 'Скинути точку' : lang === 'en' ? 'Reset Point' : 'Сбросить точку'}
                      </button>
                    )}

                    {anySelectedCanFlyLow && totalSelectedLauncherAmmo > 0 && (
                      <div className="flex items-center rounded border border-white/10 bg-[#090D12] divide-x divide-white/10 overflow-hidden shrink-0">
                        {(
                          [
                            { id: 'normal', label: t.altHighLabel },
                            { id: 'low', label: t.altLowLabel },
                            { id: 'ultra-low', label: t.altUltraLowLabel },
                          ] as const
                        ).map((opt) => (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => setRouteAltitudeMode(opt.id)}
                            className={`px-2 py-1 text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                              routeAltitudeMode === opt.id
                                ? opt.id === 'ultra-low'
                                  ? 'bg-emerald-500/25 text-emerald-200'
                                  : opt.id === 'low'
                                    ? 'bg-cyan-500/25 text-cyan-200'
                                    : 'bg-slate-700 text-white'
                                : 'text-slate-400 hover:text-slate-200'
                            }`}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                    )}

                    {totalSelectedLauncherAmmo > 0 && (
                      <button
                        type="button"
                        onClick={handleAiEvadePvoAction}
                        title={t.aiEvadePvoTitle}
                        className={`flex items-center gap-1.5 rounded border px-2.5 py-1 text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                          aiEvadePvo
                            ? 'border-sky-400 bg-sky-500/20 text-sky-100'
                            : 'border-sky-400/50 bg-[#161F2C] hover:bg-sky-500/15 text-sky-300'
                        }`}
                      >
                        <Compass className="h-3.5 w-3.5 shrink-0" />
                        <span>{aiEvadePvo ? t.aiEvadePvoAutoOn : t.aiEvadePvoBtn}</span>
                      </button>
                    )}

                    {anySelectedCanAiHunt && totalSelectedLauncherAmmo > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          soundFx.playUiClick('confirm');
                          setLaunchAiHuntSignal((n) => n + 1);
                        }}
                        title={t.aiHuntTitle}
                        className="flex items-center gap-1.5 rounded border border-emerald-400/65 bg-emerald-500/20 hover:bg-emerald-500/32 px-2.5 py-1 text-[11px] font-bold text-emerald-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <Crosshair className="h-3.5 w-3.5 shrink-0" />
                        <span>
                          {effectiveRouteLaunchCount > 1
                            ? `${t.aiHuntBtn} (×${effectiveRouteLaunchCount})`
                            : t.aiHuntBtn}
                        </span>
                      </button>
                    )}

                    {totalSelectedLauncherAmmo > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          setSu57DropPoint(null);
                          setIsPlottingRoute(true);
                          setRouteWaypoints([]);
                        }}
                        className="flex items-center gap-1.5 rounded border border-amber-400/60 bg-amber-500/15 hover:bg-amber-500/25 px-2.5 py-1 text-[11px] font-semibold text-amber-200 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <Route className="h-3.5 w-3.5" />
                        <span>{lang === 'uk' ? 'Прокласти маршрут' : lang === 'en' ? 'Plot Route' : 'Проложить маршрут'}</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => {
                        setSu57DropPoint(null);
                        setSelectedLauncherIds([]);
                        setAiEvadePvo(false);
                      }}
                      className="rounded border border-white/10 bg-[#161F2C] hover:border-white/25 px-2.5 py-1 text-[11px] font-medium text-slate-300 whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      {lang === 'uk' ? 'Зняти вибір' : lang === 'en' ? 'Deselect' : 'Снять выбор'}
                    </button>
                  </>
                )
              ) : selectedAirfield && selectedAircraftSpec && selectedAircraftMissileSpec ? (
                selectedAircraftSpec.roleType === 'interceptor' ? (
                  <>
                    <span className="font-medium flex flex-wrap items-center gap-1.5">
                      <span>
                        {t.patrolShort}:{' '}
                        <strong className={selectedAirfield.faction === 'UA' ? 'text-sky-300' : 'text-amber-300'}>
                          {selectedAirfield.name}
                        </strong>{' '}
                        ·{' '}
                        <strong style={{ color: selectedAircraftSpec.accentColor }}>
                          {selectedAircraftSpec.shortName}
                        </strong>
                      </span>
                      <span
                        className={`rounded-xs border px-1.5 py-0.5 text-[10px] font-semibold ${
                          selectedAircraftSpec.canInterceptMissiles
                            ? 'border-emerald-500/45 bg-emerald-500/15 text-emerald-300'
                            : 'border-cyan-500/40 bg-cyan-500/15 text-cyan-300'
                        }`}
                      >
                        {selectedAircraftSpec.canInterceptMissiles
                          ? t.dronesAndMissilesBadge
                          : t.dronesOnlyBadge}
                      </span>
                      <span className="text-slate-300">
                        —{' '}
                        {selectedAircraftSpec.canInterceptMissiles
                          ? t.interceptorMissileHint
                          : t.interceptorPatrolHint}
                      </span>
                    </span>

                    <button
                      type="button"
                      onClick={() => setAirfieldModalTab('attack')}
                      className="flex items-center gap-1.5 rounded border border-amber-400/55 bg-amber-500/15 hover:bg-amber-500/25 px-2.5 py-1 text-[11px] font-semibold text-amber-200 whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <Plane className="h-3.5 w-3.5" />
                      <span>{lang === 'uk' ? 'Меню бази' : lang === 'en' ? 'Airbase Menu' : 'Меню базы'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={handleCancelAirfieldSelection}
                      className="rounded border border-white/15 bg-[#161F2C] hover:border-white/25 px-2.5 py-1 text-[11px] font-medium text-slate-300 whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      {lang === 'uk' ? 'Зняти вибір' : lang === 'en' ? 'Deselect' : 'Снять выбор'}
                    </button>
                  </>
                ) : (
                  <>
                    <span className="font-medium">
                      {selectedAirfield.faction === 'UA' ? t.airfieldBasePrefixUa : t.airfieldBasePrefixRu}{' '}
                      <strong className={selectedAirfield.faction === 'UA' ? 'text-sky-300' : 'text-amber-300'}>
                        {selectedAirfield.name}
                      </strong>{' '}
                      ·{' '}
                      <strong style={{ color: selectedAircraftSpec.accentColor }}>
                        {selectedAircraftSpec.shortName}
                      </strong>{' '}
                      ({selectedAirfield.salvoCount}× {selectedAircraftMissileSpec.shortName}){' '}
                      {airfieldLaunchPoint ? (
                        <strong className="text-rose-300">
                          {lang === 'uk'
                            ? `— Крок 2: маршрут ракет (${airfieldMissileWaypoints.length} т.)`
                            : lang === 'en'
                              ? `— Step 2: missile route (${airfieldMissileWaypoints.length} pts)`
                              : `— Шаг 2: маршрут ракет (${airfieldMissileWaypoints.length} т.)`}
                        </strong>
                      ) : (
                        <span>
                          {lang === 'uk'
                            ? '— Крок 1: точка пуску літака на мапі'
                            : lang === 'en'
                              ? '— Step 1: set aircraft launch point on map'
                              : '— Шаг 1: точка пуска самолёта на карте'}
                        </span>
                      )}
                    </span>

                    <button
                      type="button"
                      onClick={() => setAirfieldModalTab('attack')}
                      className="flex items-center gap-1.5 rounded border border-amber-400/55 bg-amber-500/15 hover:bg-amber-500/25 px-2.5 py-1 text-[11px] font-semibold text-amber-200 whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <Plane className="h-3.5 w-3.5" />
                      <span>{lang === 'uk' ? 'Меню бази' : lang === 'en' ? 'Airbase Menu' : 'Меню базы'}</span>
                    </button>

                    {airfieldLaunchPoint && (
                      <>
                        <button
                          type="button"
                          disabled={airfieldMissileWaypoints.length === 0}
                          onClick={() => setLaunchAirfieldSignal((n) => n + 1)}
                          className="flex items-center gap-1.5 rounded bg-amber-500 hover:bg-amber-400 disabled:opacity-45 disabled:pointer-events-none px-3 py-1 text-[11px] font-semibold text-slate-950 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          <Play className="h-3 w-3" />
                          <span>{lang === 'uk' ? 'Запустити' : lang === 'en' ? 'Launch' : 'Запустить'}</span>
                        </button>

                        <button
                          type="button"
                          disabled={airfieldMissileWaypoints.length === 0}
                          onClick={() => setAirfieldMissileWaypoints((prev) => prev.slice(0, -1))}
                          className="flex items-center gap-1 rounded border border-white/15 bg-[#161F2C] hover:border-white/25 disabled:opacity-40 disabled:pointer-events-none px-2.5 py-1 text-[11px] font-medium text-slate-300 whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          <Undo2 className="h-3 w-3" />
                          <span>{t.back}</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            setAirfieldLaunchPoint(null);
                            setAirfieldMissileWaypoints([]);
                          }}
                          className="rounded border border-sky-400/50 bg-sky-500/15 hover:bg-sky-500/25 px-2.5 py-1 text-[11px] font-medium text-sky-200 whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          {lang === 'uk' ? 'Змінити точку' : lang === 'en' ? 'Reset Point' : 'Изменить точку'}
                        </button>
                      </>
                    )}

                    <button
                      type="button"
                      onClick={handleCancelAirfieldSelection}
                      className="rounded border border-white/15 bg-[#161F2C] hover:border-white/25 px-2.5 py-1 text-[11px] font-medium text-slate-300 whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      {lang === 'uk' ? 'Зняти вибір' : lang === 'en' ? 'Deselect' : 'Снять выбор'}
                    </button>
                  </>
                )
              ) : gameMode === 'ai' ? (
                <div className="flex flex-wrap items-center gap-2 text-slate-300">
                  <Timer className="h-3.5 w-3.5 text-sky-400 shrink-0" />
                  <span>
                    {aiWaveNumber === 0
                      ? lang === 'uk'
                        ? `Підготовка: перша хвиля ШІ через ${Math.ceil(aiWaveCountdownSec)} с · Розмістіть Радар ППО та ППО`
                        : lang === 'en'
                          ? `Prep: first AI wave in ${Math.ceil(aiWaveCountdownSec)} s · Deploy Radar & ADS`
                          : `Подготовка: первая волна ИИ через ${Math.ceil(aiWaveCountdownSec)} с · Разместите Радар ПВО и ППО`
                      : lang === 'uk'
                        ? `Хвиля #${aiWaveNumber} · Наступна через ${Math.ceil(aiWaveCountdownSec)} с · Завдавайте ударів по цілях ШІ`
                        : lang === 'en'
                          ? `Wave #${aiWaveNumber} · Next in ${Math.ceil(aiWaveCountdownSec)} s · Strike AI targets`
                          : `Волна #${aiWaveNumber} · Следующая через ${Math.ceil(aiWaveCountdownSec)} с · Наводите удары по целям ИИ`}
                  </span>
                </div>
              ) : launchers.length > 0 || airfields.length > 0 ? (
                <span className="text-slate-300">
                  {lang === 'uk'
                    ? 'Натисніть на ПУ, аеродром або ціль у повітрі, щоб змінити маршрут у будь-який момент'
                    : lang === 'en'
                      ? 'Click any launcher, airbase, or airborne target on the map to adjust its course anytime'
                      : 'Нажмите на ПУ, аэродром или летящую цель на карте, чтобы изменить маршрут в любой момент'}
                </span>
              ) : (
                <span className="text-slate-300">
                  {lang === 'uk'
                    ? 'Оберіть БПЛА, ракету, аеродром або ППО ліворуч і встановіть на мапу'
                    : lang === 'en'
                      ? 'Select a UAV, missile, airbase, or ADS on the left and place it on the map'
                      : 'Выберите БПЛА, ракету, аэродром или ППО слева и установите на карту'}
                </span>
              )}
              </div>
            </div>
          )}

          {/* Bottom Target-Tracking Telemetry & Control Bar (Desktop) */}
          {!pendingPlacement && (selectedFlight ?? detonatedFlightPreview) && (() => {
            const activeFlight = (selectedFlight ?? detonatedFlightPreview)!;
            const fltName = activeFlight.carrierAircraftId
              ? getAircraftLocalized(activeFlight.carrierAircraftId, lang).shortName
              : getMunitionLocalized(activeFlight.munitionId, lang).shortName;
            const fltAccent = activeFlight.carrierAircraftId
              ? RUSSIAN_AIRCRAFT_BY_ID[activeFlight.carrierAircraftId].accentColor
              : MUNITION_BY_ID[activeFlight.munitionId].accentColor;
            const fltSpec = MUNITION_BY_ID[activeFlight.munitionId];
            const isDetonated = activeFlight.flightStatus === 'DETONATED';
            const isAiReadOnly = gameMode === 'ai' && Boolean(activeFlight.isAiStrike);
            const isSteerable =
              !isDetonated &&
              !isAiReadOnly &&
              !activeFlight.carrierAircraftId &&
              fltSpec.profile !== 'airstrike';
            const isUavControlled = Boolean(activeFlight.isUavPhysics) && isSteerable;
            const canDetonate = isSteerable && !fltSpec.isRecon;
            const canAiHunt =
              isSteerable &&
              !fltSpec.isRecon &&
              (fltSpec.profile === 'prop-drone' ||
                fltSpec.profile === 'jet-drone' ||
                fltSpec.profile === 'cruise');
            const aiHuntBadge = activeFlight.aiAutonomousHunt
              ? activeFlight.aiHuntState === 'attack'
                ? t.aiHuntAttackBadge
                : activeFlight.aiHuntState === 'fallback_strike'
                  ? t.aiHuntFallbackBadge
                  : t.aiHuntPatrolBadge
              : null;
            const canAdjustAlt = Boolean(
              !isDetonated && !isAiReadOnly && !activeFlight.carrierAircraftId && fltSpec.canFlyLow,
            );
            const curAlt: AltitudeMode =
              activeFlight.altitudeMode ?? (activeFlight.lowAltitude ? 'low' : 'normal');
            const altTierColor =
              curAlt === 'ultra-low'
                ? 'text-emerald-300'
                : curAlt === 'low'
                  ? 'text-cyan-300'
                  : 'text-sky-300';
            const speedDisplay = Math.round(activeFlight.speedKmh ?? fltSpec.realSpeedKmh);
            const targetSpeedDisplay = Math.round(
              activeFlight.targetSpeedKmh ?? activeFlight.speedKmh ?? fltSpec.realSpeedKmh,
            );
            const altDisplay = Math.round(activeFlight.altitudeMeters ?? 0);
            const targetAltDisplay = Math.round(
              activeFlight.targetAltitudeMeters ?? activeFlight.altitudeMeters ?? 0,
            );
            const vSpdNum = activeFlight.verticalSpeedMps ?? 0;
            const vSpdRounded = Math.round(vSpdNum * 10) / 10;
            const vSpdDisplay = `${vSpdRounded >= 0 ? '+' : ''}${vSpdRounded.toFixed(1)}`;
            const flightStatus = activeFlight.flightStatus ?? 'CRUISE';
            const etaDisplay = formatEtaSec(activeFlight.etaSec ?? 0, lang);

            const statusBadgeClass =
              flightStatus === 'STALL'
                ? 'border-rose-400 bg-rose-500/30 text-rose-100 animate-pulse'
                : flightStatus === 'DETONATED'
                  ? 'border-red-500 bg-red-600/35 text-red-100'
                  : flightStatus === 'ATTACK'
                    ? 'border-rose-400/70 bg-rose-500/20 text-rose-200'
                    : flightStatus === 'DIVING'
                      ? 'border-amber-400/70 bg-amber-500/20 text-amber-200'
                      : flightStatus === 'LAUNCH'
                        ? 'border-cyan-400/70 bg-cyan-500/20 text-cyan-200'
                        : 'border-emerald-400/60 bg-emerald-500/20 text-emerald-200';

            const handleExitTracking = () => {
              soundFx.playUiClick('back');
              if (followCamActive) {
                setExitFollowCamSignal((n) => n + 1);
              }
              setFollowCamActive(false);
              setSelectedFlight(null);
              setDetonatedFlightPreview(null);
              setIsPlottingFlightRoute(false);
              setFlightRouteWaypoints([]);
              setMobileSteerDir(0);
              setMobileThrottleDir(0);
              setMobileAltDir(0);
              setDesktopJoystickOpen(false);
            };

            return (
              <div className="pointer-events-none absolute bottom-3 left-3 right-3 z-30 flex justify-center">
                <div className="pointer-events-auto flex flex-col items-center gap-2 max-w-[96vw]">
                  {!isDetonated && !isAiReadOnly && desktopJoystickOpen && !isPlottingFlightRoute && (
                    <div className="rounded-2xl border border-emerald-300/20 bg-[#0B1624]/95 backdrop-blur-md px-3.5 py-2.5 shadow-2xl space-y-2.5 min-w-[320px]">
                      {canAdjustAlt && (
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[11px] font-medium text-slate-400">
                            {lang === 'uk' ? 'Ешелон (м)' : lang === 'en' ? 'Altitude (m)' : 'Эшелон (м)'}
                          </span>
                          <div className="flex items-center gap-1 rounded-lg border border-white/10 bg-[#070B12] p-1">
                            {(
                              [
                                { id: 'normal', label: t.altHighLabel },
                                { id: 'low', label: t.altLowLabel },
                                { id: 'ultra-low', label: t.altUltraLowLabel },
                              ] as Array<{ id: AltitudeMode; label: string }>
                            ).map((opt) => (
                              <button
                                key={opt.id}
                                type="button"
                                onClick={() =>
                                  setFlightAltitudeCommand((prev) => ({
                                    id: activeFlight.id,
                                    altitudeMode: opt.id,
                                    seq: (prev?.seq ?? 0) + 1,
                                  }))
                                }
                                className={`rounded-md px-2.5 py-1 text-[11px] font-mono-tabular font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                                  curAlt === opt.id
                                    ? opt.id === 'ultra-low'
                                      ? 'bg-emerald-500 text-slate-950'
                                      : opt.id === 'low'
                                        ? 'bg-cyan-500 text-slate-950'
                                        : 'bg-sky-500 text-slate-950'
                                    : 'text-slate-300 hover:bg-white/10'
                                }`}
                              >
                                {opt.label}
                              </button>
                            ))}
                          </div>
                        </div>
                      )}

                      {isSteerable && (
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onPointerDown={(e) => {
                              e.preventDefault();
                              setMobileSteerDir(-1);
                            }}
                            onPointerUp={() => setMobileSteerDir(0)}
                            onPointerCancel={() => setMobileSteerDir(0)}
                            onPointerLeave={() => setMobileSteerDir(0)}
                            className="flex-1 flex items-center justify-center gap-1.5 rounded-lg border border-sky-500/60 bg-sky-500/18 hover:bg-sky-500/28 active:bg-sky-500/40 px-3 py-2 text-xs font-bold text-sky-100 select-none cursor-pointer"
                          >
                            <span>←</span>
                            <span>{lang === 'uk' ? 'Ліво' : lang === 'en' ? 'Left' : 'Влево'}</span>
                            {lang === 'en' && (
                              <kbd className="ml-1 font-mono-tabular text-[10px] text-sky-300">A</kbd>
                            )}
                          </button>

                          {canDetonate && (
                            <button
                              type="button"
                              onClick={() => {
                                soundFx.playUiClick('confirm');
                                setDetonateFlightSignal((n) => n + 1);
                              }}
                              className="flex items-center justify-center rounded-lg border border-rose-500/70 bg-rose-500/20 hover:bg-rose-500/35 px-3 py-2 text-xs font-bold text-rose-100 whitespace-nowrap cursor-pointer"
                            >
                              {lang === 'uk' ? 'Підрив' : lang === 'en' ? 'Detonate' : 'Подрыв'}
                            </button>
                          )}

                          <button
                            type="button"
                            onPointerDown={(e) => {
                              e.preventDefault();
                              setMobileSteerDir(1);
                            }}
                            onPointerUp={() => setMobileSteerDir(0)}
                            onPointerCancel={() => setMobileSteerDir(0)}
                            onPointerLeave={() => setMobileSteerDir(0)}
                            className="flex-1 flex items-center justify-center gap-1.5 rounded-lg border border-sky-500/60 bg-sky-500/18 hover:bg-sky-500/28 active:bg-sky-500/40 px-3 py-2 text-xs font-bold text-sky-100 select-none cursor-pointer"
                          >
                            {lang === 'en' && (
                              <kbd className="mr-1 font-mono-tabular text-[10px] text-sky-300">D</kbd>
                            )}
                            <span>{lang === 'uk' ? 'Право' : lang === 'en' ? 'Right' : 'Вправо'}</span>
                            <span>→</span>
                          </button>
                        </div>
                      )}

                      <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              soundFx.playUiClick('tap');
                              setDesktopJoystickOpen(false);
                              setIsPlottingFlightRoute(true);
                              setFlightRouteWaypoints([]);
                            }}
                            className="flex items-center gap-1.5 rounded-lg border border-amber-400/55 bg-amber-500/15 hover:bg-amber-500/25 px-3 py-1.5 text-[11px] font-semibold text-amber-200 whitespace-nowrap cursor-pointer"
                          >
                            <Route className="h-3.5 w-3.5" />
                            <span>
                              {lang === 'uk'
                                ? 'Маршрут по точках'
                                : lang === 'en'
                                  ? 'Waypoint Route'
                                  : 'Маршрут по точкам'}
                            </span>
                          </button>
                          {canAiHunt && (
                            <button
                              type="button"
                              onClick={() => {
                                soundFx.playUiClick('confirm');
                                setHandOverFlightToAiSignal((n) => n + 1);
                              }}
                              className={`flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold whitespace-nowrap cursor-pointer ${
                                activeFlight.aiAutonomousHunt
                                  ? 'border-emerald-400 bg-emerald-500/25 text-emerald-100'
                                  : 'border-emerald-400/55 bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-200'
                              }`}
                            >
                              <Crosshair className="h-3.5 w-3.5" />
                              <span>
                                {activeFlight.aiAutonomousHunt
                                  ? t.aiHuntManualBtn
                                  : t.handOverToAiBtn}
                              </span>
                            </button>
                          )}
                        </div>
                        <span className="text-[10.5px] font-mono-tabular text-slate-400 whitespace-nowrap">
                          {isUavControlled
                            ? lang === 'en'
                              ? 'W/S · Q/E · A/D · Space'
                              : lang === 'uk'
                                ? 'Курс · Висота · Швидкість · Пробіл'
                                : 'Курс · Высота · Скорость · Пробел'
                            : isSteerable
                              ? canDetonate
                                ? lang === 'en'
                                  ? 'A/D · ←/→ · Space'
                                  : lang === 'uk'
                                    ? '←/→ · Пробіл'
                                    : '←/→ · Пробел'
                                : lang === 'en'
                                  ? 'A/D · ←/→'
                                  : '←/→'
                              : lang === 'uk'
                                ? 'Клік на мапі = курс'
                                : lang === 'en'
                                  ? 'Click map = course'
                                  : 'Клик на карте = курс'}
                        </span>
                      </div>
                    </div>
                  )}

                  {/* Exact Numeric Telemetry Strip */}
                  {activeFlight.isUavPhysics && (() => {
                    const statusText =
                      lang === 'en'
                        ? flightStatus
                        : lang === 'uk'
                          ? flightStatus === 'LAUNCH'
                            ? 'Зліт'
                            : flightStatus === 'CRUISE'
                              ? 'Політ'
                              : flightStatus === 'DIVING'
                                ? 'Зниження'
                                : flightStatus === 'STALL'
                                  ? 'Звалювання'
                                  : flightStatus === 'ATTACK'
                                    ? 'Атака'
                                    : 'Детонація'
                          : flightStatus === 'LAUNCH'
                            ? 'Взлёт'
                            : flightStatus === 'CRUISE'
                              ? 'Полёт'
                              : flightStatus === 'DIVING'
                                ? 'Снижение'
                                : flightStatus === 'STALL'
                                  ? 'Сваливание'
                                  : flightStatus === 'ATTACK'
                                    ? 'Атака'
                                    : 'Детонация';
                    const lblAlt = lang === 'en' ? 'ALT' : lang === 'uk' ? 'Висота' : 'Высота';
                    const lblTgtAlt = lang === 'en' ? 'TARGET_ALT' : lang === 'uk' ? 'Ціль вис.' : 'Цель выс.';
                    const lblSpd = lang === 'en' ? 'SPD' : lang === 'uk' ? 'Швидк.' : 'Скор.';
                    const lblTgtSpd = lang === 'en' ? 'TARGET_SPD' : lang === 'uk' ? 'Ціль шв.' : 'Цель ск.';
                    const lblVSpd = lang === 'en' ? 'V_SPD' : 'Верт.';
                    const lblStatus = lang === 'en' ? 'STATUS' : 'Статус';
                    const spdUnit = lang === 'en' ? 'km/h' : lang === 'uk' ? 'км/год' : 'км/ч';
                    const vSpdUnit = lang === 'en' ? 'm/s' : 'м/с';
                    return (
                      <div
                        className={`flex flex-wrap items-center justify-center gap-x-2.5 gap-y-1 rounded-xl border px-3 py-1.5 font-mono-tabular text-[11px] shadow-xl backdrop-blur-md ${
                          flightStatus === 'STALL'
                            ? 'border-rose-400/85 bg-[#2A0B12]/95 text-rose-100'
                            : flightStatus === 'DETONATED'
                              ? 'border-red-500/85 bg-[#270A0A]/95 text-red-100'
                              : 'border-emerald-300/25 bg-[#08111D]/95 text-slate-200'
                        }`}
                      >
                        <span>
                          {lblAlt}: <strong className={altTierColor}>{altDisplay} {t.metersShort}</strong>
                        </span>
                        <span className="text-slate-600">|</span>
                        <span>
                          {lblTgtAlt}: <strong className="text-sky-200">{targetAltDisplay} {t.metersShort}</strong>
                        </span>
                        <span className="text-slate-600">|</span>
                        <span>
                          {lblSpd}:{' '}
                          <strong className={speedDisplay < 115 ? 'text-rose-300' : 'text-slate-100'}>
                            {speedDisplay} {spdUnit}
                          </strong>
                        </span>
                        <span className="text-slate-600">|</span>
                        <span>
                          {lblTgtSpd}: <strong className="text-amber-200">{targetSpeedDisplay} {spdUnit}</strong>
                        </span>
                        <span className="text-slate-600">|</span>
                        <span>
                          {lblVSpd}:{' '}
                          <strong
                            className={
                              vSpdRounded < -6
                                ? 'text-rose-300'
                                : vSpdRounded > 1
                                  ? 'text-emerald-300'
                                  : 'text-slate-100'
                            }
                          >
                            {vSpdDisplay} {vSpdUnit}
                          </strong>
                        </span>
                        <span className="text-slate-600">|</span>
                        <span className="flex items-center gap-1">
                          {lblStatus}:
                          <span
                            className={`rounded border px-1.5 py-0.5 text-[10px] font-bold leading-none ${statusBadgeClass}`}
                          >
                            {statusText}
                          </span>
                        </span>
                        {flightStatus === 'STALL' && (
                          <span className="text-[10px] font-bold text-rose-200">
                            {lang === 'en'
                              ? '· HOLD W (>120 km/h)!'
                              : lang === 'uk'
                                ? '· ТИСНІТЬ W (>120 км/год)!'
                                : '· ЖМИТЕ W (>120 км/ч)!'}
                          </span>
                        )}
                      </div>
                    );
                  })()}

                  <div className="flex items-center gap-2.5 rounded-2xl border border-emerald-300/20 bg-[#0B1624]/95 backdrop-blur-md px-3.5 py-2 shadow-[0_16px_44px_rgba(0,0,0,0.65)] text-xs text-slate-200">
                    <div className="flex h-10 w-13 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-[#070B12] p-1">
                      {activeFlight.carrierAircraftId ? (
                        <RussianAircraftIcon
                          id={activeFlight.carrierAircraftId}
                          className="h-8 w-11"
                        />
                      ) : (
                        <FlyingMunitionIcon
                          id={activeFlight.munitionId}
                          className="h-8 w-11"
                        />
                      )}
                    </div>

                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span className="font-bold text-xs truncate leading-tight" style={{ color: fltAccent }}>
                          {fltName}
                        </span>
                        {aiHuntBadge && (
                          <span className="rounded bg-emerald-500/20 border border-emerald-400/45 px-1.5 py-0.5 text-[9.5px] font-bold text-emerald-200 whitespace-nowrap leading-none">
                            {aiHuntBadge}
                          </span>
                        )}
                      </div>
                      <div className="font-mono-tabular text-[11.5px] font-semibold text-slate-200 whitespace-nowrap mt-0.5">
                        {speedDisplay} {t.kmhShort}
                      </div>
                    </div>

                    <div className="h-8 w-px bg-white/10 shrink-0" />

                    <div className="shrink-0">
                      <div className={`font-mono-tabular text-xs font-bold whitespace-nowrap leading-tight ${altTierColor}`}>
                        {altDisplay.toLocaleString('ru-RU')} {t.metersShort}
                      </div>
                      <div className="font-mono-tabular text-[10px] text-slate-400 whitespace-nowrap mt-0.5 leading-tight">
                        {activeFlight.isUavPhysics
                          ? `${vSpdDisplay} ${lang === 'en' ? 'm/s' : 'м/с'}`
                          : lang === 'en'
                            ? 'AGL'
                            : lang === 'uk'
                              ? 'над землею'
                              : 'над землёй'}
                      </div>
                    </div>

                    <div className="h-8 w-px bg-white/10 shrink-0" />

                    <div className="shrink-0">
                      <div className="font-mono-tabular text-[11.5px] font-semibold text-slate-200 whitespace-nowrap leading-tight">
                        ~{Math.round(activeFlight.remainingKm)} {t.kmShort}
                      </div>
                      <div className="font-mono-tabular text-[10px] text-slate-400 whitespace-nowrap mt-0.5 leading-tight">
                        {t.etaShortLabel} {etaDisplay}
                      </div>
                    </div>

                    {isPlottingFlightRoute && !isAiReadOnly && !isDetonated ? (
                      <div className="flex items-center gap-1.5 pl-1 border-l border-white/10 shrink-0">
                        <span className="font-mono-tabular text-[11px] font-bold text-amber-300 px-1 whitespace-nowrap">
                          {lang === 'uk' ? 'Точок:' : lang === 'en' ? 'Pts:' : 'Точек:'}{' '}
                          {flightRouteWaypoints.length}
                        </span>
                        <button
                          type="button"
                          disabled={flightRouteWaypoints.length === 0}
                          onClick={() => {
                            soundFx.playUiClick('confirm');
                            setApplyFlightRouteSignal((n) => n + 1);
                          }}
                          className="flex items-center gap-1 rounded-lg bg-amber-500 hover:bg-amber-400 disabled:opacity-45 disabled:pointer-events-none px-2.5 py-1.5 text-[11px] font-bold text-slate-950 whitespace-nowrap cursor-pointer"
                        >
                          <Play className="h-3 w-3" />
                          <span>
                            {lang === 'uk' ? 'Застосувати' : lang === 'en' ? 'Apply' : 'Применить'}
                          </span>
                        </button>
                        <button
                          type="button"
                          disabled={flightRouteWaypoints.length === 0}
                          onClick={() => {
                            soundFx.playUiClick('back');
                            setFlightRouteWaypoints((prev) => prev.slice(0, -1));
                          }}
                          aria-label={t.back}
                          className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/15 bg-[#161F2C] hover:border-white/25 disabled:opacity-40 disabled:pointer-events-none text-slate-300 cursor-pointer"
                        >
                          <Undo2 className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            soundFx.playUiClick('back');
                            setIsPlottingFlightRoute(false);
                            setFlightRouteWaypoints([]);
                          }}
                          className="rounded-lg border border-white/15 bg-[#161F2C] hover:border-white/25 px-2.5 py-1.5 text-[11px] font-medium text-slate-300 whitespace-nowrap cursor-pointer"
                        >
                          {t.cancelBtn}
                        </button>
                      </div>
                    ) : (
                      <div className="flex items-center gap-1.5 pl-1 border-l border-white/10 shrink-0">
                        {canAiHunt && (
                          <button
                            type="button"
                            onClick={() => {
                              soundFx.playUiClick('confirm');
                              setHandOverFlightToAiSignal((n) => n + 1);
                            }}
                            title={t.aiHuntTitle}
                            className={`flex h-9 items-center gap-1.5 rounded-lg border px-2.5 text-[11px] font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                              activeFlight.aiAutonomousHunt
                                ? 'border-emerald-400 bg-emerald-500/25 text-emerald-100'
                                : 'border-emerald-400/50 bg-[#161F2C] hover:border-emerald-400 text-emerald-200'
                            }`}
                          >
                            <Crosshair className="h-3.5 w-3.5 shrink-0" />
                            <span>
                              {activeFlight.aiAutonomousHunt
                                ? t.aiHuntManualBtn
                                : t.handOverToAiBtn}
                            </span>
                          </button>
                        )}
                        {!isDetonated && !isAiReadOnly && (
                          <button
                            type="button"
                            onClick={() => {
                              soundFx.playUiClick('toggle');
                              setDesktopJoystickOpen((v) => !v);
                            }}
                            aria-label={t.joystickBtn}
                            aria-pressed={desktopJoystickOpen}
                            className={`flex h-9 items-center gap-1.5 rounded-lg border px-3 text-[11px] font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                              desktopJoystickOpen
                                ? 'border-sky-400 bg-sky-500/25 text-sky-100'
                                : 'border-white/15 bg-[#161F2C] hover:border-white/25 text-slate-200'
                            }`}
                          >
                            <Joystick className="h-4 w-4 text-sky-300 shrink-0" />
                            <span>{t.joystickBtn}</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={handleExitTracking}
                          title={t.exitTrackBtn}
                          aria-label={t.exitTrackBtn}
                          className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/15 bg-[#161F2C] hover:border-white/30 hover:text-white text-slate-300 transition-colors cursor-pointer shrink-0"
                        >
                          <X className="h-4 w-4" />
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })()}

          {/* 3-Tab Airfield Management Modal (Order / Attack / Transfer) */}
          {airfieldModalNode}

          {/* Right-Side Statistics & Event Log Drawer */}
          {eventDrawerOpen && (() => {
            const visibleJournalEntries = eventLog.filter((ev) => {
              if (journalFilter === 'all') return true;
              return ev.kind === journalFilter;
            });
            const damagedPvosCount = playerAirDefenses.filter((p) => p.hp > 0 && p.hp < p.maxHp).length;
            const lowAmmoPvosCount = playerAirDefenses.filter(
              (p) => p.hp > 0 && !AIR_DEFENSE_BY_ID[p.airDefenseId].isRadar && p.ammo === 0,
            ).length;

            return (
              <div className="absolute top-13 right-3 bottom-3 w-84 sm:w-96 max-w-[calc(100vw-1.5rem)] z-30 flex flex-col rounded-2xl border border-emerald-300/20 bg-[#0B1420]/96 backdrop-blur-md shadow-2xl overflow-hidden">
                <SubmenuChristmasTrim />
                <div className="flex items-center justify-between gap-2 border-b border-white/10 px-3.5 py-2.5 bg-[#0F1C2C] shrink-0">
                  <div className="flex items-center gap-2 min-w-0">
                    <BarChart3 className="h-4 w-4 text-emerald-300 shrink-0" />
                    <div className="min-w-0">
                      <h2 className="text-xs font-bold uppercase tracking-wider text-slate-100 truncate">
                        {t.statsDrawerTitle}
                      </h2>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      soundFx.playUiClick('back');
                      setEventDrawerOpen(false);
                    }}
                    aria-label={t.cancelBtn}
                    className="flex h-7 w-7 items-center justify-center rounded-lg border border-white/15 bg-[#162436] hover:border-white/30 text-slate-200 cursor-pointer shrink-0"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>

                {/* Tabs: Stats | Journal */}
                <div className="grid grid-cols-2 border-b border-white/10 bg-[#0F151E] divide-x divide-white/10 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      soundFx.playUiClick('tab');
                      setDrawerTab('stats');
                    }}
                    className={`flex items-center justify-center gap-1.5 py-2 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                      drawerTab === 'stats'
                        ? 'bg-[#161F2C] text-white border-b-2 border-[#38BDF8]'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    <BarChart3 className="h-3.5 w-3.5" />
                    <span>{t.statsSummaryTab}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      soundFx.playUiClick('tab');
                      setDrawerTab('log');
                    }}
                    className={`flex items-center justify-center gap-1.5 py-2 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                      drawerTab === 'log'
                        ? 'bg-[#161F2C] text-white border-b-2 border-[#38BDF8]'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    <ScrollText className="h-3.5 w-3.5" />
                    <span>{t.journalTab} ({visibleJournalEntries.length})</span>
                  </button>
                </div>

                {drawerTab === 'stats' ? (
                  <div className="tac-scroll flex-1 overflow-y-auto p-3.5 space-y-3">
                    {/* Clock & Speed Strip */}
                    <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-slate-800/80 text-xs">
                      <div className="flex items-center gap-1.5 text-slate-400">
                        <Clock className="h-3.5 w-3.5 text-sky-400 shrink-0" />
                        <span>
                          <LiveSimClock mode="full" lang={lang} fallbackMinutes={simTimeMinutes} />
                        </span>
                      </div>
                      <span className={`font-mono-tabular text-[11px] ${timeScale <= 0 ? 'text-amber-300 font-bold' : 'text-slate-400'}`}>
                        {timeScale <= 0 ? t.pausedBadge : `${t.tempoWord} ${timeScale}×`}
                      </span>
                    </div>

                    {/* Intercept Efficiency Progress Strip */}
                    <div className="border border-white/10 rounded bg-[#0F151E] p-3 space-y-2">
                      <div className="flex items-baseline justify-between gap-2">
                        <span className="text-[11px] uppercase tracking-wider text-slate-400 font-semibold">
                          {t.pvoEfficiency}
                        </span>
                        <span className="font-mono-tabular text-lg font-bold text-emerald-400">
                          {interceptAccuracyPct}%
                        </span>
                      </div>
                      <div className="h-1 w-full bg-slate-800 overflow-hidden">
                        <div
                          className="h-full bg-emerald-400 transition-all"
                          style={{ width: `${interceptAccuracyPct}%` }}
                        />
                      </div>
                      <div className="flex items-center justify-between text-[11px] font-mono-tabular text-slate-400">
                        <span>{t.interceptedCount}: <strong className="text-emerald-300">{stats.intercepts}</strong></span>
                        <span>{t.missesCount}: <strong className="text-amber-300">{stats.misses}</strong></span>
                      </div>
                    </div>

                    {/* Key Combat Counters Grid */}
                    {gameMode === 'ai' ? (
                      <div className="grid grid-cols-2 border border-slate-800/90 rounded overflow-hidden bg-[#0A111C] divide-x divide-y divide-slate-800/80">
                        <div className="p-2.5">
                          <div className="text-[10.5px] text-slate-400">{t.totalLaunches}</div>
                          <div className="mt-0.5 font-mono-tabular text-lg font-bold text-slate-100">
                            {stats.totalLaunches}
                          </div>
                        </div>
                        <div className="p-2.5">
                          <div className="text-[10.5px] text-slate-400">{t.shotDownInAir}</div>
                          <div className="mt-0.5 font-mono-tabular text-lg font-bold text-emerald-300">
                            {stats.intercepts}
                          </div>
                        </div>
                        <div className="p-2.5">
                          <div className="text-[10.5px] text-slate-400">{t.missedHits}</div>
                          <div className="mt-0.5 font-mono-tabular text-lg font-bold text-rose-300">
                            {stats.explosions}
                          </div>
                        </div>
                        <div className="p-2.5">
                          <div className="text-[10.5px] text-slate-400">{t.defenseWave}</div>
                          <div className="mt-0.5 font-mono-tabular text-lg font-bold text-sky-300">
                            #{aiWaveNumber}
                          </div>
                        </div>
                      </div>
                    ) : (
                      <div className="grid grid-cols-2 border border-slate-800/90 rounded overflow-hidden bg-[#0A111C] divide-x divide-y divide-slate-800/80">
                        <div className="p-2.5">
                          <div className="text-[10.5px] text-slate-400">{t.totalLaunches}</div>
                          <div className="mt-0.5 font-mono-tabular text-lg font-bold text-slate-100">
                            {stats.totalLaunches}
                          </div>
                        </div>
                        <div className="p-2.5">
                          <div className="text-[10.5px] text-slate-400">{t.shotDownInAir}</div>
                          <div className="mt-0.5 font-mono-tabular text-lg font-bold text-emerald-300">
                            {stats.intercepts}
                          </div>
                        </div>
                        <div className="p-2.5">
                          <div className="text-[10.5px] text-slate-400">{t.impactsExplosions}</div>
                          <div className="mt-0.5 font-mono-tabular text-lg font-bold text-rose-300">
                            {stats.explosions}
                          </div>
                        </div>
                        <div className="p-2.5">
                          <div className="text-[10.5px] text-slate-400">{t.destroyedUnitsLabel}</div>
                          <div className="mt-0.5 font-mono-tabular text-lg font-bold text-sky-300">
                            {stats.destroyedByStrikes}
                          </div>
                        </div>
                      </div>
                    )}

                    {/* Radar Air Picture */}
                    <div className="border border-white/10 rounded bg-[#0F151E] divide-y divide-slate-800/80">
                      <div className="flex items-center justify-between px-3 py-2 text-xs">
                        <span className="font-semibold text-slate-200 flex items-center gap-1.5">
                          <Radar className="h-3.5 w-3.5 text-sky-400" />
                          <span>{t.radarPicture}</span>
                        </span>
                        <strong className="font-mono-tabular text-sky-300">{stats.activeFlights}</strong>
                      </div>
                      <div className="flex items-center justify-between px-3 py-1.5 text-xs">
                        <span className="text-slate-400">{t.uavsWord}</span>
                        <span className="font-mono-tabular text-amber-300">{stats.activeDrones}</span>
                      </div>
                      <div className="flex items-center justify-between px-3 py-1.5 text-xs">
                        <span className="text-slate-400">{t.missilesAndKabWord}</span>
                        <span className="font-mono-tabular text-rose-300">{stats.activeMissiles}</span>
                      </div>
                      <div className="flex items-center justify-between px-3 py-1.5 text-xs">
                        <span className="text-slate-400">{t.aviationWord}</span>
                        <span className="font-mono-tabular text-slate-200">{stats.activeAircraft}</span>
                      </div>
                    </div>

                    {/* Defense Infrastructure Status */}
                    <div className="border border-white/10 rounded bg-[#0F151E] divide-y divide-slate-800/80">
                      <div className="flex items-center justify-between px-3 py-2 text-xs">
                        <span className="text-slate-400">{t.objectsInOrder}</span>
                        <strong className="font-mono-tabular text-emerald-300">
                          {alivePlayerBuildings.length} ({buildingsIntegrityPct}%)
                        </strong>
                      </div>
                      {gameMode === 'ai' && (
                        <div className="flex items-center justify-between px-3 py-1.5 text-xs">
                          <span className="text-slate-400">{t.enemyObjectsShort}</span>
                          <strong className="font-mono-tabular text-rose-300">
                            {aliveAiEnemyBuildings.length}
                          </strong>
                        </div>
                      )}
                      <div className="flex items-center justify-between px-3 py-1.5 text-xs">
                        <span className="text-slate-400">{t.pvoAndRadars}</span>
                        <span className="font-mono-tabular text-emerald-300">
                          {alivePlayerAirDefenses.length}
                          {(damagedPvosCount > 0 || lowAmmoPvosCount > 0) && (
                            <span className="text-amber-300">
                              {' '}({damagedPvosCount > 0 ? `${damagedPvosCount} ${t.damagedShort}` : ''}{damagedPvosCount > 0 && lowAmmoPvosCount > 0 ? ' · ' : ''}{lowAmmoPvosCount > 0 ? `${lowAmmoPvosCount} ${t.noAmmoShort}` : ''})
                            </span>
                          )}
                        </span>
                      </div>
                      {gameMode === 'ai' && (
                        <div className="flex items-center justify-between px-3 py-1.5 text-xs">
                          <span className="text-slate-400">{t.incomeFromObjects}</span>
                          <span className="font-mono-tabular text-amber-300">+${aiIncomePerSec}{t.perSecShort}</span>
                        </div>
                      )}
                      {(playerBuildings.length > 0 || powerGrid.blackoutOblasts.size > 0) && (
                        <div className="flex items-center justify-between px-3 py-1.5 text-xs">
                          <span className="text-slate-400">Энергосеть</span>
                          {powerGrid.blackoutOblasts.size > 0 ? (
                            <span className="font-mono-tabular font-semibold text-red-400">
                              ⚡ Блэкаут ({powerGrid.blackoutOblasts.size} обл.)
                            </span>
                          ) : (
                            <span
                              className={`font-mono-tabular font-semibold ${
                                powerGrid.playerAvgPowerPct < 88 ? 'text-amber-300' : 'text-sky-300'
                              }`}
                            >
                              ⚡ {powerGrid.playerAvgPowerPct}%
                            </span>
                          )}
                        </div>
                      )}
                      <div className="flex items-center justify-between px-3 py-1.5 text-xs">
                        <span className="text-slate-400">{t.alertsDroneMissile}</span>
                        <span className="font-mono-tabular text-slate-200">
                          <span className="text-yellow-300">{stats.droneAlertRaions}</span>
                          {' / '}
                          <span className="text-red-400">{stats.missileAlertRaions}</span>
                        </span>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="flex-1 flex flex-col min-h-0">
                    {/* Operational Log Category Filter */}
                    <div className="flex items-center justify-between gap-1 px-2.5 py-2 border-b border-slate-800 bg-[#0A111C] shrink-0">
                      <div className="flex items-center gap-1 min-w-0 overflow-x-auto">
                        {(
                          [
                            { id: 'all', label: t.filterAll },
                            { id: 'intercept', label: t.filterIntercepts },
                            { id: 'impact', label: t.filterImpacts },
                            { id: 'miss', label: t.filterMisses },
                            { id: 'launch', label: t.filterLaunches },
                          ] as Array<{ id: JournalFilter; label: string }>
                        ).map((f) => (
                          <button
                            key={f.id}
                            type="button"
                            onClick={() => {
                              soundFx.playUiClick('tab');
                              setJournalFilter(f.id);
                            }}
                            className={`px-2 py-1 text-[10.5px] font-medium rounded-xs whitespace-nowrap cursor-pointer transition-colors ${
                              journalFilter === f.id
                                ? 'bg-sky-500/20 text-sky-200 border border-sky-500/45'
                                : 'text-slate-400 hover:text-slate-200 border border-transparent'
                            }`}
                          >
                            {f.label}
                          </button>
                        ))}
                      </div>

                      {eventLog.length > 0 && (
                        <button
                          type="button"
                          onClick={() => setEventLog([])}
                          className="rounded-xs border border-slate-800 bg-[#0E1726] hover:border-slate-700 px-2 py-1 text-[10.5px] font-medium text-slate-300 whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          {t.clearBtn}
                        </button>
                      )}
                    </div>

                    <div className="tac-scroll flex-1 overflow-y-auto">
                      {visibleJournalEntries.length === 0 ? (
                        <p className="p-4 text-xs text-slate-500 leading-relaxed">
                          {t.journalEmpty}
                        </p>
                      ) : (
                        <div className="divide-y divide-slate-800/80">
                          {visibleJournalEntries.map((ev) => {
                            const spec = getMunitionLocalized(ev.munitionId, lang);
                            const timeStr = formatSimTimeShort(ev.simTimeMinutes);

                            const meta =
                              ev.kind === 'intercept'
                                ? {
                                    tag: t.tagIntercept,
                                    tagClass: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35',
                                  }
                                : ev.kind === 'miss'
                                  ? {
                                      tag: t.tagMiss,
                                      tagClass: 'bg-amber-500/15 text-amber-300 border-amber-500/35',
                                    }
                                  : ev.kind === 'impact'
                                    ? {
                                        tag: t.tagImpact,
                                        tagClass: 'bg-rose-500/15 text-rose-300 border-rose-500/35',
                                      }
                                    : {
                                        tag: t.tagLaunch,
                                        tagClass: 'bg-sky-500/15 text-sky-300 border-sky-500/35',
                                      };

                            return (
                              <div
                                key={ev.id}
                                className="flex items-start gap-2.5 px-3 py-2.5 hover:bg-[#0D1522]"
                              >
                                <span className="font-mono-tabular text-[11px] font-semibold text-slate-400 pt-0.5 shrink-0">
                                  {timeStr}
                                </span>
                                <div className="min-w-0 flex-1">
                                  <div className="flex items-center gap-1.5">
                                    <span
                                      className={`inline-block rounded-xs border px-1.5 py-0.25 text-[9.5px] font-mono-tabular font-bold tracking-wide shrink-0 ${meta.tagClass}`}
                                    >
                                      {meta.tag}
                                    </span>
                                    <span className="text-xs font-semibold text-slate-100 truncate">
                                      {spec.shortName}
                                    </span>
                                  </div>
                                  <div className="mt-1 text-[11px] text-slate-400 leading-snug break-words">
                                    {ev.detail}
                                  </div>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            );
          })()}

          {/* Right-Side Smartphone + Telegram Messenger App */}
          <div
            aria-hidden={!telegramOpen}
            className={`telegram-phone-drawer ${
              telegramOpen ? 'is-open' : ''
            } absolute top-13 right-3 w-[328px] h-[530px] max-h-[calc(100%-8.5rem)] max-w-[calc(100vw-1.5rem)] z-30 flex flex-col rounded-[22px] border-[3px] border-emerald-300/25 bg-[#0B1018] shadow-[0_24px_64px_rgba(0,0,0,0.72)] overflow-hidden`}
          >
              <SubmenuChristmasTrim />
              {/* Smartphone Top Notch / Status Bar */}
              <div className="flex items-center justify-between bg-[#0E1621] px-4 py-1.5 text-[10px] font-mono-tabular text-slate-200 shrink-0 border-b border-slate-800/80">
                <span className="font-semibold text-white">
                  <LiveSimClock mode="time" lang={lang} fallbackMinutes={simTimeMinutes} />
                </span>
                <div className="h-2.5 w-14 rounded-sm bg-[#090D12] border border-white/10" />
                <div className="flex items-center gap-1.5 text-slate-300">
                  <span>5G</span>
                  <Wifi className="h-3 w-3" />
                  <BatteryFull className="h-3.5 w-3.5 text-emerald-400" />
                  <button
                    type="button"
                    onClick={() => {
                      soundFx.playUiClick('back');
                      setTelegramOpen(false);
                    }}
                    aria-label={t.cancelBtn}
                    className="ml-1 flex h-5 w-5 items-center justify-center rounded border border-slate-700 bg-[#17212B] hover:border-slate-500 text-slate-300 cursor-pointer"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </div>
              </div>

              {phoneScreen === 'home' ? (
                /* Smartphone Home Screen with Telegram App Icon */
                <div
                  className="flex flex-1 min-h-0 flex-col justify-between p-5"
                  style={{
                    backgroundImage:
                      'linear-gradient(160deg, #0E1B2E 0%, #09111D 55%, #060B12 100%)',
                  }}
                >
                  <div className="mt-3 text-center">
                    <div className="font-display text-4xl font-bold tracking-tight text-white">
                      <LiveSimClock mode="time" lang={lang} fallbackMinutes={simTimeMinutes} />
                    </div>
                    <div className="mt-1 text-[11px] font-mono-tabular text-sky-300/90">
                      <LiveSimClock mode="date" lang={lang} fallbackMinutes={simTimeMinutes} />
                    </div>
                    <div className="mt-0.5 text-xs text-slate-400">
                      {stats.missileAlertRaions > 0
                        ? t.tgMissileThreat(stats.missileAlertRaions)
                        : stats.droneAlertRaions > 0
                          ? t.tgDroneThreat(stats.droneAlertRaions)
                          : t.tgHomeTitle}
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-4 my-auto py-4">
                    <button
                      type="button"
                      onClick={() => {
                        soundFx.playUiClick('tap');
                        setPhoneScreen('telegram');
                      }}
                      className="flex flex-col items-center gap-1.5 group cursor-pointer"
                    >
                      <div className="relative flex h-14 w-14 items-center justify-center rounded-2xl bg-[#24A1DE] group-hover:bg-[#2AABEE] transition-colors">
                        <svg viewBox="0 0 24 24" className="h-8 w-8 text-white fill-current">
                          <path d="M9.78 18.65l.28-4.23 7.68-6.92c.34-.31-.07-.46-.52-.19L7.74 13.3 3.64 12c-.88-.25-.89-.86.2-1.3l15.97-6.16c.73-.33 1.43.18 1.15 1.3l-2.72 12.81c-.19.91-.74 1.13-1.5.71L12.6 16.3l-1.99 1.93c-.23.23-.42.42-.83.42z" />
                        </svg>
                        {totalTelegramUnread > 0 && (
                          <span className="absolute -top-1.5 -right-1.5 flex h-5 min-w-5 items-center justify-center rounded-md bg-rose-500 px-1 font-mono-tabular text-[10px] font-bold text-white">
                            {totalTelegramUnread > 99 ? '99+' : totalTelegramUnread}
                          </span>
                        )}
                      </div>
                      <span className="text-[11px] font-medium text-slate-100">Telegram</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        soundFx.playUiClick('tab');
                        setTelegramOpen(false);
                        setEventDrawerOpen(true);
                      }}
                      className="flex flex-col items-center gap-1.5 group cursor-pointer"
                    >
                      <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-slate-700 bg-[#17212B] group-hover:border-slate-500 text-sky-400 transition-colors">
                        <Radar className="h-7 w-7" />
                      </div>
                      <span className="text-[11px] font-medium text-slate-200">{t.tgPvoSummaryBtn}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        soundFx.playUiClick('tap');
                        setPhoneScreen('telegram');
                        setSelectedTelegramOblast(null);
                      }}
                      className="flex flex-col items-center gap-1.5 group cursor-pointer"
                    >
                      <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-slate-700 bg-[#17212B] group-hover:border-slate-500 text-amber-400 transition-colors">
                        <BellRing className="h-7 w-7" />
                      </div>
                      <span className="text-[11px] font-medium text-slate-200">{t.tgChannelsBtn}</span>
                    </button>
                  </div>

                  <div className="text-center text-[10px] text-slate-500">
                    {t.tgHomeHint}
                  </div>
                </div>
              ) : selectedTelegramOblast && activeTelegramChannel ? (
                /* Telegram View 2: Selected Oblast Channel Feed */
                <div className="flex flex-1 min-h-0 flex-col bg-[#0E1621]">
                  {/* Telegram Channel Header */}
                  <div className="flex items-center justify-between gap-2 border-b border-[#1E2C3A] bg-[#17212B] px-2.5 py-2 shrink-0">
                    <div className="flex items-center gap-2 min-w-0">
                      <button
                        type="button"
                        onClick={() => {
                          soundFx.playUiClick('back');
                          setSelectedTelegramOblast(null);
                        }}
                        aria-label={t.back}
                        className="flex h-7 w-7 items-center justify-center rounded-full hover:bg-[#232E3C] text-slate-200 shrink-0 cursor-pointer"
                      >
                        <ArrowLeft className="h-4 w-4" />
                      </button>
                      <img
                        src={activeTelegramChannel.avatarUrl}
                        alt={activeTelegramChannel.title}
                        className="h-8 w-8 rounded-full object-cover border border-slate-600/60 shrink-0"
                      />
                      <div className="min-w-0">
                        <div className="flex items-center gap-1 min-w-0">
                          <span className="truncate text-xs font-semibold text-white">
                            {activeTelegramChannel.title}
                          </span>
                          <svg
                            viewBox="0 0 24 24"
                            aria-hidden="true"
                            className="h-3.5 w-3.5 text-[#38A3E8] fill-current shrink-0"
                          >
                            <path d="M12 2l2.4 2.2 3.2-.3 1 3.1 2.9 1.4-1 3.1 1.6 2.8-2.4 2.2.3 3.2-3.1 1-1.4 2.9-3.1-1-2.8 1.6-2.2-2.4-3.2.3-1-3.1-2.9-1.4 1-3.1L2 12l2.4-2.2-.3-3.2 3.1-1 1.4-2.9 3.1 1L12 2zm-1.2 13.2l5.2-5.2-1.4-1.4-3.8 3.8-1.8-1.8-1.4 1.4 3.2 3.2z" />
                          </svg>
                        </div>
                        <div className="truncate text-[10px] text-slate-400">
                          {activeTelegramChannel.subscribersLabel} {t.tgSubscribers} · {activeTelegramChannel.handle}
                        </div>
                      </div>
                    </div>

                    {activeTelegramMessages.length > 0 && (
                      <button
                        type="button"
                        onClick={() =>
                          setTelegramPosts((prev) =>
                            prev.filter((p) => p.oblast !== selectedTelegramOblast),
                          )
                        }
                        className="rounded px-2 py-1 text-[10px] font-medium text-slate-400 hover:text-slate-200 hover:bg-[#232E3C] whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        {t.clearBtn}
                      </button>
                    )}
                  </div>

                  {/* Telegram Channel Feed */}
                  <div
                    className="tac-scroll flex-1 overflow-y-auto p-2.5 space-y-2.5"
                    style={{
                      backgroundColor: '#0E1621',
                      backgroundImage:
                        'radial-gradient(rgba(56, 163, 232, 0.06) 1px, transparent 1px)',
                      backgroundSize: '18px 18px',
                    }}
                  >
                    {activeTelegramMessages.length === 0 ? (
                      <div className="mx-auto mt-6 max-w-[240px] rounded-lg bg-[#182533] px-3.5 py-3 text-center text-[11px] text-slate-300">
                        {t.tgNoMessages}
                      </div>
                    ) : (
                      activeTelegramMessages.map((post) => (
                        <div key={post.id} className="flex items-end gap-1.5">
                          <img
                            src={activeTelegramChannel.avatarUrl}
                            alt=""
                            className="h-6 w-6 rounded-full object-cover shrink-0 mb-0.5"
                          />
                          <div className="flex-1 min-w-0 rounded-xl rounded-bl-xs bg-[#182533] border border-[#223244] px-3 py-2 space-y-1">
                            {/* Sender is ALWAYS the Telegram Channel */}
                            <div className="flex items-center justify-between gap-2">
                              <span className="truncate text-[11px] font-semibold text-[#64B5F6]">
                                {activeTelegramChannel.title}
                              </span>
                            </div>

                            <div className="text-[11.5px] text-slate-100 leading-snug whitespace-pre-line">
                              {post.text}
                            </div>

                            <div className="flex items-center justify-between gap-2 pt-0.5 text-[10px] text-slate-400">
                              {post.eventKind === 'country_summary' ? (
                                post.countrySummary && post.countrySummary.length === 0 ? (
                                  <span className="truncate font-semibold text-emerald-300">
                                    {t.tgAlertOff}
                                  </span>
                                ) : (
                                  <span className="truncate font-semibold text-sky-300">
                                    Сводка по стране · {post.count ?? 0} цел.
                                  </span>
                                )
                              ) : post.groups && post.groups.length > 1 ? (
                                <span className="truncate font-semibold text-amber-300">
                                  По направлениям · {post.count ?? post.groups.reduce((s, g) => s + g.count, 0)} цел.
                                </span>
                              ) : post.eventKind === 'alert_off' ? (
                                <span className="truncate font-semibold text-emerald-300">
                                  {t.tgAlertOff}
                                </span>
                              ) : post.eventKind === 'alert_on' || post.eventKind === 'alert_upgrade' ? (
                                <span
                                  className={`truncate font-semibold ${
                                    post.alertSubtype === 'drone'
                                      ? 'text-amber-300'
                                      : 'text-rose-300'
                                  }`}
                                >
                                  {post.alertSubtype === 'ballistic'
                                    ? t.tgAlertBallistic
                                    : post.alertSubtype === 'aircraft'
                                      ? t.tgAlertAircraft
                                      : post.alertSubtype === 'missile'
                                        ? t.tgAlertMissile
                                        : t.tgAlertDrone}
                                </span>
                              ) : post.eventKind === 'intercepted' ? (
                                <span className="truncate font-semibold text-emerald-300">
                                  {activeTelegramChannel.country === 'RU' ? t.tgShotDownRu : t.tgShotDownUa}:{' '}
                                  {post.nearCity ?? post.raionName ?? post.oblast}
                                </span>
                              ) : post.eventKind === 'dorozvedka' ? (
                                <span className="truncate font-semibold text-sky-300">
                                  {t.tgDorozvedka}: {formatOblastShortLabel(post.oblast)}
                                </span>
                              ) : post.eventKind === 'air_missile_launch' ? (
                                <span className="truncate font-semibold text-rose-300">
                                  {t.tgAirMissileLaunch}: {post.targetCity ?? post.oblast}
                                </span>
                              ) : post.eventKind === 'air_takeoff' ? (
                                <span
                                  className={`truncate font-semibold ${
                                    post.isFerryFlight ? 'text-sky-300' : 'text-amber-300'
                                  }`}
                                >
                                  {post.isFerryFlight
                                    ? `${t.tgAirFerry} → ${post.ferryTargetAirfieldName ?? post.oblast}`
                                    : `${t.tgAirTakeoff}: ${post.airfieldName ?? post.oblast}`}
                                </span>
                              ) : post.eventKind === 'explosion' ? (
                                <span
                                  className={`truncate font-semibold ${
                                    post.firefighterReportStage === 'extinguished'
                                      ? 'text-emerald-300'
                                      : post.firefighterReportStage === 'arrived' ||
                                          post.firefighterReportStage === 'update'
                                        ? 'text-amber-300'
                                        : 'text-orange-300'
                                  }`}
                                >
                                  {post.targetBuildingName
                                    ? post.firefighterReportStage === 'extinguished'
                                      ? `Потушено (${post.targetBuildingName})`
                                      : post.firefighterReportStage === 'arrived' ||
                                          post.firefighterReportStage === 'update'
                                        ? `Спасатели (${post.targetBuildingName})`
                                        : `Прилёт (${post.targetBuildingName})`
                                    : t.tgExplosion}: {post.nearCity ?? post.raionName ?? post.oblast}
                                </span>
                              ) : post.targetCity ? (
                                <span className="truncate font-semibold text-rose-300">
                                  {post.nearCity && post.nearCity !== post.targetCity
                                    ? `${post.nearCity} → ${post.targetCity}`
                                    : `${t.tgOnTarget}: ${post.targetCity}`}
                                </span>
                              ) : post.transitOblast ? (
                                <span className="truncate text-sky-300">
                                  {t.tgTransit} → <strong>{formatOblastShortLabel(post.transitOblast)}</strong>
                                </span>
                              ) : (
                                <span className="truncate text-slate-300">
                                  {t.tgCourse}:{' '}
                                  <strong>
                                    {post.bearingDeg !== undefined
                                      ? computeCompassDirectionRu(post.bearingDeg)
                                      : post.raionName ?? t.tgInOblast}
                                  </strong>
                                </span>
                              )}
                              <span className="flex items-center gap-1 font-mono-tabular text-slate-400 shrink-0">
                                <Eye className="h-3 w-3" />
                                <span>{post.viewsLabel}</span>
                                <span className="ml-0.5 text-slate-300">
                                  {formatSimTimeShort(post.simTimeMinutes)}
                                </span>
                              </span>
                            </div>
                          </div>
                        </div>
                      ))
                    )}
                    <div ref={telegramChatEndRef} />
                  </div>

                  {/* Authentic Telegram Channel Muted Bottom Bar */}
                  <div className="flex items-center justify-center border-t border-[#1E2C3A] bg-[#17212B] py-2 text-[11px] font-medium text-[#64B5F6] shrink-0">
                    {t.tgMonitoringFooter}
                  </div>
                </div>
              ) : (
                /* Telegram View 1: Chats & Channels Directory */
                <div className="flex flex-1 min-h-0 flex-col bg-[#17212B]">
                  <div className="border-b border-[#1E2C3A] bg-[#17212B] px-3 py-2.5 space-y-2 shrink-0">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <div className="flex h-6 w-6 items-center justify-center rounded-full bg-[#24A1DE] shrink-0">
                          <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 text-white fill-current">
                            <path d="M9.78 18.65l.28-4.23 7.68-6.92c.34-.31-.07-.46-.52-.19L7.74 13.3 3.64 12c-.88-.25-.89-.86.2-1.3l15.97-6.16c.73-.33 1.43.18 1.15 1.3l-2.72 12.81c-.19.91-.74 1.13-1.5.71L12.6 16.3l-1.99 1.93c-.23.23-.42.42-.83.42z" />
                          </svg>
                        </div>
                        <span className="text-sm font-bold text-white">Telegram</span>
                      </div>

                      {totalTelegramUnread > 0 && (
                        <button
                          type="button"
                          onClick={() => setTelegramUnreadByOblast({})}
                          className="rounded px-2 py-1 text-[10px] font-medium text-[#64B5F6] hover:bg-[#232E3C] whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          {t.tgReadAll}
                        </button>
                      )}
                    </div>

                    <div className="grid grid-cols-2 rounded-lg bg-[#0E1621] p-0.5 border border-[#242F3D]">
                      <button
                        type="button"
                        onClick={() => {
                          soundFx.playUiClick('tab');
                          setTelegramCountryFilter('UA');
                        }}
                        className={`flex items-center justify-center gap-1.5 rounded-md py-1 text-[11px] font-semibold transition-colors cursor-pointer ${
                          telegramCountryFilter === 'UA'
                            ? 'bg-[#24A1DE] text-slate-950'
                            : 'text-slate-300 hover:text-white'
                        }`}
                      >
                        <span>{t.tgUkraine}</span>
                        {telegramUnreadUa > 0 && (
                          <span
                            className={`rounded px-1 font-mono-tabular text-[9.5px] font-bold ${
                              telegramCountryFilter === 'UA'
                                ? 'bg-slate-950/25 text-slate-950'
                                : 'bg-[#2AABEE] text-slate-950'
                            }`}
                          >
                            {telegramUnreadUa}
                          </span>
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          soundFx.playUiClick('tab');
                          setTelegramCountryFilter('RU');
                        }}
                        className={`flex items-center justify-center gap-1.5 rounded-md py-1 text-[11px] font-semibold transition-colors cursor-pointer ${
                          telegramCountryFilter === 'RU'
                            ? 'bg-[#24A1DE] text-slate-950'
                            : 'text-slate-300 hover:text-white'
                        }`}
                      >
                        <span>{t.tgRussia}</span>
                        {telegramUnreadRu > 0 && (
                          <span
                            className={`rounded px-1 font-mono-tabular text-[9.5px] font-bold ${
                              telegramCountryFilter === 'RU'
                                ? 'bg-slate-950/25 text-slate-950'
                                : 'bg-[#2AABEE] text-slate-950'
                            }`}
                          >
                            {telegramUnreadRu}
                          </span>
                        )}
                      </button>
                    </div>

                    <div className="relative">
                      <Search className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
                      <input
                        type="text"
                        value={telegramSearch}
                        onChange={(e) => setTelegramSearch(e.target.value)}
                        placeholder={
                          telegramCountryFilter === 'RU'
                            ? t.tgSearchRu
                            : t.tgSearchUa
                        }
                        className="w-full rounded-lg bg-[#242F3D] pl-8 pr-2.5 py-1.5 text-[11px] text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-[#24A1DE]"
                      />
                    </div>
                  </div>

                  <div className="tac-scroll flex-1 overflow-y-auto divide-y divide-[#1E2C3A]/80">
                    {filteredTelegramChannels.map((ch) => {
                      const unread = telegramUnreadByOblast[ch.oblast] ?? 0;
                      const lastPost = findLastTelegramPost(telegramPosts, ch.oblast);
                      return (
                        <button
                          key={ch.oblast}
                          type="button"
                          onClick={() => {
                            soundFx.playUiClick('tap');
                            handleOpenTelegramChannel(ch.oblast);
                          }}
                          className="flex w-full items-center gap-2.5 px-3 py-2 text-left transition-colors hover:bg-[#202B36] cursor-pointer"
                        >
                          <img
                            src={ch.avatarUrl}
                            alt={ch.title}
                            className="h-10 w-10 rounded-full object-cover border border-slate-600/50 shrink-0"
                          />

                          <div className="min-w-0 flex-1">
                            <div className="flex items-center justify-between gap-1.5">
                              <span className="truncate text-xs font-semibold text-white">
                                {ch.title}
                              </span>
                              {lastPost && (
                                <span className="font-mono-tabular text-[10px] text-slate-400 shrink-0">
                                  {formatSimTimeShort(lastPost.simTimeMinutes)}
                                </span>
                              )}
                            </div>
                            <div className="flex items-center justify-between gap-2 mt-0.5">
                              <span
                                className={`truncate text-[11px] ${
                                  lastPost ? 'text-slate-300' : 'text-slate-500'
                                }`}
                              >
                                {lastPost
                                  ? lastPost.text.replace(/\n+/g, ' · ')
                                  : `${ch.isNational ? ch.shortTitle : ch.oblast} · ${t.tgQuiet}`}
                              </span>
                              {unread > 0 && (
                                <span className="flex h-4 min-w-4 items-center justify-center rounded-md bg-[#2AABEE] px-1 font-mono-tabular text-[10px] font-bold text-slate-950 shrink-0">
                                  {unread}
                                </span>
                              )}
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Smartphone Home Indicator Bar */}
              <div className="flex items-center justify-center bg-[#0B1018] py-1.5 border-t border-slate-800/80 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    soundFx.playUiClick('tap');
                    setPhoneScreen((s) => (s === 'home' ? 'telegram' : 'home'));
                  }}
                  title={phoneScreen === 'home' ? 'Telegram' : t.tgHomeTitle}
                  className="h-1 w-20 rounded-full bg-slate-500 hover:bg-slate-300 transition-colors cursor-pointer"
                />
              </div>
          </div>

          {/* Warning Toast */}
          {warning && (
            <div className="pointer-events-none absolute bottom-16 left-1/2 -translate-x-1/2 z-30">
              <div className="rounded border border-red-500/70 bg-red-950/95 px-4 py-2 text-xs font-medium text-red-100 whitespace-nowrap">
                {warning}
              </div>
            </div>
          )}

          {/* Game Over / Victory Modal (AI Mode) */}
          {gameScreen === 'gameover' && (
            <div className="absolute inset-0 z-40 flex items-center justify-center bg-slate-950/75 backdrop-blur-xs p-4">
              <div
                className={`w-full max-w-md rounded-2xl border bg-[#0E1826]/98 shadow-2xl overflow-hidden ${
                  aiOutcome === 'victory' ? 'border-emerald-400/55' : 'border-rose-500/50'
                }`}
              >
                <SubmenuChristmasTrim />
                <div className="flex items-center gap-3 border-b border-white/10 px-5 py-4 bg-[#0B131F]">
                  <div
                    className={`flex h-10 w-10 items-center justify-center rounded-xl border shrink-0 ${
                      aiOutcome === 'victory'
                        ? 'border-emerald-400/45 bg-emerald-500/18 text-emerald-300'
                        : 'border-rose-500/45 bg-rose-500/18 text-rose-300'
                    }`}
                  >
                    {aiOutcome === 'victory' ? (
                      <Shield className="h-5 w-5" />
                    ) : (
                      <ShieldAlert className="h-5 w-5" />
                    )}
                  </div>
                  <div>
                    <div
                      className={`text-[11px] font-semibold uppercase tracking-wider ${
                        aiOutcome === 'victory' ? 'text-emerald-300' : 'text-rose-400'
                      }`}
                    >
                      {aiOutcome === 'victory' ? t.victorySubtitle : t.defeatSubtitle}
                    </div>
                    <h2 className="font-display text-xl font-bold text-white">
                      {aiOutcome === 'victory' ? t.victoryTitle : t.defeatTitle}
                    </h2>
                  </div>
                </div>

                <div className="p-5 space-y-4">
                  <div className="grid grid-cols-2 border border-white/12 rounded-xl overflow-hidden bg-[#0A1320] divide-x divide-y divide-white/10 text-center">
                    <div className="p-3">
                      <div className="text-[11px] text-slate-400">{t.wavesRepelled}</div>
                      <div className="mt-0.5 font-mono-tabular text-lg font-bold text-sky-300">
                        {aiWaveNumber}
                      </div>
                    </div>
                    <div className="p-3">
                      <div className="text-[11px] text-slate-400">{t.shotDownPvo}</div>
                      <div className="mt-0.5 font-mono-tabular text-lg font-bold text-emerald-300">
                        {stats.intercepts}
                      </div>
                    </div>
                    <div className="p-3">
                      <div className="text-[11px] text-slate-400">{t.pvoAccuracy}</div>
                      <div className="mt-0.5 font-mono-tabular text-lg font-bold text-slate-100">
                        {interceptAccuracyPct}%
                      </div>
                    </div>
                    <div className="p-3">
                      <div className="text-[11px] text-slate-400">{t.simTimeLabel}</div>
                      <div className="mt-0.5 font-mono-tabular text-sm font-bold text-amber-300">
                        {formatSimClock(simTimeMinutesRef.current, lang)}
                      </div>
                    </div>
                  </div>

                  <div className="text-center text-[11px] font-mono-tabular text-slate-400">
                    {t.realTimeDefense(Math.floor(aiSurvivedSec), stats.explosions)}
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={() => handleStartGame('ai')}
                      className="flex items-center justify-center gap-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-sm py-2.5 transition-colors cursor-pointer"
                    >
                      <RotateCcw className="h-4 w-4" />
                      <span>{t.playAgainBtn}</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleRequestReturnToMenu}
                      className="flex items-center justify-center gap-2 rounded-xl border border-white/15 bg-[#162233] hover:border-white/30 text-slate-100 font-semibold text-sm py-2.5 transition-colors cursor-pointer"
                    >
                      <span>{t.toMenuBtn}</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}
          {sandboxExitModal}
          {gerberaConfigModal}
          {mapLoadingActive && (
            <TacticalLoadingOverlay
              variant="map"
              mode={mapLoadingMode}
              lang={lang}
              progress={mapLoadingProgress}
              visible={!mapLoadingFadeOut}
            />
          )}
          {bootLoading && (
            <TacticalLoadingOverlay
              variant="boot"
              lang={lang}
              progress={bootProgress}
              visible={!bootFadeOut}
            />
          )}
        </main>
      </div>
    </div>
  );
}
