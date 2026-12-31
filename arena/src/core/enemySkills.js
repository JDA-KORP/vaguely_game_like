/**
 * SiegeForge 16 — Enemy Skill Selection, Elemental Themes & Telegraph Factory
 *
 * Gives every enemy archetype (chargers, heavy brutes/knights, ranged/casters,
 * priests/supports, wolves/hoppers, elites, and bosses) distinct, readable,
 * dodgeable telegraphed skills matched to their lineage and elemental variant.
 */

export const ENEMY_SKILL_THEMES = {
  crimson: {
    key: 'crimson',
    primary: '#ef4444',
    secondary: '#f97316',
    accent: '#fef08a',
    wash: '#450a0a',
    rgb: '239, 68, 68',
    hazardType: 'enemy_pyro',
  },
  pyro: {
    key: 'pyro',
    primary: '#f97316',
    secondary: '#ef4444',
    accent: '#fef08a',
    wash: '#431407',
    rgb: '249, 115, 22',
    hazardType: 'enemy_pyro',
  },
  cryo: {
    key: 'cryo',
    primary: '#38bdf8',
    secondary: '#06b6d4',
    accent: '#e0f2fe',
    wash: '#082f49',
    rgb: '56, 189, 248',
    hazardType: 'enemy_cryo',
  },
  blight: {
    key: 'blight',
    primary: '#84cc16',
    secondary: '#22c55e',
    accent: '#ecfccb',
    wash: '#1a2e05',
    rgb: '132, 204, 22',
    hazardType: 'enemy_blight',
  },
  occult: {
    key: 'occult',
    primary: '#c084fc',
    secondary: '#e11d48',
    accent: '#f5d0fe',
    wash: '#2e1065',
    rgb: '192, 132, 252',
    hazardType: 'enemy_occult',
  },
  rally: {
    key: 'rally',
    primary: '#f59e0b',
    secondary: '#fbbf24',
    accent: '#fef9c3',
    wash: '#451a03',
    rgb: '245, 158, 11',
    hazardType: 'enemy_pyro',
  },
};

/**
 * Resolves the elemental/visual theme for an enemy's skills based on variant,
 * lineage, and corruption state.
 */
export function resolveEnemySkillTheme(enemy, fallback = 'crimson') {
  const variant = String(enemy?.variant || 'base').toLowerCase();
  const lineage = String(enemy?.lineageKey || enemy?.spriteKey || '').toLowerCase();

  if (variant === 'cryo' || variant === 'ice' || variant === 'frost') return ENEMY_SKILL_THEMES.cryo;
  if (variant === 'blight' || variant === 'toxic' || variant === 'poison') return ENEMY_SKILL_THEMES.blight;
  if (variant === 'pyro' || variant === 'ember' || variant === 'fire') return ENEMY_SKILL_THEMES.pyro;
  if (variant === 'corrupt' || variant === 'void' || variant === 'abyssal') {
    return lineage.includes('boss') ? ENEMY_SKILL_THEMES.pyro : ENEMY_SKILL_THEMES.occult;
  }

  if (lineage.includes('bee') || lineage.includes('slime') || lineage.includes('mint_gel')) {
    return ENEMY_SKILL_THEMES.blight;
  }
  if (lineage.includes('priest') || lineage.includes('abyssal') || lineage.includes('mage')) {
    return ENEMY_SKILL_THEMES.occult;
  }
  if (lineage.includes('hell_') || lineage.includes('doom_')) {
    return ENEMY_SKILL_THEMES.pyro;
  }
  if (enemy?.isCorrupted) return ENEMY_SKILL_THEMES.occult;
  return ENEMY_SKILL_THEMES[fallback] || ENEMY_SKILL_THEMES.crimson;
}

/**
 * Resolves projectile icon/color/speed for enemy ranged & caster shots.
 */
