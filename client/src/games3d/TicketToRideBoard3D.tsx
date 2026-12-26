import { Building2, Eye, Layers, QrCode, RotateCcw, Ticket, TrainFront } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { getQrBaseUrl, type ArcadePlayer } from '@shared/games/players';
import {
  areCitiesConnected,
  buildStation,
  canClaimRoute,
  claimRoute,
  createTicketToRideState,
  drawDeckCard,
  drawDestinationTickets,
  drawMarketCard,
  encodeTtrTicketsHash,
  getRoutePaymentOptions,
  keepDestinationTickets,
  resolveTunnelAttempt,
  stepTtrBot,
  TTR_ALL_COLORS,
  TTR_COLOR_HEX,
  TTR_MAPS,
  type TtrColor,
  type TtrEdition,
  type TtrRouteDef,
  type TtrState,
} from '@shared/games/ticketToRide';
import { QrCodeModal } from '../components/QrCodeModal';
import { DestinationTicketCard, TrainCard } from '../components/TabletopCards';
import type { ArcadeGameResult } from './Connect4Board3D';
import {
  applyCrispTexture,
  attachOrbitController,
  createSparkleSystem,
  createTabletopScene,
  type CameraPreset,
  type OrbitController,
} from './sceneUtils';
import { sfx } from './soundFx';
import { createCartographicMapTexture, getScenicPropsForEdition } from './ttrMapArt';

interface TicketToRideBoard3DProps {
  edition: TtrEdition;
  players: ArcadePlayer[];
  cameraPreset: CameraPreset;
  onFinish: (result: ArcadeGameResult) => void;
  resetToken: number;
}

function createTrainCarModel(colorHex: string, segLen: number, isLoco: boolean): THREE.Group {
  const g = new THREE.Group();
  const len = Math.min(0.46, Math.max(0.24, segLen * 0.8));
  const bodyMat = new THREE.MeshPhysicalMaterial({
    color: colorHex,
    roughness: 0.22,
    metalness: 0.35,
    clearcoat: 0.8,
  });
  const chassisMat = new THREE.MeshStandardMaterial({ color: '#18181b', roughness: 0.65, metalness: 0.4 });
  const stripeMat = new THREE.MeshStandardMaterial({ color: '#fef08a', metalness: 0.65, roughness: 0.3 });

  const chassis = new THREE.Mesh(new THREE.BoxGeometry(len, 0.06, 0.17), chassisMat);
  chassis.position.y = 0.03;
  const body = new THREE.Mesh(new THREE.BoxGeometry(len * 0.94, 0.13, 0.155), bodyMat);
  body.position.y = 0.12;
  body.castShadow = true;
  const roof = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.072, len * 0.92, 10), bodyMat);
  roof.rotation.z = Math.PI / 2;
  roof.scale.set(1, 1, 0.55);
  roof.position.y = 0.19;
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(len * 0.96, 0.025, 0.162), stripeMat);
  stripe.position.y = 0.12;
  g.add(chassis, body, roof, stripe);

  if (isLoco) {
    const stack = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.02, 0.09, 10), chassisMat);
    stack.position.set(len * 0.26, 0.25, 0);
    g.add(stack);
  }
  return g;
}

function createStationPavilion(colorHex: string): THREE.Group {
  const g = new THREE.Group();
  const mat = new THREE.MeshPhysicalMaterial({ color: colorHex, roughness: 0.25, metalness: 0.3, clearcoat: 0.7 });
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.27, 0.24, 8), mat);
  base.position.y = 0.12;
  base.castShadow = true;
  const dome = new THREE.Mesh(new THREE.SphereGeometry(0.21, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2), mat);
  dome.position.y = 0.24;
  const spire = new THREE.Mesh(
    new THREE.ConeGeometry(0.05, 0.18, 6),
    new THREE.MeshStandardMaterial({ color: '#d4a351', metalness: 0.85, roughness: 0.2 }),
  );
  spire.position.y = 0.52;
  g.add(base, dome, spire);
  return g;
}

function createLabelSprite(text: string, isStar = false): THREE.Sprite {
  const c = document.createElement('canvas');
  c.width = 320;
  c.height = 72;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = isStar ? 'rgba(245,158,11,0.96)' : 'rgba(16,13,20,0.88)';
  ctx.beginPath();
  ctx.roundRect(12, 8, 296, 56, 20);
  ctx.fill();
  ctx.strokeStyle = isStar ? '#fef08a' : 'rgba(245, 226, 178, 0.42)';
  ctx.lineWidth = 4;
  ctx.stroke();

  ctx.fillStyle = isStar ? '#14111a' : '#faf6f0';
  ctx.font = '800 30px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(isStar ? `★ ${text}` : text, 160, 37);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(1.38, 0.31, 1);
  return sprite;
}

function createFerryBadgeSprite(wilds: number): THREE.Sprite {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 64;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = 'rgba(2,132,199,0.95)';
  ctx.beginPath();
  ctx.roundRect(8, 8, 112, 48, 20);
  ctx.fill();
  ctx.strokeStyle = '#bae6fd';
  ctx.lineWidth = 4;
  ctx.stroke();
  ctx.fillStyle = '#fff';
  ctx.font = '900 28px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(`⚓ ${wilds}W`, 64, 33);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(0.62, 0.31, 1);
  return sprite;
}

