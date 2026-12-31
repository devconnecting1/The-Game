import test from 'node:test';
import assert from 'node:assert/strict';
import { buildKingshotRbxlx } from './rbxlxBuilder';
import { buildWorldClientLuau, buildWorldDataLuau } from './worldLuau';
import {
  buildWorldMap,
  getWorldCoords,
  placePrefab,
  WORLD_CAMERA_LIMIT,
  WORLD_CHUNK,
  WORLD_GROUND_HALF,
  WORLD_HALF,
} from './worldMapSpec';

test('Mapa do Mundo: grande, igual em toda execução e com o Castelo no centro', () => {
  const map = buildWorldMap();
  assert.deepEqual(map, buildWorldMap(), 'o mapa precisa ser o mesmo para todo jogador');
  assert.ok(WORLD_HALF * 2 >= 1600);
  assert.ok(WORLD_CAMERA_LIMIT < WORLD_HALF && WORLD_HALF < WORLD_GROUND_HALF);

  const city = map.places[0];
  assert.deepEqual([city.kind, city.x, city.z], ['cidade', 0, 0]);
  assert.deepEqual(getWorldCoords(0, 0), { x: 200, y: 200 });

  assert.ok(map.places.length >= 50, `poucos lugares: ${map.places.length}`);
  for (const kind of ['ruina', 'roca', 'garimpo', 'acampamento', 'anta', 'queixada', 'loboGuara', 'onca']) {
    assert.ok(map.places.some((p) => p.kind === kind), `falta ${kind}`);
  }
  for (const p of map.places) {
    assert.ok(Math.abs(p.x) <= WORLD_HALF && Math.abs(p.z) <= WORLD_HALF, `${p.id} fora do mapa`);
    assert.ok(p.level >= 1 && p.level <= 6, `${p.id} com nível ${p.level}`);
  }
  for (let i = 0; i < map.places.length; i++) {
    for (let j = i + 1; j < map.places.length; j++) {
      const a = map.places[i];
      const b = map.places[j];
      assert.ok(Math.hypot(a.x - b.x, a.z - b.z) >= 30, `${a.id} encosta em ${b.id}`);
    }
  }
});

test('Mapa do Mundo: a primeira tela do celular fica leve', () => {
  const map = buildWorldMap();
  const inView = (x: number, z: number) => Math.abs(x) < 320 && z > -260 && z < 190;
  const parts = [...map.landmarks, ...map.props]
    .filter((p) => inView(p.x, p.z))
    .reduce((sum, p) => sum + placePrefab(p).length, 0);
  assert.ok(parts < 4000, `peças demais em volta do Castelo: ${parts}`);
  assert.ok(WORLD_CHUNK <= 160);
});

test('Mapa do Mundo no Roblox: scripts no arquivo, dentro do limite de tamanho', () => {
  const data = buildWorldDataLuau();
  const client = buildWorldClientLuau();
  // O campo Source de um script do Roblox aceita menos de 200 mil caracteres
  assert.ok(data.length < 199_000, `dados do mundo grandes demais: ${data.length}`);
  assert.ok(client.length < 199_000);
  assert.ok(!data.includes('NaN') && !data.includes('undefined'));
  assert.ok(client.includes('CornerWedgePart'));

  const xml = buildKingshotRbxlx();
  assert.ok(xml.includes('<string name="Name">KingshotMundoDados</string>'));
  assert.ok(xml.includes('<string name="Name">KingshotMundo</string>'));
  assert.ok(xml.includes('GetAttribute(&quot;NoMundo&quot;)'));
});
