import { AIR_DEFENSE_BY_ID, MUNITION_BY_ID, type AirDefenseId, type MunitionId } from '../data/munitions';
import {
  getTerritoryAt,
  haversineDistanceKm,
  isBlackOrAzovSeaPoint,
  isFlightPathAllowed,
  resolveAirspaceBypassRoute,
} from './geoBoundaries';

export interface RouteCoord {
  lat: number;
  lng: number;
}

export interface ThreatPvoCircle {
  id: string;
  lat: number;
  lng: number;
  radiusKm: number;
  weight?: number;
}

export interface PlannerLauncherLike {
  id: string;
  lat: number;
  lng: number;
  munitionId: MunitionId;
  isAi?: boolean;
  factionOverride?: 'UA' | 'RU';
}

export interface PlannerPvoLike {
  id: string;
  airDefenseId: AirDefenseId;
  lat: number;
  lng: number;
  hp: number;
  ammo: number;
  isAi?: boolean;
  isRevealed?: boolean;
  intelStale?: boolean;
  reconDestroyedConfirmed?: boolean;
  lastSeenLat?: number;
  lastSeenLng?: number;
  isRevealedToAi?: boolean;
  isDecoy?: boolean;
  decoyPopped?: boolean;
}

export interface AiRouteOptions {
  /** Initial lateral spread angle in degrees for fanning out multi-missile / multi-launcher salvos. */
  initialFanDeg?: number;
  /** Preferred flank side (-1 = left, +1 = right) to separate concurrent salvo corridors. */
  preferSide?: -1 | 1;
  /** Additional clearance buffer in km added to PVO tangent gates for salvo spread. */
  spreadMarginKm?: number;
}

const WIDE_OBLAST_SPREAD_SLOTS = [-1, 1, -0.58, 0.58, -0.82, 0.82, -0.32, 0.32, 0];

export function getAiSalvoFanOptions(
  slotIdx: number,
  totalSlots: number,
  jitterSeed = 0,
): AiRouteOptions | undefined {
  if (totalSlots <= 1) return undefined;
  const laneNorm =
    slotIdx < WIDE_OBLAST_SPREAD_SLOTS.length
      ? WIDE_OBLAST_SPREAD_SLOTS[slotIdx]
      : ((slotIdx % 9) - 4) / 4;
  const maxFanDeg = 54;
  const jitterDeg = Math.sin(jitterSeed * 1.73 + slotIdx * 2.31) * 5.5;
  const rawFan = laneNorm * maxFanDeg + jitterDeg;
  const initialFanDeg =
    Math.abs(rawFan) < 6 && totalSlots >= 2
      ? slotIdx % 2 === 0
        ? 18
        : -18
      : Math.max(-56, Math.min(56, rawFan));
  const preferSide: -1 | 1 = initialFanDeg >= 0 ? 1 : -1;
  const spreadMarginKm = 8 + (slotIdx % 4) * 10;
  return {
    initialFanDeg,
    preferSide,
    spreadMarginKm,
  };
}

export interface AiRoutePlanResult {
  /** Waypoints AFTER the launcher origin (same convention as `routeWaypoints` in App/TacticalMap). */
  waypoints: RouteCoord[];
  /** True when the route completely avoids all active enemy PVO engagement circles. */
  clearOfPvo: boolean;
  /** True when PVO blocked all forward detours so the route cuts forward through PVO. */
  directThroughPvo: boolean;
}

/**
 * Builds active enemy PVO threat circles for a specific launcher & munition,
 * matching radar boost (+45%), ATBM rules, and symmetrical Fog-of-War visibility in AI mode:
 * - In AI mode for player launches, relies strictly on recon intel (`isRevealed`, `lastSeenLat/Lng`,
 *   `reconDestroyedConfirmed`) so unverified dead or relocated PVOs still appear as stale threats
 *   until recon re-checks their old spot.
 */
