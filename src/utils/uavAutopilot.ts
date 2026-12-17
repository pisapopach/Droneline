import type { AltitudeMode, MunitionId, MunitionSpec } from '../data/munitions';

export type UavFlightStatus =
  | 'LAUNCH'
  | 'CRUISE'
  | 'DIVING'
  | 'STALL'
  | 'ATTACK'
  | 'DETONATED';

export interface UavGeoPoint {
  lat: number;
  lng: number;
}

export interface UavAutopilotState {
  altitudeM: number;
  targetAltitudeM: number;
  speedKmh: number;
  targetSpeedKmh: number;
  vSpeedMps: number;
  pitchDeg: number;
  rollDeg: number;
  turnRateDegPerSec: number;
  turnRadiusM: number;
  status: UavFlightStatus;
  isStalled: boolean;
  stallPitchSeed: number;
  manualAltOverride: boolean;
  manualSpdOverride: boolean;
  crashed: boolean;
  crashReason?: 'stall' | 'dive' | 'impact';
  terminalDiveActive: boolean;
  antiAircraftSnakeActive: boolean;
}

export const UAV_MIN_STALL_SPEED_KMH = 115; // 32 m/s
export const UAV_STALL_RECOVERY_SPEED_KMH = 120;
export const UAV_CRUISE_SPEED_MIN_KMH = 170;
export const UAV_CRUISE_SPEED_MAX_KMH = 185;
export const UAV_MAX_PISTON_SPEED_KMH = 210;
export const UAV_MAX_DIVE_SPEED_KMH = 240;
export const UAV_MAX_ALTITUDE_M = 4500;
export const UAV_LAUNCH_PHASE_SEC = 15;

const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));

export function isFlyingWingAutopilotMunition(munition: MunitionSpec | MunitionId): boolean {
  if (typeof munition === 'string') {
    return (
      munition === 'shahed-136' ||
      munition === 'gerbera-warhead' ||
      munition === 'gerbera-foam' ||
      munition === 'gerbera-2' ||
      munition === 'gerbera-2-foam' ||
      munition === 'harpy-a1' ||
      munition === 'parodya' ||
      munition === 'lyutyi' ||
      munition === 'fp-1' ||
      munition === 'bober' ||
      munition === 'recon-drone' ||
      munition === 'orlan-recon'
    );
  }
  return munition.profile === 'prop-drone';
}

export function altitudeMetersToMode(altitudeM: number): AltitudeMode {
  if (altitudeM <= 75) return 'ultra-low';
  if (altitudeM <= 320) return 'low';
  return 'normal';
}

export function altitudeModeToDefaultMeters(
  altMode: AltitudeMode,
  isRecon = false,
): number {
  if (altMode === 'ultra-low') return 45;
  if (altMode === 'low') return 180;
  return isRecon ? 1450 : 1200;
}

export function createInitialUavAutopilot(
  spec: MunitionSpec,
  altMode: AltitudeMode,
): UavAutopilotState {
  const defaultCruiseKmh = spec.isRecon
    ? Math.max(135, Math.min(UAV_CRUISE_SPEED_MAX_KMH, spec.realSpeedKmh || 140))
    : clamp(spec.realSpeedKmh || 180, UAV_CRUISE_SPEED_MIN_KMH, UAV_CRUISE_SPEED_MAX_KMH);
  const startAltM = Number((3.5 + Math.random() * 1.5).toFixed(1));
  const targetAltM = altitudeModeToDefaultMeters(altMode, Boolean(spec.isRecon));

  return {
    altitudeM: startAltM,
    targetAltitudeM: targetAltM,
    speedKmh: 120,
    targetSpeedKmh: defaultCruiseKmh,
    vSpeedMps: 4.2,
    pitchDeg: 8,
    rollDeg: 0,
    turnRateDegPerSec: 0,
    turnRadiusM: 500,
    status: 'LAUNCH',
    isStalled: false,
    stallPitchSeed: Math.random(),
    manualAltOverride: false,
    manualSpdOverride: false,
    crashed: false,
    terminalDiveActive: false,
    antiAircraftSnakeActive: false,
  };
}