// Per-city label nudges so dense hubs (Northeast, Midwest, Alps) never stack
const CITY_LABEL_OFFSET: Record<string, [number, number]> = {
  // USA
  SEA: [0, -0.34], PDX: [-0.28, 0.34], SFO: [-0.36, 0.05], LAX: [-0.3, 0.34],
  NYC: [0.42, -0.18], BOS: [0.05, -0.36], DC: [0.42, 0.2], OMA: [0.0, -0.36],
  KCY: [-0.36, 0.28], STL: [0.32, 0.28], CHI: [0.34, -0.26], MSP: [0, -0.34],
  // Europe
  LON: [-0.38, -0.24], EDI: [0, -0.35], AMS: [0.05, -0.34], PAR: [-0.34, 0.14],
  ZRH: [-0.3, 0.22], MUN: [0.32, -0.24], VEN: [-0.26, 0.3], VIE: [0.32, -0.26],
  BUD: [0.34, 0.26], BER: [0.0, -0.34],
  // Nordic
  GOT: [-0.42, 0.0], CPH: [-0.38, 0.28], MAL: [0.4, 0.26], TAM: [0.42, 0.0],
  HEL: [0.44, 0.0], TAL: [0.36, 0.28],
};

const COLOR_BADGE: Record<TtrColor, { label: string; bg: string; text: string }> = {
  red: { label: 'Red', bg: 'bg-red-600', text: 'text-white' },
  orange: { label: 'Org', bg: 'bg-orange-500', text: 'text-white' },
  yellow: { label: 'Yel', bg: 'bg-yellow-400', text: 'text-zinc-900' },
  green: { label: 'Grn', bg: 'bg-emerald-600', text: 'text-white' },
  blue: { label: 'Blu', bg: 'bg-blue-600', text: 'text-white' },
  purple: { label: 'Prp', bg: 'bg-purple-600', text: 'text-white' },
  white: { label: 'Wht', bg: 'bg-slate-100', text: 'text-zinc-900' },
  black: { label: 'Blk', bg: 'bg-zinc-900', text: 'text-white' },
  wild: { label: 'Wild', bg: 'bg-gradient-to-r from-amber-400 via-pink-500 to-sky-400', text: 'text-white' },
};

