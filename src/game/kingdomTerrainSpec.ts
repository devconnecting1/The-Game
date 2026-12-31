import { CLOUD_CLUSTERS, computeCloudOpacity, REGION_STREET_LAMPS } from './dayNightCycle';
import { hash2, KPAL, type PartBuilder, type RGB } from './sceneTypes';

interface RoadTrim {
  curb: number;
  surf: number;
  cent: number;
}

const ZERO_TRIM: RoadTrim = { curb: 0, surf: 0, cent: 0 };
/** Exact edge-to-edge trim matching addPlotFoundation's 0.7-step layers (curb/base/top). */
const FOUND_JOIN_TRIM: RoadTrim = { curb: 0, surf: -0.7, cent: -1.4 };

export interface PlotFoundationDef {
  id: string;
  x: number;
  z: number;
  w: number;
  d: number;
  entranceSide: 'south' | 'north' | 'east' | 'west';
}

/**
 * Single source of truth for stepped stone foundation courtyards under ALL 22 plots
 * (matches KeepPlaza y = 0.05..0.11..0.17..0.20 layer stack & road curb width 0.7).
 */
export const PLOT_FOUNDATIONS: PlotFoundationDef[] = [
  { id: 'centro', x: 0, z: 0, w: 25.0, d: 27.6, entranceSide: 'south' },
  { id: 'cozinha', x: -29, z: -16, w: 17.4, d: 14.6, entranceSide: 'south' },
  { id: 'casa1', x: 8, z: -31.6, w: 15.6, d: 12.2, entranceSide: 'south' },
  { id: 'casa2', x: 32, z: -18, w: 15.6, d: 12.8, entranceSide: 'south' },
  { id: 'moinho', x: -44, z: -50, w: 15.6, d: 12.6, entranceSide: 'south' },
  { id: 'salao', x: 0, z: -56, w: 25.6, d: 18.2, entranceSide: 'south' },
  { id: 'serraria', x: 42, z: -54, w: 17.4, d: 15.0, entranceSide: 'south' },
  { id: 'fundicao', x: 64, z: -24, w: 20.6, d: 17.2, entranceSide: 'south' },
  { id: 'quartel', x: -54, z: -16, w: 17.0, d: 14.6, entranceSide: 'south' },
  { id: 'casa3', x: -50, z: 18, w: 15.6, d: 13.0, entranceSide: 'south' },
  { id: 'casa4', x: -32, z: 42, w: 15.6, d: 13.0, entranceSide: 'north' },
  { id: 'torre1', x: 4, z: 44, w: 11.0, d: 11.0, entranceSide: 'east' },
  { id: 'torre2', x: -24, z: 18, w: 11.0, d: 11.0, entranceSide: 'north' },
  { id: 'torre3', x: 34, z: 22, w: 11.0, d: 11.0, entranceSide: 'west' },
  { id: 'torre4', x: -22, z: -56, w: 11.0, d: 11.0, entranceSide: 'south' },
  { id: 'torre5', x: 22, z: -56, w: 11.0, d: 11.0, entranceSide: 'south' },
  { id: 'terreno1', x: 2, z: 118, w: 20.8, d: 17.6, entranceSide: 'south' },
  { id: 'terreno2', x: 26, z: 118, w: 20.8, d: 17.6, entranceSide: 'south' },
  { id: 'terreno3', x: 14, z: 148, w: 20.8, d: 17.6, entranceSide: 'north' },
  { id: 'terreno4', x: 82, z: 118, w: 20.8, d: 17.6, entranceSide: 'south' },
  { id: 'terreno5', x: 106, z: 118, w: 20.8, d: 17.6, entranceSide: 'south' },
  { id: 'terreno6', x: 94, z: 148, w: 20.8, d: 17.6, entranceSide: 'north' },
  { id: 'placar', x: -96, z: 118, w: 20.0, d: 17.6, entranceSide: 'south' },
  { id: 'alianca', x: -54, z: 118, w: 22.0, d: 17.6, entranceSide: 'south' },
];

function addPlotFoundation(b: PartBuilder, f: PlotFoundationDef): void {
  if (f.id === 'centro') return; // emitted explicitly as KeepPlaza with 1.0 step framing
  b.boxOn(`${f.id}FoundCurb`, f.x, 0.05, f.z, f.w, 0.06, f.d, KPAL.pathMid, 'smoothPlastic', {
    canCollide: false,
  });
  b.boxOn(
    `${f.id}FoundBase`,
    f.x,
    0.11,
    f.z,
    f.w - 1.4,
    0.06,
    f.d - 1.4,
    KPAL.apronDark,
    'smoothPlastic',
    { canCollide: false }
  );
  b.boxOn(
    `${f.id}FoundTop`,
    f.x,
    0.17,
    f.z,
    f.w - 2.8,
    0.03,
    f.d - 2.8,
    KPAL.apronStone,
    'smoothPlastic',
    { canCollide: false }
  );
}

function halfSizes(width: number): RoadTrim {
  return {
    curb: width / 2 + 0.7,
    surf: width / 2,
    cent: Math.max(1.2, width * 0.56) / 2,
  };
}

/**
 * Flush-trimmed 3-layer zero-Z-fighting axis-aligned road segment:
 *   Layer 0 (y 0.05..0.11): soft dirt curb shoulder (width + 1.4)
 *   Layer 1 (y 0.11..0.17): main packed sandy-earth surface (width)
 *   Layer 2 (y 0.17..0.20): continuous sunlit center track (width * 0.56)
 * Positive start/end trim values shorten a layer flush against a perpendicular main road;
 * negative trim values extend a layer around a 90° L-corner cleanly with ZERO overlap!
 */
function addAxisRoad(
  b: PartBuilder,
  x1: number,
  z1: number,
  x2: number,
  z2: number,
  width: number,
  name = 'Road',
  opts?: {
    cobblestone?: boolean;
    startTrim?: RoadTrim;
    endTrim?: RoadTrim;
  }
): void {
  const dx = x2 - x1;
  const dz = z2 - z1;
  const rawLen = Math.hypot(dx, dz);
  if (rawLen < 0.2) return;
  const ux = dx / rawLen;
  const uz = dz / rawLen;
  const horiz = Math.abs(dx) >= Math.abs(dz);
  const st = opts?.startTrim ?? ZERO_TRIM;
  const et = opts?.endTrim ?? ZERO_TRIM;

  const emitLayer = (
    suffix: string,
    yBottom: number,
    height: number,
    layerWidth: number,
    color: RGB,
    tStart: number,
    tEnd: number
  ) => {
    const len = rawLen - tStart - tEnd;
    if (len < 0.05) return;
    const mid = tStart + len / 2;
    const cx = x1 + ux * mid;
    const cz = z1 + uz * mid;
    const sx = horiz ? len : layerWidth;
    const sz = horiz ? layerWidth : len;
    b.boxOn(`${name}${suffix}`, cx, yBottom, cz, sx, height, sz, color, 'smoothPlastic', {
      canCollide: false,
    });
  };

  const h = halfSizes(width);
  emitLayer('Curb', 0.05, 0.06, h.curb * 2, KPAL.pathMid, st.curb, et.curb);
  emitLayer('Surface', 0.11, 0.06, h.surf * 2, KPAL.pathBase, st.surf, et.surf);
  emitLayer('Center', 0.17, 0.03, h.cent * 2, KPAL.pathLight, st.cent, et.cent);

  if (opts?.cobblestone) {
    const usableStart = st.cent + 1.5;
    const usableEnd = rawLen - et.cent - 1.5;
    const usableLen = usableEnd - usableStart;
    if (usableLen >= 4) {
      const px = -uz;
      const pz = ux;
      const count = Math.floor(usableLen / 4.8);
      for (let i = 1; i <= count; i++) {
        const dist = usableStart + (i / (count + 1)) * usableLen;
        const side = i % 2 === 0 ? 0.72 : -0.72;
        const sx = x1 + ux * dist + px * side;
        const sz = z1 + uz * dist + pz * side;
        b.boxOn(
          'RoadStone',
          sx,
          0.2,
          sz,
          horiz ? 2.0 : 1.35,
          0.025,
          horiz ? 1.35 : 2.0,
          i % 3 === 0 ? KPAL.apronDark : KPAL.apronStone,
          'smoothPlastic',
          { canCollide: false }
        );
      }
    }
  }
}

/**
 * Clean 3-layer angled road segment (with optional tiny yLift to eliminate coplanar Z-fighting
 * at non-orthogonal diagonal bends without visible stepping from strategy camera height).
 */
function addRoadSegment(
  b: PartBuilder,
  x1: number,
  z1: number,
  x2: number,
  z2: number,
  width: number,
  name = 'Road',
  cobblestone = false,
  yLift = 0
): void {
  const dx = x2 - x1;
  const dz = z2 - z1;
  const len = Math.hypot(dx, dz);
  if (len < 0.4) return;
  const cx = (x1 + x2) / 2;
  const cz = (z1 + z2) / 2;
  const yaw = -Math.atan2(dz, dx);

  b.boxOn(`${name}Curb`, cx, 0.05 + yLift, cz, len, 0.055, width + 1.4, KPAL.pathMid, 'smoothPlastic', {
    rotation: [0, yaw, 0],
    canCollide: false,
  });
  b.boxOn(`${name}Surface`, cx, 0.11 + yLift, cz, len, 0.055, width, KPAL.pathBase, 'smoothPlastic', {
    rotation: [0, yaw, 0],
    canCollide: false,
  });
  b.boxOn(
    `${name}Center`,
    cx,
    0.17 + yLift,
    cz,
    len,
    0.026,
    Math.max(1.2, width * 0.56),
    KPAL.pathLight,
    'smoothPlastic',
    {
      rotation: [0, yaw, 0],
      canCollide: false,
    }
  );

  if (cobblestone && len >= 6) {
    const ux = dx / len;
    const uz = dz / len;
    const px = -uz;
    const pz = ux;
    const count = Math.floor(len / 4.8);
    for (let i = 1; i <= count; i++) {
      const dist = (i / (count + 1)) * len;
      const side = i % 2 === 0 ? 0.72 : -0.72;
      const sx = x1 + ux * dist + px * side;
      const sz = z1 + uz * dist + pz * side;
      b.boxOn(
        'RoadStone',
        sx,
        0.2 + yLift,
        sz,
        2.0,
        0.024,
        1.35,
        i % 3 === 0 ? KPAL.apronDark : KPAL.apronStone,
        'smoothPlastic',
        { rotation: [0, yaw, 0], canCollide: false }
      );
    }
  }
}

/** Single-box rotated miter cap (replaces double stacked squares that Z-fight with themselves!). */
function addSingleRoadCap(
  b: PartBuilder,
  name: string,
  x: number,
  z: number,
  width: number,
  yaw: number,
  yLift = 0
): void {
  const h = halfSizes(width);
  const sCurb = h.curb * 1.98;
  const sSurf = h.surf * 1.98;
  const sCent = h.cent * 1.98;
  b.boxOn(`${name}Joint`, x, 0.05 + yLift, z, sCurb, 0.055, sCurb, KPAL.pathMid, 'smoothPlastic', {
    rotation: [0, yaw, 0],
    canCollide: false,
  });
  b.boxOn(`${name}JointTop`, x, 0.11 + yLift, z, sSurf, 0.055, sSurf, KPAL.pathBase, 'smoothPlastic', {
    rotation: [0, yaw, 0],
    canCollide: false,
  });
  b.boxOn(`${name}JointHi`, x, 0.17 + yLift, z, sCent, 0.026, sCent, KPAL.pathLight, 'smoothPlastic', {
    rotation: [0, yaw, 0],
    canCollide: false,
  });
}