export interface StepUavAutopilotParams {
  simDt: number;
  ageSec: number;
  distToDestKm: number;
  desiredHeadingDeltaDeg: number;
  isRecon: boolean;
  isManualSteering: boolean;
  holdingClimbOrDescend: boolean;
}

export function stepUavAutopilot(
  uav: UavAutopilotState,
  params: StepUavAutopilotParams,
): void {
  const {
    simDt,
    ageSec,
    distToDestKm,
    desiredHeadingDeltaDeg,
    isRecon,
    isManualSteering,
    holdingClimbOrDescend,
  } = params;
  if (uav.crashed || simDt <= 0) return;

  // 1. Terminal shallow attack dive 2-3 km before target
  if (
    !isRecon &&
    !isManualSteering &&
    distToDestKm <= 2.8 &&
    ageSec >= 4.0 &&
    !uav.isStalled
  ) {
    uav.terminalDiveActive = true;
    if (!holdingClimbOrDescend) {
      uav.targetAltitudeM = 0;
    }
  } else if (distToDestKm > 3.2) {
    uav.terminalDiveActive = false;
  }

  const inLaunchPhase =
    ageSec < UAV_LAUNCH_PHASE_SEC && !uav.isStalled && !uav.terminalDiveActive;

  // 2. Speed & piston-engine throttle dynamics (cruise 170-185, piston max 210, dive max 240)
  const isActivelyDiving =
    uav.terminalDiveActive ||
    uav.pitchDeg <= -4 ||
    uav.vSpeedMps <= -3.5 ||
    uav.targetAltitudeM < uav.altitudeM - 25;

  const maxAllowedTargetSpd = isActivelyDiving
    ? UAV_MAX_DIVE_SPEED_KMH
    : UAV_MAX_PISTON_SPEED_KMH;
  if (!uav.manualSpdOverride && uav.terminalDiveActive) {
    uav.targetSpeedKmh = Math.max(uav.targetSpeedKmh, 224);
  }
  const effectiveTargetSpd = clamp(uav.targetSpeedKmh, 0, maxAllowedTargetSpd);

  if (uav.isStalled) {
    // Wing stalled: gravity pulls nose-down speed toward ~102 km/h if engine cut,
    // or engine thrust accelerates back above 120 km/h if player holds W / [SPD +].
    const stallTargetSpd = Math.max(effectiveTargetSpd, 96);
    if (stallTargetSpd > uav.speedKmh) {
      const recoveryRate = effectiveTargetSpd > UAV_STALL_RECOVERY_SPEED_KMH ? 18 : 7;
      uav.speedKmh = Math.min(stallTargetSpd, uav.speedKmh + recoveryRate * simDt);
    } else {
      uav.speedKmh = Math.max(stallTargetSpd, uav.speedKmh - 12 * simDt);
    }
  } else if (inLaunchPhase && !uav.manualSpdOverride) {
    // 0-15s catapult acceleration from 120 km/h to ~180 km/h
    const rampRate = 6.2;
    if (uav.speedKmh < effectiveTargetSpd) {
      uav.speedKmh = Math.min(effectiveTargetSpd, uav.speedKmh + rampRate * simDt);
    } else {
      uav.speedKmh = Math.max(effectiveTargetSpd, uav.speedKmh - 10 * simDt);
    }
  } else {
    const diveBonusKmh =
      uav.vSpeedMps < -3
        ? clamp((-uav.vSpeedMps - 2.5) * 3.0, 0, UAV_MAX_DIVE_SPEED_KMH - UAV_MAX_PISTON_SPEED_KMH)
        : 0;
    const goalSpd = clamp(
      effectiveTargetSpd + (effectiveTargetSpd >= 165 ? diveBonusKmh : 0),
      0,
      UAV_MAX_DIVE_SPEED_KMH,
    );
    const accelRate = goalSpd > uav.speedKmh ? 19 : effectiveTargetSpd <= 15 ? 16 : 14;
    const delta = goalSpd - uav.speedKmh;
    const step = Math.sign(delta) * Math.min(Math.abs(delta), accelRate * simDt);
    uav.speedKmh = clamp(uav.speedKmh + step, 0, UAV_MAX_DIVE_SPEED_KMH);
  }

  // 3. Stall entry (< 115 km/h) and recovery (> 120 km/h)
  if (ageSec > 1.4 && uav.speedKmh < UAV_MIN_STALL_SPEED_KMH) {
    uav.isStalled = true;
  } else if (uav.isStalled && uav.speedKmh > UAV_STALL_RECOVERY_SPEED_KMH && uav.altitudeM > 0) {
    uav.isStalled = false;
  }

  // 4. Vertical velocity (vSpeedMps) & pitch dynamics
  if (uav.isStalled) {
    // Elevator authority lost: nose pitches -20 to -45 deg, falls at -10 to -25 m/s
    const severity = clamp((UAV_MIN_STALL_SPEED_KMH - uav.speedKmh) / 60, 0, 1);
    const seedJitter = (uav.stallPitchSeed - 0.5) * 4;
    const targetStallPitch = clamp(-22 - 22 * severity + seedJitter, -45, -20);
    const targetStallVSpeed = clamp(-10.5 - 14.5 * severity, -25, -10);
    const vBlend = 1 - Math.exp(-simDt / 0.65);
    uav.pitchDeg += (targetStallPitch - uav.pitchDeg) * vBlend;
    uav.vSpeedMps += (targetStallVSpeed - uav.vSpeedMps) * vBlend;
  } else {
    const altErr = uav.targetAltitudeM - uav.altitudeM;
    let desiredVSpeed = 0;
    let desiredPitch = 0;

    if (uav.terminalDiveActive) {
      // Gentle shallow dive into target over final 2-3 km
      const remM = Math.max(40, distToDestKm * 1000);
      const speedMps = Math.max(35, uav.speedKmh / 3.6);
      const etaToTgtSec = Math.max(0.4, remM / speedMps);
      desiredVSpeed = clamp(-(uav.altitudeM / etaToTgtSec), -12, -3.5);
      desiredPitch = clamp((desiredVSpeed / 12) * 16, -18, -5);
    } else if (inLaunchPhase && altErr >= -8) {
      // Launch climb 3-5 m/s
      if (altErr > 2) {
        desiredVSpeed = clamp(3.0 + Math.min(2.0, altErr / 20), 3.0, 5.0);
        desiredPitch = clamp(4 + (desiredVSpeed - 3) * 2.5, 4, 11);
      } else {
        desiredVSpeed = clamp(altErr * 0.4, -2, 3);
        desiredPitch = clamp(altErr * 0.25, -2, 5);
      }
    } else if (altErr >= 0) {
      desiredVSpeed = clamp(altErr * 0.38, 0, 7.5);
      desiredPitch = clamp(desiredVSpeed * 1.6, 0, 14);
    } else {
      // Controlled descent max 8-12 m/s; sharp slam to 0-5 m builds full -12 m/s inertia
      const sharpSlam = uav.targetAltitudeM <= 5 && uav.altitudeM > 20;
      const maxDesc = sharpSlam ? 12.0 : Math.abs(altErr) > 60 ? 11.5 : 9.5;
      desiredVSpeed = clamp(altErr * (sharpSlam ? 0.65 : 0.42), -maxDesc, 0);
      desiredPitch = clamp(desiredVSpeed * 1.65, -22, 0);
    }

    // Finite elevator / pull-up G-load inertia: pulling out of a steep -12 m/s dive takes ~2.2 s
    const maxPullUpAccelMps2 = 5.4;
    const maxPushDownAccelMps2 = 8.5;
    const vDiff = desiredVSpeed - uav.vSpeedMps;
    const maxAccel = vDiff >= 0 ? maxPullUpAccelMps2 : maxPushDownAccelMps2;
    const vStep = Math.sign(vDiff) * Math.min(Math.abs(vDiff), maxAccel * simDt);
    uav.vSpeedMps += vStep;

    const pBlend = 1 - Math.exp(-simDt / 0.55);
    uav.pitchDeg += (desiredPitch - uav.pitchDeg) * pBlend;
  }

  uav.altitudeM += uav.vSpeedMps * simDt;

  // Ground collision & detonation condition (ALT <= 0 m after leaving launch rail)
  if (uav.altitudeM <= 0 && ageSec > 1.2) {
    uav.altitudeM = 0;
    uav.crashed = true;
    uav.crashReason = uav.isStalled
      ? 'stall'
      : uav.terminalDiveActive
        ? 'impact'
        : 'dive';
    uav.status = 'DETONATED';
    return;
  }
  uav.altitudeM = clamp(uav.altitudeM, 1.5, UAV_MAX_ALTITUDE_M);

  // 5. Realistic coordinated bank angle (25-30 deg) & physical angular turn rate (<= 3-5 deg/s)
  const targetRollDeg = clamp(desiredHeadingDeltaDeg * 1.45, -30, 30);
  const rollStep = clamp(targetRollDeg - uav.rollDeg, -34 * simDt, 34 * simDt);
  uav.rollDeg += rollStep;

  const airSpeedMps = Math.max(32, uav.speedKmh / 3.6);
  const absRollRad = (Math.abs(uav.rollDeg) * Math.PI) / 180;
  if (Math.abs(uav.rollDeg) >= 1.5) {
    const tanRoll = Math.tan(absRollRad);
    const rawTurnDegPerSec = ((9.81 * tanRoll) / airSpeedMps) * (180 / Math.PI);
    const cappedTurnMag = clamp(rawTurnDegPerSec, 0.4, 5.0);
    uav.turnRateDegPerSec = Math.sign(uav.rollDeg) * cappedTurnMag;
    uav.turnRadiusM = Math.round(
      clamp((airSpeedMps * airSpeedMps) / Math.max(0.5, 9.81 * tanRoll), 400, 620),
    );
  } else {
    uav.turnRateDegPerSec = 0;
    uav.turnRadiusM = 0;
  }

  // 6. Exact status enum
  if (uav.crashed) {
    uav.status = 'DETONATED';
  } else if (uav.isStalled) {
    uav.status = 'STALL';
  } else if (uav.terminalDiveActive) {
    uav.status = 'ATTACK';
  } else if (inLaunchPhase && uav.vSpeedMps > 0.35 && uav.targetAltitudeM >= uav.altitudeM - 10) {
    uav.status = 'LAUNCH';
  } else if (
    uav.vSpeedMps <= -3.5 ||
    uav.pitchDeg <= -6 ||
    uav.targetAltitudeM < uav.altitudeM - 25
  ) {
    uav.status = 'DIVING';
  } else {
    uav.status = 'CRUISE';
  }
}

