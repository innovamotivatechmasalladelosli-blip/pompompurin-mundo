import * as THREE from 'three';
import { GLTFLoader } from './GLTFLoader.js';

/**
 * El pequeño mundo de Pompompurin.
 * El módulo no crea HTML: dibuja únicamente en el canvas #world y expone
 * el pequeño contrato que consume la interfaz de la página.
 */
export function initWorld({ onStatus = () => {}, onProgress = () => {}, onWin = () => {}, onReady = () => {}, onSound = () => {}, onWaterState = () => {}, onWaterDrunk = () => {}, onEnvironment = () => {}, onEconomy = () => {}, onSocial = () => {}, onPrompt = () => {}, onDamage = () => {}, onFoodEaten = () => {} } = {}) {
  const canvas = document.querySelector('#world');
  if (!canvas) return { move() {}, dig() {}, reset() {}, socialAction() {}, getState: () => null };

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x18233c);
  scene.fog = new THREE.Fog(0x18233c, 78, 176);
  const skyStops = [0xc6a58c, 0xb7d7cd, 0xe0aa82, 0x18233c, 0xc6a58c].map(color => new THREE.Color(color));
  const fogStops = [0x63758a, 0xa7c4bb, 0xa77863, 0x18233c, 0x63758a].map(color => new THREE.Color(color));

  const camera = new THREE.OrthographicCamera(-8, 8, 6, -6, 0.1, 900);
  camera.position.set(10, 12, 12);
  camera.lookAt(0, 0, 0);
  const cameraTargetScratch = new THREE.Vector3();
  const desiredCameraScratch = new THREE.Vector3();
  const easedCameraScratch = new THREE.Vector3();
  let cameraHeight = 12;

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance' });
  const isCompactDevice = () => window.innerWidth <= 760 || window.matchMedia('(pointer: coarse)').matches;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isCompactDevice() ? 1.25 : 1.5));
  renderer.setSize(canvas.clientWidth || window.innerWidth, canvas.clientHeight || window.innerHeight, false);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.06;
  const MAX_ANISO = Math.min(renderer.capabilities.getMaxAnisotropy(), 8);

  const ambient = new THREE.HemisphereLight(0xc4d2f2, 0x344a57, 1.35);
  scene.add(ambient);
  const sun = new THREE.DirectionalLight(0x9eafd6, 1.55);
  sun.position.set(-12, 20, 10);
  sun.castShadow = true;
  sun.shadow.mapSize.set(isCompactDevice() ? 512 : 768, isCompactDevice() ? 512 : 768);
  sun.shadow.camera.left = -46;
  sun.shadow.camera.right = 46;
  sun.shadow.camera.top = 46;
  sun.shadow.camera.bottom = -46;
  sun.shadow.camera.near = 1;
  sun.shadow.camera.far = 110;
  scene.add(sun);
  scene.add(sun.target);

  const world = new THREE.Group();
  scene.add(world);
  const spawnSpot = new THREE.Vector3(-20, 0, 114.1);
  camera.position.set(spawnSpot.x + 10, cameraHeight, spawnSpot.z + 11);
  camera.lookAt(spawnSpot);
  const player = new THREE.Group();
  player.position.copy(spawnSpot);
  world.add(player);
  let playerVisual;
  let mixer;
  let modelReady = false;
  let won = false;
  let chestOpened = false;
  let lastTime = 0;
  let animationFrameId = 0;
  let renderLoopRunning = false;
  let walkBlend = 0;
  let walkPhase = 0;
  let playerYaw = 0;
  let visualBaseY = 0;
  const minerLamp = new THREE.PointLight(0x9bd9cf, 1.45, 10, 2);
  minerLamp.position.set(0, 2.25, 0);
  minerLamp.visible = false;
  player.add(minerLamp);
  let lanternOwned = false;
  const held = { up: false, down: false, left: false, right: false };
  const analogMove = new THREE.Vector2();
  const movementScratch = new THREE.Vector3();
  const colliders = [];
  const PLAYER_RADIUS = 0.52;
  const ROAD_WIDTH = 5.4;
  const DAY_CYCLE_SECONDS = 480;
  const DIVE_DURATION_MS = 5200;
  const JUMP_DURATION = 0.74;
  const JUMP_HEIGHT = 1.22;
  let worldTimeSeconds = 48;
  let currentDaylight = 0.5;
  let running = false;
  let jumpElapsed = JUMP_DURATION;
  let jumpHeight = 0;
  let nextEnvironmentNotice = 0;
  let weather = { type: 'clear', nextAt: 122, until: 0, x: 0, z: 0, seed: 0 };
  const keysFound = [false, false, false];
  const keySpots = [
    new THREE.Vector3(-4.5, 0, -2.8),
    new THREE.Vector3(4.2, 0, -2.2),
    new THREE.Vector3(0.8, 0, 5.4)
  ];
  const chestSpot = new THREE.Vector3(0, 0, 8.6);
  const digZone = { x: 96, z: 120, label: 'Afloramiento del sendero' };
  const KEY_POWERS = [
    { id: 'raiz', name: 'Llave de la Raíz', power: 'La tierra y la roca ceden con un golpe menos al excavar y picar.' },
    { id: 'marea', name: 'Llave de la Marea', power: 'Nadas más rápido y puedes bucear mucho más tiempo.' },
    { id: 'eco', name: 'Llave del Eco', power: 'Saltas más alto y descubres lugares desde más lejos.' }
  ];
  const merchantSpot = new THREE.Vector3(-18, 0, -12.95);
  const foodVendorSpot = new THREE.Vector3(-104.7, 0, -18.5);
  const lakeZones = [
    { x: -88, z: -20, rx: 14, rz: 10.5, name: 'Laguna oeste' },
    { x: 88, z: -20, rx: 14, rz: 10.5, name: 'Laguna este' },
    { x: 47, z: 126, rx: 18, rz: 13.5, name: 'Lago del sur' }
  ];
  const outlyingSettlements = [
    { id: 'fuenteclara', name: 'Fuenteclara', x: -188, z: -20, waterName: 'Manantial de las Luciérnagas' },
    { id: 'mirador', name: 'Pradera del Mirador', x: 188, z: 62, waterName: 'Pozo del Mirador' },
    { id: 'puerto-bruma', name: 'Puerto Bruma', x: -235, z: 158, waterName: 'Manantial de la Bruma' },
    { id: 'alto-pino', name: 'Alto Pino', x: 232, z: -128, waterName: 'Pozo de los Pinos' },
    { id: 'vallequieto', name: 'Vallequieto', x: 238, z: 168, waterName: 'Fuente Quieta' }
  ];
  const PLACES = [
    { id: 'aldea', name: 'Aldea de Pompompurin', x: 0, z: -1 },
    ...outlyingSettlements
  ];
  const roadSegments = [];
  const addRoadSegment = (x, z, width, depth) => roadSegments.push({ x, z, width, depth });
  const townXRoads = [-108, -72, -36, 0, 36, 72, 108];
  const townZRoads = [-70, -36, -1, 34, 69, 104];
  townXRoads.forEach(x => {
    if (x === 0) {
      addRoadSegment(x, -48, ROAD_WIDTH, 64);
      addRoadSegment(x, 57, ROAD_WIDTH, 84);
    } else addRoadSegment(x, 16, ROAD_WIDTH, 192);
  });
  townZRoads.forEach(z => {
    if (z === -1) {
      addRoadSegment(-59, z, 88, ROAD_WIDTH);
      addRoadSegment(59, z, 88, ROAD_WIDTH);
    } else addRoadSegment(0, z, 208, ROAD_WIDTH);
  });
  outlyingSettlements.forEach(({ x, z }) => {
    const side = Math.sign(x);
    const edgeX = side * 108;
    addRoadSegment((edgeX + x) * 0.5, z, Math.abs(x - edgeX), 3.6);
    addRoadSegment(x, z, 44, 3.6);
    addRoadSegment(x, z, 3.6, 44);
  });
  // Conectores verticales en el borde del pueblo hacia los tres pueblos nuevos.
  addRoadSegment(-108, 135, ROAD_WIDTH, 48);
  addRoadSegment(108, 140, ROAD_WIDTH, 58);
  addRoadSegment(108, -104, ROAD_WIDTH, 50);
  // Un ramal conecta la casa de Pompompurin y el pequeño barrio del sur con la avenida.
  addRoadSegment(-20, 109.5, 3.1, 11.5);
  addRoadSegment(-49.5, 121, 3.3, 34);
  [116, 134].forEach(z => {
    addRoadSegment(-52.5, z, 8.5, 2.7);
    addRoadSegment(-46, z, 8, 2.7);
  });
  const markers = [];
  const movingTiles = [];
  const lakes = [];
  const diveBubbles = [];
  const footRipples = [];
  const rainDrops = [];
  const tornadoBits = [];
  const villagers = [];
  const mountainAnimals = [];
  const trees = [];
  const lanterns = [];
  const fireflies = [];
  const fountainRipples = [];
  const fountainDrops = [];
  const flowers = [];
  const caves = [];
  const mountainMapPoints = [];
  const mountainTrails = [];
  const mountainMines = [];
  const mapFeatures = [];
  const waterSources = [];
  const settlements = [];
  const miningSites = new Map();
  const woodPiles = [];
  const mineralItems = ['copperOre', 'coal', 'ironOre'];
  const mineralNames = { copperOre: 'mineral de cobre', coal: 'carbón', ironOre: 'mineral de hierro', crystal: 'cristal' };
  const mineInteriorLayer = new THREE.Group();
  mineInteriorLayer.visible = false;
  scene.add(mineInteriorLayer);
  const homeInterior = new THREE.Group();
  homeInterior.visible = false;
  scene.add(homeInterior);
  const homeFurniture = new THREE.Group();
  homeInterior.add(homeFurniture);
  let activeMine = null;
  let mineMode = false;
  let homeMode = false;
  let mineProgress = 0;
  let mineLateral = 0;
  let weaponTier = 0;
  let accessoryTier = 0;
  let homeLevel = 0;
  let attackCooldown = 0;
  const homeDoor = { x: -20, z: 112.1 };
  const originalBackground = scene.background.clone();
  const originalFogColor = scene.fog.color.clone();
  const originalFogNear = scene.fog.near;
  const originalFogFar = scene.fog.far;
  const miningPatches = [];
  let visualBaseScale = new THREE.Vector3(1, 1, 1);
  let stepClock = 0;
  let chestAppearedAt = 0;
  let activeLake = null;
  let diving = false;
  let swimBlend = 0;
  let diveBlend = 0;
  let diveUntil = 0;
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const DIG_CELL_SIZE = 10;
  const MAX_DIG_SITES = 256;
  const BASE_CARRY_CAPACITY = 8;
  const BACKPACK_BONUS_CAPACITY = 12;
  const BACKPACK_PRICE = 16;
  const tools = [
    { id: 'wooden-spade', name: 'Pala de madera', tier: 1, price: 4 },
    { id: 'copper-pickaxe', name: 'Pico de cobre', tier: 2, price: 12 },
    { id: 'iron-pickaxe', name: 'Pico de hierro', tier: 3, price: 28 }
  ];
  const foods = [
    { id: 'apple', name: 'Manzana silvestre', icon: 'M', price: 3, hunger: 22, health: 0 },
    { id: 'bread', name: 'Pan de miel', icon: 'P', price: 5, hunger: 34, health: 4 },
    { id: 'pudding', name: 'Pudín de vainilla', icon: 'D', price: 8, hunger: 48, health: 12 }
  ];
  const MAX_WATER_BOTTLES = 4;
  const quests = [
    { id: 'first-soil', title: 'Manos a la tierra', item: 'dirt', itemLabel: 'tierra', goal: 3, reward: 8 },
    { id: 'path-repair', title: 'Prepara el sendero', item: 'dirt', itemLabel: 'tierra', goal: 5, reward: 12 },
    { id: 'stone-road', title: 'Piedras del camino', item: 'stone', itemLabel: 'piedras', goal: 4, reward: 16 },
    { id: 'cave-light', title: 'Brillo de la cueva', item: 'crystal', itemLabel: 'cristales', goal: 2, reward: 24 }
  ];
  let coins = 0;
  let toolTier = 0;
  let backpackOwned = false;
  const inventory = { dirt: 0, stone: 0, crystal: 0, copperOre: 0, ironOre: 0, coal: 0, wood: 0, apple: 0, bread: 0, pudding: 0, water: 0 };
  let questStage = 0;
  let questAccepted = false;
  let storyHeard = false;
  const followersJoined = [false, false, false];
  const FOLLOWER_NAMES = ['Mira', 'Rilo', 'Savia'];
  let discoveredSettlements = ['aldea', 'fuenteclara', 'mirador'];
  let currentActionPrompt = '';
  let socialConversationOpen = false;
  let activeVillagerConversation = null;
  let activeWaterSource = null;
  let inputPaused = false;
  let nextPromptAt = 0;
  let nextLampSelectionAt = 0;
  let activeLampLights = new Set();
  let currentSpeed = 0;

  const materialCache = new Map();
  const mat = (color, roughness = 0.9) => {
    const key = `${Number(color).toString(16)}:${roughness}`;
    if (!materialCache.has(key)) materialCache.set(key, new THREE.MeshStandardMaterial({ color, roughness, flatShading: true }));
    return materialCache.get(key);
  };
  const mountainBoulderMaterials = [0x6b777b, 0x929894, 0x7b8581, 0x66747b].map(color => mat(color));
  const watercolorTexture = makeWatercolorTexture();
  const pastureTexture = makePastureTexture();
  const foliageTexture = makeFoliageTexture();
  foliageTexture.anisotropy = MAX_ANISO;
  const cobbleTexture = makeCobbleTexture();
  const rockTexture = makeRockTexture();
  const lakeTexture = makeLakeWaterTexture();
  const houseWallMaterials = new Map();
  const houseRoofMaterials = new Map();
  const treeFoliageMaterials = new Map();
  const houseWindowMaterial = new THREE.MeshStandardMaterial({ color: 0xffd294, emissive: 0xffbd6d, emissiveIntensity: 1.1, roughness: 0.35 });
  const grassMat = new THREE.MeshStandardMaterial({ color: 0xffffff, map: pastureTexture, roughness: 1, flatShading: true });
  const grassDark = mat(0x304a4e);
  const waterMat = new THREE.MeshStandardMaterial({ color: 0xc1e1dc, map: lakeTexture, emissive: 0x1b6976, emissiveIntensity: 0.18, roughness: 0.32, metalness: 0.02, transparent: true, opacity: 0.86, depthWrite: false });
  const flowerMats = [mat(0xc4a3b3), mat(0xe3c68b), mat(0x9fb3d0), mat(0xe2c9b4)];

  function makeWatercolorTexture() {
    const c = document.createElement('canvas'); c.width = 192; c.height = 192;
    const ctx = c.getContext('2d'); ctx.fillStyle = '#c9c8b9'; ctx.fillRect(0, 0, 192, 192);
    const washes = ['#83958a', '#78888b', '#d0b983', '#879794', '#9a8d91'];
    for (let i = 0; i < 76; i += 1) {
      ctx.globalAlpha = 0.055 + (i % 5) * 0.012; ctx.fillStyle = washes[i % washes.length];
      ctx.beginPath(); ctx.ellipse((i * 71) % 192, (i * 109) % 192, 12 + (i % 8) * 5, 7 + (i % 6) * 4, i * 0.23, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 0.12; ctx.strokeStyle = '#52685f'; ctx.lineWidth = 1;
    for (let i = 0; i < 145; i += 1) { const x = (i * 83) % 192; const y = (i * 47) % 192; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 3 + (i % 5), y - 2 + (i % 3)); ctx.stroke(); }
    ctx.globalAlpha = 0.11; ctx.fillStyle = '#f2dbad';
    for (let i = 0; i < 85; i += 1) { ctx.beginPath(); ctx.arc((i * 59) % 192, (i * 97) % 192, 1 + i % 2, 0, Math.PI * 2); ctx.fill(); }
    ctx.globalAlpha = 1;
    const texture = new THREE.CanvasTexture(c); texture.colorSpace = THREE.SRGBColorSpace;
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping; texture.repeat.set(4.5, 4.5); texture.anisotropy = MAX_ANISO; return texture;
  }

  function makeFoliageTexture() {
    const c = document.createElement('canvas'); c.width = c.height = 192;
    const ctx = c.getContext('2d'); ctx.fillStyle = '#e2d9c3'; ctx.fillRect(0, 0, 192, 192);
    const foliageWashes = ['#899f91', '#8297a2', '#d9bf88', '#738a83'];
    for (let i = 0; i < 110; i += 1) {
      ctx.globalAlpha = 0.035 + (i % 4) * 0.014;
      ctx.fillStyle = foliageWashes[i % foliageWashes.length];
      ctx.beginPath(); ctx.ellipse((i * 73) % 192, (i * 43) % 192, 4 + i % 10, 3 + i % 8, i * 0.73, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
    const texture = new THREE.CanvasTexture(c); texture.colorSpace = THREE.SRGBColorSpace; texture.wrapS = texture.wrapT = THREE.RepeatWrapping; return texture;
  }

  function makeCobbleTexture() {
    const c = document.createElement('canvas'); c.width = c.height = 256;
    const ctx = c.getContext('2d'); ctx.fillStyle = '#92918f'; ctx.fillRect(0, 0, 256, 256);
    const stones = ['#aaa198', '#969d9c', '#b0afa6', '#a09aa3', '#b19d8c', '#91a0a0'];
    for (let row = 0; row < 9; row += 1) {
      for (let col = 0; col < 8; col += 1) {
        const x = col * 34 + (row % 2) * 17 + 2;
        const y = row * 28 + 2;
        const w = 29 + ((row + col) % 3) * 2;
        const h = 21 + ((row * 3 + col) % 3) * 2;
        ctx.globalAlpha = 0.78 + ((row + col) % 3) * 0.045;
        ctx.fillStyle = stones[(row * 7 + col * 3) % stones.length];
        ctx.beginPath(); ctx.roundRect(x, y, w, h, 5 + (col % 3)); ctx.fill();
        ctx.globalAlpha = 0.13; ctx.fillStyle = '#eee2ce';
        ctx.beginPath(); ctx.ellipse(x + w * 0.38, y + h * 0.38, w * 0.24, h * 0.2, -0.28, 0, Math.PI * 2); ctx.fill();
        ctx.globalAlpha = 0.11; ctx.strokeStyle = '#f0e4d1'; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(x + 5, y + 4); ctx.lineTo(x + w - 9, y + 4); ctx.stroke();
        ctx.globalAlpha = 0.08; ctx.strokeStyle = '#5e6a70';
        ctx.beginPath(); ctx.moveTo(x + 3, y + h - 3); ctx.lineTo(x + w - 5, y + h - 3); ctx.stroke();
      }
    }
    for (let i = 0; i < 520; i += 1) {
      const x = (i * 67) % 256; const y = (i * 101) % 256;
      ctx.globalAlpha = 0.05 + (i % 3) * 0.03; ctx.fillStyle = i % 2 ? '#f2e7d2' : '#4e5a60';
      ctx.beginPath(); ctx.arc(x, y, 0.7 + (i % 3) * 0.4, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
    const texture = new THREE.CanvasTexture(c); texture.colorSpace = THREE.SRGBColorSpace;
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping; texture.repeat.set(1.6, 1.6); return texture;
  }

  function makePastureTexture() {
    const size = 1024;
    const c = document.createElement('canvas'); c.width = c.height = size;
    const ctx = c.getContext('2d'); ctx.fillStyle = '#89977b'; ctx.fillRect(0, 0, size, size);
    const hash = n => { const v = Math.sin(n) * 43758.5453; return v - Math.floor(v); };
    const wrappedPaint = (paint, x, y, rx, ry) => {
      const shiftsX = [0]; const shiftsY = [0];
      if (x - rx < 0) shiftsX.push(size);
      if (x + rx > size) shiftsX.push(-size);
      if (y - ry < 0) shiftsY.push(size);
      if (y + ry > size) shiftsY.push(-size);
      shiftsX.forEach(ox => shiftsY.forEach(oy => paint(x + ox, y + oy)));
    };
    const washes = ['#9cac87', '#a5b08d', '#899c85', '#b8b68e', '#8fa28b', '#c2bc98'];
    for (let i = 0; i < 470; i += 1) {
      const x = hash(i * 17.71 + 1) * size; const y = hash(i * 31.37 + 2) * size;
      const rx = 24 + hash(i * 7.13 + 5) * 56; const ry = 16 + hash(i * 11.7 + 3) * 38;
      ctx.globalAlpha = 0.055 + hash(i * 2.89) * 0.075; ctx.fillStyle = washes[i % washes.length];
      wrappedPaint((px, py) => { ctx.beginPath(); ctx.ellipse(px, py, rx, ry, hash(i * 3.2) * Math.PI, 0, Math.PI * 2); ctx.fill(); }, x, y, rx, ry);
    }
    const bladeColors = ['#b8bd8c', '#9eae84', '#829c7b', '#c4c08f', '#718b73'];
    for (let i = 0; i < 5200; i += 1) {
      const x = hash(i * 13.17 + 7) * size; const y = hash(i * 19.91 + 4) * size;
      const height = 3 + hash(i * 5.31) * 10; const spread = 1 + hash(i * 7.77) * 2;
      ctx.globalAlpha = 0.16 + hash(i * 9.13) * 0.19; ctx.strokeStyle = bladeColors[i % bladeColors.length]; ctx.lineWidth = 0.65 + hash(i * 4.1) * 0.65;
      wrappedPaint((px, py) => {
        ctx.beginPath(); ctx.moveTo(px - spread, py); ctx.quadraticCurveTo(px, py - height * 0.65, px + spread * 0.2, py - height); ctx.stroke();
      }, x, y, spread + 1, height + 1);
    }
    const cloverColors = ['#7fae8a', '#a9b57f', '#8aa87e', '#c0b98a'];
    for (let i = 0; i < 260; i += 1) {
      const x = hash(i * 29.3 + 21) * size; const y = hash(i * 37.7 + 22) * size;
      const rx = 4 + hash(i * 3.9) * 10; const ry = rx * (0.55 + hash(i * 5.1) * 0.4);
      ctx.globalAlpha = 0.10 + hash(i * 4.7) * 0.12; ctx.fillStyle = cloverColors[i % cloverColors.length];
      wrappedPaint((px, py) => { ctx.beginPath(); ctx.ellipse(px, py, rx, ry, hash(i * 6.3) * Math.PI, 0, Math.PI * 2); ctx.fill(); }, x, y, rx, ry);
    }
    ctx.globalAlpha = 0.10; ctx.fillStyle = '#7a6a4f';
    for (let i = 0; i < 90; i += 1) {
      const x = hash(i * 43.1 + 31) * size; const y = hash(i * 47.9 + 32) * size;
      wrappedPaint((px, py) => { ctx.beginPath(); ctx.ellipse(px, py, 2 + hash(i * 2.2) * 4, 1.2 + hash(i * 3.3) * 2, hash(i * 4.4) * Math.PI, 0, Math.PI * 2); ctx.fill(); }, x, y, 7, 5);
    }
    ctx.globalAlpha = 0.25; ctx.fillStyle = '#f1d69b';
    for (let i = 0; i < 150; i += 1) {
      const x = hash(i * 23.1 + 9) * size; const y = hash(i * 41.3 + 6) * size;
      wrappedPaint((px, py) => { ctx.beginPath(); ctx.arc(px, py, 1 + (i % 2) * 0.4, 0, Math.PI * 2); ctx.fill(); }, x, y, 2, 2);
    }
    ctx.globalAlpha = 1;
    const texture = new THREE.CanvasTexture(c); texture.colorSpace = THREE.SRGBColorSpace;
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping; texture.repeat.set(1, 1); texture.anisotropy = MAX_ANISO; return texture;
  }

  function makeRockTexture() {
    const c = document.createElement('canvas'); c.width = c.height = 256;
    const ctx = c.getContext('2d'); ctx.fillStyle = '#586777'; ctx.fillRect(0, 0, 256, 256);
    const facets = ['#71818a', '#475867', '#82908f', '#666d7b', '#a0a08f'];
    for (let i = 0; i < 90; i += 1) {
      const x = (i * 73) % 256; const y = (i * 139) % 256;
      ctx.globalAlpha = 0.12 + (i % 4) * 0.035; ctx.fillStyle = facets[i % facets.length];
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 12 + (i % 11), y - 4 + (i % 7)); ctx.lineTo(x + 7 + (i % 8), y + 9 + (i % 9)); ctx.closePath(); ctx.fill();
    }
    ctx.globalAlpha = 0.16; ctx.strokeStyle = '#33414d'; ctx.lineWidth = 1;
    for (let i = 0; i < 42; i += 1) {
      const x = (i * 83) % 256; const y = (i * 59) % 256;
      ctx.beginPath(); ctx.moveTo(x, y);
      ctx.lineTo(x + 14 + (i % 7) * 3, y + 4 - (i % 5));
      ctx.lineTo(x + 24 + (i % 9) * 2, y + 12 + (i % 4) * 3);
      ctx.stroke();
    }
    ctx.globalAlpha = 0.10; ctx.fillStyle = '#e8e4cf';
    for (let i = 0; i < 160; i += 1) { ctx.beginPath(); ctx.arc((i * 71) % 256, (i * 43) % 256, 0.8 + (i % 3) * 0.5, 0, Math.PI * 2); ctx.fill(); }
    ctx.globalAlpha = 1;
    const texture = new THREE.CanvasTexture(c); texture.colorSpace = THREE.SRGBColorSpace;
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping; return texture;
  }

  function makeLakeWaterTexture() {
    const c = document.createElement('canvas'); c.width = c.height = 256;
    const ctx = c.getContext('2d'); ctx.fillStyle = '#568f9a'; ctx.fillRect(0, 0, 256, 256);
    const washes = ['#79b8af', '#a8d1b2', '#3d7688', '#8ac8c0'];
    for (let i = 0; i < 64; i += 1) {
      ctx.globalAlpha = 0.08 + (i % 4) * 0.025; ctx.fillStyle = washes[i % washes.length];
      ctx.beginPath(); ctx.ellipse((i * 71) % 256, (i * 113) % 256, 10 + (i % 9) * 4, 4 + (i % 5) * 3, i * 0.29, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 0.18; ctx.strokeStyle = '#d5e6c0'; ctx.lineWidth = 1.1;
    for (let i = 0; i < 48; i += 1) {
      const x = (i * 67) % 256; const y = (i * 97) % 256;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + 8, y - 2, x + 15, y); ctx.stroke();
    }
    ctx.globalAlpha = 0.22; ctx.fillStyle = '#eef6da';
    for (let i = 0; i < 130; i += 1) {
      const x = (i * 79) % 256; const y = (i * 113) % 256;
      ctx.beginPath(); ctx.ellipse(x, y, 1.6 + (i % 3) * 0.9, 0.6 + (i % 2) * 0.4, (i % 5) * 0.4, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
    const texture = new THREE.CanvasTexture(c); texture.colorSpace = THREE.SRGBColorSpace;
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping; texture.repeat.set(1, 1); texture.anisotropy = MAX_ANISO; return texture;
  }

  function makeGrassGeometry() {
    const geometry = new THREE.BufferGeometry();
    const vertices = new Float32Array([
      -0.09, 0, 0, 0.01, 0, 0, -0.13, 0.39, 0,
      -0.025, 0, 0.025, 0.075, 0, 0.025, 0.13, 0.48, 0.025,
      0.01, 0, -0.08, 0.01, 0, 0.07, 0.025, 0.42, 0.13
    ]);
    geometry.setAttribute('position', new THREE.BufferAttribute(vertices, 3)); geometry.setIndex([0, 1, 2, 3, 4, 5, 6, 7, 8]); geometry.computeVertexNormals(); return geometry;
  }

  const grassShader = new THREE.ShaderMaterial({
    uniforms: { time: { value: 0 }, daylight: { value: 0.5 }, playerPosition: { value: new THREE.Vector3() }, playerMovement: { value: new THREE.Vector2() } },
    vertexShader: `uniform float time; uniform vec3 playerPosition; uniform vec2 playerMovement; varying float vShade; void main() { vec4 world = instanceMatrix * vec4(position, 1.0); vec3 worldPos = (modelMatrix * world).xyz; float d = distance(worldPos.xz, playerPosition.xz); float gust = 0.75 + 0.45 * sin(time * 0.45 + worldPos.x * 0.05 - worldPos.z * 0.03); float breeze = (sin(time * 1.7 + worldPos.x * 0.42 + worldPos.z * 0.31) * 0.7 + sin(time * 2.9 + worldPos.z * 0.6) * 0.3) * 0.075 * gust; float response = max(0.0, 1.0 - d / 2.5); float push = response * 0.55; world.x += (breeze + push * playerMovement.x) * position.y; world.z += (breeze * 0.45 + push * playerMovement.y) * position.y; vShade = 0.88 + 0.12 * sin(worldPos.x * 0.7 + worldPos.z * 0.35); gl_Position = projectionMatrix * modelViewMatrix * world; }`,
    fragmentShader: `uniform float daylight; varying float vShade; void main() { vec3 night = vec3(0.065, 0.105, 0.105); vec3 day = vec3(0.42, 0.55, 0.29); vec3 base = mix(night, day, 0.12 + 0.88 * daylight); gl_FragColor = vec4(base * vShade, 1.0); }`, side: THREE.DoubleSide
  });

  function addMesh(geometry, material, parent = world, shadow = true) {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.castShadow = shadow;
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  }

  function addCircleCollider(x, z, radius, active = true, collisionRole = 'solid', height = 3.8, groundY = 0) {
    const collider = { kind: 'circle', x, z, radius, active, collisionRole, height, groundY };
    colliders.push(collider);
    return collider;
  }

  function addHouseCollider(x, z, halfX, halfZ, rotation, height = 4.5, groundY = 0) {
    const collider = { kind: 'box', x, z, halfX, halfZ, rotation, active: true, height, groundY };
    colliders.push(collider);
    return collider;
  }

  function addMapFeature(feature) {
    const entry = {
      id: feature.id || `${feature.kind}-${mapFeatures.length + 1}`,
      kind: feature.kind,
      subtype: feature.subtype || '',
      x: feature.x,
      z: feature.z,
      rotation: feature.rotation || 0,
      halfX: feature.halfX || 0.3,
      halfZ: feature.halfZ || 0.3,
      color: feature.color || '#75827a',
      label: feature.label || '',
      fixed: Boolean(feature.fixed),
      placeId: feature.placeId || '',
      ...(feature.remaining === undefined ? {} : { remaining: feature.remaining })
    };
    mapFeatures.push(entry);
    return entry;
  }

  function getMountainHeightAt(x, z) {
    return sampleMountainSurface(x, z).height;
  }

  function isPositionBlocked(x, z, altitude = getMountainHeightAt(x, z)) {
    for (const obstacle of colliders) {
      if (obstacle.active === false) continue;
      const obstacleBottom = obstacle.groundY ?? 0;
      const obstacleTop = obstacleBottom + (obstacle.height ?? 3.8);
      if (altitude > obstacleTop + 0.12 || altitude + 2.1 < obstacleBottom - 0.12) continue;
      if (obstacle.kind === 'circle') {
        if (obstacle.collisionRole === 'villager' && jumpHeight > 0.7) continue;
        const reach = obstacle.radius + PLAYER_RADIUS;
        if ((x - obstacle.x) ** 2 + (z - obstacle.z) ** 2 < reach * reach) return true;
        continue;
      }
      const dx = x - obstacle.x;
      const dz = z - obstacle.z;
      const cos = Math.cos(obstacle.rotation);
      const sin = Math.sin(obstacle.rotation);
      const localX = dx * cos - dz * sin;
      const localZ = dx * sin + dz * cos;
      const nearestX = Math.max(-obstacle.halfX, Math.min(obstacle.halfX, localX));
      const nearestZ = Math.max(-obstacle.halfZ, Math.min(obstacle.halfZ, localZ));
      if ((localX - nearestX) ** 2 + (localZ - nearestZ) ** 2 < PLAYER_RADIUS ** 2) return true;
    }
    return false;
  }

  function isCameraPointBlocked(x, z, y) {
    const clearance = 0.52;
    for (const obstacle of colliders) {
      const obstacleBottom = obstacle.groundY ?? 0;
      if (obstacle.active === false || y < obstacleBottom - clearance || y > obstacleBottom + (obstacle.height ?? 3.8) + clearance) continue;
      if (obstacle.kind === 'circle') {
        const reach = obstacle.radius + clearance;
        if ((x - obstacle.x) ** 2 + (z - obstacle.z) ** 2 < reach * reach) return true;
        continue;
      }
      const dx = x - obstacle.x;
      const dz = z - obstacle.z;
      const cos = Math.cos(obstacle.rotation);
      const sin = Math.sin(obstacle.rotation);
      const localX = dx * cos - dz * sin;
      const localZ = dx * sin + dz * cos;
      const nearestX = Math.max(-obstacle.halfX, Math.min(obstacle.halfX, localX));
      const nearestZ = Math.max(-obstacle.halfZ, Math.min(obstacle.halfZ, localZ));
      if ((localX - nearestX) ** 2 + (localZ - nearestZ) ** 2 < clearance ** 2) return true;
    }
    return false;
  }

  function resolveCameraBoom(target, desired) {
    const offset = desired.clone().sub(target);
    const length = offset.length();
    if (length < 1e-6) return desired;
    const direction = offset.multiplyScalar(1 / length);
    const pathIsClear = candidate => {
      const ray = candidate.clone().sub(target);
      const rayLength = ray.length();
      if (rayLength < 1e-6) return false;
      ray.multiplyScalar(1 / rayLength);
      for (let distance = 0.3; distance < rayLength; distance += 0.28) {
        const point = target.clone().addScaledVector(ray, distance);
        if (isCameraPointBlocked(point.x, point.z, point.y)) return false;
      }
      return !isCameraPointBlocked(candidate.x, candidate.z, candidate.y);
    };
    // Mantén siempre el mismo azimut: primero gana altura y luego se acerca sin hacer arcos laterales.
    for (const lift of [0, 3, 6, 9, 12]) {
      for (const scale of [1, 0.9, 0.8, 0.7, 0.6, 0.5, 0.4, 0.3]) {
        const candidate = target.clone().addScaledVector(direction, length * scale);
        candidate.y += lift;
        if (pathIsClear(candidate)) return candidate;
      }
    }
    return target.clone().addScaledVector(direction, Math.max(0.18, length * 0.22));
  }

  function movePlayerBy(dx, dz) {
    if (homeMode) {
      const x = THREE.MathUtils.clamp(player.position.x + dx, homeDoor.x - 3.35, homeDoor.x + 3.35);
      const z = THREE.MathUtils.clamp(player.position.z + dz, 106.85, 112.55);
      player.position.set(x, 0, z);
      return;
    }
    if (mineMode) { moveMinePlayerBy(dx, dz); return; }
    const distance = Math.hypot(dx, dz);
    if (distance < 1e-8) return;
    const steps = Math.max(1, Math.ceil(distance / 0.14));
    const stepX = dx / steps;
    const stepZ = dz / steps;
    let x = player.position.x;
    let z = player.position.z;
    let y = getMountainHeightAt(x, z);
    const canStepTo = (nextX, nextZ) => {
      const nextY = getMountainHeightAt(nextX, nextZ);
      if (Math.abs(nextY - y) > 0.32 || isPositionBlocked(nextX, nextZ, nextY)) return null;
      return nextY;
    };
    for (let i = 0; i < steps; i += 1) {
      const nextX = x + stepX;
      const nextZ = z + stepZ;
      const diagonalY = canStepTo(nextX, nextZ);
      if (diagonalY !== null) {
        x = nextX;
        z = nextZ;
        y = diagonalY;
        continue;
      }
      const slideXHeight = canStepTo(nextX, z);
      const slideZHeight = canStepTo(x, nextZ);
      const canSlideX = slideXHeight !== null;
      const canSlideZ = slideZHeight !== null;
      if (canSlideX && canSlideZ) {
        if (Math.abs(stepX) >= Math.abs(stepZ)) { x = nextX; y = slideXHeight; }
        else { z = nextZ; y = slideZHeight; }
      } else if (canSlideX) { x = nextX; y = slideXHeight; }
      else if (canSlideZ) { z = nextZ; y = slideZHeight; }
    }
    player.position.set(x, getMountainHeightAt(x, z), z);
  }

  function makeCobbleMaterial(width, depth) {
    const map = cobbleTexture.clone();
    map.repeat.set(width / 4.4, depth / 4.4);
    map.anisotropy = MAX_ANISO;
    map.needsUpdate = true;
    return new THREE.MeshStandardMaterial({ color: 0xffffff, map, roughness: 1, flatShading: true });
  }

  function isNearLake(x, z) {
    return lakeZones.some(lake => {
      const dx = (x - lake.x) / (lake.rx + 1.8);
      const dz = (z - lake.z) / (lake.rz + 1.8);
      return dx * dx + dz * dz < 1;
    });
  }

  function isOnRoad(x, z) {
    return roadSegments.some(road => Math.abs(x - road.x) <= road.width * 0.5 && Math.abs(z - road.z) <= road.depth * 0.5);
  }

  function isCaveOutsideTown(x, z) {
    if (Math.abs(x) < 120 && z > -80 && z < 114) return false;
    if (outlyingSettlements.some(place => Math.hypot(x - place.x, z - place.z) < 36)) return false;
    if (roadSegments.some(road => Math.abs(x - road.x) < road.width * 0.5 + 6 && Math.abs(z - road.z) < road.depth * 0.5 + 6)) return false;
    return !isNearLake(x, z);
  }

  function populateGrass({ tile, grass }) {
    const dummy = new THREE.Object3D();
    const tileX = Math.round(tile.position.x / 24);
    const tileZ = Math.round(tile.position.z / 24);
    const hash = n => { const v = Math.sin(n) * 43758.5453; return v - Math.floor(v); };
    for (let i = 0; i < grass.count; i += 1) {
      const seed = (tileX + 17) * 127.1 + (tileZ + 31) * 311.7 + i * 74.7;
      const localX = (hash(seed + 2) - 0.5) * 23.4;
      const localZ = (hash(seed + 8) - 0.5) * 23.4;
      const x = tile.position.x + localX;
      const z = tile.position.z + localZ;
      const inPlaza = Math.hypot(x, z + 1) < 16.1;
      const onPath = inPlaza || isOnRoad(x, z) || isNearLake(x, z);
      const onMinePatch = [...miningSites.values()].some(site => Math.hypot(x - site.x, z - site.z) < 1.35);
      const angle = i * 2.39996 + hash(seed + 13) * 0.7;
      const size = onPath || onMinePatch ? 0 : 0.38 + hash(seed + 15) * 0.38;
      dummy.position.set(localX, 0, localZ);
      dummy.rotation.y = angle;
      dummy.scale.set(size, size, size);
      dummy.updateMatrix();
      grass.setMatrixAt(i, dummy.matrix);
    }
    grass.instanceMatrix.needsUpdate = true;
    grass.computeBoundingSphere();
  }

  function makeGroundTileGeometry(tileX, tileZ) {
    const segments = 48;
    const geometry = new THREE.PlaneGeometry(24, 24, segments, segments);
    const uv = geometry.getAttribute('uv');
    const position = geometry.getAttribute('position');
    const repeatsPerTile = 24 / 168;
    for (let i = 0; i < uv.count; i += 1) {
      const u = uv.getX(i); const v = uv.getY(i);
      uv.setXY(i, (tileX + 72 + u * 24) / 168, (tileZ + 96 - v * 24) / 168);
    }
    const holes = [...miningSites.values()].filter(site => site.phase !== 'soil'
      && Math.abs(site.x - tileX) < 13 && Math.abs(site.z - tileZ) < 13);
    if (holes.length && geometry.index) {
      const indices = [];
      const stride = segments + 1;
      for (let row = 0; row < segments; row += 1) {
        for (let column = 0; column < segments; column += 1) {
          const a = row * stride + column; const b = (row + 1) * stride + column;
          const c = (row + 1) * stride + column + 1; const d = row * stride + column + 1;
          const localX = (position.getX(a) + position.getX(b) + position.getX(c) + position.getX(d)) * 0.25;
          const localY = (position.getY(a) + position.getY(b) + position.getY(c) + position.getY(d)) * 0.25;
          const worldX = tileX + localX; const worldZ = tileZ - localY;
          if (holes.some(site => (site.x - worldX) ** 2 + (site.z - worldZ) ** 2 < 1.18 ** 2)) continue;
          indices.push(a, b, d, b, c, d);
        }
      }
      geometry.setIndex(indices);
    }
    uv.needsUpdate = true;
    geometry.userData.repeatsPerTile = repeatsPerTile;
    return geometry;
  }

  function refreshGroundTile(entry) {
    if (!entry?.tile) return;
    entry.tile.geometry.dispose();
    entry.tile.geometry = makeGroundTileGeometry(entry.tile.position.x, entry.tile.position.z);
    populateGrass(entry);
  }

  function refreshGroundTileAt(x, z) {
    const entry = movingTiles.find(({ tile }) => Math.abs(tile.position.x - x) <= 12.1 && Math.abs(tile.position.z - z) <= 12.1);
    if (entry) refreshGroundTile(entry);
  }

  function refreshAllGroundTiles() {
    movingTiles.forEach(refreshGroundTile);
  }

  function makeGround() {
    const grassGeometry = makeGrassGeometry();
    const distantGround = addMesh(new THREE.PlaneGeometry(4000, 4000), mat(0x77836b), world, false);
    distantGround.rotation.x = -Math.PI / 2;
    distantGround.position.y = -0.18;
    for (let gx = -3; gx <= 3; gx += 1) {
      for (let gz = -3; gz <= 3; gz += 1) {
        const tile = addMesh(makeGroundTileGeometry(gx * 24, gz * 24), grassMat, world, false);
        tile.rotation.x = -Math.PI / 2;
        tile.position.set(gx * 24, -0.08, gz * 24);
        const grassCount = 430;
        const grass = new THREE.InstancedMesh(grassGeometry, grassShader, grassCount);
        // Contrarresta la rotación del plano para mantener las hojas verticales.
        grass.rotation.x = Math.PI / 2;
        grass.position.z = 0.10;
        grass.castShadow = false; grass.receiveShadow = false; grass.frustumCulled = true; tile.add(grass);
        const groundTile = { tile, grass };
        movingTiles.push(groundTile);
        populateGrass(groundTile);
      }
    }
  }

  const glowMaps = new Map();

  function makeGlowSprite(color, size = 2) {
    if (!glowMaps.has(color)) {
      const c = document.createElement('canvas'); c.width = c.height = 128;
      const ctx = c.getContext('2d');
      const gradient = ctx.createRadialGradient(64, 64, 2, 64, 64, 62);
      gradient.addColorStop(0, color); gradient.addColorStop(0.22, `${color}a8`); gradient.addColorStop(1, `${color}00`);
      ctx.fillStyle = gradient; ctx.fillRect(0, 0, 128, 128);
      const texture = new THREE.CanvasTexture(c); texture.colorSpace = THREE.SRGBColorSpace;
      glowMaps.set(color, texture);
    }
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowMaps.get(color), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    sprite.scale.set(size, size, 1); sprite.renderOrder = 3;
    return sprite;
  }

  function makeVillageFloor() {
    const plazaRadius = 15.4;
    const plaza = addMesh(new THREE.CircleGeometry(plazaRadius, 64), makeCobbleMaterial(plazaRadius * 2, plazaRadius * 2), world, false);
    plaza.rotation.x = -Math.PI / 2; plaza.position.set(0, -0.032, -1);
    const rim = addMesh(new THREE.TorusGeometry(15.22, 0.11, 5, 64), mat(0x5b6470), world, false);
    rim.rotation.x = Math.PI / 2; rim.position.set(0, 0.005, -1);
    const innerRim = addMesh(new THREE.TorusGeometry(11.65, 0.055, 5, 56), mat(0xb99a6d), world, false);
    innerRim.rotation.x = Math.PI / 2; innerRim.position.set(0, 0.008, -1);
    const rectangles = roadSegments.map(road => ({
      minX: road.x - road.width * 0.5,
      maxX: road.x + road.width * 0.5,
      minZ: road.z - road.depth * 0.5,
      maxZ: road.z + road.depth * 0.5
    }));
    const xEdges = [...new Set(rectangles.flatMap(rect => [rect.minX, rect.maxX]))].sort((a, b) => a - b);
    const positions = [];
    const uvs = [];
    const indices = [];
    for (let edge = 0; edge < xEdges.length - 1; edge += 1) {
      const x0 = xEdges[edge]; const x1 = xEdges[edge + 1];
      const midX = (x0 + x1) * 0.5;
      const intervals = rectangles
        .filter(rect => midX > rect.minX - 1e-6 && midX < rect.maxX + 1e-6)
        .map(rect => [rect.minZ, rect.maxZ])
        .sort((a, b) => a[0] - b[0]);
      const merged = [];
      intervals.forEach(([minZ, maxZ]) => {
        const last = merged[merged.length - 1];
        if (last && minZ <= last[1] + 1e-6) last[1] = Math.max(last[1], maxZ);
        else merged.push([minZ, maxZ]);
      });
      merged.forEach(([z0, z1]) => {
        const base = positions.length / 3;
        [[x0, z0], [x0, z1], [x1, z1], [x1, z0]].forEach(([x, z]) => {
          positions.push(x, -0.015, z);
          uvs.push(x / 4.4, -z / 4.4);
        });
        indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
      });
    }
    const roadGeometry = new THREE.BufferGeometry();
    roadGeometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    roadGeometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    roadGeometry.setIndex(indices);
    roadGeometry.computeVertexNormals();
    const roadTexture = cobbleTexture.clone();
    roadTexture.repeat.set(1, 1);
    roadTexture.anisotropy = MAX_ANISO;
    roadTexture.needsUpdate = true;
    addMesh(roadGeometry, new THREE.MeshStandardMaterial({ color: 0xffffff, map: roadTexture, roughness: 1, flatShading: true }), world, false);
  }

  function makeFountain(x, z) {
    const fountain = new THREE.Group(); fountain.position.set(x, 0, z); world.add(fountain);
    addCircleCollider(x, z, 2.55, true, 'solid', 2.5);
    waterSources.push({ id: 'plaza-fountain', name: 'Fuente de la Plaza', x, z, interactionRadius: 2.55 });
    addMapFeature({ id: 'water-source-plaza', kind: 'water-source', x, z, halfX: 2.55, halfZ: 2.55, color: '#72b7bd', label: 'Fuente de agua' });
    const stone = mat(0x87969a);
    const base = addMesh(new THREE.CylinderGeometry(2.32, 2.5, 0.35, 32), stone, fountain); base.position.y = 0.19;
    const basin = addMesh(new THREE.CylinderGeometry(2.04, 2.16, 0.42, 32, 1, true), mat(0x70858a), fountain); basin.position.y = 0.49;
    const rim = addMesh(new THREE.TorusGeometry(2.05, 0.16, 8, 36), mat(0xc3af8d), fountain); rim.rotation.x = Math.PI / 2; rim.position.y = 0.71;
    const water = addMesh(new THREE.CircleGeometry(1.91, 36), waterMat, fountain, false); water.rotation.x = -Math.PI / 2; water.position.y = 0.63;
    const pedestal = addMesh(new THREE.CylinderGeometry(0.44, 0.58, 1.18, 10), mat(0x8e9a9a), fountain); pedestal.position.y = 1.08;
    const upperBowl = addMesh(new THREE.CylinderGeometry(0.86, 0.68, 0.28, 14), mat(0x9eaaa3), fountain); upperBowl.position.y = 1.72;
    const upperWater = addMesh(new THREE.CylinderGeometry(0.79, 0.79, 0.07, 20), waterMat, fountain, false); upperWater.position.y = 1.87;
    const droplet = addMesh(new THREE.SphereGeometry(0.23, 10, 8), new THREE.MeshStandardMaterial({ color: 0x94dde0, emissive: 0x247d91, emissiveIntensity: 0.7, roughness: 0.18 }), fountain, false);
    droplet.position.set(0, 2.19, 0);
    fountainDrops.push({ droplet, phase: x * 0.7 + z * 0.2 });
    [0.65, 1.2, 1.66].forEach((radius, index) => {
      const ripple = addMesh(new THREE.TorusGeometry(radius, 0.025, 5, 40), new THREE.MeshBasicMaterial({ color: 0xa2e5dc, transparent: true, opacity: 0.32, depthWrite: false }), fountain, false);
      ripple.rotation.x = Math.PI / 2; ripple.position.y = 0.65 + index * 0.003;
      fountainRipples.push({ ripple, phase: index * 1.9 });
    });
    fountain.userData.droplet = droplet;
  }

  function makeWaterSpring(x, z, name, id) {
    const spring = new THREE.Group(); spring.position.set(x, 0, z); world.add(spring);
    addCircleCollider(x, z, 1.34, true, 'solid', 1.3);
    const base = addMesh(new THREE.CylinderGeometry(1.3, 1.46, 0.3, 20), mat(0x8a9993), spring); base.position.y = 0.15;
    const basin = addMesh(new THREE.CylinderGeometry(1.14, 1.24, 0.3, 20, 1, true), mat(0x697f7c), spring); basin.position.y = 0.34;
    const rim = addMesh(new THREE.TorusGeometry(1.16, 0.12, 7, 28), mat(0xc5b28d), spring, false); rim.rotation.x = Math.PI / 2; rim.position.y = 0.48;
    const water = addMesh(new THREE.CircleGeometry(1.03, 28), waterMat, spring, false); water.rotation.x = -Math.PI / 2; water.position.y = 0.43;
    const stoneColors = [0x718781, 0x9aa99a, 0x8d9c91, 0x7c9089];
    for (let i = 0; i < 4; i += 1) {
      const stone = addMesh(new THREE.DodecahedronGeometry(0.27, 0), mat(stoneColors[i]), spring, false);
      const angle = i * Math.PI / 2 + 0.35;
      stone.position.set(Math.cos(angle) * 1.28, 0.3, Math.sin(angle) * 1.28);
      stone.scale.set(1.25, 0.8, 1.05);
    }
    const marker = makeLabel(name, '#fff2d4'); marker.position.set(0, 1.18, 0); marker.scale.set(2.35, 0.66, 1); spring.add(marker);
    [0.46, 0.83].forEach((radius, index) => {
      const ripple = addMesh(new THREE.TorusGeometry(radius, 0.022, 5, 28), new THREE.MeshBasicMaterial({ color: 0xa2e5dc, transparent: true, opacity: 0.28, depthWrite: false }), spring, false);
      ripple.rotation.x = Math.PI / 2; ripple.position.y = 0.445 + index * 0.004;
      fountainRipples.push({ ripple, phase: index * 1.55 + x * 0.03 });
    });
    waterSources.push({ id, name, x, z, interactionRadius: 1.34 });
    addMapFeature({ id: `water-source-${id}`, kind: 'water-source', x, z, halfX: 1.42, halfZ: 1.42, color: '#72b7bd', label: name, placeId: id });
  }

  function makeLamp(x, z, phase = 0, baseIntensity = 1.02) {
    const lamp = new THREE.Group(); lamp.position.set(x, 0, z); world.add(lamp);
    addCircleCollider(x, z, 0.2, true, 'solid', 2.7);
    addMapFeature({ id: `lamp-${lanterns.length + 1}`, kind: 'lamp', x, z, halfX: 0.2, halfZ: 0.2, color: '#e9bd68' });
    const iron = mat(0x343d52);
    const post = addMesh(new THREE.CylinderGeometry(0.055, 0.09, 2.22, 7), iron, lamp); post.position.y = 1.11;
    const base = addMesh(new THREE.CylinderGeometry(0.22, 0.28, 0.18, 8), mat(0x56606c), lamp); base.position.y = 0.09;
    const arm = addMesh(new THREE.CylinderGeometry(0.045, 0.055, 0.72, 6), iron, lamp); arm.position.set(0.24, 2.12, 0); arm.rotation.z = Math.PI / 2.8;
    const lantern = new THREE.Group(); lantern.position.set(0.44, 2.43, 0); lamp.add(lantern);
    const glassMat = new THREE.MeshStandardMaterial({ color: 0xffd68b, emissive: 0xffb35e, emissiveIntensity: 1.15, roughness: 0.3, transparent: true, opacity: 0.92 });
    const glass = addMesh(new THREE.BoxGeometry(0.34, 0.44, 0.34), glassMat, lantern, false); glass.position.y = 0.05;
    const cap = addMesh(new THREE.ConeGeometry(0.31, 0.25, 4), iron, lantern); cap.position.y = 0.39; cap.rotation.y = Math.PI / 4;
    const crown = addMesh(new THREE.SphereGeometry(0.08, 7, 5), mat(0xd0a966), lantern, false); crown.position.y = -0.2;
    const glow = makeGlowSprite('#ffd28a', 2.6); glow.position.set(0.44, 2.48, 0); lamp.add(glow);
    const light = new THREE.PointLight(0xffc47d, baseIntensity, 7.8, 2); light.position.set(0.44, 2.4, 0); lamp.add(light);
    lanterns.push({ light, glow, phase, baseIntensity });
  }

  function makeHouse(x, z, wallColor, roofColor, rotation = 0, scale = 1, profile = {}) {
    const width = profile.width || 3.72;
    const depth = profile.depth || 2.96;
    const wallHeight = profile.wallHeight || 2.18;
    const upperHeight = profile.upperLevel ? 0.98 : 0;
    const totalWallHeight = wallHeight + upperHeight;
    const roofHeight = profile.roofHeight || 1.62;
    const baseY = 0.24;
    const roofBaseY = baseY + totalWallHeight;
    const house = new THREE.Group(); house.position.set(x, 0, z); house.rotation.y = rotation; house.scale.setScalar(scale); world.add(house);
    const frontOffset = 0.24;
    const colliderX = x + Math.sin(rotation) * frontOffset;
    const colliderZ = z + Math.cos(rotation) * frontOffset;
    addHouseCollider(colliderX, colliderZ, (width * 0.5 + 0.18) * scale, (depth * 0.5 + 0.52) * scale, rotation, (roofBaseY + roofHeight + 0.18) * scale);
    addMapFeature({
      id: profile.id || `house-${Math.round(x)}-${Math.round(z)}`,
      kind: profile.ownHome ? 'home' : profile.shop ? 'shop' : 'house',
      subtype: profile.shopType || profile.roofType || 'pyramid',
      x, z, rotation,
      halfX: (width + 0.34) * scale * 0.5,
      halfZ: (depth + 0.34) * scale * 0.5,
      color: `#${Number(wallColor).toString(16).padStart(6, '0')}`,
      label: profile.name || 'Casa',
      placeId: profile.placeId || ''
    });
    const wallKey = Number(wallColor).toString(16);
    if (!houseWallMaterials.has(wallKey)) houseWallMaterials.set(wallKey, new THREE.MeshStandardMaterial({ color: wallColor, map: foliageTexture, roughness: 1, flatShading: true }));
    const roofKey = Number(roofColor).toString(16);
    if (!houseRoofMaterials.has(roofKey)) {
      const roofTexture = watercolorTexture.clone(); roofTexture.repeat.set(1.15, 1.15); roofTexture.anisotropy = MAX_ANISO; roofTexture.needsUpdate = true;
      houseRoofMaterials.set(roofKey, new THREE.MeshStandardMaterial({ color: roofColor, map: roofTexture, roughness: 1, flatShading: true }));
    }
    const wallMat = houseWallMaterials.get(wallKey);
    const roofMat = houseRoofMaterials.get(roofKey);
    const step = addMesh(new THREE.BoxGeometry(width + 0.34, 0.24, depth + 0.34), mat(0x655f62), house); step.position.y = 0.12; addTreeOutline(step);
    const walls = addMesh(new THREE.BoxGeometry(width, wallHeight, depth), wallMat, house); walls.position.y = baseY + wallHeight * 0.5; addTreeOutline(walls);
    if (upperHeight) {
      const upper = addMesh(new THREE.BoxGeometry(width * 0.74, upperHeight, depth * 0.72), wallMat, house); upper.position.y = baseY + wallHeight + upperHeight * 0.5; addTreeOutline(upper);
      const belt = addMesh(new THREE.BoxGeometry(width + 0.08, 0.12, depth + 0.08), mat(0xc2a77e), house, false); belt.position.y = baseY + wallHeight;
    }
    if (profile.roofType === 'gable') {
      const halfRoofDepth = depth * 0.54;
      const roofAngle = Math.atan2(roofHeight, halfRoofDepth);
      const panelLength = Math.hypot(roofHeight, halfRoofDepth);
      [-1, 1].forEach(side => {
        const panel = addMesh(new THREE.BoxGeometry(width + 0.4, 0.17, panelLength), roofMat, house); panel.position.set(0, roofBaseY + roofHeight * 0.5, side * halfRoofDepth * 0.5); panel.rotation.x = side < 0 ? -roofAngle : roofAngle; addTreeOutline(panel);
      });
      const ridge = addMesh(new THREE.BoxGeometry(width + 0.42, 0.18, 0.18), mat(0x57494b), house); ridge.position.set(0, roofBaseY + roofHeight, 0);
    } else {
      const roof = addMesh(new THREE.ConeGeometry(Math.max(width, depth) * 0.73, roofHeight, 4), roofMat, house); roof.position.y = roofBaseY + roofHeight * 0.5; roof.rotation.y = Math.PI / 4; addTreeOutline(roof);
    }
    const timber = mat(0x665044);
    [-width * 0.42, width * 0.42].forEach(wx => {
      const brace = addMesh(new THREE.BoxGeometry(0.13, Math.min(1.5, wallHeight * 0.64), 0.13), timber, house); brace.position.set(wx, baseY + wallHeight * 0.54, depth * 0.5 + 0.05);
    });
    const frontZ = depth * 0.5 + 0.06;
    const porchZ = depth * 0.5 + 0.48;
    const porchFloor = addMesh(new THREE.BoxGeometry(width * 0.64, 0.14, 0.88), mat(0xb49b79), house, false); porchFloor.position.set(0, 0.31, porchZ);
    const porchCanopy = addMesh(new THREE.BoxGeometry(width * 0.72, 0.16, 0.72), roofMat, house); porchCanopy.position.set(0, baseY + wallHeight * 0.84, porchZ);
    [-width * 0.28, width * 0.28].forEach(wx => { const post = addMesh(new THREE.CylinderGeometry(0.055, 0.07, 1.46, 6), timber, house, false); post.position.set(wx, 0.97, porchZ + 0.28); });
    const door = addMesh(new THREE.BoxGeometry(0.74, 1.42, 0.12), mat(0x574c4f), house); door.position.set(0, 0.95, frontZ);
    const doorKnob = addMesh(new THREE.SphereGeometry(0.055, 6, 5), mat(0xe5bd70), house, false); doorKnob.position.set(0.23, 0.9, frontZ + 0.09);
    [-width * 0.29, width * 0.29].forEach(wx => {
      const windowY = baseY + wallHeight * 0.63;
      const frame = addMesh(new THREE.BoxGeometry(0.82, 0.86, 0.14), mat(0x514c56), house); frame.position.set(wx, windowY, frontZ);
      const pane = addMesh(new THREE.BoxGeometry(0.6, 0.64, 0.1), houseWindowMaterial, house, false); pane.position.set(wx, windowY, frontZ + 0.08);
      const mullion = addMesh(new THREE.BoxGeometry(0.045, 0.66, 0.035), mat(0x6d5d51), house, false); mullion.position.set(wx, windowY, frontZ + 0.14);
    });
    if (upperHeight) {
      [-width * 0.18, width * 0.18].forEach(wx => {
        const upperWindow = addMesh(new THREE.BoxGeometry(0.52, 0.58, 0.11), houseWindowMaterial, house, false); upperWindow.position.set(wx, baseY + wallHeight + upperHeight * 0.54, depth * 0.36 + 0.06);
        const upperFrame = addMesh(new THREE.BoxGeometry(0.7, 0.74, 0.08), mat(0x514c56), house, false); upperFrame.position.copy(upperWindow.position); upperFrame.position.z -= 0.04;
      });
    }
    const chimney = addMesh(new THREE.BoxGeometry(0.46, 1.0, 0.48), mat(0x71656a), house); chimney.position.set(width * 0.28, roofBaseY + roofHeight * 0.34, -depth * 0.18); addTreeOutline(chimney);
    if (profile.shop) {
      const stripes = 5;
      const stripeWidth = width * 0.94 / stripes;
      for (let i = 0; i < stripes; i += 1) {
        const awning = addMesh(new THREE.BoxGeometry(stripeWidth + 0.025, 0.16, 0.82), mat(i % 2 ? 0xf0dfbb : (profile.awningColor || 0xc78370)), house, false);
        awning.position.set((i - (stripes - 1) * 0.5) * stripeWidth, baseY + wallHeight * 0.83, depth * 0.5 + 0.43);
      }
      const board = addMesh(new THREE.BoxGeometry(width * 0.76, 0.34, 0.12), mat(0x76594a), house, false); board.position.set(0, roofBaseY - 0.16, depth * 0.5 + 0.47);
      const sign = makeLabel(profile.name || 'Comercio', '#fff1d2'); sign.position.set(0, roofBaseY + 0.13, depth * 0.5 + 0.55); sign.scale.set(1.7, 0.46, 1); house.add(sign);
      [-width * 0.4, width * 0.4].forEach(wx => {
        const crate = addMesh(new THREE.BoxGeometry(0.48, 0.42, 0.46), mat(0x99714f), house, false); crate.position.set(wx, 0.22, depth * 0.5 + 0.86);
        const produce = addMesh(new THREE.SphereGeometry(0.13, 7, 5), mat(wx < 0 ? 0xc78473 : 0x9da96f), house, false); produce.position.set(wx, 0.5, depth * 0.5 + 0.86);
      });
    }
    if (profile.ownHome) {
      const nameplate = makeLabel('Hogar de Pompompurin', '#fff0cf');
      nameplate.position.set(0, roofBaseY + 0.34, depth * 0.5 + 0.72);
      nameplate.scale.set(2.8, 0.62, 1);
      house.add(nameplate);
      const matFront = addMesh(new THREE.BoxGeometry(1.12, 0.055, 0.62), mat(0xb68c59), house, false);
      matFront.position.set(0, 0.26, depth * 0.5 + 0.88);
      [-1, 1].forEach(side => {
        const planter = addMesh(new THREE.BoxGeometry(0.72, 0.36, 0.62), mat(0x80644f), house, false);
        planter.position.set(side * width * 0.38, 0.23, depth * 0.5 + 0.88);
        const shrub = addMesh(new THREE.DodecahedronGeometry(0.28, 0), mat(side < 0 ? 0x76916f : 0x879a72), house, false);
        shrub.position.set(side * width * 0.38, 0.52, depth * 0.5 + 0.88);
      });
    }
    return house;
  }

  function makeVillageHomes() {
    const palette = [
      [0xb7a58c, 0x66586d], [0x9faea7, 0x4d6178], [0x929fa7, 0x69516b],
      [0xc0a78f, 0x795957], [0x9eaa9c, 0x516b78], [0xa1aa9b, 0x6c6578]
    ];
    const storefronts = new Map([
      ['-28,-18.5', { name: 'Pan del Alba', awningColor: 0xc87c70 }],
      ['28,-18.5', { name: 'Café del Reloj', awningColor: 0x73928c }],
      ['-28,16.5', { name: 'Librería Estrella', awningColor: 0x8e79a0 }],
      ['28,16.5', { name: 'Taller de Faroles', awningColor: 0xb98b54 }],
      ['-100,-18.5', { name: 'La Cazuela de Miel', awningColor: 0xc87c70 }],
      ['100,51.5', { name: 'Vivero del Roble', awningColor: 0x73928c }]
    ]);
    let index = 0;
    for (let row = 0; row < townZRoads.length - 1; row += 1) {
      const z = (townZRoads[row] + townZRoads[row + 1]) * 0.5;
      for (let column = 0; column < townXRoads.length - 1; column += 1) {
        const left = townXRoads[column];
        const right = townXRoads[column + 1];
        const lots = [
          { x: left + 8, rotation: -Math.PI / 2 },
          { x: right - 8, rotation: Math.PI / 2 }
        ];
        lots.forEach(lot => {
          if (Math.hypot(lot.x, z + 1) < 25 || isNearLake(lot.x, z)) return;
          const [wall, roof] = palette[index % palette.length];
          const storefront = storefronts.get(`${lot.x},${z}`);
          const profile = {
            id: `house-${Math.round(lot.x)}-${Math.round(z)}`,
            name: storefront?.name || `Casa ${String(index + 1).padStart(2, '0')}`,
            shop: Boolean(storefront),
            width: storefront ? 4.05 : 3.72,
            depth: storefront ? 3.35 : 2.96,
            wallHeight: storefront ? 2.32 : 2.18,
            roofHeight: storefront ? 1.62 : 1.56 + (index % 3) * 0.08,
            roofType: storefront || index % 3 === 1 ? 'gable' : 'pyramid',
            upperLevel: !storefront && (index % 8 === 3 || index % 11 === 5),
            awningColor: storefront?.awningColor
          };
          const scale = storefront ? 1.31 : 1.34 + (index % 4) * 0.04;
          makeHouse(lot.x, z, wall, roof, lot.rotation, scale, profile);
          index += 1;
        });
      }
    }
    let infillIndex = 0;
    for (let row = 0; row < townZRoads.length - 1; row += 1) {
      const centerZ = (townZRoads[row] + townZRoads[row + 1]) * 0.5;
      for (let column = 0; column < townXRoads.length - 1; column += 1) {
        const centerX = (townXRoads[column] + townXRoads[column + 1]) * 0.5;
        [-7.1, 7.1].forEach((offset, sideIndex) => {
          const z = centerZ + offset;
          if (Math.hypot(centerX, z + 1) < 25 || isNearLake(centerX, z)) return;
          const paletteIndex = (infillIndex + row + column * 2) % palette.length;
          const [wall, roof] = palette[paletteIndex];
          const rotation = offset < 0 ? Math.PI : 0;
          const profile = {
            id: `cottage-${Math.round(centerX)}-${Math.round(z)}`,
            name: `Casa de la Huerta ${String(infillIndex + 1).padStart(2, '0')}`,
            width: 3.32,
            depth: 2.62,
            wallHeight: 1.94 + (infillIndex % 3) * 0.06,
            roofHeight: 1.42 + (infillIndex % 2) * 0.1,
            roofType: (infillIndex + sideIndex) % 2 ? 'gable' : 'pyramid'
          };
          const scale = 0.98 + (infillIndex % 3) * 0.035;
          makeHouse(centerX, z, wall, roof, rotation, scale, profile);
          infillIndex += 1;
        });
      }
    }
  }

  function makePompomHome() {
    makeHouse(-20, 110, 0xe3c987, 0x785966, 0, 1.08, {
      id: 'pompompurin-home', name: 'Casa de Pompompurin', ownHome: true,
      width: 4.55, depth: 3.85, wallHeight: 2.34, roofHeight: 1.76, roofType: 'gable'
    });
    buildHomeInterior();
  }

  function buildHomeInterior() {
    homeInterior.position.set(-20, 0, 110);
    homeFurniture.clear();
    const room = new THREE.Group(); homeFurniture.add(room);
    const floor = addMesh(new THREE.BoxGeometry(7.7, 0.18, 6.6), mat(0xd8c3a1), room, false); floor.position.y = -0.09;
    const wall = mat(0xf0e4c9);
    const trim = mat(0x987557);
    const backWall = addMesh(new THREE.BoxGeometry(7.7, 2.75, 0.18), wall, room, false); backWall.position.set(0, 1.37, -3.2);
    [-1, 1].forEach(side => {
      const sideWall = addMesh(new THREE.BoxGeometry(0.18, 2.75, 6.6), wall, room, false); sideWall.position.set(side * 3.76, 1.37, 0);
      const frontWall = addMesh(new THREE.BoxGeometry(2.75, 2.75, 0.18), wall, room, false); frontWall.position.set(side * 2.39, 1.37, 3.2);
      const baseboard = addMesh(new THREE.BoxGeometry(0.14, 0.18, 6.38), trim, room, false); baseboard.position.set(side * 3.64, 0.12, 0);
    });
    const header = addMesh(new THREE.BoxGeometry(2.95, 0.32, 0.2), trim, room, false); header.position.set(0, 2.56, 3.2);
    const bedFrame = addMesh(new THREE.BoxGeometry(2.0, 0.42, 2.65), trim, room, false); bedFrame.position.set(-2.35, 0.25, -1.32);
    const mattress = addMesh(new THREE.BoxGeometry(1.86, 0.25, 2.46), mat(0xffefdc), room, false); mattress.position.set(-2.35, 0.56, -1.32);
    const pillow = addMesh(new THREE.BoxGeometry(1.25, 0.2, 0.56), mat(0xe5c8ba), room, false); pillow.position.set(-2.35, 0.76, -2.16);
    const rug = addMesh(new THREE.BoxGeometry(2.8, 0.06, 1.8), mat(homeLevel ? 0xd6a98f : 0xd4c19f), room, false); rug.position.set(0.25, 0.03, 0.45);
    const tableTop = addMesh(new THREE.BoxGeometry(1.65, 0.16, 1.08), mat(0x9b7654), room, false); tableTop.position.set(1.6, 0.82, -1.18);
    [-0.58, 0.58].forEach(dx => [-0.36, 0.36].forEach(dz => { const leg = addMesh(new THREE.BoxGeometry(0.12, 0.8, 0.12), trim, room, false); leg.position.set(1.6 + dx, 0.4, -1.18 + dz); }));
    const shelf = addMesh(new THREE.BoxGeometry(1.8, 1.55, 0.42), trim, room, false); shelf.position.set(2.55, 0.88, -2.85);
    [0, 1, 2].forEach(index => { const book = addMesh(new THREE.BoxGeometry(0.24, 0.62, 0.12), mat([0x879a86, 0xc38875, 0x8a83a1][index]), room, false); book.position.set(2.0 + index * 0.45, 0.55 + (index % 2) * 0.1, -2.59); });
    const lamp = new THREE.PointLight(0xffd59b, 0.65, 10, 2); lamp.position.set(0.5, 2.25, 0.4); homeFurniture.add(lamp);
    const shade = addMesh(new THREE.SphereGeometry(0.26, 8, 6), mat(0xeacb8b), room, false); shade.position.copy(lamp.position);
    if (homeLevel >= 1) {
      const cabinet = addMesh(new THREE.BoxGeometry(1.1, 0.92, 0.62), mat(0x8b6d54), room, false); cabinet.position.set(2.55, 0.5, 1.1);
      const pot = addMesh(new THREE.CylinderGeometry(0.2, 0.27, 0.34, 7), mat(0xc78f73), room, false); pot.position.set(2.55, 0.18, 2.2);
      const leaves = addMesh(new THREE.DodecahedronGeometry(0.43, 0), mat(0x789171), room, false); leaves.position.set(2.55, 0.58, 2.2);
    }
    if (homeLevel >= 2) {
      const fireplace = addMesh(new THREE.BoxGeometry(1.45, 1.65, 0.48), mat(0x8a7770), room, false); fireplace.position.set(-0.1, 0.82, -2.78);
      const hearth = addMesh(new THREE.BoxGeometry(0.82, 0.62, 0.12), mat(0xf3a66e), room, false); hearth.position.set(-0.1, 0.62, -2.49);
      const mantle = addMesh(new THREE.BoxGeometry(1.9, 0.16, 0.58), trim, room, false); mantle.position.set(-0.1, 1.7, -2.72);
    }
    const nameplate = makeLabel(homeLevel ? `Hogar · nivel ${homeLevel + 1}` : 'Hogar de Pompompurin', '#fff0cf');
    nameplate.position.set(0, 2.28, 3.08); nameplate.scale.set(2.0, 0.42, 1); room.add(nameplate);
  }

  function enterHome(restoring = false) {
    if (homeMode) return false;
    releaseMovement(); currentSpeed = 0;
    homeMode = true; homeInterior.visible = true; mineInteriorLayer.visible = false; world.visible = false;
    player.removeFromParent(); scene.add(player);
    if (!restoring) { player.position.set(homeDoor.x, 0, 111.45); playerYaw = Math.PI; player.rotation.y = Math.PI; }
    currentActionPrompt = ''; updateActionPrompt();
    onStatus('Entraste en tu casa. Puedes recorrerla y mejorarla hablando con Lina.');
    return true;
  }

  function exitHome() {
    if (!homeMode) return false;
    homeMode = false; homeInterior.visible = false; world.visible = true;
    player.removeFromParent(); world.add(player);
    player.position.set(homeDoor.x, getMountainHeightAt(homeDoor.x, homeDoor.z) + 0.02, homeDoor.z + 1.3);
    playerYaw = 0; player.rotation.y = 0; currentActionPrompt = ''; updateActionPrompt();
    onStatus('Saliste de casa al sendero del sur.');
    return true;
  }

  function makeSouthHamletHomes() {
    const homes = [
      [-59, 116, Math.PI / 2], [-40, 116, -Math.PI / 2],
      [-59, 134, Math.PI / 2], [-40, 134, -Math.PI / 2]
    ];
    const palette = [[0xb5a38c, 0x6f6072], [0x9eaaa0, 0x526c78], [0xc1a58c, 0x835c56], [0xaab0a0, 0x6a6679]];
    homes.forEach(([x, z, rotation], index) => {
      const [wall, roof] = palette[index];
      makeHouse(x, z, wall, roof, rotation, 1.12, {
        id: `south-home-${index + 1}`, name: `Casa del Camino ${index + 1}`,
        width: 3.72, depth: 3.04, wallHeight: 2.12 + (index % 2) * 0.12,
        roofHeight: 1.55 + (index % 2) * 0.12, roofType: index % 2 ? 'gable' : 'pyramid'
      });
    });
  }

  function makeOutlyingVillages() {
    const layouts = [
      {
        settlement: outlyingSettlements[0],
        palette: [[0xc6ad8a, 0x795e61], [0xa7b2a2, 0x5a7180], [0xd9bd83, 0x7d6b5d], [0xa7b0a7, 0x79677e], [0xc6a68a, 0x815e53], [0x9eafa3, 0x6b7770]],
        residents: [
          { name: 'Nara', role: 'apicultora', phase: 18, colors: { body: 0xd0a45f, skin: 0xe8bd91, hair: 0x594c49, accent: 0x9aaa74 } },
          { name: 'Teo', role: 'guardabosques', phase: 43, colors: { body: 0x718c76, skin: 0xdcb18d, hair: 0x473f3d, accent: 0xd9b8a0 } }
        ]
      },
      {
        settlement: outlyingSettlements[1],
        palette: [[0xc5b296, 0x698080], [0xabb59c, 0x77647b], [0xd8bd8a, 0x8a6c59], [0xa2b5b0, 0x586b82], [0xc4a589, 0x775e57], [0xb5b49a, 0x73765f]],
        residents: [
          { name: 'Cata', role: 'pescador', phase: 72, colors: { body: 0x688ca0, skin: 0xe6bb91, hair: 0x55453e, accent: 0xd5c279 } },
          { name: 'Nube', role: 'jardinera', phase: 96, colors: { body: 0x9c7b9a, skin: 0xd8aa88, hair: 0x4e4349, accent: 0xe2d0a2 } }
        ]
      },
      {
        settlement: outlyingSettlements[2],
        palette: [[0xb9c4b2, 0x5e7a7d], [0xd3b98a, 0x7d6a58], [0xaeb9a5, 0x687d86], [0xcbb59b, 0x826d63], [0xb3bfb0, 0x6e7f74], [0xd8c39b, 0x77615f]],
        residents: [
          { name: 'Iker', role: 'pescador', phase: 118, colors: { body: 0x5f8292, skin: 0xd9ad8c, hair: 0x403b38, accent: 0xd1b269 } },
          { name: 'Bruma', role: 'jardinera', phase: 141, colors: { body: 0x7b8d7a, skin: 0xe6bb91, hair: 0x55453e, accent: 0xc7d3b5 } }
        ]
      },
      {
        settlement: outlyingSettlements[3],
        palette: [[0xcbb89b, 0x61736d], [0xaeb7a2, 0x5c6d72], [0xd6bd8d, 0x7c6755], [0xb7b49e, 0x6d7a6d], [0xc9b295, 0x7a665d], [0xa9b5a8, 0x5f746b]],
        residents: [
          { name: 'Pino', role: 'guardabosques', phase: 164, colors: { body: 0x5f7466, skin: 0xdcb18d, hair: 0x473f3d, accent: 0xd9b8a0 } },
          { name: 'Alba', role: 'apicultora', phase: 187, colors: { body: 0xc29a58, skin: 0xe8bd91, hair: 0x594c49, accent: 0x9aaa74 } }
        ]
      },
      {
        settlement: outlyingSettlements[4],
        palette: [[0xd2c2a4, 0x746a63], [0xb7c0aa, 0x677b78], [0xcdbb9c, 0x7d6b5d], [0xbcc2ae, 0x6f7a68], [0xd0bfa3, 0x77615f], [0xaebba7, 0x5f746b]],
        residents: [
          { name: 'Quieta', role: 'panadera', phase: 210, colors: { body: 0xb58b6a, skin: 0xe7c39e, hair: 0x715a48, accent: 0xe6c36f } },
          { name: 'Río', role: 'cartero', phase: 233, colors: { body: 0x7481a1, skin: 0xd9ae8a, hair: 0x594d4e, accent: 0xe0b99a } }
        ]
      }
    ];
    layouts.forEach((layout, villageIndex) => {
      const settlement = layout.settlement;
      const { x, z } = settlement;
      settlements.push({ id: settlement.id, name: settlement.name, x, z });
      addMapFeature({ id: `settlement-${settlement.id}`, kind: 'settlement', x, z, halfX: 6, halfZ: 6, color: villageIndex ? '#8da396' : '#b7a36f', label: settlement.name, placeId: settlement.id });
      const plaza = addMesh(new THREE.CircleGeometry(5.9, 40), makeCobbleMaterial(11.8, 11.8), world, false);
      plaza.rotation.x = -Math.PI / 2; plaza.position.set(x, -0.028, z);
      const homes = [
        { dx: -18, dz: -16, rotation: 0 }, { dx: 18, dz: -16, rotation: 0 },
        { dx: -18, dz: 16, rotation: Math.PI }, { dx: 18, dz: 16, rotation: Math.PI },
        { dx: 0, dz: -28, rotation: 0 }, { dx: 0, dz: 28, rotation: Math.PI }
      ];
      homes.forEach((home, index) => {
        const [wall, roof] = layout.palette[index];
        const artisanType = villageIndex === 0 && index === 2 ? 'blacksmith'
          : villageIndex === 1 && index === 3 ? 'carpenter' : null;
        const artisanName = artisanType === 'blacksmith' ? 'Herrería de Cobre'
          : artisanType === 'carpenter' ? 'Carpintería del Mirador' : null;
        makeHouse(x + home.dx, z + home.dz, wall, roof, home.rotation, 1.02 + (index % 3) * 0.035, {
          id: `${settlement.id}-home-${index + 1}`, name: artisanName || `${settlement.name} · Casa ${index + 1}`,
          placeId: settlement.id,
          shop: Boolean(artisanType), shopType: artisanType,
          awningColor: artisanType === 'blacksmith' ? 0x738b91 : artisanType === 'carpenter' ? 0x87936b : undefined,
          width: artisanType ? 3.92 : 3.38 + (index % 2) * 0.16, depth: 2.84, wallHeight: 2.0 + (index % 2) * 0.08,
          roofHeight: 1.46 + (index % 3) * 0.08, roofType: index % 2 ? 'gable' : 'pyramid',
          upperLevel: index === 2 || index === 5
        });
      });
      makeWaterSpring(x, z, settlement.waterName, settlement.id);
      [[-9, -7], [9, -7], [-9, 7], [9, 7]].forEach(([dx, dz], index) => makeLamp(x + dx, z + dz, index * 0.74 + villageIndex, 0.7));
      makeBench(x - 8, z + 4.5, 0, villageIndex ? 0x856b53 : 0x987858);
      makeBench(x + 8, z - 4.5, Math.PI, villageIndex ? 0x987858 : 0x856b53);
      [[-29, -29], [29, -29], [-29, 29], [29, 29]].forEach(([dx, dz], index) => makeTree(x + dx, z + dz, 0.82 + (index % 2) * 0.08));
      const route = { points: [[x - 22, z - 18], [x, z - 18], [x + 22, z - 18], [x + 22, z + 18], [x, z + 18], [x - 22, z + 18]] };
      layout.residents.forEach((resident, index) => makeVillager(x - 22 + index * 5, z - 18, resident.colors, route, resident.phase, { name: resident.name, role: resident.role, placeId: settlement.id, favorite: villageIndex ? 'las vistas de la pradera' : 'la miel de azahar' }));
      if (villageIndex === 0) {
        makeVillager(x - 18, z + 11.3, { body: 0x627a84, skin: 0xd9ad8c, hair: 0x48413e, accent: 0xd1a15b },
          { points: [[x - 18, z + 11.3], [x - 17.7, z + 11.3], [x - 18, z + 11.55]] }, 12,
          { name: 'Bruno', role: 'herrero', placeId: settlement.id, favorite: 'las vetas de cobre' });
        makeWoodPile(x - 30, z + 12, 8, 'Leña de Fuenteclara');
      } else if (villageIndex === 2) {
        makeVillager(x - 18, z + 11.3, { body: 0xc78473, skin: 0xe8bd91, hair: 0x594c49, accent: 0xe6c36f },
          { points: [[x - 18, z + 11.3], [x - 17.7, z + 11.3], [x - 18, z + 11.55]] }, 36,
          { name: 'Marina', role: 'vendedor-comida', placeId: settlement.id, favorite: 'el pan de miel' });
        makeWoodPile(x - 30, z + 12, 8, 'Leña de Puerto Bruma');
      } else if (villageIndex === 4) {
        makeVillager(x + 18, z + 11.3, { body: 0x8d765c, skin: 0xe6bd95, hair: 0x594842, accent: 0x9aa97d },
          { points: [[x + 18, z + 11.3], [x + 18.3, z + 11.3], [x + 18, z + 11.55]] }, 48,
          { name: 'Sela', role: 'carpintera', placeId: settlement.id, favorite: 'la madera de pino' });
        makeWoodPile(x + 30, z + 12, 8, 'Leña de Vallequieto');
      } else if (villageIndex === 3) {
        makeWoodPile(x - 30, z + 12, 8, 'Leña de Alto Pino');
      } else {
        makeVillager(x + 18, z + 11.3, { body: 0x8d765c, skin: 0xe6bd95, hair: 0x594842, accent: 0x9aa97d },
          { points: [[x + 18, z + 11.3], [x + 18.3, z + 11.3], [x + 18, z + 11.55]] }, 24,
          { name: 'Lina', role: 'carpintera', placeId: settlement.id, favorite: 'la madera de pino' });
        makeWoodPile(x + 30, z + 12, 8, 'Leña del Mirador');
      }
    });
  }

  function makeCar(x, z, color, rotation = 0) {
    const car = new THREE.Group(); car.position.set(x, 0, z); car.rotation.y = rotation; world.add(car);
    addHouseCollider(x, z, 1.08, 1.86, rotation, 1.8);
    addMapFeature({ id: `car-${Math.round(x)}-${Math.round(z)}`, kind: 'car', x, z, rotation, halfX: 1.08, halfZ: 1.86, color: `#${Number(color).toString(16).padStart(6, '0')}`, label: 'Auto' });
    const bodyMaterial = mat(color);
    const trim = mat(0x39434b);
    const glass = new THREE.MeshStandardMaterial({ color: 0x9bb4b6, roughness: 0.32, metalness: 0.08, transparent: true, opacity: 0.86 });
    const body = addMesh(new THREE.BoxGeometry(1.9, 0.52, 3.28), bodyMaterial, car); body.position.y = 0.54; addTreeOutline(body);
    const bonnet = addMesh(new THREE.BoxGeometry(1.72, 0.22, 0.88), bodyMaterial, car); bonnet.position.set(0, 0.8, 1.03);
    const cabin = addMesh(new THREE.BoxGeometry(1.36, 0.66, 1.56), glass, car); cabin.position.set(0, 1.07, -0.17); addTreeOutline(cabin);
    const roof = addMesh(new THREE.BoxGeometry(1.28, 0.12, 1.28), bodyMaterial, car); roof.position.set(0, 1.43, -0.18);
    const bumperFront = addMesh(new THREE.BoxGeometry(1.96, 0.16, 0.18), trim, car); bumperFront.position.set(0, 0.34, 1.68);
    const bumperRear = addMesh(new THREE.BoxGeometry(1.96, 0.16, 0.18), trim, car); bumperRear.position.set(0, 0.34, -1.68);
    [-0.61, 0.61].forEach(wx => {
      [-1.08, 1.08].forEach(wz => {
        const wheel = addMesh(new THREE.CylinderGeometry(0.32, 0.32, 0.17, 10), trim, car); wheel.rotation.z = Math.PI / 2; wheel.position.set(wx, 0.34, wz);
      });
      const lamp = addMesh(new THREE.BoxGeometry(0.32, 0.16, 0.06), mat(0xffe4a5), car, false); lamp.position.set(wx, 0.67, 1.67);
    });
    return car;
  }

  function makeTrashBin(x, z, rotation = 0, tint = 0x637f78) {
    const bin = new THREE.Group(); bin.position.set(x, 0, z); bin.rotation.y = rotation; world.add(bin);
    addCircleCollider(x, z, 0.38, true, 'solid', 1.2);
    const body = addMesh(new THREE.BoxGeometry(0.7, 0.84, 0.64), mat(tint), bin, false); body.position.y = 0.46;
    const lid = addMesh(new THREE.BoxGeometry(0.78, 0.14, 0.72), mat(0x435d5e), bin, false); lid.position.y = 0.94;
    const handle = addMesh(new THREE.BoxGeometry(0.24, 0.07, 0.13), mat(0x293f49), bin, false); handle.position.set(0, 1.04, 0.02);
    const front = addMesh(new THREE.BoxGeometry(0.32, 0.26, 0.035), mat(0xd9d0b9), bin, false); front.position.set(0, 0.57, 0.34);
    const badge = addMesh(new THREE.BoxGeometry(0.17, 0.08, 0.04), mat(0x628783), bin, false); badge.position.set(0, 0.58, 0.37);
    addMapFeature({ id: `bin-${mapFeatures.filter(feature => feature.kind === 'bin').length + 1}`, kind: 'bin', subtype: 'recycling', x, z, rotation, halfX: 0.4, halfZ: 0.37, color: '#58716b', label: 'Cesto' });
    return bin;
  }

  function makeBench(x, z, rotation = 0, tint = 0x927252) {
    const bench = new THREE.Group(); bench.position.set(x, 0, z); bench.rotation.y = rotation; world.add(bench);
    const wood = mat(tint);
    const seat = addMesh(new THREE.BoxGeometry(1.72, 0.16, 0.56), wood, bench); seat.position.y = 0.56; addTreeOutline(seat);
    const back = addMesh(new THREE.BoxGeometry(1.72, 0.62, 0.13), wood, bench); back.position.set(0, 0.91, -0.22); back.rotation.x = -0.12; addTreeOutline(back);
    [-0.62, 0.62].forEach(side => {
      const leg = addMesh(new THREE.BoxGeometry(0.14, 0.54, 0.42), mat(0x5f564d), bench); leg.position.set(side, 0.28, 0);
      const arm = addMesh(new THREE.BoxGeometry(0.16, 0.44, 0.62), mat(0x705b48), bench); arm.position.set(side * 1.04, 0.76, -0.06);
    });
    addHouseCollider(x, z, 0.88, 0.38, rotation, 1.42);
    addMapFeature({ id: `bench-${Math.round(x)}-${Math.round(z)}`, kind: 'bench', x, z, rotation, halfX: 0.86, halfZ: 0.33, color: `#${Number(tint).toString(16).padStart(6, '0')}`, label: 'Banca' });
  }

  function makeVillager(x, z, colors, route, phase = 0, profile = {}) {
    const person = new THREE.Group(); person.position.set(x, 0, z); world.add(person);
    const body = addMesh(new THREE.SphereGeometry(0.38, 12, 9), mat(colors.body), person); body.scale.set(0.9, 1.14, 0.74); body.position.y = 0.62;
    const collar = addMesh(new THREE.BoxGeometry(0.5, 0.14, 0.31), mat(colors.accent), person); collar.position.set(0, 0.91, 0.03);
    const head = addMesh(new THREE.SphereGeometry(0.31, 12, 9), mat(colors.skin), person); head.position.set(0, 1.25, 0.05);
    const hair = addMesh(new THREE.SphereGeometry(0.3, 10, 7), mat(colors.hair), person); hair.scale.set(1.05, 0.52, 0.92); hair.position.set(0, 1.45, -0.01);
    [-1, 1].forEach(side => {
      const ear = addMesh(new THREE.SphereGeometry(0.1, 7, 5), mat(colors.skin), person, false); ear.position.set(side * 0.27, 1.28, 0.04);
      const cheek = addMesh(new THREE.SphereGeometry(0.045, 6, 4), mat(0xd79683), person, false); cheek.position.set(side * 0.17, 1.19, 0.286);
    });
    const face = new THREE.MeshBasicMaterial({ color: 0x3d3b3c });
    [-0.105, 0.105].forEach(eyeX => { const eye = addMesh(new THREE.SphereGeometry(0.035, 6, 5), face, person, false); eye.position.set(eyeX, 1.28, 0.34); });
    const nose = addMesh(new THREE.SphereGeometry(0.036, 6, 5), mat(0x9d6956), person, false); nose.scale.set(1, 0.75, 0.55); nose.position.set(0, 1.205, 0.352);
    const scarfTail = addMesh(new THREE.BoxGeometry(0.15, 0.32, 0.08), mat(colors.accent), person, false); scarfTail.position.set(0.17, 0.72, 0.3); scarfTail.rotation.z = -0.16;
    const armGroups = []; const legGroups = [];
    [-1, 1].forEach(side => {
      const arm = new THREE.Group(); arm.position.set(side * 0.31, 0.82, 0); person.add(arm); armGroups.push({ arm, side });
      const sleeve = addMesh(new THREE.CylinderGeometry(0.075, 0.09, 0.39, 7), mat(colors.body), arm, false); sleeve.position.y = -0.15; sleeve.rotation.z = side * -0.18;
      const hand = addMesh(new THREE.SphereGeometry(0.085, 7, 5), mat(colors.skin), arm, false); hand.position.set(0, -0.36, 0.025);
      const leg = new THREE.Group(); leg.position.set(side * 0.13, 0.34, 0); person.add(leg); legGroups.push({ leg, side });
      const trouser = addMesh(new THREE.CylinderGeometry(0.09, 0.105, 0.31, 7), mat(colors.trousers || 0x586371), leg, false); trouser.position.y = -0.1;
      const shoe = addMesh(new THREE.BoxGeometry(0.18, 0.11, 0.27), mat(0x493f3e), leg, false); shoe.position.set(0, -0.27, 0.06);
    });
    const lengths = route.points.map((point, i) => {
      const next = route.points[(i + 1) % route.points.length];
      return Math.hypot(next[0] - point[0], next[1] - point[1]);
    });
    const collider = addCircleCollider(x, z, 0.26, true, 'villager', 1.65);
    const roleSpeeds = { comerciante: 0.26, 'vendedor-comida': 0.24, herrero: 0.12, carpintera: 0.12, cartero: 0.82, pescador: 0.43, panadera: 0.48, jardinera: 0.52, apicultora: 0.45, guardabosques: 0.7 };
    const baseSpeed = roleSpeeds[profile.role] || (0.58 + (phase % 3) * 0.09);
    villagers.push({
      person, route: route.points, lengths, total: lengths.reduce((sum, length) => sum + length, 0),
      distance: phase, speed: baseSpeed, baseSpeed, phase, collider, armGroups, legGroups,
      name: profile.name || 'Aldeano', role: profile.role || 'vecino', activity: 'paseando',
      placeId: profile.placeId || '',
      followerIndex: profile.followerIndex,
      group: person,
      favorite: profile.favorite || ['los atardeceres', 'el pan recién hecho', 'las flores silvestres', 'las luciérnagas'][Math.floor(phase) % 4],
      lastDialogueIndex: -1, lastAdviceIndex: -1, dialogueVisits: 0, pauseUntil: 0,
      thinkAt: worldTimeSeconds + 4 + (phase % 8), aiSeed: Math.floor(phase * 7.3), travelSign: 1
    });
  }

  function makeWoodPile(x, z, amount = 8, label = 'Madera') {
    const group = new THREE.Group(); group.position.set(x, 0, z); world.add(group);
    const base = addMesh(new THREE.BoxGeometry(1.56, 0.12, 0.88), mat(0x6f5947), group, false); base.position.y = 0.08;
    const logs = [];
    for (let i = 0; i < amount; i += 1) {
      const log = addMesh(new THREE.CylinderGeometry(0.13, 0.15, 1.18, 7), mat(i % 2 ? 0x8a6848 : 0x9a7753), group, false);
      log.rotation.z = Math.PI / 2;
      log.position.set((i % 2) * 0.12 - 0.06, 0.28 + Math.floor(i / 4) * 0.26, (i % 4 - 1.5) * 0.17);
      logs.push(log);
    }
    const feature = addMapFeature({ id: `wood-pile-${woodPiles.length + 1}`, kind: 'resource', subtype: 'wood', x, z, halfX: 0.8, halfZ: 0.48, color: '#8a6848', label, remaining: amount });
    woodPiles.push({ x, z, label, total: amount, remaining: amount, group, logs, feature });
  }

  function setWoodPileRemaining(pile, value) {
    pile.remaining = Math.max(0, Math.min(pile.total, Math.floor(Number(value) || 0)));
    pile.logs.forEach((log, index) => { log.visible = index < pile.remaining; });
    pile.feature.remaining = pile.remaining;
  }

  function makeMerchantStall(x, z, title = 'Mercado', canopyColor = 0xd39c70) {
    const stall = new THREE.Group(); stall.position.set(x, 0, z); world.add(stall);
    const wood = mat(0x76594a); const fabric = mat(canopyColor); const crate = mat(0x9d7753);
    const counter = addMesh(new THREE.BoxGeometry(2.8, 0.72, 1.05), wood, stall); counter.position.set(0, 0.62, 0.2);
    const awning = addMesh(new THREE.BoxGeometry(3.15, 0.18, 1.55), fabric, stall); awning.position.set(0, 2.08, -0.08);
    [-1.42, 1.42].forEach(px => {
      const post = addMesh(new THREE.CylinderGeometry(0.075, 0.1, 2.12, 6), wood, stall); post.position.set(px, 1.08, -0.46);
    });
    [-0.83, 0.83].forEach(px => {
      const box = addMesh(new THREE.BoxGeometry(0.62, 0.42, 0.56), crate, stall); box.position.set(px, 1.18, 0.26); box.rotation.y = px > 0 ? -0.12 : 0.12;
    });
    const sign = makeLabel(title, '#fff1d2'); sign.position.set(0, 2.62, -0.5); sign.scale.set(1.7, 0.5, 1); stall.add(sign);
    addHouseCollider(x, z - 0.15, 1.75, 0.78, 0, 2.6);
  }

  function populateVillageLife() {
    const extraLampSpots = [
      [-39.5, -18.5], [39.5, -18.5], [-39.5, 16.5], [39.5, 16.5],
      [-39.5, 51.5], [39.5, 51.5], [-68, 83], [68, 83],
      [-104, -53], [104, -53], [-104, 51.5], [104, 51.5], [-104, 86.5], [104, 86.5]
    ];
    extraLampSpots.forEach(([x, z], i) => makeLamp(x, z, i * 0.61 + 0.2, 0.72));
    const carSpots = [
      [-4.1, -25, 0xd5a176, 0], [4.1, 24, 0x718a96, 0],
      [-40.2, 15, 0xc6b77e, 0], [40.2, -54, 0x927f8d, 0],
      [-76.2, 50, 0x84977e, 0], [76.2, -50, 0xb77868, 0],
      [-40.2, 86, 0x8b9eaa, 0], [40.2, 86, 0xd0ad75, 0],
      [-32.4, -53, 0x826d84, 0], [32.4, 51.5, 0xd0a56c, 0],
      [-68.1, -18.5, 0x738996, 0], [68.1, 51.5, 0xc27b69, 0]
    ];
    carSpots.forEach(([x, z, color, rotation]) => makeCar(x, z, color, rotation));
    const binSpots = [
      [-18, -27], [18, -27], [-18, 16], [18, 16], [-54, -18], [54, -18],
      [-54, 51], [54, 51], [-18, 86], [18, 86], [-90, -53], [90, -53], [-90, 16.5], [90, 16.5], [-90, 86.5], [90, 86.5]
    ];
    binSpots.forEach(([x, z], i) => makeTrashBin(x, z, (i % 2) * Math.PI, i % 3 === 0 ? 0x6e8270 : 0x637f78));
    [[-90, -36, 0], [90, -36, Math.PI], [-90, 34, 0], [90, 34, Math.PI], [-90, 86, 0], [90, 86, Math.PI]].forEach(([x, z, rotation], i) => makeBench(x, z, rotation, i % 2 ? 0x856b53 : 0x987858));
    const routes = [
      { points: [[-72, -36], [72, -36], [72, 34], [-72, 34]] },
      { points: [[-72, 69], [72, 69], [72, 104], [-72, 104]] },
      { points: [[-72, -70], [72, -70], [72, -36], [-72, -36]] }
    ];
    const villagerColors = [
      { body: 0xc78473, skin: 0xe8bd91, hair: 0x594c49, accent: 0xe6c36f },
      { body: 0x718c91, skin: 0xdcb18d, hair: 0x473f3d, accent: 0xd9b8a0 },
      { body: 0x8c9b78, skin: 0xe7c39e, hair: 0x715a48, accent: 0xc5a2ae },
      { body: 0x9c7b9a, skin: 0xd8aa88, hair: 0x4e4349, accent: 0xe2d0a2 },
      { body: 0xa88862, skin: 0xe7c39e, hair: 0x54443d, accent: 0x87a59d },
      { body: 0x7481a1, skin: 0xd9ae8a, hair: 0x594d4e, accent: 0xe0b99a }
    ];
    const names = ['Lola', 'Beto', 'Mimi', 'Toto', 'Rosa', 'Nico', 'Luz', 'Paco', 'Coco', 'Tina', 'Bimba', 'Milo', 'Nina', 'Chispa', 'Pipo', 'Mora', 'Rulo', 'Pepa', 'Lía', 'Tadeo', 'Miel', 'Ciro', 'Nora', 'Tula'];
    for (let i = 0; i < 24; i += 1) {
      makeVillager(0, 0, villagerColors[i % villagerColors.length], routes[i % routes.length], i * 19.4, { name: names[i], role: ['jardinera', 'cartero', 'pescador', 'panadera'][i % 4] });
    }
    makeMerchantStall(merchantSpot.x, merchantSpot.z - 3.05);
    makeVillager(merchantSpot.x, merchantSpot.z, { body: 0x9b7959, skin: 0xe4bd97, hair: 0x493e39, accent: 0xd9a36c }, { points: [[merchantSpot.x, merchantSpot.z], [merchantSpot.x + 0.75, merchantSpot.z], [merchantSpot.x, merchantSpot.z]] }, 0, { name: 'Don Tacho', role: 'comerciante' });
    makeMerchantStall(foodVendorSpot.x, foodVendorSpot.z - 3.05, 'Cocina de Tita', 0xc78370);
    addMapFeature({ id: 'food-vendor-tita', kind: 'food-vendor', x: foodVendorSpot.x, z: foodVendorSpot.z, halfX: 0.55, halfZ: 0.55, color: '#c78370', label: 'Comida · Tita Miel' });
    makeVillager(foodVendorSpot.x, foodVendorSpot.z, { body: 0xc78473, skin: 0xe8bd91, hair: 0x594c49, accent: 0xe6c36f }, { points: [[foodVendorSpot.x, foodVendorSpot.z], [foodVendorSpot.x, foodVendorSpot.z + 0.65], [foodVendorSpot.x, foodVendorSpot.z]] }, 3, { name: 'Tita Miel', role: 'vendedor-comida' });
  }

  function makeFollowers() {
    const spots = [[-8, -14], [10, -14], [0, 18]];
    const palettes = [
      { body: 0x8a6d8f, skin: 0xe8bd91, hair: 0x4c3a3a, accent: 0xe6c36f },
      { body: 0x5f8292, skin: 0xd9ad8c, hair: 0x403b38, accent: 0xd1b269 },
      { body: 0x7b9a74, skin: 0xdcb18d, hair: 0x594c49, accent: 0xe2d0a2 }
    ];
    spots.forEach(([x, z], index) => {
      makeVillager(x, z, palettes[index], { points: [[x, z], [x + 3, z + 2], [x - 2, z + 4]] }, 260 + index * 37, {
        name: FOLLOWER_NAMES[index], role: 'companero', favorite: 'las historias del camino', followerIndex: index, placeId: 'aldea'
      });
    });
  }

  function refreshFollowers() {
    villagers.forEach(villager => {
      if (villager.followerIndex === undefined) return;
      const joined = Boolean(followersJoined[villager.followerIndex]);
      villager.group.visible = joined;
      villager.collider.active = joined;
      if (joined) villager.activity = 'siguiendo a Pompompurin';
    });
  }

  function updateFollowers(dt) {
    if (socialConversationOpen || inputPaused || homeMode || mineMode) return;
    const offsets = [[-1.5, 1.4], [1.5, 1.4], [0, 2.4]];
    villagers.forEach(villager => {
      const index = villager.followerIndex;
      if (index === undefined || !followersJoined[index]) return;
      const [ox, oz] = offsets[index];
      const targetX = player.position.x + ox;
      const targetZ = player.position.z + oz;
      const dx = targetX - villager.person.position.x;
      const dz = targetZ - villager.person.position.z;
      const distance = Math.hypot(dx, dz);
      if (distance > 0.35) {
        if (distance > 14) {
          const px = targetX; const pz = targetZ;
          if (!isPositionBlocked(px, pz, getMountainHeightAt(px, pz))) {
            villager.person.position.set(px, getMountainHeightAt(px, pz), pz);
          }
        } else {
        const speed = Math.min(6.4, 1.1 + distance * 0.8);
        const step = Math.min(distance, speed * dt);
        const stepX = dx / distance * step;
        const stepZ = dz / distance * step;
        const nextX = villager.person.position.x + stepX;
        const nextZ = villager.person.position.z + stepZ;
        const canGo = (px, pz) => !isPositionBlocked(px, pz, getMountainHeightAt(px, pz));
        if (canGo(nextX, nextZ)) villager.person.position.set(nextX, getMountainHeightAt(nextX, nextZ), nextZ);
        else if (canGo(nextX, villager.person.position.z)) villager.person.position.set(nextX, getMountainHeightAt(nextX, villager.person.position.z), villager.person.position.z);
        else if (canGo(villager.person.position.x, nextZ)) villager.person.position.set(villager.person.position.x, getMountainHeightAt(villager.person.position.x, nextZ), nextZ);
        villager.person.rotation.y = dampAngle(villager.person.rotation.y, Math.atan2(dx, dz), 10, dt);
        const stride = reduceMotion ? 0 : Math.sin(worldTimeSeconds * (7 + speed * 0.9) + index * 1.7) * 0.34 * Math.min(1, 0.45 + speed * 0.16);
        villager.armGroups.forEach(({ arm, side }) => { arm.rotation.x = stride * side * 0.7; });
        villager.legGroups.forEach(({ leg, side }) => { leg.rotation.x = -stride * side * 0.62; });
        villager.person.children[0].position.y = 0.62 + (reduceMotion ? 0 : Math.abs(stride) * 0.07);
        }
      }
      if (distance <= 0.35) {
        villager.armGroups.forEach(({ arm }) => { arm.rotation.x *= 0.82; });
        villager.legGroups.forEach(({ leg }) => { leg.rotation.x *= 0.82; });
      }
      villager.collider.x = villager.person.position.x;
      villager.collider.z = villager.person.position.z;
      villager.collider.groundY = villager.person.position.y;
    });
  }

  function discoveryRadius() {
    return keysFound[2] ? 78 : 56;
  }

  function updateDiscoveredPlaces() {
    if (mineMode || homeMode) return;
    const radius = discoveryRadius();
    let changed = false;
    PLACES.forEach(place => {
      if (discoveredSettlements.includes(place.id)) return;
      if (Math.hypot(player.position.x - place.x, player.position.z - place.z) <= radius) {
        discoveredSettlements.push(place.id);
        changed = true;
        onStatus(`Descubriste ${place.name}. Ahora aparecerá en tu mapa.`);
        onSound('discover');
      }
    });
    if (changed) notifyEconomy();
  }

  function hearStoryRumor() {
    if (storyHeard) return false;
    storyHeard = true;
    onSound('key');
    onStatus('Escuchaste el rumor de las Tres Llaves: cada una despierta un poder y cambia la realidad de la aldea.');
    notifyEconomy();
    return true;
  }

  function getStoryState() {
    const found = keysFound.filter(Boolean).length;
    return {
      heard: storyHeard,
      keys: KEY_POWERS.map((key, index) => ({ ...key, found: keysFound[index], follower: FOLLOWER_NAMES[index], followerJoined: followersJoined[index] })),
      followers: FOLLOWER_NAMES.filter((_, index) => followersJoined[index]),
      discoveredPlaces: PLACES.filter(place => discoveredSettlements.includes(place.id)).map(place => place.name),
      undiscoveredCount: PLACES.length - discoveredSettlements.length,
      nextHint: !storyHeard
        ? 'Habla con los vecinos para escuchar el rumor de las tres llaves.'
        : found === 0 ? 'El rumor habla de una llave que afloja la tierra; busca brillos cerca de la plaza.'
        : found === 1 ? 'Mira ya te sigue. El rumor sigue hacia el agua: la segunda llave duerme cerca de una laguna.'
        : found === 2 ? 'Rilo ya te acompaña. La última llave escucha desde lo alto: explora cerca de los pinos y las cuevas.'
        : 'Las tres llaves cantan juntas. Vuelve al cofre de la plaza para abrir la realidad… con cuidado.'
    };
  }

  function getCurrentPlace() {
    let nearest = PLACES[0];
    let nearestDistance = Infinity;
    PLACES.forEach(place => {
      const distance = Math.hypot(player.position.x - place.x, player.position.z - place.z);
      if (distance < nearestDistance) { nearest = place; nearestDistance = distance; }
    });
    return nearestDistance <= 56 ? nearest : PLACES[0];
  }

  const FOLLOWER_PLACE_LINES = {
    aldea: {
      mira: ['La plaza es un buen lugar para empezar: escucha el rumor y sigue los brillos cerca de la fuente.', 'Desde aquí salen los caminos a Fuenteclara y al Mirador. Elige uno y descubre un pueblo nuevo.'],
      rilo: ['Las lagunas del este y el oeste están cerca de la aldea. Con la Marea nadarás mucho más rápido.', 'La fuente de la plaza siempre tiene agua fresca si necesitas llenar la cantimplora.'],
      savia: ['Los senderos en espiral suben a las montañas; desde arriba se descubren pueblos a lo lejos.', 'La casa amarilla del sur es de Pompompurin. Su puerta marca el camino de vuelta a casa.']
    },
    fuenteclara: {
      mira: ['En Fuenteclara está Bruno, el herrero. Lleva cobre y carbón de las galerías para forjar mejores picos.', 'El Manantial de las Luciérnagas está en el centro de la plaza: agua gratis para el camino.'],
      rilo: ['Nara cuida las abejas y Teo patrulla el bosque. Fuenteclara es tranquila, ideal para descansar.', 'Hay leña junto al taller de Bruno; puede servirte para fabricar herramientas.'],
      savia: ['Desde Fuenteclara, el camino vuelve a la aldea. Las luciérnagas del manantial brillan al anochecer.', 'Las abejas de Nara vuelan entre los prados; por aquí todo huele a miel.']
    },
    mirador: {
      mira: ['En el Mirador, Lina puede armarte la pala o coser la mochila grande. Pide madera en el aserradero.', 'Cata pesca en las lagunas y Nube cuida los jardines de la pradera.'],
      rilo: ['El Pozo del Mirador tiene agua para llenar la cantimplora antes de seguir explorando.', 'Desde la pradera se ven las montañas del este; el aire huele a pino y hierba alta.'],
      savia: ['La pradera del Mirador es perfecta para saltar y ver el valle desde lejos con el Eco.', 'Nube dice que las flores se abren mejor cuando la pradera amanece despejada.']
    },
    'puerto-bruma': {
      mira: ['Marina, la cocinera de Puerto Bruma, prepara pan de miel que ayuda a recuperar vida en los viajes largos.', 'Iker pesca cerca del manantial y Bruma cuida el jardín brumoso de la plaza.'],
      rilo: ['El Manantial de la Bruma está en la plaza de Puerto Bruma. Llena agua aquí antes de cruzar el valle.', 'La bruma baja del mar en las mañanas; sigue el camino de piedra para no perderte.'],
      savia: ['Puerto Bruma es el pueblo más apartado del suroeste. Si llegaste hasta aquí, el mapa ya te conoce.', 'Desde la plaza se oye el agua de la Bruma; es un buen sitio para descansar un rato.']
    },
    'alto-pino': {
      mira: ['Alto Pino está entre pinos altos y cuevas. Pino patrulla el bosque y Alba cuida las colmenas.', 'Hay leña junto a las casas de Alto Pino; llévala a un taller para fabricar herramientas.'],
      rilo: ['El Pozo de los Pinos tiene agua fresca. Con la Marea llegarás aquí nadando más rápido por las lagunas.', 'Las montañas de Alto Pino guardan cuevas: entra por los senderos en espiral.'],
      savia: ['Entre los pinos de Alto Pino se escucha el Eco mejor que en ningún otro pueblo.', 'Alba dice que las abejas de aquí prefieren las flores altas, cerca de las copas.']
    },
    vallequieto: {
      mira: ['En Vallequieto, Sela es carpintera: puede armarte la pala y la mochila de viaje.', 'Quieta hornea pan y Río lleva las cartas; es el pueblo más tranquilo del valle.'],
      rilo: ['La Fuente Quieta está en la plaza de Vallequieto. Su agua es calma y siempre está fresca.', 'Desde Vallequieto, el camino del este regresa a la aldea siguiendo las farolas.'],
      savia: ['Vallequieto huele a pan recién hecho y madera de pino. Sela guarda leña junto a su taller.', 'Río dice que las cartas llegan a todos los pueblos si se sigue el camino de piedra.']
    }
  };

  function getFollowerPlaceLine(villager) {
    const place = getCurrentPlace();
    const key = FOLLOWER_NAMES[villager.followerIndex]?.toLowerCase();
    const lines = FOLLOWER_PLACE_LINES[place.id]?.[key] || FOLLOWER_PLACE_LINES.aldea[key] || [];
    if (!lines.length) return '';
    const index = Math.abs(Math.floor(worldTimeSeconds / 7 + villager.aiSeed + villager.dialogueVisits)) % lines.length;
    const rawLine = lines[index];
    const firstWord = rawLine.split(' ')[0].replace(/[^A-Za-zÁÉÍÓÚÜÑáéíóúüñ]/g, '');
    const properNouns = ['Marina', 'Iker', 'Bruma', 'Bruno', 'Nara', 'Teo', 'Lina', 'Cata', 'Nube', 'Pino', 'Alba', 'Sela', 'Quieta', 'Río', 'Fuenteclara', 'Puerto', 'Alto', 'Vallequieto', 'Mirador'];
    const loweredFirst = properNouns.includes(firstWord) ? rawLine : `${rawLine.charAt(0).toLowerCase()}${rawLine.slice(1)}`;
    return `${place.id === 'aldea' ? 'En la aldea' : `Aquí en ${place.name}`}, ${loweredFirst}`;
  }

  function getFollowerHint(villager) {
    const story = getStoryState();
    const place = getCurrentPlace();
    const quest = getQuestState();
    const placeHint = place.id === 'aldea'
      ? 'La plaza y la fuente son el mejor punto para orientarte antes de salir por un camino.'
      : `En ${place.name} hay agua en ${place.waterName || 'la plaza del pueblo'} y vecinos que pueden ayudarte.`;
    const questHint = quest.target?.label
      ? `Tu destino ahora es ${quest.target.label}; sigue la marca dorada en el mapa.`
      : !quest.accepted && quest.stage < quest.total
        ? 'Acepta un encargo con Don Tacho en la aldea para tener un destino claro en el mapa.'
        : 'Sin encargo pendiente, explora y descubre los pueblos que faltan en tu mapa.';
    return `${placeHint} ${story.nextHint} ${questHint}`;
  }

  function updateVillagers(dt) {
    if (socialConversationOpen || inputPaused) return;
    villagers.forEach(villager => {
      if (villager.followerIndex !== undefined) return;
      if (worldTimeSeconds >= villager.thinkAt) {
        const gameMinutes = (360 + worldTimeSeconds * 3) % 1440;
        const hour = gameMinutes / 60;
        const choice = Math.floor(worldTimeSeconds / 10 + villager.aiSeed);
        const routines = {
          jardinera: ['cuidando las flores', 0.42], cartero: ['repartiendo cartas', 1.1], pescador: ['buscando la laguna', 0.38],
          panadera: ['llevando pan caliente', 0.48], apicultora: ['revisando las colmenas', 0.4], guardabosques: ['patrullando el sendero', 0.8],
          comerciante: ['atendiendo el puesto', 0.24], 'vendedor-comida': ['preparando la cocina', 0.22]
        };
        const routine = routines[villager.role] || ['paseando', 0.86];
        if (weather.type === 'tornado') {
          villager.activity = 'buscando refugio'; villager.speed = villager.baseSpeed * 0.34;
        } else if (weather.type === 'rain') {
          villager.activity = 'resguardándose'; villager.speed = villager.baseSpeed * 0.38;
        } else if (hour >= 21 || hour < 6) {
          villager.activity = 'descansando'; villager.speed = villager.baseSpeed * 0.2;
        } else if (hour >= 7 && hour < 19 && choice % 7 === 0) {
          villager.activity = 'tomando un respiro'; villager.speed = 0;
          villager.pauseUntil = worldTimeSeconds + 2.2 + (choice % 3) * 0.55;
          villager.thinkAt = villager.pauseUntil;
        } else {
          villager.activity = hour >= 8 && hour < 17 ? routine[0] : 'paseando';
          villager.speed = villager.baseSpeed * (hour >= 8 && hour < 17 ? routine[1] : 0.9);
        }
        villager.travelSign = choice % 5 === 0 ? -1 : 1;
        if (worldTimeSeconds >= villager.pauseUntil) villager.thinkAt = worldTimeSeconds + 8 + (choice % 5) * 2;
      }
      if (villager.pauseUntil && worldTimeSeconds >= villager.pauseUntil) { villager.pauseUntil = 0; villager.speed = villager.baseSpeed * 0.82; }
      villager.distance = (villager.distance + villager.speed * dt * villager.travelSign + villager.total) % villager.total;
      let distance = villager.distance;
      let segment = 0;
      while (segment < villager.lengths.length - 1 && distance > villager.lengths[segment]) {
        distance -= villager.lengths[segment]; segment += 1;
      }
      const a = villager.route[segment];
      const b = villager.route[(segment + 1) % villager.route.length];
      const length = villager.lengths[segment] || 1;
      const t = distance / length;
      const dx = b[0] - a[0]; const dz = b[1] - a[1];
      villager.person.position.set(a[0] + dx * t, 0, a[1] + dz * t);
      villager.collider.x = villager.person.position.x; villager.collider.z = villager.person.position.z;
      villager.person.rotation.y = dampAngle(villager.person.rotation.y, Math.atan2(dx, dz), 8, dt);
      const stride = reduceMotion || villager.speed < villager.baseSpeed * 0.25 ? 0 : Math.sin(villager.distance * 4.1 + villager.phase) * 0.42;
      villager.person.children[0].position.y = 0.62 + Math.abs(stride) * 0.06;
      villager.armGroups.forEach(({ arm, side }) => { arm.rotation.x = stride * side * 0.7; arm.rotation.z = side * -0.08; });
      villager.legGroups.forEach(({ leg, side }) => { leg.rotation.x = -stride * side * 0.62; });
    });
  }

  function makeFireflies() {
    for (let i = 0; i < 18; i += 1) {
      const material = new THREE.MeshBasicMaterial({ color: i % 3 === 0 ? 0xffdb91 : 0xc2e1bb, transparent: true, opacity: 0.75 });
      const dot = addMesh(new THREE.SphereGeometry(0.045 + (i % 3) * 0.01, 6, 5), material, world, false);
      const x = Math.sin(i * 13.7) * (5 + i % 5 * 1.2);
      const z = Math.cos(i * 8.9) * (5 + i % 4 * 1.3);
      dot.position.set(x, 0.65 + (i % 4) * 0.28, z);
      const glow = makeGlowSprite(i % 3 === 0 ? '#f8d38d' : '#c4e3c4', 0.58);
      glow.position.copy(dot.position); world.add(glow);
      fireflies.push({ dot, glow, origin: dot.position.clone(), phase: i * 1.77 });
    }
  }

  function makeTerrainCircleGeometry(centerX, centerZ, radiusX, radiusZ) {
    const geometry = new THREE.CircleGeometry(1, 72);
    const positions = geometry.getAttribute('position'); const uv = geometry.getAttribute('uv');
    for (let i = 0; i < uv.count; i += 1) {
      const worldX = centerX + positions.getX(i) * radiusX;
      const worldZ = centerZ - positions.getY(i) * radiusZ;
      uv.setXY(i, (worldX + 84) / 168, (worldZ + 84) / 168);
    }
    uv.needsUpdate = true;
    return geometry;
  }

  function makeLake({ x, z, rx, rz, name }) {
    const lakeGroup = new THREE.Group(); lakeGroup.position.set(x, 0, z); world.add(lakeGroup);
    const shoreMaterial = new THREE.MeshStandardMaterial({ color: 0xd2d1ac, map: pastureTexture, roughness: 1, flatShading: true });
    const shore = addMesh(makeTerrainCircleGeometry(x, z, rx + 1.45, rz + 1.45), shoreMaterial, lakeGroup, false);
    shore.rotation.x = -Math.PI / 2; shore.scale.set(rx + 1.45, rz + 1.45, 1); shore.position.y = -0.024;
    const water = addMesh(new THREE.CircleGeometry(1, 72), waterMat, lakeGroup, false);
    water.rotation.x = -Math.PI / 2; water.scale.set(rx * 0.9, rz * 0.9, 1); water.position.y = 0.035;
    const ripples = [];
    [1.7, 3.1, 4.4, 6.2].forEach((radius, index) => {
      const ripple = addMesh(new THREE.TorusGeometry(radius, 0.035, 5, 48), new THREE.MeshBasicMaterial({ color: 0xd4ead0, transparent: true, opacity: 0.24, depthWrite: false }), lakeGroup, false);
      ripple.rotation.x = -Math.PI / 2; ripple.scale.set(1, 0.74, 1); ripple.position.y = 0.052 + index * 0.001;
      ripples.push({ ripple, phase: index * 1.8 + x * 0.05 });
    });
    const lilyMaterial = mat(0x527d66); const floating = [];
    for (let i = 0; i < 6; i += 1) {
      const angle = i * 2.39996 + x * 0.08;
      const px = Math.cos(angle) * rx * (0.35 + (i % 3) * 0.09); const pz = Math.sin(angle) * rz * (0.34 + (i % 2) * 0.12);
      const pad = addMesh(new THREE.CircleGeometry(0.42 + (i % 2) * 0.07, 10), lilyMaterial, lakeGroup, false);
      pad.rotation.x = -Math.PI / 2; pad.scale.set(1, 0.72, 1); pad.position.set(px, 0.061, pz);
      const bloom = addMesh(new THREE.SphereGeometry(0.095, 7, 5), flowerMats[i % flowerMats.length], lakeGroup, false);
      bloom.position.set(px + 0.08, 0.14, pz - 0.03);
      floating.push({ pad, bloom, phase: i * 1.37 + x * 0.04, x: px, z: pz });
    }
    const shoreRockMats = [0x858a78, 0x9a927e, 0x74867f].map(color => mat(color));
    for (let i = 0; i < 7; i += 1) {
      const angle = i * 2.39996 + x * 0.19;
      const px = Math.cos(angle) * (rx + 0.62); const pz = Math.sin(angle) * (rz + 0.62);
      const stone = addMesh(new THREE.DodecahedronGeometry(0.43 + (i % 3) * 0.09, 0), shoreRockMats[i % shoreRockMats.length], lakeGroup, false);
      stone.position.set(px, 0.17, pz); stone.scale.set(1.24, 0.66, 0.95); stone.rotation.y = angle;
      addCircleCollider(x + px, z + pz, 0.43, true, 'solid', 0.9);
    }
    for (let i = 0; i < 8; i += 1) {
      const angle = i * Math.PI * 2 / 8 + x * 0.13;
      const px = Math.cos(angle) * (rx + 0.83); const pz = Math.sin(angle) * (rz + 0.83);
      const reed = new THREE.Group(); reed.position.set(px, 0, pz); lakeGroup.add(reed);
      for (let j = 0; j < 3; j += 1) {
        const lean = (j - 1) * 0.19;
        const stalk = addMesh(new THREE.CylinderGeometry(0.025, 0.038, 0.82 + j * 0.12, 5), mat(0x557c63), reed, false);
        stalk.position.set(lean, 0.42 + j * 0.06, (j - 1) * 0.12); stalk.rotation.z = -lean * 0.6;
        const cattail = addMesh(new THREE.SphereGeometry(0.055, 6, 5), mat(0x765a44), reed, false);
        cattail.scale.set(0.7, 1.9, 0.7); cattail.position.set(lean * 1.3, 0.86 + j * 0.06, (j - 1) * 0.12);
      }
      addCircleCollider(x + px, z + pz, 0.3, true, 'solid', 1.25);
    }
    const underwater = new THREE.Group(); underwater.visible = false; lakeGroup.add(underwater);
    const lakeBed = addMesh(new THREE.CircleGeometry(1, 64), mat(0x69978b), underwater, false);
    lakeBed.rotation.x = -Math.PI / 2; lakeBed.scale.set(rx * 0.7, rz * 0.68, 1); lakeBed.position.y = -0.045;
    const underwaterRockMats = [0x789c90, 0x9db9a7, 0x708f8a].map(color => mat(color));
    for (let i = 0; i < 9; i += 1) {
      const angle = i * 2.39996 + z * 0.07; const radius = 0.25 + (i % 4) * 0.13;
      const rock = addMesh(new THREE.DodecahedronGeometry(radius, 0), underwaterRockMats[i % underwaterRockMats.length], underwater, false);
      rock.position.set(Math.cos(angle) * rx * 0.58, -0.035 + (i % 3) * 0.012, Math.sin(angle) * rz * 0.54);
      rock.scale.set(1.4, 0.64, 0.95);
    }
    const plantMats = [0x70b58e, 0x8acb9d, 0x55a9a4].map(color => mat(color));
    for (let i = 0; i < 10; i += 1) {
      const angle = i * 2.39996 + x * 0.11; const px = Math.cos(angle) * rx * 0.43; const pz = Math.sin(angle) * rz * 0.43;
      const height = 0.16 + (i % 3) * 0.035;
      const stalk = addMesh(new THREE.CylinderGeometry(0.035, 0.07, height, 6), plantMats[i % plantMats.length], underwater, false);
      stalk.position.set(px, -0.065 + height * 0.5, pz);
      for (let leafIndex = 0; leafIndex < 3; leafIndex += 1) {
        const leaf = addMesh(new THREE.ConeGeometry(0.13, 0.24 + (leafIndex % 2) * 0.06, 5), plantMats[(i + leafIndex) % plantMats.length], underwater, false);
        leaf.position.set(px + (leafIndex - 1) * 0.13, -0.035 + leafIndex * 0.015, pz + (leafIndex % 2 ? 0.1 : -0.08));
        leaf.rotation.z = (leafIndex - 1) * 0.52; leaf.rotation.x = (leafIndex - 1) * 0.34;
      }
    }
    const fishGroups = [];
    const fishColors = [0xeab779, 0x93c9bd, 0xd18d87, 0xc8c88e];
    for (let i = 0; i < 7; i += 1) {
      const fish = new THREE.Group(); underwater.add(fish);
      const body = addMesh(new THREE.SphereGeometry(0.18, 10, 7), mat(fishColors[i % fishColors.length]), fish, false); body.scale.set(1.55, 0.72, 0.72);
      const tail = addMesh(new THREE.ConeGeometry(0.12, 0.26, 4), mat(fishColors[i % fishColors.length]), fish, false); tail.position.x = -0.34; tail.rotation.z = Math.PI / 2;
      const eye = addMesh(new THREE.SphereGeometry(0.027, 5, 4), new THREE.MeshBasicMaterial({ color: 0x293b41 }), fish, false); eye.position.set(0.16, 0.04, 0.105);
      fish.scale.setScalar(1.65);
      fishGroups.push({ fish, phase: i * 1.28 + x * 0.06, radiusX: rx * (0.24 + (i % 3) * 0.12), radiusZ: rz * (0.22 + (i % 2) * 0.14), depth: -0.018 - (i % 3) * 0.018, speed: 0.7 + (i % 4) * 0.14 });
    }
    const label = makeLabel(name, '#f6efd9'); label.position.set(0, 2.1, -(rz + 1.8)); lakeGroup.add(label);
    const lake = { x, z, rx: rx * 0.9, rz: rz * 0.9, name, group: lakeGroup, water, ripples, floating, underwater, fishGroups, surfaceY: 0.035, bottomY: -2.35 };
    lakes.push(lake);
    for (let i = 0; i < 3; i += 1) {
      const bubbleMat = new THREE.MeshBasicMaterial({ color: 0xc2ece2, transparent: true, opacity: 0.72, depthWrite: false });
      const bubble = addMesh(new THREE.SphereGeometry(0.09 + i * 0.025, 8, 6), bubbleMat, world, false);
      bubble.visible = false; diveBubbles.push({ bubble, phase: i * 2.1 });
    }
    return lake;
  }

  function makeFootRipplePool() {
    for (let i = 0; i < 10; i += 1) {
      const material = new THREE.MeshBasicMaterial({ color: 0xd9f4e7, transparent: true, opacity: 0, depthWrite: false });
      const mesh = addMesh(new THREE.TorusGeometry(0.2, 0.018, 4, 18), material, world, false);
      mesh.rotation.x = -Math.PI / 2; mesh.visible = false;
      footRipples.push({ mesh, material, life: 1, duration: 0.58 });
    }
  }

  function spawnWaterRipple(direction) {
    if (!activeLake || diving || !footRipples.length) return;
    const ripple = footRipples.shift(); footRipples.push(ripple);
    const sideX = -direction.z * 0.18; const sideZ = direction.x * 0.18;
    ripple.mesh.position.set(player.position.x + sideX, activeLake.surfaceY + 0.07, player.position.z + sideZ);
    ripple.mesh.scale.setScalar(0.42); ripple.material.opacity = 0.62; ripple.life = 0; ripple.mesh.visible = true;
  }

  function makeWeatherVisuals() {
    const rainGeometry = new THREE.BoxGeometry(0.025, 0.72, 0.025);
    const rainMaterial = new THREE.MeshBasicMaterial({ color: 0xc7e3ed, transparent: true, opacity: 0.54, depthWrite: false });
    const rainMesh = new THREE.InstancedMesh(rainGeometry, rainMaterial, 112);
    rainMesh.frustumCulled = false; rainMesh.visible = false; rainMesh.castShadow = false; world.add(rainMesh);
    const dummy = new THREE.Object3D();
    for (let i = 0; i < 112; i += 1) {
      rainDrops.push({ x: Math.sin(i * 12.3) * 19, y: 2 + ((i * 7.91) % 16), z: Math.cos(i * 9.1) * 19, speed: 10 + (i % 7) * 1.3 });
      dummy.position.set(rainDrops[i].x, rainDrops[i].y, rainDrops[i].z); dummy.updateMatrix(); rainMesh.setMatrixAt(i, dummy.matrix);
    }
    rainMesh.instanceMatrix.needsUpdate = true;

    const group = new THREE.Group(); group.visible = false; world.add(group);
    const funnelMaterial = new THREE.MeshStandardMaterial({ color: 0xb6a58c, roughness: 1, transparent: true, opacity: 0.2, depthWrite: false, side: THREE.DoubleSide });
    const funnel = addMesh(new THREE.ConeGeometry(2.6, 12, 12, 1, true), funnelMaterial, group, false); funnel.position.y = 6; funnel.rotation.x = Math.PI;
    const ringMaterials = [0x988974, 0xc0ad91, 0xa99b86, 0xd0bc9b, 0x9b8d7a, 0xc4b394].map(color => new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.46, depthWrite: false }));
    const rings = [];
    [2.35, 2.03, 1.68, 1.34, 0.99, 0.63].forEach((radius, i) => {
      const ring = addMesh(new THREE.TorusGeometry(radius, 0.055, 5, 18), ringMaterials[i], group, false);
      ring.rotation.x = Math.PI / 2; ring.position.y = 0.8 + i * 1.72; rings.push(ring);
    });
    const bitMaterial = new THREE.MeshBasicMaterial({ color: 0xd9c7a3, transparent: true, opacity: 0.58, depthWrite: false });
    const bits = new THREE.InstancedMesh(new THREE.SphereGeometry(0.12, 5, 4), bitMaterial, 30);
    bits.instanceMatrix.setUsage(THREE.DynamicDrawUsage); group.add(bits);
    tornadoBits.push({ group, rings, bits, material: bitMaterial });
    return { rainMesh, rainMaterial, tornado: tornadoBits[0] };
  }

  let weatherVisuals = null;

  function updateEnvironment(dt, now) {
    worldTimeSeconds += dt;
    const timeMinutes = (360 + worldTimeSeconds * 3) % 1440;
    const phase = (worldTimeSeconds % DAY_CYCLE_SECONDS) / DAY_CYCLE_SECONDS;
    const segment = Math.min(3, Math.floor(phase * 4));
    const blend = (phase * 4) - segment;
    const daylight = Math.max(0, Math.sin(phase * Math.PI * 2));
    currentDaylight = daylight;
    if (!mineMode) {
      scene.background.copy(skyStops[segment]).lerp(skyStops[segment + 1], blend);
      scene.fog.color.copy(fogStops[segment]).lerp(fogStops[segment + 1], blend);
    }
    ambient.intensity = 0.38 + daylight * 1.28;
    sun.intensity = 0.12 + daylight * 1.92;
    sun.color.copy(new THREE.Color(0x9eafd6)).lerp(new THREE.Color(0xffd3a1), daylight * 0.62);

    if (weather.type !== 'clear' && worldTimeSeconds >= weather.until) {
      const ended = weather.type;
      weather = { type: 'clear', nextAt: worldTimeSeconds + 82 + Math.random() * 68, until: 0, x: 0, z: 0, seed: weather.seed + 1 };
      onStatus(ended === 'rain' ? 'La lluvia se ha despejado.' : 'El tornado se aleja de la aldea.');
    }
    if (weather.type === 'clear' && worldTimeSeconds >= weather.nextAt) {
      const type = Math.random() < 0.2 ? 'tornado' : 'rain';
      const duration = type === 'tornado' ? 16 : 18 + Math.random() * 10;
      weather = { type, nextAt: 0, until: worldTimeSeconds + duration, x: player.position.x + 23, z: player.position.z - 22, seed: weather.seed + 1 };
      onSound(type === 'tornado' ? 'wind-start' : 'rain-start');
      onStatus(type === 'tornado' ? '¡Se acerca un tornado por el borde del pueblo!' : 'Una lluvia suave cae sobre la aldea.');
    }

    if (weatherVisuals) {
      const isRain = weather.type === 'rain';
      const isTornado = weather.type === 'tornado';
      weatherVisuals.rainMesh.visible = isRain;
      weatherVisuals.tornado.group.visible = isTornado;
      if (isRain) {
        const dummy = new THREE.Object3D();
        rainDrops.forEach((drop, i) => {
          if (!reduceMotion) drop.y -= drop.speed * dt;
          if (drop.y < -1) { drop.y = 16 + (i % 5); drop.x = Math.sin(now * 0.0002 + i * 1.7) * 19; drop.z = Math.cos(now * 0.00017 + i * 1.2) * 19; }
          dummy.position.set(player.position.x + drop.x, drop.y, player.position.z + drop.z);
          dummy.rotation.z = reduceMotion ? 0 : -0.1;
          dummy.updateMatrix(); weatherVisuals.rainMesh.setMatrixAt(i, dummy.matrix);
        });
        weatherVisuals.rainMesh.instanceMatrix.needsUpdate = true;
      }
      if (isTornado) {
        const elapsed = weather.until - worldTimeSeconds;
        const tornado = weatherVisuals.tornado;
        tornado.group.position.set(weather.x + Math.sin(elapsed * 0.32) * 7, 0, weather.z + Math.cos(elapsed * 0.22) * 4);
        if (!reduceMotion) tornado.group.rotation.y += dt * 1.5;
        tornado.rings.forEach((ring, i) => { ring.rotation.z = reduceMotion ? 0 : now * 0.0008 * (i % 2 ? -1 : 1); });
        const dummy = new THREE.Object3D();
        for (let i = 0; i < 30; i += 1) {
          const t = (i / 30 + now * 0.00028) % 1;
          const y = 0.55 + t * 10.6;
          const radius = 2.4 * (1 - t) + 0.18;
          const angle = t * Math.PI * 14 + i * 2.4;
          dummy.position.set(Math.cos(angle) * radius, y, Math.sin(angle) * radius);
          dummy.scale.setScalar(0.65 + (i % 4) * 0.16); dummy.updateMatrix(); tornado.bits.setMatrixAt(i, dummy.matrix);
        }
        tornado.bits.instanceMatrix.needsUpdate = true;
      }
    }

    if (now >= nextEnvironmentNotice) {
      const hours = Math.floor(timeMinutes / 60);
      const minutes = Math.floor(timeMinutes % 60);
      const clock = `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
      const sky = hours >= 6 && hours < 18 ? (daylight < 0.28 ? (hours < 12 ? 'Amanecer' : 'Atardecer') : 'Día') : 'Noche';
      const weatherLabel = weather.type === 'rain' ? 'Lluvia' : weather.type === 'tornado' ? 'Tornado' : 'Despejado';
      onEnvironment({ clock, sky, weather: weatherLabel, weatherType: weather.type, daylight, worldTimeSeconds });
      nextEnvironmentNotice = now + 1000;
    }
  }

  function findLakeAt(x, z) {
    return lakes.find(lake => {
      const dx = (x - lake.x) / lake.rx; const dz = (z - lake.z) / lake.rz;
      return dx * dx + dz * dz < 0.9;
    }) || null;
  }

  function notifyWaterState() {
    onWaterState({ swimming: Boolean(activeLake), diving, lakeName: activeLake?.name || '' });
  }

  function updateWaterMode(now = performance.now()) {
    if (mineMode) {
      activeLake = null;
      diving = false;
      return null;
    }
    const nextLake = findLakeAt(player.position.x, player.position.z);
    if (nextLake !== activeLake) {
      const leftWater = Boolean(activeLake) && !nextLake;
      activeLake = nextLake;
      diving = false;
      if (activeLake) { running = false; jumpHeight = 0; jumpElapsed = JUMP_DURATION; }
      if (activeLake) {
        onSound('splash');
        onStatus(`Llegaste a ${activeLake.name}. Ahora puedes nadar y bucear.`);
      } else if (leftWater) {
        onSound('surface');
        onStatus('Saliste del agua.');
      }
      notifyWaterState();
    }
    if (diving && now >= diveUntil) {
      diving = false;
      onSound('surface');
      onStatus('Vuelves a la superficie.');
      notifyWaterState();
    }
    return activeLake;
  }

  function toggleDive() {
    if (!activeLake) return false;
    diving = !diving;
    if (diving) {
      diveUntil = performance.now() + (keysFound[1] ? DIVE_DURATION_MS * 1.9 : DIVE_DURATION_MS);
      onSound('dive');
      onStatus(keysFound[1] ? 'La Llave de la Marea te deja bucear mucho más tiempo. Pulsa otra vez para subir.' : 'Te sumerges en el lago. Pulsa otra vez para subir.');
    } else {
      onSound('surface');
      onStatus('Volviste a la superficie.');
    }
    notifyWaterState();
    return true;
  }

  function makeMountainPine(x, z, scale = 1, phase = 0, groundY = 0) {
    const tree = new THREE.Group(); tree.position.set(x, groundY, z); tree.scale.setScalar(scale); world.add(tree);
    addCircleCollider(x, z, 0.76 * scale, true, 'solid', 3.05 * scale, groundY);
    const trunk = addMesh(new THREE.CylinderGeometry(0.15, 0.23, 1.2, 7), mat(0x62574e), tree, false);
    trunk.position.y = 0.6; addTreeOutline(trunk);
    const tiers = [
      { radius: 0.92, height: 1.45, y: 1.05, color: 0x476b62 },
      { radius: 0.72, height: 1.3, y: 1.73, color: 0x5d8070 },
      { radius: 0.52, height: 1.16, y: 2.31, color: 0x74907b }
    ];
    tiers.forEach((tier, i) => {
      const foliage = addMesh(new THREE.ConeGeometry(tier.radius, tier.height, 7, 1), mat(tier.color), tree, false);
      foliage.position.y = tier.y; foliage.rotation.y = phase + i * 0.31; addTreeOutline(foliage);
      if (i === 2 && Math.sin(phase) > -0.25) {
        const snow = addMesh(new THREE.ConeGeometry(tier.radius * 0.28, tier.height * 0.25, 7, 1), mat(0xd5d6c7), tree, false);
        snow.position.set(0, tier.y + tier.height * 0.34, 0.08); snow.rotation.y = phase + 0.18;
      }
    });
    trees.push({ tree, phase: phase + x * 0.02, baseX: 0, baseZ: 0, windScale: 0.45 });
  }

  function makeCaveEntrance(cave) {
    const entrance = new THREE.Group(); entrance.position.set(cave.x, cave.y || 0, cave.z); entrance.rotation.y = cave.rotation; world.add(entrance);
    cave.key = `cave-${String(cave.index + 1).padStart(2, '0')}`;
    cave.isCave = true;
    cave.heading = Number.isFinite(cave.rotation) ? cave.rotation : 0;
    addMapFeature({ id: cave.key, kind: 'cave', x: cave.x, z: cave.z, halfX: cave.openingRadius, halfZ: cave.openingRadius, color: '#526e72', label: `Cueva ${String(cave.index + 1).padStart(2, '0')}` });
    const dark = new THREE.MeshBasicMaterial({ color: 0x151b27, side: THREE.DoubleSide });
    const stone = mat(cave.tint, 1);
    const opening = addMesh(new THREE.CircleGeometry(1.42, 28), dark, entrance, false); opening.position.set(0, 1.28, 0.13);
    const arch = addMesh(new THREE.TorusGeometry(1.4, 0.36, 8, 22, Math.PI), stone, entrance); arch.position.set(0, 1.3, 0.06);
    [-1.47, 1.47].forEach((x, i) => {
      const rock = addMesh(new THREE.DodecahedronGeometry(0.52 + i * 0.08, 0), stone, entrance);
      rock.position.set(x, 0.5, 0.1); rock.scale.set(1.1, 1.55, 0.86);
    });
    const crystalColors = [0x81c4b4, 0x9a9bd0, 0xd3af76];
    for (let i = 0; i < 3; i += 1) {
      const crystalMat = new THREE.MeshStandardMaterial({ color: crystalColors[(i + cave.index) % crystalColors.length], emissive: 0x315a63, emissiveIntensity: 0.34, roughness: 0.38 });
      const crystal = addMesh(new THREE.ConeGeometry(0.16 + (i % 2) * 0.05, 0.72 + (i % 3) * 0.14, 5), crystalMat, entrance, false);
      crystal.position.set(-0.48 + i * 0.46, 0.44, -0.15 - (i % 2) * 0.18); crystal.rotation.z = (i - 1) * 0.14;
    }
    const label = makeLabel(`Cueva ${String(cave.index + 1).padStart(2, '0')}`, '#f6e7c8');
    label.position.set(0, 3.14, 0.04); label.scale.set(2.1, 0.58, 1); entrance.add(label);
    cave.group = entrance;
  }

  function makeExcavationSite() {
    // Un único letrero orienta al jugador; los hoyos aparecen donde realmente excava.
    const sign = new THREE.Group(); sign.position.set(digZone.x + 2.8, 0, digZone.z + 0.4); world.add(sign);
    const post = addMesh(new THREE.CylinderGeometry(0.07, 0.1, 1.85, 6), mat(0x775d47), sign); post.position.y = 0.92;
    const board = addMesh(new THREE.BoxGeometry(1.35, 0.48, 0.12), mat(0x9b7959), sign); board.position.y = 1.88;
    const label = makeLabel('Excava aquí', '#f8e8c3'); label.position.set(0, 2.4, 0); label.scale.set(1.55, 0.42, 1); sign.add(label);
    addCircleCollider(digZone.x + 2.8, digZone.z + 0.4, 0.2, true, 'solid', 2.1);
  }

  function sampleMountainSurface(x, z) {
    let highest = 0;
    let dominant = null;
    for (const mountain of mountainMapPoints) {
      const dx = x - mountain.x;
      const dz = z - mountain.z;
      const angle = Math.atan2(dz, dx);
      const rim = 1 + 0.035 * Math.sin(angle * 3 + mountain.phase) + 0.02 * Math.cos(angle * 5 - mountain.phase * 0.7);
      const distance = Math.hypot(dx, dz);
      const normalized = distance / (mountain.hillRadius * rim);
      if (normalized >= 1) continue;
      const main = mountain.hillHeight * Math.pow(1 - normalized, 1.2);
      const sideOne = Math.hypot(dx + mountain.hillRadius * 0.43, dz - mountain.hillRadius * 0.15);
      const sideTwo = Math.hypot(dx - mountain.hillRadius * 0.28, dz + mountain.hillRadius * 0.34);
      const lobeOne = sideOne < mountain.hillRadius * 0.5
        ? mountain.hillHeight * 0.74 * Math.pow(1 - sideOne / (mountain.hillRadius * 0.5), 1.18)
        : 0;
      const lobeTwo = sideTwo < mountain.hillRadius * 0.43
        ? mountain.hillHeight * 0.7 * Math.pow(1 - sideTwo / (mountain.hillRadius * 0.43), 1.18)
        : 0;
      const baseHeight = Math.max(main, lobeOne, lobeTwo);
      const noise = (Math.sin(x * 0.11 + mountain.phase) + Math.cos(z * 0.095 - mountain.phase * 1.3)) * mountain.hillHeight * 0.012 * (1 - normalized);
      const height = Math.max(0, baseHeight + noise);
      if (height > highest) { highest = height; dominant = mountain; }
    }
    return { height: highest, mountain: dominant, relativeHeight: dominant ? highest / dominant.hillHeight : 0 };
  }

  function makeMountainLandscape() {
    if (!mountainMapPoints.length) return;
    const extent = mountain => mountain.hillRadius * 1.08;
    const minX = Math.min(...mountainMapPoints.map(mountain => mountain.x - extent(mountain)));
    const maxX = Math.max(...mountainMapPoints.map(mountain => mountain.x + extent(mountain)));
    const minZ = Math.min(...mountainMapPoints.map(mountain => mountain.z - extent(mountain)));
    const maxZ = Math.max(...mountainMapPoints.map(mountain => mountain.z + extent(mountain)));
    const spacing = 2;
    const columns = Math.ceil((maxX - minX) / spacing) + 1;
    const rows = Math.ceil((maxZ - minZ) / spacing) + 1;
    const positions = []; const uvs = []; const colors = []; const indices = [];
    const grassColor = new THREE.Color(0x839478);
    const snowColor = new THREE.Color(0xd8d9cc);
    const mountainColors = new Map(mountainMapPoints.map(mountain => [mountain, new THREE.Color(mountain.tint)]));
    const heights = new Float32Array(columns * rows);
    for (let row = 0; row < rows; row += 1) {
      const z = minZ + (maxZ - minZ) * row / (rows - 1);
      for (let column = 0; column < columns; column += 1) {
        const x = minX + (maxX - minX) * column / (columns - 1);
        const sample = sampleMountainSurface(x, z);
        const vertex = row * columns + column;
        heights[vertex] = sample.height;
        positions.push(x, sample.height, z);
        uvs.push(x / 9, z / 9);
        const color = grassColor.clone();
        if (sample.mountain) {
          color.lerp(mountainColors.get(sample.mountain), THREE.MathUtils.smoothstep(sample.relativeHeight, 0.18, 0.78));
          if (sample.mountain.snow) color.lerp(snowColor, THREE.MathUtils.smoothstep(sample.relativeHeight, 0.78, 1.02) * 0.72);
          color.multiplyScalar(0.96 + 0.04 * Math.sin(x * 0.07 + z * 0.04));
        }
        colors.push(color.r, color.g, color.b);
      }
    }
    for (let row = 0; row < rows - 1; row += 1) {
      for (let column = 0; column < columns - 1; column += 1) {
        const a = row * columns + column;
        const b = a + columns;
        const c = a + 1;
        const d = b + 1;
        if (Math.max(heights[a], heights[b], heights[c], heights[d]) < 0.02) continue;
        indices.push(a, b, c, c, b, d);
      }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();
    const texture = watercolorTexture.clone();
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
    texture.repeat.set(1, 1);
    texture.anisotropy = MAX_ANISO;
    texture.needsUpdate = true;
    const terrain = addMesh(geometry, new THREE.MeshStandardMaterial({ color: 0xffffff, map: texture, vertexColors: true, roughness: 1, flatShading: true }), world);
    terrain.name = 'climbable-mountain-landscape';
  }

  function makeMountainTrail(mountain) {
    const points = [];
    for (let step = 0; step <= 20; step += 1) {
      const t = step / 20;
      const angle = mountain.phase + t * Math.PI * 4.35;
      const radius = mountain.hillRadius * (0.94 - 0.78 * t);
      const x = mountain.x + Math.cos(angle) * radius;
      const z = mountain.z + Math.sin(angle) * radius;
      points.push(new THREE.Vector3(x, getMountainHeightAt(x, z) + 0.085, z));
    }
    const curve = new THREE.CatmullRomCurve3(points, false, 'centripetal', 0.42);
    const segments = 112;
    const halfWidth = 1.02;
    const positions = [];
    const uvs = [];
    const indices = [];
    const samples = [];
    for (let i = 0; i <= segments; i += 1) {
      const t = i / segments;
      const point = curve.getPointAt(t);
      const tangent = curve.getTangentAt(t);
      const horizontalLength = Math.max(0.001, Math.hypot(tangent.x, tangent.z));
      const normalX = -tangent.z / horizontalLength;
      const normalZ = tangent.x / horizontalLength;
      const taper = 0.72 + Math.sin(Math.PI * t) * 0.28;
      const width = halfWidth * taper;
      const leftX = point.x + normalX * width;
      const leftZ = point.z + normalZ * width;
      const rightX = point.x - normalX * width;
      const rightZ = point.z - normalZ * width;
      positions.push(leftX, getMountainHeightAt(leftX, leftZ) + 0.09, leftZ, rightX, getMountainHeightAt(rightX, rightZ) + 0.09, rightZ);
      uvs.push(0, t * 16, 1, t * 16);
      samples.push({ x: point.x, z: point.z });
      if (i < segments) {
        const a = i * 2;
        indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
      }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();
    const trailTexture = watercolorTexture.clone();
    trailTexture.repeat.set(0.8, 8);
    trailTexture.needsUpdate = true;
    const path = addMesh(geometry, new THREE.MeshStandardMaterial({ color: 0x9d9274, map: trailTexture, roughness: 1, side: THREE.DoubleSide }), world, false);
    path.name = 'curved-mountain-trail';
    return { curve, samples, center: { x: mountain.x, z: mountain.z }, radius: mountain.hillRadius + 3, mountainIndex: mountain.mountainIndex };
  }

  function isNearMountainTrail(x, z, clearance = 2.1) {
    for (const trail of mountainTrails) {
      if (Math.hypot(x - trail.center.x, z - trail.center.z) > trail.radius) continue;
      for (let i = 0; i < trail.samples.length; i += 4) {
        const point = trail.samples[i];
        if ((x - point.x) ** 2 + (z - point.z) ** 2 < clearance ** 2) return true;
      }
    }
    return false;
  }

  function makeMountainGrass(mountains) {
    const capacity = mountains.length * 220;
    const patches = new THREE.InstancedMesh(makeGrassGeometry(), grassShader, capacity);
    patches.castShadow = false;
    patches.receiveShadow = false;
    const dummy = new THREE.Object3D();
    const hash = value => { const result = Math.sin(value) * 43758.5453; return result - Math.floor(result); };
    let count = 0;
    mountains.forEach((mountain, mountainIndex) => {
      for (let i = 0; i < 220; i += 1) {
        const seed = mountainIndex * 173.7 + i * 31.41;
        const angle = hash(seed + 5) * Math.PI * 2;
        const radius = mountain.hillRadius * (0.61 + hash(seed + 9) * 0.32);
        const x = mountain.x + Math.cos(angle) * radius;
        const z = mountain.z + Math.sin(angle) * radius;
        if (caves.some(cave => Math.hypot(x - cave.x, z - cave.z) < cave.openingRadius + 2.4)) continue;
        const sample = sampleMountainSurface(x, z);
        if (sample.height < 0.65 || sample.relativeHeight > 0.68 || isNearMountainTrail(x, z, 1.65)) continue;
        dummy.position.set(x, sample.height - 0.015, z);
        dummy.rotation.set(0, angle + hash(seed + 14) * 2, 0);
        dummy.scale.setScalar(0.54 + hash(seed + 22) * 0.52);
        dummy.updateMatrix();
        patches.setMatrixAt(count, dummy.matrix);
        count += 1;
      }
    });
    patches.count = count;
    patches.instanceMatrix.needsUpdate = true;
    world.add(patches);
  }

  function makeMountainRange(peaks) {
    const mountains = peaks.map(({ x, z, radius, height, tint = 0x87939a, snow = true, phase = 0 }, mountainIndex) => ({
      x, z, radius, height, tint, snow, phase, mountainIndex,
      hillRadius: radius * (1.82 + (mountainIndex % 3) * 0.07),
      hillHeight: height * (0.61 + (mountainIndex % 4) * 0.012)
    }));
    mountainMapPoints.push(...mountains);
    makeMountainLandscape();
    mountainTrails.push(...mountains.map(mountain => makeMountainTrail(mountain)));

    mountains.forEach((mountain, mountainIndex) => {
      const { x, z, radius, phase } = mountain;
      const radialLength = Math.max(1, Math.hypot(x, z));
      const caveIndex = caves.length;
      if (mountainIndex % 3 === 0) {
        const cave = {
          id: `cave-${caveIndex}`, index: caveIndex, mountainIndex,
          x: x + (x / radialLength) * radius * 1.12,
          z: z + (z / radialLength) * radius * 1.12,
          rotation: Math.atan2(x, z), openingRadius: 2.35,
          tint: mountainIndex % 2 ? 0x69777c : 0x80877e, resourceTaken: false
        };
        if (isCaveOutsideTown(cave.x, cave.z)) {
          cave.y = getMountainHeightAt(cave.x, cave.z);
          caves.push(cave);
          makeCaveEntrance(cave);
        }
      }

      for (let i = 0; i < 4; i += 1) {
        const angle = phase + i * Math.PI * 0.5 + 0.22;
        const distance = mountain.hillRadius * (0.52 + (i % 2) * 0.11);
        const bx = x + Math.cos(angle) * distance;
        const bz = z + Math.sin(angle) * distance;
        if (caves.some(cave => Math.hypot(bx - cave.x, bz - cave.z) < cave.openingRadius + 2.2) || isNearMountainTrail(bx, bz, 2.4)) continue;
        const groundY = getMountainHeightAt(bx, bz);
        const boulderRadius = 0.2 + (i % 3) * 0.04;
        const boulder = addMesh(new THREE.DodecahedronGeometry(boulderRadius, 0), mountainBoulderMaterials[i], world, false);
        boulder.position.set(bx, groundY + 0.23, bz);
        boulder.scale.set(1.65, 1.05, 1.18);
        boulder.rotation.y = angle;
        addCircleCollider(bx, bz, boulderRadius * 1.45, true, 'solid', 1.35, groundY);
      }

      const treeCount = 7 + mountainIndex % 3;
      for (let treeIndex = 0; treeIndex < treeCount; treeIndex += 1) {
        const angle = phase + treeIndex * Math.PI * 2 / treeCount + 0.82;
        const distance = mountain.hillRadius * (0.42 + (treeIndex % 3) * 0.12);
        const tx = x + Math.cos(angle) * distance;
        const tz = z + Math.sin(angle) * distance;
        if (caves.some(cave => Math.hypot(tx - cave.x, tz - cave.z) < cave.openingRadius + 4.6) || isNearMountainTrail(tx, tz, 2.7)) continue;
        makeMountainPine(tx, tz, 0.82 + (treeIndex % 3) * 0.1, angle, getMountainHeightAt(tx, tz));
      }
    });
    makeMountainGrass(mountains);
  }

  function makeMountainMines() {
    [1, 10, 19, 27, 34].forEach((mountainIndex, index) => {
      const mountain = mountainMapPoints[mountainIndex];
      const trail = mountainTrails.find(entry => entry.mountainIndex === mountainIndex);
      if (!mountain || !trail?.samples?.length) return;
      const sample = trail.samples[Math.floor((trail.samples.length - 1) * 0.44)];
      const heading = Math.atan2(mountain.z - sample.z, mountain.x - sample.x);
      const site = {
        key: `mountain-${String(index + 1).padStart(2, '0')}`,
        x: sample.x, z: sample.z, phase: 'stone', hits: 0, stoneYield: 0,
        visual: null, tunnel: null, isMountainMine: true, mountainIndex, heading,
        veinType: mineralItems[index % mineralItems.length]
      };
      mountainMines.push(site);
      makeMineTunnel(site);
    });
  }

  function makeMountainWolf(x, z, index, mountain) {
    const wolf = new THREE.Group(); wolf.position.set(x, getMountainHeightAt(x, z), z); world.add(wolf);
    const fur = mat(index % 2 ? 0x6f716b : 0x79756c);
    const pale = mat(0xb4aa95);
    const dark = mat(0x443f3d);
    const body = addMesh(new THREE.DodecahedronGeometry(0.55, 1), fur, wolf, false); body.position.set(0, 0.61, -0.06); body.scale.set(1.05, 0.8, 1.34); addTreeOutline(body, 0.08, 1.018);
    const chest = addMesh(new THREE.SphereGeometry(0.34, 9, 7), pale, wolf, false); chest.position.set(0, 0.56, 0.35); chest.scale.set(0.82, 1, 0.72);
    const head = new THREE.Group(); head.position.set(0, 0.85, 0.62); wolf.add(head);
    const skull = addMesh(new THREE.DodecahedronGeometry(0.37, 1), fur, head, false); skull.scale.set(0.9, 0.9, 1.05); addTreeOutline(skull, 0.08, 1.018);
    const muzzle = addMesh(new THREE.ConeGeometry(0.19, 0.45, 6), pale, head, false); muzzle.rotation.x = Math.PI / 2; muzzle.position.set(0, -0.08, 0.36);
    const nose = addMesh(new THREE.SphereGeometry(0.09, 7, 5), dark, head, false); nose.position.set(0, -0.03, 0.57);
    [-1, 1].forEach(side => {
      const ear = addMesh(new THREE.ConeGeometry(0.14, 0.38, 5), dark, head, false); ear.position.set(side * 0.22, 0.31, -0.01); ear.rotation.z = side * -0.18;
      const eye = addMesh(new THREE.SphereGeometry(0.045, 6, 5), mat(0xd8b36d), head, false); eye.position.set(side * 0.18, 0.08, 0.29);
    });
    const tail = addMesh(new THREE.ConeGeometry(0.18, 0.82, 6), fur, wolf, false); tail.position.set(0, 0.66, -0.78); tail.rotation.x = -Math.PI / 2.7;
    const legs = [];
    [-1, 1].forEach(side => [-1, 1].forEach(front => {
      const leg = new THREE.Group(); leg.position.set(side * 0.3, 0.48, front * 0.37); wolf.add(leg);
      const shin = addMesh(new THREE.CylinderGeometry(0.085, 0.105, 0.46, 6), fur, leg, false); shin.position.y = -0.22;
      const paw = addMesh(new THREE.SphereGeometry(0.13, 7, 5), dark, leg, false); paw.position.set(0, -0.43, 0.06);
      legs.push({ leg, side: side * front });
    }));
    addMapFeature({ id: `wolf-${index}`, kind: 'animal', x, z, halfX: 0.48, halfZ: 0.48, color: '#a45746', label: 'Lobo de montaña' });
    const mapFeature = mapFeatures[mapFeatures.length - 1];
    mountainAnimals.push({ group: wolf, body, head, tail, legs, mountain, mapFeature, homeX: x, homeZ: z, phase: index * 1.37, patrolRadius: 3.4, attackAt: 0, warned: false, name: `Lobo de montaña ${index + 1}` });
  }

  function makeMountainAnimals() {
    [2, 8, 11, 17, 23, 29, 32, 35].forEach((mountainIndex, animalIndex) => {
      const mountain = mountainMapPoints[mountainIndex];
      if (!mountain) return;
      let x = mountain.x; let z = mountain.z;
      for (let attempt = 0; attempt < 12; attempt += 1) {
        const angle = mountain.phase + 0.63 + attempt * 0.71;
        const radius = mountain.hillRadius * 0.53;
        x = mountain.x + Math.cos(angle) * radius;
        z = mountain.z + Math.sin(angle) * radius;
        const nearCave = caves.some(cave => Math.hypot(x - cave.x, z - cave.z) < cave.openingRadius + 3);
        if (!nearCave && !isNearMountainTrail(x, z, 2.7)) break;
      }
      makeMountainWolf(x, z, animalIndex, mountain);
    });
  }

  function updateMountainAnimals(dt, now) {
    if (mineMode || homeMode || activeLake || socialConversationOpen || inputPaused) return;
    mountainAnimals.forEach(animal => {
      if (animal.defeated) return;
      const dx = player.position.x - animal.group.position.x;
      const dz = player.position.z - animal.group.position.z;
      const distance = Math.hypot(dx, dz);
      const onSameSlope = Math.abs(player.position.y - animal.group.position.y) < 3.2;
      const alert = distance < 9 && onSameSlope;
      if (alert && !animal.warned) { animal.warned = true; onSound('wolf-alert'); onStatus(`${animal.name} te ha visto. ¡Aléjate o salta!`); }
      if (!alert && distance > 11) animal.warned = false;
      let targetX; let targetZ;
      if (alert) {
        const targetDistance = Math.max(0.001, distance);
        targetX = animal.group.position.x + dx / targetDistance * Math.min(distance, 1.5);
        targetZ = animal.group.position.z + dz / targetDistance * Math.min(distance, 1.5);
      } else {
        animal.phase += dt * 0.36;
        targetX = animal.homeX + Math.cos(animal.phase) * animal.patrolRadius;
        targetZ = animal.homeZ + Math.sin(animal.phase * 0.82) * animal.patrolRadius;
      }
      const stepX = targetX - animal.group.position.x;
      const stepZ = targetZ - animal.group.position.z;
      const stepLength = Math.hypot(stepX, stepZ);
      if (stepLength > 0.03) {
        const speed = alert ? 1.42 : 0.82;
        const scale = Math.min(1, speed * dt / stepLength);
        const nextX = animal.group.position.x + stepX * scale;
        const nextZ = animal.group.position.z + stepZ * scale;
        const fromCenter = Math.hypot(nextX - animal.mountain.x, nextZ - animal.mountain.z);
        const ground = getMountainHeightAt(nextX, nextZ);
        if (fromCenter < animal.mountain.hillRadius * 0.91 && ground > 0.25) animal.group.position.set(nextX, ground, nextZ);
        animal.group.rotation.y = dampAngle(animal.group.rotation.y, Math.atan2(stepX, stepZ), alert ? 10 : 6, dt);
      }
      animal.mapFeature.x = animal.group.position.x;
      animal.mapFeature.z = animal.group.position.z;
      const gait = reduceMotion ? 0 : Math.sin(now * (alert ? 0.011 : 0.007) + animal.phase * 3) * (alert ? 0.48 : 0.24);
      animal.body.position.y = 0.61 + (reduceMotion ? 0 : Math.abs(gait) * 0.055);
      animal.head.rotation.x = reduceMotion ? 0 : Math.sin(now * 0.002 + animal.phase) * 0.035;
      animal.tail.rotation.z = reduceMotion ? 0 : Math.sin(now * 0.009 + animal.phase) * 0.2;
      animal.legs.forEach(({ leg, side }) => { leg.rotation.x = gait * side; });
      if (distance < 1.72 && onSameSlope && jumpHeight < 0.7 && now >= animal.attackAt) {
        animal.attackAt = now + 1850;
        onDamage({ amount: accessoryTier >= 2 ? 9 : 12, source: animal.name });
        onSound('dig');
      }
    });
  }

  function makeTree(x, z, scale = 1) {
    const tree = new THREE.Group();
    tree.position.set(x, 0, z);
    tree.scale.setScalar(scale);
    world.add(tree);
    addCircleCollider(x, z, 1.08 * scale, true, 'solid', 4.1 * scale);
    const trunk = addMesh(new THREE.CylinderGeometry(0.18, 0.26, 1.55, 7), mat(0x625b58), tree); trunk.position.y = 0.77; addTreeOutline(trunk);
    const branch = addMesh(new THREE.CylinderGeometry(0.075, 0.11, 1.05, 6), mat(0x55565a), tree); branch.position.set(0.24, 1.42, 0); branch.rotation.z = -0.72; addTreeOutline(branch);
    const branchTwo = addMesh(new THREE.CylinderGeometry(0.06, 0.09, 0.82, 6), mat(0x55565a), tree); branchTwo.position.set(-0.25, 1.58, 0.06); branchTwo.rotation.z = 0.67; addTreeOutline(branchTwo);
    const foliageMat = color => {
      if (!treeFoliageMaterials.has(color)) treeFoliageMaterials.set(color, new THREE.MeshStandardMaterial({ color, map: foliageTexture, roughness: 1 }));
      return treeFoliageMaterials.get(color);
    };
    const lobe = (color, radius, pos, shape) => {
      const leaf = addMesh(new THREE.SphereGeometry(radius, 14, 10), foliageMat(color), tree);
      leaf.position.set(...pos); leaf.scale.set(...shape); addTreeOutline(leaf); return leaf;
    };
    lobe(0x54746e, 1.02, [0, 2.05, 0], [1.24, 0.92, 1.0]);
    lobe(0x718779, 0.72, [-0.62, 2.20, 0.06], [1.08, 0.86, 1.0]);
    lobe(0x5d7d7b, 0.70, [0.63, 2.17, 0.05], [1.1, 0.9, 1.0]);
    lobe(0x9a9b82, 0.74, [-0.25, 2.72, 0], [1.12, 0.84, 0.95]);
    lobe(0x778a87, 0.57, [0.46, 2.65, -0.13], [1.0, 0.9, 1.0]);
    trees.push({ tree, phase: (x * 0.37 + z * 0.19) % (Math.PI * 2), baseX: tree.rotation.x, baseZ: tree.rotation.z, windScale: 1 }); return tree;
  }

  function addTreeOutline(mesh, opacity = 0.12, shellScale = 1.025) {
    const shell = new THREE.Mesh(mesh.geometry, new THREE.MeshBasicMaterial({ color: 0x202b3c, transparent: true, opacity, side: THREE.BackSide, depthWrite: false }));
    shell.scale.setScalar(shellScale); shell.renderOrder = -1; mesh.add(shell);
  }

  function makeFlowers() {
    const positions = [
      [-7, 1], [-6, 3], [-2, -6], [3, -5], [6, 2], [5, 6], [-5, 7], [7, -5], [2, 2.5],
      ...outlyingSettlements.flatMap(({ x, z }) => [[x - 25, z - 27], [x - 13, z - 31], [x + 14, z - 30], [x + 27, z - 22], [x - 27, z + 24], [x + 25, z + 29]])
    ];
    positions.forEach(([x, z], i) => {
      const flower = new THREE.Group();
      flower.position.set(x, 0, z);
      world.add(flower);
      const stem = addMesh(new THREE.CylinderGeometry(0.025, 0.035, 0.42, 5), mat(0x5c9b70), flower, false);
      stem.position.y = 0.21;
      const head = new THREE.Group();
      head.position.y = 0.44;
      flower.add(head);
      for (let p = 0; p < 5; p += 1) {
        const petal = addMesh(new THREE.SphereGeometry(0.12, 6, 4), flowerMats[(i + p) % flowerMats.length], head, false);
        const angle = p * Math.PI * 2 / 5;
        petal.position.set(Math.cos(angle) * 0.15, 0, Math.sin(angle) * 0.15);
        petal.scale.set(1, 0.6, 1);
      }
      addMesh(new THREE.SphereGeometry(0.09, 6, 4), mat(0xe7ae62), head, false);
      flowers.push({ flower, head, phase: i * 1.3 });
    });
  }

  function makeLabel(text, color = '#fff8dc') {
    const c = document.createElement('canvas');
    c.width = 256; c.height = 76;
    const ctx = c.getContext('2d');
    ctx.fillStyle = 'rgba(56,93,79,.88)';
    roundRect(ctx, 5, 5, 246, 66, 22); ctx.fill();
    ctx.fillStyle = color; ctx.font = 'bold 25px system-ui, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(text, 128, 39);
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthTest: false }));
    sprite.scale.set(2.45, 0.73, 1);
    sprite.renderOrder = 8;
    return sprite;
  }

  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }

  function makeChest() {
    const group = new THREE.Group(); group.position.copy(chestSpot); world.add(group);
    const collider = addCircleCollider(chestSpot.x, chestSpot.z, 0.92, false);
    const base = addMesh(new THREE.BoxGeometry(1.45, 0.72, 1.05), mat(0x71594e), group);
    base.position.y = 0.39; base.castShadow = true;
    const lid = addMesh(new THREE.BoxGeometry(1.52, 0.26, 1.1), mat(0x9a7755), group);
    lid.position.y = 0.88; lid.rotation.x = -0.08;
    const clasp = addMesh(new THREE.BoxGeometry(0.17, 0.28, 0.08), new THREE.MeshStandardMaterial({ color: 0xf5ce66, emissive: 0x9c6928, emissiveIntensity: 0.42, roughness: 0.4 }), group);
    clasp.position.set(0, 0.56, -0.56);
    const label = makeLabel('♡ Cofre'); label.position.y = 1.85; group.add(label);
    group.visible = false;
    markers.push({ group, label, position: chestSpot, kind: 'chest', collider });
  }

  function createFallbackPlayer() {
    const fallback = new THREE.Group();
    const body = addMesh(new THREE.SphereGeometry(0.78, 20, 14), mat(0xf4c45d), fallback);
    body.scale.y = 0.95; body.position.y = 0.82;
    const beret = addMesh(new THREE.SphereGeometry(0.52, 16, 8), mat(0x8e5c3b), fallback);
    beret.scale.set(1.25, 0.38, 1.05); beret.position.set(0, 1.62, 0);
    const face = mat(0x463a32);
    [-0.23, 0.23].forEach(x => { const eye = addMesh(new THREE.SphereGeometry(0.055, 8, 6), face, fallback, false); eye.position.set(x, 0.94, 0.69); });
    fallback.traverse(o => { if (o.isMesh) o.castShadow = true; });
    return fallback;
  }

  function attachModel(root) {
    root.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(root);
    const size = box.getSize(new THREE.Vector3());
    const center = box.getCenter(new THREE.Vector3());
    const targetHeight = 2.25;
    const scale = targetHeight / Math.max(size.y, 0.001);
    root.scale.setScalar(scale);
    root.position.set(-center.x * scale, -box.min.y * scale, -center.z * scale);
    visualBaseY = root.position.y;
    root.rotation.y = 0;
    const outlineTargets = [];
    root.traverse(o => {
      if (o.isMesh) {
        o.castShadow = true; o.receiveShadow = true;
        if (!o.isSkinnedMesh) outlineTargets.push(o);
      }
    });
    for (const o of outlineTargets) {
      const shell = new THREE.Mesh(o.geometry, new THREE.MeshBasicMaterial({ color: 0x243247, transparent: true, opacity: 0.11, side: THREE.BackSide, depthWrite: false }));
      shell.scale.setScalar(1.018); shell.renderOrder = -1; o.add(shell);
    }
    visualBaseScale.copy(root.scale);
    player.add(root); playerVisual = root;
  }

  function updateRendererSize() {
    const width = canvas.clientWidth || window.innerWidth;
    const height = canvas.clientHeight || window.innerHeight;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isCompactDevice() ? 1.25 : 1.5));
    renderer.setSize(width, height, false);
    const shadowSize = isCompactDevice() ? 512 : 768;
    if (sun.shadow.mapSize.width !== shadowSize) {
      sun.shadow.mapSize.set(shadowSize, shadowSize);
      sun.shadow.map?.dispose();
      sun.shadow.map = null;
    }
    const aspect = width / Math.max(height, 1);
    const landscapeTouch = width <= 950 && height <= 600;
    const view = mineMode ? (landscapeTouch ? 7.1 : 6.8) : landscapeTouch ? 14.2 : width <= 760 ? 15.2 : 18.4;
    cameraHeight = mineMode ? view * 0.78 : Math.max(12, view * 0.86);
    camera.position.y = cameraHeight;
    camera.left = -view * aspect; camera.right = view * aspect;
    camera.top = view; camera.bottom = -view;
    camera.updateProjectionMatrix();
  }

  function dampAngle(current, target, lambda, dt) {
    let delta = (target - current) % (Math.PI * 2);
    if (delta > Math.PI) delta -= Math.PI * 2;
    if (delta < -Math.PI) delta += Math.PI * 2;
    return current + delta * (1 - Math.exp(-lambda * dt));
  }

  function directionVector() {
    const horizontal = (held.right ? 1 : 0) - (held.left ? 1 : 0) + analogMove.x;
    const vertical = (held.down ? 1 : 0) - (held.up ? 1 : 0) + analogMove.y;
    // El joystick usa los ejes de pantalla; se convierten a la cámara isométrica.
    return movementScratch.set(horizontal + vertical, 0, -horizontal + vertical);
  }

  function setMovementVector(x, y) {
    if (won || inputPaused || socialConversationOpen) { analogMove.set(0, 0); return; }
    analogMove.set(
      Math.max(-1, Math.min(1, Number(x) || 0)),
      Math.max(-1, Math.min(1, Number(y) || 0))
    );
  }

  function setRunning(active) {
    running = Boolean(active) && !won && !activeLake && !inputPaused && !socialConversationOpen;
    return running;
  }

  function jump() {
    if (won || inputPaused || socialConversationOpen || activeLake || jumpElapsed < JUMP_DURATION) return false;
    jumpElapsed = 0;
    jumpHeight = 0.001;
    onSound('jump');
    return true;
  }

  function move(direction, active) {
    const aliases = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', w: 'up', s: 'down', a: 'left', d: 'right' };
    const normalized = typeof direction === 'string' ? direction.toLowerCase() : direction;
    const key = aliases[direction] || aliases[normalized] || normalized;
    if (!(key in held)) return;
    if ((inputPaused || socialConversationOpen || won) && Boolean(active)) return;
    const wasHeld = held[key];
    held[key] = active === undefined ? true : Boolean(active);
    if (held[key] && !wasHeld) onSound('ui');
    // Un toque breve debe funcionar incluso cuando el teléfono dibuja pocos fotogramas.
    if (held[key] && !wasHeld && !won) {
      const step = directionVector().normalize();
      if (step.lengthSq()) {
        movePlayerBy(step.x * 0.32, step.z * 0.32);
        playerYaw = Math.atan2(step.x, step.z); player.rotation.y = playerYaw;
      }
    }
  }

  function setInputPaused(paused) {
    inputPaused = Boolean(paused);
    if (inputPaused) {
      releaseMovement();
      currentSpeed = 0;
    }
    return inputPaused;
  }

  function getInventoryUsed() {
    return Object.values(inventory).reduce((total, count) => total + Math.max(0, Number(count) || 0), 0);
  }

  function getCarryCapacity() {
    return BASE_CARRY_CAPACITY + (backpackOwned ? BACKPACK_BONUS_CAPACITY : 0);
  }

  function getQuestTarget(quest = quests[questStage], complete = false) {
    if (!quest || !questAccepted) return null;
    if (complete) return { x: merchantSpot.x, z: merchantSpot.z, label: 'Don Tacho · Mercado' };
    if (quest.id === 'cave-light') {
      if (toolTier < 1) return { x: merchantSpot.x, z: merchantSpot.z, label: 'Don Tacho · pala de madera' };
      const needsCopper = inventory.copperOre < 3;
      const needsCoal = inventory.coal < 1;
      if (needsCopper || needsCoal) {
        return { x: digZone.x, z: digZone.z, label: `Afloramiento · busca ${needsCopper ? 'cobre' : 'carbón'}` };
      }
      if (toolTier < 2) {
        const smith = villagers.find(villager => villager.role === 'herrero');
        return smith ? { x: smith.person.position.x, z: smith.person.position.z, label: 'Bruno · Herrería de Cobre' } : null;
      }
      const cave = caves.find(entry => !entry.resourceTaken);
      return cave ? { x: cave.x, z: cave.z, label: `Cueva ${String(cave.index + 1).padStart(2, '0')}` } : null;
    }
    return { x: digZone.x, z: digZone.z, label: digZone.label };
  }

  function getQuestStep(quest = quests[questStage], complete = false) {
    if (!quest) return 'Las misiones del pueblo están completas. Explora a tu ritmo.';
    if (!questAccepted) return 'Habla con Don Tacho y acepta el encargo; entonces el mapa marcará el destino.';
    if (complete) return `Regresa con Don Tacho para entregar ${quest.goal} ${quest.itemLabel} y cobrar el premio.`;
    if (quest.id === 'cave-light') {
      if (toolTier < 1) return 'Primero consigue una pala de madera: Don Tacho la vende por 4 monedas o Lina puede fabricarla.';
      if (inventory.copperOre < 3 || inventory.coal < 1) return 'Sigue la marca al afloramiento, abre una galería y reúne 3 cobres y 1 carbón para Bruno.';
      if (toolTier < 2) return 'Lleva el cobre y el carbón a Bruno para forjar el pico de cobre; después el mapa marcará una cueva.';
      return 'Sigue la marca de la cueva, recoge 2 cristales y regresa con Don Tacho.';
    }
    return `Sigue la marca, reúne ${quest.goal} ${quest.itemLabel} y vuelve con Don Tacho.`;
  }

  function getMissionStates() {
    return quests.map((definition, index) => {
      const current = Math.max(0, Number(inventory[definition.item]) || 0);
      const isCurrent = index === questStage;
      const complete = isCurrent && questAccepted && current >= definition.goal;
      const status = index < questStage ? 'complete' : index > questStage ? 'locked' : !questAccepted ? 'available' : complete ? 'ready' : 'active';
      return {
        id: definition.id, title: definition.title, description: `${definition.goal} ${definition.itemLabel}`,
        progress: index === questStage ? `${Math.min(current, definition.goal)} / ${definition.goal}` : index < questStage ? `${definition.goal} / ${definition.goal}` : `0 / ${definition.goal}`,
        reward: definition.reward, status,
        target: isCurrent ? getQuestTarget(definition, complete) : null
      };
    });
  }

  function getQuestState() {
    const quest = quests[questStage];
    if (!quest) return { stage: questStage, total: quests.length, title: 'La plaza está en calma', description: 'Ya completaste las misiones del mercado. Sigue explorando.', step: getQuestStep(null), progress: '4 / 4', current: 4, goal: 4, reward: 0, accepted: false, complete: true, target: null };
    const current = inventory[quest.item] || 0;
    const complete = questAccepted && current >= quest.goal;
    const description = complete
      ? `Lleva ${quest.goal} ${quest.itemLabel} a Don Tacho para cobrar.`
      : `Reúne ${quest.goal} ${quest.itemLabel} para ayudar al pueblo.`;
    return {
      stage: questStage, total: quests.length, title: quest.title,
      description, step: getQuestStep(quest, complete), accepted: questAccepted,
      progress: `${Math.min(current, quest.goal)} / ${quest.goal}`, current: Math.min(current, quest.goal),
      goal: quest.goal, reward: quest.reward, complete, target: getQuestTarget(quest, complete)
    };
  }

  function notifyEconomy() {
    const toolName = tools.find(tool => tool.tier === toolTier)?.name || 'Manos';
    onEconomy({
      coins, toolTier, toolName, inventory: { ...inventory }, quest: getQuestState(),
      backpackOwned, capacity: getCarryCapacity(), used: getInventoryUsed(), missions: getMissionStates(),
      weaponTier, accessoryTier, homeLevel, story: getStoryState()
    });
  }

  function showConversation(encounter) {
    socialConversationOpen = true;
    releaseMovement();
    currentSpeed = 0;
    onSocial(encounter);
  }

  function nearestInteractive() {
    const candidates = [];
    if (!homeMode && !mineMode) candidates.push({ type: 'home', distance: Math.hypot(player.position.x - homeDoor.x, player.position.z - homeDoor.z) });
    waterSources.forEach(source => candidates.push({ type: 'water-source', source, distance: Math.max(0, Math.hypot(player.position.x - source.x, player.position.z - source.z) - source.interactionRadius) }));
    woodPiles.filter(pile => pile.remaining > 0).forEach(pile => candidates.push({ type: 'wood', pile, distance: Math.hypot(player.position.x - pile.x, player.position.z - pile.z) }));
    keySpots.forEach((position, index) => {
      if (!keysFound[index]) candidates.push({ type: 'key', index, distance: player.position.distanceTo(position) });
    });
    if (keysFound.every(Boolean) && !chestOpened) candidates.push({ type: 'chest', distance: player.position.distanceTo(chestSpot) });
    caves.forEach(cave => candidates.push({ type: 'cave', cave, distance: Math.hypot(player.position.x - cave.x, player.position.z - cave.z) }));
    villagers.forEach(villager => {
      if (villager.followerIndex !== undefined && !followersJoined[villager.followerIndex]) return;
      candidates.push({ type: 'villager', villager, distance: Math.hypot(player.position.x - villager.person.position.x, player.position.z - villager.person.position.z) });
    });
    miningSites.forEach(site => {
      if (!site.tunnel) return;
      candidates.push({ type: 'mine', site, progress: 0, distance: Math.hypot(player.position.x - site.tunnel.start.x, player.position.z - site.tunnel.start.z) });
    });
    mountainMines.forEach(site => {
      if (!site.tunnel) return;
      candidates.push({ type: 'mine', site, progress: 0, distance: Math.hypot(player.position.x - site.tunnel.start.x, player.position.z - site.tunnel.start.z) });
    });
    candidates.sort((a, b) => a.distance - b.distance);
    return candidates[0] || null;
  }

  function updateActionPrompt() {
    let label = activeLake ? (diving ? 'Subir' : 'Bucear') : 'Excavar';
    let aria = activeLake ? (diving ? 'Volver a la superficie' : 'Sumergirse en el lago') : 'Excavar tierra o piedra';
    let type = activeLake ? 'water' : 'dig';
    if (homeMode) {
      label = 'Salir de casa'; aria = 'Salir de la casa de Pompompurin'; type = 'home-exit';
    } else if (mineMode && activeMine?.tunnel) {
      const nearExit = mineProgress < 1.45;
      label = nearExit ? 'Salir de mina' : 'Picar';
      aria = nearExit ? 'Volver a la superficie por el hoyo de entrada' : 'Picar la pared de la mina';
      type = nearExit ? 'mine-exit' : 'mine-dig';
    } else if (!activeLake) {
      const target = nearestInteractive();
      if (target && target.distance <= 2.8) {
        if (target.type === 'key') { type = 'key'; label = 'Tomar llave'; aria = 'Recoger llave'; }
        else if (target.type === 'chest') { type = 'chest'; label = 'Abrir cofre'; aria = 'Abrir el cofre'; }
        else if (target.type === 'cave') { type = 'cave'; label = 'Cueva'; aria = 'Examinar la cueva'; }
        else if (target.type === 'mine') { type = 'mine'; label = 'Entrar a mina'; aria = 'Entrar a la galería curva'; }
        else if (target.type === 'home') { type = 'home'; label = 'Entrar en casa'; aria = 'Entrar en la casa de Pompompurin'; }
        else if (target.type === 'water-source') { type = 'water-source'; label = 'Llenar agua'; aria = `Llenar la cantimplora en ${target.source.name}`; }
        else if (target.type === 'wood') { type = 'wood'; label = 'Recoger madera'; aria = `Recoger madera de ${target.pile.label}`; }
        else if (target.villager.role === 'comerciante') { type = 'merchant'; label = 'Comercio'; aria = 'Hablar con el comerciante'; }
        else if (target.villager.role === 'vendedor-comida') { type = 'food-vendor'; label = 'Comprar comida'; aria = 'Comprar comida con Tita Miel'; }
        else if (target.villager.role === 'herrero') { type = 'merchant'; label = 'Forjar'; aria = 'Hablar con Bruno el herrero'; }
        else if (target.villager.role === 'carpintera') { type = 'merchant'; label = 'Artesanía'; aria = 'Hablar con Lina la carpintera'; }
        else { type = 'talk'; label = 'Hablar'; aria = `Hablar con ${target.villager.name}`; }
      }
    }
    const signature = `${type}|${label}|${aria}`;
    if (signature !== currentActionPrompt) {
      currentActionPrompt = signature;
      onPrompt({ type, label, aria, swimming: Boolean(activeLake), diving });
    }
  }

  function updateMiningPatch(site) {
    if (site.isMountainMine) return;
    if (!site.visual) {
      const group = new THREE.Group(); group.position.set(site.x, getMountainHeightAt(site.x, site.z) + 0.025, site.z); world.add(group);
      const soil = addMesh(new THREE.CircleGeometry(1.12, 24), mat(0x725f48), group, false); soil.rotation.x = -Math.PI / 2; soil.position.y = 0.008;
      const opening = addMesh(new THREE.CircleGeometry(0.68, 28), new THREE.MeshBasicMaterial({ color: 0x10161b, side: THREE.DoubleSide }), group, false); opening.rotation.x = -Math.PI / 2; opening.position.y = -1.19;
      const shaftMaterial = new THREE.MeshStandardMaterial({ color: 0x726653, map: rockTexture, roughness: 1, side: THREE.DoubleSide });
      const shaft = addMesh(new THREE.CylinderGeometry(0.68, 1.02, 1.24, 28, 1, true), shaftMaterial, group, false); shaft.position.y = -0.62;
      const stoneGroup = new THREE.Group(); group.add(stoneGroup);
      const stoneColors = [0x818982, 0x6c7779, 0x9a9887];
      for (let i = 0; i < 3; i += 1) {
        const chip = addMesh(new THREE.DodecahedronGeometry(0.28 + (i % 2) * 0.08, 0), mat(stoneColors[i]), stoneGroup, false);
        chip.position.set((i - 1) * 0.42, 0.18 + (i % 2) * 0.08, (i % 2) * 0.26 - 0.12); chip.scale.set(1.2, 0.72, 0.9);
      }
      const edge = addMesh(new THREE.TorusGeometry(0.93, 0.09, 7, 28), mat(0xc1a67d), group, false); edge.rotation.x = Math.PI / 2; edge.position.y = 0.035;
      site.visual = { group, soil, opening, shaft, stoneGroup, edge };
      miningPatches.push(site.visual);
    }
    site.visual.group.visible = true;
    site.visual.soil.visible = site.phase === 'soil';
    site.visual.opening.visible = site.phase !== 'soil';
    site.visual.shaft.visible = site.phase !== 'soil';
    site.visual.edge.visible = site.phase !== 'soil';
    site.visual.stoneGroup.visible = site.phase !== 'soil';
    site.visual.group.scale.setScalar(0.92 + Math.min(site.hits, 4) * 0.025);
  }

  function makeMineTunnel(site) {
    if (site.tunnel) return site.tunnel;
    const [cellX, cellZ] = site.key.split(',').map(Number);
    const hash = value => { const n = Math.sin(value) * 43758.5453; return n - Math.floor(n); };
    const heading = Number.isFinite(site.heading) ? site.heading : hash((cellX + 19) * 127.1 + (cellZ + 23) * 311.7) * Math.PI * 2;
    const forwardX = Math.cos(heading);
    const forwardZ = Math.sin(heading);
    const sideX = -forwardZ;
    const sideZ = forwardX;
    const baseY = getMountainHeightAt(site.x, site.z);
    const bends = site.isCave
      ? [[0, 0, 2.3], [4.8, 1.1, 2.8], [9.2, 4.2, 3.8], [14.4, 5.1, 5.2], [20.2, 2.6, 6.3], [26.1, -1.4, 7.4], [32.8, -2.3, 8.2]]
      : [[0, 0, 2.6], [3.2, 1.1, 3.1], [6.3, 3.7, 4.1], [9.8, 4.4, 5.1], [13.2, 2.2, 6.2], [16.4, -1.25, 7.1], [21.5, -2.2, 8.0]];
    const points = bends.map(([forward, side, depth]) => new THREE.Vector3(
      site.x + forwardX * forward + sideX * side,
      baseY - depth,
      site.z + forwardZ * forward + sideZ * side
    ));
    const curve = new THREE.CatmullRomCurve3(points, false, 'centripetal', 0.42);
    const length = curve.getLength();
    const interior = new THREE.Group();
    interior.name = `curved-mine-${site.key.replace(',', '-')}`;
    // Corte superior abierto para que la cámara isométrica vea la galería,
    // sin dibujar un techo opaco entre la cámara y el personaje.
    const profile = [[-2.5, -1.55], [-2.4, -1.85], [-1.9, -2.25], [1.9, -2.25], [2.4, -1.85], [2.5, -1.55]];
    const vertices = []; const uvs = []; const indices = [];
    const segments = 96;
    for (let i = 0; i <= segments; i += 1) {
      const t = i / segments;
      const point = curve.getPointAt(t);
      const tangent = curve.getTangentAt(t);
      const normal = new THREE.Vector3(-tangent.z, 0, tangent.x).normalize();
      profile.forEach(([offset, height], j) => {
        vertices.push(point.x + normal.x * offset, point.y + height, point.z + normal.z * offset);
        uvs.push(i / 8, j / (profile.length - 1));
        if (i && j) {
          const a = (i - 1) * profile.length + j - 1;
          const b = i * profile.length + j - 1;
          indices.push(a, b, a + 1, b, b + 1, a + 1);
        }
      });
    }
    const galleryGeometry = new THREE.BufferGeometry();
    galleryGeometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
    galleryGeometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    galleryGeometry.setIndex(indices);
    galleryGeometry.computeVertexNormals();
    const tube = addMesh(
      galleryGeometry,
      new THREE.MeshStandardMaterial({ color: 0xd3c2a0, map: rockTexture, roughness: 1, side: THREE.DoubleSide, emissive: 0x917d62, emissiveIntensity: 0.65 }),
      interior, false
    );
    tube.name = 'walkable-mine-shell';
    mineInteriorLayer.add(interior);
    const crystalCount = site.isCave ? 9 : 7;
    for (let index = 0; index < crystalCount; index += 1) {
      const t = 0.06 + index * (0.86 / Math.max(1, crystalCount - 1));
      const point = curve.getPointAt(t);
      const tangent = curve.getTangentAt(t);
      const normal = new THREE.Vector3(-tangent.z, 0, tangent.x).normalize();
      const crystalMaterial = new THREE.MeshStandardMaterial({
        color: index % 2 ? 0x9cc9b3 : 0xb8a2d4,
        emissive: index % 2 ? 0x367764 : 0x493879,
        emissiveIntensity: 0.65,
        roughness: 0.35
      });
      const crystal = addMesh(new THREE.ConeGeometry(0.2 + (index % 2) * 0.06, 0.75 + (index % 3) * 0.12, 6), crystalMaterial, interior, false);
      crystal.position.copy(point).addScaledVector(normal, index % 2 ? -1.83 : 1.83);
      crystal.position.y -= 1.82;
      crystal.rotation.z = index % 2 ? 0.18 : -0.18;
      const glow = new THREE.PointLight(index % 2 ? 0x8dd6b5 : 0xb6a1ef, 0.42, 5.2, 2);
      glow.position.copy(crystal.position);
      interior.add(glow);
    }
    const entrancePoint = curve.getPointAt(0);
    const entranceTangent = curve.getTangentAt(0);
    const portal = addMesh(new THREE.TorusGeometry(2.25, 0.14, 7, 22), mat(0xb89d70), interior, false);
    portal.position.copy(entrancePoint);
    portal.rotation.y = Math.atan2(entranceTangent.x, entranceTangent.z);
    const entranceLamp = new THREE.PointLight(0xffd18a, 0.92, 8, 2);
    entranceLamp.position.copy(entrancePoint).add(new THREE.Vector3(0, 0.4, 0));
    interior.add(entranceLamp);

    let surfaceEntrance = null;
    if (!site.isCave) {
    surfaceEntrance = new THREE.Group();
    surfaceEntrance.position.set(site.x, getMountainHeightAt(site.x, site.z), site.z);
    world.add(surfaceEntrance);
    surfaceEntrance.rotation.y = Math.PI / 2 - heading;
    const darkOpening = addMesh(new THREE.CircleGeometry(site.isMountainMine ? 1.42 : 1.08, 24), new THREE.MeshBasicMaterial({ color: 0x151b22, side: THREE.DoubleSide }), surfaceEntrance, false);
    darkOpening.position.set(0, site.isMountainMine ? 1.25 : 0.06, 0.13);
    const stoneRim = addMesh(new THREE.TorusGeometry(1.13, 0.17, 7, 24), mat(0x897f70), surfaceEntrance, false);
    if (site.isMountainMine) {
      stoneRim.scale.set(1.23, 1.23, 1);
      stoneRim.position.set(0, 1.25, 0.15);
      const timber = mat(0x624b37);
      [-1.05, 1.05].forEach(x => {
        const post = addMesh(new THREE.BoxGeometry(0.2, 2.75, 0.22), timber, surfaceEntrance, false);
        post.position.set(x, 1.38, 0.18);
        post.rotation.z = x < 0 ? -0.045 : 0.045;
        addTreeOutline(post, 0.07, 1.02);
      });
      const lintel = addMesh(new THREE.BoxGeometry(2.45, 0.24, 0.28), timber, surfaceEntrance, false);
      lintel.position.set(0, 2.78, 0.18); addTreeOutline(lintel, 0.07, 1.02);
      [-1, 1].forEach(side => {
        const brace = addMesh(new THREE.BoxGeometry(0.16, 0.82, 0.18), mat(0x765b3d), surfaceEntrance, false);
        brace.position.set(side * 0.82, 2.43, 0.2); brace.rotation.z = side * -0.48;
      });
      [-0.48, 0.48].forEach(x => {
        const rail = addMesh(new THREE.BoxGeometry(0.09, 0.1, 2.15), mat(0x766249), surfaceEntrance, false);
        rail.position.set(x, 0.12, -1.05);
      });
      [-1.1, 1.1].forEach(x => {
        const sleeper = addMesh(new THREE.BoxGeometry(1.25, 0.09, 0.16), timber, surfaceEntrance, false);
        sleeper.position.set(0, 0.075, x - 0.1);
      });
      const cart = new THREE.Group(); cart.position.set(1.72, 0.06, -0.8); surfaceEntrance.add(cart);
      const cartBody = addMesh(new THREE.BoxGeometry(0.86, 0.52, 0.88), mat(0x554b40), cart, false); cartBody.position.y = 0.42;
      const cartLip = addMesh(new THREE.BoxGeometry(0.98, 0.12, 0.98), mat(0x806849), cart, false); cartLip.position.y = 0.73;
      [-1, 1].forEach(side => [-1, 1].forEach(front => {
        const wheel = addMesh(new THREE.CylinderGeometry(0.16, 0.16, 0.12, 8), mat(0x3e3937), cart, false);
        wheel.rotation.z = Math.PI / 2; wheel.position.set(side * 0.48, 0.22, front * 0.3);
      }));
      [0, 1, 2].forEach(i => {
        const ore = addMesh(new THREE.DodecahedronGeometry(0.18 + (i % 2) * 0.07, 0), mat([0x7c8580, 0x9a9688, 0x738188][i]), cart, false);
        ore.position.set((i - 1) * 0.21, 0.82 + (i % 2) * 0.11, (i % 2) * 0.16 - 0.08);
      });
      const sign = makeLabel('Mina', '#fff1d2'); sign.position.set(0, 3.25, 0.18); sign.scale.set(1.3, 0.42, 1); surfaceEntrance.add(sign);
    } else {
      stoneRim.rotation.x = Math.PI / 2;
      stoneRim.position.y = 0.12;
    }
    const arch = addMesh(new THREE.TorusGeometry(1.14, 0.18, 7, 20, Math.PI), mat(0x9c8f77), surfaceEntrance, false);
    arch.position.set(0, 1.14, 0.02);
    const lamp = new THREE.PointLight(0xc8c1ed, 0.6, 5.5, 2);
    lamp.position.set(0, 1.5, 0.05);
    surfaceEntrance.add(lamp);
    }
    const endPoint = points[points.length - 1];
    if (!site.isCave && !mapFeatures.some(feature => feature.id === `${site.isMountainMine ? 'mountain-mine' : 'mine'}-${site.key.replace(',', '-')}`)) {
      addMapFeature({ id: `${site.isMountainMine ? 'mountain-mine' : 'mine'}-${site.key.replace(',', '-')}`, kind: site.isMountainMine ? 'mountain-mine' : 'mine', x: site.x, z: site.z, halfX: 1.25, halfZ: 1.25, color: '#568b87', label: site.isMountainMine ? 'Mina de montaña' : 'Hoyo de mina' });
    }

    site.tunnel = {
      curve, length, group: interior, surfaceEntrance, surfaceExit: null,
      start: { x: site.x, z: site.z }, end: { x: points[points.length - 1].x, z: points[points.length - 1].z }
    };
    return site.tunnel;
  }

  function clearMiningSites() {
    miningSites.forEach(site => {
      site.tunnel?.group.removeFromParent();
      site.tunnel?.surfaceEntrance?.removeFromParent();
      site.tunnel?.surfaceExit?.removeFromParent();
      site.visual?.group.removeFromParent();
    });
    miningPatches.length = 0;
    miningSites.clear();
    mineInteriorLayer.visible = false;
    for (let index = mapFeatures.length - 1; index >= 0; index -= 1) {
      if (mapFeatures[index].kind === 'mine' || mapFeatures[index].kind === 'mine-exit') mapFeatures.splice(index, 1);
    }
    refreshAllGroundTiles();
  }

  function placePlayerInMine(progress = mineProgress, lateral = mineLateral) {
    if (!activeMine?.tunnel) return;
    const tunnel = activeMine.tunnel;
    mineProgress = THREE.MathUtils.clamp(progress, 0, tunnel.length);
    mineLateral = THREE.MathUtils.clamp(lateral, -0.82, 0.82);
    const t = THREE.MathUtils.clamp(mineProgress / tunnel.length, 0, 1);
    const point = tunnel.curve.getPointAt(t);
    const tangent = tunnel.curve.getTangentAt(t);
    player.position.set(
      point.x - tangent.z * mineLateral,
      point.y - 2.12,
      point.z + tangent.x * mineLateral
    );
    playerYaw = Math.atan2(tangent.x, tangent.z); player.rotation.y = playerYaw;
  }

  function enterMine(site, progress = 0.75, lateral = 0, silent = false) {
    if (!site) return false;
    const tunnel = makeMineTunnel(site);
    releaseMovement();
    currentSpeed = 0;
    activeMine = site;
    mineMode = true;
    mineInteriorLayer.visible = true;
    mineInteriorLayer.children.forEach(group => { group.visible = group === tunnel.group; });
    world.visible = false;
    player.removeFromParent();
    scene.add(player);
    placePlayerInMine(progress, lateral);
    activeLake = null;
    diving = false;
    scene.background.set(0x141a21);
    scene.fog.color.set(0x141a21);
    scene.fog.near = 7;
    scene.fog.far = 46;
    updateRendererSize();
    notifyWaterState();
    currentActionPrompt = '';
    updateActionPrompt();
    if (!silent) { onSound('cave'); onStatus(site.isCave ? 'Entraste en la cueva. Sigue la galería y vuelve por el mismo hoyo.' : 'Entraste a la mina. Explora la galería y regresa por el hoyo de entrada.'); }
    return true;
  }

  function findSafeSurfaceLanding(x, z) {
    const offsets = [[0, 0], [1.6, 0], [-1.6, 0], [0, 1.6], [0, -1.6], [2.4, 1.8], [-2.4, 1.8], [2.4, -1.8], [-2.4, -1.8]];
    for (const [dx, dz] of offsets) {
      const px = x + dx;
      const pz = z + dz;
      const y = getMountainHeightAt(px, pz);
      if (isNearLake(px, pz) || isPositionBlocked(px, pz, y)) continue;
      return new THREE.Vector3(px, y, pz);
    }
    return spawnSpot.clone();
  }

  function exitMine() {
    if (!mineMode || !activeMine?.tunnel) return false;
    const tunnel = activeMine.tunnel;
    const exit = tunnel.start;
    const landing = findSafeSurfaceLanding(exit.x, exit.z);
    const tangent = tunnel.curve.getTangentAt(0);
    mineMode = false;
    mineInteriorLayer.visible = false;
    activeMine = null;
    world.visible = true;
    player.removeFromParent();
    world.add(player);
    player.position.copy(landing);
    playerYaw = Math.atan2(tangent.x, tangent.z) + Math.PI; player.rotation.y = playerYaw;
    scene.background.copy(originalBackground);
    scene.fog.color.copy(originalFogColor);
    scene.fog.near = originalFogNear;
    scene.fog.far = originalFogFar;
    mineProgress = 0;
    mineLateral = 0;
    updateRendererSize();
    notifyWaterState();
    currentActionPrompt = '';
    updateActionPrompt();
    onSound('surface');
    onStatus('Volviste a la superficie por el mismo hoyo. La galería queda abierta para otra visita.');
    return true;
  }

  function moveMinePlayerBy(dx, dz) {
    if (!activeMine?.tunnel) return;
    const distance = Math.hypot(dx, dz);
    if (distance < 1e-8) return;
    const tunnel = activeMine.tunnel;
    const t = THREE.MathUtils.clamp(mineProgress / tunnel.length, 0, 1);
    const tangent = tunnel.curve.getTangentAt(t);
    const forward = dx * tangent.x + dz * tangent.z;
    const across = dx * -tangent.z + dz * tangent.x;
    const nextProgress = mineProgress + forward;
    if (nextProgress < 0 && forward < 0) {
      mineProgress = 0;
      exitMine();
      return;
    }
    const boundedProgress = Math.min(nextProgress, tunnel.length);
    if (nextProgress > tunnel.length && forward > 0) onStatus('La galería termina aquí. Regresa siguiendo el túnel hacia el hoyo de entrada.');
    placePlayerInMine(boundedProgress, mineLateral + across);
    if (Math.abs(forward) + Math.abs(across) > 0.01) { playerYaw = Math.atan2(dx, dz); player.rotation.y = playerYaw; }
  }

  function mineTunnelWall() {
    const site = activeMine;
    if (!site?.tunnel) return false;
    const yielded = Math.max(0, Number(site.stoneYield) || 0);
    if (site.phase === 'depleted' || yielded >= 4) { onStatus('La veta de esta galería ya se agotó. El hueco queda abierto para volver a recorrerlo.'); return true; }
    if (toolTier < 1) { onStatus('La roca está compacta: consigue una pala de madera con Don Tacho o la carpintera para empezar a picar.'); return true; }
    const givesOre = (yielded + 1) % 2 === 0;
    const neededSlots = givesOre ? 2 : 1;
    if (getInventoryUsed() + neededSlots > getCarryCapacity()) { onStatus('La mochila necesita espacio para piedra y mineral. Entrega materiales o amplíala con Lina.'); return true; }
    const required = Math.max(1, (toolTier >= 3 ? 1 : toolTier >= 2 ? 2 : 4) - (keysFound[0] ? 1 : 0));
    site.hits += 1;
    if (site.hits >= required) {
      inventory.stone += 1;
      site.stoneYield = yielded + 1;
      site.hits = 0;
      const mineral = site.veinType || getVeinType(Math.floor(site.x / DIG_CELL_SIZE), Math.floor(site.z / DIG_CELL_SIZE));
      site.veinType = mineral;
      if (givesOre) inventory[mineral] += 1;
      if (site.stoneYield >= 4) site.phase = 'depleted';
      const oreText = givesOre ? ` y ${mineralNames[mineral]}` : '';
      onStatus(`Piedra ${site.stoneYield}/4${oreText}.`);
      onSound('pick');
    } else onStatus(`Roca compacta: ${site.hits}/${required}.`);
    if (!site.isMountainMine) updateMiningPatch(site);
    notifyEconomy();
    onSound('dig');
    return true;
  }

  function getVeinType(cellX, cellZ) {
    const index = ((cellX * 7 + cellZ * 11) % mineralItems.length + mineralItems.length) % mineralItems.length;
    return mineralItems[index];
  }

  function getMiningSite() {
    const cellX = Math.floor(player.position.x / DIG_CELL_SIZE);
    const cellZ = Math.floor(player.position.z / DIG_CELL_SIZE);
    const key = `${cellX},${cellZ}`;
    let site = miningSites.get(key);
    if (!site) {
      if (miningSites.size >= MAX_DIG_SITES) return null;
      site = { key, x: player.position.x, z: player.position.z, phase: 'soil', hits: 0, stoneYield: 0, veinType: getVeinType(cellX, cellZ), visual: null, tunnel: null };
      miningSites.set(key, site);
      updateMiningPatch(site);
      refreshGroundTileAt(site.x, site.z);
    }
    return site;
  }

  function mineGround() {
    const site = getMiningSite();
    if (!site) { onStatus('Ya excavaste muchos puntos. Explora una zona nueva o busca una cueva.'); return; }
    if (site.phase === 'depleted') { onStatus('Este afloramiento ya se agotó. Busca otra zona de tierra.'); return; }
    if (site.phase === 'soil') {
      const required = Math.max(1, (toolTier >= 1 ? 2 : 4) - (keysFound[0] ? 1 : 0));
      if (site.hits >= required - 1 && getInventoryUsed() >= getCarryCapacity()) { onStatus('La mochila está llena. Entrega materiales o compra una mochila antes de seguir excavando.'); return; }
      site.hits += 1;
      if (site.hits >= required) {
        inventory.dirt += 1; site.phase = 'stone'; site.hits = 0; site.stoneYield = 0;
        makeMineTunnel(site);
        updateMiningPatch(site);
        refreshGroundTileAt(site.x, site.z);
        const mineral = mineralNames[site.veinType] || 'un mineral';
        onStatus(`Se abrió un hueco con galería curva y una veta de ${mineral}. La pala de madera ya permite picar roca; cada dos bloques sale mineral.`);
        onSound('pick');
      } else {
        onStatus(`Capa de tierra: ${site.hits}/${required}. Sigue excavando este punto.`);
      }
      updateMiningPatch(site); notifyEconomy(); onSound('dig');
      return;
    }
    makeMineTunnel(site);
    onStatus(toolTier < 1 ? 'La galería ya está abierta. Consigue una pala de madera con Don Tacho o Lina para picar y extraer minerales.' : 'La galería ya está abierta: entra para extraer piedra y mineral de sus paredes.');
  }

  function openMerchant(villager) {
    const quest = getQuestState();
    const hasQuest = quest.stage < quest.total;
    hearStoryRumor();
    const rumorText = 'Dicen que hay tres llaves para controlar la realidad: la de la Raíz afloja tierra y roca, la de la Marea deja nadar y bucear mejor, y la del Eco hace saltar alto y descubrir lugares lejanos. Quien las reúne despierta un poder por cada llave… y alguien del pueblo decide seguirle.';
    const text = !hasQuest
      ? '¡Has completado los encargos del pueblo! Sigue explorando y visita a Lina o Bruno para mejorar tu equipo.'
      : !quest.accepted
        ? `${quest.title}: ${quest.step}`
        : quest.complete
          ? '¡Qué bien! Ya reuniste lo necesario. Entrégamelo para cobrar; también tengo herramientas sencillas.'
          : `${quest.title}: ${quest.step} Llevas ${quest.progress}.`;
    const fullText = `${rumorText} ${text}`;
    const missionActions = !hasQuest ? [] : !quest.accepted
      ? [{ id: 'accept-quest', label: `Aceptar misión · ${quest.title}`, primary: true }]
      : quest.complete
        ? [{ id: 'claim-quest', label: `Entregar misión · +${quest.reward} monedas`, primary: true }]
        : [{ id: 'quest-progress', label: `Misión en curso · ${quest.progress}`, disabled: true }];
    const actions = [
      ...missionActions,
      ...tools.filter(tool => tool.id === 'wooden-spade' || toolTier >= tool.tier).map(tool => ({ id: `buy:${tool.id}`, label: toolTier >= tool.tier ? `${tool.name} · ya la tienes` : `Comprar ${tool.name} · ${tool.price} monedas`, disabled: toolTier >= tool.tier || coins < tool.price })),
      { id: 'buy-weapon:trail-spear', label: weaponTier >= 1 ? 'Lanza de aventurero · ya la tienes' : 'Comprar lanza de aventurero · 14 monedas', disabled: weaponTier >= 1 || coins < 14 },
      { id: 'buy-accessory:boots', label: accessoryTier >= 1 ? 'Botas ligeras · ya las tienes' : 'Comprar botas ligeras · 8 monedas', disabled: accessoryTier >= 1 || coins < 8 },
      { id: 'buy-accessory:charm', label: accessoryTier >= 2 ? 'Amuleto protector · ya lo tienes' : 'Comprar amuleto protector · 18 monedas', disabled: accessoryTier >= 2 || accessoryTier < 1 || coins < 18 },
      { id: 'close', label: 'Cerrar' }
    ];
    showConversation({ speaker: `${villager.name} · Comerciante`, text: fullText, actions });
  }

  function canPayRecipe(cost) {
    return Object.entries(cost).every(([item, amount]) => (inventory[item] || 0) >= amount);
  }

  function payRecipe(cost) {
    if (!canPayRecipe(cost)) return false;
    Object.entries(cost).forEach(([item, amount]) => { inventory[item] -= amount; });
    return true;
  }

  function getHomeUpgrade() {
    if (homeLevel === 0) return { materials: { wood: 4, stone: 2 }, coins: 0, label: 'Ampliar casa · 4 madera + 2 piedra' };
    if (homeLevel === 1) return { materials: { wood: 5, ironOre: 2 }, coins: 8, label: 'Renovar casa · 5 madera + 2 hierro + 8 monedas' };
    return null;
  }

  function openHome() {
    const upgrade = getHomeUpgrade();
    const affordable = upgrade && coins >= upgrade.coins && canPayRecipe(upgrade.materials);
    showConversation({ speaker: 'Casa de Pompompurin', text: homeLevel === 0
      ? 'Este es tu hogar. Entra a descansar y reúne madera y piedra con Lina para hacerlo más acogedor.'
      : homeLevel === 1
        ? 'La casa ya tiene más espacio. Bruno puede ayudarte a conseguir hierro para la última mejora.'
        : 'Tu casa está completa: tiene una sala cálida y sitio para todo lo que has conseguido.', actions: [
      { id: 'enter-home', label: 'Entrar en casa', primary: true },
      { id: 'upgrade-home', label: upgrade?.label || 'Casa completamente mejorada', disabled: !affordable, primary: Boolean(affordable) },
      { id: 'close', label: 'Cerrar' }
    ] });
  }

  function openBlacksmith(villager) {
    const actions = [
      { id: 'craft:copper-pickaxe', label: 'Forjar pico de cobre · 3 Cu + 1 carbón', disabled: toolTier >= 2 || !canPayRecipe({ copperOre: 3, coal: 1 }), primary: toolTier < 2 },
      { id: 'craft:iron-pickaxe', label: 'Forjar pico de hierro · 4 Fe + 2 carbón', disabled: toolTier < 2 || toolTier >= 3 || !canPayRecipe({ ironOre: 4, coal: 2 }) },
      { id: 'craft:crystal-lantern', label: 'Farol de veta · 1 Cu + 1 carbón + 1 cristal', disabled: lanternOwned || !canPayRecipe({ copperOre: 1, coal: 1, crystal: 1 }) },
      { id: 'craft:wooden-spear', label: 'Fabricar lanza de madera · 3 madera + 1 piedra', disabled: weaponTier >= 1 || !canPayRecipe({ wood: 3, stone: 1 }) },
      { id: 'craft:iron-blade', label: 'Forjar hoja de hierro · 2 hierro + 1 madera', disabled: weaponTier < 1 || weaponTier >= 2 || !canPayRecipe({ ironOre: 2, wood: 1 }) },
      { id: 'close', label: 'Cerrar' }
    ];
    showConversation({ speaker: `${villager.name} · Herrero`, text: 'Trae las vetas de las galerías. Con cada pico se excava más rápido; también puedo forjar armas para defenderte de los lobos.', actions });
  }

  function openCarpenter(villager) {
    const actions = [
      { id: 'craft:wooden-spade', label: 'Armar pala de madera · 2 madera + 1 piedra', disabled: toolTier >= 1 || !canPayRecipe({ wood: 2, stone: 1 }), primary: toolTier < 1 },
      { id: 'craft:backpack', label: `Coser mochila de viaje · 4 madera + 2 piedra + 4 monedas${backpackOwned ? ' · ya la tienes' : ''}`, disabled: backpackOwned || coins < 4 || !canPayRecipe({ wood: 4, stone: 2 }) },
      { id: 'close', label: 'Cerrar' }
    ];
    showConversation({ speaker: `${villager.name} · Carpintera`, text: 'Recoge troncos en los dos aserraderos. Puedo armarte una pala resistente o ampliar la mochila para cargar más materiales.', actions });
  }

  function collectWood(pile) {
    if (!pile || pile.remaining <= 0) return false;
    if (getInventoryUsed() >= getCarryCapacity()) { onStatus('La mochila está llena. Usa comida, entrega materiales o mejora la capacidad con Lina.'); return false; }
    setWoodPileRemaining(pile, pile.remaining - 1);
    inventory.wood += 1;
    onSound('key'); onStatus(`Recogiste un tronco de ${pile.label}. Quedan ${pile.remaining} en el montón.`); notifyEconomy();
    return true;
  }

  function openFoodVendor(villager) {
    showConversation({
      speaker: `${villager.name} · Cocina`,
      text: 'Preparé algo dulce para el camino. La manzana calma el hambre; el pan y el pudín también ayudan a recuperar un poco de vida.',
      actions: [
        ...foods.map(food => ({
          id: `buy-food:${food.id}`,
          label: `${food.name} · ${food.price} monedas · +${food.hunger} hambre${food.health ? ` / +${food.health} vida` : ''}`,
          disabled: coins < food.price || getInventoryUsed() >= getCarryCapacity(),
          primary: food.id === 'bread'
        })),
        { id: 'close', label: 'Cerrar' }
      ]
    });
  }

  function openCave(cave) {
    const canMine = toolTier >= 2 && !cave.resourceTaken;
    const text = cave.resourceTaken
      ? 'La entrada está tranquila; ya extrajiste su cristal. Aún puedes recorrer la galería y buscar otra veta.'
      : toolTier < 2
        ? 'Una galería desciende en curva. Puedes explorarla; para extraer el cristal necesitarás un pico de cobre.'
        : 'Una galería desciende en curva y se ven vetas al fondo. Puedes explorarla o extraer el cristal con tu pico.';
    showConversation({ speaker: `Cueva ${String(cave.index + 1).padStart(2, '0')}`, text, actions: [
      { id: `enter-cave:${cave.id}`, label: 'Explorar galería', primary: true },
      { id: `search-cave:${cave.id}`, label: cave.resourceTaken ? 'Cueva explorada' : 'Buscar cristal', disabled: !canMine, primary: true },
      { id: 'close', label: 'Cerrar' }
    ] });
  }

  function openWaterSource(source) {
    activeWaterSource = source;
    const hasRoom = getInventoryUsed() < getCarryCapacity();
    const bottleLimitReached = inventory.water >= MAX_WATER_BOTTLES;
    const text = bottleLimitReached
      ? 'Tu cantimplora lleva suficiente agua por ahora. Bebe una ración para guardar otra.'
      : hasRoom
        ? 'El agua está fresca y limpia. Llena una ración para llevarla contigo; cada botella ocupa un espacio de mochila.'
        : 'La mochila está llena. Bebe o entrega algo antes de llenar otra botella.';
    showConversation({ speaker: source.name, text, actions: [
      { id: 'fill-water', label: 'Llenar una botella · gratis', disabled: !hasRoom || bottleLimitReached, primary: true },
      { id: 'close', label: 'Cerrar' }
    ] });
  }

  function openVillager(villager) {
    hearStoryRumor();
    const gameMinutes = (360 + worldTimeSeconds * 3) % 1440;
    const hour = gameMinutes / 60;
    const roleLines = {
      jardinera: ['Las flores de la plaza se abren de a poco; me gusta verlas después de la lluvia.', 'Si subes por el sendero de espiral, verás el pueblo entre los pinos.', 'Cuando la cantimplora esté vacía, prueba el pozo de la Pradera del Mirador.', 'A {name} le encantan {favorite}; por eso cuida cada rincón verde.'],
      cartero: ['Llevo cartas por todas las calles; el camino del oeste llega hasta Fuenteclara.', 'La casita amarilla del sur es de Pompompurin; a veces sale a recorrer la pradera.', 'Las farolas marcan la ruta de vuelta cuando cae la noche.', 'A {name} le encanta entregar noticias antes de que abra el mercado.'],
      pescador: ['En las lagunas puedes nadar y bajar un momento para ver los peces.', 'El manantial de Fuenteclara tiene agua fresca para la cantimplora.', 'A veces los peces se acercan a la orilla cuando deja de llover.', 'A {name} le gusta esperar en silencio; los mejores reflejos aparecen al atardecer.'],
      panadera: ['El pan de miel aguanta bien los viajes largos; deja espacio para una ración de agua.', 'La avenida de piedra conecta la plaza con dos pueblos pequeños.', 'Si te pierdes, abre Aventura: el mapa marca caminos, pozos y montañas.', 'A {name} le encanta el olor de la primera hornada.'],
      apicultora: ['Las abejas vuelan entre los prados floridos de Fuenteclara.', 'El manantial de las Luciérnagas no se seca; puedes llenar agua allí.', 'Cuando llueve, las colmenas se quedan tranquilas bajo los árboles.', 'A {name} le encanta {favorite}; lo encuentra por toda esta pradera.'],
      guardabosques: ['Los pinos más altos crecen al borde de las montañas del oeste.', 'Sube por el camino curvo, no por la pared: así llegas a la cueva sin perderte.', 'Vi huellas de lobo cerca de la sierra; mantén distancia si gruñen.', 'A {name} le gusta patrullar temprano, antes de que el valle despierte.']
    };
    const greeting = villager.activity === 'descansando'
      ? ['Qué noche tan tranquila. Mañana seguimos con nuestras historias.', 'Estoy tomando un descanso antes de recorrer la aldea.', 'Las luces del camino ayudan a encontrar la casa cuando oscurece.']
      : weather.type === 'rain'
        ? ['La lluvia deja el pasto con un olor buenísimo.', 'Me refugio un momento; los caminos brillan después de la lluvia.', 'Con esta lluvia las fuentes se llenan y las flores despiertan.']
        : hour < 12
          ? ['¡Buenos días! La plaza ya empieza a despertar.', 'Qué linda mañana para descubrir una calle nueva.', 'La luz de la mañana hace brillar los tejados.']
          : ['La plaza está más animada cuando cae la tarde.', 'Hay mucho más por ver si sigues los caminos del pueblo.', 'Al atardecer se ven las montañas color lavanda.'];
    const lines = [...greeting, ...(roleLines[villager.role] || ['Me gusta pasear por estas calles; cada rincón tiene una historia.', 'Pregunta a los vecinos: siempre saben dónde encontrar algo especial.', 'A {name} le encanta {favorite}.'])];
    let lineIndex = Math.floor(worldTimeSeconds / 5 + villager.aiSeed + villager.dialogueVisits * 3) % lines.length;
    if (lineIndex === villager.lastDialogueIndex) lineIndex = (lineIndex + 1 + Math.abs(villager.aiSeed) % (lines.length - 1)) % lines.length;
    villager.lastDialogueIndex = lineIndex;
    villager.dialogueVisits += 1;
    const line = lines[lineIndex].replaceAll('{name}', villager.name).replaceAll('{favorite}', villager.favorite);
    activeVillagerConversation = villager;
    const isFollower = villager.followerIndex !== undefined && followersJoined[villager.followerIndex];
    const placeLine = isFollower ? getFollowerPlaceLine(villager) : '';
    const storyLine = isFollower
      ? `Te sigo desde que ${KEY_POWERS[villager.followerIndex].name} despertó.${placeLine ? ` ${placeLine}` : ''} El rumor dice que quien reúna las tres podrá cambiar la realidad de la aldea.`
      : '¿Escuchaste el rumor? Tres llaves escondidas controlan la realidad: una afloja la tierra, otra manda en el agua y la tercera escucha desde lo alto.';
    showConversation({ speaker: `${villager.name} · ${villager.activity}`, text: `${storyLine} ${line}`, actions: [
      { id: 'ask-village', label: 'Pedir un consejo' },
      { id: 'ask-weather', label: 'Preguntar por el clima' },
      { id: 'close', label: 'Despedirse' }
    ] });
  }

  function interact() {
    if (won || inputPaused || socialConversationOpen) return false;
    if (homeMode) return exitHome();
    if (mineMode) {
      const nearExit = mineProgress < 1.45;
      return nearExit ? exitMine() : mineTunnelWall();
    }
    if (updateWaterMode(performance.now())) { toggleDive(); return true; }
    const target = nearestInteractive();
    if (target && target.distance <= 2.8) {
      if (target.type === 'wood') return collectWood(target.pile);
      if (target.type === 'home') { openHome(); return true; }
      if (target.type === 'key') {
        keysFound[target.index] = true;
        storyHeard = true;
        followersJoined[target.index] = true;
        refreshFollowers();
        const count = keysFound.filter(Boolean).length;
        onSound('key'); onProgress(count);
        const keyInfo = KEY_POWERS[target.index];
        onStatus(`${keyInfo.name}: ${keyInfo.power} ${FOLLOWER_NAMES[target.index]} decidió acompañarte.${count === 3 ? ' ¡El cofre ha aparecido en la plaza!' : ''}`);
        notifyEconomy();
        if (count === 3) {
          const chest = markers.find(marker => marker.kind === 'chest');
          if (chest) { chest.group.visible = true; chest.group.scale.setScalar(0.08); chest.collider.active = true; chestAppearedAt = performance.now(); }
          onSound('chest-ready');
        }
        updateActionPrompt(); return true;
      }
      if (target.type === 'chest') {
        if (keysFound.every(Boolean)) {
          won = true; chestOpened = true; onSound('chest-open'); onSound('win'); onStatus('¡El cofre se abre!'); onWin();
        } else onStatus('El cofre está cerrado: todavía faltan llaves.');
        return true;
      }
      onSound('ui');
      if (target.type === 'cave') openCave(target.cave);
      else if (target.type === 'mine') enterMine(target.site, target.progress);
      else if (target.type === 'water-source') openWaterSource(target.source);
      else if (target.villager.role === 'comerciante') openMerchant(target.villager);
      else if (target.villager.role === 'vendedor-comida') openFoodVendor(target.villager);
      else if (target.villager.role === 'herrero') openBlacksmith(target.villager);
      else if (target.villager.role === 'carpintera') openCarpenter(target.villager);
      else openVillager(target.villager);
      return true;
    }
    onSound('dig');
    mineGround();
    return true;
  }

  function talk() {
    if (won || inputPaused || socialConversationOpen) return false;
    const villager = villagers
      .filter(entry => entry.followerIndex === undefined || followersJoined[entry.followerIndex])
      .map(entry => ({ entry, distance: Math.hypot(player.position.x - entry.person.position.x, player.position.z - entry.person.position.z) }))
      .filter(candidate => candidate.distance <= 3.1)
      .sort((a, b) => a.distance - b.distance)[0]?.entry;
    if (!villager) return false;
    onSound('ui');
    if (villager.role === 'comerciante') openMerchant(villager);
    else if (villager.role === 'vendedor-comida') openFoodVendor(villager);
    else if (villager.role === 'herrero') openBlacksmith(villager);
    else if (villager.role === 'carpintera') openCarpenter(villager);
    else openVillager(villager);
    return true;
  }

  function dig() {
    if (won || inputPaused || socialConversationOpen) return false;
    return interact();
  }

  function attack() {
    if (won || inputPaused || socialConversationOpen || homeMode || mineMode) return false;
    if (weaponTier < 1) { onStatus('Primero compra o fabrica un arma con Don Tacho o Bruno.'); return false; }
    const now = performance.now();
    if (now < attackCooldown) return false;
    const target = mountainAnimals
      .filter(animal => !animal.defeated)
      .map(animal => ({ animal, distance: Math.hypot(player.position.x - animal.group.position.x, player.position.z - animal.group.position.z) }))
      .filter(candidate => candidate.distance <= 3.7 && Math.abs(player.position.y - candidate.animal.group.position.y) < 3.5)
      .sort((a, b) => a.distance - b.distance)[0]?.animal;
    if (!target) { onSound('attack-swing'); onStatus('No hay un animal cerca para atacar.'); return false; }
    attackCooldown = now + 680;
    target.health = Math.max(0, (Number(target.health) || 3) - (weaponTier >= 2 ? 2 : 1));
    playerYaw = Math.atan2(target.group.position.x - player.position.x, target.group.position.z - player.position.z); player.rotation.y = playerYaw;
    onSound('hit');
    if (target.health <= 0) {
      target.defeated = true; target.group.visible = false;
      if (target.mapFeature) target.mapFeature.hidden = true;
      coins += 3;
      onStatus(`Derrotaste a ${target.name} y encontraste 3 monedas.`);
      notifyEconomy();
    } else onStatus(`Golpeaste a ${target.name}. Le quedan ${target.health} golpes.`);
    return true;
  }

  function socialAction(actionId) {
    if (!actionId) return false;
    if (actionId === 'close') {
      socialConversationOpen = false;
      activeVillagerConversation = null;
      activeWaterSource = null;
      currentActionPrompt = '';
      updateActionPrompt();
      return true;
    }
    if (actionId === 'enter-home') {
      socialConversationOpen = false;
      activeVillagerConversation = null;
      return enterHome();
    }
    if (actionId === 'upgrade-home') {
      const upgrade = getHomeUpgrade();
      if (!upgrade || coins < upgrade.coins || !payRecipe(upgrade.materials)) { onStatus('Te faltan materiales o monedas para mejorar la casa.'); return false; }
      coins -= upgrade.coins; homeLevel += 1; buildHomeInterior();
      onSound('key'); onStatus(homeLevel === 1 ? 'Lina amplió tu casa: ahora tiene más muebles y un rincón de lectura.' : 'La casa quedó renovada con una sala cálida y chimenea.');
      notifyEconomy(); openHome(); return true;
    }
    if (actionId === 'buy-weapon:trail-spear') {
      if (weaponTier >= 1 || coins < 14) { onStatus('La lanza de aventurero cuesta 14 monedas.'); return false; }
      coins -= 14; weaponTier = 1; onStatus('Compraste una lanza de aventurero. Ya puedes defenderte de los lobos.');
      onSound('key'); notifyEconomy(); const merchant = villagers.find(v => v.role === 'comerciante'); if (merchant) openMerchant(merchant); return true;
    }
    if (actionId.startsWith('buy-accessory:')) {
      const accessory = actionId.slice('buy-accessory:'.length);
      const tier = accessory === 'boots' ? 1 : accessory === 'charm' ? 2 : 0;
      const price = tier === 1 ? 8 : 18;
      if (!tier || accessoryTier >= tier || accessoryTier < tier - 1 || coins < price) { onStatus('No puedes comprar ese accesorio todavía o te faltan monedas.'); return false; }
      coins -= price; accessoryTier = tier;
      onStatus(tier === 1 ? 'Compraste botas ligeras: ahora corres un poco más rápido.' : 'El amuleto protector reduce el daño de los lobos.');
      onSound('key'); notifyEconomy(); const merchant = villagers.find(v => v.role === 'comerciante'); if (merchant) openMerchant(merchant); return true;
    }
    if (actionId === 'accept-quest') {
      const quest = quests[questStage];
      if (!quest || questAccepted) return false;
      questAccepted = true;
      onSound('key'); onStatus(`Aceptaste «${quest.title}». Sigue la marca dorada en el mapa.`); notifyEconomy();
      const merchant = villagers.find(villager => villager.role === 'comerciante');
      if (merchant) openMerchant(merchant);
      return true;
    }
    if (actionId === 'ask-village' && activeVillagerConversation) {
      const villager = activeVillagerConversation;
      if (villager.followerIndex !== undefined && followersJoined[villager.followerIndex]) {
        showConversation({ speaker: `${villager.name} · consejo`, text: getFollowerHint(villager), actions: [{ id: 'ask-village', label: 'Otro consejo' }, { id: 'close', label: 'Gracias' }] });
        return true;
      }
      const advice = {
        jardinera: ['Para llegar a las cimas, busca los senderos en espiral; son anchos y se pueden subir caminando.', 'Los manantiales están junto a los pueblos. El agua ocupa espacio en la mochila, así que bebe cuando lo necesites.', 'Abre Aventura para ver las rutas entre la plaza, Fuenteclara y el Mirador.'],
        cartero: ['La casa amarilla de Pompompurin está al sur; la avenida de piedra te trae de vuelta a la plaza.', 'Los dos pueblos nuevos están al final de los caminos del oeste y del este.', 'Busca las farolas al anochecer; señalan cruces y plazas.'],
        pescador: ['Las lagunas están al este, oeste y sur. Entra al agua y pulsa la acción para bucear.', 'Puedes cargar agua en los pozos del pueblo; no hace falta gastar monedas.', 'Las minas de montaña tienen entradas con rieles y una galería curva por dentro.'],
        panadera: ['Excava en distintos puntos: primero sale tierra y después se abre una mina curva. Don Tacho vende picos y mochila.', 'Una botella de agua y algo de comida hacen más llevadero el paseo largo.', 'El camino del este lleva a la Pradera del Mirador; allí hay un pozo y un buen sitio para descansar.'],
        apicultora: ['El manantial está en medio de la plaza de Fuenteclara; toca “Llenar agua” cuando estés cerca.', 'Las flores silvestres crecen en los bordes del camino, lejos de las casas.', 'Si caminas al norte verás las montañas que rodean nuestro valle.'],
        guardabosques: ['La senda de espiral sube por la montaña y pasa junto a cuevas y pinos.', 'Los lobos patrullan algunas cumbres; si te acercas mucho, aléjate después del gruñido.', 'La ruta de vuelta a la plaza sigue el camino de piedra hacia el oeste.']
      };
      const lines = advice[villager.role] || ['Sigue los caminos de piedra y abre Aventura para localizar pozos, montañas y entradas de mina.', 'Pregunta a otra persona del pueblo; cada quien conoce un rincón distinto.'];
      let adviceIndex = Math.floor(worldTimeSeconds / 11 + villager.aiSeed + villager.dialogueVisits) % lines.length;
      if (adviceIndex === villager.lastAdviceIndex) adviceIndex = (adviceIndex + 1) % lines.length;
      villager.lastAdviceIndex = adviceIndex;
      showConversation({ speaker: `${villager.name} · consejo`, text: lines[adviceIndex], actions: [{ id: 'ask-village', label: 'Otro consejo' }, { id: 'close', label: 'Gracias' }] });
      return true;
    }
    if (actionId === 'ask-weather' && activeVillagerConversation) {
      const weatherLines = weather.type === 'rain'
        ? ['Está lloviendo; los caminos resbalan un poco y las flores agradecen el agua.', 'La lluvia está pasando por el valle. Cerca de una casa se está más a gusto.']
        : weather.type === 'tornado'
          ? ['¡El viento del tornado viene del borde del pueblo! Quédate lejos de su remolino.', 'El cielo está inquieto por la sierra; espera a que el tornado se aleje antes de cruzar el prado.']
          : ['El cielo está despejado; es buen momento para explorar los senderos.', 'Hoy la luz está bonita sobre los tejados y las montañas.'];
      const line = weatherLines[Math.floor(worldTimeSeconds / 13 + activeVillagerConversation.aiSeed) % weatherLines.length];
      showConversation({ speaker: `${activeVillagerConversation.name} · clima`, text: line, actions: [{ id: 'ask-village', label: 'Pedir un consejo' }, { id: 'close', label: 'Despedirse' }] });
      return true;
    }
    if (actionId === 'fill-water' && activeWaterSource) {
      if (inventory.water >= MAX_WATER_BOTTLES || getInventoryUsed() >= getCarryCapacity()) {
        onStatus(inventory.water >= MAX_WATER_BOTTLES ? 'Ya llevas suficiente agua en la cantimplora.' : 'La mochila está llena; libera un espacio antes de llenar agua.');
        openWaterSource(activeWaterSource);
        return false;
      }
      inventory.water += 1;
      onSound('water-fill'); onStatus(`Llenaste una ración de agua en ${activeWaterSource.name}.`); notifyEconomy();
      openWaterSource(activeWaterSource);
      return true;
    }
    if (actionId.startsWith('buy-food:')) {
      const food = foods.find(entry => entry.id === actionId.slice('buy-food:'.length));
      if (!food || coins < food.price || getInventoryUsed() >= getCarryCapacity()) {
        onStatus(!food || coins < (food?.price || Infinity) ? 'No tienes monedas suficientes para esa comida.' : 'La mochila está llena. Usa una comida antes de comprar más.');
        return false;
      }
      coins -= food.price;
      inventory[food.id] += 1;
      onSound('buy'); onStatus(`Compraste ${food.name}. Toca su casilla del inventario para comerla.`); notifyEconomy();
      const vendor = villagers.find(entry => entry.role === 'vendedor-comida');
      if (vendor) openFoodVendor(vendor);
      return true;
    }
    if (actionId.startsWith('craft:')) {
      const recipe = actionId.slice('craft:'.length);
      if (recipe === 'wooden-spade') {
        if (toolTier >= 1 || !payRecipe({ wood: 2, stone: 1 })) { onStatus('Para armar la pala necesitas 2 maderas y 1 piedra.'); return false; }
        toolTier = 1; onStatus('Lina armó una pala de madera: ya puedes abrir galerías y picar sus paredes.');
        onSound('key'); notifyEconomy(); const artisan = villagers.find(v => v.role === 'carpintera'); if (artisan) openCarpenter(artisan); return true;
      }
      if (recipe === 'backpack') {
        if (backpackOwned || coins < 4 || !payRecipe({ wood: 4, stone: 2 })) { onStatus('La mochila requiere 4 maderas, 2 piedras y 4 monedas.'); return false; }
        coins -= 4; backpackOwned = true; onStatus(`Mochila de viaje lista: ahora tienes ${getCarryCapacity()} espacios.`);
        onSound('key'); notifyEconomy(); const artisan = villagers.find(v => v.role === 'carpintera'); if (artisan) openCarpenter(artisan); return true;
      }
      if (recipe === 'wooden-spear') {
        if (weaponTier >= 1 || !payRecipe({ wood: 3, stone: 1 })) { onStatus('La lanza de madera necesita 3 maderas y 1 piedra.'); return false; }
        weaponTier = 1; onStatus('Bruno fabricó una lanza de madera para defenderte de los lobos.');
        onSound('key'); notifyEconomy(); const smith = villagers.find(v => v.role === 'herrero'); if (smith) openBlacksmith(smith); return true;
      }
      if (recipe === 'iron-blade') {
        if (weaponTier < 1 || weaponTier >= 2 || !payRecipe({ ironOre: 2, wood: 1 })) { onStatus('La hoja de hierro requiere una lanza inicial, 2 minerales de hierro y 1 madera.'); return false; }
        weaponTier = 2; onStatus('Bruno reforzó tu lanza con una hoja de hierro: ahora causa más daño.');
        onSound('key'); notifyEconomy(); const smith = villagers.find(v => v.role === 'herrero'); if (smith) openBlacksmith(smith); return true;
      }
      if (recipe === 'copper-pickaxe') {
        if (toolTier >= 2 || !payRecipe({ copperOre: 3, coal: 1 })) { onStatus('El pico de cobre necesita 3 minerales de cobre y 1 carbón.'); return false; }
        toolTier = 2; onStatus('Bruno forjó el pico de cobre. Las vetas se extraen con la mitad de golpes.');
        onSound('key'); notifyEconomy(); const artisan = villagers.find(v => v.role === 'herrero'); if (artisan) openBlacksmith(artisan); return true;
      }
      if (recipe === 'iron-pickaxe') {
        if (toolTier < 2 || toolTier >= 3 || !payRecipe({ ironOre: 4, coal: 2 })) { onStatus('El pico de hierro requiere el de cobre, 4 minerales de hierro y 2 carbón.'); return false; }
        toolTier = 3; onStatus('Bruno forjó el pico de hierro: cada bloque de roca cae de un golpe.');
        onSound('key'); notifyEconomy(); const artisan = villagers.find(v => v.role === 'herrero'); if (artisan) openBlacksmith(artisan); return true;
      }
      if (recipe === 'crystal-lantern') {
        if (lanternOwned || !payRecipe({ copperOre: 1, coal: 1, crystal: 1 })) { onStatus('El farol de veta necesita 1 cobre, 1 carbón y 1 cristal.'); return false; }
        lanternOwned = true; minerLamp.visible = true; onStatus('El farol de cristal quedó encendido y te acompañará bajo tierra.');
        onSound('key'); notifyEconomy(); const artisan = villagers.find(v => v.role === 'herrero'); if (artisan) openBlacksmith(artisan); return true;
      }
      return false;
    }
    if (actionId.startsWith('buy:')) {
      if (actionId === 'buy:backpack') {
        if (backpackOwned || coins < BACKPACK_PRICE) { onStatus('La mochila ampliada se fabrica con Lina en la Carpintería del Mirador.'); return false; }
        return false;
      }
      const tool = tools.find(entry => entry.id === actionId.slice(4));
      if (!tool || tool.id !== 'wooden-spade' && toolTier < tool.tier || toolTier >= tool.tier || coins < tool.price) { onStatus('La pala inicial se compra a Don Tacho; los picos de cobre y hierro se forjan con minerales.'); return false; }
      coins -= tool.price; toolTier = tool.tier;
      onSound('buy'); onStatus(`Compraste ${tool.name}.`); notifyEconomy();
      const merchant = villagers.find(v => v.role === 'comerciante'); if (merchant) openMerchant(merchant);
      return true;
    }
    if (actionId === 'claim-quest') {
      const quest = quests[questStage];
      if (!quest || !questAccepted || (inventory[quest.item] || 0) < quest.goal) { onStatus('Acepta la misión y reúne el material antes de entregarlo.'); return false; }
      inventory[quest.item] -= quest.goal; coins += quest.reward; questStage += 1; questAccepted = false;
      onSound('key'); onStatus(`Misión completada: ganaste ${quest.reward} monedas.`); notifyEconomy();
      const merchant = villagers.find(v => v.role === 'comerciante'); if (merchant) openMerchant(merchant);
      return true;
    }
    if (actionId.startsWith('enter-cave:')) {
      const cave = caves.find(entry => entry.id === actionId.slice('enter-cave:'.length));
      if (!cave) return false;
      socialConversationOpen = false;
      activeVillagerConversation = null;
      return enterMine(cave, 0);
    }
    if (actionId.startsWith('search-cave:')) {
      const cave = caves.find(entry => entry.id === actionId.slice('search-cave:'.length));
      if (!cave || cave.resourceTaken || toolTier < 2) { onStatus('Necesitas un pico y una veta disponible para extraer cristales.'); return false; }
      if (getInventoryUsed() >= getCarryCapacity()) { onStatus('La mochila está llena. Entrega materiales o amplíala antes de recoger el cristal.'); return false; }
      cave.resourceTaken = true; inventory.crystal += 1;
      onSound('key'); onStatus('Encontraste un cristal azul en la cueva.'); notifyEconomy(); openCave(cave);
      return true;
    }
    return false;
  }

  function consumeFood(foodId) {
    const food = foods.find(entry => entry.id === foodId);
    if (!food || inventory[food.id] <= 0) { onStatus('No tienes esa comida en la mochila.'); return false; }
    inventory[food.id] -= 1;
    onFoodEaten({ id: food.id, name: food.name, hunger: food.hunger, health: food.health });
    onSound('eat'); onStatus(`Comiste ${food.name}: +${food.hunger} de hambre${food.health ? ` y +${food.health} de vida` : ''}.`);
    notifyEconomy();
    return true;
  }

  function consumeWater() {
    if (inventory.water <= 0) { onStatus('No llevas agua. Busca una fuente, manantial o pozo para llenar la cantimplora.'); return false; }
    inventory.water -= 1;
    onWaterDrunk({ amount: 42, name: 'agua de manantial' });
    onSound('drink'); onStatus('Bebiste agua fresca: recuperaste sed.'); notifyEconomy();
    return true;
  }

  function getMapBounds() {
    const bounds = { minX: Infinity, maxX: -Infinity, minZ: Infinity, maxZ: -Infinity };
    const include = (x, z, halfX = 0, halfZ = halfX, rotation = 0) => {
      const cos = Math.abs(Math.cos(rotation)); const sin = Math.abs(Math.sin(rotation));
      const extentX = cos * halfX + sin * halfZ;
      const extentZ = sin * halfX + cos * halfZ;
      bounds.minX = Math.min(bounds.minX, x - extentX); bounds.maxX = Math.max(bounds.maxX, x + extentX);
      bounds.minZ = Math.min(bounds.minZ, z - extentZ); bounds.maxZ = Math.max(bounds.maxZ, z + extentZ);
    };
    roadSegments.forEach(road => include(road.x, road.z, road.width * 0.5, road.depth * 0.5));
    mountainMapPoints.forEach(mountain => include(mountain.x, mountain.z, mountain.hillRadius || mountain.radius * 1.55, mountain.hillRadius || mountain.radius * 1.55));
    lakeZones.forEach(lake => include(lake.x, lake.z, lake.rx, lake.rz));
    mapFeatures.forEach(feature => include(feature.x, feature.z, feature.halfX, feature.halfZ, feature.rotation));
    caves.forEach(cave => include(cave.x, cave.z, cave.openingRadius + 2));
    miningSites.forEach(site => {
      include(site.x, site.z, 2, 2);
      if (site.tunnel) include(site.tunnel.end.x, site.tunnel.end.z, 2, 2);
    });
    include(digZone.x, digZone.z, 5, 5); include(merchantSpot.x, merchantSpot.z, 3, 3); include(spawnSpot.x, spawnSpot.z, 4, 4);
    const margin = 7;
    return { minX: bounds.minX - margin, maxX: bounds.maxX + margin, minZ: bounds.minZ - margin, maxZ: bounds.maxZ + margin };
  }

  function getMapState() {
    const quest = getQuestState();
    const isDiscovered = placeId => !placeId || placeId === 'aldea' || discoveredSettlements.includes(placeId);
    const visibleSettlements = settlements.filter(settlement => discoveredSettlements.includes(settlement.id));
    const visibleFeatures = mapFeatures.filter(feature => !feature.hidden && isDiscovered(feature.placeId));
    const targetPlaceId = quest.target?.placeId || '';
    const includeTargetSettlement = targetPlaceId && !discoveredSettlements.includes(targetPlaceId)
      ? settlements.filter(settlement => settlement.id === targetPlaceId)
      : [];
    return {
      player: {
        x: player.position.x,
        z: player.position.z,
        rotation: player.rotation.y
      },
      target: quest.target,
      settlements: [...visibleSettlements, ...includeTargetSettlement].map(settlement => ({ ...settlement })),
      discoveredPlaces: PLACES.filter(place => discoveredSettlements.includes(place.id)).map(place => place.id),
      places: PLACES.map(place => ({ ...place, discovered: discoveredSettlements.includes(place.id) })),
      discoveryRadius: discoveryRadius(),
      story: getStoryState(),
      roads: roadSegments.map(road => ({ ...road })),
      mountains: mountainMapPoints.map(mountain => ({ ...mountain })),
      trails: mountainTrails.map(trail => ({ points: trail.samples.map(point => ({ x: point.x, z: point.z })) })),
      lakes: lakeZones.map(lake => ({ ...lake })),
      caves: caves.map(({ id, index, x, z, resourceTaken }) => ({ id, index, x, z, resourceTaken })),
      miningSites: [...miningSites.values()].map(site => ({
        x: site.x, z: site.z, phase: site.phase, veinType: site.veinType,
        tunnelEnd: site.tunnel ? { ...site.tunnel.end } : null,
        tunnelPath: site.tunnel ? Array.from({ length: 21 }, (_, index) => {
          const point = site.tunnel.curve.getPointAt(index / 20);
          return { x: point.x, z: point.z };
        }) : []
      })),
      features: [
        ...visibleFeatures.map(feature => ({ ...feature })),
        ...villagers.filter(villager => isDiscovered(villager.placeId) && (villager.followerIndex === undefined || followersJoined[villager.followerIndex])).map(villager => ({
          id: `person-${villager.name}`, kind: 'person', x: villager.person.position.x, z: villager.person.position.z,
          rotation: villager.person.rotation.y, halfX: 0.24, halfZ: 0.24, color: '#8b8375', label: villager.name
        }))
      ],
      bounds: getMapBounds(),
      merchant: { x: merchantSpot.x, z: merchantSpot.z },
      quest, missions: getMissionStates()
    };
  }

  function getState() {
    return {
      version: 1,
      x: mineMode && activeMine ? activeMine.x : player.position.x,
      z: mineMode && activeMine ? activeMine.z : player.position.z,
      rotation: player.rotation.y,
      keysFound: [...keysFound],
      keys: keysFound.filter(Boolean).length,
      won,
      chestOpened,
      worldTimeSeconds,
      running,
      jumping: jumpHeight > 0.08,
      jumpHeight,
      swimming: Boolean(activeLake),
      diving,
      weather: { ...weather },
      coins,
      toolTier,
      backpackOwned,
      inventory: { ...inventory },
      questStage,
      questAccepted,
      storyHeard,
      followersJoined: [...followersJoined],
      discoveredSettlements: [...discoveredSettlements],
      lanternOwned,
      weaponTier,
      accessoryTier,
      homeLevel,
      homeMode,
      mountainAnimalsDefeated: mountainAnimals.map(animal => Boolean(animal.defeated)),
      woodPiles: woodPiles.map(pile => pile.remaining),
      mine: mineMode && activeMine ? { key: activeMine.key, progress: mineProgress, lateral: mineLateral } : null,
      mountainMineSites: mountainMines.map(site => ({ key: site.key, phase: site.phase, hits: site.hits, stoneYield: site.stoneYield })),
      miningSites: [...miningSites.values()].map(site => ({
        key: site.key, x: site.x, z: site.z, phase: site.phase, hits: site.hits, veinType: site.veinType,
        stoneYield: Math.max(0, Number(site.stoneYield) || 0), hasTunnel: Boolean(site.tunnel)
      })),
      caveResources: caves.map(cave => Boolean(cave.resourceTaken))
    };
  }

  function restoreState(state) {
    if (!state || state.version !== 1) return false;
    if (mineMode) exitMine();
    if (homeMode) exitHome();
    const x = Number(state.x); const z = Number(state.z); const rotation = Number(state.rotation || 0);
    if (![x, z, rotation].every(Number.isFinite) || Math.abs(x) > 2000 || Math.abs(z) > 2000) return false;
    const flags = Array.isArray(state.keysFound) && state.keysFound.length === 3
      ? state.keysFound.map(Boolean)
      : [false, false, false];
    const savedHomeMode = Boolean(state.homeMode);
    const savedMineMode = Boolean(state.mine);
    const insideHomeBounds = Math.abs(x - homeDoor.x) <= 3.6 && z >= 106.7 && z <= 112.65;
    const groundY = savedHomeMode ? 0 : getMountainHeightAt(x, z);
    if (savedHomeMode ? !insideHomeBounds : !savedMineMode && isPositionBlocked(x, z, groundY)) return false;

    player.position.set(x, groundY, z); playerYaw = rotation; player.rotation.y = rotation; releaseMovement();
    coins = Math.max(0, Math.min(999999, Math.floor(Number.isFinite(Number(state.coins)) ? Number(state.coins) : 0)));
    toolTier = Math.max(0, Math.min(tools.length, Math.floor(Number.isFinite(Number(state.toolTier)) ? Number(state.toolTier) : 0)));
    backpackOwned = Boolean(state.backpackOwned);
    lanternOwned = Boolean(state.lanternOwned);
    weaponTier = Math.max(0, Math.min(2, Math.floor(Number.isFinite(Number(state.weaponTier)) ? Number(state.weaponTier) : 0)));
    accessoryTier = Math.max(0, Math.min(2, Math.floor(Number.isFinite(Number(state.accessoryTier)) ? Number(state.accessoryTier) : 0)));
    homeLevel = Math.max(0, Math.min(2, Math.floor(Number.isFinite(Number(state.homeLevel)) ? Number(state.homeLevel) : 0)));
    buildHomeInterior();
    minerLamp.visible = lanternOwned;
    for (const key of Object.keys(inventory)) {
      const value = Number(state.inventory?.[key]);
      inventory[key] = Math.max(0, Math.min(9999, Math.floor(Number.isFinite(value) ? value : 0)));
    }
    questStage = Math.max(0, Math.min(quests.length, Math.floor(Number.isFinite(Number(state.questStage)) ? Number(state.questStage) : 0)));
    questAccepted = Object.prototype.hasOwnProperty.call(state, 'questAccepted') ? Boolean(state.questAccepted) : questStage < quests.length;
    if (questStage >= quests.length) questAccepted = false;
    clearMiningSites();
    if (Array.isArray(state.miningSites)) state.miningSites.slice(0, MAX_DIG_SITES).forEach(saved => {
      const sx = Number(saved?.x); const sz = Number(saved?.z);
      if (![sx, sz].every(Number.isFinite) || Math.abs(sx) > 2000 || Math.abs(sz) > 2000 || !['soil', 'stone', 'depleted'].includes(saved.phase)) return;
      const key = `${Math.floor(sx / DIG_CELL_SIZE)},${Math.floor(sz / DIG_CELL_SIZE)}`;
      if (miningSites.has(key)) return;
      const site = {
        key, x: sx, z: sz, phase: saved.phase,
        hits: Math.max(0, Math.min(4, Math.floor(Number(saved.hits) || 0))),
        stoneYield: Math.max(0, Math.min(4, Math.floor(Number(saved.stoneYield) || 0))),
        veinType: mineralItems.includes(saved.veinType) ? saved.veinType : getVeinType(Math.floor(sx / DIG_CELL_SIZE), Math.floor(sz / DIG_CELL_SIZE)),
        visual: null, tunnel: null
      };
      miningSites.set(key, site);
      updateMiningPatch(site);
      // En partidas antiguas la capa de piedra ya existía, aunque no se guardara el túnel.
      if (site.phase !== 'soil' || Boolean(saved.hasTunnel)) makeMineTunnel(site);
      if (site.phase !== 'soil') refreshGroundTileAt(site.x, site.z);
    });
    mountainMines.forEach(site => {
      const saved = Array.isArray(state.mountainMineSites) ? state.mountainMineSites.find(entry => entry?.key === site.key) : null;
      site.phase = saved && ['stone', 'depleted'].includes(saved.phase) ? saved.phase : 'stone';
      site.hits = Math.max(0, Math.min(3, Math.floor(Number(saved?.hits) || 0)));
      site.stoneYield = Math.max(0, Math.min(4, Math.floor(Number(saved?.stoneYield) || 0)));
    });
    mountainAnimals.forEach((animal, index) => {
      animal.defeated = Boolean(state.mountainAnimalsDefeated?.[index]);
      animal.group.visible = !animal.defeated;
      if (animal.mapFeature) animal.mapFeature.hidden = animal.defeated;
    });
    caves.forEach((cave, index) => { cave.resourceTaken = Boolean(state.caveResources?.[index]); });
    woodPiles.forEach((pile, index) => setWoodPileRemaining(pile, Array.isArray(state.woodPiles) ? state.woodPiles[index] ?? pile.total : pile.total));
    flags.forEach((found, i) => { keysFound[i] = found; });
    const savedFollowers = Array.isArray(state.followersJoined) ? state.followersJoined : null;
    followersJoined.forEach((_, index) => {
      followersJoined[index] = savedFollowers ? Boolean(savedFollowers[index]) : Boolean(flags[index]);
    });
    storyHeard = Object.prototype.hasOwnProperty.call(state, 'storyHeard') ? Boolean(state.storyHeard) : flags.some(Boolean);
    const savedDiscovered = Array.isArray(state.discoveredSettlements)
      ? state.discoveredSettlements.filter(id => PLACES.some(place => place.id === id))
      : [];
    discoveredSettlements = [...new Set(['aldea', 'fuenteclara', 'mirador', ...savedDiscovered])];
    const restoreRadius = flags[2] ? 78 : 56;
    PLACES.forEach(place => {
      if (!discoveredSettlements.includes(place.id) && Math.hypot(x - place.x, z - place.z) <= restoreRadius) {
        discoveredSettlements.push(place.id);
      }
    });
    refreshFollowers();
    won = Boolean(state.won) && flags.every(Boolean);
    chestOpened = Boolean(state.chestOpened) && won;
    chestAppearedAt = 0;
    const chest = markers.find(marker => marker.kind === 'chest');
    if (chest) {
      const allKeys = flags.every(Boolean);
      chest.group.visible = allKeys;
      chest.group.scale.setScalar(1);
      chest.group.position.copy(chestSpot);
      chest.collider.active = allKeys;
    }

    const savedTime = Number(state.worldTimeSeconds);
    if (Number.isFinite(savedTime) && savedTime >= 0 && savedTime < 1e8) worldTimeSeconds = savedTime;
    const savedWeather = state.weather;
    if (savedWeather && ['clear', 'rain', 'tornado'].includes(savedWeather.type)) {
      const nextAt = Number(savedWeather.nextAt); const until = Number(savedWeather.until);
      const wx = Number(savedWeather.x); const wz = Number(savedWeather.z);
      if ([nextAt, until, wx, wz].every(Number.isFinite)) {
        weather = { type: savedWeather.type, nextAt, until, x: wx, z: wz, seed: Number(savedWeather.seed) || 0 };
      }
    }
    if (weather.type !== 'clear' && weather.until <= worldTimeSeconds) weather = { type: 'clear', nextAt: worldTimeSeconds + 68, until: 0, x: 0, z: 0, seed: weather.seed + 1 };
    activeLake = null; diving = false; diveUntil = 0; swimBlend = 0; diveBlend = 0;
    updateWaterMode(performance.now());
    if (Boolean(state.diving) && activeLake) { diving = true; diveUntil = performance.now() + (flags[1] ? DIVE_DURATION_MS * 1.9 : DIVE_DURATION_MS); }
    onProgress(flags.filter(Boolean).length);
    notifyWaterState();
    notifyEconomy(); currentActionPrompt = ''; updateActionPrompt();
    const savedMine = state.mine;
    if (savedMine && typeof savedMine.key === 'string') {
      const site = miningSites.get(savedMine.key) || mountainMines.find(entry => entry.key === savedMine.key) || caves.find(entry => entry.key === savedMine.key);
      const progress = Number(savedMine.progress);
      const lateral = Number(savedMine.lateral);
      if (!savedHomeMode && site && !site.tunnel) makeMineTunnel(site);
      if (!savedHomeMode && site?.tunnel && Number.isFinite(progress) && Number.isFinite(lateral)) enterMine(site, progress, lateral, true);
    }
    if (savedHomeMode) enterHome(true);
    nextEnvironmentNotice = 0;
    return true;
  }

  function reset() {
    if (mineMode) exitMine();
    if (homeMode) exitHome();
    player.position.copy(spawnSpot);
    releaseMovement();
    activeLake = null; diving = false; swimBlend = 0; diveBlend = 0; diveUntil = 0;
    currentSpeed = 0;
    notifyWaterState();
    keysFound.fill(false); won = false; chestOpened = false;
    storyHeard = false;
    followersJoined.fill(false);
    discoveredSettlements = ['aldea', 'fuenteclara', 'mirador'];
    refreshFollowers();
    coins = 0; toolTier = 0; backpackOwned = false;
    weaponTier = 0; accessoryTier = 0; homeLevel = 0; buildHomeInterior();
    Object.keys(inventory).forEach(key => { inventory[key] = 0; });
    mountainMines.forEach(site => { site.phase = 'stone'; site.hits = 0; site.stoneYield = 0; });
    questStage = 0;
    questAccepted = false;
    clearMiningSites(); caves.forEach(cave => { cave.resourceTaken = false; });
    lanternOwned = false; minerLamp.visible = false;
    mountainAnimals.forEach(animal => { animal.defeated = false; animal.health = 3; animal.group.visible = true; if (animal.mapFeature) animal.mapFeature.hidden = false; });
    woodPiles.forEach(pile => setWoodPileRemaining(pile, pile.total));
    worldTimeSeconds = 48; weather = { type: 'clear', nextAt: 122, until: 0, x: 0, z: 0, seed: 0 };
    stepClock = 0; chestAppearedAt = 0; nextEnvironmentNotice = 0;
    footRipples.forEach(ripple => { ripple.mesh.visible = false; ripple.life = 1; });
    markers.forEach(m => {
      m.group.visible = m.kind !== 'chest';
      if (m.kind === 'chest') { m.group.scale.setScalar(1); m.collider.active = false; }
    });
    onProgress(0);
    notifyEconomy(); currentActionPrompt = ''; updateActionPrompt();
    onStatus('Explora la aldea y descubre sus secretos.');
  }

  function releaseMovement() {
    Object.keys(held).forEach(k => { held[k] = false; });
    analogMove.set(0, 0);
    running = false; jumpHeight = 0; jumpElapsed = JUMP_DURATION;
  }

  function onKey(event, active) {
    const key = (event.key || '').toLowerCase();
    const code = event.code || '';
    if (key === 'shift') { setRunning(active); return; }
    const map = { w: 'up', arrowup: 'up', s: 'down', arrowdown: 'down', a: 'left', arrowleft: 'left', d: 'right', arrowright: 'right' };
    const direction = map[key] || map[code.toLowerCase()];
    if (direction) { event.preventDefault(); move(direction, active); }
    if (active && !event.repeat && (key === 'j' || code === 'KeyJ')) { event.preventDefault(); jump(); }
    if (active && (key === ' ' || key === 'e' || code === 'Space')) { event.preventDefault(); dig(); }
  }
  window.addEventListener('keydown', e => onKey(e, true), { passive: false });
  window.addEventListener('keyup', e => onKey(e, false), { passive: false });
  window.addEventListener('blur', releaseMovement);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      releaseMovement();
      stopRenderLoop();
    } else startRenderLoop();
  });
  window.addEventListener('resize', updateRendererSize);

  makeGround();
  makeVillageFloor();
  makeFountain(0, -1);
  Array.from({ length: 8 }, (_, i) => {
    const angle = i * Math.PI / 4;
    makeLamp(Math.cos(angle) * 7.1, -1 + Math.sin(angle) * 7.1, i * 0.82, 0.78);
  });
  [[-3.5, -22], [3.5, -34], [-3.5, 21], [3.5, 39], [-22, -5], [-33, 3], [22, -5], [33, 3]].forEach((p, i) => makeLamp(...p, i * 1.1 + 0.3, 0.92));
  [[-68, -64], [-40, -64], [40, -64], [68, -64], [-68, 30], [-40, 30], [40, 65], [68, 65], [-40, 100], [68, 100]].forEach((p, i) => makeLamp(...p, i * 0.73, 0.68));
  makeVillageHomes();
  makeSouthHamletHomes();
  makePompomHome();
  makeOutlyingVillages();
  populateVillageLife();
  makeFollowers();
  refreshFollowers();
  lakeZones.forEach(lake => makeLake(lake));
  makeFootRipplePool();
  weatherVisuals = makeWeatherVisuals();
  const mountainPeaks = [];
  for (let i = -3; i <= 3; i += 1) {
    const x = i * 40;
    mountainPeaks.push({ x, z: -126 - Math.abs(i) * 2, radius: 16 + (Math.abs(i) % 2) * 3, height: 34 + (Math.abs(i) % 3) * 4, phase: i * 0.31 });
    mountainPeaks.push({ x, z: 166 + Math.abs(i) * 2, radius: 17 + (Math.abs(i) % 2) * 3, height: 36 + (Math.abs(i) % 3) * 4, phase: i * 0.47, tint: 0x7f8b91 });
  }
  [-1, 1].forEach(side => [-88, -48, -6, 38, 82, 126].forEach((z, i) => {
    mountainPeaks.push({ x: side * (132 + (i % 2) * 5), z, radius: 16 + (i % 3) * 2, height: 33 + (i % 4) * 3, phase: i * 0.38 + side });
  }));
  [
    [-175, -170], [-125, -180], [0, -190], [125, -180], [175, -170],
    [-175, 150], [-125, 185], [0, 198], [125, 185], [175, 150]
  ].forEach(([x, z], i) => {
    mountainPeaks.push({ x, z, radius: 17 + (i % 3) * 2, height: 35 + (i % 4) * 4, phase: i * 0.57 + 0.4, tint: i % 2 ? 0x818d91 : 0x7f8b91, snow: i % 3 !== 1 });
  });
  [[-255, -72], [-255, 34], [255, 18], [255, 112]].forEach(([x, z], index) => {
    mountainPeaks.push({ x, z, radius: 16 + (index % 2) * 2, height: 31 + (index % 3) * 3, phase: index * 0.64, tint: index % 2 ? 0x7b8e87 : 0x81918a, snow: false });
  });
  makeMountainRange(mountainPeaks);
  makeMountainMines();
  makeMountainAnimals();
  makeExcavationSite();
  [[-54, -58, 0.92], [-18, -58, 0.92], [18, -58, 0.96], [54, -58, 0.9], [-54, -24, 0.95], [54, -24, 0.94], [-54, 18, 0.94], [54, 18, 0.92], [-54, 53, 0.96], [-18, 53, 0.9], [18, 53, 0.95], [54, 53, 0.94], [-54, 88, 0.9], [-18, 88, 0.96], [18, 88, 0.92], [54, 88, 0.94], [-96, 20, 0.9], [96, 20, 0.92], [24, 132, 0.9], [70, 132, 0.96]].forEach(p => makeTree(...p));
  makeFireflies();
  makeFlowers();
  makeChest();
  player.add(createFallbackPlayer());
  playerVisual = player.children[player.children.length - 1];
  visualBaseScale.copy(playerVisual.scale);
  updateRendererSize();
  onStatus('Cargando a Pompompurin…');

  const loader = new GLTFLoader();
  loader.load('./pompompurin.glb', gltf => {
    if (playerVisual) player.remove(playerVisual);
    attachModel(gltf.scene);
    if (gltf.animations?.length) mixer = new THREE.AnimationMixer(gltf.scene);
    modelReady = true;
    onProgress(keysFound.filter(Boolean).length);
    onStatus(Math.hypot(player.position.x - spawnSpot.x, player.position.z - spawnSpot.z) < 3
      ? 'Pompompurin salió de su casa. ¡Explora el pueblo desde el camino del sur!'
      : 'Pompompurin está listo. Explora el pueblo y descubre sus secretos.');
    notifyEconomy(); updateActionPrompt();
    onReady();
  }, undefined, () => {
    modelReady = true;
    onStatus(Math.hypot(player.position.x - spawnSpot.x, player.position.z - spawnSpot.z) < 3
      ? 'Pompompurin salió de su casa. ¡Explora el pueblo desde el camino del sur!'
      : 'Pompompurin está listo. Explora el pueblo y descubre sus secretos.');
    notifyEconomy(); updateActionPrompt();
    onReady();
  });

  function animate(now = 0) {
    if (!renderLoopRunning || document.hidden) { animationFrameId = 0; return; }
    animationFrameId = requestAnimationFrame(animate);
    const dt = Math.min((now - lastTime) / 1000 || 0, 0.2); lastTime = now;
    updateEnvironment(dt, now);
    updateWaterMode(now);
    const movement = directionVector();
    const movementStrength = Math.min(1, movement.length());
    const moving = movementStrength > 0.05;
    const direction = moving ? movement.normalize() : movement;
    if (jumpElapsed < JUMP_DURATION) {
      jumpElapsed = Math.min(JUMP_DURATION, jumpElapsed + dt);
      const jumpProgress = jumpElapsed / JUMP_DURATION;
      jumpHeight = Math.sin(Math.PI * jumpProgress) * JUMP_HEIGHT * (keysFound[2] ? 1.45 : 1);
      if (jumpProgress >= 1) jumpHeight = 0;
    }
    const targetSpeed = moving && !won ? (activeLake ? (diving ? 1.65 : 2.45) * (keysFound[1] ? 1.45 : 1) : running ? 6.15 + (accessoryTier >= 1 ? 0.45 : 0) : 3.7 + (accessoryTier >= 1 ? 0.35 : 0)) : 0;
    currentSpeed = THREE.MathUtils.damp(currentSpeed, targetSpeed, moving ? 7.5 : 10, dt);
    if (moving && !won) {
      movePlayerBy(direction.x * currentSpeed * dt * movementStrength, direction.z * currentSpeed * dt * movementStrength);
      playerYaw = dampAngle(playerYaw, Math.atan2(direction.x, direction.z), 14, dt);
      player.rotation.y = playerYaw;
      walkBlend = Math.min(1, walkBlend + dt * 7);
      walkPhase += currentSpeed * dt * movementStrength * (activeLake ? 1.15 : 2.35);
    } else walkBlend = Math.max(0, walkBlend - dt * 7);
    updateWaterMode(now);
    if (now >= nextPromptAt) { updateActionPrompt(); nextPromptAt = now + 360; }
    updateVillagers(dt);
    updateFollowers(dt);
    updateDiscoveredPlaces();
    updateMountainAnimals(dt, now);
    if (moving && !won && activeLake && !diving) {
      stepClock += dt;
      if (stepClock >= 0.52) { stepClock -= 0.52; spawnWaterRipple(direction); onSound('water-step'); }
    } else if (moving && !won && !activeLake) {
      stepClock += dt;
      const interval = running ? 0.29 : 0.4;
      if (stepClock >= interval) { stepClock -= interval; onSound(running ? 'run-step' : 'step'); }
    } else stepClock = 0;
    // Recicla bloques exactos y rehace su patrón para que las huellas no se repitan ni invadan los caminos.
    for (const groundTile of movingTiles) {
      const tile = groundTile.tile;
      let recycled = false;
      if (tile.position.x - player.position.x > 84) { tile.position.x -= 168; recycled = true; }
      if (tile.position.x - player.position.x < -84) { tile.position.x += 168; recycled = true; }
      if (tile.position.z - player.position.z > 84) { tile.position.z -= 168; recycled = true; }
      if (tile.position.z - player.position.z < -84) { tile.position.z += 168; recycled = true; }
      if (recycled) refreshGroundTile(groundTile);
    }
    grassShader.uniforms.time.value = reduceMotion ? 0 : now * 0.001;
    grassShader.uniforms.daylight.value = currentDaylight;
    grassShader.uniforms.playerPosition.value.copy(player.position);
    grassShader.uniforms.playerMovement.value.set(direction.x * walkBlend, direction.z * walkBlend);
    if (mixer) mixer.update(dt);
    const swimTarget = activeLake ? 1 : 0;
    swimBlend = reduceMotion ? swimTarget : THREE.MathUtils.damp(swimBlend, swimTarget, 5, dt);
    const diveTarget = activeLake && diving ? 1 : 0;
    diveBlend = reduceMotion ? diveTarget : THREE.MathUtils.damp(diveBlend, diveTarget, 8, dt);
    if (playerVisual) {
      const motion = reduceMotion ? 0 : 1;
      const stride = walkBlend * Math.sin(walkPhase * (activeLake ? 1.6 : 1)) * motion;
      const lean = (running && !activeLake ? 0.16 : activeLake ? 0.08 : 0.1) * walkBlend * motion;
      const swimStroke = activeLake ? Math.sin(walkPhase * 1.6) * 0.05 * motion : 0;
      const airStretch = jumpElapsed < JUMP_DURATION ? Math.sin(Math.PI * Math.min(1, jumpElapsed / JUMP_DURATION)) : 0;
      const swimBob = activeLake ? Math.sin(now * 0.0032) * 0.05 * motion : 0;
      playerVisual.position.y = visualBaseY + jumpHeight + Math.sin(now * 0.0025) * 0.025 * motion + Math.abs(stride) * 0.2 + swimBob + swimStroke - 0.4 * swimBlend - 2.05 * diveBlend;
      playerVisual.rotation.z = -direction.x * lean + Math.sin(now * 0.0018) * 0.012 * motion;
      playerVisual.rotation.x = direction.z * lean + swimBlend * walkBlend * 0.12 * motion + swimStroke * 0.6;
      playerVisual.scale.set(visualBaseScale.x * (1 + Math.abs(stride) * 0.025 - airStretch * 0.02), visualBaseScale.y * (1 - Math.abs(stride) * 0.035 + airStretch * 0.05), visualBaseScale.z * (1 + Math.abs(stride) * 0.025 - airStretch * 0.02));
    }
    trees.forEach(({ tree, phase, baseX, baseZ, windScale = 1 }) => {
      const breeze = reduceMotion ? 0 : Math.sin(now * 0.00125 + phase) * 0.024 * windScale;
      tree.rotation.z = baseZ + breeze;
      tree.rotation.x = baseX + (reduceMotion ? 0 : Math.sin(now * 0.00105 + phase * 1.7) * 0.016 * windScale);
    });
    if (now >= nextLampSelectionAt) {
      activeLampLights = new Set(lanterns
        .map(entry => ({ light: entry.light, distance: Math.hypot(player.position.x - entry.light.parent.position.x, player.position.z - entry.light.parent.position.z) }))
        .filter(entry => entry.distance < 48)
        .sort((a, b) => a.distance - b.distance)
        .slice(0, 8)
        .map(entry => entry.light));
      nextLampSelectionAt = now + 650;
    }
    lanterns.forEach(({ light, glow, phase, baseIntensity }) => {
      const flicker = reduceMotion ? 1 : 0.92 + 0.08 * Math.sin(now * 0.006 + phase) + 0.025 * Math.sin(now * 0.019 + phase * 2);
      const night = 1 - currentDaylight;
      const active = activeLampLights.has(light);
      light.visible = active;
      light.intensity = active ? baseIntensity * flicker * (0.18 + night * 0.92) : 0;
      glow.material.opacity = (0.1 + night * 0.72) * (reduceMotion ? 1 : flicker);
    });
    fireflies.forEach(({ dot, glow, origin, phase }) => {
      const drift = reduceMotion ? 0 : 0.24 * Math.sin(now * 0.0007 + phase);
      const bob = reduceMotion ? 0 : 0.18 * Math.sin(now * 0.0015 + phase);
      dot.position.set(origin.x + drift, origin.y + bob, origin.z + 0.2 * Math.cos(now * 0.0006 + phase));
      glow.position.copy(dot.position);
      const night = 1 - currentDaylight;
      dot.material.opacity = night * (reduceMotion ? 0.72 : 0.48 + 0.3 * (0.5 + 0.5 * Math.sin(now * 0.002 + phase)));
      glow.material.opacity = dot.material.opacity * 0.75;
    });
    fountainRipples.forEach(({ ripple, phase }) => {
      const pulse = reduceMotion ? 1 : 0.92 + 0.08 * Math.sin(now * 0.0013 + phase);
      ripple.scale.set(pulse, pulse, 1);
    });
    fountainDrops.forEach(({ droplet, phase }) => {
      droplet.position.y = 2.19 + (reduceMotion ? 0 : 0.06 * Math.sin(now * 0.0022 + phase));
      droplet.scale.setScalar(reduceMotion ? 1 : 0.94 + 0.08 * Math.sin(now * 0.0022 + phase));
    });
    lakes.forEach(lake => lake.ripples.forEach(({ ripple, phase }) => {
      const pulse = reduceMotion ? 1 : 0.9 + 0.1 * Math.sin(now * 0.0011 + phase);
      ripple.scale.set(pulse, 0.74 * pulse, 1);
      ripple.material.opacity = reduceMotion ? 0.18 : 0.13 + 0.1 * pulse;
    }));
    lakes.forEach(lake => {
      const exploring = diving && activeLake === lake;
      lake.underwater.visible = exploring;
      lake.floating.forEach(({ pad, bloom, phase, x, z }) => {
        const bob = reduceMotion ? 0 : Math.sin(now * 0.0012 + phase) * 0.018;
        pad.position.y = 0.061 + bob; bloom.position.set(x + 0.08, 0.14 + bob, z - 0.03);
        pad.rotation.z = reduceMotion ? 0 : Math.sin(now * 0.0008 + phase) * 0.045;
      });
      if (exploring) lake.fishGroups.forEach(({ fish, phase, radiusX, radiusZ, depth, speed }) => {
        const angle = phase + (reduceMotion ? 0 : now * 0.00028 * speed);
        fish.position.set(Math.cos(angle) * radiusX, depth + (reduceMotion ? 0 : Math.sin(now * 0.001 + phase) * 0.09), Math.sin(angle) * radiusZ);
        fish.rotation.y = -angle + Math.PI * 0.5;
      });
    });
    footRipples.forEach(ripple => {
      if (!ripple.mesh.visible) return;
      ripple.life += dt;
      const progress = Math.min(1, ripple.life / ripple.duration);
      const spread = 0.42 + progress * 1.75;
      ripple.mesh.scale.set(spread, spread, 1);
      ripple.material.opacity = 0.62 * (1 - progress);
      if (progress >= 1) ripple.mesh.visible = false;
    });
    diveBubbles.forEach(({ bubble, phase }) => {
      bubble.visible = Boolean(activeLake) && diveBlend > 0.16;
      if (!bubble.visible) return;
      const rise = reduceMotion ? 0.15 : (now * 0.00045 + phase) % 0.55;
      bubble.position.set(player.position.x + Math.sin(now * 0.001 + phase) * 0.28, activeLake.surfaceY + 0.12 + rise, player.position.z + Math.cos(now * 0.0013 + phase) * 0.22);
      bubble.material.opacity = 0.42 + 0.3 * (1 - diveBlend);
    });
    flowers.forEach(({ flower, head, phase }) => {
      const sway = reduceMotion ? 0 : Math.sin(now * 0.0017 + phase) * 0.07;
      flower.rotation.z = sway * 0.35;
      flower.rotation.x = sway * 0.2;
      head.rotation.z = -sway;
    });
    markers.forEach((m, i) => {
      if (!m.group.visible) return;
      if (m.kind === 'chest') {
        if (chestAppearedAt) {
          const progress = Math.min(1, (now - chestAppearedAt) / 680);
          const ease = 1 - Math.pow(1 - progress, 3);
          m.group.scale.setScalar(0.08 + 0.92 * ease);
          if (progress >= 1) chestAppearedAt = 0;
        } else if (!reduceMotion) m.group.position.y = Math.sin(now * 0.002) * 0.04;
        m.label.material.opacity = 1;
      }
    });
    // Cámara isométrica que acompaña suavemente, sin marear en móvil.
    const cameraLead = moving ? Math.min(1.6, currentSpeed * 0.22) * walkBlend : 0;
    const focusX = player.position.x + direction.x * cameraLead;
    const focusZ = player.position.z + direction.z * cameraLead;
    const divingView = Boolean(activeLake && diving);
    waterMat.opacity = divingView ? 0.42 : 0.86;
    if (!reduceMotion) lakeTexture.offset.set((now * 0.000008) % 1, (now * 0.000005) % 1);
    waterMat.emissiveIntensity = divingView ? 0.26 : 0.18 + (reduceMotion ? 0 : Math.sin(now * 0.0012) * 0.03);
    const targetCameraHeight = player.position.y + cameraHeight + (running && !mineMode ? 1.05 : 0) - (divingView ? 0.9 : 0);
    const cameraTarget = cameraTargetScratch.set(focusX, player.position.y + (mineMode ? 0.3 : 0), focusZ);
    const desired = desiredCameraScratch;
    if (mineMode && activeMine?.tunnel) {
      const tangent = activeMine.tunnel.curve.getTangentAt(THREE.MathUtils.clamp(mineProgress / activeMine.tunnel.length, 0, 1));
      desired.set(focusX - tangent.x * 3.3, targetCameraHeight, focusZ - tangent.z * 3.3);
    } else desired.set(focusX + 10, targetCameraHeight, focusZ + 11);
    const easedCamera = easedCameraScratch.copy(camera.position).lerp(desired, 1 - Math.exp(-5.8 * dt));
    camera.position.copy(mineMode || homeMode ? easedCamera : resolveCameraBoom(cameraTarget, easedCamera));
    camera.lookAt(cameraTarget);
    sun.position.set(player.position.x - 12, player.position.y + 20, player.position.z + 10);
    sun.target.position.copy(player.position);
    renderer.render(scene, camera);
  }
  function startRenderLoop() {
    if (renderLoopRunning || document.hidden) return;
    renderLoopRunning = true;
    lastTime = performance.now();
    animationFrameId = requestAnimationFrame(animate);
  }
  function stopRenderLoop() {
    renderLoopRunning = false;
    if (animationFrameId) cancelAnimationFrame(animationFrameId);
    animationFrameId = 0;
    lastTime = 0;
  }
  startRenderLoop();

  return {
    move, dig, interact, talk, jump, attack, setRunning, setInputPaused, reset, setMovementVector, getState, getMapState, restoreState, socialAction, consumeFood, consumeWater,
    getEconomy: () => ({ coins, toolTier, weaponTier, accessoryTier, homeLevel, inventory: { ...inventory }, quest: getQuestState() }),
    getEnvironment: () => ({ worldTimeSeconds, weather: { ...weather } })
  };
}

export default { initWorld };