/** Diagonal polyline using non-competing micro-staggered caps & segments (zero Z-fighting!). */
function addRoadPolyline(
  b: PartBuilder,
  pts: Array<[number, number]>,
  width: number,
  name: string,
  cobblestone = false
): void {
  for (let i = 0; i < pts.length - 1; i++) {
    const lift = i % 2 === 0 ? 0 : 0.004;
    addRoadSegment(b, pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], width, name, cobblestone, lift);
  }
  for (let i = 1; i < pts.length - 1; i++) {
    const [vx, vz] = pts[i];
    const [px, pz] = pts[i - 1];
    const [nx, nz] = pts[i + 1];
    const a1 = Math.atan2(vz - pz, vx - px);
    const a2 = Math.atan2(nz - vz, nx - vx);
    const avgYaw = -(a1 + a2) / 2;
    addSingleRoadCap(b, name, vx, vz, width, avgYaw, 0.006);
  }
}

/** Stylized tall conifer pine tree (layered emerald tiers with flared trunk base). */
export function addPineTree(
  b: PartBuilder,
  x: number,
  z: number,
  scale = 1,
  baseY = 0,
  yaw = 0
): void {
  const s = scale;
  b.boxOn('PineRoot', x, baseY, z, 2.0 * s, 0.85 * s, 2.0 * s, KPAL.trunkDark, 'smoothPlastic', {
    rotation: [0, yaw + 0.3, 0],
  });
  b.boxOn('PineTrunk', x, baseY + 0.4 * s, z, 1.3 * s, 4.4 * s, 1.3 * s, KPAL.trunkMid);
  b.boxOn(
    'PineT1',
    x,
    baseY + 3.5 * s,
    z,
    5.8 * s,
    3.1 * s,
    5.8 * s,
    KPAL.pineDark,
    'smoothPlastic',
    {
      rotation: [0, yaw + 0.28, 0],
    }
  );
  b.boxOn(
    'PineT2',
    x,
    baseY + 6.1 * s,
    z,
    4.6 * s,
    2.9 * s,
    4.6 * s,
    KPAL.pineMid,
    'smoothPlastic',
    {
      rotation: [0, yaw - 0.22, 0],
    }
  );
  b.boxOn(
    'PineT3',
    x,
    baseY + 8.6 * s,
    z,
    3.4 * s,
    2.6 * s,
    3.4 * s,
    KPAL.pineLight,
    'smoothPlastic',
    {
      rotation: [0, yaw + 0.42, 0],
    }
  );
  b.boxOn(
    'PineTip',
    x,
    baseY + 10.9 * s,
    z,
    1.85 * s,
    2.2 * s,
    1.85 * s,
    KPAL.grassBright,
    'smoothPlastic',
    { rotation: [0, yaw, 0] }
  );
}

/** Broad leafy oak tree with sturdy trunk & asymmetric multi-lobed emerald canopy. */
function addOakTree(b: PartBuilder, x: number, z: number, scale = 1, baseY = 0, yaw = 0): void {
  const s = scale;
  const c = Math.cos(yaw);
  const sn = Math.sin(yaw);
  const lx = (ox: number, oz: number) => x + ox * c + oz * sn;
  const lz = (ox: number, oz: number) => z - ox * sn + oz * c;

  b.boxOn('OakRoot', x, baseY, z, 2.3 * s, 0.9 * s, 2.3 * s, KPAL.trunkDark, 'smoothPlastic', {
    rotation: [0, yaw, 0],
  });
  b.boxOn('OakTrunk', x, baseY + 0.5 * s, z, 1.55 * s, 5.2 * s, 1.55 * s, KPAL.trunkMid);
  // Central lush crown
  b.boxOn(
    'OakCanopyMain',
    x,
    baseY + 4.9 * s,
    z,
    6.4 * s,
    4.0 * s,
    6.2 * s,
    KPAL.oakCanopyDark,
    'smoothPlastic',
    { rotation: [0, yaw + 0.15, 0] }
  );
  b.boxOn(
    'OakCanopyTop',
    lx(0.4 * s, -0.3 * s),
    baseY + 7.7 * s,
    lz(0.4 * s, -0.3 * s),
    4.6 * s,
    2.7 * s,
    4.4 * s,
    KPAL.oakCanopyLight,
    'smoothPlastic',
    { rotation: [0, yaw - 0.3, 0] }
  );
  // Side overlapping foliage lobes for natural organic silhouette
  b.boxOn(
    'OakLobeA',
    lx(-2.2 * s, 1.2 * s),
    baseY + 4.4 * s,
    lz(-2.2 * s, 1.2 * s),
    4.0 * s,
    3.0 * s,
    3.8 * s,
    KPAL.oakCanopyMid,
    'smoothPlastic',
    { rotation: [0, yaw + 0.45, 0] }
  );
  b.boxOn(
    'OakLobeB',
    lx(2.1 * s, 1.0 * s),
    baseY + 5.2 * s,
    lz(2.1 * s, 1.0 * s),
    3.8 * s,
    2.9 * s,
    3.6 * s,
    KPAL.oakCanopyMid,
    'smoothPlastic',
    { rotation: [0, yaw - 0.4, 0] }
  );
}

/** Golden autumn birch tree with slender cream trunk and sunlit amber foliage. */
function addBirchTree(b: PartBuilder, x: number, z: number, scale = 1, baseY = 0, yaw = 0): void {
  const s = scale;
  b.boxOn('BirchTrunk', x, baseY, z, 1.0 * s, 5.8 * s, 1.0 * s, KPAL.birchBark, 'smoothPlastic', {
    rotation: [0, yaw, 0],
  });
  b.boxOn('BirchBarkBand', x, baseY + 2.4 * s, z, 1.08 * s, 0.45 * s, 1.08 * s, KPAL.rockDark);
  b.boxOn(
    'BirchCrownLow',
    x,
    baseY + 4.7 * s,
    z,
    5.0 * s,
    3.3 * s,
    4.8 * s,
    KPAL.birchGoldDark,
    'smoothPlastic',
    { rotation: [0, yaw + 0.25, 0] }
  );
  b.boxOn(
    'BirchCrownMid',
    x + 0.35 * s,
    baseY + 7.2 * s,
    z - 0.2 * s,
    3.9 * s,
    2.6 * s,
    3.8 * s,
    KPAL.birchGoldLight,
    'smoothPlastic',
    { rotation: [0, yaw - 0.35, 0] }
  );
  b.boxOn(
    'BirchCrownTip',
    x - 0.2 * s,
    baseY + 9.2 * s,
    z + 0.2 * s,
    2.2 * s,
    1.7 * s,
    2.2 * s,
    KPAL.wheatLight,
    'smoothPlastic',
    { rotation: [0, yaw + 0.5, 0] }
  );
}

/** Tall slender evergreen cypress accent framing foothills, cliff joints & paths. */
function addCypressTree(b: PartBuilder, x: number, z: number, scale = 1, baseY = 0): void {
  const s = scale;
  b.boxOn('CypressTrunk', x, baseY, z, 0.9 * s, 2.2 * s, 0.9 * s, KPAL.trunkDark);
  b.boxOn('CypressLow', x, baseY + 1.8 * s, z, 2.9 * s, 4.4 * s, 2.9 * s, KPAL.cypressDark);
  b.boxOn(
    'CypressMid',
    x,
    baseY + 5.6 * s,
    z,
    2.3 * s,
    4.0 * s,
    2.3 * s,
    KPAL.cypressMid,
    'smoothPlastic',
    { rotation: [0, 0.35, 0] }
  );
  b.boxOn('CypressTip', x, baseY + 9.2 * s, z, 1.3 * s, 2.6 * s, 1.3 * s, KPAL.pineMid);
}

/** Multi-bump garden shrub / wild hedge with optional subtle blossoms. */
function addShrub(
  b: PartBuilder,
  x: number,
  z: number,
  scale = 1,
  baseY = 0,
  flowerColor?: RGB
): void {
  const s = scale;
  b.boxOn('ShrubBase', x, baseY, z, 3.1 * s, 1.45 * s, 2.7 * s, KPAL.shrubDark, 'smoothPlastic', {
    rotation: [0, 0.28, 0],
  });
  b.boxOn(
    'ShrubTop',
    x + 0.45 * s,
    baseY + 0.75 * s,
    z - 0.25 * s,
    2.2 * s,
    1.1 * s,
    2.0 * s,
    KPAL.shrubMid,
    'smoothPlastic',
    {
      rotation: [0, -0.35, 0],
    }
  );
  if (flowerColor) {
    b.boxOn(
      'ShrubBloomA',
      x - 0.6 * s,
      baseY + 1.35 * s,
      z + 0.4 * s,
      0.55 * s,
      0.45 * s,
      0.55 * s,
      flowerColor,
      'smoothPlastic',
      { canCollide: false }
    );
    b.boxOn(
      'ShrubBloomB',
      x + 0.8 * s,
      baseY + 1.65 * s,
      z - 0.35 * s,
      0.5 * s,
      0.4 * s,
      0.5 * s,
      flowerColor,
      'smoothPlastic',
      { canCollide: false }
    );
  }
}

/** Lightweight multi-blade low-poly grass tuft (uncollidable, unshadowed, varied heights & greens). */
function addGrassTuft(
  b: PartBuilder,
  x: number,
  z: number,
  scale = 1,
  baseY = 0.04,
  yaw = 0,
  seed = 1
): void {
  const s = scale;
  const tones: RGB[] = [
    [0.34, 0.56, 0.25],
    [0.41, 0.62, 0.28],
    [0.3, 0.5, 0.24],
    [0.48, 0.65, 0.3],
  ];
  const colA = tones[Math.abs(seed) % tones.length];
  const colB = tones[Math.abs(seed + 1) % tones.length];
  const c = Math.cos(yaw);
  const sn = Math.sin(yaw);
  const lx = (ox: number, oz: number) => x + ox * c + oz * sn;
  const lz = (ox: number, oz: number) => z - ox * sn + oz * c;

  b.boxOn('GrassTuftA', lx(-0.38 * s, 0.04 * s), baseY, lz(-0.38 * s, 0.04 * s), 0.34 * s, 1.32 * s, 0.3 * s, colA, 'smoothPlastic', {
    rotation: [0.18, yaw + 0.25, -0.26],
    canCollide: false,
  });
  b.boxOn('GrassTuftB', lx(0.34 * s, -0.22 * s), baseY, lz(0.34 * s, -0.22 * s), 0.32 * s, 1.62 * s, 0.3 * s, colB, 'smoothPlastic', {
    rotation: [-0.16, yaw - 0.32, 0.22],
    canCollide: false,
  });
  b.boxOn('GrassTuftC', lx(0.06 * s, 0.38 * s), baseY, lz(0.06 * s, 0.38 * s), 0.3 * s, 1.1 * s, 0.28 * s, colA, 'smoothPlastic', {
    rotation: [0.24, yaw + 0.72, 0.1],
    canCollide: false,
  });
  b.boxOn('GrassTuftD', lx(-0.08 * s, -0.34 * s), baseY, lz(-0.08 * s, -0.34 * s), 0.28 * s, 1.24 * s, 0.26 * s, colB, 'smoothPlastic', {
    rotation: [-0.22, yaw + 1.1, -0.14],
    canCollide: false,
  });
  b.boxOn('GrassTuftE', lx(0.02 * s, 0.02 * s), baseY, lz(0.02 * s, 0.02 * s), 0.32 * s, 1.48 * s, 0.28 * s, colB, 'smoothPlastic', {
    rotation: [0.06, yaw - 0.1, 0.05],
    canCollide: false,
  });
}

