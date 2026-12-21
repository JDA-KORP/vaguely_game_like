/**
 * Offline Tag-to-Profile Lexicon (Zero API)
 * Maps multi-word phrases, 220+ words/stems/synonyms, and arbitrary custom words
 * (via deterministic FNV-1a hashing) to level-scaled stats, behaviors, auras, and procs.
 * Caps active traits to 2-3 per entity or item.
 */

export const TRAIT_DEFS = {
  rabid: {
    id: 'rabid',
    name: 'Rabid Frenzy',
    color: '#ff6b6b',
    statMods: { atk: 0.22, speed: 0.16, hp: -0.08, crit: 0.08 },
    proc: { type: 'bleed', chance: 0.35, label: 'Rabid Bite (Bleed)' },
    behavior: 'rusher',
    moveChip: 'Lunge Bite',
  },
  noxious: {
    id: 'noxious',
    name: 'Noxious Aura',
    color: '#6ee77a',
    statMods: { hp: 0.16, atk: 0.08, def: 0.08 },
    proc: { type: 'poison', chance: 0.4, label: 'Venom DoT' },
    aura: { type: 'poison', radius: 1.85, color: 'rgba(92, 224, 108, 0.34)', label: 'Noxious Aura' },
    behavior: 'bruiser',
    moveChip: 'Toxic Miasma Aura',
  },
  colossus: {
    id: 'colossus',
    name: 'Heavy Bonk',
    color: '#d4a373',
    statMods: { hp: 0.38, atk: 0.26, def: 0.22, speed: -0.18, scale: 0.18 },
    proc: { type: 'knockback', chance: 0.65, label: 'Heavy Knockback' },
    behavior: 'juggernaut',
    moveChip: 'Iron Slam + KB',
  },
  swift: {
    id: 'swift',
    name: 'Zephyr Haste',
    color: '#5eead4',
    statMods: { speed: 0.32, atk: 0.06, crit: 0.07, hp: -0.06 },
    proc: { type: 'haste', chance: 0.3, label: 'Swift Step' },
    behavior: 'skirmisher',
    moveChip: 'Dash Stride',
  },
  glass_cannon: {
    id: 'glass_cannon',
    name: 'Glass Cannon',
    color: '#fb7185',
    statMods: { atk: 0.44, crit: 0.22, hp: -0.30, def: -0.20, speed: 0.12 },
    proc: { type: 'crit_burst', chance: 0.4, label: 'Lethal Crit' },
    behavior: 'skirmisher',
    moveChip: 'High-Crit Burst',
  },
  cryo: {
    id: 'cryo',
    name: 'Frost Shard',
    color: '#6ce3ff',
    statMods: { atk: 0.14, def: 0.12 },
    proc: { type: 'chill', chance: 0.45, label: 'Cryo Chill (Slow)' },
    aura: { type: 'cryo', radius: 1.65, color: 'rgba(108, 227, 255, 0.28)', label: 'Frost Ring' },
    behavior: 'caster',
    moveChip: 'Frost Shard Bolt',
  },
  pyro: {
    id: 'pyro',
    name: 'Pyro Ember',
    color: '#ff7b29',
    statMods: { atk: 0.24, crit: 0.08, hp: -0.05 },
    proc: { type: 'burn', chance: 0.45, label: 'Ember Burn DoT' },
    aura: { type: 'burning', radius: 1.65, color: 'rgba(255, 123, 41, 0.28)', label: 'Ember Smoke' },
    behavior: 'caster',
    moveChip: 'Ember Scorch',
  },
  arcane: {
    id: 'arcane',
    name: 'Arcane Nova',
    color: '#c084fc',
    statMods: { atk: 0.20, speed: 0.08, crit: 0.10 },
    proc: { type: 'arcane_bolt', chance: 0.4, label: 'Arcane Spark' },
    aura: { type: 'arcane', radius: 1.7, color: 'rgba(183, 107, 255, 0.28)', label: 'Arcane Pulse' },
    behavior: 'caster',
    moveChip: 'Arcane Volley',
  },
  berserk: {
    id: 'berserk',
    name: 'Mean Fury',
    color: '#f97316',
    statMods: { atk: 0.30, speed: 0.12, def: -0.10, crit: 0.12 },
    proc: { type: 'cleave', chance: 0.45, label: 'Rage Cleave' },
    behavior: 'rusher',
    moveChip: 'Berserk Swipe',
  },
  bastion: {
    id: 'bastion',
    name: 'Stone Bastion',
    color: '#94a3b8',
    statMods: { hp: 0.34, def: 0.35, speed: -0.10 },
    proc: { type: 'thorns', chance: 0.4, label: 'Iron Thorns' },
    behavior: 'juggernaut',
    moveChip: 'Bulwark Guard',
  },
  vampiric: {
    id: 'vampiric',
    name: 'Blood Siphon',
    color: '#f43f5e',
    statMods: { hp: 0.12, atk: 0.16 },
    proc: { type: 'lifesteal', chance: 0.5, label: 'Life Steal (15%)' },
    behavior: 'rusher',
    moveChip: 'Vampiric Fang',
  },
  cleave: {
    id: 'cleave',
    name: 'Sweeping Cleave',
    color: '#facc15',
    statMods: { atk: 0.18, hp: 0.08 },
    proc: { type: 'cleave', chance: 0.55, label: 'Wide Cleave Arc' },
    behavior: 'bruiser',
    moveChip: '360° Cleave',
  },
  shock: {
    id: 'shock',
    name: 'Storm Spark',
    color: '#38bdf8',
    statMods: { atk: 0.18, speed: 0.18, crit: 0.10 },
    proc: { type: 'chain_shock', chance: 0.4, label: 'Chain Shock' },
    behavior: 'caster',
    moveChip: 'Chain Bolt',
  },
  regen: {
    id: 'regen',
    name: 'Vital Bloom',
    color: '#34d399',
    statMods: { hp: 0.24, def: 0.10 },
    proc: { type: 'regen', chance: 1.0, label: 'HP Regen' },
    behavior: 'bruiser',
    moveChip: 'Steady Regen',
  },
};

