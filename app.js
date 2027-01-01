import { initWorld } from './world.js';
import { createSoundKit } from './audio.js';
import { drawAdventureMap } from './adventure-map.js';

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
const equipmentStatus = document.querySelector('#equipment-status');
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
const attackButton = document.querySelector('#attack-button');
const modal = document.querySelector('#win-modal');
const closeWin = document.querySelector('#close-win');
const deathModal = document.querySelector('#death-modal');
const respawnButton = document.querySelector('#respawn-button');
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
const daylightMeter = document.querySelector('#daylight-meter');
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
  status: document.querySelector('#adventure-quest-status'),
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
const storyOutputs = {
  text: document.querySelector('#story-rumor-text'),
  keys: document.querySelector('#story-keys'),
  followers: document.querySelector('#story-followers'),
  places: document.querySelector('#story-places')
};
const SAVE_KEY = 'pompompurin-world-save-v1';
const DEFAULT_NEEDS = Object.freeze({ health: 100, hunger: 100, thirst: 100 });

let world = null;
let needs = { ...DEFAULT_NEEDS };
let autosaveInterval = 0;
let thirstInterval = 0;
let deathState = false;
let applyingSnapshot = false;
let statusTimer = null;
let introTimer = null;
let introFadeTimer = null;
let joystickPointerId = null;
let runButtonActive = false;
let currentPromptType = 'dig';
let lastDaylightBucket = -1;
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

function feedbackForStatus(message = '') {
  const text = String(message);
  if (/te lastimó|se agotó|no puedes|no tienes|está llena|necesitas|consigue|faltan|no hay un animal|primero compra|no llevas agua|no tienes esa comida|ya se agotó|ya llevas suficiente|no se pudo|no es válida/i.test(text)) return 'error';
  if (/Derrotaste|Misión completada|Compraste|fabricó|forjó|armó|lista:|encendido|Aceptaste|Encontraste|ganaste|Recogiste|Llenaste|Bebiste|Comiste|Descubriste|Escuchaste el rumor|ha aparecido|se abre/i.test(text)) return 'success';
  return '';
}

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
  if (equipmentStatus) {
    const weapon = Number(state.weaponTier) >= 2 ? 'Lanza de hierro' : Number(state.weaponTier) >= 1 ? 'Lanza de madera' : 'Sin arma';
    const accessory = Number(state.accessoryTier) >= 2 ? 'Amuleto protector' : Number(state.accessoryTier) >= 1 ? 'Botas ligeras' : 'Sin accesorio';
    equipmentStatus.textContent = `${weapon} · ${accessory} · Casa nivel ${Math.max(1, Math.min(3, Math.floor(Number(state.homeLevel) || 0) + 1))}`;
  }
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
  const story = state.story;
  if (storyOutputs.text || storyOutputs.keys) {
    if (storyOutputs.text) {
      storyOutputs.text.textContent = story?.heard
        ? 'Tres llaves escondidas controlan la realidad. Cada una despierta un poder y llama a un compañero que decide seguirte.'
        : 'Habla con los vecinos para escuchar el rumor de las tres llaves.';
    }
    if (storyOutputs.keys) {
      storyOutputs.keys.replaceChildren();
      (story?.keys || []).forEach(key => {
        const item = document.createElement('div');
        item.className = `story-key${key.found ? ' is-found' : ''}`;
        const heading = document.createElement('strong');
        heading.textContent = `${key.found ? '✦' : '○'} ${key.name}`;
        const detail = document.createElement('span');
        detail.textContent = `${key.power} ${key.followerJoined ? `${key.follower} te sigue.` : key.found ? `${key.follower} se unió.` : `Seguidor: ${key.follower}`}`;
        item.append(heading, detail);
        storyOutputs.keys.append(item);
      });
    }
    if (storyOutputs.followers) {
      storyOutputs.followers.textContent = story?.followers?.length
        ? `Te siguen: ${story.followers.join(', ')}.`
        : 'Aún nadie te sigue. Cada llave puede despertar un compañero.';
    }
    if (storyOutputs.places) {
      const discovered = story?.discoveredPlaces || [];
      storyOutputs.places.textContent = `Lugares descubiertos (${discovered.length}): ${discovered.join(' · ') || '—'}${story?.nextHint ? ` · ${story.nextHint}` : ''}`;
    }
  }
  if (!quest) return;
  const missionStatus = quest.stage >= quest.total ? 'Encargos completos' : !quest.accepted ? 'Misión disponible' : quest.complete ? 'Lista para entregar' : 'Misión en curso';
  if (adventureQuestOutputs.status) adventureQuestOutputs.status.textContent = missionStatus;
  if (adventureQuestOutputs.title) adventureQuestOutputs.title.textContent = quest.title || 'Encargo del pueblo';
  if (adventureQuestOutputs.description) adventureQuestOutputs.description.textContent = quest.step || quest.description || '';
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
    const statusLabels = { available: 'Disponible', active: 'En curso', ready: 'Lista para entregar', complete: 'Entregada', locked: 'Después' };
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
      const destinationText = mission.status === 'available'
        ? 'Habla con Don Tacho para aceptar y activar el destino.'
        : mission.status === 'active' || mission.status === 'ready'
          ? mission.target?.label || 'Este encargo no requiere un lugar específico.'
          : mission.status === 'complete' ? 'Encargo entregado' : 'Se desbloquea al completar el anterior.';
      const destination = document.createElement('small'); destination.textContent = `${destinationText} · premio ${mission.reward || 0} monedas`;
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
  const daylight = Number(state.daylight);
  if (daylightMeter && Number.isFinite(daylight)) {
    const bucket = Math.round(Math.max(0, Math.min(1, daylight)) * 100);
    if (bucket !== lastDaylightBucket) {
      daylightMeter.style.setProperty('--daylight-level', String(bucket / 100));
      daylightMeter.setAttribute('aria-valuenow', String(bucket));
      lastDaylightBucket = bucket;
    }
  }
  if (weatherState && state.weather) {
    weatherState.textContent = state.weather;
    weatherState.classList.toggle('is-rain', state.weatherType === 'rain');
    weatherState.classList.toggle('is-tornado', state.weatherType === 'tornado');
  }
}

