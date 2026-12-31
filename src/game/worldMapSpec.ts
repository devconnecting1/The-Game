/**
 * Mapa do Mundo (fora do Castelo): dados puros, iguais na web e no Roblox.
 *
 * O mapa é uma lista de modelos prontos (WORLD_PREFABS) e de onde cada um fica.
 * Tudo sai de sorteios determinísticos (hash2), então todo jogador vê o mesmo mundo.
 */
import { hash2, hex, KPAL, PartBuilder, type RGB, type ScenePartSpec } from './sceneTypes';

/** Área que dá para explorar: de -WORLD_HALF a +WORLD_HALF em X e Z (studs). */
export const WORLD_HALF = 800;
/** Metade do chão (vai além da área explorável para a câmera nunca ver o vazio). */
export const WORLD_GROUND_HALF = 1024;
/** Até onde o centro da câmera pode ir. */
export const WORLD_CAMERA_LIMIT = 640;
/** Lado do bloco que o Roblox carrega e descarrega conforme a câmera anda. */
export const WORLD_CHUNK = 128;
/** Studs por unidade de coordenada mostrada na tela (o Castelo fica em X:200 Y:200). */
export const WORLD_TILE = 4;

export type PrefabKey =
  | 'pinheiro'
  | 'araucaria'
  | 'ipe'
  | 'arvore'
  | 'cerrado'
  | 'moita'
  | 'capim'
  | 'pedra'
  | 'pedrao'
  | 'flores'
  | 'montanha'
  | 'morro'
  | 'laje'
  | 'cidade'
  | 'ruina'
  | 'roca'
  | 'garimpo'
  | 'acampamento'
  | 'anta'
  | 'queixada'
  | 'loboGuara'
  | 'onca';

export type PlaceKind =
  | 'cidade'
  | 'ruina'
  | 'roca'
  | 'garimpo'
  | 'acampamento'
  | 'anta'
  | 'queixada'
  | 'loboGuara'
  | 'onca';

/** Peça do mundo: além das formas da cena, o canto inclinado (CornerWedgePart). */
export type WorldPart = ScenePartSpec & { corner?: boolean };

export interface PropInstance {
  prefab: PrefabKey;
  x: number;
  z: number;
  /** Giro em torno de Y, em radianos. */
  yaw: number;
  scale: number;
}

export interface WorldPlace {
  id: string;
  kind: PlaceKind;
  level: number;
  x: number;
  z: number;
  yaw: number;
}

export interface WorldMap {
  /** Chão e manchas de terreno: sempre carregados. */
  ground: ScenePartSpec[];
  /** Montanhas: sempre carregadas (são poucas e fecham o horizonte). */
  landmarks: PropInstance[];
  /** Árvores, pedras, caminhos: carregados por bloco. */
  props: PropInstance[];
  /** Cidade, recursos, ruínas e criaturas: carregados por bloco, com placa de nível. */
  places: WorldPlace[];
}

export const PLACE_INFO: Record<PlaceKind, { name: string; description: string }> = {
  cidade: { name: 'Seu reino', description: 'O seu Castelo visto do mundo.' },
  ruina: { name: 'Ruínas antigas', description: 'Restos de um reino esquecido.' },
  roca: { name: 'Roça abandonada', description: 'Fonte de Comida.' },
  garimpo: { name: 'Garimpo de ouro', description: 'Fonte de Ouro.' },
  acampamento: { name: 'Acampamento de saqueadores', description: 'Inimigos de olho nas estradas.' },
  anta: { name: 'Anta', description: 'Criatura mansa dos campos.' },
  queixada: { name: 'Queixada', description: 'Anda em bando e não foge.' },
  loboGuara: { name: 'Lobo-guará', description: 'Caçador solitário do cerrado.' },
  onca: { name: 'Onça-pintada', description: 'A fera mais forte destas terras.' },
};

export type RegionId = 'campo' | 'serra' | 'mata' | 'cerrado' | 'chapada';

export const REGION_NAMES: Record<RegionId, string> = {
  campo: 'Campos Gerais',
  serra: 'Serra da Pedra Alta',
  mata: 'Mata das Araucárias',
  cerrado: 'Cerrado do Ipê',
  chapada: 'Chapada Seca',
};

export function getRegion(x: number, z: number): RegionId {
  const wobbleX = Math.sin(z / 95) * 45;
  const wobbleZ = Math.sin(x / 110) * 45;
  if (z + wobbleZ < -250) return 'serra';
  if (x + wobbleX < -250) return 'mata';
  if (x + wobbleX > 250) return 'cerrado';
  if (z + wobbleZ > 290) return 'chapada';
  return 'campo';
}

export function getWorldCoords(x: number, z: number): { x: number; y: number } {
  return {
    x: Math.round((x + WORLD_HALF) / WORLD_TILE),
    y: Math.round((z + WORLD_HALF) / WORLD_TILE),
  };
}

export const WORLD_GROUND_COLOR: RGB = KPAL.grassBase;

const GROUND_TONES: Record<RegionId, RGB[]> = {
  campo: [hex('#79c251'), hex('#6bb648')],
  serra: [hex('#82b056'), hex('#8aab60')],
  mata: [hex('#63ab49'), hex('#59a045')],
  cerrado: [hex('#97bd52'), hex('#a6bd55')],
  chapada: [hex('#b3b15c'), hex('#bfae62')],
};

