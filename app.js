import { initWorld } from './world.js';
import { createSoundKit } from './audio.js';

const canvas = document.querySelector('#world');
const progress = document.querySelector('#progress');
const status = document.querySelector('#status');
const coinCount = document.querySelector('#coin-count');
const toolName = document.querySelector('#tool-name');
const inventoryOutputs = {
  dirt: document.querySelector('#inventory-dirt'),
  stone: document.querySelector('#inventory-stone'),
  crystal: document.querySelector('#inventory-crystal'),
  copperOre: document.querySelector('#inventory-copper'),
  ironOre: document.querySelector('#inventory-iron'),
  coal: document.querySelector('#inventory-coal'),
  wood: document.querySelector('#inventory-wood'),
  apple: document.querySelector('#inventory-apple'),
  bread: document.querySelector('#inventory-bread'),
  pudding: document.querySelector('#inventory-pudding'),
  water: document.querySelector('#inventory-water')
};
const inventorySlots = document.querySelector('#inventory-slots');
const inventoryUsed = document.querySelector('#inventory-used');
const inventoryCapacity = document.querySelector('#inventory-capacity');
const backpackStatus = document.querySelector('#backpack-status');
const missionList = document.querySelector('#mission-list');
const socialPanel = document.querySelector('#social-panel');
const socialSpeaker = document.querySelector('#social-speaker');
const socialText = document.querySelector('#social-text');
const socialActions = document.querySelector('#social-actions');
const interactionHint = document.querySelector('#interaction-hint');
const error = document.querySelector('#error');
const retry = document.querySelector('#retry');
const digButton = document.querySelector('#dig-button');
const runButton = document.querySelector('#run-button');
const jumpButton = document.querySelector('#jump-button');
const modal = document.querySelector('#win-modal');
const closeWin = document.querySelector('#close-win');
const resetButton = document.querySelector('#reset-button');
const soundToggle = document.querySelector('#sound-toggle');
const soundIcon = document.querySelector('#sound-icon');
const soundLabel = document.querySelector('#sound-label');
const guideCard = document.querySelector('#guide-card');
const brandLockup = document.querySelector('.brand-lockup');
const joystick = document.querySelector('#move-joystick');
const joystickThumb = document.querySelector('#joystick-thumb');
const movementButtons = [...document.querySelectorAll('[data-direction]')];
const orientationLock = document.querySelector('#orientation-lock');
const landscapeButton = document.querySelector('#landscape-button');
const orientationHelp = document.querySelector('#orientation-help');
const worldClock = document.querySelector('#world-clock');
const skyState = document.querySelector('#sky-state');
const skyIcon = document.querySelector('#sky-icon');
const weatherState = document.querySelector('#weather-state');
const saveMenu = document.querySelector('#save-menu');
const saveStatus = document.querySelector('#save-status');
const exportSaveButton = document.querySelector('#export-save-button');
const importSaveButton = document.querySelector('#import-save-button');
const importSaveFile = document.querySelector('#import-save-file');
const adventureButton = document.querySelector('#adventure-button');
const adventureModal = document.querySelector('#adventure-modal');
const adventureClose = document.querySelector('#adventure-close');
const adventureDone = document.querySelector('#adventure-done');
const adventureMap = document.querySelector('#adventure-map');
const adventureLocation = document.querySelector('#adventure-location');
const mapStatus = document.querySelector('#map-status');
const adventureQuestOutputs = {
  title: document.querySelector('#adventure-quest-title'),
  description: document.querySelector('#adventure-quest-description'),
  progress: document.querySelector('#adventure-quest-progress'),
  reward: document.querySelector('#adventure-quest-reward'),
  coins: document.querySelector('#adventure-coins'),
  dirt: document.querySelector('#adventure-dirt'),
  stone: document.querySelector('#adventure-stone'),
  crystal: document.querySelector('#adventure-crystal'),
  copperOre: document.querySelector('#adventure-copper'),
  ironOre: document.querySelector('#adventure-iron'),
  coal: document.querySelector('#adventure-coal'),
  wood: document.querySelector('#adventure-wood'),
  water: document.querySelector('#adventure-water')
};
const SAVE_KEY = 'pompompurin-world-save-v1';
const DEFAULT_NEEDS = Object.freeze({ health: 100, hunger: 100, thirst: 100 });

let world = null;
let needs = { ...DEFAULT_NEEDS };
let autosaveInterval = 0;
let thirstInterval = 0;
let applyingSnapshot = false;
let statusTimer = null;
let introTimer = null;
let introFadeTimer = null;
let joystickPointerId = null;
let runButtonActive = false;
let currentPromptType = 'dig';
let mapRefreshInterval = 0;
const heldDirections = new Set();
const releaseTimers = new Map();
const pressTimes = new Map();
const MIN_TAP_MOVE_MS = 280;
const INTRO_VISIBLE_MS = 8800;
const INTRO_FADE_MS = 1200;
let orientationFrame = 0;
let dispatchingResize = false;
const coarsePointerQuery = window.matchMedia('(pointer: coarse)');
const hoverNoneQuery = window.matchMedia('(hover: none)');

const soundKit = createSoundKit({
  onChange: enabled => {
    soundToggle.setAttribute('aria-pressed', String(enabled));
    soundToggle.setAttribute('aria-label', enabled ? 'Silenciar sonido' : 'Activar sonido');
    soundToggle.title = enabled ? 'Silenciar sonido' : 'Activar sonido';
    soundIcon.textContent = enabled ? '♫' : '×';
    soundLabel.textContent = enabled ? 'Sonido' : 'Silencio';
  }
});

function showStatus(message, temporary = true) {
  if (!message) return;
  status.textContent = message;
  status.classList.add('visible');
  window.clearTimeout(statusTimer);
  if (temporary) statusTimer = window.setTimeout(() => status.classList.remove('visible'), 2800);
}

function setProgress(value) {
  const count = Math.max(0, Math.min(3, Number(value) || 0));
  progress.textContent = `${count} / 3`;
}