/** Layered low-poly woodland fern rosette framing rocks, trees, and lawn edges. */
function addMeadowFern(
  b: PartBuilder,
  x: number,
  z: number,
  scale = 1,
  baseY = 0.04,
  yaw = 0
): void {
  const s = scale;
  const colDark: RGB = [0.24, 0.45, 0.22];
  const colMid: RGB = [0.32, 0.56, 0.26];
  const colLight: RGB = [0.42, 0.64, 0.3];
  for (let i = 0; i < 5; i++) {
    const ang = yaw + (i * Math.PI * 2) / 5 + (i % 2) * 0.14;
    const dx = Math.cos(ang) * 0.68 * s;
    const dz = Math.sin(ang) * 0.68 * s;
    b.boxOn(
      'MeadowFern',
      x + dx,
      baseY + 0.14 * s,
      z + dz,
      1.55 * s,
      0.24 * s,
      0.62 * s,
      i % 2 === 0 ? colDark : colMid,
      'smoothPlastic',
      {
        rotation: [0, -ang, -0.22],
        canCollide: false,
      }
    );
  }
  b.boxOn('MeadowFern', x, baseY + 0.16 * s, z, 0.68 * s, 0.42 * s, 0.68 * s, colLight, 'smoothPlastic', {
    rotation: [0, yaw + 0.4, 0],
    canCollide: false,
  });
}

/** Organic multi-lobe clover & moss cluster (no boxy single rectangles) breaking up flat lawns. */
function addCloverMat(
  b: PartBuilder,
  x: number,
  z: number,
  w: number,
  d: number,
  baseY = 0.04,
  yaw = 0,
  seed = 1
): void {
  const c = Math.cos(yaw);
  const sn = Math.sin(yaw);
  const lx = (ox: number, oz: number) => x + ox * c + oz * sn;
  const lz = (ox: number, oz: number) => z - ox * sn + oz * c;
  const tones: RGB[] = [
    [0.33, 0.56, 0.25],
    [0.39, 0.62, 0.28],
    [0.29, 0.5, 0.24],
  ];
  const colMain = tones[Math.abs(seed) % tones.length];
  const colSub = tones[(Math.abs(seed) + 1) % tones.length];
  const s = Math.min(w, d) / 3.2;

  // Three stepped irregular moss/clover lobes (vertical offsets prevent Z-fighting)
  b.boxOn('CloverMat', lx(-0.3 * s, 0.1 * s), baseY, lz(-0.3 * s, 0.1 * s), 2.1 * s, 0.14, 1.8 * s, colMain, 'smoothPlastic', {
    rotation: [0, yaw + 0.35, 0],
    canCollide: false,
  });
  b.boxOn('CloverMat', lx(0.65 * s, -0.35 * s), baseY + 0.03, lz(0.65 * s, -0.35 * s), 1.55 * s, 0.14, 1.35 * s, colSub, 'smoothPlastic', {
    rotation: [0, yaw - 0.5, 0],
    canCollide: false,
  });
  b.boxOn('CloverMat', lx(0.15 * s, 0.72 * s), baseY + 0.05, lz(0.15 * s, 0.72 * s), 1.3 * s, 0.14, 1.15 * s, colMain, 'smoothPlastic', {
    rotation: [0, yaw + 0.9, 0],
    canCollide: false,
  });
  // Tiny upright grass sprig tucked inside each clover cluster so it reads leafy from overhead
  b.boxOn('GrassTuftA', lx(0.18 * s, -0.05 * s), baseY + 0.1, lz(0.18 * s, -0.05 * s), 0.28 * s, 0.92 * s, 0.28 * s, [0.46, 0.68, 0.3], 'smoothPlastic', {
    rotation: [0.15, yaw, -0.18],
    canCollide: false,
  });
  if (seed % 2 === 0) {
    b.boxOn('CloverMat', lx(-0.45 * s, -0.25 * s), baseY + 0.14, lz(-0.45 * s, -0.25 * s), 0.34 * s, 0.22 * s, 0.34 * s, [0.95, 0.94, 0.84], 'smoothPlastic', {
      rotation: [0, yaw + 0.3, 0],
      canCollide: false,
    });
  }
}

interface RockPalette {
  dark: RGB;
  mid: RGB;
  light: RGB;
  moss: RGB;
}

const ROCK_PALETTES: RockPalette[] = [
  // Granite Warm
  { dark: KPAL.rockDark, mid: KPAL.rockWarm, light: KPAL.rockLight, moss: KPAL.mossPatch },
  // Cool Slate
  { dark: [0.36, 0.39, 0.43], mid: [0.49, 0.52, 0.56], light: [0.64, 0.67, 0.71], moss: [0.38, 0.53, 0.34] },
  // Mossy Limestone
  { dark: [0.45, 0.45, 0.41], mid: [0.58, 0.58, 0.52], light: [0.71, 0.70, 0.63], moss: [0.47, 0.55, 0.34] },
  // Sandstone Dusk
  { dark: [0.49, 0.43, 0.38], mid: [0.64, 0.57, 0.49], light: [0.76, 0.69, 0.61], moss: [0.46, 0.54, 0.33] },
];

/**
 * Diversified natural rock outcrops with 5 distinct geological silhouettes
 * (spire, slab, twin, scatter, crag), 4 stone tones, subtle tilt, and optional moss/lichen.
 */
function addRockCluster(
  b: PartBuilder,
  x: number,
  z: number,
  scale = 1,
  baseY = 0,
  yaw = 0,
  seed = 1
): void {
  const s = scale;
  const c = Math.cos(yaw);
  const sn = Math.sin(yaw);
  const lx = (ox: number, oz: number) => x + ox * c + oz * sn;
  const lz = (ox: number, oz: number) => z - ox * sn + oz * c;

  const variant = Math.abs(seed) % 5;
  const pal = ROCK_PALETTES[Math.abs(Math.floor(hash2(seed, 3, 17) * ROCK_PALETTES.length)) % ROCK_PALETTES.length];
  const jitter = (salt: number) => (hash2(seed, salt, 31) - 0.5) * 2;
  const hasMoss = hash2(seed, 7, 53) > 0.32;
  const tiltX = jitter(11) * 0.09;
  const tiltZ = jitter(13) * 0.09;

  if (variant === 0) {
    // Spire / tall angled rocky outcrop with shoulder & wedge shard
    b.boxOn('RockMain', x, baseY - 0.28, z, 3.8 * s, 4.9 * s, 3.4 * s, pal.dark, 'smoothPlastic', {
      rotation: [tiltX * 1.1, yaw, tiltZ * 1.2],
    });
    b.boxOn(
      'RockCap',
      lx(-0.25 * s, 0.15 * s),
      baseY + 4.05 * s,
      lz(-0.25 * s, 0.15 * s),
      2.65 * s,
      1.65 * s,
      2.4 * s,
      pal.light,
      'smoothPlastic',
      { rotation: [-0.08 + tiltX, yaw + 0.52, 0.09 + tiltZ] }
    );
    b.boxOn(
      'RockSide',
      lx(2.15 * s, 0.65 * s),
      baseY - 0.22,
      lz(2.15 * s, 0.65 * s),
      2.6 * s,
      2.85 * s,
      2.7 * s,
      pal.mid,
      'smoothPlastic',
      { rotation: [0.06, yaw - 0.42, -0.14] }
    );
    b.boxOn(
      'RockShard',
      lx(-2.05 * s, -1.1 * s),
      baseY - 0.2,
      lz(-2.05 * s, -1.1 * s),
      1.9 * s,
      1.5 * s,
      1.8 * s,
      pal.light,
      'smoothPlastic',
      { rotation: [0.12, yaw + 0.78, 0.1] }
    );
    if (hasMoss) {
      b.boxOn(
        'RockMoss',
        lx(1.9 * s, 0.4 * s),
        baseY + 2.35 * s,
        lz(1.9 * s, 0.4 * s),
        1.75 * s,
        0.42 * s,
        1.85 * s,
        pal.moss,
        'smoothPlastic',
        { rotation: [0.04, yaw - 0.3, -0.06], canCollide: false }
      );
    }
  } else if (variant === 1) {
    // Slab / layered horizontal sedimentary shelf
    b.boxOn('RockMain', x, baseY - 0.2, z, 6.2 * s, 1.95 * s, 4.9 * s, pal.dark, 'smoothPlastic', {
      rotation: [tiltX * 0.45, yaw, tiltZ * 0.45],
    });
    b.boxOn(
      'RockCap',
      lx(-0.65 * s, -0.35 * s),
      baseY + 1.4 * s,
      lz(-0.65 * s, -0.35 * s),
      4.4 * s,
      0.95 * s,
      3.5 * s,
      pal.mid,
      'smoothPlastic',
      { rotation: [0.02, yaw + 0.22, -0.03] }
    );
    b.boxOn(
      'RockShard',
      lx(-1.2 * s, -0.45 * s),
      baseY + 2.15 * s,
      lz(-1.2 * s, -0.45 * s),
      2.6 * s,
      0.65 * s,
      2.2 * s,
      pal.light,
      'smoothPlastic',
      { rotation: [0.03, yaw - 0.18, 0.02] }
    );
    b.boxOn(
      'RockSide',
      lx(2.85 * s, 1.65 * s),
      baseY - 0.18,
      lz(2.85 * s, 1.65 * s),
      2.2 * s,
      1.15 * s,
      2.05 * s,
      pal.light,
      'smoothPlastic',
      { rotation: [0.04, yaw - 0.65, -0.05] }
    );
    if (hasMoss) {
      b.boxOn(
        'RockMoss',
        lx(0.95 * s, 0.85 * s),
        baseY + 1.55 * s,
        lz(0.95 * s, 0.85 * s),
        2.5 * s,
        0.38 * s,
        2.1 * s,
        pal.moss,
        'smoothPlastic',
        { rotation: [0, yaw + 0.15, 0], canCollide: false }
      );
    }
  } else if (variant === 2) {
    // Twin / split monoliths with shaded crevice & front wedge
    b.boxOn('RockMain', lx(-1.15 * s, 0), baseY - 0.25, lz(-1.15 * s, 0), 3.3 * s, 3.85 * s, 3.6 * s, pal.dark, 'smoothPlastic', {
      rotation: [0.05, yaw + 0.14, 0.12],
    });
    b.boxOn(
      'RockSide',
      lx(1.85 * s, 0.55 * s),
      baseY - 0.25,
      lz(1.85 * s, 0.55 * s),
      2.85 * s,
      2.95 * s,
      3.1 * s,
      pal.mid,
      'smoothPlastic',
      { rotation: [-0.07, yaw - 0.36, -0.14] }
    );
    b.boxOn(
      'RockCap',
      lx(-1.05 * s, -0.15 * s),
      baseY + 3.2 * s,
      lz(-1.05 * s, -0.15 * s),
      2.2 * s,
      0.95 * s,
      2.4 * s,
      pal.light,
      'smoothPlastic',
      { rotation: [0.08, yaw + 0.42, 0.08] }
    );
    b.boxOn(
      'RockShard',
      lx(0.35 * s, 2.05 * s),
      baseY - 0.18,
      lz(0.35 * s, 2.05 * s),
      1.95 * s,
      1.25 * s,
      1.65 * s,
      pal.light,
      'smoothPlastic',
      { rotation: [0.14, yaw + 0.88, -0.06] }
    );
    if (hasMoss) {
      b.boxOn(
        'RockMoss',
        lx(0.35 * s, -0.35 * s),
        baseY - 0.08,
        lz(0.35 * s, -0.35 * s),
        1.7 * s,
        0.55 * s,
        2.3 * s,
        pal.moss,
        'smoothPlastic',
        { rotation: [0, yaw + 0.1, 0], canCollide: false }
      );
    }
  } else if (variant === 3) {
    // Scatter / weathered low boulder surrounded by distinct cobbles & pebbles
    b.boxOn('RockMain', x, baseY - 0.22, z, 4.1 * s, 2.45 * s, 3.6 * s, pal.mid, 'smoothPlastic', {
      rotation: [tiltX, yaw + 0.28, tiltZ],
    });
    b.boxOn(
      'RockSide',
      lx(2.85 * s, -0.95 * s),
      baseY - 0.2,
      lz(2.85 * s, -0.95 * s),
      2.15 * s,
      1.65 * s,
      1.95 * s,
      pal.dark,
      'smoothPlastic',
      { rotation: [-0.08, yaw - 0.72, 0.1] }
    );
    b.boxOn(
      'RockPebble',
      lx(-2.65 * s, 1.45 * s),
      baseY - 0.16,
      lz(-2.65 * s, 1.45 * s),
      1.65 * s,
      1.15 * s,
      1.45 * s,
      pal.light,
      'smoothPlastic',
      { rotation: [0.1, yaw + 1.05, -0.08] }
    );
    b.boxOn(
      'RockPebble',
      lx(1.5 * s, 2.5 * s),
      baseY - 0.14,
      lz(1.5 * s, 2.5 * s),
      1.25 * s,
      0.85 * s,
      1.15 * s,
      pal.dark,
      'smoothPlastic',
      { rotation: [-0.06, yaw + 0.45, 0.12] }
    );
    b.boxOn(
      'RockPebble',
      lx(-1.9 * s, -2.05 * s),
      baseY - 0.15,
      lz(-1.9 * s, -2.05 * s),
      1.35 * s,
      0.92 * s,
      1.2 * s,
      pal.light,
      'smoothPlastic',
      { rotation: [0.05, yaw - 0.55, -0.1] }
    );
    if (hasMoss) {
      b.boxOn(
        'RockMoss',
        lx(-0.4 * s, 0.35 * s),
        baseY + 1.95 * s,
        lz(-0.4 * s, 0.35 * s),
        2.1 * s,
        0.38 * s,
        1.75 * s,
        pal.moss,
        'smoothPlastic',
        { rotation: [tiltX, yaw + 0.35, tiltZ], canCollide: false }
      );
    }
  } else {
    // Crag / fractured angular ridge block with sharp flank buttress
    b.boxOn('RockMain', x, baseY - 0.25, z, 4.8 * s, 3.2 * s, 3.9 * s, pal.dark, 'smoothPlastic', {
      rotation: [0.09 + tiltX * 0.5, yaw, -0.1 + tiltZ * 0.5],
    });
    b.boxOn(
      'RockCap',
      lx(0.45 * s, -0.55 * s),
      baseY + 2.45 * s,
      lz(0.45 * s, -0.55 * s),
      3.1 * s,
      1.35 * s,
      2.2 * s,
      pal.light,
      'smoothPlastic',
      { rotation: [0.16, yaw + 0.28, -0.14] }
    );
    b.boxOn(
      'RockSide',
      lx(-2.45 * s, 1.15 * s),
      baseY - 0.22,
      lz(-2.45 * s, 1.15 * s),
      2.55 * s,
      2.1 * s,
      2.4 * s,
      pal.mid,
      'smoothPlastic',
      { rotation: [-0.1, yaw + 0.62, 0.14] }
    );
    b.boxOn(
      'RockShard',
      lx(2.55 * s, 1.1 * s),
      baseY - 0.18,
      lz(2.55 * s, 1.1 * s),
      1.75 * s,
      1.45 * s,
      2.15 * s,
      pal.mid,
      'smoothPlastic',
      { rotation: [0.08, yaw - 0.48, -0.12] }
    );
  }
}

