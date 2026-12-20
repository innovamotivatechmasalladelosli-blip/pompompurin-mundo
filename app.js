import { initWorld } from './world.js';

const canvas = document.querySelector('#world');
const progress = document.querySelector('#progress');
const status = document.querySelector('#status');
const error = document.querySelector('#error');
const retry = document.querySelector('#retry');
const digButton = document.querySelector('#dig-button');
const modal = document.querySelector('#win-modal');
const closeWin = document.querySelector('#close-win');
const resetButton = document.querySelector('#reset-button');
const movementButtons = [...document.querySelectorAll('[data-direction]')];
const orientationLock = document.querySelector('#orientation-lock');
const portraitButton = document.querySelector('#portrait-button');
const orientationHelp = document.querySelector('#orientation-help');

let world = null;
let statusTimer = null;
const heldDirections = new Set();
const releaseTimers = new Map();
const pressTimes = new Map();
const MIN_TAP_MOVE_MS = 280;
let orientationFrame = 0;
let dispatchingResize = false;
const mobileLandscapeQuery = window.matchMedia('(orientation: landscape) and (max-width: 950px) and (max-height: 600px) and (pointer: coarse)');

function showStatus(message, temporary = true) {
  if (!message) return;
  status.textContent = message;
  status.classList.add('visible');
  window.clearTimeout(statusTimer);
  if (temporary) statusTimer = window.setTimeout(() => status.classList.remove('visible'), 2600);
}

function setProgress(value) {
  const count = Math.max(0, Math.min(3, Number(value) || 0));
  progress.textContent = `${count} / 3`;
}

function stopAllMovement() {
  releaseTimers.forEach((timer) => window.clearTimeout(timer));
  releaseTimers.clear();
  pressTimes.clear();
  for (const direction of heldDirections) {
    try { world?.move(direction, false); } catch (_) { /* world may be unloading */ }
  }
  heldDirections.clear();
  movementButtons.forEach((button) => button.classList.remove('is-held'));
}

function startMoving(button) {
  const direction = button.dataset.direction;
  if (!direction || !world) return;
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

function dig() {
  if (!world) return;
  world.dig();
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
  status.textContent = 'Cargando el mundo…';
  try {
    world = initWorld({
      onStatus: (message) => showStatus(message),
      onProgress: setProgress,
      onWin: openVictory,
      onReady: () => {
        status.textContent = 'Explora la pradera y busca una llave';
        status.classList.add('visible');
        window.clearTimeout(statusTimer);
        statusTimer = window.setTimeout(() => status.classList.remove('visible'), 3600);
      }
    });
    if (!world || typeof world.move !== 'function' || typeof world.dig !== 'function') {
      throw new Error('La interfaz del mundo no está disponible.');
    }
    // Útil para revisar el estado desde la consola durante futuras iteraciones.
    window.pompompurin = world;
  } catch (reason) {
    world = null;
    error.hidden = false;
    status.classList.remove('visible');
    console.error('[pompompurin] No se pudo cargar el mundo:', reason);
  }
}

function isMobileLandscape() {
  return mobileLandscapeQuery.matches;
}

function updateOrientationLock() {
  if (dispatchingResize) return;
  const locked = isMobileLandscape();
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

async function requestPortrait() {
  orientationHelp.textContent = '';
  try {
    if (document.documentElement.requestFullscreen && !document.fullscreenElement) await document.documentElement.requestFullscreen();
    if (screen.orientation?.lock) await screen.orientation.lock('portrait');
    else orientationHelp.textContent = 'Tu navegador no permite bloquear la orientación. Gira el teléfono a vertical para continuar.';
  } catch (_) {
    orientationHelp.textContent = 'No se pudo bloquear la orientación automáticamente. Gira el teléfono a vertical para continuar.';
  }
  updateOrientationLock();
}

movementButtons.forEach((button) => {
  button.addEventListener('pointerdown', (event) => {
    event.preventDefault();
    button.setPointerCapture?.(event.pointerId);
    startMoving(button);
  });
  button.addEventListener('pointerup', (event) => {
    event.preventDefault();
    stopMoving(button);
  });
  button.addEventListener('pointercancel', () => stopMoving(button));
  button.addEventListener('lostpointercapture', () => stopMoving(button));
});

portraitButton.addEventListener('click', requestPortrait);
window.addEventListener('resize', updateOrientationLock, { passive: true });
window.addEventListener('orientationchange', () => window.setTimeout(updateOrientationLock, 80), { passive: true });
mobileLandscapeQuery.addEventListener?.('change', updateOrientationLock);

digButton.addEventListener('click', dig);
window.addEventListener('blur', stopAllMovement);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) stopAllMovement();
});

function closeAndRestart() {
  closeVictory();
  world?.reset();
  showStatus('La aventura comienza de nuevo');
}

closeWin.addEventListener('click', closeAndRestart);
modal.addEventListener('cancel', (event) => {
  event.preventDefault();
  closeAndRestart();
});
modal.addEventListener('click', (event) => {
  if (event.target === modal) closeAndRestart();
});
resetButton.addEventListener('click', () => {
  closeAndRestart();
});
retry.addEventListener('click', bootWorld);

// No se registran listeners de teclado aquí: world.js gestiona WASD, flechas, Espacio y E.
if (canvas) {
  bootWorld();
  updateOrientationLock();
}
else {
  error.hidden = false;
  error.querySelector('span').textContent = 'No encontramos el lienzo del mundo.';
}