export function buildThreateningPvoCircles(
  launcher: PlannerLauncherLike,
  airDefenses: PlannerPvoLike[],
  gameMode: 'sandbox' | 'ai' | 'frontline',
): ThreatPvoCircle[] {
  const mSpec = MUNITION_BY_ID[launcher.munitionId];
  const launcherFaction = launcher.factionOverride ?? mSpec.faction;
  const isBallistic = mSpec.profile === 'ballistic';
  const isPlayerPlanner = !launcher.isAi;
  const activeRadars = airDefenses.filter((r) => {
    if (!AIR_DEFENSE_BY_ID[r.airDefenseId].isRadar) return false;
    if (gameMode === 'ai' && isPlayerPlanner && r.isAi) {
      return Boolean(r.isRevealed) && !r.reconDestroyedConfirmed;
    }
    if (r.hp <= 0) return false;
    if (gameMode === 'ai' && !isPlayerPlanner && !r.isAi && !r.isRevealedToAi) {
      return false;
    }
    return true;
  });

  const circles: ThreatPvoCircle[] = [];
  for (const p of airDefenses) {
    if (p.decoyPopped) continue;
    const pSpec = AIR_DEFENSE_BY_ID[p.airDefenseId];
    if (pSpec.isRadar) continue;

    let threatLat = p.lat;
    let threatLng = p.lng;

    if (gameMode === 'ai') {
      if (Boolean(launcher.isAi) === Boolean(p.isAi)) continue;
      if (isPlayerPlanner && p.isAi) {
        // Player planner only knows what recon saw; unverified destroyed/relocated PVOs stay as threats until checked
        if (!p.isRevealed || p.reconDestroyedConfirmed) continue;
        threatLat = p.lastSeenLat ?? p.lat;
        threatLng = p.lastSeenLng ?? p.lng;
      } else {
        if (p.hp <= 0 || p.ammo <= 0) continue;
        if (!isPlayerPlanner && !p.isAi && !p.isRevealedToAi) continue;
      }
    } else {
      if (p.hp <= 0 || p.ammo <= 0) continue;
      const pvoFaction = pSpec.faction ?? 'UA';
      if (launcherFaction === pvoFaction) continue;
    }

    // Ballistic missiles are only engaged by ATBM-capable systems
    if (
      isBallistic &&
      p.airDefenseId !== 'patriot' &&
      p.airDefenseId !== 's400' &&
      p.airDefenseId !== 's300vm'
    ) {
      continue;
    }

    const linkedRadar = activeRadars.some((r) => {
      const rLat = gameMode === 'ai' && isPlayerPlanner && r.isAi ? (r.lastSeenLat ?? r.lat) : r.lat;
      const rLng = gameMode === 'ai' && isPlayerPlanner && r.isAi ? (r.lastSeenLng ?? r.lng) : r.lng;
      return (
        (gameMode === 'ai'
          ? Boolean(r.isAi) === Boolean(p.isAi)
          : (AIR_DEFENSE_BY_ID[r.airDefenseId].faction ?? 'UA') === (pSpec.faction ?? 'UA')) &&
        haversineDistanceKm(threatLat, threatLng, rLat, rLng) <=
          AIR_DEFENSE_BY_ID[r.airDefenseId].rangeKm
      );
    });

    if (gameMode === 'sandbox' || !isPlayerPlanner) {
      if (!linkedRadar) continue;
    }

    // If recon spotted an AI PVO whose rear radar is still hidden in FoW, evade its organic range;
    // if its radar was also spotted, evade its boosted +45% radar-assisted range.
    const effectiveRangeKm = linkedRadar ? Math.round(pSpec.rangeKm * 1.45) : pSpec.rangeKm;
    circles.push({
      id: p.id,
      lat: threatLat,
      lng: threatLng,
      radiusKm: effectiveRangeKm,
      weight: pSpec.isGun ? 0.85 : 1.0,
    });
  }
  return circles;
}

function pointToSegmentDistKm(
  px: number,
  py: number,
  ax: number,
  ay: number,
  bx: number,
  by: number,
): number {
  const dx = bx - ax;
  const dy = by - ay;
  const lenSq = dx * dx + dy * dy;
  if (lenSq < 1e-9) return Math.hypot(px - ax, py - ay);
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / lenSq));
  return Math.hypot(px - (ax + dx * t), py - (ay + dy * t));
}

interface LocalPlane {
  originLat: number;
  originLng: number;
  cosOrigin: number;
  ux: number;
  uy: number;
  vx: number;
  vy: number;
  legLenKm: number;
}

function createLocalPlane(a: RouteCoord, b: RouteCoord): LocalPlane | null {
  const cosOrigin = Math.max(0.22, Math.cos(((a.lat + b.lat) * 0.5 * Math.PI) / 180));
  const rawDx = (b.lng - a.lng) * 111.32 * cosOrigin;
  const rawDy = (b.lat - a.lat) * 111.32;
  const legLenKm = Math.hypot(rawDx, rawDy);
  if (legLenKm < 1e-4) return null;
  const ux = rawDx / legLenKm;
  const uy = rawDy / legLenKm;
  // Orthogonal right axis
  const vx = uy;
  const vy = -ux;
  return {
    originLat: a.lat,
    originLng: a.lng,
    cosOrigin,
    ux,
    uy,
    vx,
    vy,
    legLenKm,
  };
}