function renderAdventureMap() {
  if (!adventureMap || !world?.getMapState) return;
  drawAdventureMap(adventureMap, world.getMapState(), adventureLocation, mapStatus);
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

function attack() {
  if (!world || deathState) return;
  soundKit.unlock();
  world.attack?.();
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
  joystickEdge = 0;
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

let joystickEdge = 0;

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
  const magnitude = Math.hypot(x, y);
  if (magnitude < 0.16) x = y = 0;
  const edge = magnitude > 0.92 ? 1 : magnitude > 0.55 ? 2 : 0;
  if (edge !== joystickEdge) {
    joystickEdge = edge;
    if (edge === 1) soundKit.play('ui');
    else if (edge === 2) soundKit.play('step');
    else soundKit.play('ui');
  }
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
  if (deathState) return;
  stopAllMovement();
  if (typeof modal.showModal === 'function') modal.showModal();
  else modal.setAttribute('open', '');
}

function closeVictory() {
  if (typeof modal.close === 'function') modal.close();
  else modal.removeAttribute('open');
}

function openDeath() {
  if (deathState) return;
  deathState = true;
  soundKit.play('death');
  stopAllMovement();
  world?.setInputPaused?.(true);
  if (socialPanel) socialPanel.hidden = true;
  if (typeof deathModal?.showModal === 'function') deathModal.showModal();
  else deathModal?.setAttribute('open', '');
  respawnButton?.focus();
}

function closeDeath() {
  if (typeof deathModal?.close === 'function' && deathModal.open) deathModal.close();
  else deathModal?.removeAttribute('open');
}

function applyDamage(amount, source = 'Un animal') {
  if (deathState) return;
  const damage = Math.max(0, Number(amount) || 0);
  if (!damage) return;
  soundKit.play('hurt');
  needs.health = Math.max(0, Math.min(100, needs.health - damage));
  renderNeeds();
  showStatus(`${source} te lastimó: −${Math.round(damage)} de vida.`, true);
  saveLocally();
  if (needs.health <= 0) openDeath();
}

function respawnAtHome() {
  if (!world?.getState || !world?.restoreState) return;
  const savedWorld = world.getState();
  const respawnState = { ...savedWorld, x: -20, z: 114.1, rotation: 0, mine: null, homeMode: false, diving: false };
  applyingSnapshot = true;
  let restored = false;
  try { restored = world.restoreState(respawnState); }
  finally { applyingSnapshot = false; }
  if (!restored) {
    showStatus('No se pudo volver a casa. Inténtalo de nuevo.', true);
    return;
  }
  needs = { ...DEFAULT_NEEDS };
  deathState = false;
  closeDeath();
  world.setInputPaused?.(false);
  renderNeeds();
  saveLocally();
  showStatus('Volviste a casa. La aventura continúa.', true);
}

function bootWorld() {
  error.hidden = true;
  status.classList.add('visible');
  status.textContent = 'Preparando la aldea…';
  try {
    world = initWorld({
      onStatus: message => {
        showStatus(message);
        const feedback = feedbackForStatus(message);
        if (feedback && !/te lastimó/i.test(String(message))) soundKit.play(feedback);
      },
      onProgress: value => { setProgress(value); if (world && !applyingSnapshot) saveLocally(); },
      onWin: () => { openVictory(); saveLocally(); },
      onSound: name => soundKit.play(name),
      onWaterState: updateWaterControls,
      onEnvironment: updateEnvironment,
      onEconomy: state => { renderEconomy(state); if (!applyingSnapshot) saveLocally(); },
      onSocial: renderSocial,
      onPrompt: updateInteractionPrompt,
      onDamage: ({ amount = 0, source = 'Un animal' } = {}) => {
        applyDamage(amount, source);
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
    if (needs.health <= 0) openDeath();
    window.clearInterval(autosaveInterval);
    autosaveInterval = window.setInterval(saveLocally, 1000);
    window.clearInterval(thirstInterval);
    thirstInterval = window.setInterval(() => {
      if (document.hidden || !world || world.getState()?.won || deathState) return;
      const previousHunger = needs.hunger;
      const previousThirst = needs.thirst;
      needs.hunger = Math.max(0, needs.hunger - 1);
      needs.thirst = Math.max(0, needs.thirst - 1);
      renderNeeds();
      if (needs.hunger <= 0 && previousHunger > 0) showStatus('Se agotó el hambre. Come algo para recuperar fuerzas.');
      else if (needs.thirst <= 0 && previousThirst > 0) showStatus('Se agotó la sed. Busca una fuente o un manantial para llenar agua.');
      else if (needs.hunger > 0 && Math.floor(previousHunger / 25) > Math.floor(needs.hunger / 25)) showStatus(`El hambre va bajando (${Math.round(needs.hunger)}%). Come algo para recuperar fuerzas.`);
      if (needs.hunger <= 0 || needs.thirst <= 0) applyDamage(5, 'El hambre y la sed');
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
attackButton?.addEventListener('click', attack);
exportSaveButton?.addEventListener('click', downloadSnapshot);
importSaveButton?.addEventListener('click', () => importSaveFile?.click());
importSaveFile?.addEventListener('change', importSelectedSave);
window.addEventListener('blur', stopAllMovement);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    stopAllMovement();
    saveLocally();
    soundKit.setSuspended(true);
  } else soundKit.setSuspended(false);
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
respawnButton?.addEventListener('click', respawnAtHome);
deathModal?.addEventListener('cancel', event => event.preventDefault());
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
  if (actionId === 'enter-home' || actionId.startsWith('enter-cave:')) socialPanel.hidden = true;
});
document.addEventListener('keydown', event => {
  if (!event.repeat && (event.key === 'f' || event.key === 'F')) {
    event.preventDefault();
    attack();
  }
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
