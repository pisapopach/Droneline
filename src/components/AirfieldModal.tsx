import { useEffect, useMemo, useState } from 'react';
import { ArrowRightLeft, Crosshair, Plane, Rocket, ShoppingCart, X } from 'lucide-react';
import { MunitionIcon, RussianAircraftIcon, AirfieldIcon } from './MunitionIcon';
import {
  ALL_AIRCRAFT,
  RUSSIAN_AIRBASE_PRESETS,
  RUSSIAN_AIRCRAFT_BY_ID,
  UKRAINIAN_AIRBASE_PRESETS,
  type RussianAircraftId,
  type RussianAircraftSpec,
} from '../data/airfields';
import { MUNITION_BY_ID, type MunitionId } from '../data/munitions';
import type { AirfieldOrderItem, PlacedAirfield } from './TacticalMap';
import { haversineDistanceKm } from '../utils/geoBoundaries';
import { getAircraftLocalized, getMunitionLocalized, getUiText, type AppLang } from '../utils/i18n';

export type AirfieldModalTab = 'order' | 'attack' | 'transfer';

export const AIRCRAFT_ORDER_DURATION_SEC = 4.5;
export const MISSILE_BATCH_ORDER_DURATION_SEC = 1.2;
export const MISSILE_SINGLE_ORDER_DURATION_SEC = 0.5;

const MISSILE_UNIT_COSTS: Partial<Record<MunitionId, number>> = {
  'storm-shadow': 95,
  'aasm-hammer': 45,
  kinzhal: 240,
  kh22: 140,
  kh101: 90,
  kh69: 110,
  banderol: 75,
  aim9: 35,
  meteor: 55,
  r77: 50,
  'heli-ammo': 15,
};

export function getAirfieldAircraftOrderCost(
  ac: RussianAircraftSpec,
  gameMode: 'sandbox' | 'ai',
): number {
  if (gameMode === 'sandbox') return 0;
  return Math.max(60, Math.round(ac.sortieCost * 0.85));
}

export function getAirfieldMissileUnitCost(
  missileId: MunitionId,
  gameMode: 'sandbox' | 'ai',
): number {
  if (gameMode === 'sandbox') return 0;
  return MISSILE_UNIT_COSTS[missileId] ?? 80;
}

export interface InTransitFerryItem {
  id: string;
  aircraftId: RussianAircraftId;
  fromAirfieldId: string;
  fromAirfieldName: string;
  toAirfieldId: string;
}

interface AirfieldModalProps {
  airfield: PlacedAirfield;
  allAirfields: PlacedAirfield[];
  inTransitFerries?: InTransitFerryItem[];
  activeTab: AirfieldModalTab;
  onChangeTab: (tab: AirfieldModalTab) => void;
  onClose: () => void;
  gameMode: 'sandbox' | 'ai';
  money: number;
  lang: AppLang;
  onOrderAircraft: (airfieldId: string, aircraftId: RussianAircraftId) => void;
  onOrderMissiles: (airfieldId: string, missileId: MunitionId, quantity: number) => void;
  onSelectSortieForAttack: (
    airfieldId: string,
    aircraftId: RussianAircraftId,
    salvoCount: number,
  ) => void;
  onFerryAircraft: (
    fromAirfieldId: string,
    toAirfieldId: string,
    aircraftId: RussianAircraftId,
  ) => void;
  onTransferMissiles: (
    fromAirfieldId: string,
    toAirfieldId: string,
    missileId: MunitionId,
    quantity: number,
  ) => void;
}