function toLocalSD(plane: LocalPlane, pt: RouteCoord): { s: number; d: number } {
  const x = (pt.lng - plane.originLng) * 111.32 * plane.cosOrigin;
  const y = (pt.lat - plane.originLat) * 111.32;
  return {
    s: x * plane.ux + y * plane.uy,
    d: x * plane.vx + y * plane.vy,
  };
}

function fromLocalSD(plane: LocalPlane, s: number, d: number): RouteCoord {
  const x = s * plane.ux + d * plane.vx;
  const y = s * plane.uy + d * plane.vy;
  return {
    lat: plane.originLat + y / 111.32,
    lng: plane.originLng + x / (111.32 * plane.cosOrigin),
  };
}

interface ProjectedPvo {
  s: number;
  d: number;
  radiusKm: number;
  weight: number;
}

function scoreSegmentExposure(
  ax: number,
  ay: number,
  bx: number,
  by: number,
  pvos: ProjectedPvo[],
  safetyPadKm: number,
): { pvoKm: number; marginCost: number } {
  const segLen = Math.hypot(bx - ax, by - ay);
  if (segLen < 1e-4) return { pvoKm: 0, marginCost: 0 };

  const relevant: ProjectedPvo[] = [];
  for (const c of pvos) {
    const dist = pointToSegmentDistKm(c.s, c.d, ax, ay, bx, by);
    if (dist <= c.radiusKm + safetyPadKm) {
      relevant.push(c);
    }
  }
  if (relevant.length === 0) return { pvoKm: 0, marginCost: 0 };

  const steps = Math.max(8, Math.min(48, Math.ceil(segLen / 3.5)));
  const ds = segLen / steps;
  let pvoKm = 0;
  let marginCost = 0;

  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const sx = ax + (bx - ax) * t;
    const sy = ay + (by - ay) * t;
    const wSample = i === 0 || i === steps ? 0.5 : 1.0;

    let worstPen = 0;
    let worstMargin = 0;
    for (const c of relevant) {
      const dist = Math.hypot(sx - c.s, sy - c.d);
      const effR = c.radiusKm + 2.5;
      if (dist <= effR) {
        const pen = ((effR - dist) / Math.max(8, effR) + 1) * (c.weight || 1);
        if (pen > worstPen) worstPen = pen;
      } else if (dist <= effR + safetyPadKm) {
        const m = 1 - (dist - effR) / safetyPadKm;
        if (m > worstMargin) worstMargin = m;
      }
    }
    if (worstPen > 0) {
      pvoKm += ds * wSample * worstPen;
    } else if (worstMargin > 0) {
      marginCost += ds * wSample * worstMargin * 6;
    }
  }

  return { pvoKm, marginCost };
}

function isCoordInsideAllowedAirspace(pt: RouteCoord): boolean {
  return getTerritoryAt(pt.lat, pt.lng) !== null || isBlackOrAzovSeaPoint(pt.lat, pt.lng);
}

/**
 * Optimizes a single legal sub-leg A -> B using strict forward-only edges (s increases monotonically).
 * If no PVO-free forward route is possible, selects the lowest-exposure forward path or direct line.
 */