/** Intentional wildflower bed cluster (leafy base + staggered colored blossoms). */
function addFlowerCluster(
  b: PartBuilder,
  x: number,
  z: number,
  primary: RGB,
  secondary: RGB,
  baseY = 0.04,
  seed = 1
): void {
  b.boxOn('FlowerBed', x, baseY, z, 3.4, 0.16, 2.6, KPAL.flowerLeaf, 'smoothPlastic', {
    rotation: [0, (hash2(seed, 1, 91) - 0.5) * 1.4, 0],
    canCollide: false,
  });
  const offsets: Array<[number, number, number, boolean]> = [
    [-0.95, -0.55, 0.58, true],
    [0.15, -0.35, 0.72, false],
    [1.05, 0.35, 0.55, true],
    [-0.45, 0.65, 0.64, false],
    [0.45, 0.75, 0.5, true],
  ];
  for (let i = 0; i < offsets.length; i++) {
    const [ox, oz, h, usePrimary] = offsets[i];
    b.boxOn(
      'FlowerBloom',
      x + ox,
      baseY + 0.14,
      z + oz,
      0.58,
      h,
      0.58,
      usePrimary ? primary : secondary,
      'smoothPlastic',
      { rotation: [0, i * 0.4, 0], canCollide: false }
    );
  }
}

/** Fallen mossy timber log nestled inside woodland groves. */
function addFallenLog(b: PartBuilder, x: number, z: number, yaw = 0, baseY = 0): void {
  b.boxOn('LogFallen', x, baseY, z, 6.2, 1.15, 1.25, KPAL.trunkMid, 'smoothPlastic', {
    rotation: [0, yaw, 0],
  });
  b.boxOn('LogMoss', x - 0.8, baseY + 0.95, z, 2.4, 0.42, 1.05, KPAL.mossPatch, 'smoothPlastic', {
    rotation: [0, yaw, 0],
    canCollide: false,
  });
}

/** Layered stylized craggy mountain peak for horizon & valley flanking cliffs. */
function addMountainPeak(
  b: PartBuilder,
  namePrefix: string,
  x: number,
  z: number,
  sx: number,
  sy: number,
  sz: number,
  yaw = 0,
  craggy = false
): void {
  b.boxOn(
    `${namePrefix}Base`,
    x,
    -2.5,
    z,
    sx,
    sy * 0.46,
    sz,
    craggy ? KPAL.cliffDark : KPAL.mtnMid,
    'smoothPlastic',
    { rotation: [0, yaw, 0] }
  );
  b.boxOn(
    `${namePrefix}Mid`,
    x + (craggy ? sx * 0.04 : 2),
    sy * 0.42 - 2.5,
    z - (craggy ? 0 : 2),
    sx * 0.68,
    sy * 0.36,
    sz * 0.68,
    craggy ? KPAL.cliffMid : KPAL.mtnFar,
    'smoothPlastic',
    { rotation: [0, yaw + 0.18, 0] }
  );
  b.boxOn(
    `${namePrefix}Cap`,
    x - (craggy ? sx * 0.03 : 1),
    sy * 0.74 - 2.5,
    z - (craggy ? 1 : 3),
    sx * 0.36,
    sy * 0.28,
    sz * 0.36,
    KPAL.cliffLight,
    'smoothPlastic',
    { rotation: [0, yaw - 0.15, 0] }
  );
}

