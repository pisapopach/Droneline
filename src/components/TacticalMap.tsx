import { memo, useEffect, useRef, useState } from 'react';
import type { Position } from 'geojson';
import L from 'leaflet';
import { LocateFixed, Minus, Plus } from 'lucide-react';
import {
  AIR_DEFENSE_BY_ID,
  BUILDING_BY_ID,
  DTEK_RANGE_KM,
  FIRE_STATION_RANGE_KM,
  HUB_SUBSTATION_FEED_KM,
  MUNITION_BY_ID,
  POWER_PLANT_FEED_KM,
  SUBSTATION_SUPPLY_KM,
  type AirDefenseId,
  type AltitudeMode,
  type BuildingId,
  type FlightProfile,
  type MunitionId,
} from '../data/munitions';
import {
  RUSSIAN_AIRCRAFT_BY_ID,
  type RussianAircraftId,
} from '../data/airfields';
import {
  INITIAL_AI_BUILDINGS,
  buildDynamicAiRedirectWaypoints,
  type AiAirfieldSortieOrder,
  type AiWaveStrikeOrder,
} from '../data/aiScenario';
import {
  NATIONAL_RU_OBLAST_KEY,
  NATIONAL_UA_OBLAST_KEY,
  RUSSIA_SETTLEMENTS,
  UKRAINE_SETTLEMENTS,
  computeCompassDirectionRu,
  computeObjectStrikeCasualties,
  findNearestSettlementInfo,
  findNearestTelegramChannelByCountry,
  findProjectedCityAlongCourse,
  getTelegramChannelByOblast,
  resolveTelegramChannelForRegion,
  type TelegramAlertSubtype,
  type TelegramCountryOblastSummary,
  type TelegramFirefighterStage,
  type TelegramIntelEventKind,
  type TelegramTargetGroup,
} from '../utils/telegramIntel';
import {
  computeBearingDeg,
  getAllowedTileClipPolygons,
  getTerritoryAt,
  haversineDistanceKm,
  interpolatePath,
  inverseMaskGeoJson,
  isBlackOrAzovSeaPoint,
  isFlightPathAllowed,
  isFlightPathInTerritory,
  resolveAirspaceBypassRoute,
  resolveDomesticBypassRoute,
  russiaGeoJson,
  theaterNeighborGeoJson,
  ukraineGeoJson,
  type TerritoryCode,
} from '../utils/geoBoundaries';
import type { SearchPinState } from '../utils/settlementSearch';
import {
  CONTROLLED_UA_RAION_IDS,
  computeRaionThreatLevels,
  getAlertBoundaryArcs,
  getRaionAt,
  getRaionMetaById,
  russiaRegionsGeoJson,
  ukraineDisplayRaionsGeoJson,
  ukraineOblastsGeoJson,
  type AlertBoundaryArc,
  type RaionMeta,
  type ThreatLevel,
} from '../utils/raionAlerts';
import {
  computePowerGridState,
  normalizeUkraineOblastName,
  type PowerGridState,
} from '../utils/powerGrid';
import {
  prewarmTheaterOverviewTiles,
  SmoothCachedTileLayer,
  transformDarkGrayLabelsToLight,
  transformDarkGrayToNightCityLights,
} from '../utils/smoothTileLayer';
import {
  buildThreateningPvoCircles,
  computeAiEvadePvoRoute,
  computeDynamicMidFlightBypass,
  getAiSalvoFanOptions,
  type AiRouteOptions,
} from '../utils/aiRoutePlanner';
import {
  FRONTLINE_DATE_LABEL,
  getFrontlineZoneAt,
  isFactionPlacementAllowed,
  isFactionTargetAllowed,
  uaRuBorderGeoJson,
  unifiedOccupiedGeoJson,
  type FrontlineZoneStatus,
} from '../utils/frontline2026';
import {
  advanceFrontlineOneDay,
  commitOffensiveStroke,
  computeFrontlineStats,
  createInitialFrontlineState,
  evaluateWaveFieldPolys,
  getPolyCoordsList,
  isStrokeStartNearFactionBorder,
  setFrontlineGreyWidth,
  stepFrontlineState,
  type FrontlineCombatEvent,
  type FrontlineFaction,
  type FrontlineSpeed,
  type FrontlineState,
  type FrontlineStats,
} from '../utils/frontlineEngine';
import { cloneFrontlineStateSnapshot } from '../editor/CommandManager';
import {
  AIRFIELD_RUNWAY_TILT_RAD,
  computeBallisticClimbLiftPx,
  computeGroundObjectZoomScale,
  createExplosionParticles,
  drawAirDefenseUnit,
  drawAirfield,
  drawAirInterceptBurst,
  drawBuilding,
  drawCrashingTarget,
  drawDtekRepairBeam,
  drawDtekRepairTruck,
  drawExplosion,
  drawFallingBomb,
  drawFireTruck,
  drawFlyingCarrierAircraft,
  drawFlyingMunition,
  drawLauncher,
  drawMissileSmokeTrail,
  drawPowerTransmissionLink,
  drawPvoLaunchPlume,
  drawSamInterceptor,
  drawSatelliteCityLights,
  drawWaterSprayStream,
  getAirfieldRunwayHalfLengthPx,
  warmupExplosionVfx,
  warmupFireVfx,
  type ActiveExplosion,
  type MissileSmokeKind,
  type NightCityLightNode,
} from '../utils/canvasRenderers';
import { soundFx } from '../utils/soundFx';
import { formatSimTimeShort, getSimClockHours, getUiText, type AppLang } from '../utils/i18n';
import {
  UAV_MAX_ALTITUDE_M,
  UAV_MAX_DIVE_SPEED_KMH,
  UAV_MAX_PISTON_SPEED_KMH,
  altitudeMetersToMode,
  altitudeModeToDefaultMeters,
  buildCurvedWindingUavRoute,
  computePurePursuitGoal,
  createInitialUavAutopilot,
  formatUavTelemetryLine,
  isFlyingWingAutopilotMunition,
  smoothPolylineBezierCorners,
  stepUavAutopilot,
  type UavAutopilotState,
  type UavFlightStatus,
} from '../utils/uavAutopilot';

export type PendingPlacement =
  | { kind: 'strike'; id: MunitionId }
  | { kind: 'pvo'; id: AirDefenseId }
  | { kind: 'infra'; id: BuildingId }
  | { kind: 'airfield' }
  | { kind: 'airfield-ua' }
  | { kind: 'ship' };

export interface AiIntelUpdateEntry {
  id: string;
  isRevealed: boolean;
  intelStale?: boolean;
  reconDestroyedConfirmed?: boolean;
  reconRemainingSec?: number;
  lastSeenAtSimMin?: number;
  lastSeenLat?: number;
  lastSeenLng?: number;
}

export interface AiPlayerDiscoveryEntry {
  id: string;
  isRevealedToAi: boolean;
}

export interface AiIntelPatch {
  buildings?: AiIntelUpdateEntry[];
  airDefenses?: AiIntelUpdateEntry[];
  airfields?: AiIntelUpdateEntry[];
  launchers?: AiIntelUpdateEntry[];
  playerBuildings?: AiPlayerDiscoveryEntry[];
  playerAirDefenses?: AiPlayerDiscoveryEntry[];
  playerAirfields?: AiPlayerDiscoveryEntry[];
  playerLaunchers?: AiPlayerDiscoveryEntry[];
}

export interface AirfieldOrderItem {
  id: string;
  kind: 'aircraft' | 'missile';
  itemId: string;
  quantity: number;
  durationSec: number;
  remainingSec: number;
}

export interface FerriedArrivalEntry {
  aircraftId: RussianAircraftId;
  fromAirfieldId: string;
  fromAirfieldName: string;
  count: number;
}

export interface PlacedAirfield {
  id: string;
  name: string;
  presetId?: string;
  faction?: 'RU' | 'UA';
  lat: number;
  lng: number;
  selectedAircraftId: RussianAircraftId;
  availableAircraftIds?: RussianAircraftId[];
  salvoCount: number;
  hangarAircraft?: Partial<Record<RussianAircraftId, number>>;
  missileStock?: Partial<Record<MunitionId, number>>;
  productionQueue?: AirfieldOrderItem[];
  ferriedArrivals?: FerriedArrivalEntry[];
  isAi?: boolean;
  isRevealed?: boolean;
  reconRemainingSec?: number;
  isRevealedToAi?: boolean;
  lastSeenAtSimMin?: number;
  lastSeenLat?: number;
  lastSeenLng?: number;
}

export interface PlacedLauncher {
  id: string;
  munitionId: MunitionId;
  lat: number;
  lng: number;
  ammo: number;
  maxAmmo: number;
  lastLaunchAt: number;
  headingDeg: number;
  isAi?: boolean;
  isNavalShip?: boolean;
  factionOverride?: 'UA' | 'RU';
  isRevealed?: boolean;
  reconRemainingSec?: number;
  isRevealedToAi?: boolean;
  lastSeenAtSimMin?: number;
  lastSeenLat?: number;
  lastSeenLng?: number;
}

export interface PlacedAirDefense {
  id: string;
  airDefenseId: AirDefenseId;
  lat: number;
  lng: number;
  ammo: number;
  maxAmmo: number;
  hp: number;
  maxHp: number;
  headingDeg: number;
  isAi?: boolean;
  isRevealed?: boolean;
  intelStale?: boolean;
  reconDestroyedConfirmed?: boolean;
  reconRemainingSec?: number;
  isRevealedToAi?: boolean;
  lastSeenAtSimMin?: number;
  lastSeenLat?: number;
  lastSeenLng?: number;
  isDecoy?: boolean;
  decoyPopped?: boolean;
  fireDisabled?: boolean;
}

export interface PlacedBuilding {
  id: string;
  buildingId: BuildingId;
  lat: number;
  lng: number;
  hp: number;
  maxHp: number;
  level?: 1 | 2 | 3;
  isAi?: boolean;
  isRevealed?: boolean;
  reconRemainingSec?: number;
  isRevealedToAi?: boolean;
  lastSeenAtSimMin?: number;
  lastSeenLat?: number;
  lastSeenLng?: number;
}

export interface RoutePoint {
  lat: number;
  lng: number;
}

export interface ActiveFlight {
  id: string;
  launcherId: string;
  munitionId: MunitionId;
  targetBuildingId?: string;
  targetPvoId?: string;
  lowAltitude?: boolean;
  altitudeMode?: AltitudeMode;
  climbAtProgress?: number;
  postClimbAltitudeMode?: AltitudeMode;
  manualSteering?: boolean;
  lastSteadyHeadingDeg?: number;
  pendingCourseReportAtSec?: number;
  reportedOblasts?: Record<string, true>;
  lastTelegramAtSec?: number;
  lastTelegramRaion?: string;
  lastTelegramTransitOblast?: string;
  lastTelegramTargetCity?: string;
  lastTelegramCount?: number;
  nextTelegramCheckAtSec?: number;
  pendingTelegramEvent?: TelegramIntelEventKind;
  waypoints: RoutePoint[]; // smoothed route points [start, ..., end]
  rawWaypoints: RoutePoint[]; // original clicked waypoints for turn markers
  segmentIndex: number;
  segmentProgress: number;
  lat: number;
  lng: number;
  bearingDeg: number;
  visualHeadingDeg: number;
  totalDistanceKm: number;
  coveredKm: number;
  lifetimeFlownKm?: number;
  ageSec: number;
  trail: RoutePoint[];
  bombDropThresholds?: number[];
  bombsDroppedCount?: number;
  kabReleaseDone?: boolean;
  kabTargetPoint?: RoutePoint;
  kabTargetBuildingId?: string;
  kabTargetPvoId?: string;
  returnWaypoints?: RoutePoint[];
  isReturnToBase?: boolean;
  carrierAircraftId?: RussianAircraftId;
  carrierMissileId?: MunitionId;
  carrierMissileCount?: number;
  carrierMissileWaypoints?: RoutePoint[];
  airfieldId?: string;
  isAiStrike?: boolean;
  factionOverride?: 'UA' | 'RU';
  midFlightRedirectDone?: boolean;
  isInterceptorPatrol?: boolean;
  patrolCenter?: RoutePoint;
  patrolRadiusKm?: number;
  patrolRemainingSec?: number;
  interceptorAmmo?: number;
  interceptorMaxAmmo?: number;
  interceptorFireCooldownSec?: number;
  chasingDroneFlightId?: string;
  lockOnTargetId?: string;
  lockOnSec?: number;
  isFerryFlight?: boolean;
  ferryTargetAirfieldId?: string;
  ferryTargetAirfieldName?: string;
  hasRunwayTakeoff?: boolean;
  hasRunwayLanding?: boolean;
  takeoffCompleted?: boolean;
  postTakeoffSec?: number;
  takeoffExitSpeedKmPerSec?: number;
  heliBurstRemaining?: number;
  heliBurstTargetId?: string;
  heliBulletTimerSec?: number;
  currentSpeedKmPerSec?: number;
  aiEvadePvo?: boolean;
  autoEvadeRoute?: boolean;
  preferEvadeSide?: -1 | 1;
  nextDynamicEvadeAtSec?: number;
  reconLoiterRemainingSec?: number;
  aiAutonomousHunt?: boolean;
  aiHuntState?: 'patrol' | 'attack' | 'fallback_strike';
  aiHuntElapsedSec?: number;
  aiHuntMaxSec?: number;
  aiHuntNextScanAtSec?: number;
  uavPhysics?: UavAutopilotState;
}

interface FallingBomb {
  id: string;
  lat: number;
  lng: number;
  headingDeg: number;
  age: number;
  fallDuration: number;
  munitionId: MunitionId;
  targetBuildingId?: string;
  targetPvoId?: string;
  isAiStrike?: boolean;
}

interface SamInterceptor {
  id: string;
  pvoId: string;
  airDefenseId: AirDefenseId;
  targetFlightId: string;
  lat: number;
  lng: number;
  bearingDeg: number;
  visualHeadingDeg: number;
  speedKmPerSec: number;
  isGun: boolean;
  isAi?: boolean;
  isFromAircraft?: boolean;
  isHeliBullet?: boolean;
  munitionId?: MunitionId;
  accentColor: string;
  trail: RoutePoint[];
  ageSec?: number;
  missed?: boolean;
  overshootAge?: number;
}

interface InterceptBurst {
  id: string;
  lat: number;
  lng: number;
  age: number;
  duration: number;
  isMiss?: boolean;
  isSelfDestruct?: boolean;
  confirmed?: boolean;
  pvoShortName?: string;
  targetShortName?: string;
  accentColor?: string;
  rotationRad?: number;
  flipX?: boolean;
}

interface CrashingTarget {
  id: string;
  munitionId: MunitionId;
  carrierAircraftId?: RussianAircraftId;
  crashMode: 'spin-drop' | 'damaged-glide';
  lat: number;
  lng: number;
  bearingDeg: number;
  visualHeadingDeg: number;
  baseHeadingDeg: number;
  spinRateDegPerSec: number;
  turnDriftDegPerSec: number;
  forwardSpeedKmPerSec: number;
  startLiftPx: number;
  fallDurationSec: number;
  ageSec: number;
  trail: Array<{ lat: number; lng: number; altPx: number }>;
  seed: number;
}

interface FireTruckEntity {
  id: string;
  stationId: string;
  targetBuildingId: string | null;
  state: 'to-fire' | 'spraying' | 'returning';
  lat: number;
  lng: number;
  headingDeg: number;
  standoffAngleRad: number;
  isAi?: boolean;
}

interface PendingBuildingRescueReport {
  idBase: string;
  buildingId: BuildingId;
  buildingShortName: string;
  munitionId: MunitionId;
  oblast: string;
  raionName?: string;
  nearCity: string;
  isDestroyed: boolean;
  isNight: boolean;
  targetKilled: number;
  targetWounded: number;
  reportedKilled: number;
  reportedWounded: number;
  stage: 0 | 1 | 2 | 3;
  firstSprayAtSimSec: number | null;
  lastReportAtSimSec: number;
}

interface DtekTruckEntity {
  id: string;
  depotId: string;
  targetBuildingId: string | null;
  state: 'to-site' | 'repairing' | 'returning';
  lat: number;
  lng: number;
  headingDeg: number;
  standoffAngleRad: number;
  isAi?: boolean;
}

interface PvoLaunchPlume {
  id: string;
  airDefenseId?: AirDefenseId;
  lat: number;
  lng: number;
  angleDeg: number;
  age: number;
  duration: number;
  isGun: boolean;
  isSmallBullet: boolean;
  accentColor: string;
  isBallistic?: boolean;
  isNavalVls?: boolean;
}

interface ScheduledRouteSalvo {
  launcherId: string;
  munitionId: MunitionId;
  targetBuildingId?: string;
  targetPvoId?: string;
  lowAltitude?: boolean;
  altitudeMode?: AltitudeMode;
  climbAtProgress?: number;
  postClimbAltitudeMode?: AltitudeMode;
  kabTargetPoint?: RoutePoint;
  kabTargetBuildingId?: string;
  kabTargetPvoId?: string;
  returnWaypoints?: RoutePoint[];
  startPoint?: RoutePoint;
  isAirLaunched?: boolean;
  isAiStrike?: boolean;
  factionOverride?: 'UA' | 'RU';
  waypoints: RoutePoint[];
  rawWaypoints: RoutePoint[];
  totalDistanceKm: number;
  bearingDeg: number;
  delayRemainingSec: number;
  aiEvadePvo?: boolean;
  autoEvadeRoute?: boolean;
  preferEvadeSide?: -1 | 1;
  aiAutonomousHunt?: boolean;
  aiHuntState?: 'patrol' | 'attack' | 'fallback_strike';
  aiHuntMaxSec?: number;
}

export type TacticalEventKind = 'launch' | 'intercept' | 'miss' | 'impact';

export interface TacticalEventPayload {
  kind: TacticalEventKind;
  munitionId: MunitionId;
  detail: string;
}

export interface TelegramIntelPayload {
  flightId: string;
  oblast: string;
  raionName?: string;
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
  count?: number;
  groups?: TelegramTargetGroup[];
  countrySummary?: TelegramCountryOblastSummary[];
}

export type MapStyleId = 'arcgis-sat' | 'google-sat' | 'arcgis-topo';

export const MAP_STYLES: Array<{
  id: MapStyleId;
  label: string;
  title: string;
  url: string;
  subdomains?: string[];
  maxNativeZoom: number;
}> = [
  {
    id: 'arcgis-sat',
    label: 'Спутник',
    title: 'Реалистичная спутниковая карта рельефа (HD)',
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
    maxNativeZoom: 17,
  },
];

// NASA Earth Observatory / GIBS VIIRS Black Marble real nighttime satellite imagery of Earth & Ukraine
const NASA_BLACK_MARBLE_URL =
  'https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/VIIRS_Black_Marble/default/2016-01-01/GoogleMapsCompatible_Level8/{z}/{y}/{x}.png';
// ArcGIS World Dark Gray Base (maxNativeZoom 16, zero labels, CORS enabled) -> transformed on load into razor-sharp real street & urban night lights
const ARCGIS_DARK_GRAY_URL =
  'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}';

export interface SelectedFlightInfo {
  id: string;
  munitionId: MunitionId;
  carrierAircraftId?: RussianAircraftId;
  isAiStrike?: boolean;
  lowAltitude?: boolean;
  altitudeMode?: AltitudeMode;
  remainingKm: number;
  speedKmh: number;
  altitudeMeters: number;
  etaSec: number;
  aiAutonomousHunt?: boolean;
  aiHuntState?: 'patrol' | 'attack' | 'fallback_strike';
  targetAltitudeMeters?: number;
  targetSpeedKmh?: number;
  verticalSpeedMps?: number;
  pitchDeg?: number;
  rollDeg?: number;
  turnRateDegPerSec?: number;
  turnRadiusM?: number;
  flightStatus?: UavFlightStatus;
  isUavPhysics?: boolean;
  telemetryLine?: string;
}

export interface MapStats {
  activeFlights: number;
  activeDrones: number;
  activeMissiles: number;
  activeAircraft: number;
  totalLaunches: number;
  explosions: number;
  intercepts: number;
  misses: number;
  destroyedByStrikes: number;
  droneAlertRaions: number;
  missileAlertRaions: number;
  activePlayerDrones?: Array<{ lat: number; lng: number; isMissile?: boolean }>;
  activeAiInterceptors?: number;
}

interface TacticalMapProps {
  gameMode: 'sandbox' | 'ai' | 'frontline';
  frontlineFaction?: FrontlineFaction;
  frontlineSpeed?: FrontlineSpeed;
  frontlinePaused?: boolean;
  frontlineResetSignal?: number;
  frontlineAdvanceDaySignal?: number;
  frontlineMobileTool?: 'draw' | 'pan';
  frontlineGreyWidthKm?: number;
  frontlineCaptureDurationSec?: number;
  launchers: PlacedLauncher[];
  airfields: PlacedAirfield[];
  airDefenses: PlacedAirDefense[];
  buildings: PlacedBuilding[];
  pendingPlacement: PendingPlacement | null;
  selectedLauncherId: string | null;
  selectedLauncherIds?: string[];
  selectedPvoId?: string | null;
  money?: number;
  isMobileMultiSelect?: boolean;
  aiEvadePvo?: boolean;
  lang?: AppLang;
  selectedAirfieldId: string | null;
  selectedFlightId: string | null;
  su57DropPoint: RoutePoint | null;
  airfieldLaunchPoint: RoutePoint | null;
  airfieldMissileWaypoints: RoutePoint[];
  launchAirfieldSignal: number;
  isPlottingRoute: boolean;
  routeWaypoints: RoutePoint[];
  routeLaunchCount: number;
  routeRadiusKm?: number;
  routeAltitudeMode: AltitudeMode;
  launchRouteSignal: number;
  isPlottingFlightRoute: boolean;
  flightRouteWaypoints: RoutePoint[];
  applyFlightRouteSignal: number;
  flightAltitudeCommand?: { id: string; altitudeMode: AltitudeMode; seq: number } | null;
  exitFollowCamSignal: number;
  detonateFlightSignal: number;
  launchAiHuntSignal?: number;
  handOverFlightToAiSignal?: number;
  aiWaveSignal: number;
  pendingAiWaveOrders: AiWaveStrikeOrder[];
  pendingAiSorties: AiAirfieldSortieOrder[];
  buildingScale: number;
  timeScale: number;
  simTimeMinutes: number;
  mapStyle?: MapStyleId;
  showLabels: boolean;
  showRaions: boolean;
  showFrontline: boolean;
  nightEnabled?: boolean;
  alertRadiusKm: number;
  alertHoldoverSec: number;
  clearSignal: number;
  restoreStatsTrigger?: { seq: number; stats: MapStats } | null;
  focusCoords: { lat: number; lng: number; zoom?: number } | null;
  searchPin?: SearchPinState | null;
  isMobile?: boolean;
  mobileSteerDir?: -1 | 0 | 1;
  mobileThrottleDir?: -1 | 0 | 1;
  mobileAltDir?: -1 | 0 | 1;
  flightControlPulse?: { id: string; altDeltaM?: number; spdDeltaKmh?: number; seq: number } | null;
  onChangeMapStyle?: (style: MapStyleId) => void;
  onPlaceStrikeLauncher: (munitionId: MunitionId, lat: number, lng: number) => void;
  onPlaceNavalShip: (lat: number, lng: number) => void;
  onPlaceAirfield: (lat: number, lng: number, faction?: 'RU' | 'UA') => void;
  onPlaceAirDefense: (airDefenseId: AirDefenseId, lat: number, lng: number) => void;
  onPlaceBuilding: (buildingId: BuildingId, lat: number, lng: number) => void;
  onSelectLauncher: (id: string | null) => void;
  onSelectLaunchers?: (ids: string[]) => void;
  onToggleSelectLauncher?: (id: string) => void;
  onSelectPvo?: (id: string | null) => void;
  onConsumeLaunchBudget?: (cost: number) => void;
  onSelectAirfield: (id: string | null) => void;
  onSelectFlight: (info: SelectedFlightInfo | null) => void;
  onFollowCamChange: (active: boolean) => void;
  onAddFlightWaypoint: (lat: number, lng: number) => void;
  onFlightRouteApplied: () => void;
  onSetSu57DropPoint: (pt: RoutePoint | null) => void;
  onSetAirfieldLaunchPoint: (pt: RoutePoint | null) => void;
  onAddAirfieldWaypoint: (lat: number, lng: number) => void;
  onAirfieldLaunched: () => void;
  onLaunchAirfieldSortie?: (airfieldId: string, aircraftId: RussianAircraftId) => boolean;
  onAirfieldAircraftReturned?: (
    airfieldId: string,
    aircraftId: RussianAircraftId,
    ferryFromAirfieldId?: string,
  ) => void;
  ferryOrder?: {
    seq: number;
    fromAirfieldId: string;
    toAirfieldId: string;
    aircraftId: RussianAircraftId;
  } | null;
  onAiWaveOrdersConsumed: () => void;
  onRemoveLauncher: (id: string) => void;
  onRemoveAirfield: (id: string) => void;
  onRemovePvo: (id: string) => void;
  onRemoveBuilding: (id: string) => void;
  onCancelPending: () => void;
  onAddWaypoint: (lat: number, lng: number) => void;
  onRouteLaunched: () => void;
  onLaunchStarted: (launcherId: string, headingDeg: number) => void;
  onPvoFired: (pvoId: string, headingDeg: number) => void;
  onUnitsDestroyed: (launcherIds: string[], pvoIds: string[]) => void;
  onAirDefensesDamaged: (updates: Array<{ id: string; hp: number }>) => void;
  onBuildingsDamaged: (updates: Array<{ id: string; hp: number }>) => void;
  onTacticalEvent: (event: TacticalEventPayload) => void;
  onTelegramIntel: (intel: TelegramIntelPayload) => void;
  onWarning: (msg: string) => void;
  onStatsChange: (stats: MapStats) => void;
  onAiIntelSync?: (patch: AiIntelPatch) => void;
  onDecoyPopped?: (pvoId: string) => void;
  onMapReady?: () => void;
  onFrontlineStatsChange?: (stats: FrontlineStats) => void;
  onFrontlineCombatEvent?: (ev: FrontlineCombatEvent) => void;
  onFrontlineCapture?: (
    prevState: FrontlineState,
    nextState: FrontlineState,
    applyState: (state: FrontlineState) => void,
    faction: FrontlineFaction,
  ) => void;
}

const DEFAULT_CENTER: [number, number] = [49.4, 34.8];
const DEFAULT_ZOOM = 5;

function smoothstepRange(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

const MEGA_NIGHT_CITIES = new Set([
  'Киев',
  'Харьков',
  'Одесса',
  'Днепр',
  'Львов',
  'Запорожье',
  'Донецк',
  'Москва',
  'Санкт-Петербург',
  'Минск',
  'Варшава',
  'Бухарест',
]);

function getCityNightProfile(
  name: string,
  kind: 'г.' | 'пгт' | 'с.',
  isMajor?: boolean,
): { tier: 1 | 2 | 3; radiusKm: number; weight: number } {
  if (name === 'Москва' || name === 'Киев' || name === 'Санкт-Петербург') {
    return { tier: 3, radiusKm: name === 'Москва' ? 20 : 14.5, weight: 1.55 };
  }
  if (MEGA_NIGHT_CITIES.has(name)) {
    return { tier: 3, radiusKm: 10.5, weight: 1.38 };
  }
  if (isMajor) {
    return { tier: 3, radiusKm: 7.8, weight: 1.28 };
  }
  if (kind === 'г.') {
    return { tier: 2, radiusKm: 4.2, weight: 1.18 };
  }
  return { tier: 1, radiusKm: 2.3, weight: 1.08 };
}

function computeDayNightAtmosphere(simMinutes: number): {
  nightLevel: number;
  duskWarmth: number;
  dawnWarmth: number;
  cityLightAlpha: number;
} {
  // Always read exact hour matching the displayed game clock (SIM_BASE_UTC_MS + simMinutes)
  const hour = getSimClockHours(simMinutes);
  // Real-world rhythm synced to game clock:
  // ~17:00 evening/night starts -> ~17:50 full night
  // ~04:45 pre-dawn -> 05:00 morning breaks -> ~05:30 full clear daylight satellite
  let nightLevel = 0;
  if (hour >= 17.85 || hour < 4.75) {
    nightLevel = 1;
  } else if (hour >= 16.75 && hour < 17.85) {
    nightLevel = smoothstepRange(16.75, 17.85, hour);
  } else if (hour >= 4.75 && hour < 5.5) {
    nightLevel = 1 - smoothstepRange(4.75, 5.5, hour);
  }

  const duskWarmth =
    hour >= 16.65 && hour <= 18.25
      ? smoothstepRange(16.65, 17.15, hour) * (1 - smoothstepRange(17.5, 18.25, hour))
      : 0;
  const dawnWarmth =
    hour >= 4.75 && hour <= 5.6
      ? smoothstepRange(4.75, 5.05, hour) * (1 - smoothstepRange(5.2, 5.6, hour)) * 0.52
      : 0;
  const cityLightAlpha = Math.max(0, Math.min(1, nightLevel * 1.28 + duskWarmth * 0.58));
  return { nightLevel, duskWarmth, dawnWarmth, cityLightAlpha };
}

function calcFireExtinguishDurationSimSec(b: PlacedBuilding): number {
  const missingFrac = Math.max(0.05, Math.min(1, (b.maxHp - b.hp) / Math.max(1, b.maxHp)));
  const sizeFrac = Math.max(0, Math.min(1, (b.maxHp - 110) / 160));
  // 1 game hour = 6 sim seconds (at SIM_MINUTES_PER_REAL_SEC = 10) -> 2.0 to 4.0 game hours
  const gameHours = 2.0 + missingFrac * 1.35 + sizeFrac * 0.65;
  return gameHours * 6;
}

function getDtekBaseHpPerGameHour(b: PlacedBuilding): number {
  const missingHp = Math.max(0, b.maxHp - b.hp);
  const hpRatio = b.hp / Math.max(1, b.maxHp);
  if (b.buildingId === 'power-plant') {
    // ТЭС: light damage restores in hours; once 30+ HP is lost (or <=50 HP left), repairs take in-game days
    if (missingHp >= 30 || b.hp <= 50) {
      if (b.hp <= 50) return 0.85;
      return hpRatio <= 0.6 ? 0.98 : 1.18;
    }
    return 2.8;
  }
  if (b.buildingId === 'hub-substation') {
    // Узловая ПС 750 кВ: noticeably faster than ТЭС (hours for moderate hits, ~1.5-2 days if shattered)
    if (missingHp >= 45 || b.hp <= 60) {
      return b.hp <= 60 ? 3.8 : 4.6;
    }
    return 5.8;
  }
  // ПС 330 кВ: fastest energy object to restore (always less time than hubs & ТЭС)
  return hpRatio <= 0.35 ? 7.2 : 9.4;
}

function formatDtekEtaGameTime(b: PlacedBuilding): string {
  const missingHp = Math.max(0, b.maxHp - b.hp);
  if (missingHp <= 0) return '';
  const hours = missingHp / Math.max(0.2, getDtekBaseHpPerGameHour(b));
  if (hours >= 24) {
    return `~${(hours / 24).toFixed(1)} дн`;
  }
  return `~${Math.max(1, Math.round(hours))} ч`;
}

function normalizeAngleDeltaDeg(delta: number): number {
  let d = ((delta + 180) % 360 + 360) % 360 - 180;
  if (d < -180) d += 360;
  return d;
}

function slewAngleDeg(current: number, target: number, maxStep: number): number {
  const diff = normalizeAngleDeltaDeg(target - current);
  if (Math.abs(diff) <= maxStep) return target;
  return (current + Math.sign(diff) * maxStep + 360) % 360;
}

/**
 * Computes screen-aligned Web Mercator heading (0° = North, 90° = East) matching
 * linear lat/lng segment interpolation so flying drones/missiles never point sideways
 * at high latitudes.
 */
function computeVisualBearingDeg(
  fromLat: number,
  fromLng: number,
  toLat: number,
  toLng: number,
  refLat = (fromLat + toLat) * 0.5,
): number {
  const cosLat = Math.max(0.15, Math.cos((refLat * Math.PI) / 180));
  const dx = (toLng - fromLng) * cosLat;
  const dy = toLat - fromLat;
  if (Math.abs(dx) < 1e-9 && Math.abs(dy) < 1e-9) return 0;
  return ((Math.atan2(dx, dy) * 180) / Math.PI + 360) % 360;
}

function getInterceptHitChance(
  airDefenseId: AirDefenseId,
  profile: FlightProfile,
  munitionId?: MunitionId,
  carrierAircraftId?: RussianAircraftId,
): number {
  // Patriot, S-400 and S-300V4 (ATBM) can intercept ballistic missiles (Iskander, Sapsan, Kinzhal, Kh-22)
  if (!carrierAircraftId && profile === 'ballistic') {
    if (airDefenseId !== 'patriot' && airDefenseId !== 's400' && airDefenseId !== 's300vm') {
      return 0;
    }
    if (munitionId === 'kinzhal') {
      return airDefenseId === 'patriot' ? 0.34 : airDefenseId === 's400' ? 0.32 : 0.3;
    }
    if (munitionId === 'kh22') {
      return airDefenseId === 'patriot' ? 0.56 : airDefenseId === 's400' ? 0.54 : 0.52;
    }
    return airDefenseId === 's300vm' ? 0.74 : 0.76;
  }

  const stealthMod =
    munitionId === 'su57-kab' ||
    munitionId === 'kh69' ||
    carrierAircraftId === 'su57-x69'
      ? 0.82
      : 1;
  const effProfile: FlightProfile = carrierAircraftId ? 'airstrike' : profile;
  let base = 0.75;
  switch (airDefenseId) {
    case 'patriot':
      if (effProfile === 'kab') base = 0.62;
      else if (effProfile === 'cruise' || effProfile === 'airstrike') base = 0.85;
      else base = 0.9;
      break;
    case 's400':
      if (effProfile === 'kab') base = 0.58;
      else if (effProfile === 'cruise' || effProfile === 'airstrike') base = 0.86;
      else base = 0.88;
      break;
    case 's300vm':
      if (effProfile === 'kab') base = 0.56;
      else if (effProfile === 'cruise' || effProfile === 'airstrike') base = 0.85;
      else base = 0.87;
      break;
    case 'nasams':
      if (effProfile === 'kab') base = 0.65;
      else if (effProfile === 'cruise' || effProfile === 'airstrike') base = 0.82;
      else base = 0.88;
      break;
    case 's300':
      if (effProfile === 'kab') base = 0.45;
      else if (effProfile === 'cruise' || effProfile === 'airstrike') base = 0.77;
      else base = 0.82;
      break;
    case 'buk-m3':
      if (effProfile === 'kab') base = 0.52;
      else if (effProfile === 'cruise' || effProfile === 'airstrike') base = 0.78;
      else base = 0.85;
      break;
    case 'buk-m1':
      if (effProfile === 'kab') base = 0.46;
      else if (effProfile === 'cruise' || effProfile === 'airstrike') base = 0.74;
      else base = 0.83;
      break;
    case 'iris-t':
      if (effProfile === 'kab') base = 0.68;
      else if (effProfile === 'cruise' || effProfile === 'airstrike') base = 0.76;
      else base = 0.87;
      break;
    case 'tor-m2':
      if (effProfile === 'kab') base = 0.65;
      else if (effProfile === 'cruise' || effProfile === 'airstrike') base = 0.72;
      else base = 0.88;
      break;
    case 'pantsir-s1':
      if (effProfile === 'kab') base = 0.42;
      else if (effProfile === 'cruise' || effProfile === 'airstrike') base = 0.62;
      else base = 0.84;
      break;
    case 'tunguska':
      if (effProfile === 'kab') base = 0.4;
      else if (effProfile === 'cruise' || effProfile === 'airstrike') base = 0.6;
      else if (effProfile === 'jet-drone') base = 0.74;
      else base = 0.86;
      break;
    case 'osa':
      if (effProfile === 'kab') base = 0.36;
      else if (effProfile === 'cruise' || effProfile === 'airstrike') base = 0.56;
      else if (effProfile === 'jet-drone') base = 0.7;
      else base = 0.82;
      break;
    case 'skynex':
      if (effProfile === 'kab') base = 0.34;
      else if (effProfile === 'cruise' || effProfile === 'airstrike') base = 0.52;
      else if (effProfile === 'jet-drone') base = 0.72;
      else base = 0.9;
      break;
    case 'gepard':
      if (effProfile === 'kab') base = 0.24;
      else if (effProfile === 'cruise' || effProfile === 'airstrike') base = 0.38;
      else if (effProfile === 'jet-drone') base = 0.54;
      else base = 0.78;
      break;
    case 'strela-10':
      if (effProfile === 'kab') base = 0.28;
      else if (effProfile === 'cruise' || effProfile === 'airstrike') base = 0.45;
      else if (effProfile === 'jet-drone') base = 0.68;
      else base = 0.82;
      break;
    case 'mg-pickup':
    case 'ru-mg-pickup':
      if (effProfile === 'kab') base = 0.03;
      else if (effProfile === 'cruise' || effProfile === 'airstrike') base = 0.05;
      else if (effProfile === 'jet-drone') base = 0.09;
      else base = 0.16;
      break;
    default:
      base = 0.75;
  }
  if (munitionId && MUNITION_BY_ID[munitionId].isFoam) {
    base = Math.min(0.97, base + 0.24);
  }
  return base * stealthMod;
}

/**
 * Smooths multi-waypoint polylines using quadratic Bezier corner arcs ahead of vertices
 * so UAVs and aircraft execute realistic curved turns instead of sharp 90° snaps.
 */
function buildSmoothRoute(points: RoutePoint[]): RoutePoint[] {
  if (points.length <= 2) return points.slice();
  return smoothPolylineBezierCorners(
    points,
    (a, b) => isFlightPathAllowed(a.lat, a.lng, b.lat, b.lng).allowed,
    0.45,
  );
}

function getLivePvosForPlanner(
  airDefenses: PlacedAirDefense[],
  mobileState: Record<string, { lat: number; lng: number }>,
  gameMode: 'sandbox' | 'ai' | 'frontline' = 'sandbox',
): PlacedAirDefense[] {
  return airDefenses.map((p) => {
    if (gameMode === 'ai' && p.isAi) return p;
    const m = mobileState[p.id];
    return m ? { ...p, lat: m.lat, lng: m.lng } : p;
  });
}

function computeRouteLengthKm(points: RoutePoint[]): number {
  let sum = 0;
  for (let i = 0; i < points.length - 1; i++) {
    sum += haversineDistanceKm(points[i].lat, points[i].lng, points[i + 1].lat, points[i + 1].lng);
  }
  return sum;
}

function resolveLegRoute(
  fromLat: number,
  fromLng: number,
  toLat: number,
  toLng: number,
): { allowed: boolean; route: RoutePoint[]; totalKm: number; isBypass: boolean } {
  const startTer = getTerritoryAt(fromLat, fromLng);
  const endTer = getTerritoryAt(toLat, toLng);
  if (startTer && startTer === endTer) {
    if (isFlightPathInTerritory(fromLat, fromLng, toLat, toLng, startTer)) {
      return {
        allowed: true,
        route: [
          { lat: fromLat, lng: fromLng },
          { lat: toLat, lng: toLng },
        ],
        totalKm: haversineDistanceKm(fromLat, fromLng, toLat, toLng),
        isBypass: false,
      };
    }
    const domestic = resolveDomesticBypassRoute(fromLat, fromLng, toLat, toLng, startTer);
    if (domestic && domestic.length >= 2) {
      return {
        allowed: true,
        route: domestic,
        totalKm: computeRouteLengthKm(domestic),
        isBypass: domestic.length > 2,
      };
    }
  }

  const direct = isFlightPathAllowed(fromLat, fromLng, toLat, toLng);
  if (direct.allowed) {
    return {
      allowed: true,
      route: [
        { lat: fromLat, lng: fromLng },
        { lat: toLat, lng: toLng },
      ],
      totalKm: haversineDistanceKm(fromLat, fromLng, toLat, toLng),
      isBypass: false,
    };
  }
  const bypass = resolveAirspaceBypassRoute(fromLat, fromLng, toLat, toLng);
  if (bypass && bypass.length >= 2) {
    return {
      allowed: true,
      route: bypass,
      totalKm: computeRouteLengthKm(bypass),
      isBypass: bypass.length > 2,
    };
  }
  return {
    allowed: false,
    route: [],
    totalKm: haversineDistanceKm(fromLat, fromLng, toLat, toLng),
    isBypass: false,
  };
}

const RADIAL_FAN_OFFSETS_DEG = [
  -20, 32, -44, 54, -64, 72, -78, 84, -14, 40, -50, 60, -68, 24, -36, 76,
];

function isSegmentValidForRoute(
  a: RoutePoint,
  b: RoutePoint,
  strictTerritory: TerritoryCode | null,
  startTer: TerritoryCode | null,
  endTer: TerritoryCode | null,
): boolean {
  if (strictTerritory) {
    return isFlightPathInTerritory(a.lat, a.lng, b.lat, b.lng, strictTerritory);
  }
  if (!isFlightPathAllowed(a.lat, a.lng, b.lat, b.lng).allowed) {
    return false;
  }
  if (startTer && endTer && startTer !== endTer) {
    const aTer = getTerritoryAt(a.lat, a.lng);
    const bTer = getTerritoryAt(b.lat, b.lng);
    // Prevent ping-ponging back into origin territory once already inside destination territory
    if (aTer === endTer && bTer === startTer) {
      return false;
    }
  }
  return true;
}

/**
 * Generates a genuinely unique multi-turn flanking/zigzag route between `start` and `dest`
 * for each launched target (`salvoIdx`) in a salvo (`salvoCount > 1`), diverging forward/flanking
 * from the launcher while keeping domestic corridors on their own side of the border.
 */
function buildVariedMultiTurnRoute(
  start: RoutePoint,
  dest: RoutePoint,
  salvoIdx: number,
  salvoCount: number,
  profile: FlightProfile,
  maxRangeKm?: number,
  targetTotalKm?: number,
  salvoSeedOffset = 0,
): RoutePoint[] {
  if (salvoCount <= 1) return [start, dest];
  const directKm = haversineDistanceKm(start.lat, start.lng, dest.lat, dest.lng);
  if (directKm < 14) return [start, dest];

  const startTer = getTerritoryAt(start.lat, start.lng);
  const endTer = getTerritoryAt(dest.lat, dest.lng);
  const strictTerritory: TerritoryCode | null =
    startTer &&
    startTer === endTer &&
    (isFlightPathInTerritory(start.lat, start.lng, dest.lat, dest.lng, startTer) ||
      Boolean(resolveDomesticBypassRoute(start.lat, start.lng, dest.lat, dest.lng, startTer)))
      ? startTer
      : null;

  const baseLeg = resolveLegRoute(start.lat, start.lng, dest.lat, dest.lng);
  const baseAnchorPt = baseLeg.allowed && baseLeg.route.length >= 2 ? baseLeg.route[1] : dest;
  const baseHeading = computeBearingDeg(start.lat, start.lng, baseAnchorPt.lat, baseAnchorPt.lng);
  const isFast = profile === 'ballistic';
  const sideSign = salvoIdx % 2 === 0 ? -1 : 1;
  const goldenFan = Math.max(
    -82,
    Math.min(
      82,
      sideSign * (18 + ((salvoIdx * 31.7 + salvoSeedOffset * 23.3) % 62)) +
        (Math.random() - 0.5) * 14,
    ),
  );
  const baseFan = RADIAL_FAN_OFFSETS_DEG[salvoIdx % RADIAL_FAN_OFFSETS_DEG.length];
  const fanDeg = Math.max(
    -84,
    Math.min(
      84,
      salvoIdx < 4
        ? baseFan + (Math.random() - 0.5) * 18 + ((salvoSeedOffset % 1) - 0.5) * 12
        : goldenFan,
    ),
  );

  const turnCount =
    directKm >= 240
      ? 2 + ((salvoIdx + Math.floor(Math.random() * 2)) % 3)
      : directKm >= 110
        ? 2 + ((salvoIdx + (Math.random() > 0.55 ? 1 : 0)) % 2)
        : 2;
  const baseSign = fanDeg >= 0 ? 1 : -1;
  const laneRank =
    salvoCount <= 2
      ? 0.72 + Math.random() * 0.25
      : 0.25 + 0.75 * (((salvoIdx * 0.6180339 + salvoSeedOffset) % 1));

  // Generate unique per-turn longitudinal fractions, lateral signs, and amplitude factors
  const turnFracs: number[] = [];
  const turnSigns: number[] = [];
  const turnAmps: number[] = [];
  for (let k = 0; k < turnCount; k++) {
    const slotStart = 0.16 + (k / turnCount) * 0.68;
    const slotWidth = 0.68 / turnCount;
    turnFracs.push(Math.min(0.88, slotStart + slotWidth * (0.25 + Math.random() * 0.55)));
    const flip = Math.random() < 0.45 ? -1 : 1;
    turnSigns.push((k === 0 ? baseSign : baseSign * (k % 2 === 0 ? 1 : -1)) * flip);
    turnAmps.push(0.65 + Math.random() * 0.68);
  }

  const buildCandidate = (depDistScale: number, midAmpScale: number): RoutePoint[] | null => {
    const baseDepKm = Math.max(
      18,
      Math.min(isFast ? 60 : 105, directKm * (0.16 + Math.random() * 0.07)),
    );
    const depKm = Math.min(directKm * 0.38, baseDepKm * depDistScale);
    let depPt: RoutePoint | null = null;
    for (const degCand of [fanDeg, -fanDeg, fanDeg * 0.6, -fanDeg * 0.6, fanDeg * 0.3, -fanDeg * 0.3]) {
      const cand = computePointAheadKm(
        start.lat,
        start.lng,
        (baseHeading + degCand + 360) % 360,
        depKm,
      );
      if (
        haversineDistanceKm(cand.lat, cand.lng, dest.lat, dest.lng) >= 8 &&
        isSegmentValidForRoute(start, cand, strictTerritory, startTer, endTer) &&
        (!startTer || !endTer || startTer === endTer || getTerritoryAt(cand.lat, cand.lng) !== endTer || directKm < 90)
      ) {
        depPt = cand;
        break;
      }
    }

    const startAnchor = depPt ?? start;
    const mids: RoutePoint[] = depPt ? [depPt] : [];
    const anchorDistKm = haversineDistanceKm(startAnchor.lat, startAnchor.lng, dest.lat, dest.lng);
    const anchorHeading = computeBearingDeg(startAnchor.lat, startAnchor.lng, dest.lat, dest.lng);

    for (let k = 0; k < turnCount; k++) {
      const spine = interpolatePath(
        startAnchor.lat,
        startAnchor.lng,
        dest.lat,
        dest.lng,
        turnFracs[k],
      );
      const side = turnSigns[k];
      const minRatio = isFast ? 0.1 : 0.16;
      const maxRatio = isFast ? 0.28 : 0.45;
      const ratio = minRatio + (maxRatio - minRatio) * Math.min(1, 0.22 + 0.78 * laneRank);
      const minKm = isFast ? 12 : 16;
      const maxKm = isFast ? 120 : 210;
      const ampKm = Math.min(
        maxKm,
        Math.max(minKm, Math.min(maxKm, anchorDistKm * ratio)) * midAmpScale * turnAmps[k],
      );

      const prev = mids.length > 0 ? mids[mids.length - 1] : start;
      let chosen: RoutePoint | null = null;
      for (const mult of [1, -0.88, 0.65, -0.5, 0.35, -0.25]) {
        const perpBearing = (anchorHeading + (side * mult >= 0 ? 90 : -90) + 360) % 360;
        const cand = computePointAheadKm(spine.lat, spine.lng, perpBearing, Math.abs(ampKm * mult));
        if (
          haversineDistanceKm(prev.lat, prev.lng, cand.lat, cand.lng) >= 6 &&
          haversineDistanceKm(cand.lat, cand.lng, dest.lat, dest.lng) >= 6 &&
          isSegmentValidForRoute(prev, cand, strictTerritory, startTer, endTer)
        ) {
          chosen = cand;
          break;
        }
      }
      if (chosen) mids.push(chosen);
    }

    let full: RoutePoint[] | null = null;
    while (mids.length > 0) {
      const last = mids[mids.length - 1];
      const legToDest = resolveLegRoute(last.lat, last.lng, dest.lat, dest.lng);
      if (
        legToDest.allowed &&
        legToDest.route.length >= 2 &&
        (!strictTerritory ||
          isFlightPathInTerritory(last.lat, last.lng, dest.lat, dest.lng, strictTerritory) ||
          legToDest.route.every(
            (p, idx) => idx === 0 || isFlightPathInTerritory(legToDest.route[idx - 1].lat, legToDest.route[idx - 1].lng, p.lat, p.lng, strictTerritory),
          ))
      ) {
        full = [start, ...mids, ...legToDest.route.slice(1)];
        break;
      }
      mids.pop();
    }
    if (!full) {
      full = baseLeg.allowed && baseLeg.route.length >= 2 ? baseLeg.route : [start, dest];
    }
    if (maxRangeKm && computeRouteLengthKm(full) > maxRangeKm * 0.96) return null;
    return full;
  };

  if (targetTotalKm && targetTotalKm > directKm) {
    const cappedTargetKm = maxRangeKm ? Math.min(targetTotalKm, maxRangeKm * 0.94) : targetTotalKm;
    let bestRoute: RoutePoint[] | null = null;
    let bestDiff = Infinity;
    for (const [dScale, mScale] of [
      [0.55, 0.45],
      [0.75, 0.72],
      [1.0, 1.0],
      [1.25, 1.3],
      [1.5, 1.6],
      [1.8, 1.95],
      [2.1, 2.3],
    ]) {
      const cand = buildCandidate(dScale, mScale);
      if (!cand) continue;
      const len = computeRouteLengthKm(cand);
      const diff = Math.abs(len - cappedTargetKm);
      if (diff < bestDiff) {
        bestDiff = diff;
        bestRoute = cand;
      }
      if (diff <= 18) break;
    }
    if (bestRoute) return bestRoute;
  }

  for (const scale of [1.0, 0.72, 0.48, 0.28]) {
    const res = buildCandidate(scale, scale);
    if (res) return res;
  }
  return baseLeg.allowed && baseLeg.route.length >= 2 ? baseLeg.route : [start, dest];
}

/**
 * Adds unique forward/flanking departure, individualized waypoint flanking, and extra mid-leg turns
 * for salvos (`salvoCount > 1`), ensuring every target flies its own route while respecting
 * domestic territory corridors and border alignment.
 */
function buildDispersedMultiTurnRoute(
  rawPath: RoutePoint[],
  salvoIdx: number,
  salvoCount: number,
  profile: FlightProfile,
  maxRangeKm?: number,
  targetTotalKm?: number,
  salvoSeedOffset = 0,
): RoutePoint[] {
  if (rawPath.length <= 2) {
    return buildVariedMultiTurnRoute(
      rawPath[0],
      rawPath[rawPath.length - 1],
      salvoIdx,
      salvoCount,
      profile,
      maxRangeKm,
      targetTotalKm,
      salvoSeedOffset,
    );
  }
  if (salvoCount <= 1) return buildSmoothRoute(rawPath);

  const isFast = profile === 'ballistic';
  const start = rawPath[0];
  const dest = rawPath[rawPath.length - 1];
  const startTer = getTerritoryAt(start.lat, start.lng);
  const endTer = getTerritoryAt(dest.lat, dest.lng);
  const strictTerritory: TerritoryCode | null =
    startTer &&
    startTer === endTer &&
    (isFlightPathInTerritory(start.lat, start.lng, dest.lat, dest.lng, startTer) ||
      Boolean(resolveDomesticBypassRoute(start.lat, start.lng, dest.lat, dest.lng, startTer)))
      ? startTer
      : null;

  const baseHeading = computeBearingDeg(start.lat, start.lng, rawPath[1].lat, rawPath[1].lng);
  const sideSign = salvoIdx % 2 === 0 ? -1 : 1;
  const goldenFan = Math.max(
    -82,
    Math.min(
      82,
      sideSign * (18 + ((salvoIdx * 31.7 + salvoSeedOffset * 23.3) % 62)) +
        (Math.random() - 0.5) * 14,
    ),
  );
  const fanDeg = Math.max(
    -84,
    Math.min(
      84,
      salvoIdx < 4
        ? RADIAL_FAN_OFFSETS_DEG[salvoIdx % RADIAL_FAN_OFFSETS_DEG.length] +
            (Math.random() - 0.5) * 18
        : goldenFan,
    ),
  );
  const baseSide = fanDeg >= 0 ? 1 : -1;
  const laneRank =
    salvoCount <= 2
      ? 0.72 + Math.random() * 0.25
      : 0.25 + 0.75 * (((salvoIdx * 0.6180339 + salvoSeedOffset) % 1));

  // Per-waypoint unique jitter so no two missiles mirror the exact same corridor
  const wpSigns: number[] = [];
  const wpAmpFactors: number[] = [];
  const wpLongShifts: number[] = [];
  for (let idx = 1; idx < rawPath.length - 1; idx++) {
    wpSigns.push(Math.random() < 0.5 ? baseSide : -baseSide);
    wpAmpFactors.push(0.58 + Math.random() * 0.8);
    wpLongShifts.push((Math.random() - 0.5) * 0.2);
  }
  const extraTurnFrac = 0.35 + Math.random() * 0.3;
  const extraTurnSign = Math.random() < 0.5 ? 1 : -1;
  const extraTurnAmp = 0.5 + Math.random() * 0.65;

  const buildMultiCandidate = (depScale: number, ampScale: number): RoutePoint[] | null => {
    const out: RoutePoint[] = [start];
    const firstLegKm = haversineDistanceKm(start.lat, start.lng, rawPath[1].lat, rawPath[1].lng);
    const depKm = Math.min(
      firstLegKm * 0.42,
      Math.max(16, Math.min(isFast ? 62 : 100, firstLegKm * (0.18 + Math.random() * 0.07))) * depScale,
    );
    for (const degCand of [fanDeg, -fanDeg, fanDeg * 0.55, -fanDeg * 0.55, fanDeg * 0.25]) {
      const cand = computePointAheadKm(
        start.lat,
        start.lng,
        (baseHeading + degCand + 360) % 360,
        depKm,
      );
      if (
        haversineDistanceKm(cand.lat, cand.lng, dest.lat, dest.lng) >= 8 &&
        isSegmentValidForRoute(start, cand, strictTerritory, startTer, endTer)
      ) {
        out.push(cand);
        break;
      }
    }

    for (let idx = 1; idx < rawPath.length - 1; idx++) {
      const prev = out[out.length - 1];
      const pt = rawPath[idx];
      const nextPt = rawPath[idx + 1];
      const segBearing = computeBearingDeg(prev.lat, prev.lng, nextPt.lat, nextPt.lng);
      const localSpanKm = haversineDistanceKm(prev.lat, prev.lng, nextPt.lat, nextPt.lng);
      const maxAmp = Math.min(
        isFast ? 85 : 155,
        Math.max(isFast ? 12 : 16, localSpanKm * (isFast ? 0.18 : 0.28)),
      );
      const wpIdx = idx - 1;
      const offsetKm = maxAmp * laneRank * ampScale * wpAmpFactors[wpIdx];
      const side = wpSigns[wpIdx];
      const anchorPt =
        wpLongShifts[wpIdx] >= 0
          ? interpolatePath(pt.lat, pt.lng, nextPt.lat, nextPt.lng, wpLongShifts[wpIdx])
          : interpolatePath(pt.lat, pt.lng, prev.lat, prev.lng, -wpLongShifts[wpIdx]);

      let chosen: RoutePoint | null = null;
      for (const mult of [1, -0.85, 0.55, -0.4]) {
        const cand = computePointAheadKm(
          anchorPt.lat,
          anchorPt.lng,
          (segBearing + (side * mult >= 0 ? 90 : -90) + 360) % 360,
          Math.abs(offsetKm * mult),
        );
        if (isSegmentValidForRoute(prev, cand, strictTerritory, startTer, endTer)) {
          chosen = cand;
          break;
        }
      }
      if (chosen) {
        out.push(chosen);
      } else if (isSegmentValidForRoute(prev, pt, strictTerritory, startTer, endTer)) {
        out.push(pt);
      }

      // Inject an individualized extra flanking bend on long final/mid segments
      if (idx === rawPath.length - 2 && localSpanKm >= 100) {
        const curLast = out[out.length - 1];
        const remKm = haversineDistanceKm(curLast.lat, curLast.lng, dest.lat, dest.lng);
        if (remKm >= 85) {
          const midPt = interpolatePath(
            curLast.lat,
            curLast.lng,
            dest.lat,
            dest.lng,
            extraTurnFrac,
          );
          const remBearing = computeBearingDeg(curLast.lat, curLast.lng, dest.lat, dest.lng);
          const bendKm = Math.min(isFast ? 45 : 85, remKm * 0.2) * extraTurnAmp * ampScale;
          const bendCand = computePointAheadKm(
            midPt.lat,
            midPt.lng,
            (remBearing + extraTurnSign * 90 + 360) % 360,
            bendKm,
          );
          if (
            isSegmentValidForRoute(curLast, bendCand, strictTerritory, startTer, endTer) &&
            isSegmentValidForRoute(bendCand, dest, strictTerritory, startTer, endTer)
          ) {
            out.push(bendCand);
          }
        }
      }
    }
    const last = out[out.length - 1];
    const endLeg = resolveLegRoute(last.lat, last.lng, dest.lat, dest.lng);
    if (endLeg.allowed && endLeg.route.length >= 2) {
      out.push(...endLeg.route.slice(1));
      if (!maxRangeKm || computeRouteLengthKm(out) <= maxRangeKm * 0.96) {
        return out;
      }
    }
    return null;
  };

  if (targetTotalKm) {
    const cappedTargetKm = maxRangeKm ? Math.min(targetTotalKm, maxRangeKm * 0.94) : targetTotalKm;
    let bestRoute: RoutePoint[] | null = null;
    let bestDiff = Infinity;
    for (const [dScale, aScale] of [
      [0.55, 0.45],
      [0.8, 0.75],
      [1.0, 1.0],
      [1.3, 1.35],
      [1.65, 1.75],
      [2.0, 2.1],
    ]) {
      const cand = buildMultiCandidate(dScale, aScale);
      if (!cand) continue;
      const len = computeRouteLengthKm(cand);
      const diff = Math.abs(len - cappedTargetKm);
      if (diff < bestDiff) {
        bestDiff = diff;
        bestRoute = cand;
      }
      if (diff <= 18) break;
    }
    if (bestRoute) return bestRoute;
  }

  for (const scale of [1.0, 0.68, 0.4, 0.22]) {
    const cand = buildMultiCandidate(scale, scale);
    if (cand) return cand;
  }
  return buildSmoothRoute(rawPath);
}

interface CircleTargetAssignment {
  dest: RoutePoint;
  targetBuildingId?: string;
  targetPvoId?: string;
}

function getFlightCurrentPosition(flt: ActiveFlight): RoutePoint {
  const a = flt.waypoints[flt.segmentIndex];
  const b = flt.waypoints[flt.segmentIndex + 1];
  if (!a || !b) return { lat: flt.lat, lng: flt.lng };
  return interpolatePath(a.lat, a.lng, b.lat, b.lng, Math.min(1, flt.segmentProgress));
}

const SCRATCH_TRAIL_PTS: Array<{ x: number; y: number }> = [];
const TRAIL_POINT_POOL: Array<{ x: number; y: number }> = [];
const SCRATCH_PROJ_A = { x: 0, y: 0 };
const SCRATCH_PROJ_B = { x: 0, y: 0 };
const pushScratchTrailPt = (x: number, y: number) => {
  const idx = SCRATCH_TRAIL_PTS.length;
  let pt = TRAIL_POINT_POOL[idx];
  if (!pt) {
    pt = { x, y };
    TRAIL_POINT_POOL[idx] = pt;
  } else {
    pt.x = x;
    pt.y = y;
  }
  SCRATCH_TRAIL_PTS.push(pt);
};

function getPixelRadiusKm(
  map: L.Map,
  lat: number,
  lng: number,
  radiusKm: number,
): number {
  const dLng = radiusKm / (111.32 * Math.max(0.2, Math.cos((lat * Math.PI) / 180)));
  const pCenter = map.latLngToContainerPoint([lat, lng]);
  const pEdge = map.latLngToContainerPoint([lat, lng + dLng]);
  return Math.max(12, Math.hypot(pEdge.x - pCenter.x, pEdge.y - pCenter.y));
}

function getRaionStyle(
  level: ThreatLevel,
  isUa = true,
  suppressIdleStroke = false,
): L.PolylineOptions {
  if (level === 'missile') {
    return {
      stroke: false,
      fill: true,
      fillColor: '#EF4444',
      fillOpacity: 0.32,
      smoothFactor: 0.55,
    };
  }
  if (level === 'drone') {
    return {
      stroke: false,
      fill: true,
      fillColor: '#F59E0B',
      fillOpacity: 0.27,
      smoothFactor: 0.55,
    };
  }
  return {
    stroke: !suppressIdleStroke,
    color: isUa ? 'rgba(226, 232, 240, 0.18)' : 'rgba(203, 213, 225, 0.11)',
    weight: isUa ? 0.72 : 0.55,
    opacity: 1,
    fill: true,
    fillColor: '#0F172A',
    fillOpacity: 0,
    lineCap: 'round',
    lineJoin: 'round',
    smoothFactor: 0.55,
  };
}

function formatLocationLabel(lat: number, lng: number): string {
  const raion = getRaionAt(lat, lng);
  if (raion) return raion.name;
  const territory = getTerritoryAt(lat, lng);
  if (territory === 'UA') return 'Украина';
  if (territory === 'RU') return 'Россия';
  return `${lat.toFixed(2)}, ${lng.toFixed(2)}`;
}

function getIntelChannelRegion(meta: RaionMeta): string {
  return meta.oblast === 'Россия' ? meta.name : meta.oblast;
}

function resolveIntelRegionAt(
  lat: number,
  lng: number,
): { regionKey: string; raionName: string } | null {
  const raion = getRaionAt(lat, lng);
  if (raion) {
    return {
      regionKey: getIntelChannelRegion(raion),
      raionName: raion.oblast === 'Россия' ? '' : raion.name,
    };
  }
  const territory = getTerritoryAt(lat, lng);
  if (territory === 'RU' || territory === 'UA') {
    const ch = findNearestTelegramChannelByCountry(lat, lng, territory);
    return {
      regionKey: ch.oblast,
      raionName: '',
    };
  }
  return null;
}

function hashTrailSeed(id: string): number {
  let h = 2166136261;
  for (let i = 0; i < id.length; i++) {
    h ^= id.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return ((h >>> 0) % 10000) / 100;
}

function resolveEnemyChannelForAirEvent(params: {
  aircraftFaction: 'UA' | 'RU';
  originLat: number;
  originLng: number;
  destLat?: number;
  destLng?: number;
}): { oblast: string; raionName?: string; targetCity?: string } {
  const enemyCountry: 'UA' | 'RU' = params.aircraftFaction === 'RU' ? 'UA' : 'RU';
  if (params.destLat !== undefined && params.destLng !== undefined) {
    const destRaion = getRaionAt(params.destLat, params.destLng);
    if (destRaion) {
      const regionKey = getIntelChannelRegion(destRaion);
      const ch = resolveTelegramChannelForRegion(regionKey, params.aircraftFaction);
      if (ch && ch.country === enemyCountry) {
        const nearInfo = findNearestSettlementInfo(params.destLat, params.destLng, enemyCountry);
        return {
          oblast: ch.oblast,
          raionName: destRaion.oblast === 'Россия' ? undefined : destRaion.name,
          targetCity: nearInfo.distKm <= 80 ? nearInfo.fullLabel : undefined,
        };
      }
    }
  }
  const probeLat = params.destLat ?? params.originLat;
  const probeLng = params.destLng ?? params.originLng;
  const nearestCh = findNearestTelegramChannelByCountry(probeLat, probeLng, enemyCountry);
  return {
    oblast: nearestCh.oblast,
    raionName: undefined,
    targetCity: undefined,
  };
}

function getFlightAltitudeMode(flt: {
  altitudeMode?: AltitudeMode;
  lowAltitude?: boolean;
}): AltitudeMode {
  if (flt.altitudeMode) return flt.altitudeMode;
  return flt.lowAltitude ? 'low' : 'normal';
}

function isShahedMunition(id: MunitionId): boolean {
  return (
    id === 'shahed-136' ||
    id === 'shahed-238' ||
    id === 'gerbera-warhead' ||
    id === 'gerbera-foam' ||
    id === 'gerbera-2' ||
    id === 'gerbera-2-foam' ||
    id === 'harpy-a1' ||
    id === 'parodya' ||
    id === 'geran-5' ||
    id === 'geran-5-k5k'
  );
}

function resolveLauncherFaction(l: {
  munitionId: MunitionId;
  factionOverride?: 'UA' | 'RU';
  isAi?: boolean;
}): 'UA' | 'RU' {
  if (l.factionOverride) return l.factionOverride;
  if (l.isAi) return 'RU';
  return MUNITION_BY_ID[l.munitionId].faction;
}

function resolveFlightFaction(flt: {
  munitionId: MunitionId;
  carrierAircraftId?: RussianAircraftId;
  factionOverride?: 'UA' | 'RU';
}): 'UA' | 'RU' {
  if (flt.factionOverride) return flt.factionOverride;
  return flt.carrierAircraftId
    ? RUSSIAN_AIRCRAFT_BY_ID[flt.carrierAircraftId].faction
    : MUNITION_BY_ID[flt.munitionId].faction;
}

function isManuallySteerableFlight(flt: {
  munitionId: MunitionId;
  carrierAircraftId?: RussianAircraftId;
  isReturnToBase?: boolean;
  isInterceptorPatrol?: boolean;
}): boolean {
  if (flt.isReturnToBase || flt.carrierAircraftId || flt.isInterceptorPatrol) return false;
  return MUNITION_BY_ID[flt.munitionId].profile !== 'airstrike';
}

function isReadOnlyAiTarget(
  flt: { isAiStrike?: boolean },
  mode: 'sandbox' | 'ai' | 'frontline',
): boolean {
  return mode === 'ai' && Boolean(flt.isAiStrike);
}

function estimateFlightAltitudeMeters(flt: ActiveFlight, altMode: AltitudeMode): number {
  if (flt.uavPhysics) {
    return Math.round(flt.uavPhysics.altitudeM);
  }
  if (flt.carrierAircraftId) {
    const acSpec = RUSSIAN_AIRCRAFT_BY_ID[flt.carrierAircraftId];
    if (acSpec?.isHelicopter) {
      return altMode === 'ultra-low' ? 65 : altMode === 'low' ? 180 : 380;
    }
    if (flt.carrierAircraftId === 'orion') {
      return altMode === 'ultra-low' ? 140 : altMode === 'low' ? 450 : 4800;
    }
    if (flt.carrierAircraftId === 'tu95' || flt.carrierAircraftId === 'tu160') {
      return 9200;
    }
    return altMode === 'ultra-low' ? 160 : altMode === 'low' ? 420 : 7600;
  }
  const spec = MUNITION_BY_ID[flt.munitionId];
  if (spec.profile === 'ballistic') {
    const prog = Math.max(0, Math.min(1, flt.coveredKm / Math.max(1, flt.totalDistanceKm)));
    return Math.round(900 + Math.sin(prog * Math.PI) * 34000);
  }
  if (spec.profile === 'kab') {
    const prog = Math.max(0, Math.min(1, flt.coveredKm / Math.max(1, flt.totalDistanceKm)));
    return Math.round(750 + (1 - prog) * 7200);
  }
  if (spec.profile === 'prop-drone') {
    if (altMode === 'ultra-low') return 45;
    if (altMode === 'low') return 180;
    return spec.isRecon ? 1450 : 1200;
  }
  if (spec.profile === 'jet-drone') {
    if (altMode === 'ultra-low') return 60;
    if (altMode === 'low') return 220;
    return 2400;
  }
  // cruise / airstrike
  if (altMode === 'ultra-low') return 45;
  if (altMode === 'low') return 120;
  return flt.munitionId === 'kh22' ? 6500 : 1900;
}

function buildSelectedFlightInfo(
  flt: ActiveFlight,
  timeScaleVal = 1,
  lang: AppLang = 'ru',
): SelectedFlightInfo {
  const spec = MUNITION_BY_ID[flt.munitionId];
  const acSpec = flt.carrierAircraftId ? RUSSIAN_AIRCRAFT_BY_ID[flt.carrierAircraftId] : undefined;
  const altMode = getFlightAltitudeMode(flt);
  const kabMaxKm = !flt.carrierAircraftId && !flt.isInterceptorPatrol ? spec.maxRangeKm : undefined;
  const remKmRaw = kabMaxKm
    ? Math.max(0, kabMaxKm - (flt.lifetimeFlownKm ?? flt.coveredKm))
    : Math.max(0, flt.totalDistanceKm - flt.coveredKm);
  const remKm = Math.round(remKmRaw);
  const simSpd = flt.currentSpeedKmPerSec ?? (acSpec ? acSpec.simSpeedKmPerSec : spec.simSpeedKmPerSec);
  const speedKmh = flt.uavPhysics
    ? Math.round(flt.uavPhysics.speedKmh)
    : acSpec
      ? Math.round(
          acSpec.isHelicopter
            ? 275
            : flt.carrierAircraftId === 'orion'
              ? 200
              : acSpec.roleType === 'interceptor'
                ? 1450
                : 860,
        )
      : spec.realSpeedKmh;
  const effRate = Math.max(0.25, simSpd * Math.max(0.2, timeScaleVal));
  const etaSec = flt.manualSteering && !kabMaxKm ? 0 : Math.max(0, Math.round(remKmRaw / effRate));
  const uav = flt.uavPhysics;
  return {
    id: flt.id,
    munitionId: flt.munitionId,
    carrierAircraftId: flt.carrierAircraftId,
    isAiStrike: flt.isAiStrike,
    lowAltitude: flt.lowAltitude,
    altitudeMode: altMode,
    remainingKm: remKm,
    speedKmh,
    altitudeMeters: estimateFlightAltitudeMeters(flt, altMode),
    etaSec,
    aiAutonomousHunt: flt.aiAutonomousHunt,
    aiHuntState: flt.aiHuntState,
    ...(uav
      ? {
          targetAltitudeMeters: Math.round(uav.targetAltitudeM),
          targetSpeedKmh: Math.round(uav.targetSpeedKmh),
          verticalSpeedMps: Number(uav.vSpeedMps.toFixed(1)),
          pitchDeg: Math.round(uav.pitchDeg),
          rollDeg: Math.round(uav.rollDeg),
          turnRateDegPerSec: Number(uav.turnRateDegPerSec.toFixed(1)),
          turnRadiusM: uav.turnRadiusM,
          flightStatus: uav.status,
          isUavPhysics: true,
          telemetryLine: formatUavTelemetryLine(uav, lang),
        }
      : {}),
  };
}

function computePointAheadKm(
  lat: number,
  lng: number,
  bearingDeg: number,
  distKm: number,
): RoutePoint {
  const rad = (bearingDeg * Math.PI) / 180;
  return {
    lat: lat + (Math.cos(rad) * distKm) / 111.32,
    lng:
      lng +
      (Math.sin(rad) * distKm) / (111.32 * Math.max(0.2, Math.cos((lat * Math.PI) / 180))),
  };
}

function computeAirfieldTakeoffWaypoints(
  map: L.Map | null,
  af: { lat: number; lng: number },
  towardLat: number,
  towardLng: number,
): { waypoints: RoutePoint[]; runwayBearingDeg: number } {
  const leg = resolveLegRoute(af.lat, af.lng, towardLat, towardLng);
  const firstAim = leg.route.length > 2 ? leg.route[1] : { lat: towardLat, lng: towardLng };
  const trailingPts = leg.route.length > 2 ? leg.route.slice(2) : [];

  if (!map) {
    return {
      waypoints:
        leg.route.length >= 2
          ? leg.route
          : [
              { lat: af.lat, lng: af.lng },
              { lat: towardLat, lng: towardLng },
            ],
      runwayBearingDeg: computeBearingDeg(af.lat, af.lng, firstAim.lat, firstAim.lng),
    };
  }
  const afPt = map.latLngToContainerPoint([af.lat, af.lng]);
  const destPt = map.latLngToContainerPoint([firstAim.lat, firstAim.lng]);
  const ux = Math.cos(AIRFIELD_RUNWAY_TILT_RAD);
  const uy = Math.sin(AIRFIELD_RUNWAY_TILT_RAD);
  const thrOffset = getAirfieldRunwayHalfLengthPx(map.getZoom()) * 0.86;
  const dot = (destPt.x - afPt.x) * ux + (destPt.y - afPt.y) * uy;
  const dir = dot >= 0 ? 1 : -1;
  const entryLL = map.containerPointToLatLng(
    L.point(afPt.x - dir * ux * thrOffset, afPt.y - dir * uy * thrOffset),
  );
  const exitLL = map.containerPointToLatLng(
    L.point(afPt.x + dir * ux * thrOffset, afPt.y + dir * uy * thrOffset),
  );
  const runwayEntry: RoutePoint = { lat: entryLL.lat, lng: entryLL.lng };
  const runwayExit: RoutePoint = { lat: exitLL.lat, lng: exitLL.lng };
  const runwayBearingDeg = computeBearingDeg(
    runwayEntry.lat,
    runwayEntry.lng,
    runwayExit.lat,
    runwayExit.lng,
  );

  // Fly straight ahead off the runway centerline before banking smoothly toward the destination
  const distToDestKm = haversineDistanceKm(runwayExit.lat, runwayExit.lng, firstAim.lat, firstAim.lng);
  const runwayLenKm = Math.max(2, haversineDistanceKm(runwayEntry.lat, runwayEntry.lng, runwayExit.lat, runwayExit.lng));
  const climbKm = Math.min(
    distToDestKm * 0.42,
    Math.max(4.5, Math.min(24, Math.max(runwayLenKm * 0.9, distToDestKm * 0.14))),
  );
  if (distToDestKm < 8 || climbKm < 2.5) {
    return {
      waypoints: [runwayEntry, runwayExit, firstAim, ...trailingPts],
      runwayBearingDeg,
    };
  }

  const climbOutPt = computePointAheadKm(runwayExit.lat, runwayExit.lng, runwayBearingDeg, climbKm);
  const remDistKm = haversineDistanceKm(climbOutPt.lat, climbOutPt.lng, firstAim.lat, firstAim.lng);
  const postBearing = computeBearingDeg(climbOutPt.lat, climbOutPt.lng, firstAim.lat, firstAim.lng);
  const angDiff = Math.abs(((postBearing - runwayBearingDeg + 540) % 360) - 180);

  const waypoints: RoutePoint[] = [runwayEntry, runwayExit, climbOutPt];
  if (remDistKm > 10 && angDiff > 12) {
    const turnRadiusKm = Math.max(
      3.5,
      Math.min(28, remDistKm * 0.36) * Math.min(1, angDiff / 55),
    );
    const pCtrl = computePointAheadKm(climbOutPt.lat, climbOutPt.lng, runwayBearingDeg, turnRadiusKm);
    const postHeading = computeBearingDeg(pCtrl.lat, pCtrl.lng, firstAim.lat, firstAim.lng);
    const pEnd = computePointAheadKm(pCtrl.lat, pCtrl.lng, postHeading, turnRadiusKm);
    for (const t of [0.25, 0.5, 0.75, 1.0]) {
      const omt = 1 - t;
      waypoints.push({
        lat: omt * omt * climbOutPt.lat + 2 * omt * t * pCtrl.lat + t * t * pEnd.lat,
        lng: omt * omt * climbOutPt.lng + 2 * omt * t * pCtrl.lng + t * t * pEnd.lng,
      });
    }
  }
  waypoints.push(firstAim, ...trailingPts);

  return {
    waypoints,
    runwayBearingDeg,
  };
}

function computeSmoothUturnPoints(
  fromLat: number,
  fromLng: number,
  entryHeadingDeg: number,
  targetLat: number,
  targetLng: number,
): RoutePoint[] {
  const distToTargetKm = haversineDistanceKm(fromLat, fromLng, targetLat, targetLng);
  if (distToTargetKm < 4) return [];

  const directBearing = computeBearingDeg(fromLat, fromLng, targetLat, targetLng);
  const signedDelta = ((directBearing - entryHeadingDeg + 540) % 360) - 180;
  if (Math.abs(signedDelta) <= 20) return [];

  // Continue flying forward briefly past the launch point while missiles clear pylons
  const leadKm = Math.min(11, Math.max(4.5, distToTargetKm * 0.085));
  const pLead = computePointAheadKm(fromLat, fromLng, entryHeadingDeg, leadKm);

  const turnSign = signedDelta >= 0 ? 1 : -1;
  const radiusKm = Math.min(24, Math.max(8.5, distToTargetKm * 0.14));
  const centerBearing = (entryHeadingDeg + turnSign * 90 + 360) % 360;
  const centerPt = computePointAheadKm(pLead.lat, pLead.lng, centerBearing, radiusKm);
  const dCenter = haversineDistanceKm(centerPt.lat, centerPt.lng, targetLat, targetLng);
  const radialStart = (entryHeadingDeg - turnSign * 90 + 360) % 360;

  let radialExit: number;
  if (dCenter > radiusKm * 1.15) {
    const bearingCenterToTarget = computeBearingDeg(
      centerPt.lat,
      centerPt.lng,
      targetLat,
      targetLng,
    );
    const phiDeg =
      (Math.acos(Math.min(1, Math.max(-1, radiusKm / dCenter))) * 180) / Math.PI;
    radialExit = (bearingCenterToTarget - turnSign * phiDeg + 360) % 360;
  } else {
    radialExit = (radialStart + turnSign * 175 + 360) % 360;
  }

  const rawSweepDeg = ((radialExit - radialStart) * turnSign + 360) % 360;
  if (rawSweepDeg < 18) return [pLead];

  const sweepDeg = Math.min(255, Math.max(40, rawSweepDeg));
  const steps = Math.max(4, Math.min(9, Math.ceil(sweepDeg / 24)));
  const pts: RoutePoint[] = [pLead];
  for (let i = 1; i <= steps; i++) {
    const radial = (radialStart + turnSign * ((sweepDeg * i) / steps) + 360) % 360;
    pts.push(computePointAheadKm(centerPt.lat, centerPt.lng, radial, radiusKm));
  }
  return pts;
}

function computeAirfieldRtbWaypoints(
  map: L.Map | null,
  af: { lat: number; lng: number },
  fromLat: number,
  fromLng: number,
  entryHeadingDeg?: number,
): { waypoints: RoutePoint[]; hasRunwayLanding: boolean } {
  const leg = resolveLegRoute(fromLat, fromLng, af.lat, af.lng);
  const midPts = leg.route.length > 2 ? leg.route.slice(1, -1) : [];
  const approachOrigin = midPts.length > 0 ? midPts[midPts.length - 1] : { lat: fromLat, lng: fromLng };

  if (!map) {
    const uturnNoMap =
      entryHeadingDeg !== undefined && Number.isFinite(entryHeadingDeg)
        ? computeSmoothUturnPoints(
            fromLat,
            fromLng,
            entryHeadingDeg,
            (midPts[0] ?? af).lat,
            (midPts[0] ?? af).lng,
          )
        : [];
    return {
      waypoints:
        uturnNoMap.length > 0
          ? [{ lat: fromLat, lng: fromLng }, ...uturnNoMap, ...midPts, { lat: af.lat, lng: af.lng }]
          : leg.route.length >= 2
            ? leg.route
            : [
                { lat: fromLat, lng: fromLng },
                { lat: af.lat, lng: af.lng },
              ],
      hasRunwayLanding: false,
    };
  }
  const afPt = map.latLngToContainerPoint([af.lat, af.lng]);
  const fromPt = map.latLngToContainerPoint([approachOrigin.lat, approachOrigin.lng]);
  const ux = Math.cos(AIRFIELD_RUNWAY_TILT_RAD);
  const uy = Math.sin(AIRFIELD_RUNWAY_TILT_RAD);
  const thrOffset = getAirfieldRunwayHalfLengthPx(map.getZoom()) * 0.86;
  // Touch down on the threshold facing the incoming aircraft and roll along the runway
  const dot = (fromPt.x - afPt.x) * ux + (fromPt.y - afPt.y) * uy;
  const approachSide = dot >= 0 ? 1 : -1;
  const touchdownLL = map.containerPointToLatLng(
    L.point(afPt.x + approachSide * ux * thrOffset, afPt.y + approachSide * uy * thrOffset),
  );
  const rolloutLL = map.containerPointToLatLng(
    L.point(
      afPt.x - approachSide * ux * (thrOffset * 0.82),
      afPt.y - approachSide * uy * (thrOffset * 0.82),
    ),
  );
  const touchdown: RoutePoint = { lat: touchdownLL.lat, lng: touchdownLL.lng };
  const rolloutStop: RoutePoint = { lat: rolloutLL.lat, lng: rolloutLL.lng };
  const distToAfKm = haversineDistanceKm(approachOrigin.lat, approachOrigin.lng, af.lat, af.lng);
  const finalAlignPt: RoutePoint | null =
    distToAfKm > 24
      ? (() => {
          const ll = map.containerPointToLatLng(
            L.point(afPt.x + approachSide * ux * (thrOffset * 2.0), afPt.y + approachSide * uy * (thrOffset * 2.0)),
          );
          return { lat: ll.lat, lng: ll.lng };
        })()
      : null;

  const firstRtbTarget = midPts[0] ?? finalAlignPt ?? touchdown;
  const uturnPts =
    entryHeadingDeg !== undefined && Number.isFinite(entryHeadingDeg)
      ? computeSmoothUturnPoints(
          fromLat,
          fromLng,
          entryHeadingDeg,
          firstRtbTarget.lat,
          firstRtbTarget.lng,
        )
      : [];

  return {
    waypoints: [
      { lat: fromLat, lng: fromLng },
      ...uturnPts,
      ...midPts,
      ...(finalAlignPt ? [finalAlignPt] : []),
      touchdown,
      rolloutStop,
    ],
    hasRunwayLanding: true,
  };
}

export const TacticalMap = memo(function TacticalMap({
  gameMode,
  frontlineFaction = 'blue',
  frontlineSpeed = 1,
  frontlinePaused = false,
  frontlineResetSignal = 0,
  frontlineAdvanceDaySignal = 0,
  frontlineMobileTool = 'draw',
  frontlineGreyWidthKm = 2.0,
  frontlineCaptureDurationSec = 4,
  launchers,
  airfields,
  airDefenses,
  buildings,
  pendingPlacement,
  selectedLauncherId,
  selectedLauncherIds,
  selectedPvoId = null,
  money = 0,
  isMobileMultiSelect = false,
  aiEvadePvo = false,
  lang = 'ru',
  selectedAirfieldId,
  selectedFlightId,
  su57DropPoint,
  airfieldLaunchPoint,
  airfieldMissileWaypoints,
  launchAirfieldSignal,
  isPlottingRoute,
  routeWaypoints,
  routeLaunchCount,
  routeRadiusKm = 0,
  routeAltitudeMode,
  launchRouteSignal,
  isPlottingFlightRoute,
  flightRouteWaypoints,
  applyFlightRouteSignal,
  flightAltitudeCommand = null,
  exitFollowCamSignal,
  detonateFlightSignal,
  launchAiHuntSignal = 0,
  handOverFlightToAiSignal = 0,
  aiWaveSignal,
  pendingAiWaveOrders,
  pendingAiSorties,
  buildingScale,
  timeScale,
  simTimeMinutes,
  mapStyle,
  showLabels,
  showRaions,
  showFrontline,
  nightEnabled = true,
  alertRadiusKm,
  alertHoldoverSec,
  clearSignal,
  restoreStatsTrigger = null,
  focusCoords,
  searchPin = null,
  isMobile = false,
  mobileSteerDir = 0,
  mobileThrottleDir = 0,
  mobileAltDir = 0,
  flightControlPulse = null,
  onChangeMapStyle,
  onPlaceStrikeLauncher,
  onPlaceNavalShip,
  onPlaceAirfield,
  onPlaceAirDefense,
  onPlaceBuilding,
  onSelectLauncher,
  onSelectLaunchers,
  onToggleSelectLauncher,
  onSelectPvo,
  onConsumeLaunchBudget,
  onSelectAirfield,
  onSelectFlight,
  onFollowCamChange,
  onAddFlightWaypoint,
  onFlightRouteApplied,
  onSetSu57DropPoint,
  onSetAirfieldLaunchPoint,
  onAddAirfieldWaypoint,
  onAirfieldLaunched,
  onLaunchAirfieldSortie,
  onAirfieldAircraftReturned,
  ferryOrder = null,
  onAiWaveOrdersConsumed,
  onRemoveLauncher,
  onRemoveAirfield,
  onRemovePvo,
  onRemoveBuilding,
  onCancelPending,
  onAddWaypoint,
  onRouteLaunched,
  onLaunchStarted,
  onPvoFired,
  onUnitsDestroyed,
  onAirDefensesDamaged,
  onBuildingsDamaged,
  onTacticalEvent,
  onTelegramIntel,
  onWarning,
  onStatsChange,
  onAiIntelSync,
  onDecoyPopped,
  onMapReady,
  onFrontlineStatsChange,
  onFrontlineCombatEvent,
  onFrontlineCapture,
}: TacticalMapProps) {
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const baseTileLayerRef = useRef<SmoothCachedTileLayer | null>(null);
  const labelsLayerRef = useRef<SmoothCachedTileLayer | null>(null);
  const raionsLayerRef = useRef<L.GeoJSON | null>(null);
  const russiaRegionsLayerRef = useRef<L.GeoJSON | null>(null);
  const occupiedLayerRef = useRef<L.GeoJSON | null>(null);
  const alertBorderGroupRef = useRef<L.LayerGroup | null>(null);
  const alertBoundaryArcsRef = useRef<AlertBoundaryArc[] | null>(null);
  const updateAlertBordersRef = useRef<((threats: Map<string, ThreatLevel>) => void) | null>(null);
  const blackoutLayerRef = useRef<L.GeoJSON | null>(null);
  const blackoutOblastPolyMapRef = useRef<Map<string, L.Path>>(new Map());
  const prevBlackoutOblastsRef = useRef<Set<string>>(new Set());
  const raionPolygonMapRef = useRef<Map<string, L.Path>>(new Map());
  const activeThreatsRef = useRef<Map<string, ThreatLevel>>(new Map());
  const raionHoldoversRef = useRef<Map<string, { droneHold: number; missileHold: number }>>(
    new Map(),
  );

  const [hoveredRaion, setHoveredRaion] = useState<{
    meta: RaionMeta;
    threat: ThreatLevel;
    zoneStatus: FrontlineZoneStatus | null;
    blackout?: boolean;
  } | null>(null);
  const [alertCounts, setAlertCounts] = useState<{ drone: number; missile: number }>({
    drone: 0,
    missile: 0,
  });

  const flightsRef = useRef<ActiveFlight[]>([]);
  const scheduledSalvoRef = useRef<ScheduledRouteSalvo[]>([]);
  const fallingBombsRef = useRef<FallingBomb[]>([]);
  const interceptorsRef = useRef<SamInterceptor[]>([]);
  const interceptBurstsRef = useRef<InterceptBurst[]>([]);
  const crashingTargetsRef = useRef<CrashingTarget[]>([]);
  const pvoLaunchFlashesRef = useRef<PvoLaunchPlume[]>([]);
  const explosionsRef = useRef<ActiveExplosion[]>([]);
  const flashRevealedUntilMsRef = useRef<Map<string, number>>(new Map());
  const reconExpiresRemainingRef = useRef<Map<string, number>>(new Map());
  const decoyPopsRef = useRef<
    Array<{
      id: string;
      lat: number;
      lng: number;
      age: number;
      duration: number;
      isFoam?: boolean;
      isRadarDecoy?: boolean;
    }>
  >([]);
  const lastIntelSyncAtMsRef = useRef<number>(0);
  const fireTrucksRef = useRef<FireTruckEntity[]>([]);
  const buildingFireIntensityRef = useRef<Map<string, number>>(new Map());
  const buildingFireBaseIntensityRef = useRef<Map<string, number>>(new Map());
  const buildingFireDurationSimSecRef = useRef<Map<string, number>>(new Map());
  const buildingFireDispatchReadyAtRef = useRef<Map<string, number>>(new Map());
  const buildingRescueReportRef = useRef<Map<string, PendingBuildingRescueReport>>(new Map());
  const extinguishedBuildingsRef = useRef<Set<string>>(new Set());
  const dtekTrucksRef = useRef<DtekTruckEntity[]>([]);
  const dtekDispatchReadyAtRef = useRef<Map<string, number>>(new Map());
  const dtekRepairAccumRef = useRef<Map<string, number>>(new Map());
  const dtekSyncAtRef = useRef<number>(0);
  const nightCityNodesRef = useRef<NightCityLightNode[] | null>(null);
  const nightMarblePaneRef = useRef<HTMLElement | null>(null);
  const nightMarbleLayerRef = useRef<SmoothCachedTileLayer | null>(null);
  const lastNightMarbleStateRef = useRef<string>('');
  const nightCityGridPaneRef = useRef<HTMLElement | null>(null);
  const nightCityGridLayerRef = useRef<SmoothCachedTileLayer | null>(null);
  const lastNightCityGridStateRef = useRef<string>('');
  const nightEnabledRef = useRef(nightEnabled);
  nightEnabledRef.current = nightEnabled;
  const lastMapFilterRef = useRef<string>('');
  const lastLabelOpacityRef = useRef<string>('');
  const isPanningRef = useRef(false);
  const pvoCooldownsRef = useRef<Record<string, number>>({});
  const mgBurstRemainingRef = useRef<Record<string, number>>({});
  const mobilePvoStateRef = useRef<
    Record<
      string,
      {
        homeLat: number;
        homeLng: number;
        lat: number;
        lng: number;
        targetLat: number;
        targetLng: number;
        chassisHeadingDeg: number;
        turretHeadingDeg: number;
      }
    >
  >({});
  const ballisticTelStateRef = useRef<
    Map<
      string,
      {
        targetHeadingDeg: number;
        erectProgress: number;
        phase: 'erecting' | 'holding' | 'retracting';
        holdSec: number;
      }
    >
  >(new Map());
  const totalExplosionsRef = useRef(0);
  const totalInterceptsRef = useRef(0);
  const totalMissesRef = useRef(0);
  const totalLaunchesRef = useRef(0);
  const totalDestroyedByStrikesRef = useRef(0);
  const forceAlertUpdateRef = useRef(false);
  const zoomAnimRef = useRef<{
    active: boolean;
    targetZoom: number;
    anchorPoint: L.Point;
  }>({
    active: false,
    targetZoom: DEFAULT_ZOOM,
    anchorPoint: L.point(0, 0),
  });
  const touchPinchRef = useRef<{
    active: boolean;
    startDist: number;
    startZoom: number;
    cooldownUntil: number;
  }>({
    active: false,
    startDist: 0,
    startZoom: DEFAULT_ZOOM,
    cooldownUntil: 0,
  });

  const gameModeRef = useRef(gameMode);
  gameModeRef.current = gameMode;
  const frontlineFactionRef = useRef<FrontlineFaction>(frontlineFaction);
  frontlineFactionRef.current = frontlineFaction;
  const frontlineSpeedRef = useRef<FrontlineSpeed>(frontlineSpeed);
  frontlineSpeedRef.current = frontlineSpeed;
  const frontlinePausedRef = useRef<boolean>(frontlinePaused);
  frontlinePausedRef.current = frontlinePaused;
  const frontlineMobileToolRef = useRef<'draw' | 'pan'>(frontlineMobileTool);
  frontlineMobileToolRef.current = frontlineMobileTool;
  const frontlineGreyWidthKmRef = useRef<number>(frontlineGreyWidthKm);
  frontlineGreyWidthKmRef.current = frontlineGreyWidthKm;
  const frontlineCaptureDurationSecRef = useRef<number>(frontlineCaptureDurationSec);
  frontlineCaptureDurationSecRef.current = frontlineCaptureDurationSec;
  const searchPinRef = useRef<SearchPinState | null>(null);
  searchPinRef.current = searchPin ?? null;
  const frontlineStateRef = useRef<FrontlineState | null>(null);
  const frontlineStrokeRef = useRef<{
    active: boolean;
    pointerId: 'mouse' | 'touch';
    rawCoords: Position[];
    cursorCoord: Position | null;
    lastScreenX: number;
    lastScreenY: number;
    validStart: boolean;
  }>({
    active: false,
    pointerId: 'mouse',
    rawCoords: [],
    cursorCoord: null,
    lastScreenX: 0,
    lastScreenY: 0,
    validStart: true,
  });
  const frontlineRmbPanRef = useRef<{
    active: boolean;
    lastX: number;
    lastY: number;
    moved: boolean;
  }>({
    active: false,
    lastX: 0,
    lastY: 0,
    moved: false,
  });
  const frontlineTwoFingerMidRef = useRef<{ active: boolean; x: number; y: number }>({
    active: false,
    x: 0,
    y: 0,
  });
  const frontlineCompositeCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const lastFrontlineStatsEmitAtRef = useRef<number>(0);
  const launchersRef = useRef(launchers);
  launchersRef.current = launchers;
  const airfieldsRef = useRef(airfields);
  airfieldsRef.current = airfields;
  const airDefensesRef = useRef(airDefenses);
  airDefensesRef.current = airDefenses;
  const buildingsRef = useRef(buildings);
  buildingsRef.current = buildings;
  const powerGridStateRef = useRef<PowerGridState>(computePowerGridState(buildings));
  const syncPowerGridVisualsRef = useRef<(announce: boolean, forceRestyle?: boolean) => void>(
    () => {},
  );
  const pendingRef = useRef(pendingPlacement);
  pendingRef.current = pendingPlacement;
  const effectiveSelectedIds =
    selectedLauncherIds ?? (selectedLauncherId ? [selectedLauncherId] : []);
  const primarySelectedId = selectedLauncherId ?? effectiveSelectedIds[0] ?? null;
  const selectedRef = useRef(primarySelectedId);
  selectedRef.current = primarySelectedId;
  const selectedIdsRef = useRef<string[]>(effectiveSelectedIds);
  selectedIdsRef.current = effectiveSelectedIds;
  const selectedPvoRef = useRef(selectedPvoId);
  selectedPvoRef.current = selectedPvoId;
  const playerMoneyRef = useRef(money);
  playerMoneyRef.current = money;
  const isMobileMultiSelectRef = useRef(isMobileMultiSelect);
  isMobileMultiSelectRef.current = isMobileMultiSelect;
  const aiEvadePvoRef = useRef(aiEvadePvo);
  aiEvadePvoRef.current = aiEvadePvo;
  const langPropRef = useRef<AppLang>(lang);
  langPropRef.current = lang;
  const aiHoverPreviewCacheRef = useRef<{
    sig: string;
    atMs: number;
    routesByLauncher: Map<string, { points: RoutePoint[]; bypassedAll: boolean }>;
  }>({
    sig: '',
    atMs: 0,
    routesByLauncher: new Map(),
  });
  const selectedAirfieldRef = useRef(selectedAirfieldId);
  selectedAirfieldRef.current = selectedAirfieldId;
  const selectedFlightRef = useRef(selectedFlightId);
  selectedFlightRef.current = selectedFlightId;
  const su57DropPointRef = useRef(su57DropPoint);
  su57DropPointRef.current = su57DropPoint;
  const airfieldLaunchPointRef = useRef(airfieldLaunchPoint);
  airfieldLaunchPointRef.current = airfieldLaunchPoint;
  const airfieldMissileWaypointsRef = useRef(airfieldMissileWaypoints);
  airfieldMissileWaypointsRef.current = airfieldMissileWaypoints;
  const plottingRef = useRef(isPlottingRoute);
  plottingRef.current = isPlottingRoute;
  const waypointsRef = useRef(routeWaypoints);
  waypointsRef.current = routeWaypoints;
  const routeLaunchCountRef = useRef(routeLaunchCount);
  routeLaunchCountRef.current = routeLaunchCount;
  const routeRadiusKmRef = useRef(routeRadiusKm);
  routeRadiusKmRef.current = routeRadiusKm;
  const routeAltitudeModeRef = useRef<AltitudeMode>(routeAltitudeMode);
  routeAltitudeModeRef.current = routeAltitudeMode;
  const plottingFlightRef = useRef(isPlottingFlightRoute);
  plottingFlightRef.current = isPlottingFlightRoute;
  const flightWaypointsRef = useRef(flightRouteWaypoints);
  flightWaypointsRef.current = flightRouteWaypoints;
  const followCamFlightIdRef = useRef<string | null>(null);
  const keysHeldRef = useRef<{ a: boolean; d: boolean; w: boolean; s: boolean; q: boolean; e: boolean }>({
    a: false,
    d: false,
    w: false,
    s: false,
    q: false,
    e: false,
  });
  const pendingDetonateFlightIdRef = useRef<string | null>(null);
  const telemetryEmitTimerRef = useRef<number>(0);
  const prevOblastAlertsRef = useRef<Map<string, ThreatLevel>>(new Map());
  const oblastDorozvedkaTimersRef = useRef<Record<string, number>>({});
  const simClockSecRef = useRef(0);
  const simTimeMinutesRef = useRef(simTimeMinutes);
  simTimeMinutesRef.current = simTimeMinutes;
  const smoothSimMinutesRef = useRef(simTimeMinutes);
  const prevSimMinutesPropRef = useRef(simTimeMinutes);
  if (simTimeMinutes !== prevSimMinutesPropRef.current) {
    if (Math.abs(simTimeMinutes - smoothSimMinutesRef.current) > 4) {
      smoothSimMinutesRef.current = simTimeMinutes;
    }
    prevSimMinutesPropRef.current = simTimeMinutes;
  }
  const lastStatsEmitAtMsRef = useRef(0);
  const pendingStatsEmitRef = useRef(false);
  const oblastSummaryStateRef = useRef<Record<string, { sig: string; sentAtSec: number }>>({});
  const lastHoveredKeyRef = useRef<string>('');
  const lastSentFlightSelRef = useRef<string>('');
  const canvasSizeRef = useRef<{ w: number; h: number }>({ w: 800, h: 600 });
  const nationalSummaryStateRef = useRef<{
    UA: { sig: string; sentAtSec: number; hadActive: boolean };
    RU: { sig: string; sentAtSec: number; hadActive: boolean };
  }>({
    UA: { sig: '', sentAtSec: 0, hadActive: false },
    RU: { sig: '', sentAtSec: 0, hadActive: false },
  });
  const pendingAiWaveOrdersRef = useRef(pendingAiWaveOrders);
  pendingAiWaveOrdersRef.current = pendingAiWaveOrders;
  const pendingAiSortiesRef = useRef(pendingAiSorties);
  pendingAiSortiesRef.current = pendingAiSorties;
  const buildingScaleRef = useRef(buildingScale);
  buildingScaleRef.current = buildingScale;
  const timeScaleRef = useRef(timeScale);
  timeScaleRef.current = timeScale;
  const alertRadiusKmRef = useRef(alertRadiusKm);
  alertRadiusKmRef.current = alertRadiusKm;
  const alertHoldoverSecRef = useRef(alertHoldoverSec);
  alertHoldoverSecRef.current = alertHoldoverSec;
  const isMobileRef = useRef(isMobile);
  isMobileRef.current = isMobile;
  const mobileSteerDirRef = useRef<-1 | 0 | 1>(mobileSteerDir);
  mobileSteerDirRef.current = mobileSteerDir;
  const mobileThrottleDirRef = useRef<-1 | 0 | 1>(mobileThrottleDir);
  mobileThrottleDirRef.current = mobileThrottleDir;
  const mobileAltDirRef = useRef<-1 | 0 | 1>(mobileAltDir);
  mobileAltDirRef.current = mobileAltDir;

  const onMapReadyRef = useRef(onMapReady);
  onMapReadyRef.current = onMapReady;
  const firstTickPaintedRef = useRef(false);
  const mapReadyNotifiedRef = useRef(false);
  const callbacksRef = useRef({
    onPlaceStrikeLauncher,
    onPlaceNavalShip,
    onPlaceAirfield,
    onPlaceAirDefense,
    onPlaceBuilding,
    onSelectLauncher,
    onSelectLaunchers,
    onToggleSelectLauncher,
    onSelectPvo,
    onConsumeLaunchBudget,
    onSelectAirfield,
    onSelectFlight,
    onFollowCamChange,
    onAddFlightWaypoint,
    onFlightRouteApplied,
    onSetSu57DropPoint,
    onSetAirfieldLaunchPoint,
    onAddAirfieldWaypoint,
    onAirfieldLaunched,
    onLaunchAirfieldSortie,
    onAirfieldAircraftReturned,
    onAiWaveOrdersConsumed,
    onRemoveLauncher,
    onRemoveAirfield,
    onRemovePvo,
    onRemoveBuilding,
    onCancelPending,
    onAddWaypoint,
    onRouteLaunched,
    onLaunchStarted,
    onPvoFired,
    onUnitsDestroyed,
    onAirDefensesDamaged,
    onBuildingsDamaged,
    onTacticalEvent,
    onTelegramIntel,
    onWarning,
    onStatsChange,
    onAiIntelSync,
    onDecoyPopped,
    onFrontlineStatsChange,
    onFrontlineCombatEvent,
    onFrontlineCapture,
  });
  callbacksRef.current = {
    onPlaceStrikeLauncher,
    onPlaceNavalShip,
    onPlaceAirfield,
    onPlaceAirDefense,
    onPlaceBuilding,
    onSelectLauncher,
    onSelectLaunchers,
    onToggleSelectLauncher,
    onSelectPvo,
    onConsumeLaunchBudget,
    onSelectAirfield,
    onSelectFlight,
    onFollowCamChange,
    onAddFlightWaypoint,
    onFlightRouteApplied,
    onSetSu57DropPoint,
    onSetAirfieldLaunchPoint,
    onAddAirfieldWaypoint,
    onAirfieldLaunched,
    onLaunchAirfieldSortie,
    onAirfieldAircraftReturned,
    onAiWaveOrdersConsumed,
    onRemoveLauncher,
    onRemoveAirfield,
    onRemovePvo,
    onRemoveBuilding,
    onCancelPending,
    onAddWaypoint,
    onRouteLaunched,
    onLaunchStarted,
    onPvoFired,
    onUnitsDestroyed,
    onAirDefensesDamaged,
    onBuildingsDamaged,
    onTacticalEvent,
    onTelegramIntel,
    onWarning,
    onStatsChange,
    onAiIntelSync,
    onDecoyPopped,
    onFrontlineStatsChange,
    onFrontlineCombatEvent,
    onFrontlineCapture,
  };

  const isPointInActiveRecon = (lat: number, lng: number): boolean => {
    for (const flt of flightsRef.current) {
      if (flt.isAiStrike) continue;
      const fSpec = MUNITION_BY_ID[flt.munitionId];
      if (!fSpec.isRecon) continue;
      const radiusKm = fSpec.reconRadiusKm ?? 65;
      if (haversineDistanceKm(flt.lat, flt.lng, lat, lng) <= radiusKm) {
        return true;
      }
    }
    return false;
  };

  const isPointInAiRecon = (lat: number, lng: number): boolean => {
    for (const flt of flightsRef.current) {
      if (!flt.isAiStrike) continue;
      const fSpec = MUNITION_BY_ID[flt.munitionId];
      if (!fSpec.isRecon) continue;
      const radiusKm = fSpec.reconRadiusKm ?? 65;
      if (haversineDistanceKm(flt.lat, flt.lng, lat, lng) <= radiusKm) {
        return true;
      }
    }
    return false;
  };

  const getAiVisibility = (
    obj: {
      id: string;
      isAi?: boolean;
      isRevealed?: boolean;
      intelStale?: boolean;
      reconDestroyedConfirmed?: boolean;
      reconRemainingSec?: number;
      lastSeenLat?: number;
      lastSeenLng?: number;
      lastSeenAtSimMin?: number;
    },
    liveLat: number,
    liveLng: number,
    nowPerfMs: number,
  ):
    | { mode: 'live'; lat: number; lng: number }
    | { mode: 'flash'; lat: number; lng: number }
    | {
        mode: 'ghost';
        lat: number;
        lng: number;
        lastSeenAtSimMin?: number;
        reconRemainingSec?: number;
        intelStale?: boolean;
      }
    | { mode: 'hidden'; lat: number; lng: number } => {
    if (gameModeRef.current !== 'ai' || !obj.isAi) {
      return { mode: 'live', lat: liveLat, lng: liveLng };
    }
    if (isPointInActiveRecon(liveLat, liveLng)) {
      return { mode: 'live', lat: liveLat, lng: liveLng };
    }
    const flashUntil = flashRevealedUntilMsRef.current.get(obj.id) ?? 0;
    if (flashUntil > nowPerfMs) {
      return { mode: 'flash', lat: liveLat, lng: liveLng };
    }
    const remSec = reconExpiresRemainingRef.current.get(obj.id) ?? obj.reconRemainingSec;
    if (obj.isRevealed && !obj.reconDestroyedConfirmed && (remSec === undefined || remSec > 0 || obj.intelStale)) {
      return {
        mode: 'ghost',
        lat: obj.lastSeenLat ?? liveLat,
        lng: obj.lastSeenLng ?? liveLng,
        lastSeenAtSimMin: obj.lastSeenAtSimMin,
        reconRemainingSec: remSec,
        intelStale: obj.intelStale,
      };
    }
    return { mode: 'hidden', lat: liveLat, lng: liveLng };
  };

  const getSelectedPlayerLaunchers = (): PlacedLauncher[] => {
    const ids =
      selectedIdsRef.current.length > 0
        ? selectedIdsRef.current
        : selectedRef.current
          ? [selectedRef.current]
          : [];
    const seen = new Set<string>();
    const result: PlacedLauncher[] = [];
    for (const id of ids) {
      if (seen.has(id)) continue;
      seen.add(id);
      const found = launchersRef.current.find((l) => l.id === id && !l.isAi);
      if (found) result.push(found);
    }
    return result;
  };

  const getCircleTargetableObjects = (
    centerLat: number,
    centerLng: number,
    radiusKm: number,
    launcher: PlacedLauncher,
    anchorPt?: RoutePoint,
    maxLegKm?: number,
  ): Array<{
    lat: number;
    lng: number;
    hp: number;
    distFromCenterKm: number;
    targetBuildingId?: string;
    targetPvoId?: string;
  }> => {
    if (radiusKm <= 0) return [];
    const launcherFaction = resolveLauncherFaction(launcher);
    const isAiMode = gameModeRef.current === 'ai';
    const isAiLauncher = Boolean(launcher.isAi);
    const out: Array<{
      lat: number;
      lng: number;
      hp: number;
      distFromCenterKm: number;
      targetBuildingId?: string;
      targetPvoId?: string;
    }> = [];

    for (const b of buildingsRef.current) {
      if (b.hp <= 0) continue;
      if (isAiMode && Boolean(b.isAi) === isAiLauncher) continue;
      if (isAiMode && !isAiLauncher && b.isAi && !b.isRevealed) continue;
      if (!isAiMode && isAiLauncher && b.isAi) continue;
      const tgtLat = isAiMode && b.isAi && b.lastSeenLat !== undefined && !isPointInActiveRecon(b.lat, b.lng) ? b.lastSeenLat : b.lat;
      const tgtLng = isAiMode && b.isAi && b.lastSeenLng !== undefined && !isPointInActiveRecon(b.lat, b.lng) ? b.lastSeenLng : b.lng;
      if (!isFactionTargetAllowed(launcherFaction, tgtLat, tgtLng).allowed) continue;
      const distC = haversineDistanceKm(centerLat, centerLng, tgtLat, tgtLng);
      if (distC > radiusKm) continue;
      if (anchorPt) {
        const leg = resolveLegRoute(anchorPt.lat, anchorPt.lng, tgtLat, tgtLng);
        if (!leg.allowed) continue;
        if (maxLegKm && leg.totalKm > maxLegKm) continue;
      }
      out.push({
        lat: tgtLat,
        lng: tgtLng,
        hp: b.hp,
        distFromCenterKm: distC,
        targetBuildingId: b.id,
      });
    }

    for (const p of airDefensesRef.current) {
      if (p.hp <= 0 || p.decoyPopped) continue;
      const pSpec = AIR_DEFENSE_BY_ID[p.airDefenseId];
      if (pSpec.isRadar) continue;
      if (isAiMode && Boolean(p.isAi) === isAiLauncher) continue;
      if (isAiMode && !isAiLauncher && p.isAi && !p.isRevealed) continue;
      if (!isAiMode && pSpec.faction === launcherFaction) continue;
      const m = mobilePvoStateRef.current[p.id];
      const liveLat = m ? m.lat : p.lat;
      const liveLng = m ? m.lng : p.lng;
      const useGhost =
        isAiMode && !isAiLauncher && p.isAi && !isPointInActiveRecon(liveLat, liveLng);
      const pLat = useGhost && p.lastSeenLat !== undefined ? p.lastSeenLat : liveLat;
      const pLng = useGhost && p.lastSeenLng !== undefined ? p.lastSeenLng : liveLng;
      if (!isFactionTargetAllowed(launcherFaction, pLat, pLng).allowed) continue;
      const distC = haversineDistanceKm(centerLat, centerLng, pLat, pLng);
      if (distC > radiusKm) continue;
      if (anchorPt) {
        const leg = resolveLegRoute(anchorPt.lat, anchorPt.lng, pLat, pLng);
        if (!leg.allowed) continue;
        if (maxLegKm && leg.totalKm > maxLegKm) continue;
      }
      out.push({
        lat: pLat,
        lng: pLng,
        hp: p.hp,
        distFromCenterKm: distC,
        targetPvoId: p.id,
      });
    }

    out.sort((a, b) => a.distFromCenterKm - b.distFromCenterKm);
    return out;
  };

  const isMunitionEligibleForAiHunt = (munitionId: MunitionId): boolean => {
    const s = MUNITION_BY_ID[munitionId];
    return !s.isRecon && (s.profile === 'prop-drone' || s.profile === 'jet-drone' || s.profile === 'cruise');
  };

  const computeDefaultAiHuntMaxSec = (munitionId: MunitionId): number => {
    const s = MUNITION_BY_ID[munitionId];
    return s.profile === 'prop-drone' ? 54 + Math.random() * 14 : 34 + Math.random() * 12;
  };

  const pickEnemyPatrolPoint = (
    attackerFaction: 'UA' | 'RU',
    fromLat: number,
    fromLng: number,
    headingHintDeg?: number,
    minDistKm = 65,
    maxDistKm = 165,
  ): RoutePoint => {
    const baseHeading =
      headingHintDeg !== undefined
        ? headingHintDeg
        : attackerFaction === 'UA'
          ? 72
          : 252;
    const offsets = [0, 35, -35, 70, -70, 105, -105, 140, -140, 175];
    for (const off of offsets) {
      for (let attempt = 0; attempt < 2; attempt += 1) {
        const ang = (baseHeading + off + (Math.random() - 0.5) * 26 + 360) % 360;
        const dist = minDistKm + Math.random() * Math.max(12, maxDistKm - minDistKm);
        const cand = computePointAheadKm(fromLat, fromLng, ang, dist);
        if (cand.lat < 44.6 || cand.lat > 54.6 || cand.lng < 22.8 || cand.lng > 41.2) continue;
        if (!isFactionTargetAllowed(attackerFaction, cand.lat, cand.lng).allowed) continue;
        if (!resolveLegRoute(fromLat, fromLng, cand.lat, cand.lng).allowed) continue;
        return cand;
      }
    }
    const anchorPool: RoutePoint[] =
      attackerFaction === 'UA'
        ? [
            { lat: 51.35 + (Math.random() - 0.5) * 1.4, lng: 36.6 + (Math.random() - 0.5) * 2.2 },
            { lat: 49.9 + (Math.random() - 0.5) * 1.3, lng: 38.6 + (Math.random() - 0.5) * 2.0 },
            { lat: 47.4 + (Math.random() - 0.5) * 1.1, lng: 37.9 + (Math.random() - 0.5) * 1.6 },
            { lat: 45.4 + (Math.random() - 0.5) * 0.7, lng: 34.3 + (Math.random() - 0.5) * 1.4 },
          ]
        : [
            { lat: 50.15 + (Math.random() - 0.5) * 1.4, lng: 32.8 + (Math.random() - 0.5) * 2.2 },
            { lat: 49.1 + (Math.random() - 0.5) * 1.4, lng: 31.4 + (Math.random() - 0.5) * 2.2 },
            { lat: 48.2 + (Math.random() - 0.5) * 1.2, lng: 33.8 + (Math.random() - 0.5) * 1.8 },
            { lat: 47.5 + (Math.random() - 0.5) * 1.0, lng: 30.8 + (Math.random() - 0.5) * 1.8 },
          ];
    for (const pt of anchorPool) {
      if (isFactionTargetAllowed(attackerFaction, pt.lat, pt.lng).allowed) {
        return pt;
      }
    }
    return attackerFaction === 'UA' ? { lat: 51.35, lng: 36.6 } : { lat: 49.35, lng: 32.1 };
  };

  const pickBestHuntTarget = (
    attackerFaction: 'UA' | 'RU',
    isAiStrike: boolean,
    fromLat: number,
    fromLng: number,
    claimedIds: Set<string>,
  ): {
    lat: number;
    lng: number;
    targetBuildingId?: string;
    targetPvoId?: string;
    claimKey: string;
  } | null => {
    const isAiMode = gameModeRef.current === 'ai';
    const candidates: Array<{
      lat: number;
      lng: number;
      targetBuildingId?: string;
      targetPvoId?: string;
      claimKey: string;
      score: number;
    }> = [];

    for (const b of buildingsRef.current) {
      if (b.hp <= 0) continue;
      if (isAiMode) {
        if (isAiStrike ? b.isAi : !b.isAi) continue;
        if (isAiStrike && !b.isRevealedToAi) continue;
        if (!isAiStrike && !b.isRevealed) continue;
      }
      const useGhost = isAiMode && !isAiStrike && b.isAi && !isPointInActiveRecon(b.lat, b.lng);
      const tLat = useGhost && b.lastSeenLat !== undefined ? b.lastSeenLat : b.lat;
      const tLng = useGhost && b.lastSeenLng !== undefined ? b.lastSeenLng : b.lng;
      if (!isFactionTargetAllowed(attackerFaction, tLat, tLng).allowed) continue;
      const d = haversineDistanceKm(fromLat, fromLng, tLat, tLng);
      const claimKey = `b:${b.id}`;
      candidates.push({
        lat: tLat,
        lng: tLng,
        targetBuildingId: b.id,
        claimKey,
        score: d + (claimedIds.has(claimKey) ? 260 : 0),
      });
    }

    for (const p of airDefensesRef.current) {
      if (p.hp <= 0 || p.decoyPopped) continue;
      const pSpec = AIR_DEFENSE_BY_ID[p.airDefenseId];
      if (pSpec.isRadar) continue;
      if (isAiMode) {
        if (isAiStrike ? p.isAi : !p.isAi) continue;
        if (isAiStrike && !p.isRevealedToAi) continue;
        if (!isAiStrike && (!p.isRevealed || p.reconDestroyedConfirmed)) continue;
      } else if (pSpec.faction === attackerFaction) {
        continue;
      }
      const m = mobilePvoStateRef.current[p.id];
      const liveLat = m ? m.lat : p.lat;
      const liveLng = m ? m.lng : p.lng;
      const useGhost = isAiMode && !isAiStrike && p.isAi && !isPointInActiveRecon(liveLat, liveLng);
      const tLat = useGhost && p.lastSeenLat !== undefined ? p.lastSeenLat : liveLat;
      const tLng = useGhost && p.lastSeenLng !== undefined ? p.lastSeenLng : liveLng;
      if (!isFactionTargetAllowed(attackerFaction, tLat, tLng).allowed) continue;
      const d = haversineDistanceKm(fromLat, fromLng, tLat, tLng);
      const claimKey = `p:${p.id}`;
      candidates.push({
        lat: tLat,
        lng: tLng,
        targetPvoId: p.id,
        claimKey,
        score: d + 85 + (claimedIds.has(claimKey) ? 260 : 0),
      });
    }

    for (const l of launchersRef.current) {
      if (l.ammo <= 0) continue;
      if (isAiMode) {
        if (isAiStrike ? l.isAi : !l.isAi) continue;
        if (isAiStrike && !l.isRevealedToAi) continue;
        if (!isAiStrike && !l.isRevealed) continue;
      } else if (resolveLauncherFaction(l) === attackerFaction) {
        continue;
      }
      const tLat = l.lat;
      const tLng = l.lng;
      if (!isFactionTargetAllowed(attackerFaction, tLat, tLng).allowed) continue;
      const d = haversineDistanceKm(fromLat, fromLng, tLat, tLng);
      const claimKey = `l:${l.id}`;
      candidates.push({
        lat: tLat,
        lng: tLng,
        claimKey,
        score: d + 145 + (claimedIds.has(claimKey) ? 260 : 0),
      });
    }

    if (candidates.length === 0) return null;
    candidates.sort((a, b) => a.score - b.score);
    const chosen = candidates[0];
    return {
      lat: chosen.lat,
      lng: chosen.lng,
      targetBuildingId: chosen.targetBuildingId,
      targetPvoId: chosen.targetPvoId,
      claimKey: chosen.claimKey,
    };
  };

  const buildWindingCurvedUavWaypoints = (
    rawPts: RoutePoint[],
    spec: (typeof MUNITION_BY_ID)[MunitionId],
    launcher: {
      id: string;
      lat: number;
      lng: number;
      munitionId: MunitionId;
      isAi?: boolean;
      factionOverride?: 'UA' | 'RU';
    },
    options: { addWindingBends?: boolean; addTerminalSnake?: boolean; preferSide?: -1 | 1 },
  ): RoutePoint[] => {
    if (!isFlyingWingAutopilotMunition(spec) || rawPts.length < 2) {
      return buildSmoothRoute(rawPts);
    }
    const livePvos = getLivePvosForPlanner(
      airDefensesRef.current,
      mobilePvoStateRef.current,
      gameModeRef.current,
    );
    const pvoCircles = buildThreateningPvoCircles(
      {
        id: launcher.id,
        lat: launcher.lat,
        lng: launcher.lng,
        munitionId: launcher.munitionId,
        isAi: launcher.isAi,
        factionOverride: launcher.factionOverride,
      },
      livePvos,
      gameModeRef.current,
    );
    return buildCurvedWindingUavRoute(rawPts, {
      canPassSegment: (a, b) => isFlightPathAllowed(a.lat, a.lng, b.lat, b.lng).allowed,
      isNearPvo: (pt) =>
        pvoCircles.some((c) => haversineDistanceKm(pt.lat, pt.lng, c.lat, c.lng) <= c.radiusKm + 4),
      addWindingBends: options.addWindingBends,
      addTerminalSnake: options.addTerminalSnake,
      preferSide: options.preferSide,
      maxRangeKm: spec.maxRangeKm,
    });
  };

  const buildAiHuntWaypoints = (
    fromLat: number,
    fromLng: number,
    currentBearingDeg: number | null,
    destPt: RoutePoint,
    isAiStrike: boolean,
    launcherId: string,
    munitionId: MunitionId,
    preferEvadeSide?: -1 | 1,
    factionOverride?: 'UA' | 'RU',
  ): RoutePoint[] => {
    const livePvos = getLivePvosForPlanner(
      airDefensesRef.current,
      mobilePvoStateRef.current,
      gameModeRef.current,
    );
    const pvoCircles = buildThreateningPvoCircles(
      { id: launcherId, lat: fromLat, lng: fromLng, munitionId, isAi: isAiStrike, factionOverride },
      livePvos,
      gameModeRef.current,
    );
    const spec = MUNITION_BY_ID[munitionId];
    const plan = computeAiEvadePvoRoute(
      { lat: fromLat, lng: fromLng },
      [destPt],
      pvoCircles,
      spec.maxRangeKm,
      preferEvadeSide ? { preferSide: preferEvadeSide } : undefined,
    );
    const planPts = plan.waypoints.length > 0 ? plan.waypoints : [destPt];
    const firstLegTarget = planPts[0];
    const uturn =
      currentBearingDeg !== null
        ? computeSmoothUturnPoints(
            fromLat,
            fromLng,
            currentBearingDeg,
            firstLegTarget.lat,
            firstLegTarget.lng,
          )
        : [];
    const raw: RoutePoint[] = [{ lat: fromLat, lng: fromLng }, ...uturn, ...planPts];
    const smooth =
      isFlyingWingAutopilotMunition(spec) && gameModeRef.current === 'ai' && isAiStrike
        ? buildCurvedWindingUavRoute(raw, {
            canPassSegment: (a, b) => isFlightPathAllowed(a.lat, a.lng, b.lat, b.lng).allowed,
            isNearPvo: (pt) =>
              pvoCircles.some((c) => haversineDistanceKm(pt.lat, pt.lng, c.lat, c.lng) <= c.radiusKm + 4),
            addWindingBends: currentBearingDeg === null && raw.length < 4,
            addTerminalSnake: !spec.isRecon,
            preferSide: preferEvadeSide,
            maxRangeKm: spec.maxRangeKm,
          })
        : buildSmoothRoute(raw);
    return smooth.length >= 2 ? smooth : [{ lat: fromLat, lng: fromLng }, destPt];
  };

  const resolveSalvoCircleAssignments = (
    centerDest: RoutePoint,
    radiusKm: number,
    salvoCount: number,
    launcher: PlacedLauncher,
    anchorPt: RoutePoint,
    maxLegKm?: number,
    explicitBuilding?: PlacedBuilding | null,
    explicitPvo?: PlacedAirDefense | null,
  ): CircleTargetAssignment[] => {
    if (salvoCount <= 1 || radiusKm <= 0) {
      return Array.from({ length: salvoCount }, () => ({
        dest: centerDest,
        targetBuildingId: explicitBuilding?.id,
        targetPvoId: explicitPvo?.id,
      }));
    }

    const spec = MUNITION_BY_ID[launcher.munitionId];
    const launcherFaction = resolveLauncherFaction(launcher);
    const objects = getCircleTargetableObjects(
      centerDest.lat,
      centerDest.lng,
      radiusKm,
      launcher,
      anchorPt,
      maxLegKm,
    );

    const assignments: CircleTargetAssignment[] = [];
    if (objects.length > 0) {
      const capPerObj = objects.map((obj) =>
        Math.max(2, Math.ceil((obj.hp / Math.max(1, spec.damage)) * 1.35)),
      );
      const assignedPerObj = new Array(objects.length).fill(0);
      let addedInRound = true;
      while (assignments.length < salvoCount && addedInRound) {
        addedInRound = false;
        for (let oi = 0; oi < objects.length && assignments.length < salvoCount; oi++) {
          if (assignedPerObj[oi] < capPerObj[oi]) {
            const obj = objects[oi];
            assignments.push({
              dest: { lat: obj.lat, lng: obj.lng },
              targetBuildingId: obj.targetBuildingId,
              targetPvoId: obj.targetPvoId,
            });
            assignedPerObj[oi] += 1;
            addedInRound = true;
          }
        }
      }
    }

    const scatterCount = Math.max(0, salvoCount - assignments.length);
    const angleSeed = Math.random() * Math.PI * 2;
    for (let k = 0; k < scatterCount; k++) {
      const rFrac = Math.sqrt((k + 0.5) / scatterCount);
      const baseAngle = angleSeed + k * 2.399963229728653;
      let chosenDest = centerDest;
      for (const rScale of [1, 0.72, 0.42, 0.18]) {
        const rKm = radiusKm * rFrac * rScale;
        const cand = computePointAheadKm(
          centerDest.lat,
          centerDest.lng,
          ((baseAngle * 180) / Math.PI + 360) % 360,
          rKm,
        );
        if (isFactionTargetAllowed(launcherFaction, cand.lat, cand.lng).allowed) {
          const leg = resolveLegRoute(anchorPt.lat, anchorPt.lng, cand.lat, cand.lng);
          if (leg.allowed && (!maxLegKm || leg.totalKm <= maxLegKm)) {
            chosenDest = cand;
            break;
          }
        }
      }
      assignments.push({ dest: chosenDest });
    }

    return assignments;
  };

  const cursorRef = useRef<{ x: number; y: number; lat: number; lng: number; inside: boolean }>({
    x: 0,
    y: 0,
    lat: DEFAULT_CENTER[0],
    lng: DEFAULT_CENTER[1],
    inside: false,
  });
  const hoveredLauncherIdRef = useRef<string | null>(null);
  const hoveredAirfieldIdRef = useRef<string | null>(null);
  const hoveredPvoIdRef = useRef<string | null>(null);
  const hoveredBuildingIdRef = useRef<string | null>(null);
  const hoveredFlightIdRef = useRef<string | null>(null);

  const emitMapStats = (droneAlertCount?: number, missileAlertCount?: number) => {
    lastStatsEmitAtMsRef.current = performance.now();
    pendingStatsEmitRef.current = false;
    const activeRadars = airDefensesRef.current.filter(
      (r) => AIR_DEFENSE_BY_ID[r.airDefenseId].isRadar && r.hp > 0,
    );
    let activeDrones = 0;
    let activeMissiles = 0;
    let activeAircraft = 0;
    for (const f of flightsRef.current) {
      if (f.isReturnToBase) continue;
      const altMode = getFlightAltitudeMode(f);
      if (altMode === 'ultra-low') continue;
      if (altMode === 'low') {
        const fltFaction = resolveFlightFaction(f);
        const detected = activeRadars.some((r) => {
          const rSpec = AIR_DEFENSE_BY_ID[r.airDefenseId];
          if (gameModeRef.current === 'ai') {
            if (Boolean(r.isAi) === Boolean(f.isAiStrike)) return false;
          } else {
            if ((rSpec.faction ?? 'UA') === fltFaction) return false;
          }
          return haversineDistanceKm(r.lat, r.lng, f.lat, f.lng) <= rSpec.rangeKm;
        });
        if (!detected) continue;
      }
      if (f.carrierAircraftId || f.munitionId === 'su57-kab' || f.munitionId === 'airstrike') {
        activeAircraft += 1;
      } else {
        const prof = MUNITION_BY_ID[f.munitionId].profile;
        if (prof === 'prop-drone' || prof === 'jet-drone') activeDrones += 1;
        else activeMissiles += 1;
      }
    }
    let drones = droneAlertCount ?? 0;
    let missiles = missileAlertCount ?? 0;
    if (droneAlertCount === undefined || missileAlertCount === undefined) {
      let dSum = 0;
      let mSum = 0;
      for (const lvl of activeThreatsRef.current.values()) {
        if (lvl === 'drone') dSum += 1;
        else if (lvl === 'missile') mSum += 1;
      }
      if (droneAlertCount === undefined) drones = dSum;
      if (missileAlertCount === undefined) missiles = mSum;
    }
    const activePlayerDrones: Array<{ lat: number; lng: number; isMissile?: boolean }> = [];
    let activeAiInterceptors = 0;
    for (const f of flightsRef.current) {
      if (f.isAiStrike && f.isInterceptorPatrol && !f.isReturnToBase) {
        activeAiInterceptors += 1;
      }
      if (!f.isAiStrike && !f.isReturnToBase && !f.carrierAircraftId) {
        const prof = MUNITION_BY_ID[f.munitionId].profile;
        if (prof === 'prop-drone' || prof === 'jet-drone' || prof === 'cruise') {
          activePlayerDrones.push({
            lat: f.lat,
            lng: f.lng,
            isMissile: prof === 'cruise',
          });
        }
      }
    }
    callbacksRef.current.onStatsChange({
      activeFlights: activeDrones + activeMissiles + activeAircraft,
      activeDrones,
      activeMissiles,
      activeAircraft,
      totalLaunches: totalLaunchesRef.current,
      explosions: totalExplosionsRef.current,
      intercepts: totalInterceptsRef.current,
      misses: totalMissesRef.current,
      destroyedByStrikes: totalDestroyedByStrikesRef.current,
      droneAlertRaions: drones,
      missileAlertRaions: missiles,
      activePlayerDrones,
      activeAiInterceptors,
    });
  };

  const rightDragRef = useRef<{
    active: boolean;
    startClientX: number;
    startClientY: number;
    startX: number;
    startY: number;
    curX: number;
    curY: number;
    moved: boolean;
    suppressNextContextMenu: boolean;
  }>({
    active: false,
    startClientX: 0,
    startClientY: 0,
    startX: 0,
    startY: 0,
    curX: 0,
    curY: 0,
    moved: false,
    suppressNextContextMenu: false,
  });

  useEffect(() => {
    const timerId = window.setTimeout(() => {
      warmupExplosionVfx();
      warmupFireVfx();
    }, 180);
    return () => window.clearTimeout(timerId);
  }, []);

  useEffect(() => {
    if (gameMode === 'frontline') {
      const next = createInitialFrontlineState(
        frontlineFactionRef.current,
        frontlineGreyWidthKmRef.current,
      );
      frontlineStateRef.current = next;
      frontlineStrokeRef.current = {
        active: false,
        pointerId: 'mouse',
        rawCoords: [],
        cursorCoord: null,
        lastScreenX: 0,
        lastScreenY: 0,
        validStart: true,
      };
      callbacksRef.current.onFrontlineStatsChange?.(computeFrontlineStats(next));
    } else {
      frontlineStateRef.current = null;
      frontlineStrokeRef.current.active = false;
    }
  }, [gameMode, frontlineResetSignal]);

  useEffect(() => {
    if (gameMode === 'frontline' && frontlineStateRef.current) {
      const updated: FrontlineState = {
        ...frontlineStateRef.current,
        playerFaction: frontlineFaction,
      };
      frontlineStateRef.current = updated;
      callbacksRef.current.onFrontlineStatsChange?.(computeFrontlineStats(updated));
    }
  }, [gameMode, frontlineFaction]);

  const prevAdvanceDaySignalRef = useRef<number>(frontlineAdvanceDaySignal);
  useEffect(() => {
    if (frontlineAdvanceDaySignal === prevAdvanceDaySignalRef.current) return;
    prevAdvanceDaySignalRef.current = frontlineAdvanceDaySignal;
    if (gameMode === 'frontline' && frontlineStateRef.current) {
      const advanced = advanceFrontlineOneDay(frontlineStateRef.current);
      frontlineStateRef.current = advanced;
      callbacksRef.current.onFrontlineStatsChange?.(computeFrontlineStats(advanced));
    }
  }, [gameMode, frontlineAdvanceDaySignal]);

  useEffect(() => {
    if (gameMode === 'frontline' && frontlineStateRef.current) {
      const updated = setFrontlineGreyWidth(
        frontlineStateRef.current,
        frontlineGreyWidthKm,
      );
      frontlineStateRef.current = updated;
      callbacksRef.current.onFrontlineStatsChange?.(computeFrontlineStats(updated));
    }
  }, [gameMode, frontlineGreyWidthKm]);

  useEffect(() => {
    if (clearSignal === 0) return;
    flightsRef.current = [];
    scheduledSalvoRef.current = [];
    fallingBombsRef.current = [];
    interceptorsRef.current = [];
    interceptBurstsRef.current = [];
    crashingTargetsRef.current = [];
    pvoLaunchFlashesRef.current = [];
    explosionsRef.current = [];
    flashRevealedUntilMsRef.current.clear();
    reconExpiresRemainingRef.current.clear();
    decoyPopsRef.current = [];
    lastIntelSyncAtMsRef.current = 0;
    fireTrucksRef.current = [];
    buildingFireIntensityRef.current.clear();
    buildingFireBaseIntensityRef.current.clear();
    buildingFireDurationSimSecRef.current.clear();
    buildingFireDispatchReadyAtRef.current.clear();
    buildingRescueReportRef.current.clear();
    extinguishedBuildingsRef.current.clear();
    dtekTrucksRef.current = [];
    dtekDispatchReadyAtRef.current.clear();
    dtekRepairAccumRef.current.clear();
    dtekSyncAtRef.current = 0;
    pvoCooldownsRef.current = {};
    mgBurstRemainingRef.current = {};
    mobilePvoStateRef.current = {};
    ballisticTelStateRef.current.clear();
    followCamFlightIdRef.current = null;
    keysHeldRef.current = { a: false, d: false, w: false, s: false, q: false, e: false };
    pendingDetonateFlightIdRef.current = null;
    callbacksRef.current.onFollowCamChange(false);
    totalExplosionsRef.current = 0;
    totalInterceptsRef.current = 0;
    totalMissesRef.current = 0;
    totalLaunchesRef.current = 0;
    totalDestroyedByStrikesRef.current = 0;

    for (const [raionId] of activeThreatsRef.current) {
      const layer = raionPolygonMapRef.current.get(raionId);
      if (layer) layer.setStyle(getRaionStyle('none', !raionId.startsWith('ru_')));
    }
    activeThreatsRef.current = new Map();
    updateAlertBordersRef.current?.(activeThreatsRef.current);
    prevOblastAlertsRef.current.clear();
    for (const obl of prevBlackoutOblastsRef.current) {
      const poly = blackoutOblastPolyMapRef.current.get(obl);
      if (poly) poly.setStyle({ fill: false, stroke: false });
    }
    prevBlackoutOblastsRef.current.clear();
    powerGridStateRef.current = computePowerGridState([]);
    for (const tId of Object.values(oblastDorozvedkaTimersRef.current)) {
      window.clearTimeout(tId);
    }
    oblastDorozvedkaTimersRef.current = {};
    oblastSummaryStateRef.current = {};
    nationalSummaryStateRef.current = {
      UA: { sig: '', sentAtSec: 0, hadActive: false },
      RU: { sig: '', sentAtSec: 0, hadActive: false },
    };
    raionHoldoversRef.current.clear();
    soundFx.updateAirRaidSiren({
      droneRaions: 0,
      missileRaions: 0,
      newlyAlertedDrone: false,
      newlyAlertedMissile: false,
    });
    soundFx.updateInFlightAudio({
      propDrone: 0,
      jetDrone: 0,
      cruiseMissile: 0,
      ballistic: 0,
      samMissile: 0,
      flakGun: 0,
    });
    setAlertCounts({ drone: 0, missile: 0 });
    setHoveredRaion((prev) =>
      prev ? { meta: prev.meta, threat: 'none', zoneStatus: prev.zoneStatus, blackout: false } : null,
    );
    callbacksRef.current.onSelectFlight(null);
    emitMapStats(0, 0);
  }, [clearSignal]);

  useEffect(() => {
    const syncPowerGrid = (announce: boolean, forceRestyle = false) => {
      const nextGrid = computePowerGridState(buildingsRef.current);
      powerGridStateRef.current = nextGrid;
      const prevBlackouts = prevBlackoutOblastsRef.current;
      const newlyDark: string[] = [];
      const blackoutFillOpacity = nightEnabledRef.current ? 0.82 : 0.62;

      for (const [obl, poly] of blackoutOblastPolyMapRef.current) {
        const isDark = nextGrid.blackoutOblasts.has(obl);
        const wasDark = prevBlackouts.has(obl);
        if (isDark && !wasDark) newlyDark.push(obl);
        if (isDark !== wasDark || (forceRestyle && isDark)) {
          poly.setStyle(
            isDark
              ? {
                  fill: true,
                  fillColor: '#020612',
                  fillOpacity: blackoutFillOpacity,
                  stroke: true,
                  color: '#475569',
                  weight: 1.35,
                  dashArray: '4 4',
                  opacity: 0.75,
                }
              : { fill: false, stroke: false },
          );
        }
      }
      prevBlackoutOblastsRef.current = new Set(nextGrid.blackoutOblasts);

      if (announce && newlyDark.length > 0) {
        const shortList = newlyDark
          .map((o) => o.replace(' область', ''))
          .slice(0, 4)
          .join(', ');
        callbacksRef.current.onWarning(
          `⚡ Блэкаут (${newlyDark.length} обл.): ${shortList} — обесточены из-за поражения узловой ПС 750 кВ`,
        );
      }
    };
    syncPowerGridVisualsRef.current = syncPowerGrid;
    syncPowerGrid(false);
  }, [buildings]);

  useEffect(() => {
    syncPowerGridVisualsRef.current(false, true);
  }, [nightEnabled]);

  useEffect(() => {
    if (!restoreStatsTrigger) return;
    totalExplosionsRef.current = restoreStatsTrigger.stats.explosions;
    totalInterceptsRef.current = restoreStatsTrigger.stats.intercepts;
    totalMissesRef.current = restoreStatsTrigger.stats.misses;
    totalLaunchesRef.current = restoreStatsTrigger.stats.totalLaunches;
    totalDestroyedByStrikesRef.current = restoreStatsTrigger.stats.destroyedByStrikes;
    emitMapStats(0, 0);
  }, [restoreStatsTrigger]);

  useEffect(() => {
    if (exitFollowCamSignal === 0) return;
    followCamFlightIdRef.current = null;
    keysHeldRef.current = { a: false, d: false, w: false, s: false, q: false, e: false };
    callbacksRef.current.onFollowCamChange(false);
  }, [exitFollowCamSignal]);

  useEffect(() => {
    if (detonateFlightSignal === 0) return;
    if (selectedFlightRef.current) {
      const flt = flightsRef.current.find((f) => f.id === selectedFlightRef.current);
      if (flt && !MUNITION_BY_ID[flt.munitionId].isRecon) {
        pendingDetonateFlightIdRef.current = selectedFlightRef.current;
      }
    }
  }, [detonateFlightSignal]);

  const getPerLaunchCost = (munitionId: MunitionId): number =>
    gameModeRef.current === 'ai' && MUNITION_BY_ID[munitionId].perLaunchCost
      ? MUNITION_BY_ID[munitionId].cost ?? 0
      : 0;

  useEffect(() => {
    if (launchAiHuntSignal === 0) return;
    const selectedLaunchers = getSelectedPlayerLaunchers();
    if (selectedLaunchers.length === 0) return;

    const readyLaunchers = selectedLaunchers.filter((l) => {
      const pending = scheduledSalvoRef.current.filter((q) => q.launcherId === l.id).length;
      return l.ammo - pending > 0 && isMunitionEligibleForAiHunt(l.munitionId);
    });
    if (readyLaunchers.length === 0) {
      soundFx.playBlocked();
      callbacksRef.current.onWarning(
        'Для режима ИИ-охоты выберите ПУ ударных БПЛА или крылатых ракет с боекомплектом',
      );
      return;
    }

    const requestedSalvo = Math.max(1, Math.floor(routeLaunchCountRef.current || 1));
    const claimedTargets = new Set<string>();
    for (const existingFlt of flightsRef.current) {
      if (existingFlt.isAiStrike || !existingFlt.aiAutonomousHunt) continue;
      if (existingFlt.targetBuildingId) claimedTargets.add(`b:${existingFlt.targetBuildingId}`);
      if (existingFlt.targetPvoId) claimedTargets.add(`p:${existingFlt.targetPvoId}`);
    }

    let firedCount = 0;
    let firstFiredSpec: (typeof MUNITION_BY_ID)[MunitionId] | null = null;
    let firstTargetName: string | null = null;
    let remainingBudget = playerMoneyRef.current;
    let totalSpent = 0;
    let budgetWarnMsg: string | null = null;

    for (const launcher of readyLaunchers) {
      const spec = MUNITION_BY_ID[launcher.munitionId];
      const launcherFaction = resolveLauncherFaction(launcher);
      const pendingForLauncher = scheduledSalvoRef.current.filter(
        (q) => q.launcherId === launcher.id,
      ).length;
      const availableAmmo = Math.max(0, launcher.ammo - pendingForLauncher);
      const perCost = getPerLaunchCost(launcher.munitionId);
      const maxAffordable =
        perCost > 0 ? Math.floor(remainingBudget / perCost) : availableAmmo;
      const salvoCount = Math.min(availableAmmo, requestedSalvo, maxAffordable);
      if (salvoCount <= 0) {
        if (perCost > 0 && availableAmmo > 0) {
          budgetWarnMsg = `Недостаточно средств для пуска ${spec.shortName} ($${perCost})`;
        }
        continue;
      }
      if (perCost > 0) {
        const spend = salvoCount * perCost;
        remainingBudget -= spend;
        totalSpent += spend;
      }
      const altMode: AltitudeMode = spec.canFlyLow ? routeAltitudeModeRef.current : 'normal';
      const isLowAlt = altMode !== 'normal';

      for (let i = 0; i < salvoCount; i += 1) {
        const huntTarget = pickBestHuntTarget(
          launcherFaction,
          false,
          launcher.lat,
          launcher.lng,
          claimedTargets,
        );
        if (huntTarget) claimedTargets.add(huntTarget.claimKey);
        const destPt = huntTarget
          ? { lat: huntTarget.lat, lng: huntTarget.lng }
          : pickEnemyPatrolPoint(
              launcherFaction,
              launcher.lat,
              launcher.lng,
              (launcherFaction === 'UA' ? 72 : 252) + (i - salvoCount * 0.5) * 28,
            );
        const sideChoice: -1 | 1 = (firedCount + i) % 2 === 0 ? 1 : -1;
        const smoothPath = buildAiHuntWaypoints(
          launcher.lat,
          launcher.lng,
          null,
          destPt,
          false,
          launcher.id,
          launcher.munitionId,
          sideChoice,
          launcher.factionOverride,
        );
        const totalKm = computeRouteLengthKm(smoothPath);
        const initialBearing = computeBearingDeg(
          smoothPath[0].lat,
          smoothPath[0].lng,
          smoothPath[1].lat,
          smoothPath[1].lng,
        );
        const initialVisual = computeVisualBearingDeg(
          smoothPath[0].lat,
          smoothPath[0].lng,
          smoothPath[1].lat,
          smoothPath[1].lng,
        );
        const huntState: 'patrol' | 'attack' = huntTarget ? 'attack' : 'patrol';
        const huntMaxSec = computeDefaultAiHuntMaxSec(launcher.munitionId);
        const isNavalShipLaunch = Boolean(launcher.isNavalShip);
        const delaySec =
          (isNavalShipLaunch ? 0.85 : 0) + (i === 0 ? 0 : i * (2.6 + Math.random() * 1.4));

        if (delaySec <= 0.05) {
          flightsRef.current.push({
            id: `flt_ai_hunt_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
            launcherId: launcher.id,
            munitionId: launcher.munitionId,
            factionOverride: launcher.factionOverride,
            targetBuildingId: huntTarget?.targetBuildingId,
            targetPvoId: huntTarget?.targetPvoId,
            lowAltitude: isLowAlt,
            altitudeMode: altMode,
            waypoints: smoothPath,
            rawWaypoints: smoothPath,
            segmentIndex: 0,
            segmentProgress: 0,
            lat: launcher.lat,
            lng: launcher.lng,
            bearingDeg: initialBearing,
            visualHeadingDeg: initialVisual,
            totalDistanceKm: totalKm,
            coveredKm: 0,
            ageSec: 0,
            trail: [{ lat: launcher.lat, lng: launcher.lng }],
            aiEvadePvo: true,
            autoEvadeRoute: true,
            preferEvadeSide: sideChoice,
            aiAutonomousHunt: true,
            aiHuntState: huntState,
            aiHuntElapsedSec: 0,
            aiHuntMaxSec: huntMaxSec,
            aiHuntNextScanAtSec: 0.45,
            ...(isFlyingWingAutopilotMunition(spec)
              ? { uavPhysics: createInitialUavAutopilot(spec, altMode) }
              : {}),
          });
          totalLaunchesRef.current += 1;
          callbacksRef.current.onLaunchStarted(launcher.id, initialBearing);
        } else {
          if (isNavalShipLaunch && i === 0) {
            const prevTel = ballisticTelStateRef.current.get(launcher.id);
            ballisticTelStateRef.current.set(launcher.id, {
              targetHeadingDeg: launcher.headingDeg,
              erectProgress: prevTel?.erectProgress ?? 0,
              phase: 'erecting',
              holdSec: 0,
            });
          }
          scheduledSalvoRef.current.push({
            launcherId: launcher.id,
            munitionId: launcher.munitionId,
            factionOverride: launcher.factionOverride,
            targetBuildingId: huntTarget?.targetBuildingId,
            targetPvoId: huntTarget?.targetPvoId,
            lowAltitude: isLowAlt,
            altitudeMode: altMode,
            waypoints: smoothPath,
            rawWaypoints: smoothPath,
            totalDistanceKm: totalKm,
            bearingDeg: initialBearing,
            delayRemainingSec: delaySec,
            aiEvadePvo: true,
            autoEvadeRoute: true,
            preferEvadeSide: sideChoice,
            aiAutonomousHunt: true,
            aiHuntState: huntState,
            aiHuntMaxSec: huntMaxSec,
          });
        }

        if (!firstFiredSpec) firstFiredSpec = spec;
        if (!firstTargetName && huntTarget?.targetBuildingId) {
          const b = buildingsRef.current.find((x) => x.id === huntTarget.targetBuildingId);
          if (b) firstTargetName = BUILDING_BY_ID[b.buildingId].shortName;
        }
        firedCount += 1;
      }
    }

    if (firedCount === 0) {
      soundFx.playBlocked();
      if (budgetWarnMsg) callbacksRef.current.onWarning(budgetWarnMsg);
      return;
    }

    if (firedCount > 0 && firstFiredSpec) {
      if (totalSpent > 0) {
        callbacksRef.current.onConsumeLaunchBudget?.(totalSpent);
      }
      forceAlertUpdateRef.current = true;
      soundFx.playLaunch(firstFiredSpec.profile);
      callbacksRef.current.onTacticalEvent({
        kind: 'launch',
        munitionId: firstFiredSpec.id,
        detail: firstTargetName
          ? `ИИ-охота (×${firedCount}) → ${firstTargetName}`
          : `ИИ-охота (×${firedCount}) · Барражирование и поиск цели`,
      });
      callbacksRef.current.onRouteLaunched();
      emitMapStats();
    }
  }, [launchAiHuntSignal]);

  useEffect(() => {
    if (handOverFlightToAiSignal === 0 || !selectedFlightRef.current) return;
    const flt = flightsRef.current.find((f) => f.id === selectedFlightRef.current);
    if (!flt || isReadOnlyAiTarget(flt, gameModeRef.current)) return;
    if (flt.carrierAircraftId || flt.isReturnToBase || flt.isInterceptorPatrol || flt.isFerryFlight) {
      return;
    }
    if (!isMunitionEligibleForAiHunt(flt.munitionId)) {
      soundFx.playBlocked();
      return;
    }
    if (flt.aiAutonomousHunt) {
      flt.aiAutonomousHunt = false;
      flt.aiHuntState = undefined;
      soundFx.playUiClick('back');
      callbacksRef.current.onSelectFlight(buildSelectedFlightInfo(flt, timeScaleRef.current, langPropRef.current));
      return;
    }

    const fltFaction = resolveFlightFaction(flt);
    const claimedTargets = new Set<string>();
    for (const other of flightsRef.current) {
      if (other.id === flt.id || Boolean(other.isAiStrike) !== Boolean(flt.isAiStrike)) continue;
      if (!other.aiAutonomousHunt) continue;
      if (other.targetBuildingId) claimedTargets.add(`b:${other.targetBuildingId}`);
      if (other.targetPvoId) claimedTargets.add(`p:${other.targetPvoId}`);
    }
    const huntTarget = pickBestHuntTarget(
      fltFaction,
      Boolean(flt.isAiStrike),
      flt.lat,
      flt.lng,
      claimedTargets,
    );
    const destPt = huntTarget
      ? { lat: huntTarget.lat, lng: huntTarget.lng }
      : pickEnemyPatrolPoint(fltFaction, flt.lat, flt.lng, flt.bearingDeg);
    const sideChoice: -1 | 1 = flt.preferEvadeSide ?? (Math.random() < 0.5 ? 1 : -1);
    const smoothPath = buildAiHuntWaypoints(
      flt.lat,
      flt.lng,
      flt.bearingDeg,
      destPt,
      Boolean(flt.isAiStrike),
      flt.launcherId,
      flt.munitionId,
      sideChoice,
      flt.factionOverride,
    );
    flt.waypoints = smoothPath;
    flt.rawWaypoints = smoothPath;
    flt.segmentIndex = 0;
    flt.segmentProgress = 0;
    flt.coveredKm = 0;
    flt.totalDistanceKm = Math.max(1, computeRouteLengthKm(smoothPath));
    flt.bearingDeg = computeBearingDeg(
      smoothPath[0].lat,
      smoothPath[0].lng,
      smoothPath[1].lat,
      smoothPath[1].lng,
    );
    flt.manualSteering = false;
    flt.reconLoiterRemainingSec = undefined;
    flt.aiEvadePvo = true;
    flt.autoEvadeRoute = true;
    flt.preferEvadeSide = sideChoice;
    flt.aiAutonomousHunt = true;
    flt.aiHuntState = huntTarget ? 'attack' : 'patrol';
    flt.aiHuntElapsedSec = 0;
    flt.aiHuntMaxSec = computeDefaultAiHuntMaxSec(flt.munitionId);
    flt.aiHuntNextScanAtSec = flt.ageSec + 0.45;
    flt.targetBuildingId = huntTarget?.targetBuildingId;
    flt.targetPvoId = huntTarget?.targetPvoId;
    flt.pendingCourseReportAtSec = flt.ageSec + 2.1;
    forceAlertUpdateRef.current = true;
    soundFx.playSelectLauncher();
    callbacksRef.current.onSelectFlight(buildSelectedFlightInfo(flt, timeScaleRef.current, langPropRef.current));
  }, [handOverFlightToAiSignal]);

  useEffect(() => {
    if (!selectedFlightId) {
      if (followCamFlightIdRef.current) {
        followCamFlightIdRef.current = null;
        callbacksRef.current.onFollowCamChange(false);
      }
      keysHeldRef.current = { a: false, d: false, w: false, s: false, q: false, e: false };
    }
  }, [selectedFlightId]);

  useEffect(() => {
    if (!flightControlPulse) return;
    const flt = flightsRef.current.find((f) => f.id === flightControlPulse.id);
    if (!flt || !flt.uavPhysics || flt.uavPhysics.crashed || isReadOnlyAiTarget(flt, gameModeRef.current)) {
      return;
    }
    const uav = flt.uavPhysics;
    if (flightControlPulse.altDeltaM) {
      uav.manualAltOverride = true;
      flt.climbAtProgress = undefined;
      flt.postClimbAltitudeMode = undefined;
      uav.targetAltitudeM = Math.max(
        0,
        Math.min(UAV_MAX_ALTITUDE_M, uav.targetAltitudeM + flightControlPulse.altDeltaM),
      );
    }
    if (flightControlPulse.spdDeltaKmh) {
      uav.manualSpdOverride = true;
      const isDivingNow =
        uav.terminalDiveActive ||
        uav.pitchDeg <= -4 ||
        uav.vSpeedMps <= -3.5 ||
        uav.targetAltitudeM < uav.altitudeM - 25;
      const cap = isDivingNow ? UAV_MAX_DIVE_SPEED_KMH : UAV_MAX_PISTON_SPEED_KMH;
      uav.targetSpeedKmh = Math.max(0, Math.min(cap, uav.targetSpeedKmh + flightControlPulse.spdDeltaKmh));
    }
    callbacksRef.current.onSelectFlight(buildSelectedFlightInfo(flt, timeScaleRef.current, langPropRef.current));
  }, [flightControlPulse]);

  useEffect(() => {
    if (!flightAltitudeCommand) return;
    const flt = flightsRef.current.find((f) => f.id === flightAltitudeCommand.id);
    if (!flt || flt.isReturnToBase || isReadOnlyAiTarget(flt, gameModeRef.current)) return;
    const prevAlt = getFlightAltitudeMode(flt);
    const nextAlt = flightAltitudeCommand.altitudeMode;
    if (flt.uavPhysics) {
      const targetM = altitudeModeToDefaultMeters(
        nextAlt,
        Boolean(MUNITION_BY_ID[flt.munitionId].isRecon),
      );
      flt.uavPhysics.targetAltitudeM = targetM;
      flt.uavPhysics.manualAltOverride = true;
      flt.climbAtProgress = undefined;
      flt.postClimbAltitudeMode = undefined;
      soundFx.playSelectLauncher();
      callbacksRef.current.onSelectFlight(buildSelectedFlightInfo(flt, timeScaleRef.current, langPropRef.current));
      return;
    }
    if (prevAlt === nextAlt) return;

    const altRank: Record<AltitudeMode, number> = {
      'ultra-low': 0,
      low: 1,
      normal: 2,
    };
    flt.altitudeMode = nextAlt;
    flt.lowAltitude = nextAlt !== 'normal';
    flt.climbAtProgress = undefined;
    flt.postClimbAltitudeMode = undefined;
    flt.pendingTelegramEvent =
      altRank[nextAlt] > altRank[prevAlt]
        ? 'climbed'
        : nextAlt === 'ultra-low'
          ? 'dropped_radar_lost'
          : 'dropped';
    forceAlertUpdateRef.current = true;
    soundFx.playSelectLauncher();
    callbacksRef.current.onSelectFlight(buildSelectedFlightInfo(flt, timeScaleRef.current, langPropRef.current));
  }, [flightAltitudeCommand]);

  useEffect(() => {
    const isTypingTarget = (target: EventTarget | null) => {
      if (!(target instanceof HTMLElement)) return false;
      const tag = target.tagName;
      return tag === 'INPUT' || tag === 'TEXTAREA' || target.isContentEditable;
    };
    const getActiveSteerableSelected = () => {
      if (!selectedFlightRef.current) return null;
      const flt = flightsRef.current.find((f) => f.id === selectedFlightRef.current);
      if (!flt || !isManuallySteerableFlight(flt) || isReadOnlyAiTarget(flt, gameModeRef.current)) {
        return null;
      }
      return flt;
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (isTypingTarget(e.target)) return;
      const selFlt = getActiveSteerableSelected();
      if (e.code === 'KeyA' || e.code === 'ArrowLeft') {
        if (e.code === 'ArrowLeft' && selFlt) {
          e.preventDefault();
          e.stopPropagation();
        }
        keysHeldRef.current.a = true;
      } else if (e.code === 'KeyD' || e.code === 'ArrowRight') {
        if (e.code === 'ArrowRight' && selFlt) {
          e.preventDefault();
          e.stopPropagation();
        }
        keysHeldRef.current.d = true;
      } else if (e.code === 'KeyW') {
        if (selFlt) {
          e.preventDefault();
          e.stopPropagation();
          keysHeldRef.current.w = true;
          if (!e.repeat && selFlt.uavPhysics && !selFlt.uavPhysics.crashed) {
            const uav = selFlt.uavPhysics;
            uav.manualSpdOverride = true;
            const diving =
              uav.terminalDiveActive ||
              uav.pitchDeg <= -4 ||
              uav.vSpeedMps <= -3.5 ||
              uav.targetAltitudeM < uav.altitudeM - 25;
            const cap = diving ? UAV_MAX_DIVE_SPEED_KMH : UAV_MAX_PISTON_SPEED_KMH;
            uav.targetSpeedKmh = Math.min(cap, uav.targetSpeedKmh + 6);
          }
        }
      } else if (e.code === 'KeyS') {
        if (selFlt) {
          e.preventDefault();
          e.stopPropagation();
          keysHeldRef.current.s = true;
          if (!e.repeat && selFlt.uavPhysics && !selFlt.uavPhysics.crashed) {
            const uav = selFlt.uavPhysics;
            uav.manualSpdOverride = true;
            uav.targetSpeedKmh = Math.max(0, uav.targetSpeedKmh - 6);
          }
        }
      } else if (e.code === 'KeyQ') {
        if (selFlt) {
          e.preventDefault();
          e.stopPropagation();
          keysHeldRef.current.q = true;
          if (!e.repeat && selFlt.uavPhysics && !selFlt.uavPhysics.crashed) {
            const uav = selFlt.uavPhysics;
            uav.manualAltOverride = true;
            selFlt.climbAtProgress = undefined;
            selFlt.postClimbAltitudeMode = undefined;
            uav.targetAltitudeM = Math.min(UAV_MAX_ALTITUDE_M, uav.targetAltitudeM + 20);
          }
        }
      } else if (e.code === 'KeyE') {
        if (selFlt) {
          e.preventDefault();
          e.stopPropagation();
          keysHeldRef.current.e = true;
          if (!e.repeat && selFlt.uavPhysics && !selFlt.uavPhysics.crashed) {
            const uav = selFlt.uavPhysics;
            uav.manualAltOverride = true;
            selFlt.climbAtProgress = undefined;
            selFlt.postClimbAltitudeMode = undefined;
            uav.targetAltitudeM = Math.max(0, uav.targetAltitudeM - 20);
          }
        }
      } else if ((e.code === 'ArrowUp' || e.code === 'ArrowDown') && selFlt) {
        e.preventDefault();
        e.stopPropagation();
      } else if (e.code === 'Space' && selFlt) {
        if (!MUNITION_BY_ID[selFlt.munitionId].isRecon) {
          e.preventDefault();
          e.stopPropagation();
          pendingDetonateFlightIdRef.current = selFlt.id;
        }
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'KeyA' || e.code === 'ArrowLeft') keysHeldRef.current.a = false;
      else if (e.code === 'KeyD' || e.code === 'ArrowRight') keysHeldRef.current.d = false;
      else if (e.code === 'KeyW') keysHeldRef.current.w = false;
      else if (e.code === 'KeyS') keysHeldRef.current.s = false;
      else if (e.code === 'KeyQ') keysHeldRef.current.q = false;
      else if (e.code === 'KeyE') keysHeldRef.current.e = false;
    };
    const onBlur = () => {
      keysHeldRef.current = { a: false, d: false, w: false, s: false, q: false, e: false };
    };
    window.addEventListener('keydown', onKeyDown, true);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown, true);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, []);

  // Launch multi-waypoint route when parent triggers launchRouteSignal (supports simultaneous multi-launcher firing & forward AI PVO evasion)
  useEffect(() => {
    if (launchRouteSignal === 0) return;
    const selectedLaunchers = getSelectedPlayerLaunchers();
    const wps = waypointsRef.current;
    if (selectedLaunchers.length === 0 || wps.length === 0) return;

    const readyLaunchers = selectedLaunchers.filter((l) => {
      const pending = scheduledSalvoRef.current.filter((q) => q.launcherId === l.id).length;
      return l.ammo - pending > 0;
    });
    if (readyLaunchers.length === 0) {
      soundFx.playBlocked();
      callbacksRef.current.onWarning(
        'Боекомплект выбранных ПУ исчерпан или залп уже в очереди — установите новую пусковую установку',
      );
      return;
    }

    let firedLauncherCount = 0;
    let firstFiredSpec: (typeof MUNITION_BY_ID)[MunitionId] | null = null;
    let lastWarnMsg: string | null = null;
    let remainingBudget = playerMoneyRef.current;
    let totalSpent = 0;
    const requestedSalvo = Math.max(1, Math.floor(routeLaunchCountRef.current || 1));
    const useAiEvade = aiEvadePvoRef.current;
    const livePvos = useAiEvade
      ? getLivePvosForPlanner(airDefensesRef.current, mobilePvoStateRef.current, gameModeRef.current)
      : airDefensesRef.current;
    const totalEstimatedSlots = readyLaunchers.reduce(
      (acc, l) => acc + Math.max(1, Math.min(l.ammo, requestedSalvo)),
      0,
    );
    let globalSalvoSlot = 0;

    for (const launcher of readyLaunchers) {
      const spec = MUNITION_BY_ID[launcher.munitionId];
      const launcherFaction = resolveLauncherFaction(launcher);
      const pendingForLauncher = scheduledSalvoRef.current.filter(
        (q) => q.launcherId === launcher.id,
      ).length;
      const availableAmmo = Math.max(0, launcher.ammo - pendingForLauncher);
      if (availableAmmo <= 0) continue;

      if (spec.id === 'su57-kab') {
        if (wps.length < 2) {
          lastWarnMsg =
            'Для Су-57 укажите минимум 2 точки: точку сброса самолёта и цель для КАБ (≤75 км)';
          continue;
        }
        const dropPt = wps[wps.length - 2];
        const kabTarget = wps[wps.length - 1];
        const kabTargetCheck = isFactionTargetAllowed(launcherFaction, kabTarget.lat, kabTarget.lng);
        if (!kabTargetCheck.allowed) {
          lastWarnMsg =
            kabTargetCheck.reason ?? 'Цели можно пускать только по территории противника';
          continue;
        }
        const kabLegKm = haversineDistanceKm(dropPt.lat, dropPt.lng, kabTarget.lat, kabTarget.lng);
        const maxKabKm = spec.kabMaxRangeKm ?? 75;
        if (kabLegKm > maxKabKm) {
          lastWarnMsg = `Участок от точки сброса до цели КАБ превышает ${maxKabKm} км (${Math.round(kabLegKm)} км)`;
          continue;
        }
        const perCostSu57 = getPerLaunchCost(launcher.munitionId);
        const maxAffSu57 =
          perCostSu57 > 0 ? Math.floor(remainingBudget / perCostSu57) : availableAmmo;
        const salvoCount = Math.min(availableAmmo, requestedSalvo, maxAffSu57);
        if (salvoCount <= 0) {
          lastWarnMsg = `Недостаточно средств для вылета ${spec.shortName} ($${perCostSu57})`;
          continue;
        }
        if (perCostSu57 > 0) {
          const spend = salvoCount * perCostSu57;
          remainingBudget -= spend;
          totalSpent += spend;
        }
        const salvoSeed = Math.random() * 10;
        const pvoCirclesSu57 = useAiEvade
          ? buildThreateningPvoCircles(launcher, livePvos, gameModeRef.current)
          : [];
        const jetBaseTargets = wps.slice(0, -1);
        const fan0 = useAiEvade
          ? getAiSalvoFanOptions(globalSalvoSlot, totalEstimatedSlots, salvoSeed)
          : undefined;
        const jetEvadeWaypoints0 = useAiEvade
          ? computeAiEvadePvoRoute(
              { lat: launcher.lat, lng: launcher.lng },
              jetBaseTargets,
              pvoCirclesSu57,
              undefined,
              fan0,
            ).waypoints
          : jetBaseTargets;
        const jetRawPath: RoutePoint[] = [
          { lat: launcher.lat, lng: launcher.lng },
          ...jetEvadeWaypoints0,
        ];
        const baseJetTotalKm = computeRouteLengthKm(jetRawPath);
        if (baseJetTotalKm < 6) {
          lastWarnMsg = 'Точка сброса слишком близко к аэродрому Су-57';
          continue;
        }
        const matchedBuilding = buildingsRef.current.find(
          (b) => b.hp > 0 && haversineDistanceKm(kabTarget.lat, kabTarget.lng, b.lat, b.lng) <= 1.2,
        );
        const circleRadiusKm = salvoCount > 1 ? Math.max(0, routeRadiusKmRef.current) : 0;
        const su57Assignments = resolveSalvoCircleAssignments(
          kabTarget,
          circleRadiusKm,
          salvoCount,
          launcher,
          dropPt,
          maxKabKm,
          matchedBuilding,
          null,
        );
        const assign0 = su57Assignments[0];
        const jetPath0 =
          salvoCount > 1 && !useAiEvade
            ? buildDispersedMultiTurnRoute(
                jetRawPath,
                0,
                salvoCount,
                spec.profile,
                undefined,
                undefined,
                salvoSeed,
              )
            : buildSmoothRoute(jetRawPath);
        const jetKm0 = computeRouteLengthKm(jetPath0);
        const returnPath0 = buildSmoothRoute([...jetPath0].reverse());
        const initialBearing0 = computeBearingDeg(
          jetPath0[0].lat,
          jetPath0[0].lng,
          jetPath0[1].lat,
          jetPath0[1].lng,
        );
        const initialVisual0 = computeVisualBearingDeg(
          jetPath0[0].lat,
          jetPath0[0].lng,
          jetPath0[1].lat,
          jetPath0[1].lng,
        );

        flightsRef.current.push({
          id: `flt_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
          launcherId: launcher.id,
          munitionId: launcher.munitionId,
          waypoints: jetPath0,
          rawWaypoints: jetPath0,
          segmentIndex: 0,
          segmentProgress: 0,
          lat: launcher.lat,
          lng: launcher.lng,
          bearingDeg: initialBearing0,
          visualHeadingDeg: initialVisual0,
          totalDistanceKm: jetKm0,
          coveredKm: 0,
          ageSec: 0,
          trail: [{ lat: launcher.lat, lng: launcher.lng }],
          kabTargetPoint: assign0.dest,
          kabTargetBuildingId: assign0.targetBuildingId,
          kabTargetPvoId: assign0.targetPvoId,
          returnWaypoints: returnPath0,
          aiEvadePvo: useAiEvade,
          preferEvadeSide: fan0?.preferSide,
        });
        globalSalvoSlot += 1;
        totalLaunchesRef.current += 1;
        firedLauncherCount += 1;
        if (!firstFiredSpec) firstFiredSpec = spec;
        callbacksRef.current.onLaunchStarted(launcher.id, initialBearing0);

        if (readyLaunchers.length === 1) {
          const circleObjHits = su57Assignments.filter(
            (a) => a.targetBuildingId || a.targetPvoId,
          ).length;
          callbacksRef.current.onTacticalEvent({
            kind: 'launch',
            munitionId: launcher.munitionId,
            detail:
              matchedBuilding && circleRadiusKm <= 0
                ? `Вылет → сброс КАБ по ${BUILDING_BY_ID[matchedBuilding.buildingId].shortName} (${Math.round(jetKm0)} + ${Math.round(kabLegKm)} км)${salvoCount > 1 ? ` · Звено ×${salvoCount}` : ''}`
                : `Вылет к точке сброса (${Math.round(jetKm0)} км) → КАБ ${Math.round(kabLegKm)} км${salvoCount > 1 ? ` · Звено ×${salvoCount}` : ''}${circleRadiusKm > 0 ? ` · Круг ${circleRadiusKm} км${circleObjHits > 0 ? ` (${circleObjHits} по об.)` : ''}` : ''}`,
          });
        }

        let su57DelaySec = 0;
        let su57LagKm = 0;
        for (let i = 1; i < salvoCount; i++) {
          su57DelaySec += 3.0 + Math.random() * 3.0;
          su57LagKm += 110 + Math.random() * 32;
          const desiredExtraKm = Math.max(0, su57LagKm - su57DelaySec * spec.simSpeedKmPerSec);
          const fanI = useAiEvade
            ? getAiSalvoFanOptions(globalSalvoSlot, totalEstimatedSlots, salvoSeed)
            : undefined;
          globalSalvoSlot += 1;
          const jetPathI = useAiEvade
            ? buildSmoothRoute([
                { lat: launcher.lat, lng: launcher.lng },
                ...computeAiEvadePvoRoute(
                  { lat: launcher.lat, lng: launcher.lng },
                  jetBaseTargets,
                  pvoCirclesSu57,
                  undefined,
                  fanI,
                ).waypoints,
              ])
            : buildDispersedMultiTurnRoute(
                jetRawPath,
                i,
                salvoCount,
                spec.profile,
                undefined,
                jetKm0 + desiredExtraKm,
                salvoSeed,
              );
          const jetKmI = computeRouteLengthKm(jetPathI);
          const bearingI = computeBearingDeg(
            jetPathI[0].lat,
            jetPathI[0].lng,
            jetPathI[1].lat,
            jetPathI[1].lng,
          );
          const assignI = su57Assignments[i] ?? assign0;
          scheduledSalvoRef.current.push({
            launcherId: launcher.id,
            munitionId: launcher.munitionId,
            waypoints: jetPathI,
            rawWaypoints: jetPathI,
            totalDistanceKm: jetKmI,
            bearingDeg: bearingI,
            kabTargetPoint: assignI.dest,
            kabTargetBuildingId: assignI.targetBuildingId,
            kabTargetPvoId: assignI.targetPvoId,
            returnWaypoints: buildSmoothRoute([...jetPathI].reverse()),
            delayRemainingSec: su57DelaySec,
            aiEvadePvo: useAiEvade,
            preferEvadeSide: fanI?.preferSide,
          });
        }
        continue;
      }

      const firstLeg = resolveLegRoute(launcher.lat, launcher.lng, wps[0].lat, wps[0].lng);
      if (!firstLeg.allowed) {
        lastWarnMsg = 'Маршрут разрешён только по территории Украины и России';
        continue;
      }
      const routeFinalWp = wps[wps.length - 1];
      const routeTargetCheck = isFactionTargetAllowed(
        launcherFaction,
        routeFinalWp.lat,
        routeFinalWp.lng,
      );
      if (!routeTargetCheck.allowed) {
        lastWarnMsg =
          routeTargetCheck.reason ?? 'Цели можно пускать только по территории противника';
        continue;
      }

      const perCost = getPerLaunchCost(launcher.munitionId);
      const maxAff = perCost > 0 ? Math.floor(remainingBudget / perCost) : availableAmmo;
      const salvoCount = Math.min(availableAmmo, requestedSalvo, maxAff);
      if (salvoCount <= 0) {
        lastWarnMsg = `Недостаточно средств для пуска ${spec.shortName} ($${perCost})`;
        continue;
      }
      if (perCost > 0) {
        const spend = salvoCount * perCost;
        remainingBudget -= spend;
        totalSpent += spend;
      }
      const salvoSeed = Math.random() * 10;
      const pvoCircles = useAiEvade
        ? buildThreateningPvoCircles(launcher, livePvos, gameModeRef.current)
        : [];
      const fan0 = useAiEvade
        ? getAiSalvoFanOptions(globalSalvoSlot, totalEstimatedSlots, salvoSeed)
        : undefined;
      const rawPath: RoutePoint[] = useAiEvade
        ? [
            { lat: launcher.lat, lng: launcher.lng },
            ...computeAiEvadePvoRoute(
              { lat: launcher.lat, lng: launcher.lng },
              wps,
              pvoCircles,
              spec.maxRangeKm,
              fan0,
            ).waypoints,
          ]
        : [...firstLeg.route, ...wps.slice(1)];
      const smoothPath = buildSmoothRoute(rawPath);
      const totalKm = computeRouteLengthKm(smoothPath);

      if (totalKm < 6) {
        lastWarnMsg = 'Слишком короткий маршрут — добавьте точку подальше от ПУ';
        continue;
      }
      if (spec.maxRangeKm && totalKm > spec.maxRangeKm) {
        lastWarnMsg =
          spec.profile === 'kab'
            ? `Дальность КАБ ограничена ${spec.maxRangeKm} км (маршрут: ${Math.round(totalKm)} км)`
            : `Дальность полёта ограничена ${spec.maxRangeKm} км (маршрут: ${Math.round(totalKm)} км)`;
        continue;
      }

      const dest = smoothPath[smoothPath.length - 1];
      const matchedBuilding = buildingsRef.current.find(
        (b) => b.hp > 0 && haversineDistanceKm(dest.lat, dest.lng, b.lat, b.lng) <= 1.2,
      );
      const matchedPvo = !matchedBuilding
        ? airDefensesRef.current.find((p) => {
            if (p.hp <= 0) return false;
            const m = mobilePvoStateRef.current[p.id];
            const pLat = m ? m.lat : p.lat;
            const pLng = m ? m.lng : p.lng;
            return haversineDistanceKm(dest.lat, dest.lng, pLat, pLng) <= 1.5;
          })
        : undefined;

      const circleRadiusKm = salvoCount > 1 ? Math.max(0, routeRadiusKmRef.current) : 0;
      const prevAnchor = rawPath[rawPath.length - 2];
      const prefixKm = computeRouteLengthKm(rawPath.slice(0, -1));
      const maxFinalLegKm = spec.maxRangeKm ? Math.max(10, spec.maxRangeKm - prefixKm) : undefined;
      const salvoAssignments = resolveSalvoCircleAssignments(
        dest,
        circleRadiusKm,
        salvoCount,
        launcher,
        prevAnchor,
        maxFinalLegKm,
        matchedBuilding,
        matchedPvo,
      );
      const assign0 = salvoAssignments[0];
      const rawPath0 = [...rawPath.slice(0, -1), assign0.dest];
      const altMode: AltitudeMode = spec.canFlyLow ? routeAltitudeModeRef.current : 'normal';
      const isLowAlt = altMode !== 'normal';
      const altTag = spec.canFlyLow
        ? ` · ${altitudeModeToDefaultMeters(altMode, Boolean(spec.isRecon))} м`
        : '';

      const baseRoutePts =
        salvoCount > 1 && !useAiEvade
          ? buildDispersedMultiTurnRoute(
              rawPath0,
              0,
              salvoCount,
              spec.profile,
              spec.maxRangeKm,
              undefined,
              salvoSeed,
            )
          : buildSmoothRoute(rawPath0);
      const path0 = baseRoutePts;
      const totalKm0 = computeRouteLengthKm(path0);
      const initialBearing0 = computeBearingDeg(
        path0[0].lat,
        path0[0].lng,
        path0[1].lat,
        path0[1].lng,
      );
      const initialVisual0 = computeVisualBearingDeg(
        path0[0].lat,
        path0[0].lng,
        path0[1].lat,
        path0[1].lng,
      );

      const hasPreLaunchSequence =
        (spec.profile === 'ballistic' && !launcher.isNavalShip) || Boolean(launcher.isNavalShip);
      const preLaunchDelaySec = launcher.isNavalShip ? 0.85 : 1.15;
      if (hasPreLaunchSequence) {
        const prevTel = ballisticTelStateRef.current.get(launcher.id);
        ballisticTelStateRef.current.set(launcher.id, {
          targetHeadingDeg: launcher.isNavalShip ? launcher.headingDeg : initialBearing0,
          erectProgress: prevTel?.erectProgress ?? 0,
          phase: 'erecting',
          holdSec: 0,
        });
        scheduledSalvoRef.current.push({
          launcherId: launcher.id,
          munitionId: launcher.munitionId,
          factionOverride: launcher.factionOverride,
          targetBuildingId: assign0.targetBuildingId,
          targetPvoId: assign0.targetPvoId,
          lowAltitude: isLowAlt,
          altitudeMode: altMode,
          waypoints: path0,
          rawWaypoints: path0,
          totalDistanceKm: totalKm0,
          bearingDeg: initialBearing0,
          delayRemainingSec: preLaunchDelaySec,
          aiEvadePvo: useAiEvade,
          autoEvadeRoute: useAiEvade && wps.length <= 1,
          preferEvadeSide: fan0?.preferSide,
        });
      } else {
        const firstFlight: ActiveFlight = {
          id: `flt_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
          launcherId: launcher.id,
          munitionId: launcher.munitionId,
          factionOverride: launcher.factionOverride,
          targetBuildingId: assign0.targetBuildingId,
          targetPvoId: assign0.targetPvoId,
          lowAltitude: isLowAlt,
          altitudeMode: altMode,
          waypoints: path0,
          rawWaypoints: path0,
          segmentIndex: 0,
          segmentProgress: 0,
          lat: launcher.lat,
          lng: launcher.lng,
          bearingDeg: initialBearing0,
          visualHeadingDeg: initialVisual0,
          totalDistanceKm: totalKm0,
          coveredKm: 0,
          ageSec: 0,
          trail: [{ lat: launcher.lat, lng: launcher.lng }],
          aiEvadePvo: useAiEvade,
          autoEvadeRoute: useAiEvade && wps.length <= 1,
          preferEvadeSide: fan0?.preferSide,
          ...(isFlyingWingAutopilotMunition(spec)
            ? { uavPhysics: createInitialUavAutopilot(spec, altMode) }
            : {}),
          ...(spec.profile === 'airstrike'
            ? {
                bombDropThresholds: [0.18, 0.33, 0.48, 0.63, 0.78, 0.93],
                bombsDroppedCount: 0,
              }
            : {}),
        };

        flightsRef.current.push(firstFlight);
        totalLaunchesRef.current += 1;
        callbacksRef.current.onLaunchStarted(launcher.id, initialBearing0);
      }

      globalSalvoSlot += 1;
      firedLauncherCount += 1;
      if (!firstFiredSpec) firstFiredSpec = spec;

      if (readyLaunchers.length === 1) {
        const circleHitsCount = salvoAssignments.filter(
          (a) => a.targetBuildingId || a.targetPvoId,
        ).length;
        const aiTag = useAiEvade ? ' · ИИ-облёт ПВО' : '';
        callbacksRef.current.onTacticalEvent({
          kind: 'launch',
          munitionId: launcher.munitionId,
          detail:
            circleRadiusKm > 0
              ? `→ ${formatLocationLabel(dest.lat, dest.lng)} (Круг ${circleRadiusKm} км · ×${salvoCount}${circleHitsCount > 0 ? `, ${circleHitsCount} по об.` : ''})${altTag}${aiTag}`
              : matchedBuilding
                ? `→ ${BUILDING_BY_ID[matchedBuilding.buildingId].shortName} (${formatLocationLabel(dest.lat, dest.lng)}, ${Math.round(totalKm0)} км)${altTag}${aiTag}${salvoCount > 1 ? ` · Залп ×${salvoCount}` : ''}`
                : matchedPvo
                  ? `→ ППО ${AIR_DEFENSE_BY_ID[matchedPvo.airDefenseId].shortName} (${Math.round(totalKm0)} км)${altTag}${aiTag}${salvoCount > 1 ? ` · Залп ×${salvoCount}` : ''}`
                  : `→ ${formatLocationLabel(dest.lat, dest.lng)} (${Math.round(totalKm0)} км)${altTag}${aiTag}${salvoCount > 1 ? ` · Залп ×${salvoCount}` : ''}`,
        });
      }

      let cumDelaySec = hasPreLaunchSequence ? preLaunchDelaySec : 0;
      let cumLagKm = 0;
      for (let i = 1; i < salvoCount; i++) {
        cumDelaySec += 3.0 + Math.random() * 3.0;
        cumLagKm += 110 + Math.random() * 32;
        const desiredExtraKm = Math.max(0, cumLagKm - cumDelaySec * spec.simSpeedKmPerSec);
        const assignI = salvoAssignments[i] ?? assign0;
        const fanI = useAiEvade
          ? getAiSalvoFanOptions(globalSalvoSlot, totalEstimatedSlots, salvoSeed)
          : undefined;
        globalSalvoSlot += 1;
        const targetsI = [...wps.slice(0, -1), assignI.dest];
        const pathI = useAiEvade
          ? buildSmoothRoute([
              { lat: launcher.lat, lng: launcher.lng },
              ...computeAiEvadePvoRoute(
                { lat: launcher.lat, lng: launcher.lng },
                targetsI,
                pvoCircles,
                spec.maxRangeKm,
                fanI,
              ).waypoints,
            ])
          : buildDispersedMultiTurnRoute(
              [...rawPath.slice(0, -1), assignI.dest],
              i,
              salvoCount,
              spec.profile,
              spec.maxRangeKm,
              totalKm0 + desiredExtraKm,
              salvoSeed,
            );
        const kmI = computeRouteLengthKm(pathI);
        const bearingI = computeBearingDeg(pathI[0].lat, pathI[0].lng, pathI[1].lat, pathI[1].lng);
        scheduledSalvoRef.current.push({
          launcherId: launcher.id,
          munitionId: launcher.munitionId,
          factionOverride: launcher.factionOverride,
          targetBuildingId: assignI.targetBuildingId,
          targetPvoId: assignI.targetPvoId,
          lowAltitude: isLowAlt,
          altitudeMode: altMode,
          waypoints: pathI,
          rawWaypoints: pathI,
          totalDistanceKm: kmI,
          bearingDeg: bearingI,
          delayRemainingSec: cumDelaySec,
          aiEvadePvo: useAiEvade,
          autoEvadeRoute: useAiEvade && wps.length <= 1,
          preferEvadeSide: fanI?.preferSide,
        });
      }
    }

    if (firedLauncherCount === 0) {
      soundFx.playBlocked();
      if (lastWarnMsg) callbacksRef.current.onWarning(lastWarnMsg);
      return;
    }

    if (totalSpent > 0) {
      callbacksRef.current.onConsumeLaunchBudget?.(totalSpent);
    }

    if (readyLaunchers.length > 1 && firstFiredSpec) {
      const lastWp = wps[wps.length - 1];
      callbacksRef.current.onTacticalEvent({
        kind: 'launch',
        munitionId: firstFiredSpec.id,
        detail: `Залп ${firedLauncherCount} ПУ → ${formatLocationLabel(lastWp.lat, lastWp.lng)}${useAiEvade ? ' · ИИ-облёт ПВО' : ''}`,
      });
    }

    forceAlertUpdateRef.current = true;
    if (firstFiredSpec?.profile === 'ballistic') {
      soundFx.playSelectLauncher();
    } else {
      soundFx.playLaunch(firstFiredSpec?.profile ?? 'prop-drone');
    }
    callbacksRef.current.onRouteLaunched();
    emitMapStats();
  }, [launchRouteSignal]);

  // Launch airfield aircraft sortie with custom multi-waypoint missile route
  useEffect(() => {
    if (launchAirfieldSignal === 0) return;
    const airfield = airfieldsRef.current.find((a) => a.id === selectedAirfieldRef.current);
    const launchPt = airfieldLaunchPointRef.current;
    const wps = airfieldMissileWaypointsRef.current;
    if (!airfield || !launchPt || wps.length === 0) return;

    const aircraftSpec = RUSSIAN_AIRCRAFT_BY_ID[airfield.selectedAircraftId];
    const missileSpec = MUNITION_BY_ID[aircraftSpec.missileId];
    const missileRoute = buildSmoothRoute([launchPt, ...wps]);
    const finalTargetPt = missileRoute[missileRoute.length - 1];
    const afTargetCheck = isFactionTargetAllowed(
      aircraftSpec.faction,
      finalTargetPt.lat,
      finalTargetPt.lng,
    );
    if (!afTargetCheck.allowed) {
      soundFx.playBlocked();
      callbacksRef.current.onWarning(
        afTargetCheck.reason ?? 'Цели можно пускать только по территории противника',
      );
      return;
    }
    const missileTotalKm = computeRouteLengthKm(missileRoute);
    if (missileTotalKm < 6) {
      soundFx.playBlocked();
      callbacksRef.current.onWarning('Выберите маршрут ракет подальше от точки пуска');
      return;
    }
    const missileMaxKm = missileSpec.kabMaxRangeKm ?? missileSpec.maxRangeKm;
    if (missileMaxKm && missileTotalKm > missileMaxKm) {
      soundFx.playBlocked();
      callbacksRef.current.onWarning(
        `Дальность ${missileSpec.shortName} от точки сброса ограничена ${missileMaxKm} км (${Math.round(missileTotalKm)} км)`,
      );
      return;
    }

    if (
      callbacksRef.current.onLaunchAirfieldSortie &&
      !callbacksRef.current.onLaunchAirfieldSortie(airfield.id, aircraftSpec.id)
    ) {
      return;
    }

    const { waypoints: jetPts, runwayBearingDeg } = computeAirfieldTakeoffWaypoints(
      mapRef.current,
      airfield,
      launchPt.lat,
      launchPt.lng,
    );
    const runwayEntry = jetPts[0];
    const jetDistKm = Math.max(1, computeRouteLengthKm(jetPts));
    const returnPts: RoutePoint[] = [launchPt, { lat: airfield.lat, lng: airfield.lng }];
    const salvoCount = Math.max(
      1,
      Math.min(aircraftSpec.missileCount, airfield.salvoCount || aircraftSpec.missileCount),
    );
    const finalDest = missileRoute[missileRoute.length - 1];
    const matchedBuilding = buildingsRef.current.find(
      (b) =>
        b.hp > 0 &&
        (gameModeRef.current !== 'ai' || Boolean(b.isAi) !== Boolean(airfield.isAi)) &&
        !(gameModeRef.current === 'ai' && !airfield.isAi && b.isAi && !b.isRevealed) &&
        haversineDistanceKm(finalDest.lat, finalDest.lng, b.lat, b.lng) <= 1.2,
    );
    const matchedPvo = !matchedBuilding
      ? airDefensesRef.current.find((p) => {
          if (p.hp <= 0 || p.decoyPopped) return false;
          if (gameModeRef.current === 'ai' && Boolean(p.isAi) === Boolean(airfield.isAi)) {
            return false;
          }
          if (gameModeRef.current === 'ai' && !airfield.isAi && p.isAi && !p.isRevealed) {
            return false;
          }
          const m = mobilePvoStateRef.current[p.id];
          const pLat = m ? m.lat : p.lat;
          const pLng = m ? m.lng : p.lng;
          return haversineDistanceKm(finalDest.lat, finalDest.lng, pLat, pLng) <= 1.5;
        })
      : undefined;

    flightsRef.current.push({
      id: `flt_air_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      launcherId: airfield.id,
      airfieldId: airfield.id,
      munitionId: aircraftSpec.missileId,
      carrierAircraftId: aircraftSpec.id,
      carrierMissileId: aircraftSpec.missileId,
      carrierMissileCount: salvoCount,
      carrierMissileWaypoints: missileRoute,
      waypoints: jetPts,
      rawWaypoints: jetPts,
      segmentIndex: 0,
      segmentProgress: 0,
      lat: runwayEntry.lat,
      lng: runwayEntry.lng,
      bearingDeg: runwayBearingDeg,
      visualHeadingDeg: runwayBearingDeg,
      totalDistanceKm: jetDistKm,
      coveredKm: 0,
      ageSec: 0,
      trail: [runwayEntry],
      kabTargetPoint: finalDest,
      kabTargetBuildingId: matchedBuilding?.id,
      kabTargetPvoId: matchedPvo?.id,
      returnWaypoints: returnPts,
      hasRunwayTakeoff: true,
      hasRunwayLanding: true,
    });

    forceAlertUpdateRef.current = true;
    totalLaunchesRef.current += 1;
    soundFx.playLaunch('airstrike');
    const takeoffIntelTarget = resolveEnemyChannelForAirEvent({
      aircraftFaction: aircraftSpec.faction,
      originLat: airfield.lat,
      originLng: airfield.lng,
      destLat: finalDest.lat,
      destLng: finalDest.lng,
    });
    callbacksRef.current.onTelegramIntel({
      flightId: `air_takeoff_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      oblast: takeoffIntelTarget.oblast,
      raionName: takeoffIntelTarget.raionName,
      munitionId: aircraftSpec.missileId,
      carrierAircraftId: aircraftSpec.id,
      airfieldName: airfield.name,
      targetCity: takeoffIntelTarget.targetCity,
      altitudeMode: 'normal',
      eventKind: 'air_takeoff',
      bearingDeg: computeBearingDeg(airfield.lat, airfield.lng, finalDest.lat, finalDest.lng),
      count: 1,
    });
    callbacksRef.current.onTacticalEvent({
      kind: 'launch',
      munitionId: aircraftSpec.missileId,
      detail: matchedBuilding
        ? `${airfield.name}: ${aircraftSpec.shortName} → ${salvoCount}× ${missileSpec.shortName} по ${BUILDING_BY_ID[matchedBuilding.buildingId].shortName}`
        : matchedPvo
          ? `${airfield.name}: ${aircraftSpec.shortName} → ${salvoCount}× ${missileSpec.shortName} по ППО ${AIR_DEFENSE_BY_ID[matchedPvo.airDefenseId].shortName}`
          : `${airfield.name}: вылет ${aircraftSpec.shortName} (${Math.round(jetDistKm)} км) → ${salvoCount}× ${missileSpec.shortName} (${Math.round(missileTotalKm)} км)`,
    });
    callbacksRef.current.onAirfieldLaunched();
    emitMapStats();
  }, [launchAirfieldSignal]);

  // Spawn real ferry flight between two friendly airfields when requested from Transfer tab
  useEffect(() => {
    if (!ferryOrder || ferryOrder.seq === 0) return;
    const srcAf = airfieldsRef.current.find((a) => a.id === ferryOrder.fromAirfieldId);
    const dstAf = airfieldsRef.current.find((a) => a.id === ferryOrder.toAirfieldId);
    if (!srcAf || !dstAf) return;
    const acSpec = RUSSIAN_AIRCRAFT_BY_ID[ferryOrder.aircraftId];
    if (!acSpec) return;

    const takeoff = computeAirfieldTakeoffWaypoints(mapRef.current, srcAf, dstAf.lat, dstAf.lng);
    const landing = computeAirfieldRtbWaypoints(mapRef.current, dstAf, srcAf.lat, srcAf.lng);
    const ferryWaypoints = [...takeoff.waypoints.slice(0, -1), ...landing.waypoints.slice(1)];
    if (ferryWaypoints.length < 2) return;

    const runwayEntry = ferryWaypoints[0];
    const ferryDistKm = Math.max(1, computeRouteLengthKm(ferryWaypoints));
    flightsRef.current.push({
      id: `flt_ferry_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      launcherId: srcAf.id,
      airfieldId: srcAf.id,
      ferryTargetAirfieldId: dstAf.id,
      ferryTargetAirfieldName: dstAf.name,
      isFerryFlight: true,
      munitionId: acSpec.missileId,
      carrierAircraftId: acSpec.id,
      isAiStrike: false,
      waypoints: ferryWaypoints,
      rawWaypoints: ferryWaypoints,
      segmentIndex: 0,
      segmentProgress: 0,
      lat: runwayEntry.lat,
      lng: runwayEntry.lng,
      bearingDeg: takeoff.runwayBearingDeg,
      visualHeadingDeg: takeoff.runwayBearingDeg,
      totalDistanceKm: ferryDistKm,
      coveredKm: 0,
      ageSec: 0,
      trail: [runwayEntry],
      hasRunwayTakeoff: true,
      hasRunwayLanding: landing.hasRunwayLanding,
    });
    totalLaunchesRef.current += 1;
    soundFx.playLaunch('airstrike');
    const ferryIntelTarget = resolveEnemyChannelForAirEvent({
      aircraftFaction: acSpec.faction,
      originLat: srcAf.lat,
      originLng: srcAf.lng,
      destLat: dstAf.lat,
      destLng: dstAf.lng,
    });
    callbacksRef.current.onTelegramIntel({
      flightId: `air_ferry_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      oblast: ferryIntelTarget.oblast,
      raionName: ferryIntelTarget.raionName,
      munitionId: acSpec.missileId,
      carrierAircraftId: acSpec.id,
      airfieldName: srcAf.name,
      ferryTargetAirfieldName: dstAf.name,
      isFerryFlight: true,
      altitudeMode: 'normal',
      eventKind: 'air_takeoff',
      bearingDeg: computeBearingDeg(srcAf.lat, srcAf.lng, dstAf.lat, dstAf.lng),
      count: 1,
    });
    callbacksRef.current.onTacticalEvent({
      kind: 'launch',
      munitionId: acSpec.missileId,
      detail: `${srcAf.name} → ${dstAf.name}: перелёт ${acSpec.shortName} (${Math.round(ferryDistKm)} км)`,
    });
    emitMapStats();
  }, [ferryOrder?.seq]);

  // Apply multi-waypoint mid-flight route change for selected airborne target
  useEffect(() => {
    if (applyFlightRouteSignal === 0) return;
    const flt = flightsRef.current.find((f) => f.id === selectedFlightRef.current);
    const wps = flightWaypointsRef.current;
    if (!flt || wps.length === 0 || isReadOnlyAiTarget(flt, gameModeRef.current)) return;

    const newRaw = [{ lat: flt.lat, lng: flt.lng }, ...wps];
    const smoothPath = buildSmoothRoute(newRaw);
    const totalKm = Math.max(1, computeRouteLengthKm(smoothPath));
    const spec = MUNITION_BY_ID[flt.munitionId];
    const flightKabMaxKm = !flt.carrierAircraftId && !flt.isInterceptorPatrol ? spec.maxRangeKm : undefined;
    if (flightKabMaxKm) {
      const remRangeKm = Math.max(0, flightKabMaxKm - (flt.lifetimeFlownKm ?? flt.coveredKm));
      if (totalKm > remRangeKm) {
        soundFx.playBlocked();
        callbacksRef.current.onWarning(
          `Дальность КАБ ограничена ${flightKabMaxKm} км (остаток ${Math.round(remRangeKm)} км)`,
        );
        return;
      }
    }

    const bearingDeg = computeBearingDeg(
      smoothPath[0].lat,
      smoothPath[0].lng,
      smoothPath[1].lat,
      smoothPath[1].lng,
    );
    const dest = smoothPath[smoothPath.length - 1];
    const isStrikeMunitionRoute =
      !flt.carrierAircraftId &&
      !flt.isInterceptorPatrol &&
      !flt.isReturnToBase &&
      !flt.isFerryFlight &&
      flt.munitionId !== 'su57-kab';
    if (isStrikeMunitionRoute) {
      const redirCheck = isFactionTargetAllowed(resolveFlightFaction(flt), dest.lat, dest.lng);
      if (!redirCheck.allowed) {
        soundFx.playBlocked();
        callbacksRef.current.onWarning(
          redirCheck.reason ?? 'Цели можно пускать только по территории противника',
        );
        return;
      }
    }
    const matchedBuilding = buildingsRef.current.find(
      (b) =>
        b.hp > 0 &&
        !(gameModeRef.current === 'ai' && !flt.isAiStrike && b.isAi && !b.isRevealed) &&
        haversineDistanceKm(dest.lat, dest.lng, b.lat, b.lng) <= 1.2,
    );
    const matchedPvo = !matchedBuilding
      ? airDefensesRef.current.find((p) => {
          if (p.hp <= 0 || p.decoyPopped) return false;
          if (gameModeRef.current === 'ai' && !flt.isAiStrike && p.isAi && !p.isRevealed) {
            return false;
          }
          const m = mobilePvoStateRef.current[p.id];
          const pLat = m ? m.lat : p.lat;
          const pLng = m ? m.lng : p.lng;
          return haversineDistanceKm(dest.lat, dest.lng, pLat, pLng) <= 1.5;
        })
      : undefined;

    const stillRollingOnRunway = Boolean(
      flt.hasRunwayTakeoff && !flt.takeoffCompleted && !flt.isReturnToBase && flt.segmentIndex === 0,
    );
    flt.lifetimeFlownKm = flt.lifetimeFlownKm ?? flt.coveredKm;
    if (stillRollingOnRunway && flt.waypoints.length >= 2) {
      flt.waypoints = [flt.waypoints[0], flt.waypoints[1], ...wps];
      flt.rawWaypoints = [flt.waypoints[0], flt.waypoints[1], ...wps];
    } else {
      if (flt.hasRunwayTakeoff) flt.takeoffCompleted = true;
      flt.waypoints = smoothPath;
      flt.rawWaypoints = newRaw;
      flt.segmentIndex = 0;
      flt.segmentProgress = 0;
      flt.coveredKm = 0;
      flt.bearingDeg = bearingDeg;
    }
    flt.totalDistanceKm = Math.max(1, computeRouteLengthKm(flt.waypoints));
    flt.manualSteering = false;
    flt.aiAutonomousHunt = false;
    flt.aiHuntState = undefined;
    flt.midFlightRedirectDone = true;
    flt.pendingCourseReportAtSec = flt.ageSec + 2.4;
    flt.trail.push({ lat: flt.lat, lng: flt.lng });
    if (flt.trail.length > 64) flt.trail.shift();

    if (flt.isInterceptorPatrol && !flt.isReturnToBase) {
      flt.patrolCenter = dest;
      flt.chasingDroneFlightId = undefined;
      flt.lockOnTargetId = undefined;
      flt.lockOnSec = 0;
    } else if (flt.carrierAircraftId || flt.munitionId === 'su57-kab') {
      if (flt.returnWaypoints) {
        const homePt = flt.returnWaypoints[flt.returnWaypoints.length - 1];
        flt.returnWaypoints = [dest, homePt];
      }
    } else {
      flt.targetBuildingId = matchedBuilding?.id;
      flt.targetPvoId = matchedPvo?.id;
    }

    forceAlertUpdateRef.current = true;
    soundFx.playSelectLauncher();
    callbacksRef.current.onFlightRouteApplied();
    callbacksRef.current.onSelectFlight(buildSelectedFlightInfo(flt, timeScaleRef.current, langPropRef.current));
  }, [applyFlightRouteSignal]);

  // Spawn AI defense-mode strike waves (from visible deployed launchers) & rare airfield sorties
  useEffect(() => {
    if (aiWaveSignal === 0) return;
    const orders = pendingAiWaveOrdersRef.current ?? [];
    const sorties = pendingAiSortiesRef.current ?? [];
    if (orders.length === 0 && sorties.length === 0) {
      callbacksRef.current.onAiWaveOrdersConsumed();
      return;
    }

    let launchedImmediate = false;
    let firstVisibleProfile: FlightProfile | null = null;

    for (const order of orders) {
      if (order.waypoints.length < 2) continue;
      const spec = MUNITION_BY_ID[order.munitionId];
      const launcher = launchersRef.current.find((l) => l.id === order.launcherId);
      const startPt = launcher ? { lat: launcher.lat, lng: launcher.lng } : order.waypoints[0];
      const rawOrderPath = [startPt, ...order.waypoints.slice(1)];
      const smoothPath = isFlyingWingAutopilotMunition(spec)
        ? buildWindingCurvedUavWaypoints(
            rawOrderPath,
            spec,
            launcher ?? {
              id: order.launcherId,
              lat: startPt.lat,
              lng: startPt.lng,
              munitionId: order.munitionId,
              isAi: true,
              factionOverride: 'RU',
            },
            {
              addWindingBends: rawOrderPath.length < 4,
              addTerminalSnake: !spec.isRecon,
              preferSide: order.preferEvadeSide,
            },
          )
        : buildSmoothRoute(rawOrderPath);
      const totalKm = computeRouteLengthKm(smoothPath);
      const bearingDeg = computeBearingDeg(
        smoothPath[0].lat,
        smoothPath[0].lng,
        smoothPath[1].lat,
        smoothPath[1].lng,
      );
      const orderAltMode: AltitudeMode =
        order.altitudeMode ?? (order.lowAltitude ? 'low' : 'normal');
      if (orderAltMode === 'normal' && !firstVisibleProfile) {
        firstVisibleProfile = spec.profile;
      }

      const hasPreLaunchAi =
        Boolean(launcher) && (spec.profile === 'ballistic' || Boolean(launcher?.isNavalShip));
      if (order.delaySec <= 0.05 && !hasPreLaunchAi) {
        flightsRef.current.push({
          id: `flt_ai_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
          launcherId: order.launcherId,
          munitionId: order.munitionId,
          factionOverride: launcher?.factionOverride ?? 'RU',
          targetBuildingId: order.targetBuildingId,
          targetPvoId: order.targetPvoId,
          lowAltitude: orderAltMode !== 'normal',
          altitudeMode: orderAltMode,
          climbAtProgress: order.climbAtProgress,
          postClimbAltitudeMode: order.postClimbAltitudeMode,
          isAiStrike: true,
          waypoints: smoothPath,
          rawWaypoints: smoothPath,
          segmentIndex: 0,
          segmentProgress: 0,
          lat: smoothPath[0].lat,
          lng: smoothPath[0].lng,
          bearingDeg,
          visualHeadingDeg: computeVisualBearingDeg(
            smoothPath[0].lat,
            smoothPath[0].lng,
            smoothPath[1].lat,
            smoothPath[1].lng,
          ),
          totalDistanceKm: totalKm,
          coveredKm: 0,
          ageSec: 0,
          trail: [{ lat: smoothPath[0].lat, lng: smoothPath[0].lng }],
          aiEvadePvo: order.aiEvadePvo,
          preferEvadeSide: order.preferEvadeSide,
          aiAutonomousHunt: order.aiAutonomousHunt,
          aiHuntState:
            order.aiAutonomousHunt
              ? order.targetBuildingId || order.targetPvoId
                ? 'attack'
                : 'patrol'
              : undefined,
          aiHuntElapsedSec: 0,
          aiHuntMaxSec: order.aiAutonomousHunt ? computeDefaultAiHuntMaxSec(order.munitionId) : undefined,
          aiHuntNextScanAtSec: 0.45,
          ...(isFlyingWingAutopilotMunition(spec)
            ? { uavPhysics: createInitialUavAutopilot(spec, orderAltMode) }
            : {}),
        });
        totalLaunchesRef.current += 1;
        launchedImmediate = true;
        const destWp = smoothPath[smoothPath.length - 1];
        const tgtB = order.targetBuildingId
          ? buildingsRef.current.find((b) => b.id === order.targetBuildingId)
          : undefined;
        callbacksRef.current.onTacticalEvent({
          kind: 'launch',
          munitionId: order.munitionId,
          detail: tgtB
            ? `${order.originName} → ${BUILDING_BY_ID[tgtB.buildingId].shortName} (${Math.round(totalKm)} км)`
            : `${order.originName} → ${formatLocationLabel(destWp.lat, destWp.lng)} (${Math.round(totalKm)} км)`,
        });
        if (launcher) {
          if (launcher.isAi) {
            flashRevealedUntilMsRef.current.set(launcher.id, performance.now() + 2600);
          }
          callbacksRef.current.onLaunchStarted(launcher.id, bearingDeg);
        }
      } else {
        if (hasPreLaunchAi && launcher && order.delaySec <= 1.25) {
          const prevTel = ballisticTelStateRef.current.get(launcher.id);
          ballisticTelStateRef.current.set(launcher.id, {
            targetHeadingDeg: launcher.isNavalShip ? launcher.headingDeg : bearingDeg,
            erectProgress: prevTel?.erectProgress ?? 0,
            phase: 'erecting',
            holdSec: 0,
          });
          if (launcher.isAi) {
            flashRevealedUntilMsRef.current.set(launcher.id, performance.now() + 3600);
          }
        }
        scheduledSalvoRef.current.push({
          launcherId: order.launcherId,
          munitionId: order.munitionId,
          factionOverride: launcher?.factionOverride ?? 'RU',
          targetBuildingId: order.targetBuildingId,
          targetPvoId: order.targetPvoId,
          lowAltitude: orderAltMode !== 'normal',
          altitudeMode: orderAltMode,
          climbAtProgress: order.climbAtProgress,
          postClimbAltitudeMode: order.postClimbAltitudeMode,
          startPoint: smoothPath[0],
          isAiStrike: true,
          waypoints: smoothPath,
          rawWaypoints: smoothPath,
          totalDistanceKm: totalKm,
          bearingDeg,
          delayRemainingSec: hasPreLaunchAi
            ? Math.max(order.delaySec, launcher?.isNavalShip ? 0.85 : 1.15)
            : order.delaySec,
          aiEvadePvo: order.aiEvadePvo,
          preferEvadeSide: order.preferEvadeSide,
          aiAutonomousHunt: order.aiAutonomousHunt,
          aiHuntState:
            order.aiAutonomousHunt
              ? order.targetBuildingId || order.targetPvoId
                ? 'attack'
                : 'patrol'
              : undefined,
          aiHuntMaxSec: order.aiAutonomousHunt ? computeDefaultAiHuntMaxSec(order.munitionId) : undefined,
        });
      }
    }

    for (const sortie of sorties) {
      const af =
        airfieldsRef.current.find(
          (a) =>
            (sortie.airfieldId && a.id === sortie.airfieldId) ||
            a.presetId === sortie.airfieldPresetId ||
            a.id === sortie.airfieldPresetId,
        ) ?? airfieldsRef.current.find((a) => a.isAi);
      if (!af) continue;

      const aircraftSpec = RUSSIAN_AIRCRAFT_BY_ID[sortie.aircraftId];
      if (!aircraftSpec) continue;

      if (sortie.isInterceptor || aircraftSpec.roleType === 'interceptor') {
        const patrolPt = sortie.patrolCenter ?? sortie.launchPoint;
        const { waypoints: jetPts, runwayBearingDeg } = computeAirfieldTakeoffWaypoints(
          mapRef.current,
          af,
          patrolPt.lat,
          patrolPt.lng,
        );
        const runwayEntry = jetPts[0];
        const jetDistKm = Math.max(1, computeRouteLengthKm(jetPts));
        const returnPts: RoutePoint[] = [patrolPt, { lat: af.lat, lng: af.lng }];
        const maxAmmo = aircraftSpec.interceptAmmo ?? 6;
        flightsRef.current.push({
          id: `flt_ai_cap_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          launcherId: af.id,
          airfieldId: af.id,
          munitionId: aircraftSpec.missileId,
          carrierAircraftId: aircraftSpec.id,
          isAiStrike: true,
          isInterceptorPatrol: true,
          patrolCenter: patrolPt,
          patrolRadiusKm: aircraftSpec.interceptRangeKm ?? 150,
          patrolRemainingSec: aircraftSpec.patrolDurationSec ?? 45,
          interceptorAmmo: maxAmmo,
          interceptorMaxAmmo: maxAmmo,
          interceptorFireCooldownSec: 0,
          waypoints: jetPts,
          rawWaypoints: jetPts,
          segmentIndex: 0,
          segmentProgress: 0,
          lat: runwayEntry.lat,
          lng: runwayEntry.lng,
          bearingDeg: runwayBearingDeg,
          visualHeadingDeg: runwayBearingDeg,
          totalDistanceKm: jetDistKm,
          coveredKm: 0,
          ageSec: 0,
          trail: [runwayEntry],
          returnWaypoints: returnPts,
          hasRunwayTakeoff: true,
          hasRunwayLanding: true,
        });
        totalLaunchesRef.current += 1;
        launchedImmediate = true;
        const aiCapIntelTarget = resolveEnemyChannelForAirEvent({
          aircraftFaction: aircraftSpec.faction,
          originLat: af.lat,
          originLng: af.lng,
          destLat: patrolPt.lat,
          destLng: patrolPt.lng,
        });
        callbacksRef.current.onTelegramIntel({
          flightId: `ai_cap_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          oblast: aiCapIntelTarget.oblast,
          raionName: aiCapIntelTarget.raionName,
          munitionId: aircraftSpec.missileId,
          carrierAircraftId: aircraftSpec.id,
          airfieldName: af.name,
          isInterceptorPatrol: true,
          targetCity: aiCapIntelTarget.targetCity,
          altitudeMode: 'normal',
          eventKind: 'air_takeoff',
          bearingDeg: computeBearingDeg(af.lat, af.lng, patrolPt.lat, patrolPt.lng),
          count: 1,
        });
        callbacksRef.current.onTacticalEvent({
          kind: 'launch',
          munitionId: aircraftSpec.missileId,
          detail: `${af.name}: патруль ПВО ${aircraftSpec.shortName}`,
        });
        if (!firstVisibleProfile) firstVisibleProfile = 'airstrike';
        continue;
      }

      if (sortie.missileWaypoints.length < 2) continue;

      const missileSpec = MUNITION_BY_ID[aircraftSpec.missileId];
      const { waypoints: jetPts, runwayBearingDeg } = computeAirfieldTakeoffWaypoints(
        mapRef.current,
        af,
        sortie.launchPoint.lat,
        sortie.launchPoint.lng,
      );
      const runwayEntry = jetPts[0];
      const jetDistKm = Math.max(1, computeRouteLengthKm(jetPts));
      const returnPts: RoutePoint[] = [sortie.launchPoint, { lat: af.lat, lng: af.lng }];
      const finalDest = sortie.missileWaypoints[sortie.missileWaypoints.length - 1];

      flightsRef.current.push({
        id: `flt_ai_air_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        launcherId: af.id,
        airfieldId: af.id,
        munitionId: aircraftSpec.missileId,
        carrierAircraftId: aircraftSpec.id,
        carrierMissileId: aircraftSpec.missileId,
        carrierMissileCount: sortie.missileCount,
        carrierMissileWaypoints: sortie.missileWaypoints,
        isAiStrike: true,
        waypoints: jetPts,
        rawWaypoints: jetPts,
        segmentIndex: 0,
        segmentProgress: 0,
        lat: runwayEntry.lat,
        lng: runwayEntry.lng,
        bearingDeg: runwayBearingDeg,
        visualHeadingDeg: runwayBearingDeg,
        totalDistanceKm: jetDistKm,
        coveredKm: 0,
        ageSec: 0,
        trail: [runwayEntry],
        kabTargetPoint: finalDest,
        kabTargetBuildingId: sortie.targetBuildingId,
        returnWaypoints: returnPts,
        hasRunwayTakeoff: true,
        hasRunwayLanding: true,
        aiEvadePvo: sortie.aiEvadePvo,
        preferEvadeSide: sortie.preferEvadeSide,
      });
      totalLaunchesRef.current += 1;
      launchedImmediate = true;
      const aiStrikeIntelTarget = resolveEnemyChannelForAirEvent({
        aircraftFaction: aircraftSpec.faction,
        originLat: af.lat,
        originLng: af.lng,
        destLat: finalDest.lat,
        destLng: finalDest.lng,
      });
      callbacksRef.current.onTelegramIntel({
        flightId: `ai_takeoff_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        oblast: aiStrikeIntelTarget.oblast,
        raionName: aiStrikeIntelTarget.raionName,
        munitionId: aircraftSpec.missileId,
        carrierAircraftId: aircraftSpec.id,
        airfieldName: af.name,
        targetCity: aiStrikeIntelTarget.targetCity,
        altitudeMode: 'normal',
        eventKind: 'air_takeoff',
        bearingDeg: computeBearingDeg(af.lat, af.lng, finalDest.lat, finalDest.lng),
        count: 1,
      });
      callbacksRef.current.onTacticalEvent({
        kind: 'launch',
        munitionId: aircraftSpec.missileId,
        detail: `${af.name}: вылет ${aircraftSpec.shortName} (${sortie.missileCount}× ${missileSpec.shortName})`,
      });
      if (!firstVisibleProfile) {
        firstVisibleProfile = 'airstrike';
      }
    }

    if (launchedImmediate) {
      forceAlertUpdateRef.current = true;
    }
    if (firstVisibleProfile) {
      soundFx.playLaunch(firstVisibleProfile);
    }

    callbacksRef.current.onAiWaveOrdersConsumed();
    emitMapStats();
  }, [aiWaveSignal]);

  useEffect(() => {
    if (!focusCoords || !mapRef.current) return;
    zoomAnimRef.current.active = false;
    mapRef.current.setView(
      [focusCoords.lat, focusCoords.lng],
      focusCoords.zoom ?? mapRef.current.getZoom(),
      { animate: false },
    );
  }, [focusCoords]);

  useEffect(() => {
    const map = mapRef.current;
    const labelsLayer = labelsLayerRef.current;
    if (!map || !labelsLayer) return;
    if (showLabels) {
      if (!map.hasLayer(labelsLayer)) labelsLayer.addTo(map);
    } else if (map.hasLayer(labelsLayer)) {
      map.removeLayer(labelsLayer);
    }
  }, [showLabels]);

  useEffect(() => {
    const map = mapRef.current;
    const raionsLayer = raionsLayerRef.current;
    const russiaRegionsLayer = russiaRegionsLayerRef.current;
    const alertBorderGroup = alertBorderGroupRef.current;
    if (!map || !raionsLayer) return;
    if (showRaions) {
      if (!map.hasLayer(raionsLayer)) raionsLayer.addTo(map);
      if (russiaRegionsLayer && !map.hasLayer(russiaRegionsLayer)) russiaRegionsLayer.addTo(map);
      if (alertBorderGroup && !map.hasLayer(alertBorderGroup)) alertBorderGroup.addTo(map);
    } else {
      if (map.hasLayer(raionsLayer)) map.removeLayer(raionsLayer);
      if (russiaRegionsLayer && map.hasLayer(russiaRegionsLayer)) map.removeLayer(russiaRegionsLayer);
      if (alertBorderGroup && map.hasLayer(alertBorderGroup)) map.removeLayer(alertBorderGroup);
    }
  }, [showRaions]);

  useEffect(() => {
    const map = mapRef.current;
    const occupiedLayer = occupiedLayerRef.current;
    if (!map || !occupiedLayer) return;
    if (showFrontline && gameMode !== 'frontline') {
      if (!map.hasLayer(occupiedLayer)) occupiedLayer.addTo(map);
    } else {
      if (map.hasLayer(occupiedLayer)) map.removeLayer(occupiedLayer);
    }
  }, [showFrontline, gameMode]);

  useEffect(() => {
    const container = mapContainerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;

    const map = L.map(container, {
      center: DEFAULT_CENTER,
      zoom: DEFAULT_ZOOM,
      minZoom: 3,
      maxZoom: 18,
      zoomSnap: 0,
      zoomDelta: 0.5,
      scrollWheelZoom: false,
      doubleClickZoom: false,
      zoomControl: false,
      attributionControl: false,
      zoomAnimation: false,
      markerZoomAnimation: false,
      fadeAnimation: false,
      worldCopyJump: false,
      inertia: true,
      inertiaDeceleration: 3400,
      inertiaMaxSpeed: 1800,
      maxBounds: [
        [-80, -30],
        [85, 200],
      ],
      maxBoundsViscosity: 0.7,
    });
    mapRef.current = map;

    let nativeTouchPinching = false;
    const isAnyZoomActive = () =>
      zoomAnimRef.current.active || touchPinchRef.current.active || nativeTouchPinching;
    const dirtyZoomRenderers = new Set<() => void>();

    const wrapCanvasRendererForSmoothZoom = (renderer: L.Canvas): L.Canvas => {
      const r = renderer as unknown as {
        _map?: L.Map;
        _center?: L.LatLng;
        _zoom?: number;
        _bounds?: L.Bounds;
        _postponeUpdatePaths?: boolean;
        _layers?: Record<string, { _reset: () => void; _project: () => void }>;
        _update: () => void;
        _reset: () => void;
        _onZoomEnd: () => void;
        _onViewPreReset: () => void;
        _updateTransform: (c: L.LatLng, z: number) => void;
        getEvents: () => Record<string, (...args: unknown[]) => void>;
      };
      const origUpdate = r._update.bind(r);
      const origReset = r._reset.bind(r);
      const origOnZoomEnd = r._onZoomEnd.bind(r);
      const origOnViewPreReset = r._onViewPreReset.bind(r);
      const origGetEvents = r.getEvents.bind(r);
      let lastDrawZoom: number | null = null;
      let deferredByZoom = false;
      let renderedBounds: L.Bounds | null = null;
      let renderedZoom: number | null = null;
      let renderedSize: L.Point | null = null;

      const snapshotBounds = () => {
        if (!r._map) return;
        renderedBounds =
          r._bounds?.min && r._bounds?.max
            ? L.bounds(r._bounds.min.clone(), r._bounds.max.clone())
            : null;
        renderedZoom = r._zoom ?? null;
        renderedSize = r._map.getSize().clone();
      };

      const flushDeferred = () => {
        if (!deferredByZoom || !r._map) return;
        deferredByZoom = false;
        r._postponeUpdatePaths = true;
        origReset();
        r._postponeUpdatePaths = false;
        origOnZoomEnd();
        lastDrawZoom = r._zoom ?? null;
        snapshotBounds();
      };

      const canSkipForSmoothZoom = () => {
        if (!isAnyZoomActive() || !r._map || lastDrawZoom === null || r._center === undefined || r._zoom === undefined) {
          return false;
        }
        return Math.abs(r._map.getZoom() - lastDrawZoom) < 1.1;
      };

      r._onViewPreReset = function () {
        if (canSkipForSmoothZoom()) {
          deferredByZoom = true;
          dirtyZoomRenderers.add(flushDeferred);
          return;
        }
        origOnViewPreReset();
      };

      r._update = function () {
        if (canSkipForSmoothZoom()) {
          deferredByZoom = true;
          dirtyZoomRenderers.add(flushDeferred);
          r._updateTransform(r._map!.getCenter(), r._map!.getZoom());
          return;
        }
        if (
          r._map &&
          renderedBounds &&
          renderedZoom === r._map.getZoom() &&
          renderedSize &&
          renderedSize.equals(r._map.getSize())
        ) {
          const mapSize = r._map.getSize();
          const vpMin = r._map.containerPointToLayerPoint(L.point(-4, -4));
          const vpMax = r._map.containerPointToLayerPoint(L.point(mapSize.x + 4, mapSize.y + 4));
          if (renderedBounds.contains(vpMin) && renderedBounds.contains(vpMax)) {
            return;
          }
        }
        deferredByZoom = false;
        origUpdate();
        lastDrawZoom = r._zoom ?? null;
        snapshotBounds();
      };

      r._reset = function () {
        if (canSkipForSmoothZoom()) {
          deferredByZoom = true;
          dirtyZoomRenderers.add(flushDeferred);
          r._updateTransform(r._map!.getCenter(), r._map!.getZoom());
          return;
        }
        deferredByZoom = false;
        origReset();
        r._postponeUpdatePaths = false;
        lastDrawZoom = r._zoom ?? null;
        snapshotBounds();
      };

      r._onZoomEnd = function () {
        if (canSkipForSmoothZoom()) {
          deferredByZoom = true;
          dirtyZoomRenderers.add(flushDeferred);
          return;
        }
        origOnZoomEnd();
      };

      r.getEvents = function () {
        const ev = origGetEvents();
        ev.viewprereset = r._onViewPreReset;
        ev.viewreset = r._reset;
        ev.moveend = r._update;
        ev.zoomend = r._onZoomEnd;
        return ev;
      };

      return renderer;
    };

    // Watermark-free Esri Dark Gray Reference overlay transformed into crisp light city/border labels
    const labelsLayer = new SmoothCachedTileLayer(
      {
        styleKey: 'esri-dark-gray-ref',
        url: 'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Reference/MapServer/tile/{z}/{y}/{x}',
        tileSize: 128,
        maxNativeZoom: 16,
        maxZoom: 18,
        minZoom: 3,
        opacity: 0.94,
        keepBuffer: 1,
        updateWhenZooming: false,
        updateWhenIdle: false,
        updateInterval: 55,
        transparent: true,
        crossOrigin: true,
        tileTransform: transformDarkGrayLabelsToLight,
        zIndex: 3,
      },
      isAnyZoomActive,
    );
    labelsLayerRef.current = labelsLayer;
    if (showLabels) {
      labelsLayer.addTo(map);
    }

    // Real NASA VIIRS Black Marble nighttime satellite overlay strictly clipped to Ukraine & Russia
    const nightMarblePane = map.createPane('nightMarblePane');
    nightMarblePane.style.zIndex = '205';
    nightMarblePane.style.pointerEvents = 'none';
    nightMarblePane.style.mixBlendMode = 'screen';
    nightMarblePane.style.filter = 'brightness(0.98) contrast(1.54) saturate(1.16)';
    nightMarblePane.style.willChange = 'transform';
    nightMarblePane.style.display = 'none';
    nightMarblePane.style.opacity = '0';
    nightMarblePaneRef.current = nightMarblePane;
    lastNightMarbleStateRef.current = 'off';

    prewarmTheaterOverviewTiles('nasa-black-marble', NASA_BLACK_MARBLE_URL);
    const nightMarbleLayer = new SmoothCachedTileLayer(
      {
        styleKey: 'nasa-black-marble',
        url: NASA_BLACK_MARBLE_URL,
        tileSize: 128,
        maxNativeZoom: 8,
        maxZoom: 18,
        minZoom: 3,
        keepBuffer: 1,
        updateWhenZooming: false,
        updateWhenIdle: false,
        updateInterval: 65,
        transparent: true,
        shouldLoad: () => lastNightMarbleStateRef.current !== 'off',
        clipPolygonsProvider: getAllowedTileClipPolygons,
        pane: 'nightMarblePane',
      },
      isAnyZoomActive,
    );
    nightMarbleLayer.addTo(map);
    nightMarbleLayerRef.current = nightMarbleLayer;

    // Close-zoom razor-sharp real street, avenue & urban-quarter lights strictly clipped to Ukraine & Russia (z >= 8..18)
    const nightCityGridPane = map.createPane('nightCityGridPane');
    nightCityGridPane.style.zIndex = '206';
    nightCityGridPane.style.pointerEvents = 'none';
    nightCityGridPane.style.mixBlendMode = 'screen';
    nightCityGridPane.style.willChange = 'transform';
    nightCityGridPane.style.display = 'none';
    nightCityGridPane.style.opacity = '0';
    nightCityGridPaneRef.current = nightCityGridPane;
    lastNightCityGridStateRef.current = 'off';

    const nightCityGridLayer = new SmoothCachedTileLayer(
      {
        styleKey: 'night-city-lights',
        url: ARCGIS_DARK_GRAY_URL,
        tileSize: 128,
        maxNativeZoom: 16,
        maxZoom: 18,
        minZoom: 6,
        keepBuffer: 1,
        updateWhenZooming: false,
        updateWhenIdle: false,
        updateInterval: 65,
        transparent: true,
        crossOrigin: true,
        shouldLoad: () => lastNightCityGridStateRef.current !== 'off',
        clipPolygonsProvider: getAllowedTileClipPolygons,
        tileTransform: transformDarkGrayToNightCityLights,
        pane: 'nightCityGridPane',
      },
      isAnyZoomActive,
    );
    nightCityGridLayer.addTo(map);
    nightCityGridLayerRef.current = nightCityGridLayer;

    // Dedicated panes + L.canvas renderers with compact viewport padding for smaller, lag-free pan redraws
    const VECTOR_CANVAS_PADDING = 0.16;

    const worldMaskPane = map.createPane('worldMaskPane');
    worldMaskPane.style.zIndex = '220';
    worldMaskPane.style.pointerEvents = 'none';
    worldMaskPane.style.willChange = 'transform';
    const worldMaskRenderer = wrapCanvasRendererForSmoothZoom(
      L.canvas({ pane: 'worldMaskPane', padding: VECTOR_CANVAS_PADDING }),
    );

    const blackoutPane = map.createPane('blackoutPane');
    blackoutPane.style.zIndex = '235';
    blackoutPane.style.pointerEvents = 'none';
    blackoutPane.style.willChange = 'transform';
    const blackoutRenderer = wrapCanvasRendererForSmoothZoom(
      L.canvas({ pane: 'blackoutPane', padding: VECTOR_CANVAS_PADDING }),
    );

    const raionPane = map.createPane('raionPane');
    raionPane.style.zIndex = '250';
    raionPane.style.pointerEvents = 'none';
    raionPane.style.willChange = 'transform';
    const raionRenderer = wrapCanvasRendererForSmoothZoom(
      L.canvas({ pane: 'raionPane', padding: VECTOR_CANVAS_PADDING }),
    );

    const occupiedPane = map.createPane('occupiedPane');
    occupiedPane.style.zIndex = '248';
    occupiedPane.style.pointerEvents = 'none';
    occupiedPane.style.willChange = 'transform';
    const occupiedRenderer = wrapCanvasRendererForSmoothZoom(
      L.canvas({ pane: 'occupiedPane', padding: VECTOR_CANVAS_PADDING }),
    );

    const alertBorderPane = map.createPane('alertBorderPane');
    alertBorderPane.style.zIndex = '255';
    alertBorderPane.style.pointerEvents = 'none';
    alertBorderPane.style.willChange = 'transform';
    const alertBorderRenderer = wrapCanvasRendererForSmoothZoom(
      L.canvas({ pane: 'alertBorderPane', padding: VECTOR_CANVAS_PADDING }),
    );

    const borderPane = map.createPane('borderPane');
    borderPane.style.zIndex = '270';
    borderPane.style.pointerEvents = 'none';
    borderPane.style.willChange = 'transform';
    const borderRenderer = wrapCanvasRendererForSmoothZoom(
      L.canvas({ pane: 'borderPane', padding: VECTOR_CANVAS_PADDING }),
    );

    L.geoJSON(inverseMaskGeoJson, {
      pane: 'worldMaskPane',
      renderer: worldMaskRenderer,
      style: {
        fillColor: '#020408',
        fillOpacity: 0.74,
        stroke: false,
        smoothFactor: 0.95,
      } as L.PolylineOptions,
      interactive: false,
    } as L.GeoJSONOptions).addTo(map);

    // Unified continuous occupied/frontline territory (zero internal ORDLO/raion seams)
    const occupiedLayer = L.geoJSON(unifiedOccupiedGeoJson, {
      pane: 'occupiedPane',
      renderer: occupiedRenderer,
      interactive: false,
      style: (): L.PolylineOptions => ({
        fill: true,
        fillColor: '#B91C1C',
        fillOpacity: 0.31,
        stroke: true,
        color: '#FB7185',
        weight: 1.85,
        opacity: 0.88,
        lineCap: 'round',
        lineJoin: 'round',
        smoothFactor: 0.85,
      }),
    } as L.GeoJSONOptions);
    occupiedLayerRef.current = occupiedLayer;

    const raionPolyMap = new Map<string, L.Path>();
    const raionsLayer = L.geoJSON(ukraineDisplayRaionsGeoJson, {
      pane: 'raionPane',
      renderer: raionRenderer,
      interactive: false,
      style: (feature) => {
        const id = String(feature?.properties?.id ?? '');
        return getRaionStyle('none', true, !CONTROLLED_UA_RAION_IDS.has(id));
      },
      onEachFeature: (feature, layer) => {
        const id = feature.properties?.id;
        if (id && 'setStyle' in layer) {
          raionPolyMap.set(id, layer as L.Path);
        }
      },
    } as L.GeoJSONOptions);
    const russiaRegionsLayer = L.geoJSON(russiaRegionsGeoJson, {
      pane: 'raionPane',
      renderer: raionRenderer,
      interactive: false,
      style: () => getRaionStyle('none', false),
      onEachFeature: (feature, layer) => {
        const id = feature.properties?.id;
        if (id && 'setStyle' in layer) {
          raionPolyMap.set(id, layer as L.Path);
        }
      },
    } as L.GeoJSONOptions);
    russiaRegionsLayerRef.current = russiaRegionsLayer;
    raionPolygonMapRef.current = raionPolyMap;
    raionsLayerRef.current = raionsLayer;

    // Per-raion crisp alert boundaries: bold outer perimeter + clear separating borders between adjacent alerted raions
    const droneInnerCasing = L.polyline([], {
      pane: 'alertBorderPane',
      renderer: alertBorderRenderer,
      interactive: false,
      color: '#070B12',
      weight: 2.5,
      opacity: 0.72,
      lineCap: 'round',
      lineJoin: 'round',
      smoothFactor: 0.25,
    });
    const droneInnerCore = L.polyline([], {
      pane: 'alertBorderPane',
      renderer: alertBorderRenderer,
      interactive: false,
      color: '#FACC15',
      weight: 1.35,
      opacity: 0.86,
      lineCap: 'round',
      lineJoin: 'round',
      smoothFactor: 0.25,
    });
    const missileInnerCasing = L.polyline([], {
      pane: 'alertBorderPane',
      renderer: alertBorderRenderer,
      interactive: false,
      color: '#070B12',
      weight: 2.8,
      opacity: 0.76,
      lineCap: 'round',
      lineJoin: 'round',
      smoothFactor: 0.25,
    });
    const missileInnerCore = L.polyline([], {
      pane: 'alertBorderPane',
      renderer: alertBorderRenderer,
      interactive: false,
      color: '#FF3B3B',
      weight: 1.45,
      opacity: 0.88,
      lineCap: 'round',
      lineJoin: 'round',
      smoothFactor: 0.25,
    });
    const dronePerimCasing = L.polyline([], {
      pane: 'alertBorderPane',
      renderer: alertBorderRenderer,
      interactive: false,
      color: '#070B12',
      weight: 4.1,
      opacity: 0.84,
      lineCap: 'round',
      lineJoin: 'round',
      smoothFactor: 0.25,
    });
    const dronePerimCore = L.polyline([], {
      pane: 'alertBorderPane',
      renderer: alertBorderRenderer,
      interactive: false,
      color: '#FACC15',
      weight: 2.2,
      opacity: 0.98,
      lineCap: 'round',
      lineJoin: 'round',
      smoothFactor: 0.25,
    });
    const missilePerimCasing = L.polyline([], {
      pane: 'alertBorderPane',
      renderer: alertBorderRenderer,
      interactive: false,
      color: '#070B12',
      weight: 4.6,
      opacity: 0.88,
      lineCap: 'round',
      lineJoin: 'round',
      smoothFactor: 0.25,
    });
    const missilePerimCore = L.polyline([], {
      pane: 'alertBorderPane',
      renderer: alertBorderRenderer,
      interactive: false,
      color: '#FF3B3B',
      weight: 2.4,
      opacity: 1,
      lineCap: 'round',
      lineJoin: 'round',
      smoothFactor: 0.25,
    });
    const alertBorderGroup = L.layerGroup([
      droneInnerCasing,
      droneInnerCore,
      missileInnerCasing,
      missileInnerCore,
      dronePerimCasing,
      dronePerimCore,
      missilePerimCasing,
      missilePerimCore,
    ]);
    alertBorderGroupRef.current = alertBorderGroup;

    updateAlertBordersRef.current = (threats: Map<string, ThreatLevel>) => {
      if (threats.size === 0) {
        droneInnerCasing.setLatLngs([]);
        droneInnerCore.setLatLngs([]);
        missileInnerCasing.setLatLngs([]);
        missileInnerCore.setLatLngs([]);
        dronePerimCasing.setLatLngs([]);
        dronePerimCore.setLatLngs([]);
        missilePerimCasing.setLatLngs([]);
        missilePerimCore.setLatLngs([]);
        return;
      }
      if (!alertBoundaryArcsRef.current) {
        alertBoundaryArcsRef.current = getAlertBoundaryArcs();
      }
      const arcs = alertBoundaryArcsRef.current;
      const dInner: Array<Array<[number, number]>> = [];
      const mInner: Array<Array<[number, number]>> = [];
      const dPerim: Array<Array<[number, number]>> = [];
      const mPerim: Array<Array<[number, number]>> = [];

      for (let i = 0; i < arcs.length; i++) {
        const arc = arcs[i];
        const lA = threats.get(arc.idA) ?? 'none';
        const lB = arc.idB ? (threats.get(arc.idB) ?? 'none') : 'none';
        if (lA === 'none' && lB === 'none') continue;

        if ((lA === 'missile') !== (lB === 'missile')) {
          for (let k = 0; k < arc.lines.length; k++) mPerim.push(arc.lines[k]);
        } else if (lA === 'missile' && lB === 'missile') {
          for (let k = 0; k < arc.lines.length; k++) mInner.push(arc.lines[k]);
        } else if ((lA === 'drone') !== (lB === 'drone')) {
          for (let k = 0; k < arc.lines.length; k++) dPerim.push(arc.lines[k]);
        } else if (lA === 'drone' && lB === 'drone') {
          for (let k = 0; k < arc.lines.length; k++) dInner.push(arc.lines[k]);
        }
      }

      droneInnerCasing.setLatLngs(dInner);
      droneInnerCore.setLatLngs(dInner);
      missileInnerCasing.setLatLngs(mInner);
      missileInnerCore.setLatLngs(mInner);
      dronePerimCasing.setLatLngs(dPerim);
      dronePerimCore.setLatLngs(dPerim);
      missilePerimCasing.setLatLngs(mPerim);
      missilePerimCore.setLatLngs(mPerim);
    };

    const blackoutPolyMap = new Map<string, L.Path>();
    const blackoutLayer = L.geoJSON(ukraineOblastsGeoJson, {
      pane: 'blackoutPane',
      renderer: blackoutRenderer,
      interactive: false,
      style: (feature) => {
        const rawName = String((feature?.properties as { name?: string } | undefined)?.name ?? '');
        const oblName = normalizeUkraineOblastName(rawName);
        const isDark = powerGridStateRef.current.blackoutOblasts.has(oblName);
        return isDark
          ? {
              fill: true,
              fillColor: '#020612',
              fillOpacity: 0.64,
              stroke: true,
              color: '#475569',
              weight: 1.35,
              dashArray: '4 4',
              opacity: 0.75,
            }
          : { fill: false, stroke: false };
      },
      onEachFeature: (feature, layer) => {
        const rawName = String((feature?.properties as { name?: string } | undefined)?.name ?? '');
        const oblName = normalizeUkraineOblastName(rawName);
        if (oblName && 'setStyle' in layer) {
          blackoutPolyMap.set(oblName, layer as L.Path);
        }
      },
    } as L.GeoJSONOptions).addTo(map);
    blackoutLayerRef.current = blackoutLayer;
    blackoutOblastPolyMapRef.current = blackoutPolyMap;

    if (showFrontline && gameModeRef.current !== 'frontline') {
      occupiedLayer.addTo(map);
    }

    if (showRaions) {
      raionsLayer.addTo(map);
      russiaRegionsLayer.addTo(map);
      alertBorderGroup.addTo(map);
    }

    // Crisp multi-tier 10m national border outlines (theater neighbors, Russia, Ukraine & UA-RU frontier)
    L.geoJSON(theaterNeighborGeoJson, {
      pane: 'borderPane',
      renderer: borderRenderer,
      style: {
        color: '#020617',
        weight: 2.3,
        opacity: 0.5,
        fill: false,
        lineCap: 'round',
        lineJoin: 'round',
        smoothFactor: 0.55,
      } as L.PolylineOptions,
      interactive: false,
    } as L.GeoJSONOptions).addTo(map);
    L.geoJSON(theaterNeighborGeoJson, {
      pane: 'borderPane',
      renderer: borderRenderer,
      style: {
        color: '#94A3B8',
        weight: 1.0,
        opacity: 0.45,
        fill: false,
        lineCap: 'round',
        lineJoin: 'round',
        smoothFactor: 0.55,
      } as L.PolylineOptions,
      interactive: false,
    } as L.GeoJSONOptions).addTo(map);

    L.geoJSON(russiaGeoJson, {
      pane: 'borderPane',
      renderer: borderRenderer,
      style: {
        color: '#020617',
        weight: 3.6,
        opacity: 0.78,
        fill: false,
        lineCap: 'round',
        lineJoin: 'round',
        smoothFactor: 0.4,
      } as L.PolylineOptions,
      interactive: false,
    } as L.GeoJSONOptions).addTo(map);
    L.geoJSON(russiaGeoJson, {
      pane: 'borderPane',
      renderer: borderRenderer,
      style: {
        color: '#CBD5E1',
        weight: 1.45,
        opacity: 0.84,
        fill: false,
        lineCap: 'round',
        lineJoin: 'round',
        smoothFactor: 0.4,
      } as L.PolylineOptions,
      interactive: false,
    } as L.GeoJSONOptions).addTo(map);

    L.geoJSON(ukraineGeoJson, {
      pane: 'borderPane',
      renderer: borderRenderer,
      style: {
        color: '#020617',
        weight: 4.5,
        opacity: 0.88,
        fill: false,
        lineCap: 'round',
        lineJoin: 'round',
        smoothFactor: 0.2,
      } as L.PolylineOptions,
      interactive: false,
    } as L.GeoJSONOptions).addTo(map);
    L.geoJSON(ukraineGeoJson, {
      pane: 'borderPane',
      renderer: borderRenderer,
      style: {
        color: '#F8FAFC',
        weight: 1.95,
        opacity: 0.96,
        fill: false,
        lineCap: 'round',
        lineJoin: 'round',
        smoothFactor: 0.2,
      } as L.PolylineOptions,
      interactive: false,
    } as L.GeoJSONOptions).addTo(map);

    L.geoJSON(uaRuBorderGeoJson, {
      pane: 'borderPane',
      renderer: borderRenderer,
      interactive: false,
      style: {
        color: '#020617',
        weight: 5.2,
        opacity: 0.92,
        lineCap: 'round',
        lineJoin: 'round',
        smoothFactor: 0.2,
      } as L.PolylineOptions,
    } as L.GeoJSONOptions).addTo(map);
    L.geoJSON(uaRuBorderGeoJson, {
      pane: 'borderPane',
      renderer: borderRenderer,
      interactive: false,
      style: {
        color: '#FFFFFF',
        weight: 2.2,
        opacity: 1,
        lineCap: 'round',
        lineJoin: 'round',
        smoothFactor: 0.2,
      } as L.PolylineOptions,
    } as L.GeoJSONOptions).addTo(map);

    const findHitLauncher = (pt: L.Point): PlacedLauncher | null => {
      const nowPerf = performance.now();
      let best: PlacedLauncher | null = null;
      const gHitScale =
        buildingScaleRef.current * computeGroundObjectZoomScale(map.getZoom());
      let bestDist =
        (isMobileRef.current ? 36 : 26) * Math.max(0.45, Math.min(1.5, gHitScale));
      for (const l of launchersRef.current) {
        const vis = getAiVisibility(l, l.lat, l.lng, nowPerf);
        if (vis.mode === 'hidden') continue;
        const lp = map.latLngToContainerPoint([vis.lat, vis.lng]);
        const d = Math.hypot(lp.x - pt.x, lp.y - pt.y);
        if (d < bestDist) {
          bestDist = d;
          best = l;
        }
      }
      return best;
    };

    const getPvoLiveCoords = (p: PlacedAirDefense): { lat: number; lng: number } => {
      const m = mobilePvoStateRef.current[p.id];
      const liveLat = m ? m.lat : p.lat;
      const liveLng = m ? m.lng : p.lng;
      const vis = getAiVisibility(p, liveLat, liveLng, performance.now());
      return { lat: vis.lat, lng: vis.lng };
    };

    const getEntityVisibleCoords = (obj: {
      id: string;
      lat: number;
      lng: number;
      isAi?: boolean;
      isRevealed?: boolean;
      lastSeenLat?: number;
      lastSeenLng?: number;
      lastSeenAtSimMin?: number;
    }): { lat: number; lng: number } => {
      const vis = getAiVisibility(obj, obj.lat, obj.lng, performance.now());
      return { lat: vis.lat, lng: vis.lng };
    };

    const findHitPvo = (
      pt: L.Point,
      excludeRadars = false,
      aliveOnly = false,
    ): PlacedAirDefense | null => {
      const nowPerf = performance.now();
      let best: PlacedAirDefense | null = null;
      const gHitScale =
        buildingScaleRef.current * computeGroundObjectZoomScale(map.getZoom());
      let bestDist =
        (isMobileRef.current ? 34 : 24) * Math.max(0.45, Math.min(1.5, gHitScale));
      for (const p of airDefensesRef.current) {
        if (p.decoyPopped) continue;
        if (aliveOnly && p.hp <= 0) continue;
        if (excludeRadars && AIR_DEFENSE_BY_ID[p.airDefenseId].isRadar) continue;
        const m = mobilePvoStateRef.current[p.id];
        const liveLat = m ? m.lat : p.lat;
        const liveLng = m ? m.lng : p.lng;
        const vis = getAiVisibility(p, liveLat, liveLng, nowPerf);
        if (vis.mode === 'hidden') continue;
        const pp = map.latLngToContainerPoint([vis.lat, vis.lng]);
        const d = Math.hypot(pp.x - pt.x, pp.y - pt.y);
        if (d < bestDist) {
          bestDist = d;
          best = p;
        }
      }
      return best;
    };

    const findHitAirfield = (pt: L.Point): PlacedAirfield | null => {
      const nowPerf = performance.now();
      let best: PlacedAirfield | null = null;
      const zNowHit = map.getZoom();
      const gHitScale = buildingScaleRef.current * computeGroundObjectZoomScale(zNowHit);
      let bestDist =
        (isMobileRef.current ? 42 : 32) * Math.max(0.45, Math.min(1.5, gHitScale));
      const rwHalf = getAirfieldRunwayHalfLengthPx(zNowHit, buildingScaleRef.current);
      const cosA = Math.cos(AIRFIELD_RUNWAY_TILT_RAD);
      const sinA = Math.sin(AIRFIELD_RUNWAY_TILT_RAD);
      const pad = (isMobileRef.current ? 16 : 10) * Math.max(0.45, Math.min(1.3, gHitScale));
      for (const a of airfieldsRef.current) {
        const vis = getAiVisibility(a, a.lat, a.lng, nowPerf);
        if (vis.mode === 'hidden') continue;
        const ap = map.latLngToContainerPoint([vis.lat, vis.lng]);
        const dx = pt.x - ap.x;
        const dy = pt.y - ap.y;
        const lx = dx * cosA + dy * sinA;
        const ly = -dx * sinA + dy * cosA;
        const inRunwayBox =
          Math.abs(lx) <= rwHalf + pad && Math.abs(ly) <= rwHalf * 0.44 + pad;
        const d = Math.hypot(dx, dy);
        if (inRunwayBox || d < bestDist) {
          if (d < bestDist || !best) {
            bestDist = Math.min(bestDist, d);
            best = a;
          }
        }
      }
      return best;
    };

    const findHitBuilding = (pt: L.Point, aliveOnly = false): PlacedBuilding | null => {
      const nowPerf = performance.now();
      let best: PlacedBuilding | null = null;
      const gHitScale =
        buildingScaleRef.current * computeGroundObjectZoomScale(map.getZoom());
      let bestDist =
        (isMobileRef.current ? 34 : 24) * Math.max(0.45, Math.min(1.6, gHitScale));
      for (const b of buildingsRef.current) {
        if (aliveOnly && b.hp <= 0) continue;
        const vis = getAiVisibility(b, b.lat, b.lng, nowPerf);
        if (vis.mode === 'hidden') continue;
        const bp = map.latLngToContainerPoint([vis.lat, vis.lng]);
        const d = Math.hypot(bp.x - pt.x, bp.y - pt.y);
        if (d < bestDist) {
          bestDist = d;
          best = b;
        }
      }
      return best;
    };

    const isFlightDetectedNow = (flt: ActiveFlight): boolean => {
      const altMode = getFlightAltitudeMode(flt);
      if (altMode === 'ultra-low') return false;
      if (altMode === 'normal') return true;
      const fltFaction = resolveFlightFaction(flt);
      return airDefensesRef.current.some((r) => {
        const rSpec = AIR_DEFENSE_BY_ID[r.airDefenseId];
        if (!rSpec.isRadar || r.hp <= 0) return false;
        if (gameModeRef.current === 'ai') {
          if (Boolean(r.isAi) === Boolean(flt.isAiStrike)) return false;
        } else {
          if ((rSpec.faction ?? 'UA') === fltFaction) return false;
        }
        return haversineDistanceKm(r.lat, r.lng, flt.lat, flt.lng) <= rSpec.rangeKm;
      });
    };

    const isFlightVisibleToUser = (flt: ActiveFlight): boolean => {
      if (isFlightDetectedNow(flt)) return true;
      return !flt.isAiStrike || gameModeRef.current === 'sandbox';
    };

    const findHitFlight = (pt: L.Point): ActiveFlight | null => {
      let best: ActiveFlight | null = null;
      let bestDist = isMobileRef.current ? 36 : 24;
      for (const flt of flightsRef.current) {
        if (flt.isReturnToBase || !isFlightVisibleToUser(flt)) continue;
        const fp = map.latLngToContainerPoint([flt.lat, flt.lng]);
        const d = Math.hypot(fp.x - pt.x, fp.y - pt.y);
        if (d < bestDist) {
          bestDist = d;
          best = flt;
        }
      }
      return best;
    };

    // Right-mouse-button marquee box multi-select for launchers + RMB click toggle / delete non-launchers (In Frontline mode: LMB draws offensive contour or pans when Карта mode is active, RMB drags map)
    const onMouseDown = (e: MouseEvent) => {
      if (gameModeRef.current === 'frontline') {
        const box = container.getBoundingClientRect();
        const pt = L.point(e.clientX - box.left, e.clientY - box.top);
        const ll = map.containerPointToLatLng(pt);

        if (e.button === 0) {
          // If "Карта" (pan) is active, let LMB pan the map natively via Leaflet
          if (frontlineMobileToolRef.current === 'pan') {
            container.style.cursor = 'grabbing';
            return;
          }

          const flState = frontlineStateRef.current;
          const validStart = flState
            ? isStrokeStartNearFactionBorder(flState, frontlineFactionRef.current, [ll.lng, ll.lat])
            : true;
          frontlineStrokeRef.current = {
            active: true,
            pointerId: 'mouse',
            rawCoords: [[ll.lng, ll.lat]],
            cursorCoord: [ll.lng, ll.lat],
            lastScreenX: pt.x,
            lastScreenY: pt.y,
            validStart,
          };
          container.style.cursor = 'crosshair';
        } else if (e.button === 2) {
          frontlineRmbPanRef.current = {
            active: true,
            lastX: e.clientX,
            lastY: e.clientY,
            moved: false,
          };
          container.style.cursor = 'grabbing';
        }
        return;
      }

      if (e.button !== 2) return;
      const box = container.getBoundingClientRect();
      const sx = e.clientX - box.left;
      const sy = e.clientY - box.top;
      rightDragRef.current = {
        active: true,
        startClientX: e.clientX,
        startClientY: e.clientY,
        startX: sx,
        startY: sy,
        curX: sx,
        curY: sy,
        moved: false,
        suppressNextContextMenu: false,
      };
    };

    const onWindowMouseMove = (e: MouseEvent) => {
      if (gameModeRef.current === 'frontline') {
        const pan = frontlineRmbPanRef.current;
        if (pan.active) {
          const dx = pan.lastX - e.clientX;
          const dy = pan.lastY - e.clientY;
          if (Math.abs(dx) > 0.5 || Math.abs(dy) > 0.5) {
            pan.moved = true;
            isPanningRef.current = true;
            map.panBy([dx, dy], { animate: false });
            pan.lastX = e.clientX;
            pan.lastY = e.clientY;
            container.style.cursor = 'grabbing';
          }
          return;
        }
        const stroke = frontlineStrokeRef.current;
        if (stroke.active && stroke.pointerId === 'mouse') {
          const box = container.getBoundingClientRect();
          const pt = L.point(e.clientX - box.left, e.clientY - box.top);
          const ll = map.containerPointToLatLng(pt);
          stroke.cursorCoord = [ll.lng, ll.lat];
          if (Math.hypot(pt.x - stroke.lastScreenX, pt.y - stroke.lastScreenY) >= 4.5) {
            stroke.rawCoords.push([ll.lng, ll.lat]);
            stroke.lastScreenX = pt.x;
            stroke.lastScreenY = pt.y;
            if (!stroke.validStart && frontlineStateRef.current) {
              if (
                isStrokeStartNearFactionBorder(
                  frontlineStateRef.current,
                  frontlineFactionRef.current,
                  [ll.lng, ll.lat],
                )
              ) {
                stroke.validStart = true;
              }
            }
          }
          container.style.cursor = 'crosshair';
        }
        return;
      }

      const drag = rightDragRef.current;
      if (!drag.active) return;

      const box = container.getBoundingClientRect();
      drag.curX = e.clientX - box.left;
      drag.curY = e.clientY - box.top;

      const totalDist = Math.hypot(e.clientX - drag.startClientX, e.clientY - drag.startClientY);
      if (totalDist > 5) {
        drag.moved = true;
        drag.suppressNextContextMenu = true;
        container.style.cursor = 'crosshair';
      }
    };

    const commitDrawnFrontlineStroke = (raw: Position[]) => {
      const flState = frontlineStateRef.current;
      if (!flState || raw.length < 2) return;
      const prevSnapshot = cloneFrontlineStateSnapshot(flState);
      const res = commitOffensiveStroke(flState, frontlineFactionRef.current, raw);
      if (res.ok) {
        const applyState = (targetState: FrontlineState) => {
          const nextClone = cloneFrontlineStateSnapshot(targetState);
          frontlineStateRef.current = nextClone;
          callbacksRef.current.onFrontlineStatsChange?.(computeFrontlineStats(nextClone));
        };
        if (callbacksRef.current.onFrontlineCapture) {
          callbacksRef.current.onFrontlineCapture(
            prevSnapshot,
            res.state,
            applyState,
            frontlineFactionRef.current,
          );
        } else {
          applyState(res.state);
        }
        soundFx.playSelectLauncher();
      } else if (res.reason) {
        soundFx.playBlocked();
        callbacksRef.current.onWarning(res.reason);
      }
    };

    const onWindowMouseUp = (e: MouseEvent) => {
      if (gameModeRef.current === 'frontline') {
        if (e.button === 2 && frontlineRmbPanRef.current.active) {
          frontlineRmbPanRef.current.active = false;
          isPanningRef.current = false;
          container.style.cursor =
            frontlineMobileToolRef.current === 'pan' ? 'grab' : 'crosshair';
          return;
        }
        if (
          e.button === 0 &&
          frontlineStrokeRef.current.active &&
          frontlineStrokeRef.current.pointerId === 'mouse'
        ) {
          const box = container.getBoundingClientRect();
          const pt = L.point(e.clientX - box.left, e.clientY - box.top);
          const ll = map.containerPointToLatLng(pt);
          const raw = [...frontlineStrokeRef.current.rawCoords, [ll.lng, ll.lat]];
          frontlineStrokeRef.current = {
            active: false,
            pointerId: 'mouse',
            rawCoords: [],
            cursorCoord: null,
            lastScreenX: 0,
            lastScreenY: 0,
            validStart: true,
          };
          commitDrawnFrontlineStroke(raw);
          return;
        }
      }

      if (e.button !== 2) return;
      const drag = rightDragRef.current;
      if (!drag.active) return;
      const wasMoved = drag.moved;
      const box = container.getBoundingClientRect();
      const endX = e.clientX - box.left;
      const endY = e.clientY - box.top;
      drag.active = false;
      drag.moved = false;
      container.style.cursor = '';

      if (wasMoved) {
        const minX = Math.min(drag.startX, endX);
        const maxX = Math.max(drag.startX, endX);
        const minY = Math.min(drag.startY, endY);
        const maxY = Math.max(drag.startY, endY);
        const boxedIds: string[] = [];
        for (const l of launchersRef.current) {
          if (l.isAi) continue;
          const lp = map.latLngToContainerPoint([l.lat, l.lng]);
          if (lp.x >= minX && lp.x <= maxX && lp.y >= minY && lp.y <= maxY) {
            boxedIds.push(l.id);
          }
        }
        const nextIds = e.shiftKey
          ? Array.from(new Set([...selectedIdsRef.current, ...boxedIds]))
          : boxedIds;
        if (callbacksRef.current.onSelectLaunchers) {
          callbacksRef.current.onSelectLaunchers(nextIds);
        } else {
          callbacksRef.current.onSelectLauncher(nextIds[0] ?? null);
        }
        if (nextIds.length > 0) {
          soundFx.playSelectLauncher();
        }
        return;
      }

      const pt = L.point(endX, endY);
      const candidates: Array<{ dist: number; remove: () => void }> = [];

      const hitL = findHitLauncher(pt);
      if (hitL && !hitL.isAi) {
        const lp = map.latLngToContainerPoint([hitL.lat, hitL.lng]);
        candidates.push({
          dist: Math.hypot(lp.x - pt.x, lp.y - pt.y),
          remove: () => callbacksRef.current.onRemoveLauncher(hitL.id),
        });
      }
      const hitAf = findHitAirfield(pt);
      if (hitAf && !hitAf.isAi) {
        const ap = map.latLngToContainerPoint([hitAf.lat, hitAf.lng]);
        candidates.push({
          dist: Math.hypot(ap.x - pt.x, ap.y - pt.y),
          remove: () => callbacksRef.current.onRemoveAirfield(hitAf.id),
        });
      }
      const hitP = findHitPvo(pt);
      if (hitP && !(gameModeRef.current === 'ai' && hitP.isAi)) {
        const pPos = getPvoLiveCoords(hitP);
        const pp = map.latLngToContainerPoint([pPos.lat, pPos.lng]);
        candidates.push({
          dist: Math.hypot(pp.x - pt.x, pp.y - pt.y),
          remove: () => {
            delete mobilePvoStateRef.current[hitP.id];
            delete mgBurstRemainingRef.current[hitP.id];
            callbacksRef.current.onRemovePvo(hitP.id);
          },
        });
      }
      const hitB = gameModeRef.current !== 'ai' ? findHitBuilding(pt) : null;
      if (hitB) {
        const bp = map.latLngToContainerPoint([hitB.lat, hitB.lng]);
        candidates.push({
          dist: Math.hypot(bp.x - pt.x, bp.y - pt.y),
          remove: () => callbacksRef.current.onRemoveBuilding(hitB.id),
        });
      }

      if (candidates.length > 0) {
        candidates.sort((a, b) => a.dist - b.dist);
        candidates[0].remove();
        soundFx.playSelectLauncher();
        return;
      }

      if (pendingRef.current) {
        callbacksRef.current.onCancelPending();
      } else if (selectedFlightRef.current) {
        followCamFlightIdRef.current = null;
        callbacksRef.current.onFollowCamChange(false);
        callbacksRef.current.onSelectFlight(null);
      } else if (airfieldLaunchPointRef.current) {
        callbacksRef.current.onSetAirfieldLaunchPoint(null);
      } else if (su57DropPointRef.current) {
        callbacksRef.current.onSetSu57DropPoint(null);
      } else if (selectedAirfieldRef.current) {
        callbacksRef.current.onSelectAirfield(null);
      } else if (selectedRef.current || selectedIdsRef.current.length > 0) {
        if (callbacksRef.current.onSelectLaunchers) {
          callbacksRef.current.onSelectLaunchers([]);
        } else {
          callbacksRef.current.onSelectLauncher(null);
        }
      }
    };

    const onContextMenu = (e: MouseEvent) => {
      e.preventDefault();
      if (rightDragRef.current.suppressNextContextMenu) {
        rightDragRef.current.suppressNextContextMenu = false;
      }
    };

    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const box = container.getBoundingClientRect();
      const pt = L.point(e.clientX - box.left, e.clientY - box.top);
      const baseZoom = zoomAnimRef.current.active ? zoomAnimRef.current.targetZoom : map.getZoom();
      const normY =
        e.deltaMode === 1
          ? e.deltaY * 16
          : e.deltaMode === 2
            ? e.deltaY * box.height
            : e.deltaY;
      const sensitivity = e.ctrlKey ? 0.0085 : 0.0024;
      const nextTarget = Math.max(3, Math.min(18, baseZoom - normY * sensitivity));
      if (followCamFlightIdRef.current) {
        zoomAnimRef.current = {
          active: true,
          targetZoom: nextTarget,
          anchorPoint: L.point(container.clientWidth / 2, container.clientHeight / 2),
        };
        return;
      }
      zoomAnimRef.current = {
        active: true,
        targetZoom: nextTarget,
        anchorPoint: pt,
      };
    };

    const onDragStart = () => {
      if (touchPinchRef.current.active || performance.now() < touchPinchRef.current.cooldownUntil) {
        return;
      }
      zoomAnimRef.current.active = false;
      if (followCamFlightIdRef.current) {
        followCamFlightIdRef.current = null;
        callbacksRef.current.onFollowCamChange(false);
      }
    };

    const getTouchDist = (t0: Touch, t1: Touch) =>
      Math.hypot(t1.clientX - t0.clientX, t1.clientY - t0.clientY);

    const onTouchStartCapture = (e: TouchEvent) => {
      if (e.touches.length >= 2) {
        nativeTouchPinching = true;
      }
      if (gameModeRef.current === 'frontline') {
        if (e.touches.length === 1) {
          const t0 = e.touches[0];
          const box = container.getBoundingClientRect();
          const pt = L.point(t0.clientX - box.left, t0.clientY - box.top);
          const ll = map.containerPointToLatLng(pt);

          if (frontlineMobileToolRef.current === 'draw') {
            const flState = frontlineStateRef.current;
            const validStart = flState
              ? isStrokeStartNearFactionBorder(flState, frontlineFactionRef.current, [ll.lng, ll.lat])
              : true;
            frontlineStrokeRef.current = {
              active: true,
              pointerId: 'touch',
              rawCoords: [[ll.lng, ll.lat]],
              cursorCoord: [ll.lng, ll.lat],
              lastScreenX: pt.x,
              lastScreenY: pt.y,
              validStart,
            };
            frontlineTwoFingerMidRef.current.active = false;
            e.preventDefault();
            e.stopPropagation();
            return;
          }
        }
        if (e.touches.length >= 2) {
          frontlineStrokeRef.current.active = false;
          frontlineTwoFingerMidRef.current = {
            active: true,
            x: (e.touches[0].clientX + e.touches[1].clientX) * 0.5,
            y: (e.touches[0].clientY + e.touches[1].clientY) * 0.5,
          };
        }
        return;
      }

      if (!followCamFlightIdRef.current) return;
      if (map.touchZoom.enabled()) map.touchZoom.disable();
      if (isMobileRef.current && map.dragging.enabled()) map.dragging.disable();
      if (e.touches.length >= 2) {
        const dist = Math.max(8, getTouchDist(e.touches[0], e.touches[1]));
        const baseZoom = zoomAnimRef.current.active
          ? zoomAnimRef.current.targetZoom
          : map.getZoom();
        touchPinchRef.current = {
          active: true,
          startDist: dist,
          startZoom: baseZoom,
          cooldownUntil: performance.now() + 260,
        };
        zoomAnimRef.current.active = false;
        e.preventDefault();
        e.stopPropagation();
      }
    };

    const onTouchMoveCapture = (e: TouchEvent) => {
      if (e.touches.length >= 2) {
        nativeTouchPinching = true;
      }
      if (gameModeRef.current === 'frontline') {
        if (
          e.touches.length === 1 &&
          frontlineMobileToolRef.current === 'draw' &&
          frontlineStrokeRef.current.active &&
          frontlineStrokeRef.current.pointerId === 'touch'
        ) {
          const t0 = e.touches[0];
          const box = container.getBoundingClientRect();
          const pt = L.point(t0.clientX - box.left, t0.clientY - box.top);
          const stroke = frontlineStrokeRef.current;
          const ll = map.containerPointToLatLng(pt);
          stroke.cursorCoord = [ll.lng, ll.lat];
          if (Math.hypot(pt.x - stroke.lastScreenX, pt.y - stroke.lastScreenY) >= 4.5) {
            stroke.rawCoords.push([ll.lng, ll.lat]);
            stroke.lastScreenX = pt.x;
            stroke.lastScreenY = pt.y;
            if (!stroke.validStart && frontlineStateRef.current) {
              if (
                isStrokeStartNearFactionBorder(
                  frontlineStateRef.current,
                  frontlineFactionRef.current,
                  [ll.lng, ll.lat],
                )
              ) {
                stroke.validStart = true;
              }
            }
          }
          e.preventDefault();
          e.stopPropagation();
          return;
        }
        if (e.touches.length === 2 && frontlineTwoFingerMidRef.current.active) {
          const mx = (e.touches[0].clientX + e.touches[1].clientX) * 0.5;
          const my = (e.touches[0].clientY + e.touches[1].clientY) * 0.5;
          const dx = frontlineTwoFingerMidRef.current.x - mx;
          const dy = frontlineTwoFingerMidRef.current.y - my;
          if (Math.hypot(dx, dy) > 1) {
            map.panBy([dx, dy], { animate: false });
            frontlineTwoFingerMidRef.current.x = mx;
            frontlineTwoFingerMidRef.current.y = my;
          }
        }
        return;
      }

      if (!followCamFlightIdRef.current) {
        if (touchPinchRef.current.active) {
          touchPinchRef.current.active = false;
        }
        return;
      }
      if (e.touches.length >= 2) {
        const dist = Math.max(8, getTouchDist(e.touches[0], e.touches[1]));
        if (!touchPinchRef.current.active) {
          touchPinchRef.current = {
            active: true,
            startDist: dist,
            startZoom: zoomAnimRef.current.active
              ? zoomAnimRef.current.targetZoom
              : map.getZoom(),
            cooldownUntil: performance.now() + 260,
          };
        }
        const ratio = dist / Math.max(8, touchPinchRef.current.startDist);
        const nextZoom = Math.max(
          3,
          Math.min(18, touchPinchRef.current.startZoom + Math.log2(ratio)),
        );
        zoomAnimRef.current = {
          active: true,
          targetZoom: nextZoom,
          anchorPoint: L.point(container.clientWidth / 2, container.clientHeight / 2),
        };
        touchPinchRef.current.cooldownUntil = performance.now() + 260;
        e.preventDefault();
        e.stopPropagation();
      } else if (touchPinchRef.current.active) {
        e.preventDefault();
        e.stopPropagation();
      }
    };

    const onTouchEndCapture = (e: TouchEvent) => {
      if (e.touches.length < 2) {
        nativeTouchPinching = false;
        frontlineTwoFingerMidRef.current.active = false;
      }
      if (
        gameModeRef.current === 'frontline' &&
        frontlineStrokeRef.current.active &&
        frontlineStrokeRef.current.pointerId === 'touch' &&
        e.touches.length === 0
      ) {
        const raw = frontlineStrokeRef.current.cursorCoord
          ? [...frontlineStrokeRef.current.rawCoords, frontlineStrokeRef.current.cursorCoord]
          : [...frontlineStrokeRef.current.rawCoords];
        frontlineStrokeRef.current = {
          active: false,
          pointerId: 'touch',
          rawCoords: [],
          cursorCoord: null,
          lastScreenX: 0,
          lastScreenY: 0,
          validStart: true,
        };
        commitDrawnFrontlineStroke(raw);
        e.preventDefault();
        e.stopPropagation();
        return;
      }
      if (touchPinchRef.current.active && e.touches.length < 2) {
        touchPinchRef.current.active = false;
        touchPinchRef.current.cooldownUntil = performance.now() + 260;
        if (followCamFlightIdRef.current) {
          e.preventDefault();
          e.stopPropagation();
        }
      }
    };

    const onMoveStart = () => {
      isPanningRef.current = true;
    };
    const onMoveEnd = () => {
      isPanningRef.current = false;
    };
    const onDragEnd = () => {
      isPanningRef.current = false;
    };

    map.on('dragstart', onDragStart);
    map.on('movestart', onMoveStart);
    map.on('moveend', onMoveEnd);
    map.on('dragend', onDragEnd);
    container.addEventListener('wheel', onWheel, { passive: false });
    container.addEventListener('mousedown', onMouseDown);
    container.addEventListener('contextmenu', onContextMenu);
    container.addEventListener('touchstart', onTouchStartCapture, { passive: false, capture: true });
    container.addEventListener('touchmove', onTouchMoveCapture, { passive: false, capture: true });
    container.addEventListener('touchend', onTouchEndCapture, { passive: false, capture: true });
    container.addEventListener('touchcancel', onTouchEndCapture, { passive: false, capture: true });
    window.addEventListener('mousemove', onWindowMouseMove);
    window.addEventListener('mouseup', onWindowMouseUp);

    map.on('mousemove', (ev: L.LeafletMouseEvent) => {
      const pt = map.latLngToContainerPoint(ev.latlng);
      cursorRef.current = {
        x: pt.x,
        y: pt.y,
        lat: ev.latlng.lat,
        lng: ev.latlng.lng,
        inside: true,
      };
      if (gameModeRef.current === 'frontline') {
        container.style.cursor = frontlineRmbPanRef.current.active
          ? 'grabbing'
          : frontlineMobileToolRef.current === 'pan'
            ? 'grab'
            : 'crosshair';
        const hoveredMeta = getRaionAt(ev.latlng.lat, ev.latlng.lng);
        if (hoveredMeta) {
          setHoveredRaion((prev) =>
            prev && prev.meta.id === hoveredMeta.id && prev.threat === 'none' && !prev.blackout
              ? prev
              : { meta: hoveredMeta, threat: 'none', zoneStatus: null, blackout: false },
          );
        } else {
          setHoveredRaion((prev) => (prev === null ? prev : null));
        }
        return;
      }
      if (isPanningRef.current || rightDragRef.current.active) {
        return;
      }
      const hitL = findHitLauncher(pt);
      const hitAf = findHitAirfield(pt);
      const hitP = findHitPvo(pt);
      const hitB = findHitBuilding(pt);
      const hitF = findHitFlight(pt);
      hoveredLauncherIdRef.current = hitL ? hitL.id : null;
      hoveredAirfieldIdRef.current = hitAf ? hitAf.id : null;
      hoveredPvoIdRef.current = hitP ? hitP.id : null;
      hoveredBuildingIdRef.current = hitB ? hitB.id : null;
      hoveredFlightIdRef.current = hitF ? hitF.id : null;

      const hoveredMeta = getRaionAt(ev.latlng.lat, ev.latlng.lng);
      if (hoveredMeta) {
        const zoneStatus = getFrontlineZoneAt(ev.latlng.lat, ev.latlng.lng);
        const threat = activeThreatsRef.current.get(hoveredMeta.id) ?? 'none';
        const isBlackout = powerGridStateRef.current.blackoutOblasts.has(
          normalizeUkraineOblastName(hoveredMeta.oblast),
        );
        setHoveredRaion((prev) =>
          prev &&
          prev.meta.id === hoveredMeta.id &&
          prev.threat === threat &&
          prev.zoneStatus === zoneStatus &&
          Boolean(prev.blackout) === isBlackout
            ? prev
            : { meta: hoveredMeta, threat, zoneStatus, blackout: isBlackout },
        );
      } else {
        setHoveredRaion((prev) => (prev === null ? prev : null));
      }

      const selectedFlightIsReadOnlyAi = selectedFlightRef.current
        ? (() => {
            const sf = flightsRef.current.find((f) => f.id === selectedFlightRef.current);
            return Boolean(sf && isReadOnlyAiTarget(sf, gameModeRef.current));
          })()
        : false;

      if (rightDragRef.current.active) {
        container.style.cursor = 'crosshair';
      } else if (pendingRef.current || plottingRef.current || plottingFlightRef.current) {
        container.style.cursor = 'crosshair';
      } else if (
        (hitL && !hitL.isAi) ||
        (hitAf && !hitAf.isAi) ||
        (hitP && !hitP.isAi && hitP.hp > 0 && !hitP.decoyPopped) ||
        hitF
      ) {
        container.style.cursor = 'pointer';
      } else if (
        selectedRef.current ||
        selectedIdsRef.current.length > 0 ||
        selectedAirfieldRef.current ||
        (selectedFlightRef.current && !selectedFlightIsReadOnlyAi)
      ) {
        container.style.cursor = 'crosshair';
      } else {
        container.style.cursor = '';
      }
    });

    map.on('mouseout', () => {
      cursorRef.current.inside = false;
      hoveredLauncherIdRef.current = null;
      hoveredAirfieldIdRef.current = null;
      hoveredPvoIdRef.current = null;
      hoveredBuildingIdRef.current = null;
      hoveredFlightIdRef.current = null;
      setHoveredRaion(null);
    });

    map.on('click', (ev: L.LeafletMouseEvent) => {
      if (gameModeRef.current === 'frontline') {
        return;
      }
      const pt = map.latLngToContainerPoint(ev.latlng);
      const { lat, lng } = ev.latlng;

      // 1. Place pending launcher, naval ship, airfield, ППО unit, or infrastructure building
      if (pendingRef.current) {
        if (pendingRef.current.kind === 'strike') {
          const spec = MUNITION_BY_ID[pendingRef.current.id];
          const placeCheck = isFactionPlacementAllowed(spec.faction, lat, lng);
          if (!placeCheck.allowed) {
            soundFx.playBlocked();
            callbacksRef.current.onWarning(
              placeCheck.reason ?? 'Недопустимая зона для размещения этой установки',
            );
            return;
          }
          soundFx.playPlaceLauncher();
          callbacksRef.current.onPlaceStrikeLauncher(pendingRef.current.id, lat, lng);
        } else if (pendingRef.current.kind === 'ship') {
          if (!isBlackOrAzovSeaPoint(lat, lng)) {
            soundFx.playBlocked();
            callbacksRef.current.onWarning(
              'Корабль ВМФ можно поставить только в открытом Чёрном или Азовском море',
            );
            return;
          }
          soundFx.playPlaceLauncher();
          callbacksRef.current.onPlaceNavalShip(lat, lng);
        } else if (pendingRef.current.kind === 'airfield') {
          const placeCheck = isFactionPlacementAllowed('RU', lat, lng);
          if (!placeCheck.allowed) {
            soundFx.playBlocked();
            callbacksRef.current.onWarning(
              placeCheck.reason ?? 'Аэродром ВКС РФ можно поставить только в РФ или на оккупированной территории',
            );
            return;
          }
          soundFx.playPlaceLauncher();
          callbacksRef.current.onPlaceAirfield(lat, lng, 'RU');
        } else if (pendingRef.current.kind === 'airfield-ua') {
          const placeCheck = isFactionPlacementAllowed('UA', lat, lng);
          if (!placeCheck.allowed) {
            soundFx.playBlocked();
            callbacksRef.current.onWarning(
              placeCheck.reason ?? 'Аэродром ВСУ можно поставить только на подконтрольной территории Украины',
            );
            return;
          }
          soundFx.playPlaceLauncher();
          callbacksRef.current.onPlaceAirfield(lat, lng, 'UA');
        } else if (pendingRef.current.kind === 'pvo') {
          const spec = AIR_DEFENSE_BY_ID[pendingRef.current.id];
          if (gameModeRef.current === 'ai' && spec.faction === 'RU') {
            soundFx.playBlocked();
            callbacksRef.current.onWarning('В режиме против ИИ российское ПВО доступно только ИИ');
            return;
          }
          const pvoCheck = isFactionPlacementAllowed(spec.faction ?? 'UA', lat, lng);
          if (!pvoCheck.allowed) {
            soundFx.playBlocked();
            callbacksRef.current.onWarning(
              pvoCheck.reason ??
                (spec.faction === 'RU'
                  ? 'Российское ПВО можно ставить только в РФ и на оккупированной территории'
                  : 'Украинское ПВО можно ставить только на подконтрольной территории Украины'),
            );
            return;
          }
          soundFx.playPlaceLauncher();
          callbacksRef.current.onPlaceAirDefense(pendingRef.current.id, lat, lng);
        } else {
          if (gameModeRef.current === 'ai') {
            const uaCheck = isFactionPlacementAllowed('UA', lat, lng);
            if (!uaCheck.allowed) {
              soundFx.playBlocked();
              callbacksRef.current.onWarning(
                uaCheck.reason ?? 'В режиме против ИИ размещение разрешено только на подконтрольной территории Украины',
              );
              return;
            }
          } else {
            const territory = getTerritoryAt(lat, lng);
            if (!territory) {
              soundFx.playBlocked();
              callbacksRef.current.onWarning(
                'Установку можно поставить только на территории Украины или России',
              );
              return;
            }
          }
          soundFx.playPlaceLauncher();
          callbacksRef.current.onPlaceBuilding(pendingRef.current.id, lat, lng);
        }
        return;
      }

      // 1.5. Mobile/tablet multi-select mode: tapping any player launcher toggles it in selection immediately
      if (isMobileMultiSelectRef.current && !pendingRef.current) {
        const hitMultiLauncher = findHitLauncher(pt);
        if (hitMultiLauncher && !hitMultiLauncher.isAi) {
          soundFx.playSelectLauncher();
          if (callbacksRef.current.onToggleSelectLauncher) {
            callbacksRef.current.onToggleSelectLauncher(hitMultiLauncher.id);
          } else {
            callbacksRef.current.onSelectLauncher(hitMultiLauncher.id);
          }
          return;
        }
      }

      // 2. If currently plotting custom waypoint route for selected launcher(s)
      if ((selectedRef.current || selectedIdsRef.current.length > 0) && plottingRef.current) {
        const launcher = getSelectedPlayerLaunchers()[0];
        if (!launcher) return;

        const hitB = findHitBuilding(pt, true);
        const hitP = !hitB ? findHitPvo(pt, true, true) : null;
        const hitBPos = hitB ? getEntityVisibleCoords(hitB) : null;
        const hitPPos = hitP ? getPvoLiveCoords(hitP) : null;
        const wpLat = hitBPos ? hitBPos.lat : hitPPos ? hitPPos.lat : lat;
        const wpLng = hitBPos ? hitBPos.lng : hitPPos ? hitPPos.lng : lng;

        const wps = waypointsRef.current;
        const prevPoint: RoutePoint =
          wps.length > 0 ? wps[wps.length - 1] : { lat: launcher.lat, lng: launcher.lng };

        const segDist = haversineDistanceKm(prevPoint.lat, prevPoint.lng, wpLat, wpLng);
        if (segDist < 6) {
          soundFx.playBlocked();
          callbacksRef.current.onWarning('Поставьте точку маршрута чуть дальше от предыдущей');
          return;
        }

        const leg = resolveLegRoute(prevPoint.lat, prevPoint.lng, wpLat, wpLng);
        if (!leg.allowed) {
          soundFx.playBlocked();
          callbacksRef.current.onWarning(
            'Маршрут разрешён только по территории Украины и России',
          );
          return;
        }

        const addedPts = leg.route.slice(1);
        const spec = MUNITION_BY_ID[launcher.munitionId];
        if (spec.maxRangeKm) {
          const candidateSmooth = buildSmoothRoute([
            { lat: launcher.lat, lng: launcher.lng },
            ...wps,
            ...addedPts,
          ]);
          const nextTotalKm = computeRouteLengthKm(candidateSmooth);
          if (nextTotalKm > spec.maxRangeKm) {
            soundFx.playBlocked();
            callbacksRef.current.onWarning(
              spec.profile === 'kab'
                ? `Дальность КАБ ограничена ${spec.maxRangeKm} км (получится ${Math.round(nextTotalKm)} км)`
                : `Дальность полёта ограничена ${spec.maxRangeKm} км (получится ${Math.round(nextTotalKm)} км)`,
            );
            return;
          }
        }

        soundFx.playSelectLauncher();
        for (const p of addedPts) {
          callbacksRef.current.onAddWaypoint(p.lat, p.lng);
        }
        return;
      }

      // 3. Handle selected airborne flight (switch target / add waypoint / 1-click mid-flight redirect)
      const activateFlightSelection = (targetFlt: ActiveFlight) => {
        callbacksRef.current.onSelectPvo?.(null);
        soundFx.playSelectLauncher();
        const readOnlyAi = isReadOnlyAiTarget(targetFlt, gameModeRef.current);
        const steerable = !readOnlyAi && isManuallySteerableFlight(targetFlt);
        if (steerable || readOnlyAi) {
          followCamFlightIdRef.current = targetFlt.id;
          callbacksRef.current.onFollowCamChange(true);
          zoomAnimRef.current.active = false;
          const minZoom = isShahedMunition(targetFlt.munitionId) ? 11.8 : 11.0;
          const focusZoom = Math.max(minZoom, map.getZoom());
          map.setView([targetFlt.lat, targetFlt.lng], focusZoom, { animate: false });
        } else {
          followCamFlightIdRef.current = null;
          callbacksRef.current.onFollowCamChange(false);
        }
        callbacksRef.current.onSelectFlight(buildSelectedFlightInfo(targetFlt, timeScaleRef.current, langPropRef.current));
      };

      const hitFlight = findHitFlight(pt);
      if (selectedFlightRef.current) {
        if (hitFlight && hitFlight.id !== selectedFlightRef.current) {
          activateFlightSelection(hitFlight);
          return;
        }

        const flt = flightsRef.current.find((f) => f.id === selectedFlightRef.current);
        if (!flt) {
          callbacksRef.current.onSelectFlight(null);
          return;
        }
        if (isReadOnlyAiTarget(flt, gameModeRef.current)) {
          return;
        }

        const hitB = findHitBuilding(pt, true);
        const hitP = !hitB ? findHitPvo(pt, true, true) : null;
        const hitEnemyL = !hitB && !hitP ? findHitLauncher(pt) : null;
        const hitAf = !hitB && !hitP && !hitEnemyL ? findHitAirfield(pt) : null;
        const hitPPos = hitP ? getPvoLiveCoords(hitP) : null;

        // If an airborne aircraft/interceptor is selected and user clicks a friendly airfield, fly there & land
        const isFriendlyAirfieldClick = Boolean(
          hitAf &&
            (flt.carrierAircraftId || flt.isInterceptorPatrol || flt.munitionId === 'su57-kab') &&
            Boolean(hitAf.isAi) === Boolean(flt.isAiStrike) &&
            (!flt.carrierAircraftId ||
              RUSSIAN_AIRCRAFT_BY_ID[flt.carrierAircraftId].faction === hitAf.faction),
        );
        if (hitAf && isFriendlyAirfieldClick && !plottingFlightRef.current) {
          const rtb = computeAirfieldRtbWaypoints(map, hitAf, flt.lat, flt.lng, flt.bearingDeg);
          const rPath = rtb.waypoints;
          const distToAf = Math.max(1, computeRouteLengthKm(rPath));
          flt.airfieldId = hitAf.id;
          if (flt.isFerryFlight) flt.ferryTargetAirfieldId = hitAf.id;
          flt.isReturnToBase = true;
          flt.isInterceptorPatrol = false;
          flt.chasingDroneFlightId = undefined;
          flt.kabReleaseDone = true;
          flt.hasRunwayLanding = rtb.hasRunwayLanding;
          flt.waypoints = rPath;
          flt.rawWaypoints = rPath;
          flt.segmentIndex = 0;
          flt.segmentProgress = 0;
          flt.coveredKm = 0;
          flt.totalDistanceKm = distToAf;
          flt.bearingDeg = computeBearingDeg(
            rPath[0].lat,
            rPath[0].lng,
            rPath[1].lat,
            rPath[1].lng,
          );
          flt.manualSteering = false;
          flt.trail.push({ lat: flt.lat, lng: flt.lng });
          if (flt.trail.length > 64) flt.trail.shift();

          forceAlertUpdateRef.current = true;
          soundFx.playSelectLauncher();
          callbacksRef.current.onSelectFlight(buildSelectedFlightInfo(flt, timeScaleRef.current, langPropRef.current));
          return;
        }

        const hitBPos = hitB ? getEntityVisibleCoords(hitB) : null;
        const hitEnemyLPos = hitEnemyL?.isAi ? getEntityVisibleCoords(hitEnemyL) : null;
        const hitAfPos = hitAf ? getEntityVisibleCoords(hitAf) : null;
        const targetLat = hitBPos
          ? hitBPos.lat
          : hitPPos
            ? hitPPos.lat
            : hitEnemyLPos
              ? hitEnemyLPos.lat
              : hitAfPos
                ? hitAfPos.lat
                : lat;
        const targetLng = hitBPos
          ? hitBPos.lng
          : hitPPos
            ? hitPPos.lng
            : hitEnemyLPos
              ? hitEnemyLPos.lng
              : hitAfPos
                ? hitAfPos.lng
                : lng;

        const flightKabMaxKm =
          !flt.carrierAircraftId && !flt.isInterceptorPatrol
            ? MUNITION_BY_ID[flt.munitionId].maxRangeKm
            : undefined;

        if (plottingFlightRef.current) {
          const wps = flightWaypointsRef.current;
          const prevPoint = wps.length > 0 ? wps[wps.length - 1] : { lat: flt.lat, lng: flt.lng };
          const segDist = haversineDistanceKm(prevPoint.lat, prevPoint.lng, targetLat, targetLng);
          if (segDist < 5) {
            soundFx.playBlocked();
            callbacksRef.current.onWarning('Поставьте точку маршрута чуть дальше');
            return;
          }
          const leg = resolveLegRoute(prevPoint.lat, prevPoint.lng, targetLat, targetLng);
          if (!leg.allowed) {
            soundFx.playBlocked();
            callbacksRef.current.onWarning(
              'Маршрут разрешён только по территории Украины и России',
            );
            return;
          }
          const addedPts = leg.route.slice(1);
          if (flightKabMaxKm) {
            const remRangeKm = Math.max(0, flightKabMaxKm - (flt.lifetimeFlownKm ?? flt.coveredKm));
            const nextTotalKm = computeRouteLengthKm([
              { lat: flt.lat, lng: flt.lng },
              ...wps,
              ...addedPts,
            ]);
            if (nextTotalKm > remRangeKm) {
              soundFx.playBlocked();
              callbacksRef.current.onWarning(
                `Дальность КАБ ограничена ${flightKabMaxKm} км (осталось ${Math.round(remRangeKm)} км)`,
              );
              return;
            }
          }
          soundFx.playSelectLauncher();
          for (const p of addedPts) {
            callbacksRef.current.onAddFlightWaypoint(p.lat, p.lng);
          }
          return;
        }

        // Active drones and missiles are steered directly with Left/Right keys without 1-click blue trajectory preview
        if (isManuallySteerableFlight(flt)) {
          return;
        }

        // Instant 1-click mid-flight course change
        const distKm = haversineDistanceKm(flt.lat, flt.lng, targetLat, targetLng);
        if (distKm < 5) {
          soundFx.playBlocked();
          callbacksRef.current.onWarning('Выберите новый курс подальше от текущей позиции цели');
          return;
        }
        const leg = resolveLegRoute(flt.lat, flt.lng, targetLat, targetLng);
        if (!leg.allowed) {
          soundFx.playBlocked();
          callbacksRef.current.onWarning(
            'Полёты разрешены только по территории Украины и России',
          );
          return;
        }
        const isStrikeMunitionClickRedir =
          !flt.carrierAircraftId &&
          !flt.isInterceptorPatrol &&
          !flt.isReturnToBase &&
          !flt.isFerryFlight &&
          flt.munitionId !== 'su57-kab';
        if (isStrikeMunitionClickRedir) {
          const redirFaction = resolveFlightFaction(flt);
          const redirTargetCheck = isFactionTargetAllowed(redirFaction, targetLat, targetLng);
          if (!redirTargetCheck.allowed) {
            soundFx.playBlocked();
            callbacksRef.current.onWarning(
              redirTargetCheck.reason ?? 'Цели можно пускать только по территории противника',
            );
            return;
          }
        }
        if (flightKabMaxKm) {
          const remRangeKm = Math.max(0, flightKabMaxKm - (flt.lifetimeFlownKm ?? flt.coveredKm));
          if (leg.totalKm > remRangeKm) {
            soundFx.playBlocked();
            callbacksRef.current.onWarning(
              `Дальность КАБ ограничена ${flightKabMaxKm} км (остаток ${Math.round(remRangeKm)} км)`,
            );
            return;
          }
        }

        const stillRollingOnRunway = Boolean(
          flt.hasRunwayTakeoff && !flt.takeoffCompleted && !flt.isReturnToBase && flt.segmentIndex === 0,
        );
        const newPts: RoutePoint[] =
          stillRollingOnRunway && flt.waypoints.length >= 2
            ? [flt.waypoints[0], flt.waypoints[1], ...leg.route.slice(1)]
            : leg.route;
        const newBearing = computeBearingDeg(
          newPts[0].lat,
          newPts[0].lng,
          newPts[1].lat,
          newPts[1].lng,
        );
        flt.lifetimeFlownKm = flt.lifetimeFlownKm ?? flt.coveredKm;
        flt.waypoints = newPts;
        flt.rawWaypoints = newPts;
        if (!stillRollingOnRunway) {
          if (flt.hasRunwayTakeoff) flt.takeoffCompleted = true;
          flt.segmentIndex = 0;
          flt.segmentProgress = 0;
          flt.coveredKm = 0;
          flt.bearingDeg = newBearing;
        }
        flt.totalDistanceKm = Math.max(distKm, computeRouteLengthKm(newPts));
        flt.manualSteering = false;
        flt.midFlightRedirectDone = true;
        flt.pendingCourseReportAtSec = flt.ageSec + 2.4;
        flt.trail.push({ lat: flt.lat, lng: flt.lng });
        if (flt.trail.length > 64) flt.trail.shift();

        if (flt.isInterceptorPatrol && !flt.isReturnToBase) {
          flt.patrolCenter = { lat: targetLat, lng: targetLng };
          flt.chasingDroneFlightId = undefined;
          flt.lockOnTargetId = undefined;
          flt.lockOnSec = 0;
        } else if (flt.carrierAircraftId || flt.munitionId === 'su57-kab') {
          if (flt.returnWaypoints) {
            const homePt = flt.returnWaypoints[flt.returnWaypoints.length - 1];
            flt.returnWaypoints = [{ lat: targetLat, lng: targetLng }, homePt];
          }
        } else {
          flt.targetBuildingId = hitB?.id;
          flt.targetPvoId = hitP?.id;
        }

        forceAlertUpdateRef.current = true;
        soundFx.playSelectLauncher();
        callbacksRef.current.onSelectFlight(buildSelectedFlightInfo(flt, timeScaleRef.current, langPropRef.current));
        return;
      }

      // 3b. Select clicked player strike launcher, airfield, or airborne target on map
      const hitLauncher = findHitLauncher(pt);
      if (hitLauncher && !hitLauncher.isAi) {
        soundFx.playSelectLauncher();
        if (
          isMobileMultiSelectRef.current ||
          ev.originalEvent.shiftKey ||
          ev.originalEvent.ctrlKey ||
          ev.originalEvent.metaKey
        ) {
          if (callbacksRef.current.onToggleSelectLauncher) {
            callbacksRef.current.onToggleSelectLauncher(hitLauncher.id);
          } else {
            callbacksRef.current.onSelectLauncher(hitLauncher.id);
          }
        } else {
          callbacksRef.current.onSelectLauncher(hitLauncher.id);
        }
        return;
      }

      const hitAirfield = findHitAirfield(pt);
      if (hitAirfield && !hitAirfield.isAi) {
        soundFx.playSelectLauncher();
        callbacksRef.current.onSelectAirfield(hitAirfield.id);
        return;
      }

      const hitPvoClick = findHitPvo(pt);
      if (
        hitPvoClick &&
        !hitPvoClick.isAi &&
        hitPvoClick.hp > 0 &&
        !hitPvoClick.decoyPopped &&
        !(
          gameModeRef.current === 'sandbox' &&
          (getSelectedPlayerLaunchers().length > 0 || Boolean(selectedAirfieldRef.current))
        )
      ) {
        soundFx.playSelectLauncher();
        callbacksRef.current.onSelectPvo?.(hitPvoClick.id);
        return;
      }

      if (hitFlight && !su57DropPointRef.current && !airfieldLaunchPointRef.current) {
        activateFlightSelection(hitFlight);
        return;
      }

      // 3.5. Airfield strike (2-step) OR drone-only interceptor patrol (1-click)
      if (selectedAirfieldRef.current) {
        const airfield = airfieldsRef.current.find((a) => a.id === selectedAirfieldRef.current);
        if (!airfield) return;

        const aircraftSpec = RUSSIAN_AIRCRAFT_BY_ID[airfield.selectedAircraftId];

        if (aircraftSpec.roleType === 'interceptor') {
          const legKm = haversineDistanceKm(airfield.lat, airfield.lng, lat, lng);
          if (legKm < 6) {
            soundFx.playBlocked();
            callbacksRef.current.onWarning(
              `Выберите зону патруля подальше от аэродрома «${airfield.name}»`,
            );
            return;
          }
          const legCheck = resolveLegRoute(airfield.lat, airfield.lng, lat, lng);
          if (!legCheck.allowed) {
            soundFx.playBlocked();
            callbacksRef.current.onWarning(
              'Полёты разрешены только по территории Украины и России',
            );
            return;
          }
          const capMax = aircraftSpec.interceptAmmo ?? aircraftSpec.missileCount;
          const maxAmmo = Math.max(1, Math.min(capMax, airfield.salvoCount || capMax));
          if (
            callbacksRef.current.onLaunchAirfieldSortie &&
            !callbacksRef.current.onLaunchAirfieldSortie(airfield.id, aircraftSpec.id)
          ) {
            return;
          }
          const { waypoints: jetPts, runwayBearingDeg } = computeAirfieldTakeoffWaypoints(
            map,
            airfield,
            lat,
            lng,
          );
          const runwayEntry = jetPts[0];
          const patrolPt: RoutePoint = { lat, lng };
          const returnPts: RoutePoint[] = [patrolPt, { lat: airfield.lat, lng: airfield.lng }];
          flightsRef.current.push({
            id: `flt_cap_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
            launcherId: airfield.id,
            airfieldId: airfield.id,
            munitionId: aircraftSpec.missileId,
            carrierAircraftId: aircraftSpec.id,
            isAiStrike: Boolean(airfield.isAi),
            isInterceptorPatrol: true,
            patrolCenter: patrolPt,
            patrolRadiusKm: aircraftSpec.interceptRangeKm ?? 150,
            patrolRemainingSec: aircraftSpec.patrolDurationSec ?? 45,
            interceptorAmmo: maxAmmo,
            interceptorMaxAmmo: maxAmmo,
            interceptorFireCooldownSec: 0,
            waypoints: jetPts,
            rawWaypoints: jetPts,
            segmentIndex: 0,
            segmentProgress: 0,
            lat: runwayEntry.lat,
            lng: runwayEntry.lng,
            bearingDeg: runwayBearingDeg,
            visualHeadingDeg: runwayBearingDeg,
            totalDistanceKm: Math.max(legKm, computeRouteLengthKm(jetPts)),
            coveredKm: 0,
            ageSec: 0,
            trail: [runwayEntry],
            returnWaypoints: returnPts,
            hasRunwayTakeoff: true,
            hasRunwayLanding: true,
          });
          forceAlertUpdateRef.current = true;
          totalLaunchesRef.current += 1;
          soundFx.playLaunch('airstrike');
          const capIntelTarget = resolveEnemyChannelForAirEvent({
            aircraftFaction: aircraftSpec.faction,
            originLat: airfield.lat,
            originLng: airfield.lng,
            destLat: patrolPt.lat,
            destLng: patrolPt.lng,
          });
          callbacksRef.current.onTelegramIntel({
            flightId: `cap_takeoff_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            oblast: capIntelTarget.oblast,
            raionName: capIntelTarget.raionName,
            munitionId: aircraftSpec.missileId,
            carrierAircraftId: aircraftSpec.id,
            airfieldName: airfield.name,
            isInterceptorPatrol: true,
            targetCity: capIntelTarget.targetCity,
            altitudeMode: 'normal',
            eventKind: 'air_takeoff',
            bearingDeg: computeBearingDeg(airfield.lat, airfield.lng, patrolPt.lat, patrolPt.lng),
            count: 1,
          });
          callbacksRef.current.onTacticalEvent({
            kind: 'launch',
            munitionId: aircraftSpec.missileId,
            detail: `${airfield.name}: патруль ПВО ${aircraftSpec.shortName} (${maxAmmo}× ${MUNITION_BY_ID[aircraftSpec.missileId].shortName} · ${Math.round(legKm)} км)`,
          });
          callbacksRef.current.onAirfieldLaunched();
          emitMapStats();
          return;
        }

        const missileSpec = MUNITION_BY_ID[aircraftSpec.missileId];
        const curLaunchPt = airfieldLaunchPointRef.current;

        if (!curLaunchPt) {
          const legKm = haversineDistanceKm(airfield.lat, airfield.lng, lat, lng);
          if (legKm < 8) {
            soundFx.playBlocked();
            callbacksRef.current.onWarning(
              `Поставьте точку пуска подальше от аэродрома «${airfield.name}»`,
            );
            return;
          }
          const legCheck = resolveLegRoute(airfield.lat, airfield.lng, lat, lng);
          if (!legCheck.allowed) {
            soundFx.playBlocked();
            callbacksRef.current.onWarning(
              'Полёты разрешены только по территории Украины и России',
            );
            return;
          }
          soundFx.playSelectLauncher();
          callbacksRef.current.onSetAirfieldLaunchPoint({ lat, lng });
          return;
        }

        const hitBuilding = findHitBuilding(pt, true);
        const hitPvo = !hitBuilding ? findHitPvo(pt, true, true) : null;
        const hitEnemyLauncher = !hitBuilding && !hitPvo ? findHitLauncher(pt) : null;
        const hitBPos = hitBuilding ? getEntityVisibleCoords(hitBuilding) : null;
        const hitPvoPos = hitPvo ? getPvoLiveCoords(hitPvo) : null;
        const hitEnemyLPos = hitEnemyLauncher?.isAi
          ? getEntityVisibleCoords(hitEnemyLauncher)
          : null;
        const targetLat = hitBPos
          ? hitBPos.lat
          : hitPvoPos
            ? hitPvoPos.lat
            : hitEnemyLPos
              ? hitEnemyLPos.lat
              : lat;
        const targetLng = hitBPos
          ? hitBPos.lng
          : hitPvoPos
            ? hitPvoPos.lng
            : hitEnemyLPos
              ? hitEnemyLPos.lng
              : lng;

        const mWps = airfieldMissileWaypointsRef.current;
        const prevPt = mWps.length > 0 ? mWps[mWps.length - 1] : curLaunchPt;
        const segDistKm = haversineDistanceKm(prevPt.lat, prevPt.lng, targetLat, targetLng);
        if (segDistKm < 6) {
          soundFx.playBlocked();
          callbacksRef.current.onWarning('Поставьте точку маршрута ракет подальше от предыдущей');
          return;
        }
        const missileLeg = resolveLegRoute(
          prevPt.lat,
          prevPt.lng,
          targetLat,
          targetLng,
        );
        if (!missileLeg.allowed) {
          soundFx.playBlocked();
          callbacksRef.current.onWarning(
            'Полёты разрешены только по территории Украины и России',
          );
          return;
        }
        const addedMissilePts = missileLeg.route.slice(1);
        const missileMaxKm = missileSpec.kabMaxRangeKm ?? missileSpec.maxRangeKm;
        if (missileMaxKm) {
          const candidateTotalKm = computeRouteLengthKm([
            curLaunchPt,
            ...mWps,
            ...addedMissilePts,
          ]);
          if (candidateTotalKm > missileMaxKm) {
            soundFx.playBlocked();
            callbacksRef.current.onWarning(
              `Дальность ${missileSpec.shortName} от точки пуска ограничена ${missileMaxKm} км (получится ${Math.round(candidateTotalKm)} км)`,
            );
            return;
          }
        }

        soundFx.playSelectLauncher();
        for (const p of addedMissilePts) {
          callbacksRef.current.onAddAirfieldWaypoint(p.lat, p.lng);
        }
        return;
      }

      // 4. Direct 1-click launch from all selected player launcher(s) toward clicked building or point
      const selLaunchers = getSelectedPlayerLaunchers();
      if (selLaunchers.length > 0) {
        const hitBuilding = findHitBuilding(pt, true);
        const hitPvo = !hitBuilding ? findHitPvo(pt, true, true) : null;
        const hitEnemyLauncher = !hitBuilding && !hitPvo ? findHitLauncher(pt) : null;
        const hitBPos = hitBuilding ? getEntityVisibleCoords(hitBuilding) : null;
        const hitPvoPos = hitPvo ? getPvoLiveCoords(hitPvo) : null;
        const hitEnemyLPos = hitEnemyLauncher?.isAi
          ? getEntityVisibleCoords(hitEnemyLauncher)
          : null;
        const targetLat = hitBPos
          ? hitBPos.lat
          : hitPvoPos
            ? hitPvoPos.lat
            : hitEnemyLPos
              ? hitEnemyLPos.lat
              : lat;
        const targetLng = hitBPos
          ? hitBPos.lng
          : hitPvoPos
            ? hitPvoPos.lng
            : hitEnemyLPos
              ? hitEnemyLPos.lng
              : lng;

        const useAiEvade = aiEvadePvoRef.current;

        // Su-57 2-step flow when selected alone: Step 1 places drop point -> Step 2 picks КАБ target <= 75 km
        if (selLaunchers.length === 1 && MUNITION_BY_ID[selLaunchers[0].munitionId].id === 'su57-kab') {
          const launcher = selLaunchers[0];
          const spec = MUNITION_BY_ID[launcher.munitionId];
          if (launcher.ammo <= 0) {
            soundFx.playBlocked();
            callbacksRef.current.onWarning(
              `Боекомплект ПУ исчерпан (0/${launcher.maxAmmo}) — установите новую пусковую установку`,
            );
            return;
          }
          const distKm = haversineDistanceKm(launcher.lat, launcher.lng, targetLat, targetLng);
          if (distKm < 8) {
            soundFx.playBlocked();
            callbacksRef.current.onWarning('Выберите точку цели подальше от пусковой установки');
            return;
          }
          const curDrop = su57DropPointRef.current;
          if (!curDrop) {
            const dropDistKm = haversineDistanceKm(launcher.lat, launcher.lng, lat, lng);
            if (dropDistKm < 8) {
              soundFx.playBlocked();
              callbacksRef.current.onWarning('Поставьте точку сброса подальше от аэродрома Су-57');
              return;
            }
            const dropLeg = resolveLegRoute(launcher.lat, launcher.lng, lat, lng);
            if (!dropLeg.allowed) {
              soundFx.playBlocked();
              callbacksRef.current.onWarning(
                'Полёты разрешены только по территории Украины и России',
              );
              return;
            }
            soundFx.playSelectLauncher();
            callbacksRef.current.onSetSu57DropPoint({ lat, lng });
            return;
          }

          const kabDistKm = haversineDistanceKm(curDrop.lat, curDrop.lng, targetLat, targetLng);
          const maxKabKm = spec.kabMaxRangeKm ?? 75;
          if (kabDistKm < 4) {
            soundFx.playBlocked();
            callbacksRef.current.onWarning('Выберите цель для КАБ подальше от точки сброса');
            return;
          }
          if (kabDistKm > maxKabKm) {
            soundFx.playBlocked();
            callbacksRef.current.onWarning(
              `Дальность КАБ от точки сброса ограничена ${maxKabKm} км (сейчас ${Math.round(kabDistKm)} км)`,
            );
            return;
          }
          const kabPathCheck = isFlightPathAllowed(curDrop.lat, curDrop.lng, targetLat, targetLng);
          if (!kabPathCheck.allowed) {
            soundFx.playBlocked();
            callbacksRef.current.onWarning(
              kabPathCheck.reason ?? 'Полёты разрешены только по территории Украины и России',
            );
            return;
          }
          const kabTargetCheck = isFactionTargetAllowed(spec.faction, targetLat, targetLng);
          if (!kabTargetCheck.allowed) {
            soundFx.playBlocked();
            callbacksRef.current.onWarning(
              kabTargetCheck.reason ?? 'Цели можно пускать только по территории противника',
            );
            return;
          }

          const pendingForLauncher = scheduledSalvoRef.current.filter(
            (q) => q.launcherId === launcher.id,
          ).length;
          const availableAmmo = Math.max(0, launcher.ammo - pendingForLauncher);
          if (availableAmmo <= 0) {
            soundFx.playBlocked();
            callbacksRef.current.onWarning(
              `Боекомплект ПУ исчерпан или залп уже в очереди (0/${launcher.maxAmmo})`,
            );
            return;
          }
          const salvoCount = Math.max(
            1,
            Math.min(availableAmmo, Math.floor(routeLaunchCountRef.current || 1)),
          );
          const salvoSeed = Math.random() * 10;
          const circleRadiusKm = salvoCount > 1 ? Math.max(0, routeRadiusKmRef.current) : 0;
          const su57Assignments = resolveSalvoCircleAssignments(
            { lat: targetLat, lng: targetLng },
            circleRadiusKm,
            salvoCount,
            launcher,
            curDrop,
            maxKabKm,
            hitBuilding,
            hitPvo,
          );
          const assign0 = su57Assignments[0];
          const jetLeg = resolveLegRoute(launcher.lat, launcher.lng, curDrop.lat, curDrop.lng);
          const fallbackJetPts: RoutePoint[] =
            jetLeg.route.length >= 2
              ? jetLeg.route
              : [
                  { lat: launcher.lat, lng: launcher.lng },
                  curDrop,
                ];
          const livePvosSu57 = useAiEvade
            ? getLivePvosForPlanner(airDefensesRef.current, mobilePvoStateRef.current, gameModeRef.current)
            : airDefensesRef.current;
          const pvoCirclesSu57 = useAiEvade
            ? buildThreateningPvoCircles(launcher, livePvosSu57, gameModeRef.current)
            : [];
          const fan0 = useAiEvade
            ? getAiSalvoFanOptions(0, salvoCount, salvoSeed)
            : undefined;
          const baseJetPts: RoutePoint[] = useAiEvade
            ? [
                { lat: launcher.lat, lng: launcher.lng },
                ...computeAiEvadePvoRoute(
                  { lat: launcher.lat, lng: launcher.lng },
                  [curDrop],
                  pvoCirclesSu57,
                  undefined,
                  fan0,
                ).waypoints,
              ]
            : fallbackJetPts;
          const jetPath0 =
            salvoCount > 1 && !useAiEvade
              ? buildDispersedMultiTurnRoute(
                  baseJetPts,
                  0,
                  salvoCount,
                  spec.profile,
                  undefined,
                  undefined,
                  salvoSeed,
                )
              : baseJetPts;
          const jetDistKm0 = computeRouteLengthKm(jetPath0);
          const jetBearing0 = computeBearingDeg(
            jetPath0[0].lat,
            jetPath0[0].lng,
            jetPath0[1].lat,
            jetPath0[1].lng,
          );
          const jetVisual0 = computeVisualBearingDeg(
            jetPath0[0].lat,
            jetPath0[0].lng,
            jetPath0[1].lat,
            jetPath0[1].lng,
          );
          const returnPts0 = buildSmoothRoute([...jetPath0].reverse());

          flightsRef.current.push({
            id: `flt_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
            launcherId: launcher.id,
            munitionId: launcher.munitionId,
            waypoints: jetPath0,
            rawWaypoints: jetPath0,
            segmentIndex: 0,
            segmentProgress: 0,
            lat: launcher.lat,
            lng: launcher.lng,
            bearingDeg: jetBearing0,
            visualHeadingDeg: jetVisual0,
            totalDistanceKm: jetDistKm0,
            coveredKm: 0,
            ageSec: 0,
            trail: [{ lat: launcher.lat, lng: launcher.lng }],
            kabTargetPoint: assign0.dest,
            kabTargetBuildingId: assign0.targetBuildingId,
            kabTargetPvoId: assign0.targetPvoId,
            returnWaypoints: returnPts0,
            aiEvadePvo: useAiEvade,
            preferEvadeSide: fan0?.preferSide,
          });
          forceAlertUpdateRef.current = true;
          totalLaunchesRef.current += 1;
          soundFx.playLaunch(spec.profile);
          const circleHitsSu57 = su57Assignments.filter(
            (a) => a.targetBuildingId || a.targetPvoId,
          ).length;
          callbacksRef.current.onTacticalEvent({
            kind: 'launch',
            munitionId: launcher.munitionId,
            detail:
              circleRadiusKm > 0
                ? `Вылет к точке сброса (${Math.round(jetDistKm0)} км) → КАБ Круг ${circleRadiusKm} км · ×${salvoCount}${circleHitsSu57 > 0 ? ` (${circleHitsSu57} по об.)` : ''}`
                : hitBuilding
                  ? `Вылет → сброс КАБ по ${BUILDING_BY_ID[hitBuilding.buildingId].shortName} (${Math.round(jetDistKm0)} + ${Math.round(kabDistKm)} км)${salvoCount > 1 ? ` · Звено ×${salvoCount}` : ''}`
                  : hitPvo
                    ? `Вылет → сброс КАБ по ППО ${AIR_DEFENSE_BY_ID[hitPvo.airDefenseId].shortName} (${Math.round(jetDistKm0)} + ${Math.round(kabDistKm)} км)${salvoCount > 1 ? ` · Звено ×${salvoCount}` : ''}`
                    : `Вылет к точке сброса (${Math.round(jetDistKm0)} км) → КАБ ${Math.round(kabDistKm)} км${salvoCount > 1 ? ` · Звено ×${salvoCount}` : ''}`,
          });
          callbacksRef.current.onSetSu57DropPoint(null);
          callbacksRef.current.onLaunchStarted(launcher.id, jetBearing0);

          let su57DelaySec = 0;
          let su57LagKm = 0;
          for (let i = 1; i < salvoCount; i++) {
            su57DelaySec += 3.0 + Math.random() * 3.0;
            su57LagKm += 110 + Math.random() * 32;
            const desiredExtraKm = Math.max(0, su57LagKm - su57DelaySec * spec.simSpeedKmPerSec);
            const fanI = useAiEvade
              ? getAiSalvoFanOptions(i, salvoCount, salvoSeed)
              : undefined;
            const jetPathI = useAiEvade
              ? [
                  { lat: launcher.lat, lng: launcher.lng },
                  ...computeAiEvadePvoRoute(
                    { lat: launcher.lat, lng: launcher.lng },
                    [curDrop],
                    pvoCirclesSu57,
                    undefined,
                    fanI,
                  ).waypoints,
                ]
              : buildDispersedMultiTurnRoute(
                  baseJetPts,
                  i,
                  salvoCount,
                  spec.profile,
                  undefined,
                  jetDistKm0 + desiredExtraKm,
                  salvoSeed,
                );
            const jetKmI = computeRouteLengthKm(jetPathI);
            const bearingI = computeBearingDeg(
              jetPathI[0].lat,
              jetPathI[0].lng,
              jetPathI[1].lat,
              jetPathI[1].lng,
            );
            const assignI = su57Assignments[i] ?? assign0;
            scheduledSalvoRef.current.push({
              launcherId: launcher.id,
              munitionId: launcher.munitionId,
              waypoints: jetPathI,
              rawWaypoints: jetPathI,
              totalDistanceKm: jetKmI,
              bearingDeg: bearingI,
              kabTargetPoint: assignI.dest,
              kabTargetBuildingId: assignI.targetBuildingId,
              kabTargetPvoId: assignI.targetPvoId,
              returnWaypoints: buildSmoothRoute([...jetPathI].reverse()),
              delayRemainingSec: su57DelaySec,
              aiEvadePvo: useAiEvade,
              preferEvadeSide: fanI?.preferSide,
            });
          }

          emitMapStats();
          return;
        }

        const readyLaunchers = selLaunchers.filter((l) => {
          const pending = scheduledSalvoRef.current.filter((q) => q.launcherId === l.id).length;
          return l.ammo - pending > 0;
        });
        if (readyLaunchers.length === 0) {
          soundFx.playBlocked();
          callbacksRef.current.onWarning(
            'Боекомплект выбранных ПУ исчерпан или залп уже в очереди — установите новую пусковую установку',
          );
          return;
        }

        let firedCount = 0;
        let firstFiredSpec: (typeof MUNITION_BY_ID)[MunitionId] | null = null;
        let lastWarnMsg: string | null = null;
        let remainingBudget = playerMoneyRef.current;
        let totalSpent = 0;
        const requestedSalvo = Math.max(1, Math.floor(routeLaunchCountRef.current || 1));
        const livePvosClick = useAiEvade
          ? getLivePvosForPlanner(airDefensesRef.current, mobilePvoStateRef.current, gameModeRef.current)
          : airDefensesRef.current;
        const totalEstimatedClickSlots = readyLaunchers.reduce(
          (acc, l) => acc + Math.max(1, Math.min(l.ammo, requestedSalvo)),
          0,
        );
        const airborneFriendlyCount = useAiEvade
          ? flightsRef.current.filter((f) => !f.isAiStrike && !f.isReturnToBase).length +
            scheduledSalvoRef.current.filter((q) => !q.isAiStrike).length
          : 0;
        const effectiveFanTotal =
          totalEstimatedClickSlots === 1 && airborneFriendlyCount > 0
            ? Math.max(2, airborneFriendlyCount + 1)
            : totalEstimatedClickSlots;
        let globalClickSlot =
          totalEstimatedClickSlots === 1 && airborneFriendlyCount > 0 ? airborneFriendlyCount : 0;

        for (const launcher of readyLaunchers) {
          const spec = MUNITION_BY_ID[launcher.munitionId];
          const launcherFaction = resolveLauncherFaction(launcher);
          if (spec.id === 'su57-kab') {
            lastWarnMsg = 'Су-57 запускается отдельно (выберите 1 самолёт для точки сброса КАБ)';
            continue;
          }
          const distKm = haversineDistanceKm(launcher.lat, launcher.lng, targetLat, targetLng);
          if (distKm < 8) {
            lastWarnMsg = 'Выберите точку цели подальше от пусковой установки';
            continue;
          }
          const directLeg = resolveLegRoute(launcher.lat, launcher.lng, targetLat, targetLng);
          if (!directLeg.allowed) {
            lastWarnMsg = 'Полёты разрешены только по территории Украины и России';
            continue;
          }
          const directTargetCheck = isFactionTargetAllowed(launcherFaction, targetLat, targetLng);
          if (!directTargetCheck.allowed) {
            lastWarnMsg =
              directTargetCheck.reason ?? 'Цели можно пускать только по территории противника';
            continue;
          }
          if (spec.maxRangeKm && directLeg.totalKm > spec.maxRangeKm) {
            lastWarnMsg =
              spec.profile === 'kab'
                ? `Дальность КАБ ограничена ${spec.maxRangeKm} км (до цели ${Math.round(directLeg.totalKm)} км) — используйте Су-57 или поставьте ближе`
                : `Дальность полёта ограничена ${spec.maxRangeKm} км (до цели ${Math.round(directLeg.totalKm)} км) — поставьте ПУ ближе`;
            continue;
          }

          const pendingForLauncher = scheduledSalvoRef.current.filter(
            (q) => q.launcherId === launcher.id,
          ).length;
          const availableAmmo = Math.max(0, launcher.ammo - pendingForLauncher);
          if (availableAmmo <= 0) continue;

          const perCost = getPerLaunchCost(launcher.munitionId);
          const maxAffordable =
            perCost > 0 ? Math.floor(remainingBudget / perCost) : availableAmmo;
          const salvoCount = Math.min(availableAmmo, requestedSalvo, maxAffordable);
          if (salvoCount <= 0) {
            lastWarnMsg = `Недостаточно средств для пуска ${spec.shortName} ($${perCost})`;
            continue;
          }
          if (perCost > 0) {
            const spend = salvoCount * perCost;
            remainingBudget -= spend;
            totalSpent += spend;
          }
          const salvoSeed = Math.random() * 10;
          const circleRadiusKm = salvoCount > 1 ? Math.max(0, routeRadiusKmRef.current) : 0;
          const clickAssignments = resolveSalvoCircleAssignments(
            { lat: targetLat, lng: targetLng },
            circleRadiusKm,
            salvoCount,
            launcher,
            { lat: launcher.lat, lng: launcher.lng },
            spec.maxRangeKm,
            hitBuilding,
            hitPvo,
          );
          const assign0 = clickAssignments[0];
          const leg0 =
            assign0.dest.lat === targetLat && assign0.dest.lng === targetLng
              ? directLeg
              : resolveLegRoute(launcher.lat, launcher.lng, assign0.dest.lat, assign0.dest.lng);
          const fallbackRoute0 =
            leg0.allowed && leg0.route.length >= 2 ? leg0.route : directLeg.route;
          const pvoCircles = useAiEvade
            ? buildThreateningPvoCircles(launcher, livePvosClick, gameModeRef.current)
            : [];
          const fan0 = useAiEvade
            ? getAiSalvoFanOptions(globalClickSlot, effectiveFanTotal, salvoSeed)
            : undefined;
          const baseRoute0: RoutePoint[] = useAiEvade
            ? [
                { lat: launcher.lat, lng: launcher.lng },
                ...computeAiEvadePvoRoute(
                  { lat: launcher.lat, lng: launcher.lng },
                  [assign0.dest],
                  pvoCircles,
                  spec.maxRangeKm,
                  fan0,
                ).waypoints,
              ]
            : fallbackRoute0;

          const basePts0 =
            salvoCount > 1 && !useAiEvade
              ? buildDispersedMultiTurnRoute(
                  baseRoute0,
                  0,
                  salvoCount,
                  spec.profile,
                  spec.maxRangeKm,
                  undefined,
                  salvoSeed,
                )
              : buildSmoothRoute(baseRoute0);
          const pts0 = basePts0;
          const distKm0 = computeRouteLengthKm(pts0);
          const bearingDeg0 = computeBearingDeg(pts0[0].lat, pts0[0].lng, pts0[1].lat, pts0[1].lng);
          const visualDeg0 = computeVisualBearingDeg(pts0[0].lat, pts0[0].lng, pts0[1].lat, pts0[1].lng);
          const altMode: AltitudeMode = spec.canFlyLow ? routeAltitudeModeRef.current : 'normal';
          const isLowAlt = altMode !== 'normal';
          const altTag = spec.canFlyLow
            ? ` · ${altitudeModeToDefaultMeters(altMode, Boolean(spec.isRecon))} м`
            : '';

          const hasPreLaunchClick =
            (spec.profile === 'ballistic' && !launcher.isNavalShip) || Boolean(launcher.isNavalShip);
          const clickPreLaunchDelaySec = launcher.isNavalShip ? 0.85 : 1.15;
          if (hasPreLaunchClick) {
            const prevTel = ballisticTelStateRef.current.get(launcher.id);
            ballisticTelStateRef.current.set(launcher.id, {
              targetHeadingDeg: launcher.isNavalShip ? launcher.headingDeg : bearingDeg0,
              erectProgress: prevTel?.erectProgress ?? 0,
              phase: 'erecting',
              holdSec: 0,
            });
            scheduledSalvoRef.current.push({
              launcherId: launcher.id,
              munitionId: launcher.munitionId,
              factionOverride: launcher.factionOverride,
              targetBuildingId: assign0.targetBuildingId,
              targetPvoId: assign0.targetPvoId,
              lowAltitude: isLowAlt,
              altitudeMode: altMode,
              waypoints: pts0,
              rawWaypoints: pts0,
              totalDistanceKm: distKm0,
              bearingDeg: bearingDeg0,
              delayRemainingSec: clickPreLaunchDelaySec,
              aiEvadePvo: useAiEvade,
              autoEvadeRoute: useAiEvade,
              preferEvadeSide: fan0?.preferSide,
            });
          } else {
            const flight: ActiveFlight = {
              id: `flt_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
              launcherId: launcher.id,
              munitionId: launcher.munitionId,
              factionOverride: launcher.factionOverride,
              targetBuildingId: assign0.targetBuildingId,
              targetPvoId: assign0.targetPvoId,
              lowAltitude: isLowAlt,
              altitudeMode: altMode,
              waypoints: pts0,
              rawWaypoints: pts0,
              segmentIndex: 0,
              segmentProgress: 0,
              lat: launcher.lat,
              lng: launcher.lng,
              bearingDeg: bearingDeg0,
              visualHeadingDeg: visualDeg0,
              totalDistanceKm: distKm0,
              coveredKm: 0,
              ageSec: 0,
              trail: [{ lat: launcher.lat, lng: launcher.lng }],
              aiEvadePvo: useAiEvade,
              autoEvadeRoute: useAiEvade,
              preferEvadeSide: fan0?.preferSide,
              ...(isFlyingWingAutopilotMunition(spec)
                ? { uavPhysics: createInitialUavAutopilot(spec, altMode) }
                : {}),
              ...(spec.profile === 'airstrike'
                ? {
                    bombDropThresholds: [0.18, 0.33, 0.48, 0.63, 0.78, 0.93],
                    bombsDroppedCount: 0,
                  }
                : {}),
            };

            flightsRef.current.push(flight);
            totalLaunchesRef.current += 1;
            callbacksRef.current.onLaunchStarted(launcher.id, bearingDeg0);
          }

          globalClickSlot += 1;
          firedCount += 1;
          if (!firstFiredSpec) firstFiredSpec = spec;

          if (selLaunchers.length === 1) {
            const circleHitsCount = clickAssignments.filter(
              (a) => a.targetBuildingId || a.targetPvoId,
            ).length;
            const aiTag = useAiEvade ? ' · ИИ-облёт ПВО' : '';
            callbacksRef.current.onTacticalEvent({
              kind: 'launch',
              munitionId: launcher.munitionId,
              detail:
                circleRadiusKm > 0
                  ? `→ ${formatLocationLabel(targetLat, targetLng)} (Круг ${circleRadiusKm} км · ×${salvoCount}${circleHitsCount > 0 ? `, ${circleHitsCount} по об.` : ''})${altTag}${aiTag}`
                  : hitBuilding
                    ? `→ ${BUILDING_BY_ID[hitBuilding.buildingId].shortName} (${formatLocationLabel(targetLat, targetLng)}, ${Math.round(distKm0)} км)${altTag}${aiTag}${salvoCount > 1 ? ` · Залп ×${salvoCount}` : ''}`
                    : hitPvo
                      ? `→ ППО ${AIR_DEFENSE_BY_ID[hitPvo.airDefenseId].shortName} (${Math.round(distKm0)} км)${altTag}${aiTag}${salvoCount > 1 ? ` · Залп ×${salvoCount}` : ''}`
                      : `→ ${formatLocationLabel(targetLat, targetLng)} (${Math.round(distKm0)} км)${altTag}${aiTag}${salvoCount > 1 ? ` · Залп ×${salvoCount}` : ''}`,
            });
          }

          let cumDelaySec = hasPreLaunchClick ? clickPreLaunchDelaySec : 0;
          let cumLagKm = 0;
          for (let i = 1; i < salvoCount; i++) {
            cumDelaySec += 3.0 + Math.random() * 3.0;
            cumLagKm += 110 + Math.random() * 32;
            const desiredExtraKm = Math.max(0, cumLagKm - cumDelaySec * spec.simSpeedKmPerSec);
            const assignI = clickAssignments[i] ?? assign0;
            const fanI = useAiEvade
              ? getAiSalvoFanOptions(globalClickSlot, effectiveFanTotal, salvoSeed)
              : undefined;
            globalClickSlot += 1;
            const legI = resolveLegRoute(
              launcher.lat,
              launcher.lng,
              assignI.dest.lat,
              assignI.dest.lng,
            );
            const fallbackRouteI = legI.allowed && legI.route.length >= 2 ? legI.route : baseRoute0;
            const baseRouteI: RoutePoint[] = useAiEvade
              ? [
                  { lat: launcher.lat, lng: launcher.lng },
                  ...computeAiEvadePvoRoute(
                    { lat: launcher.lat, lng: launcher.lng },
                    [assignI.dest],
                    pvoCircles,
                    spec.maxRangeKm,
                    fanI,
                  ).waypoints,
                ]
              : fallbackRouteI;
            const ptsI = useAiEvade
              ? baseRouteI
              : buildDispersedMultiTurnRoute(
                  baseRouteI,
                  i,
                  salvoCount,
                  spec.profile,
                  spec.maxRangeKm,
                  distKm0 + desiredExtraKm,
                  salvoSeed,
                );
            const kmI = computeRouteLengthKm(ptsI);
            const bearingI = computeBearingDeg(ptsI[0].lat, ptsI[0].lng, ptsI[1].lat, ptsI[1].lng);
            scheduledSalvoRef.current.push({
              launcherId: launcher.id,
              munitionId: launcher.munitionId,
              factionOverride: launcher.factionOverride,
              targetBuildingId: assignI.targetBuildingId,
              targetPvoId: assignI.targetPvoId,
              lowAltitude: isLowAlt,
              altitudeMode: altMode,
              waypoints: ptsI,
              rawWaypoints: ptsI,
              totalDistanceKm: kmI,
              bearingDeg: bearingI,
              delayRemainingSec: cumDelaySec,
              aiEvadePvo: useAiEvade,
              autoEvadeRoute: useAiEvade,
              preferEvadeSide: fanI?.preferSide,
            });
          }
        }

        if (firedCount === 0) {
          soundFx.playBlocked();
          if (lastWarnMsg) callbacksRef.current.onWarning(lastWarnMsg);
          return;
        }

        if (totalSpent > 0) {
          callbacksRef.current.onConsumeLaunchBudget?.(totalSpent);
        }

        if (selLaunchers.length > 1 && firstFiredSpec) {
          callbacksRef.current.onTacticalEvent({
            kind: 'launch',
            munitionId: firstFiredSpec.id,
            detail: hitBuilding
              ? `Залп ${firedCount} ПУ → ${BUILDING_BY_ID[hitBuilding.buildingId].shortName}${useAiEvade ? ' · ИИ-облёт ПВО' : ''}`
              : hitPvo
                ? `Залп ${firedCount} ПУ → ППО ${AIR_DEFENSE_BY_ID[hitPvo.airDefenseId].shortName}${useAiEvade ? ' · ИИ-облёт ПВО' : ''}`
                : `Залп ${firedCount} ПУ → ${formatLocationLabel(targetLat, targetLng)}${useAiEvade ? ' · ИИ-облёт ПВО' : ''}`,
          });
        }

        forceAlertUpdateRef.current = true;
        if (firstFiredSpec?.profile === 'ballistic') {
          soundFx.playSelectLauncher();
        } else {
          soundFx.playLaunch(firstFiredSpec?.profile ?? 'prop-drone');
        }
        emitMapStats();
      } else if (selectedPvoRef.current) {
        callbacksRef.current.onSelectPvo?.(null);
      }
    });

    const syncCanvasSize = () => {
      const rect = container.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, isMobileRef.current ? 1.5 : 2);
      const w = Math.max(100, Math.floor(rect.width));
      const h = Math.max(100, Math.floor(rect.height));
      canvasSizeRef.current = { w, h };
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
      }
      map.invalidateSize({ pan: false, animate: false });
    };

    syncCanvasSize();
    const resizeObserver = new ResizeObserver(syncCanvasSize);
    resizeObserver.observe(container);

    let animId = 0;
    let isCleanedUp = false;
    let lastTime = performance.now();
    let trailTimer = 0;
    let alertTimer = 0;
    let wasZoomingActive = false;
    let wasFollowCamActive = false;

    const tick = (now: number) => {
      try {
        const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
        lastTime = now;
        const timeSec = now / 1000;
        const simDt = dt * timeScaleRef.current;
        trailTimer += simDt;
        alertTimer += simDt;
        simClockSecRef.current += simDt;
        smoothSimMinutesRef.current += simDt * 10;

        // Smooth 60fps anchored zoom synchronized inside canvas tick (zero drift, zero tile black flash)
        let followAnimatedZoom: number | null = null;
        if (zoomAnimRef.current.active) {
          const currZoom = map.getZoom();
          const targetZoom = zoomAnimRef.current.targetZoom;
          const diff = targetZoom - currZoom;
          const isDone = Math.abs(diff) < 0.002;
          const nextZoom = isDone
            ? targetZoom
            : currZoom + diff * (1 - Math.exp((touchPinchRef.current.active ? -28 : -16) * dt));
          if (isDone) {
            zoomAnimRef.current.active = false;
          }
          if (followCamFlightIdRef.current) {
            followAnimatedZoom = nextZoom;
          } else {
            map.setZoomAround(zoomAnimRef.current.anchorPoint, nextZoom, { animate: false });
          }
        }

        const isZoomingNow = isAnyZoomActive();
        if (wasZoomingActive && !isZoomingNow) {
          if (dirtyZoomRenderers.size > 0) {
            for (const flushFn of dirtyZoomRenderers) {
              flushFn();
            }
            dirtyZoomRenderers.clear();
          }
          baseTileLayerRef.current?.flushAfterZoom();
          labelsLayerRef.current?.flushAfterZoom();
          nightMarbleLayerRef.current?.flushAfterZoom();
          nightCityGridLayerRef.current?.flushAfterZoom();
        }
        wasZoomingActive = isZoomingNow;

        const ctx = canvas.getContext('2d');
        if (!ctx) {
          return;
        }

        const { w: viewW, h: viewH } = canvasSizeRef.current;
        ctx.clearRect(0, 0, viewW, viewH);

        const mapPaneEl = map.getPanes()?.mapPane;
        let originPx = map.getPixelOrigin();
        let panePos = mapPaneEl ? L.DomUtil.getPosition(mapPaneEl) : null;
        let zoomNow = map.getZoom();
        let worldSize = 256 * Math.pow(2, zoomNow);
        let mercLngFactor = worldSize / 360;
        let mercLatFactor = worldSize / (4 * Math.PI);
        let shiftX = worldSize * 0.5 - originPx.x + (panePos?.x ?? 0);
        let shiftY = worldSize * 0.5 - originPx.y + (panePos?.y ?? 0);
        const syncViewportProjection = () => {
          originPx = map.getPixelOrigin();
          panePos = mapPaneEl ? L.DomUtil.getPosition(mapPaneEl) : null;
          zoomNow = map.getZoom();
          worldSize = 256 * Math.pow(2, zoomNow);
          mercLngFactor = worldSize / 360;
          mercLatFactor = worldSize / (4 * Math.PI);
          shiftX = worldSize * 0.5 - originPx.x + (panePos?.x ?? 0);
          shiftY = worldSize * 0.5 - originPx.y + (panePos?.y ?? 0);
        };
        const projectPt = (lat: number, lng: number): { x: number; y: number } => {
          const clampedLat = lat > 85.0511287798 ? 85.0511287798 : lat < -85.0511287798 ? -85.0511287798 : lat;
          const sinLat = Math.sin(clampedLat * 0.017453292519943295);
          return {
            x: shiftX + lng * mercLngFactor,
            y: shiftY - mercLatFactor * Math.log((1 + sinLat) / (1 - sinLat)),
          };
        };
        const projectPtInto = (lat: number, lng: number, out: { x: number; y: number }) => {
          const clampedLat = lat > 85.0511287798 ? 85.0511287798 : lat < -85.0511287798 ? -85.0511287798 : lat;
          const sinLat = Math.sin(clampedLat * 0.017453292519943295);
          out.x = shiftX + lng * mercLngFactor;
          out.y = shiftY - mercLatFactor * Math.log((1 + sinLat) / (1 - sinLat));
        };
        const getFastPixelRadiusKm = (lat: number, radiusKm: number): number => {
          const cosLat = Math.max(0.2, Math.cos(lat * 0.017453292519943295));
          return Math.max(12, (radiusKm / (111.32 * cosLat)) * mercLngFactor);
        };

        let statsDirty = false;
        const recordTrail = trailTimer >= 0.08;
        if (recordTrail) trailTimer = 0;

      const triggerExplosionAt = (
        lat: number,
        lng: number,
        munitionId: MunitionId,
        power: number,
        expId: string,
        targetBuildingId?: string,
        targetPvoId?: string,
        isAiStrike?: boolean,
        attackerFaction?: 'UA' | 'RU',
      ) => {
        const expSpec = MUNITION_BY_ID[munitionId];
        const { particles, fireLobes, smokePuffs, rotationRad, flipX } =
          createExplosionParticles(power);
        explosionsRef.current.push({
          id: expId,
          lat,
          lng,
          munitionId,
          age: 0,
          duration: 5.3 + power * 0.9,
          power,
          particles,
          fireLobes,
          smokePuffs,
          rotationRad,
          flipX,
        });

        const effectiveBlastKm = expSpec.blastRadiusKm;
        const tightSplashKm = Math.min(4.5, effectiveBlastKm);

        const destroyedLaunchers =
          targetPvoId || targetBuildingId
            ? []
            : launchersRef.current
                .filter((l) => {
                  if (gameModeRef.current === 'ai' && isAiStrike !== undefined) {
                    if (isAiStrike && l.isAi) return false;
                    if (!isAiStrike && !l.isAi) return false;
                  }
                  return haversineDistanceKm(lat, lng, l.lat, l.lng) <= tightSplashKm;
                })
                .map((l) => l.id);

        // Damage PVO units strictly when non-radar PVO is targeted or within a tight untargeted impact radius (radars are immune to strikes)
        // In AI mode, faction isolation ensures player strikes only damage AI PVO and AI strikes only damage player PVO.
        const hitPvoIds = new Set<string>();
        const canStrikeDamagePvo = (p: PlacedAirDefense) => {
          if (p.hp <= 0 || p.decoyPopped) return false;
          if (AIR_DEFENSE_BY_ID[p.airDefenseId].isRadar) return false;
          if (gameModeRef.current !== 'ai' || isAiStrike === undefined) return true;
          return isAiStrike ? !p.isAi : Boolean(p.isAi);
        };
        if (targetPvoId) {
          for (const p of airDefensesRef.current) {
            if (p.id !== targetPvoId || !canStrikeDamagePvo(p)) continue;
            const m = mobilePvoStateRef.current[p.id];
            const pLat = m ? m.lat : p.lat;
            const pLng = m ? m.lng : p.lng;
            const dKm = haversineDistanceKm(lat, lng, pLat, pLng);
            if (dKm <= Math.max(8, effectiveBlastKm)) {
              hitPvoIds.add(p.id);
            }
          }
        } else if (!targetBuildingId) {
          for (const p of airDefensesRef.current) {
            if (!canStrikeDamagePvo(p)) continue;
            const m = mobilePvoStateRef.current[p.id];
            const pLat = m ? m.lat : p.lat;
            const pLng = m ? m.lng : p.lng;
            if (haversineDistanceKm(lat, lng, pLat, pLng) <= tightSplashKm) {
              hitPvoIds.add(p.id);
            }
          }
        }

        const pvoUpdates: Array<{ id: string; hp: number }> = [];
        const destroyedPvos: string[] = [];
        const damagedPvoLabels: string[] = [];
        const destroyedPvoLabels: string[] = [];
        const poppedDecoyIds: string[] = [];

        if (hitPvoIds.size > 0) {
          const nextPvos: PlacedAirDefense[] = [];
          for (const p of airDefensesRef.current) {
            if (!hitPvoIds.has(p.id)) {
              nextPvos.push(p);
              continue;
            }
            const pSpec = AIR_DEFENSE_BY_ID[p.airDefenseId];
            if (p.isDecoy && !p.decoyPopped) {
              const m = mobilePvoStateRef.current[p.id];
              const pLat = m ? m.lat : p.lat;
              const pLng = m ? m.lng : p.lng;
              poppedDecoyIds.push(p.id);
              nextPvos.push({ ...p, hp: 0, ammo: 0, decoyPopped: true, lat: pLat, lng: pLng });
              decoyPopsRef.current.push({
                id: `dpop_${p.id}_${Date.now()}`,
                lat: pLat,
                lng: pLng,
                age: 0,
                duration: 2.4,
              });
              callbacksRef.current.onDecoyPopped?.(p.id);
              callbacksRef.current.onTacticalEvent({
                kind: 'impact',
                munitionId,
                detail: getUiText(langPropRef.current).decoyPoppedMsg,
              });
              continue;
            }
            const nextHp = Math.max(0, Math.round(p.hp - expSpec.damage));
            pvoUpdates.push({ id: p.id, hp: nextHp });
            if (nextHp <= 0) {
              destroyedPvos.push(p.id);
              destroyedPvoLabels.push(pSpec.shortName);
              const m = mobilePvoStateRef.current[p.id];
              const pLat = m ? m.lat : p.lat;
              const pLng = m ? m.lng : p.lng;
              nextPvos.push({ ...p, hp: 0, lat: pLat, lng: pLng });
              const sec = createExplosionParticles(0.8);
              explosionsRef.current.push({
                id: `cook_${p.id}_${Date.now()}`,
                lat: pLat,
                lng: pLng,
                munitionId,
                age: 0,
                duration: 4.8,
                power: 0.8,
                ...sec,
              });
            } else {
              nextPvos.push({ ...p, hp: nextHp });
              damagedPvoLabels.push(`${pSpec.shortName} (${nextHp}/${p.maxHp} HP)`);
            }
          }
          airDefensesRef.current = nextPvos;
          if (pvoUpdates.length > 0) {
            callbacksRef.current.onAirDefensesDamaged(pvoUpdates);
          }
        }

        if (destroyedLaunchers.length > 0 || destroyedPvos.length > 0) {
          totalDestroyedByStrikesRef.current += destroyedLaunchers.length + destroyedPvos.length;
          callbacksRef.current.onUnitsDestroyed(destroyedLaunchers, destroyedPvos);

          for (const lid of destroyedLaunchers) {
            const dl = launchersRef.current.find((l) => l.id === lid);
            if (dl) {
              const sec = createExplosionParticles(0.75);
              explosionsRef.current.push({
                id: `cook_${lid}_${Date.now()}`,
                lat: dl.lat,
                lng: dl.lng,
                munitionId,
                age: 0,
                duration: 4.6,
                power: 0.75,
                ...sec,
              });
            }
          }
        }

        // Strict target isolation: PVO-targeted strikes NEVER damage nearby buildings;
        // building-targeted hits ONLY that building; untargeted hits use tight radius.
        // In AI mode, faction isolation ensures player strikes only hit AI targets and AI strikes only hit player targets.
        const canStrikeDamageBuilding = (b: PlacedBuilding) => {
          if (b.hp <= 0) return false;
          if (gameModeRef.current !== 'ai' || isAiStrike === undefined) return true;
          return isAiStrike ? !b.isAi : Boolean(b.isAi);
        };
        const hitBuildings = targetPvoId
          ? []
          : targetBuildingId
            ? buildingsRef.current.filter(
                (b) =>
                  b.id === targetBuildingId &&
                  canStrikeDamageBuilding(b) &&
                  haversineDistanceKm(lat, lng, b.lat, b.lng) <= Math.max(4, effectiveBlastKm),
              )
            : buildingsRef.current.filter(
                (b) =>
                  canStrikeDamageBuilding(b) &&
                  haversineDistanceKm(lat, lng, b.lat, b.lng) <= tightSplashKm,
              );

        const buildingUpdates: Array<{ id: string; hp: number }> = [];
        const damagedBuildingLabels: string[] = [];
        const destroyedBuildings: PlacedBuilding[] = [];
        const hitBuildingStrikeReports: Array<{ building: PlacedBuilding; nextHp: number }> = [];

        if (hitBuildings.length > 0) {
          const hitSet = new Set(hitBuildings.map((b) => b.id));
          const nextBuildings: PlacedBuilding[] = [];
          for (const b of buildingsRef.current) {
            if (!hitSet.has(b.id)) {
              nextBuildings.push(b);
              continue;
            }
            const bSpec = BUILDING_BY_ID[b.buildingId];
            const nextHp = Math.max(0, Math.round(b.hp - expSpec.damage));
            buildingUpdates.push({ id: b.id, hp: nextHp });
            hitBuildingStrikeReports.push({ building: b, nextHp });
            extinguishedBuildingsRef.current.delete(b.id);
            const prevFire = buildingFireIntensityRef.current.get(b.id) ?? 0;
            const nextFire =
              nextHp <= 0
                ? 1
                : Math.max(prevFire, Math.min(1, 0.45 + (1 - nextHp / Math.max(1, b.maxHp)) * 0.6));
            buildingFireIntensityRef.current.set(b.id, nextFire);
            buildingFireBaseIntensityRef.current.set(b.id, nextFire);
            buildingFireDurationSimSecRef.current.set(
              b.id,
              calcFireExtinguishDurationSimSec({ ...b, hp: nextHp }),
            );
            if (prevFire <= 0.01 || !buildingFireDispatchReadyAtRef.current.has(b.id)) {
              buildingFireDispatchReadyAtRef.current.set(
                b.id,
                simClockSecRef.current + 5.0 + Math.random() * 4.0,
              );
            }
            if (nextHp <= 0) {
              destroyedBuildings.push(b);
              nextBuildings.push({ ...b, hp: 0 });
              if (bSpec.secondaryBlastPower > 0) {
                const sec = createExplosionParticles(bSpec.secondaryBlastPower);
                explosionsRef.current.push({
                  id: `bldg_exp_${b.id}_${Date.now()}`,
                  lat: b.lat,
                  lng: b.lng,
                  munitionId,
                  age: 0,
                  duration: 4.9 + bSpec.secondaryBlastPower * 0.9,
                  power: bSpec.secondaryBlastPower,
                  ...sec,
                });
                totalExplosionsRef.current += 1;
                window.setTimeout(() => {
                  soundFx.playExplosion(bSpec.secondaryBlastPower, false);
                }, 140);
              }
            } else {
              nextBuildings.push({ ...b, hp: nextHp });
              damagedBuildingLabels.push(`${bSpec.shortName} (${nextHp}/${b.maxHp} HP)`);
            }
          }
          buildingsRef.current = nextBuildings;
          syncPowerGridVisualsRef.current(true);
          callbacksRef.current.onBuildingsDamaged(buildingUpdates);
        }

        const impactLoc = formatLocationLabel(lat, lng);
        const detailParts = [impactLoc];
        if (destroyedLaunchers.length > 0) {
          detailParts.push(`уничтожено ПУ: ${destroyedLaunchers.length}`);
        }
        if (destroyedPvoLabels.length > 0) {
          detailParts.push(`уничтожено ППО: ${destroyedPvoLabels.join(', ')}`);
        }
        if (damagedPvoLabels.length > 0) {
          detailParts.push(`попадание в ППО: ${damagedPvoLabels.join(', ')}`);
        }
        if (destroyedBuildings.length > 0) {
          const bNames = destroyedBuildings.map((b) => BUILDING_BY_ID[b.buildingId].shortName);
          detailParts.push(
            destroyedBuildings.length === 1
              ? `уничтожен объект: ${bNames[0]}`
              : `уничтожены объекты: ${bNames.join(', ')}`,
          );
        }
        if (damagedBuildingLabels.length > 0) {
          detailParts.push(`урон -${expSpec.damage}: ${damagedBuildingLabels.join(', ')}`);
        }
        callbacksRef.current.onTacticalEvent({
          kind: 'impact',
          munitionId,
          detail: detailParts.join(' · '),
        });

        const expRegion = resolveIntelRegionAt(lat, lng);
        const expFaction =
          attackerFaction ??
          (isAiStrike !== undefined ? (isAiStrike ? 'RU' : 'UA') : expSpec.faction);
        let sentBuildingIntel = false;

        if (hitBuildingStrikeReports.length > 0) {
          for (let bi = 0; bi < hitBuildingStrikeReports.length; bi++) {
            const { building: hitB, nextHp } = hitBuildingStrikeReports[bi];
            const bSpec = BUILDING_BY_ID[hitB.buildingId];
            const bRegion = resolveIntelRegionAt(hitB.lat, hitB.lng) ?? expRegion;
            if (!bRegion) continue;
            const chMeta = resolveTelegramChannelForRegion(bRegion.regionKey, expFaction);
            if (!chMeta || chMeta.country === expFaction) continue;

            const casualties = computeObjectStrikeCasualties({
              buildingId: hitB.buildingId,
              damage: expSpec.damage,
              nextHp,
              simMinutes: smoothSimMinutesRef.current,
            });
            const nearInfo = findNearestSettlementInfo(hitB.lat, hitB.lng, chMeta.country);

            // Immediately report impact & fire ONLY — casualties are reported later when fire trucks arrive & extinguish
            callbacksRef.current.onTelegramIntel({
              flightId: `${expId}_bldg_${bi}`,
              oblast: chMeta.oblast,
              raionName: bRegion.raionName || undefined,
              munitionId,
              nearCity: nearInfo.fullLabel,
              targetBuildingId: hitB.buildingId,
              targetBuildingName: bSpec.shortName,
              buildingDestroyed: nextHp <= 0,
              firefighterReportStage: 'impact',
              isNightStrike: casualties.isNight,
              altitudeMode: 'normal',
              eventKind: 'explosion',
            });

            const existingRescue = buildingRescueReportRef.current.get(hitB.id);
            if (existingRescue) {
              existingRescue.targetKilled += casualties.killed;
              existingRescue.targetWounded += casualties.wounded;
              existingRescue.isDestroyed = existingRescue.isDestroyed || nextHp <= 0;
              existingRescue.isNight = casualties.isNight;
              if (existingRescue.stage >= 2) {
                existingRescue.stage = 1;
              }
            } else {
              buildingRescueReportRef.current.set(hitB.id, {
                idBase: `${expId}_bldg_${bi}`,
                buildingId: hitB.buildingId,
                buildingShortName: bSpec.shortName,
                munitionId,
                oblast: chMeta.oblast,
                raionName: bRegion.raionName || undefined,
                nearCity: nearInfo.fullLabel,
                isDestroyed: nextHp <= 0,
                isNight: casualties.isNight,
                targetKilled: casualties.killed,
                targetWounded: casualties.wounded,
                reportedKilled: 0,
                reportedWounded: 0,
                stage: 0,
                firstSprayAtSimSec: null,
                lastReportAtSimSec: simClockSecRef.current,
              });
            }
            sentBuildingIntel = true;
          }
        }

        if (!sentBuildingIntel && expRegion) {
          const chMeta = resolveTelegramChannelForRegion(expRegion.regionKey, expFaction);
          if (chMeta && chMeta.country !== expFaction) {
            const nearInfo = findNearestSettlementInfo(lat, lng, chMeta.country);
            callbacksRef.current.onTelegramIntel({
              flightId: expId,
              oblast: chMeta.oblast,
              raionName: expRegion.raionName || undefined,
              munitionId,
              nearCity: nearInfo.fullLabel,
              altitudeMode: 'normal',
              eventKind: 'explosion',
            });
          }
        }

        totalExplosionsRef.current += 1;
        soundFx.playExplosion(
          power,
          expSpec.profile === 'prop-drone' || expSpec.profile === 'jet-drone',
        );
        statsDirty = true;
      };

      // A00. Animate ballistic TEL chassis slewing / UKSK naval VLS hatch opening, firing hold & retraction
      if (ballisticTelStateRef.current.size > 0) {
        const simDtTel = dt * timeScaleRef.current;
        for (const [lid, tel] of ballisticTelStateRef.current.entries()) {
          const launcher = launchersRef.current.find((l) => l.id === lid);
          if (!launcher) {
            ballisticTelStateRef.current.delete(lid);
            continue;
          }
          if (!launcher.isNavalShip) {
            const angDiff = ((tel.targetHeadingDeg - launcher.headingDeg + 540) % 360) - 180;
            const maxStep = 230 * simDtTel;
            if (Math.abs(angDiff) <= maxStep) {
              launcher.headingDeg = tel.targetHeadingDeg;
            } else {
              launcher.headingDeg = (launcher.headingDeg + Math.sign(angDiff) * maxStep + 360) % 360;
            }
          }

          if (tel.phase === 'erecting') {
            const erectDur = launcher.isNavalShip ? 0.8 : 1.05;
            tel.erectProgress = Math.min(1, tel.erectProgress + simDtTel / erectDur);
          } else if (tel.phase === 'holding') {
            tel.holdSec -= simDtTel;
            const hasMorePending = scheduledSalvoRef.current.some((q) => q.launcherId === lid);
            if (tel.holdSec <= 0 && !hasMorePending) {
              tel.phase = 'retracting';
            }
          } else {
            const retractDur = launcher.isNavalShip ? 0.72 : 0.92;
            tel.erectProgress = Math.max(0, tel.erectProgress - simDtTel / retractDur);
            if (tel.erectProgress <= 0.001) {
              ballisticTelStateRef.current.delete(lid);
            }
          }
        }
      }

      // A0. Process staggered multi-target salvo launches along plotted routes or from carrier aircraft
      if (scheduledSalvoRef.current.length > 0) {
        const nextQueue: ScheduledRouteSalvo[] = [];
        const simDtQueue = dt * timeScaleRef.current;
        for (const q of scheduledSalvoRef.current) {
          q.delayRemainingSec -= simDtQueue;

          const qLauncher = launchersRef.current.find((l) => l.id === q.launcherId);
          const isBallisticOrVlsQueue =
            Boolean(qLauncher) &&
            (q.munitionId === 'iskander' || q.munitionId === 'sapsan' || Boolean(qLauncher?.isNavalShip));
          if (isBallisticOrVlsQueue && qLauncher && q.delayRemainingSec <= 1.25) {
            const existingTel = ballisticTelStateRef.current.get(qLauncher.id);
            const desiredHead = qLauncher.isNavalShip ? qLauncher.headingDeg : q.bearingDeg;
            if (!existingTel) {
              ballisticTelStateRef.current.set(qLauncher.id, {
                targetHeadingDeg: desiredHead,
                erectProgress: 0,
                phase: 'erecting',
                holdSec: 0,
              });
            } else {
              existingTel.targetHeadingDeg = desiredHead;
              if (existingTel.phase !== 'erecting') {
                existingTel.phase = 'erecting';
              }
            }
            if (qLauncher.isAi) {
              flashRevealedUntilMsRef.current.set(qLauncher.id, performance.now() + 3400);
            }
          }
          const telStateNow =
            isBallisticOrVlsQueue && qLauncher
              ? ballisticTelStateRef.current.get(qLauncher.id)
              : undefined;
          const telReady =
            !isBallisticOrVlsQueue || !telStateNow || telStateNow.erectProgress >= 0.96;

          if (q.delayRemainingSec <= 0 && telReady) {
            const spec = MUNITION_BY_ID[q.munitionId];
            const qAltMode: AltitudeMode =
              q.altitudeMode ?? (q.lowAltitude ? 'low' : 'normal');
            if ((q.isAirLaunched || q.isAiStrike) && q.startPoint) {
              const aiLauncher = q.isAiStrike
                ? launchersRef.current.find((l) => l.id === q.launcherId)
                : undefined;
              const startPt = aiLauncher ? { lat: aiLauncher.lat, lng: aiLauncher.lng } : q.startPoint;
              const launchWaypoints = aiLauncher
                ? buildSmoothRoute([startPt, ...q.waypoints.slice(1)])
                : q.waypoints;
              flightsRef.current.push({
                id: `flt_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
                launcherId: q.launcherId,
                munitionId: q.munitionId,
                factionOverride: q.factionOverride ?? aiLauncher?.factionOverride,
                targetBuildingId: q.targetBuildingId,
                targetPvoId: q.targetPvoId,
                lowAltitude: qAltMode !== 'normal',
                altitudeMode: qAltMode,
                climbAtProgress: q.climbAtProgress,
                postClimbAltitudeMode: q.postClimbAltitudeMode,
                isAiStrike: Boolean(q.isAiStrike),
                waypoints: launchWaypoints,
                rawWaypoints: q.rawWaypoints,
                segmentIndex: 0,
                segmentProgress: 0,
                lat: startPt.lat,
                lng: startPt.lng,
                bearingDeg: q.bearingDeg,
                visualHeadingDeg:
                  launchWaypoints.length >= 2
                    ? computeVisualBearingDeg(
                        launchWaypoints[0].lat,
                        launchWaypoints[0].lng,
                        launchWaypoints[1].lat,
                        launchWaypoints[1].lng,
                      )
                    : q.bearingDeg,
                totalDistanceKm: q.totalDistanceKm,
                coveredKm: 0,
                ageSec: 0,
                trail: [{ lat: startPt.lat, lng: startPt.lng }],
                aiEvadePvo: q.aiEvadePvo,
                autoEvadeRoute: q.autoEvadeRoute,
                preferEvadeSide: q.preferEvadeSide,
                aiAutonomousHunt: q.aiAutonomousHunt,
                aiHuntState: q.aiHuntState,
                aiHuntElapsedSec: 0,
                aiHuntMaxSec: q.aiHuntMaxSec,
                aiHuntNextScanAtSec: 0.45,
                ...(isFlyingWingAutopilotMunition(spec)
                  ? { uavPhysics: createInitialUavAutopilot(spec, qAltMode) }
                  : {}),
              });
              totalLaunchesRef.current += 1;
              forceAlertUpdateRef.current = true;
              const isNavalShipLaunch = Boolean(aiLauncher?.isNavalShip);
              if (spec.profile === 'ballistic' || isNavalShipLaunch) {
                pvoLaunchFlashesRef.current.push({
                  id: `bal_plume_${q.launcherId}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
                  lat: startPt.lat,
                  lng: startPt.lng,
                  angleDeg: isNavalShipLaunch && aiLauncher ? aiLauncher.headingDeg : q.bearingDeg,
                  age: 0,
                  duration: isNavalShipLaunch ? 1.65 : 1.55,
                  isGun: false,
                  isSmallBullet: false,
                  accentColor: spec.accentColor,
                  isBallistic: spec.profile === 'ballistic',
                  isNavalVls: isNavalShipLaunch,
                });
                if (telStateNow) {
                  telStateNow.phase = 'holding';
                  telStateNow.holdSec = 0.72;
                }
              }
              if (q.isAiStrike) {
                const destWp = launchWaypoints[launchWaypoints.length - 1];
                const tgtB = q.targetBuildingId
                  ? buildingsRef.current.find((b) => b.id === q.targetBuildingId)
                  : undefined;
                callbacksRef.current.onTacticalEvent({
                  kind: 'launch',
                  munitionId: q.munitionId,
                  detail: tgtB
                    ? `Пуск ИИ → ${BUILDING_BY_ID[tgtB.buildingId].shortName} (${Math.round(q.totalDistanceKm)} км)`
                    : `Пуск ИИ → ${formatLocationLabel(destWp.lat, destWp.lng)} (${Math.round(q.totalDistanceKm)} км)`,
                });
              }
              if (qAltMode === 'normal') {
                soundFx.playLaunch(spec.profile);
              }
              if (aiLauncher) {
                if (aiLauncher.isAi) {
                  flashRevealedUntilMsRef.current.set(aiLauncher.id, performance.now() + 2800);
                }
                callbacksRef.current.onLaunchStarted(aiLauncher.id, q.bearingDeg);
              }
              statsDirty = true;
            } else {
              const launcher = launchersRef.current.find((l) => l.id === q.launcherId);
              if (!launcher || launcher.ammo <= 0) continue;
              flightsRef.current.push({
                id: `flt_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
                launcherId: launcher.id,
                munitionId: q.munitionId,
                factionOverride: q.factionOverride ?? launcher.factionOverride,
                targetBuildingId: q.targetBuildingId,
                targetPvoId: q.targetPvoId,
                lowAltitude: qAltMode !== 'normal',
                altitudeMode: qAltMode,
                waypoints: q.waypoints,
                rawWaypoints: q.rawWaypoints,
                segmentIndex: 0,
                segmentProgress: 0,
                lat: launcher.lat,
                lng: launcher.lng,
                bearingDeg: q.bearingDeg,
                visualHeadingDeg:
                  q.waypoints.length >= 2
                    ? computeVisualBearingDeg(
                        q.waypoints[0].lat,
                        q.waypoints[0].lng,
                        q.waypoints[1].lat,
                        q.waypoints[1].lng,
                      )
                    : q.bearingDeg,
                totalDistanceKm: q.totalDistanceKm,
                coveredKm: 0,
                ageSec: 0,
                trail: [{ lat: launcher.lat, lng: launcher.lng }],
                kabTargetPoint: q.kabTargetPoint,
                kabTargetBuildingId: q.kabTargetBuildingId,
                kabTargetPvoId: q.kabTargetPvoId,
                returnWaypoints: q.returnWaypoints,
                aiEvadePvo: q.aiEvadePvo,
                autoEvadeRoute: q.autoEvadeRoute,
                preferEvadeSide: q.preferEvadeSide,
                aiAutonomousHunt: q.aiAutonomousHunt,
                aiHuntState: q.aiHuntState,
                aiHuntElapsedSec: 0,
                aiHuntMaxSec: q.aiHuntMaxSec,
                aiHuntNextScanAtSec: 0.45,
                ...(isFlyingWingAutopilotMunition(spec)
                  ? { uavPhysics: createInitialUavAutopilot(spec, qAltMode) }
                  : {}),
                ...(spec.profile === 'airstrike' && spec.id !== 'su57-kab'
                  ? {
                      bombDropThresholds: [0.18, 0.33, 0.48, 0.63, 0.78, 0.93],
                      bombsDroppedCount: 0,
                    }
                  : {}),
              });
              totalLaunchesRef.current += 1;
              forceAlertUpdateRef.current = true;
              const isNavalShipLaunch = Boolean(launcher.isNavalShip);
              if (spec.profile === 'ballistic' || isNavalShipLaunch) {
                pvoLaunchFlashesRef.current.push({
                  id: `bal_plume_${launcher.id}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
                  lat: launcher.lat,
                  lng: launcher.lng,
                  angleDeg: isNavalShipLaunch ? launcher.headingDeg : q.bearingDeg,
                  age: 0,
                  duration: isNavalShipLaunch ? 1.65 : 1.55,
                  isGun: false,
                  isSmallBullet: false,
                  accentColor: spec.accentColor,
                  isBallistic: spec.profile === 'ballistic',
                  isNavalVls: isNavalShipLaunch,
                });
                if (telStateNow) {
                  telStateNow.phase = 'holding';
                  telStateNow.holdSec = 0.72;
                }
              }
              soundFx.playLaunch(spec.profile);
              callbacksRef.current.onLaunchStarted(launcher.id, q.bearingDeg);
              statsDirty = true;
            }
          } else {
            nextQueue.push(q);
          }
        }
        scheduledSalvoRef.current = nextQueue;
      }

      // 3-tier stealth: 'normal' always visible, 'low' needs radar, 'ultra-low' invisible even to radars
      const isFlightDetected = (flt: ActiveFlight, radarAiSide?: boolean): boolean => {
        if (flt.isInterceptorPatrol) return true;
        const altMode = getFlightAltitudeMode(flt);
        if (altMode === 'ultra-low') return false;
        if (altMode === 'normal') return true;
        const fltFaction = resolveFlightFaction(flt);
        return airDefensesRef.current.some((r) => {
          const rSpec = AIR_DEFENSE_BY_ID[r.airDefenseId];
          if (!rSpec.isRadar || r.hp <= 0) return false;
          if (gameModeRef.current === 'ai') {
            const expectedAiRadar =
              radarAiSide !== undefined ? radarAiSide : !Boolean(flt.isAiStrike);
            if (Boolean(r.isAi) !== expectedAiRadar) return false;
          } else {
            if ((rSpec.faction ?? 'UA') === fltFaction) return false;
          }
          return haversineDistanceKm(r.lat, r.lng, flt.lat, flt.lng) <= rSpec.rangeKm;
        });
      };

      const isFlightVisible = (flt: ActiveFlight): boolean => {
        if (isFlightDetected(flt)) return true;
        return !flt.isAiStrike || gameModeRef.current === 'sandbox';
      };

      const resolveStrikeBlastPower = (munitionId: MunitionId): number => {
        const spec = MUNITION_BY_ID[munitionId];
        if (spec.noWarhead) return 0;
        if (spec.thermobaricFx) return 1.72;
        if (munitionId === 'harpy-a1') return 1.3;
        if (munitionId === 'gerbera-2') return 1.05;
        if (munitionId === 'kinzhal') return 1.75;
        if (munitionId === 'iskander' || munitionId === 'sapsan' || munitionId === 'kh22') return 1.55;
        if (munitionId === 'flamingo') return 1.45;
        if (munitionId === 'storm-shadow') return 1.35;
        if (munitionId === 'kh101' || munitionId === 'kalibr' || munitionId === 'kh69') return 1.25;
        if (munitionId === 'banderol') return 1.1;
        if (
          munitionId === 'neptune' ||
          munitionId === 'peklo' ||
          munitionId === 'palyanytsya' ||
          munitionId === 'aasm-hammer'
        ) {
          return 1.15;
        }
        return 0.92;
      };

      const normOblastKey = (o: string): string =>
        o === 'м. Київ'
          ? 'Київська область'
          : o === 'м. Севастополь'
            ? 'АР Крим'
            : o;

      const resolveTransitOblast = (
        flt: ActiveFlight,
        currentOblast: string,
        threatFaction?: 'UA' | 'RU',
      ): string | undefined => {
        const curCh = resolveTelegramChannelForRegion(currentOblast, threatFaction);
        if (!curCh) return undefined;
        const segEnd = flt.waypoints[flt.segmentIndex + 1];
        const segRemKm =
          !flt.manualSteering && segEnd
            ? haversineDistanceKm(flt.lat, flt.lng, segEnd.lat, segEnd.lng)
            : 42;
        const hasMoreSegments =
          !flt.manualSteering && flt.segmentIndex + 2 < flt.waypoints.length;
        // Never project transit past the terminal destination point
        const maxProbeKm = flt.manualSteering
          ? 42
          : hasMoreSegments
            ? Math.min(42, segRemKm + 8)
            : Math.min(42, Math.max(0, segRemKm - 6));

        const normCur = curCh.country === 'RU' ? curCh.oblast : normOblastKey(currentOblast);

        for (const dKm of [8, 16, 24, 34, 42]) {
          if (dKm > maxProbeKm) break;
          const probe = computePointAheadKm(flt.lat, flt.lng, flt.bearingDeg, dKm);
          const probeRaion = getRaionAt(probe.lat, probe.lng);
          if (!probeRaion) continue;
          const probeRegion = getIntelChannelRegion(probeRaion);
          const probeCh = resolveTelegramChannelForRegion(probeRegion, threatFaction);
          if (!probeCh || probeCh.country !== curCh.country || probeCh.isNational) continue;
          const probeOblast = probeCh.country === 'RU' ? probeCh.oblast : normOblastKey(probeRegion);
          if (probeOblast !== normCur) {
            return probeOblast;
          }
        }
        return undefined;
      };

      const resolveApproachingTargetCity = (
        flt: ActiveFlight,
        targetCountry: 'UA' | 'RU',
        excludeCity?: string,
      ): string | undefined => {
        if (flt.isReturnToBase || flt.carrierAircraftId) {
          return undefined;
        }

        const speed = MUNITION_BY_ID[flt.munitionId].simSpeedKmPerSec;
        const finalRevealKm = speed >= 40 ? 140 : 90;
        let finalNearLabel: string | undefined;
        let distToFinalKm = Infinity;
        let onFinalApproachNearDest = false;
        let clampedProbeKm = speed >= 40 ? 165 : 115;

        if (!flt.manualSteering && flt.waypoints.length >= 2) {
          const finalDest = flt.waypoints[flt.waypoints.length - 1];
          const onFinalLeg = flt.segmentIndex >= flt.waypoints.length - 2;
          distToFinalKm = haversineDistanceKm(flt.lat, flt.lng, finalDest.lat, finalDest.lng);
          const finalNear = findNearestSettlementInfo(finalDest.lat, finalDest.lng, targetCountry);
          finalNearLabel = finalNear.fullLabel;
          onFinalApproachNearDest = distToFinalKm <= finalRevealKm && (onFinalLeg || distToFinalKm <= 65);

          // If target is already in the area of its destination city, never say "from <destCity> -> <otherCity>"
          if (excludeCity && finalNear.fullLabel === excludeCity && onFinalApproachNearDest) {
            return undefined;
          }

          if (distToFinalKm <= finalRevealKm) {
            const finalRaion = getRaionAt(finalDest.lat, finalDest.lng);
            const finalCountry = finalRaion
              ? resolveTelegramChannelForRegion(
                  getIntelChannelRegion(finalRaion),
                  targetCountry === 'RU' ? 'UA' : 'RU',
                )?.country ?? getTerritoryAt(finalDest.lat, finalDest.lng)
              : getTerritoryAt(finalDest.lat, finalDest.lng);
            if (finalCountry === targetCountry || distToFinalKm <= 80) {
              if (finalNear.distKm <= 105 && finalNear.fullLabel !== excludeCity) {
                return finalNear.fullLabel;
              }
            }
            clampedProbeKm = Math.min(clampedProbeKm, Math.max(18, distToFinalKm - 4));
          } else if (onFinalLeg) {
            // Still far from final destination: only project intermediate cities ahead, never jump to faraway last point
            clampedProbeKm = Math.min(clampedProbeKm, Math.max(25, distToFinalKm - 40));
          }
        }

        const projected = findProjectedCityAlongCourse(
          flt.lat,
          flt.lng,
          flt.bearingDeg,
          targetCountry,
          clampedProbeKm,
          excludeCity,
          !flt.manualSteering,
        );
        if (projected) {
          if (
            !flt.manualSteering &&
            finalNearLabel &&
            projected === finalNearLabel &&
            distToFinalKm > finalRevealKm + 25
          ) {
            return undefined;
          }
          return projected;
        }

        return undefined;
      };

      const sameClusterThreat = (a: ActiveFlight, b: ActiveFlight): boolean => {
        if (a.carrierAircraftId || b.carrierAircraftId) {
          return Boolean(a.carrierAircraftId && a.carrierAircraftId === b.carrierAircraftId);
        }
        if (isShahedMunition(a.munitionId) && isShahedMunition(b.munitionId)) {
          return true;
        }
        return a.munitionId === b.munitionId;
      };

      const buildThreatGroupKey = (
        f: ActiveFlight,
        nearCity?: string,
        targetCity?: string,
        transitOblast?: string,
      ): string => {
        const threatPart = f.carrierAircraftId
          ? `ac:${f.carrierAircraftId}`
          : isShahedMunition(f.munitionId)
            ? `sh:${f.munitionId}`
            : `m:${f.munitionId}`;
        const fromPart = nearCity ? `from:${nearCity}` : '';
        const destPart = targetCity
          ? `city:${targetCity}`
          : transitOblast
            ? `tr:${transitOblast}`
            : `dir:${computeCompassDirectionRu(f.bearingDeg)}`;
        return `${threatPart}|${fromPart}|${destPart}`;
      };

      const buildGroupedTargetsForOblast = (
        oblast: string,
        country: 'UA' | 'RU',
        oblastFlights: ActiveFlight[],
      ): { groups: TelegramTargetGroup[]; sig: string } => {
        const threatFaction: 'UA' | 'RU' = country === 'RU' ? 'UA' : 'RU';
        const buckets = new Map<
          string,
          { group: TelegramTargetGroup; flights: ActiveFlight[] }
        >();
        for (const f of oblastFlights) {
          const nearInfo = findNearestSettlementInfo(f.lat, f.lng, country);
          const nearCity = nearInfo.fullLabel;
          const targetCity = resolveApproachingTargetCity(f, country, nearCity);
          const transitOblast = resolveTransitOblast(f, oblast, threatFaction);
          const key = buildThreatGroupKey(f, nearCity, targetCity, transitOblast);
          const altMode = getFlightAltitudeMode(f);
          const existing = buckets.get(key);
          if (existing) {
            existing.group.count += 1;
            existing.flights.push(f);
            if (!existing.group.nearCity && nearCity) existing.group.nearCity = nearCity;
          } else {
            buckets.set(key, {
              group: {
                munitionId: f.munitionId,
                carrierAircraftId: f.carrierAircraftId,
                count: 1,
                targetCity,
                nearCity,
                transitOblast,
                bearingDeg: f.bearingDeg,
                altitudeMode: altMode,
              },
              flights: [f],
            });
          }
        }
        const entries = Array.from(buckets.entries()).sort((a, b) => {
          if (b[1].group.count !== a[1].group.count) {
            return b[1].group.count - a[1].group.count;
          }
          return a[0].localeCompare(b[0]);
        });
        const sig = entries.map(([k, v]) => `${k}=${v.group.count}`).join(';');
        return { groups: entries.map(([, v]) => v.group), sig };
      };

      const emitTelegramForOblast = (
        flt: ActiveFlight,
        oblast: string,
        raionName: string,
        eventKind: TelegramIntelEventKind,
        forceImmediate = false,
      ) => {
        const fltFaction = resolveFlightFaction(flt);
        const channelMeta = resolveTelegramChannelForRegion(oblast, fltFaction);
        if (!channelMeta || channelMeta.isNational) return;
        // Both Ukrainian and Russian Telegram channels never report their own faction's aircraft/weapons
        if (channelMeta.country === fltFaction) return;
        const targetOblastKey = channelMeta.oblast;
        const isAltitudeEvent =
          eventKind === 'climbed' ||
          eventKind === 'dropped' ||
          eventKind === 'dropped_radar_lost';

        const nearTargetThreshold =
          !flt.lastTelegramTargetCity && flt.totalDistanceKm - flt.coveredKm <= 30;

        // Fast early bailouts before expensive settlement & O(N) flight scans
        if (!forceImmediate && !isAltitudeEvent && !nearTargetThreshold) {
          if (flt.pendingCourseReportAtSec !== undefined) return;
          if (flt.ageSec < 2.3 && flt.totalDistanceKm > 35) return;
          const secSinceLastFast =
            flt.lastTelegramAtSec !== undefined ? flt.ageSec - flt.lastTelegramAtSec : Infinity;
          if (flt.reportedOblasts?.[targetOblastKey] && secSinceLastFast < 1.0) return;
        }

        const altMode = getFlightAltitudeMode(flt);
        const nearInfo = findNearestSettlementInfo(flt.lat, flt.lng, channelMeta.country);
        const nearCity = nearInfo.fullLabel;
        const targetCity = resolveApproachingTargetCity(flt, channelMeta.country, nearCity);
        const transitOblast = resolveTransitOblast(flt, oblast, fltFaction);
        const urgentFinalApproach = Boolean(targetCity && nearTargetThreshold);

        if (!forceImmediate && !isAltitudeEvent && !urgentFinalApproach) {
          if (flt.pendingCourseReportAtSec !== undefined) return;
          if (flt.ageSec < 2.3 && flt.totalDistanceKm > 35) return;
        }

        // Gather all active detected enemy flights currently in this oblast to check if targets split in different directions
        if (!isAltitudeEvent) {
          const oblastFlights = flightsRef.current.filter((f) => {
            if (f.isReturnToBase || f.isInterceptorPatrol || f.isFerryFlight || !isFlightDetected(f)) {
              return false;
            }
            const ff = resolveFlightFaction(f);
            if (ff === channelMeta.country) return false;
            if (f.id !== flt.id && f.ageSec < 2.3 && f.totalDistanceKm > 35) return false;
            const fr = resolveIntelRegionAt(f.lat, f.lng);
            if (!fr) return false;
            const fCh = resolveTelegramChannelForRegion(fr.regionKey, ff);
            return Boolean(fCh && fCh.oblast === targetOblastKey);
          });

          if (oblastFlights.length >= 2) {
            const { groups, sig } = buildGroupedTargetsForOblast(
              targetOblastKey,
              channelMeta.country,
              oblastFlights,
            );
            if (groups.length >= 2) {
              const prevSum = oblastSummaryStateRef.current[targetOblastKey];
              const simNow = simClockSecRef.current;
              const sigChanged = !prevSum || prevSum.sig !== sig;
              const anyNewEntry = oblastFlights.some((f) => !f.reportedOblasts?.[targetOblastKey]);
              const cooldownOk = !prevSum || simNow - prevSum.sentAtSec >= (anyNewEntry ? 1.0 : 2.2);
              const periodicOk = !prevSum || simNow - prevSum.sentAtSec >= 6.0;
              if (!((sigChanged && cooldownOk) || periodicOk)) {
                return;
              }

              oblastSummaryStateRef.current[targetOblastKey] = { sig, sentAtSec: simNow };
              for (const member of oblastFlights) {
                const mNear = findNearestSettlementInfo(member.lat, member.lng, channelMeta.country).fullLabel;
                const mTargetCity = resolveApproachingTargetCity(member, channelMeta.country, mNear);
                const mTransit = resolveTransitOblast(member, oblast, fltFaction);
                member.reportedOblasts = { ...(member.reportedOblasts ?? {}), [targetOblastKey]: true };
                member.lastTelegramAtSec = member.ageSec;
                member.lastTelegramRaion = raionName;
                member.lastTelegramTransitOblast = mTransit;
                member.lastTelegramTargetCity = mTargetCity;
                member.lastSteadyHeadingDeg = member.bearingDeg;
                member.lastTelegramCount = oblastFlights.length;
              }

              callbacksRef.current.onTelegramIntel({
                oblast: targetOblastKey,
                raionName: raionName || undefined,
                munitionId: groups[0].munitionId,
                carrierAircraftId: groups[0].carrierAircraftId,
                targetCity: groups[0].targetCity,
                nearCity: groups[0].nearCity,
                transitOblast: groups[0].transitOblast,
                altitudeMode: groups[0].altitudeMode,
                eventKind: anyNewEntry && eventKind === 'tracking' ? 'entered' : eventKind,
                bearingDeg: groups[0].bearingDeg,
                flightId: `grp_${targetOblastKey}_${Math.round(simNow * 10)}`,
                count: oblastFlights.length,
                groups,
              });
              return;
            }
          }
        }

        // Single-direction cluster (only cluster targets going in the SAME direction / destination)
        const fltKey = buildThreatGroupKey(flt, nearCity, targetCity, transitOblast);
        const cluster: ActiveFlight[] = isAltitudeEvent
          ? [flt]
          : flightsRef.current.filter((f) => {
              if (f.id === flt.id) return true;
              if (f.isReturnToBase || f.isInterceptorPatrol || f.isFerryFlight || !isFlightDetected(f)) {
                return false;
              }
              if (!sameClusterThreat(flt, f)) return false;
              if (haversineDistanceKm(flt.lat, flt.lng, f.lat, f.lng) > 60) return false;
              const fRegion = resolveIntelRegionAt(f.lat, f.lng);
              if (!fRegion) return false;
              const ff = resolveFlightFaction(f);
              const fCh = resolveTelegramChannelForRegion(fRegion.regionKey, ff);
              if (!fCh || fCh.oblast !== targetOblastKey) return false;
              const fNear = findNearestSettlementInfo(f.lat, f.lng, channelMeta.country).fullLabel;
              const fTargetCity = resolveApproachingTargetCity(f, channelMeta.country, fNear);
              const fTransit = resolveTransitOblast(f, fRegion.regionKey, ff);
              if (buildThreatGroupKey(f, fNear, fTargetCity, fTransit) === fltKey) return true;
              const angleDiff = Math.abs(normalizeAngleDeltaDeg(f.bearingDeg - flt.bearingDeg));
              return !targetCity && !fTargetCity && angleDiff <= 45;
            });
        const count = Math.max(1, cluster.length);

        const firstInOblast = !flt.reportedOblasts?.[targetOblastKey];
        const secSinceLast =
          flt.lastTelegramAtSec !== undefined ? flt.ageSec - flt.lastTelegramAtSec : Infinity;
        const raionChanged = flt.lastTelegramRaion !== undefined && flt.lastTelegramRaion !== raionName;
        const transitChanged =
          flt.lastTelegramTransitOblast !== transitOblast && flt.lastTelegramAtSec !== undefined;
        const targetCityChanged = Boolean(targetCity && flt.lastTelegramTargetCity !== targetCity);
        const groupEscalated = !isAltitudeEvent && count > 1 && count > (flt.lastTelegramCount ?? 1);

        if (isAltitudeEvent) {
          // Altitude updates always report promptly
        } else if (forceImmediate) {
          if (secSinceLast < 1.1 && !firstInOblast) return;
        } else if (firstInOblast) {
          // Emit upon entering a new oblast once initial stabilization passes
        } else if (groupEscalated) {
          if (secSinceLast < 1.2) return;
        } else if (targetCityChanged) {
          if (secSinceLast < 1.1) return;
        } else if (raionChanged || transitChanged) {
          if (secSinceLast < 2.4) return;
        } else {
          if (secSinceLast < 4.5) return;
        }

        for (const member of cluster) {
          member.reportedOblasts = { ...(member.reportedOblasts ?? {}), [targetOblastKey]: true };
          member.lastTelegramAtSec = member.ageSec;
          member.lastTelegramRaion = raionName;
          member.lastTelegramTransitOblast = transitOblast;
          member.lastTelegramTargetCity = targetCity;
          member.lastSteadyHeadingDeg = member.bearingDeg;
          member.lastTelegramCount = count;
        }

        callbacksRef.current.onTelegramIntel({
          oblast: targetOblastKey,
          raionName: raionName || undefined,
          munitionId: flt.munitionId,
          carrierAircraftId: flt.carrierAircraftId,
          ferryTargetAirfieldName: flt.ferryTargetAirfieldName,
          isFerryFlight: flt.isFerryFlight,
          isInterceptorPatrol: flt.isInterceptorPatrol,
          targetCity,
          nearCity,
          transitOblast,
          altitudeMode: altMode,
          eventKind: firstInOblast && eventKind === 'tracking' ? 'entered' : eventKind,
          bearingDeg: flt.bearingDeg,
          flightId: flt.id,
          count,
        });
      };

      // A. Update active Shahed, missile, carrier aircraft & airstrike flights along paths (plus A/D manual steering)
      const nextFlights: ActiveFlight[] = [];
      for (const flt of flightsRef.current) {
        const spec = MUNITION_BY_ID[flt.munitionId];
        const carrierSpec = flt.carrierAircraftId
          ? RUSSIAN_AIRCRAFT_BY_ID[flt.carrierAircraftId]
          : null;
        const speedKmPerSec = carrierSpec ? carrierSpec.simSpeedKmPerSec : spec.simSpeedKmPerSec;
        let takeoffSpeedMult = 1;
        if (flt.hasRunwayTakeoff && !flt.isReturnToBase && carrierSpec) {
          const isHeli = Boolean(carrierSpec.isHelicopter);
          const isSlowProp = carrierSpec.id === 'orion';
          if (flt.takeoffCompleted || flt.segmentIndex > 0) {
            flt.takeoffCompleted = true;
            flt.postTakeoffSec = (flt.postTakeoffSec ?? 0) + dt * timeScaleRef.current;
            const climbAccelSec = isHeli
              ? 14.0
              : isSlowProp
                ? 18.0
                : carrierSpec.id === 'tu95'
                  ? 20.0
                  : 24.0;
            const startMult = Math.min(
              0.28,
              Math.max(
                0.03,
                (flt.takeoffExitSpeedKmPerSec ?? (isHeli ? 1.5 : 2.2)) /
                  Math.max(1, speedKmPerSec),
              ),
            );
            const t = Math.max(0, Math.min(1, flt.postTakeoffSec / climbAccelSec));
            const easeIn = Math.pow(t, 2.35);
            takeoffSpeedMult = startMult + (1 - startMult) * easeIn;
          } else {
            takeoffSpeedMult = 0.04;
          }
        }

        if (pendingDetonateFlightIdRef.current === flt.id) {
          pendingDetonateFlightIdRef.current = null;
          if (!spec.isRecon) {
            if (selectedFlightRef.current === flt.id) {
              if (followCamFlightIdRef.current === flt.id) {
                followCamFlightIdRef.current = null;
                callbacksRef.current.onFollowCamChange(false);
              }
              callbacksRef.current.onSelectFlight(null);
            }
            if (spec.noWarhead) {
              decoyPopsRef.current.push({
                id: `nowh_det_${flt.id}_${Date.now()}`,
                lat: flt.lat,
                lng: flt.lng,
                age: 0,
                duration: 2.2,
                isFoam: Boolean(spec.isFoam),
                isRadarDecoy: Boolean(spec.isRadarDecoy),
              });
              callbacksRef.current.onTacticalEvent({
                kind: 'miss',
                munitionId: flt.munitionId,
                detail: `${spec.shortName} · без БЧ (${formatLocationLabel(flt.lat, flt.lng)})`,
              });
              statsDirty = true;
            } else {
              triggerExplosionAt(
                flt.lat,
                flt.lng,
                flt.munitionId,
                resolveStrikeBlastPower(flt.munitionId),
                `exp_${flt.id}`,
                flt.targetBuildingId,
                flt.targetPvoId,
                Boolean(flt.isAiStrike),
                resolveFlightFaction(flt),
              );
            }
            continue;
          }
        }

        flt.ageSec += simDt;
        if (flt.lastSteadyHeadingDeg === undefined) {
          flt.lastSteadyHeadingDeg = flt.bearingDeg;
        }
        const canManualSteer =
          selectedFlightRef.current === flt.id &&
          isManuallySteerableFlight(flt) &&
          !isReadOnlyAiTarget(flt, gameModeRef.current);
        const keySteerDir = (keysHeldRef.current.d ? 1 : 0) - (keysHeldRef.current.a ? 1 : 0);
        const steerDir = canManualSteer
          ? keySteerDir !== 0
            ? keySteerDir
            : mobileSteerDirRef.current
          : 0;
        const keyThrottleDir = (keysHeldRef.current.w ? 1 : 0) - (keysHeldRef.current.s ? 1 : 0);
        const throttleDir = canManualSteer
          ? keyThrottleDir !== 0
            ? keyThrottleDir
            : mobileThrottleDirRef.current
          : 0;
        const keyAltDir = (keysHeldRef.current.q ? 1 : 0) - (keysHeldRef.current.e ? 1 : 0);
        const altDir = canManualSteer
          ? keyAltDir !== 0
            ? keyAltDir
            : mobileAltDirRef.current
          : 0;

        if (flt.uavPhysics && !flt.uavPhysics.crashed && canManualSteer) {
          const uav = flt.uavPhysics;
          if (throttleDir !== 0) {
            uav.manualSpdOverride = true;
            const diving =
              uav.terminalDiveActive ||
              uav.pitchDeg <= -4 ||
              uav.vSpeedMps <= -3.5 ||
              uav.targetAltitudeM < uav.altitudeM - 25;
            const maxSpd = diving ? UAV_MAX_DIVE_SPEED_KMH : UAV_MAX_PISTON_SPEED_KMH;
            uav.targetSpeedKmh = Math.max(0, Math.min(maxSpd, uav.targetSpeedKmh + throttleDir * 68 * dt));
          }
          if (altDir !== 0) {
            uav.manualAltOverride = true;
            flt.climbAtProgress = undefined;
            flt.postClimbAltitudeMode = undefined;
            const altRamp = uav.altitudeM > 500 || uav.targetAltitudeM > 500 ? 280 : 115;
            uav.targetAltitudeM = Math.max(
              0,
              Math.min(UAV_MAX_ALTITUDE_M, uav.targetAltitudeM + altDir * altRamp * dt),
            );
          }
        }

        if (steerDir !== 0) {
          flt.manualSteering = true;
          flt.aiAutonomousHunt = false;
          flt.aiHuntState = undefined;
          flt.reconLoiterRemainingSec = undefined;
          flt.targetBuildingId = undefined;
          flt.targetPvoId = undefined;
          flt.midFlightRedirectDone = true;
          const turnRateDeg = flt.uavPhysics
            ? flt.uavPhysics.isStalled
              ? 18
              : 82
            : isShahedMunition(flt.munitionId)
              ? 105
              : 120;
          flt.bearingDeg =
            (flt.bearingDeg + steerDir * turnRateDeg * timeScaleRef.current * dt + 360) % 360;
          flt.pendingCourseReportAtSec = flt.ageSec + 1.8;
        }

        let uavDesiredHeadingDeltaDeg = steerDir !== 0 ? steerDir * 24 : 0;
        let uavDistToDestKm = Math.max(0, flt.totalDistanceKm - flt.coveredKm);

        let finished = false;
        const isPatrolStillTakingOff = Boolean(
          flt.isInterceptorPatrol &&
            flt.hasRunwayTakeoff &&
            !flt.isReturnToBase &&
            (!flt.takeoffCompleted || flt.segmentIndex < flt.waypoints.length - 2),
        );
        if (flt.isInterceptorPatrol && !flt.isReturnToBase && !isPatrolStillTakingOff) {
          const acSpec = flt.carrierAircraftId
            ? RUSSIAN_AIRCRAFT_BY_ID[flt.carrierAircraftId]
            : null;
          const pCenter = flt.patrolCenter ?? { lat: flt.lat, lng: flt.lng };
          const pRadiusKm = flt.patrolRadiusKm ?? acSpec?.interceptRangeKm ?? 150;
          flt.patrolRemainingSec = Math.max(
            0,
            (flt.patrolRemainingSec ?? 45) - dt * timeScaleRef.current,
          );
          flt.interceptorFireCooldownSec = Math.max(
            0,
            (flt.interceptorFireCooldownSec ?? 0) - dt * timeScaleRef.current,
          );

          // Target scan: helicopters strictly hunt UAVs; air-defense fighters (F-16AM, Mirage 2000-5, Su-35S, MiG-31BM) intercept UAVs & cruise missiles
          const canHitMissiles = Boolean(acSpec?.canInterceptMissiles);
          let nearestThreat: ActiveFlight | null = null;
          let nearestThreatDist = Infinity;
          for (const t of flightsRef.current) {
            if (t.id === flt.id || t.isReturnToBase || t.isInterceptorPatrol || t.carrierAircraftId) {
              continue;
            }
            const tSpec = MUNITION_BY_ID[t.munitionId];
            const isDrone = tSpec.profile === 'prop-drone' || tSpec.profile === 'jet-drone';
            const isCruiseMissile = tSpec.profile === 'cruise';
            if (!isDrone && !(canHitMissiles && isCruiseMissile)) {
              continue;
            }
            if (gameModeRef.current === 'ai') {
              if (Boolean(t.isAiStrike) === Boolean(flt.isAiStrike)) continue;
            } else {
              const friendlyFaction = flt.isAiStrike ? 'RU' : acSpec?.faction ?? 'UA';
              if (tSpec.faction === friendlyFaction) continue;
            }
            const distFromZone = haversineDistanceKm(pCenter.lat, pCenter.lng, t.lat, t.lng);
            const distFromCraft = haversineDistanceKm(flt.lat, flt.lng, t.lat, t.lng);
            const detectRange = canHitMissiles ? 95 : 65;
            if (distFromZone <= pRadiusKm || distFromCraft <= detectRange) {
              if (distFromCraft < nearestThreatDist) {
                nearestThreatDist = distFromCraft;
                nearestThreat = t;
              }
            }
          }

          const isHeli = Boolean(acSpec?.isHelicopter);
          const chasingCruise =
            Boolean(nearestThreat && MUNITION_BY_ID[nearestThreat.munitionId].profile === 'cruise');
          const engageRangeKm = isHeli ? 20 : chasingCruise ? 48 : 36;
          const trailStandoffKm = isHeli ? 13 : chasingCruise ? 24 : 19;

          let moveGoal: RoutePoint;
          if (nearestThreat) {
            flt.chasingDroneFlightId = nearestThreat.id;
            const behindBearing = (nearestThreat.bearingDeg + 180) % 360;
            const trailGoal = computePointAheadKm(
              nearestThreat.lat,
              nearestThreat.lng,
              behindBearing,
              trailStandoffKm,
            );
            if (nearestThreatDist > trailStandoffKm + 8) {
              moveGoal = trailGoal;
            } else {
              // Inside trailing standoff: hold slightly behind target and keep nose angled toward target
              const aheadLead = computePointAheadKm(
                nearestThreat.lat,
                nearestThreat.lng,
                nearestThreat.bearingDeg,
                4,
              );
              moveGoal = nearestThreatDist < trailStandoffKm * 0.72 ? trailGoal : aheadLead;
            }
          } else {
            flt.chasingDroneFlightId = undefined;
            flt.lockOnTargetId = undefined;
            flt.lockOnSec = 0;
            const distFromCenter = haversineDistanceKm(flt.lat, flt.lng, pCenter.lat, pCenter.lng);
            const orbitRadiusKm = isHeli ? 14 : 26;
            if (distFromCenter > orbitRadiusKm + 8) {
              moveGoal = pCenter;
            } else {
              const orbitAngularSpeed = isHeli ? 0.32 : 0.34;
              const orbitAngle =
                ((flt.ageSec * orbitAngularSpeed + (flt.id.charCodeAt(flt.id.length - 1) || 0)) %
                  (Math.PI * 2));
              moveGoal = computePointAheadKm(
                pCenter.lat,
                pCenter.lng,
                (orbitAngle * 180) / Math.PI,
                orbitRadiusKm,
              );
            }
          }

          const distToGoal = haversineDistanceKm(flt.lat, flt.lng, moveGoal.lat, moveGoal.lng);
          const baseCraftSpeed = speedKmPerSec * takeoffSpeedMult;
          const patrolCruiseSpeed = isHeli
            ? Math.max(4.8, baseCraftSpeed * 0.45)
            : Math.max(9.0, baseCraftSpeed * 0.3);
          let desiredSpeed = patrolCruiseSpeed;
          if (nearestThreat) {
            const threatSpeed = MUNITION_BY_ID[nearestThreat.munitionId].simSpeedKmPerSec;
            if (nearestThreatDist > trailStandoffKm + 7) {
              // Accelerate gradually from slow patrol speed to close in from behind
              desiredSpeed = Math.min(
                baseCraftSpeed * 0.94,
                Math.max(threatSpeed * 1.28 + 3.0, patrolCruiseSpeed * 1.35),
              );
            } else if (nearestThreatDist < trailStandoffKm * 0.72) {
              // Maintain realistic standoff distance behind target without overtaking
              desiredSpeed = Math.max(4.5, threatSpeed * 0.84);
            } else {
              // Match the pursued target's speed while trailing behind it
              desiredSpeed = Math.min(baseCraftSpeed, Math.max(6.0, threatSpeed));
            }
          }
          const prevSpeed = flt.currentSpeedKmPerSec ?? patrolCruiseSpeed;
          const speedBlend = 1 - Math.exp(-1.75 * dt * timeScaleRef.current);
          const effectiveSpeed = prevSpeed + (desiredSpeed - prevSpeed) * speedBlend;
          flt.currentSpeedKmPerSec = effectiveSpeed;

          const desiredBearing =
            distToGoal > 0.25
              ? computeBearingDeg(flt.lat, flt.lng, moveGoal.lat, moveGoal.lng)
              : nearestThreat
                ? nearestThreat.bearingDeg
                : (flt.bearingDeg + 55 * timeScaleRef.current * dt) % 360;
          const turnRateDegPerSec = isHeli ? 115 : 88;
          flt.bearingDeg = slewAngleDeg(
            flt.bearingDeg,
            desiredBearing,
            turnRateDegPerSec * timeScaleRef.current * dt,
          );
          flt.visualHeadingDeg = slewAngleDeg(
            flt.visualHeadingDeg,
            flt.bearingDeg,
            (turnRateDegPerSec + 45) * timeScaleRef.current * dt,
          );

          const stepKm = effectiveSpeed * timeScaleRef.current * dt;
          if (stepKm > 0.001) {
            const moved = computePointAheadKm(flt.lat, flt.lng, flt.bearingDeg, stepKm);
            flt.lat = moved.lat;
            flt.lng = moved.lng;
          }
          flt.coveredKm = Math.round(flt.patrolRemainingSec);
          flt.totalDistanceKm = Math.max(1, acSpec?.patrolDurationSec ?? 45);

          // Pursue at trailing distance & hold lock-on briefly to aim before firing
          if (nearestThreat) {
            const aimBearing = computeBearingDeg(
              flt.lat,
              flt.lng,
              nearestThreat.lat,
              nearestThreat.lng,
            );
            const aimDiffDeg = Math.abs(normalizeAngleDeltaDeg(flt.visualHeadingDeg - aimBearing));
            if (flt.lockOnTargetId !== nearestThreat.id) {
              flt.lockOnTargetId = nearestThreat.id;
              flt.lockOnSec = 0;
            }
            if (nearestThreatDist <= engageRangeKm && aimDiffDeg <= 46) {
              flt.lockOnSec = (flt.lockOnSec ?? 0) + dt * timeScaleRef.current;
            } else if (nearestThreatDist > engageRangeKm + 4) {
              flt.lockOnSec = 0;
            }
          }

          const requiredLockSec = isHeli ? 1.55 : 1.45;
          flt.heliBulletTimerSec = Math.max(
            0,
            (flt.heliBulletTimerSec ?? 0) - dt * timeScaleRef.current,
          );
          if (
            nearestThreat &&
            nearestThreatDist <= engageRangeKm &&
            (flt.lockOnSec ?? 0) >= requiredLockSec &&
            (flt.interceptorFireCooldownSec ?? 0) <= 0 &&
            (flt.interceptorAmmo ?? 0) > 0 &&
            (!isHeli || (flt.heliBurstRemaining ?? 0) <= 0)
          ) {
            if (isHeli) {
              flt.heliBurstRemaining = 9;
              flt.heliBurstTargetId = nearestThreat.id;
              flt.heliBulletTimerSec = 0;
              flt.interceptorAmmo = Math.max(0, (flt.interceptorAmmo ?? 1) - 1);
              flt.interceptorFireCooldownSec = 4.6;
              flt.lockOnSec = 0;
            } else {
              const shotBearing = computeBearingDeg(flt.lat, flt.lng, nearestThreat.lat, nearestThreat.lng);
              const exitPt = computePointAheadKm(flt.lat, flt.lng, shotBearing, 0.45);
              interceptorsRef.current.push({
                id: `sam_air_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
                pvoId: flt.id,
                airDefenseId: 'iris-t',
                targetFlightId: nearestThreat.id,
                lat: exitPt.lat,
                lng: exitPt.lng,
                bearingDeg: shotBearing,
                visualHeadingDeg: shotBearing,
                speedKmPerSec: canHitMissiles ? 54 : 44,
                isGun: false,
                isAi: Boolean(flt.isAiStrike),
                isFromAircraft: true,
                munitionId: acSpec?.missileId,
                accentColor: acSpec?.accentColor ?? '#38BDF8',
                trail: [{ lat: flt.lat, lng: flt.lng }, exitPt],
                ageSec: 0,
              });
              flt.interceptorAmmo = Math.max(0, (flt.interceptorAmmo ?? 1) - 1);
              flt.interceptorFireCooldownSec = 4.4;
              flt.lockOnSec = 0;
              soundFx.playSamLaunch(false, false);
            }
          }

          if (isHeli && (flt.heliBurstRemaining ?? 0) > 0) {
            const burstTarget =
              flightsRef.current.find((f) => f.id === flt.heliBurstTargetId) ?? nearestThreat;
            const burstDist = burstTarget
              ? haversineDistanceKm(flt.lat, flt.lng, burstTarget.lat, burstTarget.lng)
              : Infinity;
            if (!burstTarget || burstDist > engageRangeKm + 6) {
              flt.heliBurstRemaining = 0;
              flt.heliBurstTargetId = undefined;
            } else if ((flt.heliBulletTimerSec ?? 0) <= 0) {
              const baseBearing = computeBearingDeg(
                flt.lat,
                flt.lng,
                burstTarget.lat,
                burstTarget.lng,
              );
              const spreadBearing =
                (baseBearing + (Math.random() - 0.5) * 4.2 + 360) % 360;
              const muzzlePt = computePointAheadKm(flt.lat, flt.lng, flt.visualHeadingDeg, 0.35);
              interceptorsRef.current.push({
                id: `sam_air_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
                pvoId: flt.id,
                airDefenseId: 'mg-pickup',
                targetFlightId: burstTarget.id,
                lat: muzzlePt.lat,
                lng: muzzlePt.lng,
                bearingDeg: spreadBearing,
                visualHeadingDeg: spreadBearing,
                speedKmPerSec: 26,
                isGun: true,
                isAi: Boolean(flt.isAiStrike),
                isFromAircraft: true,
                isHeliBullet: true,
                accentColor: acSpec?.accentColor ?? '#FACC15',
                trail: [{ lat: muzzlePt.lat, lng: muzzlePt.lng }],
                ageSec: 0,
              });
              pvoLaunchFlashesRef.current.push({
                id: `hflash_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
                airDefenseId: 'mg-pickup',
                lat: muzzlePt.lat,
                lng: muzzlePt.lng,
                angleDeg: spreadBearing,
                age: 0,
                duration: 0.16,
                isGun: true,
                isSmallBullet: true,
                accentColor: acSpec?.accentColor ?? '#FACC15',
              });
              if ((flt.heliBurstRemaining ?? 0) % 2 === 1) {
                soundFx.playSamLaunch(true, true);
              }
              flt.heliBurstRemaining = Math.max(0, (flt.heliBurstRemaining ?? 1) - 1);
              flt.heliBulletTimerSec = 0.065;
            }
          }

          if (flt.patrolRemainingSec <= 0 || (flt.interceptorAmmo ?? 0) <= 0) {
            flt.isReturnToBase = true;
            const homeAf = airfieldsRef.current.find((a) => a.id === flt.airfieldId);
            if (homeAf) {
              const rtb = computeAirfieldRtbWaypoints(
                mapRef.current,
                homeAf,
                flt.lat,
                flt.lng,
                flt.bearingDeg,
              );
              const rPath = rtb.waypoints;
              flt.hasRunwayLanding = rtb.hasRunwayLanding;
              flt.waypoints = rPath;
              flt.rawWaypoints = rPath;
              flt.segmentIndex = 0;
              flt.segmentProgress = 0;
              flt.coveredKm = 0;
              flt.totalDistanceKm = Math.max(1, computeRouteLengthKm(rPath));
              flt.bearingDeg = computeBearingDeg(
                rPath[0].lat,
                rPath[0].lng,
                rPath[1].lat,
                rPath[1].lng,
              );
            } else {
              finished = true;
            }
          }
        } else if (flt.manualSteering) {
          const flownBefore = flt.lifetimeFlownKm ?? flt.coveredKm;
          const flightKabMaxKm = !flt.carrierAircraftId && !flt.isInterceptorPatrol ? spec.maxRangeKm : undefined;
          const uavSpeedMult = flt.uavPhysics
            ? (flt.uavPhysics.speedKmh / Math.max(120, spec.realSpeedKmh || 180)) *
              (flt.uavPhysics.isStalled
                ? Math.max(0.35, Math.cos((Math.abs(flt.uavPhysics.pitchDeg) * Math.PI) / 180))
                : 1)
            : 1;
          let stepKm = speedKmPerSec * uavSpeedMult * timeScaleRef.current * dt;
          if (flightKabMaxKm) {
            const remRangeKm = Math.max(0, flightKabMaxKm - flownBefore);
            if (stepKm >= remRangeKm) {
              stepKm = remRangeKm;
              finished = true;
            }
          }
          let nextPt = computePointAheadKm(flt.lat, flt.lng, flt.bearingDeg, stepKm);
          if (
            getTerritoryAt(nextPt.lat, nextPt.lng) === null &&
            !isBlackOrAzovSeaPoint(nextPt.lat, nextPt.lng)
          ) {
            flt.bearingDeg = (flt.bearingDeg + 145) % 360;
            nextPt = computePointAheadKm(flt.lat, flt.lng, flt.bearingDeg, stepKm);
          }
          flt.lat = nextPt.lat;
          flt.lng = nextPt.lng;
          flt.lifetimeFlownKm = flownBefore + stepKm;
          if (flightKabMaxKm) {
            flt.coveredKm = flt.lifetimeFlownKm;
            flt.totalDistanceKm = flightKabMaxKm;
          } else {
            flt.coveredKm += stepKm;
            flt.totalDistanceKm = 60;
          }
          const lookKm = flightKabMaxKm
            ? Math.max(1, Math.min(60, flightKabMaxKm - flt.lifetimeFlownKm))
            : 60;
          const lookAhead = computePointAheadKm(flt.lat, flt.lng, flt.bearingDeg, lookKm);
          flt.waypoints = [{ lat: flt.lat, lng: flt.lng }, lookAhead];
          flt.rawWaypoints = flt.waypoints;
          flt.segmentIndex = 0;
          flt.segmentProgress = 0;
          const manualVisBearing = computeVisualBearingDeg(flt.lat, flt.lng, lookAhead.lat, lookAhead.lng, flt.lat);
          flt.visualHeadingDeg = slewAngleDeg(
            flt.visualHeadingDeg,
            manualVisBearing,
            560 * timeScaleRef.current * dt,
          );

          if (!spec.isRecon) {
            for (const b of buildingsRef.current) {
              if (b.hp <= 0) continue;
              if (haversineDistanceKm(flt.lat, flt.lng, b.lat, b.lng) <= 2.6) {
                flt.targetBuildingId = b.id;
                finished = true;
                break;
              }
            }
            if (!finished) {
              for (const p of airDefensesRef.current) {
                if (p.hp <= 0 || AIR_DEFENSE_BY_ID[p.airDefenseId].isRadar) continue;
                const m = mobilePvoStateRef.current[p.id];
                const pLat = m ? m.lat : p.lat;
                const pLng = m ? m.lng : p.lng;
                if (haversineDistanceKm(flt.lat, flt.lng, pLat, pLng) <= 2.6) {
                  flt.targetPvoId = p.id;
                  finished = true;
                  break;
                }
              }
            }
          }
        } else {
          const isTakeoffRoll = Boolean(
            flt.hasRunwayTakeoff &&
              !flt.takeoffCompleted &&
              !flt.isReturnToBase &&
              flt.segmentIndex === 0,
          );
          const isLandingRoll = Boolean(
            flt.hasRunwayLanding &&
              (flt.isReturnToBase || flt.isFerryFlight) &&
              flt.waypoints.length >= 2 &&
              flt.segmentIndex === flt.waypoints.length - 2,
          );

          if (isTakeoffRoll || isLandingRoll) {
            const rollAfId = isLandingRoll
              ? flt.ferryTargetAirfieldId ?? flt.airfieldId
              : flt.airfieldId;
            const homeAf = rollAfId
              ? airfieldsRef.current.find((af) => af.id === rollAfId)
              : undefined;
            if (homeAf && flt.waypoints.length >= flt.segmentIndex + 2) {
              const segA = flt.waypoints[flt.segmentIndex];
              const segB = flt.waypoints[flt.segmentIndex + 1];
              const afPt = projectPt(homeAf.lat, homeAf.lng);
              const ux = Math.cos(AIRFIELD_RUNWAY_TILT_RAD);
              const uy = Math.sin(AIRFIELD_RUNWAY_TILT_RAD);
              const thrOffset = getAirfieldRunwayHalfLengthPx(zoomNow, buildingScaleRef.current) * 0.86;
              const oldA = projectPt(segA.lat, segA.lng);
              const oldB = projectPt(segB.lat, segB.lng);
              const dir = (oldB.x - oldA.x) * ux + (oldB.y - oldA.y) * uy >= 0 ? 1 : -1;
              if (isTakeoffRoll) {
                const liveEntryLL = map.containerPointToLatLng(
                  L.point(afPt.x - dir * ux * thrOffset, afPt.y - dir * uy * thrOffset),
                );
                const liveExitLL = map.containerPointToLatLng(
                  L.point(afPt.x + dir * ux * thrOffset, afPt.y + dir * uy * thrOffset),
                );
                flt.waypoints[0] = { lat: liveEntryLL.lat, lng: liveEntryLL.lng };
                flt.waypoints[1] = { lat: liveExitLL.lat, lng: liveExitLL.lng };
              } else {
                const liveTdLL = map.containerPointToLatLng(
                  L.point(afPt.x - dir * ux * thrOffset, afPt.y - dir * uy * thrOffset),
                );
                const liveRollLL = map.containerPointToLatLng(
                  L.point(
                    afPt.x + dir * ux * (thrOffset * 0.82),
                    afPt.y + dir * uy * (thrOffset * 0.82),
                  ),
                );
                flt.waypoints[flt.segmentIndex] = { lat: liveTdLL.lat, lng: liveTdLL.lng };
                flt.waypoints[flt.segmentIndex + 1] = { lat: liveRollLL.lat, lng: liveRollLL.lng };
              }
            }
            const a = flt.waypoints[flt.segmentIndex];
            const b = flt.waypoints[flt.segmentIndex + 1];
            if (!a || !b) {
              if (flt.isInterceptorPatrol && !flt.isReturnToBase) {
                flt.takeoffCompleted = true;
              } else {
                finished = true;
              }
            } else {
              const segKm = haversineDistanceKm(a.lat, a.lng, b.lat, b.lng);
              const isHeli = Boolean(carrierSpec?.isHelicopter);
              const isSlowProp = carrierSpec?.id === 'orion';
              if (segKm < 0.05) {
                if (isTakeoffRoll && flt.segmentIndex + 2 < flt.waypoints.length) {
                  flt.takeoffCompleted = true;
                  flt.postTakeoffSec = flt.postTakeoffSec ?? 0;
                  flt.segmentIndex += 1;
                  flt.segmentProgress = 0;
                  const nextA = flt.waypoints[flt.segmentIndex];
                  const nextB = flt.waypoints[flt.segmentIndex + 1];
                  flt.bearingDeg = computeBearingDeg(nextA.lat, nextA.lng, nextB.lat, nextB.lng);
                } else if (flt.isInterceptorPatrol && !flt.isReturnToBase) {
                  flt.takeoffCompleted = true;
                  flt.postTakeoffSec = flt.postTakeoffSec ?? 0;
                  flt.segmentProgress = 1;
                } else {
                  flt.segmentProgress = 1;
                  finished = true;
                }
              } else {
                const durSec = isTakeoffRoll
                  ? isHeli
                    ? 3.2
                    : isSlowProp
                      ? 3.6
                      : 4.2
                  : isHeli
                    ? 1.25
                    : 1.65;
                const accelFactor = isTakeoffRoll
                  ? 0.04 + 1.42 * Math.pow(flt.segmentProgress, 1.8)
                  : Math.max(0.24, 1.32 - 1.05 * flt.segmentProgress);
                const progressStep = (accelFactor / durSec) * timeScaleRef.current * dt;
                if (flt.segmentProgress + progressStep >= 1) {
                  const consumedKm = (1 - flt.segmentProgress) * segKm;
                  flt.coveredKm += consumedKm;
                  flt.lifetimeFlownKm = (flt.lifetimeFlownKm ?? 0) + consumedKm;
                  if (isTakeoffRoll) {
                    flt.takeoffExitSpeedKmPerSec = Math.max(
                      0.45,
                      Math.min(speedKmPerSec * 0.28, (accelFactor / durSec) * segKm),
                    );
                  }
                  if (isTakeoffRoll && flt.segmentIndex + 2 < flt.waypoints.length) {
                    flt.takeoffCompleted = true;
                    flt.postTakeoffSec = flt.postTakeoffSec ?? 0;
                    flt.segmentIndex += 1;
                    flt.segmentProgress = 0;
                    const nextA = flt.waypoints[flt.segmentIndex];
                    const nextB = flt.waypoints[flt.segmentIndex + 1];
                    flt.bearingDeg = computeBearingDeg(nextA.lat, nextA.lng, nextB.lat, nextB.lng);
                    flt.trail.push({ lat: nextA.lat, lng: nextA.lng });
                    if (flt.trail.length > 64) flt.trail.shift();
                  } else if (flt.isInterceptorPatrol && !flt.isReturnToBase) {
                    flt.takeoffCompleted = true;
                    flt.postTakeoffSec = flt.postTakeoffSec ?? 0;
                    flt.segmentProgress = 1;
                  } else {
                    flt.segmentProgress = 1;
                    finished = true;
                  }
                } else {
                  flt.segmentProgress += progressStep;
                  const stepKm = progressStep * segKm;
                  flt.coveredKm += stepKm;
                  flt.lifetimeFlownKm = (flt.lifetimeFlownKm ?? 0) + stepKm;
                  flt.bearingDeg = computeBearingDeg(a.lat, a.lng, b.lat, b.lng);
                }
              }
            }
          } else if (!flt.isAiStrike && spec.isRecon && flt.reconLoiterRemainingSec !== undefined) {
            flt.reconLoiterRemainingSec -= dt * timeScaleRef.current;
            const orbitCenter =
              flt.waypoints[flt.waypoints.length - 1] ?? { lat: flt.lat, lng: flt.lng };
            const orbitRadiusKm = 14;
            const distFromCenter = Math.max(
              0.2,
              haversineDistanceKm(orbitCenter.lat, orbitCenter.lng, flt.lat, flt.lng),
            );
            const radialBearing = computeBearingDeg(
              orbitCenter.lat,
              orbitCenter.lng,
              flt.lat,
              flt.lng,
            );
            const pullGain = Math.max(-28, Math.min(28, (distFromCenter - orbitRadiusKm) * 3.5));
            const desiredBearing = (radialBearing + 90 + pullGain + 360) % 360;
            uavDesiredHeadingDeltaDeg = normalizeAngleDeltaDeg(desiredBearing - flt.bearingDeg);
            uavDistToDestKm = 25;
            flt.bearingDeg = slewAngleDeg(
              flt.bearingDeg,
              desiredBearing,
              (flt.uavPhysics ? (flt.uavPhysics.isStalled ? 12 : 48) : 115) * timeScaleRef.current * dt,
            );
            const uavReconMult = flt.uavPhysics
              ? (flt.uavPhysics.speedKmh / Math.max(120, spec.realSpeedKmh || 140)) *
                (flt.uavPhysics.isStalled ? 0.55 : 1)
              : 1;
            const stepKm = speedKmPerSec * uavReconMult * timeScaleRef.current * dt;
            const rad = (flt.bearingDeg * Math.PI) / 180;
            const dLat = (Math.cos(rad) * stepKm) / 111.32;
            const dLng =
              (Math.sin(rad) * stepKm) /
              (111.32 * Math.max(0.2, Math.cos((flt.lat * Math.PI) / 180)));
            flt.lat += dLat;
            flt.lng += dLng;
            flt.coveredKm += stepKm;
            flt.lifetimeFlownKm = (flt.lifetimeFlownKm ?? 0) + stepKm;
            flt.visualHeadingDeg = slewAngleDeg(
              flt.visualHeadingDeg,
              flt.bearingDeg,
              320 * timeScaleRef.current * dt,
            );
            const lastTr = flt.trail[flt.trail.length - 1];
            if (!lastTr || haversineDistanceKm(lastTr.lat, lastTr.lng, flt.lat, flt.lng) > 3.5) {
              flt.trail.push({ lat: flt.lat, lng: flt.lng });
              if (flt.trail.length > 64) flt.trail.shift();
            }
            if (
              flt.reconLoiterRemainingSec <= 0 ||
              (spec.maxRangeKm && (flt.lifetimeFlownKm ?? flt.coveredKm) >= spec.maxRangeKm)
            ) {
              finished = true;
            }
          } else {
            // Dynamic mid-flight forward PVO avoidance (dodges newly discovered or moving enemy PVOs)
            if (
              flt.aiEvadePvo &&
              !flt.manualSteering &&
              !flt.isReturnToBase &&
              !flt.isFerryFlight &&
              !flt.isInterceptorPatrol &&
              flt.ageSec >= (flt.nextDynamicEvadeAtSec ?? 0.28) &&
              flt.waypoints.length - flt.segmentIndex >= 2
            ) {
              flt.nextDynamicEvadeAtSec = flt.ageSec + 0.28;
              const livePvosDyn = getLivePvosForPlanner(
                airDefensesRef.current,
                mobilePvoStateRef.current,
                gameModeRef.current,
              );
              const dynCircles = buildThreateningPvoCircles(
                {
                  id: flt.launcherId,
                  lat: flt.lat,
                  lng: flt.lng,
                  munitionId: flt.munitionId,
                  isAi: flt.isAiStrike,
                },
                livePvosDyn,
                gameModeRef.current,
              );
              const remainingWps = flt.waypoints.slice(flt.segmentIndex + 1);
              const remRangeDyn =
                !flt.carrierAircraftId && spec.maxRangeKm
                  ? Math.max(8, spec.maxRangeKm - (flt.lifetimeFlownKm ?? flt.coveredKm))
                  : undefined;
              const dynTail = computeDynamicMidFlightBypass(
                { lat: flt.lat, lng: flt.lng },
                remainingWps,
                dynCircles,
                spec.maxRangeKm,
                remRangeDyn,
                flt.preferEvadeSide,
                Boolean(flt.autoEvadeRoute),
              );
              if (dynTail && dynTail.length >= 1) {
                const newPath = buildSmoothRoute([{ lat: flt.lat, lng: flt.lng }, ...dynTail]);
                flt.waypoints = newPath;
                flt.segmentIndex = 0;
                flt.segmentProgress = 0;
                flt.totalDistanceKm = flt.coveredKm + computeRouteLengthKm(newPath);
                if (newPath.length >= 2 && !flt.uavPhysics) {
                  flt.bearingDeg = computeBearingDeg(
                    newPath[0].lat,
                    newPath[0].lng,
                    newPath[1].lat,
                    newPath[1].lng,
                  );
                }
              }
            }

            if (flt.uavPhysics && !flt.carrierAircraftId && !flt.isInterceptorPatrol) {
              const uav = flt.uavPhysics;
              const finalWp = flt.waypoints[flt.waypoints.length - 1] ?? { lat: flt.lat, lng: flt.lng };
              const distToFinalKm = haversineDistanceKm(flt.lat, flt.lng, finalWp.lat, finalWp.lng);
              uavDistToDestKm = distToFinalKm;

              const lookaheadKm =
                distToFinalKm <= 2.4
                  ? 0.35
                  : distToFinalKm <= 8.0
                    ? 1.2
                    : Math.max(1.5, Math.min(4.5, speedKmPerSec * 2.1));
              const pursuit = computePurePursuitGoal(
                { lat: flt.lat, lng: flt.lng },
                flt.waypoints,
                flt.segmentIndex,
                lookaheadKm,
              );
              flt.segmentIndex = pursuit.nextSegIndex;
              const desiredBearing =
                distToFinalKm <= 0.6
                  ? computeBearingDeg(flt.lat, flt.lng, finalWp.lat, finalWp.lng)
                  : computeBearingDeg(flt.lat, flt.lng, pursuit.goal.lat, pursuit.goal.lng);
              uavDesiredHeadingDeltaDeg = normalizeAngleDeltaDeg(desiredBearing - flt.bearingDeg);

              const maxMapTurnRateDegPerSec = uav.isStalled
                ? 10
                : distToFinalKm <= 3.0
                  ? 88
                  : 38;
              flt.bearingDeg = slewAngleDeg(
                flt.bearingDeg,
                desiredBearing,
                maxMapTurnRateDegPerSec * simDt,
              );

              const nominalRealKmh = Math.max(120, spec.realSpeedKmh || 180);
              const uavSpeedMult =
                (uav.speedKmh / nominalRealKmh) *
                (uav.isStalled
                  ? Math.max(0.35, Math.cos((Math.abs(uav.pitchDeg) * Math.PI) / 180))
                  : 1);
              let stepKm = speedKmPerSec * uavSpeedMult * simDt;
              const flightKabMaxKm = spec.maxRangeKm;
              if (flightKabMaxKm) {
                const flownBefore = flt.lifetimeFlownKm ?? flt.coveredKm;
                const remRangeKm = Math.max(0, flightKabMaxKm - flownBefore);
                if (stepKm >= remRangeKm) {
                  stepKm = remRangeKm;
                  finished = true;
                }
              }
              if (!finished && distToFinalKm <= Math.max(0.45, stepKm * 1.15)) {
                flt.lat = finalWp.lat;
                flt.lng = finalWp.lng;
                flt.coveredKm += distToFinalKm;
                flt.lifetimeFlownKm = (flt.lifetimeFlownKm ?? 0) + distToFinalKm;
                flt.segmentIndex = Math.max(0, flt.waypoints.length - 2);
                flt.segmentProgress = 1;
                finished = true;
              } else if (stepKm > 0) {
                const moved = computePointAheadKm(flt.lat, flt.lng, flt.bearingDeg, stepKm);
                const prevLat = flt.lat;
                const prevLng = flt.lng;
                flt.lat = moved.lat;
                flt.lng = moved.lng;
                flt.coveredKm += stepKm;
                flt.lifetimeFlownKm = (flt.lifetimeFlownKm ?? 0) + stepKm;
                const lastTr = flt.trail[flt.trail.length - 1];
                if (!lastTr || haversineDistanceKm(lastTr.lat, lastTr.lng, flt.lat, flt.lng) > 3.2) {
                  flt.trail.push({ lat: flt.lat, lng: flt.lng });
                  if (flt.trail.length > 64) flt.trail.shift();
                }
                const targetVisualHeading = computeVisualBearingDeg(
                  prevLat,
                  prevLng,
                  flt.lat,
                  flt.lng,
                  flt.lat,
                );
                flt.visualHeadingDeg = slewAngleDeg(
                  flt.visualHeadingDeg,
                  targetVisualHeading,
                  220 * timeScaleRef.current * dt,
                );
              }
            } else {
              const flightKabMaxKm = !flt.carrierAircraftId && !flt.isInterceptorPatrol ? spec.maxRangeKm : undefined;
              const patrolTransitMult =
                flt.isInterceptorPatrol && !flt.isReturnToBase
                  ? carrierSpec?.isHelicopter
                    ? 0.56
                    : 0.4
                  : 1;
              let ballisticPhaseMult = 1;
              if (spec.profile === 'ballistic' && flt.totalDistanceKm > 0.1) {
                const prog = Math.max(0, Math.min(1, flt.coveredKm / flt.totalDistanceKm));
                ballisticPhaseMult =
                  0.8 +
                  0.26 * Math.sin(Math.min(1, prog * 1.45) * Math.PI * 0.5) +
                  Math.pow(prog, 2.2) * 1.15;
              }
              const cruiseStepSpeed =
                speedKmPerSec * takeoffSpeedMult * patrolTransitMult * ballisticPhaseMult;
              if (flt.isInterceptorPatrol && !flt.isReturnToBase) {
                flt.currentSpeedKmPerSec = cruiseStepSpeed;
              }
              let remainingStepKm = cruiseStepSpeed * timeScaleRef.current * dt;
              if (flightKabMaxKm) {
                const flownBefore = flt.lifetimeFlownKm ?? flt.coveredKm;
                const remRangeKm = Math.max(0, flightKabMaxKm - flownBefore);
                if (remainingStepKm >= remRangeKm) {
                  remainingStepKm = remRangeKm;
                }
              }

              while (remainingStepKm > 0 && !finished) {
                const a = flt.waypoints[flt.segmentIndex];
                const b = flt.waypoints[flt.segmentIndex + 1];
                if (!a || !b) {
                  if (flt.isInterceptorPatrol && !flt.isReturnToBase) {
                    flt.takeoffCompleted = true;
                  } else {
                    finished = true;
                  }
                  break;
                }
                const segKm = haversineDistanceKm(a.lat, a.lng, b.lat, b.lng);
                if (segKm < 0.02) {
                  if (flt.segmentIndex + 2 < flt.waypoints.length) {
                    flt.segmentIndex += 1;
                    flt.segmentProgress = 0;
                  } else if (flt.isInterceptorPatrol && !flt.isReturnToBase) {
                    flt.segmentProgress = 1;
                    flt.takeoffCompleted = true;
                    remainingStepKm = 0;
                  } else {
                    flt.segmentProgress = 1;
                    finished = true;
                  }
                  continue;
                }
                const progressStep = remainingStepKm / segKm;

                if (flt.segmentProgress + progressStep >= 1) {
                  const consumedKm = (1 - flt.segmentProgress) * segKm;
                  remainingStepKm -= consumedKm;
                  flt.coveredKm += consumedKm;
                  flt.lifetimeFlownKm = (flt.lifetimeFlownKm ?? 0) + consumedKm;

                  if (flt.segmentIndex + 2 < flt.waypoints.length) {
                    flt.segmentIndex += 1;
                    flt.segmentProgress = 0;
                    const nextA = flt.waypoints[flt.segmentIndex];
                    const nextB = flt.waypoints[flt.segmentIndex + 1];
                    flt.bearingDeg = computeBearingDeg(nextA.lat, nextA.lng, nextB.lat, nextB.lng);
                    flt.trail.push({ lat: nextA.lat, lng: nextA.lng });
                    if (flt.trail.length > 64) flt.trail.shift();
                    // Stop advancing into final landing rollout so deceleration ticks smoothly from threshold
                    if (
                      (flt.isReturnToBase || flt.isFerryFlight) &&
                      flt.hasRunwayLanding &&
                      flt.segmentIndex === flt.waypoints.length - 2
                    ) {
                      remainingStepKm = 0;
                    }
                  } else if (flt.isInterceptorPatrol && !flt.isReturnToBase) {
                    flt.segmentProgress = 1;
                    flt.takeoffCompleted = true;
                    remainingStepKm = 0;
                  } else {
                    flt.segmentProgress = 1;
                    finished = true;
                  }
                } else {
                  flt.segmentProgress += progressStep;
                  flt.coveredKm += remainingStepKm;
                  flt.lifetimeFlownKm = (flt.lifetimeFlownKm ?? 0) + remainingStepKm;
                  remainingStepKm = 0;
                  flt.bearingDeg = computeBearingDeg(a.lat, a.lng, b.lat, b.lng);
                }

                if (flightKabMaxKm && (flt.lifetimeFlownKm ?? flt.coveredKm) >= flightKabMaxKm) {
                  finished = true;
                  break;
                }
              }
            }
          }

          if (!flt.reconLoiterRemainingSec && !flt.uavPhysics) {
            const pos = getFlightCurrentPosition(flt);
            flt.lat = pos.lat;
            flt.lng = pos.lng;

            // Align visual heading to Web Mercator segment vector so targets never fly sideways
            const segA = flt.waypoints[flt.segmentIndex];
            const segB = flt.waypoints[flt.segmentIndex + 1];
            const targetVisualHeading =
              segA && segB
                ? computeVisualBearingDeg(segA.lat, segA.lng, segB.lat, segB.lng, flt.lat)
                : flt.bearingDeg;

            // Smooth aerodynamic banking for carrier aircraft; crisp slewing for missiles/drones
            const turnRateDegPerSec =
              (flt.carrierAircraftId || flt.munitionId === 'su57-kab' ? 120 : 980) *
              timeScaleRef.current;
            flt.visualHeadingDeg = slewAngleDeg(
              flt.visualHeadingDeg,
              targetVisualHeading,
              turnRateDegPerSec * dt,
            );
          }
        }

        // Step flying-wing UAV aerodynamics (launch, cruise, stall, dive inertia, ground impact)
        if (flt.uavPhysics && !flt.carrierAircraftId && !flt.isInterceptorPatrol) {
          const uav = flt.uavPhysics;
          const prevAltMode = getFlightAltitudeMode(flt);
          stepUavAutopilot(uav, {
            simDt,
            ageSec: flt.ageSec,
            distToDestKm: uavDistToDestKm,
            desiredHeadingDeltaDeg: uavDesiredHeadingDeltaDeg,
            isRecon: Boolean(spec.isRecon),
            isManualSteering: Boolean(flt.manualSteering),
            holdingClimbOrDescend: altDir !== 0,
          });
          const syncedAltMode = altitudeMetersToMode(uav.altitudeM);
          flt.altitudeMode = syncedAltMode;
          flt.lowAltitude = syncedAltMode !== 'normal';
          if (!flt.isReturnToBase && prevAltMode !== syncedAltMode) {
            if (syncedAltMode === 'ultra-low' && prevAltMode !== 'ultra-low') {
              flt.pendingTelegramEvent = 'dropped_radar_lost';
              forceAlertUpdateRef.current = true;
            } else if (prevAltMode === 'ultra-low' && syncedAltMode !== 'ultra-low') {
              flt.pendingTelegramEvent = 'climbed';
              forceAlertUpdateRef.current = true;
            }
          }

          if (uav.crashed) {
            if (selectedFlightRef.current === flt.id) {
              if (followCamFlightIdRef.current === flt.id) {
                followCamFlightIdRef.current = null;
                callbacksRef.current.onFollowCamChange(false);
              }
              callbacksRef.current.onSelectFlight(buildSelectedFlightInfo(flt, timeScaleRef.current, langPropRef.current));
            }
            if (spec.noWarhead) {
              decoyPopsRef.current.push({
                id: `crash_nowh_${flt.id}_${Date.now()}`,
                lat: flt.lat,
                lng: flt.lng,
                age: 0,
                duration: 2.2,
                isFoam: Boolean(spec.isFoam),
                isRadarDecoy: Boolean(spec.isRadarDecoy),
              });
              callbacksRef.current.onTacticalEvent({
                kind: 'miss',
                munitionId: flt.munitionId,
                detail: `${spec.shortName} · столкновение с землёй (${uav.crashReason === 'stall' ? 'сваливание' : 'пикирование'}, ALT: 0 м)`,
              });
              statsDirty = true;
            } else {
              const crashHitBuilding = buildingsRef.current.find(
                (b) => b.hp > 0 && haversineDistanceKm(flt.lat, flt.lng, b.lat, b.lng) <= spec.blastRadiusKm + 1.5,
              );
              const crashHitPvo = !crashHitBuilding
                ? airDefensesRef.current.find((p) => {
                    if (p.hp <= 0 || AIR_DEFENSE_BY_ID[p.airDefenseId].isRadar) return false;
                    const m = mobilePvoStateRef.current[p.id];
                    const pLat = m ? m.lat : p.lat;
                    const pLng = m ? m.lng : p.lng;
                    return haversineDistanceKm(flt.lat, flt.lng, pLat, pLng) <= spec.blastRadiusKm + 1.5;
                  })
                : undefined;
              triggerExplosionAt(
                flt.lat,
                flt.lng,
                flt.munitionId,
                resolveStrikeBlastPower(flt.munitionId),
                `exp_crash_${flt.id}`,
                crashHitBuilding?.id,
                crashHitPvo?.id,
                Boolean(flt.isAiStrike),
                resolveFlightFaction(flt),
              );
              if (uav.crashReason === 'stall') {
                callbacksRef.current.onTacticalEvent({
                  kind: 'impact',
                  munitionId: flt.munitionId,
                  detail: `${spec.shortName} · сваливание и падение (${formatLocationLabel(flt.lat, flt.lng)}) · ALT: 0 м`,
                });
              }
            }
            continue;
          }
        }

        // When carrier aircraft (MiG-31K, Tu-95MS, Tu-22M3, Tu-160, Su-57) reaches Step 1 launch point,
        // fire its onboard missile salvo toward the Step 2 target & return to its home airfield
        if (
          finished &&
          flt.carrierAircraftId &&
          !flt.isInterceptorPatrol &&
          !flt.isFerryFlight &&
          !flt.kabReleaseDone &&
          !flt.isReturnToBase
        ) {
          flt.kabReleaseDone = true;
          flt.isReturnToBase = true;

          const carrier = RUSSIAN_AIRCRAFT_BY_ID[flt.carrierAircraftId];
          const missileId = flt.carrierMissileId ?? carrier.missileId;
          const missileSpec = MUNITION_BY_ID[missileId];
          const salvoCount = Math.max(1, flt.carrierMissileCount ?? carrier.missileCount);
          const missileTarget = flt.kabTargetPoint;

          if (missileTarget) {
            const baseMissileWaypoints: RoutePoint[] =
              flt.carrierMissileWaypoints && flt.carrierMissileWaypoints.length >= 2
                ? [{ lat: flt.lat, lng: flt.lng }, ...flt.carrierMissileWaypoints.slice(1)]
                : [{ lat: flt.lat, lng: flt.lng }, missileTarget];
            const missileMaxKm = missileSpec.kabMaxRangeKm ?? missileSpec.maxRangeKm;
            const missileWaypoints =
              salvoCount > 1
                ? buildDispersedMultiTurnRoute(
                    baseMissileWaypoints,
                    0,
                    salvoCount,
                    missileSpec.profile,
                    missileMaxKm,
                  )
                : baseMissileWaypoints;
            const missileDistKm = Math.max(1, computeRouteLengthKm(missileWaypoints));
            const missileBearing = computeBearingDeg(
              missileWaypoints[0].lat,
              missileWaypoints[0].lng,
              missileWaypoints[1].lat,
              missileWaypoints[1].lng,
            );

            flightsRef.current.push({
              id: `flt_airm_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
              launcherId: flt.launcherId,
              munitionId: missileId,
              targetBuildingId: flt.kabTargetBuildingId,
              targetPvoId: flt.kabTargetPvoId,
              isAiStrike: flt.isAiStrike,
              waypoints: missileWaypoints,
              rawWaypoints: missileWaypoints,
              segmentIndex: 0,
              segmentProgress: 0,
              lat: flt.lat,
              lng: flt.lng,
              bearingDeg: missileBearing,
              visualHeadingDeg: computeVisualBearingDeg(
                missileWaypoints[0].lat,
                missileWaypoints[0].lng,
                missileWaypoints[1].lat,
                missileWaypoints[1].lng,
              ),
              totalDistanceKm: missileDistKm,
              coveredKm: 0,
              ageSec: 0,
              trail: [{ lat: flt.lat, lng: flt.lng }],
              aiEvadePvo: flt.aiEvadePvo,
              preferEvadeSide: flt.preferEvadeSide,
            });
            totalLaunchesRef.current += 1;

            for (let i = 1; i < salvoCount; i++) {
              const missilePathI = buildDispersedMultiTurnRoute(
                baseMissileWaypoints,
                i,
                salvoCount,
                missileSpec.profile,
                missileMaxKm,
              );
              const distI = Math.max(1, computeRouteLengthKm(missilePathI));
              const bearingI = computeBearingDeg(
                missilePathI[0].lat,
                missilePathI[0].lng,
                missilePathI[1].lat,
                missilePathI[1].lng,
              );
              scheduledSalvoRef.current.push({
                launcherId: flt.launcherId,
                munitionId: missileId,
                targetBuildingId: flt.kabTargetBuildingId,
                targetPvoId: flt.kabTargetPvoId,
                startPoint: { lat: flt.lat, lng: flt.lng },
                isAirLaunched: true,
                isAiStrike: flt.isAiStrike,
                waypoints: missilePathI,
                rawWaypoints: missilePathI,
                totalDistanceKm: distI,
                bearingDeg: bearingI,
                delayRemainingSec: i * 0.35,
                aiEvadePvo: flt.aiEvadePvo,
                preferEvadeSide: flt.preferEvadeSide,
              });
            }

            forceAlertUpdateRef.current = true;
            soundFx.playLaunch(missileSpec.profile);
            const finalWp = missileWaypoints[missileWaypoints.length - 1];
            const launchIntelTarget = resolveEnemyChannelForAirEvent({
              aircraftFaction: carrier.faction,
              originLat: flt.lat,
              originLng: flt.lng,
              destLat: finalWp.lat,
              destLng: finalWp.lng,
            });
            callbacksRef.current.onTelegramIntel({
              flightId: `air_launch_${flt.id}`,
              oblast: launchIntelTarget.oblast,
              raionName: launchIntelTarget.raionName,
              munitionId: missileId,
              carrierAircraftId: carrier.id,
              targetCity: launchIntelTarget.targetCity,
              altitudeMode: 'normal',
              eventKind: 'air_missile_launch',
              bearingDeg: missileBearing,
              count: salvoCount,
            });
            callbacksRef.current.onTacticalEvent({
              kind: 'launch',
              munitionId: missileId,
              detail: `Пуск с ${carrier.shortName}: ${salvoCount}× ${missileSpec.shortName} (${Math.round(missileDistKm)} км → ${formatLocationLabel(finalWp.lat, finalWp.lng)})`,
            });
          }

          const homeAirfield = airfieldsRef.current.find((a) => a.id === flt.airfieldId);
          const rtbRes = homeAirfield
            ? computeAirfieldRtbWaypoints(
                mapRef.current,
                homeAirfield,
                flt.lat,
                flt.lng,
                flt.bearingDeg,
              )
            : null;
          const returnPath = rtbRes
            ? rtbRes.waypoints
            : flt.returnWaypoints && flt.returnWaypoints.length >= 2
              ? (() => {
                  const destPt = flt.returnWaypoints[flt.returnWaypoints.length - 1];
                  const uturn = computeSmoothUturnPoints(
                    flt.lat,
                    flt.lng,
                    flt.bearingDeg,
                    destPt.lat,
                    destPt.lng,
                  );
                  return [{ lat: flt.lat, lng: flt.lng }, ...uturn, ...flt.returnWaypoints.slice(1)];
                })()
              : null;

          if (returnPath && returnPath.length >= 2) {
            flt.hasRunwayLanding = rtbRes ? rtbRes.hasRunwayLanding : false;
            flt.waypoints = returnPath;
            flt.rawWaypoints = returnPath;
            flt.segmentIndex = 0;
            flt.segmentProgress = 0;
            flt.bearingDeg = computeBearingDeg(
              returnPath[0].lat,
              returnPath[0].lng,
              returnPath[1].lat,
              returnPath[1].lng,
            );
            flt.totalDistanceKm = Math.max(1, computeRouteLengthKm(returnPath));
            flt.coveredKm = 0;
            flt.kabTargetPoint = undefined;
            flt.kabTargetBuildingId = undefined;
            flt.kabTargetPvoId = undefined;
            finished = false;
            statsDirty = true;
          }
        }

        // When Su-57 reaches its placed drop point, launch КАБ to the chosen target & return to launcher
        if (
          finished &&
          flt.munitionId === 'su57-kab' &&
          !flt.kabReleaseDone &&
          !flt.isReturnToBase
        ) {
          flt.kabReleaseDone = true;
          flt.isReturnToBase = true;

          const kabTarget = flt.kabTargetPoint;
          if (kabTarget) {
            const kabDistKm = Math.max(
              1,
              haversineDistanceKm(flt.lat, flt.lng, kabTarget.lat, kabTarget.lng),
            );
            const kabBearing = computeBearingDeg(flt.lat, flt.lng, kabTarget.lat, kabTarget.lng);
            const kabWaypoints: RoutePoint[] = [{ lat: flt.lat, lng: flt.lng }, kabTarget];

            flightsRef.current.push({
              id: `flt_kab_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
              launcherId: flt.launcherId,
              munitionId: 'kab',
              targetBuildingId: flt.kabTargetBuildingId,
              targetPvoId: flt.kabTargetPvoId,
              waypoints: kabWaypoints,
              rawWaypoints: kabWaypoints,
              segmentIndex: 0,
              segmentProgress: 0,
              lat: flt.lat,
              lng: flt.lng,
              bearingDeg: kabBearing,
              visualHeadingDeg: computeVisualBearingDeg(flt.lat, flt.lng, kabTarget.lat, kabTarget.lng),
              totalDistanceKm: kabDistKm,
              coveredKm: 0,
              ageSec: 0,
              trail: [{ lat: flt.lat, lng: flt.lng }],
            });
            totalLaunchesRef.current += 1;
            forceAlertUpdateRef.current = true;
            soundFx.playLaunch('kab');
            callbacksRef.current.onTacticalEvent({
              kind: 'launch',
              munitionId: 'kab',
              detail: `Сброс с Су-57 (${Math.round(kabDistKm)} км → ${formatLocationLabel(kabTarget.lat, kabTarget.lng)})`,
            });
          }

          const homeLauncher = launchersRef.current.find((l) => l.id === flt.launcherId);
          const rawReturnPath =
            flt.returnWaypoints && flt.returnWaypoints.length >= 2
              ? flt.returnWaypoints
              : homeLauncher
                ? [
                    { lat: flt.lat, lng: flt.lng },
                    { lat: homeLauncher.lat, lng: homeLauncher.lng },
                  ]
                : null;
          const returnPath =
            rawReturnPath && rawReturnPath.length >= 2
              ? (() => {
                  const firstTarget = rawReturnPath[1] ?? rawReturnPath[rawReturnPath.length - 1];
                  const uturn = computeSmoothUturnPoints(
                    flt.lat,
                    flt.lng,
                    flt.bearingDeg,
                    firstTarget.lat,
                    firstTarget.lng,
                  );
                  return uturn.length > 0
                    ? [{ lat: flt.lat, lng: flt.lng }, ...uturn, ...rawReturnPath.slice(1)]
                    : rawReturnPath;
                })()
              : null;

          if (returnPath && returnPath.length >= 2) {
            flt.waypoints = returnPath;
            flt.rawWaypoints = returnPath;
            flt.segmentIndex = 0;
            flt.segmentProgress = 0;
            flt.bearingDeg = computeBearingDeg(
              returnPath[0].lat,
              returnPath[0].lng,
              returnPath[1].lat,
              returnPath[1].lng,
            );
            flt.totalDistanceKm = Math.max(1, computeRouteLengthKm(returnPath));
            flt.coveredKm = 0;
            flt.kabTargetPoint = undefined;
            flt.kabTargetBuildingId = undefined;
            flt.kabTargetPvoId = undefined;
            finished = false;
            statsDirty = true;
          }
        }

        // Airstrike drops a stick of aerial bombs along its route
        if (flt.bombDropThresholds && flt.bombsDroppedCount !== undefined) {
          const totalProg = Math.min(1, flt.coveredKm / Math.max(1, flt.totalDistanceKm));
          while (
            flt.bombsDroppedCount < flt.bombDropThresholds.length &&
            totalProg >= flt.bombDropThresholds[flt.bombsDroppedCount]
          ) {
            fallingBombsRef.current.push({
              id: `bomb_${flt.id}_${flt.bombsDroppedCount}`,
              lat: flt.lat,
              lng: flt.lng,
              headingDeg: flt.visualHeadingDeg,
              age: 0,
              fallDuration: 0.38,
              munitionId: flt.munitionId,
              targetBuildingId: flt.targetBuildingId,
              targetPvoId: flt.targetPvoId,
              isAiStrike: flt.isAiStrike,
            });
            flt.bombsDroppedCount += 1;
            soundFx.playBombDrop();
          }
        }

        if (recordTrail) {
          flt.trail.push({ lat: flt.lat, lng: flt.lng });
          if (flt.trail.length > 64) flt.trail.shift();
        }

        // Autonomous AI Target Hunting (loiter over enemy territory until recon spots an object, or timeout -> strike anywhere)
        if (
          flt.aiAutonomousHunt &&
          !flt.manualSteering &&
          !flt.isReturnToBase &&
          !flt.carrierAircraftId &&
          !spec.isRecon
        ) {
          const huntState = flt.aiHuntState ?? 'patrol';
          const isPatrolling = huntState === 'patrol';
          if (isPatrolling) {
            flt.aiHuntElapsedSec = (flt.aiHuntElapsedSec ?? 0) + simDt;
          }
          const isAiFlt = Boolean(flt.isAiStrike);
          const lockedBuildingAlive =
            !flt.targetBuildingId ||
            buildingsRef.current.some(
              (b) =>
                b.id === flt.targetBuildingId &&
                b.hp > 0 &&
                (gameModeRef.current !== 'ai' || (isAiFlt ? b.isRevealedToAi : b.isRevealed)),
            );
          const lockedPvoAlive =
            !flt.targetPvoId ||
            airDefensesRef.current.some(
              (p) =>
                p.id === flt.targetPvoId &&
                p.hp > 0 &&
                !p.decoyPopped &&
                (gameModeRef.current !== 'ai' ||
                  (isAiFlt ? p.isRevealedToAi : p.isRevealed && !p.reconDestroyedConfirmed)),
            );
          const lockedTargetGone =
            huntState === 'attack' && (!lockedBuildingAlive || !lockedPvoAlive);
          const nearPatrolEnd =
            isPatrolling &&
            (finished ||
              (flt.waypoints.length >= 2 &&
                flt.segmentIndex >= flt.waypoints.length - 2 &&
                flt.segmentProgress >= 0.72));
          const scanDue = flt.ageSec >= (flt.aiHuntNextScanAtSec ?? 0);

          if (
            huntState !== 'fallback_strike' &&
            (lockedTargetGone || nearPatrolEnd || (scanDue && isPatrolling))
          ) {
            flt.aiHuntNextScanAtSec = flt.ageSec + 0.45;
            const claimedTargets = new Set<string>();
            for (const other of flightsRef.current) {
              if (other.id === flt.id || Boolean(other.isAiStrike) !== isAiFlt) continue;
              if (!other.aiAutonomousHunt) continue;
              if (other.targetBuildingId) claimedTargets.add(`b:${other.targetBuildingId}`);
              if (other.targetPvoId) claimedTargets.add(`p:${other.targetPvoId}`);
            }

            const fltFaction = resolveFlightFaction(flt);
            const foundTarget = pickBestHuntTarget(
              fltFaction,
              isAiFlt,
              flt.lat,
              flt.lng,
              claimedTargets,
            );
            const huntMax = flt.aiHuntMaxSec ?? computeDefaultAiHuntMaxSec(flt.munitionId);

            if (foundTarget) {
              const newPath = buildAiHuntWaypoints(
                flt.lat,
                flt.lng,
                flt.bearingDeg,
                { lat: foundTarget.lat, lng: foundTarget.lng },
                isAiFlt,
                flt.launcherId,
                flt.munitionId,
                flt.preferEvadeSide,
                flt.factionOverride,
              );
              flt.waypoints = newPath;
              flt.rawWaypoints = newPath;
              flt.segmentIndex = 0;
              flt.segmentProgress = 0;
              flt.coveredKm = 0;
              flt.totalDistanceKm = Math.max(1, computeRouteLengthKm(newPath));
              flt.bearingDeg = computeBearingDeg(
                newPath[0].lat,
                newPath[0].lng,
                newPath[1].lat,
                newPath[1].lng,
              );
              flt.aiHuntState = 'attack';
              flt.targetBuildingId = foundTarget.targetBuildingId;
              flt.targetPvoId = foundTarget.targetPvoId;
              flt.pendingCourseReportAtSec = flt.ageSec + 2.1;
              finished = false;
              forceAlertUpdateRef.current = true;
              if (selectedFlightRef.current === flt.id) {
                callbacksRef.current.onSelectFlight(buildSelectedFlightInfo(flt, timeScaleRef.current, langPropRef.current));
              }
            } else if ((flt.aiHuntElapsedSec ?? 0) >= huntMax) {
              const fallbackPt = pickEnemyPatrolPoint(
                fltFaction,
                flt.lat,
                flt.lng,
                flt.bearingDeg,
                35,
                95,
              );
              const newPath = buildAiHuntWaypoints(
                flt.lat,
                flt.lng,
                flt.bearingDeg,
                fallbackPt,
                isAiFlt,
                flt.launcherId,
                flt.munitionId,
                flt.preferEvadeSide,
                flt.factionOverride,
              );
              flt.waypoints = newPath;
              flt.rawWaypoints = newPath;
              flt.segmentIndex = 0;
              flt.segmentProgress = 0;
              flt.coveredKm = 0;
              flt.totalDistanceKm = Math.max(1, computeRouteLengthKm(newPath));
              flt.bearingDeg = computeBearingDeg(
                newPath[0].lat,
                newPath[0].lng,
                newPath[1].lat,
                newPath[1].lng,
              );
              flt.aiHuntState = 'fallback_strike';
              flt.targetBuildingId = undefined;
              flt.targetPvoId = undefined;
              flt.pendingCourseReportAtSec = flt.ageSec + 2.1;
              finished = false;
              forceAlertUpdateRef.current = true;
              if (selectedFlightRef.current === flt.id) {
                callbacksRef.current.onSelectFlight(buildSelectedFlightInfo(flt, timeScaleRef.current, langPropRef.current));
              }
            } else if (lockedTargetGone || nearPatrolEnd) {
              const turnDir = flt.preferEvadeSide ?? 1;
              const nextPatrolHeading = (flt.bearingDeg + turnDir * (68 + Math.random() * 48) + 360) % 360;
              const patrolPt = pickEnemyPatrolPoint(
                fltFaction,
                flt.lat,
                flt.lng,
                nextPatrolHeading,
                65,
                145,
              );
              const newPath = buildAiHuntWaypoints(
                flt.lat,
                flt.lng,
                flt.bearingDeg,
                patrolPt,
                isAiFlt,
                flt.launcherId,
                flt.munitionId,
                flt.preferEvadeSide,
                flt.factionOverride,
              );
              flt.waypoints = newPath;
              flt.rawWaypoints = newPath;
              flt.segmentIndex = 0;
              flt.segmentProgress = 0;
              flt.coveredKm = 0;
              flt.totalDistanceKm = Math.max(1, computeRouteLengthKm(newPath));
              flt.bearingDeg = computeBearingDeg(
                newPath[0].lat,
                newPath[0].lng,
                newPath[1].lat,
                newPath[1].lng,
              );
              flt.aiHuntState = 'patrol';
              flt.targetBuildingId = undefined;
              flt.targetPvoId = undefined;
              finished = false;
              forceAlertUpdateRef.current = true;
              if (selectedFlightRef.current === flt.id) {
                callbacksRef.current.onSelectFlight(buildSelectedFlightInfo(flt, timeScaleRef.current, langPropRef.current));
              }
            }
          } else if (finished && isPatrolling) {
            finished = false;
          }
        }

        // Dynamic AI mid-flight course changes:
        // 1) Reroute if assigned target was already destroyed
        // 2) ~28% of Shaheds and cruise missiles execute mid-flight tactical evasion / target shift
        if (!finished && flt.isAiStrike && !flt.aiAutonomousHunt && !flt.isReturnToBase && !flt.carrierAircraftId) {
          const bTargetGone =
            Boolean(flt.targetBuildingId) &&
            !buildingsRef.current.some((b) => b.id === flt.targetBuildingId && b.hp > 0);
          const pTargetGone =
            Boolean(flt.targetPvoId) &&
            !airDefensesRef.current.some((p) => p.id === flt.targetPvoId && p.hp > 0);

          const playerAliveBuildings = buildingsRef.current.filter(
            (b) => !b.isAi && b.hp > 0 && b.isRevealedToAi,
          );
          const playerAlivePvo = airDefensesRef.current.filter(
            (p) =>
              !p.isAi &&
              p.hp > 0 &&
              !AIR_DEFENSE_BY_ID[p.airDefenseId].isRadar &&
              p.isRevealedToAi,
          );
          if ((bTargetGone || pTargetGone) && (playerAliveBuildings.length > 0 || playerAlivePvo.length > 0)) {
            const liveAiPvos = getLivePvosForPlanner(
              airDefensesRef.current,
              mobilePvoStateRef.current,
            );
            const dynAiCircles = flt.aiEvadePvo
              ? buildThreateningPvoCircles(
                  {
                    id: flt.launcherId,
                    lat: flt.lat,
                    lng: flt.lng,
                    munitionId: flt.munitionId,
                    isAi: true,
                  },
                  liveAiPvos,
                  gameModeRef.current,
                )
              : [];
            if (playerAliveBuildings.length > 0) {
              const sorted = playerAliveBuildings
                .slice()
                .sort(
                  (a, b) =>
                    haversineDistanceKm(flt.lat, flt.lng, a.lat, a.lng) -
                    haversineDistanceKm(flt.lat, flt.lng, b.lat, b.lng),
                );
              const newTgt = sorted[Math.floor(Math.random() * Math.min(3, sorted.length))];
              const reroutePlan = flt.aiEvadePvo
                ? computeAiEvadePvoRoute(
                    { lat: flt.lat, lng: flt.lng },
                    [{ lat: newTgt.lat, lng: newTgt.lng }],
                    dynAiCircles,
                    spec.maxRangeKm,
                    flt.preferEvadeSide ? { preferSide: flt.preferEvadeSide } : undefined,
                  )
                : null;
              const newWps =
                reroutePlan && reroutePlan.waypoints.length > 0
                  ? [{ lat: flt.lat, lng: flt.lng }, ...reroutePlan.waypoints]
                  : buildDynamicAiRedirectWaypoints(
                      flt.lat,
                      flt.lng,
                      newTgt.lat,
                      newTgt.lng,
                      false,
                    );
              if (newWps && newWps.length >= 2) {
                flt.waypoints = newWps;
                flt.rawWaypoints = newWps;
                flt.segmentIndex = 0;
                flt.segmentProgress = 0;
                flt.coveredKm = 0;
                flt.totalDistanceKm = Math.max(1, computeRouteLengthKm(newWps));
                flt.bearingDeg = computeBearingDeg(newWps[0].lat, newWps[0].lng, newWps[1].lat, newWps[1].lng);
                flt.targetBuildingId = newTgt.id;
                flt.targetPvoId = undefined;
                flt.midFlightRedirectDone = true;
                forceAlertUpdateRef.current = true;
              }
            } else {
              const newPvo = playerAlivePvo[Math.floor(Math.random() * playerAlivePvo.length)];
              const m = mobilePvoStateRef.current[newPvo.id];
              const pLat = m ? m.lat : newPvo.lat;
              const pLng = m ? m.lng : newPvo.lng;
              const reroutePlan = flt.aiEvadePvo
                ? computeAiEvadePvoRoute(
                    { lat: flt.lat, lng: flt.lng },
                    [{ lat: pLat, lng: pLng }],
                    dynAiCircles,
                    spec.maxRangeKm,
                    flt.preferEvadeSide ? { preferSide: flt.preferEvadeSide } : undefined,
                  )
                : null;
              const newWps =
                reroutePlan && reroutePlan.waypoints.length > 0
                  ? [{ lat: flt.lat, lng: flt.lng }, ...reroutePlan.waypoints]
                  : buildDynamicAiRedirectWaypoints(flt.lat, flt.lng, pLat, pLng, false);
              if (newWps && newWps.length >= 2) {
                flt.waypoints = newWps;
                flt.rawWaypoints = newWps;
                flt.segmentIndex = 0;
                flt.segmentProgress = 0;
                flt.coveredKm = 0;
                flt.totalDistanceKm = Math.max(1, computeRouteLengthKm(newWps));
                flt.bearingDeg = computeBearingDeg(newWps[0].lat, newWps[0].lng, newWps[1].lat, newWps[1].lng);
                flt.targetBuildingId = undefined;
                flt.targetPvoId = newPvo.id;
                flt.midFlightRedirectDone = true;
                forceAlertUpdateRef.current = true;
              }
            }
          } else if (bTargetGone || pTargetGone) {
            flt.targetBuildingId = undefined;
            flt.targetPvoId = undefined;
          } else if (
            !flt.midFlightRedirectDone &&
            flt.totalDistanceKm > 65 &&
            flt.coveredKm / Math.max(1, flt.totalDistanceKm) >= 0.44
          ) {
            flt.midFlightRedirectDone = true;
            if (
              ['shahed-136', 'shahed-238', 'harpy-a1', 'gerbera-warhead', 'gerbera-2', 'geran-5', 'geran-5-k5k', 'banderol', 'kalibr', 'kh101', 'kh69'].includes(flt.munitionId) &&
              Math.random() < 0.28
            ) {
              const altBuildings = playerAliveBuildings.filter(
                (b) =>
                  b.id !== flt.targetBuildingId &&
                  haversineDistanceKm(flt.lat, flt.lng, b.lat, b.lng) <= 320,
              );
              if (altBuildings.length > 0) {
                const altTgt = altBuildings[Math.floor(Math.random() * altBuildings.length)];
                const liveAiPvos = getLivePvosForPlanner(
                  airDefensesRef.current,
                  mobilePvoStateRef.current,
                );
                const dynAiCircles = flt.aiEvadePvo
                  ? buildThreateningPvoCircles(
                      {
                        id: flt.launcherId,
                        lat: flt.lat,
                        lng: flt.lng,
                        munitionId: flt.munitionId,
                        isAi: true,
                      },
                      liveAiPvos,
                      gameModeRef.current,
                    )
                  : [];
                const shiftPlan = flt.aiEvadePvo
                  ? computeAiEvadePvoRoute(
                      { lat: flt.lat, lng: flt.lng },
                      [{ lat: altTgt.lat, lng: altTgt.lng }],
                      dynAiCircles,
                      spec.maxRangeKm,
                      flt.preferEvadeSide ? { preferSide: flt.preferEvadeSide } : undefined,
                    )
                  : null;
                const newWps =
                  shiftPlan && shiftPlan.waypoints.length > 0
                    ? [{ lat: flt.lat, lng: flt.lng }, ...shiftPlan.waypoints]
                    : buildDynamicAiRedirectWaypoints(
                        flt.lat,
                        flt.lng,
                        altTgt.lat,
                        altTgt.lng,
                        false,
                      );
                if (newWps && newWps.length >= 2) {
                  flt.waypoints = newWps;
                  flt.rawWaypoints = newWps;
                  flt.segmentIndex = 0;
                  flt.segmentProgress = 0;
                  flt.coveredKm = 0;
                  flt.totalDistanceKm = Math.max(1, computeRouteLengthKm(newWps));
                  flt.bearingDeg = computeBearingDeg(
                    newWps[0].lat,
                    newWps[0].lng,
                    newWps[1].lat,
                    newWps[1].lng,
                  );
                  flt.targetBuildingId = altTgt.id;
                  flt.targetPvoId = undefined;
                  flt.pendingCourseReportAtSec = flt.ageSec + 2.45;
                  forceAlertUpdateRef.current = true;
                }
              }
            }
          }
        }

        // Autonomous AI Shahed altitude climb: starts ultra-low (invisible to radars), then climbs & appears on radars
        if (
          !finished &&
          flt.climbAtProgress !== undefined &&
          !flt.isReturnToBase &&
          flt.coveredKm / Math.max(1, flt.totalDistanceKm) >= flt.climbAtProgress
        ) {
          const nextAlt: AltitudeMode = flt.postClimbAltitudeMode ?? 'normal';
          flt.climbAtProgress = undefined;
          flt.postClimbAltitudeMode = undefined;
          if (nextAlt !== getFlightAltitudeMode(flt)) {
            flt.altitudeMode = nextAlt;
            flt.lowAltitude = nextAlt !== 'normal';
            flt.pendingTelegramEvent = 'climbed';
            forceAlertUpdateRef.current = true;
            if (selectedFlightRef.current === flt.id) {
              callbacksRef.current.onSelectFlight(buildSelectedFlightInfo(flt, timeScaleRef.current, langPropRef.current));
            }
          }
        }

        // Detect sharp waypoint/heading transitions so Telegram delays reporting new direction by ~2.4s
        if (
          !finished &&
          !flt.isReturnToBase &&
          steerDir === 0 &&
          flt.pendingCourseReportAtSec === undefined &&
          flt.lastSteadyHeadingDeg !== undefined &&
          flt.lastTelegramAtSec !== undefined &&
          Math.abs(normalizeAngleDeltaDeg(flt.bearingDeg - flt.lastSteadyHeadingDeg)) >= 18
        ) {
          flt.pendingCourseReportAtSec = flt.ageSec + 2.4;
        }

        // Telegram oblast monitoring channels (2-3s delay after course changes; immediate on altitude shifts)
        if (!finished && !flt.isReturnToBase && !flt.isInterceptorPatrol) {
          let pendingEv = flt.pendingTelegramEvent;
          flt.pendingTelegramEvent = undefined;
          let forceImmediate = Boolean(pendingEv);

          if (
            !pendingEv &&
            flt.pendingCourseReportAtSec !== undefined &&
            flt.ageSec >= flt.pendingCourseReportAtSec &&
            steerDir === 0
          ) {
            flt.pendingCourseReportAtSec = undefined;
            flt.lastSteadyHeadingDeg = flt.bearingDeg;
            pendingEv = 'redirect';
            forceImmediate = true;
          }

          const needsUrgentTelegram =
            Boolean(pendingEv) ||
            (!flt.lastTelegramTargetCity && flt.totalDistanceKm - flt.coveredKm <= 30);

          if (
            needsUrgentTelegram ||
            (flt.ageSec >= (flt.nextTelegramCheckAtSec ?? 0) &&
              (flt.ageSec >= 2.3 || flt.totalDistanceKm <= 35))
          ) {
            flt.nextTelegramCheckAtSec = flt.ageSec + 0.65;
            const curRegion = resolveIntelRegionAt(flt.lat, flt.lng);
            if (curRegion) {
              emitTelegramForOblast(
                flt,
                curRegion.regionKey,
                curRegion.raionName,
                pendingEv ?? 'tracking',
                forceImmediate,
              );
            }
          }
        }

        if (finished && spec.isRecon) {
          if (!flt.isAiStrike) {
            const reconRangeHit = Boolean(
              spec.maxRangeKm && (flt.lifetimeFlownKm ?? flt.coveredKm) >= spec.maxRangeKm,
            );
            if (flt.reconLoiterRemainingSec === undefined && !flt.manualSteering && !reconRangeHit) {
              flt.reconLoiterRemainingSec = 5.0;
              nextFlights.push(flt);
              continue;
            }
          }
          if (selectedFlightRef.current === flt.id) {
            if (followCamFlightIdRef.current === flt.id) {
              followCamFlightIdRef.current = null;
              callbacksRef.current.onFollowCamChange(false);
            }
            callbacksRef.current.onSelectFlight(null);
          }
          if (!flt.isAiStrike) {
            callbacksRef.current.onTacticalEvent({
              kind: 'intercept',
              munitionId: flt.munitionId,
              detail: getUiText(langPropRef.current).reconDoneMsg,
            });
          }
          statsDirty = true;
          continue;
        }

        if (finished) {
          if (selectedFlightRef.current === flt.id) {
            if (followCamFlightIdRef.current === flt.id) {
              followCamFlightIdRef.current = null;
              callbacksRef.current.onFollowCamChange(false);
            }
            if (flt.uavPhysics && !spec.isRecon) {
              flt.uavPhysics.altitudeM = 0;
              flt.uavPhysics.status = 'DETONATED';
              callbacksRef.current.onSelectFlight(buildSelectedFlightInfo(flt, timeScaleRef.current, langPropRef.current));
            } else {
              callbacksRef.current.onSelectFlight(null);
            }
          }
          if (spec.profile === 'airstrike' || flt.isReturnToBase || flt.isInterceptorPatrol || flt.isFerryFlight) {
            if (flt.isFerryFlight && flt.ferryTargetAirfieldId && flt.carrierAircraftId) {
              callbacksRef.current.onAirfieldAircraftReturned?.(
                flt.ferryTargetAirfieldId,
                flt.carrierAircraftId,
                flt.airfieldId,
              );
            } else if (
              flt.isReturnToBase &&
              !flt.isAiStrike &&
              flt.airfieldId &&
              flt.carrierAircraftId
            ) {
              callbacksRef.current.onAirfieldAircraftReturned?.(
                flt.airfieldId,
                flt.carrierAircraftId,
              );
            }
            // Single flyby, ferry or aircraft return-to-base landing completes cleanly
            statsDirty = true;
          } else {
            const flightKabMaxKm = !flt.carrierAircraftId && !flt.isInterceptorPatrol ? spec.maxRangeKm : undefined;
            const rangeExhausted = Boolean(
              flightKabMaxKm && (flt.lifetimeFlownKm ?? flt.coveredKm) >= flightKabMaxKm,
            );
            const finalPt =
              flt.manualSteering || rangeExhausted
                ? { lat: flt.lat, lng: flt.lng }
                : flt.waypoints[flt.waypoints.length - 1];
            const aiHasValidTarget =
              !flt.isAiStrike ||
              gameModeRef.current !== 'ai' ||
              flt.aiHuntState === 'fallback_strike' ||
              (Boolean(flt.targetBuildingId) &&
                buildingsRef.current.some(
                  (b) => !b.isAi && b.id === flt.targetBuildingId && b.hp > 0,
                )) ||
              (Boolean(flt.targetPvoId) &&
                airDefensesRef.current.some(
                  (p) => !p.isAi && p.id === flt.targetPvoId && p.hp > 0,
                )) ||
              buildingsRef.current.some(
                (b) =>
                  !b.isAi &&
                  b.hp > 0 &&
                  haversineDistanceKm(finalPt.lat, finalPt.lng, b.lat, b.lng) <=
                    spec.blastRadiusKm + 2.5,
              ) ||
              airDefensesRef.current.some(
                (p) =>
                  !p.isAi &&
                  p.hp > 0 &&
                  haversineDistanceKm(finalPt.lat, finalPt.lng, p.lat, p.lng) <=
                    spec.blastRadiusKm + 2.5,
              );

            if (!spec.isRecon && spec.noWarhead) {
              decoyPopsRef.current.push({
                id: `nowh_imp_${flt.id}_${Date.now()}`,
                lat: finalPt.lat,
                lng: finalPt.lng,
                age: 0,
                duration: 2.2,
                isFoam: Boolean(spec.isFoam),
                isRadarDecoy: Boolean(spec.isRadarDecoy),
              });
              callbacksRef.current.onTacticalEvent({
                kind: 'miss',
                munitionId: flt.munitionId,
                detail: `${spec.shortName} · падение без БЧ (${formatLocationLabel(finalPt.lat, finalPt.lng)})`,
              });
              statsDirty = true;
            } else if (!spec.isRecon && aiHasValidTarget) {
              const power = resolveStrikeBlastPower(flt.munitionId);
              triggerExplosionAt(
                finalPt.lat,
                finalPt.lng,
                flt.munitionId,
                power,
                `exp_${flt.id}`,
                flt.targetBuildingId,
                flt.targetPvoId,
                Boolean(flt.isAiStrike),
                resolveFlightFaction(flt),
              );
            } else {
              statsDirty = true;
            }
          }
        } else {
          nextFlights.push(flt);
        }
      }
      flightsRef.current = nextFlights;

      // Follow-cam keeping the selected target subpixel-locked cleanly without 60Hz viewreset jitter
      const resetFollowPaneIfOffset = () => {
        if (wasFollowCamActive) {
          wasFollowCamActive = false;
          const curPane = mapPaneEl ? L.DomUtil.getPosition(mapPaneEl) : null;
          if (curPane && (Math.abs(curPane.x) > 0.25 || Math.abs(curPane.y) > 0.25)) {
            map.setView(map.getCenter(), map.getZoom(), { animate: false });
          }
        }
      };

      if (followCamFlightIdRef.current) {
        const followFlt = flightsRef.current.find((f) => f.id === followCamFlightIdRef.current);
        if (!followFlt || followFlt.isReturnToBase) {
          followCamFlightIdRef.current = null;
          touchPinchRef.current.active = false;
          if (!map.touchZoom.enabled()) map.touchZoom.enable();
          if (!map.dragging.enabled()) map.dragging.enable();
          resetFollowPaneIfOffset();
          callbacksRef.current.onFollowCamChange(false);
        } else {
          if (map.touchZoom.enabled()) map.touchZoom.disable();
          if (isMobileRef.current && map.dragging.enabled()) map.dragging.disable();
          const curZoom = map.getZoom();
          const targetZoom = followAnimatedZoom ?? curZoom;
          const zoomChanged =
            followAnimatedZoom !== null || Math.abs(targetZoom - curZoom) > 1e-4;
          if (mapPaneEl && !zoomChanged) {
            const fWorld = 256 * Math.pow(2, curZoom);
            const fMercLng = fWorld / 360;
            const fMercLat = fWorld / (4 * Math.PI);
            const cLat =
              followFlt.lat > 85.0511287798
                ? 85.0511287798
                : followFlt.lat < -85.0511287798
                  ? -85.0511287798
                  : followFlt.lat;
            const sinLat = Math.sin(cLat * 0.017453292519943295);
            const fWorldX = fWorld * 0.5 + followFlt.lng * fMercLng;
            const fWorldY = fWorld * 0.5 - fMercLat * Math.log((1 + sinLat) / (1 - sinLat));
            const fOrigin = map.getPixelOrigin();
            const tx = viewW * 0.5 - (fWorldX - fOrigin.x);
            const ty = viewH * 0.5 - (fWorldY - fOrigin.y);
            if (Math.hypot(tx, ty) <= 140) {
              L.DomUtil.setPosition(mapPaneEl, L.point(tx, ty));
            } else {
              map.setView([followFlt.lat, followFlt.lng], targetZoom, { animate: false });
            }
          } else {
            map.setView([followFlt.lat, followFlt.lng], targetZoom, { animate: false });
          }
          wasFollowCamActive = true;
        }
      } else {
        resetFollowPaneIfOffset();
        if (!map.touchZoom.enabled()) map.touchZoom.enable();
        const lockFrontlineDrag =
          gameModeRef.current === 'frontline' && frontlineMobileToolRef.current === 'draw';
        if (lockFrontlineDrag) {
          if (map.dragging.enabled()) map.dragging.disable();
        } else {
          if (!map.dragging.enabled()) map.dragging.enable();
        }
      }
      syncViewportProjection();

      // A2. Update falling aerial bombs & trigger chain of ground explosions
      const nextBombs: FallingBomb[] = [];
      for (const bomb of fallingBombsRef.current) {
        bomb.age += simDt;
        const headRad = (bomb.headingDeg * Math.PI) / 180;
        const driftKm = 5.5 * timeScaleRef.current * dt;
        const dLat = (Math.cos(headRad) * driftKm) / 111.32;
        const dLng =
          (Math.sin(headRad) * driftKm) /
          (111.32 * Math.max(0.2, Math.cos((bomb.lat * Math.PI) / 180)));
        bomb.lat += dLat;
        bomb.lng += dLng;

        if (bomb.age >= bomb.fallDuration) {
          triggerExplosionAt(
            bomb.lat,
            bomb.lng,
            bomb.munitionId,
            1.05,
            `exp_${bomb.id}`,
            bomb.targetBuildingId,
            bomb.targetPvoId,
            bomb.isAiStrike,
          );
        } else {
          nextBombs.push(bomb);
        }
      }
      fallingBombsRef.current = nextBombs;

      // B. Mobile ППО patrol movement + target scanning + Radar ПВО range extension (+45%)
      const getMobilePos = (pvo: PlacedAirDefense) => {
        const m = mobilePvoStateRef.current[pvo.id];
        return m ? { lat: m.lat, lng: m.lng } : { lat: pvo.lat, lng: pvo.lng };
      };

      for (const pvo of airDefensesRef.current) {
        if (pvo.hp <= 0 || pvo.isDecoy || pvo.decoyPopped) continue;
        const spec = AIR_DEFENSE_BY_ID[pvo.airDefenseId];
        if (spec.isRadar) continue;
        let m = mobilePvoStateRef.current[pvo.id];
        if (!m) {
          const ang = Math.random() * Math.PI * 2;
          const distKm = 10 + Math.random() * 10;
          const tLat = pvo.lat + (Math.cos(ang) * distKm) / 111.32;
          const tLng =
            pvo.lng +
            (Math.sin(ang) * distKm) /
              (111.32 * Math.max(0.2, Math.cos((pvo.lat * Math.PI) / 180)));
          const validTarget =
            spec.isMobile &&
            isFactionPlacementAllowed(spec.faction ?? 'UA', tLat, tLng).allowed;
          m = {
            homeLat: pvo.lat,
            homeLng: pvo.lng,
            lat: pvo.lat,
            lng: pvo.lng,
            targetLat: validTarget ? tLat : pvo.lat,
            targetLng: validTarget ? tLng : pvo.lng,
            chassisHeadingDeg: pvo.headingDeg || 45,
            turretHeadingDeg: pvo.headingDeg || 45,
          };
          mobilePvoStateRef.current[pvo.id] = m;
        }

        // Stationary pickup keeps chassis fixed in place while its machine-gun turret rotates freely
        if (!spec.isMobile) continue;

        const distToPatrol = haversineDistanceKm(m.lat, m.lng, m.targetLat, m.targetLng);
        if (distToPatrol < 1.8) {
          for (let attempt = 0; attempt < 8; attempt++) {
            const ang = Math.random() * Math.PI * 2;
            const distKm = 10 + Math.random() * 12;
            const candLat = m.homeLat + (Math.cos(ang) * distKm) / 111.32;
            const candLng =
              m.homeLng +
              (Math.sin(ang) * distKm) /
                (111.32 * Math.max(0.2, Math.cos((m.homeLat * Math.PI) / 180)));
            if (isFactionPlacementAllowed(spec.faction ?? 'UA', candLat, candLng).allowed) {
              m.targetLat = candLat;
              m.targetLng = candLng;
              break;
            }
          }
        } else {
          const driveSpeedKmPerSec = 4.2;
          const stepKm = Math.min(distToPatrol, driveSpeedKmPerSec * timeScaleRef.current * dt);
          const frac = stepKm / distToPatrol;
          const driveBearing = computeBearingDeg(m.lat, m.lng, m.targetLat, m.targetLng);
          m.chassisHeadingDeg = slewAngleDeg(
            m.chassisHeadingDeg,
            driveBearing,
            190 * timeScaleRef.current * dt,
          );
          const nextPt = interpolatePath(m.lat, m.lng, m.targetLat, m.targetLng, frac);
          m.lat = nextPt.lat;
          m.lng = nextPt.lng;
        }
      }

      const activeRadars = airDefensesRef.current.filter(
        (r) => AIR_DEFENSE_BY_ID[r.airDefenseId].isRadar && r.hp > 0,
      );
      const flightTerritoryCache = new Map<string, TerritoryCode | null>();
      const getCachedFlightTerritory = (flt: ActiveFlight): TerritoryCode | null => {
        let ter = flightTerritoryCache.get(flt.id);
        if (ter === undefined) {
          ter = getTerritoryAt(flt.lat, flt.lng);
          flightTerritoryCache.set(flt.id, ter);
        }
        return ter;
      };
      const isCheapAiAntiDronePvo = (id: AirDefenseId): boolean =>
        Boolean(AIR_DEFENSE_BY_ID[id].isGun) || id === 'tunguska';
      const isCheapDroneThreat = (flt: ActiveFlight, fltSpec: (typeof MUNITION_BY_ID)[MunitionId]): boolean =>
        !flt.carrierAircraftId &&
        !fltSpec.isRadarDecoy &&
        flt.munitionId !== 'harpy-a1' &&
        (fltSpec.profile === 'prop-drone' ||
          Boolean(fltSpec.isRecon) ||
          flt.munitionId === 'shahed-238' ||
          flt.munitionId === 'fp-1');

      const radarBoostedPvoIds = new Set<string>();
      const offlinePvoIds = new Set<string>();
      const pvoLinkedRadarsMap = new Map<string, PlacedAirDefense[]>();

      for (const pvo of airDefensesRef.current) {
        if (pvo.hp <= 0 || pvo.isDecoy || pvo.decoyPopped) continue;
        const spec = AIR_DEFENSE_BY_ID[pvo.airDefenseId];
        if (spec.isRadar) continue;
        const pvoPos = getMobilePos(pvo);
        const linkedRadars = activeRadars.filter((r) => {
          const rSpec = AIR_DEFENSE_BY_ID[r.airDefenseId];
          const sameSide =
            gameModeRef.current === 'ai'
              ? Boolean(r.isAi) === Boolean(pvo.isAi)
              : (rSpec.faction ?? 'UA') === (spec.faction ?? 'UA');
          return (
            sameSide &&
            haversineDistanceKm(pvoPos.lat, pvoPos.lng, r.lat, r.lng) <= rSpec.rangeKm
          );
        });
        pvoLinkedRadarsMap.set(pvo.id, linkedRadars);
        if (linkedRadars.length > 0) {
          radarBoostedPvoIds.add(pvo.id);
        } else {
          offlinePvoIds.add(pvo.id);
        }
      }

      const activeCheapAiPvos = airDefensesRef.current
        .filter(
          (p) =>
            Boolean(p.isAi) &&
            p.hp > 0 &&
            p.ammo > 0 &&
            !p.isDecoy &&
            !p.decoyPopped &&
            isCheapAiAntiDronePvo(p.airDefenseId) &&
            !offlinePvoIds.has(p.id),
        )
        .map((p) => {
          const pos = getMobilePos(p);
          return {
            lat: pos.lat,
            lng: pos.lng,
            extRangeKm: Math.round(AIR_DEFENSE_BY_ID[p.airDefenseId].rangeKm * 1.45),
          };
        });

      const criticalAiAssets: Array<{ lat: number; lng: number }> = [
        ...buildingsRef.current
          .filter((b) => Boolean(b.isAi) && b.hp > 0)
          .map((b) => ({ lat: b.lat, lng: b.lng })),
        ...activeRadars
          .filter((r) => Boolean(r.isAi))
          .map((r) => ({ lat: r.lat, lng: r.lng })),
      ];

      for (const pvo of airDefensesRef.current) {
        if (pvo.hp <= 0 || pvo.isDecoy || pvo.decoyPopped) continue;
        const spec = AIR_DEFENSE_BY_ID[pvo.airDefenseId];
        if (spec.isRadar) continue;

        const pvoPos = getMobilePos(pvo);
        const cd = Math.max(0, (pvoCooldownsRef.current[pvo.id] ?? 0) - dt * timeScaleRef.current);
        pvoCooldownsRef.current[pvo.id] = cd;

        const linkedRadars = pvoLinkedRadarsMap.get(pvo.id) ?? [];
        // Strict Radar + PVO dependency (both AI and Sandbox modes): offline PVOs cannot scan, track, or fire
        if (linkedRadars.length === 0) {
          continue;
        }
        const extendedRangeKm = Math.round(spec.rangeKm * 1.45);
        const isExpensiveAiSam = Boolean(pvo.isAi) && !isCheapAiAntiDronePvo(pvo.airDefenseId);
        const isStrategicSam =
          pvo.airDefenseId === 's400' ||
          pvo.airDefenseId === 's300vm' ||
          pvo.airDefenseId === 'buk-m3';

        let targetFlight: ActiveFlight | null = null;
        let bestTier = -1;
        let bestDist = extendedRangeKm;

        for (const flt of flightsRef.current) {
          if (
            (flt.hasRunwayTakeoff &&
              !flt.isReturnToBase &&
              flt.segmentIndex === 0 &&
              flt.segmentProgress < 0.85) ||
            (flt.hasRunwayLanding &&
              flt.isReturnToBase &&
              flt.waypoints.length >= 2 &&
              flt.segmentIndex >= flt.waypoints.length - 2)
          ) {
            continue;
          }
          const fltSpec = MUNITION_BY_ID[flt.munitionId];
          if (gameModeRef.current === 'ai') {
            if (Boolean(flt.isAiStrike) === Boolean(pvo.isAi)) continue;
          } else {
            // In sandbox mode, RU PVO ignores RU munitions & UA PVO ignores UA munitions (no friendly fire)
            const pvoFaction = spec.faction ?? 'UA';
            const tgtFaction = resolveFlightFaction(flt);
            if (tgtFaction === pvoFaction) continue;
          }

          if (!isFlightDetected(flt, Boolean(pvo.isAi))) continue;
          // Player/UA PVO cannot engage targets still inside Russian territory; AI/RU PVO defends RU and occupied zones
          if (!pvo.isAi && spec.faction !== 'RU' && getCachedFlightTerritory(flt) === 'RU') {
            continue;
          }
          // Only Patriot, S-400 and S-300V4 (ATBM) systems can engage ballistic missiles
          if (
            !flt.carrierAircraftId &&
            fltSpec.profile === 'ballistic' &&
            pvo.airDefenseId !== 'patriot' &&
            pvo.airDefenseId !== 's400' &&
            pvo.airDefenseId !== 's300vm'
          ) {
            continue;
          }

          const dKm = haversineDistanceKm(pvoPos.lat, pvoPos.lng, flt.lat, flt.lng);
          if (dKm > extendedRangeKm) continue;

          // AI smart weapon economy: expensive SAMs skip cheap drones when cheap gun/SHORAD covers them or unless critical
          if (isExpensiveAiSam && isCheapDroneThreat(flt, fltSpec)) {
            const nearCriticalAsset = criticalAiAssets.some(
              (a) => haversineDistanceKm(a.lat, a.lng, flt.lat, flt.lng) <= 30,
            );
            const coveredByCheap = activeCheapAiPvos.some(
              (g) => haversineDistanceKm(g.lat, g.lng, flt.lat, flt.lng) <= Math.max(g.extRangeKm, 46),
            );
            if (!nearCriticalAsset && (coveredByCheap || (isStrategicSam && activeCheapAiPvos.length > 0 && !fltSpec.isRecon && dKm > 38))) {
              continue;
            }
          }

          const inOrganicRange = dKm <= spec.rangeKm;
          const seenByLinkedRadar =
            !inOrganicRange &&
            linkedRadars.some(
              (r) =>
                haversineDistanceKm(r.lat, r.lng, flt.lat, flt.lng) <=
                AIR_DEFENSE_BY_ID[r.airDefenseId].rangeKm,
            );

          if (inOrganicRange || seenByLinkedRadar) {
            const activeChasers = interceptorsRef.current.filter(
              (ic) => ic.targetFlightId === flt.id && !ic.missed,
            ).length;
            const chaserLimit =
              pvo.airDefenseId === 'mg-pickup' || pvo.airDefenseId === 'ru-mg-pickup' ? 8 : 2;
            if (activeChasers < chaserLimit) {
              // Recon UAVs are Priority #1 for enemy PVO so AA/SHORAD immediately shoots down scouts
              const tier = fltSpec.isRecon
                ? 3
                : fltSpec.isRadarDecoy
                  ? 2.6
                  : flt.carrierAircraftId ||
                      fltSpec.profile === 'ballistic' ||
                      fltSpec.profile === 'cruise' ||
                      fltSpec.profile === 'airstrike'
                    ? 2
                    : 1;
              if (tier > bestTier || (tier === bestTier && dKm < bestDist)) {
                bestTier = tier;
                bestDist = dKm;
                targetFlight = flt;
              }
            }
          }
        }

        if (targetFlight && !spec.isRadar && mobilePvoStateRef.current[pvo.id]) {
          const aimBearing = computeBearingDeg(
            pvoPos.lat,
            pvoPos.lng,
            targetFlight.lat,
            targetFlight.lng,
          );
          mobilePvoStateRef.current[pvo.id].turretHeadingDeg = slewAngleDeg(
            mobilePvoStateRef.current[pvo.id].turretHeadingDeg,
            aimBearing,
            440 * timeScaleRef.current * dt,
          );
        }

        if (pvo.fireDisabled || simDt <= 0 || pvo.ammo <= 0 || cd > 0) continue;

        if (targetFlight) {
          const bearingDeg = computeBearingDeg(
            pvoPos.lat,
            pvoPos.lng,
            targetFlight.lat,
            targetFlight.lng,
          );
          const isSmallBullet =
            pvo.airDefenseId === 'mg-pickup' || pvo.airDefenseId === 'ru-mg-pickup';
          const exitOffsetKm = spec.isGun ? 0.45 : 0.12;
          const exitPt = computePointAheadKm(pvoPos.lat, pvoPos.lng, bearingDeg, exitOffsetKm);
          interceptorsRef.current.push({
            id: `sam_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            pvoId: pvo.id,
            airDefenseId: pvo.airDefenseId,
            targetFlightId: targetFlight.id,
            lat: exitPt.lat,
            lng: exitPt.lng,
            bearingDeg,
            visualHeadingDeg: bearingDeg,
            speedKmPerSec: spec.interceptorSpeedKmPerSec,
            isGun: spec.isGun,
            isAi: Boolean(pvo.isAi),
            accentColor: spec.accentColor,
            trail: [{ lat: pvoPos.lat, lng: pvoPos.lng }, exitPt],
            ageSec: 0,
          });
          pvoLaunchFlashesRef.current.push({
            id: `plume_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            airDefenseId: pvo.airDefenseId,
            lat: pvoPos.lat,
            lng: pvoPos.lng,
            angleDeg: bearingDeg,
            age: 0,
            duration: spec.isGun ? 0.34 : 1.85,
            isGun: spec.isGun,
            isSmallBullet,
            accentColor: spec.accentColor,
          });
          if (isSmallBullet) {
            const curBurst = mgBurstRemainingRef.current[pvo.id] ?? 18;
            const leftAfterShot = curBurst - 1;
            if (leftAfterShot > 0 && pvo.ammo > 1) {
              mgBurstRemainingRef.current[pvo.id] = leftAfterShot;
              pvoCooldownsRef.current[pvo.id] = 0.075;
            } else {
              mgBurstRemainingRef.current[pvo.id] = 18;
              pvoCooldownsRef.current[pvo.id] = spec.cooldownSec;
            }
          } else {
            pvoCooldownsRef.current[pvo.id] = spec.cooldownSec;
          }
          soundFx.playSamLaunch(spec.isGun, isSmallBullet);
          if (gameModeRef.current === 'ai' && pvo.isAi) {
            flashRevealedUntilMsRef.current.set(pvo.id, performance.now() + 2600);
          }
          callbacksRef.current.onPvoFired(pvo.id, bearingDeg);
        }
      }

      // C. Update SAM interceptors & resolve mid-air interceptions (including miss probability)
      const nextInterceptors: SamInterceptor[] = [];
      for (const sam of interceptorsRef.current) {
        sam.ageSec = (sam.ageSec ?? 0) + simDt;
        const isSmallBullet =
          sam.airDefenseId === 'mg-pickup' ||
          sam.airDefenseId === 'ru-mg-pickup' ||
          Boolean(sam.isHeliBullet);
        const maxTrailLen = sam.isHeliBullet ? 9 : isSmallBullet ? 5 : sam.isFromAircraft ? 36 : 32;
        if (sam.missed) {
          sam.overshootAge = (sam.overshootAge ?? 0) + simDt;
          const stepKm = sam.speedKmPerSec * timeScaleRef.current * dt;
          const rad = (sam.bearingDeg * Math.PI) / 180;
          sam.lat += (Math.cos(rad) * stepKm) / 111.32;
          sam.lng +=
            (Math.sin(rad) * stepKm) /
            (111.32 * Math.max(0.2, Math.cos((sam.lat * Math.PI) / 180)));
          if (recordTrail) {
            sam.trail.push({ lat: sam.lat, lng: sam.lng });
            if (sam.trail.length > maxTrailLen) sam.trail.shift();
          }
          if (sam.overshootAge >= (isSmallBullet ? 0.22 : 0.42)) {
            if (!sam.isHeliBullet) {
              interceptBurstsRef.current.push({
                id: `ib_${sam.id}`,
                lat: sam.lat,
                lng: sam.lng,
                age: 0,
                duration: 0.95,
                isMiss: true,
                rotationRad: (Math.random() - 0.5) * 0.9,
                flipX: Math.random() < 0.5,
              });
            }
            continue;
          }
          nextInterceptors.push(sam);
          continue;
        }

        const tgt = flightsRef.current.find((f) => f.id === sam.targetFlightId);
        if (!tgt) {
          if (!isSmallBullet) {
            interceptBurstsRef.current.push({
              id: `ib_${sam.id}`,
              lat: sam.lat,
              lng: sam.lng,
              age: 0,
              duration: 0.55,
              isSelfDestruct: true,
              rotationRad: (Math.random() - 0.5) * 0.9,
              flipX: Math.random() < 0.5,
            });
          }
          continue;
        }

        const samPvoSpec = AIR_DEFENSE_BY_ID[sam.airDefenseId];
        if (
          !sam.isAi &&
          !sam.isFromAircraft &&
          samPvoSpec.faction !== 'RU' &&
          getCachedFlightTerritory(tgt) === 'RU'
        ) {
          sam.missed = true;
          sam.overshootAge = 0;
          nextInterceptors.push(sam);
          continue;
        }

        const tgtAltMode = getFlightAltitudeMode(tgt);
        if (
          !sam.isFromAircraft &&
          (tgtAltMode === 'ultra-low' || (tgtAltMode === 'low' && !isFlightDetected(tgt, Boolean(sam.isAi))))
        ) {
          const deflect = (Math.random() < 0.5 ? 1 : -1) * (12 + Math.random() * 14);
          sam.missed = true;
          sam.overshootAge = 0;
          sam.bearingDeg = (sam.bearingDeg + deflect + 360) % 360;
          sam.visualHeadingDeg = sam.bearingDeg;
          nextInterceptors.push(sam);
          continue;
        }

        const distKm = haversineDistanceKm(sam.lat, sam.lng, tgt.lat, tgt.lng);
        const stepKm = sam.speedKmPerSec * timeScaleRef.current * dt;
        sam.bearingDeg = computeBearingDeg(sam.lat, sam.lng, tgt.lat, tgt.lng);
        const samVisualTarget = computeVisualBearingDeg(sam.lat, sam.lng, tgt.lat, tgt.lng, sam.lat);
        sam.visualHeadingDeg = slewAngleDeg(
          sam.visualHeadingDeg,
          samVisualTarget,
          260 * timeScaleRef.current * dt,
        );

        const hitRadiusKm = isSmallBullet ? 1.6 : sam.isFromAircraft ? 2.8 : 7;
        if (stepKm >= distKm || distKm < hitRadiusKm) {
          const pvoSpec = AIR_DEFENSE_BY_ID[sam.airDefenseId];
          const tgtSpec = MUNITION_BY_ID[tgt.munitionId];
          const interceptorLabel = sam.isFromAircraft
            ? sam.isGun
              ? 'Вертолёт ПВО'
              : 'Истребитель ПВО'
            : pvoSpec.shortName;
          const hitChance = sam.isHeliBullet
            ? tgtSpec.isFoam
              ? 0.48
              : 0.28
            : sam.isFromAircraft
              ? 0.9
              : getInterceptHitChance(
                  sam.airDefenseId,
                  tgtSpec.profile,
                  tgt.munitionId,
                  tgt.carrierAircraftId,
                );

          if (Math.random() <= hitChance) {
            flightsRef.current = flightsRef.current.filter((f) => f.id !== tgt.id);
            if (selectedFlightRef.current === tgt.id) {
              if (followCamFlightIdRef.current === tgt.id) {
                followCamFlightIdRef.current = null;
                callbacksRef.current.onFollowCamChange(false);
              }
              callbacksRef.current.onSelectFlight(null);
            }
            interceptBurstsRef.current.push({
              id: `ib_${sam.id}`,
              lat: tgt.lat,
              lng: tgt.lng,
              age: 0,
              duration: 1.05,
              accentColor: sam.accentColor,
              rotationRad: (Math.random() - 0.5) * 0.9,
              flipX: Math.random() < 0.5,
            });
            const isDroneCrash = tgtSpec.profile === 'prop-drone' || tgtSpec.profile === 'jet-drone';
            let startLiftPx = 0;
            if (!tgt.carrierAircraftId && tgtSpec.profile === 'ballistic' && tgt.waypoints.length >= 2) {
              const sPt = projectPt(tgt.waypoints[0].lat, tgt.waypoints[0].lng);
              const finWpt = tgt.waypoints[tgt.waypoints.length - 1];
              const fPt = projectPt(finWpt.lat, finWpt.lng);
              const spanPx = Math.hypot(fPt.x - sPt.x, fPt.y - sPt.y);
              const tgtProg = Math.max(0, Math.min(1, tgt.coveredKm / Math.max(1, tgt.totalDistanceKm)));
              startLiftPx = computeBallisticClimbLiftPx(tgtProg, spanPx);
            }
            const spinSign = Math.random() < 0.5 ? 1 : -1;
            const driftSign = Math.random() < 0.5 ? 1 : -1;
            const crashMode: 'spin-drop' | 'damaged-glide' =
              Math.random() < 0.48 ? 'spin-drop' : 'damaged-glide';
            const liveSpeedKm = tgt.currentSpeedKmPerSec ?? tgtSpec.simSpeedKmPerSec;
            const baseCrashSpeed =
              crashMode === 'spin-drop'
                ? Math.max(1.5, Math.min(5.8, liveSpeedKm * 0.16))
                : Math.max(6.2, Math.min(22, liveSpeedKm * (0.68 + Math.random() * 0.16)));
            const fallDurationSec =
              crashMode === 'spin-drop'
                ? (isDroneCrash ? 1.65 : 1.95) + Math.random() * 0.75
                : (isDroneCrash ? 3.1 : 3.4) + Math.random() * 1.65;
            crashingTargetsRef.current.push({
              id: `crash_${tgt.id}_${Date.now()}`,
              munitionId: tgt.munitionId,
              carrierAircraftId: tgt.carrierAircraftId,
              crashMode,
              lat: tgt.lat,
              lng: tgt.lng,
              bearingDeg: tgt.bearingDeg,
              visualHeadingDeg: tgt.visualHeadingDeg,
              baseHeadingDeg: tgt.visualHeadingDeg,
              spinRateDegPerSec:
                crashMode === 'spin-drop'
                  ? spinSign * ((isDroneCrash ? 380 : 450) + Math.random() * 240)
                  : spinSign * ((isDroneCrash ? 240 : 300) + Math.random() * 200),
              turnDriftDegPerSec:
                crashMode === 'spin-drop'
                  ? driftSign * (90 + Math.random() * 75)
                  : driftSign * (16 + Math.random() * 22),
              forwardSpeedKmPerSec: baseCrashSpeed,
              startLiftPx,
              fallDurationSec,
              ageSec: 0,
              trail: [{ lat: tgt.lat, lng: tgt.lng, altPx: startLiftPx }],
              seed: Math.random() * 100,
            });
            totalInterceptsRef.current += 1;
            callbacksRef.current.onTacticalEvent({
              kind: 'intercept',
              munitionId: tgt.munitionId,
              detail: `${interceptorLabel} · ${formatLocationLabel(tgt.lat, tgt.lng)}`,
            });
            const hitRegion = resolveIntelRegionAt(tgt.lat, tgt.lng);
            if (hitRegion) {
              const tgtFaction = resolveFlightFaction(tgt);
              const chMeta = resolveTelegramChannelForRegion(hitRegion.regionKey, tgtFaction);
              if (chMeta && chMeta.country !== tgtFaction) {
                const nearInfo = findNearestSettlementInfo(tgt.lat, tgt.lng, chMeta.country);
                callbacksRef.current.onTelegramIntel({
                  flightId: `int_${sam.id}`,
                  oblast: chMeta.oblast,
                  raionName: hitRegion.raionName || undefined,
                  munitionId: tgt.munitionId,
                  nearCity: nearInfo.fullLabel,
                  altitudeMode: getFlightAltitudeMode(tgt),
                  eventKind: 'intercepted',
                });
              }
            }
            soundFx.playAirIntercept(
              tgtSpec.profile === 'prop-drone' || tgtSpec.profile === 'jet-drone',
              sam.isGun,
            );
            statsDirty = true;
          } else {
            // Interceptor misses target and streaks past
            const deflect = (Math.random() < 0.5 ? 1 : -1) * (9 + Math.random() * 14);
            sam.missed = true;
            sam.overshootAge = 0;
            sam.bearingDeg = (sam.bearingDeg + deflect + 360) % 360;
            sam.visualHeadingDeg = sam.bearingDeg;
            if (!sam.isHeliBullet) {
              totalMissesRef.current += 1;
              callbacksRef.current.onTacticalEvent({
                kind: 'miss',
                munitionId: tgt.munitionId,
                detail: `${interceptorLabel} · промах (${formatLocationLabel(tgt.lat, tgt.lng)})`,
              });
              statsDirty = true;
            }
            nextInterceptors.push(sam);
          }
          continue;
        }

        const frac = stepKm / distKm;
        const nextPos = interpolatePath(sam.lat, sam.lng, tgt.lat, tgt.lng, frac);
        sam.lat = nextPos.lat;
        sam.lng = nextPos.lng;
        if (recordTrail) {
          sam.trail.push({ lat: sam.lat, lng: sam.lng });
          if (sam.trail.length > maxTrailLen) sam.trail.shift();
        }
        nextInterceptors.push(sam);
      }
      interceptorsRef.current = nextInterceptors;

      // D. Update mid-air intercept bursts, PVO launch plumes, burning crashing targets & ground explosions
      const nextBursts: InterceptBurst[] = [];
      for (const b of interceptBurstsRef.current) {
        b.age += simDt;
        if (b.age < b.duration) nextBursts.push(b);
      }
      interceptBurstsRef.current = nextBursts;

      const nextPlumes: PvoLaunchPlume[] = [];
      for (const pl of pvoLaunchFlashesRef.current) {
        pl.age += simDt;
        if (pl.age < pl.duration) nextPlumes.push(pl);
      }
      pvoLaunchFlashesRef.current = nextPlumes;

      const nextExplosions: ActiveExplosion[] = [];
      for (const exp of explosionsRef.current) {
        exp.age += simDt;
        if (exp.age < exp.duration) nextExplosions.push(exp);
      }
      explosionsRef.current = nextExplosions;

      const nextCrashing: CrashingTarget[] = [];
      for (const ct of crashingTargetsRef.current) {
        ct.ageSec += simDt;
        const fallFrac = Math.min(1, ct.ageSec / ct.fallDurationSec);
        if (simDt > 0) {
          if (ct.crashMode === 'spin-drop') {
            const curSpd = ct.forwardSpeedKmPerSec * (1 - 0.65 * fallFrac);
            ct.bearingDeg = (ct.bearingDeg + ct.turnDriftDegPerSec * simDt + 360) % 360;
            const stepKm = curSpd * simDt;
            const rad = (ct.bearingDeg * Math.PI) / 180;
            ct.lat += (Math.cos(rad) * stepKm) / 111.32;
            ct.lng +=
              (Math.sin(rad) * stepKm) /
              (111.32 * Math.max(0.2, Math.cos((ct.lat * Math.PI) / 180)));
            const spinRamp = Math.min(1, ct.ageSec / 0.22);
            ct.visualHeadingDeg =
              (ct.visualHeadingDeg + ct.spinRateDegPerSec * (0.35 + 0.85 * spinRamp) * simDt + 360) %
              360;
          } else {
            // Damaged glide: flies crippled for a short distance while wobbling/smoking, then spins down nearby
            const curSpd = ct.forwardSpeedKmPerSec * (1 - 0.58 * fallFrac);
            const driftRamp = 0.25 + fallFrac * 1.65;
            ct.bearingDeg = (ct.bearingDeg + ct.turnDriftDegPerSec * driftRamp * simDt + 360) % 360;
            const stepKm = curSpd * simDt;
            const rad = (ct.bearingDeg * Math.PI) / 180;
            ct.lat += (Math.cos(rad) * stepKm) / 111.32;
            ct.lng +=
              (Math.sin(rad) * stepKm) /
              (111.32 * Math.max(0.2, Math.cos((ct.lat * Math.PI) / 180)));
            if (fallFrac < 0.45) {
              const wobbleDeg = Math.sin(ct.ageSec * 10 + ct.seed) * 14 * Math.min(1, fallFrac * 3.5);
              ct.baseHeadingDeg = slewAngleDeg(ct.baseHeadingDeg, ct.bearingDeg, 180 * simDt);
              ct.visualHeadingDeg = (ct.baseHeadingDeg + wobbleDeg + 360) % 360;
            } else {
              const lateT = (fallFrac - 0.45) / 0.55;
              const spinSpeed = ct.spinRateDegPerSec * Math.pow(lateT, 1.3);
              ct.visualHeadingDeg = (ct.visualHeadingDeg + spinSpeed * simDt + 360) % 360;
            }
          }
          if (recordTrail) {
            const altPx = ct.startLiftPx * (1 - fallFrac * fallFrac);
            ct.trail.push({ lat: ct.lat, lng: ct.lng, altPx });
            if (ct.trail.length > 28) ct.trail.shift();
          }
        }

        if (ct.ageSec >= ct.fallDurationSec) {
          const crashSpec = MUNITION_BY_ID[ct.munitionId];
          if (!ct.carrierAircraftId && crashSpec.noWarhead) {
            decoyPopsRef.current.push({
              id: `nowh_crash_${ct.id}_${Date.now()}`,
              lat: ct.lat,
              lng: ct.lng,
              age: 0,
              duration: 2.0,
              isFoam: Boolean(crashSpec.isFoam),
              isRadarDecoy: Boolean(crashSpec.isRadarDecoy),
            });
            statsDirty = true;
          } else {
            const crashPower = ct.carrierAircraftId
              ? 1.25
              : crashSpec.profile === 'prop-drone'
                ? 0.82
                : crashSpec.profile === 'jet-drone'
                  ? 0.95
                  : 1.1;
            const { particles, fireLobes, smokePuffs, rotationRad, flipX } =
              createExplosionParticles(crashPower);
            explosionsRef.current.push({
              id: `exp_${ct.id}`,
              lat: ct.lat,
              lng: ct.lng,
              munitionId: ct.munitionId,
              age: 0,
              duration: 4.8 + crashPower * 0.85,
              power: crashPower,
              particles,
              fireLobes,
              smokePuffs,
              rotationRad,
              flipX,
            });
            totalExplosionsRef.current += 1;
            soundFx.playExplosion(
              crashPower,
              !ct.carrierAircraftId &&
                (crashSpec.profile === 'prop-drone' || crashSpec.profile === 'jet-drone'),
            );
            statsDirty = true;
          }
        } else {
          nextCrashing.push(ct);
        }
      }
      crashingTargetsRef.current = nextCrashing;

      const nextDecoyPops: typeof decoyPopsRef.current = [];
      for (const dp of decoyPopsRef.current) {
        dp.age += simDt;
        if (dp.age < dp.duration) nextDecoyPops.push(dp);
      }
      decoyPopsRef.current = nextDecoyPops;

      // D1.5. Fog-of-War reconnaissance scan + 25s intel decay timer (pauses cleanly when simDt === 0)
      // For AI PVOs, once 25s elapses without recon re-checking, the contact transitions into stale threat memory
      // so targets keep evading the old known spot until recon re-checks and confirms destruction or relocation.
      const RECON_INTEL_TTL_SEC = 25;
      if (gameModeRef.current === 'ai') {
        const simMinNow = Math.floor(smoothSimMinutesRef.current);
        const urgentSyncNeeded = (() => {
          let flipped = false;
          const stepObjectTimer = (
            obj: {
              id: string;
              isAi?: boolean;
              isRevealed?: boolean;
              intelStale?: boolean;
              reconDestroyedConfirmed?: boolean;
              reconRemainingSec?: number;
              lastSeenLat?: number;
              lastSeenLng?: number;
              lastSeenAtSimMin?: number;
            },
            liveLat: number,
            liveLng: number,
            isPersistentThreat = false,
            isDead = false,
          ) => {
            const seenNow = isPointInActiveRecon(liveLat, liveLng);
            if (seenNow) {
              if (isPersistentThreat && isDead) {
                if (!obj.reconDestroyedConfirmed || obj.isRevealed) flipped = true;
                reconExpiresRemainingRef.current.delete(obj.id);
              } else {
                if (!obj.isRevealed || obj.intelStale) flipped = true;
                reconExpiresRemainingRef.current.set(obj.id, RECON_INTEL_TTL_SEC);
              }
            } else if (obj.isRevealed) {
              const oldPosChecked =
                obj.lastSeenLat !== undefined &&
                obj.lastSeenLng !== undefined &&
                isPointInActiveRecon(obj.lastSeenLat, obj.lastSeenLng);
              if (oldPosChecked) {
                flipped = true;
                reconExpiresRemainingRef.current.delete(obj.id);
                return;
              }
              const prev =
                reconExpiresRemainingRef.current.get(obj.id) ??
                obj.reconRemainingSec ??
                RECON_INTEL_TTL_SEC;
              const next = Math.max(0, prev - simDt);
              reconExpiresRemainingRef.current.set(obj.id, next);
              if (next <= 0) {
                if (!isPersistentThreat || !obj.intelStale) {
                  flipped = true;
                }
              }
            } else {
              reconExpiresRemainingRef.current.delete(obj.id);
            }
          };

          for (const b of buildingsRef.current) {
            if (b.isAi) stepObjectTimer(b, b.lat, b.lng, false, b.hp <= 0);
          }
          for (const p of airDefensesRef.current) {
            if (!p.isAi || p.decoyPopped) continue;
            const mp = mobilePvoStateRef.current[p.id];
            stepObjectTimer(p, mp ? mp.lat : p.lat, mp ? mp.lng : p.lng, true, p.hp <= 0);
          }
          for (const l of launchersRef.current) {
            if (l.isAi) stepObjectTimer(l, l.lat, l.lng, false, false);
          }
          for (const af of airfieldsRef.current) {
            if (af.isAi) stepObjectTimer(af, af.lat, af.lng, false, false);
          }
          return flipped;
        })();

        if (urgentSyncNeeded || now - lastIntelSyncAtMsRef.current >= 220) {
          lastIntelSyncAtMsRef.current = now;
          const intelPatch: AiIntelPatch = {};
          let hasIntelChanges = false;

          const processAiIntelList = <
            T extends {
              id: string;
              isAi?: boolean;
              isRevealed?: boolean;
              intelStale?: boolean;
              reconDestroyedConfirmed?: boolean;
              reconRemainingSec?: number;
              lastSeenLat?: number;
              lastSeenLng?: number;
              lastSeenAtSimMin?: number;
            },
          >(
            items: T[],
            getLivePos: (item: T) => { lat: number; lng: number } | null,
            movedDistThresholdKm: number,
            options?: {
              persistAsStaleWhenExpired?: boolean;
              isDestroyed?: (item: T) => boolean;
              onReconVerified?: (item: T, status: 'destroyed' | 'empty') => void;
            },
          ): AiIntelUpdateEntry[] => {
            const updates: AiIntelUpdateEntry[] = [];
            for (const item of items) {
              const pos = getLivePos(item);
              if (!pos) continue;
              const seenNow = isPointInActiveRecon(pos.lat, pos.lng);
              const destroyed = Boolean(options?.isDestroyed?.(item));
              if (seenNow) {
                if (options?.persistAsStaleWhenExpired && destroyed) {
                  reconExpiresRemainingRef.current.delete(item.id);
                  if (!item.reconDestroyedConfirmed || item.isRevealed) {
                    const wasKnown = Boolean(item.isRevealed);
                    item.isRevealed = false;
                    item.intelStale = false;
                    item.reconDestroyedConfirmed = true;
                    item.reconRemainingSec = undefined;
                    item.lastSeenLat = undefined;
                    item.lastSeenLng = undefined;
                    item.lastSeenAtSimMin = undefined;
                    if (hoveredPvoIdRef.current === item.id) hoveredPvoIdRef.current = null;
                    updates.push({
                      id: item.id,
                      isRevealed: false,
                      intelStale: false,
                      reconDestroyedConfirmed: true,
                      reconRemainingSec: undefined,
                    });
                    if (wasKnown) {
                      options.onReconVerified?.(item, 'destroyed');
                    }
                  }
                  continue;
                }
                reconExpiresRemainingRef.current.set(item.id, RECON_INTEL_TTL_SEC);
                const movedSinceSeen =
                  !item.isRevealed ||
                  Boolean(item.intelStale) ||
                  Boolean(item.reconDestroyedConfirmed) ||
                  item.reconRemainingSec !== RECON_INTEL_TTL_SEC ||
                  item.lastSeenLat === undefined ||
                  item.lastSeenLng === undefined ||
                  haversineDistanceKm(pos.lat, pos.lng, item.lastSeenLat, item.lastSeenLng) >
                    movedDistThresholdKm ||
                  item.lastSeenAtSimMin !== simMinNow;
                if (movedSinceSeen) {
                  item.isRevealed = true;
                  item.intelStale = false;
                  item.reconDestroyedConfirmed = false;
                  item.reconRemainingSec = RECON_INTEL_TTL_SEC;
                  item.lastSeenLat = pos.lat;
                  item.lastSeenLng = pos.lng;
                  item.lastSeenAtSimMin = simMinNow;
                  updates.push({
                    id: item.id,
                    isRevealed: true,
                    intelStale: false,
                    reconDestroyedConfirmed: false,
                    reconRemainingSec: RECON_INTEL_TTL_SEC,
                    lastSeenLat: pos.lat,
                    lastSeenLng: pos.lng,
                    lastSeenAtSimMin: simMinNow,
                  });
                }
              } else if (item.isRevealed) {
                const rem =
                  reconExpiresRemainingRef.current.get(item.id) ??
                  item.reconRemainingSec ??
                  RECON_INTEL_TTL_SEC;
                const oldPosChecked =
                  item.lastSeenLat !== undefined &&
                  item.lastSeenLng !== undefined &&
                  isPointInActiveRecon(item.lastSeenLat, item.lastSeenLng);
                const movedGhostDiscoveredEmpty =
                  oldPosChecked &&
                  (destroyed ||
                    haversineDistanceKm(pos.lat, pos.lng, item.lastSeenLat!, item.lastSeenLng!) >
                      movedDistThresholdKm);
                if (movedGhostDiscoveredEmpty || (!options?.persistAsStaleWhenExpired && rem <= 0)) {
                  reconExpiresRemainingRef.current.delete(item.id);
                  item.isRevealed = false;
                  item.intelStale = false;
                  if (destroyed && options?.persistAsStaleWhenExpired) {
                    item.reconDestroyedConfirmed = true;
                  }
                  item.reconRemainingSec = undefined;
                  item.lastSeenLat = undefined;
                  item.lastSeenLng = undefined;
                  item.lastSeenAtSimMin = undefined;
                  if (hoveredBuildingIdRef.current === item.id) hoveredBuildingIdRef.current = null;
                  if (hoveredPvoIdRef.current === item.id) hoveredPvoIdRef.current = null;
                  if (hoveredLauncherIdRef.current === item.id) hoveredLauncherIdRef.current = null;
                  if (hoveredAirfieldIdRef.current === item.id) hoveredAirfieldIdRef.current = null;
                  updates.push({
                    id: item.id,
                    isRevealed: false,
                    intelStale: false,
                    reconDestroyedConfirmed: Boolean(item.reconDestroyedConfirmed),
                    reconRemainingSec: undefined,
                  });
                  if (movedGhostDiscoveredEmpty) {
                    options?.onReconVerified?.(item, destroyed ? 'destroyed' : 'empty');
                  }
                } else if (options?.persistAsStaleWhenExpired && rem <= 0) {
                  if (!item.intelStale || item.reconRemainingSec !== 0) {
                    item.isRevealed = true;
                    item.intelStale = true;
                    item.reconRemainingSec = 0;
                    updates.push({
                      id: item.id,
                      isRevealed: true,
                      intelStale: true,
                      reconRemainingSec: 0,
                      lastSeenLat: item.lastSeenLat ?? pos.lat,
                      lastSeenLng: item.lastSeenLng ?? pos.lng,
                      lastSeenAtSimMin: item.lastSeenAtSimMin ?? simMinNow,
                    });
                  }
                } else {
                  const ceilSec = Math.ceil(rem);
                  if (item.reconRemainingSec !== ceilSec || item.intelStale) {
                    item.intelStale = false;
                    item.reconRemainingSec = ceilSec;
                    updates.push({
                      id: item.id,
                      isRevealed: true,
                      intelStale: false,
                      reconRemainingSec: ceilSec,
                      lastSeenLat: item.lastSeenLat ?? pos.lat,
                      lastSeenLng: item.lastSeenLng ?? pos.lng,
                      lastSeenAtSimMin: item.lastSeenAtSimMin ?? simMinNow,
                    });
                  }
                }
              }
            }
            return updates;
          };

          const bUpdates = processAiIntelList(
            buildingsRef.current,
            (b) => (b.isAi ? { lat: b.lat, lng: b.lng } : null),
            1.2,
          );
          if (bUpdates.length > 0) {
            intelPatch.buildings = bUpdates;
            hasIntelChanges = true;
          }

          const pUpdates = processAiIntelList(
            airDefensesRef.current,
            (p) => {
              if (!p.isAi || p.decoyPopped) return null;
              const mp = mobilePvoStateRef.current[p.id];
              return { lat: mp ? mp.lat : p.lat, lng: mp ? mp.lng : p.lng };
            },
            1.5,
            {
              persistAsStaleWhenExpired: true,
              isDestroyed: (p) => p.hp <= 0,
              onReconVerified: (p, status) => {
                const pSpec = AIR_DEFENSE_BY_ID[p.airDefenseId];
                const msg =
                  status === 'destroyed'
                    ? `Разведка: ${pSpec.shortName} уничтожен полностью — пролёт через позицию открыт`
                    : `Разведка: на старой точке ${pSpec.shortName} пусто — ПВО сменило позицию`;
                callbacksRef.current.onWarning(msg);
                callbacksRef.current.onTacticalEvent({
                  kind: 'impact',
                  munitionId: 'recon-drone',
                  detail: msg,
                });
              },
            },
          );
          if (pUpdates.length > 0) {
            intelPatch.airDefenses = pUpdates;
            hasIntelChanges = true;
          }

          const lUpdates = processAiIntelList(
            launchersRef.current,
            (l) => (l.isAi ? { lat: l.lat, lng: l.lng } : null),
            1.2,
          );
          if (lUpdates.length > 0) {
            intelPatch.launchers = lUpdates;
            hasIntelChanges = true;
          }

          const afUpdates = processAiIntelList(
            airfieldsRef.current,
            (af) => (af.isAi ? { lat: af.lat, lng: af.lng } : null),
            1.2,
          );
          if (afUpdates.length > 0) {
            intelPatch.airfields = afUpdates;
            hasIntelChanges = true;
          }

        // Reverse FoW: AI Orlan-10 recon drones scanning over player infrastructure, PVO, airfields & launchers
        const pBUpdates: AiPlayerDiscoveryEntry[] = [];
        for (const b of buildingsRef.current) {
          if (b.isAi || b.hp <= 0 || b.isRevealedToAi) continue;
          if (isPointInAiRecon(b.lat, b.lng)) {
            b.isRevealedToAi = true;
            pBUpdates.push({ id: b.id, isRevealedToAi: true });
          }
        }
        if (pBUpdates.length > 0) {
          intelPatch.playerBuildings = pBUpdates;
          hasIntelChanges = true;
        }

        const pPvoUpdates: AiPlayerDiscoveryEntry[] = [];
        for (const p of airDefensesRef.current) {
          if (p.isAi || p.hp <= 0 || p.isRevealedToAi) continue;
          const mp = mobilePvoStateRef.current[p.id];
          const liveLat = mp ? mp.lat : p.lat;
          const liveLng = mp ? mp.lng : p.lng;
          if (isPointInAiRecon(liveLat, liveLng)) {
            p.isRevealedToAi = true;
            pPvoUpdates.push({ id: p.id, isRevealedToAi: true });
          }
        }
        if (pPvoUpdates.length > 0) {
          intelPatch.playerAirDefenses = pPvoUpdates;
          hasIntelChanges = true;
        }

        const pLUpdates: AiPlayerDiscoveryEntry[] = [];
        for (const l of launchersRef.current) {
          if (l.isAi || l.isRevealedToAi) continue;
          if (isPointInAiRecon(l.lat, l.lng)) {
            l.isRevealedToAi = true;
            pLUpdates.push({ id: l.id, isRevealedToAi: true });
          }
        }
        if (pLUpdates.length > 0) {
          intelPatch.playerLaunchers = pLUpdates;
          hasIntelChanges = true;
        }

        const pAfUpdates: AiPlayerDiscoveryEntry[] = [];
        for (const af of airfieldsRef.current) {
          if (af.isAi || af.isRevealedToAi) continue;
          if (isPointInAiRecon(af.lat, af.lng)) {
            af.isRevealedToAi = true;
            pAfUpdates.push({ id: af.id, isRevealedToAi: true });
          }
        }
        if (pAfUpdates.length > 0) {
          intelPatch.playerAirfields = pAfUpdates;
          hasIntelChanges = true;
        }

        if (hasIntelChanges) {
          callbacksRef.current.onAiIntelSync?.(intelPatch);
        }
        }
      }

      // D2. Sync building fire intensity & run Fire Station truck dispatch / water extinguishing
      {
        const simDt = dt * timeScaleRef.current;
        const activeBuildingMap = new Map<string, PlacedBuilding>();
        for (const b of buildingsRef.current) {
          activeBuildingMap.set(b.id, b);
          if (b.hp >= b.maxHp) {
            buildingFireIntensityRef.current.delete(b.id);
            buildingFireBaseIntensityRef.current.delete(b.id);
            buildingFireDurationSimSecRef.current.delete(b.id);
            buildingFireDispatchReadyAtRef.current.delete(b.id);
            buildingRescueReportRef.current.delete(b.id);
            extinguishedBuildingsRef.current.delete(b.id);
          } else if (
            !extinguishedBuildingsRef.current.has(b.id) &&
            !buildingFireIntensityRef.current.has(b.id)
          ) {
            const initFire =
              b.hp <= 0 ? 0.95 : Math.min(1, 0.4 + (1 - b.hp / Math.max(1, b.maxHp)) * 0.6);
            buildingFireIntensityRef.current.set(b.id, initFire);
            buildingFireBaseIntensityRef.current.set(b.id, initFire);
            buildingFireDurationSimSecRef.current.set(b.id, calcFireExtinguishDurationSimSec(b));
            if (!buildingFireDispatchReadyAtRef.current.has(b.id)) {
              buildingFireDispatchReadyAtRef.current.set(
                b.id,
                simClockSecRef.current + 5.0 + Math.random() * 4.0,
              );
            }
          }
        }
        for (const bid of [...buildingFireIntensityRef.current.keys()]) {
          if (!activeBuildingMap.has(bid)) {
            buildingFireIntensityRef.current.delete(bid);
            buildingFireBaseIntensityRef.current.delete(bid);
            buildingFireDurationSimSecRef.current.delete(bid);
            buildingFireDispatchReadyAtRef.current.delete(bid);
            buildingRescueReportRef.current.delete(bid);
            extinguishedBuildingsRef.current.delete(bid);
          }
        }

        const emitRescueStageReport = (
          report: PendingBuildingRescueReport,
          stage: 'arrived' | 'update' | 'extinguished',
          k: number,
          w: number,
          prevK?: number,
          prevW?: number,
        ) => {
          callbacksRef.current.onTelegramIntel({
            flightId: `${report.idBase}_ff_${stage}`,
            oblast: report.oblast,
            raionName: report.raionName,
            munitionId: report.munitionId,
            nearCity: report.nearCity,
            targetBuildingId: report.buildingId,
            targetBuildingName: report.buildingShortName,
            buildingDestroyed: report.isDestroyed,
            casualtiesKilled: k,
            casualtiesWounded: w,
            prevCasualtiesKilled: prevK,
            prevCasualtiesWounded: prevW,
            firefighterReportStage: stage,
            isNightStrike: report.isNight,
            altitudeMode: 'normal',
            eventKind: 'explosion',
          });
        };

        const fireStations = buildingsRef.current.filter(
          (b) => b.buildingId === 'fire-station' && b.hp > 0,
        );
        const simGroundZoomScale = computeGroundObjectZoomScale(zoomNow);
        const simBScale = buildingScaleRef.current * simGroundZoomScale;
        const getPxPerKmAtLat = (lat: number) => {
          const cosLat = Math.max(0.2, Math.cos(lat * 0.017453292519943295));
          return Math.max(0.15, mercLngFactor / (111.32 * cosLat));
        };
        const calcStandoffKm = (lat: number) =>
          Math.min(1.35, Math.max(0.03, (28 * simBScale) / getPxPerKmAtLat(lat)));

        const pickBurningTargetForStation = (station: PlacedBuilding): PlacedBuilding | null => {
          let best: PlacedBuilding | null = null;
          let bestScore = Infinity;
          for (const b of buildingsRef.current) {
            const fireLvl = buildingFireIntensityRef.current.get(b.id) ?? 0;
            if (fireLvl <= 0.01) continue;
            const dispatchReadyAt = buildingFireDispatchReadyAtRef.current.get(b.id) ?? 0;
            if (simClockSecRef.current < dispatchReadyAt) continue;
            if (gameModeRef.current === 'ai' && Boolean(b.isAi) !== Boolean(station.isAi)) {
              continue;
            }
            const distKm = haversineDistanceKm(station.lat, station.lng, b.lat, b.lng);
            if (distKm > FIRE_STATION_RANGE_KM) continue;
            const assignedCount = fireTrucksRef.current.filter(
              (t) => t.targetBuildingId === b.id && t.state !== 'returning',
            ).length;
            if (assignedCount >= 3) continue;
            const selfPenalty = b.id === station.id ? 25 : 0;
            const deadPenalty = b.hp <= 0 ? 18 : 0;
            const loadPenalty = assignedCount * 14;
            const score = distKm + selfPenalty + deadPenalty + loadPenalty;
            if (score < bestScore) {
              bestScore = score;
              best = b;
            }
          }
          return best;
        };

        // Dispatch up to 2 trucks per active fire station when nearby buildings burn
        for (const station of fireStations) {
          const stationTrucks = fireTrucksRef.current.filter((t) => t.stationId === station.id);
          if (stationTrucks.length >= 2) continue;
          const tgt = pickBurningTargetForStation(station);
          if (!tgt) continue;
          const existingForTgt = fireTrucksRef.current.filter(
            (t) => t.targetBuildingId === tgt.id && t.state !== 'returning',
          ).length;
          const baseAng =
            computeBearingDeg(tgt.lat, tgt.lng, station.lat, station.lng) * (Math.PI / 180);
          const angleOffset =
            existingForTgt === 0 ? 0.35 : existingForTgt === 1 ? -0.55 : 1.15;
          const headingToFire = computeVisualBearingDeg(station.lat, station.lng, tgt.lat, tgt.lng);
          fireTrucksRef.current.push({
            id: `ftruck_${station.id}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            stationId: station.id,
            targetBuildingId: tgt.id,
            state: 'to-fire',
            lat: station.lat,
            lng: station.lng,
            headingDeg: headingToFire,
            standoffAngleRad: baseAng + angleOffset,
            isAi: station.isAi,
          });
        }

        // Advance active fire trucks (5-9s dispatch delay, steady driving, 2-4 game hours extinguishing based on HP)
        const TRUCK_SPEED_KM_PER_SEC = 7.2;
        const sprayingCounts = new Map<string, number>();
        for (const t of fireTrucksRef.current) {
          if (t.state === 'spraying' && t.targetBuildingId) {
            sprayingCounts.set(t.targetBuildingId, (sprayingCounts.get(t.targetBuildingId) ?? 0) + 1);
          }
        }
        const nextTrucks: FireTruckEntity[] = [];

        for (const truck of fireTrucksRef.current) {
          const homeStation = activeBuildingMap.get(truck.stationId);
          const tgt = truck.targetBuildingId ? activeBuildingMap.get(truck.targetBuildingId) : undefined;
          const tgtFire = tgt ? buildingFireIntensityRef.current.get(tgt.id) ?? 0 : 0;

          if (truck.state === 'to-fire') {
            if (!tgt || tgtFire <= 0.008) {
              const nextTgt = homeStation && homeStation.hp > 0 ? pickBurningTargetForStation(homeStation) : null;
              if (nextTgt) {
                truck.targetBuildingId = nextTgt.id;
              } else {
                truck.targetBuildingId = null;
                truck.state = 'returning';
              }
            }
          }

          if (truck.state === 'to-fire' && truck.targetBuildingId) {
            const activeTgt = activeBuildingMap.get(truck.targetBuildingId);
            if (!activeTgt) {
              truck.targetBuildingId = null;
              truck.state = 'returning';
            } else {
              const standoffBearingDeg = ((truck.standoffAngleRad * 180) / Math.PI + 360) % 360;
              const tgtStandoffKm = calcStandoffKm(activeTgt.lat);
              const destPt =
                activeTgt.id === truck.stationId
                  ? computePointAheadKm(activeTgt.lat, activeTgt.lng, standoffBearingDeg, Math.max(0.05, tgtStandoffKm))
                  : computePointAheadKm(activeTgt.lat, activeTgt.lng, standoffBearingDeg, tgtStandoffKm);
              const distKm = haversineDistanceKm(truck.lat, truck.lng, destPt.lat, destPt.lng);
              const stepKm = TRUCK_SPEED_KM_PER_SEC * simDt;
              truck.headingDeg = computeVisualBearingDeg(truck.lat, truck.lng, destPt.lat, destPt.lng);
              if (distKm <= Math.max(0.04, stepKm)) {
                truck.lat = destPt.lat;
                truck.lng = destPt.lng;
                truck.state = 'spraying';
                truck.headingDeg = computeVisualBearingDeg(
                  truck.lat,
                  truck.lng,
                  activeTgt.lat,
                  activeTgt.lng,
                );
              } else {
                const pos = interpolatePath(truck.lat, truck.lng, destPt.lat, destPt.lng, stepKm / distKm);
                truck.lat = pos.lat;
                truck.lng = pos.lng;
              }
            }
            nextTrucks.push(truck);
          } else if (truck.state === 'spraying') {
            if (!tgt || tgtFire <= 0.008) {
              if (tgt) {
                buildingFireIntensityRef.current.delete(tgt.id);
                buildingFireBaseIntensityRef.current.delete(tgt.id);
                buildingFireDurationSimSecRef.current.delete(tgt.id);
                buildingFireDispatchReadyAtRef.current.delete(tgt.id);
                extinguishedBuildingsRef.current.add(tgt.id);
              }
              const nextTgt = homeStation && homeStation.hp > 0 ? pickBurningTargetForStation(homeStation) : null;
              if (nextTgt) {
                truck.targetBuildingId = nextTgt.id;
                truck.state = 'to-fire';
              } else {
                truck.targetBuildingId = null;
                truck.state = 'returning';
              }
            } else {
              const standoffBearingDeg = ((truck.standoffAngleRad * 180) / Math.PI + 360) % 360;
              const desiredKm = calcStandoffKm(tgt.lat);
              const desiredPt = computePointAheadKm(tgt.lat, tgt.lng, standoffBearingDeg, desiredKm);
              const driftKm = haversineDistanceKm(truck.lat, truck.lng, desiredPt.lat, desiredPt.lng);
              if (driftKm > Math.max(0.05, desiredKm * 0.35) && simDt > 0) {
                const adjStep = Math.min(driftKm, TRUCK_SPEED_KM_PER_SEC * 1.4 * simDt);
                if (adjStep >= driftKm) {
                  truck.lat = desiredPt.lat;
                  truck.lng = desiredPt.lng;
                } else {
                  const adjPos = interpolatePath(
                    truck.lat,
                    truck.lng,
                    desiredPt.lat,
                    desiredPt.lng,
                    adjStep / driftKm,
                  );
                  truck.lat = adjPos.lat;
                  truck.lng = adjPos.lng;
                }
              }
              truck.headingDeg = computeVisualBearingDeg(truck.lat, truck.lng, tgt.lat, tgt.lng);
              const initFire = buildingFireBaseIntensityRef.current.get(tgt.id) ?? tgtFire;
              const durSimSec =
                buildingFireDurationSimSecRef.current.get(tgt.id) ??
                calcFireExtinguishDurationSimSec(tgt);
              const activeSprayers = Math.max(1, sprayingCounts.get(tgt.id) ?? 1);
              const multiTruckBoost = 1 + Math.min(2, activeSprayers - 1) * 0.22;
              const perTruckRate = (initFire / Math.max(1, durSimSec)) * (multiTruckBoost / activeSprayers);
              const nextFire = Math.max(0, tgtFire - perTruckRate * simDt);
              if (nextFire <= 0.008) {
                const rescueRep = buildingRescueReportRef.current.get(tgt.id);
                if (rescueRep && rescueRep.stage < 3) {
                  emitRescueStageReport(
                    rescueRep,
                    'extinguished',
                    rescueRep.targetKilled,
                    rescueRep.targetWounded,
                    rescueRep.stage > 0 ? rescueRep.reportedKilled : undefined,
                    rescueRep.stage > 0 ? rescueRep.reportedWounded : undefined,
                  );
                  rescueRep.reportedKilled = rescueRep.targetKilled;
                  rescueRep.reportedWounded = rescueRep.targetWounded;
                  rescueRep.stage = 3;
                  buildingRescueReportRef.current.delete(tgt.id);
                }
                buildingFireIntensityRef.current.delete(tgt.id);
                buildingFireBaseIntensityRef.current.delete(tgt.id);
                buildingFireDurationSimSecRef.current.delete(tgt.id);
                buildingFireDispatchReadyAtRef.current.delete(tgt.id);
                extinguishedBuildingsRef.current.add(tgt.id);
                const nextTgt = homeStation && homeStation.hp > 0 ? pickBurningTargetForStation(homeStation) : null;
                if (nextTgt) {
                  truck.targetBuildingId = nextTgt.id;
                  truck.state = 'to-fire';
                } else {
                  truck.targetBuildingId = null;
                  truck.state = 'returning';
                }
              } else {
                buildingFireIntensityRef.current.set(tgt.id, nextFire);
                const rescueRep = buildingRescueReportRef.current.get(tgt.id);
                if (rescueRep) {
                  if (rescueRep.firstSprayAtSimSec === null) {
                    rescueRep.firstSprayAtSimSec = simClockSecRef.current;
                  }
                  const sprayElapsed = simClockSecRef.current - rescueRep.firstSprayAtSimSec;
                  const extinguishProgress = 1 - nextFire / Math.max(0.05, initFire);

                  if (rescueRep.stage === 0 && (sprayElapsed >= 1.1 || extinguishProgress >= 0.08)) {
                    let k1 = 0;
                    if (rescueRep.targetKilled >= 3) {
                      k1 = Math.max(1, Math.floor(rescueRep.targetKilled * (0.28 + Math.random() * 0.2)));
                    } else if (rescueRep.targetKilled === 2) {
                      k1 = Math.random() < 0.45 ? 0 : 1;
                    } else if (rescueRep.targetKilled === 1) {
                      k1 = Math.random() < 0.65 ? 0 : 1;
                    }
                    let w1 = 0;
                    if (rescueRep.targetWounded >= 4) {
                      w1 = Math.max(1, Math.floor(rescueRep.targetWounded * (0.32 + Math.random() * 0.22)));
                    } else if (rescueRep.targetWounded >= 2) {
                      w1 = 1;
                    } else if (rescueRep.targetWounded === 1) {
                      w1 = Math.random() < 0.55 ? 0 : 1;
                    }
                    if (k1 === 0 && w1 === 0 && rescueRep.targetWounded >= 1) {
                      w1 = 1;
                    }
                    emitRescueStageReport(rescueRep, 'arrived', k1, w1);
                    rescueRep.reportedKilled = k1;
                    rescueRep.reportedWounded = w1;
                    rescueRep.stage = 1;
                    rescueRep.lastReportAtSimSec = simClockSecRef.current;
                  } else if (
                    rescueRep.stage === 1 &&
                    extinguishProgress >= 0.44 &&
                    simClockSecRef.current - rescueRep.lastReportAtSimSec >= 2.2
                  ) {
                    const kRem = rescueRep.targetKilled - rescueRep.reportedKilled;
                    const wRem = rescueRep.targetWounded - rescueRep.reportedWounded;
                    if (kRem > 0 || wRem > 0) {
                      let k2 = rescueRep.reportedKilled;
                      if (kRem >= 2) {
                        k2 = Math.min(
                          rescueRep.targetKilled - 1,
                          rescueRep.reportedKilled + Math.max(1, Math.floor(kRem * 0.55)),
                        );
                      } else if (kRem === 1) {
                        k2 = rescueRep.targetKilled;
                      }
                      let w2 = rescueRep.reportedWounded;
                      if (wRem >= 2) {
                        w2 = Math.min(
                          rescueRep.targetWounded - 1,
                          rescueRep.reportedWounded + Math.max(1, Math.floor(wRem * 0.55)),
                        );
                      } else if (wRem === 1) {
                        w2 = rescueRep.targetWounded;
                      }
                      emitRescueStageReport(
                        rescueRep,
                        'update',
                        k2,
                        w2,
                        rescueRep.reportedKilled,
                        rescueRep.reportedWounded,
                      );
                      rescueRep.reportedKilled = k2;
                      rescueRep.reportedWounded = w2;
                      rescueRep.lastReportAtSimSec = simClockSecRef.current;
                    }
                    rescueRep.stage = 2;
                  }
                }
              }
            }
            nextTrucks.push(truck);
          } else {
            // returning to fire station
            if (!homeStation || homeStation.hp <= 0) {
              continue;
            }
            const newFire = pickBurningTargetForStation(homeStation);
            if (newFire) {
              truck.targetBuildingId = newFire.id;
              truck.state = 'to-fire';
              nextTrucks.push(truck);
              continue;
            }
            const distHomeKm = haversineDistanceKm(
              truck.lat,
              truck.lng,
              homeStation.lat,
              homeStation.lng,
            );
            const stepKm = (TRUCK_SPEED_KM_PER_SEC * 0.9) * simDt;
            truck.headingDeg = computeVisualBearingDeg(
              truck.lat,
              truck.lng,
              homeStation.lat,
              homeStation.lng,
            );
            if (distHomeKm <= Math.max(0.75, stepKm)) {
              continue; // arrived back at station
            }
            const pos = interpolatePath(
              truck.lat,
              truck.lng,
              homeStation.lat,
              homeStation.lng,
              stepKm / distHomeKm,
            );
            truck.lat = pos.lat;
            truck.lng = pos.lng;
            nextTrucks.push(truck);
          }
        }
        fireTrucksRef.current = nextTrucks;

        // D3. DTEK repair crews: drive slowly to damaged substations, hubs & ТЭС within DTEK_RANGE_KM and repair very slowly
        const isDtekTargetableNode = (b: PlacedBuilding) =>
          b.buildingId === 'power-plant' ||
          b.buildingId === 'hub-substation' ||
          b.buildingId === 'substation';

        for (const b of buildingsRef.current) {
          if (!isDtekTargetableNode(b)) continue;
          if (b.hp >= b.maxHp) {
            dtekDispatchReadyAtRef.current.delete(b.id);
            dtekRepairAccumRef.current.delete(b.id);
          } else if (!dtekDispatchReadyAtRef.current.has(b.id)) {
            dtekDispatchReadyAtRef.current.set(
              b.id,
              simClockSecRef.current + 4.0 + Math.random() * 3.0,
            );
          }
        }
        for (const bid of [...dtekDispatchReadyAtRef.current.keys()]) {
          if (!activeBuildingMap.has(bid)) {
            dtekDispatchReadyAtRef.current.delete(bid);
            dtekRepairAccumRef.current.delete(bid);
          }
        }

        const dtekDepots = buildingsRef.current.filter(
          (b) => b.buildingId === 'dtek' && b.hp > 0,
        );
        const calcDtekStandoffKm = (lat: number) =>
          Math.min(1.5, Math.max(0.035, (30 * simBScale) / getPxPerKmAtLat(lat)));

        const pickRepairTargetForDepot = (depot: PlacedBuilding): PlacedBuilding | null => {
          let best: PlacedBuilding | null = null;
          let bestScore = Infinity;
          for (const b of buildingsRef.current) {
            if (!isDtekTargetableNode(b)) continue;
            if (b.hp >= b.maxHp) continue;
            const readyAt = dtekDispatchReadyAtRef.current.get(b.id) ?? 0;
            if (simClockSecRef.current < readyAt) continue;
            if (gameModeRef.current === 'ai' && Boolean(b.isAi) !== Boolean(depot.isAi)) {
              continue;
            }
            const distKm = haversineDistanceKm(depot.lat, depot.lng, b.lat, b.lng);
            if (distKm > DTEK_RANGE_KM) continue;
            const assignedCount = dtekTrucksRef.current.filter(
              (t) => t.targetBuildingId === b.id && t.state !== 'returning',
            ).length;
            if (assignedCount >= 2) continue;
            // Prioritize critical backbone nodes (hubs & power plants first, then substations)
            const priorityOffset =
              b.buildingId === 'hub-substation'
                ? -22
                : b.buildingId === 'power-plant'
                  ? -16
                  : 0;
            const blackoutBonus = b.hp <= 0 ? -10 : 0;
            const score = distKm + priorityOffset + blackoutBonus + assignedCount * 18;
            if (score < bestScore) {
              bestScore = score;
              best = b;
            }
          }
          return best;
        };

        for (const depot of dtekDepots) {
          const depotTrucks = dtekTrucksRef.current.filter((t) => t.depotId === depot.id);
          if (depotTrucks.length >= 2) continue;
          const tgt = pickRepairTargetForDepot(depot);
          if (!tgt) continue;
          const existingForTgt = dtekTrucksRef.current.filter(
            (t) => t.targetBuildingId === tgt.id && t.state !== 'returning',
          ).length;
          const baseAng =
            computeBearingDeg(tgt.lat, tgt.lng, depot.lat, depot.lng) * (Math.PI / 180);
          const angleOffset = existingForTgt === 0 ? 0.42 : -0.62;
          const headingToSite = computeVisualBearingDeg(depot.lat, depot.lng, tgt.lat, tgt.lng);
          dtekTrucksRef.current.push({
            id: `dtek_truck_${depot.id}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            depotId: depot.id,
            targetBuildingId: tgt.id,
            state: 'to-site',
            lat: depot.lat,
            lng: depot.lng,
            headingDeg: headingToSite,
            standoffAngleRad: baseAng + angleOffset,
            isAi: depot.isAi,
          });
        }

        const DTEK_SPEED_KM_PER_SEC = 2.6;
        const dtekRepairCounts = new Map<string, number>();
        for (const t of dtekTrucksRef.current) {
          if (t.state === 'repairing' && t.targetBuildingId) {
            dtekRepairCounts.set(t.targetBuildingId, (dtekRepairCounts.get(t.targetBuildingId) ?? 0) + 1);
          }
        }
        const nextDtekTrucks: DtekTruckEntity[] = [];
        const repairedHpMap = new Map<string, number>();
        let urgentGridRefresh = false;

        for (const truck of dtekTrucksRef.current) {
          const homeDepot = activeBuildingMap.get(truck.depotId);
          const tgt = truck.targetBuildingId ? activeBuildingMap.get(truck.targetBuildingId) : undefined;

          if (truck.state === 'to-site') {
            if (!tgt || tgt.hp >= tgt.maxHp) {
              const nextTgt = homeDepot && homeDepot.hp > 0 ? pickRepairTargetForDepot(homeDepot) : null;
              if (nextTgt) {
                truck.targetBuildingId = nextTgt.id;
              } else {
                truck.targetBuildingId = null;
                truck.state = 'returning';
              }
            }
          }

          if (truck.state === 'to-site' && truck.targetBuildingId) {
            const activeTgt = activeBuildingMap.get(truck.targetBuildingId);
            if (!activeTgt) {
              truck.targetBuildingId = null;
              truck.state = 'returning';
            } else {
              const standoffBearingDeg = ((truck.standoffAngleRad * 180) / Math.PI + 360) % 360;
              const destPt = computePointAheadKm(
                activeTgt.lat,
                activeTgt.lng,
                standoffBearingDeg,
                calcDtekStandoffKm(activeTgt.lat),
              );
              const distKm = haversineDistanceKm(truck.lat, truck.lng, destPt.lat, destPt.lng);
              const stepKm = DTEK_SPEED_KM_PER_SEC * simDt;
              truck.headingDeg = computeVisualBearingDeg(truck.lat, truck.lng, destPt.lat, destPt.lng);
              if (distKm <= Math.max(0.04, stepKm)) {
                truck.lat = destPt.lat;
                truck.lng = destPt.lng;
                truck.state = 'repairing';
                truck.headingDeg = computeVisualBearingDeg(
                  truck.lat,
                  truck.lng,
                  activeTgt.lat,
                  activeTgt.lng,
                );
              } else {
                const pos = interpolatePath(truck.lat, truck.lng, destPt.lat, destPt.lng, stepKm / distKm);
                truck.lat = pos.lat;
                truck.lng = pos.lng;
              }
            }
            nextDtekTrucks.push(truck);
          } else if (truck.state === 'repairing') {
            if (!tgt || tgt.hp >= tgt.maxHp) {
              const nextTgt = homeDepot && homeDepot.hp > 0 ? pickRepairTargetForDepot(homeDepot) : null;
              if (nextTgt) {
                truck.targetBuildingId = nextTgt.id;
                truck.state = 'to-site';
              } else {
                truck.targetBuildingId = null;
                truck.state = 'returning';
              }
            } else {
              const standoffBearingDeg = ((truck.standoffAngleRad * 180) / Math.PI + 360) % 360;
              const desiredKm = calcDtekStandoffKm(tgt.lat);
              const desiredPt = computePointAheadKm(tgt.lat, tgt.lng, standoffBearingDeg, desiredKm);
              const driftKm = haversineDistanceKm(truck.lat, truck.lng, desiredPt.lat, desiredPt.lng);
              if (driftKm > Math.max(0.05, desiredKm * 0.35) && simDt > 0) {
                const adjStep = Math.min(driftKm, DTEK_SPEED_KM_PER_SEC * 1.4 * simDt);
                if (adjStep >= driftKm) {
                  truck.lat = desiredPt.lat;
                  truck.lng = desiredPt.lng;
                } else {
                  const adjPos = interpolatePath(
                    truck.lat,
                    truck.lng,
                    desiredPt.lat,
                    desiredPt.lng,
                    adjStep / driftKm,
                  );
                  truck.lat = adjPos.lat;
                  truck.lng = adjPos.lng;
                }
              }
              truck.headingDeg = computeVisualBearingDeg(truck.lat, truck.lng, tgt.lat, tgt.lng);
              const depotLvl = homeDepot?.level ?? 1;
              const baseHpPerGameHour = getDtekBaseHpPerGameHour(tgt);
              const depotBoost = 1 + (depotLvl - 1) * 0.2;
              const activeCrews = Math.max(1, dtekRepairCounts.get(tgt.id) ?? 1);
              const multiCrewShare = activeCrews <= 1 ? 1 : 1.35 / activeCrews;
              // 1 game hour = 6 sim seconds (SIM_MINUTES_PER_REAL_SEC = 10)
              const repairRate = (baseHpPerGameHour * depotBoost * multiCrewShare) / 6;
              const accum = (dtekRepairAccumRef.current.get(tgt.id) ?? 0) + repairRate * simDt;
              if (accum >= 1 || tgt.hp + accum >= tgt.maxHp) {
                const wholeGain = Math.floor(accum);
                const applyHp =
                  tgt.hp + accum >= tgt.maxHp ? tgt.maxHp - tgt.hp : Math.max(1, wholeGain);
                const nextHp = Math.min(tgt.maxHp, tgt.hp + applyHp);
                dtekRepairAccumRef.current.set(tgt.id, Math.max(0, accum - applyHp));
                if (nextHp > tgt.hp) {
                  const wasZero = tgt.hp <= 0;
                  tgt.hp = nextHp;
                  repairedHpMap.set(tgt.id, nextHp);
                  if (wasZero || nextHp >= tgt.maxHp) {
                    urgentGridRefresh = true;
                  }
                  if (nextHp >= tgt.maxHp * 0.25) {
                    buildingFireIntensityRef.current.delete(tgt.id);
                    buildingFireBaseIntensityRef.current.delete(tgt.id);
                    buildingFireDurationSimSecRef.current.delete(tgt.id);
                    extinguishedBuildingsRef.current.add(tgt.id);
                  }
                }
              } else {
                dtekRepairAccumRef.current.set(tgt.id, accum);
              }

              if (tgt.hp >= tgt.maxHp) {
                dtekRepairAccumRef.current.delete(tgt.id);
                dtekDispatchReadyAtRef.current.delete(tgt.id);
                buildingFireIntensityRef.current.delete(tgt.id);
                buildingFireBaseIntensityRef.current.delete(tgt.id);
                buildingFireDurationSimSecRef.current.delete(tgt.id);
                extinguishedBuildingsRef.current.add(tgt.id);
                const nextTgt = homeDepot && homeDepot.hp > 0 ? pickRepairTargetForDepot(homeDepot) : null;
                if (nextTgt) {
                  truck.targetBuildingId = nextTgt.id;
                  truck.state = 'to-site';
                } else {
                  truck.targetBuildingId = null;
                  truck.state = 'returning';
                }
              }
            }
            nextDtekTrucks.push(truck);
          } else {
            if (!homeDepot || homeDepot.hp <= 0) {
              continue;
            }
            const newRepair = pickRepairTargetForDepot(homeDepot);
            if (newRepair) {
              truck.targetBuildingId = newRepair.id;
              truck.state = 'to-site';
              nextDtekTrucks.push(truck);
              continue;
            }
            const distHomeKm = haversineDistanceKm(
              truck.lat,
              truck.lng,
              homeDepot.lat,
              homeDepot.lng,
            );
            const stepKm = (DTEK_SPEED_KM_PER_SEC * 0.92) * simDt;
            truck.headingDeg = computeVisualBearingDeg(
              truck.lat,
              truck.lng,
              homeDepot.lat,
              homeDepot.lng,
            );
            if (distHomeKm <= Math.max(0.75, stepKm)) {
              continue;
            }
            const pos = interpolatePath(
              truck.lat,
              truck.lng,
              homeDepot.lat,
              homeDepot.lng,
              stepKm / distHomeKm,
            );
            truck.lat = pos.lat;
            truck.lng = pos.lng;
            nextDtekTrucks.push(truck);
          }
        }
        dtekTrucksRef.current = nextDtekTrucks;

        if (
          repairedHpMap.size > 0 &&
          (urgentGridRefresh || simClockSecRef.current - dtekSyncAtRef.current >= 0.45)
        ) {
          dtekSyncAtRef.current = simClockSecRef.current;
          const repairUpdates = Array.from(repairedHpMap.entries()).map(([id, hp]) => ({ id, hp }));
          callbacksRef.current.onBuildingsDamaged(repairUpdates);
          syncPowerGridVisualsRef.current(false);
        }
      }

      // E. Update Ukrainian raion threat alerts (rapid gradual corridor wave on missile launch + holdover & sirens)
      let droneCount = 0;
      let missileCount = 0;
      const shouldUpdateAlerts =
        forceAlertUpdateRef.current ||
        alertTimer >= 0.18 ||
        (flightsRef.current.length > 0 && activeThreatsRef.current.size === 0);

      if (shouldUpdateAlerts) {
        forceAlertUpdateRef.current = false;
        const stepSec = alertTimer;
        alertTimer = 0;

        if (
          flightsRef.current.length > 0 ||
          raionHoldoversRef.current.size > 0 ||
          activeThreatsRef.current.size > 0
        ) {
        const instantThreats = computeRaionThreatLevels(
          flightsRef.current
            .filter((f) => !f.isReturnToBase && !f.isInterceptorPatrol && isFlightDetected(f))
            .map((f) => ({
              lat: f.lat,
              lng: f.lng,
              munitionId: f.munitionId,
              faction: resolveFlightFaction(f),
              isCarrierAircraft: Boolean(f.carrierAircraftId),
              ageSec: f.ageSec,
              waypoints: f.kabTargetPoint ? [...f.waypoints, f.kabTargetPoint] : f.waypoints,
              segmentIndex: f.segmentIndex,
            })),
          alertRadiusKmRef.current,
        );
        const holdoverSec = Math.max(0, alertHoldoverSecRef.current);
        const prevThreats = activeThreatsRef.current;
        const holdMap = raionHoldoversRef.current;

        const candidateIds = new Set<string>([
          ...instantThreats.keys(),
          ...holdMap.keys(),
          ...prevThreats.keys(),
        ]);

        const nextThreats = new Map<string, ThreatLevel>();
        let newlyAlertedDrone = false;
        let newlyAlertedMissile = false;

        for (const id of candidateIds) {
          const inst = instantThreats.get(id) ?? 'none';
          const prevHold = holdMap.get(id) ?? { droneHold: 0, missileHold: 0 };

          const missileNow = inst === 'missile';
          const droneNow = inst === 'drone';

          const missileHold = missileNow ? holdoverSec : Math.max(0, prevHold.missileHold - stepSec);
          const droneHold = droneNow ? holdoverSec : Math.max(0, prevHold.droneHold - stepSec);

          if (missileHold > 0 || droneHold > 0) {
            holdMap.set(id, { droneHold, missileHold });
          } else {
            holdMap.delete(id);
          }

          let effective: ThreatLevel = 'none';
          if (missileNow || missileHold > 0) {
            effective = 'missile';
            missileCount += 1;
          } else if (droneNow || droneHold > 0) {
            effective = 'drone';
            droneCount += 1;
          }

          if (effective !== 'none') {
            nextThreats.set(id, effective);
          }

          const prevLevel = prevThreats.get(id) ?? 'none';
          if (prevLevel !== effective) {
            if (effective === 'missile') newlyAlertedMissile = true;
            else if (effective === 'drone' && prevLevel === 'none') newlyAlertedDrone = true;
          }
        }

        let threatMapChanged = false;
        for (const [id] of prevThreats) {
          if (!nextThreats.has(id)) {
            const poly = raionPolygonMapRef.current.get(id);
            const isUa = !id.startsWith('ru_');
            if (poly) poly.setStyle(getRaionStyle('none', isUa, isUa && !CONTROLLED_UA_RAION_IDS.has(id)));
            threatMapChanged = true;
          }
        }
        for (const [id, level] of nextThreats) {
          if (prevThreats.get(id) !== level) {
            const poly = raionPolygonMapRef.current.get(id);
            if (poly) poly.setStyle(getRaionStyle(level, !id.startsWith('ru_')));
            threatMapChanged = true;
          }
        }

        soundFx.updateAirRaidSiren({
          droneRaions: droneCount,
          missileRaions: missileCount,
          newlyAlertedDrone,
          newlyAlertedMissile,
        });

        if (threatMapChanged) {
          activeThreatsRef.current = nextThreats;
          updateAlertBordersRef.current?.(nextThreats);
          setAlertCounts({ drone: droneCount, missile: missileCount });
          statsDirty = true;

          // Broadcast oblast air-raid alerts (type + start/upgrade/clear) to Telegram channels
          const nextOblastInfo = new Map<string, { level: ThreatLevel; raions: string[] }>();
          for (const [raionId, level] of nextThreats) {
            const meta = getRaionMetaById(raionId);
            if (!meta) continue;
            const rawChannelKey = getIntelChannelRegion(meta);
            const isOccupiedOrRuRaion =
              raionId.startsWith('ru_') || !CONTROLLED_UA_RAION_IDS.has(raionId);
            const resolvedCh = isOccupiedOrRuRaion
              ? resolveTelegramChannelForRegion(rawChannelKey, 'UA')
              : getTelegramChannelByOblast(rawChannelKey);
            const channelKey = resolvedCh ? resolvedCh.oblast : rawChannelKey;
            const cur = nextOblastInfo.get(channelKey);
            if (!cur) {
              nextOblastInfo.set(channelKey, {
                level,
                raions: meta.oblast === 'Россия' ? [] : [meta.name],
              });
            } else {
              if (level === 'missile') cur.level = 'missile';
              if (
                meta.oblast !== 'Россия' &&
                cur.raions.length < 4 &&
                !cur.raions.includes(meta.name)
              ) {
                cur.raions.push(meta.name);
              }
            }
          }

          let uaDetectedBallistic = false;
          let uaDetectedAircraft = false;
          let ruDetectedBallistic = false;
          let ruDetectedAircraft = false;
          for (const f of flightsRef.current) {
            if (f.isReturnToBase || f.isInterceptorPatrol || f.isFerryFlight || !isFlightDetected(f)) {
              continue;
            }
            const fFaction = resolveFlightFaction(f);
            const isBallistic = MUNITION_BY_ID[f.munitionId].profile === 'ballistic';
            if (fFaction === 'RU') {
              if (f.carrierAircraftId) uaDetectedAircraft = true;
              if (isBallistic) uaDetectedBallistic = true;
            } else {
              if (f.carrierAircraftId) ruDetectedAircraft = true;
              if (isBallistic) ruDetectedBallistic = true;
            }
          }
          const resolveCountryMissileSubtype = (chCountry: 'UA' | 'RU'): TelegramAlertSubtype => {
            if (chCountry === 'UA') {
              return uaDetectedBallistic ? 'ballistic' : uaDetectedAircraft ? 'aircraft' : 'missile';
            }
            return ruDetectedBallistic ? 'ballistic' : ruDetectedAircraft ? 'aircraft' : 'missile';
          };

          const prevOblastAlerts = prevOblastAlertsRef.current;
          const allOblasts = new Set<string>([
            ...prevOblastAlerts.keys(),
            ...nextOblastInfo.keys(),
          ]);
          const nextOblastLevels = new Map<string, ThreatLevel>();

          for (const oblast of allOblasts) {
            const prevLvl = prevOblastAlerts.get(oblast) ?? 'none';
            const nextInfo = nextOblastInfo.get(oblast);
            const nextLvl: ThreatLevel = nextInfo ? nextInfo.level : 'none';
            if (nextLvl !== 'none') {
              nextOblastLevels.set(oblast, nextLvl);
            }
            const alertCh = getTelegramChannelByOblast(oblast);
            if (!alertCh) continue;
            const missileSubtype = resolveCountryMissileSubtype(alertCh.country);

            if (prevLvl === 'none' && nextLvl !== 'none') {
              if (oblastDorozvedkaTimersRef.current[oblast]) {
                window.clearTimeout(oblastDorozvedkaTimersRef.current[oblast]);
                delete oblastDorozvedkaTimersRef.current[oblast];
              }
              callbacksRef.current.onTelegramIntel({
                flightId: `alert_${oblast}`,
                oblast,
                targetCity: oblast,
                altitudeMode: 'normal',
                eventKind: 'alert_on',
                alertSubtype: nextLvl === 'drone' ? 'drone' : missileSubtype,
                alertRaionNames: nextInfo?.raions,
              });
            } else if (prevLvl === 'drone' && nextLvl === 'missile') {
              if (oblastDorozvedkaTimersRef.current[oblast]) {
                window.clearTimeout(oblastDorozvedkaTimersRef.current[oblast]);
                delete oblastDorozvedkaTimersRef.current[oblast];
              }
              callbacksRef.current.onTelegramIntel({
                flightId: `alert_${oblast}`,
                oblast,
                targetCity: oblast,
                altitudeMode: 'normal',
                eventKind: 'alert_upgrade',
                alertSubtype: missileSubtype,
                alertRaionNames: nextInfo?.raions,
              });
            } else if (prevLvl !== 'none' && nextLvl === 'none') {
              if (oblastDorozvedkaTimersRef.current[oblast]) {
                window.clearTimeout(oblastDorozvedkaTimersRef.current[oblast]);
              }
              callbacksRef.current.onTelegramIntel({
                flightId: `recon_${oblast}_${Date.now()}`,
                oblast,
                targetCity: oblast,
                altitudeMode: 'normal',
                eventKind: 'dorozvedka',
              });
              oblastDorozvedkaTimersRef.current[oblast] = window.setTimeout(() => {
                delete oblastDorozvedkaTimersRef.current[oblast];
                if (!prevOblastAlertsRef.current.has(oblast)) {
                  callbacksRef.current.onTelegramIntel({
                    flightId: `clear_${oblast}_${Date.now()}`,
                    oblast,
                    targetCity: oblast,
                    altitudeMode: 'normal',
                    eventKind: 'alert_off',
                    alertSubtype: 'clear',
                  });
                }
              }, 3400);
            }
          }
          prevOblastAlertsRef.current = nextOblastLevels;

          // Update national all-country Telegram channels (1 for Ukraine, 1 for Russia)
          const simNowSec = simClockSecRef.current;
          for (const country of ['UA', 'RU'] as const) {
            const byOblast = new Map<string, ActiveFlight[]>();
            for (const f of flightsRef.current) {
              if (
                f.isReturnToBase ||
                f.isInterceptorPatrol ||
                f.isFerryFlight ||
                !isFlightDetected(f)
              ) {
                continue;
              }
              if (f.ageSec < 2.2 && f.totalDistanceKm > 35) continue;
              const ff = resolveFlightFaction(f);
              if (ff === country) continue;
              const fr = resolveIntelRegionAt(f.lat, f.lng);
              if (!fr) continue;
              const ch = resolveTelegramChannelForRegion(fr.regionKey, ff);
              if (!ch || ch.country !== country || ch.isNational) continue;
              const regKey = ch.oblast;
              const arr = byOblast.get(regKey);
              if (arr) arr.push(f);
              else byOblast.set(regKey, [f]);
            }

            const nationalKey =
              country === 'UA' ? NATIONAL_UA_OBLAST_KEY : NATIONAL_RU_OBLAST_KEY;
            const state = nationalSummaryStateRef.current[country];

            if (byOblast.size === 0) {
              if (state.hadActive) {
                const anyEnemyInFlight = flightsRef.current.some((f) => {
                  if (
                    f.isReturnToBase ||
                    f.isInterceptorPatrol ||
                    f.isFerryFlight ||
                    !isFlightDetected(f)
                  ) {
                    return false;
                  }
                  const ff = resolveFlightFaction(f);
                  if (ff === country) return false;
                  const fr = resolveIntelRegionAt(f.lat, f.lng);
                  if (!fr) return false;
                  const ch = resolveTelegramChannelForRegion(fr.regionKey, ff);
                  return Boolean(ch && ch.country === country);
                });
                if (!anyEnemyInFlight && simNowSec - state.sentAtSec >= 1.5) {
                  state.hadActive = false;
                  state.sig = '';
                  state.sentAtSec = simNowSec;
                  callbacksRef.current.onTelegramIntel({
                    flightId: `nat_clear_${country}_${Math.round(simNowSec * 10)}`,
                    oblast: nationalKey,
                    altitudeMode: 'normal',
                    eventKind: 'country_summary',
                    countrySummary: [],
                  });
                }
              }
              continue;
            }

            const oblastEntries = Array.from(byOblast.entries())
              .map(([ob, list]) => {
                const built = buildGroupedTargetsForOblast(ob, country, list);
                return {
                  oblast: ob,
                  groups: built.groups,
                  sig: built.sig,
                  total: list.length,
                };
              })
              .sort((a, b) => {
                if (b.total !== a.total) return b.total - a.total;
                return a.oblast.localeCompare(b.oblast);
              });

            const fullSig = oblastEntries.map((e) => `${e.oblast}[${e.sig}]`).join('||');
            const firstWave = !state.hadActive || state.sig === '';
            const cooldownOk = simNowSec - state.sentAtSec >= 2.4;
            if (firstWave || (fullSig !== state.sig && cooldownOk)) {
              state.hadActive = true;
              state.sig = fullSig;
              state.sentAtSec = simNowSec;
              const countrySummary: TelegramCountryOblastSummary[] = oblastEntries.map((e) => ({
                oblast: e.oblast,
                groups: e.groups,
              }));
              callbacksRef.current.onTelegramIntel({
                flightId: `nat_${country}_${Math.round(simNowSec * 10)}`,
                oblast: nationalKey,
                altitudeMode: 'normal',
                eventKind: 'country_summary',
                countrySummary,
                count: oblastEntries.reduce((s, e) => s + e.total, 0),
              });
            }
          }

          if (cursorRef.current.inside) {
            const hov = getRaionAt(cursorRef.current.lat, cursorRef.current.lng);
            const zoneStatusVal = hov
              ? getFrontlineZoneAt(cursorRef.current.lat, cursorRef.current.lng)
              : null;
            const threatVal = hov ? nextThreats.get(hov.id) ?? 'none' : 'none';
            const isBlackout = hov
              ? powerGridStateRef.current.blackoutOblasts.has(
                  normalizeUkraineOblastName(hov.oblast),
                )
              : false;
            const nextHoverKey = hov
              ? `${hov.id}|${threatVal}|${zoneStatusVal ?? 'none'}|${isBlackout ? 1 : 0}`
              : 'none';
            if (nextHoverKey !== lastHoveredKeyRef.current) {
              lastHoveredKeyRef.current = nextHoverKey;
              setHoveredRaion(
                hov
                  ? {
                      meta: hov,
                      threat: threatVal,
                      zoneStatus: zoneStatusVal,
                      blackout: isBlackout,
                    }
                  : null,
              );
            }
          }
        }
        }
      } else {
        for (const lvl of activeThreatsRef.current.values()) {
          if (lvl === 'drone') droneCount += 1;
          else if (lvl === 'missile') missileCount += 1;
        }
      }

      if (statsDirty) {
        pendingStatsEmitRef.current = true;
      }
      if (
        pendingStatsEmitRef.current &&
        (now - lastStatsEmitAtMsRef.current >= 240 || flightsRef.current.length === 0)
      ) {
        emitMapStats(droneCount, missileCount);
      }

      telemetryEmitTimerRef.current += dt;
      if (selectedFlightRef.current) {
        const selFlt = flightsRef.current.find((f) => f.id === selectedFlightRef.current);
        if (selFlt && (shouldUpdateAlerts || (selFlt.uavPhysics && telemetryEmitTimerRef.current >= 0.08))) {
          telemetryEmitTimerRef.current = 0;
          const info = buildSelectedFlightInfo(selFlt, timeScaleRef.current, langPropRef.current);
          const selKey = `${info.id}|${info.remainingKm}|${info.altitudeMode}|${info.altitudeMeters}|${info.targetAltitudeMeters ?? ''}|${info.etaSec}|${info.speedKmh}|${info.targetSpeedKmh ?? ''}|${info.verticalSpeedMps ?? ''}|${info.flightStatus ?? ''}|${info.rollDeg ?? ''}`;
          if (selKey !== lastSentFlightSelRef.current) {
            lastSentFlightSelRef.current = selKey;
            callbacksRef.current.onSelectFlight(info);
          }
        }
      }

      // F. Update continuous in-flight sounds for airborne drones, missiles & ППО interceptors
      let propDroneCount = 0;
      let jetDroneCount = 0;
      let cruiseMissileCount = 0;
      let ballisticCount = 0;
      for (const flt of flightsRef.current) {
        if (!isFlightDetected(flt)) continue;
        const prof = MUNITION_BY_ID[flt.munitionId].profile;
        if (prof === 'prop-drone') propDroneCount += 1;
        else if (prof === 'jet-drone') jetDroneCount += 1;
        else if (prof === 'ballistic') ballisticCount += 1;
        else if (prof !== 'kab') cruiseMissileCount += 1;
      }
      let samMissileCount = 0;
      let flakGunCount = 0;
      for (const sam of interceptorsRef.current) {
        if (sam.isGun) flakGunCount += 1;
        else samMissileCount += 1;
      }
      const audioPaused = timeScaleRef.current <= 0;
      soundFx.updateInFlightAudio({
        propDrone: audioPaused ? 0 : propDroneCount,
        jetDrone: audioPaused ? 0 : jetDroneCount,
        cruiseMissile: audioPaused ? 0 : cruiseMissileCount,
        ballistic: audioPaused ? 0 : ballisticCount,
        samMissile: audioPaused ? 0 : samMissileCount,
        flakGun: audioPaused ? 0 : flakGunCount,
      });

      // 1.5. Day -> Evening -> Night satellite atmosphere, NASA Black Marble & crisp street-level city lights
      {
        const tileContainer = baseTileLayerRef.current?.getContainer();
        const labelsContainer = labelsLayerRef.current?.getContainer();
        const nightPane = nightMarblePaneRef.current;
        const cityGridPane = nightCityGridPaneRef.current;

        if (!nightEnabledRef.current) {
          if (tileContainer && tileContainer.dataset.atmoFilter !== '') {
            tileContainer.dataset.atmoFilter = '';
            lastMapFilterRef.current = '';
            tileContainer.style.filter = '';
          }
          if (labelsContainer && labelsContainer.dataset.atmoOpacity !== '0.88') {
            labelsContainer.dataset.atmoOpacity = '0.88';
            lastLabelOpacityRef.current = '0.88';
            labelsContainer.style.opacity = '0.88';
          }
          if (nightPane && lastNightMarbleStateRef.current !== 'off') {
            lastNightMarbleStateRef.current = 'off';
            nightPane.style.display = 'none';
            nightPane.style.opacity = '0';
          }
          if (cityGridPane && lastNightCityGridStateRef.current !== 'off') {
            lastNightCityGridStateRef.current = 'off';
            cityGridPane.style.display = 'none';
            cityGridPane.style.opacity = '0';
          }
        } else {
          const atmo = computeDayNightAtmosphere(smoothSimMinutesRef.current);
          const closeZoomLift = Math.max(0, Math.min(1, (zoomNow - 6.8) / 5.0));
          if (tileContainer && !isZoomingNow && !isPanningRef.current) {
            const isFullDay =
              atmo.nightLevel < 0.005 && atmo.duskWarmth < 0.005 && atmo.dawnWarmth < 0.005;
            // Deep obsidian charcoal-black satellite relief matching orbital Black Marble look
            const nightDarkAmt = 0.83 - closeZoomLift * 0.06;
            const hasWarmth = atmo.duskWarmth > 0.01 || atmo.dawnWarmth > 0.01;
            const nextFilter = isFullDay
              ? 'contrast(1.04) saturate(1.04)'
              : hasWarmth
                ? `brightness(${(1 - atmo.nightLevel * nightDarkAmt - atmo.duskWarmth * 0.16).toFixed(2)}) contrast(${(1 + atmo.nightLevel * 0.52 + atmo.duskWarmth * 0.10).toFixed(2)}) saturate(${(1 + atmo.duskWarmth * 0.18 - atmo.nightLevel * 0.78).toFixed(2)}) sepia(${(atmo.duskWarmth * 0.24 + atmo.dawnWarmth * 0.16).toFixed(2)})`
                : `brightness(${(1 - atmo.nightLevel * nightDarkAmt).toFixed(2)}) contrast(${(1 + atmo.nightLevel * 0.52).toFixed(2)}) saturate(${(1 - atmo.nightLevel * 0.80).toFixed(2)})`;
            if (tileContainer.dataset.atmoFilter !== nextFilter) {
              tileContainer.dataset.atmoFilter = nextFilter;
              lastMapFilterRef.current = nextFilter;
              tileContainer.style.filter = nextFilter;
            }
          }
          if (labelsContainer) {
            const nextOp = (0.88 - atmo.nightLevel * 0.18).toFixed(2);
            if (labelsContainer.dataset.atmoOpacity !== nextOp) {
              labelsContainer.dataset.atmoOpacity = nextOp;
              lastLabelOpacityRef.current = nextOp;
              labelsContainer.style.opacity = nextOp;
            }
          }

          if (nightPane) {
            const marbleZoomFade = Math.max(0, Math.min(1, (10.0 - zoomNow) / 2.2));
            const marbleAlpha =
              atmo.cityLightAlpha > 0.015 ? atmo.cityLightAlpha * marbleZoomFade * 0.88 : 0;
            const nextMarbleState = marbleAlpha > 0.01 ? marbleAlpha.toFixed(2) : 'off';
            if (lastNightMarbleStateRef.current !== nextMarbleState) {
              const wasOff = lastNightMarbleStateRef.current === 'off';
              lastNightMarbleStateRef.current = nextMarbleState;
              if (nextMarbleState === 'off') {
                nightPane.style.display = 'none';
                nightPane.style.opacity = '0';
              } else {
                nightPane.style.display = 'block';
                nightPane.style.opacity = nextMarbleState;
                if (wasOff) {
                  nightMarbleLayerRef.current?.flushAfterZoom();
                }
              }
            }
          }

          if (cityGridPane) {
            const cityGridZoomFade = Math.max(0, Math.min(1, (zoomNow - 5.6) / 1.9));
            const cityGridAlpha =
              atmo.cityLightAlpha > 0.015 ? Math.min(1, atmo.cityLightAlpha * cityGridZoomFade) : 0;
            const nextCityGridState = cityGridAlpha > 0.01 ? cityGridAlpha.toFixed(2) : 'off';
            if (lastNightCityGridStateRef.current !== nextCityGridState) {
              const wasOff = lastNightCityGridStateRef.current === 'off';
              lastNightCityGridStateRef.current = nextCityGridState;
              if (nextCityGridState === 'off') {
                cityGridPane.style.display = 'none';
                cityGridPane.style.opacity = '0';
              } else {
                cityGridPane.style.display = 'block';
                cityGridPane.style.opacity = nextCityGridState;
                if (wasOff) {
                  nightCityGridLayerRef.current?.flushAfterZoom();
                }
              }
            }
          }

          if (atmo.nightLevel > 0.01 || atmo.duskWarmth > 0.01) {
            ctx.save();
            if (atmo.nightLevel > 0.01) {
              const veilAlpha = 0.34 - closeZoomLift * 0.08;
              ctx.fillStyle = `rgba(3, 5, 10, ${(atmo.nightLevel * veilAlpha).toFixed(3)})`;
              ctx.fillRect(0, 0, viewW, viewH);
            }
            if (atmo.duskWarmth > 0.01) {
              ctx.fillStyle = `rgba(175, 76, 22, ${(atmo.duskWarmth * 0.08).toFixed(3)})`;
              ctx.fillRect(0, 0, viewW, viewH);
            }
            ctx.restore();
          }

          if (atmo.cityLightAlpha > 0.015) {
            if (!nightCityNodesRef.current) {
              const nodes: NightCityLightNode[] = [];
              const fourPi = 4 * Math.PI;
              const toNormMerc = (lat: number, lng: number) => {
                const cLat = Math.max(-85.05112878, Math.min(85.05112878, lat));
                const sLat = Math.sin(cLat * 0.017453292519943295);
                return {
                  nx: (lng + 180) / 360,
                  ny: 0.5 - Math.log((1 + sLat) / (1 - sLat)) / fourPi,
                };
              };
              for (let i = 0; i < UKRAINE_SETTLEMENTS.length; i++) {
                const s = UKRAINE_SETTLEMENTS[i];
                if (getTerritoryAt(s.lat, s.lng) !== 'UA') continue;
                const raion = getRaionAt(s.lat, s.lng);
                const prof = getCityNightProfile(s.name, s.kind, s.isMajor);
                const m = toNormMerc(s.lat, s.lng);
                nodes.push({
                  lat: s.lat,
                  lng: s.lng,
                  nx: m.nx,
                  ny: m.ny,
                  tier: prof.tier,
                  radiusKm: prof.radiusKm,
                  weight: prof.weight,
                  seed: ((i * 0.6180339887) % 1),
                  country: 'UA',
                  oblastNorm: raion ? normalizeUkraineOblastName(raion.oblast) : undefined,
                });
              }
              for (let i = 0; i < RUSSIA_SETTLEMENTS.length; i++) {
                const s = RUSSIA_SETTLEMENTS[i];
                if (getTerritoryAt(s.lat, s.lng) !== 'RU') continue;
                const prof = getCityNightProfile(s.name, s.kind, s.isMajor);
                const m = toNormMerc(s.lat, s.lng);
                nodes.push({
                  lat: s.lat,
                  lng: s.lng,
                  nx: m.nx,
                  ny: m.ny,
                  tier: prof.tier,
                  radiusKm: prof.radiusKm,
                  weight: prof.weight,
                  seed: (((i + 500) * 0.6180339887) % 1),
                  country: 'RU',
                });
              }
              nightCityNodesRef.current = nodes;
            }

            const mapCenter = map.getCenter();
            const nightPxPerKm = Math.max(0.05, getFastPixelRadiusKm(mapCenter.lat, 10) / 10);
            drawSatelliteCityLights(
              ctx,
              projectPt,
              viewW,
              viewH,
              zoomNow,
              nightPxPerKm,
              atmo.cityLightAlpha,
              powerGridStateRef.current.blackoutOblasts,
              nightCityNodesRef.current,
              timeSec,
              isZoomingNow || isPanningRef.current,
              {
                originShiftX: shiftX - worldSize * 0.5,
                originShiftY: shiftY - worldSize * 0.5,
                worldSize,
              },
            );
          }
        }
      }

      const paintSearchFocusPin = () => {
        const pin = searchPinRef.current;
        if (!pin) return;
        const nowMs = Date.now();
        if (nowMs >= pin.expiresAtMs) return;
        const pt = projectPt(pin.lat, pin.lng);
        if (pt.x < -120 || pt.x > viewW + 120 || pt.y < -120 || pt.y > viewH + 120) return;

        const remainMs = pin.expiresAtMs - nowMs;
        const alpha = remainMs < 1400 ? Math.max(0, remainMs / 1400) : 1;
        const pulsePhase = ((nowMs - pin.createdAtMs) % 1600) / 1600;
        const accent = pin.country === 'UA' ? '#34D399' : '#FB7185';
        const accentSoft = pin.country === 'UA' ? 'rgba(52, 211, 153,' : 'rgba(251, 113, 133,';

        ctx.save();
        ctx.globalAlpha = alpha;

        // Expanding radar pulse ring
        const pulseR = 10 + pulsePhase * 30;
        ctx.strokeStyle = `${accentSoft} ${(1 - pulsePhase) * 0.85})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, pulseR, 0, Math.PI * 2);
        ctx.stroke();

        // Outer tactical reticle circle + crosshairs
        ctx.strokeStyle = '#E0F2FE';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, 12, 0, Math.PI * 2);
        ctx.stroke();

        ctx.strokeStyle = accent;
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(pt.x - 19, pt.y);
        ctx.lineTo(pt.x - 7, pt.y);
        ctx.moveTo(pt.x + 7, pt.y);
        ctx.lineTo(pt.x + 19, pt.y);
        ctx.moveTo(pt.x, pt.y - 19);
        ctx.lineTo(pt.x, pt.y - 7);
        ctx.moveTo(pt.x, pt.y + 7);
        ctx.lineTo(pt.x, pt.y + 19);
        ctx.stroke();

        // Center dot
        ctx.fillStyle = accent;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, 4.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#070D17';
        ctx.lineWidth = 1.4;
        ctx.stroke();

        // Callout card above pin
        const titleLine = `${pin.kind} ${pin.name}`;
        const subLine = pin.raion ? `${pin.oblast} · ${pin.raion}` : pin.oblast;
        ctx.font = '700 12px Inter, system-ui, sans-serif';
        const w1 = ctx.measureText(titleLine).width;
        ctx.font = '500 10.5px Inter, system-ui, sans-serif';
        const w2 = ctx.measureText(subLine).width;
        const boxW = Math.max(w1, w2) + 22;
        const boxH = 38;
        const boxX = Math.max(8, Math.min(viewW - boxW - 8, pt.x - boxW * 0.5));
        const boxY = pt.y - 64 < 12 ? pt.y + 24 : pt.y - 64;

        ctx.fillStyle = 'rgba(10, 18, 32, 0.94)';
        ctx.strokeStyle = accent;
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.roundRect(boxX, boxY, boxW, boxH, 7);
        ctx.fill();
        ctx.stroke();

        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.font = '700 12px Inter, system-ui, sans-serif';
        ctx.fillStyle = '#F8FAFC';
        ctx.fillText(titleLine, boxX + 11, boxY + 13);

        ctx.font = '500 10.5px Inter, system-ui, sans-serif';
        ctx.fillStyle = '#94A3B8';
        ctx.fillText(subLine, boxX + 11, boxY + 27);

        ctx.restore();
      };

      // 1b. Render & step DeepStateMap-style Frontline Mode
      if (gameModeRef.current === 'frontline' && frontlineStateRef.current) {
        const stepped = stepFrontlineState(
          frontlineStateRef.current,
          dt,
          frontlineSpeedRef.current,
          frontlinePausedRef.current,
          frontlineCaptureDurationSecRef.current,
        );
        const flState = stepped.state;
        frontlineStateRef.current = flState;

        for (const ev of stepped.events) {
          callbacksRef.current.onFrontlineCombatEvent?.(ev);
        }
        const nowPerfFl = performance.now();
        if (
          stepped.changedGeometry ||
          flState.waves.length > 0 ||
          nowPerfFl - lastFrontlineStatsEmitAtRef.current >= 160
        ) {
          lastFrontlineStatsEmitAtRef.current = nowPerfFl;
          callbacksRef.current.onFrontlineStatsChange?.(computeFrontlineStats(flState));
        }

        // Maintain offscreen composite canvas so Blue, Red & Grey never alpha-muddy when overlapping
        if (!frontlineCompositeCanvasRef.current) {
          frontlineCompositeCanvasRef.current = document.createElement('canvas');
        }
        const fCanvas = frontlineCompositeCanvasRef.current;
        if (fCanvas.width !== canvas.width || fCanvas.height !== canvas.height) {
          fCanvas.width = canvas.width;
          fCanvas.height = canvas.height;
        }
        const fCtx = fCanvas.getContext('2d');

        const traceDecimatedPolys = (
          targetCtx: CanvasRenderingContext2D,
          polys: Position[][][],
        ): boolean => {
          if (polys.length === 0) return false;
          targetCtx.beginPath();
          let hasAnyRing = false;
          for (let pi = 0; pi < polys.length; pi++) {
            const rings = polys[pi];
            for (let ri = 0; ri < rings.length; ri++) {
              const ring = rings[ri];
              if (ring.length < 3) continue;
              hasAnyRing = true;
              const p0 = projectPt(ring[0][1], ring[0][0]);
              targetCtx.moveTo(p0.x, p0.y);
              let lastX = p0.x;
              let lastY = p0.y;
              const lastIdx = ring.length - 1;
              for (let vi = 1; vi <= lastIdx; vi++) {
                const pv = projectPt(ring[vi][1], ring[vi][0]);
                if (
                  vi === lastIdx ||
                  Math.abs(pv.x - lastX) + Math.abs(pv.y - lastY) >= 0.7
                ) {
                  targetCtx.lineTo(pv.x, pv.y);
                  lastX = pv.x;
                  lastY = pv.y;
                }
              }
              targetCtx.closePath();
            }
          }
          return hasAnyRing;
        };

        const fillCleanRegion = (
          targetCtx: CanvasRenderingContext2D,
          polys: Position[][][],
          fillStyle: string,
          punchUnderneath: boolean,
        ) => {
          if (!traceDecimatedPolys(targetCtx, polys)) return;
          if (punchUnderneath) {
            targetCtx.globalCompositeOperation = 'destination-out';
            targetCtx.fillStyle = '#000000';
            targetCtx.fill('evenodd');
          }
          targetCtx.globalCompositeOperation = 'source-over';
          targetCtx.fillStyle = fillStyle;
          targetCtx.fill('evenodd');
        };

        const strokePolys = (
          targetCtx: CanvasRenderingContext2D,
          polys: Position[][][],
          strokeStyle: string,
          lineWidth: number,
        ) => {
          if (!traceDecimatedPolys(targetCtx, polys)) return;
          targetCtx.save();
          targetCtx.strokeStyle = strokeStyle;
          targetCtx.lineWidth = lineWidth;
          targetCtx.lineJoin = 'round';
          targetCtx.lineCap = 'round';
          targetCtx.stroke();
          targetCtx.restore();
        };

        const redVisualPolys = getPolyCoordsList(flState.redVisualPoly);
        const uaGreenPolys = getPolyCoordsList(flState.uaLiberatedGreenPoly);
        const uaCyanPolys = getPolyCoordsList(flState.uaCapturedCyanPoly);
        const ruCyanPolys = getPolyCoordsList(flState.ruCapturedPoly);
        const uaHomePolys = getPolyCoordsList(flState.uaHomePoly);
        const ruHomePolys = getPolyCoordsList(flState.ruHomePoly);
        const greyPolys = getPolyCoordsList(flState.standingGreyPoly);

        const activeWavesRender: Array<{
          faction: FrontlineFaction;
          deltaPolys: Position[][][];
          greyRings: Position[][][];
          capRings: Position[][][];
          rearGreyPolys: Position[][][];
          rearGreyRings: Position[][][];
        }> = [];
        for (let wi = 0; wi < flState.waves.length; wi++) {
          const w = flState.waves[wi];
          activeWavesRender.push({
            faction: w.faction,
            deltaPolys: getPolyCoordsList(w.targetDeltaPoly),
            greyRings: evaluateWaveFieldPolys(w.fieldGrid, w.greyProgress),
            capRings: evaluateWaveFieldPolys(w.fieldGrid, w.captureProgress),
            rearGreyPolys: getPolyCoordsList(w.rearGreyTargetPoly),
            rearGreyRings:
              w.rearGreyGrid && w.rearGreyProgress > 0.002
                ? evaluateWaveFieldPolys(w.rearGreyGrid, w.rearGreyProgress)
                : [],
          });
        }

        if (fCtx) {
          fCtx.save();
          fCtx.setTransform(1, 0, 0, 1, 0, 0);
          fCtx.clearRect(0, 0, fCanvas.width, fCanvas.height);
          fCtx.setTransform(ctx.getTransform());

          // 1. Base territory layers (strict non-overlapping order; borders drawn inside fCtx so later destination-out erases covered lines cleanly)
          fillCleanRegion(fCtx, redVisualPolys, 'rgba(195, 24, 24, 0.90)', false);
          strokePolys(fCtx, redVisualPolys, 'rgba(248, 113, 113, 0.85)', 1.25);

          if (uaGreenPolys.length > 0) {
            fillCleanRegion(fCtx, uaGreenPolys, 'rgba(34, 197, 94, 0.78)', true);
            strokePolys(fCtx, uaGreenPolys, 'rgba(74, 222, 128, 0.92)', 1.2);
          }
          if (uaCyanPolys.length > 0) {
            fillCleanRegion(fCtx, uaCyanPolys, 'rgba(56, 189, 248, 0.86)', true);
            strokePolys(fCtx, uaCyanPolys, 'rgba(125, 211, 252, 0.95)', 1.25);
          }
          if (ruCyanPolys.length > 0) {
            fillCleanRegion(fCtx, ruCyanPolys, 'rgba(56, 189, 248, 0.86)', true);
            strokePolys(fCtx, ruCyanPolys, 'rgba(125, 211, 252, 0.98)', 1.35);
          }

          // 2. Standing DeepState Grey Zone (#868f9c)
          if (greyPolys.length > 0) {
            fillCleanRegion(fCtx, greyPolys, '#868f9c', true);
            strokePolys(fCtx, greyPolys, 'rgba(226, 232, 240, 0.55)', 1.0);
          }

          // 3A. Active advancing waves — Grey Zone pass across ALL waves first (never overwrites another wave's capture)
          for (let i = 0; i < activeWavesRender.length; i++) {
            const aw = activeWavesRender[i];
            if (aw.rearGreyPolys.length > 0 && aw.rearGreyRings.length > 0) {
              fCtx.save();
              if (traceDecimatedPolys(fCtx, aw.rearGreyPolys)) {
                fCtx.clip('evenodd');
                fillCleanRegion(fCtx, aw.rearGreyRings, '#868f9c', true);
                strokePolys(fCtx, aw.rearGreyRings, 'rgba(226, 232, 240, 0.72)', 1.15);
              }
              fCtx.restore();
            }
            if (aw.deltaPolys.length === 0 || aw.greyRings.length === 0) continue;
            fCtx.save();
            if (traceDecimatedPolys(fCtx, aw.deltaPolys)) {
              fCtx.clip('evenodd');
              fillCleanRegion(fCtx, aw.greyRings, '#868f9c', true);
              strokePolys(fCtx, aw.greyRings, 'rgba(226, 232, 240, 0.78)', 1.25);
            }
            fCtx.restore();
          }

          // 3B. Active advancing waves — Solid Faction Capture pass across ALL waves on top
          for (let i = 0; i < activeWavesRender.length; i++) {
            const aw = activeWavesRender[i];
            if (aw.deltaPolys.length === 0 || aw.capRings.length === 0) continue;
            fCtx.save();
            if (traceDecimatedPolys(fCtx, aw.deltaPolys)) {
              fCtx.clip('evenodd');
              if (aw.faction === 'blue') {
                fillCleanRegion(fCtx, aw.capRings, 'rgba(56, 189, 248, 0.86)', true);
                strokePolys(fCtx, aw.capRings, 'rgba(186, 230, 253, 0.96)', 1.5);
              } else {
                if (uaHomePolys.length > 0) {
                  fCtx.save();
                  if (traceDecimatedPolys(fCtx, uaHomePolys)) {
                    fCtx.clip('evenodd');
                    fillCleanRegion(fCtx, aw.capRings, 'rgba(195, 24, 24, 0.90)', true);
                    strokePolys(fCtx, aw.capRings, 'rgba(248, 113, 113, 0.95)', 1.5);
                  }
                  fCtx.restore();
                }
                if (ruHomePolys.length > 0) {
                  fCtx.save();
                  if (traceDecimatedPolys(fCtx, ruHomePolys)) {
                    fCtx.clip('evenodd');
                    fillCleanRegion(fCtx, aw.capRings, 'rgba(195, 24, 24, 0.16)', true);
                  }
                  fCtx.restore();
                }
              }
            }
            fCtx.restore();
          }
          fCtx.restore();

          // Composite cleanly at 0.58 alpha over satellite terrain (zero overlapping borders or color mud)
          ctx.save();
          ctx.setTransform(1, 0, 0, 1, 0, 0);
          ctx.globalAlpha = 0.58;
          ctx.drawImage(fCanvas, 0, 0);
          ctx.restore();
        }

        // Optional clean urban/river combat label during active advance
        for (let wi = 0; wi < flState.waves.length; wi++) {
          const w = flState.waves[wi];
          if (w.terrainHint && w.leadSamplePts.length > 0 && w.greyProgress < 0.96) {
            const anchor = w.leadSamplePts[Math.floor(w.leadSamplePts.length / 2)];
            const ptHint = projectPt(anchor[1], anchor[0]);
            if (ptHint.x > 40 && ptHint.x < viewW - 40 && ptHint.y > 40 && ptHint.y < viewH - 40) {
              ctx.save();
              ctx.font = '600 11px ui-monospace, SFMono-Regular, Menlo, monospace';
              const tw = ctx.measureText(w.terrainHint).width;
              ctx.fillStyle = 'rgba(10, 16, 28, 0.88)';
              ctx.strokeStyle = 'rgba(148, 163, 184, 0.45)';
              ctx.lineWidth = 1;
              const bx = ptHint.x - tw * 0.5 - 8;
              const by = ptHint.y - 26;
              ctx.beginPath();
              ctx.roundRect(bx, by, tw + 16, 20, 5);
              ctx.fill();
              ctx.stroke();
              ctx.fillStyle = '#E2E8F0';
              ctx.textAlign = 'center';
              ctx.textBaseline = 'middle';
              ctx.fillText(w.terrainHint, ptHint.x, by + 10);
              ctx.restore();
            }
          }
        }

        // Active LMB / Touch selection contour: start anchor dot, solid drawn line, dashed closing line & inner highlight
        const stroke = frontlineStrokeRef.current;
        if (stroke.active && stroke.rawCoords.length >= 1) {
          const previewCoords = stroke.cursorCoord
            ? [...stroke.rawCoords, stroke.cursorCoord]
            : stroke.rawCoords;
          const pts = previewCoords.map((c) => projectPt(c[1], c[0]));
          const coreColor = stroke.validStart ? '#16A34A' : '#E11D48';
          const fillHighlight = stroke.validStart
            ? 'rgba(34, 197, 94, 0.17)'
            : 'rgba(225, 29, 72, 0.15)';

          ctx.save();
          ctx.lineCap = 'round';
          ctx.lineJoin = 'round';

          // 1. Subtle semi-transparent highlight inside the closed loop preview
          if (pts.length >= 3) {
            ctx.beginPath();
            ctx.moveTo(pts[0].x, pts[0].y);
            for (let i = 1; i < pts.length; i++) {
              ctx.lineTo(pts[i].x, pts[i].y);
            }
            ctx.closePath();
            ctx.fillStyle = fillHighlight;
            ctx.fill('evenodd');
          }

          // 2. Solid drawn path + dashed closing chord back to start anchor
          if (pts.length >= 2) {
            const traceDrawnPath = () => {
              ctx.beginPath();
              ctx.moveTo(pts[0].x, pts[0].y);
              for (let i = 1; i < pts.length - 1; i++) {
                const midX = (pts[i].x + pts[i + 1].x) * 0.5;
                const midY = (pts[i].y + pts[i + 1].y) * 0.5;
                ctx.quadraticCurveTo(pts[i].x, pts[i].y, midX, midY);
              }
              const tail = pts[pts.length - 1];
              ctx.lineTo(tail.x, tail.y);
            };

            ctx.setLineDash([]);
            ctx.strokeStyle = 'rgba(255, 255, 255, 0.90)';
            ctx.lineWidth = 4.2;
            traceDrawnPath();
            ctx.stroke();

            ctx.strokeStyle = coreColor;
            ctx.lineWidth = 2.4;
            traceDrawnPath();
            ctx.stroke();

            // Automatic dashed closing line from exact cursor tip back to start point
            const tail = pts[pts.length - 1];
            const start = pts[0];
            ctx.setLineDash([7, 5]);
            ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
            ctx.lineWidth = 3.4;
            ctx.beginPath();
            ctx.moveTo(tail.x, tail.y);
            ctx.lineTo(start.x, start.y);
            ctx.stroke();

            ctx.strokeStyle = coreColor;
            ctx.lineWidth = 2.0;
            ctx.beginPath();
            ctx.moveTo(tail.x, tail.y);
            ctx.lineTo(start.x, start.y);
            ctx.stroke();
          }

          // 3. Crisp circular start anchor marker
          ctx.setLineDash([]);
          ctx.beginPath();
          ctx.arc(pts[0].x, pts[0].y, 5.5, 0, Math.PI * 2);
          ctx.fillStyle = '#FFFFFF';
          ctx.fill();
          ctx.lineWidth = 2.5;
          ctx.strokeStyle = coreColor;
          ctx.stroke();
          ctx.restore();
        }

        paintSearchFocusPin();
        firstTickPaintedRef.current = true;
        return;
      }

      // 2. Render ППО units, Radar ПВО links & boosted radar circles
      const nowRenderPerf = performance.now();
      const renderUiText = getUiText(langPropRef.current);
      const formatContactTime = (simMin?: number): string => {
        if (simMin === undefined) return '';
        const h = Math.floor(((simMin % 1440) + 1440) % 1440 / 60);
        const m = Math.floor(((simMin % 60) + 60) % 60);
        return ` ${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
      };

      if (activeRadars.length > 0) {
        ctx.save();
        ctx.strokeStyle = 'rgba(34, 211, 238, 0.28)';
        ctx.lineWidth = 1.1;
        ctx.setLineDash([4, 6]);
        ctx.beginPath();
        let hasAnyRadarLink = false;
        for (const r of activeRadars) {
          const rVis = getAiVisibility(r, r.lat, r.lng, nowRenderPerf);
          if (gameModeRef.current === 'ai' && r.isAi && rVis.mode !== 'live') continue;
          const rSpec = AIR_DEFENSE_BY_ID[r.airDefenseId];
          projectPtInto(rVis.lat, rVis.lng, SCRATCH_PROJ_A);
          for (const pvo of airDefensesRef.current) {
            const pSpec = AIR_DEFENSE_BY_ID[pvo.airDefenseId];
            if (pvo.hp <= 0 || pvo.decoyPopped || pSpec.isRadar || pvo.ammo <= 0) continue;
            if (
              gameModeRef.current === 'ai'
                ? Boolean(r.isAi) !== Boolean(pvo.isAi)
                : (rSpec.faction ?? 'UA') !== (pSpec.faction ?? 'UA')
            ) {
              continue;
            }
            const pPos = getMobilePos(pvo);
            const pVis = getAiVisibility(pvo, pPos.lat, pPos.lng, nowRenderPerf);
            if (gameModeRef.current === 'ai' && pvo.isAi && pVis.mode !== 'live') continue;
            if (haversineDistanceKm(rVis.lat, rVis.lng, pVis.lat, pVis.lng) <= rSpec.rangeKm) {
              projectPtInto(pVis.lat, pVis.lng, SCRATCH_PROJ_B);
              ctx.moveTo(SCRATCH_PROJ_A.x, SCRATCH_PROJ_A.y);
              ctx.lineTo(SCRATCH_PROJ_B.x, SCRATCH_PROJ_B.y);
              hasAnyRadarLink = true;
            }
          }
        }
        if (hasAnyRadarLink) {
          ctx.stroke();
        }
        ctx.setLineDash([]);
        ctx.restore();
      }

      for (const pvo of airDefensesRef.current) {
        if (pvo.decoyPopped) continue;
        const pPos = getMobilePos(pvo);
        const pVis = getAiVisibility(pvo, pPos.lat, pPos.lng, nowRenderPerf);
        if (pVis.mode === 'hidden') continue;
        const mState = mobilePvoStateRef.current[pvo.id];
        const pt = projectPt(pVis.lat, pVis.lng);
        const spec = AIR_DEFENSE_BY_ID[pvo.airDefenseId];
        const rangePx = getFastPixelRadiusKm(pVis.lat, spec.rangeKm);
        const hasRadarBoost = pVis.mode === 'live' && radarBoostedPvoIds.has(pvo.id);
        const isPvoRadarOffline =
          pvo.hp > 0 && !spec.isRadar && (!pvo.isAi || pVis.mode === 'live') && offlinePvoIds.has(pvo.id);
        const extendedRangePx = hasRadarBoost
          ? getFastPixelRadiusKm(pVis.lat, Math.round(spec.rangeKm * 1.45))
          : undefined;
        const cullRad = (extendedRangePx ?? rangePx) + 80;
        if (
          pt.x < -cullRad ||
          pt.x > viewW + cullRad ||
          pt.y < -cullRad ||
          pt.y > viewH + cullRad
        ) {
          continue;
        }
        const aimRad = (( (mState ? mState.turretHeadingDeg : pvo.headingDeg) - 90) * Math.PI) / 180;
        const chassisRad = mState ? ((mState.chassisHeadingDeg - 90) * Math.PI) / 180 : aimRad;
        const isHov = hoveredPvoIdRef.current === pvo.id;
        const isPvoTargetLocked =
          isHov &&
          (pvo.hp > 0 || (gameModeRef.current === 'ai' && Boolean(pvo.isAi) && pVis.mode === 'ghost')) &&
          !spec.isRadar &&
          (gameModeRef.current !== 'ai' || Boolean(pvo.isAi)) &&
          Boolean(
            (selectedRef.current ||
              selectedIdsRef.current.length > 0 ||
              (selectedAirfieldRef.current && airfieldLaunchPointRef.current)) &&
              !pendingRef.current &&
              !plottingRef.current,
          );

        ctx.save();
        const groundZoomFactor = computeGroundObjectZoomScale(zoomNow);
        const groundObjScale = buildingScaleRef.current * groundZoomFactor;
        const hideUnverifiedRealHp = gameModeRef.current === 'ai' && Boolean(pvo.isAi) && pVis.mode === 'ghost';
        if (pVis.mode === 'ghost') {
          ctx.globalAlpha = pVis.intelStale ? 0.3 : 0.42;
        } else if (pVis.mode === 'flash') {
          ctx.globalAlpha = 0.72;
        }
        drawAirDefenseUnit(ctx, pt.x, pt.y, rangePx, spec, {
          ammo: pvo.ammo,
          maxAmmo: pvo.maxAmmo,
          hp: hideUnverifiedRealHp ? pvo.maxHp : pvo.hp,
          maxHp: pvo.maxHp,
          cooldownRemainingSec: pvoCooldownsRef.current[pvo.id] ?? 0,
          cooldownTotalSec: spec.cooldownSec,
          aimAngleRad: aimRad,
          chassisAngleRad: chassisRad,
          extendedRangePx,
          hovered: isHov,
          selected: selectedPvoRef.current === pvo.id,
          isTargetLocked: isPvoTargetLocked,
          isAi: Boolean(pvo.isAi),
          radarOffline: isPvoRadarOffline,
          fireDisabled: Boolean(pvo.fireDisabled),
          scale: groundObjScale,
          seed: Math.abs(Math.sin(pvo.lat * 91.3 + pvo.lng * 47.7)) * 10,
          timeSec,
        });
        ctx.restore();

        if (pVis.mode === 'flash') {
          const pulse = 0.5 + 0.5 * Math.sin(timeSec * 14);
          ctx.save();
          ctx.strokeStyle = `rgba(249, 115, 22, ${(0.55 + pulse * 0.4).toFixed(2)})`;
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, 18 + pulse * 9, 0, Math.PI * 2);
          ctx.stroke();
          ctx.font = '700 10px "JetBrains Mono", monospace';
          const fTag = renderUiText.firingFlashTag;
          const ftw = ctx.measureText(fTag).width;
          ctx.fillStyle = 'rgba(127, 29, 29, 0.9)';
          ctx.strokeStyle = 'rgba(251, 146, 60, 0.85)';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.roundRect(pt.x - ftw / 2 - 6, pt.y - 44, ftw + 12, 16, 3);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#FED7AA';
          ctx.fillText(fTag, pt.x - ftw / 2, pt.y - 32.5);
          ctx.restore();
        } else if (pVis.mode === 'ghost') {
          ctx.save();
          ctx.font = '600 9.5px "JetBrains Mono", monospace';
          const isStaleGhost = Boolean(pVis.intelStale);
          const remCeil =
            !isStaleGhost && pVis.reconRemainingSec !== undefined && pVis.reconRemainingSec > 0
              ? Math.max(1, Math.ceil(pVis.reconRemainingSec))
              : null;
          const gTag = isStaleGhost
            ? '? Давно не провер.'
            : remCeil !== null
              ? `Засвет · ${remCeil}с`
              : `${renderUiText.lastSeenPrefix}${formatContactTime(pVis.lastSeenAtSimMin)}`;
          const gtw = ctx.measureText(gTag).width;
          ctx.fillStyle = 'rgba(15, 23, 42, 0.86)';
          ctx.strokeStyle =
            isStaleGhost || (remCeil !== null && remCeil <= 6)
              ? 'rgba(245, 158, 11, 0.65)'
              : 'rgba(148, 163, 184, 0.45)';
          ctx.lineWidth = 0.9;
          ctx.beginPath();
          ctx.roundRect(pt.x - gtw / 2 - 5, pt.y + 20, gtw + 10, 15, 3);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = isStaleGhost || (remCeil !== null && remCeil <= 6) ? '#FCD34D' : '#94A3B8';
          ctx.fillText(gTag, pt.x - gtw / 2, pt.y + 30.5);
          ctx.restore();
        }

        if (isHov && !isPvoTargetLocked) {
          ctx.save();
          ctx.font = '600 11px "Plus Jakarta Sans", sans-serif';
          const radarStatusTag = isPvoRadarOffline ? ' · ⚠ Нет связи с РЛС' : '';
          const isStaleGhost = pVis.mode === 'ghost' && Boolean(pVis.intelStale);
          const intelTimerTag =
            isStaleGhost
              ? ' · Давно не проверялось (?)'
              : pVis.mode === 'ghost' &&
                  pVis.reconRemainingSec !== undefined &&
                  pVis.reconRemainingSec > 0
                ? ` · Засвет ${Math.max(1, Math.ceil(pVis.reconRemainingSec))} с`
                : '';
          const hpLabel =
            pVis.mode === 'ghost' && gameModeRef.current === 'ai' && pvo.isAi
              ? `${pvo.maxHp} HP?`
              : `${Math.ceil(pvo.hp)}/${pvo.maxHp} HP`;
          const tag = `${spec.name} · ${hpLabel}${radarStatusTag}${intelTimerTag}`;
          const tw = ctx.measureText(tag).width;
          const labelY = pt.y - 48;
          ctx.fillStyle = 'rgba(7, 13, 23, 0.9)';
          ctx.strokeStyle = isPvoRadarOffline || isStaleGhost ? '#F59E0B' : spec.accentColor;
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.roundRect(pt.x - tw / 2 - 7, labelY, tw + 14, 19, 4);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#F8FAFC';
          ctx.fillText(tag, pt.x - tw / 2, labelY + 13);
          ctx.restore();
        }
      }

      // 2.5. Render visible booster ignition flames & cold-launch smoke clouds bursting from ППО tubes
      for (const pl of pvoLaunchFlashesRef.current) {
        if (pl.isBallistic || pl.isNavalVls) continue;
        const pt = projectPt(pl.lat, pl.lng);
        if (pt.x < -110 || pt.x > viewW + 110 || pt.y < -110 || pt.y > viewH + 110) continue;
        const headRad = ((pl.angleDeg - 90) * Math.PI) / 180;
        drawPvoLaunchPlume(
          ctx,
          pt.x,
          pt.y,
          headRad,
          pl.age,
          pl.duration,
          pl.isGun,
          pl.isSmallBullet,
          pl.accentColor,
          pl.airDefenseId,
          false,
          false,
        );
      }

      // 3. Render custom waypoint route preview OR direct 1-click targeting preview
      const previewLaunchers = getSelectedPlayerLaunchers();
      if (previewLaunchers.length > 0 && !pendingRef.current) {
        const sel = previewLaunchers[0];
        if (sel) {
          const spec = MUNITION_BY_ID[sel.munitionId];
          const wps = waypointsRef.current;

          // Draw max-range boundary ring around launcher when weapon has a km limit (e.g. КАБ 75 км)
          if (spec.maxRangeKm) {
            const selPt = projectPt(sel.lat, sel.lng);
            const maxPx = getFastPixelRadiusKm(sel.lat, spec.maxRangeKm);
            ctx.save();
            ctx.strokeStyle = 'rgba(251, 113, 133, 0.55)';
            ctx.fillStyle = 'rgba(251, 113, 133, 0.04)';
            ctx.lineWidth = 1.4;
            ctx.setLineDash([6, 5]);
            ctx.beginPath();
            ctx.arc(selPt.x, selPt.y, maxPx, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
            ctx.setLineDash([]);
            ctx.restore();
          }

          if (plottingRef.current) {
            const rawPts: RoutePoint[] = [{ lat: sel.lat, lng: sel.lng }, ...wps];
            const smoothPreview = buildSmoothRoute(rawPts);
            const totalRouteKm = computeRouteLengthKm(smoothPreview);

            ctx.save();
            // Secondary dashed lines from extra selected launchers (2..N) to first plotted waypoint or cursor
            if (previewLaunchers.length > 1) {
              const firstFocus = wps.length > 0 ? wps[0] : cursorRef.current.inside ? cursorRef.current : null;
              if (firstFocus) {
                const fPt = projectPt(firstFocus.lat, firstFocus.lng);
                for (let li = 1; li < previewLaunchers.length; li++) {
                  const extraL = previewLaunchers[li];
                  if (extraL.ammo <= 0) continue;
                  const extraPt = projectPt(extraL.lat, extraL.lng);
                  ctx.strokeStyle = 'rgba(56, 189, 248, 0.52)';
                  ctx.lineWidth = 1.4;
                  ctx.setLineDash([5, 5]);
                  ctx.beginPath();
                  ctx.moveTo(extraPt.x, extraPt.y);
                  ctx.lineTo(fPt.x, fPt.y);
                  ctx.stroke();
                  ctx.setLineDash([]);
                }
              }
            }

            // Draw smooth curved route segments
            if (smoothPreview.length > 1) {
              ctx.strokeStyle = spec.accentColor;
              ctx.lineWidth = 2.2;
              ctx.beginPath();
              const pFirst = projectPt(smoothPreview[0].lat, smoothPreview[0].lng);
              ctx.moveTo(pFirst.x, pFirst.y);
              for (let i = 1; i < smoothPreview.length; i++) {
                const pNext = projectPt(smoothPreview[i].lat, smoothPreview[i].lng);
                ctx.lineTo(pNext.x, pNext.y);
              }
              ctx.stroke();
            }

            // Draw numbered waypoint markers
            for (let i = 0; i < wps.length; i++) {
              const wpPt = projectPt(wps[i].lat, wps[i].lng);
              const isLast = i === wps.length - 1;
              ctx.fillStyle = isLast ? '#EF4444' : '#0A1322';
              ctx.strokeStyle = isLast ? '#FCA5A5' : spec.accentColor;
              ctx.lineWidth = 2;
              ctx.beginPath();
              ctx.arc(wpPt.x, wpPt.y, 9, 0, Math.PI * 2);
              ctx.fill();
              ctx.stroke();

              ctx.font = '700 10px "JetBrains Mono", monospace';
              ctx.fillStyle = '#FFFFFF';
              const numStr = String(i + 1);
              const nw = ctx.measureText(numStr).width;
              ctx.fillText(numStr, wpPt.x - nw / 2, wpPt.y + 3.5);
            }

            // Draw 75 km KAB radius around last plotted waypoint for Су-57 so player sees KAB reach
            if (spec.id === 'su57-kab' && wps.length >= 1) {
              const lastWp = wps[wps.length - 1];
              const lastWpPt = projectPt(lastWp.lat, lastWp.lng);
              const kabPx = getFastPixelRadiusKm(lastWp.lat, spec.kabMaxRangeKm ?? 75);
              ctx.strokeStyle = 'rgba(251, 113, 133, 0.42)';
              ctx.lineWidth = 1.2;
              ctx.setLineDash([5, 4]);
              ctx.beginPath();
              ctx.arc(lastWpPt.x, lastWpPt.y, kabPx, 0, Math.PI * 2);
              ctx.stroke();
              ctx.setLineDash([]);
            }

            const effectiveSalvoCount = Math.min(sel.ammo, Math.max(1, routeLaunchCountRef.current || 1));
            const previewCircleRadiusKm =
              effectiveSalvoCount > 1 ? Math.max(0, routeRadiusKmRef.current) : 0;

            // Render dispersion circle + targetable objects around final waypoint when set
            if (previewCircleRadiusKm > 0 && wps.length >= 1) {
              const finalWp = wps[wps.length - 1];
              const finalWpPt = projectPt(finalWp.lat, finalWp.lng);
              const circlePx = getFastPixelRadiusKm(finalWp.lat, previewCircleRadiusKm);
              ctx.strokeStyle = 'rgba(245, 158, 11, 0.78)';
              ctx.fillStyle = 'rgba(245, 158, 11, 0.08)';
              ctx.lineWidth = 1.7;
              ctx.setLineDash([6, 4]);
              ctx.beginPath();
              ctx.arc(finalWpPt.x, finalWpPt.y, circlePx, 0, Math.PI * 2);
              ctx.fill();
              ctx.stroke();
              ctx.setLineDash([]);

              const anchorPt = rawPts.length >= 2 ? rawPts[rawPts.length - 2] : rawPts[0];
              const circleObjs = getCircleTargetableObjects(
                finalWp.lat,
                finalWp.lng,
                previewCircleRadiusKm,
                sel,
                spec.id === 'su57-kab' ? finalWp : anchorPt,
                spec.id === 'su57-kab' ? spec.kabMaxRangeKm : undefined,
              );
              for (const obj of circleObjs) {
                const op = projectPt(obj.lat, obj.lng);
                ctx.strokeStyle = '#EF4444';
                ctx.lineWidth = 2;
                ctx.beginPath();
                ctx.arc(op.x, op.y, 13, 0, Math.PI * 2);
                ctx.stroke();
              }
            }

            // Draw dashed preview from last waypoint (or launcher) to cursor
            if (cursorRef.current.inside && !rightDragRef.current.active) {
              const lastGeo = rawPts[rawPts.length - 1];
              const lastPt = projectPt(lastGeo.lat, lastGeo.lng);
              const cur = cursorRef.current;
              const segLeg = resolveLegRoute(lastGeo.lat, lastGeo.lng, cur.lat, cur.lng);
              const segKm = segLeg.totalKm;
              const nextTotalKm = totalRouteKm + segKm;
              const overKabLimit = Boolean(spec.maxRangeKm && nextTotalKm > spec.maxRangeKm);
              const routeValid = segLeg.allowed && !overKabLimit;
              const etaScale = timeScaleRef.current > 0 ? timeScaleRef.current : 1;
              const etaSec = nextTotalKm / (spec.simSpeedKmPerSec * etaScale);

              ctx.strokeStyle = routeValid ? spec.accentColor : '#EF4444';
              ctx.lineWidth = 1.6;
              ctx.setLineDash([6, 5]);
              ctx.beginPath();
              if (segLeg.allowed && segLeg.route.length >= 2) {
                ctx.moveTo(lastPt.x, lastPt.y);
                for (let pi = 1; pi < segLeg.route.length; pi++) {
                  const cp = projectPt(segLeg.route[pi].lat, segLeg.route[pi].lng);
                  ctx.lineTo(cp.x, cp.y);
                }
              } else {
                ctx.moveTo(lastPt.x, lastPt.y);
                ctx.lineTo(cur.x, cur.y);
              }
              ctx.stroke();
              ctx.setLineDash([]);

              let hoverCircleObjsCount = 0;
              if (previewCircleRadiusKm > 0 && routeValid) {
                const hoverCirclePx = getFastPixelRadiusKm(cur.lat, previewCircleRadiusKm);
                ctx.strokeStyle = 'rgba(245, 158, 11, 0.55)';
                ctx.fillStyle = 'rgba(245, 158, 11, 0.05)';
                ctx.lineWidth = 1.3;
                ctx.setLineDash([5, 4]);
                ctx.beginPath();
                ctx.arc(cur.x, cur.y, hoverCirclePx, 0, Math.PI * 2);
                ctx.fill();
                ctx.stroke();
                ctx.setLineDash([]);

                const hoverObjs = getCircleTargetableObjects(
                  cur.lat,
                  cur.lng,
                  previewCircleRadiusKm,
                  sel,
                  lastGeo,
                  spec.id === 'su57-kab' ? spec.kabMaxRangeKm : undefined,
                );
                hoverCircleObjsCount = hoverObjs.length;
                for (const obj of hoverObjs) {
                  const op = projectPt(obj.lat, obj.lng);
                  ctx.strokeStyle = '#EF4444';
                  ctx.lineWidth = 1.8;
                  ctx.beginPath();
                  ctx.arc(op.x, op.y, 12, 0, Math.PI * 2);
                  ctx.stroke();
                }
              }

              ctx.strokeStyle = routeValid ? spec.accentColor : '#EF4444';
              ctx.beginPath();
              ctx.arc(cur.x, cur.y, 9, 0, Math.PI * 2);
              ctx.stroke();

              const routeTargetCheck = isFactionTargetAllowed(resolveLauncherFaction(sel), cur.lat, cur.lng);
              const transitHint = !routeTargetCheck.allowed
                ? ` · транзит (цель — ${resolveLauncherFaction(sel) === 'RU' ? 'Украина' : 'РФ / оккуп.'})`
                : '';
              const circleTag =
                previewCircleRadiusKm > 0
                  ? ` · Круг ${previewCircleRadiusKm} км${hoverCircleObjsCount > 0 ? ` (${hoverCircleObjsCount} об.)` : ''}`
                  : '';
              const labelText = !segLeg.allowed
                ? 'Вне зоны UA / RU'
                : overKabLimit
                  ? spec.profile === 'kab'
                    ? `Превышен лимит КАБ: ${Math.round(nextTotalKm)} / ${spec.maxRangeKm} км`
                    : `Превышен радиус полёта: ${Math.round(nextTotalKm)} / ${spec.maxRangeKm} км`
                  : spec.id === 'su57-kab'
                    ? wps.length === 0
                      ? `+Точка 1 (маршрут Су-57 · ${Math.round(segKm)} км${segLeg.isBypass ? ' · облёт' : ''})`
                      : `+Точка ${wps.length + 1} (${Math.round(segKm)} км${segKm <= (spec.kabMaxRangeKm ?? 75) ? ' · КАБ ≤75 км ✓' : ' · >75 км для КАБ'})${transitHint}${circleTag}`
                    : `+Точка ${wps.length + 1} · Всего ${Math.round(nextTotalKm)} км (~${etaSec.toFixed(1)} с)${segLeg.isBypass ? ' · облёт' : ''}${transitHint}${circleTag}`;
              ctx.font = '600 11px "JetBrains Mono", monospace';
              const tw = ctx.measureText(labelText).width;
              const lx = cur.x + 15;
              const ly = cur.y - 16;
              ctx.fillStyle = 'rgba(7, 13, 23, 0.9)';
              ctx.strokeStyle = routeValid ? spec.accentColor : 'rgba(239, 68, 68, 0.7)';
              ctx.lineWidth = 1;
              ctx.beginPath();
              ctx.roundRect(lx, ly - 13, tw + 14, 20, 4);
              ctx.fill();
              ctx.stroke();
              ctx.fillStyle = routeValid ? '#F8FAFC' : '#FCA5A5';
              ctx.fillText(labelText, lx + 7, ly + 1);
            }

            ctx.restore();
          } else if (spec.id === 'su57-kab') {
            // Dedicated 2-step targeting preview for Су-57:
            // Step 1: pick drop location where plane flies; Step 2: pick КАБ target within 75 km
            const startPt = projectPt(sel.lat, sel.lng);
            const dropPt = su57DropPointRef.current;
            const hasAmmo = sel.ammo > 0;
            const maxKabKm = spec.kabMaxRangeKm ?? 75;

            if (!dropPt) {
              if (cursorRef.current.inside && !rightDragRef.current.active) {
                const targetLat = cursorRef.current.lat;
                const targetLng = cursorRef.current.lng;
                const endPt = cursorRef.current;
                const dropLeg = resolveLegRoute(sel.lat, sel.lng, targetLat, targetLng);
                const distKm = dropLeg.totalKm;
                const canFly = hasAmmo && dropLeg.allowed;

                ctx.save();
                ctx.strokeStyle = canFly ? '#38BDF8' : '#EF4444';
                ctx.lineWidth = 1.85;
                ctx.setLineDash([7, 5]);
                ctx.beginPath();
                if (dropLeg.allowed && dropLeg.route.length >= 2) {
                  ctx.moveTo(startPt.x, startPt.y);
                  for (let pi = 1; pi < dropLeg.route.length; pi++) {
                    const cp = projectPt(dropLeg.route[pi].lat, dropLeg.route[pi].lng);
                    ctx.lineTo(cp.x, cp.y);
                  }
                } else {
                  ctx.moveTo(startPt.x, startPt.y);
                  ctx.lineTo(endPt.x, endPt.y);
                }
                ctx.stroke();
                ctx.setLineDash([]);

                const kabRingPx = getFastPixelRadiusKm(targetLat, maxKabKm);
                ctx.strokeStyle = 'rgba(251, 113, 133, 0.45)';
                ctx.fillStyle = 'rgba(251, 113, 133, 0.04)';
                ctx.lineWidth = 1.2;
                ctx.setLineDash([5, 4]);
                ctx.beginPath();
                ctx.arc(endPt.x, endPt.y, kabRingPx, 0, Math.PI * 2);
                ctx.fill();
                ctx.stroke();
                ctx.setLineDash([]);

                ctx.strokeStyle = canFly ? '#38BDF8' : '#EF4444';
                ctx.lineWidth = 1.8;
                ctx.beginPath();
                ctx.arc(endPt.x, endPt.y, 11, 0, Math.PI * 2);
                ctx.stroke();

                const labelText = !hasAmmo
                  ? `Боекомплект 0/${sel.maxAmmo}`
                  : !dropLeg.allowed
                    ? 'Вне зоны UA / RU'
                    : `Шаг 1: точка сброса Су-57 (${Math.round(distKm)} км${dropLeg.isBypass ? ' · облёт' : ''}) · зона КАБ 75 км`;
                ctx.font = '600 11px "JetBrains Mono", monospace';
                const tw = ctx.measureText(labelText).width;
                const lx = endPt.x + 18;
                const ly = endPt.y - 20;
                ctx.fillStyle = 'rgba(7, 13, 23, 0.9)';
                ctx.strokeStyle = canFly ? 'rgba(56, 189, 248, 0.7)' : 'rgba(239, 68, 68, 0.65)';
                ctx.lineWidth = 1;
                ctx.beginPath();
                ctx.roundRect(lx, ly - 13, tw + 14, 20, 4);
                ctx.fill();
                ctx.stroke();
                ctx.fillStyle = canFly ? '#E0F2FE' : '#FCA5A5';
                ctx.fillText(labelText, lx + 7, ly + 1);
                ctx.restore();
              }
            } else {
              const dropCanvasPt = projectPt(dropPt.lat, dropPt.lng);
              const kabRadiusPx = getFastPixelRadiusKm(dropPt.lat, maxKabKm);
              const outLeg = resolveLegRoute(sel.lat, sel.lng, dropPt.lat, dropPt.lng);

              ctx.save();
              // Outbound Су-57 leg (launcher -> dropPt)
              ctx.strokeStyle = '#38BDF8';
              ctx.lineWidth = 2.1;
              ctx.beginPath();
              if (outLeg.allowed && outLeg.route.length >= 2) {
                ctx.moveTo(startPt.x, startPt.y);
                for (let pi = 1; pi < outLeg.route.length; pi++) {
                  const cp = projectPt(outLeg.route[pi].lat, outLeg.route[pi].lng);
                  ctx.lineTo(cp.x, cp.y);
                }
              } else {
                ctx.moveTo(startPt.x, startPt.y);
                ctx.lineTo(dropCanvasPt.x, dropCanvasPt.y);
              }
              ctx.stroke();

              // 75 km KAB zone around chosen drop point
              ctx.strokeStyle = 'rgba(251, 113, 133, 0.65)';
              ctx.fillStyle = 'rgba(251, 113, 133, 0.05)';
              ctx.lineWidth = 1.4;
              ctx.setLineDash([6, 5]);
              ctx.beginPath();
              ctx.arc(dropCanvasPt.x, dropCanvasPt.y, kabRadiusPx, 0, Math.PI * 2);
              ctx.fill();
              ctx.stroke();
              ctx.setLineDash([]);

              // Drop point marker
              ctx.fillStyle = '#0A1322';
              ctx.strokeStyle = '#38BDF8';
              ctx.lineWidth = 2.2;
              ctx.beginPath();
              ctx.arc(dropCanvasPt.x, dropCanvasPt.y, 9, 0, Math.PI * 2);
              ctx.fill();
              ctx.stroke();

              ctx.font = '700 10px "JetBrains Mono", monospace';
              const dropTag = 'СБРОС КАБ';
              const dtw = ctx.measureText(dropTag).width;
              ctx.fillStyle = 'rgba(7, 13, 23, 0.9)';
              ctx.beginPath();
              ctx.roundRect(dropCanvasPt.x - dtw / 2 - 5, dropCanvasPt.y - 27, dtw + 10, 15, 3);
              ctx.fill();
              ctx.fillStyle = '#7DD3FC';
              ctx.fillText(dropTag, dropCanvasPt.x - dtw / 2, dropCanvasPt.y - 16);

              if (cursorRef.current.inside && !rightDragRef.current.active) {
                const lockedBuilding = hoveredBuildingIdRef.current
                  ? buildingsRef.current.find(
                      (b) => b.id === hoveredBuildingIdRef.current && b.hp > 0,
                    ) ?? null
                  : null;
                const lockedPvo = !lockedBuilding && hoveredPvoIdRef.current
                  ? airDefensesRef.current.find(
                      (p) =>
                        p.id === hoveredPvoIdRef.current &&
                        p.hp > 0 &&
                        !p.decoyPopped &&
                        !AIR_DEFENSE_BY_ID[p.airDefenseId].isRadar,
                    ) ?? null
                  : null;
                const lockedBPos = lockedBuilding ? getEntityVisibleCoords(lockedBuilding) : null;
                const lockedPvoPos = lockedPvo ? getPvoLiveCoords(lockedPvo) : null;
                const targetLat = lockedBPos
                  ? lockedBPos.lat
                  : lockedPvoPos
                    ? lockedPvoPos.lat
                    : cursorRef.current.lat;
                const targetLng = lockedBPos
                  ? lockedBPos.lng
                  : lockedPvoPos
                    ? lockedPvoPos.lng
                    : cursorRef.current.lng;
                const endPt = lockedBPos
                  ? projectPt(lockedBPos.lat, lockedBPos.lng)
                  : lockedPvoPos
                    ? projectPt(lockedPvoPos.lat, lockedPvoPos.lng)
                    : cursorRef.current;
                const hasLockedEntity = Boolean(lockedBuilding || lockedPvo);

                const pathCheck = isFlightPathAllowed(dropPt.lat, dropPt.lng, targetLat, targetLng);
                const kabTargetCheck = isFactionTargetAllowed(resolveLauncherFaction(sel), targetLat, targetLng);
                const kabDistKm = haversineDistanceKm(dropPt.lat, dropPt.lng, targetLat, targetLng);
                const withinKabLimit = kabDistKm <= maxKabKm;
                const canFire = hasAmmo && pathCheck.allowed && kabTargetCheck.allowed && withinKabLimit;

                ctx.strokeStyle = canFire ? '#FB7185' : '#EF4444';
                ctx.lineWidth = hasLockedEntity ? 2 : 1.75;
                ctx.setLineDash([6, 4]);
                ctx.beginPath();
                ctx.moveTo(dropCanvasPt.x, dropCanvasPt.y);
                ctx.lineTo(endPt.x, endPt.y);
                ctx.stroke();
                ctx.setLineDash([]);

                const effectiveSu57Salvo = Math.min(sel.ammo, Math.max(1, routeLaunchCountRef.current || 1));
                const previewCircleRadiusKm =
                  effectiveSu57Salvo > 1 ? Math.max(0, routeRadiusKmRef.current) : 0;
                let circleObjs: Array<{ lat: number; lng: number }> = [];
                if (previewCircleRadiusKm > 0) {
                  const circlePx = getFastPixelRadiusKm(targetLat, previewCircleRadiusKm);
                  ctx.strokeStyle = canFire ? 'rgba(245, 158, 11, 0.82)' : 'rgba(239, 68, 68, 0.45)';
                  ctx.fillStyle = canFire ? 'rgba(245, 158, 11, 0.08)' : 'rgba(239, 68, 68, 0.04)';
                  ctx.lineWidth = 1.75;
                  ctx.setLineDash([6, 4]);
                  ctx.beginPath();
                  ctx.arc(endPt.x, endPt.y, circlePx, 0, Math.PI * 2);
                  ctx.fill();
                  ctx.stroke();
                  ctx.setLineDash([]);

                  circleObjs = getCircleTargetableObjects(
                    targetLat,
                    targetLng,
                    previewCircleRadiusKm,
                    sel,
                    dropPt,
                    maxKabKm,
                  );
                  for (const obj of circleObjs) {
                    const op = projectPt(obj.lat, obj.lng);
                    ctx.strokeStyle = '#EF4444';
                    ctx.lineWidth = 2;
                    ctx.beginPath();
                    ctx.arc(op.x, op.y, 13, 0, Math.PI * 2);
                    ctx.stroke();
                  }
                }

                ctx.strokeStyle = canFire ? (hasLockedEntity ? '#EF4444' : '#FB7185') : '#EF4444';
                ctx.lineWidth = 1.6;
                ctx.beginPath();
                ctx.arc(endPt.x, endPt.y, hasLockedEntity ? 14 : 11, 0, Math.PI * 2);
                ctx.stroke();

                const circleSuffix =
                  previewCircleRadiusKm > 0
                    ? ` · круг ${previewCircleRadiusKm} км${circleObjs.length > 0 ? ` (${circleObjs.length} об.)` : ''}`
                    : '';
                const labelText = !hasAmmo
                  ? `Боекомплект 0/${sel.maxAmmo}`
                  : !pathCheck.allowed
                    ? 'Вне зоны UA / RU'
                    : !kabTargetCheck.allowed
                      ? resolveLauncherFaction(sel) === 'RU'
                        ? 'Только по подконтрольной Украине'
                        : 'Только по РФ и оккуп. территориям'
                      : !withinKabLimit
                        ? `Вне радиуса КАБ: ${Math.round(kabDistKm)} / ${maxKabKm} км`
                      : lockedBuilding
                        ? (() => {
                            const bSpec = BUILDING_BY_ID[lockedBuilding.buildingId];
                            const afterHp = Math.max(0, Math.ceil(lockedBuilding.hp - spec.damage));
                            return `КАБ → ${bSpec.shortName} (${Math.ceil(lockedBuilding.hp)}→${afterHp} HP) · ${Math.round(kabDistKm)} км${circleSuffix}`;
                          })()
                        : lockedPvo
                          ? (() => {
                              const pSpec = AIR_DEFENSE_BY_ID[lockedPvo.airDefenseId];
                              const afterHp = Math.max(0, Math.ceil(lockedPvo.hp - spec.damage));
                              return `КАБ → ППО ${pSpec.shortName} (${Math.ceil(lockedPvo.hp)}→${afterHp} HP) · ${Math.round(kabDistKm)} км${circleSuffix}`;
                            })()
                          : `Шаг 2: цель КАБ (${Math.round(kabDistKm)}/${maxKabKm} км) · Урон ${spec.damage}${circleSuffix}`;
                ctx.font = '600 11px "JetBrains Mono", monospace';
                const tw = ctx.measureText(labelText).width;
                const lx = endPt.x + 18;
                const ly = endPt.y - 22;
                ctx.fillStyle = 'rgba(7, 13, 23, 0.9)';
                ctx.strokeStyle = canFire ? 'rgba(251, 113, 133, 0.7)' : 'rgba(239, 68, 68, 0.7)';
                ctx.lineWidth = 1;
                ctx.beginPath();
                ctx.roundRect(lx, ly - 13, tw + 14, 20, 4);
                ctx.fill();
                ctx.stroke();
                ctx.fillStyle = canFire ? '#FFE4E6' : '#FCA5A5';
                ctx.fillText(labelText, lx + 7, ly + 1);
              }
              ctx.restore();
            }
          } else if (cursorRef.current.inside && !rightDragRef.current.active) {
            // Standard 1-click targeting preview (auto-snaps to hovered building or ППО)
            const startPt = projectPt(sel.lat, sel.lng);
            const lockedBuilding = hoveredBuildingIdRef.current
              ? buildingsRef.current.find(
                  (b) => b.id === hoveredBuildingIdRef.current && b.hp > 0,
                ) ?? null
              : null;
            const lockedPvo = !lockedBuilding && hoveredPvoIdRef.current
              ? airDefensesRef.current.find(
                  (p) =>
                    p.id === hoveredPvoIdRef.current &&
                    p.hp > 0 &&
                    !p.decoyPopped &&
                    !AIR_DEFENSE_BY_ID[p.airDefenseId].isRadar,
                ) ?? null
              : null;
            const lockedBPos = lockedBuilding ? getEntityVisibleCoords(lockedBuilding) : null;
            const lockedPvoPos = lockedPvo ? getPvoLiveCoords(lockedPvo) : null;
            const targetLat = lockedBPos
              ? lockedBPos.lat
              : lockedPvoPos
                ? lockedPvoPos.lat
                : cursorRef.current.lat;
            const targetLng = lockedBPos
              ? lockedBPos.lng
              : lockedPvoPos
                ? lockedPvoPos.lng
                : cursorRef.current.lng;
            const endPt = lockedBPos
              ? projectPt(lockedBPos.lat, lockedBPos.lng)
              : lockedPvoPos
                ? projectPt(lockedPvoPos.lat, lockedPvoPos.lng)
                : cursorRef.current;
            const hasLockedEntity = Boolean(lockedBuilding || lockedPvo);

            const hasAmmo = previewLaunchers.some((l) => l.ammo > 0);
            const legRes = resolveLegRoute(sel.lat, sel.lng, targetLat, targetLng);
            const targetCheck = isFactionTargetAllowed(resolveLauncherFaction(sel), targetLat, targetLng);
            const distKm = legRes.totalKm;
            const withinKabLimit = !spec.maxRangeKm || distKm <= spec.maxRangeKm;
            const canFire = hasAmmo && legRes.allowed && targetCheck.allowed && withinKabLimit;
            const etaScale = timeScaleRef.current > 0 ? timeScaleRef.current : 1;
            const etaSec = distKm / (spec.simSpeedKmPerSec * etaScale);

            ctx.save();
            if (aiEvadePvoRef.current && legRes.allowed && targetCheck.allowed) {
              const previewSalvoCount = Math.max(1, Math.min(8, Math.floor(routeLaunchCountRef.current || 1)));
              const pvoIntelSig = airDefensesRef.current
                .filter((p) => p.isRevealed && !p.reconDestroyedConfirmed)
                .map((p) => `${p.id}:${Math.round((p.lastSeenLat ?? p.lat) * 20)},${Math.round((p.lastSeenLng ?? p.lng) * 20)}`)
                .join('|');
              const sig = `${Math.round(targetLat * 40)}_${Math.round(targetLng * 40)}_${previewSalvoCount}_${previewLaunchers.map((l) => l.id).join(',')}_${airDefensesRef.current.length}_${pvoIntelSig}`;
              const nowMs = performance.now();
              if (
                aiHoverPreviewCacheRef.current.sig !== sig &&
                nowMs - aiHoverPreviewCacheRef.current.atMs > 65
              ) {
                const livePvosPrev = getLivePvosForPlanner(
                  airDefensesRef.current,
                  mobilePvoStateRef.current,
                  gameModeRef.current,
                );
                const readyPrevLaunchers = previewLaunchers.filter(
                  (pL) => pL.ammo > 0 && MUNITION_BY_ID[pL.munitionId].id !== 'su57-kab',
                );
                const maxPerLauncher = readyPrevLaunchers.length > 1 ? Math.min(3, previewSalvoCount) : Math.min(5, previewSalvoCount);
                const totalPrevSlots = readyPrevLaunchers.length * maxPerLauncher;
                const mapRoutes = new Map<string, { points: RoutePoint[]; bypassedAll: boolean }>();
                let prevSlot = 0;
                for (const pL of readyPrevLaunchers) {
                  const pSpec = MUNITION_BY_ID[pL.munitionId];
                  const pvoC = buildThreateningPvoCircles(
                    pL,
                    livePvosPrev,
                    gameModeRef.current,
                  );
                  for (let si = 0; si < maxPerLauncher; si++) {
                    const fanPrev = getAiSalvoFanOptions(prevSlot, totalPrevSlots, 0.7);
                    prevSlot += 1;
                    const res = computeAiEvadePvoRoute(
                      { lat: pL.lat, lng: pL.lng },
                      [{ lat: targetLat, lng: targetLng }],
                      pvoC,
                      pSpec.maxRangeKm,
                      fanPrev,
                    );
                    mapRoutes.set(`${pL.id}#${si}`, {
                      points: [{ lat: pL.lat, lng: pL.lng }, ...res.waypoints],
                      bypassedAll: res.clearOfPvo,
                    });
                  }
                }
                aiHoverPreviewCacheRef.current = {
                  sig,
                  atMs: nowMs,
                  routesByLauncher: mapRoutes,
                };
              }
              let drewAnyPrev = false;
              for (const [k, entry] of aiHoverPreviewCacheRef.current.routesByLauncher.entries()) {
                const pts = entry.points;
                if (pts && pts.length >= 2) {
                  drewAnyPrev = true;
                  const isPrimary = k.endsWith('#0');
                  ctx.strokeStyle = entry.bypassedAll ? '#38BDF8' : '#F59E0B';
                  ctx.globalAlpha = isPrimary ? 0.92 : 0.48;
                  ctx.lineWidth = isPrimary ? 1.9 : 1.25;
                  ctx.setLineDash([7, 4]);
                  ctx.beginPath();
                  const p0 = projectPt(pts[0].lat, pts[0].lng);
                  ctx.moveTo(p0.x, p0.y);
                  for (let pi = 1; pi < pts.length; pi++) {
                    const cp = projectPt(pts[pi].lat, pts[pi].lng);
                    ctx.lineTo(cp.x, cp.y);
                  }
                  ctx.stroke();
                  ctx.setLineDash([]);
                }
              }
              ctx.globalAlpha = 1;
              if (!drewAnyPrev) {
                for (const pL of previewLaunchers) {
                  if (pL.ammo <= 0) continue;
                  const lPt = projectPt(pL.lat, pL.lng);
                  ctx.strokeStyle = spec.accentColor;
                  ctx.lineWidth = 1.4;
                  ctx.setLineDash([7, 5]);
                  ctx.beginPath();
                  ctx.moveTo(lPt.x, lPt.y);
                  ctx.lineTo(endPt.x, endPt.y);
                  ctx.stroke();
                  ctx.setLineDash([]);
                }
              }
            } else {
              for (const pL of previewLaunchers) {
                if (pL.id === sel.id) continue;
                if (pL.ammo <= 0) continue;
                const lPt = projectPt(pL.lat, pL.lng);
                ctx.strokeStyle = canFire ? 'rgba(56, 189, 248, 0.55)' : 'rgba(239, 68, 68, 0.4)';
                ctx.lineWidth = 1.4;
                ctx.setLineDash([6, 5]);
                ctx.beginPath();
                ctx.moveTo(lPt.x, lPt.y);
                ctx.lineTo(endPt.x, endPt.y);
                ctx.stroke();
                ctx.setLineDash([]);
              }
              ctx.strokeStyle = canFire ? (hasLockedEntity ? '#EF4444' : spec.accentColor) : '#EF4444';
              ctx.lineWidth = hasLockedEntity ? 2 : 1.75;
              ctx.setLineDash([7, 5]);
              ctx.beginPath();
              if (legRes.allowed && legRes.route.length >= 2) {
                ctx.moveTo(startPt.x, startPt.y);
                for (let pi = 1; pi < legRes.route.length; pi++) {
                  const cp = projectPt(legRes.route[pi].lat, legRes.route[pi].lng);
                  ctx.lineTo(cp.x, cp.y);
                }
              } else {
                ctx.moveTo(startPt.x, startPt.y);
                ctx.lineTo(endPt.x, endPt.y);
              }
              ctx.stroke();
              ctx.setLineDash([]);
            }

            const effectiveSalvoCount = Math.min(sel.ammo, Math.max(1, routeLaunchCountRef.current || 1));
            const previewCircleRadiusKm =
              effectiveSalvoCount > 1 ? Math.max(0, routeRadiusKmRef.current) : 0;
            let circleObjs: Array<{ lat: number; lng: number }> = [];

            if (previewCircleRadiusKm > 0) {
              const circlePx = getFastPixelRadiusKm(targetLat, previewCircleRadiusKm);
              ctx.strokeStyle = canFire ? 'rgba(245, 158, 11, 0.82)' : 'rgba(239, 68, 68, 0.45)';
              ctx.fillStyle = canFire ? 'rgba(245, 158, 11, 0.08)' : 'rgba(239, 68, 68, 0.04)';
              ctx.lineWidth = 1.75;
              ctx.setLineDash([6, 4]);
              ctx.beginPath();
              ctx.arc(endPt.x, endPt.y, circlePx, 0, Math.PI * 2);
              ctx.fill();
              ctx.stroke();
              ctx.setLineDash([]);

              circleObjs = getCircleTargetableObjects(
                targetLat,
                targetLng,
                previewCircleRadiusKm,
                sel,
                { lat: sel.lat, lng: sel.lng },
                spec.maxRangeKm,
              );
              for (const obj of circleObjs) {
                const op = projectPt(obj.lat, obj.lng);
                ctx.strokeStyle = '#EF4444';
                ctx.lineWidth = 2;
                ctx.beginPath();
                ctx.arc(op.x, op.y, 13, 0, Math.PI * 2);
                ctx.stroke();
              }
            } else if (!hasLockedEntity) {
              // Blast radius indicator ring only when targeting open terrain without dispersion circle
              const blastKm = spec.blastRadiusKm;
              const blastPx = getFastPixelRadiusKm(targetLat, blastKm);
              ctx.strokeStyle = canFire ? 'rgba(239, 68, 68, 0.42)' : 'rgba(239, 68, 68, 0.25)';
              ctx.lineWidth = 1;
              ctx.setLineDash([3, 3]);
              ctx.beginPath();
              ctx.arc(endPt.x, endPt.y, blastPx, 0, Math.PI * 2);
              ctx.stroke();
              ctx.setLineDash([]);
            }

            ctx.strokeStyle = canFire ? (hasLockedEntity ? '#EF4444' : spec.accentColor) : '#EF4444';
            ctx.lineWidth = 1.6;
            ctx.beginPath();
            ctx.arc(endPt.x, endPt.y, hasLockedEntity ? 14 : 11, 0, Math.PI * 2);
            ctx.stroke();

            ctx.beginPath();
            ctx.moveTo(endPt.x - 16, endPt.y);
            ctx.lineTo(endPt.x - 6, endPt.y);
            ctx.moveTo(endPt.x + 6, endPt.y);
            ctx.lineTo(endPt.x + 16, endPt.y);
            ctx.moveTo(endPt.x, endPt.y - 16);
            ctx.lineTo(endPt.x, endPt.y - 6);
            ctx.moveTo(endPt.x, endPt.y + 6);
            ctx.lineTo(endPt.x, endPt.y + 16);
            ctx.stroke();

            const bypassTag = legRes.isBypass ? ' · облёт' : '';
            const labelText = !hasAmmo
              ? `Боекомплект 0/${sel.maxAmmo}`
              : !legRes.allowed
                ? 'Вне зоны UA / RU'
                : !targetCheck.allowed
                  ? resolveLauncherFaction(sel) === 'RU'
                    ? 'Только по подконтрольной Украине'
                    : 'Только по РФ и оккуп. территориям'
                  : !withinKabLimit
                    ? spec.profile === 'kab'
                      ? `Превышен лимит КАБ: ${Math.round(distKm)} / ${spec.maxRangeKm} км`
                      : `Превышен радиус полёта: ${Math.round(distKm)} / ${spec.maxRangeKm} км`
                  : previewCircleRadiusKm > 0
                    ? `×${effectiveSalvoCount} в круг ${previewCircleRadiusKm} км${circleObjs.length > 0 ? ` · целей: ${circleObjs.length}` : ' · по площади'} · ${Math.round(distKm)} км${bypassTag}`
                    : lockedBuilding
                      ? (() => {
                          const bSpec = BUILDING_BY_ID[lockedBuilding.buildingId];
                          const afterHp = Math.max(0, Math.ceil(lockedBuilding.hp - spec.damage));
                          return `Цель: ${bSpec.shortName} (${Math.ceil(lockedBuilding.hp)}→${afterHp} HP) · Урон ${spec.damage}${bypassTag}`;
                        })()
                      : lockedPvo
                        ? (() => {
                            const pSpec = AIR_DEFENSE_BY_ID[lockedPvo.airDefenseId];
                            const afterHp = Math.max(0, Math.ceil(lockedPvo.hp - spec.damage));
                            return `Цель ППО: ${pSpec.shortName} (${Math.ceil(lockedPvo.hp)}→${afterHp} HP) · Урон ${spec.damage}${bypassTag}`;
                          })()
                        : `${Math.round(distKm)} км · ~${etaSec.toFixed(1)} с · Урон ${spec.damage}${bypassTag}`;
            ctx.font = '600 11px "JetBrains Mono", monospace';
            const tw = ctx.measureText(labelText).width;
            const lx = endPt.x + 18;
            const ly = endPt.y - 22;
            ctx.fillStyle = 'rgba(7, 13, 23, 0.9)';
            ctx.strokeStyle = canFire
              ? hasLockedEntity
                ? 'rgba(239, 68, 68, 0.75)'
                : previewCircleRadiusKm > 0
                  ? 'rgba(245, 158, 11, 0.75)'
                  : 'rgba(148, 163, 184, 0.35)'
              : 'rgba(239, 68, 68, 0.6)';
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.roundRect(lx, ly - 13, tw + 14, 20, 4);
            ctx.fill();
            ctx.stroke();
            ctx.fillStyle = canFire ? (hasLockedEntity ? '#FECACA' : '#F8FAFC') : '#FCA5A5';
            ctx.fillText(labelText, lx + 7, ly + 1);
            ctx.restore();
          }
        }
      }

      // 3.5. Render Russian Airfield 2-step launch preview when an airfield is selected
      if (selectedAirfieldRef.current && !pendingRef.current) {
        const af = airfieldsRef.current.find((a) => a.id === selectedAirfieldRef.current);
        if (af) {
          const aircraftSpec = RUSSIAN_AIRCRAFT_BY_ID[af.selectedAircraftId];
          const missileSpec = MUNITION_BY_ID[aircraftSpec.missileId];
          const salvoCount = Math.max(
            1,
            Math.min(aircraftSpec.missileCount, af.salvoCount || aircraftSpec.missileCount),
          );
          const startPt = projectPt(af.lat, af.lng);
          const launchPt = airfieldLaunchPointRef.current;

          if (aircraftSpec.roleType === 'interceptor') {
            if (cursorRef.current.inside && !rightDragRef.current.active) {
              const targetLat = cursorRef.current.lat;
              const targetLng = cursorRef.current.lng;
              const endPt = cursorRef.current;
              const capLeg = resolveLegRoute(af.lat, af.lng, targetLat, targetLng);
              const distKm = capLeg.totalKm;
              const canFly = capLeg.allowed && distKm >= 6;
              const pRadiusKm = aircraftSpec.interceptRangeKm ?? 150;
              const patrolPx = getFastPixelRadiusKm(targetLat, pRadiusKm);

              ctx.save();
              ctx.strokeStyle = canFly ? aircraftSpec.accentColor : '#EF4444';
              ctx.lineWidth = 2;
              ctx.setLineDash([7, 5]);
              ctx.beginPath();
              if (capLeg.allowed && capLeg.route.length >= 2) {
                ctx.moveTo(startPt.x, startPt.y);
                for (let pi = 1; pi < capLeg.route.length; pi++) {
                  const cp = projectPt(capLeg.route[pi].lat, capLeg.route[pi].lng);
                  ctx.lineTo(cp.x, cp.y);
                }
              } else {
                ctx.moveTo(startPt.x, startPt.y);
                ctx.lineTo(endPt.x, endPt.y);
              }
              ctx.stroke();
              ctx.setLineDash([]);

              ctx.strokeStyle = canFly
                ? `${aircraftSpec.accentColor}88`
                : 'rgba(239, 68, 68, 0.5)';
              ctx.fillStyle = canFly
                ? `${aircraftSpec.accentColor}12`
                : 'rgba(239, 68, 68, 0.06)';
              ctx.lineWidth = 1.4;
              ctx.setLineDash([5, 4]);
              ctx.beginPath();
              ctx.arc(endPt.x, endPt.y, patrolPx, 0, Math.PI * 2);
              ctx.fill();
              ctx.stroke();
              ctx.setLineDash([]);

              ctx.strokeStyle = canFly ? aircraftSpec.accentColor : '#EF4444';
              ctx.lineWidth = 1.8;
              ctx.beginPath();
              ctx.arc(endPt.x, endPt.y, 10, 0, Math.PI * 2);
              ctx.stroke();

              const labelText = !capLeg.allowed
                ? 'Вне зоны UA / RU'
                : `Патруль (Только БПЛА) · ${Math.round(distKm)} км · БК ${aircraftSpec.interceptAmmo ?? 6}${capLeg.isBypass ? ' · облёт' : ''}`;
              ctx.font = '600 11px "JetBrains Mono", monospace';
              const tw = ctx.measureText(labelText).width;
              const lx = endPt.x + 18;
              const ly = endPt.y - 20;
              ctx.fillStyle = 'rgba(7, 13, 23, 0.9)';
              ctx.strokeStyle = canFly ? aircraftSpec.accentColor : 'rgba(239, 68, 68, 0.65)';
              ctx.lineWidth = 1;
              ctx.beginPath();
              ctx.roundRect(lx, ly - 13, tw + 14, 20, 4);
              ctx.fill();
              ctx.stroke();
              ctx.fillStyle = canFly ? '#F8FAFC' : '#FCA5A5';
              ctx.fillText(labelText, lx + 7, ly + 1);
              ctx.restore();
            }
          } else if (!launchPt) {
            if (cursorRef.current.inside && !rightDragRef.current.active) {
              const targetLat = cursorRef.current.lat;
              const targetLng = cursorRef.current.lng;
              const endPt = cursorRef.current;
              const afLeg = resolveLegRoute(af.lat, af.lng, targetLat, targetLng);
              const distKm = afLeg.totalKm;
              const canFly = afLeg.allowed && distKm >= 8;

              ctx.save();
              ctx.strokeStyle = canFly ? aircraftSpec.accentColor : '#EF4444';
              ctx.lineWidth = 2;
              ctx.setLineDash([7, 5]);
              ctx.beginPath();
              if (afLeg.allowed && afLeg.route.length >= 2) {
                ctx.moveTo(startPt.x, startPt.y);
                for (let pi = 1; pi < afLeg.route.length; pi++) {
                  const cp = projectPt(afLeg.route[pi].lat, afLeg.route[pi].lng);
                  ctx.lineTo(cp.x, cp.y);
                }
              } else {
                ctx.moveTo(startPt.x, startPt.y);
                ctx.lineTo(endPt.x, endPt.y);
              }
              ctx.stroke();
              ctx.setLineDash([]);

              ctx.strokeStyle = canFly ? aircraftSpec.accentColor : '#EF4444';
              ctx.lineWidth = 1.8;
              ctx.beginPath();
              ctx.arc(endPt.x, endPt.y, 11, 0, Math.PI * 2);
              ctx.stroke();

              const labelText = !afLeg.allowed
                ? 'Вне зоны UA / RU'
                : `Шаг 1: точка пуска ${aircraftSpec.shortName} (${Math.round(distKm)} км${afLeg.isBypass ? ' · облёт' : ''})`;
              ctx.font = '600 11px "JetBrains Mono", monospace';
              const tw = ctx.measureText(labelText).width;
              const lx = endPt.x + 18;
              const ly = endPt.y - 20;
              ctx.fillStyle = 'rgba(7, 13, 23, 0.9)';
              ctx.strokeStyle = canFly ? aircraftSpec.accentColor : 'rgba(239, 68, 68, 0.65)';
              ctx.lineWidth = 1;
              ctx.beginPath();
              ctx.roundRect(lx, ly - 13, tw + 14, 20, 4);
              ctx.fill();
              ctx.stroke();
              ctx.fillStyle = canFly ? '#F8FAFC' : '#FCA5A5';
              ctx.fillText(labelText, lx + 7, ly + 1);
              ctx.restore();
            }
          } else {
            const launchCanvasPt = projectPt(launchPt.lat, launchPt.lng);
            const afOutLeg = resolveLegRoute(af.lat, af.lng, launchPt.lat, launchPt.lng);
            ctx.save();
            ctx.strokeStyle = aircraftSpec.accentColor;
            ctx.lineWidth = 2.2;
            ctx.beginPath();
            if (afOutLeg.allowed && afOutLeg.route.length >= 2) {
              ctx.moveTo(startPt.x, startPt.y);
              for (let pi = 1; pi < afOutLeg.route.length; pi++) {
                const cp = projectPt(afOutLeg.route[pi].lat, afOutLeg.route[pi].lng);
                ctx.lineTo(cp.x, cp.y);
              }
            } else {
              ctx.moveTo(startPt.x, startPt.y);
              ctx.lineTo(launchCanvasPt.x, launchCanvasPt.y);
            }
            ctx.stroke();

            ctx.fillStyle = '#0A1322';
            ctx.strokeStyle = aircraftSpec.accentColor;
            ctx.lineWidth = 2.2;
            ctx.beginPath();
            ctx.arc(launchCanvasPt.x, launchCanvasPt.y, 9, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();

            ctx.font = '700 10px "JetBrains Mono", monospace';
            const lTag = `ПУСК ${salvoCount}× ${missileSpec.shortName}`;
            const ltw = ctx.measureText(lTag).width;
            ctx.fillStyle = 'rgba(7, 13, 23, 0.92)';
            ctx.beginPath();
            ctx.roundRect(launchCanvasPt.x - ltw / 2 - 6, launchCanvasPt.y - 28, ltw + 12, 16, 3);
            ctx.fill();
            ctx.fillStyle = '#F8FAFC';
            ctx.fillText(lTag, launchCanvasPt.x - ltw / 2, launchCanvasPt.y - 16.5);

            const mWps = airfieldMissileWaypointsRef.current;
            const fullMissilePts: RoutePoint[] = [launchPt, ...mWps];
            const totalMissileKm = computeRouteLengthKm(fullMissilePts);
            const missileMaxKm = missileSpec.kabMaxRangeKm ?? missileSpec.maxRangeKm;

            if (missileMaxKm) {
              const rangePx = getFastPixelRadiusKm(launchPt.lat, missileMaxKm);
              ctx.strokeStyle = 'rgba(96, 165, 250, 0.55)';
              ctx.fillStyle = 'rgba(96, 165, 250, 0.04)';
              ctx.lineWidth = 1.4;
              ctx.setLineDash([6, 5]);
              ctx.beginPath();
              ctx.arc(launchCanvasPt.x, launchCanvasPt.y, rangePx, 0, Math.PI * 2);
              ctx.fill();
              ctx.stroke();
              ctx.setLineDash([]);
            }

            if (fullMissilePts.length > 1) {
              ctx.strokeStyle = missileSpec.accentColor;
              ctx.lineWidth = 2.2;
              ctx.beginPath();
              const p0 = projectPt(fullMissilePts[0].lat, fullMissilePts[0].lng);
              ctx.moveTo(p0.x, p0.y);
              for (let i = 1; i < fullMissilePts.length; i++) {
                const pi = projectPt(fullMissilePts[i].lat, fullMissilePts[i].lng);
                ctx.lineTo(pi.x, pi.y);
              }
              ctx.stroke();
            }

            for (let i = 0; i < mWps.length; i++) {
              const wpPt = projectPt(mWps[i].lat, mWps[i].lng);
              const isLast = i === mWps.length - 1;
              ctx.fillStyle = isLast ? '#EF4444' : '#0A1322';
              ctx.strokeStyle = isLast ? '#FCA5A5' : missileSpec.accentColor;
              ctx.lineWidth = 2;
              ctx.beginPath();
              ctx.arc(wpPt.x, wpPt.y, 9, 0, Math.PI * 2);
              ctx.fill();
              ctx.stroke();

              ctx.font = '700 10px "JetBrains Mono", monospace';
              ctx.fillStyle = '#FFFFFF';
              const numStr = String(i + 1);
              const nw = ctx.measureText(numStr).width;
              ctx.fillText(numStr, wpPt.x - nw / 2, wpPt.y + 3.5);
            }

            if (cursorRef.current.inside && !rightDragRef.current.active) {
              const prevGeo = fullMissilePts[fullMissilePts.length - 1];
              const prevCanvasPt = projectPt(prevGeo.lat, prevGeo.lng);
              const lockedBuilding = hoveredBuildingIdRef.current
                ? buildingsRef.current.find(
                    (b) => b.id === hoveredBuildingIdRef.current && b.hp > 0,
                  ) ?? null
                : null;
              const lockedPvo = !lockedBuilding && hoveredPvoIdRef.current
                ? airDefensesRef.current.find(
                    (p) =>
                      p.id === hoveredPvoIdRef.current &&
                      p.hp > 0 &&
                      !p.decoyPopped &&
                      !AIR_DEFENSE_BY_ID[p.airDefenseId].isRadar,
                  ) ?? null
                : null;
              const lockedBPos = lockedBuilding ? getEntityVisibleCoords(lockedBuilding) : null;
              const lockedPvoPos = lockedPvo ? getPvoLiveCoords(lockedPvo) : null;
              const targetLat = lockedBPos
                ? lockedBPos.lat
                : lockedPvoPos
                  ? lockedPvoPos.lat
                  : cursorRef.current.lat;
              const targetLng = lockedBPos
                ? lockedBPos.lng
                : lockedPvoPos
                  ? lockedPvoPos.lng
                  : cursorRef.current.lng;
              const endPt = lockedBPos
                ? projectPt(lockedBPos.lat, lockedBPos.lng)
                : lockedPvoPos
                  ? projectPt(lockedPvoPos.lat, lockedPvoPos.lng)
                  : cursorRef.current;
              const hasLockedEntity = Boolean(lockedBuilding || lockedPvo);

              const missileLeg = resolveLegRoute(
                prevGeo.lat,
                prevGeo.lng,
                targetLat,
                targetLng,
              );
              const segKm = missileLeg.totalKm;
              const mDistKm = totalMissileKm + segKm;
              const withinMissileLimit = !missileMaxKm || mDistKm <= missileMaxKm;
              const canFire = missileLeg.allowed && segKm >= 6 && withinMissileLimit;

              ctx.strokeStyle = canFire ? missileSpec.accentColor : '#EF4444';
              ctx.lineWidth = hasLockedEntity ? 2.1 : 1.85;
              ctx.setLineDash([6, 4]);
              ctx.beginPath();
              if (missileLeg.allowed && missileLeg.route.length >= 2) {
                ctx.moveTo(prevCanvasPt.x, prevCanvasPt.y);
                for (let pi = 1; pi < missileLeg.route.length; pi++) {
                  const cp = projectPt(missileLeg.route[pi].lat, missileLeg.route[pi].lng);
                  ctx.lineTo(cp.x, cp.y);
                }
              } else {
                ctx.moveTo(prevCanvasPt.x, prevCanvasPt.y);
                ctx.lineTo(endPt.x, endPt.y);
              }
              ctx.stroke();
              ctx.setLineDash([]);

              if (!hasLockedEntity) {
                const blastPx = getFastPixelRadiusKm(targetLat, missileSpec.blastRadiusKm);
                ctx.strokeStyle = canFire ? 'rgba(239, 68, 68, 0.42)' : 'rgba(239, 68, 68, 0.25)';
                ctx.lineWidth = 1;
                ctx.setLineDash([3, 3]);
                ctx.beginPath();
                ctx.arc(endPt.x, endPt.y, blastPx, 0, Math.PI * 2);
                ctx.stroke();
                ctx.setLineDash([]);
              }

              ctx.strokeStyle = canFire ? (hasLockedEntity ? '#EF4444' : missileSpec.accentColor) : '#EF4444';
              ctx.lineWidth = 1.7;
              ctx.beginPath();
              ctx.arc(endPt.x, endPt.y, hasLockedEntity ? 14 : 11, 0, Math.PI * 2);
              ctx.stroke();

              const mTargetCheck = isFactionTargetAllowed(
                aircraftSpec.faction,
                targetLat,
                targetLng,
              );
              const mBypassTag = missileLeg.isBypass ? ' · облёт' : '';
              const mTransitTag = !mTargetCheck.allowed
                ? ` · транзит (цель — ${aircraftSpec.faction === 'RU' ? 'Украина' : 'РФ / оккуп.'})`
                : '';
              const labelText = !missileLeg.allowed
                ? 'Вне зоны UA / RU'
                : !withinMissileLimit
                  ? `Вне радиуса ${missileSpec.shortName}: ${Math.round(mDistKm)} / ${missileMaxKm} км`
                  : lockedBuilding
                  ? (() => {
                      const bSpec = BUILDING_BY_ID[lockedBuilding.buildingId];
                      const afterHp = Math.max(
                        0,
                        Math.ceil(lockedBuilding.hp - missileSpec.damage * salvoCount),
                      );
                      return `+Точка ${mWps.length + 1}: ${salvoCount}× ${missileSpec.shortName} → ${bSpec.shortName} (${Math.ceil(lockedBuilding.hp)}→${afterHp} HP)${mBypassTag}${mTransitTag}`;
                    })()
                  : lockedPvo
                    ? (() => {
                        const pSpec = AIR_DEFENSE_BY_ID[lockedPvo.airDefenseId];
                        const afterHp = Math.max(
                          0,
                          Math.ceil(lockedPvo.hp - missileSpec.damage * salvoCount),
                        );
                        return `+Точка ${mWps.length + 1}: ${salvoCount}× ${missileSpec.shortName} → ППО ${pSpec.shortName} (${Math.ceil(lockedPvo.hp)}→${afterHp} HP)${mBypassTag}${mTransitTag}`;
                      })()
                    : `+Точка ${mWps.length + 1} маршрута (${Math.round(mDistKm)} км · ${salvoCount}× ${missileSpec.shortName}${mBypassTag}${mTransitTag})`;
              ctx.font = '600 11px "JetBrains Mono", monospace';
              const tw = ctx.measureText(labelText).width;
              const lx = endPt.x + 18;
              const ly = endPt.y - 22;
              ctx.fillStyle = 'rgba(7, 13, 23, 0.9)';
              ctx.strokeStyle = canFire ? 'rgba(249, 115, 22, 0.7)' : 'rgba(239, 68, 68, 0.7)';
              ctx.lineWidth = 1;
              ctx.beginPath();
              ctx.roundRect(lx, ly - 13, tw + 14, 20, 4);
              ctx.fill();
              ctx.stroke();
              ctx.fillStyle = canFire ? '#F8FAFC' : '#FCA5A5';
              ctx.fillText(labelText, lx + 7, ly + 1);
            }
            ctx.restore();
          }
        }
      }

      // 3.8. Render selected airborne flight route-change preview (1-click redirect or multi-waypoint)
      if (selectedFlightRef.current && !pendingRef.current) {
        const selFlt = flightsRef.current.find((f) => f.id === selectedFlightRef.current);
        if (selFlt && isFlightVisible(selFlt) && !isReadOnlyAiTarget(selFlt, gameModeRef.current)) {
          const spec = MUNITION_BY_ID[selFlt.munitionId];
          const curFlightPt = projectPt(selFlt.lat, selFlt.lng);

          if (plottingFlightRef.current) {
            const wps = flightWaypointsRef.current;
            const rawPts: RoutePoint[] = [{ lat: selFlt.lat, lng: selFlt.lng }, ...wps];
            const totalRouteKm = computeRouteLengthKm(rawPts);

            ctx.save();
            if (rawPts.length > 1) {
              ctx.strokeStyle = '#38BDF8';
              ctx.lineWidth = 2.2;
              ctx.beginPath();
              ctx.moveTo(curFlightPt.x, curFlightPt.y);
              for (let i = 1; i < rawPts.length; i++) {
                const pNext = projectPt(rawPts[i].lat, rawPts[i].lng);
                ctx.lineTo(pNext.x, pNext.y);
              }
              ctx.stroke();
            }

            for (let i = 0; i < wps.length; i++) {
              const wpPt = projectPt(wps[i].lat, wps[i].lng);
              const isLast = i === wps.length - 1;
              ctx.fillStyle = isLast ? '#EF4444' : '#0A1322';
              ctx.strokeStyle = isLast ? '#FCA5A5' : '#38BDF8';
              ctx.lineWidth = 2;
              ctx.beginPath();
              ctx.arc(wpPt.x, wpPt.y, 9, 0, Math.PI * 2);
              ctx.fill();
              ctx.stroke();

              ctx.font = '700 10px "JetBrains Mono", monospace';
              ctx.fillStyle = '#FFFFFF';
              const numStr = String(i + 1);
              const nw = ctx.measureText(numStr).width;
              ctx.fillText(numStr, wpPt.x - nw / 2, wpPt.y + 3.5);
            }

            if (cursorRef.current.inside && !rightDragRef.current.active) {
              const lastGeo = rawPts[rawPts.length - 1];
              const lastPt = projectPt(lastGeo.lat, lastGeo.lng);
              const cur = cursorRef.current;
              const segLeg = resolveLegRoute(lastGeo.lat, lastGeo.lng, cur.lat, cur.lng);
              const segKm = segLeg.totalKm;
              const nextTotalKm = totalRouteKm + segKm;
              const flightKabMaxKm =
                !selFlt.carrierAircraftId && !selFlt.isInterceptorPatrol ? spec.maxRangeKm : undefined;
              const overKab = Boolean(flightKabMaxKm && nextTotalKm > flightKabMaxKm);
              const routeValid = segLeg.allowed && !overKab;

              ctx.strokeStyle = routeValid ? '#38BDF8' : '#EF4444';
              ctx.lineWidth = 1.6;
              ctx.setLineDash([6, 5]);
              ctx.beginPath();
              if (segLeg.allowed && segLeg.route.length >= 2) {
                ctx.moveTo(lastPt.x, lastPt.y);
                for (let pi = 1; pi < segLeg.route.length; pi++) {
                  const cp = projectPt(segLeg.route[pi].lat, segLeg.route[pi].lng);
                  ctx.lineTo(cp.x, cp.y);
                }
              } else {
                ctx.moveTo(lastPt.x, lastPt.y);
                ctx.lineTo(cur.x, cur.y);
              }
              ctx.stroke();
              ctx.setLineDash([]);

              ctx.beginPath();
              ctx.arc(cur.x, cur.y, 9, 0, Math.PI * 2);
              ctx.stroke();

              const isStrikePlotRedir =
                !selFlt.carrierAircraftId &&
                !selFlt.isInterceptorPatrol &&
                !selFlt.isReturnToBase &&
                !selFlt.isFerryFlight &&
                selFlt.munitionId !== 'su57-kab';
              const plotTargetCheck = isStrikePlotRedir
                ? isFactionTargetAllowed(resolveFlightFaction(selFlt), cur.lat, cur.lng)
                : { allowed: true };
              const plotTransitHint = !plotTargetCheck.allowed
                ? ` · транзит (цель — ${resolveFlightFaction(selFlt) === 'RU' ? 'Украина' : 'РФ / оккуп.'})`
                : '';
              const labelText = !segLeg.allowed
                ? 'Вне зоны UA / RU'
                : overKab
                  ? spec.profile === 'kab'
                    ? `Лимит КАБ: ${Math.round(nextTotalKm)} / ${flightKabMaxKm} км`
                    : `Радиус полёта: ${Math.round(nextTotalKm)} / ${flightKabMaxKm} км`
                  : `+Точка ${wps.length + 1} · Новый курс ${Math.round(nextTotalKm)} км${segLeg.isBypass ? ' · облёт' : ''}${plotTransitHint}`;
              ctx.font = '600 11px "JetBrains Mono", monospace';
              const tw = ctx.measureText(labelText).width;
              const lx = cur.x + 15;
              const ly = cur.y - 16;
              ctx.fillStyle = 'rgba(7, 13, 23, 0.92)';
              ctx.strokeStyle = routeValid ? '#38BDF8' : 'rgba(239, 68, 68, 0.7)';
              ctx.lineWidth = 1;
              ctx.beginPath();
              ctx.roundRect(lx, ly - 13, tw + 14, 20, 4);
              ctx.fill();
              ctx.stroke();
              ctx.fillStyle = routeValid ? '#E0F2FE' : '#FCA5A5';
              ctx.fillText(labelText, lx + 7, ly + 1);
            }
            ctx.restore();
          } else if (
            cursorRef.current.inside &&
            !rightDragRef.current.active &&
            !isManuallySteerableFlight(selFlt)
          ) {
            const lockedBuilding = hoveredBuildingIdRef.current
              ? buildingsRef.current.find(
                  (b) => b.id === hoveredBuildingIdRef.current && b.hp > 0,
                ) ?? null
              : null;
            const lockedPvo =
              !lockedBuilding && hoveredPvoIdRef.current
                ? airDefensesRef.current.find(
                    (p) =>
                      p.id === hoveredPvoIdRef.current &&
                      p.hp > 0 &&
                      !p.decoyPopped &&
                      !AIR_DEFENSE_BY_ID[p.airDefenseId].isRadar,
                  ) ?? null
                : null;
            const lockedFriendlyAf =
              !lockedBuilding &&
              !lockedPvo &&
              hoveredAirfieldIdRef.current &&
              (selFlt.carrierAircraftId || selFlt.isInterceptorPatrol || selFlt.munitionId === 'su57-kab')
                ? airfieldsRef.current.find(
                    (a) =>
                      a.id === hoveredAirfieldIdRef.current &&
                      Boolean(a.isAi) === Boolean(selFlt.isAiStrike) &&
                      (!selFlt.carrierAircraftId ||
                        RUSSIAN_AIRCRAFT_BY_ID[selFlt.carrierAircraftId].faction === a.faction),
                  ) ?? null
                : null;
            const lockedBPos = lockedBuilding ? getEntityVisibleCoords(lockedBuilding) : null;
            const lockedPvoPos = lockedPvo ? getPvoLiveCoords(lockedPvo) : null;
            const lockedAfPos = lockedFriendlyAf ? getEntityVisibleCoords(lockedFriendlyAf) : null;
            const targetLat = lockedBPos
              ? lockedBPos.lat
              : lockedPvoPos
                ? lockedPvoPos.lat
                : lockedAfPos
                  ? lockedAfPos.lat
                  : cursorRef.current.lat;
            const targetLng = lockedBPos
              ? lockedBPos.lng
              : lockedPvoPos
                ? lockedPvoPos.lng
                : lockedAfPos
                  ? lockedAfPos.lng
                  : cursorRef.current.lng;
            const endPt = lockedBPos
              ? projectPt(lockedBPos.lat, lockedBPos.lng)
              : lockedPvoPos
                ? projectPt(lockedPvoPos.lat, lockedPvoPos.lng)
                : lockedAfPos
                  ? projectPt(lockedAfPos.lat, lockedAfPos.lng)
                  : cursorRef.current;

            const redirLeg = resolveLegRoute(selFlt.lat, selFlt.lng, targetLat, targetLng);
            const isStrikeClickRedirPreview =
              !lockedFriendlyAf &&
              !selFlt.carrierAircraftId &&
              !selFlt.isInterceptorPatrol &&
              !selFlt.isReturnToBase &&
              !selFlt.isFerryFlight &&
              selFlt.munitionId !== 'su57-kab';
            const redirTargetCheck = isStrikeClickRedirPreview
              ? isFactionTargetAllowed(resolveFlightFaction(selFlt), targetLat, targetLng)
              : { allowed: true };
            const distKm = redirLeg.totalKm;
            const flightKabMaxKm =
              !selFlt.carrierAircraftId && !selFlt.isInterceptorPatrol ? spec.maxRangeKm : undefined;
            const overKab = Boolean(!lockedFriendlyAf && flightKabMaxKm && distKm > flightKabMaxKm);
            const canRedirect =
              redirLeg.allowed &&
              redirTargetCheck.allowed &&
              (lockedFriendlyAf ? true : distKm >= 5) &&
              !overKab;

            ctx.save();
            ctx.strokeStyle = canRedirect ? '#38BDF8' : '#EF4444';
            ctx.lineWidth = 1.8;
            ctx.setLineDash([6, 4]);
            ctx.beginPath();
            if (redirLeg.allowed && redirLeg.route.length >= 2) {
              ctx.moveTo(curFlightPt.x, curFlightPt.y);
              for (let pi = 1; pi < redirLeg.route.length; pi++) {
                const cp = projectPt(redirLeg.route[pi].lat, redirLeg.route[pi].lng);
                ctx.lineTo(cp.x, cp.y);
              }
            } else {
              ctx.moveTo(curFlightPt.x, curFlightPt.y);
              ctx.lineTo(endPt.x, endPt.y);
            }
            ctx.stroke();
            ctx.setLineDash([]);

            ctx.beginPath();
            ctx.arc(endPt.x, endPt.y, lockedBuilding || lockedPvo || lockedFriendlyAf ? 14 : 10, 0, Math.PI * 2);
            ctx.stroke();

            const rBypassTag = redirLeg.isBypass ? ' · облёт' : '';
            const labelText = !redirLeg.allowed
              ? 'Вне зоны UA / RU'
              : !redirTargetCheck.allowed
                ? resolveFlightFaction(selFlt) === 'RU'
                  ? 'Только по подконтрольной Украине'
                  : 'Только по РФ и оккуп. территориям'
                : overKab
                  ? spec.profile === 'kab'
                    ? `Лимит КАБ ${flightKabMaxKm} км`
                    : `Превышен радиус ${flightKabMaxKm} км`
                : lockedFriendlyAf
                  ? `Посадка → ${lockedFriendlyAf.name} (${Math.round(distKm)} км${rBypassTag})`
                  : lockedBuilding
                    ? `Сменить курс → ${BUILDING_BY_ID[lockedBuilding.buildingId].shortName} (${Math.round(distKm)} км${rBypassTag})`
                    : lockedPvo
                      ? `Сменить курс → ППО ${AIR_DEFENSE_BY_ID[lockedPvo.airDefenseId].shortName} (${Math.round(distKm)} км${rBypassTag})`
                      : selFlt.isInterceptorPatrol
                        ? `Перенаправить патруль (${Math.round(distKm)} км${rBypassTag})`
                        : `Новый курс: ${Math.round(distKm)} км${rBypassTag}`;
            ctx.font = '600 11px "JetBrains Mono", monospace';
            const tw = ctx.measureText(labelText).width;
            const lx = endPt.x + 16;
            const ly = endPt.y - 18;
            ctx.fillStyle = 'rgba(7, 13, 23, 0.92)';
            ctx.strokeStyle = canRedirect ? '#38BDF8' : 'rgba(239, 68, 68, 0.7)';
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.roundRect(lx, ly - 13, tw + 14, 20, 4);
            ctx.fill();
            ctx.stroke();
            ctx.fillStyle = canRedirect ? '#E0F2FE' : '#FCA5A5';
            ctx.fillText(labelText, lx + 7, ly + 1);
            ctx.restore();
          }
        }
      }

      // 4. Render active flight planned multi-waypoint paths & contrails
      const activeTotalTrails = flightsRef.current.length + interceptorsRef.current.length;
      const trailQuality = activeTotalTrails > 18 ? 0.42 : activeTotalTrails > 10 ? 0.68 : 1;

      for (const flt of flightsRef.current) {
        if (!isFlightVisible(flt)) continue;
        const spec = MUNITION_BY_ID[flt.munitionId];
        const isSelectedFlt = selectedFlightRef.current === flt.id;
        const hidePlannedRoutes =
          isReadOnlyAiTarget(flt, gameModeRef.current) ||
          (isSelectedFlt && isManuallySteerableFlight(flt));
        const curPt = projectPt(flt.lat, flt.lng);
        const finalGeo = flt.waypoints[flt.waypoints.length - 1];
        const endPt = projectPt(finalGeo.lat, finalGeo.lng);

        ctx.save();
        if (!hidePlannedRoutes) {
          ctx.strokeStyle = isSelectedFlt ? '#38BDF8CC' : `${spec.accentColor}55`;
          ctx.lineWidth = isSelectedFlt ? 2.1 : 1.25;
          ctx.setLineDash([4, 5]);
          ctx.beginPath();
          ctx.moveTo(curPt.x, curPt.y);
          for (let i = flt.segmentIndex + 1; i < flt.waypoints.length; i++) {
            const wp = projectPt(flt.waypoints[i].lat, flt.waypoints[i].lng);
            ctx.lineTo(wp.x, wp.y);
          }
          ctx.stroke();
          ctx.setLineDash([]);

          if (endPt.x >= -40 && endPt.x <= viewW + 40 && endPt.y >= -40 && endPt.y <= viewH + 40) {
            const pulse = 1 + Math.sin(timeSec * 6) * 0.12;
            ctx.strokeStyle = flt.isReturnToBase ? '#38BDF8' : '#EF4444';
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.arc(endPt.x, endPt.y, 7.5 * pulse, 0, Math.PI * 2);
            ctx.stroke();
            ctx.fillStyle = flt.isReturnToBase ? '#38BDF8' : '#EF4444';
            ctx.beginPath();
            ctx.arc(endPt.x, endPt.y, 2, 0, Math.PI * 2);
            ctx.fill();
          }

          if (!flt.kabReleaseDone && flt.carrierMissileWaypoints && flt.carrierMissileWaypoints.length >= 2) {
            ctx.strokeStyle = 'rgba(251, 113, 133, 0.55)';
            ctx.lineWidth = 1.25;
            ctx.setLineDash([4, 4]);
            ctx.beginPath();
            const m0 = projectPt(flt.carrierMissileWaypoints[0].lat, flt.carrierMissileWaypoints[0].lng);
            ctx.moveTo(m0.x, m0.y);
            for (let i = 1; i < flt.carrierMissileWaypoints.length; i++) {
              const mi = projectPt(flt.carrierMissileWaypoints[i].lat, flt.carrierMissileWaypoints[i].lng);
              ctx.lineTo(mi.x, mi.y);
            }
            ctx.stroke();
            ctx.setLineDash([]);
            const mLast = projectPt(
              flt.carrierMissileWaypoints[flt.carrierMissileWaypoints.length - 1].lat,
              flt.carrierMissileWaypoints[flt.carrierMissileWaypoints.length - 1].lng,
            );
            ctx.strokeStyle = '#FB7185';
            ctx.beginPath();
            ctx.arc(mLast.x, mLast.y, 6, 0, Math.PI * 2);
            ctx.stroke();
          } else if (flt.kabTargetPoint && !flt.kabReleaseDone) {
            const kPt = projectPt(flt.kabTargetPoint.lat, flt.kabTargetPoint.lng);
            ctx.strokeStyle = 'rgba(251, 113, 133, 0.55)';
            ctx.lineWidth = 1.25;
            ctx.setLineDash([4, 4]);
            ctx.beginPath();
            ctx.moveTo(endPt.x, endPt.y);
            ctx.lineTo(kPt.x, kPt.y);
            ctx.stroke();
            ctx.setLineDash([]);
            ctx.strokeStyle = '#FB7185';
            ctx.beginPath();
            ctx.arc(kPt.x, kPt.y, 6, 0, Math.PI * 2);
            ctx.stroke();
          }
        }

        if (flt.trail.length > 0) {
          SCRATCH_TRAIL_PTS.length = 0;
          if (spec.profile === 'ballistic' && !flt.carrierAircraftId && flt.waypoints.length >= 2) {
            const curProg =
              flt.totalDistanceKm > 0.01 ? Math.min(1, flt.coveredKm / flt.totalDistanceKm) : 0;
            const firstWp = flt.waypoints[0];
            projectPtInto(firstWp.lat, firstWp.lng, SCRATCH_PROJ_A);
            const routeSpanPx = Math.hypot(endPt.x - SCRATCH_PROJ_A.x, endPt.y - SCRATCH_PROJ_A.y);

            // Sample dense parabolic arc points directly along traversed route so smoke stays anchored in sky
            const maxSeg = Math.min(flt.segmentIndex, flt.waypoints.length - 2);
            let travKm = 0;
            for (let si = 0; si <= maxSeg; si++) {
              const a = flt.waypoints[si];
              const b = flt.waypoints[si + 1];
              if (!a || !b) break;
              const segLen = haversineDistanceKm(a.lat, a.lng, b.lat, b.lng);
              travKm += si < maxSeg ? segLen : segLen * Math.min(1, flt.segmentProgress);
            }

            if (travKm > 0.05) {
              const sampleSteps = 22;
              let walkSi = 0;
              let walkAccKm = 0;
              let curSegLen = haversineDistanceKm(
                flt.waypoints[0].lat,
                flt.waypoints[0].lng,
                flt.waypoints[1].lat,
                flt.waypoints[1].lng,
              );
              for (let s = 0; s < sampleSteps; s++) {
                const frac = s / sampleSteps;
                const targetKm = frac * travKm;
                while (walkSi < maxSeg && walkAccKm + curSegLen < targetKm) {
                  walkAccKm += curSegLen;
                  walkSi += 1;
                  const wa = flt.waypoints[walkSi];
                  const wb = flt.waypoints[walkSi + 1];
                  curSegLen = wa && wb ? haversineDistanceKm(wa.lat, wa.lng, wb.lat, wb.lng) : 0;
                }
                const wa = flt.waypoints[walkSi];
                const wb = flt.waypoints[walkSi + 1] ?? wa;
                const localF = curSegLen > 1e-5 ? Math.max(0, Math.min(1, (targetKm - walkAccKm) / curSegLen)) : 0;
                const sPt = interpolatePath(wa.lat, wa.lng, wb.lat, wb.lng, localF);
                projectPtInto(sPt.lat, sPt.lng, SCRATCH_PROJ_A);
                pushScratchTrailPt(
                  SCRATCH_PROJ_A.x,
                  SCRATCH_PROJ_A.y - computeBallisticClimbLiftPx(frac * curProg, routeSpanPx),
                );
              }
            }
            pushScratchTrailPt(
              curPt.x,
              curPt.y - computeBallisticClimbLiftPx(curProg, routeSpanPx),
            );
          } else {
            for (let ti = 0; ti < flt.trail.length; ti++) {
              projectPtInto(flt.trail[ti].lat, flt.trail[ti].lng, SCRATCH_PROJ_A);
              pushScratchTrailPt(SCRATCH_PROJ_A.x, SCRATCH_PROJ_A.y);
            }
            pushScratchTrailPt(curPt.x, curPt.y);
          }
          const smokeKind: MissileSmokeKind = flt.carrierAircraftId
            ? 'aircraft'
            : spec.profile === 'airstrike'
              ? 'aircraft'
              : spec.profile === 'kab'
                ? 'prop-drone'
                : spec.profile;
          drawMissileSmokeTrail(ctx, SCRATCH_TRAIL_PTS, {
            kind: smokeKind,
            seed: hashTrailSeed(flt.id),
            ageSec: flt.ageSec,
            scale: 1,
            quality: trailQuality,
            viewWidth: viewW,
            viewHeight: viewH,
          });
        }
        ctx.restore();
      }

      // 5. Render SAM interceptor trails, missiles & compact small-caliber MG bullets
      for (const sam of interceptorsRef.current) {
        const pt = projectPt(sam.lat, sam.lng);
        const isSmallBullet =
          sam.airDefenseId === 'mg-pickup' ||
          sam.airDefenseId === 'ru-mg-pickup' ||
          Boolean(sam.isHeliBullet);
        if (sam.trail.length > 0) {
          if (sam.isGun) {
            if (sam.trail.length > 1) {
              ctx.save();
              for (let i = 1; i < sam.trail.length; i++) {
                projectPtInto(sam.trail[i - 1].lat, sam.trail[i - 1].lng, SCRATCH_PROJ_A);
                projectPtInto(sam.trail[i].lat, sam.trail[i].lng, SCRATCH_PROJ_B);
                if (
                  Math.max(SCRATCH_PROJ_A.x, SCRATCH_PROJ_B.x) < -40 ||
                  Math.min(SCRATCH_PROJ_A.x, SCRATCH_PROJ_B.x) > viewW + 40 ||
                  Math.max(SCRATCH_PROJ_A.y, SCRATCH_PROJ_B.y) < -40 ||
                  Math.min(SCRATCH_PROJ_A.y, SCRATCH_PROJ_B.y) > viewH + 40
                ) {
                  continue;
                }
                const ratio = i / sam.trail.length;
                ctx.strokeStyle = isSmallBullet
                  ? `rgba(253, 224, 71, ${ratio * 0.62})`
                  : `rgba(254, 240, 138, ${ratio * 0.55})`;
                ctx.lineWidth = sam.isHeliBullet ? 1.45 : isSmallBullet ? 1.15 : 1.5;
                ctx.beginPath();
                ctx.moveTo(SCRATCH_PROJ_A.x, SCRATCH_PROJ_A.y);
                ctx.lineTo(SCRATCH_PROJ_B.x, SCRATCH_PROJ_B.y);
                ctx.stroke();
              }
              ctx.restore();
            }
          } else {
            SCRATCH_TRAIL_PTS.length = 0;
            for (let ti = 0; ti < sam.trail.length; ti++) {
              projectPtInto(sam.trail[ti].lat, sam.trail[ti].lng, SCRATCH_PROJ_A);
              pushScratchTrailPt(SCRATCH_PROJ_A.x, SCRATCH_PROJ_A.y);
            }
            pushScratchTrailPt(pt.x, pt.y);
            drawMissileSmokeTrail(ctx, SCRATCH_TRAIL_PTS, {
              kind: 'sam',
              seed: hashTrailSeed(sam.id),
              ageSec: sam.ageSec ?? 1,
              isFromAircraft: Boolean(sam.isFromAircraft),
              scale: 1,
              quality: trailQuality,
              viewWidth: viewW,
              viewHeight: viewH,
            });
          }
        }
        if (pt.x < -80 || pt.x > viewW + 80 || pt.y < -80 || pt.y > viewH + 80) continue;
        const headingRad = ((sam.visualHeadingDeg - 90) * Math.PI) / 180;
        drawSamInterceptor(
          ctx,
          pt.x,
          pt.y,
          headingRad,
          sam.isGun,
          sam.accentColor,
          isSmallBullet,
          sam.ageSec ?? 1,
          sam.munitionId,
          sam.airDefenseId,
        );
      }

      // 5.4. Render power transmission links (ЛЭП 750 кВ / 330 кВ / питание объектов)
      const gridState = powerGridStateRef.current;
      for (const link of gridState.links) {
        projectPtInto(link.fromLat, link.fromLng, SCRATCH_PROJ_A);
        projectPtInto(link.toLat, link.toLng, SCRATCH_PROJ_B);
        if (
          Math.max(SCRATCH_PROJ_A.x, SCRATCH_PROJ_B.x) < -100 ||
          Math.min(SCRATCH_PROJ_A.x, SCRATCH_PROJ_B.x) > viewW + 100 ||
          Math.max(SCRATCH_PROJ_A.y, SCRATCH_PROJ_B.y) < -100 ||
          Math.min(SCRATCH_PROJ_A.y, SCRATCH_PROJ_B.y) > viewH + 100
        ) {
          continue;
        }
        drawPowerTransmissionLink(
          ctx,
          SCRATCH_PROJ_A.x,
          SCRATCH_PROJ_A.y,
          SCRATCH_PROJ_B.x,
          SCRATCH_PROJ_B.y,
          link.kind,
          link.powerRatio,
          link.isBlackout,
          timeSec,
        );
      }

      // 5.5. Render placed buildings & infrastructure objects
      const groundZoomScale = computeGroundObjectZoomScale(zoomNow);
      const bScale = buildingScaleRef.current * groundZoomScale;
      for (const b of buildingsRef.current) {
        const bVis = getAiVisibility(b, b.lat, b.lng, nowRenderPerf);
        if (bVis.mode === 'hidden') continue;
        const pt = projectPt(bVis.lat, bVis.lng);
        if (pt.x < -140 || pt.x > viewW + 140 || pt.y < -140 || pt.y > viewH + 140) continue;
        const spec = BUILDING_BY_ID[b.buildingId];
        const isHov = hoveredBuildingIdRef.current === b.id;
        const isTargetLocked =
          isHov &&
          b.hp > 0 &&
          Boolean(
            (selectedRef.current ||
              selectedIdsRef.current.length > 0 ||
              selectedFlightRef.current ||
              (selectedAirfieldRef.current && airfieldLaunchPointRef.current)) &&
              !pendingRef.current &&
              !plottingRef.current,
          );

        const fireIntensityVal =
          bVis.mode === 'live'
            ? buildingFireIntensityRef.current.has(b.id)
              ? buildingFireIntensityRef.current.get(b.id)
              : extinguishedBuildingsRef.current.has(b.id)
                ? 0
                : undefined
            : undefined;

        const powerRatioVal = gridState.buildingPowerById[b.id];
        const powerStatusVal = gridState.buildingStatusById[b.id];

        if (b.hp > 0 && isHov) {
          const ringKm =
            b.buildingId === 'fire-station'
              ? FIRE_STATION_RANGE_KM
              : b.buildingId === 'dtek'
                ? DTEK_RANGE_KM
                : b.buildingId === 'substation'
                  ? SUBSTATION_SUPPLY_KM
                  : b.buildingId === 'hub-substation'
                    ? HUB_SUBSTATION_FEED_KM
                    : b.buildingId === 'power-plant'
                      ? POWER_PLANT_FEED_KM
                      : 0;
          if (ringKm > 0) {
            const rangePx = getFastPixelRadiusKm(bVis.lat, ringKm);
            const isFireRing = b.buildingId === 'fire-station';
            const isDtekRing = b.buildingId === 'dtek';
            ctx.save();
            ctx.strokeStyle = isFireRing
              ? 'rgba(239, 68, 68, 0.45)'
              : isDtekRing
                ? 'rgba(250, 204, 21, 0.5)'
                : 'rgba(56, 189, 248, 0.45)';
            ctx.fillStyle = isFireRing
              ? 'rgba(239, 68, 68, 0.05)'
              : isDtekRing
                ? 'rgba(250, 204, 21, 0.045)'
                : 'rgba(56, 189, 248, 0.04)';
            ctx.lineWidth = 1.4;
            ctx.setLineDash([6, 4]);
            ctx.beginPath();
            ctx.arc(pt.x, pt.y, rangePx, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
            ctx.restore();
          }
        }

        ctx.save();
        if (bVis.mode === 'ghost') {
          ctx.globalAlpha = 0.42;
        }
        drawBuilding(ctx, pt.x, pt.y, spec, {
          hp: b.hp,
          maxHp: b.maxHp,
          level: b.level ?? 1,
          scale: bScale,
          hovered: isHov,
          isTargetLocked,
          isAi: Boolean(b.isAi),
          seed: Math.abs(Math.sin(b.lat * 91.3 + b.lng * 47.7)) * 10,
          timeSec,
          fireIntensity: fireIntensityVal,
          powerRatio: powerRatioVal,
          powerStatus: powerStatusVal,
        });
        ctx.restore();

        if (bVis.mode === 'ghost') {
          ctx.save();
          ctx.font = '600 9.5px "JetBrains Mono", monospace';
          const remCeil =
            bVis.reconRemainingSec !== undefined ? Math.max(1, Math.ceil(bVis.reconRemainingSec)) : null;
          const gTag =
            remCeil !== null
              ? `Засвет · ${remCeil}с`
              : `${renderUiText.lastSeenPrefix}${formatContactTime(bVis.lastSeenAtSimMin)}`;
          const gtw = ctx.measureText(gTag).width;
          ctx.fillStyle = 'rgba(15, 23, 42, 0.86)';
          ctx.strokeStyle =
            remCeil !== null && remCeil <= 6 ? 'rgba(245, 158, 11, 0.65)' : 'rgba(148, 163, 184, 0.45)';
          ctx.lineWidth = 0.9;
          ctx.beginPath();
          ctx.roundRect(pt.x - gtw / 2 - 5, pt.y + 18, gtw + 10, 15, 3);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = remCeil !== null && remCeil <= 6 ? '#FCD34D' : '#94A3B8';
          ctx.fillText(gTag, pt.x - gtw / 2, pt.y + 28.5);
          ctx.restore();
        }

        if (isHov && !isTargetLocked) {
          ctx.save();
          ctx.font = '600 11px "Plus Jakarta Sans", sans-serif';
          const bLvl = b.level ?? 1;
          const rangeTag =
            b.buildingId === 'fire-station'
              ? ` · ${FIRE_STATION_RANGE_KM} км`
              : b.buildingId === 'dtek'
                ? ` · Ремонт ${DTEK_RANGE_KM} км`
                : b.buildingId === 'substation'
                  ? ` · Питание ${SUBSTATION_SUPPLY_KM} км`
                  : b.buildingId === 'hub-substation'
                    ? ` · Узел ${HUB_SUBSTATION_FEED_KM} км`
                    : b.buildingId === 'power-plant'
                      ? ` · Сеть ${POWER_PLANT_FEED_KM} км`
                      : '';
          const powerTag =
            b.hp > 0 && powerRatioVal !== undefined
              ? powerStatusVal === 'blackout'
                ? ' · ⚡ БЛЭКАУТ'
                : ` · ⚡${Math.round(powerRatioVal * 100)}%`
              : '';
          const isGridNode =
            b.buildingId === 'power-plant' ||
            b.buildingId === 'hub-substation' ||
            b.buildingId === 'substation';
          const repairEtaTag =
            isGridNode && b.hp < b.maxHp ? ` · 🔧 ${formatDtekEtaGameTime(b)}` : '';
          const intelTimerTag =
            bVis.mode === 'ghost' && bVis.reconRemainingSec !== undefined
              ? ` · Засвет ${Math.max(1, Math.ceil(bVis.reconRemainingSec))} с`
              : '';
          const tag = `${b.isAi ? 'Цель · ' : ''}${spec.name}${bLvl > 1 ? ` [L${bLvl}]` : ''} · ${Math.ceil(b.hp)}/${b.maxHp} HP${powerTag}${repairEtaTag}${rangeTag}${intelTimerTag}`;
          const tw = ctx.measureText(tag).width;
          const labelY = pt.y - 22 * bScale - 20;
          ctx.fillStyle = 'rgba(7, 13, 23, 0.9)';
          ctx.strokeStyle = b.isAi ? '#EF4444' : spec.accentColor;
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.roundRect(pt.x - tw / 2 - 7, labelY, tw + 14, 19, 4);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#F8FAFC';
          ctx.fillText(tag, pt.x - tw / 2, labelY + 13);
          ctx.restore();
        }
      }

      // 5.6. Render dispatched fire trucks & animated water spray jets extinguishing fires
      for (let ti = 0; ti < fireTrucksRef.current.length; ti++) {
        const truck = fireTrucksRef.current[ti];
        let pt = projectPt(truck.lat, truck.lng);
        const isSpraying = truck.state === 'spraying';
        const tgt = truck.targetBuildingId
          ? buildingsRef.current.find((b) => b.id === truck.targetBuildingId)
          : undefined;
        let tgtPt = tgt ? projectPt(tgt.lat, tgt.lng) : null;

        // Keep spraying truck visibly positioned right beside the burning building edge at any zoom
        if (isSpraying && tgtPt) {
          const dx = pt.x - tgtPt.x;
          const dy = pt.y - tgtPt.y;
          const distPx = Math.hypot(dx, dy);
          const minEdgePx = 24 * bScale;
          const maxEdgePx = Math.max(minEdgePx + 4, 31 * bScale);
          if (distPx < minEdgePx || distPx > maxEdgePx) {
            const clampedPx = Math.max(minEdgePx, Math.min(maxEdgePx, distPx));
            const dirAng = distPx > 0.5 ? Math.atan2(dy, dx) : truck.standoffAngleRad;
            pt = {
              x: tgtPt.x + Math.cos(dirAng) * clampedPx,
              y: tgtPt.y + Math.sin(dirAng) * clampedPx,
            };
          }
        }

        if (pt.x < -140 || pt.x > viewW + 140 || pt.y < -140 || pt.y > viewH + 140) continue;

        const headRad = tgtPt && isSpraying
          ? Math.atan2(tgtPt.y - pt.y, tgtPt.x - pt.x)
          : ((truck.headingDeg - 90) * Math.PI) / 180;
        const truckScale = Math.max(0.24, Math.min(1.25, bScale));
        const animTimeSec = simClockSecRef.current;

        drawFireTruck(ctx, pt.x, pt.y, headRad, {
          timeSec: animTimeSec,
          isSpraying,
          sirenPhase: ti * 1.7,
          scale: truckScale,
        });

        if (isSpraying && tgtPt) {
          const nozzleOffset = 6.5 * truckScale;
          const nozzleX = pt.x + Math.cos(headRad) * nozzleOffset;
          const nozzleY = pt.y + Math.sin(headRad) * nozzleOffset;
          drawWaterSprayStream(
            ctx,
            nozzleX,
            nozzleY,
            tgtPt.x,
            tgtPt.y - 3 * bScale,
            animTimeSec,
            ti * 2.9,
          );
        }
      }

      // 5.7. Render DTEK energy repair crews & welding/repair arcs on damaged grid nodes
      for (let di = 0; di < dtekTrucksRef.current.length; di++) {
        const truck = dtekTrucksRef.current[di];
        let pt = projectPt(truck.lat, truck.lng);
        const isRepairing = truck.state === 'repairing';
        const tgt = truck.targetBuildingId
          ? buildingsRef.current.find((b) => b.id === truck.targetBuildingId)
          : undefined;
        const tgtPt = tgt ? projectPt(tgt.lat, tgt.lng) : null;

        if (isRepairing && tgtPt) {
          const dx = pt.x - tgtPt.x;
          const dy = pt.y - tgtPt.y;
          const distPx = Math.hypot(dx, dy);
          const minEdgePx = 25 * bScale;
          const maxEdgePx = Math.max(minEdgePx + 4, 33 * bScale);
          if (distPx < minEdgePx || distPx > maxEdgePx) {
            const clampedPx = Math.max(minEdgePx, Math.min(maxEdgePx, distPx));
            const dirAng = distPx > 0.5 ? Math.atan2(dy, dx) : truck.standoffAngleRad;
            pt = {
              x: tgtPt.x + Math.cos(dirAng) * clampedPx,
              y: tgtPt.y + Math.sin(dirAng) * clampedPx,
            };
          }
        }

        if (pt.x < -140 || pt.x > viewW + 140 || pt.y < -140 || pt.y > viewH + 140) continue;

        const headRad =
          tgtPt && isRepairing
            ? Math.atan2(tgtPt.y - pt.y, tgtPt.x - pt.x)
            : ((truck.headingDeg - 90) * Math.PI) / 180;
        const truckScale = Math.max(0.24, Math.min(1.25, bScale));

        drawDtekRepairTruck(ctx, pt.x, pt.y, headRad, {
          timeSec,
          isRepairing,
          beaconPhase: di * 1.9,
          scale: truckScale,
        });

        if (isRepairing && tgtPt) {
          const boomOffset = 7.2 * truckScale;
          const boomX = pt.x + Math.cos(headRad) * boomOffset;
          const boomY = pt.y + Math.sin(headRad) * boomOffset;
          drawDtekRepairBeam(
            ctx,
            boomX,
            boomY,
            tgtPt.x,
            tgtPt.y - 4 * bScale,
            timeSec,
            di * 3.1,
          );
        }
      }

      // 6. Render placed strike launchers (including visible enemy AI field launchers/ships in AI mode)
      const nowEpochMs = Date.now();
      for (const l of launchersRef.current) {
        const lVis = getAiVisibility(l, l.lat, l.lng, nowRenderPerf);
        if (lVis.mode === 'hidden') continue;
        const pt = projectPt(lVis.lat, lVis.lng);
        if (pt.x < -120 || pt.x > viewW + 120 || pt.y < -120 || pt.y > viewH + 120) continue;
        const spec = MUNITION_BY_ID[l.munitionId];
        const selIdx = !l.isAi ? selectedIdsRef.current.indexOf(l.id) : -1;
        const isSel = selectedRef.current === l.id || selIdx !== -1;
        const isHov = hoveredLauncherIdRef.current === l.id;

        const telState = ballisticTelStateRef.current.get(l.id);
        let aimRad = ((l.headingDeg - 90) * Math.PI) / 180;
        if (isSel && cursorRef.current.inside && !pendingRef.current && l.ammo > 0 && !telState && !l.isNavalShip) {
          aimRad = Math.atan2(cursorRef.current.y - pt.y, cursorRef.current.x - pt.x);
        }

        const sinceLaunch = (nowEpochMs - l.lastLaunchAt) / 1000;
        const reloadProgress = Math.min(1, sinceLaunch / 0.5);

        ctx.save();
        if (lVis.mode === 'ghost') {
          ctx.globalAlpha = 0.42;
        } else if (lVis.mode === 'flash') {
          ctx.globalAlpha = 0.72;
        }
        drawLauncher(ctx, pt.x, pt.y, spec, {
          selected: isSel,
          hovered: isHov,
          aimAngleRad: aimRad,
          erectProgress: telState?.erectProgress ?? 0,
          reloadingProgress: reloadProgress,
          ammo: l.ammo,
          maxAmmo: l.maxAmmo,
          isNavalShip: l.isNavalShip,
          isAi: Boolean(l.isAi),
          scale: bScale,
          timeSec,
        });
        ctx.restore();

        if (lVis.mode === 'flash') {
          const pulse = 0.5 + 0.5 * Math.sin(timeSec * 14);
          ctx.save();
          ctx.strokeStyle = `rgba(249, 115, 22, ${(0.55 + pulse * 0.4).toFixed(2)})`;
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, 17 + pulse * 8, 0, Math.PI * 2);
          ctx.stroke();
          ctx.font = '700 10px "JetBrains Mono", monospace';
          const fTag = renderUiText.firingFlashTag;
          const ftw = ctx.measureText(fTag).width;
          ctx.fillStyle = 'rgba(127, 29, 29, 0.9)';
          ctx.strokeStyle = 'rgba(251, 146, 60, 0.85)';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.roundRect(pt.x - ftw / 2 - 6, pt.y - 42, ftw + 12, 16, 3);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#FED7AA';
          ctx.fillText(fTag, pt.x - ftw / 2, pt.y - 30.5);
          ctx.restore();
        } else if (lVis.mode === 'ghost') {
          ctx.save();
          ctx.font = '600 9.5px "JetBrains Mono", monospace';
          const remCeil =
            lVis.reconRemainingSec !== undefined ? Math.max(1, Math.ceil(lVis.reconRemainingSec)) : null;
          const gTag =
            remCeil !== null
              ? `Засвет · ${remCeil}с`
              : `${renderUiText.lastSeenPrefix}${formatContactTime(lVis.lastSeenAtSimMin)}`;
          const gtw = ctx.measureText(gTag).width;
          ctx.fillStyle = 'rgba(15, 23, 42, 0.86)';
          ctx.strokeStyle =
            remCeil !== null && remCeil <= 6 ? 'rgba(245, 158, 11, 0.65)' : 'rgba(148, 163, 184, 0.45)';
          ctx.lineWidth = 0.9;
          ctx.beginPath();
          ctx.roundRect(pt.x - gtw / 2 - 5, pt.y + 18, gtw + 10, 15, 3);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = remCeil !== null && remCeil <= 6 ? '#FCD34D' : '#94A3B8';
          ctx.fillText(gTag, pt.x - gtw / 2, pt.y + 28.5);
          ctx.restore();
        }

        if (isSel || isHov) {
          ctx.save();
          ctx.font = '600 11px "Manrope", sans-serif';
          const multiPrefix =
            selectedIdsRef.current.length > 1 && selIdx !== -1 ? `#${selIdx + 1} ` : '';
          const intelTimerTag =
            lVis.mode === 'ghost' && lVis.reconRemainingSec !== undefined
              ? ` · Засвет ${Math.max(1, Math.ceil(lVis.reconRemainingSec))} с`
              : '';
          const tag = l.isNavalShip
            ? `${multiPrefix}Корабль ВМФ · Калибр${intelTimerTag}`
            : `${multiPrefix}ПУ · ${spec.shortName}${intelTimerTag}`;
          const tw = ctx.measureText(tag).width;
          ctx.fillStyle = 'rgba(15, 21, 30, 0.92)';
          ctx.strokeStyle = isSel
            ? '#38BDF8'
            : l.isAi
              ? 'rgba(239, 68, 68, 0.65)'
              : 'rgba(148, 163, 184, 0.4)';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.roundRect(pt.x - tw / 2 - 7, pt.y - 42, tw + 14, 19, 3);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#F8FAFC';
          ctx.fillText(tag, pt.x - tw / 2, pt.y - 29);
          ctx.restore();
        }
      }

      // 6.2. Render ballistic & naval UKSK VLS vertical launch plumes above ship hull / TEL chassis
      for (const pl of pvoLaunchFlashesRef.current) {
        if (!pl.isBallistic && !pl.isNavalVls) continue;
        const pt = projectPt(pl.lat, pl.lng);
        if (pt.x < -140 || pt.x > viewW + 140 || pt.y < -140 || pt.y > viewH + 140) continue;
        const headRad = ((pl.angleDeg - 90) * Math.PI) / 180;
        drawPvoLaunchPlume(
          ctx,
          pt.x,
          pt.y,
          headRad,
          pl.age,
          pl.duration,
          pl.isGun,
          pl.isSmallBullet,
          pl.accentColor,
          pl.airDefenseId,
          Boolean(pl.isBallistic),
          Boolean(pl.isNavalVls),
          bScale,
        );
      }

      // 6.5. Render placed airfields (subject to Fog of War for AI bases in AI mode)
      for (const af of airfieldsRef.current) {
        const afVis = getAiVisibility(af, af.lat, af.lng, nowRenderPerf);
        if (afVis.mode === 'hidden') continue;
        const pt = projectPt(afVis.lat, afVis.lng);
        if (pt.x < -160 || pt.x > viewW + 160 || pt.y < -160 || pt.y > viewH + 160) continue;
        const aircraftSpec = RUSSIAN_AIRCRAFT_BY_ID[af.selectedAircraftId];
        const missileSpec = MUNITION_BY_ID[aircraftSpec.missileId];
        const isAiBase = gameModeRef.current === 'ai' && Boolean(af.isAi);
        const isSel = !isAiBase && selectedAirfieldRef.current === af.id;
        const isHov = hoveredAirfieldIdRef.current === af.id;
        const salvo = Math.max(1, Math.min(aircraftSpec.missileCount, af.salvoCount || aircraftSpec.missileCount));

        ctx.save();
        if (afVis.mode === 'ghost') {
          ctx.globalAlpha = 0.42;
        }
        drawAirfield(ctx, pt.x, pt.y, {
          name: af.name,
          aircraftId: af.selectedAircraftId,
          aircraftShortName: aircraftSpec.shortName,
          missileShortName: missileSpec.shortName,
          salvoCount: salvo,
          accentColor: aircraftSpec.accentColor,
          faction: af.faction,
          selected: isSel,
          hovered: isHov,
          hideArmament: true,
          isInterceptor: aircraftSpec.roleType === 'interceptor',
          canInterceptMissiles: Boolean(aircraftSpec.canInterceptMissiles),
          zoom: zoomNow,
          scale: buildingScaleRef.current,
          timeSec,
        });
        ctx.restore();

        if (afVis.mode === 'ghost') {
          ctx.save();
          ctx.font = '600 9.5px "JetBrains Mono", monospace';
          const remCeil =
            afVis.reconRemainingSec !== undefined ? Math.max(1, Math.ceil(afVis.reconRemainingSec)) : null;
          const gTag =
            remCeil !== null
              ? `Засвет · ${remCeil}с`
              : `${renderUiText.lastSeenPrefix}${formatContactTime(afVis.lastSeenAtSimMin)}`;
          const gtw = ctx.measureText(gTag).width;
          ctx.fillStyle = 'rgba(15, 23, 42, 0.86)';
          ctx.strokeStyle =
            remCeil !== null && remCeil <= 6 ? 'rgba(245, 158, 11, 0.65)' : 'rgba(148, 163, 184, 0.45)';
          ctx.lineWidth = 0.9;
          ctx.beginPath();
          ctx.roundRect(pt.x - gtw / 2 - 5, pt.y + 20, gtw + 10, 15, 3);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = remCeil !== null && remCeil <= 6 ? '#FCD34D' : '#94A3B8';
          ctx.fillText(gTag, pt.x - gtw / 2, pt.y + 30.5);
          ctx.restore();
        }

        if (isSel || isHov) {
          ctx.save();
          ctx.font = '600 11px "Plus Jakarta Sans", sans-serif';
          const intelTimerTag =
            afVis.mode === 'ghost' && afVis.reconRemainingSec !== undefined
              ? ` · Засвет ${Math.max(1, Math.ceil(afVis.reconRemainingSec))} с`
              : '';
          const tag =
            af.faction === 'UA'
              ? `Аэродром ВСУ · ${af.name}`
              : `Аэродром · ${af.name}${intelTimerTag}`;
          const tw = ctx.measureText(tag).width;
          ctx.fillStyle = 'rgba(7, 13, 23, 0.9)';
          ctx.strokeStyle = isSel
            ? aircraftSpec.accentColor
            : af.faction === 'UA'
              ? 'rgba(56, 189, 248, 0.55)'
              : 'rgba(249, 115, 22, 0.55)';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.roundRect(pt.x - tw / 2 - 7, pt.y - 44, tw + 14, 19, 4);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#F8FAFC';
          ctx.fillText(tag, pt.x - tw / 2, pt.y - 31);
          ctx.restore();
        }
      }

      // 7. Render flying Shaheds, missiles & carrier aircraft with smooth subpixel Mercator heading
      for (const flt of flightsRef.current) {
        if (!isFlightVisible(flt)) continue;
        const detectedByRadar = isFlightDetected(flt);
        const altMode = getFlightAltitudeMode(flt);
        const spec = MUNITION_BY_ID[flt.munitionId];
        const pt = projectPt(flt.lat, flt.lng);
        const headingRad = ((flt.visualHeadingDeg - 90) * Math.PI) / 180;
        const totalProg = Math.min(1, flt.coveredKm / Math.max(1, flt.totalDistanceKm));
        const remKm = Math.max(0, Math.round(flt.totalDistanceKm - flt.coveredKm));
        const isSelFlt = selectedFlightRef.current === flt.id;
        const isHovFlt = hoveredFlightIdRef.current === flt.id;
        const isFollowFlt = followCamFlightIdRef.current === flt.id;

        if (flt.carrierAircraftId) {
          const aircraftSpec = RUSSIAN_AIRCRAFT_BY_ID[flt.carrierAircraftId];
          if (flt.isInterceptorPatrol && flt.patrolCenter && !flt.isReturnToBase) {
            const pPt = projectPt(flt.patrolCenter.lat, flt.patrolCenter.lng);
            const pRadPx = getFastPixelRadiusKm(
              flt.patrolCenter.lat,
              flt.patrolRadiusKm ?? 150,
            );
            if (
              pPt.x >= -pRadPx - 40 &&
              pPt.x <= viewW + pRadPx + 40 &&
              pPt.y >= -pRadPx - 40 &&
              pPt.y <= viewH + pRadPx + 40
            ) {
              ctx.save();
              ctx.strokeStyle = `${aircraftSpec.accentColor}45`;
              ctx.lineWidth = 1.1;
              ctx.setLineDash([5, 5]);
              ctx.beginPath();
              ctx.arc(pPt.x, pPt.y, pRadPx, 0, Math.PI * 2);
              ctx.stroke();
              ctx.setLineDash([]);
              ctx.restore();
            }
          }
          if (flt.isInterceptorPatrol && flt.lockOnTargetId && (flt.lockOnSec ?? 0) > 0.08) {
            const lockedTgt = flightsRef.current.find((t) => t.id === flt.lockOnTargetId);
            if (lockedTgt) {
              const lPt = projectPt(lockedTgt.lat, lockedTgt.lng);
              ctx.save();
              ctx.strokeStyle = `${aircraftSpec.accentColor}B0`;
              ctx.lineWidth = 1.2;
              ctx.setLineDash([4, 4]);
              ctx.beginPath();
              ctx.moveTo(pt.x, pt.y);
              ctx.lineTo(lPt.x, lPt.y);
              ctx.stroke();
              ctx.setLineDash([]);
              ctx.beginPath();
              ctx.arc(lPt.x, lPt.y, 9, 0, Math.PI * 2);
              ctx.stroke();
              ctx.restore();
            }
          }
          if (pt.x < -120 || pt.x > viewW + 120 || pt.y < -120 || pt.y > viewH + 120) continue;
          if (
            (isSelFlt || isHovFlt) &&
            !isFollowFlt &&
            !(
              isSelFlt &&
              (isManuallySteerableFlight(flt) || isReadOnlyAiTarget(flt, gameModeRef.current))
            )
          ) {
            ctx.save();
            ctx.strokeStyle = isSelFlt ? '#38BDF8' : 'rgba(56, 189, 248, 0.65)';
            ctx.lineWidth = isSelFlt ? 2 : 1.3;
            ctx.beginPath();
            ctx.arc(pt.x, pt.y, isSelFlt ? 18 : 15, 0, Math.PI * 2);
            ctx.stroke();
            ctx.restore();
          }
          let altitudeFactor = 1;
          const landingLastSegIdx = flt.waypoints.length - 2;
          if (
            flt.hasRunwayLanding &&
            (flt.isReturnToBase || flt.isFerryFlight) &&
            flt.waypoints.length >= 2 &&
            flt.segmentIndex >= landingLastSegIdx - 1
          ) {
            if (flt.segmentIndex === landingLastSegIdx) {
              altitudeFactor = Math.max(0, 0.15 * (1 - Math.min(1, flt.segmentProgress / 0.15)));
            } else {
              altitudeFactor = Math.max(
                0.15,
                Math.min(1, 1 - Math.max(0, flt.segmentProgress - 0.45) * 1.55),
              );
            }
          } else if (flt.hasRunwayTakeoff && !flt.isReturnToBase) {
            if (!flt.takeoffCompleted && flt.segmentIndex === 0) {
              altitudeFactor = Math.max(
                0,
                Math.min(0.32, ((flt.segmentProgress - 0.56) / 0.44) * 0.32),
              );
            } else {
              const climbDur = aircraftSpec.isHelicopter ? 7.5 : 11.5;
              const climbFrac = Math.max(0, Math.min(1, (flt.postTakeoffSec ?? 0) / climbDur));
              altitudeFactor = Math.max(0.32, Math.min(1, 0.32 + climbFrac * 0.68));
            }
          }
          drawFlyingCarrierAircraft(
            ctx,
            pt.x,
            pt.y,
            headingRad,
            aircraftSpec,
            totalProg,
            !flt.isReturnToBase,
            timeSec,
            altitudeFactor,
            zoomNow,
            buildingScaleRef.current,
          );
          ctx.save();
          ctx.font = '600 10px "JetBrains Mono", monospace';
          const tag = flt.isFerryFlight
            ? `${aircraftSpec.shortName} (перелёт) · ${remKm} км`
            : flt.isReturnToBase
              ? `${aircraftSpec.shortName} (возврат) · ${remKm} км`
              : flt.isInterceptorPatrol
                ? `${aircraftSpec.shortName} · ${flt.interceptorAmmo ?? 0}/${flt.interceptorMaxAmmo ?? 6} · ${Math.max(0, Math.ceil(flt.patrolRemainingSec ?? 0))}с`
                : `${aircraftSpec.shortName} (${flt.carrierMissileCount ?? aircraftSpec.missileCount}× ${spec.shortName}) · ${remKm} км`;
          const tw = ctx.measureText(tag).width;
          ctx.fillStyle = 'rgba(7, 13, 23, 0.85)';
          ctx.beginPath();
          ctx.roundRect(pt.x - tw / 2 - 5, pt.y - 31, tw + 10, 16, 3);
          ctx.fill();
          ctx.fillStyle = flt.isReturnToBase || flt.isFerryFlight ? '#7DD3FC' : aircraftSpec.accentColor;
          ctx.fillText(tag, pt.x - tw / 2, pt.y - 20);
          ctx.restore();
        } else {
          if (pt.x < -90 || pt.x > viewW + 90 || pt.y < -90 || pt.y > viewH + 90) continue;
          if (
            (isSelFlt || isHovFlt) &&
            !isFollowFlt &&
            !(
              isSelFlt &&
              (isManuallySteerableFlight(flt) || isReadOnlyAiTarget(flt, gameModeRef.current))
            )
          ) {
            ctx.save();
            ctx.strokeStyle = isSelFlt ? '#38BDF8' : 'rgba(56, 189, 248, 0.65)';
            ctx.lineWidth = isSelFlt ? 2 : 1.3;
            ctx.beginPath();
            ctx.arc(pt.x, pt.y, isSelFlt ? 18 : 15, 0, Math.PI * 2);
            ctx.stroke();
            ctx.restore();
          }
          if (spec.isRecon) {
            const scanPx = getFastPixelRadiusKm(flt.lat, spec.reconRadiusKm ?? 65);
            if (
              pt.x + scanPx >= -40 &&
              pt.x - scanPx <= viewW + 40 &&
              pt.y + scanPx >= -40 &&
              pt.y - scanPx <= viewH + 40
            ) {
              const isAiScan = Boolean(flt.isAiStrike);
              ctx.save();
              ctx.fillStyle = isAiScan ? 'rgba(251, 146, 60, 0.08)' : 'rgba(34, 211, 238, 0.08)';
              ctx.strokeStyle = isAiScan ? 'rgba(251, 146, 60, 0.58)' : 'rgba(34, 211, 238, 0.55)';
              ctx.lineWidth = 1.4;
              ctx.setLineDash([6, 4]);
              ctx.beginPath();
              ctx.arc(pt.x, pt.y, scanPx, 0, Math.PI * 2);
              ctx.fill();
              ctx.stroke();
              ctx.setLineDash([]);
              const sweepAng = (timeSec * 2.4) % (Math.PI * 2);
              const sweepGrad = ctx.createRadialGradient(pt.x, pt.y, 4, pt.x, pt.y, scanPx);
              sweepGrad.addColorStop(0, isAiScan ? 'rgba(251, 146, 60, 0.24)' : 'rgba(34, 211, 238, 0.24)');
              sweepGrad.addColorStop(1, isAiScan ? 'rgba(251, 146, 60, 0.02)' : 'rgba(34, 211, 238, 0.02)');
              ctx.fillStyle = sweepGrad;
              ctx.beginPath();
              ctx.moveTo(pt.x, pt.y);
              ctx.arc(pt.x, pt.y, scanPx, sweepAng, sweepAng + 0.65);
              ctx.closePath();
              ctx.fill();
              ctx.restore();
            }
          }
          if (spec.isRadarDecoy && (detectedByRadar || isFlightVisible(flt))) {
            ctx.save();
            for (let ri = 0; ri < 2; ri += 1) {
              const phase = (timeSec * 1.45 + ri * 0.5) % 1;
              const ringR = 10 + phase * 28;
              ctx.strokeStyle = `rgba(250, 204, 21, ${((1 - phase) * 0.72).toFixed(2)})`;
              ctx.lineWidth = 1.45 - phase * 0.5;
              ctx.setLineDash([3, 3]);
              ctx.beginPath();
              ctx.arc(pt.x, pt.y, ringR, 0, Math.PI * 2);
              ctx.stroke();
            }
            ctx.setLineDash([]);
            if (detectedByRadar) {
              ctx.font = '700 9px "JetBrains Mono", monospace';
              const tag = 'РЛС-ПРИМАНКА';
              const tw = ctx.measureText(tag).width;
              ctx.fillStyle = 'rgba(15, 23, 42, 0.86)';
              ctx.beginPath();
              ctx.roundRect(pt.x - tw / 2 - 4, pt.y - 29, tw + 8, 13, 3);
              ctx.fill();
              ctx.fillStyle = '#FDE047';
              ctx.fillText(tag, pt.x - tw / 2, pt.y - 19.5);
            }
            ctx.restore();
          }
          let ballisticRouteSpanPx = 220;
          if (spec.profile === 'ballistic' && flt.waypoints.length >= 2) {
            const startPt = projectPt(flt.waypoints[0].lat, flt.waypoints[0].lng);
            const finGeo = flt.waypoints[flt.waypoints.length - 1];
            const finPt = projectPt(finGeo.lat, finGeo.lng);
            ballisticRouteSpanPx = Math.hypot(finPt.x - startPt.x, finPt.y - startPt.y);
          }
          drawFlyingMunition(
            ctx,
            pt.x,
            pt.y,
            headingRad,
            spec,
            totalProg,
            timeSec,
            altMode !== 'normal',
            altMode === 'low' && detectedByRadar,
            altMode,
            ballisticRouteSpanPx,
          );
          if (flt.uavPhysics && flt.uavPhysics.isStalled && (!flt.isAiStrike || gameModeRef.current === 'sandbox')) {
            const stallPulse = 0.55 + 0.45 * Math.sin(timeSec * 16);
            ctx.save();
            ctx.strokeStyle = `rgba(239, 68, 68, ${stallPulse.toFixed(2)})`;
            ctx.lineWidth = 1.8;
            ctx.beginPath();
            ctx.arc(pt.x, pt.y, 15, 0, Math.PI * 2);
            ctx.stroke();
            ctx.font = '800 9px "JetBrains Mono", monospace';
            const altRound = Math.round(flt.uavPhysics.altitudeM);
            const stTag =
              langPropRef.current === 'en'
                ? `STALL ${altRound}m`
                : langPropRef.current === 'uk'
                  ? `ЗВАЛЮВАННЯ ${altRound}м`
                  : `СВАЛИВАНИЕ ${altRound}м`;
            const stw = ctx.measureText(stTag).width;
            ctx.fillStyle = 'rgba(127, 29, 29, 0.9)';
            ctx.beginPath();
            ctx.roundRect(pt.x - stw / 2 - 4, pt.y - 30, stw + 8, 13, 3);
            ctx.fill();
            ctx.fillStyle = '#FECACA';
            ctx.fillText(stTag, pt.x - stw / 2, pt.y - 20.5);
            ctx.restore();
          }
        }
      }

      // 7.5. Render Decoy / Foam deflation puffs

      for (const dp of decoyPopsRef.current) {
        const dPt = projectPt(dp.lat, dp.lng);
        if (dPt.x < -90 || dPt.x > viewW + 90 || dPt.y < -90 || dPt.y > viewH + 90) continue;
        const p = Math.min(1, dp.age / dp.duration);
        const alpha = Math.max(0, 1 - p);
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.strokeStyle = dp.isFoam
          ? 'rgba(241, 245, 249, 0.85)'
          : dp.isRadarDecoy
            ? 'rgba(250, 204, 21, 0.78)'
            : 'rgba(148, 163, 184, 0.75)';
        ctx.fillStyle = dp.isFoam
          ? 'rgba(248, 250, 252, 0.22)'
          : dp.isRadarDecoy
            ? 'rgba(250, 204, 21, 0.14)'
            : 'rgba(148, 163, 184, 0.16)';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(dPt.x, dPt.y, 10 + p * 26, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        if (dp.isFoam) {
          ctx.fillStyle = '#F8FAFC';
          for (let fi = 0; fi < 6; fi += 1) {
            const ang = (fi / 6) * Math.PI * 2 + 0.4;
            const dist = 6 + p * 18;
            ctx.fillRect(dPt.x + Math.cos(ang) * dist - 2, dPt.y + Math.sin(ang) * dist - 1.5, 4, 3);
          }
        } else {
          ctx.fillStyle = dp.isRadarDecoy ? '#FDE68A' : '#CBD5E1';
          ctx.beginPath();
          ctx.ellipse(dPt.x, dPt.y + 3, 11, 4.5, 0, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.font = '700 10px "JetBrains Mono", monospace';
        const dTag = dp.isFoam
          ? 'Пенопласт (без БЧ)'
          : dp.isRadarDecoy
            ? 'Приманка (без БЧ)'
            : 'Макет ПВО';
        const dtw = ctx.measureText(dTag).width;
        ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
        ctx.beginPath();
        ctx.roundRect(dPt.x - dtw / 2 - 5, dPt.y - 24 - p * 12, dtw + 10, 15, 3);
        ctx.fill();
        ctx.fillStyle = dp.isRadarDecoy ? '#FDE047' : '#E2E8F0';
        ctx.fillText(dTag, dPt.x - dtw / 2, dPt.y - 13.5 - p * 12);
        ctx.restore();
      }

      // 8. Placement ghost preview following cursor
      if (pendingRef.current && cursorRef.current.inside && !rightDragRef.current.active) {
        const territory = getTerritoryAt(cursorRef.current.lat, cursorRef.current.lng);
        let valid = territory !== null;
        let tip = '';

        const previewGroundScale =
          buildingScaleRef.current * computeGroundObjectZoomScale(zoomNow);
        if (pendingRef.current.kind === 'strike') {
          const spec = MUNITION_BY_ID[pendingRef.current.id];
          const placeCheck = isFactionPlacementAllowed(
            spec.faction,
            cursorRef.current.lat,
            cursorRef.current.lng,
          );
          valid = placeCheck.allowed;
          drawLauncher(ctx, cursorRef.current.x, cursorRef.current.y, spec, {
            isPreview: true,
            previewValid: valid,
            scale: previewGroundScale,
            timeSec,
          });
          const perCostLabel =
            gameModeRef.current === 'ai' && spec.perLaunchCost && spec.cost
              ? ` · $${spec.cost}/пуск`
              : '';
          tip = !valid
            ? spec.faction === 'UA'
              ? 'Только подконтрольная Украина'
              : 'Только РФ и оккуп. территории'
            : `Установить ПУ (${spec.faction === 'UA' ? 'Украина' : territory === 'RU' ? 'Россия' : 'Оккуп. территория'}) · ${spec.maxAmmo} пусков${perCostLabel}`;
        } else if (pendingRef.current.kind === 'ship') {
          valid = isBlackOrAzovSeaPoint(cursorRef.current.lat, cursorRef.current.lng);
          drawLauncher(ctx, cursorRef.current.x, cursorRef.current.y, MUNITION_BY_ID.kalibr, {
            isPreview: true,
            previewValid: valid,
            isNavalShip: true,
            scale: previewGroundScale,
            timeSec,
          });
          tip = valid
            ? 'Поставить корабль ВМФ РФ (Чёрное / Азовское море) · 8 КР «Калибр»'
            : 'Только Чёрное или Азовское море (вне берега и других стран)';
        } else if (pendingRef.current.kind === 'airfield') {
          const placeCheck = isFactionPlacementAllowed(
            'RU',
            cursorRef.current.lat,
            cursorRef.current.lng,
          );
          valid = placeCheck.allowed;
          drawAirfield(ctx, cursorRef.current.x, cursorRef.current.y, {
            name: 'База ВКС',
            aircraftId: 'mig31k',
            aircraftShortName: 'МиГ-31К',
            missileShortName: 'Кинжал',
            salvoCount: 1,
            accentColor: '#F97316',
            faction: 'RU',
            isPreview: true,
            previewValid: valid,
            zoom: map.getZoom(),
            scale: buildingScaleRef.current,
            timeSec,
          });
          tip = valid
            ? `Поставить аэродром ВКС РФ (${territory === 'RU' ? 'Россия' : 'Оккуп. территория'})`
            : 'Только РФ и оккуп. территории';
        } else if (pendingRef.current.kind === 'airfield-ua') {
          const placeCheck = isFactionPlacementAllowed(
            'UA',
            cursorRef.current.lat,
            cursorRef.current.lng,
          );
          valid = placeCheck.allowed;
          drawAirfield(ctx, cursorRef.current.x, cursorRef.current.y, {
            name: 'Аэр. ВСУ',
            aircraftId: 'f16am',
            aircraftShortName: 'F-16AM',
            missileShortName: 'Storm Shadow',
            salvoCount: 2,
            accentColor: '#38BDF8',
            faction: 'UA',
            isPreview: true,
            previewValid: valid,
            zoom: map.getZoom(),
            scale: buildingScaleRef.current,
            timeSec,
          });
          tip = valid
            ? 'Поставить аэродром ВСУ (подконтрольная Украина)'
            : 'Только подконтрольная территория Украины';
        } else if (pendingRef.current.kind === 'pvo') {
          const spec = AIR_DEFENSE_BY_ID[pendingRef.current.id];
          const pvoCheck = isFactionPlacementAllowed(
            spec.faction ?? 'UA',
            cursorRef.current.lat,
            cursorRef.current.lng,
          );
          if (gameModeRef.current === 'ai') {
            valid = pvoCheck.allowed && spec.faction !== 'RU';
          } else {
            valid = pvoCheck.allowed;
          }
          const rangePx = getFastPixelRadiusKm(
            cursorRef.current.lat,
            spec.rangeKm,
          );
          drawAirDefenseUnit(ctx, cursorRef.current.x, cursorRef.current.y, rangePx, spec, {
            isPreview: true,
            previewValid: valid,
            scale: previewGroundScale,
            timeSec,
          });
          const pvoRegionLabel =
            spec.faction === 'RU'
              ? territory === 'RU'
                ? 'Россия'
                : 'Оккуп. территория'
              : 'Украина';
          tip = !valid
            ? spec.faction === 'RU'
              ? 'Только РФ и оккуп. территории'
              : 'Только подконтрольная Украина'
            : spec.isRadar
              ? `Установить ${spec.shortName} (${pvoRegionLabel}) · Обзор ${spec.rangeKm} км (+45% для ППО)`
              : `Установить ППО ${spec.shortName} (${pvoRegionLabel}) · ${spec.rangeKm} км`;
        } else {
          const spec = BUILDING_BY_ID[pendingRef.current.id];
          if (gameModeRef.current === 'ai') {
            valid = isFactionPlacementAllowed(
              'UA',
              cursorRef.current.lat,
              cursorRef.current.lng,
            ).allowed;
          }
          const previewRadiusKm =
            spec.id === 'fire-station'
              ? FIRE_STATION_RANGE_KM
              : spec.id === 'dtek'
                ? DTEK_RANGE_KM
                : spec.id === 'substation'
                  ? SUBSTATION_SUPPLY_KM
                  : spec.id === 'hub-substation'
                    ? HUB_SUBSTATION_FEED_KM
                    : spec.id === 'power-plant'
                      ? POWER_PLANT_FEED_KM
                      : 0;
          if (previewRadiusKm > 0) {
            const rangePx = getFastPixelRadiusKm(
              cursorRef.current.lat,
              previewRadiusKm,
            );
            const isFire = spec.id === 'fire-station';
            const isDtek = spec.id === 'dtek';
            ctx.save();
            ctx.strokeStyle = valid
              ? isFire
                ? 'rgba(239, 68, 68, 0.65)'
                : isDtek
                  ? 'rgba(250, 204, 21, 0.7)'
                  : 'rgba(56, 189, 248, 0.65)'
              : 'rgba(239, 68, 68, 0.35)';
            ctx.fillStyle = valid
              ? isFire
                ? 'rgba(239, 68, 68, 0.06)'
                : isDtek
                  ? 'rgba(250, 204, 21, 0.055)'
                  : 'rgba(56, 189, 248, 0.05)'
              : 'rgba(239, 68, 68, 0.03)';
            ctx.lineWidth = 1.5;
            ctx.setLineDash([6, 4]);
            ctx.beginPath();
            ctx.arc(cursorRef.current.x, cursorRef.current.y, rangePx, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
            ctx.restore();
          }
          drawBuilding(ctx, cursorRef.current.x, cursorRef.current.y, spec, {
            scale: previewGroundScale,
            isPreview: true,
            previewValid: valid,
            timeSec,
          });
          tip = valid
            ? previewRadiusKm > 0
              ? `Поставить: ${spec.shortName} (${territory === 'UA' ? 'Украина' : 'Россия'}) · ${previewRadiusKm} км`
              : `Поставить: ${spec.shortName} (${territory === 'UA' ? 'Украина' : 'Россия'})`
            : gameModeRef.current === 'ai'
              ? 'Только подконтрольная Украина'
              : 'Только Украина или Россия';
        }

        ctx.save();
        ctx.font = '600 11px "Plus Jakarta Sans", sans-serif';
        const tw = ctx.measureText(tip).width;
        const tx = cursorRef.current.x + 26;
        const ty = cursorRef.current.y - 10;
        ctx.fillStyle = 'rgba(7, 13, 23, 0.9)';
        ctx.strokeStyle = valid ? 'rgba(34, 197, 94, 0.65)' : 'rgba(239, 68, 68, 0.7)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.roundRect(tx, ty - 13, tw + 14, 21, 4);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = valid ? '#BBF7D0' : '#FCA5A5';
        ctx.fillText(tip, tx + 7, ty + 1);
        ctx.restore();
      }

      // 8.5. Right-mouse-button drag marquee selection rectangle for launchers
      if (rightDragRef.current.active && rightDragRef.current.moved) {
        const minX = Math.min(rightDragRef.current.startX, rightDragRef.current.curX);
        const maxX = Math.max(rightDragRef.current.startX, rightDragRef.current.curX);
        const minY = Math.min(rightDragRef.current.startY, rightDragRef.current.curY);
        const maxY = Math.max(rightDragRef.current.startY, rightDragRef.current.curY);
        const bw = Math.max(1, maxX - minX);
        const bh = Math.max(1, maxY - minY);
        let enclosedCount = 0;
        for (const l of launchersRef.current) {
          if (l.isAi) continue;
          const lp = projectPt(l.lat, l.lng);
          if (lp.x >= minX && lp.x <= maxX && lp.y >= minY && lp.y <= maxY) {
            enclosedCount += 1;
          }
        }
        ctx.save();
        ctx.fillStyle = 'rgba(56, 189, 248, 0.14)';
        ctx.strokeStyle = '#38BDF8';
        ctx.lineWidth = 1.5;
        ctx.setLineDash([5, 3]);
        ctx.fillRect(minX, minY, bw, bh);
        ctx.strokeRect(minX, minY, bw, bh);
        ctx.setLineDash([]);
        if (enclosedCount > 0) {
          const boxLabel = `ПУ: ${enclosedCount}`;
          ctx.font = '700 11px "JetBrains Mono", monospace';
          const blw = ctx.measureText(boxLabel).width;
          ctx.fillStyle = 'rgba(15, 21, 30, 0.94)';
          ctx.strokeStyle = '#38BDF8';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.roundRect(maxX - blw - 14, minY - 22, blw + 12, 18, 3);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#E0F2FE';
          ctx.fillText(boxLabel, maxX - blw - 8, minY - 9);
        }
        ctx.restore();
      }

      // 9. Falling bombs, mid-air interception bursts & ground explosions
      for (const bomb of fallingBombsRef.current) {
        const pt = projectPt(bomb.lat, bomb.lng);
        if (pt.x < -80 || pt.x > viewW + 80 || pt.y < -80 || pt.y > viewH + 80) continue;
        const headRad = ((bomb.headingDeg - 90) * Math.PI) / 180;
        drawFallingBomb(ctx, pt.x, pt.y, headRad, bomb.age / bomb.fallDuration);
      }

      for (const b of interceptBurstsRef.current) {
        const pt = projectPt(b.lat, b.lng);
        if (pt.x < -140 || pt.x > viewW + 140 || pt.y < -140 || pt.y > viewH + 140) continue;
        drawAirInterceptBurst(ctx, pt.x, pt.y, b.age, b.duration, {
          isMiss: b.isMiss,
          isSelfDestruct: b.isSelfDestruct,
          confirmed: b.confirmed,
          pvoShortName: b.pvoShortName,
          targetShortName: b.targetShortName,
          accentColor: b.accentColor,
          rotationRad: b.rotationRad,
          flipX: b.flipX,
          zoom: zoomNow,
        });
      }

      const crashTimeSec = simClockSecRef.current;
      for (const ct of crashingTargetsRef.current) {
        const groundPt = projectPt(ct.lat, ct.lng);
        if (
          groundPt.x < -220 ||
          groundPt.x > viewW + 220 ||
          groundPt.y < -220 ||
          groundPt.y > viewH + 220
        ) {
          continue;
        }
        const fallFrac = Math.min(1, ct.ageSec / ct.fallDurationSec);
        const curAltPx = ct.startLiftPx * (1 - fallFrac * fallFrac);
        const trailScreenPts = ct.trail.map((tp) => {
          const sp = projectPt(tp.lat, tp.lng);
          return { x: sp.x, y: sp.y - tp.altPx };
        });
        trailScreenPts.push({ x: groundPt.x, y: groundPt.y - curAltPx });
        drawCrashingTarget(ctx, groundPt.x, groundPt.y, {
          spec: MUNITION_BY_ID[ct.munitionId],
          aircraftSpec: ct.carrierAircraftId
            ? RUSSIAN_AIRCRAFT_BY_ID[ct.carrierAircraftId]
            : undefined,
          headingRad: ((ct.visualHeadingDeg - 90) * Math.PI) / 180,
          fallProgress: fallFrac,
          startLiftPx: ct.startLiftPx,
          crashMode: ct.crashMode,
          timeSec: crashTimeSec,
          seed: ct.seed,
          trailScreenPts,
          zoom: zoomNow,
        });
      }

      const expCount = explosionsRef.current.length;
      for (let ei = 0; ei < expCount; ei++) {
        const exp = explosionsRef.current[ei];
        const pt = projectPt(exp.lat, exp.lng);
        if (pt.x < -220 || pt.x > viewW + 220 || pt.y < -220 || pt.y > viewH + 220) continue;
        const isStackedOld = expCount > 8 && ei < expCount - 8;
        drawExplosion(ctx, pt.x, pt.y, exp, isStackedOld, zoomNow);
      }
      paintSearchFocusPin();
      firstTickPaintedRef.current = true;
      } catch (err) {
        console.error('[TacticalMap] tick error:', err);
      } finally {
        if (!isCleanedUp) {
          animId = requestAnimationFrame(tick);
        }
      }
    };

    animId = requestAnimationFrame(tick);

    return () => {
      isCleanedUp = true;
      cancelAnimationFrame(animId);
      resizeObserver.disconnect();
      map.off('dragstart', onDragStart);
      container.removeEventListener('wheel', onWheel);
      container.removeEventListener('mousedown', onMouseDown);
      container.removeEventListener('contextmenu', onContextMenu);
      container.removeEventListener('touchstart', onTouchStartCapture, { capture: true });
      container.removeEventListener('touchmove', onTouchMoveCapture, { capture: true });
      container.removeEventListener('touchend', onTouchEndCapture, { capture: true });
      container.removeEventListener('touchcancel', onTouchEndCapture, { capture: true });
      window.removeEventListener('mousemove', onWindowMouseMove);
      window.removeEventListener('mouseup', onWindowMouseUp);
      soundFx.updateAirRaidSiren({
        droneRaions: 0,
        missileRaions: 0,
        newlyAlertedDrone: false,
        newlyAlertedMissile: false,
      });
      soundFx.updateInFlightAudio({
        propDrone: 0,
        jetDrone: 0,
        cruiseMissile: 0,
        ballistic: 0,
        samMissile: 0,
        flakGun: 0,
      });
      for (const tId of Object.values(oblastDorozvedkaTimersRef.current)) {
        window.clearTimeout(tId);
      }
      oblastDorozvedkaTimersRef.current = {};
      map.remove();
      mapRef.current = null;
      baseTileLayerRef.current = null;
      nightMarbleLayerRef.current = null;
      nightMarblePaneRef.current = null;
      nightCityGridLayerRef.current = null;
      nightCityGridPaneRef.current = null;
      labelsLayerRef.current = null;
      russiaRegionsLayerRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const cfg = MAP_STYLES[0];
    prewarmTheaterOverviewTiles(cfg.id, cfg.url, cfg.subdomains);

    if (baseTileLayerRef.current && map.hasLayer(baseTileLayerRef.current)) {
      map.removeLayer(baseTileLayerRef.current);
    }

    const baseLayer = new SmoothCachedTileLayer(
      {
        styleKey: cfg.id,
        url: cfg.url,
        subdomains: cfg.subdomains,
        tileSize: 128,
        minZoom: 3,
        maxNativeZoom: cfg.maxNativeZoom,
        maxZoom: 18,
        keepBuffer: 2,
        updateWhenZooming: false,
        updateWhenIdle: false,
        updateInterval: 45,
        transparent: false,
        zIndex: 1,
      },
      () => zoomAnimRef.current.active || touchPinchRef.current.active,
    );
    baseLayer.addTo(map);
    baseTileLayerRef.current = baseLayer;

    let notified = false;
    const notifyReady = () => {
      if (notified || mapReadyNotifiedRef.current) return;
      notified = true;
      mapReadyNotifiedRef.current = true;
      onMapReadyRef.current?.();
    };
    const onTileLoadDone = () => {
      if (firstTickPaintedRef.current) {
        requestAnimationFrame(notifyReady);
      } else {
        window.setTimeout(notifyReady, 60);
      }
    };
    baseLayer.once('load', onTileLoadDone);
    const safetyTimer = window.setTimeout(notifyReady, 1450);

    return () => {
      baseLayer.off('load', onTileLoadDone);
      window.clearTimeout(safetyTimer);
    };
  }, [mapStyle]);

  const prevClearSignalRef = useRef(clearSignal);
  useEffect(() => {
    if (clearSignal === prevClearSignalRef.current) return;
    prevClearSignalRef.current = clearSignal;
    if (clearSignal === 0) return;
    const tId = window.setTimeout(() => {
      onMapReadyRef.current?.();
    }, 280);
    return () => window.clearTimeout(tId);
  }, [clearSignal]);

  const handleZoomIn = () => {
    soundFx.playUiClick('tap');
    const map = mapRef.current;
    const container = mapContainerRef.current;
    if (!map || !container) return;
    const baseZoom = zoomAnimRef.current.active ? zoomAnimRef.current.targetZoom : map.getZoom();
    zoomAnimRef.current = {
      active: true,
      targetZoom: Math.min(18, baseZoom + 0.85),
      anchorPoint: L.point(container.clientWidth / 2, container.clientHeight / 2),
    };
  };

  const handleZoomOut = () => {
    soundFx.playUiClick('tap');
    const map = mapRef.current;
    const container = mapContainerRef.current;
    if (!map || !container) return;
    const baseZoom = zoomAnimRef.current.active ? zoomAnimRef.current.targetZoom : map.getZoom();
    zoomAnimRef.current = {
      active: true,
      targetZoom: Math.max(3, baseZoom - 0.85),
      anchorPoint: L.point(container.clientWidth / 2, container.clientHeight / 2),
    };
  };

  const handleResetView = () => {
    soundFx.playUiClick('tap');
    zoomAnimRef.current.active = false;
    mapRef.current?.setView(DEFAULT_CENTER, DEFAULT_ZOOM, { animate: false });
  };

  return (
    <div className="relative h-full w-full overflow-hidden bg-[#090D12]">
      <div ref={mapContainerRef} className="h-full w-full z-0" />
      <canvas
        ref={canvasRef}
        className="pointer-events-none absolute inset-0 z-10"
      />

      {/* Map Navigation Controls */}
      <div
        className={`absolute z-20 flex items-end gap-2 ${
          isMobile ? 'top-[152px] md:top-[164px] left-2.5 md:left-4' : 'bottom-4 right-4'
        }`}
      >
        <div className="flex flex-col gap-1.5">
          <button
            type="button"
            onClick={handleZoomIn}
            title="Приблизить"
            aria-label="Приблизить карту"
            className={`flex items-center justify-center transition-colors shadow-lg cursor-pointer ${
              isMobile
                ? 'h-11 w-11 rounded-xl border border-emerald-300/25 bg-[#0C1826]/92 backdrop-blur-md text-slate-100 active:scale-95'
                : 'h-10 w-10 rounded border border-white/10 bg-[#0F151E]/95 text-slate-200 hover:bg-[#161F2C] hover:text-white shadow-black/40'
            }`}
          >
            <Plus className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={handleZoomOut}
            title="Отдалить"
            aria-label="Отдалить карту"
            className={`flex items-center justify-center transition-colors shadow-lg cursor-pointer ${
              isMobile
                ? 'h-11 w-11 rounded-xl border border-emerald-300/25 bg-[#0C1826]/92 backdrop-blur-md text-slate-100 active:scale-95'
                : 'h-10 w-10 rounded border border-white/10 bg-[#0F151E]/95 text-slate-200 hover:bg-[#161F2C] hover:text-white shadow-black/40'
            }`}
          >
            <Minus className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={handleResetView}
            title="Центрировать на Украине и России"
            aria-label="Центрировать карту"
            className={`flex items-center justify-center transition-colors shadow-lg cursor-pointer ${
              isMobile
                ? 'h-11 w-11 rounded-xl border border-emerald-300/25 bg-[#0C1826]/92 backdrop-blur-md text-slate-100 active:scale-95'
                : 'h-10 w-10 rounded border border-white/10 bg-[#0F151E]/95 text-slate-200 hover:bg-[#161F2C] hover:text-white shadow-black/40'
            }`}
          >
            <LocateFixed className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Hovered District + Threat Legend */}
      <div className="pointer-events-none absolute bottom-4 left-4 z-20 flex flex-col items-start gap-1.5">
        {hoveredRaion && (
          <div className="flex items-center gap-2 rounded border border-white/10 bg-[#0F151E]/95 px-3 py-1.5 text-[11px] text-slate-200 shadow-md shadow-black/40">
            {hoveredRaion.zoneStatus && showFrontline ? (
              <>
                <span className="font-semibold text-red-400">
                  {hoveredRaion.zoneStatus === 'occupied' ? 'Оккупированная территория' : 'ОРДЛО / Крым'}
                </span>
                <span className="text-slate-600" aria-hidden="true">·</span>
                <span className="text-slate-400">{hoveredRaion.meta.oblast}</span>
              </>
            ) : (
              <>
                <span className="font-semibold text-slate-100">{hoveredRaion.meta.name}</span>
                <span className="text-slate-600" aria-hidden="true">·</span>
                <span className="text-slate-400">{hoveredRaion.meta.oblast}</span>
              </>
            )}
            {hoveredRaion.threat !== 'none' && (
              <>
                <span className="text-slate-600" aria-hidden="true">·</span>
                <span
                  className={`font-semibold ${
                    hoveredRaion.threat === 'missile' ? 'text-red-400' : 'text-amber-300'
                  }`}
                >
                  {hoveredRaion.threat === 'missile' ? 'Ракетная угроза' : 'Дроновая угроза'}
                </span>
              </>
            )}
            {hoveredRaion.blackout && (
              <>
                <span className="text-slate-600" aria-hidden="true">·</span>
                <span className="font-semibold text-amber-300">⚡ Блэкаут (нет света)</span>
              </>
            )}
          </div>
        )}

        <div className="hidden sm:flex flex-wrap items-center gap-x-3 gap-y-1 rounded border border-white/10 bg-[#0F151E]/95 px-3 py-1.5 text-[11px] text-slate-300 shadow-md shadow-black/40">
          {gameMode === 'frontline' ? (
            <>
              <span className="flex items-center gap-1.5">
                <span className="h-2.5 w-3 bg-[#2563EB]/65 border border-sky-400/80" />
                <span className="text-sky-200 font-medium">{getUiText(langPropRef.current).frontlineBlueLabel}</span>
              </span>
              <span className="text-slate-600" aria-hidden="true">·</span>
              <span className="flex items-center gap-1.5">
                <span className="h-2.5 w-3 bg-[#7a828e]/55 border border-[#9aa2ae]/70" />
                <span className="text-slate-200 font-medium">{getUiText(langPropRef.current).frontlineGreyLabel}</span>
              </span>
              <span className="text-slate-600" aria-hidden="true">·</span>
              <span className="flex items-center gap-1.5">
                <span className="h-2.5 w-3 bg-[#C31818]/70 border border-rose-400/80" />
                <span className="text-rose-200 font-medium">{getUiText(langPropRef.current).frontlineRedLabel}</span>
              </span>
              <span className="text-slate-600" aria-hidden="true">·</span>
              <span className="text-slate-400">{getUiText(langPropRef.current).frontlineLegendHint}</span>
            </>
          ) : (
            <>
              {showFrontline && (
                <>
                  <span className="flex items-center gap-1.5" title={FRONTLINE_DATE_LABEL}>
                    <span className="h-2.5 w-3 bg-[#B91C1C]/80 border border-rose-400/80" />
                    <span className="text-rose-200 font-medium">Оккупировано</span>
                  </span>
                  <span className="text-slate-500 font-mono-tabular text-[10px]">
                    {FRONTLINE_DATE_LABEL}
                  </span>
                  <span className="text-slate-600" aria-hidden="true">·</span>
                </>
              )}
              <span className="flex items-center gap-1.5">
                <span className="h-2.5 w-3 bg-yellow-400/85 border border-yellow-200/70" />
                <span>
                  Дроны
                  {alertCounts.drone > 0 && (
                    <strong className="ml-1 font-mono-tabular text-yellow-300">
                      {alertCounts.drone}
                    </strong>
                  )}
                </span>
              </span>
              <span className="text-slate-600" aria-hidden="true">·</span>
              <span className="flex items-center gap-1.5">
                <span className="h-2.5 w-3 bg-red-500/85 border border-red-300/70" />
                <span>
                  Ракеты
                  {alertCounts.missile > 0 && (
                    <strong className="ml-1 font-mono-tabular text-red-400">
                      {alertCounts.missile}
                    </strong>
                  )}
                </span>
              </span>
              <span className="text-slate-600" aria-hidden="true">·</span>
              <span className="text-slate-400">{getUiText(langPropRef.current).pcControlsLegend}</span>
            </>
          )}
        </div>
      </div>
    </div>
  );
});