export function resolveEnemyProjectileSpec(enemy) {
  const lineage = String(enemy?.lineageKey || enemy?.spriteKey || '').toLowerCase();
  const theme = resolveEnemySkillTheme(enemy, 'occult');

  if (theme.key === 'cryo') {
    return {
      icon: 'enemy_frost',
      color: '#38bdf8',
      trailColor: '#e0f2fe',
      speed: 7.4,
      tag: 'FROST!',
    };
  }
  if (theme.key === 'pyro') {
    return {
      icon: 'enemy_fire',
      color: '#f97316',
      trailColor: '#fef08a',
      speed: 7.2,
      tag: 'SCORCH!',
    };
  }
  if (theme.key === 'blight' || lineage.includes('bee')) {
    return {
      icon: 'enemy_venom',
      color: '#84cc16',
      trailColor: '#ecfccb',
      speed: lineage.includes('bee') ? 8.2 : 6.8,
      tag: 'VENOM!',
    };
  }
  return {
    icon: 'enemy_void',
    color: '#c084fc',
    trailColor: '#f5d0fe',
    speed: 6.9,
    tag: 'HEX!',
  };
}

/**
 * Returns map-scaled enemy skill pacing so early zones ease players in cleanly:
 * - Map 1: extremely rare non-boss skills (single cap, long breather, low roll chance)
 * - Map 2: feathered in gradually (single cap, moderate breather, elites telegraph reliably)
 * - Map 3: stepping up toward full ARPG pack pressure
 * - Map 4+: full pack intensity
 */
export function getEnemySkillPacing(mapIndex = 1) {
  const idx = Math.max(1, Math.floor(Number(mapIndex) || 1));
  if (idx <= 1) {
    return {
      maxSimultaneous: 1,
      globalBreatherCd: 5.5,
      normalChance: 0.05,
      eliteChance: 0.28,
      initMin: 6.5,
      initRange: 6.0,
      eliteInitScale: 0.72,
      postMin: 11.5,
      postRange: 5.5,
      elitePostScale: 0.78,
      retryMin: 5.5,
      retryRange: 3.5,
      bossCdMult: 1.35,
    };
  }
  if (idx === 2) {
    return {
      maxSimultaneous: 1,
      globalBreatherCd: 2.6,
      normalChance: 0.24,
      eliteChance: 0.62,
      initMin: 4.2,
      initRange: 4.0,
      eliteInitScale: 0.76,
      postMin: 7.5,
      postRange: 4.2,
      elitePostScale: 0.82,
      retryMin: 3.4,
      retryRange: 2.4,
      bossCdMult: 1.15,
    };
  }
  if (idx === 3) {
    return {
      maxSimultaneous: 2,
      globalBreatherCd: 1.0,
      normalChance: 0.62,
      eliteChance: 0.9,
      initMin: 2.6,
      initRange: 3.0,
      eliteInitScale: 0.85,
      postMin: 5.4,
      postRange: 3.2,
      elitePostScale: 0.9,
      retryMin: 1.8,
      retryRange: 1.4,
      bossCdMult: 1.0,
    };
  }
  return {
    maxSimultaneous: 3,
    globalBreatherCd: 0.35,
    normalChance: idx >= 5 ? 1.0 : 0.85,
    eliteChance: 1.0,
    initMin: 1.8,
    initRange: 3.0,
    eliteInitScale: 0.9,
    postMin: 4.4,
    postRange: 2.8,
    elitePostScale: 0.92,
    retryMin: 0.85,
    retryRange: 0.8,
    bossCdMult: 1.0,
  };
}

/**
 * Picks a telegraphed skill for a boss or regular/elite enemy if in range and ready.
 * Returns null if the enemy should continue normal movement/attacks.
 */
