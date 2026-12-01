import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { MONSTER_BY_ID } from './data';
import { buildPc, CLASSES } from './data/kits';
import { parseDice, rollTotal } from './engine/dice';
import { die, tableRng } from './engine/rng';
import type { AbilityKey, ClassId, ConditionId, PartyCondition, PcSpec } from './engine/types';

/** How tightly the party stands: decides how many one breath weapon can catch. */
export type Formation = 'bunched' | 'loose' | 'spread';
export const AREA_SHARE: Record<Formation, number> = { bunched: 1, loose: 0.75, spread: 0.5 };

export interface Group {
  monsterId: string;
  count: number;
}

export interface Combatant {
  id: string;
  name: string;
  side: 'pc' | 'monster';
  monsterId?: string;
  init: number;
  initBonus: number;
  ac: number;
  hp: number;
  maxHp: number;
  temp: number;
  conditions: ConditionId[];
  concentrating: boolean;
  dsPass: number;
  dsFail: number;
  dead: boolean;
  /** recharge abilities waiting to come back */
  spent: string[];
  legendaryLeft: number;
  lrLeft: number;
  /** kept off the player screen */
  hidden: boolean;
}

export interface Combat {
  round: number;
  turnId: string | null;
  order: string[];
  byId: Record<string, Combatant>;
}

export interface LogEntry {
  id: string;
  kind: 'roll' | 'attack' | 'save' | 'note';
  who?: string;
  whoSide?: 'pc' | 'monster';
  text: string;
  detail?: string;
  /** the number that matters: attack total, or the roll total */
  total?: number;
  natural?: number;
  crit?: boolean;
  fumble?: boolean;
  autoHit?: boolean;
  damage?: number;
  damageText?: string;
  save?: { ability: AbilityKey; dc: number; half: boolean };
  rider?: string;
  /** combatants this has already been applied to */
  applied: string[];
}

const uid = (): string => Math.random().toString(36).slice(2, 10);

const STARTER: PcSpec[] = (['fighter', 'cleric', 'rogue', 'wizard'] as ClassId[]).map((klass) => ({
  id: uid(),
  name: CLASSES[klass].label,
  klass,
  level: 3,
}));

function sortOrder(byId: Record<string, Combatant>): string[] {
  return Object.values(byId)
    .sort(
      (a, b) =>
        b.init - a.init ||
        b.initBonus - a.initBonus ||
        (a.side === b.side ? 0 : a.side === 'pc' ? -1 : 1) ||
        a.name.localeCompare(b.name, undefined, { numeric: true }),
    )
    .map((c) => c.id);
}

const blank = { temp: 0, conditions: [], concentrating: false, dsPass: 0, dsFail: 0, dead: false, spent: [], hidden: false };

function newMonster(monsterId: string, name: string, init: number, rollHp: boolean): Combatant | null {
  const def = MONSTER_BY_ID.get(monsterId);
  if (!def) return null;
  const hp = rollHp && def.hpDice ? Math.max(1, rollTotal(parseDice(def.hpDice), tableRng)) : def.hp;
  return {
    ...blank,
    conditions: [],
    spent: [],
    id: uid(),
    name,
    side: 'monster',
    monsterId,
    init,
    initBonus: def.initBonus,
    ac: def.ac,
    hp,
    maxHp: hp,
    legendaryLeft: def.legendary?.perRound ?? 0,
    lrLeft: def.traits.legendaryResistance ?? 0,
  };
}

export type Tab = 'learn' | 'story' | 'night' | 'plan' | 'table';

interface State {
  tab: Tab;
  party: PcSpec[];
  condition: PartyCondition;
  groups: Group[];
  ruthless: boolean;
  formation: Formation;
  seed: number;
  combat: Combat | null;
  selectedId: string | null;
  log: LogEntry[];
  /** the screen to go back to when the fight ends, when it was started from somewhere else */
  returnTo: Tab | null;

  setTab: (tab: Tab) => void;
  addPc: (klass: ClassId) => void;
  updatePc: (id: string, patch: Partial<PcSpec>) => void;
  removePc: (id: string) => void;
  setCondition: (c: PartyCondition) => void;
  addMonster: (monsterId: string, n?: number) => void;
  setCount: (monsterId: string, count: number) => void;
  clearEncounter: () => void;
  /** Set up a fight from a lesson: put the party at one level, replace the encounter, and show it. */
  loadFight: (level: number, groups: Group[], tab?: Tab) => void;
  setRuthless: (on: boolean) => void;
  setFormation: (f: Formation) => void;
  reroll: () => void;

