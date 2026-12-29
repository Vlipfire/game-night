import type { CodenamesMode } from '../../../shared/src/games/codenames';
import { RAID_ROUNDS, SETTLER_EDITIONS, type SettlerEdition } from '../../../shared/src/games/islandSettlers';
import { TTR_MAPS, type TtrEdition } from '../../../shared/src/games/ticketToRide';
import { isTycoonSkin, TYCOON_SKINS } from '../../../shared/src/games/tycoonSkins';
import type { TycoonTheme } from './gameThemes';

export type RulebookGameId =
  | 'connect4'
  | 'chutes'
  | 'tycoon'
  | 'settlers'
  | 'codenames'
  | 'ttr';

export interface RulebookConfig {
  gameId: RulebookGameId;
  playerCount?: number;
  hasBots?: boolean;
  // Property Tycoon
  tycoonTheme?: TycoonTheme;
  freeParkingJackpot?: boolean;
  speedDeal?: boolean;
  // Codenames
  codenamesMode?: CodenamesMode;
  // Ticket to Ride
  ttrEdition?: TtrEdition;
  shortHaul?: boolean;
  // Island Settlers
  settlersEdition?: SettlerEdition;
}

export interface RulebookSection {
  heading: string;
  badge?: string;
  rules: string[];
}

export interface DynamicRulebook {
  title: string;
  subtitle: string;
  modeLabel: string;
  sections: RulebookSection[];
}