export function getUavStatusLabel(
  status: UavFlightStatus,
  lang: 'ru' | 'uk' | 'en' = 'ru',
): string {
  if (lang === 'en') return status;
  if (lang === 'uk') {
    switch (status) {
      case 'LAUNCH':
        return 'Зліт';
      case 'CRUISE':
        return 'Політ';
      case 'DIVING':
        return 'Зниження';
      case 'STALL':
        return 'Звалювання';
      case 'ATTACK':
        return 'Атака';
      case 'DETONATED':
        return 'Детонація';
    }
  }
  switch (status) {
    case 'LAUNCH':
      return 'Взлёт';
    case 'CRUISE':
      return 'Полёт';
    case 'DIVING':
      return 'Снижение';
    case 'STALL':
      return 'Сваливание';
    case 'ATTACK':
      return 'Атака';
    case 'DETONATED':
      return 'Детонация';
  }
}

export function formatUavTelemetryLine(
  uav: UavAutopilotState,
  lang: 'ru' | 'uk' | 'en' = 'ru',
): string {
  const vRound = Math.round(uav.vSpeedMps);
  const vStr = vRound > 0 ? `+${vRound}` : `${vRound}`;
  const statusTxt = getUavStatusLabel(uav.status, lang);
  if (lang === 'en') {
    return `ALT: ${Math.round(uav.altitudeM)} m | TARGET_ALT: ${Math.round(uav.targetAltitudeM)} m | SPD: ${Math.round(uav.speedKmh)} km/h | TARGET_SPD: ${Math.round(uav.targetSpeedKmh)} km/h | V_SPD: ${vStr} m/s | STATUS: ${statusTxt}`;
  }
  if (lang === 'uk') {
    return `Висота: ${Math.round(uav.altitudeM)} м | Ціль вис.: ${Math.round(uav.targetAltitudeM)} м | Швидк.: ${Math.round(uav.speedKmh)} км/год | Ціль шв.: ${Math.round(uav.targetSpeedKmh)} км/год | Верт.: ${vStr} м/с | Статус: ${statusTxt}`;
  }
  return `Высота: ${Math.round(uav.altitudeM)} м | Цель выс.: ${Math.round(uav.targetAltitudeM)} м | Скор.: ${Math.round(uav.speedKmh)} км/ч | Цель ск.: ${Math.round(uav.targetSpeedKmh)} км/ч | Верт.: ${vStr} м/с | Статус: ${statusTxt}`;
}