const TRAIT_KEYS = Object.keys(TRAIT_DEFS);

/**
 * Multi-word phrases matched before single-token lookup.
 */
const PHRASE_MAP = [
  ['fierce rabid bite', ['rabid', 'berserk']],
  ['rabid bite', ['rabid', 'vampiric']],
  ['big smelly mean', ['colossus', 'noxious', 'berserk']],
  ['big smelly', ['colossus', 'noxious']],
  ['smelly mean', ['noxious', 'berserk']],
  ['heavy iron bonk', ['colossus', 'bastion', 'cleave']],
  ['iron bonk', ['colossus', 'bastion']],
  ['fast glass cannon', ['swift', 'glass_cannon']],
  ['glass cannon', ['glass_cannon']],
  ['poison aura', ['noxious']],
  ['toxic cloud', ['noxious']],
  ['frost shard', ['cryo']],
  ['ice lance', ['cryo', 'glass_cannon']],
  ['fire breath', ['pyro', 'cleave']],
  ['flame cleave', ['pyro', 'cleave']],
  ['life steal', ['vampiric']],
  ['vampiric fang', ['vampiric', 'rabid']],
  ['chain lightning', ['shock']],
  ['thunder slam', ['shock', 'colossus']],
  ['blood frenzy', ['vampiric', 'berserk']],
  ['stone skin', ['bastion']],
  ['arcane nova', ['arcane']],
  ['shadow step', ['swift', 'glass_cannon']],
  ['holy shield', ['bastion', 'regen']],
  ['bone crusher', ['colossus', 'berserk']],
];

/**
 * Rich offline dictionary of 220+ words, stems, and synonyms -> canonical trait IDs.
 */
