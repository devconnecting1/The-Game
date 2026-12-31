/**
 * Shared types, Kingshot sunlit stylized palette, deterministic PRNG/noise helpers,
 * and PartBuilder for 1:1 Web 3D + Roblox (.rbxlx) parity.
 */

export type PartMaterial = 'smoothPlastic' | 'neon' | 'grass' | 'leafyGrass';

export type RGB = [number, number, number];

export interface ScenePartSpec {
  name: string;
  className: 'Part' | 'SpawnLocation';
  size: [number, number, number]; // Roblox studs [sx, sy, sz]
  position: [number, number, number]; // Roblox studs [x, y, z]
  rotation?: [number, number, number]; // Euler radians [rx, ry, rz]
  color: RGB; // sRGB floats 0..1 (matches Roblox Color3.new)
  material: PartMaterial;
  anchored: boolean;
  canCollide: boolean;
  transparency?: number;
  plotId?: string; // Optional interactive plot tag for 3D raycast selection in Web preview
}

export interface SceneLightingSpec {
  clockTime: number;
  brightness: number;
  ambient: RGB;
  outdoorAmbient: RGB;
  skyTop: RGB;
  skyHorizon: RGB;
  atmosphereDensity: number;
  atmosphereColor: RGB;
  atmosphereDecay: RGB;
  atmosphereOffset: number;
  globalShadows: boolean;
}

export interface CameraPreset {
  id: string;
  label: string;
  position: [number, number, number];
  target: [number, number, number];
}

export interface SceneSpec {
  name: string;
  parts: ScenePartSpec[];
  lighting: SceneLightingSpec;
  defaultCamera: {
    position: [number, number, number];
    target: [number, number, number];
  };
  cameraPresets: CameraPreset[];
}

export function hex(h: string): RGB {
  const n = parseInt(h.replace('#', ''), 16);
  return [
    Math.round((((n >> 16) & 255) / 255) * 1000) / 1000,
    Math.round((((n >> 8) & 255) / 255) * 1000) / 1000,
    Math.round(((n & 255) / 255) * 1000) / 1000,
  ];
}

/** Deterministic integer hash in [0, 1). */
export function hash2(ix: number, iz: number, seed = 0): number {
  let h = (ix * 374761393 + iz * 668265263 + seed * 1442695041) | 0;
  h = ((h ^ (h >> 13)) * 1274126177) | 0;
  return ((h ^ (h >> 16)) >>> 0) / 4294967296;
}

/** Smooth 2D value noise. */
export function noise2(x: number, z: number, scale: number, seed = 0): number {
  const sx = x / scale;
  const sz = z / scale;
  const x0 = Math.floor(sx);
  const z0 = Math.floor(sz);
  const fx = sx - x0;
  const fz = sz - z0;
  const ux = fx * fx * (3 - 2 * fx);
  const uz = fz * fz * (3 - 2 * fz);
  const a = hash2(x0, z0, seed);
  const b = hash2(x0 + 1, z0, seed);
  const c = hash2(x0, z0 + 1, seed);
  const d = hash2(x0 + 1, z0 + 1, seed);
  return (a * (1 - ux) + b * ux) * (1 - uz) + (c * (1 - ux) + d * ux) * uz;
}

/**
 * Curated Kingshot stylized medieval palette:
 * sunlit emerald meadow, sandy beige trails, layered slate mountains,
 * warm golden thatched roofs, weathered oak, limestone fortress walls & diverse forest foliage.
 */