function distKm(a: UavGeoPoint, b: UavGeoPoint): number {
  const R = 6371;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLng = ((b.lng - a.lng) * Math.PI) / 180;
  const la1 = (a.lat * Math.PI) / 180;
  const la2 = (b.lat * Math.PI) / 180;
  const s =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(la1) * Math.cos(la2) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  return 2 * R * Math.atan2(Math.sqrt(s), Math.sqrt(1 - s));
}

function interpPt(a: UavGeoPoint, b: UavGeoPoint, t: number): UavGeoPoint {
  return {
    lat: a.lat + (b.lat - a.lat) * t,
    lng: a.lng + (b.lng - a.lng) * t,
  };
}

function bearingDeg(a: UavGeoPoint, b: UavGeoPoint): number {
  const la1 = (a.lat * Math.PI) / 180;
  const la2 = (b.lat * Math.PI) / 180;
  const dLng = ((b.lng - a.lng) * Math.PI) / 180;
  const y = Math.sin(dLng) * Math.cos(la2);
  const x = Math.cos(la1) * Math.sin(la2) - Math.sin(la1) * Math.cos(la2) * Math.cos(dLng);
  return ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
}

function pointAheadKm(origin: UavGeoPoint, brgDeg: number, km: number): UavGeoPoint {
  const rad = (brgDeg * Math.PI) / 180;
  return {
    lat: origin.lat + (Math.cos(rad) * km) / 111.32,
    lng:
      origin.lng +
      (Math.sin(rad) * km) / (111.32 * Math.max(0.2, Math.cos((origin.lat * Math.PI) / 180))),
  };
}