const WORD_GROUPS = {
  rabid: [
    'rabid', 'fierce', 'feral', 'savage', 'vicious', 'wild', 'bite', 'biter', 'fang', 'fangs',
    'claw', 'claws', 'snarl', 'growl', 'hound', 'wolf', 'beast', 'predator', 'maul', 'gnash',
    'rip', 'tear', 'shred', 'ferocious', 'untamed', 'chomp', 'teeth', 'hungry',
  ],
  noxious: [
    'smelly', 'stinky', 'stink', 'noxious', 'putrid', 'foul', 'rot', 'rotten', 'toxic', 'toxin',
    'plague', 'venom', 'venomous', 'poison', 'poisonous', 'blight', 'ooze', 'slime', 'sludge',
    'miasma', 'gas', 'fume', 'fumes', 'spore', 'spores', 'bog', 'swamp', 'filth', 'gross',
    'dank', 'mold', 'acid', 'corrosive', 'pest', 'aura', 'reek', 'smog',
  ],
  colossus: [
    'big', 'huge', 'giant', 'colossal', 'titan', 'massive', 'heavy', 'iron', 'steel', 'bonk',
    'hammer', 'crush', 'crusher', 'brute', 'tank', 'hulk', 'golem', 'fat', 'chonky', 'chonker',
    'wide', 'thick', 'mace', 'club', 'slam', 'smash', 'stomp', 'pound', 'boulder', 'ogre',
    'mighty', 'behemoth', 'jumbo', 'goliath', 'wallop',
  ],
  swift: [
    'fast', 'quick', 'swift', 'nimble', 'agile', 'haste', 'dash', 'zippy', 'blink', 'wind',
    'zephyr', 'speed', 'speedy', 'rapid', 'fleet', 'sprint', 'flash', 'zoom', 'sonic', 'breeze',
    'flutter', 'skitter', 'scout', 'runner', 'feather', 'light', 'blur', 'hasty',
  ],
  glass_cannon: [
    'glass', 'fragile', 'brittle', 'cannon', 'sniper', 'crit', 'critical', 'deadly', 'lethal',
    'assassin', 'sharp', 'razor', 'rogue', 'dagger', 'spike', 'spiky', 'pierce', 'snipe',
    'squishy', 'thin', 'reckless', 'burst', 'nuke', 'execute', 'blade', 'precision',
  ],
  cryo: [
    'frost', 'ice', 'icy', 'cryo', 'cold', 'chill', 'chilly', 'freeze', 'frozen', 'glacial',
    'glacier', 'snow', 'snowy', 'shard', 'winter', 'blizzard', 'hail', 'sleet', 'arctic',
    'polar', 'rime', 'shiver', 'icicle', 'blue', 'crystal',
  ],
  pyro: [
    'pyro', 'fire', 'fiery', 'flame', 'flames', 'burn', 'burning', 'ember', 'inferno', 'lava',
    'magma', 'scorch', 'ash', 'blaze', 'blazing', 'hot', 'heat', 'solar', 'sun', 'torch',
    'spark', 'ignite', 'cinder', 'hell', 'furnace', 'volcano', 'crimson', 'red', 'spicy',
  ],
  arcane: [
    'arcane', 'magic', 'magical', 'void', 'violet', 'purple', 'mystic', 'mana', 'nova', 'orb',
    'wizard', 'mage', 'witch', 'sorcerer', 'rune', 'runic', 'astral', 'cosmic', 'ether',
    'ethereal', 'eldritch', 'chaos', 'warp', 'star', 'hex', 'curse', 'psi', 'psychic',
  ],
  berserk: [
    'mean', 'angry', 'mad', 'rage', 'raging', 'fury', 'furious', 'berserk', 'berserker', 'wrath',
    'hate', 'grumpy', 'cranky', 'evil', 'wicked', 'cruel', 'hostile', 'aggro', 'violent',
    'brutal', 'ruthless', 'manic', 'frenzy', 'enraged', 'spite', 'spiteful', 'ornery',
  ],
  bastion: [
    'shield', 'armor', 'armored', 'plate', 'guard', 'guardian', 'bulwark', 'fortress', 'aegis',
    'ward', 'stone', 'rock', 'granite', 'tough', 'hard', 'sturdy', 'solid', 'knight', 'paladin',
    'shell', 'carapace', 'turtle', 'defender', 'helm', 'bastion', 'thorns', 'plated',
  ],
  vampiric: [
    'vampire', 'vampiric', 'leech', 'drain', 'blood', 'bloody', 'siphon', 'bat', 'crimson',
    'undead', 'ghoul', 'stalker', 'feast', 'devour', 'drink', 'parasite', 'cursed',
  ],
  cleave: [
    'cleave', 'cleaver', 'sweep', 'whirl', 'whirlwind', 'spin', 'axe', 'greatsword', 'scythe',
    'halberd', 'slash', 'arc', 'reap', 'reaper', 'broad', 'flail', 'sword', 'blade',
  ],
  shock: [
    'shock', 'shocking', 'lightning', 'thunder', 'storm', 'volt', 'voltage', 'electric', 'static',
    'zap', 'zappy', 'surge', 'tempest', 'galvanic', 'jolt', 'tesla', 'bolt',
  ],
  regen: [
    'heal', 'healing', 'regen', 'regenerate', 'vital', 'vitality', 'life', 'bloom', 'moss',
    'leaf', 'nature', 'druid', 'holy', 'light', 'blessed', 'sanctuary', 'heart', 'pure',
    'potion', 'elixir', 'vigor', 'troll',
  ],
};