  startCombat: (opts: { pcInit: Record<string, number | undefined>; rollHp: boolean; returnTo?: Tab }) => void;
  endCombat: () => void;
  nextTurn: () => void;
  prevTurn: () => void;
  select: (id: string | null) => void;
  patch: (id: string, patch: Partial<Combatant>) => void;
  setInit: (id: string, init: number) => void;
  damage: (id: string, amount: number) => void;
  heal: (id: string, amount: number) => void;
  toggleCondition: (id: string, c: ConditionId) => void;
  deathSave: (id: string, passed: boolean) => void;
  addToCombat: (monsterId: string) => void;
  removeCombatant: (id: string) => void;

  pushLog: (entries: LogEntry[]) => void;
  markApplied: (logId: string, targetId: string) => void;
  clearLog: () => void;
}

export const newLogId = uid;

export const useStore = create<State>()(
  persist(
    (set, get) => {
      const note = (text: string, who?: string): LogEntry => ({ id: uid(), kind: 'note', text, who, applied: [] });
      const edit = (id: string, fn: (c: Combatant) => Combatant, extra: LogEntry[] = []) => {
        const combat = get().combat;
        const c = combat?.byId[id];
        if (!combat || !c) return;
        set({
          combat: { ...combat, byId: { ...combat.byId, [id]: fn(c) } },
          log: extra.length ? [...extra, ...get().log].slice(0, 150) : get().log,
        });
      };

      return {
        tab: 'learn',
        party: STARTER,
        condition: 'fresh',
        groups: [{ monsterId: 'goblin', count: 4 }],
        ruthless: false,
        formation: 'loose',
        seed: 1,
        combat: null,
        selectedId: null,
        log: [],
        returnTo: null,

        setTab: (tab) => set({ tab }),
        addPc: (klass) => {
          const party = get().party;
          const level = party.length ? party[party.length - 1].level : 3;
          const base = CLASSES[klass].label;
          const taken = party.filter((p) => p.name === base || p.name.startsWith(`${base} `)).length;
          set({ party: [...party, { id: uid(), name: taken ? `${base} ${taken + 1}` : base, klass, level }] });
        },
        updatePc: (id, patch) => set({ party: get().party.map((p) => (p.id === id ? { ...p, ...patch } : p)) }),
        removePc: (id) => set({ party: get().party.filter((p) => p.id !== id) }),
        setCondition: (condition) => set({ condition }),
        addMonster: (monsterId, n = 1) => {
          const groups = get().groups;
          const found = groups.find((g) => g.monsterId === monsterId);
          set({
            groups: found
              ? groups.map((g) => (g === found ? { ...g, count: Math.min(40, g.count + n) } : g))
              : [...groups, { monsterId, count: n }],
          });
        },
        setCount: (monsterId, count) =>
          set({
            groups:
              count <= 0
                ? get().groups.filter((g) => g.monsterId !== monsterId)
                : get().groups.map((g) => (g.monsterId === monsterId ? { ...g, count: Math.min(40, count) } : g)),
          }),
        clearEncounter: () => set({ groups: [] }),
        loadFight: (level, groups, tab = 'plan') =>
          set({
            party: (get().party.length ? get().party : STARTER).map((p) => ({ ...p, level: Math.max(1, Math.min(20, level)) })),
            groups: groups
              .filter((g) => MONSTER_BY_ID.has(g.monsterId))
              .map((g) => ({ monsterId: g.monsterId, count: Math.max(1, Math.min(40, g.count)) })),
            condition: 'fresh',
            ruthless: false,
            tab,
          }),
        setRuthless: (ruthless) => set({ ruthless }),
        setFormation: (formation) => set({ formation }),
        reroll: () => set({ seed: get().seed + 1 }),

        startCombat: ({ pcInit, rollHp, returnTo }) => {
          const { party, groups, condition } = get();
          const byId: Record<string, Combatant> = {};
          for (const pc of party) {
            const def = buildPc(pc, condition);
            byId[pc.id] = {
              ...blank,
              conditions: [],
              spent: [],
              id: pc.id,
              name: pc.name,
              side: 'pc',
              init: pcInit[pc.id] ?? die(tableRng, 20) + def.initBonus,
              initBonus: def.initBonus,
              ac: def.ac,
              hp: def.startHp ?? def.hp,
              maxHp: def.hp,
              legendaryLeft: 0,
              lrLeft: 0,
            };
          }
          for (const g of groups) {
            const def = MONSTER_BY_ID.get(g.monsterId);
            if (!def) continue;
            const init = die(tableRng, 20) + def.initBonus;
            for (let i = 1; i <= g.count; i++) {
              const m = newMonster(g.monsterId, g.count > 1 ? `${def.name} ${i}` : def.name, init, rollHp);
              if (m) byId[m.id] = m;
            }
          }
          const order = sortOrder(byId);
          set({
            combat: { round: 1, turnId: order[0] ?? null, order, byId },
            selectedId: order[0] ?? null,
            tab: 'table',
            returnTo: returnTo ?? null,
            log: [note('Initiative rolled. Round 1.'), ...get().log].slice(0, 150),
          });
        },
        endCombat: () => {
          const back = get().returnTo;
          set({ combat: null, selectedId: null, returnTo: null, ...(back ? { tab: back } : {}) });
        },

        nextTurn: () => {
          const combat = get().combat;
          if (!combat || !combat.order.length) return;
          const { order, byId } = combat;
          let i = combat.turnId ? order.indexOf(combat.turnId) : -1;
          let round = combat.round;
          for (let step = 0; step < order.length; step++) {
            i++;
            if (i >= order.length) {
              i = 0;
              round++;
            }
            const c = byId[order[i]];
            if (!(c.side === 'monster' && c.dead)) break;
          }
          const next = byId[order[i]];
          const logs: LogEntry[] = [];
          if (round !== combat.round) logs.push(note(`Round ${round}.`));
          let upkeep = next;
          const def = next.monsterId ? MONSTER_BY_ID.get(next.monsterId) : undefined;
          if (def && !next.dead) {
            let spent = next.spent;
            for (const name of next.spent) {
              const a = def.actions.find((x) => x.name === name);
              if (!a?.recharge) continue;
              const r = die(tableRng, 6);
              if (r >= a.recharge) {
                spent = spent.filter((s) => s !== name);
                logs.unshift(note(`recharges ${name} (rolled ${r}).`, next.name));
              } else {
                logs.unshift(note(`does not recharge ${name} (rolled ${r}, needs ${a.recharge}+).`, next.name));
              }
            }
            upkeep = { ...next, spent, legendaryLeft: def.legendary?.perRound ?? 0 };
          }
          set({
            combat: { ...combat, round, turnId: next.id, byId: { ...byId, [next.id]: upkeep } },
            selectedId: next.id,
            log: logs.length ? [...logs, ...get().log].slice(0, 150) : get().log,
          });
        },
        prevTurn: () => {
          const combat = get().combat;
          if (!combat || !combat.order.length) return;
          let i = combat.turnId ? combat.order.indexOf(combat.turnId) : 0;
          let round = combat.round;
          i--;
          if (i < 0) {
            if (round === 1) return;
            i = combat.order.length - 1;
            round--;
          }
          set({ combat: { ...combat, round, turnId: combat.order[i] }, selectedId: combat.order[i] });
        },
        select: (selectedId) => set({ selectedId }),
        patch: (id, patch) => edit(id, (c) => ({ ...c, ...patch })),
        setInit: (id, init) => {
          const combat = get().combat;
          if (!combat?.byId[id]) return;
          const byId = { ...combat.byId, [id]: { ...combat.byId[id], init } };
          set({ combat: { ...combat, byId, order: sortOrder(byId) } });
        },

        damage: (id, amount) => {
          if (!(amount > 0)) return;
          const c = get().combat?.byId[id];
          if (!c) return;
          const logs: LogEntry[] = [];
          const soaked = Math.min(c.temp, amount);
          const rest = amount - soaked;
          let next: Combatant = { ...c, temp: c.temp - soaked };
          if (c.hp === 0 && c.side === 'pc' && !c.dead) {
            const fails = Math.min(3, c.dsFail + 1);
            next = { ...next, dsFail: fails, dead: fails >= 3 };
            logs.push(note(fails >= 3 ? 'dies.' : 'is hit while down: one failed death save.', c.name));
          } else {
            const hp = Math.max(0, c.hp - rest);
            next = { ...next, hp };
            if (hp === 0 && c.hp > 0) {
              if (c.side === 'monster') {
                next.dead = true;
                logs.push(note('dies.', c.name));
              } else if (rest - c.hp >= c.maxHp) {
                next.dead = true;
                logs.push(note('is killed outright by massive damage.', c.name));
              } else {
                next.conditions = c.conditions.includes('unconscious') ? c.conditions : [...c.conditions, 'unconscious'];
                next.concentrating = false;
                next.dsPass = 0;
                next.dsFail = 0;
                logs.push(note('goes down.', c.name));
              }
            } else if (c.concentrating && rest > 0) {
              logs.push(note(`must make a DC ${Math.max(10, Math.floor(rest / 2))} Constitution save to keep concentrating.`, c.name));
            }
          }
          edit(id, () => next, logs);
        },
        heal: (id, amount) => {
          if (!(amount > 0)) return;
          edit(id, (c) => ({
            ...c,
            hp: Math.min(c.maxHp, c.hp + amount),
            dead: false,
            dsPass: 0,
            dsFail: 0,
            conditions: c.hp === 0 ? c.conditions.filter((x) => x !== 'unconscious') : c.conditions,
          }));
        },
        toggleCondition: (id, cond) =>
          edit(id, (c) => ({
            ...c,
            conditions: c.conditions.includes(cond) ? c.conditions.filter((x) => x !== cond) : [...c.conditions, cond],
          })),
        deathSave: (id, passed) => {
          const c = get().combat?.byId[id];
          if (!c) return;
          const dsPass = Math.min(3, c.dsPass + (passed ? 1 : 0));
          const dsFail = Math.min(3, c.dsFail + (passed ? 0 : 1));
          const logs: LogEntry[] = [];
          if (dsFail >= 3) logs.push(note('fails a third death save and dies.', c.name));
          else if (dsPass >= 3) logs.push(note('stabilizes.', c.name));
          edit(id, () => ({ ...c, dsPass, dsFail, dead: dsFail >= 3 }), logs);
        },
        addToCombat: (monsterId) => {
          const combat = get().combat;
          const def = MONSTER_BY_ID.get(monsterId);
          if (!combat || !def) return;
          const same = Object.values(combat.byId).filter((c) => c.monsterId === monsterId).length;
          const m = newMonster(monsterId, `${def.name} ${same + 1}`, die(tableRng, 20) + def.initBonus, false);
          if (!m) return;
          const byId = { ...combat.byId, [m.id]: m };
          set({
            combat: { ...combat, byId, order: sortOrder(byId) },
            log: [note(`joins the fight (initiative ${m.init}).`, m.name), ...get().log].slice(0, 150),
          });
        },
        removeCombatant: (id) => {
          const combat = get().combat;
          if (!combat?.byId[id]) return;
          const byId = { ...combat.byId };
          delete byId[id];
          const order = combat.order.filter((x) => x !== id);
          let turnId = combat.turnId;
          if (turnId === id) {
            const at = combat.order.indexOf(id);
            turnId = order.length ? order[at % order.length] : null;
          }
          set({ combat: { ...combat, byId, order, turnId }, selectedId: get().selectedId === id ? turnId : get().selectedId });
        },

        pushLog: (entries) => set({ log: [...entries, ...get().log].slice(0, 150) }),
        markApplied: (logId, targetId) =>
          set({ log: get().log.map((l) => (l.id === logId ? { ...l, applied: [...l.applied, targetId] } : l)) }),
        clearLog: () => set({ log: [] }),
      };
    },
    {
      name: 'augury',
      version: 3,
      // Version 2 added the Story screen and version 3 the Learn screen; each opens on the new one once.
      // Everything else carries over.
      migrate: (saved, version) => (version < 3 && saved && typeof saved === 'object' ? { ...saved, tab: 'learn' } : saved),
      partialize: (s) => ({
        tab: s.tab,
        party: s.party,
        condition: s.condition,
        groups: s.groups,
        ruthless: s.ruthless,
        formation: s.formation,
        seed: s.seed,
        combat: s.combat,
        selectedId: s.selectedId,
        log: s.log.slice(0, 60),
        returnTo: s.returnTo,
      }),
    },
  ),
);
