import * as THREE from 'three';
import { GLTFLoader } from './GLTFLoader.js';

/**
 * El pequeño mundo de Pompompurin.
 * El módulo no crea HTML: dibuja únicamente en el canvas #world y expone
 * el pequeño contrato que consume la interfaz de la página.
 */
export function initWorld({ onStatus = () => {}, onProgress = () => {}, onWin = () => {}, onReady = () => {} } = {}) {
  const canvas = document.querySelector('#world');
  if (!canvas) return { move() {}, dig() {}, reset() {} };

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0xcbe8e2);
  scene.fog = new THREE.Fog(0xcbe8e2, 28, 82);

  const camera = new THREE.OrthographicCamera(-8, 8, 6, -6, 0.1, 180);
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

  const ambient = new THREE.HemisphereLight(0xfaf2d8, 0x6e9f8b, 2.2);
  scene.add(ambient);
  const sun = new THREE.DirectionalLight(0xfff4d6, 3.2);
  sun.position.set(-12, 20, 10);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.camera.left = -28;
  sun.shadow.camera.right = 28;
  sun.shadow.camera.top = 28;
  sun.shadow.camera.bottom = -28;
  sun.shadow.camera.near = 1;
  sun.shadow.camera.far = 70;
  scene.add(sun);

  const world = new THREE.Group();
  scene.add(world);
  const player = new THREE.Group();
  player.position.set(0, 0, 0);
  world.add(player);
  let playerVisual;
  let mixer;
  let modelReady = false;
  let won = false;
  let lastTime = 0;
  let walkBlend = 0;
  let visualBaseY = 0;
  const held = { up: false, down: false, left: false, right: false };
  const keysFound = [false, false, false];
  const keySpots = [
    new THREE.Vector3(-4.5, 0, -2.8),
    new THREE.Vector3(4.2, 0, -2.2),
    new THREE.Vector3(0.8, 0, 5.4)
  ];
  const chestSpot = new THREE.Vector3(0, 0, 8.6);
  const markers = [];
  const movingTiles = [];
  const trees = [];

  const mat = (color, roughness = 0.9) => new THREE.MeshStandardMaterial({ color, roughness, flatShading: true });
  const watercolorTexture = makeWatercolorTexture();
  const foliageTexture = makeFoliageTexture();
  const grassMat = new THREE.MeshStandardMaterial({ color: 0xb9dcae, map: watercolorTexture, roughness: 0.96, flatShading: true });
  const grassDark = mat(0x8fbe9a);
  const waterMat = new THREE.MeshStandardMaterial({ color: 0x8acfc9, roughness: 0.25, metalness: 0.02, transparent: true, opacity: 0.88 });
  const flowerMats = [mat(0xf4a6ad), mat(0xf6d777), mat(0xa8b9ed), mat(0xffd8c4)];

  function makeWatercolorTexture() {
    const c = document.createElement('canvas'); c.width = 128; c.height = 128;
    const ctx = c.getContext('2d'); ctx.fillStyle = '#b9dcae'; ctx.fillRect(0, 0, 128, 128);
    const washes = ['#cbe8b9', '#a8d39f', '#d9e7b0', '#9fc99b', '#c1dfaf'];
    for (let i = 0; i < 42; i += 1) {
      ctx.globalAlpha = 0.08 + (i % 4) * 0.018; ctx.fillStyle = washes[i % washes.length];
      ctx.beginPath(); ctx.ellipse((i * 37) % 128, (i * 61) % 128, 8 + (i % 5) * 4, 5 + (i % 4) * 3, i * 0.31, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 0.16; ctx.strokeStyle = '#8fbe9a'; ctx.lineWidth = 1;
    for (let i = 0; i < 90; i += 1) { const x = (i * 53) % 128; const y = (i * 29) % 128; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 2 + (i % 3), y - 1); ctx.stroke(); }
    ctx.globalAlpha = 1;
    const texture = new THREE.CanvasTexture(c); texture.colorSpace = THREE.SRGBColorSpace;
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping; texture.repeat.set(3.5, 3.5); return texture;
  }

  function makeFoliageTexture() {
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const ctx = c.getContext('2d'); ctx.fillStyle = '#fffdf2'; ctx.fillRect(0, 0, 128, 128);
    for (let i = 0; i < 75; i += 1) {
      ctx.globalAlpha = 0.035 + (i % 3) * 0.02;
      ctx.fillStyle = i % 3 === 0 ? '#498360' : '#d6d49e';
      ctx.beginPath(); ctx.ellipse((i * 73) % 128, (i * 43) % 128, 3 + i % 7, 2 + i % 5, i, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
    const texture = new THREE.CanvasTexture(c); texture.colorSpace = THREE.SRGBColorSpace; return texture;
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
    fragmentShader: `varying float vShade; void main() { gl_FragColor = vec4(vec3(0.39, 0.62, 0.43) * vShade, 1.0); }`, side: THREE.DoubleSide
  });

  function addMesh(geometry, material, parent = world, shadow = true) {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.castShadow = shadow;
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  }

  function makeGround() {
    for (let gx = -2; gx <= 2; gx += 1) {
      for (let gz = -2; gz <= 2; gz += 1) {
        const tile = addMesh(new THREE.PlaneGeometry(24.5, 24.5), grassMat, world, false);
        tile.rotation.x = -Math.PI / 2;
        tile.position.set(gx * 24, -0.08, gz * 24);
        movingTiles.push(tile);
        const grassCount = 1200;
        const grass = new THREE.InstancedMesh(makeGrassGeometry(), grassShader, grassCount);
        // Contrarresta la rotación del plano para mantener las hojas verticales.
        grass.rotation.x = Math.PI / 2;
        grass.position.z = 0.10;
        const dummy = new THREE.Object3D();
        for (let i = 0; i < grassCount; i += 1) {
          const angle = i * 2.39996;
          const hash = n => { const v = Math.sin(n) * 43758.5453; return v - Math.floor(v); };
          dummy.position.set((hash(i * 12.9898 + 2) - 0.5) * 23.8, 0, (hash(i * 78.233 + 8) - 0.5) * 23.8);
          const px = gx * 24 + dummy.position.x, pz = gz * 24 + dummy.position.z;
          const inLake = ((px + 8) / 2.6) ** 2 + ((pz + 2.5) / 1.4) ** 2 < 1 || ((px - 8) / 3) ** 2 + ((pz - 5.5) / 1.55) ** 2 < 1;
          dummy.rotation.y = angle; const size = inLake ? 0 : 0.62 + (i % 7) * 0.07;
          dummy.scale.set(size, size, size); dummy.updateMatrix(); grass.setMatrixAt(i, dummy.matrix);
        }
        grass.instanceMatrix.needsUpdate = true;
        grass.castShadow = false; grass.receiveShadow = false; grass.frustumCulled = false; tile.add(grass);
      }
    }
  }

  function makeLake(x, z, sx, sz) {
    const bank = addMesh(new THREE.CylinderGeometry(1, 1, 0.12, 32), mat(0x9fcf9e), world, false);
    bank.scale.set(sx, 1, sz);
    bank.position.set(x, 0.01, z);
    const lake = addMesh(new THREE.CylinderGeometry(0.92, 0.92, 0.08, 32), waterMat, world, false);
    lake.scale.set(sx, 1, sz);
    lake.position.set(x, 0.09, z);
    lake.rotation.y = 0.2;
  }

  function makeTree(x, z, scale = 1) {
    const tree = new THREE.Group();
    tree.position.set(x, 0, z);
    tree.scale.setScalar(scale);
    world.add(tree);
    const trunk = addMesh(new THREE.CylinderGeometry(0.18, 0.26, 1.55, 7), mat(0x9b7154), tree); trunk.position.y = 0.77; addTreeOutline(trunk);
    const branch = addMesh(new THREE.CylinderGeometry(0.075, 0.11, 1.05, 6), mat(0x8b644b), tree); branch.position.set(0.24, 1.42, 0); branch.rotation.z = -0.72; addTreeOutline(branch);
    const branchTwo = addMesh(new THREE.CylinderGeometry(0.06, 0.09, 0.82, 6), mat(0x8b644b), tree); branchTwo.position.set(-0.25, 1.58, 0.06); branchTwo.rotation.z = 0.67; addTreeOutline(branchTwo);
    const foliageMat = color => new THREE.MeshStandardMaterial({ color, map: foliageTexture, roughness: 1 });
    const lobe = (color, radius, pos, shape) => {
      const leaf = addMesh(new THREE.SphereGeometry(radius, 14, 10), foliageMat(color), tree);
      leaf.position.set(...pos); leaf.scale.set(...shape); addTreeOutline(leaf); return leaf;
    };
    lobe(0x77ac7b, 1.02, [0, 2.05, 0], [1.24, 0.92, 1.0]);
    lobe(0x95be84, 0.72, [-0.62, 2.20, 0.06], [1.08, 0.86, 1.0]);
    lobe(0x80b380, 0.70, [0.63, 2.17, 0.05], [1.1, 0.9, 1.0]);
    lobe(0xa6ca8e, 0.74, [-0.25, 2.72, 0], [1.12, 0.84, 0.95]);
    lobe(0x96bf88, 0.57, [0.46, 2.65, -0.13], [1.0, 0.9, 1.0]);
    trees.push({ tree, phase: (x * 0.37 + z * 0.19) % (Math.PI * 2), baseX: tree.rotation.x, baseZ: tree.rotation.z }); return tree;
  }

  function addTreeOutline(mesh) {
    const shell = new THREE.Mesh(mesh.geometry, new THREE.MeshBasicMaterial({ color: 0x263f35, transparent: true, opacity: 0.16, side: THREE.BackSide, depthWrite: false }));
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
    const base = addMesh(new THREE.BoxGeometry(1.45, 0.72, 1.05), mat(0xb9784e), group);
    base.position.y = 0.39; base.castShadow = true;
    const lid = addMesh(new THREE.BoxGeometry(1.52, 0.26, 1.1), mat(0xd2955d), group);
    lid.position.y = 0.88; lid.rotation.x = -0.08;
    const clasp = addMesh(new THREE.BoxGeometry(0.17, 0.28, 0.08), mat(0xf5ce66, 0.45), group);
    clasp.position.set(0, 0.56, -0.56);
    const label = makeLabel('♡ Cofre'); label.position.y = 1.85; group.add(label);
    group.visible = false;
    markers.push({ group, label, position: chestSpot, kind: 'chest' });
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
      const shell = new THREE.Mesh(o.geometry, new THREE.MeshBasicMaterial({ color: 0x263f35, transparent: true, opacity: 0.13, side: THREE.BackSide, depthWrite: false }));
      shell.scale.setScalar(1.018); shell.renderOrder = -1; o.add(shell);
    }
    player.add(root); playerVisual = root;
  }

  function updateRendererSize() {
    const width = canvas.clientWidth || window.innerWidth;
    const height = canvas.clientHeight || window.innerHeight;
    renderer.setSize(width, height, false);
    const aspect = width / Math.max(height, 1);
    const view = 7.2;
    camera.left = -view * aspect; camera.right = view * aspect;
    camera.top = view; camera.bottom = -view;
    camera.updateProjectionMatrix();
  }

  function directionVector() {
    const v = new THREE.Vector3();
    // Las flechas siguen los ejes de la pantalla, no los ejes diagonales del mundo.
    if (held.left) { v.x -= 1; v.z += 1; }
    if (held.right) { v.x += 1; v.z -= 1; }
    if (held.up) { v.x -= 1; v.z -= 1; }
    if (held.down) { v.x += 1; v.z += 1; }
    return v.normalize();
  }

  function move(direction, active) {
    const aliases = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', w: 'up', s: 'down', a: 'left', d: 'right' };
    const normalized = typeof direction === 'string' ? direction.toLowerCase() : direction;
    const key = aliases[direction] || aliases[normalized] || normalized;
    if (!(key in held)) return;
    const wasHeld = held[key];
    held[key] = active === undefined ? true : Boolean(active);
    // Un toque breve debe funcionar incluso cuando el teléfono dibuja pocos fotogramas.
    if (held[key] && !wasHeld && !won) {
      const step = directionVector();
      if (step.lengthSq()) {
        player.position.addScaledVector(step, 0.32);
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
    const target = nearestInteractive();
    if (!target || target.distance > 2.7) {
      onStatus('No encontraste nada aquí. Prueba en otra parte.');
      return;
    }
    if (target.type === 'key') {
      keysFound[target.index] = true;
      const count = keysFound.filter(Boolean).length;
      onProgress(count);
      if (count === 3) {
        const chest = markers.find(marker => marker.kind === 'chest');
        if (chest) chest.group.visible = true;
        onStatus('¡Encontraste las tres llaves! El cofre ha aparecido.');
      }
      else onStatus(`¡Encontraste una llave! Quedan ${3 - count}.`);
      return;
    }
    if (target.type === 'chest' && keysFound.every(Boolean)) {
      won = true;
      onStatus('¡El cofre se abre!');
      onWin();
    } else if (target.type === 'chest') {
      onStatus('El cofre está cerrado: todavía faltan llaves.');
    }
  }

  function reset() {
    player.position.set(0, 0, 0);
    releaseMovement();
    keysFound.fill(false); won = false;
    markers.forEach(m => { m.group.visible = m.kind !== 'chest' ? true : false; });
    onProgress(0);
    onStatus('Explora la pradera y descubre sus secretos.');
  }

  function releaseMovement() {
    Object.keys(held).forEach(k => { held[k] = false; });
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
  makeLake(-8, -2.5, 2.5, 1.25);
  makeLake(8, 5.5, 2.9, 1.4);
  [[-9, -7, 1.2], [-7, 6, 1], [8, -7, 1.25], [10, 1, .9], [-10, 4, 1.1], [6, 8, 1]].forEach(p => makeTree(...p));
  makeFlowers();
  makeChest();
  player.add(createFallbackPlayer());
  playerVisual = player.children[player.children.length - 1];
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
    const direction = directionVector();
    const moving = direction.lengthSq() > 0;
    if (moving && !won) {
      const speed = 3.7;
      player.position.addScaledVector(direction, speed * dt);
      player.rotation.y = Math.atan2(direction.x, direction.z);
      walkBlend = Math.min(1, walkBlend + dt * 7);
    } else walkBlend = Math.max(0, walkBlend - dt * 7);
    // Recicla las piezas del césped para mantener el campo continuo al explorar.
    for (const tile of movingTiles) {
      if (tile.position.x - player.position.x > 60) tile.position.x -= 120;
      if (tile.position.x - player.position.x < -60) tile.position.x += 120;
      if (tile.position.z - player.position.z > 60) tile.position.z -= 120;
      if (tile.position.z - player.position.z < -60) tile.position.z += 120;
    }
    grassShader.uniforms.time.value = now * 0.001;
    grassShader.uniforms.playerPosition.value.copy(player.position);
    grassShader.uniforms.playerMovement.value.set(direction.x * walkBlend, direction.z * walkBlend);
    if (mixer) mixer.update(dt);
    if (playerVisual && !mixer) {
      const stride = walkBlend * Math.sin(now * 0.018);
      playerVisual.position.y = visualBaseY + Math.sin(now * 0.006) * 0.035 + Math.abs(stride) * 0.19;
      playerVisual.rotation.z = -direction.x * walkBlend * 0.14 + Math.sin(now * 0.008) * 0.018;
      playerVisual.rotation.x = direction.z * walkBlend * 0.10;
    }
    trees.forEach(({ tree, phase, baseX, baseZ }) => {
      const breeze = Math.sin(now * 0.00125 + phase) * 0.018;
      tree.rotation.z = baseZ + breeze;
      tree.rotation.x = baseX + Math.sin(now * 0.00105 + phase * 1.7) * 0.012;
    });
    markers.forEach((m, i) => {
      if (!m.group.visible) return;
      if (m.kind === 'chest') m.label.material.opacity = 1;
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
    move, dig, reset,
    getState: () => ({ x: player.position.x, z: player.position.z, keys: keysFound.filter(Boolean).length, won })
  };
}

export default { initWorld };