// ---------------------------------------------------------------------------
// Modelos (construídos na origem, apoiados em y = 0, frente para +Z)
// ---------------------------------------------------------------------------

/** Peças em pé: cilindro (size = [d, h, d]). */
function round(
  b: PartBuilder,
  name: string,
  x: number,
  baseY: number,
  z: number,
  d: number,
  h: number,
  color: RGB
): void {
  b.boxOn(name, x, baseY, z, d, h, d, color, 'smoothPlastic', { shape: 'cylinder' });
}

function ball(b: PartBuilder, name: string, x: number, y: number, z: number, d: number, color: RGB): void {
  b.box(name, x, y, z, d, d, d, color, 'smoothPlastic', { shape: 'ball' });
}

function block(
  b: PartBuilder,
  name: string,
  x: number,
  baseY: number,
  z: number,
  sx: number,
  sy: number,
  sz: number,
  color: RGB,
  yaw = 0
): void {
  b.boxOn(name, x, baseY, z, sx, sy, sz, color, 'smoothPlastic', yaw ? { rotation: [0, yaw, 0] } : undefined);
}

function wedge(
  b: PartBuilder,
  name: string,
  x: number,
  baseY: number,
  z: number,
  sx: number,
  sy: number,
  sz: number,
  color: RGB,
  yaw = 0
): void {
  b.boxOn(name, x, baseY, z, sx, sy, sz, color, 'smoothPlastic', {
    shape: 'wedge',
    rotation: yaw ? [0, yaw, 0] : undefined,
  });
}

/**
 * Pirâmide de quatro CornerWedgeParts (ponta no canto +X, -Z de cada uma),
 * cada quadrante girado 90° em volta do mesmo topo.
 */
function pyramid(
  b: PartBuilder,
  name: string,
  x: number,
  baseY: number,
  z: number,
  halfSize: number,
  height: number,
  color: RGB,
  turn: number
): void {
  for (let i = 0; i < 4; i++) {
    const a = turn + (i * Math.PI) / 2;
    const ox = -halfSize / 2;
    const oz = halfSize / 2;
    b.boxOn(
      name,
      x + ox * Math.cos(a) + oz * Math.sin(a),
      baseY,
      z - ox * Math.sin(a) + oz * Math.cos(a),
      halfSize,
      height,
      halfSize,
      color,
      'smoothPlastic',
      { rotation: [0, a, 0] }
    );
    (b.parts[b.parts.length - 1] as WorldPart).corner = true;
  }
}

/** Bicho de quatro patas, olhando para +Z. */
function legs(
  b: PartBuilder,
  halfW: number,
  halfL: number,
  h: number,
  thick: number,
  color: RGB
): void {
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      block(b, 'Perna', sx * halfW, 0, sz * halfL, thick, h, thick, color);
    }
  }
}

const EYE = hex('#1d1712');
const WHITE = hex('#f7f2e6');