function planForwardSubLeg(
  a: RouteCoord,
  b: RouteCoord,
  pvoCircles: ThreatPvoCircle[],
  preferSide?: -1 | 1,
  spreadMarginKm = 0,
): { points: RouteCoord[]; pvoExposureKm: number } {
  const plane = createLocalPlane(a, b);
  if (!plane || plane.legLenKm < 6 || pvoCircles.length === 0) {
    return { points: [a, b], pvoExposureKm: 0 };
  }

  const L = plane.legLenKm;
  const safetyPadKm = Math.min(12, Math.max(5.5, L * 0.025));

  const projectedPvos: ProjectedPvo[] = [];
  for (const c of pvoCircles) {
    const loc = toLocalSD(plane, c);
    if (loc.s < -c.radiusKm - 28 || loc.s > L + c.radiusKm + 28) continue;
    if (Math.abs(loc.d) > Math.max(180, L * 0.9) + c.radiusKm) continue;
    projectedPvos.push({
      s: loc.s,
      d: loc.d,
      radiusKm: c.radiusKm,
      weight: c.weight ?? 1,
    });
  }

  if (projectedPvos.length === 0) {
    return { points: [a, b], pvoExposureKm: 0 };
  }

  const directExp = scoreSegmentExposure(0, 0, L, 0, projectedPvos, 4);
  if (directExp.pvoKm <= 0.01) {
    return { points: [a, b], pvoExposureKm: 0 };
  }

  const maxLateralKm = Math.min(360, Math.max(115, L * 0.78));
  const rawNodes: Array<{ s: number; d: number; coord: RouteCoord }> = [];

  // CRITICAL FIX: Use fixed km margins [3.5, L - 3.5] instead of percentage (L * 0.03),
  // so PVO batteries positioned close to origin or destination on long strikes (e.g. 1900 km) still get full bypass nodes!
  const minBoundS = Math.min(4, L * 0.12);
  const maxBoundS = Math.max(L - 4, L * 0.88);
  const dedupDistKm = L > 700 ? 7.5 : 6;

  const tryAddLocalNode = (s: number, d: number) => {
    if (s <= minBoundS || s >= maxBoundS) return;
    if (Math.abs(d) > maxLateralKm) return;
    const coord = fromLocalSD(plane, s, d);
    if (!isCoordInsideAllowedAirspace(coord)) return;
    for (const ex of rawNodes) {
      if (Math.hypot(ex.s - s, ex.d - d) < dedupDistKm) return;
    }
    rawNodes.push({ s, d, coord });
  };

  for (const c of projectedPvos) {
    const distToLine = Math.abs(c.d);
    if (distToLine > c.radiusKm + maxLateralKm * 0.75) continue;

    // Pre-entry, apex, and post-exit tangent clearance gates around this PVO bubble
    const baseMargins = spreadMarginKm > 0
      ? [7.5 + spreadMarginKm, 18 + spreadMarginKm * 1.15, 34 + spreadMarginKm]
      : [7.5, 18, 34];

    for (const margin of baseMargins) {
      const clearR = c.radiusKm + margin;
      for (const side of [-1, 1]) {
        const dApex = c.d + side * clearR;
        const dShoulder = c.d + side * (clearR * 0.94);

        tryAddLocalNode(c.s, dApex);
        tryAddLocalNode(c.s - clearR * 0.65, dShoulder);
        tryAddLocalNode(c.s + clearR * 0.65, dShoulder);

        // If PVO sits very close to target B (c.s + 0.65*R >= maxBoundS), add an early lateral entry & near-target terminal flank
        if (c.s + clearR * 0.65 >= maxBoundS && L > 20) {
          tryAddLocalNode(Math.max(minBoundS + 2, c.s - clearR * 1.1), dShoulder);
          tryAddLocalNode(Math.min(maxBoundS - 1, L - Math.max(6, Math.min(18, L * 0.03))), dApex * 0.82);
        }
        // If PVO sits right outside launch origin A, add immediate post-launch flank gate
        if (c.s - clearR * 0.65 <= minBoundS && L > 20) {
          tryAddLocalNode(Math.min(maxBoundS - 2, c.s + clearR * 1.1), dShoulder);
          tryAddLocalNode(Math.max(minBoundS + 1, Math.min(18, L * 0.03)), dApex * 0.82);
        }
      }
    }
  }

  // Forward corridor multi-lane weave grid for overlapping PVO clusters
  const sFractions = L > 450 ? [0.14, 0.28, 0.42, 0.56, 0.7, 0.84, 0.93] : [0.16, 0.33, 0.5, 0.67, 0.84];
  const dOffsets = [-165, -105, -60, -25, 0, 25, 60, 105, 165];
  for (const frac of sFractions) {
    const sPos = frac * L;
    for (const dOff of dOffsets) {
      if (Math.abs(dOff) > maxLateralKm) continue;
      const insideAny = projectedPvos.some(
        (c) => Math.hypot(sPos - c.s, dOff - c.d) < c.radiusKm + 2,
      );
      if (!insideAny) {
        tryAddLocalNode(sPos, dOff);
      }
    }
  }

  rawNodes.sort((n1, n2) => n1.s - n2.s);
  const cappedMiddle = rawNodes.slice(0, 96);

  const nodes: Array<{ s: number; d: number; coord: RouteCoord }> = [
    { s: 0, d: 0, coord: a },
    ...cappedMiddle,
    { s: L, d: 0, coord: b },
  ];
  const n = nodes.length;
  const END = n - 1;

  const cost = new Array<number>(n).fill(Infinity);
  const expSum = new Array<number>(n).fill(Infinity);
  const distSum = new Array<number>(n).fill(Infinity);
  const parent = new Array<number>(n).fill(-1);

  cost[0] = 0;
  expSum[0] = 0;
  distSum[0] = 0;

  // Strictly forward movement (~77 deg max weave from chord axis, never turns backward)
  const MIN_FORWARD_COS = 0.22;
  const MIN_STEP_S = Math.max(3, Math.min(18, L * 0.015));

  for (let i = 0; i < n - 1; i++) {
    if (!Number.isFinite(cost[i])) continue;
    const ni = nodes[i];

    for (let j = i + 1; j < n; j++) {
      const nj = nodes[j];
      const ds = nj.s - ni.s;
      if (j !== END && ds < MIN_STEP_S) continue;
      if (j === END && ds < 1) continue;

      const dd = nj.d - ni.d;
      const edgeLen = Math.hypot(ds, dd);
      if (edgeLen < 1) continue;
      if (ds / edgeLen < MIN_FORWARD_COS) continue;

      let prevDd = 0;
      if (parent[i] !== -1) {
        const prevNode = nodes[parent[i]];
        const pds = ni.s - prevNode.s;
        const pdd = ni.d - prevNode.d;
        prevDd = pdd;
        const prevLen = Math.hypot(pds, pdd);
        if (prevLen > 1) {
          const turnCos = (pds * ds + pdd * dd) / (prevLen * edgeLen);
          if (turnCos < 0.2) continue;
        }
      }

      if (!isFlightPathAllowed(ni.coord.lat, ni.coord.lng, nj.coord.lat, nj.coord.lng).allowed) {
        continue;
      }

      const segScore = scoreSegmentExposure(
        ni.s,
        ni.d,
        nj.s,
        nj.d,
        projectedPvos,
        safetyPadKm,
      );

      const flankBias = preferSide && nj.d * preferSide < -4 ? 24 : 0;
      const antiSnakePenalty = prevDd * dd < -80 ? 38 : 0;

      // Weight PVO penetration orders of magnitude higher than detour distance
      const edgeCost =
        segScore.pvoKm * 2400 +
        segScore.marginCost +
        edgeLen * 1.0 +
        Math.abs(dd) * 0.08 +
        flankBias +
        antiSnakePenalty;

      const nextCost = cost[i] + edgeCost;
      if (nextCost < cost[j]) {
        cost[j] = nextCost;
        expSum[j] = expSum[i] + segScore.pvoKm;
        distSum[j] = distSum[i] + edgeLen;
        parent[j] = i;
      }
    }
  }

  if (parent[END] === -1 || !Number.isFinite(cost[END])) {
    return { points: [a, b], pvoExposureKm: directExp.pvoKm };
  }

  // If destination B is itself buried inside PVO and detour barely helps, cut straight forward through PVO
  const destInsidePvo = projectedPvos.some((c) => Math.hypot(L - c.s, -c.d) < c.radiusKm - 1.5);
  if (expSum[END] > 0.5 && directExp.pvoKm <= expSum[END] * 1.12 + 3.5) {
    return { points: [a, b], pvoExposureKm: directExp.pvoKm };
  }
  if (destInsidePvo && directExp.pvoKm <= expSum[END] * 1.35 + 6) {
    return { points: [a, b], pvoExposureKm: directExp.pvoKm };
  }
  if (distSum[END] > L * 2.1 && expSum[END] > 2) {
    return { points: [a, b], pvoExposureKm: directExp.pvoKm };
  }

  const chosenIdx: number[] = [];
  let cur = END;
  while (cur !== -1) {
    chosenIdx.push(cur);
    cur = parent[cur];
  }
  chosenIdx.reverse();

  // Prune redundant collinear/intermediate vertices without adding PVO exposure
  const prunedIdx: number[] = [chosenIdx[0]];
  let cursor = 0;
  while (cursor < chosenIdx.length - 1) {
    let furthest = cursor + 1;
    for (let k = chosenIdx.length - 1; k > cursor + 1; k--) {
      const nA = nodes[chosenIdx[cursor]];
      const nB = nodes[chosenIdx[k]];
      const ds = nB.s - nA.s;
      const edgeLen = Math.hypot(ds, nB.d - nA.d);
      if (edgeLen < 1 || ds / edgeLen < MIN_FORWARD_COS) continue;
      if (!isFlightPathAllowed(nA.coord.lat, nA.coord.lng, nB.coord.lat, nB.coord.lng).allowed) {
        continue;
      }
      const directBetween = scoreSegmentExposure(nA.s, nA.d, nB.s, nB.d, projectedPvos, safetyPadKm);
      if (directBetween.pvoKm <= 0.05) {
        furthest = k;
        break;
      }
    }
    prunedIdx.push(chosenIdx[furthest]);
    cursor = furthest;
  }

  return {
    points: prunedIdx.map((idx) => nodes[idx].coord),
    pvoExposureKm: expSum[END],
  };
}

