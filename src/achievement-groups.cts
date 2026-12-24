// Verified against Terraria Wiki release sections and Steam Community API names.
const known: Record<string, Record<string, string[]>> = {
  '105600': {
    '1.3.0.1': [
      'TIMBER',
      'NO_HOBO',
      'OBTAIN_HAMMER',
      'OOO_SHINY',
      'HEART_BREAKER',
      'HEAVY_METAL',
      'I_AM_LOOT',
      'STAR_POWER',
      'HOLD_ON_TIGHT',
      'EYE_ON_YOU',
      'SMASHING_POPPET',
      'WORM_FODDER',
      'MASTERMIND',
      'WHERES_MY_HONEY',
      'STING_OPERATION',
      'BONED',
      'DUNGEON_HEIST',
      'ITS_GETTING_HOT_IN_HERE',
      'MINER_FOR_FIRE',
      'STILL_HUNGRY',
      'ITS_HARD',
      'BEGONE_EVIL',
      'EXTRA_SHINY',
      'HEAD_IN_THE_CLOUDS',
      'LIKE_A_BOSS',
      'BUCKETS_OF_BOLTS',
      'DRAX_ATTAX',
      'PHOTOSYNTHESIS',
      'GET_A_LIFE',
      'THE_GREAT_SOUTHERN_PLANTKILL',
      'TEMPLE_RAIDER',
      'LIHZAHRDIAN_IDOL',
      'ROBBING_THE_GRAVE',
      'BIG_BOOTY',
      'FISH_OUT_OF_WATER',
      'OBSESSIVE_DEVOTION',
      'STAR_DESTROYER',
      'CHAMPION_OF_TERRARIA',
      'BLOODBATH',
      'SLIPPERY_SHINOBI',
      'GOBLIN_PUNTER',
      'WALK_THE_PLANK',
      'KILL_THE_SUN',
      'DO_YOU_WANT_TO_SLAY_A_SNOWMAN',
      'TIN_FOIL_HATTER',
      'BALEFUL_HARVEST',
      'ICE_SCREAM',
      'STICKY_SITUATION',
      'REAL_ESTATE_AGENT',
      'NOT_THE_BEES',
      'JEEPERS_CREEPERS',
      'FUNKYTOWN',
      'INTO_ORBIT',
      'ROCK_BOTTOM',
      'MECHA_MAYHEM',
      'GELATIN_WORLD_TOUR',
      'FASHION_STATEMENT',
      'VEHICULAR_MANSLAUGHTER',
      'BULLDOZER',
      'THERE_ARE_SOME_WHO_CALL_HIM',
      'DECEIVER_OF_FOOLS',
      'SWORD_OF_THE_HERO',
      'LUCKY_BREAK',
      'THROWING_LINES',
      'DYE_HARD',
      'SICK_THROW',
      'FREQUENT_FLYER',
      'THE_CAVALRY',
      'COMPLETELY_AWESOME',
      'TIL_DEATH',
      'ARCHAEOLOGIST',
      'PRETTY_IN_PINK',
      'RAINBOWS_AND_UNICORNS',
      'YOU_AND_WHAT_ARMY',
      'PRISMANCER',
      'IT_CAN_TALK',
      'WATCH_YOUR_STEP',
      'MARATHON_MEDALIST',
      'GLORIOUS_GOLDEN_POLE',
      'SERVANT_IN_TRAINING',
      'GOOD_LITTLE_SLAVE',
      'TROUT_MONKEY',
      'FAST_AND_FISHIOUS',
      'SUPREME_HELPER_MINION',
      'TOPPED_OFF',
      'SLAYER_OF_WORLDS',
      'YOU_CAN_DO_IT',
      'MATCHING_ATTIRE',
    ],
    '1.4.0.1': ['BENCHED'],
    '1.4.1': [
      'DEFEAT_EMPRESS_OF_LIGHT',
      'DEFEAT_QUEEN_SLIME',
      'DEFEAT_DREADNAUTILUS',
      'DEFEAT_OLD_ONES_ARMY_TIER3',
      'GET_ZENITH',
      'GET_TERRASPARK_BOOTS',
      'FLY_A_KITE_ON_A_WINDY_DAY',
      'FOUND_GRAVEYARD',
      'GO_LAVA_FISHING',
      'TURN_GNOME_TO_STATUE',
      'TALK_TO_NPC_AT_MAX_HAPPINESS',
      'PET_THE_PET',
      'FIND_A_FAIRY',
      'THROW_A_PARTY',
      'DIE_TO_DEAD_MANS_CHEST',
    ],
    '1.4.4': [
      'DEFEAT_DEERCLOPS',
      'GET_GOLDEN_DELIGHT',
      'DRINK_BOTTLED_WATER_WHILE_DROWNING',
      'GET_CELL_PHONE',
      'GET_ANKH_SHIELD',
      'GAIN_TORCH_GODS_FAVOR',
      'PLAY_ON_A_SPECIAL_SEED',
      'ALL_TOWN_SLIMES',
      'TRANSMUTE_ITEM',
      'PURIFY_ENTIRE_WORLD',
      'TO_INFINITY_AND_BEYOND',
    ],
    '1.4.5.0': [
      'BOOK_WORM',
      'BOULDER_LORD',
      'QUEEN_MACHINE',
      'ROLLIN_IN_YOUR_GRAVE',
      'FEAR_THE_SUN',
      'ITS_SHALING_OUTSIDE',
      'EXTRA_LIFE',
      'GRAVE_MISTAKE',
      'SPICY_LICKS',
      'ORGANIZED_CHAOS',
      'ON_FLEEK',
      'FORTUNE_FAVORS_THE_BOULD',
      'TRAINING_DAY',
      'MINI_ME',
      'TERRARIST',
      'NEW_DIGS',
      'MY_PEOPLE_NEED_ME',
      'GOING_OLDSCHOOL',
      'SEA_YOU_LATER',
      'TRASH_COMPACTOR',
      'CONSERVATIONIST',
      'INTERDIMENSIONAL_RECYCLING',
    ],
  },
  '1091500': {
    'Juego base': [
      'TheFool',
      'TheLovers',
      'TheHermit',
      'TheWheelOfFortune',
      'TheHightPriestess',
      'TheWorld',
      'TheDevil',
      'TheStar',
      'TheSun',
      'Temperance',
      'FollowingTheRiver',
      'BornToBeWild',
      'UnderPressure',
      'QueenOfTheHighway',
      'BushidoAndChill',
      'NeverFadeAway',
      'YipMan',
      'IAmMaxTac',
      'ThisIsPacifica',
      'NoMansLand',
      'LittleTokyo',
      'LikeFatherLikeSon',
      'TradeUnion',
      'Bladerunner',
      'Cyberjunkie',
      'GunKata',
      'MasterRunner',
      'Specialist',
      'Gunslinger',
      'TwoHeadsOneBullet',
      'ThatIsSoHardForTheKnees',
      'Roleplayer',
      'Gearhead',
      'HandyMan',
      'NotTheMobile',
      'MaxPain',
      'MustBeTheRats',
      'VForVendetta',
      'TrueSoldier',
      'TrueWarrior',
      'Denied',
      'Fortuneteller',
      'GetMeThereScottie',
      'YouKnowWhoIAm',
    ],
    'DLC · Phantom Liberty': [
      'KingOfTheCups',
      'KingOfThePentacles',
      'KingOfTheWands',
      'KingOfTheSwords',
      'TheTower',
      'Kingmaker',
      'AllThePresidentsMen',
      'DirtyWork',
      'HydraIsDead',
      'EasyComeEasyGo',
      'IHateSpider',
      'RelicMaster',
      'DogtownLaw',
    ],
  },
}