const PREFAB_BUILDERS: Record<PrefabKey, (b: PartBuilder) => void> = {
  pinheiro(b) {
    round(b, 'Tronco', 0, 0, 0, 1.4, 3, KPAL.trunkMid);
    // Discos cada vez menores: de cima e de lado, lê como um pinheiro
    round(b, 'Copa', 0, 2.6, 0, 8, 2.2, KPAL.pineDark);
    round(b, 'Copa', 0, 4.8, 0, 6.2, 2.2, KPAL.pineMid);
    round(b, 'Copa', 0, 7, 0, 4.4, 2.2, KPAL.pineDark);
    round(b, 'Copa', 0, 9.2, 0, 2.6, 2, KPAL.pineMid);
    ball(b, 'Copa', 0, 11.6, 0, 1.4, KPAL.pineLight);
  },
  capim(b) {
    const blade = hex('#5da843');
    wedge(b, 'Capim', 0, 0, 0, 0.5, 1.5, 0.9, blade);
    wedge(b, 'Capim', 0.8, 0, 0.3, 0.5, 1.1, 0.8, KPAL.grassBright, 1.9);
    wedge(b, 'Capim', -0.6, 0, 0.6, 0.5, 1.2, 0.8, blade, 4.1);
  },
  araucaria(b) {
    round(b, 'Tronco', 0, 0, 0, 1.5, 12, KPAL.trunkDark);
    round(b, 'Galho', 0, 8.2, 0, 5.6, 0.9, KPAL.pineDark);
    round(b, 'Copa', 0, 11.2, 0, 10.5, 1.4, KPAL.pineDark);
    round(b, 'Copa', 0, 12.6, 0, 7.4, 1.3, KPAL.pineMid);
    round(b, 'Copa', 0, 13.9, 0, 3.6, 1.2, KPAL.pineLight);
  },
  ipe(b) {
    round(b, 'Tronco', 0, 0, 0, 1.3, 6, KPAL.trunkLight);
    ball(b, 'Flor', 0, 8, 0, 6.4, hex('#f2c230'));
    ball(b, 'Flor', 2.6, 7, 0.6, 4.2, hex('#e5a81c'));
    ball(b, 'Flor', -2.1, 9.2, -0.8, 4.4, hex('#ffd84a'));
  },
  arvore(b) {
    round(b, 'Tronco', 0, 0, 0, 1.4, 4.8, KPAL.trunkMid);
    ball(b, 'Copa', 0, 6.8, 0, 6.6, KPAL.oakCanopyMid);
    ball(b, 'Copa', 1.8, 8.4, 0.8, 4.2, KPAL.oakCanopyLight);
    ball(b, 'Copa', -2, 6, -0.6, 4, KPAL.oakCanopyDark);
  },
  cerrado(b) {
    block(b, 'Tronco', 0, 0, 0, 1.1, 4.2, 1.1, KPAL.trunkDark, 0.5);
    block(b, 'Tronco', 0.9, 3.4, 0, 0.9, 3.2, 0.9, KPAL.trunkDark, 0.9);
    round(b, 'Copa', -0.8, 4.2, 0.4, 4.6, 1.4, hex('#7f9a3c'));
    round(b, 'Copa', 1.2, 6.4, -0.2, 5.6, 1.6, hex('#93ad44'));
  },
  moita(b) {
    ball(b, 'Moita', 0, 1, 0, 2.8, KPAL.shrubDark);
    ball(b, 'Moita', 1.6, 0.8, 0.5, 2, KPAL.shrubMid);
  },
  pedra(b) {
    block(b, 'Pedra', 0, -0.3, 0, 2.6, 1.8, 2.2, KPAL.rockWarm, 0.6);
    block(b, 'Pedra', 2, -0.3, 0.8, 1.4, 1.1, 1.4, KPAL.rockLight, 1.1);
  },
  pedrao(b) {
    block(b, 'Pedra', 0, -0.5, 0, 6, 4.2, 5, KPAL.rockWarm, 0.4);
    block(b, 'Pedra', 0.6, 3.2, -0.4, 3.8, 2.4, 3.2, KPAL.rockLight, 0.9);
    wedge(b, 'Pedra', -0.4, -0.3, 3.4, 4.2, 2.8, 2.4, KPAL.rockDark, Math.PI);
    block(b, 'Pedra', 4.4, -0.3, 1.2, 2.4, 1.8, 2.4, KPAL.rockLight, 0.2);
  },
  flores(b) {
    round(b, 'Folha', 0, 0, 0, 4.4, 0.18, KPAL.flowerLeaf);
    ball(b, 'Flor', -0.9, 0.5, 0.2, 0.9, KPAL.flowerGold);
    ball(b, 'Flor', 0.8, 0.5, -0.7, 0.8, KPAL.flowerWhite);
    ball(b, 'Flor', 0.5, 0.5, 1, 0.8, KPAL.flowerCoral);
  },
  montanha(b) {
    const rock = hex('#bd9466');
    const rockLight = hex('#d3b184');
    const rockDark = hex('#a17d57');
    const snow = hex('#f1ead8');
    round(b, 'MtnPe', 0, -0.45, 0, 44, 0.7, hex('#7bb04f'));
    round(b, 'MtnPe', 2, -0.3, -1, 34, 0.8, hex('#93a95a'));
    // Picos em pirâmide: faces limpas, com a ponta clara nos mais altos
    pyramid(b, 'MtnCrista', 0, -1, 0, 17, 25, rock, 0.3);
    pyramid(b, 'MtnCrista', -11, -1, 6, 11, 14, rockDark, -0.4);
    pyramid(b, 'MtnCrista', 11, -1, 5, 10, 12, rockLight, 0.9);
    pyramid(b, 'MtnCrista', 6, -1, -9, 13, 18, rockDark, 0.1);
    // A ponta é a mesma pirâmide reduzida ao terço de cima, um pouco maior para não piscar
    const tip = 0.3;
    pyramid(b, 'MtnPico', 0, -1 + 25 * (1 - tip), 0, 17 * tip + 0.25, 25 * tip + 0.3, snow, 0.3);
    pyramid(b, 'MtnPico', 6, -1 + 18 * (1 - tip), -9, 13 * tip + 0.2, 18 * tip + 0.25, snow, 0.1);
  },
  morro(b) {
    round(b, 'MtnMorro', 0, -0.4, 0, 30, 2.4, hex('#8cb556'));
    round(b, 'MtnMorro', 1.5, 2, -1, 21, 2.4, hex('#a3bd5c'));
    round(b, 'MtnMorro', 3, 4.4, -1.5, 12, 2.2, hex('#c2b56a'));
  },
  laje(b) {
    block(b, 'Laje', 0, -0.05, 0, 3.6, 0.35, 2.6, hex('#cfc7b4'));
    block(b, 'Laje', 3.2, -0.05, 1.8, 1.8, 0.3, 1.8, hex('#bdb5a3'), 0.5);
  },
  cidade(b) {
    const roof = KPAL.citadelRoofMid;
    round(b, 'Muro', 0, -0.2, 0, 30, 0.8, KPAL.apronStone);
    round(b, 'Muro', 0, 0.6, 0, 25, 2.6, KPAL.stoneMid);
    block(b, 'Torre', 0, 3.2, 0, 13, 11, 11, KPAL.plaster);
    block(b, 'Torre', 0, 14.2, 0, 14.4, 1, 12.4, KPAL.oakDark);
    wedge(b, 'Telhado', 0, 15.2, 3.1, 14.4, 6, 6.2, roof, Math.PI);
    wedge(b, 'Telhado', 0, 15.2, -3.1, 14.4, 6, 6.2, KPAL.citadelRoofDark);
    for (const [tx, tz] of [
      [-9, -7.5],
      [9, -7.5],
      [-9, 7.5],
      [9, 7.5],
    ]) {
      round(b, 'Torre', tx, 2, tz, 5.6, 12, KPAL.stoneLight);
      round(b, 'Telhado', tx, 14, tz, 7, 1.6, roof);
      round(b, 'Telhado', tx, 15.6, tz, 4.8, 1.8, roof);
      round(b, 'Telhado', tx, 17.4, tz, 2.4, 2, KPAL.citadelRoofLight);
    }
    block(b, 'Portao', 0, 3.2, 5.6, 4.4, 6, 0.6, KPAL.oakDark);
    block(b, 'Janela', -3.8, 9, 5.55, 1.8, 2.6, 0.3, KPAL.windowDark);
    block(b, 'Janela', 3.8, 9, 5.55, 1.8, 2.6, 0.3, KPAL.windowDark);
    round(b, 'Mastro', 0, 20.6, 0, 0.6, 9, KPAL.oakDark);
    block(b, 'Bandeira', 3, 26.4, 0, 5.6, 3, 0.4, KPAL.royalBlueLight);
  },
  ruina(b) {
    block(b, 'Ruina', -4, 0, -3, 7, 5.4, 2, KPAL.stoneMid);
    block(b, 'Ruina', -6.4, 5.4, -3, 2.2, 2.2, 2, KPAL.stoneLight);
    block(b, 'Ruina', 3.6, 0, -3.4, 4, 2.6, 2, KPAL.stoneDark);
    block(b, 'Ruina', -7, 0, 1.4, 2, 3.4, 6, KPAL.stoneMid);
    round(b, 'Coluna', 5.6, 0, 2, 2.2, 7.4, KPAL.stoneLight);
    round(b, 'Coluna', 5.6, 7.4, 2, 3, 0.8, KPAL.stoneMid);
    round(b, 'Coluna', 0.4, 0, 3.6, 2.2, 3.2, KPAL.stoneLight);
    block(b, 'Entulho', -1.6, -0.2, 0.6, 2.6, 1.6, 2, KPAL.stoneDark, 0.7);
    block(b, 'Entulho', 2.6, -0.2, 0, 1.6, 1.1, 1.6, KPAL.stoneLight, 0.3);
    round(b, 'Musgo', -4, 5.3, -3, 2.6, 0.5, KPAL.mossPatch);
  },
  roca(b) {
    block(b, 'Terra', 2, -0.2, 2, 14, 0.5, 11, KPAL.soilFarm);
    for (let row = 0; row < 4; row++) {
      block(b, 'Trigo', 2, 0.3, -2 + row * 2.6, 12, 1.5, 1, row % 2 ? KPAL.wheatLight : KPAL.wheatGold);
    }
    block(b, 'Casa', -7.5, 0, -2, 6, 4.6, 6, KPAL.plasterShade);
    wedge(b, 'Telhado', -7.5, 4.6, -0.3, 7, 3, 3.4, KPAL.clayMid, Math.PI);
    wedge(b, 'Telhado', -7.5, 4.6, -3.7, 7, 3, 3.4, KPAL.clayDark);
    block(b, 'Porta', -7.5, 0, 1.1, 1.8, 2.8, 0.3, KPAL.oakDark);
    for (const [fx, fz] of [
      [-5, 7.8],
      [0, 7.8],
      [5, 7.8],
      [9.2, 7.8],
      [9.2, 2],
      [9.2, -3.6],
    ]) {
      block(b, 'Cerca', fx, 0, fz, 0.7, 2.2, 0.7, KPAL.oakMid);
    }
  },
  garimpo(b) {
    block(b, 'Rocha', -3, -0.4, -4, 11, 6.6, 7, KPAL.rockDark, 0.3);
    block(b, 'Rocha', -3.6, 6, -4.4, 6.4, 3.2, 5, KPAL.rockWarm, 0.7);
    block(b, 'Boca', -3, 0, -0.6, 4.4, 4.2, 0.8, EYE, 0.3);
    block(b, 'Viga', -5.6, 0, 0.4, 0.9, 5, 0.9, KPAL.oakMid);
    block(b, 'Viga', -0.4, 0, -1.2, 0.9, 5, 0.9, KPAL.oakMid);
    block(b, 'Viga', -3, 5, -0.4, 7.2, 0.9, 1.1, KPAL.oakDark, 0.3);
    block(b, 'Carrinho', 4.6, 1, 2.6, 4.2, 2, 3, KPAL.oakLight);
    round(b, 'Roda', 3.2, 0, 4.2, 1.6, 1.2, KPAL.iron);
    round(b, 'Roda', 6, 0, 4.2, 1.6, 1.2, KPAL.iron);
    ball(b, 'Ouro', 3.8, 3.3, 2.4, 1.8, hex('#f4c534'));
    ball(b, 'Ouro', 5.4, 3.2, 3, 1.5, hex('#ffdb58'));
    ball(b, 'Ouro', 4.8, 3.6, 1.8, 1.3, hex('#e8b020'));
    ball(b, 'Ouro', 8.4, 0.7, -0.6, 1.6, hex('#f4c534'));
  },
  acampamento(b) {
    for (const [cx, cz, tone] of [
      [-5, -2, KPAL.raiderRed],
      [5, -3, KPAL.canvasCream],
    ] as const) {
      wedge(b, 'Tenda', cx, 0, cz + 2.4, 6.4, 5.4, 4.8, tone, Math.PI);
      wedge(b, 'Tenda', cx, 0, cz - 2.4, 6.4, 5.4, 4.8, tone);
    }
    round(b, 'Fogueira', 0, 0, 4, 4, 0.6, KPAL.stoneDark);
    ball(b, 'Fogo', 0, 1.4, 4, 2, KPAL.lavaOrange);
    ball(b, 'Fogo', 0, 2.6, 4, 1.1, KPAL.flameCore);
    round(b, 'Mastro', 0, 0, -5, 0.6, 10, KPAL.oakDark);
    block(b, 'Bandeira', 2.2, 7, -5, 3.8, 2.8, 0.4, KPAL.raiderDark);
  },
  anta(b) {
    const fur = hex('#7b6a5c');
    const furDark = hex('#57493f');
    legs(b, 1.5, 2.4, 2.4, 1.3, furDark);
    block(b, 'Corpo', 0, 2, 0, 4.8, 3.8, 7.2, fur);
    block(b, 'Cabeca', 0, 3.6, 4.4, 3, 3, 3, fur);
    block(b, 'Focinho', 0, 3.2, 6.4, 1.8, 1.8, 1.6, furDark);
    block(b, 'Focinho', 0, 2.4, 7.3, 1.2, 1.4, 1, furDark);
    for (const s of [-1, 1]) {
      block(b, 'Orelha', s * 1.1, 6.4, 3.8, 0.7, 1.2, 0.5, WHITE);
      block(b, 'Olho', s * 1.52, 5.2, 5, 0.2, 0.5, 0.5, EYE);
    }
  },
  queixada(b) {
    const fur = hex('#4a3b34');
    const furDark = hex('#2f2521');
    legs(b, 1.4, 2, 1.8, 1, furDark);
    block(b, 'Corpo', 0, 1.6, 0, 4.4, 3.6, 6, fur);
    block(b, 'Crina', 0, 5, -0.2, 1.1, 1, 5.4, furDark);
    block(b, 'Cabeca', 0, 2, 4, 3.2, 2.8, 2.8, fur);
    block(b, 'Focinho', 0, 2, 5.9, 2, 1.6, 1.2, hex('#a98a7c'));
    block(b, 'Queixo', 0, 1.6, 5.4, 2.4, 0.6, 1.2, WHITE);
    for (const s of [-1, 1]) {
      block(b, 'Presa', s * 1.2, 2, 6.2, 0.4, 1.4, 0.4, WHITE);
      block(b, 'Orelha', s * 1.2, 4.7, 3.4, 0.8, 1.1, 0.6, furDark);
      block(b, 'Olho', s * 1.62, 3.8, 4.6, 0.2, 0.5, 0.5, EYE);
    }
  },
  loboGuara(b) {
    const fur = hex('#d9712e');
    const dark = hex('#2e2420');
    legs(b, 1.1, 2.1, 4.4, 0.75, dark);
    block(b, 'Corpo', 0, 4.2, 0, 3, 2.8, 6.2, fur);
    block(b, 'Crina', 0, 6.6, 1.6, 1, 1.1, 2.6, dark);
    block(b, 'Pescoco', 0, 5.6, 3.2, 2, 2.6, 1.8, fur);
    block(b, 'Cabeca', 0, 7.4, 4, 2.6, 2.3, 2.4, fur);
    block(b, 'Focinho', 0, 7.4, 5.9, 1.2, 1.1, 1.6, dark);
    block(b, 'Papo', 0, 5.8, 4.2, 1.8, 1.4, 0.4, WHITE);
    for (const s of [-1, 1]) {
      block(b, 'Orelha', s * 0.95, 9.6, 3.6, 0.8, 2.1, 0.5, fur);
      block(b, 'Olho', s * 1.32, 8.6, 4.6, 0.2, 0.45, 0.45, EYE);
    }
    block(b, 'Rabo', 0, 4.6, -4, 1.2, 1.2, 2.2, fur);
    block(b, 'Rabo', 0, 3.9, -5.4, 1.1, 1.1, 1.4, WHITE);
  },
  onca(b) {
    const fur = hex('#e8a532');
    const spot = hex('#3a2a18');
    legs(b, 1.6, 2.6, 2.8, 1.4, fur);
    block(b, 'Corpo', 0, 2.6, 0, 4.6, 3.4, 8, fur);
    block(b, 'Cabeca', 0, 4.4, 5, 3.8, 3.4, 3.2, fur);
    block(b, 'Focinho', 0, 4.4, 6.9, 2.2, 1.5, 0.8, WHITE);
    block(b, 'Nariz', 0, 5.6, 7.35, 0.9, 0.5, 0.3, spot);
    for (const s of [-1, 1]) {
      block(b, 'Orelha', s * 1.4, 7.8, 4.4, 1.1, 1.1, 0.7, spot);
      block(b, 'Olho', s * 0.95, 6.4, 6.65, 0.6, 0.45, 0.2, EYE);
      for (const [sz, sy] of [
        [-2.6, 3.6],
        [-0.8, 4.8],
        [1.2, 3.8],
        [2.8, 4.9],
      ]) {
        block(b, 'Pinta', s * 2.32, sy, sz, 0.12, 0.9, 0.9, spot);
      }
    }
    for (const [sx, sz] of [
      [-1, -2.8],
      [0.9, -1],
      [-0.7, 0.9],
      [1.1, 2.6],
    ]) {
      block(b, 'Pinta', sx, 6, sz, 0.9, 0.12, 0.9, spot);
    }
    block(b, 'Rabo', 0, 4.6, -5, 1.1, 1.1, 2.4, fur);
    block(b, 'Rabo', 0, 5.4, -6.6, 1, 1, 1.6, fur);
    block(b, 'Rabo', 0, 6.2, -7.6, 0.9, 1.4, 0.9, spot);
  },
};