/**
 * Generates 1-2 smooth forward corridor anchors sweeping into flanking oblasts so salvos
 * spread broadly across regions rather than queuing in a single-file zigzag snake.
 */
function buildOblastCorridorAnchors(
  origin: RouteCoord,
  firstTarget: RouteCoord,
  fanDeg: number,
  pvoCircles: ThreatPvoCircle[],
  maxRangeKm?: number,
): RouteCoord[] {
  if (Math.abs(fanDeg) < 3) return [];
  const plane = createLocalPlane(origin, firstTarget);
  if (!plane || plane.legLenKm < 28) return [];

  const L = plane.legLenKm;
  const clampedDeg = Math.max(-56, Math.min(56, fanDeg));
  const absRatio = Math.min(1, Math.abs(clampedDeg) / 56);
  const side = clampedDeg >= 0 ? 1 : -1;
  const peakLateralKm = Math.min(255, Math.max(24, L * 0.36 * absRatio)) * side;

  const nudgeClearOfPvo = (s: number, d: number): RouteCoord | null => {
    for (const dShift of [0, side * 32, -side * 32, side * 62, -side * 62]) {
      const pt = fromLocalSD(plane, s, d + dShift);
      if (!isCoordInsideAllowedAirspace(pt)) continue;
      const insidePvo = pvoCircles.some(
        (c) => haversineDistanceKm(pt.lat, pt.lng, c.lat, c.lng) <= c.radiusKm + 6,
      );
      if (!insidePvo) return pt;
    }
    return null;
  };

  for (const scale of [1.0, 0.78, 0.56, 0.36]) {
    const rawAnchors: RouteCoord[] = [];
    if (L < 220) {
      const pt = nudgeClearOfPvo(L * 0.44, peakLateralKm * scale);
      if (pt) rawAnchors.push(pt);
    } else {
      const pt1 = nudgeClearOfPvo(Math.max(28, L * 0.24), peakLateralKm * scale * 0.74);
      const pt2 = nudgeClearOfPvo(Math.min(L - 32, L * 0.58), peakLateralKm * scale);
      if (pt1 && pt2) {
        rawAnchors.push(pt1, pt2);
      } else if (pt1) {
        rawAnchors.push(pt1);
      } else if (pt2) {
        rawAnchors.push(pt2);
      }
    }
    if (rawAnchors.length === 0) continue;

    const chain = [origin, ...rawAnchors, firstTarget];
    let chainLegal = true;
    let chainKm = 0;
    for (let i = 0; i < chain.length - 1; i++) {
      if (!isFlightPathAllowed(chain[i].lat, chain[i].lng, chain[i + 1].lat, chain[i + 1].lng).allowed) {
        chainLegal = false;
        break;
      }
      chainKm += haversineDistanceKm(chain[i].lat, chain[i].lng, chain[i + 1].lat, chain[i + 1].lng);
    }
    if (!chainLegal) continue;
    if (maxRangeKm && chainKm > maxRangeKm * 0.88) continue;

    return rawAnchors;
  }
  return [];
}