function renderEconomy(state = {}) {
  if (coinCount) coinCount.textContent = String(Math.max(0, Math.floor(Number(state.coins) || 0)));
  if (toolName) toolName.textContent = state.toolName || 'Manos';
  Object.entries(inventoryOutputs).forEach(([key, output]) => {
    if (output) output.textContent = String(Math.max(0, Math.floor(Number(state.inventory?.[key]) || 0)));
  });
  const capacity = Math.max(8, Math.floor(Number(state.capacity) || 8));
  const used = Math.max(0, Math.floor(Number(state.used) || 0));
  if (inventoryUsed) inventoryUsed.textContent = String(used);
  if (inventoryCapacity) inventoryCapacity.textContent = String(capacity);
  if (backpackStatus) backpackStatus.textContent = state.backpackOwned ? 'Mochila ampliada' : 'Mochila básica · mejora con Lina';
  if (inventorySlots) {
    const contents = [];
    for (const [key, label, icon, consumable] of [
      ['dirt', 'Tierra', 'T', ''], ['stone', 'Piedra', 'P', ''], ['copperOre', 'Cobre', 'Cu', ''], ['ironOre', 'Hierro', 'Fe', ''],
      ['coal', 'Carbón', 'Ca', ''], ['crystal', 'Cristal', 'Cr', ''], ['wood', 'Madera', 'Ma', ''],
      ['apple', 'Manzana silvestre', 'M', 'food'], ['bread', 'Pan de miel', 'P', 'food'], ['pudding', 'Pudín de vainilla', 'D', 'food'], ['water', 'Agua', 'A', 'water']
    ]) {
      const count = Math.max(0, Math.floor(Number(state.inventory?.[key]) || 0));
      for (let index = 0; index < count; index += 1) contents.push({ key, label, icon, consumable });
    }
    inventorySlots.replaceChildren();
    for (let index = 0; index < capacity; index += 1) {
      const item = contents[index];
      const slot = document.createElement(item?.consumable ? 'button' : 'span');
      slot.className = `inventory-slot${item ? ` has-${item.key}` : ''}`;
      if (!item?.consumable) slot.setAttribute('role', 'img');
      const consumeVerb = item?.consumable === 'water' ? 'beber' : 'comer';
      slot.setAttribute('aria-label', item ? `${item.label}${item.consumable ? `, tocar para ${consumeVerb}` : ''}, espacio ${index + 1}` : `Espacio vacío ${index + 1}`);
      if (item) {
        const icon = document.createElement('b');
        icon.className = 'slot-icon';
        icon.textContent = item.icon;
        slot.append(icon);
        if (item.consumable) {
          slot.type = 'button';
          if (item.consumable === 'water') { slot.dataset.consumeWater = 'true'; slot.title = `Beber ${item.label}`; }
          else { slot.dataset.consumeFood = item.key; slot.title = `Comer ${item.label}`; }
        }
      }
      inventorySlots.append(slot);
    }
  }
  const quest = state.quest;
  if (!quest) return;
  if (adventureQuestOutputs.title) adventureQuestOutputs.title.textContent = quest.title || 'Encargo del pueblo';
  if (adventureQuestOutputs.description) adventureQuestOutputs.description.textContent = quest.description || '';
  if (adventureQuestOutputs.progress) adventureQuestOutputs.progress.textContent = quest.progress || '';
  if (adventureQuestOutputs.reward) adventureQuestOutputs.reward.textContent = quest.reward
    ? `${quest.complete ? 'Cobro' : 'Premio'} · ${quest.reward} monedas`
    : 'Misiones completas';
  if (adventureQuestOutputs.coins) adventureQuestOutputs.coins.textContent = String(Math.max(0, Math.floor(Number(state.coins) || 0)));
  if (adventureQuestOutputs.dirt) adventureQuestOutputs.dirt.textContent = String(Math.max(0, Math.floor(Number(state.inventory?.dirt) || 0)));
  if (adventureQuestOutputs.stone) adventureQuestOutputs.stone.textContent = String(Math.max(0, Math.floor(Number(state.inventory?.stone) || 0)));
  if (adventureQuestOutputs.crystal) adventureQuestOutputs.crystal.textContent = String(Math.max(0, Math.floor(Number(state.inventory?.crystal) || 0)));
  if (adventureQuestOutputs.copperOre) adventureQuestOutputs.copperOre.textContent = String(Math.max(0, Math.floor(Number(state.inventory?.copperOre) || 0)));
  if (adventureQuestOutputs.ironOre) adventureQuestOutputs.ironOre.textContent = String(Math.max(0, Math.floor(Number(state.inventory?.ironOre) || 0)));
  if (adventureQuestOutputs.coal) adventureQuestOutputs.coal.textContent = String(Math.max(0, Math.floor(Number(state.inventory?.coal) || 0)));
  if (adventureQuestOutputs.wood) adventureQuestOutputs.wood.textContent = String(Math.max(0, Math.floor(Number(state.inventory?.wood) || 0)));
  if (adventureQuestOutputs.water) adventureQuestOutputs.water.textContent = String(Math.max(0, Math.floor(Number(state.inventory?.water) || 0)));
  if (missionList) {
    const statusLabels = { active: 'En curso', ready: 'Lista', complete: 'Completada', locked: 'Después' };
    missionList.replaceChildren();
    (state.missions || []).forEach(mission => {
      const item = document.createElement('li');
      item.className = `mission-item is-${mission.status || 'locked'}`;
      const heading = document.createElement('div');
      heading.className = 'mission-heading';
      const title = document.createElement('strong'); title.textContent = mission.title || 'Encargo';
      const stateLabel = document.createElement('span'); stateLabel.textContent = statusLabels[mission.status] || 'Después';
      heading.append(title, stateLabel);
      const detail = document.createElement('p'); detail.textContent = `${mission.description || ''} · ${mission.progress || '0 / 0'}`;
      const destination = document.createElement('small'); destination.textContent = `${mission.target?.label || 'Pueblo'} · premio ${mission.reward || 0} monedas`;
      item.append(heading, detail, destination);
      missionList.append(item);
    });
  }
  if (adventureModal?.open) renderAdventureMap();
}

function renderSocial(encounter = {}) {
  if (!socialPanel || !socialSpeaker || !socialText || !socialActions) return;
  socialSpeaker.textContent = encounter.speaker || 'Aldeano';
  socialText.textContent = encounter.text || '';
  socialActions.replaceChildren();
  (encounter.actions || []).forEach(action => {
    const button = document.createElement('button');
    button.type = 'button';
    button.dataset.socialAction = action.id;
    button.textContent = action.label;
    button.disabled = Boolean(action.disabled);
    if (action.primary) button.classList.add('is-primary');
    socialActions.append(button);
  });
  socialPanel.hidden = false;
}