export function buildKingdomTerrain(b: PartBuilder): void {
  // === WIDE SEAMLESS MEADOW VALLEY FLOOR (single unified lawn across Base, Terreno & Globais — zero ugly square zone mats!) ===
  const valleyBaseCol: RGB = KPAL.grassBase;
  const valleyOuterCol: RGB = KPAL.grassDistant;
  b.boxOn('ValleyFloor', 0, -4.0, 24, 620, 4.0, 560, valleyBaseCol, 'smoothPlastic');
  b.boxOn('ValleyHorizon', 0, -6.5, 18, 980, 2.5, 900, valleyOuterCol, 'smoothPlastic');

  // Cohesive low-contrast outer foothill terraces strictly framing the forest/mountain perimeter
  // (never cutting straight rectangular borders beside Base, Terreno, or Globais plots!)
  const foothillMain: RGB = [0.31, 0.56, 0.3];
  const foothillDeep: RGB = [0.27, 0.51, 0.28];
  const foothills: Array<[number, number, number, number, number, number, RGB]> = [
    // North highland woodland shelf
    [-86, -112, 118, 2.4, 56, -0.1, foothillMain],
    [0, -116, 132, 3.1, 58, 0.04, foothillDeep],
    [88, -112, 118, 2.7, 56, 0.1, foothillMain],
    [-48, -98, 72, 1.2, 32, 0.14, foothillDeep],
    [46, -98, 76, 1.5, 34, -0.12, foothillDeep],
    // West flank rising shelves tucked cleanly behind mountains & west of Globais
    [-124, -32, 52, 2.8, 118, 0.18, foothillMain],
    [-144, 14, 38, 1.8, 72, -0.14, foothillDeep],
    [-226, 86, 76, 1.6, 86, 0.16, foothillMain],
    [-204, 148, 72, 1.4, 96, -0.12, foothillDeep],
    [-222, 152, 74, 2.5, 112, 0.14, foothillDeep],
    [-148, 224, 96, 1.2, 58, 0.22, foothillMain],
    // East flank rising shelves stepped gently beyond Terreno & east ridge
    [132, -34, 52, 2.9, 122, -0.18, foothillMain],
    [124, 16, 40, 1.9, 72, 0.14, foothillDeep],
    [206, 86, 92, 1.7, 88, -0.16, foothillMain],
    [214, 148, 88, 1.4, 98, 0.14, foothillDeep],
    [234, 150, 78, 2.6, 114, -0.12, foothillDeep],
    [204, 224, 96, 1.25, 62, -0.22, foothillMain],
  ];
  for (const [fx, fz, sx, sy, sz, yaw, col] of foothills) {
    b.boxOn('FoothillShelf', fx, -0.4, fz, sx, sy, sz, col, 'smoothPlastic', {
      rotation: [0, yaw, 0],
    });
  }

  // === CLEAN MEDIEVAL ROAD NETWORK (Zero Z-fighting, flush T-junctions & L-corners, clear of all PlotPads!) ===
  // === UNIFIED STEPPED STONE FOUNDATIONS UNDER ALL 22 PLOTS (matches KeepPlaza y=0.05..0.20) ===
  b.boxOn('KeepPlazaCurb', 0, 0.05, 0, 25.0, 0.06, 27.6, KPAL.pathMid, 'smoothPlastic', {
    canCollide: false,
  });
  b.boxOn('KeepPlazaBase', 0, 0.11, 0, 23.0, 0.06, 25.6, KPAL.apronDark, 'smoothPlastic', {
    canCollide: false,
  });
  b.boxOn('KeepPlazaOct', 0, 0.17, 0, 21.0, 0.03, 23.6, KPAL.apronStone, 'smoothPlastic', {
    canCollide: false,
  });
  for (const pf of PLOT_FOUNDATIONS) {
    addPlotFoundation(b, pf);
  }
  // Flush Keep entrance connector bridging KeepPlaza (z = 13.8) straight to InnerRing south edge (z = 18.5)
  addAxisRoad(b, 0, 12.8, 0, 18.5, 4.8, 'KeepSpur', {
    startTrim: { curb: 1.0, surf: 0.0, cent: -1.0 },
    endTrim: halfSizes(3.6),
  });

  // 2. Inner chamfered village ring circling the Keep cleanly (zero KeepPlaza, KitPad, or BalPad overlap!)
  const ringW = 3.6;
  const ringH = halfSizes(ringW);
  const rx = 17.6; // west/east ring centerline -> outer curb 20.1 clears cozinha (-21.0) & torre2 (-20.1)
  const rz = 18.5; // south/north ring centerline -> inner curb 16.0 clears KeepPlaza (13.8)
  const cxR = 11.2;
  const czR = 11.2;
  addAxisRoad(b, -cxR, rz, cxR, rz, ringW, 'InnerRing');
  addAxisRoad(b, -cxR, -rz, cxR, -rz, ringW, 'InnerRing');
  addAxisRoad(b, rx, -czR, rx, czR, ringW, 'InnerRing');
  addAxisRoad(b, -rx, -czR, -rx, czR, ringW, 'InnerRing');
  addRoadSegment(b, cxR, rz, rx, czR, ringW, 'InnerRing', false, 0.004);
  addRoadSegment(b, rx, -czR, cxR, -rz, ringW, 'InnerRing', false, 0.004);
  addRoadSegment(b, -cxR, -rz, -rx, -czR, ringW, 'InnerRing', false, 0.004);
  addRoadSegment(b, -rx, czR, -cxR, rz, ringW, 'InnerRing', false, 0.004);
  for (const [cx, cz, yaw] of [
    [-cxR, rz, Math.PI / 8],
    [cxR, rz, -Math.PI / 8],
    [rx, czR, -Math.PI / 8],
    [rx, -czR, Math.PI / 8],
    [cxR, -rz, Math.PI / 8],
    [-cxR, -rz, -Math.PI / 8],
    [-rx, -czR, -Math.PI / 8],
    [-rx, czR, Math.PI / 8],
  ]) {
    addSingleRoadCap(b, 'InnerRing', cx, cz, ringW, yaw, 0.002);
  }

  // 3. Royal South Road (clean straight pass through Gatehouse towers — 5.2m wide fits inside 7.2m opening!)
  // Ends in a razor-clean flush T-junction at OuterAve (z = 132) with NO overlapping plaza square!
  const outerW = 5.2;
  const outerH = halfSizes(outerW);
  const royalW = 5.2;
  addAxisRoad(b, 0, rz, 0, 30, royalW, 'RoyalRoad', {
    startTrim: ringH,
    endTrim: ZERO_TRIM,
  });
  addRoadPolyline(
    b,
    [
      [0, 30],
      [16, 36],
      [20.4, 50.8],
      [54, 98],
    ],
    royalW,
    'RoyalRoad',
    true
  );
  addSingleRoadCap(b, 'RoyalRoad', 0, 30, royalW, Math.PI / 4, 0.002);
  addSingleRoadCap(b, 'RoyalRoad', 54, 98, royalW, Math.PI / 6, 0.002);
  addAxisRoad(b, 54, 98, 54, 132, royalW, 'RoyalRoad', {
    cobblestone: true,
    startTrim: ZERO_TRIM,
    endTrim: outerH,
  });

  // Continuous East-West cobblestone avenue seamlessly linking Globais (west) <-> Terreno (east)
  addAxisRoad(b, -110, 132, 114, 132, outerW, 'OuterAve', { cobblestone: true });

  // 6 crisp flush T-junction spurs connecting straight from OuterAve directly into each Terreno plot foundation entrance
  for (const [sx, endZ] of [
    [2, 126.8], // terreno1 (yaw=0 -> south entrance at z=126.8)
    [26, 126.8], // terreno2 (yaw=0 -> south entrance at z=126.8)
    [14, 139.2], // terreno3 (yaw=π -> north entrance at z=139.2)
    [82, 126.8], // terreno4 (yaw=0 -> south entrance at z=126.8)
    [106, 126.8], // terreno5 (yaw=0 -> south entrance at z=126.8)
    [94, 139.2], // terreno6 (yaw=π -> north entrance at z=139.2)
  ]) {
    addAxisRoad(b, sx, 132, sx, endZ, 3.8, 'OuterSpur', {
      startTrim: outerH,
      endTrim: FOUND_JOIN_TRIM,
    });
  }

  // 2 flush T-junction spurs connecting straight from OuterAve north into Globais landmarks (placar & alianca)
  for (const sx of [-96, -54]) {
    addAxisRoad(b, sx, 132, sx, 126.8, 3.8, 'GlobaisSpur', {
      startTrim: outerH,
      endTrim: FOUND_JOIN_TRIM,
    });
  }

  // Torre Sul entrance spur connecting straight from RoyalRoad west edge flush into torre1 east foundation (9.5)
  addAxisRoad(b, 15.2, 44, 9.5, 44, 3.2, 'TowerSpurS', {
    endTrim: FOUND_JOIN_TRIM,
  });

  // 4. North Market avenue -> Casa Norte, Moinho, Salão Real, Torres Norte & Serraria
  const nAveW = 4.2;
  const nAveH = halfSizes(nAveW);
  const nPromW = 3.0; // curb = 2.2 -> at z=-40.6 spans [-42.8..-38.4], clears casa1 (-37.7) and gives MillSpur room to moinho (-43.7)!
  const nPromH = halfSizes(nPromW);
  const nPromZ = -40.6;
  addAxisRoad(b, -6, -rz, -6, nPromZ, nAveW, 'NorthAve', {
    startTrim: ringH,
    endTrim: nPromH,
  });
  // Casa Norte L-turn spur: heads east from NorthAve then turns straight NORTH into casa1 front entrance (8, -25.5)!
  const c1SpurW = 2.8;
  const c1SpurH = halfSizes(c1SpurW);
  const c1Z = -23.4;
  addAxisRoad(b, -6, c1Z, 8, c1Z, c1SpurW, 'Casa1Spur', {
    startTrim: nAveH,
    endTrim: { curb: -c1SpurH.curb, surf: -c1SpurH.surf, cent: -c1SpurH.cent },
  });
  addAxisRoad(b, 8, c1Z, 8, -25.5, c1SpurW, 'Casa1Spur', {
    startTrim: c1SpurH,
    endTrim: FOUND_JOIN_TRIM,
  });

  // Northern Promenade spanning Windmill <-> Great Hall <-> Sawmill (cleanly flush at every front-entrance spur!)
  const eLaneRef = halfSizes(3.8);
  addAxisRoad(b, -44, nPromZ, 42, nPromZ, nPromW, 'NorthProm', {
    startTrim: { curb: -halfSizes(3.8).curb, surf: -halfSizes(3.8).surf, cent: -halfSizes(3.8).cent },
    endTrim: { curb: -eLaneRef.curb, surf: -eLaneRef.surf, cent: -eLaneRef.cent },
  });
  addAxisRoad(b, -44, nPromZ, -44, -43.7, 3.6, 'MillSpur', {
    startTrim: nPromH,
    endTrim: FOUND_JOIN_TRIM,
  });
  addAxisRoad(b, 0, nPromZ, 0, -46.9, 4.4, 'HallSpur', {
    startTrim: nPromH,
    endTrim: FOUND_JOIN_TRIM,
  });
  addAxisRoad(b, -22, nPromZ, -22, -50.5, 3.2, 'TowerSpurNW', {
    startTrim: nPromH,
    endTrim: FOUND_JOIN_TRIM,
  });
  addAxisRoad(b, 22, nPromZ, 22, -50.5, 3.2, 'TowerSpurNE', {
    startTrim: nPromH,
    endTrim: FOUND_JOIN_TRIM,
  });
  addAxisRoad(b, 42, nPromZ, 42, -46.5, 3.6, 'SawmillSpur', {
    startTrim: nPromH,
    endTrim: FOUND_JOIN_TRIM,
  });

  // 5. West Quarter (Cozinha Real, Quartel & corridor north to Moinho de Trigo)
  const wAveW = 4.2;
  const wAveH = halfSizes(wAveW);
  const wLaneW = 3.8;
  const wLaneH = halfSizes(wLaneW);
  addAxisRoad(b, -rx, -4, -54, -4, wAveW, 'WestAve', {
    startTrim: ringH,
    endTrim: { curb: -wAveH.curb, surf: -wAveH.surf, cent: -wAveH.cent },
  });
  addAxisRoad(b, -29, -4, -29, -8.7, 3.6, 'KitchenSpur', {
    startTrim: wAveH,
    endTrim: FOUND_JOIN_TRIM,
  });
  addAxisRoad(b, -54, -4, -54, -8.7, 3.8, 'BarracksSpur', {
    startTrim: wAveH,
    endTrim: FOUND_JOIN_TRIM,
  });
  addAxisRoad(b, -41.5, -4, -41.5, -35, wLaneW, 'WestNorthLane', {
    startTrim: wAveH,
    endTrim: { curb: -wLaneH.curb, surf: -wLaneH.surf, cent: -wLaneH.cent },
  });
  addAxisRoad(b, -41.5, -35, -44, -35, wLaneW, 'WestNorthLane', {
    startTrim: wLaneH,
    endTrim: { curb: -wLaneH.curb, surf: -wLaneH.surf, cent: -wLaneH.cent },
  });
  addAxisRoad(b, -44, -35, -44, nPromZ, wLaneW, 'WestNorthLane', {
    startTrim: wLaneH,
    endTrim: nPromH,
  });

  // 6. South-West Residential Loop (Torre Oeste, Casa Oeste, Casa Sul looping back to Royal Road)
  const swW = 3.4;
  const swH = halfSizes(swW);
  const swSouthZ = 33.1; // curb south edge 35.5 meets casa4 north entrance foundation edge cleanly!
  addAxisRoad(b, -rx, 9.5, -34, 9.5, swW, 'SWLoop', {
    startTrim: ringH,
    endTrim: { curb: -swH.curb, surf: -swH.surf, cent: -swH.cent },
  });
  addAxisRoad(b, -34, 9.5, -34, swSouthZ, swW, 'SWLoop', {
    startTrim: swH,
    endTrim: { curb: -swH.curb, surf: -swH.surf, cent: -swH.cent },
  });
  addAxisRoad(b, -34, swSouthZ, -12, swSouthZ, swW, 'SWLoop', {
    startTrim: swH,
    endTrim: ZERO_TRIM,
  });
  addRoadSegment(b, -12, swSouthZ, 0, 30, swW, 'SWLoop', false, 0.004);
  addSingleRoadCap(b, 'SWLoop', -12, swSouthZ, swW, Math.PI / 10, 0.002);
  addAxisRoad(b, -24, 9.5, -24, 12.5, 3.0, 'TowerSpurW', {
    startTrim: swH,
    endTrim: FOUND_JOIN_TRIM,
  });
  // Casa Oeste L-turn spur: runs west from SWLoop at z=28.0 then turns straight NORTH into casa3 front entrance (-50, 24.5)!
  const c3SpurW = 3.0;
  const c3SpurH = halfSizes(c3SpurW);
  const c3Z = 28.0;
  addAxisRoad(b, -34, c3Z, -50, c3Z, c3SpurW, 'Casa3Spur', {
    startTrim: swH,
    endTrim: { curb: -c3SpurH.curb, surf: -c3SpurH.surf, cent: -c3SpurH.cent },
  });
  addAxisRoad(b, -50, c3Z, -50, 24.5, c3SpurW, 'Casa3Spur', {
    startTrim: c3SpurH,
    endTrim: FOUND_JOIN_TRIM,
  });
  addAxisRoad(b, -32, swSouthZ, -32, 35.5, 3.2, 'Casa4Spur', {
    startTrim: swH,
    endTrim: FOUND_JOIN_TRIM,
  });

  // 7. East Artisan Quarter (Casa Leste, Fundição & corridor north to Serraria)
  const eAveW = 4.2;
  const eAveH = halfSizes(eAveW);
  const eLaneW = 3.8;
  const eLaneH = halfSizes(eLaneW);
  addAxisRoad(b, rx, -4, 64, -4, eAveW, 'EastAve', {
    startTrim: ringH,
    endTrim: { curb: -eAveH.curb, surf: -eAveH.surf, cent: -eAveH.cent },
  });
  addAxisRoad(b, 64, -4, 64, -15.4, eAveW, 'EastAve', {
    startTrim: eAveH,
    endTrim: FOUND_JOIN_TRIM,
  });
  addAxisRoad(b, 32, -4, 32, -11.6, 3.4, 'Casa2Spur', {
    startTrim: eAveH,
    endTrim: FOUND_JOIN_TRIM,
  });
  addAxisRoad(b, 47, -4, 47, -36, eLaneW, 'EastNorthLane', {
    startTrim: eAveH,
    endTrim: { curb: -eLaneH.curb, surf: -eLaneH.surf, cent: -eLaneH.cent },
  });
  addAxisRoad(b, 47, -36, 42, -36, eLaneW, 'EastNorthLane', {
    startTrim: eLaneH,
    endTrim: { curb: -eLaneH.curb, surf: -eLaneH.surf, cent: -eLaneH.cent },
  });
  addAxisRoad(b, 42, -36, 42, nPromZ, eLaneW, 'EastNorthLane', {
    startTrim: eLaneH,
    endTrim: nPromH,
  });

  // 8. East Watchtower Loop (Torre Leste linking back onto Royal South Road)
  addRoadPolyline(
    b,
    [
      [rx, 9.5],
      [24.5, 22],
      [16, 36],
    ],
    3.6,
    'EastTowerLane'
  );
  addAxisRoad(b, 24.5, 22, 28.5, 22, 3.0, 'TowerSpurE', {
    startTrim: halfSizes(3.6),
    endTrim: FOUND_JOIN_TRIM,
  });

  // === MOUNTAIN AMPHITHEATER DEFINITIONS (shared with nature placement to guarantee ZERO clipping!) ===
  // Northern horizon peaks (widened across full panorama!)
  const northMtns: Array<[number, number, number, number, number, number]> = [
    [-212, -142, 82, 40, 56, -0.22],
    [-136, -148, 72, 42, 48, 0.0],
    [-78, -154, 78, 52, 52, 0.22],
    [-20, -156, 70, 46, 48, -0.22],
    [38, -152, 82, 58, 54, 0.0],
    [96, -154, 74, 48, 50, 0.22],
    [146, -146, 70, 42, 48, -0.22],
    [216, -138, 86, 42, 56, 0.0],
  ];

  // West Mountain Ridge — solidly anchors the West Curtain Wall & frames outer Terreno!
  const westMtns: Array<[number, number, number, number, number, number]> = [
    [-112, -8, 46, 36, 46, 0.18], // Direct stone anchor massif wrapping West Bastion (-98, -6)
    [-106, -24, 30, 24, 30, -0.35], // Cliff shoulder wrapping behind wall joint
    [-126, -54, 54, 40, 54, -0.14],
    [-132, -100, 60, 46, 58, 0.2],
    [-118, 28, 38, 26, 42, 0.3], // Outer south-west framing shoulder
    [-194, 72, 62, 30, 58, -0.2], // Sweeping valley ridge past west meadow & Globais
    [-214, 128, 68, 34, 64, 0.22], // Framing massif west of Globais
    [-206, 186, 62, 26, 58, -0.18], // Low south-west closing ridge
    [-214, -40, 74, 38, 68, 0.14], // Far west horizon range
    [-228, 28, 78, 32, 72, -0.24],
  ];

  // East Mountain Ridge — solidly anchors the East Curtain Wall & frames outer Terreno!
  const eastMtns: Array<[number, number, number, number, number, number]> = [
    [120, 6, 46, 36, 48, -0.2], // Direct stone anchor massif wrapping East Bastion (107.5, 8)
    [116, -12, 32, 24, 30, 0.32], // Cliff shoulder wrapping behind wall joint
    [134, -44, 56, 42, 56, 0.14],
    [138, -94, 62, 48, 60, -0.18],
    [126, 42, 38, 26, 42, -0.28], // Outer south-east framing shoulder
    [224, 88, 66, 32, 62, 0.18], // Sweeping valley ridge past east meadow
    [248, 146, 72, 36, 66, -0.22], // Framing massif east of Terreno
    [232, 202, 64, 28, 58, 0.2], // Low south-east closing ridge
    [222, -32, 76, 40, 68, -0.15], // Far east horizon range
    [244, 34, 80, 34, 72, 0.24],
  ];

  // Build exact rotated OBBs for mountain Base + Mid tiers so no tree/rock/shrub ever intersects a cliff
  type RotBox2D = { cx: number; cz: number; hx: number; hz: number; yaw: number };
  const mountainObs: RotBox2D[] = [];
  const pushMtnBoxes = (
    list: Array<[number, number, number, number, number, number]>,
    craggy: boolean
  ) => {
    for (const [mx, mz, sx, , sz, yaw] of list) {
      mountainObs.push({ cx: mx, cz: mz, hx: sx / 2, hz: sz / 2, yaw });
      mountainObs.push({
        cx: mx + (craggy ? sx * 0.04 : 2),
        cz: mz - (craggy ? 0 : 2),
        hx: (sx * 0.68) / 2,
        hz: (sz * 0.68) / 2,
        yaw: yaw + 0.18,
      });
    }
  };
  pushMtnBoxes(northMtns, false);
  pushMtnBoxes(westMtns, true);
  pushMtnBoxes(eastMtns, true);

  const isInsideRotBox = (x: number, z: number, box: RotBox2D, pad: number): boolean => {
    const dx = x - box.cx;
    const dz = z - box.cz;
    const c = Math.cos(box.yaw);
    const s = Math.sin(box.yaw);
    const lx = dx * c - dz * s;
    const lz = dx * s + dz * c;
    return Math.abs(lx) < box.hx + pad && Math.abs(lz) < box.hz + pad;
  };

  const isClearOfMountains = (x: number, z: number, pad: number): boolean =>
    !mountainObs.some((ob) => isInsideRotBox(x, z, ob, pad));

  // Guarantee zero nature props clip into Globais foundations, OuterAve west link, or GlobaisSpur roads
  const isClearOfGlobaisCorridor = (x: number, z: number, pad: number): boolean => {
    // Connecting cobblestone avenue & southern shoulder from x=-112 to x=-8
    if (x >= -112 - pad && x <= -8 + pad && z >= 127 - pad && z <= 137 + pad) return false;
    // placar & alianca foundations (including Alliance East Annex up to x=-33.6)
    if (x >= -106.5 - pad && x <= -85.5 + pad && z >= 109 - pad && z <= 128 + pad) return false;
    if (x >= -65.5 - pad && x <= -32.0 + pad && z >= 109 - pad && z <= 128 + pad) return false;
    return true;
  };

  // Compute exact foothill shelf top elevation at (x, z) so trunks & rocks stand cleanly on top (never sunk!)
  const groundTopAt = (x: number, z: number, pad = 1.6): number => {
    let topY = 0;
    for (const [fx, fz, sx, sy, sz, yaw] of foothills) {
      if (isInsideRotBox(x, z, { cx: fx, cz: fz, hx: sx / 2, hz: sz / 2, yaw }, pad)) {
        topY = Math.max(topY, sy - 0.4);
      }
    }
    return topY;
  };

  // === DIVERSE MIXED WOODLAND FOREST (Pine, Oak, Golden Birch, Cypress) ===
  type TreeKind = 'pine' | 'oak' | 'birch' | 'cypress';
  const forestTrees: Array<[TreeKind, number, number, number, number, number?]> = [
    // Northern highland forest behind Salão Real, Moinho & Serraria
    ['pine', -98, -74, 1.25, 0.2],
    ['oak', -84, -80, 1.18, 0.6],
    ['birch', -72, -74, 1.05, 1.1],
    ['pine', -60, -82, 1.32, 0.4],
    ['cypress', -48, -72, 1.1, 0],
    ['oak', -34, -76, 1.15, 1.3],
    ['birch', -22, -71, 1.0, 0.3],
    ['pine', -10, -78, 1.28, 0.8],
    ['oak', 6, -80, 1.22, -0.4],
    ['cypress', 18, -74, 1.12, 0],
    ['birch', 30, -79, 1.08, 0.9],
    ['pine', 46, -78, 1.35, 0.2],
    ['oak', 62, -74, 1.16, -0.7],
    ['birch', 76, -80, 1.1, 0.5],
    ['pine', 92, -74, 1.28, -0.2],
    ['cypress', 106, -68, 1.15, 0],

    // Dense upper northern woodland shelf (z ~ -96..-122)
    ['pine', -108, -98, 1.4, 0.3],
    ['oak', -92, -106, 1.35, -0.5],
    ['pine', -76, -102, 1.45, 0.7],
    ['birch', -60, -108, 1.2, 0.2],
    ['cypress', -44, -98, 1.3, 0],
    ['oak', -28, -106, 1.35, 1.0],
    ['pine', -12, -100, 1.5, -0.3],
    ['birch', 4, -108, 1.25, 0.6],
    ['pine', 22, -102, 1.42, 0.4],
    ['oak', 38, -110, 1.3, -0.6],
    ['cypress', 54, -98, 1.28, 0],
    ['pine', 68, -106, 1.46, 0.9],
    ['birch', 84, -102, 1.22, -0.4],
    ['oak', 98, -108, 1.32, 0.3],
    ['pine', 112, -96, 1.38, 0.5],

    // West woodland flank (strictly clear of the West Curtain Wall & NW anchor bastion!)
    ['pine', -84, -56, 1.22, 0.4],
    ['birch', -76, -42, 1.05, -0.3],
    ['oak', -82, -26, 1.18, 0.8],
    ['cypress', -74, -12, 1.05, 0],
    ['pine', -88, -38, 1.32, -0.5],
    ['oak', -116, 24, 1.22, 0.3],
    ['pine', -108, 42, 1.24, 0.9],
    ['birch', -84, 62, 1.08, -0.4],
    ['pine', -72, 82, 1.26, 0.2],
    ['oak', -94, 74, 1.2, 0.6],
    ['cypress', -64, 96, 1.05, 0],
    ['pine', -48, 102, 1.2, -0.3],

    // East woodland flank (strictly clear of East Wall & East anchor bastion!)
    ['pine', 78, -56, 1.28, -0.4],
    ['birch', 84, -40, 1.12, 0.7],
    ['oak', 102, -26, 1.22, -0.6],
    ['pine', 98, -42, 1.34, 0.3],
    ['cypress', 84, -14, 1.08, 0],
    ['oak', 112, 32, 1.18, 0.5],
    ['pine', 102, 46, 1.26, -0.2],
    ['birch', 92, 56, 1.08, 0.9],
    ['pine', 82, 64, 1.22, 0.4],
    ['oak', 66, 70, 1.16, -0.5],
    ['cypress', 98, 66, 1.18, 0],
    ['pine', 110, 58, 1.3, 0.2],

    // Outer "Terreno" district framing woodlands (West, East & South perimeter)
    ['pine', -22, 118, 1.24, 0.3],
    ['oak', -24, 138, 1.2, -0.4],
    ['birch', -14, 158, 1.1, 0.6],
    ['pine', -32, 154, 1.32, 0.1],
    ['cypress', -18, 106, 1.05, 0],
    ['pine', -28, 174, 1.28, -0.3],
    ['oak', -4, 176, 1.2, 0.4],
    ['birch', 16, 174, 1.08, -0.5],
    ['cypress', 34, 176, 1.12, 0],
    ['oak', 74, 174, 1.2, 0.2],
    ['birch', 92, 176, 1.12, -0.4],
    ['pine', 114, 172, 1.3, 0.5],
    ['pine', 128, 114, 1.26, -0.2],
    ['oak', 132, 134, 1.24, 0.7],
    ['birch', 126, 154, 1.1, -0.6],
    ['cypress', 122, 102, 1.12, 0],
    ['pine', 138, 156, 1.34, 0.3],
    ['pine', 134, 174, 1.28, -0.4],
    ['birch', 38, 106, 1.0, 0.4],
    ['oak', 64, 96, 1.12, -0.3],
    ['pine', 12, 98, 1.12, 0.2],

    // === DEEP SURROUNDING WEST FOREST & FOOTHILLS (fills left side beside Base & Terreno) ===
    ['pine', -132, 58, 1.35, 0.2],
    ['oak', -116, 72, 1.28, -0.4],
    ['birch', -138, 86, 1.18, 0.5],
    ['pine', -102, 98, 1.38, -0.2],
    ['cypress', -84, 118, 1.24, 0],
    ['pine', -58, 118, 1.34, 0.4],
    ['oak', -46, 136, 1.32, -0.3],
    ['birch', -66, 138, 1.2, 0.6],
    ['pine', -88, 146, 1.44, 0.1],
    ['oak', -114, 128, 1.36, -0.5],
    ['pine', -126, 158, 1.46, 0.3],
    ['birch', -144, 132, 1.24, -0.4],
    ['cypress', -108, 172, 1.28, 0],
    ['pine', -76, 176, 1.38, 0.2],
    ['oak', -50, 168, 1.3, -0.6],
    ['birch', -36, 196, 1.18, 0.4],
    ['pine', -62, 202, 1.42, -0.3],
    ['oak', -94, 198, 1.34, 0.5],
    ['pine', -164, 96, 1.48, 0.2],
    ['oak', -172, 46, 1.42, -0.4],
    ['birch', -154, 18, 1.26, 0.3],
    ['pine', -182, -24, 1.5, -0.2],
    ['pine', -176, -86, 1.48, 0.5],
    ['oak', -156, 184, 1.4, -0.3],

    // === DEEP SURROUNDING EAST FOREST & FOOTHILLS (fills right side beside Base & Terreno) ===
    ['pine', 142, 72, 1.34, -0.2],
    ['oak', 132, 88, 1.26, 0.4],
    ['birch', 154, 96, 1.18, -0.5],
    ['cypress', 178, 76, 1.28, 0],
    ['pine', 188, 108, 1.46, 0.3],
    ['oak', 162, 126, 1.34, -0.4],
    ['birch', 152, 146, 1.22, 0.6],
    ['pine', 178, 146, 1.44, -0.2],
    ['oak', 202, 134, 1.38, 0.5],
    ['pine', 214, 162, 1.5, -0.3],
    ['birch', 228, 124, 1.28, 0.4],
    ['cypress', 194, 174, 1.3, 0],
    ['pine', 168, 182, 1.4, -0.4],
    ['oak', 154, 200, 1.32, 0.3],
    ['birch', 184, 206, 1.22, -0.5],
    ['pine', 202, 198, 1.46, 0.2],
    ['pine', 168, 48, 1.38, -0.3],
    ['oak', 184, 12, 1.4, 0.4],
    ['birch', 164, -18, 1.26, -0.2],
    ['pine', 196, -54, 1.52, 0.5],
    ['pine', 186, -108, 1.46, -0.4],
    ['oak', 224, 62, 1.44, 0.2],
    ['pine', 236, 12, 1.5, -0.3],

    // Gentle low edge grove framing the far south-west & south-east corners (leaves camera center wide open!)
    ['pine', -18, 204, 1.28, 0.3],
    ['oak', -6, 218, 1.2, -0.4],
    ['birch', 120, 204, 1.18, 0.4],
    ['pine', 132, 218, 1.26, -0.2],

    // Foreground corner accents (far from camera center sightline & Royal Road!)
    ['pine', -92, 92, 1.25, 0.4],
    ['oak', -78, 108, 1.15, -0.6],
    ['pine', 102, 86, 1.28, -0.3],
  ];

  const treeClearPad = (kind: TreeKind, ts: number): number => {
    if (kind === 'pine') return 6.4 * ts;
    if (kind === 'oak') return 6.2 * ts;
    if (kind === 'birch') return 4.6 * ts;
    return 3.8 * ts;
  };

  for (const [kind, tx, tz, ts, yaw, explicitBaseY] of forestTrees) {
    const pad = treeClearPad(kind, ts);
    if (!isClearOfMountains(tx, tz, pad) || !isClearOfGlobaisCorridor(tx, tz, pad * 0.72)) continue;
    const baseY = explicitBaseY !== undefined ? explicitBaseY : groundTopAt(tx, tz, 0.2);
    if (kind === 'pine') addPineTree(b, tx, tz, ts, baseY, yaw);
    else if (kind === 'oak') addOakTree(b, tx, tz, ts, baseY, yaw);
    else if (kind === 'birch') addBirchTree(b, tx, tz, ts, baseY, yaw);
    else addCypressTree(b, tx, tz, ts, baseY);
  }

  // Natural shrubs / flowering bushes framing roads, corners & forest edges
  const shrubs: Array<[number, number, number, RGB | undefined]> = [
    [-64, -56, 1.1, KPAL.flowerWhite],
    [-30, -68, 1.0, KPAL.flowerGold],
    [16, -64, 1.15, KPAL.flowerLavender],
    [60, -56, 1.05, KPAL.flowerCoral],
    [-70, -2, 0.95, KPAL.flowerGold],
    [-70, 32, 1.05, KPAL.flowerWhite],
    [-54, 48, 1.0, KPAL.flowerCoral],
    [76, -12, 1.05, KPAL.flowerWhite],
    [52, 22, 0.95, KPAL.flowerGold],
    [12, 62, 1.05, KPAL.flowerWhite],
    [60, 62, 1.05, KPAL.flowerGold],
    [-12, 68, 1.1, undefined],
    [-46, 60, 1.15, undefined],
    [60, 28, 1.1, undefined],
    [-34, -84, 1.25, undefined],
    [28, -86, 1.25, undefined],
    // Outer "Terreno" district shrubs framing the plaza & woodland edges
    [40, 122, 1.0, KPAL.flowerGold],
    [68, 122, 1.0, KPAL.flowerWhite],
    [-8, 146, 1.1, KPAL.flowerLavender],
    [116, 146, 1.1, KPAL.flowerCoral],
    [40, 144, 1.0, KPAL.flowerWhite],
    [68, 144, 1.0, KPAL.flowerGold],
  ];
  for (const [sx, sz, ss, fc] of shrubs) {
    if (!isClearOfMountains(sx, sz, 2.8 * ss) || !isClearOfGlobaisCorridor(sx, sz, 2.2 * ss)) continue;
    addShrub(b, sx, sz, ss, groundTopAt(sx, sz, 0.2), fc);
  }

  // Clustered mossy boulder outcrops at mountain bases, forest clearings & wall outer flanks
  const rockClusters: Array<[number, number, number, number, number?]> = [
    [-86, -68, 1.15, 0.4],
    [-28, -82, 1.0, -0.5],
    [24, -84, 1.2, 0.3],
    [82, -66, 1.1, -0.25],
    [-86, -12, 1.05, 0.7],
    [-106, 14, 1.35, -0.4],
    [92, -20, 1.15, 0.55],
    [110, 22, 1.4, -0.3],
    [-70, 64, 1.05, 0.6],
    [76, 58, 1.1, -0.65],
    [-14, 82, 0.9, 0.25],
    // Outer district framing boulders (kept well clear of terreno1..6 even at Tier 5!)
    [-42, 148, 0.95, 0.45],
    [138, 108, 1.1, -0.35],
    [-22, 168, 1.15, 0.2],
    [128, 168, 1.1, -0.5],
    // Deep valley border boulder outcrops
    [-58, 152, 1.35, 0.4],
    [-104, 114, 1.45, -0.35],
    [-156, 78, 1.5, 0.6],
    [172, 112, 1.42, 0.25],
    [198, 160, 1.5, -0.45],
    [158, 192, 1.3, 0.5],
    [-46, 192, 1.3, -0.25],
  ];
  for (let i = 0; i < rockClusters.length; i++) {
    const [rx, rz, rs, ryaw, rBaseY] = rockClusters[i];
    if (!isClearOfMountains(rx, rz, 6.5 * rs) || !isClearOfGlobaisCorridor(rx, rz, 4.5 * rs)) continue;
    const baseY = rBaseY !== undefined ? rBaseY : groundTopAt(rx, rz, 0.2);
    addRockCluster(b, rx, rz, rs, baseY, ryaw, i + 1);
  }

  // Fallen mossy woodland logs safely deep inside the northern, flanking & outer forests
  const fallenLogs: Array<[number, number, number]> = [
    [-44, -82, 0.35],
    [56, -86, -0.42],
    [-92, -52, 0.95],
    [98, -48, -0.88],
    [-20, 164, 0.42],
    [126, 162, -0.38],
    [-68, 128, 0.62],
    [166, 158, -0.55],
  ];
  for (const [lx, lz, lyaw] of fallenLogs) {
    if (!isClearOfMountains(lx, lz, 4.2) || !isClearOfGlobaisCorridor(lx, lz, 3.8)) continue;
    addFallenLog(b, lx, lz, lyaw, groundTopAt(lx, lz, 0.2));
  }

  // Curated wildflower beds tucked cleanly beside cottages, plazas & meadow bends (zero road overlap!)
  const flowerBeds: Array<[number, number, RGB, RGB]> = [
    [-18, -28, KPAL.flowerGold, KPAL.flowerWhite],
    [18, -26, KPAL.flowerCoral, KPAL.flowerWhite],
    [-30, -26, KPAL.flowerLavender, KPAL.flowerWhite],
    [16, -66, KPAL.flowerGold, KPAL.flowerCoral],
    [-16, -66, KPAL.flowerWhite, KPAL.flowerLavender],
    [-66, -34, KPAL.flowerCoral, KPAL.flowerGold],
    [-64, 14, KPAL.flowerGold, KPAL.flowerWhite],
    [-46, 38, KPAL.flowerLavender, KPAL.flowerCoral],
    [-20, 44, KPAL.flowerWhite, KPAL.flowerGold],
    [44, 10, KPAL.flowerCoral, KPAL.flowerWhite],
    [68, -46, KPAL.flowerGold, KPAL.flowerLavender],
    [79, -32, KPAL.flowerWhite, KPAL.flowerCoral],
    [-58, -68, KPAL.flowerGold, KPAL.flowerWhite],
    [62, -68, KPAL.flowerLavender, KPAL.flowerWhite],
    [11, 66, KPAL.flowerWhite, KPAL.flowerGold],
    [62, 72, KPAL.flowerCoral, KPAL.flowerGold],
    // Outer "Terreno" district flower beds flanking the crossroads plaza & plots
    [40, 118, KPAL.flowerGold, KPAL.flowerWhite],
    [68, 118, KPAL.flowerCoral, KPAL.flowerWhite],
    [32, 148, KPAL.flowerLavender, KPAL.flowerWhite],
    [76, 148, KPAL.flowerGold, KPAL.flowerCoral],
    [-4, 142, KPAL.flowerCoral, KPAL.flowerGold],
    [110, 142, KPAL.flowerWhite, KPAL.flowerLavender],
  ];
  for (let i = 0; i < flowerBeds.length; i++) {
    const [fx, fz, pCol, sCol] = flowerBeds[i];
    if (!isClearOfMountains(fx, fz, 2.5) || !isClearOfGlobaisCorridor(fx, fz, 2.5)) continue;
    addFlowerCluster(b, fx, fz, pCol, sCol, Math.max(0.04, groundTopAt(fx, fz, 0.2)), i + 1);
  }

  // === LUSH GROUNDCOVER (grass tufts, woodland ferns & clover mats across Base, Terreno & Globais) ===
  const isClearOfRoadsAndPlots = (x: number, z: number, pad: number): boolean => {
    // Keep clear of main east-west OuterAve (z=132, half-width ~3.2) & Globais corridor
    if (!isClearOfGlobaisCorridor(x, z, pad)) return false;
    if (z >= 127.5 - pad && z <= 136.5 + pad && x >= -104 - pad && x <= 114 + pad) return false;
    // Keep clear of Base central cobblestone spine & plaza (x ~ -38..38, z ~ -44..60)
    if (Math.abs(x) < 16 + pad && z > -20 - pad && z < 20 + pad) return false;
    if (Math.abs(x) < 3.6 + pad && z > -64 - pad && z < 118 + pad) return false;
    if (x > -66 && x < 78 && Math.abs(z - -16) < 3.2 + pad) return false;
    if (x > -52 && x < 54 && Math.abs(z - -40) < 3.2 + pad) return false;
    // Keep clear of the vertical Terreno RoyalRoad connector (x=54, z=90..136) and diagonal Base->Terreno gate road
    if (Math.abs(x - 54) < 5.2 + pad && z >= 88 - pad && z <= 137 + pad) return false;
    {
      const ax = 12, az = 44, bx = 54, bz = 104;
      const vx = bx - ax, vz = bz - az;
      const t = Math.max(0, Math.min(1, ((x - ax) * vx + (z - az) * vz) / (vx * vx + vz * vz)));
      const cx = ax + vx * t, cz = az + vz * t;
      if (Math.hypot(x - cx, z - cz) < 5.4 + pad) return false;
    }
    // Keep clear of every Terreno spur road
    for (const sx of [2, 26, 82, 106]) {
      if (Math.abs(x - sx) < 3.2 + pad && z > 118 - pad && z < 136 + pad) return false;
    }
    for (const sx of [14, 94]) {
      if (Math.abs(x - sx) < 3.2 + pad && z > 130 - pad && z < 150 + pad) return false;
    }
    // Keep clear of all building pads (generous clearance for Tier 5 footprints)
    const plotClearZones: Array<[number, number, number, number]> = [
      [0, 0, 12, 11],
      [-29, -16, 10, 9],
      [8, -31.6, 8, 7],
      [32, -18, 8, 7],
      [-44, -50, 10, 9],
      [0, -56, 11, 9],
      [42, -54, 10, 9],
      [64, -24, 11, 9],
      [-54, -16, 10, 9],
      [-50, 18, 8, 7],
      [-32, 42, 8, 7],
      [4, 44, 6, 6],
      [-24, 18, 6, 6],
      [34, 22, 6, 6],
      [-22, -56, 6, 6],
      [22, -56, 6, 6],
      [2, 118, 10.5, 9.5],
      [26, 118, 10.5, 9.5],
      [14, 148, 10.5, 9.5],
      [82, 118, 10.5, 9.5],
      [106, 118, 10.5, 9.5],
      [94, 148, 10.5, 9.5],
      [-96, 118, 11.5, 10.5],
      [-54, 118, 16.5, 11.5],
    ];
    for (const [px, pz, hx, hz] of plotClearZones) {
      if (Math.abs(x - px) < hx + pad && Math.abs(z - pz) < hz + pad) return false;
    }
    // Keep clear of the frontier wall corridor across z ~ 52..74
    if (z > 49 && z < 76 && x > -90 && x < 90) return false;
    return true;
  };

  // Curated grass tufts & meadow ferns distributed naturally across Base, Terreno & Globais
  const groundcoverPoints: Array<[number, number, 'grass' | 'fern' | 'clover', number]> = [
    // Base lawns (inner open green pockets)
    [-16, -42, 'grass', 1.1],
    [-20, -4, 'grass', 1.0],
    [-14, 28, 'grass', 1.05],
    [16, 18, 'grass', 1.1],
    [22, 34, 'fern', 1.0],
    [48, 4, 'grass', 1.15],
    [54, 18, 'fern', 1.05],
    [58, 36, 'grass', 1.1],
    [44, -36, 'grass', 0.95],
    [26, -44, 'clover', 1.2],
    [-40, -34, 'grass', 1.05],
    [-64, 0, 'fern', 1.1],
    [-62, 28, 'grass', 1.15],
    [-44, 52, 'grass', 1.0],
    [-16, 56, 'fern', 1.05],
    [22, 54, 'grass', 1.05],
    [-38, 4, 'grass', 1.0],
    [-36, 28, 'clover', 1.1],
    [16, -4, 'clover', 1.0],
    [44, -6, 'grass', 0.95],
    [-16, -68, 'fern', 1.1],
    [18, -68, 'fern', 1.1],
    [-58, -62, 'grass', 1.2],
    [60, -64, 'grass', 1.2],
    [-74, -22, 'fern', 1.15],
    [78, -8, 'fern', 1.15],
    // Outer "Terreno" district lawns (breaking up the wide flat outer clearing!)
    [48, 108, 'grass', 1.15],
    [60, 108, 'fern', 1.05],
    [44, 140, 'grass', 1.15],
    [64, 140, 'grass', 1.15],
    [54, 152, 'fern', 1.15],
    [38, 158, 'grass', 1.1],
    [70, 158, 'grass', 1.1],
    [-14, 124, 'grass', 1.2],
    [-12, 148, 'fern', 1.15],
    [-4, 162, 'grass', 1.2],
    [14, 164, 'clover', 1.3],
    [32, 164, 'grass', 1.15],
    [76, 164, 'grass', 1.15],
    [94, 164, 'clover', 1.3],
    [114, 162, 'grass', 1.2],
    [122, 144, 'fern', 1.15],
    [124, 120, 'grass', 1.2],
    [14, 102, 'grass', 1.15],
    [34, 100, 'fern', 1.05],
    [72, 100, 'grass', 1.15],
    [92, 102, 'fern', 1.05],
    // Outer "Globais" district lawns (framing Leaderboards & Alliance Hall!)
    [-114, 118, 'fern', 1.2],
    [-112, 134, 'grass', 1.2],
    [-108, 148, 'grass', 1.15],
    [-96, 146, 'clover', 1.4],
    [-82, 148, 'grass', 1.15],
    [-70, 146, 'fern', 1.15],
    [-54, 148, 'clover', 1.4],
    [-40, 146, 'grass', 1.15],
    [-34, 116, 'grass', 1.1],
    [-76, 114, 'fern', 1.1],
    [-76, 124, 'grass', 1.05],
    [-88, 100, 'grass', 1.15],
    [-64, 98, 'fern', 1.1],
    [-44, 100, 'grass', 1.15],
    [-108, 102, 'fern', 1.15],
    // Additional low-profile clover/moss patches in open pockets across all three regions
    [48, 28, 'clover', 1.2],
    [-58, 40, 'clover', 1.25],
    [-46, -68, 'clover', 1.2],
    [48, -68, 'clover', 1.2],
    [54, 162, 'clover', 1.35],
    [38, 144, 'clover', 1.15],
    [70, 144, 'clover', 1.15],
    [-108, 158, 'clover', 1.3],
    [-76, 158, 'clover', 1.3],
    [-38, 158, 'clover', 1.2],
  ];

  // Add subtle organic scatter ring across the broader meadow clearings (deterministic hash)
  for (let i = 0; i < 72; i++) {
    const gx = -114 + hash2(i, 1, 71) * 242;
    const gz = -68 + hash2(i, 2, 83) * 238;
    const pick = hash2(i, 3, 97);
    const kind: 'grass' | 'fern' | 'clover' =
      pick < 0.55 ? 'grass' : pick < 0.8 ? 'fern' : 'clover';
    const sc = 0.85 + hash2(i, 4, 101) * 0.45;
    groundcoverPoints.push([gx, gz, kind, sc]);
  }

  // Pre-index ALL already-emitted obstacles (roads, lanes, spurs, foundations, walls,
  // rocks, trees, shrubs, lamps, flowerbeds) for exact 2D SAT clearance checks so zero
  // grass tufts, ferns, or clover mats ever sit on a road or clip a prop.
  const obstacleParts = b.parts.filter((p) => {
    const n = p.name;
    if (n.startsWith('GrassTuft') || n === 'MeadowFern' || n === 'CloverMat') return false;
    if (/(Baseplate|Ground|Lawn|Meadow|Slab|Hill|Terrain|Cloud|Shadow|Border|Rim|Shelf|Mtn|Sky|ValleyFloor|ValleyHorizon)/i.test(n)) {
      return false;
    }
    if (p.position[1] + p.size[1] / 2 <= 0.04) return false;
    return true;
  });

  const isFootprintClear = (cx: number, cz: number, radius: number): boolean => {
    for (const p of obstacleParts) {
      const py = p.rotation?.[1] ?? 0;
      const c = Math.cos(py);
      const s = Math.sin(py);
      const dx = cx - p.position[0];
      const dz = cz - p.position[2];
      // Transform circle center into obstacle local XZ space
      const lx = dx * c - dz * s;
      const lz = dx * s + dz * c;
      const hx = p.size[0] / 2;
      const hz = p.size[2] / 2;
      const clx = Math.max(-hx, Math.min(hx, lx));
      const clz = Math.max(-hz, Math.min(hz, lz));
      const ex = lx - clx;
      const ez = lz - clz;
      if (ex * ex + ez * ez < radius * radius) return false;
    }
    return true;
  };

  for (let i = 0; i < groundcoverPoints.length; i++) {
    const [gx, gz, kind, sc] = groundcoverPoints[i];
    if (!isClearOfMountains(gx, gz, 2.2) || !isClearOfRoadsAndPlots(gx, gz, 1.4)) continue;
    // Exact bounding radius covering rotated blades/fronds/lobes + generous curb margin
    const coverRadius = kind === 'clover' ? 1.85 * sc + 0.35 : kind === 'fern' ? 1.55 * sc + 0.25 : 0.9 * sc + 0.25;
    if (!isFootprintClear(gx, gz, coverRadius)) continue;
    const gy = Math.max(0.04, groundTopAt(gx, gz, 0.2));
    const yaw = hash2(i, 9, 127) * Math.PI * 2;
    if (kind === 'grass') {
      addGrassTuft(b, gx, gz, sc, gy, yaw, i + 1);
    } else if (kind === 'fern') {
      addMeadowFern(b, gx, gz, sc, gy, yaw);
    } else {
      addCloverMat(b, gx, gz, 3.6 * sc, 2.8 * sc, gy, yaw, i + 1);
    }
  }

  // === MOUNTAIN AMPHITHEATER (North Horizon + West & East Flanks anchored right to the Wall!) ===
  for (const [mx, mz, sx, sy, sz, yaw] of northMtns) {
    addMountainPeak(b, 'HorizonMtn', mx, mz, sx, sy, sz, yaw, false);
  }
  for (const [mx, mz, sx, sy, sz, yaw] of westMtns) {
    addMountainPeak(b, 'FlankMtnW', mx, mz, sx, sy, sz, yaw, true);
  }
  for (const [mx, mz, sx, sy, sz, yaw] of eastMtns) {
    addMountainPeak(b, 'FlankMtnE', mx, mz, sx, sy, sz, yaw, true);
  }

  // Lowered soft translucent sky clouds that drift slowly & fade over built regions
  for (const c of CLOUD_CLUSTERS) {
    const tr = Math.round((1 - computeCloudOpacity(c.x, c.z)) * 100) / 100;
    const baseH = 3.2;
    const topH = 2.4;
    b.box(`SkyCloud_${c.id}`, c.x, c.y, c.z, c.sx, baseH, c.sz, KPAL.cloudWhite, 'smoothPlastic', {
      canCollide: false,
      transparency: tr,
    });
    // Seated strictly flush on top of SkyCloud (zero internal overlap!)
    b.box(
      `SkyCloudTop_${c.id}`,
      c.x - c.sx * 0.14,
      c.y + baseH / 2 + topH / 2,
      c.z,
      c.sx * 0.56,
      topH,
      c.sz * 0.64,
      KPAL.cloudWhite,
      'smoothPlastic',
      {
        canCollide: false,
        transparency: tr,
      }
    );
  }

  // === REGION STREET LAMPS (auto dusk-to-dawn weak globalized lighting across Base & Terreno) ===
  for (const lamp of REGION_STREET_LAMPS) {
    b.boxOn(`LampBase_${lamp.id}`, lamp.x, 0.02, lamp.z, 1.15, 0.65, 1.15, KPAL.stoneDark);
    b.boxOn(`LampPost_${lamp.id}`, lamp.x, 0.67, lamp.z, 0.34, 4.35, 0.34, KPAL.iron);
    b.boxOn(`LampCollar_${lamp.id}`, lamp.x, 5.02, lamp.z, 0.85, 0.18, 0.85, KPAL.iron);
    b.boxOn(
      `LampBulb_${lamp.id}`,
      lamp.x,
      5.2,
      lamp.z,
      0.66,
      0.78,
      0.66,
      [0.82, 0.78, 0.68],
      'smoothPlastic',
      {
        canCollide: false,
        transparency: 0.22,
      }
    );
    b.boxOn(`LampCap_${lamp.id}`, lamp.x, 5.98, lamp.z, 1.05, 0.26, 1.05, KPAL.stoneDeep);
    b.boxOn(`LampFinial_${lamp.id}`, lamp.x, 6.24, lamp.z, 0.34, 0.28, 0.34, KPAL.gold);
  }
}
