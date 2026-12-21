/**
 * Pure Data Layer: Class Companion Definitions
 * Zero DOM/browser globals — safe for Node.js, workers, and shard servers.
 */

export const RANGER_PET_KEYS = Object.freeze(['falcon', 'wolf', 'bear']);

export const RANGER_PETS = Object.freeze({
  falcon: Object.freeze({
    id: 'pet-falcon',
    petKey: 'falcon',
    name: 'Skycrest Falcon',
    role: 'partner',
    spriteKey: 'pet_falcon',
    variant: 'base',
    tags: 'swift glass cannon',
    hpMult: 0.72,
    atkMult: 1.05,
    defMult: 0.65,
    critBonus: 0.25,
    critDmgShare: 0.85,
    atkSpeedShare: 0.70,
    speedShare: 0.35,
    baseSpeed: 4.8,
    speed: 4.8,
    sigChance: 0.34,
    sigCd: 4.2,
    scale: 0.92,
    signatureName: 'Divebomb (Multi-Hit + Stun)',
    signatureKey: 'divebomb',
    stance: 'aggressive',
  }),
  wolf: Object.freeze({
    id: 'pet-wolf',
    petKey: 'wolf',
    name: 'Timber Wolf',
    role: 'partner',
    spriteKey: 'pet_wolf',
    variant: 'base',
    tags: 'fierce rabid bite',
    hpMult: 1.0,
    atkMult: 1.32,
    defMult: 0.90,
    critBonus: 0.12,
    critDmgShare: 0.75,
    atkSpeedShare: 0.65,
    speedShare: 0.30,
    baseSpeed: 4.1,
    speed: 4.1,
    sigChance: 0.34,
    sigCd: 4.2,
    scale: 1.0,
    signatureName: 'Tear (Shake + Bleed/Slow)',
    signatureKey: 'tear',
    stance: 'aggressive',
  }),
  bear: Object.freeze({
    id: 'pet-bear',
    petKey: 'bear',
    name: 'Ironpaw Bear',
    role: 'partner',
    spriteKey: 'pet_bear',
    variant: 'base',
    tags: 'stone bastion',
    hpMult: 1.65,
    atkMult: 0.78,
    defMult: 1.35,
    critBonus: 0.05,
    critDmgShare: 0.55,
    atkSpeedShare: 0.45,
    speedShare: 0.20,
    baseSpeed: 3.1,
    speed: 3.1,
    sigChance: 0.36,
    sigCd: 5.0,
    scale: 1.18,
    signatureName: 'Roar (Dash + Taunt/DEF Shred)',
    signatureKey: 'roar',
    stance: 'guard',
  }),
});

export const WITCH_CAT = Object.freeze({
  id: 'pet-black-cat',
  petKey: 'black_cat',
  name: 'Hex Black Cat',
  role: 'partner',
  spriteKey: 'pet_black_cat',
  variant: 'base',
  tags: 'swift shadow step',
  hpMult: 0.9,
  atkMult: 0.95,
  critBonus: 0.15,
  speed: 4.2,
  scale: 0.92,
  signatureName: 'Retaliate Leap (Bleed/Slow/Disorient)',
  signatureKey: 'retaliate_swipe',
  stance: 'guard',
});

export const CLERIC_TOME = Object.freeze({
  id: 'pet-tome',
  petKey: 'tome',
  name: 'Sanctum Tome',
  role: 'partner',
  spriteKey: 'pet_tome',
  variant: 'base',
  tags: 'holy shield vitality',
  hpMult: 1.25,
  atkMult: 0.88,
  critBonus: 0.08,
  speed: 3.8,
  scale: 0.95,
  signatureName: 'Emergency: 35% Heal / Bubble / +35% DEF',
  signatureKey: 'emergency_sanctum',
  stance: 'guard',
});

/**
 * Returns the companion definition for a class, or null for solo classes.
 * @param {string} classId
 * @param {string} [rangerPetKey='falcon']
 */
export function getCompanionDefForClass(classId, rangerPetKey = 'falcon') {
  if (classId === 'ranger') return RANGER_PETS[rangerPetKey] || RANGER_PETS.falcon;
  if (classId === 'witch') return WITCH_CAT;
  if (classId === 'cleric') return CLERIC_TOME;
  if (classId === 'paladin') return null;
  return null;
}