function updateInteractionPrompt(prompt = {}) {
  currentPromptType = prompt.type || 'dig';
  if (prompt.label) {
    const label = digButton?.querySelector('.action-label');
    if (label) label.textContent = prompt.label;
    if (digButton) digButton.setAttribute('aria-label', prompt.aria || prompt.label);
  }
  const isNearby = Boolean(prompt.label && !['Excavar', 'Bucear', 'Subir'].includes(prompt.label));
  if (interactionHint) {
    interactionHint.hidden = !isNearby;
    interactionHint.textContent = isNearby ? `${coarsePointerQuery.matches ? `Toca ${prompt.label}` : 'Espacio / E'} · ${prompt.label}` : '';
  }
}

function renderNeeds() {
  const items = [
    ['health', 'health-bar', 'health-value', 'Vida'],
    ['hunger', 'hunger-bar', 'hunger-value', 'Hambre'],
    ['thirst', 'thirst-bar', 'thirst-value', 'Sed']
  ];
  items.forEach(([key, barId, valueId, label]) => {
    const value = Math.max(0, Math.min(100, Number.isFinite(Number(needs[key])) ? Number(needs[key]) : 100));
    const bar = document.getElementById(barId);
    const output = document.getElementById(valueId);
    if (bar) { bar.value = value; bar.setAttribute('aria-label', `${label}: ${value} de 100`); }
    if (output) output.textContent = String(Math.round(value));
  });
}

function updateEnvironment(state = {}) {
  if (worldClock && state.clock) worldClock.textContent = state.clock;
  if (skyState && state.sky) skyState.textContent = state.sky;
  if (skyIcon) skyIcon.textContent = state.sky === 'Noche' ? '☾' : state.sky === 'Amanecer' ? '◒' : state.sky === 'Atardecer' ? '◐' : '☼';
  if (weatherState && state.weather) {
    weatherState.textContent = state.weather;
    weatherState.classList.toggle('is-rain', state.weatherType === 'rain');
    weatherState.classList.toggle('is-tornado', state.weatherType === 'tornado');
  }
}

