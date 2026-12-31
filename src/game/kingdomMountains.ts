/**
 * Montanhas de desenho, o planalto que fecha o vale e a neblina atrás dele.
 *
 * Cada montanha é um conjunto de rochas grandes em degraus: paredes azuladas,
 * topo claro e plano com a beirada chanfrada e pedras soltas no pé. Tudo é feito
 * de caixas, rampas e discos, que existem igual na web e no Roblox.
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
  side: RGB;
  sideAlt: RGB;
  top: RGB;
  bevel: RGB;
}

const TONES: RockTones[] = [
  { side: [0.24, 0.33, 0.46], sideAlt: [0.33, 0.43, 0.56], top: [0.89, 0.84, 0.71], bevel: [0.77, 0.74, 0.64] },
  { side: [0.29, 0.36, 0.47], sideAlt: [0.39, 0.47, 0.58], top: [0.84, 0.81, 0.72], bevel: [0.71, 0.7, 0.65] },
  { side: [0.21, 0.31, 0.43], sideAlt: [0.29, 0.4, 0.51], top: [0.92, 0.86, 0.72], bevel: [0.8, 0.75, 0.63] },
];

function localFrame(x: number, z: number, yaw: number) {
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  return (u: number, v: number): [number, number] => [x + u * c + v * s, z - u * s + v * c];
}

/** Uma rocha grande: paredes retas, topo plano claro e beirada chanfrada. */
function addCrag(
  b: PartBuilder,
  name: string,
  x: number,
  z: number,
  w: number,
  d: number,
  top: number,
  yaw: number,
  side: RGB,
  t: RockTones,
  bevelled = true
): void {
  b.boxOn(name, x, MTN_BASE_Y, z, w, top - MTN_BASE_Y, d, side, 'smoothPlastic', { rotation: [0, yaw, 0] });
  const bv = bevelled ? Math.max(1.6, Math.min(w, d) * 0.1) : 0;
  const h = bevelled ? Math.min(2.6, bv * 0.8) : 1.2;
  b.boxOn(`${name}Top`, x, top, z, w - bv * 2, h, d - bv * 2, t.top, 'smoothPlastic', {
    rotation: [0, yaw, 0],
    canCollide: false,
  });
  if (!bevelled) return;
  // Degrau mais baixo saindo de um dos lados: quebra o formato de caixa
  const shelfTop = MTN_BASE_Y + (top - MTN_BASE_Y) * 0.56;
  const flip = hash2(Math.round(x), Math.round(z), 23) > 0.5 ? 1 : -1;
  const [fx, fz] = localFrame(x, z, yaw)(w * 0.28 * flip, d * 0.26);
  const turn = yaw + 0.5 * flip;
  b.boxOn(`${name}Facet`, fx, MTN_BASE_Y, fz, w * 0.56, shelfTop - MTN_BASE_Y, d * 0.56, t.sideAlt, 'smoothPlastic', {
    rotation: [0, turn, 0],
    canCollide: false,
  });
  b.boxOn(`${name}FacetTop`, fx, shelfTop, fz, w * 0.52, 1.4, d * 0.52, t.top, 'smoothPlastic', {
    rotation: [0, turn, 0],
    canCollide: false,
  });
  for (let i = 0; i < 4; i++) {
    const a = yaw + (i * Math.PI) / 2;
    const span = i % 2 === 0 ? w : d;
    const half = (i % 2 === 0 ? d : w) / 2;
    b.boxOn(
      `${name}Bevel`,
      x - Math.sin(a) * (half - bv / 2),
      top,
      z - Math.cos(a) * (half - bv / 2),
      span - bv,
      h,
      bv,
      t.bevel,
      'smoothPlastic',
      { rotation: [0, a, 0], shape: 'wedge', canCollide: false }
    );
  }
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
  b.boxOn(name, x, -size * 0.25, z, size, size * 0.8, size * 0.9, color, 'smoothPlastic', {
    rotation: [
      (hash2(seed, 1, 5) - 0.5) * 0.6,
      hash2(seed, 2, 5) * Math.PI,
      (hash2(seed, 3, 5) - 0.5) * 0.6,
    ],
    canCollide: false,
  });
}