export const WORLD_PREFABS = Object.fromEntries(
  (Object.keys(PREFAB_BUILDERS) as PrefabKey[]).map((key) => {
    const b = new PartBuilder();
    PREFAB_BUILDERS[key](b);
    return [key, b.parts];
  })
) as Record<PrefabKey, WorldPart[]>;

/** Escala em que cada lugar aparece (criaturas maiores para ler bem de cima). */
export const PLACE_SCALE: Record<PlaceKind, number> = {
  cidade: 1,
  ruina: 1,
  roca: 1,
  garimpo: 1,
  acampamento: 1,
  anta: 1.25,
  queixada: 1.25,
  loboGuara: 1.25,
  onca: 1.3,
};

/** Altura da placa de nível acima do chão. */
export const PLACE_LABEL_HEIGHT: Record<PlaceKind, number> = {
  cidade: 33,
  ruina: 11,
  roca: 11,
  garimpo: 13,
  acampamento: 13,
  anta: 10,
  queixada: 9,
  loboGuara: 15,
  onca: 12,
};

/** Modelo já posicionado, girado e escalado (usado na web). */
export function placePrefab(instance: PropInstance): WorldPart[] {
  const { x, z, yaw, scale } = instance;
  const cos = Math.cos(yaw);
  const sin = Math.sin(yaw);
  return WORLD_PREFABS[instance.prefab].map((p) => {
    const [px, py, pz] = p.position;
    const [rx, ry, rz] = p.rotation ?? [0, 0, 0];
    return {
      ...p,
      size: [p.size[0] * scale, p.size[1] * scale, p.size[2] * scale],
      position: [x + (px * cos + pz * sin) * scale, py * scale, z + (-px * sin + pz * cos) * scale],
      rotation: [rx, ry + yaw, rz],
    };
  });
}