/**
 * Computes an AI forward-only PVO-evasion path from `origin` through 1 or more `targets`.
 * - Spreads multi-missile / multi-launcher salvos broadly across neighboring oblasts along smooth forward arcs.
 * - Preserves every user-specified target coordinate in order.
 * - Moves strictly forward on every segment (never turns backward or snakes).
 * - If all forward paths are blocked by PVO or exceed `maxRangeKm`, cuts straight forward through PVO.
 */
export function computeAiEvadePvoRoute(
  origin: RouteCoord,
  targets: RouteCoord[],
  pvoCircles: ThreatPvoCircle[],
  maxRangeKm?: number,
  options?: AiRouteOptions,
): AiRoutePlanResult {
  if (targets.length === 0) {
    return { waypoints: [], clearOfPvo: true, directThroughPvo: false };
  }

  const fanAnchors =
    options?.initialFanDeg !== undefined
      ? buildOblastCorridorAnchors(origin, targets[0], options.initialFanDeg, pvoCircles, maxRangeKm)
      : [];

  const sequence = fanAnchors.length > 0 ? [...fanAnchors, ...targets] : targets;
  const preferSide =
    options?.preferSide ??
    (options?.initialFanDeg && Math.abs(options.initialFanDeg) >= 2
      ? options.initialFanDeg > 0
        ? 1
        : -1
      : undefined);

  const outWaypoints: RouteCoord[] = [];
  let totalExposureKm = 0;
  let directThroughAny = false;
  let prevAnchor = origin;

  for (const tgt of sequence) {
    const legalShell =
      resolveAirspaceBypassRoute(prevAnchor.lat, prevAnchor.lng, tgt.lat, tgt.lng) ?? [
        prevAnchor,
        tgt,
      ];

    for (let sIdx = 0; sIdx < legalShell.length - 1; sIdx++) {
      const subStart = legalShell[sIdx];
      const subEnd = legalShell[sIdx + 1];
      const subRes = planForwardSubLeg(
        subStart,
        subEnd,
        pvoCircles,
        preferSide,
        options?.spreadMarginKm ?? 0,
      );
      totalExposureKm += subRes.pvoExposureKm;
      if (subRes.points.length === 2 && subRes.pvoExposureKm > 0.5) {
        directThroughAny = true;
      }
      for (let k = 1; k < subRes.points.length; k++) {
        const pt = subRes.points[k];
        const last = outWaypoints[outWaypoints.length - 1];
        if (!last || haversineDistanceKm(last.lat, last.lng, pt.lat, pt.lng) > 0.4) {
          outWaypoints.push(pt);
        }
      }
    }
    prevAnchor = tgt;
  }

  // Range guard for limited-range munitions (e.g. KAB 75 km, Neptune 300 km)
  if (maxRangeKm && outWaypoints.length > 0) {
    let totalKm = 0;
    let cur = origin;
    for (const wp of outWaypoints) {
      totalKm += haversineDistanceKm(cur.lat, cur.lng, wp.lat, wp.lng);
      cur = wp;
    }
    if (totalKm > maxRangeKm * 0.97) {
      return {
        waypoints: targets.map((p) => ({ ...p })),
        clearOfPvo: false,
        directThroughPvo: true,
      };
    }
  }

  return {
    waypoints: outWaypoints.length > 0 ? outWaypoints : targets.map((p) => ({ ...p })),
    clearOfPvo: totalExposureKm <= 0.5,
    directThroughPvo: directThroughAny || totalExposureKm > 0.5,
  };
}