/**
 * Smooths sharp polyline corners with quadratic Bezier curves starting ahead of each vertex
 * so there are zero "square" 90-degree turns on the spot.
 */
export function smoothPolylineBezierCorners(
  points: UavGeoPoint[],
  canPassSegment?: (a: UavGeoPoint, b: UavGeoPoint) => boolean,
  minLeadKm = 0.45,
): UavGeoPoint[] {
  if (points.length <= 2) return points.map((p) => ({ ...p }));

  const out: UavGeoPoint[] = [{ ...points[0] }];
  for (let i = 1; i < points.length - 1; i++) {
    const prev = points[i - 1];
    const curr = points[i];
    const next = points[i + 1];
    const lenIn = distKm(prev, curr);
    const lenOut = distKm(curr, next);

    if (lenIn < 0.8 || lenOut < 0.8) {
      out.push({ ...curr });
      continue;
    }

    const brgIn = bearingDeg(prev, curr);
    const brgOut = bearingDeg(curr, next);
    const delta = Math.abs((((brgOut - brgIn) + 540) % 360) - 180);
    if (delta < 8) {
      out.push({ ...curr });
      continue;
    }

    const desiredLeadKm = Math.max(minLeadKm, Math.min(lenIn * 0.34, lenOut * 0.34, 16));
    let arcAccepted = false;

    for (const scale of [1, 0.55, 0.25]) {
      const leadKm = Math.min(lenIn * 0.42, lenOut * 0.42, desiredLeadKm * scale);
      if (leadKm < 0.3) continue;
      const pEntry = interpPt(curr, prev, leadKm / lenIn);
      const pExit = interpPt(curr, next, leadKm / lenOut);
      const arcPts: UavGeoPoint[] = [];
      const steps = 5;
      for (let s = 0; s <= steps; s++) {
        const t = s / steps;
        const omt = 1 - t;
        arcPts.push({
          lat: omt * omt * pEntry.lat + 2 * omt * t * curr.lat + t * t * pExit.lat,
          lng: omt * omt * pEntry.lng + 2 * omt * t * curr.lng + t * t * pExit.lng,
        });
      }
      let valid = true;
      if (canPassSegment) {
        let prevCheck = out[out.length - 1];
        for (const ap of arcPts) {
          if (!canPassSegment(prevCheck, ap)) {
            valid = false;
            break;
          }
          prevCheck = ap;
        }
      }
      if (valid) {
        for (const ap of arcPts) {
          const last = out[out.length - 1];
          if (!last || distKm(last, ap) > 0.2) {
            out.push(ap);
          }
        }
        arcAccepted = true;
        break;
      }
    }

    if (!arcAccepted) {
      out.push({ ...curr });
    }
  }
  const finalPt = points[points.length - 1];
  const last = out[out.length - 1];
  if (!last || distKm(last, finalPt) > 0.05) {
    out.push({ ...finalPt });
  }
  return out;
}