// ---------------------------------------------------------------------------
// Geração do mapa
// ---------------------------------------------------------------------------

interface Keepout {
  x: number;
  z: number;
  r: number;
}

function isFree(list: Keepout[], x: number, z: number, radius: number): boolean {
  for (const k of list) {
    const dx = k.x - x;
    const dz = k.z - z;
    const min = k.r + radius;
    if (dx * dx + dz * dz < min * min) return false;
  }
  return true;
}

const PLACE_RADIUS = 18;
const CITY_RADIUS = 34;

/** Primeira tela ao abrir o Mundo, montada à mão em volta do Castelo. */
const STARTER_PLACES: Array<[PlaceKind, number, number, number]> = [
  // tipo, x, z, nível
  ['ruina', 6, 74, 1],
  ['roca', -104, -18, 1],
  ['garimpo', 112, 40, 1],
  ['anta', -62, 82, 1],
  ['queixada', 70, -66, 1],
  ['loboGuara', -96, -82, 2],
  ['acampamento', -150, 60, 2],
  ['onca', 66, 112, 3],
];

const STARTER_MOUNTAINS: Array<[number, number, number]> = [
  [-168, -36, 1.25],
  [168, -56, 1.4],
  [-30, -150, 1.5],
];

function randomKind(region: RegionId, r: number): PlaceKind {
  const table: Record<RegionId, PlaceKind[]> = {
    campo: ['anta', 'queixada', 'roca', 'garimpo', 'ruina', 'anta', 'queixada', 'acampamento'],
    serra: ['garimpo', 'garimpo', 'onca', 'ruina', 'acampamento', 'queixada'],
    mata: ['queixada', 'anta', 'onca', 'ruina', 'roca', 'acampamento'],
    cerrado: ['loboGuara', 'loboGuara', 'roca', 'anta', 'garimpo', 'onca'],
    chapada: ['loboGuara', 'acampamento', 'ruina', 'garimpo', 'onca', 'roca'],
  };
  const list = table[region];
  return list[Math.floor(r * list.length) % list.length];
}

