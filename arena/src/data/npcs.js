/**
 * Service NPC Role Definitions & 7-Biome Theme Catalog
 * Pure data module — zero DOM/browser/Canvas globals.
 */

export const NPC_ROLE_ORDER = Object.freeze([
  'equipment_merchant',
  'blacksmith',
  'consumable_merchant',
]);

export const NPC_ROLES = Object.freeze({
  equipment_merchant: Object.freeze({
    id: 'equipment_merchant',
    title: 'Quartermaster',
    serviceLabel: 'Gear & Armory',
    interactRadius: 2.8,
    radius: 0.44,
    stationProp: 'supply_display',
  }),
  blacksmith: Object.freeze({
    id: 'blacksmith',
    title: 'Master Smith',
    serviceLabel: 'Forge & Repair',
    interactRadius: 2.8,
    radius: 0.46,
    stationProp: 'anvil',
  }),
  consumable_merchant: Object.freeze({
    id: 'consumable_merchant',
    title: 'Apothecary',
    serviceLabel: 'Potions & Scrolls',
    interactRadius: 2.8,
    radius: 0.44,
    stationProp: 'potion_table',
  }),
});

export const ZONE_NPC_THEMES = Object.freeze({
  prontera_hub: Object.freeze({
    equipment_merchant: Object.freeze({
      name: 'Aldric Vance',
      title: 'Royal Quartermaster',
      garb: 'merchant_coat',
      outfit: Object.freeze({
        primary: '#2c4a7a',
        secondary: '#1c2f50',
        trim: '#d4a644',
        apronOrRobe: '#8f2934',
        hoodOrHelm: '#395c94',
        skin: '#f0c4a0',
        hair: '#5c412c',
      }),
      stationProps: Object.freeze(['supply_display']),
    }),
    blacksmith: Object.freeze({
      name: 'Bramwell Ironhand',
      title: 'Master Smith',
      garb: 'smith_apron',
      outfit: Object.freeze({
        primary: '#594233',
        secondary: '#382920',
        trim: '#c98e46',
        apronOrRobe: '#422c21',
        hoodOrHelm: '#757d8a',
        skin: '#e0aa84',
        hair: '#3a2b24',
      }),
      stationProps: Object.freeze(['anvil', 'grindstone', 'weapon_rack']),
    }),
    consumable_merchant: Object.freeze({
      name: 'Lyra Thorne',
      title: 'Grand Apothecary',
      garb: 'apothecary_robe',
      outfit: Object.freeze({
        primary: '#2d6a56',
        secondary: '#1b4236',
        trim: '#d4b45c',
        apronOrRobe: '#3d856c',
        hoodOrHelm: '#255746',
        skin: '#f2ccb0',
        hair: '#8a3c2b',
      }),
      stationProps: Object.freeze(['potion_table']),
    }),
  }),

  sunlit_meadows: Object.freeze({
    equipment_merchant: Object.freeze({
      name: 'Garrick Vale',
      title: 'Meadow Quartermaster',
      garb: 'merchant_coat',
      outfit: Object.freeze({
        primary: '#4a6b42',
        secondary: '#2f452a',
        trim: '#d9b55b',
        apronOrRobe: '#785a3c',
        hoodOrHelm: '#567a4d',
        skin: '#ecc09c',
        hair: '#6e4c30',
      }),
      stationProps: Object.freeze(['supply_display']),
    }),
    blacksmith: Object.freeze({
      name: 'Torin Greystone',
      title: 'Meadow Scout Armorer',
      garb: 'smith_apron',
      outfit: Object.freeze({
        primary: '#635344',
        secondary: '#3d332a',
        trim: '#b88f4c',
        apronOrRobe: '#4d3a2c',
        hoodOrHelm: '#828b96',
        skin: '#ddb08e',
        hair: '#4a3a2f',
      }),
      stationProps: Object.freeze(['anvil']),
    }),
    consumable_merchant: Object.freeze({
      name: 'Bria Bloom',
      title: 'Meadow Camp Herbalist',
      garb: 'apothecary_robe',
      outfit: Object.freeze({
        primary: '#3f7a4f',
        secondary: '#264d31',
        trim: '#e0c76e',
        apronOrRobe: '#559666',
        hoodOrHelm: '#32633f',
        skin: '#f4cfb4',
        hair: '#9c6334',
      }),
      stationProps: Object.freeze(['potion_table']),
    }),
  }),

  whispering_wilds: Object.freeze({
    equipment_merchant: Object.freeze({
      name: 'Fenwick Moss',
      title: 'Wilds Field Quartermaster',
      garb: 'merchant_coat',
      outfit: Object.freeze({
        primary: '#345443',
        secondary: '#20362b',
        trim: '#c49b4f',
        apronOrRobe: '#5e4934',
        hoodOrHelm: '#3f6350',
        skin: '#e5b896',
        hair: '#3b3026',
      }),
      stationProps: Object.freeze(['supply_display']),
    }),
    blacksmith: Object.freeze({
      name: 'Kaelen Oakforge',
      title: 'Wilds Ranger Armorer',
      garb: 'smith_apron',
      outfit: Object.freeze({
        primary: '#52493f',
        secondary: '#332d27',
        trim: '#ad894b',
        apronOrRobe: '#3e3328',
        hoodOrHelm: '#6b7570',
        skin: '#d9a784',
        hair: '#2d241e',
      }),
      stationProps: Object.freeze(['anvil']),
    }),
    consumable_merchant: Object.freeze({
      name: 'Sylvi Fern',
      title: 'Wilds Camp Herbalist',
      garb: 'apothecary_robe',
      outfit: Object.freeze({
        primary: '#2a5c4e',
        secondary: '#193b31',
        trim: '#9fd17b',
        apronOrRobe: '#3a7866',
        hoodOrHelm: '#224a3e',
        skin: '#edd0b8',
        hair: '#5c3c28',
      }),
      stationProps: Object.freeze(['potion_table']),
    }),
  }),

  sunken_ruins: Object.freeze({
    equipment_merchant: Object.freeze({
      name: 'Cassian Holt',
      title: 'Ruins Expedition Quartermaster',
      garb: 'merchant_coat',
      outfit: Object.freeze({
        primary: '#47566b',
        secondary: '#2b3542',
        trim: '#bfa365',
        apronOrRobe: '#6b5344',
        hoodOrHelm: '#566880',
        skin: '#e8bc9a',
        hair: '#4a433d',
      }),
      stationProps: Object.freeze(['supply_display']),
    }),
    blacksmith: Object.freeze({
      name: 'Doran Stonewright',
      title: 'Ruins Relic Armorer',
      garb: 'smith_apron',
      outfit: Object.freeze({
        primary: '#545861',
        secondary: '#34373d',
        trim: '#c4964d',
        apronOrRobe: '#453b34',
        hoodOrHelm: '#7f8999',
        skin: '#d9aa89',
        hair: '#3d3a38',
      }),
      stationProps: Object.freeze(['anvil']),
    }),
    consumable_merchant: Object.freeze({
      name: 'Vespera Reed',
      title: 'Ruins Camp Apothecary',
      garb: 'apothecary_robe',
      outfit: Object.freeze({
        primary: '#3c5f6e',
        secondary: '#253c45',
        trim: '#87c7cc',
        apronOrRobe: '#4c778a',
        hoodOrHelm: '#304e59',
        skin: '#edd0bc',
        hair: '#2f2b36',
      }),
      stationProps: Object.freeze(['potion_table']),
    }),
  }),

  hollow_caverns: Object.freeze({
    equipment_merchant: Object.freeze({
      name: 'Maren Slate',
      title: 'Cavern Delver Quartermaster',
      garb: 'merchant_coat',
      outfit: Object.freeze({
        primary: '#4f4659',
        secondary: '#302b38',
        trim: '#c99e57',
        apronOrRobe: '#6b493c',
        hoodOrHelm: '#61566e',
        skin: '#e0b79b',
        hair: '#383033',
      }),
      stationProps: Object.freeze(['supply_display']),
    }),
    blacksmith: Object.freeze({
      name: 'Thane Deepanvil',
      title: 'Cavern Forge Armorer',
      garb: 'smith_apron',
      outfit: Object.freeze({
        primary: '#4a4347',
        secondary: '#2d282b',
        trim: '#d48844',
        apronOrRobe: '#3b2c27',
        hoodOrHelm: '#6e7380',
        skin: '#d4a383',
        hair: '#262121',
      }),
      stationProps: Object.freeze(['anvil']),
    }),
    consumable_merchant: Object.freeze({
      name: 'Orin Mycena',
      title: 'Cavern Spore Herbalist',
      garb: 'apothecary_robe',
      outfit: Object.freeze({
        primary: '#414f6e',
        secondary: '#273145',
        trim: '#8ca6e0',
        apronOrRobe: '#52638a',
        hoodOrHelm: '#344059',
        skin: '#e8c9b5',
        hair: '#595366',
      }),
      stationProps: Object.freeze(['potion_table']),
    }),
  }),

  festering_mire: Object.freeze({
    equipment_merchant: Object.freeze({
      name: 'Corvin Fen',
      title: 'Mire Ward Quartermaster',
      garb: 'merchant_coat',
      outfit: Object.freeze({
        primary: '#3f523a',
        secondary: '#263323',
        trim: '#b8a052',
        apronOrRobe: '#544633',
        hoodOrHelm: '#4c6346',
        skin: '#d9b596',
        hair: '#3b3326',
      }),
      stationProps: Object.freeze(['supply_display']),
    }),
    blacksmith: Object.freeze({
      name: 'Vorn Bogiron',
      title: 'Mire Ward Armorer',
      garb: 'smith_apron',
      outfit: Object.freeze({
        primary: '#4a4d42',
        secondary: '#2d2f28',
        trim: '#a8944a',
        apronOrRobe: '#383329',
        hoodOrHelm: '#687066',
        skin: '#cfa384',
        hair: '#2b2922',
      }),
      stationProps: Object.freeze(['anvil']),
    }),
    consumable_merchant: Object.freeze({
      name: 'Morwenna Leech',
      title: 'Mire Antitoxin Herbalist',
      garb: 'apothecary_robe',
      outfit: Object.freeze({
        primary: '#365c45',
        secondary: '#20382a',
        trim: '#8ed479',
        apronOrRobe: '#457558',
        hoodOrHelm: '#2a4735',
        skin: '#e0c6b0',
        hair: '#29332a',
      }),
      stationProps: Object.freeze(['potion_table']),
    }),
  }),

  hellforge_depths: Object.freeze({
    equipment_merchant: Object.freeze({
      name: 'Malakor Ash',
      title: 'Hellforge Siege Quartermaster',
      garb: 'merchant_coat',
      outfit: Object.freeze({
        primary: '#692929',
        secondary: '#401818',
        trim: '#e09a43',
        apronOrRobe: '#3b2b2b',
        hoodOrHelm: '#7d3333',
        skin: '#deb092',
        hair: '#241c1c',
      }),
      stationProps: Object.freeze(['supply_display']),
    }),
    blacksmith: Object.freeze({
      name: 'Ignis Cinderhand',
      title: 'Hellforge Master Armorer',
      garb: 'smith_apron',
      outfit: Object.freeze({
        primary: '#4f2d28',
        secondary: '#301b18',
        trim: '#f08235',
        apronOrRobe: '#2e2220',
        hoodOrHelm: '#5e5a61',
        skin: '#d49d7d',
        hair: '#1f1817',
      }),
      stationProps: Object.freeze(['anvil']),
    }),
    consumable_merchant: Object.freeze({
      name: 'Seraphina Ember',
      title: 'Hellforge Ward Alchemist',
      garb: 'apothecary_robe',
      outfit: Object.freeze({
        primary: '#5e2b42',
        secondary: '#381927',
        trim: '#eb8352',
        apronOrRobe: '#783855',
        hoodOrHelm: '#4a2134',
        skin: '#e8c1ad',
        hair: '#361a24',
      }),
      stationProps: Object.freeze(['potion_table']),
    }),
  }),
});

/**
 * Pure lookup helper returning merged role + zone theme object.
 */
export function getZoneNpcTheme(zoneId, roleId) {
  const role = NPC_ROLES[roleId];
  if (!role) return null;
  const zoneThemes = ZONE_NPC_THEMES[zoneId] || ZONE_NPC_THEMES.prontera_hub;
  const theme = zoneThemes[roleId];
  if (!theme) return { ...role };

  return {
    ...role,
    zoneId: ZONE_NPC_THEMES[zoneId] ? zoneId : 'prontera_hub',
    name: theme.name,
    title: theme.title || role.title,
    garb: theme.garb,
    outfit: { ...theme.outfit },
    stationProps: [...theme.stationProps],
  };
}
