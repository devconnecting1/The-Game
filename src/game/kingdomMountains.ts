/**
 * Montanhas de desenho e o planalto que fecha o vale.
 *
 * Três formatos (pico, platô e agulhas) e três tons de rocha se alternam para as
 * montanhas não parecerem o mesmo bloco repetido. Tudo é feito de rampas e
 * caixas, que existem igual na web e no Roblox.
 */
import { hash2, KPAL, type PartBuilder, type RGB } from './sceneTypes';

export type Massif = [x: number, z: number, sx: number, sy: number, sz: number, yaw: number];
export type MassifKind = 'peak' | 'mesa' | 'crags';

/** Área jogável; fora dela o chão sobe e vira planalto com montanhas. */
export const VALLEY_EDGE = {
  north: -135,
  south: 245,
  step: 40,
  westUpper: -140,
  eastUpper: 148,
  westLower: -175,
  eastLower: 190,
} as const;

export const HIGHLAND_TOP = 8;
const MTN_BASE_Y = -2.5;

export function isOnHighland(x: number, z: number): boolean {
  const e = VALLEY_EDGE;
  if (z < e.north || z > e.south) return true;
  if (z <= e.step) return x < e.westUpper || x > e.eastUpper;
  return x < e.westLower || x > e.eastLower;
}

interface RockTones {
  dark: RGB;
  mid: RGB;
  light: RGB;
}

const TONES: RockTones[] = [
  { dark: KPAL.cliffDark, mid: KPAL.cliffMid, light: KPAL.cliffLight },
  // Ardósia azulada
  { dark: [0.38, 0.42, 0.51], mid: [0.5, 0.55, 0.65], light: [0.66, 0.71, 0.8] },
  // Pedra com musgo
  { dark: [0.37, 0.43, 0.33], mid: [0.49, 0.56, 0.41], light: [0.64, 0.69, 0.52] },
];

const SNOW: RGB = [0.94, 0.96, 0.99];

/** Cumeeira: duas rampas de costas uma para a outra. */
function addGable(
  b: PartBuilder,
  name: string,
  x: number,
  baseY: number,
  z: number,
  length: number,
  depth: number,
  height: number,
  yaw: number,
  color: RGB
): void {
  for (let i = 0; i < 2; i++) {
    const a = yaw + i * Math.PI;
    b.boxOn(
      name,
      x - (Math.sin(a) * depth) / 4,
      baseY,
      z - (Math.cos(a) * depth) / 4,
      length,
      height,
      depth / 2,
      color,
      'smoothPlastic',
      { rotation: [0, a, 0], shape: 'wedge', canCollide: false }
    );
  }
}

/** Duas cumeeiras cruzadas formam uma ponta. `ridge` é o quanto a crista é comprida. */
function addSpike(
  b: PartBuilder,
  name: string,
  x: number,
  baseY: number,
  z: number,
  w: number,
  d: number,
  h: number,
  yaw: number,
  color: RGB,
  ridge = 0.5
): void {
  addGable(b, name, x, baseY, z, w * ridge, d, h, yaw, color);
  addGable(b, name, x, baseY, z, d * ridge, w, h * 0.9, yaw + Math.PI / 2, color);
}

function localFrame(x: number, z: number, yaw: number) {
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  return (u: number, v: number): [number, number] => [x + u * c + v * s, z - u * s + v * c];
}

/** Pedra solta caída no pé da montanha. */
function addBoulder(
  b: PartBuilder,
  name: string,
  x: number,
  z: number,
  size: number,
  seed: number,
  color: RGB
): void {
  b.boxOn(name, x, MTN_BASE_Y + 1.2, z, size, size * 0.85, size * 0.92, color, 'smoothPlastic', {
    rotation: [
      (hash2(seed, 1, 5) - 0.5) * 0.7,
      hash2(seed, 2, 5) * Math.PI,
      (hash2(seed, 3, 5) - 0.5) * 0.7,
    ],
    canCollide: false,
  });
}

/** Pontinha de pinheiro no alto de um platô. */
function addSummitPine(
  b: PartBuilder,
  name: string,
  x: number,
  baseY: number,
  z: number,
  size: number,
  yaw: number
): void {
  addSpike(b, name, x, baseY, z, size, size, size * 1.35, yaw, KPAL.pineMid, 0.4);
}

