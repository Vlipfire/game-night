import { TYCOON_TILES, type TycoonTileDef } from './propertyTycoon.js';

/** Themed names for the board. Prices, rents and rules never change. */
export type TycoonSkinId = 'beach' | 'ski' | 'dogs' | 'space';

export interface TycoonSkin {
  title: string;
  chance: string;
  chest: string;
  jail: string;
  parking: string;
  /** [name, short name], in board order: 22 streets. */
  streets: Array<[string, string]>;
  transit: Array<[string, string]>;
  utilities: Array<[string, string]>;
}

export const TYCOON_SKINS: Record<TycoonSkinId, TycoonSkin> = {
  beach: {
    title: 'BEACH TYCOON',
    chance: 'Message in a Bottle',
    chest: 'Treasure Chest',
    jail: 'Lifeguard Hold',
    parking: 'Free Hammock',
    streets: [
      ['Driftwood Lane', 'Driftwood'], ['Barnacle Alley', 'Barnacle'],
      ['Sandcastle Way', 'Sandcastle'], ['Seashell Street', 'Seashell'], ['Starfish Cove', 'Starfish'],
      ['Flip-Flop Plaza', 'Flip-Flop'], ['Sunscreen Row', 'Sunscreen'], ['Umbrella Avenue', 'Umbrella'],
      ['Surfboard Strip', 'Surfboard'], ['Snorkel Bay', 'Snorkel'], ['Dolphin Point', 'Dolphin'],
      ['Lighthouse Road', 'Lighthouse'], ['Coral Reef Drive', 'Coral'], ['Tiki Torch Terrace', 'Tiki'],
      ['Pineapple Parade', 'Pineapple'], ['Coconut Grove', 'Coconut'], ['Mango Marina', 'Mango'],
      ['Lagoon Lookout', 'Lagoon'], ['Palm Crest', 'Palm Crest'], ['Turtle Sands', 'Turtle'],
      ['Sunset Pier', 'Sunset Pier'], ['Private Island', 'Island'],
    ],
    transit: [['North Ferry', 'N. Ferry'], ['Bay Water Taxi', 'Water Taxi'], ['Banana Boat Line', 'Banana Boat'], ['Catamaran Dock', 'Catamaran']],
    utilities: [['Tide Power Co.', 'Tide Power'], ['Fresh Water Shower', 'Showers']],
  },
  ski: {
    title: 'SKI TYCOON',
    chance: 'Trail Map',
    chest: 'Lost & Found',
    jail: 'Ski Patrol Hold',
    parking: 'Free Hot Cocoa',
    streets: [
      ['Bunny Hill', 'Bunny Hill'], ['Rope Tow Run', 'Rope Tow'],
      ['Snowflake Lane', 'Snowflake'], ['Mitten Meadow', 'Mitten'], ['Toboggan Trail', 'Toboggan'],
      ['Fondue Square', 'Fondue'], ['Chalet Row', 'Chalet'], ['Cocoa Corner', 'Cocoa'],
      ['Powder Bowl', 'Powder'], ['Mogul Alley', 'Mogul'], ['Slalom Street', 'Slalom'],
      ['Yeti Hollow', 'Yeti'], ['Avalanche Pass', 'Avalanche'], ['Glacier Gap', 'Glacier'],
      ['Aurora Ridge', 'Aurora'], ['Lodgepole Lodge', 'Lodgepole'], ['Hot Springs', 'Springs'],
      ['Black Diamond', 'Blk Diamond'], ['Double Black', 'Dbl Black'], ['Cornice Crest', 'Cornice'],
      ['Summit Suite', 'Summit'], ['Heli-Ski Peak', 'Heli Peak'],
    ],
    transit: [['Base Gondola', 'Gondola'], ['Six-Pack Chairlift', 'Chairlift'], ['Snowcat Shuttle', 'Snowcat'], ['Aerial Tram', 'Tram']],
    utilities: [['Snow Machine Co.', 'Snow Guns'], ['Boiler House', 'Boiler']],
  },
  dogs: {
    title: 'DOG PARK TYCOON',
    chance: 'Sniff It Out',
    chest: 'Treat Jar',
    jail: 'The Crate',
    parking: 'Free Belly Rub',
    streets: [
      ['Puddle Path', 'Puddle'], ['Muddy Paw Lane', 'Muddy Paw'],
      ['Chew Toy Court', 'Chew Toy'], ['Squeaky Street', 'Squeaky'], ['Tennis Ball Way', 'Tennis Ball'],
      ['Beagle Boulevard', 'Beagle'], ['Corgi Crossing', 'Corgi'], ['Dachshund Drive', 'Dachshund'],
      ['Poodle Plaza', 'Poodle'], ['Husky Heights', 'Husky'], ['Boxer Bend', 'Boxer'],
      ['Fire Hydrant Row', 'Hydrant'], ['Stick Grove', 'Stick'], ['Squirrel Run', 'Squirrel'],
      ['Golden Meadows', 'Golden'], ['Labrador Lake', 'Lab Lake'], ['Biscuit Bakery', 'Biscuit'],
      ['Collie Hills', 'Collie'], ['Shepherd Ridge', 'Shepherd'], ['Great Dane Estate', 'Great Dane'],
      ['Champion Circle', 'Champion'], ['Best In Show', 'Best In Show'],
    ],
    transit: [['Leash Line', 'Leash Line'], ['Wagon Ride', 'Wagon'], ['Car Window Express', 'Car Ride'], ['Zoomies Transit', 'Zoomies']],
    utilities: [['Water Bowl Co.', 'Water Bowl'], ['Bath Time Works', 'Bath Time']],
  },
  space: {
    title: 'SPACE TYCOON',
    chance: 'Wormhole',
    chest: 'Cargo Pod',
    jail: 'The Brig',
    parking: 'Free Orbit',
    streets: [
      ['Pebble Asteroid', 'Pebble'], ['Dust Belt', 'Dust Belt'],
      ['Moon Base', 'Moon Base'], ['Crater City', 'Crater'], ['Lunar Lab', 'Lunar Lab'],
      ['Mercury Mines', 'Mercury'], ['Venus Gardens', 'Venus'], ['Mars Colony', 'Mars'],
      ['Phobos Outpost', 'Phobos'], ['Ceres Station', 'Ceres'], ['Europa Depths', 'Europa'],
      ['Jupiter Skyport', 'Jupiter'], ['Ganymede Dome', 'Ganymede'], ['Io Forge', 'Io Forge'],
      ['Saturn Rings', 'Saturn'], ['Titan Harbor', 'Titan'], ['Uranus Ice Works', 'Uranus'],
      ['Neptune Deep', 'Neptune'], ['Pluto Frontier', 'Pluto'], ['Comet Trail', 'Comet'],
      ['Nebula Nine', 'Nebula'], ['Galaxy Core', 'Galaxy Core'],
    ],
    transit: [['Shuttle Alpha', 'Shuttle A'], ['Freighter Beta', 'Freighter B'], ['Warp Gate Gamma', 'Warp Gate'], ['Star Cruiser Delta', 'Cruiser D']],
    utilities: [['Solar Array', 'Solar'], ['Oxygen Works', 'Oxygen']],
  },
};

