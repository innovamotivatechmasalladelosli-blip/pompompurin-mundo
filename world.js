import * as THREE from 'three';
import { GLTFLoader } from './GLTFLoader.js';

/**
 * El pequeño mundo de Pompompurin.
 * El módulo no crea HTML: dibuja únicamente en el canvas #world y expone
 * el pequeño contrato que consume la interfaz de la página.
 */
export function initWorld({ onStatus = () => {}, onProgress = () => {}, onWin = () => {}, onReady = () => {}, onSound = () => {}, onWaterState = () => {} } = {}) {
  const canvas = document.querySelector('#world');
  if (!canvas) return { move() {}, dig() {}, reset() {} };

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x18233c);
  scene.fog = new THREE.Fog(0x18233c, 78, 176);

  const camera = new THREE.OrthographicCamera(-8, 8, 6, -6, 0.1, 260);
  camera.position.set(10, 12, 12);
  camera.lookAt(0, 0, 0);

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.7));
  renderer.setSize(canvas.clientWidth || window.innerWidth, canvas.clientHeight || window.innerHeight, false);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.06;

  const ambient = new THREE.HemisphereLight(0xc4d2f2, 0x344a57, 1.35);
  scene.add(ambient);
  const sun = new THREE.DirectionalLight(0x9eafd6, 1.55);
  sun.position.set(-12, 20, 10);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.camera.left = -46;
  sun.shadow.camera.right = 46;
  sun.shadow.camera.top = 46;
  sun.shadow.camera.bottom = -46;
  sun.shadow.camera.near = 1;
  sun.shadow.camera.far = 110;
  scene.add(sun);

  const world = new THREE.Group();
  scene.add(world);
  const spawnSpot = new THREE.Vector3(-7.2, 0, 2.8);
  const player = new THREE.Group();
  player.position.copy(spawnSpot);
  world.add(player);
  let playerVisual;
  let mixer;
  let modelReady = false;
  let won = false;
  let lastTime = 0;
  let walkBlend = 0;
  let visualBaseY = 0;
  const held = { up: false, down: false, left: false, right: false };
  const analogMove = new THREE.Vector2();
  const colliders = [];
  const PLAYER_RADIUS = 0.52;
  const keysFound = [false, false, false];
  const keySpots = [
    new THREE.Vector3(-4.5, 0, -2.8),
    new THREE.Vector3(4.2, 0, -2.2),
    new THREE.Vector3(0.8, 0, 5.4)
  ];
  const chestSpot = new THREE.Vector3(0, 0, 8.6);
  const lakeZones = [
    { x: -47, z: -1, rx: 8.2, rz: 6.2, name: 'Laguna oeste' },
    { x: 47, z: -1, rx: 8.2, rz: 6.2, name: 'Laguna este' },
    { x: 0, z: 57, rx: 9.6, rz: 7, name: 'Lago del sur' }
  ];
  const markers = [];
  const movingTiles = [];
  const lakes = [];
  const diveBubbles = [];
  const trees = [];
  const lanterns = [];
  const fireflies = [];
  const fountainRipples = [];
  const fountainDrops = [];
  const flowers = [];
  let visualBaseScale = new THREE.Vector3(1, 1, 1);
  let stepClock = 0;
  let chestAppearedAt = 0;
  let activeLake = null;
  let diving = false;
  let swimBlend = 0;
  let diveBlend = 0;
  let diveUntil = 0;
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const mat = (color, roughness = 0.9) => new THREE.MeshStandardMaterial({ color, roughness, flatShading: true });
  const watercolorTexture = makeWatercolorTexture();
  const pastureTexture = makePastureTexture();
  const foliageTexture = makeFoliageTexture();
  const cobbleTexture = makeCobbleTexture();
  const rockTexture = makeRockTexture();
  const lakeTexture = makeLakeWaterTexture();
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
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping; texture.repeat.set(4.5, 4.5); return texture;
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
    ctx.globalAlpha = 1;
    const texture = new THREE.CanvasTexture(c); texture.colorSpace = THREE.SRGBColorSpace;
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping; texture.repeat.set(1.6, 1.6); return texture;
  }

  function makePastureTexture() {
    const size = 256;
    const c = document.createElement('canvas'); c.width = c.height = size;
    const ctx = c.getContext('2d'); ctx.fillStyle = '#73866b'; ctx.fillRect(0, 0, size, size);
    const hash = n => { const v = Math.sin(n) * 43758.5453; return v - Math.floor(v); };
    const wrappedPaint = (paint, x, y, rx, ry) => {
      const shiftsX = [0]; const shiftsY = [0];
      if (x - rx < 0) shiftsX.push(size);
      if (x + rx > size) shiftsX.push(-size);
      if (y - ry < 0) shiftsY.push(size);
      if (y + ry > size) shiftsY.push(-size);
      shiftsX.forEach(ox => shiftsY.forEach(oy => paint(x + ox, y + oy)));
    };
    const washes = ['#a6b68a', '#8da67e', '#b2ad83', '#718d79', '#c1b98d'];
    for (let i = 0; i < 72; i += 1) {
      const x = hash(i * 17.71 + 1) * size; const y = hash(i * 31.37 + 2) * size;
      const rx = 12 + hash(i * 7.13 + 5) * 23; const ry = 8 + hash(i * 11.7 + 3) * 16;
      ctx.globalAlpha = 0.12 + hash(i * 2.89) * 0.12; ctx.fillStyle = washes[i % washes.length];
      wrappedPaint((px, py) => { ctx.beginPath(); ctx.ellipse(px, py, rx, ry, hash(i * 3.2) * Math.PI, 0, Math.PI * 2); ctx.fill(); }, x, y, rx, ry);
    }
    const bladeColors = ['#c1c08b', '#a4b487', '#8aa47b', '#d0c391', '#6e8b70'];
    for (let i = 0; i < 420; i += 1) {
      const x = hash(i * 13.17 + 7) * size; const y = hash(i * 19.91 + 4) * size;
      const height = 3 + hash(i * 5.31) * 7; const spread = 1 + hash(i * 7.77) * 2;
      ctx.globalAlpha = 0.26 + hash(i * 9.13) * 0.28; ctx.strokeStyle = bladeColors[i % bladeColors.length]; ctx.lineWidth = 0.7 + hash(i * 4.1) * 0.7;
      wrappedPaint((px, py) => {
        ctx.beginPath(); ctx.moveTo(px - spread, py); ctx.quadraticCurveTo(px, py - height * 0.65, px + spread * 0.2, py - height); ctx.stroke();
      }, x, y, spread + 1, height + 1);
    }
    ctx.globalAlpha = 0.3; ctx.fillStyle = '#f1d69b';
    for (let i = 0; i < 44; i += 1) {
      const x = hash(i * 23.1 + 9) * size; const y = hash(i * 41.3 + 6) * size;
      wrappedPaint((px, py) => { ctx.beginPath(); ctx.arc(px, py, 1.2, 0, Math.PI * 2); ctx.fill(); }, x, y, 2, 2);
    }
    ctx.globalAlpha = 1;
    const texture = new THREE.CanvasTexture(c); texture.colorSpace = THREE.SRGBColorSpace;
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping; texture.repeat.set(1, 1); return texture;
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
    ctx.globalAlpha = 1;
    const texture = new THREE.CanvasTexture(c); texture.colorSpace = THREE.SRGBColorSpace;
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping; texture.repeat.set(2, 2); return texture;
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
    uniforms: { time: { value: 0 }, playerPosition: { value: new THREE.Vector3() }, playerMovement: { value: new THREE.Vector2() } },
    vertexShader: `uniform float time; uniform vec3 playerPosition; uniform vec2 playerMovement; varying float vShade; void main() { vec4 world = instanceMatrix * vec4(position, 1.0); vec3 worldPos = (modelMatrix * world).xyz; float d = distance(worldPos.xz, playerPosition.xz); float breeze = sin(time * 1.7 + worldPos.x * 0.42 + worldPos.z * 0.31) * 0.075; float response = max(0.0, 1.0 - d / 2.5); float push = response * 0.55; world.x += (breeze + push * playerMovement.x) * position.y; world.z += (breeze * 0.45 + push * playerMovement.y) * position.y; vShade = 0.88 + 0.12 * sin(worldPos.x * 0.7 + worldPos.z * 0.35); gl_Position = projectionMatrix * modelViewMatrix * world; }`,
    fragmentShader: `varying float vShade; void main() { gl_FragColor = vec4(vec3(0.27, 0.41, 0.24) * vShade, 1.0); }`, side: THREE.DoubleSide
  });

  function addMesh(geometry, material, parent = world, shadow = true) {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.castShadow = shadow;
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  }

  function addCircleCollider(x, z, radius, active = true) {
    const collider = { kind: 'circle', x, z, radius, active };
    colliders.push(collider);
    return collider;
  }

  function addHouseCollider(x, z, halfX, halfZ, rotation) {
    const collider = { kind: 'box', x, z, halfX, halfZ, rotation, active: true };
    colliders.push(collider);
    return collider;
  }

  function isPositionBlocked(x, z) {
    for (const obstacle of colliders) {
      if (obstacle.active === false) continue;
      if (obstacle.kind === 'circle') {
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

  function movePlayerBy(dx, dz) {
    const distance = Math.hypot(dx, dz);
    if (distance < 1e-8) return;
    const steps = Math.max(1, Math.ceil(distance / 0.22));
    const stepX = dx / steps;
    const stepZ = dz / steps;
    let x = player.position.x;
    let z = player.position.z;
    for (let i = 0; i < steps; i += 1) {
      if (!isPositionBlocked(x + stepX, z)) x += stepX;
      if (!isPositionBlocked(x, z + stepZ)) z += stepZ;
    }
    player.position.x = x;
    player.position.z = z;
  }

  function makeCobbleMaterial(width, depth) {
    const map = cobbleTexture.clone();
    map.repeat.set(width / 4.4, depth / 4.4);
    map.anisotropy = Math.min(renderer.capabilities.getMaxAnisotropy(), 4);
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
      const onSouthRoad = Math.abs(x) < 2.75 && z > 14.2 && z < 49.8;
      const onNorthRoad = Math.abs(x) < 2.75 && z > -43 && z < -16.2;
      const onSideRoad = Math.abs(z + 1) < 2.75 && Math.abs(x) > 14.2 && Math.abs(x) < 37.6;
      const onPath = inPlaza || onSouthRoad || onNorthRoad || onSideRoad || isNearLake(x, z);
      const angle = i * 2.39996 + hash(seed + 13) * 0.7;
      const size = onPath ? 0 : 0.38 + hash(seed + 15) * 0.38;
      dummy.position.set(localX, 0, localZ);
      dummy.rotation.y = angle;
      dummy.scale.set(size, size, size);
      dummy.updateMatrix();
      grass.setMatrixAt(i, dummy.matrix);
    }
    grass.instanceMatrix.needsUpdate = true;
    grass.computeBoundingSphere();
  }

  function makeGround() {
    const grassGeometry = makeGrassGeometry();
    for (let gx = -2; gx <= 2; gx += 1) {
      for (let gz = -2; gz <= 2; gz += 1) {
        const tile = addMesh(new THREE.PlaneGeometry(24, 24), grassMat, world, false);
        tile.rotation.x = -Math.PI / 2;
        tile.position.set(gx * 24, -0.08, gz * 24);
        const grassCount = 560;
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
    const makeRoad = (x, z, width, depth) => {
      const road = addMesh(new THREE.PlaneGeometry(width, depth), makeCobbleMaterial(width, depth), world, false);
      road.rotation.x = -Math.PI / 2;
      road.position.set(x, -0.015, z);
    };
    // Calles con una ligera elevación separan materiales y guían hacia los lagos.
    makeRoad(0, 32.1, 4.4, 33.4);
    makeRoad(0, -29.7, 4.4, 26.6);
    makeRoad(26.5, -1, 22.2, 4.4);
    makeRoad(-26.5, -1, 22.2, 4.4);
  }

  function makeFountain(x, z) {
    const fountain = new THREE.Group(); fountain.position.set(x, 0, z); world.add(fountain);
    addCircleCollider(x, z, 2.55);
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

  function makeLamp(x, z, phase = 0, baseIntensity = 1.02) {
    const lamp = new THREE.Group(); lamp.position.set(x, 0, z); world.add(lamp);
    addCircleCollider(x, z, 0.32);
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

  function makeHouse(x, z, wallColor, roofColor, rotation = 0, scale = 1) {
    const house = new THREE.Group(); house.position.set(x, 0, z); house.rotation.y = rotation; house.scale.setScalar(scale); world.add(house);
    addHouseCollider(x, z, 1.92 * scale, 1.58 * scale, rotation);
    const wallMat = new THREE.MeshStandardMaterial({ color: wallColor, map: foliageTexture, roughness: 1, flatShading: true });
    const roofTexture = watercolorTexture.clone(); roofTexture.repeat.set(1.15, 1.15); roofTexture.needsUpdate = true;
    const roofMat = new THREE.MeshStandardMaterial({ color: roofColor, map: roofTexture, roughness: 1, flatShading: true });
    const step = addMesh(new THREE.BoxGeometry(3.72, 0.24, 2.96), mat(0x655f62), house); step.position.y = 0.12; addTreeOutline(step);
    const walls = addMesh(new THREE.BoxGeometry(3.44, 2.12, 2.64), wallMat, house); walls.position.y = 1.2; addTreeOutline(walls);
    const roof = addMesh(new THREE.ConeGeometry(2.48, 1.72, 4), roofMat, house); roof.position.y = 2.82; roof.rotation.y = Math.PI / 4; addTreeOutline(roof);
    const door = addMesh(new THREE.BoxGeometry(0.74, 1.35, 0.12), mat(0x574c4f), house); door.position.set(0, 0.83, 1.38);
    const doorKnob = addMesh(new THREE.SphereGeometry(0.055, 6, 5), mat(0xe5bd70), house, false); doorKnob.position.set(0.23, 0.87, 1.46);
    const windowMaterial = new THREE.MeshStandardMaterial({ color: 0xffd294, emissive: 0xffbd6d, emissiveIntensity: 1.1, roughness: 0.35 });
    [-1.04, 1.04].forEach(wx => {
      const frame = addMesh(new THREE.BoxGeometry(0.78, 0.82, 0.14), mat(0x514c56), house); frame.position.set(wx, 1.42, 1.39);
      const pane = addMesh(new THREE.BoxGeometry(0.56, 0.6, 0.1), windowMaterial, house, false); pane.position.set(wx, 1.43, 1.48);
      const mullion = addMesh(new THREE.BoxGeometry(0.045, 0.62, 0.035), mat(0x6d5d51), house, false); mullion.position.set(wx, 1.43, 1.54);
    });
    const chimney = addMesh(new THREE.BoxGeometry(0.42, 1.0, 0.44), mat(0x71656a), house); chimney.position.set(0.88, 3.1, -0.45); addTreeOutline(chimney);
    return house;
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

  function makeLake({ x, z, rx, rz, name }) {
    const lakeGroup = new THREE.Group(); lakeGroup.position.set(x, 0, z); world.add(lakeGroup);
    const shoreMap = pastureTexture.clone(); shoreMap.repeat.set(1.4, 1.4); shoreMap.needsUpdate = true;
    const shoreMaterial = new THREE.MeshStandardMaterial({ color: 0xb7bd8e, map: shoreMap, roughness: 1, flatShading: true });
    const shore = addMesh(new THREE.CircleGeometry(1, 72), shoreMaterial, lakeGroup, false);
    shore.rotation.x = -Math.PI / 2; shore.scale.set(rx + 1.45, rz + 1.45, 1); shore.position.y = -0.024;
    const water = addMesh(new THREE.CircleGeometry(1, 72), waterMat, lakeGroup, false);
    water.rotation.x = -Math.PI / 2; water.scale.set(rx * 0.9, rz * 0.9, 1); water.position.y = 0.035;
    const ripples = [];
    [1.7, 3.1, 4.4].forEach((radius, index) => {
      const ripple = addMesh(new THREE.TorusGeometry(radius, 0.035, 5, 48), new THREE.MeshBasicMaterial({ color: 0xd4ead0, transparent: true, opacity: 0.24, depthWrite: false }), lakeGroup, false);
      ripple.rotation.x = -Math.PI / 2; ripple.scale.set(1, 0.74, 1); ripple.position.y = 0.052 + index * 0.001;
      ripples.push({ ripple, phase: index * 1.8 + x * 0.05 });
    });
    const lilyMaterial = mat(0x527d66);
    for (let i = 0; i < 4; i += 1) {
      const angle = i * 2.39996 + x * 0.08;
      const px = Math.cos(angle) * rx * 0.48; const pz = Math.sin(angle) * rz * 0.48;
      const pad = addMesh(new THREE.CircleGeometry(0.42, 10), lilyMaterial, lakeGroup, false);
      pad.rotation.x = -Math.PI / 2; pad.scale.set(1, 0.72, 1); pad.position.set(px, 0.061, pz);
      const bloom = addMesh(new THREE.SphereGeometry(0.095, 7, 5), flowerMats[i % flowerMats.length], lakeGroup, false);
      bloom.position.set(px + 0.08, 0.14, pz - 0.03);
    }
    const label = makeLabel(name, '#f6efd9'); label.position.set(0, 2.1, -(rz + 1.8)); lakeGroup.add(label);
    const lake = { x, z, rx: rx * 0.9, rz: rz * 0.9, name, group: lakeGroup, water, ripples, surfaceY: 0.035, bottomY: -2.35 };
    lakes.push(lake);
    for (let i = 0; i < 3; i += 1) {
      const bubbleMat = new THREE.MeshBasicMaterial({ color: 0xc2ece2, transparent: true, opacity: 0.72, depthWrite: false });
      const bubble = addMesh(new THREE.SphereGeometry(0.09 + i * 0.025, 8, 6), bubbleMat, world, false);
      bubble.visible = false; diveBubbles.push({ bubble, phase: i * 2.1 });
    }
    return lake;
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
    const nextLake = findLakeAt(player.position.x, player.position.z);
    if (nextLake !== activeLake) {
      const leftWater = Boolean(activeLake) && !nextLake;
      activeLake = nextLake;
      diving = false;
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
      diveUntil = performance.now() + 2200;
      onSound('dive');
      onStatus('Te sumerges en el lago. Pulsa otra vez para subir.');
    } else {
      onSound('surface');
      onStatus('Volviste a la superficie.');
    }
    notifyWaterState();
    return true;
  }

  function makeMountainRange(peaks) {
    peaks.forEach(({ x, z, radius, height, tint = 0x87939a, snow = true, phase = 0 }) => {
      // Mantiene las cumbres fuera de la cámara al acercarse a los lagos.
      const mountainX = Math.abs(x) >= 65 ? x + Math.sign(x) * 32 : x;
      const mountainZ = z < -60 ? z - 28 : z > 80 ? z + 28 : z;
      const mountain = new THREE.Group(); mountain.position.set(mountainX, 0, mountainZ); world.add(mountain);
      const material = new THREE.MeshStandardMaterial({ color: tint, map: rockTexture, emissive: 0x26333b, emissiveIntensity: 0.35, roughness: 1, flatShading: true });
      const peak = addMesh(new THREE.ConeGeometry(radius, height, 7, 2), material, mountain, false);
      peak.position.y = height * 0.5 - 0.05; peak.rotation.y = phase; addTreeOutline(peak);
      if (snow && height > 24) {
        const cap = addMesh(new THREE.ConeGeometry(radius * 0.34, height * 0.24, 7, 1), mat(0xc5c8b8), mountain, false);
        cap.position.y = height * 0.83; cap.rotation.y = phase + 0.18;
      }
      addCircleCollider(mountainX, mountainZ, radius * 0.72);
    });
  }

  function makeTree(x, z, scale = 1) {
    const tree = new THREE.Group();
    tree.position.set(x, 0, z);
    tree.scale.setScalar(scale);
    world.add(tree);
    addCircleCollider(x, z, 1.08 * scale);
    const trunk = addMesh(new THREE.CylinderGeometry(0.18, 0.26, 1.55, 7), mat(0x625b58), tree); trunk.position.y = 0.77; addTreeOutline(trunk);
    const branch = addMesh(new THREE.CylinderGeometry(0.075, 0.11, 1.05, 6), mat(0x55565a), tree); branch.position.set(0.24, 1.42, 0); branch.rotation.z = -0.72; addTreeOutline(branch);
    const branchTwo = addMesh(new THREE.CylinderGeometry(0.06, 0.09, 0.82, 6), mat(0x55565a), tree); branchTwo.position.set(-0.25, 1.58, 0.06); branchTwo.rotation.z = 0.67; addTreeOutline(branchTwo);
    const foliageMat = color => new THREE.MeshStandardMaterial({ color, map: foliageTexture, roughness: 1 });
    const lobe = (color, radius, pos, shape) => {
      const leaf = addMesh(new THREE.SphereGeometry(radius, 14, 10), foliageMat(color), tree);
      leaf.position.set(...pos); leaf.scale.set(...shape); addTreeOutline(leaf); return leaf;
    };
    lobe(0x54746e, 1.02, [0, 2.05, 0], [1.24, 0.92, 1.0]);
    lobe(0x718779, 0.72, [-0.62, 2.20, 0.06], [1.08, 0.86, 1.0]);
    lobe(0x5d7d7b, 0.70, [0.63, 2.17, 0.05], [1.1, 0.9, 1.0]);
    lobe(0x9a9b82, 0.74, [-0.25, 2.72, 0], [1.12, 0.84, 0.95]);
    lobe(0x778a87, 0.57, [0.46, 2.65, -0.13], [1.0, 0.9, 1.0]);
    trees.push({ tree, phase: (x * 0.37 + z * 0.19) % (Math.PI * 2), baseX: tree.rotation.x, baseZ: tree.rotation.z }); return tree;
  }

  function addTreeOutline(mesh) {
    const shell = new THREE.Mesh(mesh.geometry, new THREE.MeshBasicMaterial({ color: 0x202b3c, transparent: true, opacity: 0.12, side: THREE.BackSide, depthWrite: false }));
    shell.scale.setScalar(1.025); shell.renderOrder = -1; mesh.add(shell);
  }

  function makeFlowers() {
    const positions = [[-7, 1], [-6, 3], [-2, -6], [3, -5], [6, 2], [5, 6], [-5, 7], [7, -5], [2, 2.5]];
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
    renderer.setSize(width, height, false);
    const aspect = width / Math.max(height, 1);
    const view = 11.2;
    camera.left = -view * aspect; camera.right = view * aspect;
    camera.top = view; camera.bottom = -view;
    camera.updateProjectionMatrix();
  }

  function directionVector() {
    const horizontal = (held.right ? 1 : 0) - (held.left ? 1 : 0) + analogMove.x;
    const vertical = (held.down ? 1 : 0) - (held.up ? 1 : 0) + analogMove.y;
    // El joystick usa los ejes de pantalla; se convierten a la cámara isométrica.
    return new THREE.Vector3(horizontal + vertical, 0, -horizontal + vertical);
  }

  function setMovementVector(x, y) {
    if (won) { analogMove.set(0, 0); return; }
    analogMove.set(
      Math.max(-1, Math.min(1, Number(x) || 0)),
      Math.max(-1, Math.min(1, Number(y) || 0))
    );
  }

  function move(direction, active) {
    const aliases = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', w: 'up', s: 'down', a: 'left', d: 'right' };
    const normalized = typeof direction === 'string' ? direction.toLowerCase() : direction;
    const key = aliases[direction] || aliases[normalized] || normalized;
    if (!(key in held)) return;
    const wasHeld = held[key];
    held[key] = active === undefined ? true : Boolean(active);
    if (held[key] && !wasHeld) onSound('ui');
    // Un toque breve debe funcionar incluso cuando el teléfono dibuja pocos fotogramas.
    if (held[key] && !wasHeld && !won) {
      const step = directionVector().normalize();
      if (step.lengthSq()) {
        movePlayerBy(step.x * 0.32, step.z * 0.32);
        player.rotation.y = Math.atan2(step.x, step.z);
      }
    }
  }

  function nearestInteractive() {
    let best = null; let distance = Infinity;
    keySpots.forEach((position, index) => {
      if (!keysFound[index]) {
        const d = player.position.distanceTo(position);
        if (d < distance) { distance = d; best = { type: 'key', index, distance: d }; }
      }
    });
    if (keysFound.every(Boolean)) {
      const chestDistance = player.position.distanceTo(chestSpot);
      if (chestDistance < distance) best = { type: 'chest', distance: chestDistance };
    }
    return best;
  }

  function dig() {
    if (won) return;
    if (updateWaterMode(performance.now())) { toggleDive(); return; }
    onSound('dig');
    const target = nearestInteractive();
    if (!target || target.distance > 2.7) {
      onStatus('No encontraste nada aquí. Prueba en otra parte.');
      return;
    }
    if (target.type === 'key') {
      keysFound[target.index] = true;
      const count = keysFound.filter(Boolean).length;
      onSound('key');
      onProgress(count);
      if (count === 3) {
        const chest = markers.find(marker => marker.kind === 'chest');
        if (chest) { chest.group.visible = true; chest.group.scale.setScalar(0.08); chest.collider.active = true; chestAppearedAt = performance.now(); }
        onSound('chest-ready');
        onStatus('¡Encontraste las tres llaves! El cofre ha aparecido.');
      }
      else onStatus(`¡Encontraste una llave! Quedan ${3 - count}.`);
      return;
    }
    if (target.type === 'chest' && keysFound.every(Boolean)) {
      won = true;
      onSound('chest-open');
      onSound('win');
      onStatus('¡El cofre se abre!');
      onWin();
    } else if (target.type === 'chest') {
      onStatus('El cofre está cerrado: todavía faltan llaves.');
    }
  }

  function reset() {
    player.position.copy(spawnSpot);
    releaseMovement();
    activeLake = null; diving = false; swimBlend = 0; diveBlend = 0; diveUntil = 0;
    notifyWaterState();
    keysFound.fill(false); won = false;
    markers.forEach(m => {
      m.group.visible = m.kind !== 'chest';
      if (m.kind === 'chest') { m.group.scale.setScalar(1); m.collider.active = false; }
    });
    onProgress(0);
    onStatus('Explora la aldea y descubre sus secretos.');
  }

  function releaseMovement() {
    Object.keys(held).forEach(k => { held[k] = false; });
    analogMove.set(0, 0);
  }

  function onKey(event, active) {
    const key = (event.key || '').toLowerCase();
    const code = event.code || '';
    const map = { w: 'up', arrowup: 'up', s: 'down', arrowdown: 'down', a: 'left', arrowleft: 'left', d: 'right', arrowright: 'right' };
    const direction = map[key] || map[code.toLowerCase()];
    if (direction) { event.preventDefault(); move(direction, active); }
    if (active && (key === ' ' || key === 'e' || code === 'Space')) { event.preventDefault(); dig(); }
  }
  window.addEventListener('keydown', e => onKey(e, true), { passive: false });
  window.addEventListener('keyup', e => onKey(e, false), { passive: false });
  window.addEventListener('blur', releaseMovement);
  document.addEventListener('visibilitychange', () => { if (document.hidden) releaseMovement(); });
  window.addEventListener('resize', updateRendererSize);

  makeGround();
  makeVillageFloor();
  makeFountain(0, -1);
  Array.from({ length: 8 }, (_, i) => {
    const angle = i * Math.PI / 4;
    makeLamp(Math.cos(angle) * 7.1, -1 + Math.sin(angle) * 7.1, i * 0.82, 0.78);
  });
  [[-3.5, -22], [3.5, -34], [-3.5, 21], [3.5, 39], [-22, -5], [-33, 3], [22, -5], [33, 3]].forEach((p, i) => makeLamp(...p, i * 1.1 + 0.3, 0.92));
  makeHouse(-22, -11, 0xb7a58c, 0x66586d, 0.65, 0.92);
  makeHouse(22, -11, 0x9faea7, 0x4d6178, -0.65, 1);
  makeHouse(-22, 9, 0x929fa7, 0x69516b, -2.35, 0.94);
  makeHouse(22, 9, 0xc0a78f, 0x795957, 2.35, 0.9);
  makeHouse(-39, -11, 0x9eaa9c, 0x516b78, Math.PI / 2, 1.04);
  makeHouse(39, -11, 0xb3a58c, 0x6c5f70, -Math.PI / 2, 1.02);
  makeHouse(-8, -39, 0x9cad9f, 0x516679, Math.PI, 1);
  makeHouse(8, -39, 0xa1aa9b, 0x6c6578, Math.PI, 1.04);
  makeHouse(-8, 43, 0xc0a78f, 0x795957, 0, 1.05);
  makeHouse(8, 43, 0xb7a58c, 0x66586d, 0, 0.96);
  makeHouse(-31, 20, 0x9faea7, 0x4d6178, -0.3, 0.92);
  makeHouse(31, 20, 0xc0a78f, 0x795957, 0.3, 0.94);
  lakeZones.forEach(lake => makeLake(lake));
  makeMountainRange([
    { x: -58, z: -64, radius: 15, height: 31, tint: 0x77858f, phase: 0.2 },
    { x: -40, z: -68, radius: 18, height: 38, tint: 0x8c989b, phase: 0.7 },
    { x: -20, z: -66, radius: 14, height: 29, tint: 0x71818c, phase: 0.4 },
    { x: 0, z: -69, radius: 19, height: 42, tint: 0x899398, phase: 0.1 },
    { x: 22, z: -66, radius: 15, height: 32, tint: 0x75858b, phase: 0.8 },
    { x: 43, z: -68, radius: 18, height: 39, tint: 0x919b98, phase: 0.3 },
    { x: 62, z: -64, radius: 14, height: 30, tint: 0x73828e, phase: 0.6 },
    { x: -68, z: -34, radius: 17, height: 34, tint: 0x859195, phase: 0.5 },
    { x: -70, z: 1, radius: 19, height: 39, tint: 0x74838c, phase: 0.9 },
    { x: -67, z: 39, radius: 16, height: 31, tint: 0x8a9691, phase: 0.1 },
    { x: 68, z: -34, radius: 17, height: 35, tint: 0x8b9698, phase: 0.7 },
    { x: 70, z: 1, radius: 19, height: 40, tint: 0x74838c, phase: 0.2 },
    { x: 67, z: 39, radius: 16, height: 32, tint: 0x879295, phase: 0.4 },
    { x: -55, z: 89, radius: 16, height: 31, tint: 0x74838c, phase: 0.4 },
    { x: -34, z: 93, radius: 18, height: 38, tint: 0x8a9691, phase: 0.8 },
    { x: -12, z: 96, radius: 14, height: 30, tint: 0x77858f, phase: 0.2 },
    { x: 11, z: 96, radius: 18, height: 41, tint: 0x919b98, phase: 0.6 },
    { x: 33, z: 93, radius: 16, height: 34, tint: 0x73828e, phase: 0.3 },
    { x: 54, z: 89, radius: 17, height: 37, tint: 0x879295, phase: 0.9 }
  ]);
  [[-13, -20, 0.95], [13, -20, 1], [-13, 18, 0.92], [13, 18, 1], [-34, -20, 0.95], [34, -20, 1], [-34, 17, 0.92], [34, 17, 1], [-8, -26, 0.9], [8, -26, 0.95], [-8, 27, 0.9], [8, 27, 0.95], [-55, -13, 0.92], [55, -13, 0.96], [-12, 61, 0.9], [12, 61, 0.95]].forEach(p => makeTree(...p));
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
    onProgress(0);
    onStatus('Explora la pradera y descubre sus secretos.');
    onReady();
  }, undefined, () => {
    modelReady = true;
    onStatus('Pompompurin está listo. Explora la pradera y descubre sus secretos.');
    onReady();
  });

  function animate(now = 0) {
    requestAnimationFrame(animate);
    const dt = Math.min((now - lastTime) / 1000 || 0, 0.2); lastTime = now;
    updateWaterMode(now);
    const movement = directionVector();
    const movementStrength = Math.min(1, movement.length());
    const moving = movementStrength > 0.05;
    const direction = moving ? movement.clone().normalize() : movement;
    if (moving && !won) {
      const speed = activeLake ? (diving ? 1.65 : 2.45) : 3.7;
      movePlayerBy(direction.x * speed * dt * movementStrength, direction.z * speed * dt * movementStrength);
      player.rotation.y = Math.atan2(direction.x, direction.z);
      walkBlend = Math.min(1, walkBlend + dt * 7);
    } else walkBlend = Math.max(0, walkBlend - dt * 7);
    updateWaterMode(now);
    if (moving && !won && !activeLake) {
      stepClock += dt;
      if (stepClock >= 0.4) { stepClock -= 0.4; onSound('step'); }
    } else stepClock = 0;
    // Recicla bloques exactos y rehace su patrón para que las huellas no se repitan ni invadan los caminos.
    for (const groundTile of movingTiles) {
      const tile = groundTile.tile;
      let recycled = false;
      if (tile.position.x - player.position.x > 60) { tile.position.x -= 120; recycled = true; }
      if (tile.position.x - player.position.x < -60) { tile.position.x += 120; recycled = true; }
      if (tile.position.z - player.position.z > 60) { tile.position.z -= 120; recycled = true; }
      if (tile.position.z - player.position.z < -60) { tile.position.z += 120; recycled = true; }
      if (recycled) populateGrass(groundTile);
    }
    grassShader.uniforms.time.value = reduceMotion ? 0 : now * 0.001;
    grassShader.uniforms.playerPosition.value.copy(player.position);
    grassShader.uniforms.playerMovement.value.set(direction.x * walkBlend, direction.z * walkBlend);
    if (mixer) mixer.update(dt);
    const swimTarget = activeLake ? 1 : 0;
    swimBlend = reduceMotion ? swimTarget : THREE.MathUtils.damp(swimBlend, swimTarget, 5, dt);
    const diveTarget = activeLake && diving ? 1 : 0;
    diveBlend = reduceMotion ? diveTarget : THREE.MathUtils.damp(diveBlend, diveTarget, 8, dt);
    if (playerVisual) {
      const motion = reduceMotion ? 0 : 1;
      const stride = walkBlend * Math.sin(now * 0.018) * motion;
      const swimBob = activeLake ? Math.sin(now * 0.0032) * 0.05 * motion : 0;
      playerVisual.position.y = visualBaseY + Math.sin(now * 0.0025) * 0.025 * motion + Math.abs(stride) * 0.2 + swimBob - 0.4 * swimBlend - 2.05 * diveBlend;
      playerVisual.rotation.z = -direction.x * walkBlend * 0.15 * motion + Math.sin(now * 0.0018) * 0.012 * motion;
      playerVisual.rotation.x = (direction.z * walkBlend * 0.1 + swimBlend * walkBlend * 0.12) * motion;
      playerVisual.scale.set(visualBaseScale.x * (1 + Math.abs(stride) * 0.025), visualBaseScale.y * (1 - Math.abs(stride) * 0.035), visualBaseScale.z * (1 + Math.abs(stride) * 0.025));
    }
    trees.forEach(({ tree, phase, baseX, baseZ }) => {
      const breeze = reduceMotion ? 0 : Math.sin(now * 0.00125 + phase) * 0.024;
      tree.rotation.z = baseZ + breeze;
      tree.rotation.x = baseX + (reduceMotion ? 0 : Math.sin(now * 0.00105 + phase * 1.7) * 0.016);
    });
    lanterns.forEach(({ light, glow, phase, baseIntensity }) => {
      const flicker = reduceMotion ? 1 : 0.92 + 0.08 * Math.sin(now * 0.006 + phase) + 0.025 * Math.sin(now * 0.019 + phase * 2);
      light.intensity = baseIntensity * flicker;
      glow.material.opacity = reduceMotion ? 0.82 : 0.68 + 0.14 * flicker;
    });
    fireflies.forEach(({ dot, glow, origin, phase }) => {
      const drift = reduceMotion ? 0 : 0.24 * Math.sin(now * 0.0007 + phase);
      const bob = reduceMotion ? 0 : 0.18 * Math.sin(now * 0.0015 + phase);
      dot.position.set(origin.x + drift, origin.y + bob, origin.z + 0.2 * Math.cos(now * 0.0006 + phase));
      glow.position.copy(dot.position);
      dot.material.opacity = reduceMotion ? 0.72 : 0.48 + 0.3 * (0.5 + 0.5 * Math.sin(now * 0.002 + phase));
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
    const focusX = player.position.x + direction.x * 0.95;
    const focusZ = player.position.z + direction.z * 0.95;
    const desired = new THREE.Vector3(focusX + 10, 12, focusZ + 11);
    camera.position.lerp(desired, 1 - Math.pow(0.001, dt));
    camera.lookAt(focusX, 0, focusZ);
    sun.position.x = player.position.x - 12; sun.position.z = player.position.z + 10;
    renderer.render(scene, camera);
  }
  animate();

  return {
    move, dig, reset, setMovementVector,
    getState: () => ({ x: player.position.x, z: player.position.z, keys: keysFound.filter(Boolean).length, won, swimming: Boolean(activeLake), diving, lake: activeLake?.name || '' })
  };
}

export default { initWorld };