/** Uma montanha inteira, sempre dentro da pegada sx × sz (usada para afastar árvores). */
export function addMassif(
  b: PartBuilder,
  prefix: string,
  [x, z, sx, sy, sz, yaw]: Massif,
  kind: MassifKind,
  tone: number
): void {
  const t = TONES[tone % TONES.length];
  const at = localFrame(x, z, yaw);
  const seed = Math.round(x * 13 + z * 7);

  if (kind === 'peak') {
    addSpike(b, `${prefix}Base`, x, MTN_BASE_Y, z, sx, sz, sy * 0.48, yaw, t.dark, 0.62);
    const [mx, mz] = at(sx * 0.09, -sz * 0.06);
    addSpike(b, `${prefix}Mid`, mx, MTN_BASE_Y, mz, sx * 0.68, sz * 0.68, sy * 0.76, yaw + 0.24, t.mid);
    const [tx, tz] = at(sx * 0.11, -sz * 0.09);
    const tw = sx * 0.42;
    const td = sz * 0.42;
    addSpike(b, `${prefix}Cap`, tx, MTN_BASE_Y, tz, tw, td, sy, yaw - 0.3, t.light);
    if (sy >= 40) {
      const k = 0.3;
      addSpike(
        b,
        `${prefix}Snow`,
        tx,
        MTN_BASE_Y + sy * (1 - k),
        tz,
        tw * k * 1.09,
        td * k * 1.09,
        sy * k * 1.02,
        yaw - 0.3,
        SNOW
      );
    }
  } else if (kind === 'mesa') {
    // Platô redondo em degraus: nada de caixa, para não parecer bloco empilhado
    const r = Math.min(sx, sz);
    const bh = sy * 0.32;
    const disc = (name: string, px: number, y: number, pz: number, d: number, h: number, color: RGB) =>
      b.boxOn(name, px, y, pz, d, h, d, color, 'smoothPlastic', { shape: 'cylinder', canCollide: false });
    disc(`${prefix}Base`, x, MTN_BASE_Y, z, r * 0.84, bh, t.dark);
    for (let side = 0; side < 4; side++) {
      const a = yaw + (side * Math.PI) / 2 + (hash2(seed, side, 3) - 0.5) * 0.5;
      const run = r * 0.14;
      const out = r * 0.37 + run / 2;
      b.boxOn(
        `${prefix}Crag`,
        x - Math.sin(a) * out,
        MTN_BASE_Y,
        z - Math.cos(a) * out,
        r * (0.26 + hash2(seed, side, 7) * 0.2),
        bh * (0.6 + hash2(seed, side, 9) * 0.35),
        run,
        t.mid,
        'smoothPlastic',
        { rotation: [0, a, 0], shape: 'wedge', canCollide: false }
      );
    }
    const top1 = MTN_BASE_Y + bh;
    disc(`${prefix}Grass`, x, top1, z, r * 0.8, 0.8, KPAL.grassShade);
    const [mx, mz] = at(r * 0.07, -r * 0.08);
    const mh = sy * 0.3;
    disc(`${prefix}Mid`, mx, top1 + 0.2, mz, r * 0.52, mh, t.mid);
    const [kx, kz] = at(r * 0.24, r * 0.16);
    disc(`${prefix}Knob`, kx, top1 + 0.2, kz, r * 0.2, mh * 0.55, t.light);
    const top2 = top1 + 0.2 + mh;
    disc(`${prefix}Grass`, mx, top2, mz, r * 0.48, 0.8, KPAL.grassBase);
    const [tx, tz] = at(r * 0.11, -r * 0.12);
    const th = sy * 0.2;
    disc(`${prefix}Cap`, tx, top2 + 0.2, tz, r * 0.28, th, t.light);
    disc(`${prefix}Grass`, tx, top2 + 0.2 + th, tz, r * 0.25, 0.8, KPAL.grassLight);
    const pine = r * 0.12;
    const spots: Array<[number, number, number]> = [
      [-0.27, 0.16, top1 + 0.8],
      [-0.14, 0.29, top1 + 0.8],
      [0.11, -0.12, top2 + th + 1],
    ];
    spots.forEach(([u, v, y], i) => {
      const [px, pz] = at(r * u, r * v);
      addSummitPine(b, `${prefix}Tree`, px, y, pz, pine * (1 + i * 0.12), yaw + i);
    });
  } else {
    addSpike(b, `${prefix}Base`, x, MTN_BASE_Y, z, sx, sz, sy * 0.32, yaw, t.dark, 0.62);
    const spires: Array<[number, number, number, number, RGB]> = [
      [-0.18, 0.08, 0.44, 0.82, t.mid],
      [0.2, -0.14, 0.36, 1.0, t.light],
      [0.14, 0.22, 0.32, 0.6, t.mid],
    ];
    spires.forEach(([u, v, w, h, color], i) => {
      const [px, pz] = at(sx * u, sz * v);
      addSpike(b, `${prefix}Spire`, px, MTN_BASE_Y, pz, sx * w, sz * w, sy * h, yaw + i * 0.55, color, 0.24);
    });
  }

  // Pedras soltas no pé
  for (let i = 0; i < 2; i++) {
    const u = (hash2(seed, i, 41) - 0.5) * 0.62;
    const v = (i === 0 ? 1 : -1) * 0.34;
    const [rx, rz] = at(sx * u, sz * v);
    addBoulder(b, `${prefix}Rock`, rx, rz, Math.min(sx, sz) * (0.12 + i * 0.03), seed + i, i ? t.mid : t.light);
  }
}