/** Pontinha de pinheiro no alto de uma rocha. */
function addSummitPine(
  b: PartBuilder,
  name: string,
  x: number,
  baseY: number,
  z: number,
  size: number,
  yaw: number
): void {
  for (let i = 0; i < 4; i++) {
    const a = yaw + (i * Math.PI) / 2;
    b.boxOn(
      name,
      x - Math.sin(a) * size * 0.14,
      baseY,
      z - Math.cos(a) * size * 0.14,
      size * 0.55,
      size * 1.5,
      size * 0.28,
      i % 2 ? KPAL.pineMid : KPAL.pineDark,
      'smoothPlastic',
      { rotation: [0, a, 0], shape: 'wedge', canCollide: false }
    );
  }
}

/** [u, v, largura, fundo, altura, giro] em fração da pegada */
type Block = [number, number, number, number, number, number];

const LAYOUTS: Record<MassifKind, Block[]> = {
  peak: [
    [-0.08, -0.1, 0.6, 0.58, 1.0, 0.12],
    [0.2, 0.04, 0.44, 0.54, 0.68, -0.3],
    [-0.14, 0.22, 0.48, 0.38, 0.38, 0.3],
  ],
  mesa: [
    [0.0, -0.06, 0.76, 0.64, 0.62, -0.1],
    [-0.16, -0.14, 0.4, 0.38, 0.9, 0.4],
    [0.18, 0.22, 0.42, 0.36, 0.3, 0.2],
  ],
  crags: [
    [-0.22, -0.04, 0.42, 0.68, 0.84, 0.2],
    [0.12, -0.1, 0.4, 0.58, 0.6, -0.15],
    [0.23, 0.19, 0.32, 0.4, 0.4, 0.45],
    [-0.08, 0.27, 0.34, 0.3, 0.22, -0.4],
  ],
};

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

  LAYOUTS[kind].forEach(([u, v, w, d, h, turn], i) => {
    const [cx, cz] = at(sx * u, sz * v);
    const vary = 0.9 + hash2(seed, i, 17) * 0.2;
    const top = sy * h * vary * 0.82;
    const name = `${prefix}${i === 0 ? 'Base' : 'Mid'}`;
    addCrag(b, name, cx, cz, sx * w * 0.96, sz * d * 0.96, top, yaw + turn, i % 2 ? t.sideAlt : t.side, t);
    // Um ou outro topo tem pinheiros, para quebrar a repetição
    if (i === 1 && tone % 3 === 1) {
      const size = Math.min(sx, sz) * 0.1;
      const [ax, az] = at(sx * (u - 0.06), sz * v);
      const [bx, bz] = at(sx * (u + 0.07), sz * (v + 0.05));
      addSummitPine(b, `${prefix}Tree`, ax, top + 1.6, az, size, yaw);
      addSummitPine(b, `${prefix}Tree`, bx, top + 1.6, bz, size * 0.75, yaw + 0.6);
    }
  });

  // Pedras soltas no pé
  for (let i = 0; i < 3; i++) {
    const u = -0.3 + i * 0.28 + (hash2(seed, i, 41) - 0.5) * 0.1;
    const v = i === 1 ? -0.48 : 0.48;
    const [rx, rz] = at(sx * u, sz * v);
    addBoulder(b, `${prefix}Rock`, rx, rz, Math.min(sx, sz) * (0.11 + i * 0.025), seed + i, i === 1 ? t.bevel : t.top);
  }
}

interface RidgeRow {
  from: [number, number];
  to: [number, number];
  spacing: number;
  width: number;
  height: number;
  bevel: boolean;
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
    bevel = false
  ): RidgeRow => ({ from, to, spacing, width, height, bevel });
  return [
    // Borda do planalto (colada no vale). O sul é baixo para não tapar a câmera.
    row([e.westUpper - 12, -128], [e.westUpper - 12, 34], 40, 52, 30, true),
    row([e.westLower - 10, 54], [e.westLower - 10, 236], 40, 52, 28, true),
    row([e.eastUpper + 12, -128], [e.eastUpper + 12, 34], 40, 52, 30, true),
    row([e.eastLower + 10, 54], [e.eastLower + 10, 236], 40, 52, 28, true),
    row([-170, e.south + 14], [186, e.south + 14], 38, 50, 17, true),
    // Segunda fileira, mais alta
    row([-250, -205], [260, -205], 60, 82, 30),
    row([-262, -170], [-262, 260], 62, 78, 28),
    row([272, -170], [272, 260], 62, 78, 28),
    row([-250, e.south + 70], [260, e.south + 70], 62, 76, 18),
    // Horizonte
    row([-420, -300], [430, -300], 96, 130, 34),
    row([-384, -230], [-384, 330], 104, 118, 30),
    row([394, -230], [394, 330], 104, 118, 30),
  ];
})();