function measureChainExposureKm(
  origin: RouteCoord,
  waypoints: RouteCoord[],
  pvoCircles: ThreatPvoCircle[],
): number {
  let totalExp = 0;
  let cur = origin;
  for (const wp of waypoints) {
    const plane = createLocalPlane(cur, wp);
    if (plane && plane.legLenKm > 0.5) {
      const projected: ProjectedPvo[] = [];
      for (const c of pvoCircles) {
        const loc = toLocalSD(plane, c);
        if (loc.s < -c.radiusKm - 10 || loc.s > plane.legLenKm + c.radiusKm + 10) continue;
        projected.push({ s: loc.s, d: loc.d, radiusKm: c.radiusKm, weight: c.weight ?? 1 });
      }
      if (projected.length > 0) {
        totalExp += scoreSegmentExposure(0, 0, plane.legLenKm, 0, projected, 4).pvoKm;
      }
    }
    cur = wp;
  }
  return totalExp;
}

/**
 * Dynamic mid-flight forward PVO avoidance:
 * Scans upcoming segments within forward approach range (~280 km) against currently revealed PVOs.
 * When recon reveals a PVO on approach, reroutes cleanly around it without turning backward;
 * if the final destination itself is buried inside a PVO, still evades earlier en-route PVOs.
 */
