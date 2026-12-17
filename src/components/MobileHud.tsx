import { memo, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import {
  ArrowLeft,
  ArrowUpCircle,
  BarChart3,
  BellRing,
  Building2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Coins,
  Compass,
  Crosshair,
  Eye,
  Hand,
  Joystick,
  Layers,
  Layers2,
  Map as MapIcon,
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
  Sun,
  Swords,
  Trash2,
  Undo2,
  Volume2,
  VolumeX,
  Wrench,
  X,
} from 'lucide-react';
import { HudWinterGarlandBar, SubmenuChristmasTrim } from './FestiveMenuDecor';
import {
  AirDefenseIcon,
  AirfieldIcon,
  BuildingIcon,
  FlyingMunitionIcon,
  MunitionIcon,
  RussianAircraftIcon,
  ShipIcon,
} from './MunitionIcon';
import type {
  MapStats,
  PendingPlacement,
  PlacedAirDefense,
  PlacedAirfield,
  PlacedBuilding,
  PlacedLauncher,
  RoutePoint,
  SelectedFlightInfo,
  TacticalEventPayload,
} from './TacticalMap';
import { computePowerGridState } from '../utils/powerGrid';
import {
  ALL_AIRCRAFT,
  RUSSIAN_AIRBASE_PRESETS,
  RUSSIAN_AIRCRAFT_BY_ID,
  UKRAINIAN_AIRBASE_PRESETS,
  type RussianAirbasePreset,
} from '../data/airfields';
import {
  AIR_DEFENSE_BY_ID,
  AIR_DEFENSE_SYSTEMS,
  BUILDING_BY_ID,
  BUILDINGS,
  MAX_BUILDING_LEVEL,
  MUNITION_BY_ID,
  MUNITIONS,
  UA_AIRFIELD_AI_COST,
  getBuildingLevelStats,
  getBuildingRepairCost,
  getBuildingUpgradeCost,
  type AirDefenseId,
  type AltitudeMode,
  type BuildingId,
  type MunitionId,
} from '../data/munitions';
import { isPointInOccupiedTerritory } from '../utils/frontline2026';
import { getTerritoryAt, haversineDistanceKm } from '../utils/geoBoundaries';
import {
  APP_LANG_OPTIONS,
  getAircraftLocalized,
  getBuildingLocalized,
  getMunitionLocalized,
  getPvoLocalized,
  getUiText,
  type AppLang,
} from '../utils/i18n';
import { soundFx } from '../utils/soundFx';
import {
  RUSSIA_TELEGRAM_CHANNELS,
  UKRAINE_TELEGRAM_CHANNELS,
  computeCompassDirectionRu,
  formatOblastShortLabel,
  getTelegramChannelByOblast,
  type TelegramPost,
} from '../utils/telegramIntel';
import { LiveSimClock } from './LiveSimClock';
import { SettlementSearchBox } from './SettlementSearchBox';
import type { SettlementSearchResult } from '../utils/settlementSearch';
import type {
  FrontlineCombatEvent,
  FrontlineFaction,
  FrontlineSpeed,
  FrontlineStats,
} from '../utils/frontlineEngine';

export interface MobileTacticalEventEntry extends TacticalEventPayload {
  id: string;
  timestampMs: number;
  simTimeMinutes: number;
}

type MobileSheet = 'none' | 'catalog' | 'telegram' | 'stats';
type MobileCatalogTab = 'strike' | 'pvo' | 'infra' | 'units' | 'settings';

interface MobileHudProps {
  lang: AppLang;
  onChangeLang: (lang: AppLang) => void;
  gameMode: 'sandbox' | 'ai' | 'frontline';
  frontlineFaction?: FrontlineFaction;
  onChangeFrontlineFaction?: (f: FrontlineFaction) => void;
  frontlineSpeed?: FrontlineSpeed;
  onChangeFrontlineSpeed?: (s: FrontlineSpeed) => void;
  frontlinePaused?: boolean;
  onToggleFrontlinePaused?: () => void;
  frontlineMobileTool?: 'draw' | 'pan';
  onChangeFrontlineMobileTool?: (tool: 'draw' | 'pan') => void;
  frontlineGreyWidthKm?: number;
  onChangeFrontlineGreyWidthKm?: (km: number) => void;
  frontlineCaptureDurationSec?: number;
  onChangeFrontlineCaptureDurationSec?: (sec: number) => void;
  onResetFrontline?: () => void;
  onAdvanceFrontlineDay?: () => void;
  frontlineStats?: FrontlineStats;
  frontlineBanner?: FrontlineCombatEvent | null;
  frontlineCanUndo?: boolean;
  frontlineCanRedo?: boolean;
  onFrontlineUndo?: () => void;
  onFrontlineRedo?: () => void;
  gameScreen: 'playing' | 'gameover';
  aiOutcome: 'defeat' | 'victory';
  simTimeMinutes: number;
  formatSimDateShort: (m: number) => string;
  formatSimTimeShort: (m: number) => string;
  formatSimClock: (m: number) => string;
  money: number;
  aiIncomePerSec: number;
  dailyBuildingsUsed: number;
  dailyBuildingsMax: number;
  aiWaveNumber: number;
  aiWaveCountdownSec: number;
  aiSurvivedSec: number;
  timeScale: number;
  onChangeTimeScale: (mult: number) => void;
  muted: boolean;
  onToggleMute: () => void;
  showFrontline: boolean;
  onToggleFrontline: () => void;
  showRaions: boolean;
  onToggleRaions: () => void;
  showLabels: boolean;
  onToggleLabels: () => void;
  nightEnabled: boolean;
  onToggleNight: () => void;
  onReturnToMenu: () => void;
  onSaveSandbox?: () => void;
  onClearAll: () => void;
  onStartAiAgain: () => void;

  stats: MapStats;
  buildingsIntegrityPct: number;
  interceptAccuracyPct: number;

  launchers: PlacedLauncher[];
  playerLaunchers: PlacedLauncher[];
  airfields: PlacedAirfield[];
  playerAirfields: PlacedAirfield[];
  airDefenses: PlacedAirDefense[];
  buildings: PlacedBuilding[];

  pendingPlacement: PendingPlacement | null;
  onOpenGerberaConfig: (kind: 'gerbera' | 'gerbera-2') => void;
  onCancelPending: () => void;
  onSelectStrikeCatalog: (id: MunitionId) => void;
  onSelectPvoCatalog: (id: AirDefenseId) => void;
  onSelectInfraCatalog: (id: BuildingId) => void;
  onStartNavalShipPlacement: () => void;
  onStartManualAirfieldPlacement: () => void;
  onStartManualUaAirfieldPlacement: () => void;
  onDeployPresetAirbase: (preset: RussianAirbasePreset) => void;

  selectedLauncher: PlacedLauncher | null;
  selectedLaunchers: PlacedLauncher[];
  selectedLauncherIds: string[];
  maxSelectedLauncherAmmo: number;
  totalSelectedLauncherAmmo: number;
  anySelectedCanFlyLow: boolean;
  anySelectedCanAiHunt?: boolean;
  isMobileMultiSelect: boolean;
  onToggleMobileMultiSelect: () => void;
  onSelectLaunchers: (ids: string[]) => void;
  onToggleSelectLauncher: (id: string) => void;
  aiEvadePvo: boolean;
  onAiEvadePvoClick: () => void;
  onLaunchAiHunt?: () => void;
  selectedSpec: (typeof MUNITIONS)[number] | null;
  onSelectLauncher: (id: string | null) => void;
  onRemoveLauncher: (id: string) => void;
  onReloadLauncher: (id: string) => void;

  selectedAirfield: PlacedAirfield | null;
  selectedAircraftSpec: (typeof ALL_AIRCRAFT)[number] | null;
  selectedAircraftMissileSpec: (typeof MUNITIONS)[number] | null;
  airfieldLaunchPoint: RoutePoint | null;
  airfieldMissileWaypoints: RoutePoint[];
  onOpenAirfieldModal: () => void;
  onCancelAirfieldSelection: () => void;
  onSelectAirfield: (id: string | null) => void;
  onRemoveAirfield: (id: string) => void;
  onLaunchAirfield: () => void;
  onUndoAirfieldWaypoint: () => void;
  onResetAirfieldPoints: () => void;

  su57DropPoint: RoutePoint | null;
  onResetSu57DropPoint: () => void;
  isPlottingRoute: boolean;
  onSetIsPlottingRoute: (v: boolean) => void;
  routeWaypoints: RoutePoint[];
  onUndoRouteWaypoint: () => void;
  onClearRouteWaypoints: () => void;
  effectiveRouteLaunchCount: number;
  onChangeRouteLaunchCount: (next: number) => void;
  routeRadiusKm: number;
  onChangeRouteRadiusKm: (next: number) => void;
  routeAltitudeMode: AltitudeMode;
  onChangeRouteAltitudeMode: (mode: AltitudeMode) => void;
  onLaunchRoute: () => void;

  selectedFlight: SelectedFlightInfo | null;
  followCamActive: boolean;
  onExitFollowCam: () => void;
  onDetonateFlight: () => void;
  onHandOverFlightToAi?: () => void;
  onDeselectFlight: () => void;
  isPlottingFlightRoute: boolean;
  onSetIsPlottingFlightRoute: (v: boolean) => void;
  flightRouteWaypoints: RoutePoint[];
  onUndoFlightRouteWaypoint: () => void;
  onClearFlightRouteWaypoints: () => void;
  onApplyFlightRoute: () => void;
  onSetFlightAltitude: (id: string, mode: AltitudeMode) => void;
  onMobileSteerChange: (dir: -1 | 0 | 1) => void;
  onMobileThrottleDirChange?: (dir: -1 | 0 | 1) => void;
  onMobileAltDirChange?: (dir: -1 | 0 | 1) => void;
  onFlightControlPulse?: (id: string, deltas: { altDeltaM?: number; spdDeltaKmh?: number }) => void;

  onFocusCoords: (coords: { lat: number; lng: number; zoom?: number }) => void;
  onSelectSettlement?: (item: SettlementSearchResult) => void;
  selectedPvo?: PlacedAirDefense | null;
  onSelectPvo?: (id: string | null) => void;
  onTogglePvoFireDisabled?: (id: string) => void;
  onRemovePvo: (id: string) => void;
  onReloadPvo: (id: string) => void;
  onRepairPvo: (id: string) => void;
  onRemoveBuilding: (id: string) => void;
  onRepairBuilding: (id: string) => void;
  onUpgradeBuilding: (id: string) => void;

  buildingScale: number;
  onChangeBuildingScale: (v: number) => void;
  sirenEnabled: boolean;
  onToggleSiren: () => void;
  sirenVolume: number;
  onChangeSirenVolume: (v: number) => void;
  droneVolume: number;
  onChangeDroneVolume: (v: number) => void;
  missileVolume: number;
  onChangeMissileVolume: (v: number) => void;
  alertHoldoverSec: number;
  onChangeAlertHoldoverSec: (v: number) => void;
  alertRadiusKm: number;
  onChangeAlertRadiusKm: (v: number) => void;

  telegramOpen: boolean;
  onSetTelegramOpen: (open: boolean) => void;
  telegramCountryFilter: 'UA' | 'RU';
  onChangeTelegramCountryFilter: (country: 'UA' | 'RU') => void;
  telegramUnreadUa: number;
  telegramUnreadRu: number;
  selectedTelegramOblast: string | null;
  onSelectTelegramOblast: (oblast: string | null) => void;
  onOpenTelegramChannel: (oblast: string) => void;
  telegramSearch: string;
  onChangeTelegramSearch: (q: string) => void;
  telegramPosts: MobileTacticalEventEntry[] extends never ? never : TelegramPost[];
  telegramUnreadByOblast: Record<string, number>;
  totalTelegramUnread: number;
  onMarkAllTelegramRead: () => void;
  onClearChannelPosts: (oblast: string) => void;

  eventLog: MobileTacticalEventEntry[];
  onClearEventLog: () => void;
  warning: string | null;
}

function findLastPost(posts: TelegramPost[], oblast: string): TelegramPost | undefined {
  for (let i = posts.length - 1; i >= 0; i -= 1) {
    if (posts[i].oblast === oblast) return posts[i];
  }
  return undefined;
}

function formatEtaSec(sec: number, lang: AppLang): string {
  const s = Math.max(0, Math.round(sec));
  const secUnit = lang === 'en' ? 's' : 'с';
  const minUnit = lang === 'uk' ? 'хв' : lang === 'en' ? 'm' : 'м';
  if (s < 60) return `${s} ${secUnit}`;
  const mins = Math.floor(s / 60);
  const remS = s % 60;
  return `${mins}${minUnit} ${remS}${secUnit}`;
}

export const MobileHud = memo(function MobileHud(props: MobileHudProps) {
  const {
    lang,
    onChangeLang,
    gameMode,
    frontlineFaction = 'blue',
    onChangeFrontlineFaction,
    frontlineSpeed = 1,
    onChangeFrontlineSpeed,
    frontlinePaused = false,
    onToggleFrontlinePaused,
    frontlineMobileTool = 'draw',
    onChangeFrontlineMobileTool,
    frontlineGreyWidthKm = 2.0,
    onChangeFrontlineGreyWidthKm,
    frontlineCaptureDurationSec = 4,
    onChangeFrontlineCaptureDurationSec,
    onResetFrontline,
    onAdvanceFrontlineDay,
    frontlineStats,
    frontlineBanner,
    frontlineCanUndo = false,
    frontlineCanRedo = false,
    onFrontlineUndo,
    onFrontlineRedo,
    gameScreen,
    aiOutcome,
    simTimeMinutes,
    formatSimDateShort,
    formatSimTimeShort,
    formatSimClock,
    money,
    aiIncomePerSec,
    dailyBuildingsUsed,
    dailyBuildingsMax,
    aiWaveNumber,
    aiWaveCountdownSec,
    aiSurvivedSec,
    timeScale,
    onChangeTimeScale,
    muted,
    onToggleMute,
    showFrontline,
    onToggleFrontline,
    showRaions,
    onToggleRaions,
    showLabels,
    onToggleLabels,
    nightEnabled,
    onToggleNight,
    onReturnToMenu,
    onSaveSandbox,
    onClearAll,
    onStartAiAgain,
    stats,
    buildingsIntegrityPct,
    interceptAccuracyPct,
    launchers,
    playerLaunchers,
    airfields,
    playerAirfields,
    airDefenses,
    buildings,
    pendingPlacement,
    onOpenGerberaConfig,
    onCancelPending,
    onSelectStrikeCatalog,
    onSelectPvoCatalog,
    onSelectInfraCatalog,
    onStartNavalShipPlacement,
    onStartManualAirfieldPlacement,
    onStartManualUaAirfieldPlacement,
    onDeployPresetAirbase,
    selectedLauncher,
    selectedLaunchers,
    selectedLauncherIds,
    maxSelectedLauncherAmmo,
    totalSelectedLauncherAmmo,
    anySelectedCanFlyLow,
    anySelectedCanAiHunt,
    isMobileMultiSelect,
    onToggleMobileMultiSelect,
    onSelectLaunchers,
    onToggleSelectLauncher,
    aiEvadePvo,
    onAiEvadePvoClick,
    onLaunchAiHunt,
    selectedSpec,
    onSelectLauncher,
    onRemoveLauncher,
    onReloadLauncher,
    selectedAirfield,
    selectedAircraftSpec,
    selectedAircraftMissileSpec,
    airfieldLaunchPoint,
    airfieldMissileWaypoints,
    onOpenAirfieldModal,
    onCancelAirfieldSelection,
    onSelectAirfield,
    onRemoveAirfield,
    onLaunchAirfield,
    onUndoAirfieldWaypoint,
    onResetAirfieldPoints,
    su57DropPoint,
    onResetSu57DropPoint,
    isPlottingRoute,
    onSetIsPlottingRoute,
    routeWaypoints,
    onUndoRouteWaypoint,
    onClearRouteWaypoints,
    effectiveRouteLaunchCount,
    onChangeRouteLaunchCount,
    routeRadiusKm,
    onChangeRouteRadiusKm,
    routeAltitudeMode,
    onChangeRouteAltitudeMode,
    onLaunchRoute,
    selectedFlight,
    followCamActive,
    onExitFollowCam,
    onDetonateFlight,
    onHandOverFlightToAi,
    onDeselectFlight,
    isPlottingFlightRoute,
    onSetIsPlottingFlightRoute,
    flightRouteWaypoints,
    onUndoFlightRouteWaypoint,
    onClearFlightRouteWaypoints,
    onApplyFlightRoute,
    onSetFlightAltitude,
    onMobileSteerChange,
    onMobileThrottleDirChange,
    onMobileAltDirChange,
    onFlightControlPulse,
    onFocusCoords,
    onSelectSettlement,
    selectedPvo,
    onSelectPvo,
    onTogglePvoFireDisabled,
    onRemovePvo,
    onReloadPvo,
    onRepairPvo,
    onRemoveBuilding,
    onRepairBuilding,
    onUpgradeBuilding,
    buildingScale,
    onChangeBuildingScale,
    sirenEnabled,
    onToggleSiren,
    sirenVolume,
    onChangeSirenVolume,
    droneVolume,
    onChangeDroneVolume,
    missileVolume,
    onChangeMissileVolume,
    alertHoldoverSec,
    onChangeAlertHoldoverSec,
    alertRadiusKm,
    onChangeAlertRadiusKm,
    telegramOpen,
    onSetTelegramOpen,
    telegramCountryFilter,
    onChangeTelegramCountryFilter,
    telegramUnreadUa,
    telegramUnreadRu,
    selectedTelegramOblast,
    onSelectTelegramOblast,
    onOpenTelegramChannel,
    telegramSearch,
    onChangeTelegramSearch,
    telegramPosts,
    telegramUnreadByOblast,
    totalTelegramUnread,
    onMarkAllTelegramRead,
    onClearChannelPosts,
    eventLog,
    onClearEventLog,
    warning,
  } = props;

  const [activeSheet, setActiveSheet] = useState<MobileSheet>('none');
  const [catalogTab, setCatalogTab] = useState<MobileCatalogTab>(
    gameMode === 'ai' ? 'infra' : 'strike',
  );
  const [statsTab, setStatsTab] = useState<'stats' | 'log'>('stats');
  const [journalFilter, setJournalFilter] = useState<'all' | 'intercept' | 'impact' | 'miss' | 'launch'>('all');
  const [layersPopoverOpen, setLayersPopoverOpen] = useState<boolean>(false);
  const [airfieldPresetsExpanded, setAirfieldPresetsExpanded] = useState<boolean>(false);
  const [uaAirfieldPresetsExpanded, setUaAirfieldPresetsExpanded] = useState<boolean>(false);
  const [flightJoystickOpen, setFlightJoystickOpen] = useState<boolean>(false);
  const [searchOpen, setSearchOpen] = useState<boolean>(false);
  const chatEndRef = useRef<HTMLDivElement | null>(null);

  const t = getUiText(lang);
  const powerGrid = useMemo(() => computePowerGridState(buildings), [buildings]);

  useEffect(() => {
    if (gameMode !== 'frontline') {
      setCatalogTab(gameMode === 'ai' ? 'infra' : 'strike');
    }
    setJournalFilter('all');
    setActiveSheet('none');
    setSearchOpen(false);
  }, [gameMode]);

  useEffect(() => {
    const isTgOpen = activeSheet === 'telegram';
    if (telegramOpen !== isTgOpen) {
      onSetTelegramOpen(isTgOpen);
    }
  }, [activeSheet, telegramOpen, onSetTelegramOpen]);

  useEffect(() => {
    if (activeSheet === 'telegram' && selectedTelegramOblast) {
      chatEndRef.current?.scrollIntoView({ behavior: 'auto' });
    }
  }, [activeSheet, selectedTelegramOblast, telegramPosts.length]);

  useEffect(() => {
    if (!selectedFlight) {
      onMobileSteerChange(0);
      onMobileThrottleDirChange?.(0);
      onMobileAltDirChange?.(0);
      setFlightJoystickOpen(false);
    }
  }, [selectedFlight, onMobileSteerChange, onMobileThrottleDirChange, onMobileAltDirChange]);

  const lastActiveTimeScaleRef = useRef<number>(1);
  if (timeScale > 0) {
    lastActiveTimeScaleRef.current = timeScale;
  }

  const togglePause = () => {
    soundFx.playUiClick('tab');
    onChangeTimeScale(timeScale <= 0 ? lastActiveTimeScaleRef.current || 1 : 0);
  };

  const cycleTimeScale = () => {
    soundFx.playUiClick('tab');
    const order = [0.5, 1, 2, 4];
    const idx = order.indexOf(timeScale);
    onChangeTimeScale(idx < 0 ? lastActiveTimeScaleRef.current || 1 : order[(idx + 1) % order.length]);
  };

  const openSheet = (sheet: MobileSheet) => {
    soundFx.playUiClick(sheet === 'none' ? 'back' : 'tab');
    setLayersPopoverOpen(false);
    setActiveSheet((prev) => (prev === sheet && sheet !== 'none' ? 'none' : sheet));
  };

  const activeTelegramChannel = selectedTelegramOblast
    ? getTelegramChannelByOblast(selectedTelegramOblast)
    : null;
  const activeTelegramMessages = selectedTelegramOblast
    ? telegramPosts.filter((p) => p.oblast === selectedTelegramOblast)
    : [];
  const activeCountryChannels =
    telegramCountryFilter === 'RU' ? RUSSIA_TELEGRAM_CHANNELS : UKRAINE_TELEGRAM_CHANNELS;
  const filteredChannels = activeCountryChannels.filter((ch) => {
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
    const la = findLastPost(telegramPosts, a.oblast)?.timestampMs ?? 0;
    const lb = findLastPost(telegramPosts, b.oblast)?.timestampMs ?? 0;
    return lb - la;
  });

  const pendingStrikeSpec =
    pendingPlacement?.kind === 'strike'
      ? getMunitionLocalized(pendingPlacement.id, lang)
      : null;
  const pendingPvoSpec =
    pendingPlacement?.kind === 'pvo'
      ? getPvoLocalized(pendingPlacement.id, lang)
      : null;
  const pendingInfraSpec =
    pendingPlacement?.kind === 'infra'
      ? getBuildingLocalized(pendingPlacement.id, lang)
      : null;
  const pendingAirfield = pendingPlacement?.kind === 'airfield';
  const pendingAirfieldUa = pendingPlacement?.kind === 'airfield-ua';
  const pendingShip = pendingPlacement?.kind === 'ship';

  const hasContextualDeck =
    gameMode !== 'frontline' &&
    activeSheet === 'none' &&
    Boolean(
      pendingPlacement ||
        selectedFlight ||
        selectedPvo ||
        (selectedSpec && selectedLauncher) ||
        (selectedAirfield && selectedAircraftSpec && selectedAircraftMissileSpec),
    );

  const totalAlerts = stats.droneAlertRaions + stats.missileAlertRaions;
  const playerBuildings = buildings.filter((b) => !b.isAi);
  const alivePlayerBuildings = playerBuildings.filter((b) => b.hp > 0);
  const aiEnemyBuildings = buildings.filter(
    (b) => Boolean(b.isAi) && (gameMode !== 'ai' || Boolean(b.isRevealed)),
  );
  const aliveAiEnemyBuildings = aiEnemyBuildings.filter((b) => b.hp > 0);
  const playerAirDefenses = airDefenses.filter((p) => !p.isAi);
  const alivePlayerAirDefenses = playerAirDefenses.filter((p) => p.hp > 0);
  const aiEnemyPvo = airDefenses.filter(
    (p) => Boolean(p.isAi) && (gameMode !== 'ai' || (Boolean(p.isRevealed) && !p.decoyPopped)),
  );
  const aliveAiEnemyPvo = aiEnemyPvo.filter((p) => p.hp > 0);
  const aiAirfields = airfields.filter(
    (af) => af.isAi && (gameMode !== 'ai' || Boolean(af.isRevealed)),
  );
  const aiLaunchers = launchers.filter(
    (l) => l.isAi && (gameMode !== 'ai' || Boolean(l.isRevealed)),
  );
  const playerUnitsCount =
    playerAirfields.length +
    playerLaunchers.length +
    alivePlayerAirDefenses.length +
    alivePlayerBuildings.length;
  const damagedPvosCount = playerAirDefenses.filter((p) => p.hp > 0 && p.hp < p.maxHp).length;
  const lowAmmoPvosCount = playerAirDefenses.filter(
    (p) => p.hp > 0 && !AIR_DEFENSE_BY_ID[p.airDefenseId].isRadar && p.ammo === 0,
  ).length;
  const visibleJournalEntries = eventLog.filter((ev) => {
    if (journalFilter === 'all') return true;
    return ev.kind === journalFilter;
  });

  const mt =
    lang === 'en'
      ? {
          layersAndTime: 'Layers & Time',
          tapSeaForShip: 'Tap Black / Azov Sea to deploy «Kalibr» ship',
          tapRuForAirfield: 'Tap RU / occupied zone for VKS airfield',
          tapUaForAirfield: 'Tap controlled Ukraine for UAF airfield',
          tapMapForStrike: 'Tap map to place',
          placeVerb: 'Deploy',
          tapMapSuffix: '— tap map',
          altUltraLowFull: '45 m (off radar)',
          altLowFull: '180 m (radar)',
          altNormal: '1200 m',
          altLow: '180 m',
          altUltraLow: '45 m',
          exitCam: 'Exit camera',
          deselect: 'Deselect',
          courseWord: 'Course',
          pointsCount: 'Points',
          applyBtn: 'Apply',
          camClose: 'Cam ✕',
          pointsBtn: 'Points',
          leftBtn: 'Left',
          detonateBtn: 'Detonate',
          rightBtn: 'Right',
          routeWord: 'Route',
          launchWord: 'Launch',
          tapDropPt: 'Tap drop point',
          pickTarget75: 'Pick target ≤75 km',
          target75: 'Target ≤75 km',
          tapMapTarget: 'Tap target on map',
          resetPt: 'Reset point',
          targetsWord: 'Targets',
          launchPt: 'Launch point',
          aircraftBtn: 'Aircraft',
          catalogTitle: 'Arsenal & Map',
          budgetWord: 'Budget',
          inOrderWord: 'Active',
          deployedWord: 'Deployed',
          aiTechHeader: 'AI Forces (on map)',
          readOnlyTag: 'Visible',
          aiLauncherPrefix: 'AI Launcher',
          aiShipPrefix: 'AI Ship',
        }
      : lang === 'uk'
        ? {
            layersAndTime: 'Шари та час',
            tapSeaForShip: 'Натисніть на Чорне / Азовське море для корабля «Калібр»',
            tapRuForAirfield: 'Натисніть на РФ / окуп. зону для аеродрому ПКС',
            tapUaForAirfield: 'Натисніть на підконтрольну Україну для аеродрому ЗСУ',
            tapMapForStrike: 'Натисніть на мапу для',
            placeVerb: 'Розмістити',
            tapMapSuffix: '— натисніть на мапу',
            altUltraLowFull: '45 м (поза РЛС)',
            altLowFull: '180 м (РЛС)',
            altNormal: '1200 м',
            altLow: '180 м',
            altUltraLow: '45 м',
            exitCam: 'Вийти з камери',
            deselect: 'Зняти вибір',
            courseWord: 'Курс',
            pointsCount: 'Точок',
            applyBtn: 'Застосувати',
            camClose: 'Камера ✕',
            pointsBtn: 'Точки',
            leftBtn: 'Ліво',
            detonateBtn: 'Підрив',
            rightBtn: 'Право',
            routeWord: 'Маршрут',
            launchWord: 'Пуск',
            tapDropPt: 'Натисніть точку скиду',
            pickTarget75: 'Оберіть ціль ≤75 км',
            target75: 'Ціль ≤75 км',
            tapMapTarget: 'Натисніть ціль на мапі',
            resetPt: 'Скинути точку',
            targetsWord: 'Цілі',
            launchPt: 'Точка пуску',
            aircraftBtn: 'Борт',
            catalogTitle: 'Озброєння та мапа',
            budgetWord: 'Бюджет',
            inOrderWord: 'У строю',
            deployedWord: 'Розгорнуто',
            aiTechHeader: 'Техніка ШІ (на мапі)',
            readOnlyTag: 'Видно',
            aiLauncherPrefix: 'ПУ ШІ',
            aiShipPrefix: 'Корабель ШІ',
          }
        : {
            layersAndTime: 'Слои и время',
            tapSeaForShip: 'Нажмите на Чёрное / Азовское море для корабля «Калибр»',
            tapRuForAirfield: 'Нажмите на РФ / оккуп. зону для аэродрома ВКС',
            tapUaForAirfield: 'Нажмите на подконтрольную Украину для аэродрома ВСУ',
            tapMapForStrike: 'Нажмите на карту для',
            placeVerb: 'Установить',
            tapMapSuffix: '— нажмите на карту',
            altUltraLowFull: '45 м (вне РЛС)',
            altLowFull: '180 м (РЛС)',
            altNormal: '1200 м',
            altLow: '180 м',
            altUltraLow: '45 м',
            exitCam: 'Выйти из камеры',
            deselect: 'Снять выбор',
            courseWord: 'Курс',
            pointsCount: 'Точек',
            applyBtn: 'Применить',
            camClose: 'Камера ✕',
            pointsBtn: 'Точки',
            leftBtn: 'Лево',
            detonateBtn: 'Подрыв',
            rightBtn: 'Право',
            routeWord: 'Маршрут',
            launchWord: 'Пуск',
            tapDropPt: 'Нажмите точку сброса',
            pickTarget75: 'Выберите цель ≤75 км',
            target75: 'Цель ≤75 км',
            tapMapTarget: 'Нажмите цель на карте',
            resetPt: 'Сбросить точку',
            targetsWord: 'Цели',
            launchPt: 'Точка пуска',
            aircraftBtn: 'Борт',
            catalogTitle: 'Вооружение и карта',
            budgetWord: 'Бюджет',
            inOrderWord: 'В строю',
            deployedWord: 'Развёрнуто',
            aiTechHeader: 'Техника ИИ (на карте)',
            readOnlyTag: 'Видно',
            aiLauncherPrefix: 'ПУ ИИ',
            aiShipPrefix: 'Корабль ИИ',
          };

  return (
    <>
      {/* 1. Compact Mobile & Tablet Top Bar */}
      <header className="fixed top-0 left-0 right-0 z-30 flex h-11 md:h-12 items-center justify-between gap-1.5 border-b border-emerald-400/20 bg-gradient-to-r from-[#0C1726]/96 via-[#122439]/96 to-[#0D1E26]/96 backdrop-blur-md px-2 md:px-4 pt-[2.5px] shadow-[0_6px_22px_rgba(0,0,0,0.45)] overflow-hidden">
        <HudWinterGarlandBar />
        <div className="flex items-center gap-1.5 md:gap-2.5 min-w-0">
          <button
            type="button"
            onClick={() => {
              soundFx.playUiClick('back');
              onReturnToMenu();
            }}
            aria-label={t.toMenuBtn}
            className="flex h-8.5 md:h-9 min-w-[36px] md:px-2.5 items-center justify-center gap-1 rounded-xl border border-white/15 bg-[#152335] hover:border-amber-400/50 text-slate-100 active:scale-95 transition-all cursor-pointer shrink-0"
          >
            <ArrowLeft className="h-4 w-4" />
            <span className="hidden md:inline text-xs font-semibold">{t.toMenuBtn}</span>
          </button>

          {gameMode === 'ai' ? (
            <div className="flex items-center gap-1.5 md:gap-2.5 min-w-0 font-mono-tabular text-xs md:text-[13px]">
              <span className="flex items-center gap-1 font-bold text-amber-300 whitespace-nowrap">
                <Coins className="h-3.5 w-3.5 shrink-0 text-amber-400" />${Math.floor(money)}
                <span className="text-[10px] font-semibold text-emerald-300">
                  +{aiIncomePerSec}
                </span>
              </span>
              <span className="text-slate-500" aria-hidden="true">
                ·
              </span>
              <span className="text-slate-200 truncate">
                {t.waveAbbr}#{aiWaveNumber} ·{' '}
                <strong className="text-sky-300">
                  {Math.ceil(aiWaveCountdownSec)}
                  {t.secShort}
                </strong>
              </span>
            </div>
          ) : gameMode === 'frontline' ? (
            <div className="flex items-center gap-1.5 md:gap-2 min-w-0 text-[11px] md:text-xs">
              <Swords className="h-3.5 w-3.5 text-sky-300 shrink-0" />
              <span className="font-bold text-slate-100 truncate">
                {t.headerTitleFrontline}
              </span>
            </div>
          ) : (
            <div className="flex items-center gap-1.5 min-w-0 font-mono-tabular text-[11px] md:text-xs">
              <Clock className="h-3.5 w-3.5 text-sky-300 shrink-0" />
              <span className="font-semibold text-slate-100 truncate">
                <LiveSimClock mode="dateTime" lang={lang} fallbackMinutes={simTimeMinutes} />
              </span>
            </div>
          )}
        </div>

        <div className="flex items-center gap-1 md:gap-1.5 shrink-0">
          {gameMode === 'frontline' ? (
            <>
              <button
                type="button"
                onClick={() => {
                  soundFx.playUiClick('tab');
                  onToggleFrontlinePaused?.();
                }}
                aria-label={frontlinePaused ? t.resumeBtn : t.pauseBtn}
                title={frontlinePaused ? t.resumeBtn : t.pauseBtn}
                className={`flex h-8.5 md:h-9 w-8.5 md:w-9 items-center justify-center rounded-xl border active:scale-95 transition-all cursor-pointer ${
                  frontlinePaused
                    ? 'border-amber-300 bg-amber-400 text-slate-950 shadow-[0_0_12px_rgba(251,191,36,0.45)]'
                    : 'border-white/15 bg-[#152335] text-slate-200'
                }`}
              >
                {frontlinePaused ? (
                  <Play className="h-4 w-4 fill-current" />
                ) : (
                  <Pause className="h-4 w-4" />
                )}
              </button>

              <button
                type="button"
                onClick={() => {
                  soundFx.playUiClick('tab');
                  const order: FrontlineSpeed[] = [1, 2, 5];
                  const idx = order.indexOf(frontlineSpeed);
                  const next = order[(idx + 1) % order.length];
                  if (frontlinePaused) {
                    onToggleFrontlinePaused?.();
                  }
                  onChangeFrontlineSpeed?.(next);
                }}
                aria-label={t.frontlineSpeedLabel}
                className={`flex h-8.5 md:h-9 min-w-[38px] md:px-2.5 items-center justify-center rounded-xl border px-1.5 font-mono-tabular text-xs font-bold active:scale-95 transition-all cursor-pointer ${
                  frontlinePaused
                    ? 'border-amber-400/40 bg-amber-500/15 text-amber-200'
                    : 'border-sky-400/35 bg-sky-500/18 text-sky-200'
                }`}
              >
                {frontlinePaused ? t.pausedBadge : `${frontlineSpeed}×`}
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={togglePause}
                aria-label={timeScale <= 0 ? t.resumeBtn : t.pauseBtn}
                title={timeScale <= 0 ? t.resumeBtn : t.pauseBtn}
                className={`flex h-8.5 md:h-9 w-8.5 md:w-9 items-center justify-center rounded-xl border active:scale-95 transition-all cursor-pointer ${
                  timeScale <= 0
                    ? 'border-amber-300 bg-amber-400 text-slate-950 shadow-[0_0_12px_rgba(251,191,36,0.45)]'
                    : 'border-white/15 bg-[#152335] text-slate-200'
                }`}
              >
                {timeScale <= 0 ? (
                  <Play className="h-4 w-4 fill-current" />
                ) : (
                  <Pause className="h-4 w-4" />
                )}
              </button>

              <button
                type="button"
                onClick={cycleTimeScale}
                aria-label={t.tempoWord}
                className={`flex h-8.5 md:h-9 min-w-[38px] md:px-2.5 items-center justify-center rounded-xl border px-1.5 font-mono-tabular text-xs font-bold active:scale-95 transition-all cursor-pointer ${
                  timeScale <= 0
                    ? 'border-amber-400/40 bg-amber-500/15 text-amber-200'
                    : 'border-sky-400/35 bg-sky-500/18 text-sky-200'
                }`}
              >
                {timeScale <= 0 ? t.pausedBadge : `${timeScale}×`}
              </button>
            </>
          )}

          <button
            type="button"
            onClick={() => {
              soundFx.playUiClick('tap');
              setSearchOpen((v) => !v);
            }}
            aria-label={lang === 'uk' ? 'Пошук НП' : lang === 'en' ? 'Find place' : 'Поиск города или села'}
            className={`flex h-8.5 md:h-9 w-8.5 md:w-9 items-center justify-center rounded-xl border active:scale-95 transition-all cursor-pointer ${
              searchOpen
                ? 'border-sky-400/70 bg-sky-500/25 text-sky-100 shadow-[0_0_12px_rgba(56,189,248,0.35)]'
                : 'border-white/15 bg-[#152335] text-sky-300'
            }`}
          >
            <Search className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={() => {
              soundFx.playUiClick('toggle');
              onToggleMute();
            }}
            aria-label={muted ? t.soundBtn : t.mutedBtn}
            className={`flex h-8.5 md:h-9 w-8.5 md:w-9 items-center justify-center rounded-xl border active:scale-95 transition-all cursor-pointer ${
              muted
                ? 'border-rose-400/45 bg-rose-500/20 text-rose-200'
                : 'border-white/15 bg-[#152335] text-slate-200'
            }`}
          >
            {muted ? <VolumeX className="h-4 w-4 text-rose-300" /> : <Volume2 className="h-4 w-4 text-emerald-300" />}
          </button>

          <button
            type="button"
            onClick={() => {
              soundFx.playUiClick('back');
              if (gameMode === 'frontline' && onResetFrontline) {
                onResetFrontline();
              } else {
                onClearAll();
              }
            }}
            aria-label={
              gameMode === 'frontline'
                ? t.frontlineResetBtn
                : gameMode === 'ai'
                  ? t.restartTitle
                  : t.clearTitle
            }
            className="flex h-8.5 md:h-9 w-8.5 md:w-9 items-center justify-center rounded-xl border border-white/15 bg-[#152335] text-slate-200 active:bg-rose-950/60 active:scale-95 transition-all cursor-pointer"
          >
            <RotateCcw className="h-4 w-4" />
          </button>
        </div>
      </header>

      <SettlementSearchBox
        lang={lang}
        variant="mobile"
        mobileOpen={searchOpen}
        onMobileClose={() => setSearchOpen(false)}
        onSelect={(item) => {
          if (onSelectSettlement) {
            onSelectSettlement(item);
          } else {
            onFocusCoords({ lat: item.lat, lng: item.lng, zoom: item.zoom });
          }
        }}
      />

      {/* 1b. Mobile & Tablet Primary Navigation Strip (or Force Balance Bar in Frontline mode) */}
      <nav
        aria-label={gameMode === 'frontline' ? t.headerTitleFrontline : 'Mobile Navigation'}
        className="fixed top-11 md:top-12 left-0 right-0 z-30 h-11 md:h-12 border-b border-emerald-300/20 bg-[#0A1422]/96 backdrop-blur-md shadow-[0_8px_22px_rgba(0,0,0,0.42)]"
      >
        {gameMode === 'frontline' ? (
          <div className="flex h-full items-center justify-between gap-3 px-3 md:mx-auto md:max-w-2xl">
            <div className="flex flex-1 flex-col gap-1 min-w-0">
              <div className="flex items-center justify-between gap-2 font-mono-tabular text-[10.5px] md:text-[11px] font-bold">
                <span className="text-emerald-300 truncate">
                  {t.frontlineBlueLabel} {(frontlineStats?.bluePct ?? 0).toFixed(1)}%
                </span>
                <span className="text-slate-300 shrink-0">
                  {(frontlineStats?.greyPct ?? 0).toFixed(1)}%
                </span>
                <span className="text-rose-300 truncate text-right">
                  {t.frontlineRedLabel} {(frontlineStats?.redPct ?? 0).toFixed(1)}%
                </span>
              </div>
              <div className="flex h-2 w-full overflow-hidden rounded-full bg-slate-900 border border-white/10">
                <div
                  className="h-full bg-gradient-to-r from-emerald-500 to-sky-400 transition-[width] duration-150"
                  style={{ width: `${frontlineStats?.bluePct ?? 0}%` }}
                />
                <div
                  className="h-full bg-[#7a828e]/85 transition-[width] duration-150"
                  style={{ width: `${frontlineStats?.greyPct ?? 0}%` }}
                />
                <div
                  className="h-full bg-gradient-to-r from-rose-500 to-red-600 transition-[width] duration-150"
                  style={{ width: `${frontlineStats?.redPct ?? 0}%` }}
                />
              </div>
            </div>
            <div className="shrink-0 text-right font-mono-tabular text-[10.5px] md:text-xs text-slate-300 leading-tight">
              <div className="text-[9.5px] text-slate-400 uppercase tracking-wide">
                {t.frontlineCapturedLabel}
              </div>
              <strong
                className={
                  (frontlineStats?.capturedNetKm2 ?? 0) >= 0 ? 'text-emerald-300' : 'text-rose-300'
                }
              >
                {(frontlineStats?.capturedNetKm2 ?? 0) >= 0 ? '+' : ''}
                {Math.round(frontlineStats?.capturedNetKm2 ?? 0).toLocaleString('ru-RU')} {t.kmShort}²
              </strong>
            </div>
          </div>
        ) : (
        <div className="grid h-full grid-cols-4 md:mx-auto md:max-w-2xl">
          <button
            type="button"
            onClick={() => openSheet('none')}
            className={`relative flex items-center justify-center gap-1 md:gap-1.5 px-1 min-h-[44px] transition-all active:scale-95 cursor-pointer ${
              activeSheet === 'none'
                ? 'text-sky-200 bg-sky-500/14'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            {activeSheet === 'none' && (
              <span className="absolute bottom-0 inset-x-2.5 h-0.5 rounded-t bg-sky-400" />
            )}
            <MapIcon className="h-3.5 w-3.5 md:h-4 md:w-4 shrink-0" />
            <span className="text-[10.5px] sm:text-[11px] md:text-xs font-semibold truncate">
              {t.mobileMapTab}
            </span>
            {totalAlerts > 0 && (
              <span className="font-mono-tabular text-[9.5px] font-bold text-amber-300 shrink-0">
                {totalAlerts}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => openSheet('catalog')}
            className={`relative flex items-center justify-center gap-1 md:gap-1.5 px-1 min-h-[44px] transition-all active:scale-95 cursor-pointer ${
              activeSheet === 'catalog'
                ? 'text-amber-200 bg-amber-500/14'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            {activeSheet === 'catalog' && (
              <span className="absolute bottom-0 inset-x-2.5 h-0.5 rounded-t bg-amber-400" />
            )}
            <SlidersHorizontal className="h-3.5 w-3.5 md:h-4 md:w-4 shrink-0" />
            <span className="text-[10.5px] sm:text-[11px] md:text-xs font-semibold truncate">
              {t.mobileTechTab}
            </span>
          </button>

          <button
            type="button"
            onClick={() => openSheet('telegram')}
            className={`relative flex items-center justify-center gap-1 md:gap-1.5 px-1 min-h-[44px] transition-all active:scale-95 cursor-pointer ${
              activeSheet === 'telegram'
                ? 'text-[#7DD3FC] bg-[#2AABEE]/16'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            {activeSheet === 'telegram' && (
              <span className="absolute bottom-0 inset-x-2.5 h-0.5 rounded-t bg-[#2AABEE]" />
            )}
            <BellRing className="h-3.5 w-3.5 md:h-4 md:w-4 shrink-0" />
            <span className="text-[10.5px] sm:text-[11px] md:text-xs font-semibold truncate">
              {t.mobileTelegramTab}
            </span>
            {totalTelegramUnread > 0 && (
              <span className="flex h-4 min-w-4 items-center justify-center rounded-md bg-[#2AABEE] px-1 font-mono-tabular text-[9px] font-bold text-slate-950 shrink-0">
                {totalTelegramUnread > 99 ? '99+' : totalTelegramUnread}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => openSheet('stats')}
            className={`relative flex items-center justify-center gap-1 md:gap-1.5 px-1 min-h-[44px] transition-all active:scale-95 cursor-pointer ${
              activeSheet === 'stats'
                ? 'text-emerald-200 bg-emerald-500/14'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            {activeSheet === 'stats' && (
              <span className="absolute bottom-0 inset-x-2.5 h-0.5 rounded-t bg-emerald-400" />
            )}
            <BarChart3 className="h-3.5 w-3.5 md:h-4 md:w-4 shrink-0" />
            <span className="text-[10.5px] sm:text-[11px] md:text-xs font-semibold truncate">
              {t.mobileSummaryTab}
            </span>
          </button>
        </div>
        )}
      </nav>

      {/* 2. Top-Left Map Layers Button & Quick Popover (below 2-row header) */}
      <div className="fixed top-[98px] md:top-[108px] left-2.5 md:left-4 z-25 flex flex-col items-start gap-2">
        <button
          type="button"
          onClick={() => {
            soundFx.playUiClick('toggle');
            setLayersPopoverOpen((v) => !v);
          }}
          aria-label={mt.layersAndTime}
          className={`flex h-11 w-11 items-center justify-center rounded-xl border backdrop-blur-md shadow-lg transition-all active:scale-95 cursor-pointer ${
            layersPopoverOpen
              ? 'border-sky-400 bg-sky-500/30 text-sky-100'
              : 'border-emerald-300/25 bg-[#0C1826]/92 text-slate-100'
          }`}
        >
          <Layers className="h-5 w-5 text-sky-300" />
        </button>

        {layersPopoverOpen && (
          <div className="w-68 rounded-2xl border border-emerald-300/25 bg-[#0D1928]/96 backdrop-blur-md shadow-2xl overflow-hidden">
            <SubmenuChristmasTrim />
            <div className="p-3 space-y-2.5">
              <div className="flex items-center justify-between border-b border-white/10 pb-2">
                <span className="text-xs font-bold text-slate-100">{mt.layersAndTime}</span>
                <span className="font-mono-tabular text-[11px] text-sky-300">
                  <LiveSimClock mode="full" lang={lang} fallbackMinutes={simTimeMinutes} />
                </span>
              </div>

              <div className="grid grid-cols-2 gap-1.5">
                {gameMode !== 'frontline' && (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        soundFx.playUiClick('toggle');
                        onToggleFrontline();
                      }}
                      className={`flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl border px-2 text-[11px] font-semibold cursor-pointer transition-colors ${
                        showFrontline
                          ? 'border-rose-400/65 bg-rose-500/20 text-rose-100'
                          : 'border-white/12 bg-[#142234] text-slate-300'
                      }`}
                    >
                      <Swords className="h-3.5 w-3.5 shrink-0" />
                      <span>{t.frontBtn}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        soundFx.playUiClick('toggle');
                        onToggleRaions();
                      }}
                      className={`flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl border px-2 text-[11px] font-semibold cursor-pointer transition-colors ${
                        showRaions
                          ? 'border-amber-400/65 bg-amber-500/20 text-amber-100'
                          : 'border-white/12 bg-[#142234] text-slate-300'
                      }`}
                    >
                      <MapIcon className="h-3.5 w-3.5 shrink-0" />
                      <span>{t.regionsBtn}</span>
                    </button>
                  </>
                )}
                <button
                  type="button"
                  onClick={() => {
                    soundFx.playUiClick('toggle');
                    onToggleLabels();
                  }}
                  className={`flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl border px-2 text-[11px] font-semibold cursor-pointer transition-colors ${
                    showLabels
                      ? 'border-sky-400/65 bg-sky-500/20 text-sky-100'
                      : 'border-white/12 bg-[#142234] text-slate-300'
                  }`}
                >
                  <Layers className="h-3.5 w-3.5 shrink-0" />
                  <span>{t.labelsBtn}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    soundFx.playUiClick('toggle');
                    onToggleNight();
                  }}
                  className={`flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl border px-2 text-[11px] font-semibold cursor-pointer transition-colors ${
                    nightEnabled
                      ? 'border-indigo-400/65 bg-indigo-500/22 text-indigo-100'
                      : 'border-amber-400/55 bg-amber-500/15 text-amber-100'
                  }`}
                >
                  {nightEnabled ? (
                    <Moon className="h-3.5 w-3.5 shrink-0 text-indigo-300" />
                  ) : (
                    <Sun className="h-3.5 w-3.5 shrink-0 text-amber-300" />
                  )}
                  <span>{t.nightBtn}</span>
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* 2b. Top-Right Quick Action: Touch Multi-Launcher Select */}
      {gameMode !== 'frontline' &&
        activeSheet === 'none' &&
        !selectedFlight &&
        !selectedAirfield &&
        !pendingPlacement &&
        playerLaunchers.length > 0 && (
          <div className="fixed top-[98px] md:top-[108px] right-2.5 md:right-4 z-20 flex flex-col items-end gap-1.5">
            <button
              type="button"
              onClick={onToggleMobileMultiSelect}
              className={`flex h-11 items-center gap-1.5 rounded-xl border backdrop-blur-md px-3 text-xs font-semibold transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                isMobileMultiSelect
                  ? 'border-amber-400 bg-amber-500/28 text-amber-100 shadow-lg'
                  : 'border-emerald-300/25 bg-[#0C1826]/92 text-slate-100 shadow-lg'
              }`}
            >
              <Layers2 className="h-4 w-4 shrink-0 text-amber-300" />
              <span>{t.mobileMultiSelectBtn}</span>
              {selectedLauncherIds.length > 1 && (
                <span className="font-mono-tabular font-bold text-amber-300">
                  {selectedLauncherIds.length}
                </span>
              )}
            </button>
            {isMobileMultiSelect && (
              <div className="max-w-[230px] rounded-xl border border-amber-400/40 bg-[#0D1928]/96 backdrop-blur-md px-2.5 py-1.5 text-right text-[11px] text-amber-100 shadow-lg">
                {t.mobileMultiSelectHint}
              </div>
            )}
          </div>
        )}

      {/* 3. Mobile & Tablet Warning Toast */}
      {warning && (
        <div className="pointer-events-none fixed top-[98px] md:top-[108px] left-1/2 -translate-x-1/2 z-40 w-[calc(100%-2rem)] max-w-sm">
          <div className="rounded-xl border border-rose-400/75 bg-rose-950/95 backdrop-blur-md px-3.5 py-2 text-center text-xs font-semibold text-rose-100 shadow-xl">
            {warning}
          </div>
        </div>
      )}

      {/* 4. Mobile & Tablet Contextual Action Deck (safely raised above bottom-right overlay badges) */}
      {hasContextualDeck && (
        <div className="fixed bottom-[64px] left-2.5 right-2.5 z-25 rounded-2xl border border-emerald-300/25 bg-[#0B1624]/96 backdrop-blur-md px-3 py-2.5 shadow-2xl md:left-1/2 md:right-auto md:-translate-x-1/2 md:w-[min(92vw,700px)] md:px-4 md:py-3">
          {pendingPlacement ? (
            <div className="flex items-center justify-between gap-2.5">
              <div className="min-w-0 flex-1 text-xs leading-snug text-slate-200">
                {pendingShip ? (
                  <span className="text-sky-200">{mt.tapSeaForShip}</span>
                ) : pendingAirfield ? (
                  <span className="text-amber-200">{mt.tapRuForAirfield}</span>
                ) : pendingAirfieldUa ? (
                  <span className="text-sky-200">{mt.tapUaForAirfield}</span>
                ) : pendingStrikeSpec ? (
                  <>
                    {mt.tapMapForStrike}{' '}
                    <strong className="text-amber-300">{pendingStrikeSpec.shortName}</strong>
                    {pendingStrikeSpec.noWarhead ? (
                      <span className="ml-1 font-mono-tabular text-amber-200">(Без БЧ)</span>
                    ) : null}
                  </>
                ) : pendingPvoSpec ? (
                  <>
                    {mt.placeVerb}{' '}
                    <strong className="text-emerald-300">{pendingPvoSpec.shortName}</strong> (
                    {pendingPvoSpec.rangeKm} {t.kmShort}) {mt.tapMapSuffix}
                  </>
                ) : pendingInfraSpec ? (
                  <>
                    {mt.placeVerb}{' '}
                    <strong className="text-sky-300">{pendingInfraSpec.shortName}</strong>{' '}
                    {mt.tapMapSuffix}
                  </>
                ) : null}
              </div>
              <button
                type="button"
                onClick={() => {
                  soundFx.playUiClick('back');
                  onCancelPending();
                }}
                className="min-h-[44px] shrink-0 rounded-xl border border-slate-700 bg-[#0E1726] px-4 text-xs font-semibold text-slate-200 active:bg-slate-800 cursor-pointer"
              >
                {t.cancelBtn}
              </button>
            </div>
          ) : selectedFlight ? (
            (() => {
              const fltName = selectedFlight.carrierAircraftId
                ? getAircraftLocalized(selectedFlight.carrierAircraftId, lang).shortName
                : getMunitionLocalized(selectedFlight.munitionId, lang).shortName;
              const fltAccent = selectedFlight.carrierAircraftId
                ? RUSSIAN_AIRCRAFT_BY_ID[selectedFlight.carrierAircraftId].accentColor
                : MUNITION_BY_ID[selectedFlight.munitionId].accentColor;
              const fltSpec = MUNITION_BY_ID[selectedFlight.munitionId];
              const isDetonated = selectedFlight.flightStatus === 'DETONATED';
              const isAiReadOnly = gameMode === 'ai' && Boolean(selectedFlight.isAiStrike);
              const isSteerable =
                !isDetonated &&
                !isAiReadOnly &&
                !selectedFlight.carrierAircraftId &&
                fltSpec.profile !== 'airstrike';
              const isUavControlled = Boolean(selectedFlight.isUavPhysics) && isSteerable;
              const canDetonate = isSteerable && !fltSpec.isRecon;
              const canAdjustAlt = Boolean(
                !isDetonated && !isAiReadOnly && !selectedFlight.carrierAircraftId && fltSpec.canFlyLow,
              );
              const canAiHuntFlight =
                isSteerable &&
                !fltSpec.isRecon &&
                (fltSpec.profile === 'prop-drone' ||
                  fltSpec.profile === 'jet-drone' ||
                  fltSpec.profile === 'cruise');
              const aiHuntBadge = selectedFlight.aiAutonomousHunt
                ? selectedFlight.aiHuntState === 'attack'
                  ? t.aiHuntAttackBadge
                  : selectedFlight.aiHuntState === 'fallback_strike'
                    ? t.aiHuntFallbackBadge
                    : t.aiHuntPatrolBadge
                : null;
              const curAlt: AltitudeMode =
                selectedFlight.altitudeMode ?? (selectedFlight.lowAltitude ? 'low' : 'normal');
              const altTierColor =
                curAlt === 'ultra-low'
                  ? 'text-emerald-300'
                  : curAlt === 'low'
                    ? 'text-cyan-300'
                    : 'text-sky-300';
              const speedDisplay = Math.round(selectedFlight.speedKmh ?? fltSpec.realSpeedKmh);
              const targetSpeedDisplay = Math.round(
                selectedFlight.targetSpeedKmh ?? selectedFlight.speedKmh ?? fltSpec.realSpeedKmh,
              );
              const altDisplay = Math.round(selectedFlight.altitudeMeters ?? 0);
              const targetAltDisplay = Math.round(
                selectedFlight.targetAltitudeMeters ?? selectedFlight.altitudeMeters ?? 0,
              );
              const vSpdRounded = Math.round((selectedFlight.verticalSpeedMps ?? 0) * 10) / 10;
              const vSpdDisplay = `${vSpdRounded >= 0 ? '+' : ''}${vSpdRounded.toFixed(1)}`;
              const flightStatus = selectedFlight.flightStatus ?? 'CRUISE';
              const etaDisplay = formatEtaSec(selectedFlight.etaSec ?? 0, lang);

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
                setFlightJoystickOpen(false);
                onMobileSteerChange(0);
                onMobileThrottleDirChange?.(0);
                onMobileAltDirChange?.(0);
                if (followCamActive) {
                  onExitFollowCam();
                }
                onDeselectFlight();
              };

              if (isPlottingFlightRoute && !isAiReadOnly && !isDetonated) {
                return (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-slate-200 truncate">
                        {mt.courseWord} (<strong style={{ color: fltAccent }}>{fltName}</strong>){' '}
                        {mt.tapMapSuffix}
                      </span>
                      <span className="font-mono-tabular font-bold text-amber-300 shrink-0">
                        {mt.pointsCount}: {flightRouteWaypoints.length}
                      </span>
                    </div>
                    <div className="grid grid-cols-3 gap-2">
                      <button
                        type="button"
                        disabled={flightRouteWaypoints.length === 0}
                        onClick={() => {
                          soundFx.playUiClick('confirm');
                          onApplyFlightRoute();
                        }}
                        className="min-h-[44px] rounded-xl bg-amber-500 disabled:opacity-40 text-xs font-bold text-slate-950 cursor-pointer"
                      >
                        {mt.applyBtn}
                      </button>
                      <button
                        type="button"
                        disabled={flightRouteWaypoints.length === 0}
                        onClick={() => {
                          soundFx.playUiClick('back');
                          onUndoFlightRouteWaypoint();
                        }}
                        className="min-h-[44px] rounded-xl border border-slate-700 bg-[#0E1726] disabled:opacity-40 text-xs font-semibold text-slate-200 cursor-pointer"
                      >
                        {t.back}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          soundFx.playUiClick('back');
                          onSetIsPlottingFlightRoute(false);
                          onClearFlightRouteWaypoints();
                        }}
                        className="min-h-[44px] rounded-xl border border-slate-700 bg-[#0E1726] text-xs font-semibold text-slate-300 cursor-pointer"
                      >
                        {t.cancelBtn}
                      </button>
                    </div>
                  </div>
                );
              }

              const statusLabel =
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

              const lblAlt = lang === 'en' ? 'Alt' : lang === 'uk' ? 'Висота' : 'Высота';
              const lblSpd = lang === 'en' ? 'Speed' : lang === 'uk' ? 'Швидк.' : 'Скор.';
              const lblVSpd = lang === 'en' ? 'Climb' : lang === 'uk' ? 'Верт.' : 'Верт.';
              const spdUnit = lang === 'en' ? 'km/h' : lang === 'uk' ? 'км/год' : 'км/ч';
              const vSpdUnit = lang === 'en' ? 'm/s' : 'м/с';
              const mUnit = t.metersShort;
              const altPlusLbl = lang === 'en' ? 'Alt +' : lang === 'uk' ? 'Висота +' : 'Высота +';
              const altMinusLbl = lang === 'en' ? 'Alt −' : lang === 'uk' ? 'Висота −' : 'Высота −';
              const spdPlusLbl = lang === 'en' ? 'Speed +' : lang === 'uk' ? 'Швидк. +' : 'Скор. +';
              const spdMinusLbl = lang === 'en' ? 'Speed −' : lang === 'uk' ? 'Швидк. −' : 'Скор. −';

              return (
                <div className="space-y-2.5 md:mx-auto md:max-w-xl">
                  {/* Top Header Row: Icon, Name, Distance/ETA, Status, Options & Close */}
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0 flex-1">
                      <div className="flex h-10 w-12 shrink-0 items-center justify-center rounded-xl border border-white/12 bg-[#080E18] p-1">
                        {selectedFlight.carrierAircraftId ? (
                          <RussianAircraftIcon
                            id={selectedFlight.carrierAircraftId}
                            className="h-8 w-10"
                          />
                        ) : (
                          <FlyingMunitionIcon
                            id={selectedFlight.munitionId}
                            className="h-8 w-10"
                          />
                        )}
                      </div>

                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span
                            className="text-xs font-bold truncate leading-tight"
                            style={{ color: fltAccent }}
                          >
                            {fltName}
                          </span>
                          {selectedFlight.isUavPhysics ? (
                            <span
                              className={`rounded-md border px-1.5 py-0.5 text-[10px] font-bold leading-none shrink-0 ${statusBadgeClass}`}
                            >
                              {statusLabel}
                            </span>
                          ) : null}
                          {aiHuntBadge && (
                            <span className="rounded-md bg-emerald-500/20 border border-emerald-400/45 px-1.5 py-0.5 text-[9.5px] font-bold text-emerald-200 whitespace-nowrap leading-none shrink-0">
                              {aiHuntBadge}
                            </span>
                          )}
                        </div>
                        <div className="mt-0.5 flex items-center gap-2 font-mono-tabular text-[11px] text-slate-300 whitespace-nowrap">
                          {!selectedFlight.isUavPhysics && (
                            <>
                              <span className="font-semibold text-slate-100">{speedDisplay} {spdUnit}</span>
                              <span className="text-slate-600">·</span>
                              <span className={`font-semibold ${altTierColor}`}>{altDisplay.toLocaleString('ru-RU')} {mUnit}</span>
                              <span className="text-slate-600">·</span>
                            </>
                          )}
                          <span>~{Math.round(selectedFlight.remainingKm)} {t.kmShort}</span>
                          <span className="text-slate-600">·</span>
                          <span className="text-slate-400">{t.etaShortLabel} {etaDisplay}</span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      {!isDetonated && !isAiReadOnly && (
                        <button
                          type="button"
                          onClick={() => {
                            soundFx.playUiClick('toggle');
                            setFlightJoystickOpen((v) => !v);
                          }}
                          aria-label={t.joystickBtn}
                          aria-pressed={flightJoystickOpen}
                          className={`flex h-11 items-center gap-1.5 rounded-xl border px-3 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                            flightJoystickOpen
                              ? 'border-sky-400 bg-sky-500/25 text-sky-100'
                              : 'border-white/15 bg-[#121B28] text-slate-200 active:bg-slate-800'
                          }`}
                        >
                          <Joystick className="h-4 w-4 text-sky-300 shrink-0" />
                          <span className="hidden min-[380px]:inline">{t.joystickBtn}</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={handleExitTracking}
                        aria-label={t.exitTrackBtn}
                        className="flex h-11 w-11 items-center justify-center rounded-xl border border-white/15 bg-[#121B28] text-slate-300 active:bg-slate-800 cursor-pointer shrink-0"
                      >
                        <X className="h-4.5 w-4.5" />
                      </button>
                    </div>
                  </div>

                  {/* Clean 3-Cell Numeric Telemetry Strip for Flying-Wing UAVs */}
                  {selectedFlight.isUavPhysics && (
                    <div className="space-y-1.5">
                      <div
                        className={`grid grid-cols-3 gap-1.5 rounded-xl border p-1.5 font-mono-tabular ${
                          flightStatus === 'STALL'
                            ? 'border-rose-400/85 bg-[#2A0B12]'
                            : flightStatus === 'DETONATED'
                              ? 'border-red-500/85 bg-[#270A0A]'
                              : 'border-white/10 bg-[#070D16]'
                        }`}
                      >
                        <div className="rounded-lg bg-white/[0.03] px-2 py-1">
                          <div className="text-[9.5px] uppercase tracking-wider text-slate-400">{lblAlt}</div>
                          <div className="mt-0.5 flex items-baseline gap-1 text-xs font-bold leading-none">
                            <span className={altTierColor}>{altDisplay}</span>
                            <span className="text-[10px] font-normal text-slate-500">→ {targetAltDisplay}{mUnit}</span>
                          </div>
                        </div>

                        <div className="rounded-lg bg-white/[0.03] px-2 py-1">
                          <div className="text-[9.5px] uppercase tracking-wider text-slate-400">{lblSpd}</div>
                          <div className="mt-0.5 flex items-baseline gap-1 text-xs font-bold leading-none">
                            <span className={speedDisplay < 115 ? 'text-rose-300' : 'text-slate-100'}>{speedDisplay}</span>
                            <span className="text-[10px] font-normal text-slate-500">→ {targetSpeedDisplay}</span>
                          </div>
                        </div>

                        <div className="rounded-lg bg-white/[0.03] px-2 py-1">
                          <div className="text-[9.5px] uppercase tracking-wider text-slate-400">{lblVSpd}</div>
                          <div
                            className={`mt-0.5 text-xs font-bold leading-none ${
                              vSpdRounded < -6
                                ? 'text-rose-300'
                                : vSpdRounded > 1
                                  ? 'text-emerald-300'
                                  : 'text-slate-100'
                            }`}
                          >
                            {vSpdDisplay} {vSpdUnit}
                          </div>
                        </div>
                      </div>

                      {flightStatus === 'STALL' && (
                        <div className="rounded-lg border border-rose-400/70 bg-rose-500/20 px-2.5 py-1 text-center text-[11px] font-bold text-rose-100">
                          {lang === 'en'
                            ? 'Stall — hold Speed + (>120 km/h)'
                            : lang === 'uk'
                              ? 'Звалювання — утримуйте «Швидк. +» (>120 км/год)'
                              : 'Сваливание — удерживайте «Скор. +» (>120 км/ч)'}
                        </div>
                      )}
                    </div>
                  )}

                  {/* Secondary Options Popover (Altitude Presets, Route Plotting, AI Hunt) */}
                  {!isDetonated && !isAiReadOnly && flightJoystickOpen && (
                    <div className="rounded-xl border border-white/12 bg-[#080D15] p-2.5 space-y-2">
                      {canAdjustAlt && (
                        <div className="grid grid-cols-3 gap-1.5">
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
                              onClick={() => onSetFlightAltitude(selectedFlight.id, opt.id)}
                              className={`min-h-[42px] rounded-xl border font-mono-tabular text-[11px] font-semibold cursor-pointer whitespace-nowrap px-1.5 ${
                                curAlt === opt.id
                                  ? opt.id === 'ultra-low'
                                    ? 'border-emerald-400 bg-emerald-500/25 text-emerald-100'
                                    : opt.id === 'low'
                                      ? 'border-cyan-400 bg-cyan-500/25 text-cyan-100'
                                      : 'border-sky-400 bg-sky-500/25 text-sky-100'
                                  : 'border-slate-800 bg-[#0D1420] text-slate-300'
                              }`}
                            >
                              {opt.label}
                            </button>
                          ))}
                        </div>
                      )}

                      {isSteerable && !isUavControlled && (
                        <div className={`grid gap-2 ${canDetonate ? 'grid-cols-3' : 'grid-cols-2'}`}>
                          <button
                            type="button"
                            onPointerDown={(e) => {
                              e.preventDefault();
                              onMobileSteerChange(-1);
                            }}
                            onPointerUp={() => onMobileSteerChange(0)}
                            onPointerCancel={() => onMobileSteerChange(0)}
                            onPointerLeave={() => onMobileSteerChange(0)}
                            className="min-h-[46px] flex items-center justify-center gap-1 rounded-xl border border-sky-500/60 bg-sky-500/20 active:bg-sky-500/40 text-xs font-bold text-sky-100 touch-none select-none cursor-pointer"
                          >
                            <ChevronLeft className="h-4 w-4" />
                            <span>{mt.leftBtn}</span>
                          </button>

                          {canDetonate && (
                            <button
                              type="button"
                              onClick={() => {
                                soundFx.playUiClick('confirm');
                                onDetonateFlight();
                              }}
                              className="min-h-[46px] flex items-center justify-center rounded-xl border border-rose-500/75 bg-rose-500/25 active:bg-rose-500/45 text-xs font-bold text-rose-100 cursor-pointer"
                            >
                              {mt.detonateBtn}
                            </button>
                          )}

                          <button
                            type="button"
                            onPointerDown={(e) => {
                              e.preventDefault();
                              onMobileSteerChange(1);
                            }}
                            onPointerUp={() => onMobileSteerChange(0)}
                            onPointerCancel={() => onMobileSteerChange(0)}
                            onPointerLeave={() => onMobileSteerChange(0)}
                            className="min-h-[46px] flex items-center justify-center gap-1 rounded-xl border border-sky-500/60 bg-sky-500/20 active:bg-sky-500/40 text-xs font-bold text-sky-100 touch-none select-none cursor-pointer"
                          >
                            <span>{mt.rightBtn}</span>
                            <ChevronRight className="h-4 w-4" />
                          </button>
                        </div>
                      )}

                      <div className={`grid gap-2 ${canAiHuntFlight ? 'grid-cols-2' : 'grid-cols-1'}`}>
                        <button
                          type="button"
                          onClick={() => {
                            soundFx.playUiClick('tap');
                            setFlightJoystickOpen(false);
                            onSetIsPlottingFlightRoute(true);
                            onClearFlightRouteWaypoints();
                          }}
                          className="w-full min-h-[44px] flex items-center justify-center gap-1.5 rounded-xl border border-amber-400/55 bg-amber-500/15 active:bg-amber-500/25 text-xs font-semibold text-amber-200 cursor-pointer"
                        >
                          <Route className="h-4 w-4" />
                          <span>{mt.pointsBtn}</span>
                        </button>
                        {canAiHuntFlight && onHandOverFlightToAi && (
                          <button
                            type="button"
                            onClick={() => {
                              soundFx.playUiClick('confirm');
                              onHandOverFlightToAi();
                            }}
                            className={`w-full min-h-[44px] flex items-center justify-center gap-1.5 rounded-xl border text-xs font-semibold cursor-pointer ${
                              selectedFlight.aiAutonomousHunt
                                ? 'border-emerald-400 bg-emerald-500/25 text-emerald-100'
                                : 'border-emerald-400/55 bg-emerald-500/15 active:bg-emerald-500/25 text-emerald-200'
                            }`}
                          >
                            <Crosshair className="h-4 w-4" />
                            <span>
                              {selectedFlight.aiAutonomousHunt
                                ? t.aiHuntManualBtn
                                : t.handOverToAiBtn}
                            </span>
                          </button>
                        )}
                      </div>
                    </div>
                  )}

                  {/* Ergonomic 3-Zone Thumb Deck: Stacked Alt (+/-) | Steer & Detonate | Stacked Speed (+/-) */}
                  {isUavControlled && (
                    <div className="grid grid-cols-[1fr_1.35fr_1fr] items-stretch gap-2">
                      {/* Left Thumb Column: Altitude + / - */}
                      <div className="flex flex-col gap-1.5">
                        <button
                          type="button"
                          onPointerDown={(e) => {
                            e.preventDefault();
                            onMobileAltDirChange?.(1);
                            onFlightControlPulse?.(selectedFlight.id, { altDeltaM: 20 });
                          }}
                          onPointerUp={() => onMobileAltDirChange?.(0)}
                          onPointerCancel={() => onMobileAltDirChange?.(0)}
                          onPointerLeave={() => onMobileAltDirChange?.(0)}
                          className="min-h-[46px] flex items-center justify-center rounded-xl border border-sky-400/60 bg-sky-500/20 active:bg-sky-500/45 px-2 font-mono-tabular text-xs font-bold text-sky-100 touch-none select-none cursor-pointer whitespace-nowrap"
                        >
                          {altPlusLbl}
                        </button>
                        <button
                          type="button"
                          onPointerDown={(e) => {
                            e.preventDefault();
                            onMobileAltDirChange?.(-1);
                            onFlightControlPulse?.(selectedFlight.id, { altDeltaM: -20 });
                          }}
                          onPointerUp={() => onMobileAltDirChange?.(0)}
                          onPointerCancel={() => onMobileAltDirChange?.(0)}
                          onPointerLeave={() => onMobileAltDirChange?.(0)}
                          className="min-h-[46px] flex items-center justify-center rounded-xl border border-amber-400/60 bg-amber-500/18 active:bg-amber-500/45 px-2 font-mono-tabular text-xs font-bold text-amber-100 touch-none select-none cursor-pointer whitespace-nowrap"
                        >
                          {altMinusLbl}
                        </button>
                      </div>

                      {/* Center Column: Left / Right Turn + Detonate */}
                      <div className="flex flex-col gap-1.5">
                        <div className="grid grid-cols-2 gap-1.5 flex-1">
                          <button
                            type="button"
                            onPointerDown={(e) => {
                              e.preventDefault();
                              onMobileSteerChange(-1);
                            }}
                            onPointerUp={() => onMobileSteerChange(0)}
                            onPointerCancel={() => onMobileSteerChange(0)}
                            onPointerLeave={() => onMobileSteerChange(0)}
                            aria-label={mt.leftBtn}
                            className="min-h-[46px] flex items-center justify-center gap-0.5 rounded-xl border border-white/18 bg-[#121B28] active:bg-sky-500/35 text-xs font-semibold text-sky-200 touch-none select-none cursor-pointer"
                          >
                            <ChevronLeft className="h-4.5 w-4.5 shrink-0" />
                            <span className="hidden sm:inline">{mt.leftBtn}</span>
                          </button>
                          <button
                            type="button"
                            onPointerDown={(e) => {
                              e.preventDefault();
                              onMobileSteerChange(1);
                            }}
                            onPointerUp={() => onMobileSteerChange(0)}
                            onPointerCancel={() => onMobileSteerChange(0)}
                            onPointerLeave={() => onMobileSteerChange(0)}
                            aria-label={mt.rightBtn}
                            className="min-h-[46px] flex items-center justify-center gap-0.5 rounded-xl border border-white/18 bg-[#121B28] active:bg-sky-500/35 text-xs font-semibold text-sky-200 touch-none select-none cursor-pointer"
                          >
                            <span className="hidden sm:inline">{mt.rightBtn}</span>
                            <ChevronRight className="h-4.5 w-4.5 shrink-0" />
                          </button>
                        </div>

                        {canDetonate ? (
                          <button
                            type="button"
                            onClick={() => {
                              soundFx.playUiClick('confirm');
                              onDetonateFlight();
                            }}
                            className="min-h-[46px] w-full flex items-center justify-center rounded-xl border border-rose-500/75 bg-rose-500/24 active:bg-rose-500/45 px-2 text-xs font-bold text-rose-100 touch-none select-none cursor-pointer"
                          >
                            {mt.detonateBtn}
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              soundFx.playUiClick('tap');
                              setFlightJoystickOpen(false);
                              onSetIsPlottingFlightRoute(true);
                              onClearFlightRouteWaypoints();
                            }}
                            className="min-h-[46px] w-full flex items-center justify-center gap-1.5 rounded-xl border border-amber-400/55 bg-amber-500/15 active:bg-amber-500/30 px-2 text-xs font-semibold text-amber-200 touch-none select-none cursor-pointer"
                          >
                            <Route className="h-4 w-4 shrink-0" />
                            <span>{mt.pointsBtn}</span>
                          </button>
                        )}
                      </div>

                      {/* Right Thumb Column: Speed + / - */}
                      <div className="flex flex-col gap-1.5">
                        <button
                          type="button"
                          onPointerDown={(e) => {
                            e.preventDefault();
                            onMobileThrottleDirChange?.(1);
                            onFlightControlPulse?.(selectedFlight.id, { spdDeltaKmh: 6 });
                          }}
                          onPointerUp={() => onMobileThrottleDirChange?.(0)}
                          onPointerCancel={() => onMobileThrottleDirChange?.(0)}
                          onPointerLeave={() => onMobileThrottleDirChange?.(0)}
                          className="min-h-[46px] flex items-center justify-center rounded-xl border border-emerald-400/65 bg-emerald-500/22 active:bg-emerald-500/45 px-2 font-mono-tabular text-xs font-bold text-emerald-100 touch-none select-none cursor-pointer whitespace-nowrap"
                        >
                          {spdPlusLbl}
                        </button>
                        <button
                          type="button"
                          onPointerDown={(e) => {
                            e.preventDefault();
                            onMobileThrottleDirChange?.(-1);
                            onFlightControlPulse?.(selectedFlight.id, { spdDeltaKmh: -6 });
                          }}
                          onPointerUp={() => onMobileThrottleDirChange?.(0)}
                          onPointerCancel={() => onMobileThrottleDirChange?.(0)}
                          onPointerLeave={() => onMobileThrottleDirChange?.(0)}
                          className="min-h-[46px] flex items-center justify-center rounded-xl border border-rose-400/60 bg-rose-500/20 active:bg-rose-500/45 px-2 font-mono-tabular text-xs font-bold text-rose-100 touch-none select-none cursor-pointer whitespace-nowrap"
                        >
                          {spdMinusLbl}
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })()
          ) : selectedPvo ? (
            (() => {
              const pvoSpec = getPvoLocalized(selectedPvo.airDefenseId, lang);
              const hasRadarLink =
                Boolean(pvoSpec.isRadar) ||
                airDefenses.some((r) => {
                  const rSpec = AIR_DEFENSE_BY_ID[r.airDefenseId];
                  if (!rSpec.isRadar || r.hp <= 0) return false;
                  const sameSide =
                    gameMode === 'ai'
                      ? !r.isAi
                      : (rSpec.faction ?? 'UA') === (pvoSpec.faction ?? 'UA');
                  return (
                    sameSide &&
                    haversineDistanceKm(selectedPvo.lat, selectedPvo.lng, r.lat, r.lng) <= rSpec.rangeKm
                  );
                });
              const reloadCost = Math.round(pvoSpec.cost * 0.35);
              const repairCost = Math.round(pvoSpec.cost * 0.25);
              const isFireHold = Boolean(selectedPvo.fireDisabled);
              return (
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      {isFireHold ? (
                        <ShieldAlert className="h-4.5 w-4.5 text-amber-400 shrink-0" />
                      ) : (
                        <Shield
                          className="h-4.5 w-4.5 shrink-0"
                          style={{ color: hasRadarLink ? pvoSpec.accentColor : '#F59E0B' }}
                        />
                      )}
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-slate-100 truncate">
                          {pvoSpec.name}
                        </div>
                        <div className="mt-0.5 flex flex-wrap items-center gap-x-2 font-mono-tabular text-[11px] text-slate-300">
                          <span>{Math.ceil(selectedPvo.hp)}/{selectedPvo.maxHp} HP</span>
                          {!pvoSpec.isRadar && (
                            <span className={selectedPvo.ammo > 0 ? 'text-emerald-300' : 'text-red-400'}>
                              {selectedPvo.ammo}/{selectedPvo.maxAmmo}
                            </span>
                          )}
                          {!pvoSpec.isRadar && (
                            <span className={hasRadarLink ? 'text-cyan-300' : 'text-amber-300'}>
                              {hasRadarLink ? t.pvoRadarOkBadge : t.pvoRadarNoLinkBadge}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onSelectPvo?.(null)}
                      aria-label={t.cancelBtn}
                      className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/15 bg-[#121B28] text-slate-300 active:bg-slate-800 cursor-pointer shrink-0"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {!pvoSpec.isRadar && onTogglePvoFireDisabled && (
                      <button
                        type="button"
                        onClick={() => onTogglePvoFireDisabled(selectedPvo.id)}
                        className={`flex-1 min-h-[42px] flex items-center justify-center gap-1.5 rounded-xl border px-3 text-xs font-semibold cursor-pointer ${
                          isFireHold
                            ? 'border-amber-400/70 bg-amber-500/20 text-amber-100'
                            : 'border-emerald-400/60 bg-emerald-500/18 text-emerald-100'
                        }`}
                      >
                        {isFireHold ? (
                          <ShieldAlert className="h-4 w-4 shrink-0" />
                        ) : (
                          <Shield className="h-4 w-4 shrink-0" />
                        )}
                        <span>{isFireHold ? t.pvoFireHoldBtn : t.pvoFireAllowedBtn}</span>
                      </button>
                    )}

                    {!pvoSpec.isRadar && selectedPvo.ammo < selectedPvo.maxAmmo && (
                      <button
                        type="button"
                        onClick={() => onReloadPvo(selectedPvo.id)}
                        className="flex-1 min-h-[42px] flex items-center justify-center gap-1.5 rounded-xl border border-sky-400/65 bg-sky-500/20 px-3 text-xs font-semibold text-sky-100 cursor-pointer"
                      >
                        <RefreshCw className="h-3.5 w-3.5 shrink-0" />
                        <span>{t.pvoReloadBtn(gameMode === 'ai' ? reloadCost : undefined)}</span>
                      </button>
                    )}

                    {selectedPvo.hp < selectedPvo.maxHp && (
                      <button
                        type="button"
                        onClick={() => onRepairPvo(selectedPvo.id)}
                        className="flex-1 min-h-[42px] flex items-center justify-center gap-1.5 rounded-xl border border-emerald-400/55 bg-emerald-500/18 px-3 text-xs font-semibold text-emerald-100 cursor-pointer"
                      >
                        <Wrench className="h-3.5 w-3.5 shrink-0" />
                        <span>{t.repairBtn} {gameMode === 'ai' ? `$${repairCost}` : ''}</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => onRemovePvo(selectedPvo.id)}
                      aria-label={t.deleteBtn}
                      className="flex h-[42px] w-[42px] items-center justify-center rounded-xl border border-rose-400/45 bg-rose-500/15 text-rose-200 cursor-pointer shrink-0"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              );
            })()
          ) : selectedSpec && selectedLauncher ? (
            (() => {
              const isMulti = selectedLaunchers.length > 1;
              const effectiveMaxAmmo = isMulti ? maxSelectedLauncherAmmo : selectedLauncher.ammo;
              return isPlottingRoute ? (
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="truncate font-medium text-slate-100">
                    {isMulti ? (
                      <strong className="text-amber-300">
                        {t.multiLaunchersLabel(selectedLaunchers.length)}
                      </strong>
                    ) : (
                      <>
                        {mt.routeWord} (<strong style={{ color: selectedSpec.accentColor }}>{selectedSpec.shortName}</strong>)
                      </>
                    )}{' '}
                    ·{' '}
                    <span className="font-mono-tabular text-amber-300">
                      {mt.pointsCount}: {routeWaypoints.length}
                    </span>
                  </span>
                  {effectiveMaxAmmo > 1 && (
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        disabled={effectiveRouteLaunchCount <= 1}
                        onClick={() => onChangeRouteLaunchCount(Math.max(1, effectiveRouteLaunchCount - 1))}
                        aria-label="-"
                        className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/15 bg-[#161F2C] disabled:opacity-35 text-slate-200 cursor-pointer"
                      >
                        <Minus className="h-3.5 w-3.5" />
                      </button>
                      <span className="font-mono-tabular text-xs font-bold text-amber-300 min-w-8 text-center">
                        {effectiveRouteLaunchCount}/{effectiveMaxAmmo}
                      </span>
                      <button
                        type="button"
                        disabled={effectiveRouteLaunchCount >= effectiveMaxAmmo}
                        onClick={() =>
                          onChangeRouteLaunchCount(Math.min(effectiveMaxAmmo, effectiveRouteLaunchCount + 1))
                        }
                        aria-label="+"
                        className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/15 bg-[#161F2C] disabled:opacity-35 text-slate-200 cursor-pointer"
                      >
                        <Plus className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onChangeRouteLaunchCount(effectiveMaxAmmo)}
                        className={`h-8 rounded-lg border px-2 text-[11px] font-semibold cursor-pointer ${
                          effectiveRouteLaunchCount === effectiveMaxAmmo
                            ? 'border-amber-400/70 bg-amber-500/25 text-amber-200'
                            : 'border-white/15 bg-[#161F2C] text-slate-300'
                        }`}
                      >
                        {t.filterAll}
                      </button>
                    </div>
                  )}
                </div>

                {effectiveMaxAmmo > 1 && effectiveRouteLaunchCount > 1 && (() => {
                  const steps = [0, 5, 10, 15, 25, 40, 60, 80, 100, 120];
                  const prevStep = [...steps].reverse().find((s) => s < routeRadiusKm) ?? 0;
                  const nextStep = steps.find((s) => s > routeRadiusKm) ?? steps[steps.length - 1];
                  return (
                    <div className="flex items-center justify-between gap-2 rounded-lg border border-white/10 bg-[#090D12] px-2.5 py-1.5">
                      <span className="text-[11px] font-medium text-slate-300">
                        {lang === 'uk' ? 'Радіус кола цілей' : lang === 'en' ? 'Target circle radius' : 'Круг разброса целей'}
                      </span>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          disabled={routeRadiusKm <= 0}
                          onClick={() => onChangeRouteRadiusKm(prevStep)}
                          aria-label="-"
                          className="flex h-7 w-7 items-center justify-center rounded-md border border-white/15 bg-[#161F2C] disabled:opacity-35 text-slate-200 cursor-pointer"
                        >
                          <Minus className="h-3.5 w-3.5" />
                        </button>
                        <span
                          className={`font-mono-tabular text-xs font-bold min-w-14 text-center ${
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
                          disabled={routeRadiusKm >= steps[steps.length - 1]}
                          onClick={() => onChangeRouteRadiusKm(nextStep)}
                          aria-label="+"
                          className="flex h-7 w-7 items-center justify-center rounded-md border border-white/15 bg-[#161F2C] disabled:opacity-35 text-slate-200 cursor-pointer"
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })()}

                {anySelectedCanFlyLow && (
                  <div className="grid grid-cols-3 gap-1.5">
                    {(
                      [
                        { id: 'normal', label: mt.altNormal },
                        { id: 'low', label: mt.altLow },
                        { id: 'ultra-low', label: mt.altUltraLow },
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => onChangeRouteAltitudeMode(opt.id)}
                        className={`min-h-[38px] rounded-lg border text-[11px] font-semibold cursor-pointer ${
                          routeAltitudeMode === opt.id
                            ? 'border-sky-400 bg-sky-500/20 text-sky-100'
                            : 'border-white/10 bg-[#090D12] text-slate-300'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                )}

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    disabled={routeWaypoints.length === 0 || totalSelectedLauncherAmmo <= 0}
                    onClick={onLaunchRoute}
                    className="min-h-[44px] flex items-center justify-center gap-1 rounded-xl bg-amber-500 disabled:opacity-40 text-xs font-bold text-slate-950 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Play className="h-3.5 w-3.5 shrink-0" />
                    <span>
                      {mt.launchWord} (×{effectiveRouteLaunchCount})
                    </span>
                  </button>
                  <button
                    type="button"
                    disabled={routeWaypoints.length === 0 || totalSelectedLauncherAmmo <= 0}
                    onClick={onAiEvadePvoClick}
                    title={t.aiEvadePvoTitle}
                    className={`min-h-[44px] flex items-center justify-center gap-1.5 rounded-xl border disabled:opacity-40 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
                      aiEvadePvo
                        ? 'border-sky-400 bg-sky-500/25 text-sky-100'
                        : 'border-sky-400/50 bg-[#161F2C] text-sky-300'
                    }`}
                  >
                    <Compass className="h-4 w-4 shrink-0" />
                    <span>{t.aiEvadePvoBtn}</span>
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    disabled={routeWaypoints.length === 0}
                    onClick={onUndoRouteWaypoint}
                    className="min-h-[44px] rounded-xl border border-white/15 bg-[#161F2C] disabled:opacity-40 text-xs font-semibold text-slate-200 cursor-pointer"
                  >
                    {t.back}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onSetIsPlottingRoute(false);
                      onClearRouteWaypoints();
                      onChangeRouteLaunchCount(1);
                      onChangeRouteRadiusKm(0);
                    }}
                    className="min-h-[44px] rounded-xl border border-white/15 bg-[#161F2C] text-xs font-semibold text-slate-300 cursor-pointer"
                  >
                    {t.cancelBtn}
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="truncate font-medium text-slate-100">
                    {isMulti ? (
                      <>
                        <strong className="text-amber-300">
                          {t.multiLaunchersLabel(selectedLaunchers.length)}
                        </strong>{' '}
                        <span className="font-mono-tabular text-slate-300">
                          ({totalSelectedLauncherAmmo})
                        </span>
                        {' · '}
                        {mt.tapMapTarget}
                      </>
                    ) : (
                      <>
                        {selectedLauncher.isNavalShip ? t.shipLabel : t.launcherLabel} ·{' '}
                        <strong style={{ color: selectedSpec.accentColor }}>{selectedSpec.shortName}</strong>{' '}
                        <span className="font-mono-tabular text-slate-300">
                          ({selectedLauncher.ammo}/{selectedLauncher.maxAmmo})
                        </span>
                        {gameMode === 'ai' && selectedSpec.perLaunchCost && selectedSpec.cost ? (
                          <span className="font-mono-tabular text-amber-300"> · ${selectedSpec.cost}/пуск</span>
                        ) : null}
                        {selectedSpec.noWarhead ? (
                          <span className="font-mono-tabular text-amber-200"> · Без БЧ</span>
                        ) : null}
                        {' · '}
                        {selectedSpec.id === 'su57-kab' && !su57DropPoint
                          ? mt.tapDropPt
                          : selectedSpec.id === 'su57-kab' && su57DropPoint
                            ? mt.pickTarget75
                            : selectedSpec.id === 'kab'
                              ? mt.target75
                              : mt.tapMapTarget}
                      </>
                    )}
                  </span>
                </div>

                {effectiveMaxAmmo > 1 && (
                  <div className="flex items-center justify-between gap-2 rounded-lg border border-white/10 bg-[#090D12] px-2.5 py-1.5">
                    <span className="text-[11px] font-medium text-slate-300">
                      {lang === 'uk' ? 'Кількість цілей' : lang === 'en' ? 'Targets count' : 'Количество целей'}
                    </span>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        disabled={effectiveRouteLaunchCount <= 1}
                        onClick={() => onChangeRouteLaunchCount(Math.max(1, effectiveRouteLaunchCount - 1))}
                        aria-label="-"
                        className="flex h-7 w-7 items-center justify-center rounded-md border border-white/15 bg-[#161F2C] disabled:opacity-35 text-slate-200 cursor-pointer"
                      >
                        <Minus className="h-3.5 w-3.5" />
                      </button>
                      <span className="font-mono-tabular text-xs font-bold text-amber-300 min-w-9 text-center">
                        {effectiveRouteLaunchCount}/{effectiveMaxAmmo}
                      </span>
                      <button
                        type="button"
                        disabled={effectiveRouteLaunchCount >= effectiveMaxAmmo}
                        onClick={() =>
                          onChangeRouteLaunchCount(Math.min(effectiveMaxAmmo, effectiveRouteLaunchCount + 1))
                        }
                        aria-label="+"
                        className="flex h-7 w-7 items-center justify-center rounded-md border border-white/15 bg-[#161F2C] disabled:opacity-35 text-slate-200 cursor-pointer"
                      >
                        <Plus className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onChangeRouteLaunchCount(effectiveMaxAmmo)}
                        className={`h-7 rounded-md border px-2 text-[11px] font-semibold cursor-pointer ${
                          effectiveRouteLaunchCount === effectiveMaxAmmo
                            ? 'border-amber-400/70 bg-amber-500/25 text-amber-200'
                            : 'border-white/15 bg-[#161F2C] text-slate-300'
                        }`}
                      >
                        {t.filterAll}
                      </button>
                    </div>
                  </div>
                )}

                {effectiveMaxAmmo > 1 && effectiveRouteLaunchCount > 1 && (() => {
                  const steps = [0, 5, 10, 15, 25, 40, 60, 80, 100, 120];
                  const prevStep = [...steps].reverse().find((s) => s < routeRadiusKm) ?? 0;
                  const nextStep = steps.find((s) => s > routeRadiusKm) ?? steps[steps.length - 1];
                  return (
                    <div className="flex items-center justify-between gap-2 rounded-lg border border-white/10 bg-[#090D12] px-2.5 py-1.5">
                      <span className="text-[11px] font-medium text-slate-300">
                        {lang === 'uk' ? 'Радіус кола цілей' : lang === 'en' ? 'Target circle radius' : 'Круг разброса целей'}
                      </span>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          disabled={routeRadiusKm <= 0}
                          onClick={() => onChangeRouteRadiusKm(prevStep)}
                          aria-label="-"
                          className="flex h-7 w-7 items-center justify-center rounded-md border border-white/15 bg-[#161F2C] disabled:opacity-35 text-slate-200 cursor-pointer"
                        >
                          <Minus className="h-3.5 w-3.5" />
                        </button>
                        <span
                          className={`font-mono-tabular text-xs font-bold min-w-14 text-center ${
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
                          disabled={routeRadiusKm >= steps[steps.length - 1]}
                          onClick={() => onChangeRouteRadiusKm(nextStep)}
                          aria-label="+"
                          className="flex h-7 w-7 items-center justify-center rounded-md border border-white/15 bg-[#161F2C] disabled:opacity-35 text-slate-200 cursor-pointer"
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })()}

                {anySelectedCanFlyLow && totalSelectedLauncherAmmo > 0 && (
                  <div className="grid grid-cols-3 gap-1.5">
                    {(
                      [
                        { id: 'normal', label: mt.altNormal },
                        { id: 'low', label: mt.altLow },
                        { id: 'ultra-low', label: mt.altUltraLow },
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => onChangeRouteAltitudeMode(opt.id)}
                        className={`min-h-[38px] rounded-lg border text-[11px] font-semibold cursor-pointer ${
                          routeAltitudeMode === opt.id
                            ? 'border-sky-400 bg-sky-500/20 text-sky-100'
                            : 'border-white/10 bg-[#090D12] text-slate-300'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-2">
                  {!isMulti && selectedSpec.id === 'su57-kab' && su57DropPoint && (
                    <button
                      type="button"
                      onClick={onResetSu57DropPoint}
                      className="flex-1 min-h-[44px] rounded-xl border border-sky-400/60 bg-sky-500/15 px-3 text-xs font-semibold text-sky-200 whitespace-nowrap cursor-pointer"
                    >
                      {mt.resetPt}
                    </button>
                  )}
                  {totalSelectedLauncherAmmo > 0 && (
                    <button
                      type="button"
                      onClick={onAiEvadePvoClick}
                      title={t.aiEvadePvoTitle}
                      className={`flex-1 min-h-[44px] flex items-center justify-center gap-1.5 rounded-xl border px-3 text-xs font-semibold whitespace-nowrap cursor-pointer ${
                        aiEvadePvo
                          ? 'border-sky-400 bg-sky-500/25 text-sky-100'
                          : 'border-sky-400/50 bg-[#161F2C] text-sky-300'
                      }`}
                    >
                      <Compass className="h-4 w-4 shrink-0" />
                      <span>{aiEvadePvo ? t.aiEvadePvoAutoOn : t.aiEvadePvoBtn}</span>
                    </button>
                  )}
                  {anySelectedCanAiHunt && onLaunchAiHunt && totalSelectedLauncherAmmo > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        soundFx.playUiClick('confirm');
                        onLaunchAiHunt();
                      }}
                      title={t.aiHuntTitle}
                      className="flex-1 min-h-[44px] flex items-center justify-center gap-1.5 rounded-xl border border-emerald-400/65 bg-emerald-500/20 active:bg-emerald-500/35 px-3 text-xs font-bold text-emerald-100 whitespace-nowrap cursor-pointer"
                    >
                      <Crosshair className="h-4 w-4 shrink-0" />
                      <span>
                        {effectiveRouteLaunchCount > 1
                          ? `${t.aiHuntBtn} ×${effectiveRouteLaunchCount}`
                          : t.aiHuntBtn}
                      </span>
                    </button>
                  )}
                  {totalSelectedLauncherAmmo > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        onResetSu57DropPoint();
                        onSetIsPlottingRoute(true);
                        onClearRouteWaypoints();
                      }}
                      className="flex-1 min-h-[44px] flex items-center justify-center gap-1.5 rounded-xl border border-amber-400/60 bg-amber-500/15 px-3 text-xs font-semibold text-amber-200 whitespace-nowrap cursor-pointer"
                    >
                      <Route className="h-4 w-4 shrink-0" />
                      <span>{mt.routeWord}</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      onResetSu57DropPoint();
                      onSelectLaunchers([]);
                    }}
                    className="flex-1 min-h-[44px] rounded-xl border border-white/15 bg-[#161F2C] px-3 text-xs font-semibold text-slate-200 whitespace-nowrap cursor-pointer"
                  >
                    {mt.deselect}
                  </button>
                </div>
              </div>
            );
            })()
          ) : selectedAirfield && selectedAircraftSpec && selectedAircraftMissileSpec ? (
            selectedAircraftSpec.roleType === 'interceptor' ? (
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="truncate font-medium text-slate-100">
                    <strong
                      className={
                        selectedAirfield.faction === 'UA' ? 'text-sky-300' : 'text-amber-300'
                      }
                    >
                      {selectedAirfield.name}
                    </strong>{' '}
                    · {selectedAircraftSpec.shortName}
                  </span>
                  <span
                    className={`rounded border px-1.5 py-0.5 text-[10px] font-semibold shrink-0 ${
                      selectedAircraftSpec.canInterceptMissiles
                        ? 'border-emerald-500/45 bg-emerald-500/15 text-emerald-300'
                        : 'border-cyan-500/40 bg-cyan-500/15 text-cyan-300'
                    }`}
                  >
                    {selectedAircraftSpec.canInterceptMissiles
                      ? t.dronesAndMissilesBadge
                      : t.dronesOnlyBadge}
                  </span>
                </div>
                <div className="text-[11px] text-slate-300 truncate">
                  {selectedAircraftSpec.canInterceptMissiles
                    ? t.interceptorMissileHint
                    : t.interceptorPatrolHint}
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={onOpenAirfieldModal}
                    className="flex-1 min-h-[44px] flex items-center justify-center gap-1 rounded-xl border border-amber-400/60 bg-amber-500/15 text-xs font-semibold text-amber-200 cursor-pointer"
                  >
                    <Plane className="h-3.5 w-3.5" />
                    <span>{mt.aircraftBtn}</span>
                  </button>
                  <button
                    type="button"
                    onClick={onCancelAirfieldSelection}
                    aria-label={mt.deselect}
                    className="flex h-11 w-11 items-center justify-center rounded-xl border border-slate-700 bg-[#0E1726] text-slate-300 cursor-pointer"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="truncate font-medium text-slate-100">
                    <strong
                      className={
                        selectedAirfield.faction === 'UA' ? 'text-sky-300' : 'text-amber-300'
                      }
                    >
                      {selectedAirfield.name}
                    </strong>{' '}
                    · {selectedAircraftSpec.shortName} ({selectedAirfield.salvoCount}×{' '}
                    {selectedAircraftMissileSpec.shortName})
                  </span>
                  <span className="font-mono-tabular text-[11px] text-rose-300 shrink-0">
                    {airfieldLaunchPoint
                      ? `${mt.targetsWord}: ${airfieldMissileWaypoints.length}`
                      : mt.launchPt}
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={onOpenAirfieldModal}
                    className="flex-1 min-h-[44px] flex items-center justify-center gap-1 rounded-xl border border-amber-400/60 bg-amber-500/15 text-xs font-semibold text-amber-200 cursor-pointer"
                  >
                    <Plane className="h-3.5 w-3.5" />
                    <span>{mt.aircraftBtn}</span>
                  </button>
                  {airfieldLaunchPoint && (
                    <>
                      <button
                        type="button"
                        disabled={airfieldMissileWaypoints.length === 0}
                        onClick={onLaunchAirfield}
                        className="flex-1 min-h-[44px] rounded-xl bg-amber-500 disabled:opacity-40 text-xs font-bold text-slate-950 cursor-pointer"
                      >
                        {mt.launchWord}
                      </button>
                      <button
                        type="button"
                        disabled={airfieldMissileWaypoints.length === 0}
                        onClick={onUndoAirfieldWaypoint}
                        aria-label={t.back}
                        className="flex h-11 w-11 items-center justify-center rounded-xl border border-slate-700 bg-[#0E1726] disabled:opacity-40 text-slate-200 cursor-pointer"
                      >
                        <Undo2 className="h-4 w-4" />
                      </button>
                    </>
                  )}
                  <button
                    type="button"
                    onClick={onCancelAirfieldSelection}
                    aria-label={mt.deselect}
                    className="flex h-11 w-11 items-center justify-center rounded-xl border border-slate-700 bg-[#0E1726] text-slate-300 cursor-pointer"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>
            )
          ) : null}
        </div>
      )}

      {/* 5. Slide-Up Bottom & Tablet Framed Sheets (Catalog / Telegram / Stats) */}
      {activeSheet !== 'none' && (
        <div
          onClick={() => openSheet('none')}
          className="fixed inset-x-0 top-[88px] md:top-[96px] bottom-0 z-35 flex flex-col justify-start bg-slate-950/75 backdrop-blur-[2px] md:pt-3 md:px-4 overflow-hidden"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className={`flex max-h-[calc(100dvh-152px)] md:max-h-[calc(100dvh-168px)] min-h-[50vh] w-full flex-col rounded-b-2xl border-b border-emerald-300/25 bg-[#0B1422]/98 overflow-hidden shadow-2xl md:mx-auto md:max-w-3xl md:rounded-2xl md:border md:border-emerald-300/25 ${
              activeSheet === 'telegram' ? 'mobile-telegram-drop-in' : ''
            }`}
          >
            <SubmenuChristmasTrim />

            {activeSheet === 'catalog' && (
              <>
                <div className="flex items-center justify-between gap-2 border-b border-white/10 bg-[#0E1929] px-4 py-2.5 shrink-0">
                  <div className="min-w-0">
                    <h2 className="text-sm font-bold text-slate-100 truncate">
                      {mt.catalogTitle}
                    </h2>
                    <p className="text-[10.5px] font-mono-tabular text-sky-300/85">
                      {gameMode === 'ai'
                        ? `${mt.budgetWord} $${Math.floor(money)} · ${mt.inOrderWord} ${playerUnitsCount} ${t.unitsShort}`
                        : `${mt.deployedWord} ${playerUnitsCount} ${t.unitsShort}`}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    {gameMode === 'sandbox' && onSaveSandbox && (
                      <button
                        type="button"
                        onClick={() => {
                          soundFx.playUiClick('confirm');
                          onSaveSandbox();
                        }}
                        disabled={playerUnitsCount === 0}
                        className={`flex h-10 items-center gap-1.5 rounded-xl border px-3 text-xs font-semibold transition-colors whitespace-nowrap ${
                          playerUnitsCount === 0
                            ? 'border-white/10 bg-[#0A1320] text-slate-600 cursor-not-allowed'
                            : 'border-emerald-400/50 bg-emerald-500/20 text-emerald-100 active:bg-emerald-500/35 cursor-pointer'
                        }`}
                      >
                        <Save className="h-3.5 w-3.5" />
                        <span>{t.saveBtn}</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => openSheet('none')}
                      aria-label={t.cancelBtn}
                      className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/15 bg-[#152335] text-slate-200 cursor-pointer shrink-0"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                {/* Sheet Category Sub-Tabs */}
                <div className="grid grid-cols-5 border-b border-white/10 bg-[#0D1827] divide-x divide-white/10 shrink-0">
                  {(
                    gameMode === 'ai'
                      ? ([
                          {
                            id: 'strike',
                            label: t.tabStrike,
                            activeClass: 'bg-sky-500/20 text-sky-100 border-b-2 border-sky-400',
                          },
                          {
                            id: 'pvo',
                            label: t.tabPvo,
                            activeClass: 'bg-emerald-500/20 text-emerald-100 border-b-2 border-emerald-400',
                          },
                          {
                            id: 'infra',
                            label: t.tabObjects,
                            activeClass: 'bg-cyan-500/20 text-cyan-100 border-b-2 border-cyan-400',
                          },
                          {
                            id: 'units',
                            label: `${t.tabMap} (${playerUnitsCount})`,
                            activeClass: 'bg-violet-500/20 text-violet-100 border-b-2 border-violet-400',
                          },
                          {
                            id: 'settings',
                            label: t.tabAlert,
                            activeClass: 'bg-rose-500/20 text-rose-100 border-b-2 border-rose-400',
                          },
                        ] as const)
                      : ([
                          {
                            id: 'strike',
                            label: t.tabStrike,
                            activeClass: 'bg-amber-500/20 text-amber-100 border-b-2 border-amber-400',
                          },
                          {
                            id: 'pvo',
                            label: t.tabPvo,
                            activeClass: 'bg-emerald-500/20 text-emerald-100 border-b-2 border-emerald-400',
                          },
                          {
                            id: 'infra',
                            label: t.tabInfra,
                            activeClass: 'bg-cyan-500/20 text-cyan-100 border-b-2 border-cyan-400',
                          },
                          {
                            id: 'units',
                            label: `${t.tabMap} (${playerUnitsCount})`,
                            activeClass: 'bg-violet-500/20 text-violet-100 border-b-2 border-violet-400',
                          },
                          {
                            id: 'settings',
                            label: t.tabAlert,
                            activeClass: 'bg-rose-500/20 text-rose-100 border-b-2 border-rose-400',
                          },
                        ] as const)
                  ).map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => {
                        soundFx.playUiClick('tab');
                        setCatalogTab(tab.id);
                      }}
                      className={`min-h-[44px] px-1 text-[11px] md:text-xs font-bold transition-colors whitespace-nowrap truncate cursor-pointer ${
                        catalogTab === tab.id ? tab.activeClass : 'text-slate-400 hover:text-slate-100'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>

                <div className="tac-scroll flex-1 overflow-y-auto p-3.5 md:p-4 space-y-4">
                  {catalogTab === 'strike' && (
                    <>
                      {gameMode === 'sandbox' && (
                        <>
                      {/* RU Carriers: Airfields & Naval Ship */}
                      <div className="space-y-2">
                        <div className="flex items-baseline justify-between">
                          <span className="text-[11px] font-bold uppercase tracking-wider text-amber-300">
                            {t.ruCarriersTitle}
                          </span>
                          <span className="font-mono-tabular text-[10.5px] text-amber-200/80">
                            {t.krKabBadge}
                          </span>
                        </div>

                        <div className="border border-amber-400/25 rounded-xl bg-[#111E2E]/95 divide-y divide-white/10 overflow-hidden shadow-sm">
                          <button
                            type="button"
                            onClick={() => {
                              soundFx.playUiClick('toggle');
                              setAirfieldPresetsExpanded((v) => !v);
                            }}
                            className="w-full min-h-[56px] flex items-center gap-3 px-3 py-2.5 text-left active:bg-[#17263A] cursor-pointer"
                          >
                            <AirfieldIcon className="w-12 h-8 shrink-0" />
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-xs font-semibold text-amber-100 truncate">
                                  {t.ruAirfieldsTitle}
                                </span>
                                <span className="font-mono-tabular text-[11px] font-semibold text-amber-300 whitespace-nowrap shrink-0">
                                  {airfieldPresetsExpanded
                                    ? t.hideWord
                                    : t.basesCount(RUSSIAN_AIRBASE_PRESETS.length)}
                                </span>
                              </div>
                            </div>
                          </button>

                          {airfieldPresetsExpanded && (
                            <div className="bg-white/10 grid grid-cols-1 md:grid-cols-2 gap-px">
                              {RUSSIAN_AIRBASE_PRESETS.map((preset) => {
                                const isPlaced = airfields.some((a) => a.presetId === preset.id);
                                const aircraft = getAircraftLocalized(preset.defaultAircraftId, lang);
                                return (
                                  <button
                                    key={preset.id}
                                    type="button"
                                    onClick={() => {
                                      onDeployPresetAirbase(preset);
                                      setActiveSheet('none');
                                    }}
                                    className={`w-full min-h-[48px] flex items-center justify-between gap-2 px-3 py-2 text-left cursor-pointer ${
                                      isPlaced ? 'bg-amber-500/18' : 'bg-[#0B1422] active:bg-[#132033]'
                                    }`}
                                  >
                                    <div className="min-w-0 flex-1 flex items-center gap-1.5">
                                      <Plane
                                        className="h-3.5 w-3.5 shrink-0"
                                        style={{ color: aircraft.accentColor }}
                                      />
                                      <span className="text-xs font-semibold text-slate-100 truncate">
                                        {preset.name}
                                      </span>
                                      <span className="text-[10.5px] text-slate-400 truncate">
                                        {preset.region}
                                      </span>
                                    </div>
                                    <span
                                      className={`font-mono-tabular text-[11px] font-semibold whitespace-nowrap shrink-0 ${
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
                                onClick={() => {
                                  onStartManualAirfieldPlacement();
                                  setActiveSheet('none');
                                }}
                                className="md:col-span-2 w-full min-h-[44px] bg-[#0B1422] px-3 py-2 text-left text-xs font-semibold text-amber-200 active:bg-[#132033] cursor-pointer"
                              >
                                {t.placeCustomRuAirfield}
                              </button>
                            </div>
                          )}

                          <button
                            type="button"
                            onClick={() => {
                              onStartNavalShipPlacement();
                              setActiveSheet('none');
                            }}
                            className={`w-full min-h-[56px] flex items-center gap-3 px-3 py-2.5 text-left cursor-pointer ${
                              pendingShip ? 'bg-sky-500/20' : 'active:bg-[#17263A]'
                            }`}
                          >
                            <ShipIcon className="w-12 h-8 shrink-0" />
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-xs font-semibold text-sky-100 truncate">
                                  {t.ruNavalShip}
                                </span>
                                <span className="font-mono-tabular text-[11px] font-semibold text-amber-300 whitespace-nowrap shrink-0">
                                  {pendingShip ? t.inSeaWord : `8× ${getMunitionLocalized('kalibr', lang).shortName}`}
                                </span>
                              </div>
                              <div className="mt-0.5 text-[11px] text-slate-400 truncate">
                                {t.ruNavalShipSub}
                              </div>
                            </div>
                          </button>
                        </div>
                      </div>

                      {/* RU Strike */}
                      <div className="space-y-2">
                        <div className="flex items-baseline justify-between">
                          <span className="text-[11px] font-bold uppercase tracking-wider text-rose-300">
                            {t.ruGroundTitle}
                          </span>
                          <span className="font-mono-tabular text-[10.5px] text-rose-200/80">
                            {t.groundLaunchersTag}
                          </span>
                        </div>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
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
                                    setActiveSheet('none');
                                    onOpenGerberaConfig('gerbera');
                                  } else if (isGerbera2Entry) {
                                    soundFx.playUiClick('tap');
                                    setActiveSheet('none');
                                    onOpenGerberaConfig('gerbera-2');
                                  } else {
                                    onSelectStrikeCatalog(item.id);
                                    setActiveSheet('none');
                                  }
                                }}
                                className={`w-full min-h-[58px] flex items-center gap-3 rounded-xl border px-3 py-2.5 text-left transition-colors cursor-pointer ${
                                  isPending
                                    ? 'border-amber-400/70 bg-amber-500/18'
                                    : 'border-white/10 bg-[#101D2E]/95 active:bg-[#17263A]'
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
                                  <div className="mt-0.5 font-mono-tabular text-[11px] text-slate-400 truncate">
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

                      {/* UA Strike + UA Airfields (Sandbox & AI mode) */}
                      <div className="space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[11px] font-bold uppercase tracking-wider text-sky-300">
                            {t.uaSectionTitle}
                          </span>
                          <span className="font-mono-tabular text-[10.5px] text-sky-400 whitespace-nowrap">
                            {t.uaTerritoryTag}
                          </span>
                        </div>

                        <div className="border border-sky-400/25 rounded-xl bg-[#111E2E]/95 divide-y divide-white/10 overflow-hidden shadow-sm">
                          <button
                            type="button"
                            onClick={() => {
                              soundFx.playUiClick('toggle');
                              setUaAirfieldPresetsExpanded((v) => !v);
                            }}
                            className="w-full min-h-[56px] flex items-center gap-3 px-3 py-2.5 text-left active:bg-[#17263A] cursor-pointer"
                          >
                            <AirfieldIcon className="w-12 h-8 shrink-0" />
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-xs font-semibold text-sky-100 truncate">
                                  {t.uaAirfieldsTitle}
                                </span>
                                <span className="font-mono-tabular text-[11px] font-semibold text-sky-300 whitespace-nowrap shrink-0">
                                  {uaAirfieldPresetsExpanded
                                    ? t.hideWord
                                    : gameMode === 'ai'
                                      ? `$${UA_AIRFIELD_AI_COST}`
                                      : t.basesCount(UKRAINIAN_AIRBASE_PRESETS.length)}
                                </span>
                              </div>
                            </div>
                          </button>

                          {uaAirfieldPresetsExpanded && (
                            <div className="bg-white/10 grid grid-cols-1 md:grid-cols-2 gap-px">
                              {UKRAINIAN_AIRBASE_PRESETS.map((preset) => {
                                const isPlaced = airfields.some((a) => a.presetId === preset.id);
                                const aircraft = getAircraftLocalized(preset.defaultAircraftId, lang);
                                const cantAffordAf =
                                  gameMode === 'ai' && !isPlaced && money < UA_AIRFIELD_AI_COST;
                                return (
                                  <button
                                    key={preset.id}
                                    type="button"
                                    onClick={() => {
                                      onDeployPresetAirbase(preset);
                                      if (!cantAffordAf) setActiveSheet('none');
                                    }}
                                    className={`w-full min-h-[48px] flex items-center justify-between gap-2 px-3 py-2 text-left cursor-pointer ${
                                      isPlaced
                                        ? 'bg-sky-500/18'
                                        : cantAffordAf
                                          ? 'bg-[#0B1422] opacity-50'
                                          : 'bg-[#0B1422] active:bg-[#132033]'
                                    }`}
                                  >
                                    <div className="min-w-0 flex-1 flex items-center gap-1.5">
                                      <Plane
                                        className="h-3.5 w-3.5 shrink-0"
                                        style={{ color: aircraft.accentColor }}
                                      />
                                      <span className="text-xs font-semibold text-slate-100 truncate">
                                        {preset.name}
                                      </span>
                                      <span className="text-[10.5px] text-slate-400 truncate">
                                        {preset.region}
                                      </span>
                                    </div>
                                    <span
                                      className={`font-mono-tabular text-[11px] font-semibold whitespace-nowrap shrink-0 ${
                                        isPlaced
                                          ? 'text-sky-300'
                                          : gameMode === 'ai'
                                            ? cantAffordAf
                                              ? 'text-rose-400'
                                              : 'text-amber-300'
                                            : 'text-sky-300'
                                      }`}
                                    >
                                      {isPlaced
                                        ? t.goToWord
                                        : gameMode === 'ai'
                                          ? `$${UA_AIRFIELD_AI_COST}`
                                          : t.onMapWord}
                                    </span>
                                  </button>
                                );
                              })}

                              <button
                                type="button"
                                onClick={() => {
                                  const cantAffordCustom =
                                    gameMode === 'ai' && money < UA_AIRFIELD_AI_COST;
                                  onStartManualUaAirfieldPlacement();
                                  if (!cantAffordCustom) setActiveSheet('none');
                                }}
                                className="md:col-span-2 w-full min-h-[44px] bg-[#0B1422] px-3 py-2 text-left text-xs font-semibold text-sky-200 active:bg-[#132033] cursor-pointer"
                              >
                                {t.placeCustomUaAirfield}
                                {gameMode === 'ai' ? ` ($${UA_AIRFIELD_AI_COST})` : ''}
                              </button>
                            </div>
                          )}
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                          {MUNITIONS.filter(
                            (m) =>
                              m.faction === 'UA' &&
                              !m.aiOnly &&
                              !m.airLaunchedOnly,
                          ).map(
                            (rawItem) => {
                              const item = getMunitionLocalized(rawItem.id, lang);
                              const isPending =
                                pendingPlacement?.kind === 'strike' &&
                                pendingPlacement.id === item.id;
                              const itemCost = item.cost ?? 200;
                              const cantAfford =
                                gameMode === 'ai' && money < itemCost;
                              return (
                                <button
                                  key={item.id}
                                  type="button"
                                  onClick={() => {
                                    onSelectStrikeCatalog(item.id);
                                    if (!cantAfford) setActiveSheet('none');
                                  }}
                                  className={`w-full min-h-[58px] flex items-center gap-3 rounded-xl border px-3 py-2.5 text-left transition-colors cursor-pointer ${
                                    isPending
                                      ? 'border-sky-400/70 bg-sky-500/20'
                                      : cantAfford
                                        ? 'border-white/10 bg-[#101D2E]/80 opacity-50'
                                        : 'border-white/10 bg-[#101D2E]/95 active:bg-[#17263A]'
                                  }`}
                                >
                                  <MunitionIcon id={item.id} className="w-12 h-8 shrink-0" />
                                  <div className="min-w-0 flex-1">
                                    <div className="flex items-center justify-between gap-2">
                                      <span className="text-xs font-semibold text-slate-100 truncate">
                                        {item.name}
                                      </span>
                                      <span
                                        className={`font-mono-tabular text-[11px] font-bold whitespace-nowrap shrink-0 ${
                                          isPending
                                            ? 'text-sky-300'
                                            : gameMode === 'ai'
                                              ? cantAfford
                                                ? 'text-rose-400'
                                                : 'text-amber-300'
                                              : rawItem.isRecon
                                                ? 'text-cyan-300'
                                                : rawItem.noWarhead
                                                  ? 'text-amber-200/90'
                                                  : 'text-rose-300'
                                        }`}
                                      >
                                        {isPending
                                          ? t.onUaMapWord
                                          : gameMode === 'ai'
                                            ? `$${itemCost}`
                                            : rawItem.isRecon
                                              ? `R ${rawItem.reconRadiusKm ?? 65} ${t.kmShort}`
                                              : rawItem.noWarhead
                                                ? rawItem.isRadarDecoy
                                                  ? 'РЛС-приманка'
                                                  : '0 HP'
                                                : `-${item.damage} HP`}
                                      </span>
                                    </div>
                                    <div className="mt-0.5 font-mono-tabular text-[11px] text-slate-400 truncate">
                                      {item.category} · {item.realSpeedKmh} {t.kmhShort} · {t.ammoShort} {item.maxAmmo}
                                      {item.maxRangeKm ? ` · ≤${item.maxRangeKm} ${t.kmShort}` : ''} ·{' '}
                                      {rawItem.isRecon
                                        ? t.reconDescBadge
                                        : rawItem.noWarhead
                                          ? rawItem.isRadarDecoy
                                            ? 'РЛС-приманка · 0 HP'
                                            : 'Без БЧ · 0 HP'
                                          : `-${item.damage} HP`}
                                    </div>
                                  </div>
                                </button>
                              );
                            },
                          )}
                        </div>
                      </div>
                    </>
                  )}

                  {catalogTab === 'pvo' && (
                    <div className="space-y-3">
                      <div className="flex items-baseline justify-between gap-2">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-300">
                          {t.pvoSectionTitle}
                        </span>
                        <span className="font-mono-tabular text-[10.5px] text-emerald-300">
                          {gameMode === 'ai'
                            ? `${t.autoInterceptTag} · ${t.unlimitedTag}`
                            : t.autoInterceptTag}
                        </span>
                      </div>

                      {(gameMode === 'ai'
                        ? [
                            {
                              title: t.pvoUaTitle,
                              items: AIR_DEFENSE_SYSTEMS.filter((p) => p.faction !== 'RU'),
                            },
                          ]
                        : [
                            {
                              title: t.pvoUaTitle,
                              items: AIR_DEFENSE_SYSTEMS.filter((p) => p.faction !== 'RU'),
                            },
                            {
                              title: t.pvoRuTitle,
                              items: AIR_DEFENSE_SYSTEMS.filter((p) => p.faction === 'RU'),
                            },
                          ]
                      ).map((group) => (
                        <div key={group.title} className="space-y-1.5">
                          {gameMode === 'sandbox' && (
                            <div className="text-[10.5px] font-bold uppercase tracking-wider text-slate-300 px-0.5">
                              {group.title}
                            </div>
                          )}
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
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
                                  onClick={() => {
                                    onSelectPvoCatalog(pvo.id);
                                    if (!cantAfford) setActiveSheet('none');
                                  }}
                                  className={`w-full min-h-[60px] flex items-center gap-3 rounded-xl border px-3 py-2.5 text-left transition-colors cursor-pointer ${
                                    isPending
                                      ? 'border-emerald-400/70 bg-emerald-500/20'
                                      : cantAfford
                                        ? 'border-white/10 bg-[#101D2E]/80 opacity-50'
                                        : 'border-white/10 bg-[#101D2E]/95 active:bg-[#17263A]'
                                  }`}
                                >
                                  <AirDefenseIcon id={pvo.id} className="w-12 h-8 shrink-0" />
                                  <div className="min-w-0 flex-1">
                                    <div className="flex items-center justify-between gap-2">
                                      <span className="text-xs font-semibold text-slate-100 truncate">
                                        {pvo.name}
                                      </span>
                                      {isPending ? (
                                        <span className="font-mono-tabular text-[11px] font-semibold text-emerald-300 whitespace-nowrap shrink-0">
                                          {t.onMapWord}
                                        </span>
                                      ) : (
                                        <span
                                          className={`font-mono-tabular text-xs font-bold whitespace-nowrap shrink-0 ${
                                            gameMode === 'ai'
                                              ? cantAfford
                                                ? 'text-rose-400'
                                                : 'text-amber-300'
                                              : 'text-emerald-300'
                                          }`}
                                        >
                                          {gameMode === 'ai' ? `$${pvo.cost}` : `${pvo.maxHp} HP`}
                                        </span>
                                      )}
                                    </div>
                                    <div className="mt-0.5 font-mono-tabular text-[11px] text-slate-400 truncate">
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
                    </div>
                  )}

                  {catalogTab === 'infra' && (
                    <div className="space-y-3">
                      <div className="flex items-baseline justify-between">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-cyan-300">
                          {gameMode === 'ai' ? t.defendedObjectsTitle : t.infraAndObjectsTitle}
                        </span>
                        <span className="font-mono-tabular text-[10.5px] text-amber-300">
                          {gameMode === 'ai'
                            ? `+$${aiIncomePerSec}${t.perSecShort}`
                            : t.typesCount(BUILDINGS.length)}
                        </span>
                      </div>

                      <div className="border border-cyan-400/20 rounded-xl bg-[#0D1827]/95 p-3 space-y-2 shadow-sm">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-medium text-slate-100">
                            {t.buildingScaleLabel}
                          </span>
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
                          onChange={(e) => onChangeBuildingScale(Number(e.target.value) / 100)}
                          style={{ '--slider-accent': '#38BDF8' } as CSSProperties}
                          className="tac-slider"
                        />
                        <div className="grid grid-cols-3 border border-white/12 rounded-lg overflow-hidden divide-x divide-white/12">
                          {[0.75, 1, 1.5].map((preset) => (
                            <button
                              key={preset}
                              type="button"
                              onClick={() => onChangeBuildingScale(preset)}
                              className={`min-h-[36px] text-[11px] font-mono-tabular font-semibold cursor-pointer ${
                                Math.abs(buildingScale - preset) < 0.02
                                  ? 'bg-cyan-500/25 text-cyan-100'
                                  : 'bg-[#0B1422] text-slate-400'
                              }`}
                            >
                              {Math.round(preset * 100)}%
                            </button>
                          ))}
                        </div>
                      </div>

                      {gameMode === 'sandbox' ? (
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                          {BUILDINGS.map((rawBldg) => {
                            const bldg = getBuildingLocalized(rawBldg.id, lang);
                            const isPending =
                              pendingPlacement?.kind === 'infra' &&
                              pendingPlacement.id === bldg.id;
                            return (
                              <button
                                key={bldg.id}
                                type="button"
                                onClick={() => {
                                  onSelectInfraCatalog(bldg.id);
                                  setActiveSheet('none');
                                }}
                                className={`w-full min-h-[58px] flex items-center gap-3 rounded-xl border px-3 py-2.5 text-left transition-colors cursor-pointer ${
                                  isPending
                                    ? 'border-cyan-400/70 bg-cyan-500/20'
                                    : 'border-white/10 bg-[#101D2E]/95 active:bg-[#17263A]'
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
                                        isPending ? 'text-cyan-300' : 'text-emerald-300'
                                      }`}
                                    >
                                      {isPending ? t.onMapWord : `${bldg.maxHp} HP`}
                                    </span>
                                  </div>
                                  <div className="mt-0.5 text-[11px] text-slate-400 truncate">
                                    {bldg.category} · {bldg.summary}
                                  </div>
                                </div>
                              </button>
                            );
                          })}
                        </div>
                      ) : (
                        <>
                          <div className="flex items-center justify-between rounded-xl border border-white/12 bg-[#0D1827]/95 px-3 py-2 text-xs font-mono-tabular">
                            <span
                              className={
                                dailyBuildingsUsed >= dailyBuildingsMax
                                  ? 'text-rose-300 font-semibold'
                                  : 'text-sky-300 font-semibold'
                              }
                            >
                              {t.dailyLimitLabel(dailyBuildingsUsed, dailyBuildingsMax)}
                            </span>
                            <span className="text-slate-400">{BUILDINGS.length}</span>
                          </div>

                          <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                            {BUILDINGS.map((rawBldg) => {
                              const bldg = getBuildingLocalized(rawBldg.id, lang);
                              const isPending =
                                pendingPlacement?.kind === 'infra' &&
                                pendingPlacement.id === bldg.id;
                              const cantAfford = money < bldg.cost;
                              const limitReached = dailyBuildingsUsed >= dailyBuildingsMax;
                              return (
                                <button
                                  key={bldg.id}
                                  type="button"
                                  onClick={() => {
                                    onSelectInfraCatalog(bldg.id);
                                    if (!cantAfford && !limitReached) setActiveSheet('none');
                                  }}
                                  className={`w-full min-h-[58px] flex items-center gap-3 rounded-xl border px-3 py-2.5 text-left transition-colors cursor-pointer ${
                                    isPending
                                      ? 'border-cyan-400/70 bg-cyan-500/20'
                                      : cantAfford || limitReached
                                        ? 'border-white/10 bg-[#101D2E]/80 opacity-50'
                                        : 'border-white/10 bg-[#101D2E]/95 active:bg-[#17263A]'
                                  }`}
                                >
                                  <BuildingIcon id={bldg.id} className="w-12 h-8 shrink-0" />
                                  <div className="min-w-0 flex-1">
                                    <div className="flex items-center justify-between gap-2">
                                      <span className="text-xs font-semibold text-slate-100 truncate">
                                        {bldg.name}
                                      </span>
                                      {isPending ? (
                                        <span className="font-mono-tabular text-[11px] font-semibold text-cyan-300 whitespace-nowrap shrink-0">
                                          {t.onMapWord}
                                        </span>
                                      ) : (
                                        <span
                                          className={`font-mono-tabular text-xs font-bold whitespace-nowrap shrink-0 ${
                                            cantAfford || limitReached
                                              ? 'text-rose-400'
                                              : 'text-amber-300'
                                          }`}
                                        >
                                          ${bldg.cost}
                                        </span>
                                      )}
                                    </div>
                                    <div className="mt-0.5 font-mono-tabular text-[11px] text-slate-400 truncate">
                                      +${bldg.incomePerSec}{t.perSecShort} · {bldg.maxHp} HP · {bldg.category}
                                    </div>
                                  </div>
                                </button>
                              );
                            })}
                          </div>

                          {playerBuildings.length > 0 && (
                            <div className="border border-slate-800/90 rounded bg-[#070B12] divide-y divide-slate-800/80 overflow-hidden">
                              <div className="flex items-center justify-between px-3 py-2 text-xs">
                                <span className="text-slate-400">{t.objectsInOrder}</span>
                                <strong className="font-mono-tabular text-emerald-300">
                                  {alivePlayerBuildings.length} ({buildingsIntegrityPct}%)
                                </strong>
                              </div>
                              {playerBuildings.map((b, idx) => {
                                const spec = getBuildingLocalized(b.buildingId, lang);
                                const isDead = b.hp <= 0;
                                const bLvl = b.level ?? 1;
                                const lvlStats = getBuildingLevelStats(b.buildingId, bLvl);
                                const upgradeCost = getBuildingUpgradeCost(b.buildingId, bLvl);
                                const repairCost = getBuildingRepairCost(b.buildingId, bLvl, b.hp, b.maxHp);
                                return (
                                  <div key={b.id} className={`px-3 py-2 space-y-1.5 ${isDead ? 'opacity-65 bg-[#05080D]' : ''}`}>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        onFocusCoords({ lat: b.lat, lng: b.lng });
                                        setActiveSheet('none');
                                      }}
                                      className="w-full min-h-[40px] flex items-center justify-between gap-2 text-left active:bg-[#0D1522] cursor-pointer"
                                    >
                                      <div className="flex items-center gap-2.5 min-w-0">
                                        <Building2
                                          className="h-4 w-4 shrink-0"
                                          style={{ color: isDead ? '#475569' : spec.accentColor }}
                                        />
                                        <span className={`text-xs font-semibold truncate ${isDead ? 'text-slate-400 line-through' : 'text-slate-100'}`}>
                                          #{idx + 1} · {spec.name}{' '}
                                          <span className="font-mono-tabular text-[10px] text-sky-300">
                                            {t.levelShort(bLvl)}
                                          </span>
                                        </span>
                                      </div>
                                      <span className={`font-mono-tabular text-[11px] whitespace-nowrap shrink-0 ${isDead ? 'text-rose-400/90' : 'text-slate-400'}`}>
                                        {(() => {
                                          const pRatio = isDead ? 0 : (powerGrid.buildingPowerById[b.id] ?? 1);
                                          const pStatus = powerGrid.buildingStatusById[b.id];
                                          const effIncome = isDead
                                            ? 0
                                            : Math.round(lvlStats.incomePerSec * pRatio * 10) / 10;
                                          const pPct = Math.round(pRatio * 100);
                                          return (
                                            <>
                                              {Math.max(0, Math.ceil(b.hp))}/{b.maxHp} HP · +${effIncome}
                                              {t.perSecShort}
                                              {!isDead && (
                                                <span
                                                  className={`ml-1.5 ${
                                                    pStatus === 'blackout' || pPct <= 1
                                                      ? 'text-red-400 font-semibold'
                                                      : pPct < 88
                                                        ? 'text-amber-300'
                                                        : 'text-sky-300'
                                                  }`}
                                                >
                                                  {pStatus === 'blackout' ? '⚡БЛЭКАУТ' : `⚡${pPct}%`}
                                                </span>
                                              )}
                                            </>
                                          );
                                        })()}
                                      </span>
                                    </button>
                                    {!isDead && (
                                      <div className="flex items-center gap-2">
                                        {b.hp < b.maxHp && (
                                          <button
                                            type="button"
                                            onClick={() => onRepairBuilding(b.id)}
                                            className="flex-1 min-h-[36px] flex items-center justify-center gap-1 rounded border border-emerald-500/45 bg-emerald-500/15 text-xs font-semibold text-emerald-200 cursor-pointer"
                                          >
                                            <Wrench className="h-3.5 w-3.5" />
                                            <span>
                                              {t.repairBtn} {gameMode === 'ai' ? `$${repairCost}` : ''}
                                            </span>
                                          </button>
                                        )}
                                        {upgradeCost !== null ? (
                                          <button
                                            type="button"
                                            onClick={() => onUpgradeBuilding(b.id)}
                                            className="flex-1 min-h-[36px] flex items-center justify-center gap-1 rounded border border-amber-500/45 bg-amber-500/15 text-xs font-semibold text-amber-200 cursor-pointer"
                                          >
                                            <ArrowUpCircle className="h-3.5 w-3.5" />
                                            <span>
                                              {gameMode === 'ai'
                                                ? t.upgradeBtn(bLvl + 1, upgradeCost)
                                                : t.levelShort(bLvl + 1)}
                                            </span>
                                          </button>
                                        ) : (
                                          <span className="rounded border border-slate-700 bg-slate-800/70 px-2 py-1 font-mono-tabular text-[10.5px] font-semibold text-amber-300">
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

                          {aiEnemyBuildings.length > 0 && (
                            <div className="border border-rose-900/50 rounded bg-[#10090C] divide-y divide-rose-950/70 overflow-hidden">
                              <div className="flex items-center justify-between px-3 py-2 text-xs">
                                <span className="text-rose-300 font-semibold">{t.enemyTargetsTitle}</span>
                                <strong className="font-mono-tabular text-rose-300">
                                  {aliveAiEnemyBuildings.length}
                                </strong>
                              </div>
                              {aiEnemyBuildings.map((b, idx) => {
                                const spec = getBuildingLocalized(b.buildingId, lang);
                                const isDead = b.hp <= 0;
                                return (
                                  <button
                                    key={b.id}
                                    type="button"
                                    onClick={() => {
                                      onFocusCoords({ lat: b.lat, lng: b.lng, zoom: 6 });
                                      setActiveSheet('none');
                                    }}
                                    className={`w-full min-h-[48px] flex items-center justify-between gap-2 px-3 py-2 text-left active:bg-rose-950/40 cursor-pointer ${
                                      isDead ? 'opacity-60 bg-[#05080D]' : ''
                                    }`}
                                  >
                                    <div className="flex items-center gap-2.5 min-w-0">
                                      <Crosshair className={`h-4 w-4 shrink-0 ${isDead ? 'text-slate-500' : 'text-rose-400'}`} />
                                      <span className={`text-xs font-semibold truncate ${isDead ? 'text-slate-400 line-through' : 'text-rose-100'}`}>
                                        #{idx + 1} · {spec.name}
                                      </span>
                                    </div>
                                    <span className={`font-mono-tabular text-[11px] whitespace-nowrap shrink-0 ${isDead ? 'text-slate-500' : 'text-rose-300'}`}>
                                      {Math.max(0, Math.ceil(b.hp))}/{b.maxHp} HP
                                    </span>
                                  </button>
                                );
                              })}
                            </div>
                          )}
                        </>
                      )}
                    </div>
                  )}

                  {catalogTab === 'units' && (
                    <div className="space-y-2.5">
                      <div className="flex items-baseline justify-between">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-violet-300">
                          {t.deployedOnMapTitle}
                        </span>
                        <span className="font-mono-tabular text-[11px] font-semibold text-slate-200">
                          {playerUnitsCount} {t.unitsShort}
                        </span>
                      </div>

                      {playerUnitsCount === 0 ? (
                        <p className="border border-white/10 rounded-xl bg-[#0D1827] p-3 text-xs text-slate-400">
                          {t.emptyMapHintShort}
                        </p>
                      ) : (
                        <div className="border border-white/12 rounded-xl divide-y divide-white/10 overflow-hidden bg-[#101D2E]/95 shadow-sm">
                          {playerAirfields.map((af) => {
                            const acSpec = getAircraftLocalized(af.selectedAircraftId, lang);
                            const readyBoards = Object.values(af.hangarAircraft ?? {}).reduce((s, n) => s + (n ?? 0), 0);
                            return (
                              <div
                                key={af.id}
                                className="flex items-center justify-between gap-2 px-3 py-2"
                              >
                                <button
                                  type="button"
                                  onClick={() => {
                                    onSelectAirfield(af.id);
                                    onFocusCoords({ lat: af.lat, lng: af.lng });
                                    setActiveSheet('none');
                                  }}
                                  className="flex flex-1 min-h-[44px] items-center gap-2.5 text-left min-w-0 cursor-pointer"
                                >
                                  <Plane
                                    className="h-4 w-4 shrink-0"
                                    style={{ color: acSpec.accentColor }}
                                  />
                                  <div className="min-w-0">
                                    <div className="text-xs font-semibold text-slate-100 truncate">
                                      {af.name}
                                    </div>
                                    <div className="font-mono-tabular text-[11px] text-slate-400 truncate">
                                      {af.faction === 'UA' ? t.territoryUa : t.territoryRu} ·{' '}
                                      {t.afInHangar}: {readyBoards}
                                    </div>
                                  </div>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => onRemoveAirfield(af.id)}
                                  aria-label={t.deleteBtn}
                                  className="flex h-10 w-10 items-center justify-center rounded text-slate-400 active:text-red-300 cursor-pointer shrink-0"
                                >
                                  <Trash2 className="h-4 w-4" />
                                </button>
                              </div>
                            );
                          })}

                          {playerLaunchers.map((l, idx) => {
                            const spec = getMunitionLocalized(l.munitionId, lang);
                            const territory = getTerritoryAt(l.lat, l.lng);
                            const occupied =
                              territory === 'UA' && isPointInOccupiedTerritory(l.lat, l.lng);
                            const reloadCost = spec.perLaunchCost ? 0 : Math.round((spec.cost ?? 150) * 0.35);
                            const multiIndex = selectedLauncherIds.indexOf(l.id);
                            const isSelected = multiIndex !== -1;
                            return (
                              <div key={l.id} className={`px-3 py-2 space-y-1.5 ${isSelected ? 'bg-amber-500/10' : ''}`}>
                                <div className="flex items-center justify-between gap-2">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      if (isMobileMultiSelect) {
                                        onToggleSelectLauncher(l.id);
                                      } else {
                                        onSelectLauncher(l.id);
                                        onFocusCoords({ lat: l.lat, lng: l.lng });
                                        setActiveSheet('none');
                                      }
                                    }}
                                    className="flex flex-1 min-h-[44px] items-center gap-2.5 text-left min-w-0 cursor-pointer"
                                  >
                                    <Crosshair
                                      className="h-4 w-4 shrink-0"
                                      style={{ color: spec.accentColor }}
                                    />
                                    <div className="min-w-0">
                                      <div className="text-xs font-semibold text-slate-100 truncate">
                                        {l.isNavalShip
                                          ? `${t.shipLabel} #${idx + 1} · ${spec.shortName}`
                                          : `${t.launcherLabel} #${idx + 1} · ${spec.shortName}`}
                                      </div>
                                      <div className="text-[11px] font-mono-tabular text-slate-400 truncate">
                                        {l.isNavalShip
                                          ? t.territorySea
                                          : occupied
                                            ? t.territoryOccupied
                                            : territory === 'UA'
                                              ? t.territoryUa
                                              : t.territoryRu}{' '}
                                        · {l.ammo}/{l.maxAmmo}
                                      </div>
                                    </div>
                                  </button>
                                  <div className="flex items-center gap-1 shrink-0">
                                    <button
                                      type="button"
                                      onClick={() => onToggleSelectLauncher(l.id)}
                                      className={`flex h-10 min-w-10 items-center justify-center rounded border px-2 font-mono-tabular text-[11px] font-bold cursor-pointer ${
                                        isSelected
                                          ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                                          : 'border-white/15 bg-[#161F2C] text-slate-300'
                                      }`}
                                    >
                                      {isSelected ? `#${multiIndex + 1}` : '+'}
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => onRemoveLauncher(l.id)}
                                      aria-label={t.deleteBtn}
                                      className="flex h-10 w-10 items-center justify-center rounded text-slate-400 active:text-red-300 cursor-pointer shrink-0"
                                    >
                                      <Trash2 className="h-4 w-4" />
                                    </button>
                                  </div>
                                </div>
                                {l.ammo < l.maxAmmo && l.munitionId !== 'airstrike' && (
                                  <button
                                    type="button"
                                    onClick={() => onReloadLauncher(l.id)}
                                    className="w-full min-h-[38px] flex items-center justify-center gap-1 rounded border border-sky-500/45 bg-sky-500/15 text-xs font-semibold text-sky-200 cursor-pointer"
                                  >
                                    <RefreshCw className="h-3.5 w-3.5" />
                                    <span>
                                      {t.reloadBtn}{' '}
                                      {gameMode === 'ai' && reloadCost > 0 ? `$${reloadCost}` : ''}
                                    </span>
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
                              playerAirDefenses.some((r) => {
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
                            const reloadCost = Math.round(spec.cost * 0.35);
                            const repairCost = Math.round(spec.cost * 0.25);
                            const isPvoSelected = selectedPvo?.id === p.id;
                            const isFireHold = Boolean(p.fireDisabled);
                            return (
                              <div
                                key={p.id}
                                className={`px-3 py-2 space-y-1.5 ${
                                  isDead
                                    ? 'opacity-65 bg-[#05080D]'
                                    : isPvoSelected
                                      ? 'bg-emerald-500/10'
                                      : ''
                                }`}
                              >
                                <div className="flex items-center justify-between gap-2">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      if (!isDead) {
                                        onSelectPvo?.(p.id);
                                      }
                                      onFocusCoords({ lat: p.lat, lng: p.lng });
                                      setActiveSheet('none');
                                    }}
                                    className="flex flex-1 min-h-[44px] items-center gap-2.5 text-left min-w-0 cursor-pointer"
                                  >
                                    {isFireHold && !isDead ? (
                                      <ShieldAlert className="h-4 w-4 shrink-0 text-amber-400" />
                                    ) : (
                                      <Shield
                                        className="h-4 w-4 shrink-0"
                                        style={{ color: isDead ? '#475569' : hasRadarLink ? spec.accentColor : '#F59E0B' }}
                                      />
                                    )}
                                    <div className="min-w-0">
                                      <div className={`text-xs font-semibold truncate ${isDead ? 'text-slate-400 line-through' : 'text-slate-100'}`}>
                                        {t.pvoShort} #{idx + 1} · {spec.shortName}
                                      </div>
                                      <div className={`text-[11px] font-mono-tabular truncate ${isDead ? 'text-rose-400/90' : isFireHold || !hasRadarLink ? 'text-amber-300' : 'text-slate-400'}`}>
                                        {isDead
                                          ? `0/${p.maxHp} HP`
                                          : spec.isRadar
                                            ? `${t.radarLabel} · ${Math.ceil(p.hp)}/${p.maxHp} HP`
                                            : `${p.ammo}/${p.maxAmmo} · ${Math.ceil(p.hp)}/${p.maxHp} HP${
                                                isFireHold
                                                  ? ` · ${t.pvoFireHoldBtn}`
                                                  : !hasRadarLink
                                                    ? ' · ⚠ Нет РЛС'
                                                    : ''
                                              }`}
                                      </div>
                                    </div>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => onRemovePvo(p.id)}
                                    aria-label={t.deleteBtn}
                                    className="flex h-10 w-10 items-center justify-center rounded text-slate-400 active:text-red-300 cursor-pointer shrink-0"
                                  >
                                    <Trash2 className="h-4 w-4" />
                                  </button>
                                </div>
                                {!isDead && (!spec.isRadar || p.hp < p.maxHp) && (
                                  <div className="flex flex-wrap items-center gap-2">
                                    {!spec.isRadar && onTogglePvoFireDisabled && (
                                      <button
                                        type="button"
                                        onClick={() => onTogglePvoFireDisabled(p.id)}
                                        className={`flex-1 min-h-[40px] flex items-center justify-center gap-1 rounded border px-2 text-xs font-semibold cursor-pointer ${
                                          isFireHold
                                            ? 'border-amber-400/60 bg-amber-500/20 text-amber-200'
                                            : 'border-emerald-500/45 bg-emerald-500/15 text-emerald-200'
                                        }`}
                                      >
                                        {isFireHold ? (
                                          <ShieldAlert className="h-3.5 w-3.5 shrink-0" />
                                        ) : (
                                          <Shield className="h-3.5 w-3.5 shrink-0" />
                                        )}
                                        <span className="truncate">
                                          {isFireHold ? t.pvoFireHoldBtn : t.pvoFireAllowedBtn}
                                        </span>
                                      </button>
                                    )}
                                    {!spec.isRadar && p.ammo < p.maxAmmo && (
                                      <button
                                        type="button"
                                        onClick={() => onReloadPvo(p.id)}
                                        className="flex-1 min-h-[40px] flex items-center justify-center gap-1 rounded border border-sky-500/45 bg-sky-500/15 px-2 text-xs font-semibold text-sky-200 cursor-pointer"
                                      >
                                        <RefreshCw className="h-3.5 w-3.5 shrink-0" />
                                        <span className="truncate">
                                          {t.pvoReloadBtn(gameMode === 'ai' ? reloadCost : undefined)}
                                        </span>
                                      </button>
                                    )}
                                    {p.hp < p.maxHp && (
                                      <button
                                        type="button"
                                        onClick={() => onRepairPvo(p.id)}
                                        className="flex-1 min-h-[40px] flex items-center justify-center gap-1 rounded border border-emerald-500/45 bg-emerald-500/15 px-2 text-xs font-semibold text-emerald-200 cursor-pointer"
                                      >
                                        <Wrench className="h-3.5 w-3.5 shrink-0" />
                                        <span>
                                          {t.repairBtn}{' '}
                                          {gameMode === 'ai' ? `$${repairCost}` : ''}
                                        </span>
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
                            const bLvl = b.level ?? 1;
                            const lvlStats = getBuildingLevelStats(b.buildingId, bLvl);
                            const upgradeCost = getBuildingUpgradeCost(b.buildingId, bLvl);
                            const repairCost = getBuildingRepairCost(b.buildingId, bLvl, b.hp, b.maxHp);
                            return (
                              <div key={b.id} className={`px-3 py-2 space-y-1.5 ${isDead ? 'opacity-65 bg-[#05080D]' : ''}`}>
                                <div className="flex items-center justify-between gap-2">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      onFocusCoords({ lat: b.lat, lng: b.lng });
                                      setActiveSheet('none');
                                    }}
                                    className="flex flex-1 min-h-[40px] items-center gap-2.5 text-left min-w-0 cursor-pointer"
                                  >
                                    <Building2
                                      className="h-4 w-4 shrink-0"
                                      style={{ color: isDead ? '#475569' : spec.accentColor }}
                                    />
                                    <div className="min-w-0">
                                      <div className={`text-xs font-semibold truncate ${isDead ? 'text-slate-400 line-through' : 'text-slate-100'}`}>
                                        #{idx + 1} · {spec.name}{' '}
                                        <span className="font-mono-tabular text-[10px] text-sky-300">
                                          {t.levelShort(bLvl)}
                                        </span>
                                      </div>
                                      <div className={`text-[11px] font-mono-tabular truncate ${isDead ? 'text-rose-400/90' : 'text-slate-400'}`}>
                                        {(() => {
                                          const pRatio = isDead ? 0 : (powerGrid.buildingPowerById[b.id] ?? 1);
                                          const pStatus = powerGrid.buildingStatusById[b.id];
                                          const effIncome = isDead
                                            ? 0
                                            : Math.round(lvlStats.incomePerSec * pRatio * 10) / 10;
                                          const pPct = Math.round(pRatio * 100);
                                          return (
                                            <>
                                              {Math.max(0, Math.ceil(b.hp))}/{b.maxHp} HP
                                              {gameMode === 'ai' ? ` · +$${effIncome}${t.perSecShort}` : ''}
                                              {!isDead && (
                                                <span
                                                  className={`ml-1.5 ${
                                                    pStatus === 'blackout' || pPct <= 1
                                                      ? 'text-red-400 font-semibold'
                                                      : pPct < 88
                                                        ? 'text-amber-300'
                                                        : 'text-sky-300'
                                                  }`}
                                                >
                                                  {pStatus === 'blackout' ? '⚡БЛЭКАУТ' : `⚡${pPct}%`}
                                                </span>
                                              )}
                                            </>
                                          );
                                        })()}
                                      </div>
                                    </div>
                                  </button>
                                  {gameMode !== 'ai' && (
                                    <button
                                      type="button"
                                      onClick={() => onRemoveBuilding(b.id)}
                                      aria-label={t.deleteBtn}
                                      className="flex h-10 w-10 items-center justify-center rounded text-slate-400 active:text-red-300 cursor-pointer shrink-0"
                                    >
                                      <Trash2 className="h-4 w-4" />
                                    </button>
                                  )}
                                </div>
                                {!isDead && (
                                  <div className="flex items-center gap-2">
                                    {b.hp < b.maxHp && (
                                      <button
                                        type="button"
                                        onClick={() => onRepairBuilding(b.id)}
                                        className="flex-1 min-h-[38px] flex items-center justify-center gap-1 rounded border border-emerald-500/45 bg-emerald-500/15 text-xs font-semibold text-emerald-200 cursor-pointer"
                                      >
                                        <Wrench className="h-3.5 w-3.5" />
                                        <span>
                                          {t.repairBtn} {gameMode === 'ai' ? `$${repairCost}` : ''}
                                        </span>
                                      </button>
                                    )}
                                    {upgradeCost !== null ? (
                                      <button
                                        type="button"
                                        onClick={() => onUpgradeBuilding(b.id)}
                                        className="flex-1 min-h-[38px] flex items-center justify-center gap-1 rounded border border-amber-500/45 bg-amber-500/15 text-xs font-semibold text-amber-200 cursor-pointer"
                                      >
                                        <ArrowUpCircle className="h-3.5 w-3.5" />
                                        <span>
                                          {gameMode === 'ai'
                                            ? t.upgradeBtn(bLvl + 1, upgradeCost)
                                            : t.levelShort(bLvl + 1)}
                                        </span>
                                      </button>
                                    ) : (
                                      <span className="rounded border border-slate-700 bg-slate-800/70 px-2 py-1 font-mono-tabular text-[10.5px] font-semibold text-amber-300">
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

                      {gameMode === 'ai' && (aiAirfields.length > 0 || aiLaunchers.length > 0 || aiEnemyPvo.length > 0) && (
                        <div className="space-y-1.5 pt-2">
                          <div className="flex items-baseline justify-between">
                            <span className="text-[11px] font-semibold uppercase tracking-wider text-rose-300/90">
                              {mt.aiTechHeader}
                            </span>
                            <span className="font-mono-tabular text-[11px] font-semibold text-rose-300">
                              {aiAirfields.length + aiLaunchers.length + aliveAiEnemyPvo.length} {t.unitsShort}
                            </span>
                          </div>
                          <div className="border border-rose-900/45 rounded divide-y divide-rose-950/60 overflow-hidden bg-[#10090C]">
                            {aiAirfields.map((af) => {
                              const acSpec = getAircraftLocalized(af.selectedAircraftId, lang);
                              return (
                                <button
                                  key={af.id}
                                  type="button"
                                  onClick={() => {
                                    onFocusCoords({ lat: af.lat, lng: af.lng });
                                    setActiveSheet('none');
                                  }}
                                  className="w-full min-h-[44px] flex items-center justify-between gap-2 px-3 py-2 text-left active:bg-rose-950/40 cursor-pointer"
                                >
                                  <div className="flex items-center gap-2.5 min-w-0">
                                    <Plane className="h-4 w-4 text-rose-400 shrink-0" />
                                    <div className="min-w-0">
                                      <div className="text-xs font-semibold text-rose-100 truncate">
                                        {af.name} · {acSpec.shortName}
                                      </div>
                                      <div className="text-[10.5px] font-mono-tabular text-rose-300/80">
                                        {t.territoryRu}
                                        {af.reconRemainingSec !== undefined && af.reconRemainingSec > 0
                                          ? ` · Засвет ${Math.ceil(af.reconRemainingSec)}с`
                                          : ''}
                                      </div>
                                    </div>
                                  </div>
                                  <span className="text-[10.5px] font-mono-tabular text-rose-300 shrink-0">
                                    {acSpec.roleType === 'interceptor' ? t.patrolShort : mt.readOnlyTag}
                                  </span>
                                </button>
                              );
                            })}
                            {aiLaunchers.map((l, idx) => {
                              const spec = getMunitionLocalized(l.munitionId, lang);
                              const territory = getTerritoryAt(l.lat, l.lng);
                              const occupied =
                                territory === 'UA' && isPointInOccupiedTerritory(l.lat, l.lng);
                              return (
                                <button
                                  key={l.id}
                                  type="button"
                                  onClick={() => {
                                    onFocusCoords({ lat: l.lat, lng: l.lng });
                                    setActiveSheet('none');
                                  }}
                                  className="w-full min-h-[44px] flex items-center justify-between gap-2 px-3 py-2 text-left active:bg-rose-950/40 cursor-pointer"
                                >
                                  <div className="flex items-center gap-2.5 min-w-0">
                                    <Crosshair className="h-4 w-4 text-rose-400 shrink-0" />
                                    <div className="min-w-0">
                                      <div className="text-xs font-semibold text-rose-100 truncate">
                                        {l.isNavalShip
                                          ? `${mt.aiShipPrefix} #${idx + 1}`
                                          : `${mt.aiLauncherPrefix} #${idx + 1}`}{' '}
                                        · {spec.shortName}
                                      </div>
                                      <div className="text-[10.5px] font-mono-tabular text-rose-300/80">
                                        {l.isNavalShip
                                          ? t.territorySea
                                          : occupied
                                            ? t.territoryOccupied
                                            : t.territoryRu}
                                        {l.reconRemainingSec !== undefined && l.reconRemainingSec > 0
                                          ? ` · Засвет ${Math.ceil(l.reconRemainingSec)}с`
                                          : ''}
                                      </div>
                                    </div>
                                  </div>
                                  <span className="text-[10.5px] font-mono-tabular text-rose-300 shrink-0">
                                    {l.ammo}/{l.maxAmmo}
                                  </span>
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
                                  onClick={() => {
                                    onFocusCoords({ lat: dispLat, lng: dispLng });
                                    setActiveSheet('none');
                                  }}
                                  className={`w-full min-h-[44px] flex items-center justify-between gap-2 px-3 py-2 text-left active:bg-rose-950/40 cursor-pointer ${
                                    isDead ? 'opacity-60 bg-[#05080D]' : ''
                                  }`}
                                >
                                  <div className="flex items-center gap-2.5 min-w-0">
                                    <Shield className={`h-4 w-4 shrink-0 ${isDead ? 'text-slate-500' : isStale ? 'text-amber-400' : 'text-rose-400'}`} />
                                    <div className="min-w-0">
                                      <div className={`text-xs font-semibold truncate ${isDead ? 'text-slate-400 line-through' : 'text-rose-100'}`}>
                                        {t.pvoShort} #{idx + 1} · {spec.shortName}
                                      </div>
                                      <div className="text-[10.5px] font-mono-tabular text-rose-300/80">
                                        {territory === 'UA' ? t.territoryOccupied : t.territoryRu} · {spec.rangeKm} {t.kmShort}
                                        {isStale
                                          ? ' · Давно не провер.'
                                          : p.reconRemainingSec !== undefined && p.reconRemainingSec > 0
                                            ? ` · Засвет ${Math.ceil(p.reconRemainingSec)}с`
                                            : ''}
                                      </div>
                                    </div>
                                  </div>
                                  <span className={`text-[10.5px] font-mono-tabular shrink-0 ${isDead ? 'text-slate-500' : isStale ? 'text-amber-300' : 'text-rose-300'}`}>
                                    {isDead
                                      ? `0/${p.maxHp} HP`
                                      : spec.isRadar
                                        ? t.radarLabel
                                        : isStale
                                          ? `${spec.rangeKm} ${t.kmShort}?`
                                          : `${p.ammo}/${p.maxAmmo}`}
                                  </span>
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  {catalogTab === 'settings' && (
                    <div className="space-y-3">
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        <div className="rounded-xl border border-white/12 bg-[#0D1827]/95 p-3 space-y-2">
                          <div className="text-xs font-semibold text-slate-100">
                            {t.languageLabel}
                          </div>
                          <div className="grid grid-cols-3 gap-1.5">
                            {APP_LANG_OPTIONS.map((opt) => (
                              <button
                                key={opt.id}
                                type="button"
                                onClick={() => onChangeLang(opt.id)}
                                className={`min-h-[38px] rounded-xl border text-xs font-semibold cursor-pointer ${
                                  lang === opt.id
                                    ? 'border-sky-400 bg-sky-500/25 text-sky-100'
                                    : 'border-white/10 bg-[#0B1422] text-slate-300'
                                }`}
                              >
                                {opt.label}
                              </button>
                            ))}
                          </div>
                        </div>

                        <div className="flex items-center justify-between gap-2 rounded-xl border border-white/12 bg-[#0D1827]/95 p-3">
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
                            onClick={onToggleNight}
                            className={`min-h-[40px] min-w-[64px] shrink-0 rounded-xl border px-3 text-xs font-bold cursor-pointer ${
                              nightEnabled
                                ? 'border-indigo-400 bg-indigo-500/25 text-indigo-100'
                                : 'border-slate-700 bg-slate-800 text-slate-300'
                            }`}
                          >
                            {nightEnabled ? t.onWord : t.offWord}
                          </button>
                        </div>
                      </div>

                      <div className="flex items-center justify-between rounded-xl border border-white/12 bg-[#0D1827]/95 p-3">
                        <div>
                          <div className="text-xs font-semibold text-slate-100">
                            {t.airRaidSiren}
                          </div>
                          <div className="text-[11px] text-slate-400">
                            {t.airRaidSirenSub}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={onToggleSiren}
                          className={`min-h-[40px] min-w-[64px] rounded-xl border px-3 text-xs font-bold cursor-pointer ${
                            sirenEnabled
                              ? 'border-emerald-400 bg-emerald-500/25 text-emerald-100'
                              : 'border-slate-700 bg-slate-800 text-slate-300'
                          }`}
                        >
                          {sirenEnabled ? t.onWord : t.offWord}
                        </button>
                      </div>

                      <div className="rounded-xl border border-white/12 bg-[#0D1827]/95 p-3 space-y-3">
                        <div className="space-y-1">
                          <div className="flex justify-between text-xs">
                            <span className="text-slate-200">{t.sirenVolume}</span>
                            <span className="font-mono-tabular text-amber-300">
                              {Math.round(sirenVolume * 100)}%
                            </span>
                          </div>
                          <input
                            type="range"
                            min={0}
                            max={100}
                            step={5}
                            value={Math.round(sirenVolume * 100)}
                            onChange={(e) => onChangeSirenVolume(Number(e.target.value) / 100)}
                            style={{ '--slider-accent': '#F59E0B' } as CSSProperties}
                            className="tac-slider"
                          />
                        </div>

                        <div className="space-y-1">
                          <div className="flex justify-between text-xs">
                            <span className="text-slate-200">{t.droneVolume}</span>
                            <span className="font-mono-tabular text-amber-300">
                              {Math.round(droneVolume * 100)}%
                            </span>
                          </div>
                          <input
                            type="range"
                            min={0}
                            max={100}
                            step={5}
                            value={Math.round(droneVolume * 100)}
                            onChange={(e) => onChangeDroneVolume(Number(e.target.value) / 100)}
                            style={{ '--slider-accent': '#F59E0B' } as CSSProperties}
                            className="tac-slider"
                          />
                        </div>

                        <div className="space-y-1">
                          <div className="flex justify-between text-xs">
                            <span className="text-slate-200">{t.missileVolumeShort}</span>
                            <span className="font-mono-tabular text-sky-300">
                              {Math.round(missileVolume * 100)}%
                            </span>
                          </div>
                          <input
                            type="range"
                            min={0}
                            max={100}
                            step={5}
                            value={Math.round(missileVolume * 100)}
                            onChange={(e) => onChangeMissileVolume(Number(e.target.value) / 100)}
                            style={{ '--slider-accent': '#38BDF8' } as CSSProperties}
                            className="tac-slider"
                          />
                        </div>

                        <div className="space-y-1 pt-1 border-t border-white/10">
                          <div className="flex justify-between text-xs">
                            <span className="text-slate-200">{t.alertHoldover}</span>
                            <span className="font-mono-tabular text-amber-300">
                              {alertHoldoverSec} {t.secShort}
                            </span>
                          </div>
                          <input
                            type="range"
                            min={0}
                            max={60}
                            step={1}
                            value={alertHoldoverSec}
                            onChange={(e) => onChangeAlertHoldoverSec(Number(e.target.value))}
                            style={{ '--slider-accent': '#F59E0B' } as CSSProperties}
                            className="tac-slider"
                          />
                        </div>

                        <div className="space-y-1">
                          <div className="flex justify-between text-xs">
                            <span className="text-slate-200">{t.alertRadius}</span>
                            <span className="font-mono-tabular text-sky-300">
                              {alertRadiusKm} {t.kmShort}
                            </span>
                          </div>
                          <input
                            type="range"
                            min={0}
                            max={200}
                            step={5}
                            value={alertRadiusKm}
                            onChange={(e) => onChangeAlertRadiusKm(Number(e.target.value))}
                            style={{ '--slider-accent': '#38BDF8' } as CSSProperties}
                            className="tac-slider"
                          />
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </>
            )}

            {activeSheet === 'telegram' && (
              <div className="flex flex-1 min-h-0 flex-col bg-[#0E1621]">
                {selectedTelegramOblast && activeTelegramChannel ? (
                  <>
                    <div className="flex items-center justify-between gap-2 border-b border-[#1E2C3A] bg-[#17212B] px-3 py-2 shrink-0">
                      <div className="flex items-center gap-2 min-w-0">
                        <button
                          type="button"
                          onClick={() => {
                            soundFx.playUiClick('back');
                            onSelectTelegramOblast(null);
                          }}
                          aria-label="Назад к каналам"
                          className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#232E3C] text-slate-100 shrink-0 cursor-pointer"
                        >
                          <ArrowLeft className="h-4 w-4" />
                        </button>
                        <img
                          src={activeTelegramChannel.avatarUrl}
                          alt={activeTelegramChannel.title}
                          className="h-9 w-9 rounded-full object-cover border border-slate-600 shrink-0"
                        />
                        <div className="min-w-0">
                          <div className="truncate text-xs font-bold text-white">
                            {activeTelegramChannel.title}
                          </div>
                          <div className="truncate text-[10.5px] text-slate-400">
                            {activeTelegramChannel.subscribersLabel} · {activeTelegramChannel.handle}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        {activeTelegramMessages.length > 0 && (
                          <button
                            type="button"
                            onClick={() => onClearChannelPosts(selectedTelegramOblast)}
                            className="min-h-[38px] rounded-lg px-2.5 text-[11px] font-medium text-slate-300 active:bg-[#232E3C] cursor-pointer"
                          >
                            Очистить
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => openSheet('none')}
                          aria-label="Закрыть Telegram"
                          className="flex h-10 w-10 items-center justify-center rounded-xl text-slate-300 cursor-pointer"
                        >
                          <X className="h-4 w-4" />
                        </button>
                      </div>
                    </div>

                    <div
                      className="tac-scroll flex-1 overflow-y-auto p-3 space-y-2.5"
                      style={{
                        backgroundColor: '#0E1621',
                        backgroundImage:
                          'radial-gradient(rgba(56, 163, 232, 0.06) 1px, transparent 1px)',
                        backgroundSize: '18px 18px',
                      }}
                    >
                      {activeTelegramMessages.length === 0 ? (
                        <div className="mx-auto mt-6 max-w-[260px] rounded-xl bg-[#182533] px-4 py-3 text-center text-xs text-slate-300">
                          Сообщений пока нет. Когда БПЛА или ракета войдут в область, канал сразу
                          опубликует курс.
                        </div>
                      ) : (
                        activeTelegramMessages.map((post) => (
                          <div key={post.id} className="flex items-end gap-2">
                            <img
                              src={activeTelegramChannel.avatarUrl}
                              alt=""
                              className="h-6 w-6 rounded-full object-cover shrink-0 mb-0.5"
                            />
                            <div className="flex-1 min-w-0 rounded-xl rounded-bl-xs bg-[#182533] border border-[#223244] px-3 py-2 space-y-1">
                              <div className="text-[11px] font-semibold text-[#64B5F6] truncate">
                                {activeTelegramChannel.title}
                              </div>
                              <div className="text-xs text-slate-100 leading-snug whitespace-pre-line">
                                {post.text}
                              </div>
                              <div className="flex items-center justify-between gap-2 pt-0.5 text-[10.5px] text-slate-400">
                                {post.eventKind === 'country_summary' ? (
                                  post.countrySummary && post.countrySummary.length === 0 ? (
                                    <span className="truncate font-semibold text-emerald-300">
                                      Отбой тревоги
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
                                    Отбой тревоги
                                  </span>
                                ) : post.eventKind === 'alert_on' ||
                                  post.eventKind === 'alert_upgrade' ? (
                                  <span
                                    className={`truncate font-semibold ${
                                      post.alertSubtype === 'drone'
                                        ? 'text-amber-300'
                                        : 'text-rose-300'
                                    }`}
                                  >
                                    {post.alertSubtype === 'ballistic'
                                      ? 'Тревога: Баллистика'
                                      : post.alertSubtype === 'aircraft'
                                        ? 'Тревога: Ракетоноситель'
                                        : post.alertSubtype === 'missile'
                                          ? 'Тревога: Ракетная'
                                          : 'Тревога: БПЛА'}
                                  </span>
                                ) : post.eventKind === 'intercepted' ? (
                                  <span className="truncate font-semibold text-emerald-300">
                                    {activeTelegramChannel.country === 'RU' ? 'Сбито ПВО' : 'Сбито ППО'}:{' '}
                                    {post.nearCity ?? post.raionName ?? post.oblast}
                                  </span>
                                ) : post.eventKind === 'dorozvedka' ? (
                                  <span className="truncate font-semibold text-sky-300">
                                    Дорозведка: {formatOblastShortLabel(post.oblast)}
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
                                      : 'Взрыв'}: {post.nearCity ?? post.raionName ?? post.oblast}
                                  </span>
                                ) : post.targetCity ? (
                                  <span className="truncate font-semibold text-rose-300">
                                    На цель: {post.targetCity}
                                  </span>
                                ) : post.transitOblast ? (
                                  <span className="truncate text-sky-300">
                                    Транзит → {formatOblastShortLabel(post.transitOblast)}
                                  </span>
                                ) : (
                                  <span className="truncate text-slate-300">
                                    Курс:{' '}
                                    {post.bearingDeg !== undefined
                                      ? `на ${computeCompassDirectionRu(post.bearingDeg)}`
                                      : post.raionName ?? 'в области'}
                                  </span>
                                )}
                                <span className="font-mono-tabular text-slate-300 shrink-0">
                                  {formatSimTimeShort(post.simTimeMinutes)}
                                </span>
                              </div>
                            </div>
                          </div>
                        ))
                      )}
                      <div ref={chatEndRef} />
                    </div>
                  </>
                ) : (
                  <>
                    <div className="border-b border-[#1E2C3A] bg-[#17212B] px-3.5 py-2.5 space-y-2 shrink-0">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-bold text-white">{t.tgTitle}</span>
                        <div className="flex items-center gap-1.5">
                          {totalTelegramUnread > 0 && (
                            <button
                              type="button"
                              onClick={onMarkAllTelegramRead}
                              className="min-h-[36px] rounded-lg px-2.5 text-xs font-medium text-[#64B5F6] cursor-pointer"
                            >
                              {t.tgReadAll}
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => openSheet('none')}
                            aria-label={t.cancelBtn}
                            className="flex h-10 w-10 items-center justify-center rounded-xl text-slate-300 cursor-pointer"
                          >
                            <X className="h-4 w-4" />
                          </button>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 rounded-xl bg-[#0E1621] p-1 border border-[#242F3D]">
                        <button
                          type="button"
                          onClick={() => {
                            soundFx.playUiClick('tab');
                            onChangeTelegramCountryFilter('UA');
                          }}
                          className={`min-h-[38px] flex items-center justify-center gap-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                            telegramCountryFilter === 'UA'
                              ? 'bg-[#24A1DE] text-slate-950'
                              : 'text-slate-300'
                          }`}
                        >
                          <span>{t.tgUkraine}</span>
                          {telegramUnreadUa > 0 && (
                            <span
                              className={`rounded px-1.5 font-mono-tabular text-[10px] font-bold ${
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
                            onChangeTelegramCountryFilter('RU');
                          }}
                          className={`min-h-[38px] flex items-center justify-center gap-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                            telegramCountryFilter === 'RU'
                              ? 'bg-[#24A1DE] text-slate-950'
                              : 'text-slate-300'
                          }`}
                        >
                          <span>{t.tgRussia}</span>
                          {telegramUnreadRu > 0 && (
                            <span
                              className={`rounded px-1.5 font-mono-tabular text-[10px] font-bold ${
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
                        <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                        <input
                          type="text"
                          value={telegramSearch}
                          onChange={(e) => onChangeTelegramSearch(e.target.value)}
                          placeholder={
                            telegramCountryFilter === 'RU' ? t.tgSearchRu : t.tgSearchUa
                          }
                          className="w-full min-h-[40px] rounded-xl bg-[#242F3D] pl-9 pr-3 text-xs text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-[#24A1DE]"
                        />
                      </div>
                    </div>

                    <div className="tac-scroll flex-1 overflow-y-auto bg-[#17212B] divide-y divide-[#1E2C3A]/80">
                      {filteredChannels.map((ch) => {
                        const unread = telegramUnreadByOblast[ch.oblast] ?? 0;
                        const lastPost = findLastPost(telegramPosts, ch.oblast);
                        return (
                          <button
                            key={ch.oblast}
                            type="button"
                            onClick={() => {
                              soundFx.playUiClick('tap');
                              onOpenTelegramChannel(ch.oblast);
                            }}
                            className="flex w-full min-h-[58px] items-center gap-3 px-3.5 py-2 text-left active:bg-[#202B36] cursor-pointer"
                          >
                            <img
                              src={ch.avatarUrl}
                              alt={ch.title}
                              className="h-10 w-10 rounded-full object-cover border border-slate-600/50 shrink-0"
                            />
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center justify-between gap-2">
                                <span className="truncate text-xs font-semibold text-white">
                                  {ch.title}
                                </span>
                                {lastPost && (
                                  <span className="font-mono-tabular text-[10.5px] text-slate-400 shrink-0">
                                    {formatSimTimeShort(lastPost.simTimeMinutes)}
                                  </span>
                                )}
                              </div>
                              <div className="flex items-center justify-between gap-2 mt-0.5">
                                <span className="truncate text-[11px] text-slate-300">
                                  {lastPost
                                    ? lastPost.text.replace(/\n+/g, ' · ')
                                    : `${ch.isNational ? ch.shortTitle : ch.oblast} · тихо`}
                                </span>
                                {unread > 0 && (
                                  <span className="flex h-5 min-w-5 items-center justify-center rounded-md bg-[#2AABEE] px-1.5 font-mono-tabular text-[10px] font-bold text-slate-950 shrink-0">
                                    {unread}
                                  </span>
                                )}
                              </div>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </>
                )}
              </div>
            )}

            {activeSheet === 'stats' && (
              <>
                <div className="flex items-center justify-between gap-2 border-b border-white/10 bg-[#0E1929] px-4 py-2.5 shrink-0">
                  <div>
                    <div className="text-[10px] font-mono-tabular uppercase tracking-wider text-emerald-300">
                      {t.statsDrawerTitle}
                    </div>
                    <h2 className="text-sm font-bold text-slate-100">
                      {t.pvoSummaryTab} · {t.journalTab}
                    </h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => openSheet('none')}
                    aria-label={t.cancelBtn}
                    className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/15 bg-[#152335] text-slate-200 cursor-pointer"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                <div className="grid grid-cols-2 border-b border-white/10 bg-[#0D1827] divide-x divide-white/10 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      soundFx.playUiClick('tab');
                      setStatsTab('stats');
                    }}
                    className={`min-h-[44px] flex items-center justify-center gap-1.5 text-xs font-bold cursor-pointer ${
                      statsTab === 'stats'
                        ? 'bg-emerald-500/20 text-emerald-100 border-b-2 border-emerald-400'
                        : 'text-slate-400'
                    }`}
                  >
                    <BarChart3 className="h-4 w-4" />
                    <span>{t.pvoSummaryTab}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      soundFx.playUiClick('tab');
                      setStatsTab('log');
                    }}
                    className={`min-h-[44px] flex items-center justify-center gap-1.5 text-xs font-bold cursor-pointer ${
                      statsTab === 'log'
                        ? 'bg-sky-500/20 text-sky-100 border-b-2 border-sky-400'
                        : 'text-slate-400'
                    }`}
                  >
                    <ScrollText className="h-4 w-4" />
                    <span>
                      {t.journalTab} ({visibleJournalEntries.length})
                    </span>
                  </button>
                </div>

                {statsTab === 'stats' ? (
                  <div className="tac-scroll flex-1 overflow-y-auto p-3.5 md:p-4 space-y-3">
                    <div className="border border-emerald-400/25 rounded-xl bg-[#0D1827]/95 p-3 space-y-2 shadow-sm">
                      <div className="flex items-baseline justify-between gap-2">
                        <span className="text-[11px] uppercase tracking-wider text-slate-300 font-bold">
                          {t.pvoEfficiency}
                        </span>
                        <span className="font-mono-tabular text-lg font-bold text-emerald-300">
                          {interceptAccuracyPct}%
                        </span>
                      </div>
                      <div className="h-1.5 w-full rounded-full bg-slate-800 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-teal-300 transition-all"
                          style={{ width: `${interceptAccuracyPct}%` }}
                        />
                      </div>
                      <div className="flex items-center justify-between text-[11px] font-mono-tabular text-slate-300">
                        <span>
                          {t.interceptedCount}:{' '}
                          <strong className="text-emerald-300">{stats.intercepts}</strong>
                        </span>
                        <span>
                          {t.missesCount}:{' '}
                          <strong className="text-amber-300">{stats.misses}</strong>
                        </span>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 md:grid-cols-4 border border-white/12 rounded-xl bg-[#0D1827]/95 divide-x divide-y divide-white/10 overflow-hidden shadow-sm">
                      <div className="p-3">
                        <div className="text-[11px] text-slate-400">{t.totalLaunches}</div>
                        <div className="font-mono-tabular text-lg font-bold text-slate-100">
                          {stats.totalLaunches}
                        </div>
                      </div>
                      <div className="p-3">
                        <div className="text-[11px] text-slate-400">{t.shotDownInAir}</div>
                        <div className="font-mono-tabular text-lg font-bold text-emerald-300">
                          {stats.intercepts}
                        </div>
                      </div>
                      <div className="p-3">
                        <div className="text-[11px] text-slate-400">{t.impactsExplosions}</div>
                        <div className="font-mono-tabular text-lg font-bold text-rose-300">
                          {stats.explosions}
                        </div>
                      </div>
                      {gameMode === 'ai' ? (
                        <div className="p-3">
                          <div className="text-[11px] text-slate-400">{t.integrityLabel}</div>
                          <div className="font-mono-tabular text-lg font-bold text-amber-300">
                            {buildingsIntegrityPct}%
                          </div>
                        </div>
                      ) : (
                        <div className="p-3">
                          <div className="text-[11px] text-slate-400">{t.destroyedUnitsLabel}</div>
                          <div className="font-mono-tabular text-lg font-bold text-sky-300">
                            {stats.destroyedByStrikes}
                          </div>
                        </div>
                      )}
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      <div className="border border-sky-400/20 rounded-xl bg-[#0D1827]/95 divide-y divide-white/10 overflow-hidden shadow-sm">
                        <div className="flex items-center justify-between px-3 py-2 text-xs">
                          <span className="font-semibold text-slate-100 flex items-center gap-1.5">
                            <Radar className="h-3.5 w-3.5 text-sky-300" />
                            <span>{t.radarPicture}</span>
                          </span>
                          <strong className="font-mono-tabular text-sky-300">
                            {stats.activeFlights}
                          </strong>
                        </div>
                        <div className="flex items-center justify-between px-3 py-1.5 text-xs">
                          <span className="text-slate-400">{t.uavsWord}</span>
                          <span className="font-mono-tabular text-amber-300">
                            {stats.activeDrones}
                          </span>
                        </div>
                        <div className="flex items-center justify-between px-3 py-1.5 text-xs">
                          <span className="text-slate-400">{t.missilesAndKabWord}</span>
                          <span className="font-mono-tabular text-rose-300">
                            {stats.activeMissiles}
                          </span>
                        </div>
                        <div className="flex items-center justify-between px-3 py-1.5 text-xs">
                          <span className="text-slate-400">{t.aviationWord}</span>
                          <span className="font-mono-tabular text-slate-200">
                            {stats.activeAircraft}
                          </span>
                        </div>
                      </div>

                      <div className="border border-emerald-400/20 rounded-xl bg-[#0D1827]/95 divide-y divide-white/10 overflow-hidden shadow-sm">
                        <div className="flex justify-between px-3 py-2 text-xs">
                          <span className="text-slate-400">{t.objectsInOrder}</span>
                          <strong className="font-mono-tabular text-emerald-300">
                            {alivePlayerBuildings.length} ({buildingsIntegrityPct}%)
                          </strong>
                        </div>
                        {gameMode === 'ai' && (
                          <div className="flex justify-between px-3 py-2 text-xs">
                            <span className="text-slate-400">{t.enemyObjectsShort}</span>
                            <strong className="font-mono-tabular text-rose-300">
                              {aliveAiEnemyBuildings.length}
                            </strong>
                          </div>
                        )}
                        <div className="flex justify-between px-3 py-2 text-xs">
                          <span className="text-slate-400">{t.pvoAndRadars}</span>
                          <strong className="font-mono-tabular text-emerald-300">
                            {alivePlayerAirDefenses.length}
                            {(damagedPvosCount > 0 || lowAmmoPvosCount > 0) && (
                              <span className="text-amber-300">
                                {' '}
                                ({damagedPvosCount > 0 ? `${damagedPvosCount} ${t.damagedShort}` : ''}
                                {damagedPvosCount > 0 && lowAmmoPvosCount > 0 ? ' · ' : ''}
                                {lowAmmoPvosCount > 0 ? `${lowAmmoPvosCount} ${t.noAmmoShort}` : ''})
                              </span>
                            )}
                          </strong>
                        </div>
                        {gameMode === 'ai' && (
                          <div className="flex justify-between px-3 py-2 text-xs">
                            <span className="text-slate-400">{t.incomeFromObjects}</span>
                            <strong className="font-mono-tabular text-amber-300">
                              +${aiIncomePerSec}
                              {t.perSecShort}
                            </strong>
                          </div>
                        )}
                        <div className="flex justify-between px-3 py-2 text-xs">
                          <span className="text-slate-400">{t.alertsDroneMissile}</span>
                          <strong className="font-mono-tabular">
                            <span className="text-yellow-300">{stats.droneAlertRaions}</span>
                            {' / '}
                            <span className="text-rose-400">{stats.missileAlertRaions}</span>
                          </strong>
                        </div>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="flex-1 flex flex-col min-h-0">
                    <div className="flex items-center justify-between gap-1.5 px-3 py-2 border-b border-slate-800 bg-[#070B12] shrink-0">
                      <div className="flex items-center gap-1 min-w-0 overflow-x-auto">
                        {(
                          [
                            { id: 'all', label: t.filterAll },
                            { id: 'intercept', label: t.filterIntercepts },
                            { id: 'impact', label: t.filterImpacts },
                            { id: 'miss', label: t.filterMisses },
                            { id: 'launch', label: t.filterLaunches },
                          ] as Array<{
                            id: 'all' | 'intercept' | 'impact' | 'miss' | 'launch';
                            label: string;
                          }>
                        ).map((f) => (
                          <button
                            key={f.id}
                            type="button"
                            onClick={() => {
                              soundFx.playUiClick('tab');
                              setJournalFilter(f.id);
                            }}
                            className={`min-h-[34px] px-2.5 text-[11px] font-medium rounded-xs whitespace-nowrap cursor-pointer transition-colors ${
                              journalFilter === f.id
                                ? 'bg-sky-500/20 text-sky-200 border border-sky-500/45'
                                : 'text-slate-400 border border-transparent'
                            }`}
                          >
                            {f.label}
                          </button>
                        ))}
                      </div>
                      {eventLog.length > 0 && (
                        <button
                          type="button"
                          onClick={onClearEventLog}
                          className="min-h-[34px] rounded-xs border border-slate-800 bg-[#0E1726] px-2.5 text-[11px] font-medium text-slate-300 whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          {t.clearBtn}
                        </button>
                      )}
                    </div>

                    <div className="tac-scroll flex-1 overflow-y-auto divide-y divide-slate-800/80">
                      {visibleJournalEntries.length === 0 ? (
                        <p className="p-4 text-xs text-slate-400 leading-relaxed">
                          {t.journalEmpty}
                        </p>
                      ) : (
                        visibleJournalEntries.map((ev) => {
                          const spec = getMunitionLocalized(ev.munitionId, lang);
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
                            <div key={ev.id} className="flex items-start gap-2.5 px-3.5 py-2.5">
                              <span className="font-mono-tabular text-[11px] font-semibold text-slate-400 pt-0.5 shrink-0">
                                {formatSimTimeShort(ev.simTimeMinutes)}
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
                        })
                      )}
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      )}

      {/* 6b. Mobile & Tablet Frontline Bottom Control Dock & Combat Toast */}
      {gameMode === 'frontline' && (
        <div className="pointer-events-none fixed bottom-3 left-2.5 right-2.5 z-25 flex flex-col items-center gap-2 md:left-1/2 md:right-auto md:-translate-x-1/2 md:w-[min(94vw,660px)]">
          {(frontlineBanner || frontlineStats?.activeTerrainHint) && (
            <div className="flex items-center gap-1.5 rounded-xl border border-amber-400/45 bg-[#0D1726]/95 backdrop-blur-md px-3 py-1.5 text-[11px] font-medium text-amber-200 shadow-xl max-w-full">
              <Swords className="h-3.5 w-3.5 text-amber-300 shrink-0" />
              <span className="truncate">
                {frontlineBanner?.message ?? frontlineStats?.activeTerrainHint}
              </span>
            </div>
          )}

          <div className="pointer-events-auto w-full rounded-2xl border border-sky-400/25 bg-[#0B1624]/95 backdrop-blur-md p-2 shadow-[0_14px_38px_rgba(0,0,0,0.68)]">
            <div className="flex flex-wrap items-center justify-between gap-1.5">
              {/* Tool Switch: Draw vs Pan */}
              <div className="flex items-center gap-1 rounded-xl border border-white/12 bg-[#08101A]/90 p-1">
                <button
                  type="button"
                  onClick={() => {
                    soundFx.playUiClick('tab');
                    onChangeFrontlineMobileTool?.('draw');
                  }}
                  className={`flex min-h-[44px] items-center gap-1.5 rounded-lg px-2.5 text-xs font-bold transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                    frontlineMobileTool === 'draw'
                      ? 'bg-sky-400 text-slate-950 shadow'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  <PenLine className="h-4 w-4 shrink-0" />
                  <span>{t.frontlineDrawBtn}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    soundFx.playUiClick('tab');
                    onChangeFrontlineMobileTool?.('pan');
                  }}
                  className={`flex min-h-[44px] items-center gap-1.5 rounded-lg px-2.5 text-xs font-bold transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                    frontlineMobileTool === 'pan'
                      ? 'bg-emerald-400 text-slate-950 shadow'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  <Hand className="h-4 w-4 shrink-0" />
                  <span>{t.frontlinePanBtn}</span>
                </button>
              </div>

              {/* Faction Switcher */}
              <div className="flex items-center gap-1 rounded-xl border border-white/12 bg-[#08101A]/90 p-1">
                <button
                  type="button"
                  onClick={() => {
                    soundFx.playUiClick('tab');
                    onChangeFrontlineFaction?.('blue');
                  }}
                  className={`min-h-[44px] rounded-lg px-2.5 text-xs font-bold transition-all whitespace-nowrap shrink-0 cursor-pointer ${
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
                    onChangeFrontlineFaction?.('red');
                  }}
                  className={`min-h-[44px] rounded-lg px-2.5 text-xs font-bold transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                    frontlineFaction === 'red'
                      ? 'bg-rose-500 text-white shadow'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  {t.frontlineRedLabel}
                </button>
              </div>

              {/* Speed Controls */}
              <div className="flex items-center gap-1 rounded-xl border border-white/12 bg-[#08101A]/90 p-1">
                <button
                  type="button"
                  onClick={() => {
                    soundFx.playUiClick('tab');
                    onToggleFrontlinePaused?.();
                  }}
                  aria-label={frontlinePaused ? t.resumeBtn : t.pauseBtn}
                  className={`flex min-h-[44px] w-[44px] items-center justify-center rounded-lg transition-all cursor-pointer ${
                    frontlinePaused
                      ? 'bg-amber-400 text-slate-950 shadow'
                      : 'text-slate-300 hover:text-white hover:bg-white/10'
                  }`}
                >
                  {frontlinePaused ? (
                    <Play className="h-4 w-4 fill-current" />
                  ) : (
                    <Pause className="h-4 w-4" />
                  )}
                </button>
                {([1, 2, 5] as FrontlineSpeed[]).map((spd) => (
                  <button
                    key={spd}
                    type="button"
                    onClick={() => {
                      soundFx.playUiClick('tab');
                      if (frontlinePaused) {
                        onToggleFrontlinePaused?.();
                      }
                      onChangeFrontlineSpeed?.(spd);
                    }}
                    className={`min-h-[44px] min-w-[40px] rounded-lg px-2 font-mono-tabular text-xs font-bold transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                      !frontlinePaused && frontlineSpeed === spd
                        ? 'bg-sky-400 text-slate-950 shadow'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    {spd}×
                  </button>
                ))}
                <div className="mx-1 h-5 w-px bg-white/10" aria-hidden="true" />
                <span className="px-1.5 font-mono-tabular text-[11px] font-bold text-amber-200 whitespace-nowrap">
                  {t.frontlineGameDayLabel} {frontlineStats?.gameDay ?? 1} ·{' '}
                  {String(frontlineStats?.gameHour ?? 0).padStart(2, '0')}:
                  {String(frontlineStats?.gameMinute ?? 0).padStart(2, '0')}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    soundFx.playUiClick('tab');
                    onAdvanceFrontlineDay?.();
                  }}
                  title="+1 игровой день"
                  className="min-h-[44px] rounded-lg border border-emerald-400/35 bg-emerald-500/15 px-2 font-mono-tabular text-xs font-bold text-emerald-200 hover:bg-emerald-500/30 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  +1д
                </button>
              </div>
            </div>

            {/* Grey Zone Width & Capture Duration Sliders */}
            <div className="mt-2 grid grid-cols-2 gap-2 border-t border-white/10 pt-2">
              <label className="flex flex-col gap-1 rounded-lg border border-white/10 bg-[#08101A]/90 px-2.5 py-1.5">
                <div className="flex items-center justify-between text-[11px] font-medium text-slate-300">
                  <span>{t.frontlineGreyWidthLabel}</span>
                  <span className="font-mono-tabular font-bold text-slate-100">
                    {frontlineGreyWidthKm.toFixed(1)} {t.kmShort}
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={6}
                  step={0.5}
                  value={frontlineGreyWidthKm}
                  onChange={(e) => onChangeFrontlineGreyWidthKm?.(Number(e.target.value))}
                  className="w-full accent-slate-300 cursor-pointer"
                />
              </label>
              <label className="flex flex-col gap-1 rounded-lg border border-white/10 bg-[#08101A]/90 px-2.5 py-1.5">
                <div className="flex items-center justify-between text-[11px] font-medium text-slate-300">
                  <span>{t.frontlineCaptureTimeLabel}</span>
                  <span className="font-mono-tabular font-bold text-sky-300">
                    {frontlineCaptureDurationSec}{t.secShort}
                  </span>
                </div>
                <input
                  type="range"
                  min={1}
                  max={15}
                  step={1}
                  value={frontlineCaptureDurationSec}
                  onChange={(e) => onChangeFrontlineCaptureDurationSec?.(Number(e.target.value))}
                  className="w-full accent-sky-400 cursor-pointer"
                />
              </label>
            </div>

            {/* Mobile Undo / Redo for territory capture */}
            <div className="mt-2 flex items-center gap-1.5 border-t border-white/10 pt-2">
              <button
                type="button"
                disabled={!frontlineCanUndo}
                onClick={() => {
                  soundFx.playUiClick('tab');
                  onFrontlineUndo?.();
                }}
                className="flex flex-1 min-h-[38px] items-center justify-center gap-1.5 rounded-lg border border-white/12 bg-[#08101A]/90 px-2.5 text-xs font-semibold text-slate-200 disabled:opacity-40 cursor-pointer"
              >
                <Undo2 className="h-3.5 w-3.5" />
                <span>Назад</span>
              </button>
              <button
                type="button"
                disabled={!frontlineCanRedo}
                onClick={() => {
                  soundFx.playUiClick('tab');
                  onFrontlineRedo?.();
                }}
                className="flex flex-1 min-h-[38px] items-center justify-center gap-1.5 rounded-lg border border-white/12 bg-[#08101A]/90 px-2.5 text-xs font-semibold text-slate-200 disabled:opacity-40 cursor-pointer"
              >
                <Redo2 className="h-3.5 w-3.5" />
                <span>Повтор</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 7. Mobile & Tablet Game Over / Victory Modal */}
      {gameScreen === 'gameover' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#090D12]/80 backdrop-blur-xs p-4">
          <div
            className={`w-full max-w-sm md:max-w-md rounded-2xl border bg-[#0E1826]/98 shadow-2xl overflow-hidden ${
              aiOutcome === 'victory' ? 'border-emerald-400/55' : 'border-rose-500/50'
            }`}
          >
            <SubmenuChristmasTrim />
            <div className="flex items-center gap-3 border-b border-white/10 px-4 py-3.5 bg-[#0B131F]">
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
            <div className="p-4 space-y-3.5">
              <div className="grid grid-cols-2 rounded-xl border border-white/12 bg-[#0A1320] divide-x divide-y divide-white/10 text-center">
                <div className="p-2.5">
                  <div className="text-[11px] text-slate-400">{t.wavesRepelled}</div>
                  <div className="font-mono-tabular text-lg font-bold text-sky-300">
                    {aiWaveNumber}
                  </div>
                </div>
                <div className="p-2.5">
                  <div className="text-[11px] text-slate-400">{t.shotDownPvo}</div>
                  <div className="font-mono-tabular text-lg font-bold text-emerald-300">
                    {stats.intercepts}
                  </div>
                </div>
                <div className="p-2.5">
                  <div className="text-[11px] text-slate-400">{t.pvoAccuracy}</div>
                  <div className="font-mono-tabular text-lg font-bold text-slate-100">
                    {interceptAccuracyPct}%
                  </div>
                </div>
                <div className="p-2.5">
                  <div className="text-[11px] text-slate-400">{t.simTimeLabel}</div>
                  <div className="font-mono-tabular text-xs font-bold text-amber-300">
                    <LiveSimClock mode="time" lang={lang} fallbackMinutes={simTimeMinutes} />
                  </div>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={onStartAiAgain}
                  className="min-h-[48px] flex items-center justify-center gap-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-sm cursor-pointer"
                >
                  <RotateCcw className="h-4 w-4" />
                  <span>{t.restartShortBtn}</span>
                </button>
                <button
                  type="button"
                  onClick={onReturnToMenu}
                  className="min-h-[48px] rounded-xl border border-white/15 bg-[#162233] text-slate-100 font-semibold text-sm cursor-pointer"
                >
                  {t.toMenuBtn}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
});