export function backRidgeMassifs(): Array<{ massif: Massif; bevel: boolean; tone: number }> {
  const out: Array<{ massif: Massif; bevel: boolean; tone: number }> = [];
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
        bevel: row.bevel,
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

  for (const { massif, bevel, tone } of backRidgeMassifs()) {
    const [x, z, sx, sy, sz, yaw] = massif;
    const t = TONES[tone];
    const [ox, oz] = [x + sx * 0.14, z - sz * 0.12];
    addCrag(b, 'BackRidge', x, z, sx * 0.72, sz * 0.66, sy * 0.66, yaw, t.side, t, bevel);
    addCrag(b, 'BackRidge', ox, oz, sx * 0.46, sz * 0.46, sy * 0.86 + HIGHLAND_TOP, yaw + 0.55, t.sideAlt, t, bevel);
  }

  // Mata distante: uma bola por copa, barata para celular
  const canopy: RGB[] = [KPAL.pineDark, KPAL.pineMid, [0.24, 0.48, 0.25]];
  for (let i = 0; i < 260; i++) {
    const x = -270 + hash2(i, 1, 401) * 560;
    const z = -215 + hash2(i, 2, 401) * 510;
    if (!isOnHighland(x, z)) continue;
    const d = 7 + hash2(i, 3, 401) * 7;
    b.boxOn('FarTree', x, HIGHLAND_TOP - d * 0.2, z, d, d, d, canopy[i % 3], 'smoothPlastic', {
      shape: 'ball',
      canCollide: false,
    });
  }

  addMist(b);
}

/**
 * Neblina atrás das montanhas: camadas cada vez mais fechadas até não se ver o
 * fim do mapa. A névoa do Roblox (Atmosphere) vale pela distância até a câmera e
 * deixaria a vila esbranquiçada, por isso aqui são peças com transparência.
 */
function addMist(b: PartBuilder): void {
  const e = VALLEY_EDGE;
  const color: RGB = [0.8, 0.86, 0.92];
  const far = 900;
  // [recuo a partir da borda, altura, transparência]
  const layers: Array<[number, number, number]> = [
    [10, 16, 0.64],
    [30, 22, 0.52],
    [54, 28, 0.4],
    [82, 34, 0.28],
    [114, 40, 0.1],
  ];
  layers.forEach(([off, y, transparency], i) => {
    const name = `Mist${i + 1}`;
    const x1 = e.westLower - off;
    const x2 = e.eastLower + off;
    const z1 = e.north - off;
    const z2 = e.south + off * 0.6;
    const opts = { canCollide: false, transparency };
    const slab = (ax: number, bx: number, az: number, bz: number) =>
      b.boxOn(name, (ax + bx) / 2, y, (az + bz) / 2, bx - ax, 0.1, bz - az, color, 'smoothPlastic', opts);
    slab(-far, far, -far, z1);
    slab(-far, far, z2, far);
    slab(-far, x1, z1, z2);
    slab(x2, far, z1, z2);
    // Borda em bolhas, para não aparecer uma linha reta
    const puffs = (from: [number, number], to: [number, number], side: number) => {
      const len = Math.hypot(to[0] - from[0], to[1] - from[1]);
      const count = Math.max(1, Math.round(len / 30));
      for (let k = 0; k <= count; k++) {
        const d = 34 + hash2(i * 7 + side, k, 701) * 30;
        b.boxOn(
          name,
          from[0] + ((to[0] - from[0]) * k) / count,
          y + 0.45 + (k % 3) * 0.12,
          from[1] + ((to[1] - from[1]) * k) / count,
          d,
          0.1,
          d,
          color,
          'smoothPlastic',
          { ...opts, shape: 'cylinder' }
        );
      }
    };
    puffs([x1, z1], [x2, z1], 0);
    puffs([x2, z1], [x2, z2], 1);
    puffs([x2, z2], [x1, z2], 2);
    puffs([x1, z2], [x1, z1], 3);
  });
}