export function computeDynamicMidFlightBypass(
  currentPos: RouteCoord,
  remainingWaypoints: RouteCoord[],
  pvoCircles: ThreatPvoCircle[],
  maxRangeKm?: number,
  remainingRangeKm?: number,
  preferSide?: -1 | 1,
  allowStraighten = false,
): RouteCoord[] | null {
  if (remainingWaypoints.length === 0) return null;

  const finalDest = remainingWaypoints[remainingWaypoints.length - 1];

  if (pvoCircles.length === 0) {
    if (!allowStraighten || remainingWaypoints.length < 2) return null;
    const directDist = haversineDistanceKm(currentPos.lat, currentPos.lng, finalDest.lat, finalDest.lng);
    let curChainKm = 0;
    let prev = currentPos;
    for (const wp of remainingWaypoints) {
      curChainKm += haversineDistanceKm(prev.lat, prev.lng, wp.lat, wp.lng);
      prev = wp;
    }
    if (
      curChainKm - directDist >= 6 &&
      (!remainingRangeKm || directDist <= remainingRangeKm) &&
      isFlightPathAllowed(currentPos.lat, currentPos.lng, finalDest.lat, finalDest.lng)
    ) {
      return [finalDest];
    }
    return null;
  }

  // Prune intermediate corridor waypoints (never the final destination) that sit inside a newly revealed PVO
  const cleanWps: RouteCoord[] = [];
  for (let i = 0; i < remainingWaypoints.length - 1; i++) {
    const wp = remainingWaypoints[i];
    if (haversineDistanceKm(currentPos.lat, currentPos.lng, wp.lat, wp.lng) < 4) continue;
    const insidePvo = pvoCircles.some(
      (c) => haversineDistanceKm(wp.lat, wp.lng, c.lat, c.lng) <= c.radiusKm + 6,
    );
    if (!insidePvo) {
      cleanWps.push(wp);
    }
  }
  cleanWps.push(finalDest);

  const forwardRef = createLocalPlane(currentPos, cleanWps[0]) ?? createLocalPlane(currentPos, finalDest);
  if (!forwardRef || forwardRef.legLenKm < 6) return null;

  // Scan upcoming route legs up to ~280 km ahead for any revealed PVO threat
  const APPROACH_LOOKAHEAD_KM = 280;
  let scannedKm = 0;
  let hitsAhead = false;
  let segStart = currentPos;

  for (const segEnd of cleanWps) {
    if (scannedKm >= APPROACH_LOOKAHEAD_KM) break;
    const segPlane = createLocalPlane(segStart, segEnd);
    if (segPlane && segPlane.legLenKm >= 4) {
      const checkLen = Math.min(segPlane.legLenKm, APPROACH_LOOKAHEAD_KM - scannedKm);
      for (const c of pvoCircles) {
        const destInsideThisCircle =
          haversineDistanceKm(finalDest.lat, finalDest.lng, c.lat, c.lng) <= c.radiusKm - 1.5;
        if (destInsideThisCircle) continue;

        const loc = toLocalSD(segPlane, c);
        if (loc.s < 2 || loc.s > checkLen + c.radiusKm) continue;
        const distToSeg = pointToSegmentDistKm(loc.s, loc.d, 0, 0, checkLen, 0);
        if (distToSeg <= c.radiusKm + 3) {
          hitsAhead = true;
          break;
        }
      }
      scannedKm += segPlane.legLenKm;
    }
    if (hitsAhead) break;
    segStart = segEnd;
  }

  if (!hitsAhead) {
    if (!allowStraighten || remainingWaypoints.length < 2) return null;
    const directExposure = measureChainExposureKm(currentPos, [finalDest], pvoCircles);
    const directDist = haversineDistanceKm(currentPos.lat, currentPos.lng, finalDest.lat, finalDest.lng);
    let curChainKm = 0;
    let prev = currentPos;
    for (const wp of remainingWaypoints) {
      curChainKm += haversineDistanceKm(prev.lat, prev.lng, wp.lat, wp.lng);
      prev = wp;
    }
    if (
      directExposure <= 0.1 &&
      curChainKm - directDist >= 6 &&
      (!remainingRangeKm || directDist <= remainingRangeKm) &&
      isFlightPathAllowed(currentPos.lat, currentPos.lng, finalDest.lat, finalDest.lng)
    ) {
      const locDirect = toLocalSD(forwardRef, finalDest);
      const lenDirect = Math.hypot(locDirect.s, locDirect.d);
      if (lenDirect >= 1 && locDirect.s / lenDirect >= 0.25) {
        return [finalDest];
      }
    }
    return null;
  }

  const replan = computeAiEvadePvoRoute(
    currentPos,
    cleanWps,
    pvoCircles,
    remainingRangeKm ?? maxRangeKm,
    preferSide ? { preferSide } : undefined,
  );

  if (!replan.clearOfPvo) {
    const rawExp = measureChainExposureKm(currentPos, cleanWps, pvoCircles);
    const replanExp = measureChainExposureKm(currentPos, replan.waypoints, pvoCircles);
    if (replanExp + 5 >= rawExp) {
      return null;
    }
  }

  // Ensure strictly forward transition vs current leg (never turns backward)
  const firstReplan = replan.waypoints[0];
  if (!firstReplan) return null;
  const locFirst = toLocalSD(forwardRef, firstReplan);
  const lenFirst = Math.hypot(locFirst.s, locFirst.d);
  if (lenFirst < 1 || locFirst.s / lenFirst < 0.25) {
    return null;
  }

  return replan.waypoints;
}
