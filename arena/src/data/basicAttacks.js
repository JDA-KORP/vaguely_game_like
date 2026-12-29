/**
 * Pure Data Layer: Zero-Cost Basic Attack Definitions
 * Zero DOM/browser globals — safe for Node.js, workers, and shard servers.
 */

export const BASIC_ATTACKS = Object.freeze({
  warrior: Object.freeze({
    id: 'warrior_basic',
    kind: 'melee',
    cost: 0,
    cooldown: 0.62,
    motion: 'lunge_forward',
    primitives: Object.freeze([
      Object.freeze({
        type: 'arc_sweep',
        radius: 2.2,
        angleSpan: 1.05,
        singleTarget: true,
        dmgMult: 1.35,
        kb: 4.2,
        colorStart: '#f8fafc',
        colorEnd: '#e64855',
      }),
    ]),
  }),

  paladin: Object.freeze({
    id: 'paladin_basic',
    kind: 'melee',
    cost: 0,
    cooldown: 0.68,
    motion: 'lunge_forward',
    primitives: Object.freeze([
      Object.freeze({
        type: 'arc_sweep',
        radius: 2.45,
        angleSpan: 2.1,
        dmgMult: 1.30,
        defScale: 0.25,
        kb: 4.4,
        colorStart: '#fef08a',
        colorEnd: '#fbbf24',
      }),
    ]),
  }),

  assassin: Object.freeze({
    id: 'assassin_basic',
    kind: 'melee',
    cost: 0,
    cooldown: 0.50,
    motion: 'lunge_forward',
    primitives: Object.freeze([
      Object.freeze({
        type: 'arc_sweep',
        radius: 2.15,
        angleSpan: 2.1,
        dmgMult: 1.20,
        kb: 2.8,
        colorStart: '#f8fafc',
        colorEnd: '#fb7185',
      }),
    ]),
  }),

  cleric: Object.freeze({
    id: 'cleric_basic',
    kind: 'melee',
    cost: 0,
    cooldown: 0.66,
    motion: 'lunge_forward',
    primitives: Object.freeze([
      Object.freeze({
        type: 'arc_sweep',
        radius: 2.3,
        angleSpan: 1.65,
        dmgMult: 1.35,
        kb: 3.8,
        colorStart: '#fef08a',
        colorEnd: '#f5c542',
      }),
    ]),
  }),

  ranger: Object.freeze({
    id: 'ranger_basic',
    kind: 'ranged_arrow',
    cost: 0,
    cooldown: 0.60,
    motion: 'bow_draw',
    primitives: Object.freeze([
      Object.freeze({
        type: 'projectile_volley',
        count: 1,
        spread: 0,
        speed: 13.4,
        icon: 'arrow',
        color: '#4ade80',
        trailColor: '#bbf7d0',
        dmgMult: 1.35,
        life: 1.15,
      }),
    ]),
  }),

  witch: Object.freeze({
    id: 'witch_basic',
    kind: 'ranged_bolt',
    cost: 0,
    cooldown: 0.68,
    motion: 'cast_raise',
    primitives: Object.freeze([
      Object.freeze({
        type: 'projectile_volley',
        count: 1,
        spread: 0,
        speed: 12.2,
        icon: 'bolt',
        color: '#c084fc',
        trailColor: '#e9d5ff',
        dmgMult: 0.25,
        intScale: 0.90,
        life: 1.1,
      }),
    ]),
  }),

  necromancer: Object.freeze({
    id: 'necromancer_basic',
    kind: 'ranged_bolt',
    cost: 0,
    cooldown: 0.68,
    motion: 'cast_raise',
    primitives: Object.freeze([
      Object.freeze({
        type: 'projectile_volley',
        count: 1,
        spread: 0,
        speed: 12.2,
        icon: 'bolt',
        color: '#2dd4bf',
        trailColor: '#99f6e4',
        dmgMult: 0.25,
        intScale: 0.90,
        life: 1.1,
      }),
    ]),
  }),
});

/**
 * Returns the zero-cost basic attack definition for a playable class.
 * @param {string} classId
 */
export function getBasicAttackForClass(classId) {
  return BASIC_ATTACKS[classId] || BASIC_ATTACKS.warrior;
}