export function isTycoonSkin(id: string): id is TycoonSkinId {
  return Object.prototype.hasOwnProperty.call(TYCOON_SKINS, id);
}

/** Board tiles with this theme's names; unthemed looks return the standard board. */
export function skinTiles(id: string): TycoonTileDef[] {
  if (!isTycoonSkin(id)) return TYCOON_TILES;
  const skin = TYCOON_SKINS[id];
  let s = 0;
  let t = 0;
  let u = 0;
  return TYCOON_TILES.map((tile) => {
    const named = (pair: [string, string]) => ({ ...tile, name: pair[0], shortName: pair[1] });
    if (tile.kind === 'property') return named(skin.streets[s++]);
    if (tile.kind === 'railroad') return named(skin.transit[t++]);
    if (tile.kind === 'utility') return named(skin.utilities[u++]);
    if (tile.kind === 'chance') return named([skin.chance, skin.chance.split(' ')[0]]);
    if (tile.kind === 'chest') return named([skin.chest, skin.chest.split(' ')[0]]);
    if (tile.kind === 'jail') return { ...tile, name: `${skin.jail} / Just Visiting` };
    if (tile.kind === 'parking') return { ...tile, name: skin.parking };
    return tile;
  });
}

/** Rewrites standard place names inside log lines and card text. */
export function skinText(id: string, text: string): string {
  if (!isTycoonSkin(id)) return text;
  const skin = TYCOON_SKINS[id];
  const tiles = skinTiles(id);
  const swaps = new Map<string, string>([
    ['Community Chest', skin.chest],
    ['Chance', skin.chance],
  ]);
  TYCOON_TILES.forEach((tile, i) => {
    if (tile.kind !== 'property' && tile.kind !== 'railroad' && tile.kind !== 'utility') return;
    swaps.set(tile.shortName, tiles[i].shortName);
    swaps.set(tile.name, tiles[i].name);
  });
  // One pass, longest first, so a new name is never rewritten again.
  const pattern = [...swaps.keys()]
    .sort((a, b) => b.length - a.length)
    .map((k) => k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
    .join('|');
  return text.replace(new RegExp(`(?<![A-Za-z])(?:${pattern})(?![A-Za-z])`, 'g'), (m) => swaps.get(m)!);
}