function levelAt(x: number, z: number, kind: PlaceKind, r: number): number {
  const base = 1 + Math.floor(Math.hypot(x, z) / 170) + (r > 0.7 ? 1 : 0);
  const [min, max] =
    kind === 'anta' ? [1, 3] : kind === 'onca' ? [3, 6] : kind === 'loboGuara' ? [2, 5] : [1, 6];
  return Math.max(min, Math.min(max, base));
}

function buildGround(): ScenePartSpec[] {
  const b = new PartBuilder();
  const side = WORLD_GROUND_HALF * 2;
  b.box('ValleyFloorMundo', 0, -1, 0, side, 2, side, WORLD_GROUND_COLOR);
  const step = 104;
  const n = Math.floor((WORLD_GROUND_HALF - 110) / step);
  for (let i = -n; i <= n; i++) {
    for (let j = -n; j <= n; j++) {
      const x = i * step + (hash2(i, j, 11) - 0.5) * 70;
      const z = j * step + (hash2(i, j, 12) - 0.5) * 70;
      const region = getRegion(x, z);
      const tones = GROUND_TONES[region];
      const inMeadow = region === 'campo';
      if (inMeadow && hash2(i, j, 13) < 0.2) continue;
      const d = inMeadow ? 46 + hash2(i, j, 14) * 60 : 132 + hash2(i, j, 14) * 58;
      // Alturas diferentes para as manchas não piscarem onde se cruzam
      const top = 0.03 + Math.floor(hash2(i, j, 15) * 8) * 0.012;
      b.box(
        'ValleyFloorMancha',
        x,
        top - 0.05,
        z,
        d,
        0.1,
        d,
        tones[hash2(i, j, 16) < 0.5 ? 0 : 1],
        'smoothPlastic',
        { shape: 'cylinder', canCollide: false }
      );
    }
  }
  return b.parts;
}