interface RidgeRow {
  from: [number, number];
  to: [number, number];
  spacing: number;
  width: number;
  height: number;
  snow: boolean;
}

/** Fileiras de fundo: fecham o vale e escondem o fim do mapa. */
const RIDGE_ROWS: RidgeRow[] = (() => {
  const e = VALLEY_EDGE;
  const row = (
    from: [number, number],
    to: [number, number],
    spacing: number,
    width: number,
    height: number,
    snow = false
  ): RidgeRow => ({ from, to, spacing, width, height, snow });
  return [
    // Borda do planalto (colada no vale). O sul é baixo para não tapar a câmera.
    row([e.westUpper - 12, -128], [e.westUpper - 12, 34], 40, 52, 30),
    row([e.westLower - 10, 54], [e.westLower - 10, 236], 40, 52, 28),
    row([e.eastUpper + 12, -128], [e.eastUpper + 12, 34], 40, 52, 30),
    row([e.eastLower + 10, 54], [e.eastLower + 10, 236], 40, 52, 28),
    row([-170, e.south + 14], [186, e.south + 14], 38, 50, 17),
    // Segunda fileira, mais alta
    row([-250, -205], [260, -205], 60, 82, 54, true),
    row([-262, -170], [-262, 260], 62, 78, 46, true),
    row([272, -170], [272, 260], 62, 78, 46, true),
    row([-250, e.south + 70], [260, e.south + 70], 62, 76, 24),
    // Horizonte
    row([-420, -300], [430, -300], 96, 130, 66, true),
    row([-384, -230], [-384, 330], 104, 118, 50),
    row([394, -230], [394, 330], 104, 118, 50),
  ];
})();

export function backRidgeMassifs(): Array<{ massif: Massif; snow: boolean; tone: number }> {
  const out: Array<{ massif: Massif; snow: boolean; tone: number }> = [];
  RIDGE_ROWS.forEach((row, r) => {
    const dx = row.to[0] - row.from[0];
    const dz = row.to[1] - row.from[1];
    const count = Math.max(1, Math.round(Math.hypot(dx, dz) / row.spacing));
    for (let i = 0; i <= count; i++) {
      const k = i / count;
      const vary = 0.72 + hash2(r, i, 311) * 0.62;
      const jx = (hash2(r, i, 313) - 0.5) * row.spacing * 0.3;
      const jz = (hash2(r, i, 317) - 0.5) * 12;
      // o tremor lateral não pode empurrar a borda para dentro do vale
      const along = Math.abs(dx) >= Math.abs(dz);
      out.push({
        massif: [
          row.from[0] + dx * k + (along ? jx : jz * 0.3),
          row.from[1] + dz * k + (along ? jz * 0.3 : jx),
          row.width * (0.85 + hash2(r, i, 331) * 0.3),
          row.height * vary,
          row.width * (0.85 + hash2(r, i, 337) * 0.3),
          hash2(r, i, 347) * Math.PI,
        ],
        snow: row.snow && vary > 1.02,
        tone: Math.floor(hash2(r, i, 349) * 3),
      });
    }
  });
  return out;
}