export function AirfieldModal({
  airfield,
  allAirfields,
  inTransitFerries = [],
  activeTab,
  onChangeTab,
  onClose,
  gameMode,
  money,
  lang,
  onOrderAircraft,
  onOrderMissiles,
  onSelectSortieForAttack,
  onFerryAircraft,
  onTransferMissiles,
}: AirfieldModalProps) {
  const t = getUiText(lang);
  const isUa = (airfield.faction ?? 'RU') === 'UA';
  const hangar = airfield.hangarAircraft ?? {};
  const stock = airfield.missileStock ?? {};
  const queue: AirfieldOrderItem[] = airfield.productionQueue ?? [];

  const availableAircraftSpecs = useMemo(() => {
    const idSet = new Set<RussianAircraftId>();
    if (airfield.availableAircraftIds?.length) {
      airfield.availableAircraftIds.forEach((id) => idSet.add(id));
    } else if (airfield.presetId) {
      const preset =
        RUSSIAN_AIRBASE_PRESETS.find((p) => p.id === airfield.presetId) ??
        UKRAINIAN_AIRBASE_PRESETS.find((p) => p.id === airfield.presetId);
      if (preset) {
        preset.availableAircraftIds.forEach((id) => idSet.add(id));
      }
    }
    if (idSet.size === 0) {
      idSet.add(airfield.selectedAircraftId);
    }
    (Object.keys(hangar) as RussianAircraftId[]).forEach((id) => {
      if ((hangar[id] ?? 0) > 0) idSet.add(id);
    });
    return ALL_AIRCRAFT.filter((ac) => idSet.has(ac.id));
  }, [airfield.availableAircraftIds, airfield.presetId, airfield.selectedAircraftId, hangar]);

  const strikeMissileOffers = useMemo(() => {
    const byMissile = new Map<
      MunitionId,
      {
        missileId: MunitionId;
        maxBatch: number;
        carriers: RussianAircraftSpec[];
        isInterceptorWeapon: boolean;
      }
    >();
    for (const ac of availableAircraftSpecs) {
      const isInt = ac.roleType === 'interceptor';
      const batchSize = isInt ? (ac.interceptAmmo ?? ac.missileCount) : ac.missileCount;
      const existing = byMissile.get(ac.missileId);
      if (existing) {
        existing.maxBatch = Math.max(existing.maxBatch, batchSize);
        existing.carriers.push(ac);
        if (!isInt) existing.isInterceptorWeapon = false;
      } else {
        byMissile.set(ac.missileId, {
          missileId: ac.missileId,
          maxBatch: batchSize,
          carriers: [ac],
          isInterceptorWeapon: isInt,
        });
      }
    }
    return Array.from(byMissile.values());
  }, [availableAircraftSpecs]);

  const friendlyTargets = useMemo(() => {
    const afFaction = airfield.faction ?? 'RU';
    return allAirfields
      .filter((a) => !a.isAi && a.id !== airfield.id && (a.faction ?? 'RU') === afFaction)
      .map((a) => ({
        airfield: a,
        distanceKm: Math.round(haversineDistanceKm(airfield.lat, airfield.lng, a.lat, a.lng)),
      }))
      .sort((a, b) => a.distanceKm - b.distanceKm);
  }, [allAirfields, airfield.id, airfield.faction, airfield.lat, airfield.lng]);

  const [selectedDestId, setSelectedDestId] = useState<string>('');
  const [salvoByAircraft, setSalvoByAircraft] = useState<Partial<Record<RussianAircraftId, number>>>(
    {},
  );

  useEffect(() => {
    if (friendlyTargets.length === 0) {
      setSelectedDestId('');
      return;
    }
    if (!friendlyTargets.some((ft) => ft.airfield.id === selectedDestId)) {
      setSelectedDestId(friendlyTargets[0].airfield.id);
    }
  }, [friendlyTargets, selectedDestId]);

  const totalHangarCount = Object.values(hangar).reduce((sum, v) => sum + (v ?? 0), 0);
  const totalMissileCount = Object.values(stock).reduce((sum, v) => sum + (v ?? 0), 0);

  const activeAircraftOrder = queue.find((item) => item.kind === 'aircraft') ?? null;
  const activeMissileOrder = queue.find((item) => item.kind === 'missile') ?? null;

  const queuedAircraftCounts = useMemo(() => {
    const map: Record<string, number> = {};
    for (const item of queue) {
      if (item.kind === 'aircraft') {
        map[item.itemId] = (map[item.itemId] ?? 0) + 1;
      }
    }
    return map;
  }, [queue]);

  const queuedMissileCounts = useMemo(() => {
    const map: Record<string, number> = {};
    for (const item of queue) {
      if (item.kind === 'missile') {
        map[item.itemId] = (map[item.itemId] ?? 0) + item.quantity;
      }
    }
    return map;
  }, [queue]);

  const hangarEntries = (Object.entries(hangar) as Array<[RussianAircraftId, number]>).filter(
    ([, qty]) => qty > 0,
  );
  const stockEntries = (Object.entries(stock) as Array<[MunitionId, number]>).filter(
    ([, qty]) => qty > 0,
  );

  const arrivedFerries = useMemo(
    () => (airfield.ferriedArrivals ?? []).filter((entry) => entry.count > 0),
    [airfield.ferriedArrivals],
  );
  const arrivedByAircraft = useMemo(() => {
    const map: Partial<Record<RussianAircraftId, number>> = {};
    for (const entry of arrivedFerries) {
      map[entry.aircraftId] = (map[entry.aircraftId] ?? 0) + entry.count;
    }
    return map;
  }, [arrivedFerries]);

  const selectedDest =
    friendlyTargets.find((ft) => ft.airfield.id === selectedDestId)?.airfield ?? null;

  const accentBorder = isUa ? 'border-sky-500/75' : 'border-amber-500/75';
  const accentTabBg = isUa
    ? 'bg-sky-500/18 text-white border-sky-400'
    : 'bg-amber-500/16 text-white border-amber-400';

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-40 flex items-end md:items-center justify-center bg-slate-950/75 md:p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full md:max-w-2xl max-h-[86vh] md:max-h-[84vh] flex flex-col rounded-t-2xl md:rounded-lg border border-slate-700/90 bg-[#0A111C] text-slate-100 overflow-hidden shadow-2xl"
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-slate-800 px-4 py-3 bg-[#080D16] shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex h-11 w-14 items-center justify-center rounded border border-slate-800 bg-[#070B12] shrink-0 overflow-hidden">
              <AirfieldIcon className="w-12 h-9" />
            </div>
            <div className="min-w-0">
              <h3 className="text-base font-bold text-white truncate">{airfield.name}</h3>
              <div
                className={`text-[11px] font-medium truncate ${
                  isUa ? 'text-sky-300' : 'text-amber-300'
                }`}
              >
                {isUa ? t.airfieldBasePrefixUa : t.airfieldBasePrefixRu} ·{' '}
                {activeTab === 'order'
                  ? t.afTabOrder
                  : activeTab === 'attack'
                    ? t.afTabAttack
                    : t.afTabTransfer}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label={t.cancelBtn}
            className="flex h-9 w-9 items-center justify-center rounded border border-slate-700 bg-[#0E1726] hover:border-slate-500 text-slate-300 hover:text-white transition-colors shrink-0 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Top 3 Tabs */}
        <div className="grid grid-cols-3 gap-2 px-4 py-2.5 border-b border-slate-800 bg-[#080D16]/70 shrink-0">
          {(
            [
              { id: 'order', label: t.afTabOrder, icon: ShoppingCart },
              { id: 'attack', label: t.afTabAttack, icon: Crosshair },
              { id: 'transfer', label: t.afTabTransfer, icon: ArrowRightLeft },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => onChangeTab(tab.id)}
                className={`flex items-center justify-center gap-1.5 rounded-md border px-2.5 py-2 text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  isActive
                    ? accentTabBg
                    : 'border-slate-800 bg-[#0E1726] text-slate-300 hover:border-slate-700 hover:text-white'
                }`}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Tab Body */}
        <div className="tac-scroll flex-1 min-h-0 overflow-y-auto p-4">
          {activeTab === 'order' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Left Column: Aviation */}
              <div className="space-y-2.5">
                <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400 px-0.5">
                  <Plane className="h-3.5 w-3.5 text-sky-400 shrink-0" />
                  <span>{t.afAviationCol}</span>
                </div>

                <div className="space-y-2.5">
                  {availableAircraftSpecs.map((ac) => {
                    const locAc = getAircraftLocalized(ac.id, lang);
                    const mSpec = getMunitionLocalized(ac.missileId, lang);
                    const countInHangar = hangar[ac.id] ?? 0;
                    const price = getAirfieldAircraftOrderCost(ac, gameMode);
                    const canAfford = gameMode === 'sandbox' || money >= price;
                    const isBuildingThis =
                      activeAircraftOrder?.itemId === ac.id;
                    const queuedCount = queuedAircraftCounts[ac.id] ?? 0;
                    const progressPct =
                      isBuildingThis && activeAircraftOrder
                        ? Math.min(
                            100,
                            Math.max(
                              4,
                              ((activeAircraftOrder.durationSec -
                                activeAircraftOrder.remainingSec) /
                                activeAircraftOrder.durationSec) *
                                100,
                            ),
                          )
                        : 0;

                    return (
                      <div
                        key={ac.id}
                        className="rounded-lg border border-slate-800 bg-[#0D1522] p-3 space-y-2.5"
                      >
                        <div className="flex items-center gap-2.5">
                          <div className="flex h-12 w-16 items-center justify-center rounded border border-slate-800 bg-[#070B12] shrink-0 overflow-hidden">
                            <RussianAircraftIcon id={ac.id} className="w-14 h-9" />
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-sm font-semibold text-white truncate">
                                {locAc.name}
                              </span>
                            </div>
                            <div className="text-[11px] text-slate-400 leading-snug flex items-center gap-1.5 flex-wrap">
                              <span>
                                {locAc.role} ·{' '}
                                {ac.roleType === 'interceptor'
                                  ? ac.isHelicopter
                                    ? `${ac.interceptAmmo ?? ac.missileCount}× ${t.patrolShort}`
                                    : `${ac.interceptAmmo ?? ac.missileCount}× ${mSpec.shortName}`
                                  : `${t.upToWord} ${ac.missileCount}× ${mSpec.shortName}`}
                              </span>
                            </div>
                          </div>
                          {ac.roleType === 'interceptor' && !ac.isHelicopter && (
                            <div
                              title={mSpec.name}
                              className="flex h-9 w-12 items-center justify-center rounded border border-slate-800/90 bg-[#070B12] shrink-0 overflow-hidden"
                            >
                              <MunitionIcon id={ac.missileId} className="w-10 h-6" />
                            </div>
                          )}
                        </div>

                        <div className="flex items-center justify-between gap-2 text-[11px] font-mono-tabular text-slate-300 border-t border-slate-800/80 pt-2">
                          <span>
                            {t.afPriceWord}:{' '}
                            <strong
                              className={
                                price === 0
                                  ? 'text-emerald-300'
                                  : canAfford
                                    ? 'text-amber-300'
                                    : 'text-rose-400'
                              }
                            >
                              {price === 0 ? t.afFreePrice : `$${price}`}
                            </strong>
                          </span>
                          <span>
                            {t.afInHangar}:{' '}
                            <strong className="text-white">{countInHangar}</strong>
                          </span>
                        </div>

                        {queuedCount > 0 && (
                          <div className="space-y-1">
                            <div className="flex items-center justify-between text-[10.5px] font-mono-tabular text-sky-300">
                              <span>
                                {isBuildingThis && activeAircraftOrder
                                  ? `${t.afQueueBuilding}: ${activeAircraftOrder.remainingSec.toFixed(1)}${t.secShort}`
                                  : `${t.afInQueueWord}: ${queuedCount}`}
                              </span>
                              {queuedCount > (isBuildingThis ? 1 : 0) && (
                                <span className="text-slate-400">
                                  +{queuedCount - (isBuildingThis ? 1 : 0)} {t.afInQueueWord}
                                </span>
                              )}
                            </div>
                            {isBuildingThis && (
                              <div className="h-1.5 w-full rounded bg-slate-800 overflow-hidden">
                                <div
                                  className="h-full bg-sky-400 transition-all duration-150"
                                  style={{ width: `${progressPct}%` }}
                                />
                              </div>
                            )}
                          </div>
                        )}

                        <button
                          type="button"
                          onClick={() => onOrderAircraft(airfield.id, ac.id)}
                          className={`w-full rounded-md py-2 px-3 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                            canAfford
                              ? 'bg-[#1365B5] hover:bg-[#1976D2] text-white'
                              : 'bg-slate-800 text-rose-300 hover:bg-slate-700'
                          }`}
                        >
                          {t.afOrderBtn} · {AIRCRAFT_ORDER_DURATION_SEC.toFixed(1)}{t.secShort}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Right Column: Missiles & Bombs */}
              <div className="space-y-2.5">
                <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400 px-0.5">
                  <Rocket className="h-3.5 w-3.5 text-amber-400 shrink-0" />
                  <span>{t.afMissilesCol}</span>
                </div>

                {strikeMissileOffers.length === 0 ? (
                  <div className="rounded-lg border border-slate-800 bg-[#0D1522] p-4 text-xs text-slate-400">
                    {t.afBuiltInWeapon}
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {strikeMissileOffers.map((offer) => {
                      const mSpec = getMunitionLocalized(offer.missileId, lang);
                      const stockCount = stock[offer.missileId] ?? 0;
                      const unitCost = getAirfieldMissileUnitCost(offer.missileId, gameMode);
                      const batchCost = unitCost * offer.maxBatch;
                      const canAffordOne = gameMode === 'sandbox' || money >= unitCost;
                      const canAffordBatch = gameMode === 'sandbox' || money >= batchCost;
                      const carrierNames = offer.carriers
                        .map((c) => getAircraftLocalized(c.id, lang).shortName)
                        .join(', ');
                      const isBuildingThis = activeMissileOrder?.itemId === offer.missileId;
                      const queuedQty = queuedMissileCounts[offer.missileId] ?? 0;
                      const progressPct =
                        isBuildingThis && activeMissileOrder
                          ? Math.min(
                              100,
                              Math.max(
                                5,
                                ((activeMissileOrder.durationSec -
                                  activeMissileOrder.remainingSec) /
                                  activeMissileOrder.durationSec) *
                                  100,
                              ),
                            )
                          : 0;

                      return (
                        <div
                          key={offer.missileId}
                          className="rounded-lg border border-slate-800 bg-[#0D1522] p-3 space-y-2.5"
                        >
                          <div className="flex items-center gap-2.5">
                            <div className="flex h-12 w-16 items-center justify-center rounded border border-slate-800 bg-[#070B12] shrink-0 overflow-hidden">
                              <MunitionIcon id={offer.missileId} className="w-13 h-8" />
                            </div>
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-sm font-semibold text-white truncate">
                                  {mSpec.name}
                                </span>
                                {offer.isInterceptorWeapon ? (
                                  <span className="font-mono-tabular text-[10.5px] font-semibold text-cyan-300 shrink-0">
                                    {offer.missileId === 'heli-ammo'
                                      ? t.dronesOnlyBadge
                                      : t.dronesAndMissilesBadge}
                                  </span>
                                ) : (
                                  <span className="font-mono-tabular text-[11px] font-semibold text-rose-300 shrink-0">
                                    -{mSpec.damage} HP
                                  </span>
                                )}
                              </div>
                              <div className="text-[11px] text-slate-400 leading-snug">
                                {carrierNames} · {t.upToWord} {offer.maxBatch}
                              </div>
                            </div>
                          </div>

                          <div className="flex items-center justify-between gap-2 text-[11px] font-mono-tabular text-slate-300 border-t border-slate-800/80 pt-2">
                            <span>
                              {t.afPriceWord}:{' '}
                              <strong
                                className={
                                  unitCost === 0
                                    ? 'text-emerald-300'
                                    : canAffordOne
                                      ? 'text-amber-300'
                                      : 'text-rose-400'
                                }
                              >
                                {unitCost === 0 ? t.afFreePrice : `$${unitCost}`}
                              </strong>
                            </span>
                            <span>
                              {t.afInStock}: <strong className="text-white">{stockCount}</strong>
                            </span>
                          </div>

                          {queuedQty > 0 && (
                            <div className="space-y-1">
                              <div className="flex items-center justify-between text-[10.5px] font-mono-tabular text-amber-300">
                                <span>
                                  {isBuildingThis && activeMissileOrder
                                    ? `${t.afQueueBuilding}: ${activeMissileOrder.remainingSec.toFixed(1)}${t.secShort} (+${activeMissileOrder.quantity})`
                                    : `${t.afInQueueWord}: +${queuedQty}`}
                                </span>
                                {queuedQty > (activeMissileOrder?.quantity ?? 0) &&
                                  isBuildingThis && (
                                    <span className="text-slate-400">
                                      +{queuedQty - (activeMissileOrder?.quantity ?? 0)}{' '}
                                      {t.afInQueueWord}
                                    </span>
                                  )}
                              </div>
                              {isBuildingThis && (
                                <div className="h-1.5 w-full rounded bg-slate-800 overflow-hidden">
                                  <div
                                    className="h-full bg-amber-400 transition-all duration-150"
                                    style={{ width: `${progressPct}%` }}
                                  />
                                </div>
                              )}
                            </div>
                          )}

                          {offer.maxBatch > 1 ? (
                            <div className="grid grid-cols-2 gap-2">
                              <button
                                type="button"
                                onClick={() => onOrderMissiles(airfield.id, offer.missileId, 1)}
                                className={`rounded-md py-2 px-2.5 text-xs font-mono-tabular font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                                  canAffordOne
                                    ? 'bg-[#1365B5] hover:bg-[#1976D2] text-white'
                                    : 'bg-slate-800 text-rose-300 hover:bg-slate-700'
                                }`}
                              >
                                ×1{unitCost > 0 ? ` · $${unitCost}` : ''}
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  onOrderMissiles(airfield.id, offer.missileId, offer.maxBatch)
                                }
                                className={`rounded-md py-2 px-2.5 text-xs font-mono-tabular font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                                  canAffordBatch
                                    ? 'bg-[#1365B5] hover:bg-[#1976D2] text-white'
                                    : 'bg-slate-800 text-rose-300 hover:bg-slate-700'
                                }`}
                              >
                                ×{offer.maxBatch}
                                {batchCost > 0 ? ` · $${batchCost}` : ` (${MISSILE_BATCH_ORDER_DURATION_SEC}${t.secShort})`}
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => onOrderMissiles(airfield.id, offer.missileId, 1)}
                              className={`w-full rounded-md py-2 px-3 text-xs font-mono-tabular font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                                canAffordOne
                                  ? 'bg-[#1365B5] hover:bg-[#1976D2] text-white'
                                  : 'bg-slate-800 text-rose-300 hover:bg-slate-700'
                              }`}
                            >
                              ×1{unitCost > 0 ? ` · $${unitCost}` : ` (${MISSILE_SINGLE_ORDER_DURATION_SEC}${t.secShort})`}
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}

          {activeTab === 'attack' && (
            <div className="space-y-3">
              {availableAircraftSpecs.map((ac) => {
                const locAc = getAircraftLocalized(ac.id, lang);
                const mSpec = getMunitionLocalized(ac.missileId, lang);
                const readyCount = hangar[ac.id] ?? 0;
                const isInterceptor = ac.roleType === 'interceptor';
                const stockCount = stock[ac.missileId] ?? 0;
                const capacity = isInterceptor
                  ? ac.interceptAmmo ?? ac.missileCount
                  : ac.missileCount;
                const maxAllowed = Math.min(capacity, stockCount);
                const rawChosenSalvo = salvoByAircraft[ac.id] ?? maxAllowed;
                const chosenSalvo = Math.max(1, Math.min(Math.max(1, maxAllowed), rawChosenSalvo));

                return (
                  <div
                    key={ac.id}
                    className={`rounded-lg border bg-[#0D1522] p-3.5 space-y-3 ${
                      readyCount > 0 ? 'border-slate-700/90' : 'border-slate-800/80'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <div className="flex h-12 w-16 items-center justify-center rounded border border-slate-800 bg-[#070B12] shrink-0 overflow-hidden">
                        <RussianAircraftIcon id={ac.id} className="w-14 h-9" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-sm font-bold text-white truncate">{locAc.name}</span>
                          {isInterceptor ? (
                            <span
                              className={`rounded border px-1.5 py-0.5 text-[10px] font-semibold whitespace-nowrap shrink-0 ${
                                ac.canInterceptMissiles
                                  ? 'border-emerald-500/45 bg-emerald-500/15 text-emerald-300'
                                  : 'border-cyan-500/40 bg-cyan-500/15 text-cyan-300'
                              }`}
                            >
                              {ac.canInterceptMissiles
                                ? t.dronesAndMissilesBadge
                                : t.dronesOnlyBadge}
                            </span>
                          ) : (
                            <span className="font-mono-tabular text-[11px] font-semibold text-rose-300 shrink-0">
                              {mSpec.shortName} · -{mSpec.damage} HP
                            </span>
                          )}
                        </div>
                        <div className="mt-0.5 text-[11px] text-slate-400">
                          {locAc.role} · {ac.realSpeedKmh} {t.kmhShort}
                        </div>
                        <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] font-mono-tabular text-slate-300">
                          <span>
                            {t.afReadyWord}:{' '}
                            <strong className={readyCount > 0 ? 'text-emerald-300' : 'text-slate-400'}>
                              {readyCount}
                            </strong>
                          </span>
                          <span className="inline-flex items-center gap-1.5">
                            <MunitionIcon id={ac.missileId} className="w-6 h-3.5 shrink-0" />
                            <span>
                              {mSpec.shortName}:{' '}
                              <strong className={stockCount > 0 ? 'text-amber-300' : 'text-rose-300'}>
                                {stockCount}
                              </strong>
                            </span>
                          </span>
                        </div>
                      </div>
                    </div>

                    {readyCount <= 0 ? (
                      <div className="flex items-center justify-between gap-2 rounded border border-slate-800/80 bg-[#080D16] px-3 py-2 text-xs text-slate-400">
                        <span>{t.afNoAircraftHint}</span>
                        <button
                          type="button"
                          onClick={() => onChangeTab('order')}
                          className="font-semibold text-sky-300 hover:text-sky-200 whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          {t.afTabOrder} →
                        </button>
                      </div>
                    ) : stockCount <= 0 ? (
                      <div className="flex items-center justify-between gap-2 rounded border border-slate-800/80 bg-[#080D16] px-3 py-2 text-xs text-slate-400">
                        <span>{t.afNoMissilesHint}</span>
                        <button
                          type="button"
                          onClick={() => onChangeTab('order')}
                          className="font-semibold text-amber-300 hover:text-amber-200 whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          {t.afTabOrder} →
                        </button>
                      </div>
                    ) : (
                      <div className="space-y-2.5 pt-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          {Array.from({ length: maxAllowed }, (_, idx) => idx + 1).map((cnt) => {
                            const active = chosenSalvo === cnt;
                            return (
                              <button
                                key={cnt}
                                type="button"
                                onClick={() =>
                                  setSalvoByAircraft((prev) => ({ ...prev, [ac.id]: cnt }))
                                }
                                className={`min-w-9 rounded border px-2 py-1 text-xs font-mono-tabular font-semibold transition-colors cursor-pointer ${
                                  active
                                    ? `${accentBorder} bg-slate-800 text-white`
                                    : 'border-slate-800 bg-[#080D16] text-slate-300 hover:border-slate-700'
                                }`}
                              >
                                {cnt}×
                              </button>
                            );
                          })}
                          {!isInterceptor && (
                            <span className="ml-auto font-mono-tabular text-[11px] text-rose-300">
                              {t.totalDmgLabel(chosenSalvo * mSpec.damage)}
                            </span>
                          )}
                        </div>

                        <button
                          type="button"
                          onClick={() => onSelectSortieForAttack(airfield.id, ac.id, chosenSalvo)}
                          className={`w-full rounded-md py-2.5 px-3 text-xs font-bold transition-colors cursor-pointer ${
                            isInterceptor
                              ? 'bg-[#1365B5] hover:bg-[#1976D2] text-white'
                              : isUa
                                ? 'bg-sky-500 hover:bg-sky-400 text-slate-950'
                                : 'bg-amber-500 hover:bg-amber-400 text-slate-950'
                          }`}
                        >
                          {isInterceptor ? t.afLaunchPatrolBtn : t.afEquipLaunchBtn} ({chosenSalvo}×{' '}
                          {mSpec.shortName})
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {activeTab === 'transfer' && (
            <div className="space-y-4">
              <div className="space-y-2">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  {t.afTransferTarget}
                </div>

                {friendlyTargets.length === 0 ? (
                  <div className="rounded-lg border border-slate-800 bg-[#0D1522] p-3.5 text-xs text-slate-400">
                    {t.afNoOtherAirfields}
                  </div>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {friendlyTargets.map(({ airfield: dest, distanceKm }) => {
                      const active = selectedDest?.id === dest.id;
                      return (
                        <button
                          key={dest.id}
                          type="button"
                          onClick={() => setSelectedDestId(dest.id)}
                          className={`rounded-md border px-3 py-1.5 text-xs font-semibold font-mono-tabular transition-colors whitespace-nowrap cursor-pointer ${
                            active
                              ? accentTabBg
                              : 'border-slate-800 bg-[#0D1522] text-slate-300 hover:border-slate-700'
                          }`}
                        >
                          {dest.name} · {distanceKm} {t.kmShort}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Arrived & Inbound Ferried Aircraft Section */}
              <div className="space-y-2">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  {t.afArrivedFerries}
                </div>
                {arrivedFerries.length === 0 && inTransitFerries.length === 0 ? (
                  <div className="rounded-lg border border-slate-800 bg-[#0D1522] px-3.5 py-2.5 text-xs text-slate-400">
                    {t.afNoArrivedFerries}
                  </div>
                ) : (
                  <div className="divide-y divide-slate-800 rounded-lg border border-slate-800 bg-[#0D1522] overflow-hidden">
                    {inTransitFerries.map((tr) => {
                      const acSpec = RUSSIAN_AIRCRAFT_BY_ID[tr.aircraftId];
                      if (!acSpec) return null;
                      const locAc = getAircraftLocalized(tr.aircraftId, lang);
                      return (
                        <div
                          key={tr.id}
                          className="flex items-center justify-between gap-3 px-3 py-2.5 bg-sky-500/[0.04]"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <RussianAircraftIcon id={tr.aircraftId} className="w-12 h-8 shrink-0" />
                            <div className="min-w-0">
                              <div className="text-xs font-semibold text-white truncate">
                                {locAc.name}
                              </div>
                              <div className="text-[11px] text-slate-400 truncate">
                                {t.afFromBasePrefix} «{tr.fromAirfieldName}»
                              </div>
                            </div>
                          </div>
                          <span className="rounded border border-amber-500/40 bg-amber-500/15 px-2 py-0.5 text-[11px] font-semibold text-amber-300 whitespace-nowrap shrink-0">
                            {t.afInFlightBadge}
                          </span>
                        </div>
                      );
                    })}
                    {arrivedFerries.map((entry) => {
                      const acSpec = RUSSIAN_AIRCRAFT_BY_ID[entry.aircraftId];
                      if (!acSpec) return null;
                      const locAc = getAircraftLocalized(entry.aircraftId, lang);
                      return (
                        <div
                          key={`${entry.fromAirfieldId}_${entry.aircraftId}`}
                          className="flex items-center justify-between gap-3 px-3 py-2.5"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <RussianAircraftIcon id={entry.aircraftId} className="w-12 h-8 shrink-0" />
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5 min-w-0">
                                <span className="text-xs font-semibold text-white truncate">
                                  {locAc.name}
                                </span>
                                <span className="font-mono-tabular text-[11px] font-bold text-emerald-300 shrink-0">
                                  ×{entry.count}
                                </span>
                              </div>
                              <div className="text-[11px] text-slate-400 truncate">
                                {t.afFromBasePrefix} «{entry.fromAirfieldName}»
                              </div>
                            </div>
                          </div>

                          <button
                            type="button"
                            onClick={() => onChangeTab('attack')}
                            className="rounded-md border border-slate-700 bg-[#0E1726] hover:border-sky-500/70 hover:text-white px-2.5 py-1.5 text-[11px] font-semibold text-sky-300 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
                          >
                            {t.afUseInAttackBtn}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Aircraft Ferry Section */}
              <div className="space-y-2">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  {t.afAviationCol}
                </div>
                {hangarEntries.length === 0 ? (
                  <div className="rounded-lg border border-slate-800 bg-[#0D1522] px-3.5 py-2.5 text-xs text-slate-400">
                    {t.afHangarEmpty}
                  </div>
                ) : (
                  <div className="divide-y divide-slate-800 rounded-lg border border-slate-800 bg-[#0D1522] overflow-hidden">
                    {hangarEntries.map(([acId, count]) => {
                      const acSpec = RUSSIAN_AIRCRAFT_BY_ID[acId];
                      if (!acSpec) return null;
                      const locAc = getAircraftLocalized(acId, lang);
                      const ferriedQty = arrivedByAircraft[acId] ?? 0;
                      return (
                        <div
                          key={acId}
                          className="flex items-center justify-between gap-3 px-3 py-2.5"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <RussianAircraftIcon id={acId} className="w-12 h-8 shrink-0" />
                            <div className="min-w-0">
                              <div className="text-xs font-semibold text-white truncate">
                                {locAc.name}
                              </div>
                              <div className="flex items-center gap-2 font-mono-tabular text-[11px] text-slate-400">
                                <span>
                                  {t.afInHangar}: <strong className="text-slate-200">{count}</strong>
                                </span>
                                {ferriedQty > 0 && (
                                  <span className="text-sky-300">
                                    (+{ferriedQty} ✈)
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>

                          <button
                            type="button"
                            disabled={!selectedDest}
                            onClick={() =>
                              selectedDest && onFerryAircraft(airfield.id, selectedDest.id, acId)
                            }
                            className="rounded-md bg-[#1365B5] hover:bg-[#1976D2] disabled:opacity-40 disabled:pointer-events-none px-3 py-1.5 text-xs font-semibold text-white whitespace-nowrap shrink-0 cursor-pointer"
                          >
                            {t.afFerryPlaneBtn}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Missile Transfer Section */}
              <div className="space-y-2">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  {t.afMissilesCol}
                </div>
                {stockEntries.length === 0 ? (
                  <div className="rounded-lg border border-slate-800 bg-[#0D1522] px-3.5 py-2.5 text-xs text-slate-400">
                    {t.afStockEmpty}
                  </div>
                ) : (
                  <div className="divide-y divide-slate-800 rounded-lg border border-slate-800 bg-[#0D1522] overflow-hidden">
                    {stockEntries.map(([mId, count]) => {
                      if (!MUNITION_BY_ID[mId]) return null;
                      const mSpec = getMunitionLocalized(mId, lang);
                      return (
                        <div
                          key={mId}
                          className="flex items-center justify-between gap-2 px-3 py-2.5"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <MunitionIcon id={mId} className="w-11 h-7 shrink-0" />
                            <div className="min-w-0">
                              <div className="text-xs font-semibold text-white truncate">
                                {mSpec.name}
                              </div>
                              <div className="font-mono-tabular text-[11px] text-slate-400">
                                {t.afInStock}: <strong className="text-slate-200">{count}</strong>
                              </div>
                            </div>
                          </div>

                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              disabled={!selectedDest || count < 1}
                              onClick={() =>
                                selectedDest &&
                                onTransferMissiles(airfield.id, selectedDest.id, mId, 1)
                              }
                              className="rounded-md border border-slate-700 bg-[#0E1726] hover:border-slate-500 disabled:opacity-40 disabled:pointer-events-none px-2.5 py-1.5 text-[11px] font-semibold text-slate-200 whitespace-nowrap cursor-pointer"
                            >
                              {t.afSendMissileOne}
                            </button>
                            {count > 1 && (
                              <button
                                type="button"
                                disabled={!selectedDest}
                                onClick={() =>
                                  selectedDest &&
                                  onTransferMissiles(airfield.id, selectedDest.id, mId, count)
                                }
                                className="rounded-md bg-[#1365B5] hover:bg-[#1976D2] disabled:opacity-40 disabled:pointer-events-none px-2.5 py-1.5 text-[11px] font-semibold text-white whitespace-nowrap cursor-pointer"
                              >
                                {t.afSendMissileAll} ({count})
                              </button>
                            )}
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

        {/* Footer Inventory Bar */}
        <div className="flex items-center justify-between gap-3 border-t border-slate-800 bg-[#080D16] px-4 py-2 text-[11px] font-mono-tabular text-slate-400 shrink-0">
          <span>
            {t.afInHangar}: <strong className="text-slate-100">{totalHangarCount}</strong>
          </span>
          <span>
            {t.afInStock}: <strong className="text-slate-100">{totalMissileCount}</strong>
          </span>
        </div>
      </div>
    </div>
  );
}