function renderAdventureMap() {
  if (!adventureMap || !world?.getMapState) return;
  const map = world.getMapState();
  if (!map) return;
  const rect = adventureMap.getBoundingClientRect();
  const size = Math.max(180, Math.min(rect.width || 420, rect.height || rect.width || 420));
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  if (adventureMap.width !== Math.round(size * dpr) || adventureMap.height !== Math.round(size * dpr)) {
    adventureMap.width = Math.round(size * dpr);
    adventureMap.height = Math.round(size * dpr);
  }
  const ctx = adventureMap.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, size, size);
  ctx.fillStyle = '#e8e0cc';
  ctx.fillRect(0, 0, size, size);
  const inset = 15;
  const bounds = map.bounds || { minX: -190, maxX: 190, minZ: -190, maxZ: 190 };
  const minX = Number(bounds.minX); const maxX = Number(bounds.maxX);
  const minZ = Number(bounds.minZ); const maxZ = Number(bounds.maxZ);
  const span = Math.max(1, maxX - minX, maxZ - minZ) * 1.025;
  const scale = (size - inset * 2) / span;
  const centerX = (minX + maxX) * 0.5; const centerZ = (minZ + maxZ) * 0.5;
  const point = (x, z) => ({ x: size * 0.5 + (x - centerX) * scale, y: size * 0.5 + (z - centerZ) * scale });
  ctx.save();
  ctx.beginPath();
  ctx.rect(inset, inset, size - inset * 2, size - inset * 2);
  ctx.clip();
  ctx.fillStyle = '#d7e0d2';
  ctx.fillRect(inset, inset, size - inset * 2, size - inset * 2);
  ctx.strokeStyle = 'rgba(78, 93, 89, .12)';
  ctx.lineWidth = Math.max(0.7, size / 440);
  for (let grid = Math.ceil(minX / 30) * 30; grid <= maxX; grid += 30) {
    const vertical = point(grid, 0).x;
    ctx.beginPath(); ctx.moveTo(vertical, inset); ctx.lineTo(vertical, size - inset); ctx.stroke();
  }
  for (let grid = Math.ceil(minZ / 30) * 30; grid <= maxZ; grid += 30) {
    const horizontal = point(0, grid).y;
    ctx.beginPath(); ctx.moveTo(inset, horizontal); ctx.lineTo(size - inset, horizontal); ctx.stroke();
  }
  (map.mountains || []).forEach((mountain, i) => {
    const p = point(mountain.x, mountain.z);
    const hillRadius = Math.max(7, (mountain.hillRadius || mountain.radius * 1.55) * scale);
    ctx.fillStyle = i % 3 === 0 ? 'rgba(101, 117, 121, .11)' : 'rgba(124, 137, 138, .09)';
    ctx.strokeStyle = 'rgba(91, 107, 111, .2)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.ellipse(p.x, p.y, hillRadius, hillRadius * 0.82, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    const r = Math.max(5, mountain.radius * scale * 1.08);
    ctx.fillStyle = i % 3 === 0 ? 'rgba(101, 117, 121, .32)' : 'rgba(124, 137, 138, .24)';
    ctx.beginPath(); ctx.moveTo(p.x, p.y - r); ctx.lineTo(p.x + r * 0.82, p.y + r * 0.55); ctx.lineTo(p.x - r * 0.86, p.y + r * 0.55); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(248, 245, 227, .55)'; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.moveTo(p.x, p.y - r * 0.72); ctx.lineTo(p.x + r * 0.23, p.y - r * 0.1); ctx.lineTo(p.x - r * 0.12, p.y - r * 0.08); ctx.stroke();
  });
  (map.trails || []).forEach(trail => {
    const points = trail.points || [];
    if (points.length < 2) return;
    ctx.beginPath();
    points.forEach((entry, index) => {
      const p = point(entry.x, entry.z);
      if (index === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y);
    });
    ctx.strokeStyle = 'rgba(71, 91, 77, .42)'; ctx.lineWidth = Math.max(1.4, 2.2 * scale); ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.stroke();
    ctx.setLineDash([2.5, 2]); ctx.strokeStyle = 'rgba(247, 231, 190, .86)'; ctx.lineWidth = Math.max(0.9, 1.25 * scale); ctx.stroke(); ctx.setLineDash([]);
  });
  (map.lakes || []).forEach(lake => {
    const p = point(lake.x, lake.z);
    const rx = lake.rx * scale;
    const rz = lake.rz * scale;
    ctx.fillStyle = 'rgba(98, 163, 170, .64)';
    ctx.strokeStyle = 'rgba(66, 127, 139, .7)'; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.ellipse(p.x, p.y, rx, rz, -0.12, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  });
  (map.roads || []).forEach(road => {
    const a = point(road.x - road.width / 2, road.z - road.depth / 2);
    const b = point(road.x + road.width / 2, road.z + road.depth / 2);
    const left = Math.min(a.x, b.x);
    const top = Math.min(a.y, b.y);
    const width = Math.max(1, Math.abs(b.x - a.x));
    const height = Math.max(1, Math.abs(b.y - a.y));
    ctx.fillStyle = 'rgba(131, 120, 105, .78)';
    ctx.fillRect(left, top, width, height);
    ctx.strokeStyle = 'rgba(238, 222, 190, .86)'; ctx.lineWidth = 0.8;
    ctx.strokeRect(left, top, width, height);
  });
  const plaza = point(0, -1);
  ctx.fillStyle = '#b6a88d'; ctx.strokeStyle = '#f5edd9'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(plaza.x, plaza.y, 15.4 * scale, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#7f9b83'; ctx.beginPath(); ctx.arc(plaza.x, plaza.y, 3, 0, Math.PI * 2); ctx.fill();
  (map.features || []).forEach(feature => {
    const center = point(feature.x, feature.z);
    const halfX = Math.max(0.22, Number(feature.halfX) || 0.3);
    const halfZ = Math.max(0.22, Number(feature.halfZ) || 0.3);
    const rotation = Number(feature.rotation) || 0;
    const localPoint = (x, z) => point(
      feature.x + x * Math.cos(rotation) + z * Math.sin(rotation),
      feature.z - x * Math.sin(rotation) + z * Math.cos(rotation)
    );
    if (feature.kind === 'lamp') {
      ctx.fillStyle = 'rgba(233, 189, 104, .2)'; ctx.beginPath(); ctx.arc(center.x, center.y, 3.7, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#e9bd68'; ctx.strokeStyle = '#fff2ca'; ctx.lineWidth = 0.8; ctx.beginPath(); ctx.arc(center.x, center.y, 1.7, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      return;
    }
    if (feature.kind === 'food-vendor') {
      ctx.fillStyle = 'rgba(199, 131, 112, .22)'; ctx.beginPath(); ctx.arc(center.x, center.y, 4.5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#c78370'; ctx.strokeStyle = '#fff1d2'; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.arc(center.x, center.y, 2.3, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      return;
    }
    if (feature.kind === 'water-source') {
      ctx.fillStyle = 'rgba(86, 157, 169, .22)'; ctx.beginPath(); ctx.arc(center.x, center.y, 5.2, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#5798a2'; ctx.strokeStyle = '#f8f2d9'; ctx.lineWidth = 1.1;
      ctx.beginPath(); ctx.arc(center.x, center.y, 2.8, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#e1f2de'; ctx.beginPath(); ctx.arc(center.x, center.y, 0.9, 0, Math.PI * 2); ctx.fill();
      return;
    }
    if (feature.kind === 'settlement') {
      ctx.fillStyle = 'rgba(169, 150, 104, .22)'; ctx.beginPath(); ctx.arc(center.x, center.y, 7.5, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#6b8072'; ctx.lineWidth = 1.6; ctx.setLineDash([2, 2]); ctx.beginPath(); ctx.arc(center.x, center.y, 4.2, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]);
      return;
    }
    if (feature.kind === 'animal') {
      ctx.fillStyle = '#a45746'; ctx.strokeStyle = '#fff1d2'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(center.x, center.y - 3.3); ctx.lineTo(center.x + 3.2, center.y + 2.5); ctx.lineTo(center.x - 3.2, center.y + 2.5); ctx.closePath(); ctx.fill(); ctx.stroke();
      return;
    }
    if (['mine', 'mine-exit', 'mountain-mine', 'mountain-mine-exit'].includes(feature.kind)) {
      ctx.fillStyle = feature.kind.startsWith('mountain') ? '#4b6567' : '#394b50';
      ctx.strokeStyle = '#f3e4c2'; ctx.lineWidth = 1.1;
      ctx.beginPath(); ctx.arc(center.x, center.y, feature.kind.startsWith('mountain') ? 3.8 : 3.2, Math.PI, 0); ctx.lineTo(center.x + 3.3, center.y + 2.3); ctx.lineTo(center.x - 3.3, center.y + 2.3); ctx.closePath(); ctx.fill(); ctx.stroke();
      return;
    }
    if (feature.kind === 'bin') {
      const w = Math.max(3, halfX * scale * 1.45); const h = Math.max(3, halfZ * scale * 1.45);
      ctx.fillStyle = '#58716b'; ctx.strokeStyle = '#f4ead2'; ctx.lineWidth = 0.7; ctx.fillRect(center.x - w / 2, center.y - h / 2, w, h); ctx.strokeRect(center.x - w / 2, center.y - h / 2, w, h);
      return;
    }
    if (feature.kind === 'person') {
      ctx.fillStyle = feature.color || '#8b8375'; ctx.strokeStyle = '#fff7dc'; ctx.lineWidth = 0.7; ctx.beginPath(); ctx.arc(center.x, center.y, 1.65, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      return;
    }
    if (feature.kind === 'resource') {
      ctx.fillStyle = feature.remaining ? '#8a6848' : 'rgba(120, 111, 96, .35)'; ctx.strokeStyle = '#f1e1c2'; ctx.lineWidth = 0.9;
      ctx.fillRect(center.x - 2.3, center.y - 1.6, 4.6, 3.2); ctx.strokeRect(center.x - 2.3, center.y - 1.6, 4.6, 3.2);
      return;
    }
    const corners = [[-halfX, -halfZ], [halfX, -halfZ], [halfX, halfZ], [-halfX, halfZ]].map(([x, z]) => localPoint(x, z));
    ctx.beginPath(); ctx.moveTo(corners[0].x, corners[0].y); corners.slice(1).forEach(corner => ctx.lineTo(corner.x, corner.y)); ctx.closePath();
    const isShop = feature.kind === 'shop';
    const isCar = feature.kind === 'car';
    const isHome = feature.kind === 'home';
    ctx.fillStyle = isHome ? '#e8c775' : isShop ? '#d49a67' : isCar ? (feature.color || '#718a96') : (feature.color || '#b7a58c');
    ctx.strokeStyle = isHome ? '#8b603e' : isShop ? '#805b40' : isCar ? '#435560' : '#62685e';
    ctx.lineWidth = isHome || isShop ? 1.45 : 0.85; ctx.fill(); ctx.stroke();
    if (isShop || isHome || feature.kind === 'house') {
      const frontA = localPoint(-halfX * 0.72, halfZ * 0.72);
      const frontB = localPoint(halfX * 0.72, halfZ * 0.72);
      ctx.strokeStyle = isHome ? '#fff4ca' : isShop ? '#f2d58e' : 'rgba(255, 248, 226, .82)'; ctx.lineWidth = isShop || isHome ? 1.8 : 0.9;
      ctx.beginPath(); ctx.moveTo(frontA.x, frontA.y); ctx.lineTo(frontB.x, frontB.y); ctx.stroke();
      if (isHome) { ctx.fillStyle = '#fff5d4'; ctx.beginPath(); ctx.arc(center.x, center.y, 2.2, 0, Math.PI * 2); ctx.fill(); }
    } else if (isCar) {
      const glassA = localPoint(-halfX * 0.46, 0); const glassB = localPoint(halfX * 0.46, 0);
      ctx.strokeStyle = 'rgba(225, 239, 231, .9)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(glassA.x, glassA.y); ctx.lineTo(glassB.x, glassB.y); ctx.stroke();
    }
  });
  const market = point(map.merchant.x, map.merchant.z);
  ctx.fillStyle = '#596c68'; ctx.fillRect(market.x - 4, market.y - 4, 8, 8);
  ctx.fillStyle = '#f1c66f'; ctx.beginPath(); ctx.moveTo(market.x - 5, market.y - 4); ctx.lineTo(market.x, market.y - 8); ctx.lineTo(market.x + 5, market.y - 4); ctx.closePath(); ctx.fill();
  (map.caves || []).forEach(cave => {
    const p = point(cave.x, cave.z);
    ctx.fillStyle = cave.resourceTaken ? 'rgba(103, 125, 119, .42)' : '#46858a';
    ctx.beginPath(); ctx.arc(p.x, p.y, 3.1, Math.PI, 0); ctx.lineTo(p.x + 3.1, p.y + 2.2); ctx.lineTo(p.x - 3.1, p.y + 2.2); ctx.closePath(); ctx.fill();
  });
  (map.miningSites || []).forEach(site => {
    const p = point(site.x, site.z);
    const veinColors = { copperOre: '#c98952', ironOre: '#87939a', coal: '#3a4145' };
    ctx.fillStyle = site.phase === 'depleted' ? 'rgba(74, 79, 78, .48)' : (veinColors[site.veinType] || '#394b50');
    ctx.strokeStyle = '#f3e4c2'; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.arc(p.x, p.y, 3.4, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    const path = Array.isArray(site.tunnelPath) && site.tunnelPath.length > 1
      ? site.tunnelPath.map(({ x, z }) => point(x, z))
      : site.tunnelEnd ? [p, point(site.tunnelEnd.x, site.tunnelEnd.z)] : [];
    if (path.length > 1) {
      ctx.strokeStyle = 'rgba(63, 111, 105, .82)'; ctx.lineWidth = Math.max(1.2, 1.6 * scale); ctx.lineJoin = 'round'; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(path[0].x, path[0].y);
      path.slice(1).forEach(sample => ctx.lineTo(sample.x, sample.y));
      ctx.stroke();
      const end = path[path.length - 1];
      ctx.fillStyle = '#e9cf94'; ctx.beginPath(); ctx.arc(end.x, end.y, 1.7, 0, Math.PI * 2); ctx.fill();
    }
  });
  if (map.target) {
    const destination = point(map.target.x, map.target.z);
    const playerPoint = point(map.player.x, map.player.z);
    ctx.save(); ctx.setLineDash([3, 5]); ctx.strokeStyle = 'rgba(205, 155, 73, .78)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(playerPoint.x, playerPoint.y); ctx.lineTo(destination.x, destination.y); ctx.stroke(); ctx.restore();
    ctx.fillStyle = '#d39e49'; ctx.strokeStyle = '#fff7dc'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(destination.x, destination.y - 7); ctx.lineTo(destination.x + 7, destination.y); ctx.lineTo(destination.x, destination.y + 7); ctx.lineTo(destination.x - 7, destination.y); ctx.closePath(); ctx.fill(); ctx.stroke();
    if (adventureLocation) adventureLocation.textContent = map.target.label;
  } else if (adventureLocation) adventureLocation.textContent = 'Explora a tu ritmo';
  const playerPoint = point(map.player.x, map.player.z);
  const heading = Number(map.player.rotation) || 0;
  ctx.fillStyle = 'rgba(41, 55, 69, .18)'; ctx.beginPath(); ctx.arc(playerPoint.x, playerPoint.y, 8, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#fff7dc'; ctx.strokeStyle = '#d39e49'; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.arc(playerPoint.x, playerPoint.y, 5.2, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.strokeStyle = '#263349'; ctx.lineWidth = 1.7; ctx.beginPath(); ctx.moveTo(playerPoint.x, playerPoint.y); ctx.lineTo(playerPoint.x + Math.sin(heading) * 10, playerPoint.y + Math.cos(heading) * 10); ctx.stroke();
  ctx.restore();
  ctx.strokeStyle = 'rgba(80, 91, 83, .4)'; ctx.lineWidth = 1; ctx.strokeRect(inset, inset, size - inset * 2, size - inset * 2);
  if (mapStatus) mapStatus.textContent = `Tu posición: ${Math.round(map.player.x)}, ${Math.round(map.player.z)} · ${map.target ? `Destino: ${map.target.label}` : 'Sin misión pendiente'}`;
}

function openAdventure() {
  if (!adventureModal || adventureModal.open) return;
  stopAllMovement();
  world?.setInputPaused?.(true);
  adventureModal.showModal();
  adventureButton?.setAttribute('aria-expanded', 'true');
  renderAdventureMap();
  window.clearInterval(mapRefreshInterval);
  mapRefreshInterval = window.setInterval(renderAdventureMap, 420);
}

function closeAdventure() {
  if (adventureModal?.open) adventureModal.close();
}

function currentSnapshot() {
  if (!world?.getState) return null;
  return { format: 'pompompurin-save', version: 1, savedAt: new Date().toISOString(), world: world.getState(), needs: { ...needs } };
}

function saveLocally() {
  const snapshot = currentSnapshot();
  if (!snapshot) return false;
  try {
    window.localStorage.setItem(SAVE_KEY, JSON.stringify(snapshot));
    if (saveStatus) saveStatus.textContent = 'Guardado local · actualizado ahora.';
    return true;
  } catch (_) {
    if (saveStatus) saveStatus.textContent = 'El navegador no permite guardar aquí; descarga una copia.';
    return false;
  }
}

function isSupportedSnapshot(snapshot) {
  return Boolean(snapshot && snapshot.format === 'pompompurin-save' && snapshot.version === 1
    && snapshot.world && snapshot.world.version === 1
    && Number.isFinite(Number(snapshot.world.x)) && Number.isFinite(Number(snapshot.world.z))
    && Array.isArray(snapshot.world.keysFound) && snapshot.world.keysFound.length === 3);
}

function applySnapshot(snapshot, notify = true) {
  if (!isSupportedSnapshot(snapshot) || !world?.restoreState) return false;
  const savedNeeds = snapshot.needs || {};
  const restoredNeeds = {
    health: Math.max(0, Math.min(100, Number.isFinite(Number(savedNeeds.health)) ? Number(savedNeeds.health) : 100)),
    hunger: Math.max(0, Math.min(100, Number.isFinite(Number(savedNeeds.hunger)) ? Number(savedNeeds.hunger) : 100)),
    thirst: Math.max(0, Math.min(100, Number.isFinite(Number(savedNeeds.thirst)) ? Number(savedNeeds.thirst) : 100))
  };
  applyingSnapshot = true;
  let restored = false;
  try { restored = world.restoreState(snapshot.world); }
  finally { applyingSnapshot = false; }
  if (!restored) return false;
  needs = restoredNeeds;
  renderNeeds();
  setProgress(world.getState().keys);
  if (world.getState().won) openVictory();
  if (notify) showStatus('Partida restaurada en el punto guardado.');
  if (saveStatus) saveStatus.textContent = 'Partida local restaurada.';
  return true;
}

function restoreLocalSave() {
  let raw = null;
  try { raw = window.localStorage.getItem(SAVE_KEY); }
  catch (_) {
    if (saveStatus) saveStatus.textContent = 'El navegador no permite leer el guardado local.';
    return false;
  }
  if (!raw) return false;
  try {
    if (applySnapshot(JSON.parse(raw), false)) {
      saveLocally();
      if (saveStatus) saveStatus.textContent = 'Partida local restaurada y autoguardado activo.';
      return true;
    }
  } catch (_) { /* Se informa abajo y la partida nueva queda disponible. */ }
  if (saveStatus) saveStatus.textContent = 'El guardado local no es compatible; puedes importar una copia JSON.';
  showStatus('No se pudo restaurar el guardado local.');
  return false;
}

async function importSelectedSave() {
  const file = importSaveFile?.files?.[0];
  if (!file) return;
  try {
    const snapshot = JSON.parse(await file.text());
    if (!isSupportedSnapshot(snapshot) || !applySnapshot(snapshot)) {
      throw new Error('Esta copia no es compatible o su ubicación está bloqueada.');
    }
    saveLocally();
    if (saveStatus) saveStatus.textContent = 'Copia importada y guardada en este navegador.';
    if (saveMenu) saveMenu.open = false;
  } catch (_) {
    if (saveStatus) saveStatus.textContent = 'No se pudo importar. Selecciona una copia JSON válida.';
    showStatus('La copia no es válida o no se pudo restaurar.');
  } finally {
    importSaveFile.value = '';
  }
}

function downloadSnapshot() {
  const snapshot = currentSnapshot();
  if (!snapshot) return;
  saveLocally();
  const blob = new Blob([JSON.stringify(snapshot, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url; link.download = `pompompurin-partida-${new Date().toISOString().slice(0, 10)}.json`;
  document.body.append(link); link.click(); link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  if (saveStatus) saveStatus.textContent = 'Copia de seguridad descargada.';
  showStatus('Descargaste una copia de tu partida.');
}

function refreshRunButton() {
  const active = Boolean(world?.getState?.().running);
  runButton?.setAttribute('aria-pressed', String(active));
  runButton?.classList.toggle('is-active', active);
  runButton?.setAttribute('aria-label', active ? 'Desactivar carrera' : 'Activar carrera');
}

function applyRunningIntent() {
  world?.setRunning?.(runButtonActive);
  refreshRunButton();
}

function toggleRun() {
  if (!world) return;
  soundKit.unlock();
  soundKit.play('ui');
  runButtonActive = !runButtonActive;
  applyRunningIntent();
}

function jump() {
  if (!world) return;
  soundKit.unlock();
  if (!world.jump() && world.getState().swimming) showStatus('Para saltar, primero sal del agua.');
}

function updateWaterControls(state = {}) {
  const label = digButton?.querySelector('.action-label');
  const swimming = Boolean(state.swimming);
  const diving = Boolean(state.diving);
  if (label) label.textContent = swimming ? (diving ? 'Subir' : 'Bucear') : 'Escarbar';
  digButton?.setAttribute('aria-label', swimming
    ? (diving ? 'Volver a la superficie' : 'Sumergirse en el lago')
    : 'Escarbar para buscar una llave');
  if (swimming) { runButtonActive = false; world?.setRunning?.(false); }
  if (runButton) runButton.disabled = swimming;
  if (jumpButton) jumpButton.disabled = swimming;
  refreshRunButton();
}

function showIntroBriefly() {
  const targets = [brandLockup, guideCard].filter(Boolean);
  if (!targets.length) return;
  window.clearTimeout(introTimer);
  window.clearTimeout(introFadeTimer);
  targets.forEach(element => {
    element.hidden = false;
    element.classList.remove('is-fading');
  });
  introTimer = window.setTimeout(() => {
    targets.forEach(element => element.classList.add('is-fading'));
    introFadeTimer = window.setTimeout(() => {
      targets.forEach(element => {
        element.hidden = true;
        element.classList.remove('is-fading');
      });
    }, INTRO_FADE_MS);
  }, INTRO_VISIBLE_MS);
}

function resetJoystick(releaseCapture = true) {
  const pointerId = joystickPointerId;
  joystickPointerId = null;
  joystick?.classList.remove('is-active');
  joystickThumb?.style.setProperty('--stick-x', '0px');
  joystickThumb?.style.setProperty('--stick-y', '0px');
  world?.setMovementVector?.(0, 0);
  if (releaseCapture && pointerId !== null && joystick?.hasPointerCapture?.(pointerId)) {
    try { joystick.releasePointerCapture(pointerId); } catch (_) { /* pointer already released */ }
  }
}

function stopAllMovement() {
  releaseTimers.forEach(timer => window.clearTimeout(timer));
  releaseTimers.clear();
  pressTimes.clear();
  for (const direction of heldDirections) {
    try { world?.move(direction, false); } catch (_) { /* world may be unloading */ }
  }
  heldDirections.clear();
  movementButtons.forEach(button => button.classList.remove('is-held'));
  runButtonActive = false;
  world?.setRunning?.(false);
  refreshRunButton();
  resetJoystick();
}

function startMoving(button) {
  const direction = button.dataset.direction;
  if (!direction || !world) return;
  soundKit.unlock();
  const pendingRelease = releaseTimers.get(direction);
  if (pendingRelease) {
    window.clearTimeout(pendingRelease);
    releaseTimers.delete(direction);
  }
  if (heldDirections.has(direction)) {
    pressTimes.set(direction, performance.now());
    return;
  }
  heldDirections.add(direction);
  pressTimes.set(direction, performance.now());
  button.classList.add('is-held');
  world.move(direction, true);
}

function stopMoving(button) {
  const direction = button.dataset.direction;
  if (!direction || !heldDirections.has(direction)) return;
  if (releaseTimers.has(direction)) return;
  const elapsed = performance.now() - (pressTimes.get(direction) || performance.now());
  const release = () => {
    releaseTimers.delete(direction);
    if (!heldDirections.has(direction)) return;
    heldDirections.delete(direction);
    pressTimes.delete(direction);
    button.classList.remove('is-held');
    world?.move(direction, false);
  };
  if (elapsed < MIN_TAP_MOVE_MS) releaseTimers.set(direction, window.setTimeout(release, MIN_TAP_MOVE_MS - elapsed));
  else release();
}

function updateJoystick(event) {
  if (!joystick || !world?.setMovementVector) return;
  const rect = joystick.getBoundingClientRect();
  const centerX = rect.left + rect.width / 2;
  const centerY = rect.top + rect.height / 2;
  const maxTravel = Math.min(rect.width, rect.height) * 0.25;
  let dx = event.clientX - centerX;
  let dy = event.clientY - centerY;
  const distance = Math.hypot(dx, dy);
  if (distance > maxTravel) {
    const scale = maxTravel / distance;
    dx *= scale;
    dy *= scale;
  }
  let x = dx / maxTravel;
  let y = dy / maxTravel;
  if (Math.hypot(x, y) < 0.16) x = y = 0;
  joystickThumb.style.setProperty('--stick-x', `${dx}px`);
  joystickThumb.style.setProperty('--stick-y', `${dy}px`);
  world.setMovementVector(x, y);
}

function finishJoystick(event) {
  if (joystickPointerId === null) return;
  if (event?.pointerId !== undefined && event.pointerId !== joystickPointerId) return;
  resetJoystick(false);
}

function dig() {
  if (!world) return;
  soundKit.unlock();
  if (currentPromptType === 'talk' || currentPromptType === 'merchant') {
    world.talk?.();
    return;
  }
  if (typeof world.interact === 'function') world.interact();
  else world.dig();
}

function openVictory() {
  stopAllMovement();
  if (typeof modal.showModal === 'function') modal.showModal();
  else modal.setAttribute('open', '');
}

function closeVictory() {
  if (typeof modal.close === 'function') modal.close();
  else modal.removeAttribute('open');
}

function bootWorld() {
  error.hidden = true;
  status.classList.add('visible');
  status.textContent = 'Preparando la aldea…';
  try {
    world = initWorld({
      onStatus: message => showStatus(message),
      onProgress: value => { setProgress(value); if (world && !applyingSnapshot) saveLocally(); },
      onWin: () => { openVictory(); saveLocally(); },
      onSound: name => soundKit.play(name),
      onWaterState: updateWaterControls,
      onEnvironment: updateEnvironment,
      onEconomy: state => { renderEconomy(state); if (!applyingSnapshot) saveLocally(); },
      onSocial: renderSocial,
      onPrompt: updateInteractionPrompt,
      onDamage: ({ amount = 0, source = 'Un animal' } = {}) => {
        const damage = Math.max(0, Number(amount) || 0);
        needs.health = Math.max(0, Math.min(100, needs.health - damage));
        renderNeeds();
        showStatus(`${source} te lastimó: −${Math.round(damage)} de vida.`, true);
        saveLocally();
      },
      onFoodEaten: ({ hunger = 0, health = 0 } = {}) => {
        needs.hunger = Math.max(0, Math.min(100, needs.hunger + Math.max(0, Number(hunger) || 0)));
        needs.health = Math.max(0, Math.min(100, needs.health + Math.max(0, Number(health) || 0)));
        renderNeeds();
        saveLocally();
      },
      onWaterDrunk: ({ amount = 0 } = {}) => {
        needs.thirst = Math.max(0, Math.min(100, needs.thirst + Math.max(0, Number(amount) || 0)));
        renderNeeds();
        saveLocally();
      },
      onReady: () => {
        status.textContent = 'Explora la aldea y busca tres llaves';
        status.classList.add('visible');
        window.clearTimeout(statusTimer);
        statusTimer = window.setTimeout(() => status.classList.remove('visible'), 3600);
        showIntroBriefly();
      }
    });
    if (!world || typeof world.move !== 'function' || typeof world.dig !== 'function' || typeof world.jump !== 'function' || typeof world.setRunning !== 'function' || typeof world.setMovementVector !== 'function' || typeof world.getState !== 'function' || typeof world.restoreState !== 'function') {
      throw new Error('La interfaz del mundo no está disponible.');
    }
    window.pompompurin = world;
    renderNeeds();
    if (!restoreLocalSave()) saveLocally();
    window.clearInterval(autosaveInterval);
    autosaveInterval = window.setInterval(saveLocally, 1000);
    window.clearInterval(thirstInterval);
    thirstInterval = window.setInterval(() => {
      if (document.hidden || !world || world.getState()?.won) return;
      const previous = needs.thirst;
      needs.thirst = Math.max(0, needs.thirst - 1);
      renderNeeds();
      if (needs.thirst <= 0 && previous > 0) showStatus('Se agotó la sed. Busca una fuente o un manantial para llenar agua.');
      else if (needs.thirst > 0 && Math.floor(previous / 25) > Math.floor(needs.thirst / 25)) showStatus(`La sed va bajando (${Math.round(needs.thirst)}%). Llena agua en una fuente.`);
      saveLocally();
    }, 8000);
  } catch (reason) {
    world = null;
    error.hidden = false;
    status.classList.remove('visible');
    console.error('[pompompurin] No se pudo cargar el mundo:', reason);
  }
}

function usesTouchControls() {
  const compactViewport = Math.min(window.innerWidth, window.innerHeight) <= 950;
  const touchInput = coarsePointerQuery.matches || (navigator.maxTouchPoints > 0 && hoverNoneQuery.matches);
  return compactViewport && touchInput;
}

function updateDeviceMode() {
  const touch = usesTouchControls();
  document.documentElement.classList.toggle('touch-layout', touch);
  document.documentElement.dataset.inputMode = touch ? 'touch' : 'keyboard';
  return touch;
}

function updateOrientationLock() {
  if (dispatchingResize) return;
  const touch = updateDeviceMode();
  const locked = touch && window.innerHeight > window.innerWidth;
  orientationLock.hidden = !locked;
  orientationLock.setAttribute('aria-hidden', String(!locked));
  if (locked) stopAllMovement();
  window.cancelAnimationFrame(orientationFrame);
  orientationFrame = window.requestAnimationFrame(() => {
    dispatchingResize = true;
    window.dispatchEvent(new Event('resize'));
    dispatchingResize = false;
  });
}

async function requestLandscape() {
  orientationHelp.textContent = '';
  soundKit.unlock();
  try {
    if (document.documentElement.requestFullscreen && !document.fullscreenElement) {
      await document.documentElement.requestFullscreen();
    }
    if (screen.orientation?.lock) {
      await screen.orientation.lock('landscape');
    } else {
      orientationHelp.textContent = 'Este navegador no puede girar la pantalla automáticamente. Gira el teléfono en horizontal para continuar.';
    }
  } catch (_) {
    orientationHelp.textContent = 'El navegador requiere que gires el teléfono manualmente a horizontal para continuar.';
  }
  soundKit.play('orient');
  updateOrientationLock();
}

movementButtons.forEach(button => {
  button.addEventListener('pointerdown', event => {
    event.preventDefault();
    button.setPointerCapture?.(event.pointerId);
    startMoving(button);
  });
  button.addEventListener('pointerup', event => {
    event.preventDefault();
    stopMoving(button);
  });
  button.addEventListener('pointercancel', () => stopMoving(button));
  button.addEventListener('lostpointercapture', () => stopMoving(button));
});

joystick?.addEventListener('pointerdown', event => {
  if (event.pointerType === 'mouse' && event.button !== 0) return;
  event.preventDefault();
  joystickPointerId = event.pointerId;
  joystick.setPointerCapture?.(event.pointerId);
  joystick.classList.add('is-active');
  soundKit.unlock();
  soundKit.play('ui');
  updateJoystick(event);
});
joystick?.addEventListener('pointermove', event => {
  if (event.pointerId !== joystickPointerId) return;
  event.preventDefault();
  updateJoystick(event);
});
joystick?.addEventListener('pointerup', finishJoystick);
joystick?.addEventListener('pointercancel', finishJoystick);
joystick?.addEventListener('lostpointercapture', finishJoystick);

landscapeButton.addEventListener('click', requestLandscape);
adventureButton?.addEventListener('click', openAdventure);
adventureClose?.addEventListener('click', closeAdventure);
adventureDone?.addEventListener('click', closeAdventure);
adventureModal?.addEventListener('close', () => {
  window.clearInterval(mapRefreshInterval);
  adventureButton?.setAttribute('aria-expanded', 'false');
  world?.setInputPaused?.(false);
  adventureButton?.focus();
});
  soundToggle.addEventListener('click', () => {
    const next = !soundKit.isEnabled();
    soundKit.setEnabled(next);
    if (next) soundKit.unlock();
    soundKit.play('ui');
  });
  inventorySlots?.addEventListener('click', event => {
    const target = event.target instanceof Element ? event.target.closest('[data-consume-food], [data-consume-water]') : null;
    if (!target) return;
    soundKit.unlock();
    if (target.hasAttribute('data-consume-water')) world?.consumeWater?.();
    else world?.consumeFood?.(target.dataset.consumeFood);
  });
  window.addEventListener('resize', updateOrientationLock, { passive: true });
window.addEventListener('orientationchange', () => window.setTimeout(updateOrientationLock, 100), { passive: true });
coarsePointerQuery.addEventListener?.('change', updateOrientationLock);
hoverNoneQuery.addEventListener?.('change', updateOrientationLock);
digButton.addEventListener('click', dig);
runButton?.addEventListener('click', toggleRun);
jumpButton?.addEventListener('click', jump);
exportSaveButton?.addEventListener('click', downloadSnapshot);
importSaveButton?.addEventListener('click', () => importSaveFile?.click());
importSaveFile?.addEventListener('change', importSelectedSave);
window.addEventListener('blur', stopAllMovement);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { stopAllMovement(); saveLocally(); }
});
window.addEventListener('pagehide', saveLocally);

function closeAndRestart() {
  closeVictory();
  stopAllMovement();
  soundKit.play('reset');
  needs = { ...DEFAULT_NEEDS };
  renderNeeds();
  world?.reset();
  saveLocally();
  showIntroBriefly();
  showStatus('La aventura comienza de nuevo');
}

closeWin.addEventListener('click', closeAndRestart);
modal.addEventListener('cancel', event => {
  event.preventDefault();
  closeAndRestart();
});
modal.addEventListener('click', event => {
  if (event.target === modal) closeAndRestart();
});
resetButton.addEventListener('click', closeAndRestart);
socialPanel?.addEventListener('click', event => {
  const button = event.target.closest('[data-social-action]');
  if (!button || button.disabled) return;
  const actionId = button.dataset.socialAction;
  soundKit.unlock();
  soundKit.play('ui');
  if (actionId === 'close') {
    world?.socialAction?.('close');
    socialPanel.hidden = true;
    return;
  }
  world?.socialAction?.(actionId);
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && socialPanel && !socialPanel.hidden) {
    world?.socialAction?.('close');
    socialPanel.hidden = true;
  }
});
retry.addEventListener('click', () => {
  soundKit.unlock();
  soundKit.play('ui');
  bootWorld();
});

// El audio ambiental se crea al primer gesto: los navegadores móviles no permiten autoplay.
document.addEventListener('pointerdown', () => soundKit.unlock(), { once: true, capture: true });
document.addEventListener('keydown', () => soundKit.unlock(), { once: true, capture: true });

if (canvas) {
  bootWorld();
  updateOrientationLock();
} else {
  error.hidden = false;
  error.querySelector('span').textContent = 'No encontramos el lienzo del mundo.';
}