/** Planalto, fileiras de montanhas ao fundo e a mata distante. */
export function addHighlands(b: PartBuilder): void {
  const e = VALLEY_EDGE;
  const green: RGB = [0.27, 0.47, 0.29];
  const slab = (x1: number, x2: number, z1: number, z2: number) =>
    b.boxOn(
      'HighlandShelf',
      (x1 + x2) / 2,
      -4,
      (z1 + z2) / 2,
      x2 - x1,
      4 + HIGHLAND_TOP,
      z2 - z1,
      green,
      'smoothPlastic',
      { canCollide: false }
    );
  slab(-600, 600, -600, e.north);
  slab(-600, 600, e.south, 520);
  slab(-600, e.westUpper, e.north, e.step);
  slab(e.eastUpper, 600, e.north, e.step);
  slab(-600, e.westLower, e.step, e.south);
  slab(e.eastLower, 600, e.step, e.south);

  // Barranco inclinado na beira: (meio x, meio z, comprimento, direção para fora)
  const lip = 7;
  const edges: Array<[number, number, number, number]> = [
    [(e.westUpper + e.eastUpper) / 2, e.north, e.eastUpper - e.westUpper, Math.PI],
    [(e.westLower + e.eastLower) / 2, e.south, e.eastLower - e.westLower, 0],
    [e.westUpper, (e.north + e.step) / 2, e.step - e.north, -Math.PI / 2],
    [e.eastUpper, (e.north + e.step) / 2, e.step - e.north, Math.PI / 2],
    [e.westLower, (e.step + e.south) / 2, e.south - e.step, -Math.PI / 2],
    [e.eastLower, (e.step + e.south) / 2, e.south - e.step, Math.PI / 2],
    [(e.westLower + e.westUpper) / 2, e.step, e.westUpper - e.westLower, Math.PI],
    [(e.eastUpper + e.eastLower) / 2, e.step, e.eastLower - e.eastUpper, Math.PI],
  ];
  for (const [x, z, len, a] of edges) {
    b.boxOn(
      'HighlandShelf',
      x - (Math.sin(a) * lip) / 2,
      0,
      z - (Math.cos(a) * lip) / 2,
      len,
      HIGHLAND_TOP,
      lip,
      KPAL.grassShade,
      'smoothPlastic',
      { rotation: [0, a, 0], shape: 'wedge', canCollide: false }
    );
  }

  for (const { massif, snow, tone } of backRidgeMassifs()) {
    const [x, z, sx, sy, sz, yaw] = massif;
    const t = TONES[tone];
    addSpike(b, 'BackRidge', x, MTN_BASE_Y, z, sx, sz, sy * 0.74, yaw, t.dark, 0.58);
    addSpike(b, 'BackRidge', x + sx * 0.08, MTN_BASE_Y, z - sz * 0.06, sx * 0.5, sz * 0.5, sy + HIGHLAND_TOP, yaw + 0.5, t.mid);
    if (snow) {
      const k = 0.3;
      const top = sy + HIGHLAND_TOP;
      addSpike(
        b,
        'BackRidgeSnow',
        x + sx * 0.08,
        MTN_BASE_Y + top * (1 - k),
        z - sz * 0.06,
        sx * 0.5 * k * 1.09,
        sz * 0.5 * k * 1.09,
        top * k * 1.02,
        yaw + 0.5,
        SNOW
      );
    }
  }

  // Mata distante: uma bola por copa, barata para celular
  const canopy: RGB[] = [KPAL.pineDark, KPAL.pineMid, [0.24, 0.48, 0.25]];
  for (let i = 0; i < 400; i++) {
    const x = -330 + hash2(i, 1, 401) * 680;
    const z = -240 + hash2(i, 2, 401) * 540;
    if (!isOnHighland(x, z)) continue;
    const d = 7 + hash2(i, 3, 401) * 7;
    b.boxOn('FarTree', x, HIGHLAND_TOP - d * 0.2, z, d, d, d, canopy[i % 3], 'smoothPlastic', {
      shape: 'ball',
      canCollide: false,
    });
  }
}