export const KPAL = {
  // Lush stylized sunlit meadow
  grassBase: hex('#569e50'),
  grassMid: hex('#61ad58'),
  grassLight: hex('#73bf64'),
  grassBright: hex('#82cb6d'),
  grassShade: hex('#498a47'),
  grassBank: hex('#4d8d50'),
  grassDistant: hex('#528668'),

  // Sandy dirt roads & stone plaza aprons
  pathBase: hex('#cdb896'),
  pathMid: hex('#bfa782'),
  pathLight: hex('#dac8aa'),
  pathEdge: hex('#9ea972'),
  apronStone: hex('#cfc5b4'),
  apronDark: hex('#aba18f'),

  // Winding turquoise river & whitewater foam
  waterDeep: hex('#2d8fa8'),
  waterMid: hex('#42b1c4'),
  waterLight: hex('#6ad0dc'),
  waterFoam: hex('#e5f8fb'),
  riverBed: hex('#6b9c8d'),

  // Mountains, cliffs & river boulders
  mtnFar: hex('#8da5b3'),
  mtnMid: hex('#748e99'),
  cliffDark: hex('#556b73'),
  cliffMid: hex('#73868c'),
  cliffLight: hex('#93a2a3'),
  rockWarm: hex('#9c9689'),
  rockDark: hex('#6d6960'),
  rockLight: hex('#b8b2a5'),

  // Trees, forests & foliage
  pineDark: hex('#2a633d'),
  pineMid: hex('#397d4b'),
  pineLight: hex('#4d9959'),
  oakCanopyDark: hex('#3b7341'),
  oakCanopyMid: hex('#508f4a'),
  oakCanopyLight: hex('#68aa54'),
  birchBark: hex('#d9d1c3'),
  birchGoldDark: hex('#bf943c'),
  birchGoldLight: hex('#deb856'),
  cypressDark: hex('#244f39'),
  cypressMid: hex('#2f6649'),
  shrubDark: hex('#33693d'),
  shrubMid: hex('#48874b'),
  mossPatch: hex('#588746'),
  mtnForestEdge: hex('#4a7356'),
  trunkDark: hex('#523927'),
  trunkMid: hex('#6e4e35'),
  trunkLight: hex('#8c6646'),
  flowerGold: hex('#f2cf4e'),
  flowerWhite: hex('#f7f2e6'),
  flowerCoral: hex('#e07358'),
  flowerLavender: hex('#a88ec2'),
  flowerLeaf: hex('#3a7a3e'),
  soilFarm: hex('#6e5135'),
  wheatGold: hex('#e6bc47'),
  wheatLight: hex('#f5d567'),

  // Neutral straw & weathered reed thatch (starter buildings — calm, earthy, non-garish)
  thatchBright: hex('#bfa26a'),
  thatchMid: hex('#a68a56'),
  thatchDark: hex('#8c7244'),
  thatchShade: hex('#6e5933'),

  // Warm clay-terracotta roof (Kitchen hearth tone)
  clayLight: hex('#9e7356'),
  clayMid: hex('#825b42'),
  clayDark: hex('#664532'),

  // Upgraded weathered cedar & walnut wood shingle roofs
  shingleLight: hex('#8f7357'),
  shingleMid: hex('#735b44'),
  shingleDark: hex('#584534'),

  // Upgraded Castle / Barracks / Hall neutral slate roofs
  citadelRoofLight: hex('#58656e'),
  citadelRoofMid: hex('#424d56'),
  citadelRoofDark: hex('#2e373e'),

  // Grounded oak, walnut, parchment plaster & limestone masonry
  oakLight: hex('#8e7052'),
  oakMid: hex('#6c5138'),
  oakDark: hex('#4a3726'),
  plaster: hex('#e2dacb'),
  plasterShade: hex('#cbc1ae'),
  stoneLight: hex('#c7bfb0'),
  stoneMid: hex('#a8a090'),
  stoneDark: hex('#80796c'),
  stoneDeep: hex('#57524a'),

  // Restrained heraldic accents, brushed iron/steel, antique brass & warm hearth glow
  royalBlue: hex('#3d546e'),
  royalBlueLight: hex('#54708f'),
  royalBlueDark: hex('#2b3c50'),
  gold: hex('#c49e52'),
  goldBright: hex('#d9b970'),
  iron: hex('#393e44'),
  steel: hex('#7b838c'),
  steelLight: hex('#a6adb5'),
  lavaOrange: hex('#c95d28'),
  lavaGold: hex('#e09644'),
  flameCore: hex('#f0c46c'),
  smoke: hex('#d9dee0'),
  canvasCream: hex('#e4dccb'),
  canvasGreen: hex('#5e7058'),
  windowWarm: hex('#edd18a'),
  windowDark: hex('#373e47'),
  cloudWhite: hex('#f7fbff'),
  bellBronze: hex('#807764'),
  ropeTan: hex('#b09972'),
  signWood: hex('#967c58'),
  raiderRed: hex('#8a3c3c'),
  raiderDark: hex('#542626'),
} as const;

export interface BoxOptions {
  canCollide?: boolean;
  transparency?: number;
  rotation?: [number, number, number];
  plotId?: string;
}

export class PartBuilder {
  readonly parts: ScenePartSpec[] = [];
  private seq = 0;
  private activePlotId: string | undefined;

  withPlot(plotId: string | undefined, fn: () => void): void {
    const prev = this.activePlotId;
    this.activePlotId = plotId;
    try {
      fn();
    } finally {
      this.activePlotId = prev;
    }
  }

  box(
    name: string,
    x: number,
    y: number,
    z: number,
    sx: number,
    sy: number,
    sz: number,
    color: RGB,
    material: PartMaterial = 'smoothPlastic',
    opts?: BoxOptions
  ): void {
    this.seq += 1;
    this.parts.push({
      name: `${name}_${this.seq}`,
      className: 'Part',
      size: [sx, sy, sz],
      position: [x, y, z],
      rotation: opts?.rotation,
      color,
      material,
      anchored: true,
      canCollide: opts?.canCollide ?? true,
      transparency: opts?.transparency ?? 0,
      plotId: opts?.plotId ?? this.activePlotId,
    });
  }

  boxOn(
    name: string,
    x: number,
    baseY: number,
    z: number,
    sx: number,
    sy: number,
    sz: number,
    color: RGB,
    material: PartMaterial = 'smoothPlastic',
    opts?: BoxOptions
  ): void {
    this.box(name, x, baseY + sy / 2, z, sx, sy, sz, color, material, opts);
  }

  raw(spec: ScenePartSpec): void {
    this.parts.push(spec);
  }
}