/**
 * Ensures a flying-wing UAV route has 4-7 winding waypoints avoiding PVO when needed,
 * plus an anti-aircraft snake weave 10-15 km before target ending 2.8 km out for terminal dive.
 */
export function buildCurvedWindingUavRoute(
  rawPoints: UavGeoPoint[],
  options: {
    canPassSegment: (a: UavGeoPoint, b: UavGeoPoint) => boolean;
    isNearPvo: (pt: UavGeoPoint) => boolean;
    addWindingBends?: boolean;
    addTerminalSnake?: boolean;
    preferSide?: -1 | 1;
    maxRangeKm?: number;
  },
): UavGeoPoint[] {
  if (rawPoints.length < 2) return rawPoints.map((p) => ({ ...p }));

  let working = rawPoints.map((p) => ({ ...p }));
  let totalKm = 0;
  for (let i = 0; i < working.length - 1; i++) {
    totalKm += distKm(working[i], working[i + 1]);
  }

  const sideSign = options.preferSide ?? (Math.random() < 0.5 ? 1 : -1);

  // Add gentle intermediate winding waypoints if route has < 4 waypoints & distance >= 32 km
  if (options.addWindingBends && working.length < 4 && totalKm >= 32) {
    const start = working[0];
    const dest = working[working.length - 1];
    const targetMids = totalKm >= 110 ? 3 : 2; // total 4-5 waypoints
    const newChain: UavGeoPoint[] = [start];
    const baseBrg = bearingDeg(start, dest);

    for (let k = 1; k <= targetMids; k++) {
      const frac = k / (targetMids + 1);
      const anchor = interpPt(start, dest, frac);
      const waveSign = k % 2 === 1 ? sideSign : -sideSign;
      const ampKm = Math.min(18, Math.max(4.5, totalKm * 0.075));
      let added: UavGeoPoint | null = null;
      for (const mult of [1, -0.8, 0.5, -0.35]) {
        const cand = pointAheadKm(
          anchor,
          (baseBrg + (waveSign * mult >= 0 ? 90 : -90) + 360) % 360,
          Math.abs(ampKm * mult),
        );
        const prev = newChain[newChain.length - 1];
        if (
          !options.isNearPvo(cand) &&
          options.canPassSegment(prev, cand) &&
          (k < targetMids || options.canPassSegment(cand, dest))
        ) {
          added = cand;
          break;
        }
      }
      if (added) newChain.push(added);
    }
    newChain.push(dest);
    if (newChain.length >= 3) {
      let candKm = 0;
      for (let i = 0; i < newChain.length - 1; i++) {
        candKm += distKm(newChain[i], newChain[i + 1]);
      }
      if (!options.maxRangeKm || candKm <= options.maxRangeKm * 0.94) {
        working = newChain;
        totalKm = candKm;
      }
    }
  }

  // Insert anti-aircraft snake (10-15 km before target, ending ~3 km before target for dive)
  if (options.addTerminalSnake && totalKm >= 26 && working.length >= 2) {
    const prevAnchor = working[working.length - 2];
    const dest = working[working.length - 1];
    const finalLegKm = distKm(prevAnchor, dest);
    if (finalLegKm >= 22) {
      const snakeOffsetsKm = [14.0, 9.0, 4.5, 2.7];
      const snakeLateralSigns = [sideSign, -sideSign, sideSign * 0.7, 0];
      const snakePts: UavGeoPoint[] = [];
      const legBrg = bearingDeg(prevAnchor, dest);
      let chainOk = true;
      let prevCheck = prevAnchor;

      for (let idx = 0; idx < snakeOffsetsKm.length; idx++) {
        const dBack = snakeOffsetsKm[idx];
        const t = clamp(1 - dBack / finalLegKm, 0.15, 0.96);
        const basePt = interpPt(prevAnchor, dest, t);
        const latOffsetKm = snakeLateralSigns[idx] === 0 ? 0 : 2.1;
        const cand =
          latOffsetKm > 0
            ? pointAheadKm(
                basePt,
                (legBrg + (snakeLateralSigns[idx] >= 0 ? 90 : -90) + 360) % 360,
                latOffsetKm,
              )
            : basePt;
        if (!options.canPassSegment(prevCheck, cand)) {
          chainOk = false;
          break;
        }
        snakePts.push(cand);
        prevCheck = cand;
      }

      if (chainOk && options.canPassSegment(prevCheck, dest)) {
        const candidate = [...working.slice(0, -1), ...snakePts, dest];
        let candLen = 0;
        for (let i = 0; i < candidate.length - 1; i++) {
          candLen += distKm(candidate[i], candidate[i + 1]);
        }
        if (!options.maxRangeKm || candLen <= options.maxRangeKm * 0.96) {
          working = candidate;
        }
      }
    }
  }

  return smoothPolylineBezierCorners(working, options.canPassSegment, 0.45);
}