export function pickEnemySkill(enemy, target, dist, dx, dy, context = {}) {
  if (!enemy || !target) return null;
  const dSafe = dist || 0.001;
  const dirX = dx / dSafe;
  const dirY = dy / dSafe;
  const angle = Math.atan2(dy, dx);
  const enemyCount = context.enemyCount || 1;
  const nearbyAlliesCount = context.nearbyAlliesCount || 0;
  const woundedAlliesCount = context.woundedAlliesCount || 0;

  // --- BOSS SKILLS ---
  if (enemy.isBoss) {
    if (dist > 7.6) return null;
    const theme = resolveEnemySkillTheme(enemy, 'crimson');
    const choices = [];
    if (dist <= 3.8) choices.push('cleave', 'slam');
    if (dist >= 2.1 && dist <= 7.2) choices.push('charge');
    if (dist >= 1.6 && dist <= 6.6) choices.push('elemental_nova', 'meteor_volley');
    if (enemyCount < 18) choices.push('summon_pressure');
    const kind = choices.length ? choices[Math.floor(Math.random() * choices.length)] : 'slam';

    if (kind === 'cleave') {
      return {
        kind: 'cleave',
        shape: 'cone',
        theme: theme.key,
        timer: 0.82,
        maxTimer: 0.82,
        x: enemy.x,
        y: enemy.y,
        dirX,
        dirY,
        angle,
        arcHalf: 0.82,
        radius: 3.5,
        label: 'DREAD CLEAVE!',
        isBoss: true,
        followCaster: true,
      };
    }
    if (kind === 'charge') {
      return {
        kind: 'charge',
        shape: 'line',
        theme: theme.key === 'occult' ? 'crimson' : theme.key,
        timer: 0.86,
        maxTimer: 0.86,
        x: enemy.x,
        y: enemy.y,
        dirX,
        dirY,
        angle,
        length: 6.2,
        width: 1.45,
        label: 'BULL RUSH!',
        isBoss: true,
        followCaster: false,
      };
    }
    if (kind === 'slam') {
      return {
        kind: 'slam',
        shape: 'circle',
        theme: theme.key,
        timer: 1.04,
        maxTimer: 1.04,
        x: enemy.x,
        y: enemy.y,
        dirX,
        dirY,
        angle,
        radius: 3.6,
        label: 'EARTH SHATTER!',
        isBoss: true,
        followCaster: true,
      };
    }
    if (kind === 'summon_pressure') {
      return {
        kind: 'summon_pressure',
        shape: 'circle',
        pentagram: true,
        theme: 'occult',
        timer: 1.0,
        maxTimer: 1.0,
        x: enemy.x,
        y: enemy.y,
        dirX,
        dirY,
        angle,
        radius: 2.7,
        label: 'DARK SUMMON!',
        isBoss: true,
        followCaster: true,
      };
    }
    if (kind === 'elemental_nova') {
      const novaTheme = theme.key === 'crimson' ? 'occult' : theme.key;
      const novaLabels = {
        pyro: 'INFERNO RING!',
        cryo: 'FROST NOVA!',
        blight: 'PLAGUE BURST!',
        occult: 'VOID NOVA!',
      };
      return {
        kind: 'elemental_nova',
        shape: 'circle',
        pentagram: true,
        theme: novaTheme,
        timer: 1.02,
        maxTimer: 1.02,
        x: enemy.x,
        y: enemy.y,
        dirX,
        dirY,
        angle,
        radius: 3.15,
        label: novaLabels[novaTheme] || 'ARCANE NOVA!',
        isBoss: true,
        followCaster: true,
      };
    }
    // meteor_volley: 3 target-locked circles clustered around target
    const volleyTheme = theme.key === 'crimson' ? 'pyro' : theme.key;
    const subTargets = [{ x: target.x, y: target.y }];
    for (let k = 0; k < 2; k++) {
      const a = angle + (k === 0 ? 1.05 : -1.05) + (Math.random() - 0.5) * 0.5;
      const r = 1.85 + Math.random() * 0.9;
      subTargets.push({ x: target.x + Math.cos(a) * r, y: target.y + Math.sin(a) * r });
    }
    const volleyLabels = {
      pyro: 'METEOR RITE!',
      cryo: 'GLACIAL FALL!',
      blight: 'BLIGHT ERUPTION!',
      occult: 'BLOOD SIGILS!',
    };
    return {
      kind: 'meteor_volley',
      shape: 'targets',
      pentagram: true,
      theme: volleyTheme,
      timer: 1.12,
      maxTimer: 1.12,
      x: target.x,
      y: target.y,
      originX: enemy.x,
      originY: enemy.y,
      dirX,
      dirY,
      angle,
      radius: 1.75,
      subTargets,
      label: volleyLabels[volleyTheme] || 'SIGIL VOLLEY!',
      isBoss: true,
      followCaster: false,
    };
  }

  // --- NON-BOSS ARCHETYPE & ELITE SKILLS ---
  const lineage = String(enemy.lineageKey || enemy.spriteKey || '').toLowerCase();
  const behavior = String(enemy.behavior || 'melee').toLowerCase();
  const isElite = Boolean(enemy.isElite || enemy.isCorrupted || (enemy.eliteRank || 0) > 0);
  const theme = resolveEnemySkillTheme(enemy, 'crimson');

  // 1. Support Priests & Clerics
  if (behavior === 'support' || lineage.includes('priest') || lineage.includes('cleric')) {
    if (dist > 6.8) return null;
    const canBenedict = nearbyAlliesCount >= 1 && (woundedAlliesCount >= 1 || Math.random() < 0.48);
    if (canBenedict) {
      return {
        kind: 'blood_benediction',
        shape: 'circle',
        pentagram: true,
        theme: enemy.isCorrupted || lineage.includes('priest') ? 'occult' : 'rally',
        timer: 0.96,
        maxTimer: 0.96,
        x: enemy.x,
        y: enemy.y,
        dirX,
        dirY,
        angle,
        radius: 3.3,
        label: 'DARK RITE!',
        followCaster: true,
      };
    }
    return {
      kind: 'dark_rite',
      shape: 'target',
      pentagram: true,
      theme: 'occult',
      timer: 1.05,
      maxTimer: 1.05,
      x: target.x,
      y: target.y,
      originX: enemy.x,
      originY: enemy.y,
      dirX,
      dirY,
      angle,
      radius: 1.95,
      label: 'HEX SIGIL!',
      followCaster: false,
    };
  }

  // 2. Chargers (Boars, Hell Scabs, Secret Pigs)
  if (behavior === 'charger' || lineage.includes('boar') || lineage.includes('hell_scab') || enemy.isSecretPig) {
    if (dist < 1.65 || dist > 5.8) return null;
    return {
      kind: 'gore_rush',
      shape: 'line',
      theme: enemy.isSecretPig ? 'occult' : theme.key,
      timer: 0.74,
      maxTimer: 0.74,
      x: enemy.x,
      y: enemy.y,
      dirX,
      dirY,
      angle,
      length: Math.min(4.8, Math.max(3.2, dist + 1.1)),
      width: 1.05,
      label: enemy.isSecretPig ? 'PIG STAMPEDE!' : 'GORE RUSH!',
      followCaster: false,
    };
  }

  // 3. Casters & Ranged (Abyssal Mage, Mage, Bee)
  if (behavior === 'caster' || behavior === 'ranged' || lineage.includes('mage') || lineage.includes('bee')) {
    if (dist > 6.8) return null;
    const isBee = lineage.includes('bee');
    if (isBee) {
      if (dist > 5.4) return null;
      return {
        kind: 'elemental_barrage',
        shape: 'cone',
        theme: 'blight',
        timer: 0.66,
        maxTimer: 0.66,
        x: enemy.x,
        y: enemy.y,
        dirX,
        dirY,
        angle,
        arcHalf: 0.42,
        radius: 3.1,
        boltCount: 3,
        label: 'STING VOLLEY!',
        followCaster: true,
      };
    }
    const useHazard = Math.random() < 0.52;
    if (useHazard) {
      const hazTheme = theme.key === 'crimson' ? 'occult' : theme.key;
      const hazLabels = {
        pyro: 'MAGMA ERUPTION!',
        cryo: 'FROST RING!',
        blight: 'VENOM POOL!',
        occult: 'VOID RIFT!',
      };
      return {
        kind: 'hazard_nova',
        shape: 'target',
        pentagram: hazTheme === 'occult' || hazTheme === 'pyro',
        theme: hazTheme,
        timer: 1.0,
        maxTimer: 1.0,
        x: target.x,
        y: target.y,
        originX: enemy.x,
        originY: enemy.y,
        dirX,
        dirY,
        angle,
        radius: 1.9,
        label: hazLabels[hazTheme] || 'ARCANE RIFT!',
        followCaster: false,
      };
    }
    return {
      kind: 'elemental_barrage',
      shape: 'cone',
      theme: theme.key === 'crimson' ? 'occult' : theme.key,
      timer: 0.72,
      maxTimer: 0.72,
      x: enemy.x,
      y: enemy.y,
      dirX,
      dirY,
      angle,
      arcHalf: 0.46,
      radius: 3.2,
      boltCount: isElite ? 5 : 3,
      label: 'SPELL VOLLEY!',
      followCaster: true,
    };
  }

  // 4. Pack Leaders & Warlords (Rally Howl or Cleave)
  if (lineage.includes('pack_leader') || lineage.includes('warlord')) {
    if (dist <= 5.6 && nearbyAlliesCount >= 1 && Math.random() < 0.55) {
      return {
        kind: 'war_howl',
        shape: 'circle',
        theme: 'rally',
        timer: 0.85,
        maxTimer: 0.85,
        x: enemy.x,
        y: enemy.y,
        dirX,
        dirY,
        angle,
        radius: 3.3,
        label: 'WAR HOWL!',
        followCaster: true,
      };
    }
    if (dist <= 2.9) {
      return {
        kind: 'wicked_cleave',
        shape: 'cone',
        theme: theme.key,
        timer: 0.78,
        maxTimer: 0.78,
        x: enemy.x,
        y: enemy.y,
        dirX,
        dirY,
        angle,
        arcHalf: 0.72,
        radius: 2.65,
        label: 'CLEAVE!',
        followCaster: true,
      };
    }
    return null;
  }

  // 5. Heavy Brutes, Knights & Golems
  if (
    lineage.includes('brute') ||
    lineage.includes('doom_knight') ||
    lineage.includes('armored_minion') ||
    lineage.includes('golem')
  ) {
    if (dist > 3.1) return null;
    const useSlam = Math.random() < 0.55;
    if (useSlam) {
      return {
        kind: 'heavy_slam',
        shape: 'circle',
        theme: theme.key,
        timer: 0.92,
        maxTimer: 0.92,
        x: enemy.x,
        y: enemy.y,
        dirX,
        dirY,
        angle,
        radius: isElite ? 2.6 : 2.25,
        label: 'CRUSH SLAM!',
        followCaster: true,
      };
    }
    return {
      kind: 'wicked_cleave',
      shape: 'cone',
      theme: theme.key,
      timer: 0.76,
      maxTimer: 0.76,
      x: enemy.x,
      y: enemy.y,
      dirX,
      dirY,
      angle,
      arcHalf: 0.72,
      radius: isElite ? 2.75 : 2.45,
      label: 'HEAVY CLEAVE!',
      followCaster: true,
    };
  }

  // 6. Agile Leapers (Hoppers, Wolves)
  if (lineage.includes('hopper') || lineage.includes('wolf')) {
    if (dist < 1.5 || dist > 4.6) return null;
    return {
      kind: 'pounce',
      shape: 'line',
      theme: theme.key,
      timer: 0.62,
      maxTimer: 0.62,
      x: enemy.x,
      y: enemy.y,
      dirX,
      dirY,
      angle,
      length: Math.min(3.9, dist + 0.75),
      width: 0.92,
      label: 'POUNCE!',
      followCaster: false,
    };
  }

  // 7. Slimes, Mint Gels, and Corrupted/Elite Mobs
  if (lineage.includes('slime') || lineage.includes('mint_gel')) {
    if (!isElite && (enemy.stageIndex || 0) < 1) return null;
    if (dist > 4.9) return null;
    return {
      kind: 'acid_glob',
      shape: 'target',
      theme: 'blight',
      timer: 0.88,
      maxTimer: 0.88,
      x: target.x,
      y: target.y,
      originX: enemy.x,
      originY: enemy.y,
      dirX,
      dirY,
      angle,
      radius: 1.75,
      label: 'ACID GLOB!',
      followCaster: false,
    };
  }

  // 8. Any remaining Elite/Corrupted melee unit gets a signature Wicked Cleave or Heavy Slam
  if (isElite && dist <= 2.8) {
    const useSlam = Math.random() < 0.45;
    return useSlam
      ? {
          kind: 'heavy_slam',
          shape: 'circle',
          theme: theme.key,
          timer: 0.9,
          maxTimer: 0.9,
          x: enemy.x,
          y: enemy.y,
          dirX,
          dirY,
          angle,
          radius: 2.35,
          label: 'SHOCK SLAM!',
          followCaster: true,
        }
      : {
          kind: 'wicked_cleave',
          shape: 'cone',
          theme: theme.key,
          timer: 0.75,
          maxTimer: 0.75,
          x: enemy.x,
          y: enemy.y,
          dirX,
          dirY,
          angle,
          arcHalf: 0.68,
          radius: 2.45,
          label: 'REND!',
          followCaster: true,
        };
  }

  return null;
}