export function releaseGroups(appid: string, html = '') {
  const groups = new Map<string, string>()
  for (const [name, codes] of Object.entries(known[appid] || {}))
    for (const code of codes)
      groups.set(code, name.startsWith('1.') ? 'Actualización ' + name : name)
  if (groups.size || !html) return groups
  // Parse only the public achievement group data. Never evaluate page scripts.
  const text = html.replace(/\\"/g, '"')
  const key = '"appid":' + appid + ',"language":"english","groups":'
  const start = text.indexOf(key)
  if (start < 0) return groups
  const rows =
    text.slice(start + key.length).split('],"achievements_count"')[0] || ''
  const parts = rows.split(/(?=\{"id":\d+,"name":")/).slice(1)
  for (const part of parts) {
    const heading =
      /^\{"id":\d+,"name":"([^"]{0,120})","archived":false,"ispublic":true,"developeronly":false,"dlcappid":(\d+),"order":\d+,"achievements":\[/.exec(
        part,
      )
    if (!heading) break
    const label = Number(heading[2])
      ? 'DLC · ' + (heading[1] || heading[2])
      : heading[1] || 'Juego base'
    for (const item of (part.split(']}')[0] || '').matchAll(
      /"api_name":"([^"]{1,160})"/g,
    ))
      if (item[1]) groups.set(item[1], label)
  }
  if (new Set(groups.values()).size < 2) groups.clear()
  return groups
}
export async function inspect(appid: string, signal: AbortSignal) {
  if (!/^[1-9]\d{0,9}$/.test(appid)) return
  const fixed = releaseGroups(appid)
  if (fixed.size) return { count: fixed.size, groups: [...fixed] }
  const options = {
    signal: AbortSignal.any([signal, AbortSignal.timeout(8500)]),
    redirect: 'error' as const,
  }
  const response = await fetch(
    'https://store.steampowered.com/api/appdetails?appids=' +
      appid +
      '&cc=ES&filters=basic,achievements,categories',
    options,
  )
  if (!response.ok) return
  const body = (
    (await response.json()) as Record<
      string,
      {
        data?: {
          steam_appid: number
          type: string
          achievements?: { total: number }
          categories?: { id: number }[]
        }
      }
    >
  )[appid]?.data
  if (body?.type !== 'game' || body.steam_appid !== Number(appid)) return
  const count =
    Number(body.achievements?.total) ||
    (body.categories?.some((c) => c.id === 22) ? 1 : 0)
  if (!count) return { count: 0, groups: [] }
  const page = await fetch(
    'https://steamcommunity.com/stats/' + appid + '/achievements/?l=english',
    options,
  ).catch(() => null)
  const groups =
    page?.ok && Number(page.headers.get('content-length')) < 5000000
      ? releaseGroups(appid, await page.text())
      : new Map<string, string>()
  return { count, groups: [...groups] }
}