export function getDynamicRulebook(config: RulebookConfig): DynamicRulebook {
  const { gameId, hasBots = false } = config;
  const botSection: RulebookSection | null = hasBots
    ? {
        heading: 'Automatons & Bot Seats',
        badge: 'Bot Active',
        rules: [
          'Bot-controlled seats take their turns automatically after a brief pause so you can follow every move.',
          'You can mix any combination of Human and Bot seats from Setup before starting a new match.',
        ],
      }
    : null;

  if (gameId === 'settlers') {
    const edition = config.settlersEdition ?? 'classic';
    const meta = SETTLER_EDITIONS[edition];

    const modeRules: Record<SettlerEdition, RulebookSection> = {
      classic: {
        heading: 'Classic Island Rules',
        badge: `${meta.winVp} VP Goal`,
        rules: [
          'Standard 19-hex island (Wood, Brick, Sheep, Wheat, Ore, and 1 Desert where the Robber starts).',
          'First player to reach 8 Victory Points wins immediately.',
        ],
      },
      seafarers: {
        heading: 'Gold Archipelago Rules',
        badge: `${meta.winVp} VP · Gold`,
        rules: [
          'Replaces the Desert and 1 Forest with 2 Gold River hexes.',
          'Whenever a Gold hex rolls (or borders your 2nd setup settlement), each adjacent settlement grants +1 (or +2 for a city) of your scarcest resource automatically.',
          'First player to reach 9 Victory Points wins.',
        ],
      },
      volcano: {
        heading: 'Volcano & Gold Rush Rules',
        badge: `${meta.winVp} VP · Forge`,
        rules: [
          'A central active Volcano (always assigned a 6 or 8) anchors the island alongside 2 Gold River hexes.',
          'When the Volcano rolls, every adjacent settlement gains +1 Ore AND +1 Brick (cities gain +2 of each).',
          'First player to reach 10 Victory Points wins.',
        ],
      },
      voyage: {
        heading: 'Open Seas Rules',
        badge: `${meta.winVp} VP · Ships`,
        rules: [
          '37-hex archipelago with a home island in the west/center and two untouched outer gold isles across the sea.',
          'Initial setup settlements must be placed on the home island (not on sea-only spots or outer isles).',
          'Build Roads (Wood + Brick) on land and launch Ships (Wood + Sheep) across glowing blue water edges to reach the outer isles.',
          'Your first settlement on each eastern outer isle earns +1 bonus Victory Point (displayed right in the log). First to 10 VP wins.',
        ],
      },
      knights: {
        heading: 'Knights & Raiders Rules',
        badge: `${meta.winVp} VP · Raids`,
        rules: [
          `Raiders strike every ${RAID_ROUNDS} rounds (countdown shown at top of the screen) with attack strength equal to all cities on the board.`,
          'During your Build phase, spend Sheep + Ore to train a Knight.',
          'If total Knights ≥ total Cities when raiders land, the sole top Defender wins +1 bonus VP. Otherwise, the player(s) with the fewest Knights who own a city lose one city (downgraded to a settlement). Knights halve after every raid.',
          'First player to reach 10 Victory Points wins — including winning immediately from a Defender +1 VP bonus!',
        ],
      },
      grand: {
        heading: 'Great Continent Rules',
        badge: `${meta.winVp} VP · 37 Hexes`,
        rules: [
          'Expanded 37-hex continent with 7 of each resource terrain and 2 Deserts for longer, richer matches.',
          'First player to reach 12 Victory Points claims the continent.',
        ],
      },
      blitz: {
        heading: 'Quick Match Rules',
        badge: `${meta.winVp} VP · Blitz`,
        rules: [
          'Every player starts with 2 of every resource (Wood, Brick, Sheep, Wheat, Ore) for immediate building.',
          'Fast sprint — first player to reach 6 Victory Points wins!',
        ],
      },
    };

    return {
      title: 'Island Settlers',
      subtitle: meta.subtitle,
      modeLabel: `${meta.name} · ${meta.winVp} VP`,
      sections: [
        modeRules[edition],
        {
          heading: 'Core Turn & Building Rules',
          rules: [
            'Snake Setup: each player places 2 settlements and 2 adjacent roads (or ships). Your 2nd settlement grants starting resources from bordering hexes.',
            'Roll 2 dice each turn to harvest adjacent hexes. Rolling a 7 moves the Robber to any land hex and steals 1 random card from an adjacent opponent.',
            'Costs — Road: 🌲+🧱 · Ship (Open Seas water): 🌲+🐑 · Settlement (+1 VP): 🌲+🧱+🐑+🌾 · City (+2 VP): 2🌾+3⛰️ · Trade 3:1 with the bank anytime during Build.',
            'Longest Road (4+ continuous edges) awards +2 VP.',
          ],
        },
        ...(botSection ? [botSection] : []),
      ],
    };
  }

  if (gameId === 'ttr') {
    const edition = config.ttrEdition ?? 'usa';
    const shortHaul = Boolean(config.shortHaul);
    const map = TTR_MAPS[edition];
    const trains = shortHaul ? Math.max(10, Math.floor(map.trainsPerPlayer * 0.6)) : map.trainsPerPlayer;

    const editionSection: RulebookSection =
      edition === 'usa'
        ? {
            heading: 'Classic USA Edition',
            badge: '22 Cities',
            rules: [
              `Play with ${trains} plastic train cars per player across coast-to-coast routes.`,
              'In 2-player games, claiming one half of a double route locks out the parallel track.',
              'Longest Continuous Route earns a +10 VP bonus at the end of the game.',
            ],
          }
        : edition === 'europe'
          ? {
              heading: 'Europe Edition',
              badge: 'Stations & Tunnels',
              rules: [
                `Play with ${trains} train cars per player plus 3 Train Stations each.`,
                'Ferries (⚓) require the indicated number of Wild Locomotive cards to claim.',
                'Tunnels draw 3 extra cards from the deck — any matching color or Wild adds to the cost (you may pay or cancel).',
                'Train Stations let you borrow one opponent route entering that city for end-game ticket scoring; each unused Station is worth +4 VP.',
              ],
            }
          : {
              heading: 'Nordic Express Edition',
              badge: 'Fast Map',
              rules: [
                `Compact 14-city, ${trains}-train Nordic sprint.`,
                'Star Hub cities award +2 bonus points for each hub connected into your network.',
              ],
            };

    const sections: RulebookSection[] = [
      editionSection,
      ...(shortHaul
        ? [
            {
              heading: 'Short Haul Variant',
              badge: 'Quick Mode',
              rules: [
                `Each player starts with fewer trains (${trains} instead of ${map.trainsPerPlayer}), triggering the final round much sooner.`,
              ],
            },
          ]
        : []),
      {
        heading: 'Core Turn & Secrets',
        rules: [
          'On your turn choose ONE action: draw 2 Train Cards (taking a face-up Wild counts as your whole turn), claim 1 Route by matching its color/length, draw new Destination Tickets, or build a Station (Europe).',
          'Includes a pass-and-play privacy curtain plus QR codes so players can inspect secret Destination Tickets on their own phone.',
        ],
      },
      ...(botSection ? [botSection] : []),
    ];

    return {
      title: `Ticket to Ride`,
      subtitle: map.subtitle,
      modeLabel: `${map.title}${shortHaul ? ' · Short Haul' : ''}`,
      sections,
    };
  }

  if (gameId === 'tycoon') {
    const theme = config.tycoonTheme ?? 'classic';
    const skin = isTycoonSkin(theme) ? TYCOON_SKINS[theme] : null;
    const boardName = skin ? skin.title : 'Property Tycoon';
    const jailName = skin ? skin.jail : 'Jail';
    const parkingName = skin ? skin.parking : 'Free Parking';
    const chanceName = skin ? skin.chance : 'Chance';
    const chestName = skin ? skin.chest : 'Community Chest';

    const sections: RulebookSection[] = [
      {
        heading: 'Active House Rules',
        badge: config.freeParkingJackpot ? 'Jackpot ON' : 'Official Rules',
        rules: [
          config.freeParkingJackpot
            ? `${parkingName} Jackpot is ON: taxes and card fines pool in the center and go to whoever lands on ${parkingName}.`
            : `${parkingName} follows official rules and pays $0.`,
          ...(config.speedDeal
            ? ['Speed Deal is ON: every player begins with 3 randomly dealt properties so trading and rent start immediately.']
            : []),
        ],
      },
      {
        heading: 'Official 40-Tile Rules',
        rules: [
          `Collect $200 passing GO. Landing on an unowned tile lets you buy it or decline to start an open Auction for all players.`,
          `4 Transit/Railroads scale rent ($25 / $50 / $100 / $200); 2 Utilities charge 4× dice (or 10× if you own both).`,
          `Owning a full color set doubles base rent and unlocks even house/hotel building (32 houses & 12 hotels bank supply).`,
          `Mortgaged properties earn $0 rent and cost mortgage + 10% interest to unmortgage. In debt, sell houses (50%) and mortgage deeds before declaring bankruptcy.`,
          `Use ${chanceName} / ${chestName} cards and player-to-player Trading anytime on your turn. ${jailName} bail is $50 (or roll doubles / use a Get Out of Jail Free card).`,
        ],
      },
      ...(botSection ? [botSection] : []),
    ];

    return {
      title: boardName,
      subtitle: skin ? 'Themed 40-tile edition with custom landmarks & identical official economics' : 'Official 40-tile rules, auctions, mortgages & trading',
      modeLabel: `${boardName}${config.speedDeal ? ' · Speed Deal' : ''}`,
      sections,
    };
  }

  if (gameId === 'codenames') {
    const mode = config.codenamesMode ?? 'duet';
    const sections: RulebookSection[] = [
      mode === 'duet'
        ? {
            heading: 'Codenames: Duet (Co-op)',
            badge: '15 Agents · 9 Tokens',
            rules: [
              'Work together to uncover all 15 green agents before your 9 timer tokens run out.',
              'Each player has their own secret QR key card — guesses are checked against the clue giver’s key.',
              'Keep guessing while you hit green agents. Each turn costs 1 timer token, and you must guess at least once before stopping.',
              'A bystander mark (P1 ✕ / P2 ✕) only counts against that giver’s side — the other partner may still guess that card later.',
              'When the last timer token is spent, Sudden Death begins: no more clues, and any card that isn’t green loses immediately.',
            ],
          }
        : {
            heading: 'Codenames: Classic (Red vs Blue)',
            badge: '9 vs 8 Agents',
            rules: [
              'The starting team has 9 hidden agents; the other team has 8.',
              'Teams must guess at least once after a clue, and may guess up to the clue number + 1 (a 0 or ∞ clue has no cap).',
              'Finding your own agent lets you keep guessing. A bystander or opposing agent ends your turn. The Assassin loses instantly.',
              'Use the Spymaster QR button to keep the secret color key on a phone off the shared tablet.',
            ],
          },
      {
        heading: 'Clue Legality',
        rules: [
          'Every clue is strictly ONE word plus a number. It cannot match, contain, or be contained inside any unrevealed word on the board.',
          'Human clue givers can also tap "AI Clue" for an instant legal clue suggestion.',
        ],
      },
      ...(botSection
        ? [
            {
              heading: 'AI Partner & Spymaster',
              badge: 'Bot Active',
              rules: [
                'Bot clue givers inspect only their own secret key card and craft guaranteed-legal clues that avoid assassins.',
                'Bot guessers evaluate clue associations, avoid known assassins on their own key, and flip 3D cards automatically.',
              ],
            },
          ]
        : []),
    ];

    return {
      title: 'Codenames',
      subtitle: mode === 'duet' ? 'Cooperative 2-player word deduction with dual QR keys' : 'Team vs Team spymaster deduction with phone QR key',
      modeLabel: mode === 'duet' ? 'Duet (Co-op)' : 'Classic (Red vs Blue)',
      sections,
    };
  }

  if (gameId === 'connect4') {
    return {
      title: 'Connect 4',
      subtitle: '7×6 vertical gravity frame with physics-bounce discs',
      modeLabel: 'Classic Strategy',
      sections: [
        {
          heading: 'How to Win',
          rules: [
            'Tap any column on the 3D frame (or buttons 1–7) to drop a disc to the lowest open row.',
            'First player to connect 4 discs horizontally, vertically, or diagonally wins.',
            'Use Undo to take back a slip before the next match begins.',
          ],
        },
        ...(botSection ? [botSection] : []),
      ],
    };
  }

  return {
    title: 'Chutes & Ladders',
    subtitle: '10×10 wooden race with 3D ladders and curved chutes',
    modeLabel: `${config.playerCount ?? 2} Players`,
    sections: [
      {
        heading: 'Race to Square 100',
        rules: [
          'Roll the 3D die and advance along the serpentine 10×10 path from 1 to 100.',
          'Land at the base of a ladder to climb straight up; land at the top of a chute to slide down.',
          'Rolling a 6 earns an immediate bonus turn! First pawn to reach 100 wins.',
        ],
      },
      ...(botSection ? [botSection] : []),
    ],
  };
}
