/**
 * Coleta no Mapa do Mundo: uma equipe sai do reino, trabalha numa roça (comida) ou num
 * garimpo (ouro) e volta com a carga. As mesmas regras valem na web e no Roblox
 * (o Roblox recebe estes números pelo módulo de dados do mundo).
 */
import type { KingdomState } from './kingdomState';

export type GatherKind = 'roca' | 'garimpo';
export type GatherResource = 'food' | 'gold';

export const GATHER_RULES = {
  /** Carga por nível do lugar. */
  perLevel: { roca: 60, garimpo: 80 } as Record<GatherKind, number>,
  /** Tempo de trabalho no lugar: base + nível × porNivel (segundos). */
  workBaseSeconds: 40,
  workPerLevelSeconds: 20,
  /** Viagem (ida ou volta): base + distância ÷ velocidade (segundos). */
  travelBaseSeconds: 10,
  travelStudsPerSecond: 12,
  /** Depois da equipe voltar, o lugar descansa antes de render de novo. */
  restSeconds: 300,
} as const;

export interface GatherMarch {
  placeId: string;
  kind: GatherKind;
  level: number;
  amount: number;
  /** Momentos em milissegundos: saída, chegada no lugar, saída do lugar e volta ao reino. */
  startedAt: number;
  arriveAt: number;
  leaveAt: number;
  returnAt: number;
}

export type MarchPhase = 'ida' | 'coletando' | 'volta';

export interface GatherSpot {
  id: string;
  kind: string;
  level: number;
  x: number;
  z: number;
}

export function isGatherKind(kind: unknown): kind is GatherKind {
  return kind === 'roca' || kind === 'garimpo';
}

export function gatherResource(kind: GatherKind): GatherResource {
  return kind === 'roca' ? 'food' : 'gold';
}

export function resourceLabel(kind: GatherKind): 'Comida' | 'Ouro' {
  return kind === 'roca' ? 'Comida' : 'Ouro';
}

/** Equipes de coleta ao mesmo tempo, conforme o nível do Castelo. */
export function maxGatherTeams(keepLevel: number): number {
  if (keepLevel >= 15) return 3;
  return keepLevel >= 5 ? 2 : 1;
}

export function gatherPlan(kind: GatherKind, level: number, x: number, z: number) {
  const travelSeconds = Math.round(
    GATHER_RULES.travelBaseSeconds + Math.hypot(x, z) / GATHER_RULES.travelStudsPerSecond
  );
  const workSeconds = GATHER_RULES.workBaseSeconds + level * GATHER_RULES.workPerLevelSeconds;
  return {
    amount: GATHER_RULES.perLevel[kind] * level,
    travelSeconds,
    workSeconds,
    totalSeconds: travelSeconds * 2 + workSeconds,
  };
}

export function marchPhase(march: GatherMarch, nowMs: number): MarchPhase {
  if (nowMs < march.arriveAt) return 'ida';
  return nowMs < march.leaveAt ? 'coletando' : 'volta';
}

/** Posição da equipe no caminho: 0 = no reino, 1 = no lugar. */
export function marchProgress(march: GatherMarch, nowMs: number): number {
  const clamp = (v: number) => Math.min(1, Math.max(0, v));
  const phase = marchPhase(march, nowMs);
  if (phase === 'ida') {
    return clamp((nowMs - march.startedAt) / Math.max(1, march.arriveAt - march.startedAt));
  }
  if (phase === 'coletando') return 1;
  return 1 - clamp((nowMs - march.leaveAt) / Math.max(1, march.returnAt - march.leaveAt));
}

export function startGathering(
  state: KingdomState,
  spot: GatherSpot,
  nowMs: number
): { ok: boolean; state: KingdomState; message: string } {
  const fail = (message: string) => ({ ok: false, state, message });
  if (!isGatherKind(spot.kind)) return fail('Este lugar não tem o que coletar.');
  const marches = state.marches ?? [];
  if (marches.some((m) => m.placeId === spot.id)) return fail('Já há uma equipe neste lugar.');
  const teams = maxGatherTeams(state.plots.centro?.level ?? 1);
  if (marches.length >= teams) return fail('Todas as equipes estão fora. Espere uma voltar.');
  if ((state.restingNodes?.[spot.id] ?? 0) > nowMs) return fail('Este lugar ainda está se recuperando.');

  const plan = gatherPlan(spot.kind, spot.level, spot.x, spot.z);
  const arriveAt = nowMs + plan.travelSeconds * 1000;
  const leaveAt = arriveAt + plan.workSeconds * 1000;
  const march: GatherMarch = {
    placeId: spot.id,
    kind: spot.kind,
    level: spot.level,
    amount: plan.amount,
    startedAt: nowMs,
    arriveAt,
    leaveAt,
    returnAt: leaveAt + plan.travelSeconds * 1000,
  };
  return {
    ok: true,
    state: { ...state, marches: [...marches, march] },
    message: 'Equipe a caminho.',
  };
}

/** Entrega a carga das equipes que já voltaram (também vale para quem ficou fora do jogo). */
export function finishGathering(
  state: KingdomState,
  nowMs: number
): { state: KingdomState; gold: number; food: number; messages: string[] } {
  const marches = state.marches ?? [];
  const back = marches.filter((m) => m.returnAt <= nowMs);
  if (back.length === 0) return { state, gold: 0, food: 0, messages: [] };

  let gold = 0;
  let food = 0;
  const messages: string[] = [];
  const restingNodes: Record<string, number> = {};
  for (const [id, until] of Object.entries(state.restingNodes ?? {})) {
    if (until > nowMs) restingNodes[id] = until;
  }
  for (const march of back) {
    if (gatherResource(march.kind) === 'gold') gold += march.amount;
    else food += march.amount;
    messages.push(`Equipe de volta: +${march.amount} ${resourceLabel(march.kind)}.`);
    const restUntil = march.returnAt + GATHER_RULES.restSeconds * 1000;
    if (restUntil > nowMs) restingNodes[march.placeId] = restUntil;
  }
  return {
    state: {
      ...state,
      gold: state.gold + gold,
      food: state.food + food,
      marches: marches.filter((m) => m.returnAt > nowMs),
      restingNodes,
    },
    gold,
    food,
    messages,
  };
}

/** Limpa o que vier do arquivo salvo: só passa marcha completa e com números válidos. */
export function sanitizeGathering(
  rawMarches: unknown,
  rawResting: unknown
): { marches: GatherMarch[]; restingNodes: Record<string, number> } {
  const num = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && v >= 0;
  const marches: GatherMarch[] = [];
  for (const raw of Array.isArray(rawMarches) ? rawMarches.slice(0, 3) : []) {
    const m = raw as Partial<GatherMarch> | null;
    if (!m || typeof m.placeId !== 'string' || !isGatherKind(m.kind)) continue;
    if (![m.level, m.amount, m.startedAt, m.arriveAt, m.leaveAt, m.returnAt].every(num)) continue;
    marches.push({
      placeId: m.placeId,
      kind: m.kind,
      level: m.level!,
      amount: Math.min(Math.floor(m.amount!), GATHER_RULES.perLevel[m.kind] * 25),
      startedAt: m.startedAt!,
      arriveAt: m.arriveAt!,
      leaveAt: m.leaveAt!,
      returnAt: m.returnAt!,
    });
  }
  const restingNodes: Record<string, number> = {};
  if (rawResting && typeof rawResting === 'object') {
    for (const [id, until] of Object.entries(rawResting as Record<string, unknown>)) {
      if (num(until)) restingNodes[id] = until;
    }
  }
  return { marches, restingNodes };
}