export function buildWorldMap(): WorldMap {
  const places: WorldPlace[] = [{ id: 'cidade', kind: 'cidade', level: 1, x: 0, z: 0, yaw: 0 }];
  const landmarks: PropInstance[] = [];
  const props: PropInstance[] = [];
  const keep: Keepout[] = [{ x: 0, z: 0, r: CITY_RADIUS }];

  const addPlace = (kind: PlaceKind, x: number, z: number, level: number) => {
    const i = places.length;
    const creature = kind === 'anta' || kind === 'queixada' || kind === 'loboGuara' || kind === 'onca';
    // Criaturas de lado para a câmera, para a silhueta aparecer
    const side = hash2(i, 3, 21) < 0.5 ? -1 : 1;
    const yaw = creature ? side * (0.75 + hash2(i, 4, 22) * 0.6) : (hash2(i, 5, 23) - 0.5) * 0.5;
    places.push({ id: `lugar-${i}`, kind, level, x, z, yaw });
    keep.push({ x, z, r: PLACE_RADIUS });
  };

  for (const [kind, x, z, level] of STARTER_PLACES) addPlace(kind, x, z, level);

  // Montanhas: as da primeira tela, algumas no interior e o anel que fecha o mapa
  const addMountain = (prefab: 'montanha' | 'morro', x: number, z: number, scale: number) => {
    const yaw = (hash2(Math.round(x), Math.round(z), 31) - 0.5) * 0.9;
    landmarks.push({ prefab, x, z, yaw, scale });
    keep.push({ x, z, r: (prefab === 'montanha' ? 24 : 15) * scale });
  };
  for (const [x, z, s] of STARTER_MOUNTAINS) addMountain('montanha', x, z, s);

  for (let i = -3; i <= 3; i++) {
    for (let j = -3; j <= 3; j++) {
      const x = i * 210 + (hash2(i, j, 41) - 0.5) * 130;
      const z = j * 210 + (hash2(i, j, 42) - 0.5) * 130;
      if (Math.hypot(x, z) < 250 || Math.abs(x) > 700 || Math.abs(z) > 700) continue;
      const rocky = getRegion(x, z) === 'serra';
      if (hash2(i, j, 43) > (rocky ? 0.9 : 0.45)) continue;
      const prefab = rocky || hash2(i, j, 44) < 0.5 ? 'montanha' : 'morro';
      const scale = 1 + hash2(i, j, 45) * 0.6;
      if (isFree(keep, x, z, 30 * scale)) addMountain(prefab, x, z, scale);
    }
  }

  for (let t = -900; t <= 900; t += 62) {
    for (let side = 0; side < 4; side++) {
      for (let row = 0; row < 2; row++) {
        const out = 776 + row * 96 + hash2(t, side, 51 + row) * 40;
        const along = t + (hash2(t, side, 53 + row) - 0.5) * 36;
        const x = side === 0 ? along : side === 1 ? along : side === 2 ? -out : out;
        const z = side === 0 ? -out : side === 1 ? out : along;
        const scale = 1.55 + hash2(t, side, 55 + row) * 0.7 + row * 0.35;
        addMountain('montanha', x, z, scale);
      }
    }
  }

  // Lugares do resto do mundo: no máximo um por célula, sem se encostar
  const cell = 130;
  for (let i = -5; i <= 5; i++) {
    for (let j = -5; j <= 5; j++) {
      const x = Math.round(i * cell + (hash2(i, j, 61) - 0.5) * 84);
      const z = Math.round(j * cell + (hash2(i, j, 62) - 0.5) * 84);
      if (Math.hypot(x, z) < 190 || Math.abs(x) > 660 || Math.abs(z) > 660) continue;
      if (hash2(i, j, 63) < 0.1) continue;
      if (!isFree(keep, x, z, PLACE_RADIUS)) continue;
      const kind = randomKind(getRegion(x, z), hash2(i, j, 64));
      addPlace(kind, x, z, levelAt(x, z, kind, hash2(i, j, 65)));
    }
  }

  // Caminhos de pedra do Castelo até os lugares mais próximos
  const paths: Array<[number, number]> = [
    [6, 62],
    [-90, -16],
    [98, 38],
  ];
  paths.forEach(([tx, tz], p) => {
    const length = Math.hypot(tx, tz);
    const nx = -tz / length;
    const nz = tx / length;
    for (let d = 22; d < length; d += 6.5) {
      const t = d / length;
      const bend = Math.sin(t * Math.PI) * (p % 2 ? -13 : 13);
      const x = tx * t + nx * bend + (hash2(p, Math.round(d), 71) - 0.5) * 3;
      const z = tz * t + nz * bend + (hash2(p, Math.round(d), 72) - 0.5) * 3;
      props.push({
        prefab: 'laje',
        x,
        z,
        yaw: Math.atan2(tx, tz) + (hash2(p, Math.round(d), 73) - 0.5) * 0.7,
        scale: 1,
      });
      keep.push({ x, z, r: 3 });
    }
  });

  // Vegetação e pedras, bloco por bloco
  const edge = Math.ceil(760 / WORLD_CHUNK);
  const scatter = (prefab: PrefabKey, x: number, z: number, radius: number, seed: number) => {
    if (Math.abs(x) > 756 || Math.abs(z) > 756 || !isFree(keep, x, z, radius)) return;
    const yaw = hash2(Math.round(x), Math.round(z), seed) * Math.PI * 2;
    const scale = 0.85 + hash2(Math.round(x), Math.round(z), seed + 1) * 0.35;
    props.push({ prefab, x, z, yaw, scale: Math.round(scale * 100) / 100 });
  };

  const treesFor = (region: RegionId, r: number): PrefabKey => {
    if (region === 'mata') return r < 0.6 ? 'araucaria' : r < 0.85 ? 'pinheiro' : 'arvore';
    if (region === 'serra') return r < 0.8 ? 'pinheiro' : 'araucaria';
    if (region === 'cerrado') return r < 0.4 ? 'cerrado' : r < 0.9 ? 'ipe' : 'arvore';
    if (region === 'chapada') return r < 0.7 ? 'cerrado' : 'ipe';
    return r < 0.55 ? 'pinheiro' : r < 0.75 ? 'araucaria' : r < 0.93 ? 'arvore' : 'ipe';
  };

  for (let cx = -edge; cx < edge; cx++) {
    for (let cz = -edge; cz < edge; cz++) {
      const ox = cx * WORLD_CHUNK;
      const oz = cz * WORLD_CHUNK;
      const centerRegion = getRegion(ox + WORLD_CHUNK / 2, oz + WORLD_CHUNK / 2);
      const groves = centerRegion === 'mata' ? 4 : centerRegion === 'chapada' ? 2 : 3;
      for (let g = 0; g < groves; g++) {
        const seed = 100 + g * 7;
        const gx = ox + hash2(cx, cz, seed) * WORLD_CHUNK;
        const gz = oz + hash2(cx, cz, seed + 1) * WORLD_CHUNK;
        const region = getRegion(gx, gz);
        const trees = 4 + Math.floor(hash2(cx, cz, seed + 2) * 6);
        const main = treesFor(region, hash2(cx, cz, seed + 3));
        for (let t = 0; t < trees; t++) {
          const a = hash2(cx * 31 + t, cz, seed + 4) * Math.PI * 2;
          const rad = Math.sqrt(hash2(cx, cz * 31 + t, seed + 5)) * 26;
          const x = gx + Math.cos(a) * rad;
          const z = gz + Math.sin(a) * rad * 0.7;
          const before = props.length;
          scatter(main, x, z, 4, seed + 6);
          if (props.length > before) keep.push({ x, z, r: 2.4 });
        }
      }
      for (let k = 0; k < 14; k++) {
        const x = ox + hash2(cx + k * 23, cz, 91) * WORLD_CHUNK;
        const z = oz + hash2(cx, cz + k * 23, 92) * WORLD_CHUNK;
        const region = getRegion(x, z);
        if (region === 'campo' || region === 'mata' || region === 'serra') scatter('capim', x, z, 2, 93);
      }
      for (let k = 0; k < 9; k++) {
        const x = ox + hash2(cx + k * 17, cz, 81) * WORLD_CHUNK;
        const z = oz + hash2(cx, cz + k * 17, 82) * WORLD_CHUNK;
        const r = hash2(cx * 13 + k, cz * 7, 83);
        const prefab: PrefabKey = r < 0.3 ? 'pedra' : r < 0.55 ? 'moita' : r < 0.85 ? 'flores' : 'pedrao';
        scatter(prefab, x, z, prefab === 'pedrao' ? 7 : 3, 84);
      }
    }
  }

  return { ground: buildGround(), landmarks, props, places };
}

let cached: WorldMap | null = null;

/** O mapa é sempre o mesmo: monta uma vez só. */
export function getWorldMap(): WorldMap {
  cached ??= buildWorldMap();
  return cached;
}