export function TicketToRideBoard3D({
  edition,
  players,
  cameraPreset,
  onFinish,
  resetToken,
}: TicketToRideBoard3DProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapDef = TTR_MAPS[edition];
  const playerNames = useMemo(() => players.map((p) => p.name), [players]);

  const [state, setState] = useState<TtrState>(() =>
    createTicketToRideState(edition, playerNames),
  );
  const [selectedTicketIds, setSelectedTicketIds] = useState<Set<string>>(() => new Set());
  const [selectedRouteId, setSelectedRouteId] = useState<string | null>(null);
  const [stationMode, setStationMode] = useState(false);
  const [qrOpen, setQrOpen] = useState(false);
  const [privacyCover, setPrivacyCover] = useState(false);
  const prevPlayerRef = useRef(0);

  const stateRef = useRef(state);
  const stationModeRef = useRef(stationMode);
  const orbitRef = useRef<OrbitController | null>(null);
  const finishedReportedRef = useRef(false);
  const sceneApiRef = useRef<{
    syncMap: (next: TtrState) => void;
    burstRoute: (routeId: string, colorHex: string) => void;
    burstCity: (cityId: string, colorHex: string) => void;
  } | null>(null);

  stateRef.current = state;
  stationModeRef.current = stationMode;

  const humanCount = players.filter((p) => !p.isBot).length;

  useEffect(() => {
    const fresh = createTicketToRideState(edition, playerNames);
    finishedReportedRef.current = false;
    prevPlayerRef.current = 0;
    setState(fresh);
    setSelectedTicketIds(new Set());
    setSelectedRouteId(null);
    setStationMode(false);
    setPrivacyCover(false);
    sceneApiRef.current?.syncMap(fresh);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [edition, resetToken]);

  // Show quick pass-and-play privacy cover when switching between human players
  useEffect(() => {
    if (
      humanCount >= 2 &&
      state.phase !== 'finished' &&
      !players[state.currentPlayer]?.isBot &&
      prevPlayerRef.current !== state.currentPlayer
    ) {
      setPrivacyCover(true);
      setSelectedRouteId(null);
      setStationMode(false);
      setSelectedTicketIds(new Set());
    }
    prevPlayerRef.current = state.currentPlayer;
  }, [state.currentPlayer, state.phase, humanCount, players]);

  // Report finished game
  useEffect(() => {
    if (state.phase !== 'finished' || !state.scores || finishedReportedRef.current) return;
    finishedReportedRef.current = true;
    sfx.victory();
    const mins = Math.max(1, Math.round((Date.now() - state.startedAt) / 60000));
    const s0 = state.scores.find((s) => s.player === 0)?.total ?? 0;
    const s1 = state.scores.find((s) => s.player === 1)?.total ?? 0;
    onFinish({
      gameTitle: `Ticket to Ride: ${mapDef.title} (3D)`,
      outcome: state.winner === 0 ? 'player1' : state.winner === 1 ? 'player2' : 'tie',
      scorePlayer1: s0,
      scorePlayer2: s1,
      durationMinutes: mins,
      note: `${state.scores[0].name} won with ${state.scores[0].total} pts!`,
    });
  }, [state.phase, state.scores, state.winner, state.startedAt, mapDef.title, onFinish]);

  // Automated CPU Bot Turns
  useEffect(() => {
    if (state.phase === 'finished') return;
    if (!players[state.currentPlayer]?.isBot) return;
    const timer = window.setTimeout(() => {
      setState((cur) => {
        const next = stepTtrBot(cur);
        sceneApiRef.current?.syncMap(next);
        return next;
      });
    }, 620);
    return () => window.clearTimeout(timer);
  }, [state, players]);

  useEffect(() => {
    if (!orbitRef.current) return;
    if (cameraPreset === 'top') {
      orbitRef.current.setPreset({ theta: 0, phi: 0.14, radius: 13.8, target: new THREE.Vector3(0, 0, 0) });
    } else if (cameraPreset === 'p1') {
      orbitRef.current.setPreset({ theta: 0, phi: 0.78, radius: 12.6, target: new THREE.Vector3(0, 0, 0) });
    } else if (cameraPreset === 'p2') {
      orbitRef.current.setPreset({ theta: Math.PI, phi: 0.78, radius: 12.6, target: new THREE.Vector3(0, 0, 0) });
    } else {
      orbitRef.current.setPreset({ theta: 0.08, phi: 0.62, radius: 13.4, target: new THREE.Vector3(0, 0, 0) });
    }
  }, [cameraPreset]);

  useEffect(() => {
    sceneApiRef.current?.syncMap(state);
  }, [state]);

  function handleClaimWithColor(routeId: string, color: TtrColor) {
    const next = claimRoute(stateRef.current, routeId, color);
    if (next !== stateRef.current) {
      sfx.build();
      sceneApiRef.current?.burstRoute(routeId, players[stateRef.current.currentPlayer].colorHex);
      setState(next);
      setSelectedRouteId(null);
    }
  }

  function handleTapRoute(routeId: string) {
    const cur = stateRef.current;
    if (cur.phase !== 'turn' || players[cur.currentPlayer]?.isBot) return;
    if (!canClaimRoute(cur, cur.currentPlayer, routeId)) return;
    const route = mapDef.routes.find((r) => r.id === routeId)!;
    const opts = getRoutePaymentOptions(cur, cur.currentPlayer, route);
    if (opts.length === 1) {
      handleClaimWithColor(routeId, opts[0].color);
    } else {
      setSelectedRouteId(routeId);
    }
  }

  function handleTapCity(cityId: string) {
    const cur = stateRef.current;
    if (!stationModeRef.current || cur.phase !== 'turn' || !mapDef.hasStations) return;
    const p = cur.players[cur.currentPlayer];
    const cost = 4 - p.stationsLeft;
    const validColor = TTR_ALL_COLORS.find((c) => {
      const avail = c === 'wild' ? 0 : p.hand[c];
      return avail + p.hand.wild >= cost;
    });
    if (!validColor) return;
    const next = buildStation(cur, cityId, validColor);
    if (next !== cur) {
      sfx.build();
      sceneApiRef.current?.burstCity(cityId, players[cur.currentPlayer].colorHex);
      setState(next);
      setStationMode(false);
    }
  }

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const ctx = createTabletopScene(container);
    const { scene, camera, renderer } = ctx;

    // Edition-styled 3D ocean base + framed vintage cartographic map board
    const ocean = new THREE.Mesh(
      new THREE.BoxGeometry(13.9, 0.24, 9.3),
      new THREE.MeshPhysicalMaterial({
        color: mapDef.oceanColor,
        roughness: 0.18,
        metalness: 0.22,
        clearcoat: 0.75,
      }),
    );
    ocean.position.y = -0.06;
    ocean.receiveShadow = true;
    scene.add(ocean);

    const brassMat = new THREE.MeshStandardMaterial({ color: '#d4a351', metalness: 0.85, roughness: 0.24 });
    const mapTex = applyCrispTexture(
      createCartographicMapTexture(edition),
      renderer,
    );
    const edgeMat = new THREE.MeshStandardMaterial({ color: '#3b2416', roughness: 0.6 });
    const topMapMat = new THREE.MeshStandardMaterial({ map: mapTex, roughness: 0.68 });
    const board = new THREE.Mesh(
      new THREE.BoxGeometry(12.6, 0.16, 8.2),
      [edgeMat, edgeMat, topMapMat, edgeMat, edgeMat, edgeMat],
    );
    board.position.y = 0.06;
    board.receiveShadow = true;
    board.castShadow = true;
    scene.add(board);

    // Molded brass corner plates around the map frame
    const cornerPlateGeo = new THREE.BoxGeometry(0.45, 0.2, 0.45);
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const plate = new THREE.Mesh(cornerPlateGeo, brassMat);
        plate.position.set(sx * 6.28, 0.06, sz * 4.08);
        scene.add(plate);
      }
    }

    // Scenic 3D relief props (mountains, pines, ocean sailboats) clear of cities & routes
    const scenicProps = getScenicPropsForEdition(edition, mapDef.cities, mapDef.routes);
    const mtnMat = new THREE.MeshStandardMaterial({ color: edition === 'nordic' ? '#64748b' : '#57534e', roughness: 0.86 });
    const snowMat = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.55 });
    const trunkMat = new THREE.MeshStandardMaterial({ color: '#5c3a21', roughness: 0.85 });
    const pineMat = new THREE.MeshStandardMaterial({ color: edition === 'nordic' ? '#1e4d3e' : '#166534', roughness: 0.78 });
    const hullMat = new THREE.MeshStandardMaterial({ color: '#78350f', roughness: 0.6 });
    const sailMat = new THREE.MeshStandardMaterial({ color: '#faf6f0', roughness: 0.4, side: THREE.DoubleSide });

    for (const p of scenicProps) {
      if (p.kind === 'mountain') {
        const g = new THREE.Group();
        const peak = new THREE.Mesh(new THREE.ConeGeometry(0.28 * p.scale, 0.5 * p.scale, 5), mtnMat);
        peak.position.y = 0.25 * p.scale;
        peak.castShadow = true;
        const cap = new THREE.Mesh(new THREE.ConeGeometry(0.11 * p.scale, 0.19 * p.scale, 5), snowMat);
        cap.position.y = 0.41 * p.scale;
        g.add(peak, cap);
        g.position.set(p.x, 0.14, p.z);
        scene.add(g);
      } else if (p.kind === 'pine') {
        const g = new THREE.Group();
        for (const [ox, oz, s] of [[-0.08, -0.05, 0.85], [0.1, 0.06, 0.72]]) {
          const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.03, 0.12 * s, 6), trunkMat);
          trunk.position.set(ox, 0.06 * s, oz);
          const cone = new THREE.Mesh(new THREE.ConeGeometry(0.12 * s, 0.28 * s, 6), pineMat);
          cone.position.set(ox, 0.22 * s, oz);
          cone.castShadow = true;
          g.add(trunk, cone);
        }
        g.position.set(p.x, 0.14, p.z);
        scene.add(g);
      } else {
        const g = new THREE.Group();
        const hull = new THREE.Mesh(new THREE.BoxGeometry(0.22 * p.scale, 0.06, 0.1 * p.scale), hullMat);
        hull.position.y = 0.03;
        const sail = new THREE.Mesh(new THREE.ConeGeometry(0.09 * p.scale, 0.24 * p.scale, 3), sailMat);
        sail.position.set(0.01, 0.18 * p.scale, 0);
        g.add(hull, sail);
        g.position.set(p.x, 0.14, p.z);
        scene.add(g);
      }
    }

    const sparkles = createSparkleSystem(scene);
    const starFinials: THREE.Mesh[] = [];

    const cityById = new Map(mapDef.cities.map((c) => [c.id, c]));
    const cityHitTargets: THREE.Mesh[] = [];
    const routeHitTargets: THREE.Mesh[] = [];

    // Brass-rimmed city plazas + spinning Star Hub finials (Nordic)
    const cityGeo = new THREE.CylinderGeometry(0.22, 0.26, 0.12, 24);
    const plazaRingGeo = new THREE.TorusGeometry(0.24, 0.025, 8, 24);
    for (const c of mapDef.cities) {
      const disc = new THREE.Mesh(
        cityGeo,
        new THREE.MeshStandardMaterial({
          color: c.isStar ? '#f59e0b' : '#262232',
          roughness: 0.32,
          metalness: 0.35,
        }),
      );
      disc.position.set(c.x, 0.2, c.z);
      disc.castShadow = true;
      disc.userData = { cityId: c.id };
      scene.add(disc);
      cityHitTargets.push(disc);

      const ring = new THREE.Mesh(plazaRingGeo, brassMat);
      ring.rotation.x = Math.PI / 2;
      ring.position.set(c.x, 0.25, c.z);
      scene.add(ring);

      if (c.isStar) {
        const star = new THREE.Mesh(
          new THREE.OctahedronGeometry(0.14, 0),
          new THREE.MeshStandardMaterial({
            color: '#fef08a',
            emissive: '#f59e0b',
            emissiveIntensity: 0.9,
            metalness: 0.6,
            roughness: 0.2,
          }),
        );
        star.position.set(c.x, 0.44, c.z);
        scene.add(star);
        starFinials.push(star);
      }

      const [lox, loz] = CITY_LABEL_OFFSET[c.id] ?? [0, -0.32];
      const label = createLabelSprite(c.name, c.isStar);
      label.position.set(c.x + lox, c.isStar ? 0.68 : 0.54, c.z + loz);
      scene.add(label);
    }

    const routesGroup = new THREE.Group();
    const stationsGroup = new THREE.Group();
    scene.add(routesGroup, stationsGroup);

    const tieGeo = new THREE.BoxGeometry(0.05, 0.03, 0.24);
    const tieMat = new THREE.MeshStandardMaterial({ color: '#452c1e', roughness: 0.85 });

    const syncMap = (next: TtrState) => {
      while (routesGroup.children.length > 0) routesGroup.remove(routesGroup.children[0]);
      while (stationsGroup.children.length > 0) stationsGroup.remove(stationsGroup.children[0]);
      routeHitTargets.length = 0;

      // Render every route segment (offset parallel double routes)
      const groupSeen = new Map<string, number>();
      for (const r of mapDef.routes) {
        const c1 = cityById.get(r.from)!;
        const c2 = cityById.get(r.to)!;
        let lateral = 0;
        if (r.parallelGroup) {
          const seen = groupSeen.get(r.parallelGroup) ?? 0;
          groupSeen.set(r.parallelGroup, seen + 1);
          lateral = seen === 0 ? -0.17 : 0.17;
        }
        const dx = c2.x - c1.x;
        const dz = c2.z - c1.z;
        const len = Math.hypot(dx, dz);
        const angleY = -Math.atan2(dz, dx);
        const nx = -dz / len;
        const nz = dx / len;

        const owner = next.claimedRoutes[r.id];
        const canClaim =
          next.phase === 'turn' &&
          !players[next.currentPlayer]?.isBot &&
          canClaimRoute(next, next.currentPlayer, r.id);

        const segLen = (len - 0.44) / r.length;
        for (let i = 0; i < r.length; i++) {
          const frac = (i + 0.5) / r.length;
          const sx = c1.x + dx * frac + nx * lateral;
          const sz = c1.z + dz * frac + nz * lateral;

          // Timber cross-tie under unclaimed slots
          if (owner === undefined) {
            const tie = new THREE.Mesh(tieGeo, tieMat);
            tie.position.set(sx, 0.155, sz);
            tie.rotation.y = angleY;
            routesGroup.add(tie);
          }

          // Dark espresso casing base so yellow/white/green tracks pop cleanly off parchment & snow!
          const casing = new THREE.Mesh(
            new THREE.BoxGeometry(Math.max(0.22, segLen * 0.91), 0.052, 0.265),
            new THREE.MeshStandardMaterial({
              color: canClaim ? '#f59e0b' : '#1c1612',
              roughness: 0.65,
              emissive: canClaim ? '#f59e0b' : '#000000',
              emissiveIntensity: canClaim ? 0.45 : 0,
            }),
          );
          casing.position.set(sx, 0.162, sz);
          casing.rotation.y = angleY;
          routesGroup.add(casing);

          // Base track slot
          const slotColor = owner !== undefined ? players[owner].colorHex : TTR_COLOR_HEX[r.color];
          const slot = new THREE.Mesh(
            new THREE.BoxGeometry(Math.max(0.18, segLen * 0.8), 0.06, 0.185),
            new THREE.MeshStandardMaterial({
              color: slotColor,
              roughness: 0.34,
              emissive: canClaim ? '#fef08a' : r.isTunnel ? '#334155' : '#000000',
              emissiveIntensity: canClaim ? 0.24 : 0.08,
            }),
          );
          slot.position.set(sx, 0.185, sz);
          slot.rotation.y = angleY;
          slot.userData = { routeId: r.id };
          routesGroup.add(slot);
          routeHitTargets.push(slot);

          // Multi-part 3D Miniature Train Car (with locomotive smokestack on first car!)
          if (owner !== undefined) {
            const car = createTrainCarModel(players[owner].colorHex, segLen, i === 0);
            car.position.set(sx, 0.21, sz);
            car.rotation.y = angleY;
            routesGroup.add(car);
          }
        }

        // Ferry/Tunnel 3D architectural markers
        if (owner === undefined && r.ferryWilds) {
          const mx = (c1.x + c2.x) / 2 + nx * lateral;
          const mz = (c1.z + c2.z) / 2 + nz * lateral;
          const badge = createFerryBadgeSprite(r.ferryWilds);
          badge.position.set(mx, 0.46, mz);
          routesGroup.add(badge);
        } else if (owner === undefined && r.isTunnel) {
          const mx = (c1.x + c2.x) / 2 + nx * lateral;
          const mz = (c1.z + c2.z) / 2 + nz * lateral;
          const arch = new THREE.Mesh(
            new THREE.TorusGeometry(0.14, 0.04, 8, 12, Math.PI),
            new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.85 }),
          );
          arch.position.set(mx, 0.2, mz);
          arch.rotation.y = angleY + Math.PI / 2;
          routesGroup.add(arch);
        }
      }

      // 3D Domed Railway Station Pavilions (Europe)
      for (const [cityId, owner] of Object.entries(next.stations)) {
        const c = cityById.get(cityId);
        if (!c) continue;
        const st = createStationPavilion(players[owner].colorHex);
        st.position.set(c.x, 0.26, c.z);
        stationsGroup.add(st);
      }
    };

    const burstRoute = (routeId: string, colorHex: string) => {
      const r = mapDef.routes.find((rt) => rt.id === routeId);
      if (!r) return;
      const c1 = cityById.get(r.from);
      const c2 = cityById.get(r.to);
      if (c1 && c2) {
        sparkles.burst(new THREE.Vector3((c1.x + c2.x) / 2, 0.42, (c1.z + c2.z) / 2), colorHex, 20);
      }
    };
    const burstCity = (cityId: string, colorHex: string) => {
      const c = cityById.get(cityId);
      if (c) sparkles.burst(new THREE.Vector3(c.x, 0.55, c.z), colorHex, 22);
    };

    sceneApiRef.current = { syncMap, burstRoute, burstCity };
    syncMap(stateRef.current);

    const raycaster = new THREE.Raycaster();
    const orbit = attachOrbitController(
      renderer.domElement,
      camera,
      { theta: 0.08, phi: 0.62, radius: 13.4, target: new THREE.Vector3(0, 0, 0) },
      {
        minRadius: 6,
        maxRadius: 21,
        onTap: (x, y) => {
          raycaster.setFromCamera(new THREE.Vector2(x, y), camera);
          if (stationModeRef.current) {
            const cHits = raycaster.intersectObjects(cityHitTargets);
            if (cHits.length > 0) handleTapCity(cHits[0].object.userData.cityId as string);
            return;
          }
          const rHits = raycaster.intersectObjects(routeHitTargets);
          if (rHits.length > 0) handleTapRoute(rHits[0].object.userData.routeId as string);
        },
      },
    );
    orbitRef.current = orbit;

    let rafId = 0;
    const clock = new THREE.Clock();
    const animate = () => {
      rafId = requestAnimationFrame(animate);
      const dt = Math.min(0.05, clock.getDelta());
      orbit.update();
      sparkles.update(dt);
      for (const star of starFinials) {
        star.rotation.y += dt * 1.4;
      }
      renderer.render(scene, camera);
    };
    animate();

    return () => {
      cancelAnimationFrame(rafId);
      orbit.dispose();
      orbitRef.current = null;
      sceneApiRef.current = null;
      ctx.dispose();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [edition]);

  const curPlayer = state.players[state.currentPlayer];
  const isBotTurn = Boolean(players[state.currentPlayer]?.isBot);
  const selectedRoute: TtrRouteDef | null = selectedRouteId
    ? mapDef.routes.find((r) => r.id === selectedRouteId) ?? null
    : null;
  const routeOpts = selectedRoute
    ? getRoutePaymentOptions(state, state.currentPlayer, selectedRoute)
    : [];
  const cityName = (id: string) => mapDef.cities.find((c) => c.id === id)?.name ?? id;

  function togglePendingTicket(id: string) {
    setSelectedTicketIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  const minKeep = state.phase === 'setup_tickets' ? 2 : 1;
  const ticketQrUrl = `${getQrBaseUrl()}${encodeTtrTicketsHash(state, state.currentPlayer)}`;

  return (
    <div className="flex h-full w-full flex-col lg:flex-row">
      <div className="relative min-h-[380px] flex-1 overflow-hidden">
        <div ref={containerRef} className="h-full w-full" />
        <div className="pointer-events-none absolute left-3 top-3 rounded-xl border border-amber-500/35 bg-[#121016]/85 px-3 py-1.5 text-xs font-semibold text-amber-200 backdrop-blur">
          {state.finalTurnsLeft !== null && state.phase !== 'finished' && (
            <span className="mr-2 rounded bg-rose-500/30 px-1.5 py-0.5 text-[10px] text-rose-200">
              FINAL ROUND ({state.finalTurnsLeft})
            </span>
          )}
          {state.phase === 'setup_tickets' && `${curPlayer.name}: Keep ≥ 2 starting tickets`}
          {state.phase === 'turn' &&
            (stationMode
              ? 'Tap any city to build a Train Station!'
              : `${curPlayer.name}: Draw cards or tap a glowing route`)}
          {state.phase === 'draw_second' && `${curPlayer.name}: Draw 1 more card (no face-up wild)`}
          {state.phase === 'choose_tickets' && `${curPlayer.name}: Keep ≥ 1 ticket`}
          {state.phase === 'tunnel_confirm' && 'Tunnel Check! Confirm extra cards or cancel'}
          {state.phase === 'finished' && 'Game Over — Final Scores Ready!'}
        </div>

        {/* Pass-and-Play Privacy Curtain */}
        {privacyCover && !isBotTurn && state.phase !== 'finished' && (
          <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-[#121016]/95 p-6 text-center backdrop-blur-md">
            <div
              className="mb-3 h-4 w-4 rounded-full"
              style={{ backgroundColor: players[state.currentPlayer].colorHex }}
            />
            <h3 className="text-2xl font-bold text-[#FAF6F0]">
              Pass tablet to {curPlayer.name}
            </h3>
            <p className="mt-1 text-xs text-[#A69EB5]">
              Hand & secret destination tickets are hidden until ready.
            </p>
            <button
              type="button"
              onClick={() => setPrivacyCover(false)}
              className="mt-5 inline-flex items-center gap-2 rounded-2xl bg-amber-500 px-6 py-3 text-sm font-bold text-[#14111A]"
            >
              <Eye className="h-4 w-4" />
              I&apos;m {curPlayer.name} — Reveal Turn
            </button>
          </div>
        )}
      </div>

      {/* Right Tablet HUD */}
      <aside className="flex shrink-0 flex-col gap-2 overflow-y-auto border-t border-[#2B2638] bg-[#16131C]/95 p-3 lg:w-84 lg:border-l lg:border-t-0">
        {/* Player Strip */}
        <div className={`grid gap-1.5 ${players.length > 2 ? 'grid-cols-2' : 'grid-cols-2'}`}>
          {state.players.map((pl) => {
            const active = pl.index === state.currentPlayer && state.phase !== 'finished';
            return (
              <div
                key={pl.index}
                className={`rounded-xl border p-2 ${
                  active ? 'border-amber-400 bg-amber-500/15' : 'border-[#332E42] bg-[#1C1924]'
                }`}
              >
                <div className="flex items-center gap-1.5 text-[11px] font-bold">
                  <span
                    className="h-2.5 w-2.5 rounded-full"
                    style={{ backgroundColor: players[pl.index].colorHex }}
                  />
                  <span className="truncate text-[#FAF6F0]">{pl.name}</span>
                </div>
                <div className="mt-0.5 flex items-center justify-between text-[11px] text-[#C8C0D6]">
                  <span className="font-bold text-amber-300">{pl.routePoints} pts</span>
                  <span>
                    <TrainFront className="mr-0.5 inline h-3 w-3" />
                    {pl.trainsLeft}
                  </span>
                </div>
              </div>
            );
          })}
        </div>

        {/* End Game Score Breakdown */}
        {state.phase === 'finished' && state.scores && (
          <div className="rounded-2xl border border-amber-400/50 bg-[#1C1924] p-3">
            <div className="mb-2 text-xs font-bold uppercase tracking-wider text-amber-300">
              Final Scores
            </div>
            <div className="space-y-1.5 text-xs">
              {state.scores.map((sc) => (
                <div key={sc.player} className="rounded-xl bg-[#262232] p-2">
                  <div className="flex justify-between font-bold text-[#FAF6F0]">
                    <span>{sc.name}</span>
                    <span className="text-amber-300">{sc.total} pts</span>
                  </div>
                  <div className="mt-0.5 text-[10px] text-[#A69EB5]">
                    Routes {sc.routePoints} · Tickets +{sc.ticketBonus}/-{sc.ticketPenalty}
                    {sc.longestRouteBonus ? ' · Longest +10' : ''}
                    {sc.stationBonus ? ` · Stations +${sc.stationBonus}` : ''}
                    {sc.starBonus ? ` · Stars +${sc.starBonus}` : ''}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Ticket Selection Phase */}
        {(state.phase === 'setup_tickets' || state.phase === 'choose_tickets') && !isBotTurn && (
          <div className="space-y-2 rounded-2xl border border-amber-400/40 bg-[#1C1924] p-3">
            <div className="text-xs font-bold text-amber-300">
              Keep at least {minKeep} Destination Ticket(s)
            </div>
            {state.pendingTickets.map((t) => {
              const checked = selectedTicketIds.has(t.id);
              return (
                <DestinationTicketCard
                  key={t.id}
                  fromName={cityName(t.from)}
                  toName={cityName(t.to)}
                  points={t.points}
                  selected={checked}
                  compact
                  onClick={() => togglePendingTicket(t.id)}
                />
              );
            })}
            <button
              type="button"
              disabled={selectedTicketIds.size < minKeep}
              onClick={() => {
                setState((s) => keepDestinationTickets(s, [...selectedTicketIds]));
                setSelectedTicketIds(new Set());
              }}
              className="w-full rounded-xl bg-amber-500 py-2 text-xs font-bold text-[#14111A] disabled:opacity-35"
            >
              Confirm ({selectedTicketIds.size} selected)
            </button>
          </div>
        )}

        {/* Tunnel Confirm Phase */}
        {state.phase === 'tunnel_confirm' && state.pendingTunnel && !isBotTurn && (
          <div className="space-y-2 rounded-2xl border border-amber-400/40 bg-[#1C1924] p-3 text-xs">
            <div className="font-bold text-amber-300">Tunnel Check!</div>
            <div>
              Top 3 cards: {state.pendingTunnel.revealed.map((c) => c.toUpperCase()).join(', ')}
            </div>
            <div className="text-[#D7CFE3]">
              Extra matching cards required: <strong>{state.pendingTunnel.extraNeeded}</strong>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setState((s) => resolveTunnelAttempt(s, true))}
                className="rounded-xl bg-emerald-500 py-2 font-bold text-[#0F1B15]"
              >
                Pay & Build
              </button>
              <button
                type="button"
                onClick={() => setState((s) => resolveTunnelAttempt(s, false))}
                className="rounded-xl border border-[#332E42] bg-[#262232] py-2 font-semibold"
              >
                Cancel
              </button>
            </div>
          </div>
        )}

        {/* Route Color Picker when multiple options */}
        {selectedRoute && routeOpts.length > 0 && (
          <div className="space-y-2 rounded-2xl border border-amber-400/40 bg-[#1C1924] p-3 text-xs">
            <div className="font-bold text-[#FAF6F0]">
              Claim {cityName(selectedRoute.from)}–{cityName(selectedRoute.to)} ({selectedRoute.length})
            </div>
            <div className="flex flex-wrap gap-1.5">
              {routeOpts.map((opt) => (
                <button
                  key={opt.color}
                  type="button"
                  onClick={() => handleClaimWithColor(selectedRoute.id, opt.color)}
                  className={`rounded-lg px-2.5 py-1.5 text-[11px] font-bold ${COLOR_BADGE[opt.color].bg} ${COLOR_BADGE[opt.color].text}`}
                >
                  {COLOR_BADGE[opt.color].label} ({opt.colorUsed}
                  {opt.wildsUsed > 0 ? `+${opt.wildsUsed}W` : ''})
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Train Card Market */}
        {(state.phase === 'turn' || state.phase === 'draw_second') && !isBotTurn && (
          <div className="rounded-2xl border border-[#332E42] bg-[#1C1924] p-2.5">
            <div className="mb-1.5 flex items-center justify-between text-[10px] font-semibold uppercase tracking-wider text-[#A69EB5]">
              <span>Card Market</span>
              <span>Deck: {state.deck.length}</span>
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              {state.market.map((card, i) => {
                const blocked = state.phase === 'draw_second' && card === 'wild';
                return (
                  <TrainCard
                    key={`${card}-${i}`}
                    color={card}
                    disabled={blocked}
                    compact
                    onClick={() => {
                      sfx.hop();
                      setState((s) => drawMarketCard(s, i));
                    }}
                  />
                );
              })}
              <button
                type="button"
                onClick={() => {
                  sfx.hop();
                  setState((s) => drawDeckCard(s));
                }}
                className="relative flex flex-col items-center justify-center overflow-hidden rounded-xl border-2 border-[#d4a351] bg-gradient-to-br from-[#2d1e17] via-[#1c1412] to-[#3a2618] py-1 text-[10px] font-bold text-amber-200 shadow-md transition hover:brightness-110 active:scale-95"
              >
                <div className="pointer-events-none absolute inset-[2px] rounded-[8px] border border-[#d4a351]/35" />
                <Layers className="relative h-4 w-4 text-amber-300" />
                <span className="relative font-serif text-[9.5px] font-black uppercase tracking-wider">Deck</span>
              </button>
            </div>
            {state.phase === 'turn' && (
              <div className="mt-2 grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  disabled={state.ticketDeck.length === 0}
                  onClick={() => setState((s) => drawDestinationTickets(s))}
                  className="flex items-center justify-center gap-1 rounded-lg border border-[#332E42] bg-[#262232] py-1.5 text-[11px] font-semibold text-[#FAF6F0] disabled:opacity-35"
                >
                  <Ticket className="h-3 w-3 text-amber-300" /> +Tickets
                </button>
                {mapDef.hasStations && (
                  <button
                    type="button"
                    disabled={curPlayer.stationsLeft <= 0}
                    onClick={() => setStationMode((v) => !v)}
                    className={`flex items-center justify-center gap-1 rounded-lg border py-1.5 text-[11px] font-semibold disabled:opacity-35 ${
                      stationMode
                        ? 'border-emerald-400 bg-emerald-500/20 text-emerald-200'
                        : 'border-[#332E42] bg-[#262232] text-[#FAF6F0]'
                    }`}
                  >
                    <Building2 className="h-3 w-3" /> Station ({curPlayer.stationsLeft})
                  </button>
                )}
              </div>
            )}
          </div>
        )}

        {/* Active Player Hand (hidden when privacyCover is up) */}
        {!privacyCover && !isBotTurn && (
          <div className="rounded-2xl border border-[#332E42] bg-[#1C1924] p-2.5">
            <div className="mb-1 flex items-center justify-between text-[10px] font-semibold uppercase tracking-wider text-[#A69EB5]">
              <span>{curPlayer.name}&apos;s Hand</span>
              {curPlayer.tickets.length > 0 && (
                <button
                  type="button"
                  onClick={() => setQrOpen(true)}
                  className="inline-flex items-center gap-1 text-amber-300"
                >
                  <QrCode className="h-3 w-3" /> QR Tickets
                </button>
              )}
            </div>
            <div className="grid grid-cols-3 gap-1">
              {TTR_ALL_COLORS.map((c) => {
                const count = curPlayer.hand[c];
                if (count === 0) return null;
                return <TrainCard key={c} color={c} count={count} compact />;
              })}
            </div>
            {curPlayer.tickets.length > 0 && (
              <div className="mt-2 space-y-1.5">
                {curPlayer.tickets.map((t) => {
                  const done = areCitiesConnected(state, curPlayer.index, t.from, t.to);
                  return (
                    <DestinationTicketCard
                      key={t.id}
                      fromName={cityName(t.from)}
                      toName={cityName(t.to)}
                      points={t.points}
                      completed={done}
                      compact
                    />
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* Log */}
        <div className="max-h-24 flex-1 overflow-y-auto rounded-2xl border border-[#332E42] bg-[#1C1924] p-2">
          <ul className="space-y-0.5 text-[10.5px] text-[#D7CFE3]">
            {state.log.map((line, i) => (
              <li key={i} className={i === 0 ? 'font-semibold text-[#FAF6F0]' : 'opacity-75'}>
                {line}
              </li>
            ))}
          </ul>
        </div>

        <button
          type="button"
          onClick={() => {
            const fresh = createTicketToRideState(edition, playerNames);
            finishedReportedRef.current = false;
            setState(fresh);
            setSelectedTicketIds(new Set());
            setSelectedRouteId(null);
            sceneApiRef.current?.syncMap(fresh);
          }}
          className="flex items-center justify-center gap-1.5 rounded-xl border border-[#332E42] bg-[#262232] px-3 py-2 text-xs font-semibold text-amber-300"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          New Match
        </button>
      </aside>

      <QrCodeModal
        open={qrOpen}
        title={`${curPlayer.name}'s Secret Tickets`}
        subtitle={`Scan to keep your ${mapDef.title} routes private on your phone.`}
        url={ticketQrUrl}
        onClose={() => setQrOpen(false)}
      />
    </div>
  );
}