// Build fast lookup map
const WORD_TO_TRAIT = new Map();
for (const [traitId, words] of Object.entries(WORD_GROUPS)) {
  for (const w of words) {
    WORD_TO_TRAIT.set(w, traitId);
  }
}

/**
 * Deterministic FNV-1a 32-bit string hash for unknown/custom words.
 */
export function fnv1aHash(str) {
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/**
 * Simple stemmer for English suffixes (-ing, -ed, -es, -s, -er, -ly, -y).
 */
function lookupToken(token) {
  if (WORD_TO_TRAIT.has(token)) return WORD_TO_TRAIT.get(token);

  const suffixes = ['ing', 'ed', 'es', 'er', 'ly', 'ous', 'ful', 'y', 's'];
  for (const suf of suffixes) {
    if (token.length > suf.length + 2 && token.endsWith(suf)) {
      const stem = token.slice(0, -suf.length);
      if (WORD_TO_TRAIT.has(stem)) return WORD_TO_TRAIT.get(stem);
    }
  }
  return null;
}

/**
 * Resolves raw tag text into a deterministic, level-scaled combat profile.
 * Caps active traits to 2-3 (max 3).
 */
export function resolveTagProfile(rawTags, role = 'enemy', level = 1, variant = 'base') {
  const cleaned = String(rawTags || '')
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  const scores = new Map();
  const customMapped = [];
  let remaining = cleaned;

  // 1. Multi-word phrase matching
  for (const [phrase, traitIds] of PHRASE_MAP) {
    if (remaining.includes(phrase)) {
      for (const tid of traitIds) {
        scores.set(tid, (scores.get(tid) || 0) + 3);
      }
      remaining = remaining.replaceAll(phrase, ' ');
    }
  }

  // 2. Single-token & stem matching + deterministic FNV-1a fallback for unknown words
  const tokens = remaining.split(/[\s-]+/).filter((t) => t.length >= 2);
  const stopWords = new Set(['the', 'and', 'with', 'very', 'super', 'really', 'of', 'a', 'an', 'in', 'on', 'to']);

  for (const token of tokens) {
    if (stopWords.has(token)) continue;
    const hit = lookupToken(token);
    if (hit) {
      scores.set(hit, (scores.get(hit) || 0) + 2);
    } else {
      // Deterministic hash fallback for arbitrary custom words
      const hash = fnv1aHash(token);
      const traitId = TRAIT_KEYS[hash % TRAIT_KEYS.length];
      scores.set(traitId, (scores.get(traitId) || 0) + 1.5);
      customMapped.push({ word: token, traitId });
    }
  }

  // Subtle variant affinity bonus if fewer than 2 traits matched
  if (scores.size < 2 && variant !== 'base') {
    const varMap = { cryo: 'cryo', pyro: 'pyro', arcane: 'arcane' };
    if (varMap[variant]) {
      scores.set(varMap[variant], (scores.get(varMap[variant]) || 0) + 1.2);
    }
  }

  // Fallback default if empty input
  if (scores.size === 0) {
    scores.set('rabid', 1);
    scores.set('cleave', 0.5);
  }

  // Sort deterministically & cap to 3 active traits (2-3 typical)
  const sortedIds = Array.from(scores.entries())
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, 3)
    .map(([id]) => id);

  const traits = sortedIds.map((id) => TRAIT_DEFS[id]);

  // Aggregate stat modifiers
  const mod = { hp: 0, atk: 0, def: 0, speed: 0, crit: 0, scale: 0 };
  const procs = [];
  const auras = [];
  let behavior = 'bruiser';

  for (const t of traits) {
    for (const [k, v] of Object.entries(t.statMods)) {
      mod[k] = (mod[k] || 0) + v;
    }
    if (t.proc) procs.push(t.proc);
    if (t.aura) auras.push(t.aura);
  }
  if (traits[0]?.behavior) {
    behavior = traits[0].behavior;
  }

  const lvl = Math.max(1, Number(level) || 1);
  const lvlScale = 1 + (lvl - 1) * 0.24;

  let stats;
  if (role === 'equippable') {
    // Equippable relics grant flat/percentage bonuses scaled to level
    stats = {
      hpBonus: Math.round((14 + mod.hp * 45) * lvlScale),
      atkBonus: Math.max(2, Math.round((4 + mod.atk * 16) * lvlScale)),
      defBonus: Math.max(0, Math.round((1 + mod.def * 8) * lvlScale)),
      speedBonus: Math.round(mod.speed * 100), // percentage points
      critBonus: Math.max(0, Math.round((0.03 + mod.crit * 0.5) * 100)), // percentage points
    };
  } else if (role === 'partner') {
    stats = {
      maxHp: Math.max(55, Math.round(95 * (1 + mod.hp) * lvlScale)),
      atk: Math.max(6, Math.round(13 * (1 + mod.atk) * lvlScale)),
      def: Math.max(1, Math.round(4 * (1 + mod.def) * lvlScale)),
      speed: Math.max(2.1, Math.min(5.2, +(3.4 * (1 + mod.speed)).toFixed(2))),
      crit: Math.max(0.05, Math.min(0.65, +(0.1 + mod.crit).toFixed(2))),
      scale: Math.max(0.85, Math.min(1.35, +(1 + mod.scale).toFixed(2))),
    };
  } else {
    // Enemy
    stats = {
      maxHp: Math.max(28, Math.round(52 * (1 + mod.hp) * lvlScale)),
      atk: Math.max(4, Math.round(9 * (1 + mod.atk) * lvlScale)),
      def: Math.max(0, Math.round(2 * (1 + mod.def) * lvlScale)),
      speed: Math.max(1.4, Math.min(4.6, +(2.45 * (1 + mod.speed)).toFixed(2))),
      crit: Math.max(0.04, Math.min(0.55, +(0.05 + mod.crit).toFixed(2))),
      scale: Math.max(0.85, Math.min(1.45, +(1 + mod.scale).toFixed(2))),
      xpValue: Math.round((14 + traits.length * 4) * (1 + (lvl - 1) * 0.18)),
    };
  }

  // Build UI chips
  const traitChips = traits.map((t) => ({
    label: t.name,
    color: t.color,
  }));

  const statChips =
    role === 'equippable'
      ? [
          stats.atkBonus ? `+${stats.atkBonus} ATK` : null,
          stats.hpBonus ? `${stats.hpBonus > 0 ? '+' : ''}${stats.hpBonus} HP` : null,
          stats.defBonus ? `+${stats.defBonus} DEF` : null,
          stats.speedBonus ? `${stats.speedBonus > 0 ? '+' : ''}${stats.speedBonus}% SPD` : null,
          stats.critBonus ? `+${stats.critBonus}% CRIT` : null,
        ].filter(Boolean)
      : [
          `HP ${stats.maxHp}`,
          `ATK ${stats.atk}`,
          `DEF ${stats.def}`,
          `SPD ${stats.speed}`,
          `CRIT ${Math.round(stats.crit * 100)}%`,
        ];

  const moveChips = [
    ...traits.map((t) => t.moveChip),
    ...procs.map((p) => p.label),
  ].slice(0, 4);

  return {
    rawTags: cleaned,
    level: lvl,
    traits,
    stats,
    procs,
    auras,
    behavior,
    customMapped,
    chips: {
      traits: traitChips,
      stats: statChips,
      moves: moveChips,
    },
  };
}