/**
 * Pure Pursuit lookahead point along a waypoint chain from the current drone position.
 */
export function computePurePursuitGoal(
  pos: UavGeoPoint,
  waypoints: UavGeoPoint[],
  segIndex: number,
  lookaheadKm: number,
): { goal: UavGeoPoint; nextSegIndex: number } {
  if (waypoints.length === 0) return { goal: pos, nextSegIndex: 0 };
  if (waypoints.length === 1) return { goal: waypoints[0], nextSegIndex: 0 };

  let idx = clamp(segIndex, 0, waypoints.length - 2);
  // Advance segment index monotonically when close to the current target vertex
  while (idx < waypoints.length - 2) {
    const curTarget = waypoints[idx + 1];
    if (distKm(pos, curTarget) <= Math.max(0.45, lookaheadKm * 0.85)) {
      idx += 1;
    } else {
      break;
    }
  }

  // Walk ahead from current position along remaining segments by lookaheadKm
  let rem = lookaheadKm;
  let cursor = pos;
  for (let i = idx + 1; i < waypoints.length; i++) {
    const wp = waypoints[i];
    const d = distKm(cursor, wp);
    if (d >= rem && d > 1e-4) {
      return { goal: interpPt(cursor, wp, rem / d), nextSegIndex: idx };
    }
    rem -= d;
    cursor = wp;
  }

  return { goal: waypoints[waypoints.length - 1], nextSegIndex: idx };
}
