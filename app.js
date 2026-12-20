import { initWorld } from './world.js';
import { createSoundKit } from './audio.js';

const canvas = document.querySelector('#world');
const progress = document.querySelector('#progress');
const status = document.querySelector('#status');
const error = document.querySelector('#error');
const retry = document.querySelector('#retry');
const digButton = document.querySelector('#dig-button');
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

let world = null;
let statusTimer = null;
let introTimer = null;
let introFadeTimer = null;
let joystickPointerId = null;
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

function updateWaterControls(state = {}) {
  const label = digButton?.querySelector('.action-label');
  if (!label) return;
  const swimming = Boolean(state.swimming);
  const diving = Boolean(state.diving);
  label.textContent = swimming ? (diving ? 'Subir' : 'Bucear') : 'Escarbar';
  digButton.setAttribute('aria-label', swimming
    ? (diving ? 'Volver a la superficie' : 'Sumergirse en el lago')
    : 'Escarbar para buscar una llave');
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
  status.textContent = 'Preparando la aldea…';
  try {
    world = initWorld({
      onStatus: message => showStatus(message),
      onProgress: setProgress,
      onWin: openVictory,
      onSound: name => soundKit.play(name),
      onWaterState: updateWaterControls,
      onReady: () => {
        status.textContent = 'Explora la aldea y busca tres llaves';
        status.classList.add('visible');
        window.clearTimeout(statusTimer);
        statusTimer = window.setTimeout(() => status.classList.remove('visible'), 3600);
        showIntroBriefly();
      }
    });
    if (!world || typeof world.move !== 'function' || typeof world.dig !== 'function' || typeof world.setMovementVector !== 'function') {
      throw new Error('La interfaz del mundo no está disponible.');
    }
    window.pompompurin = world;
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
soundToggle.addEventListener('click', () => {
  const next = !soundKit.isEnabled();
  soundKit.setEnabled(next);
  if (next) soundKit.unlock();
  soundKit.play('ui');
});
window.addEventListener('resize', updateOrientationLock, { passive: true });
window.addEventListener('orientationchange', () => window.setTimeout(updateOrientationLock, 100), { passive: true });
coarsePointerQuery.addEventListener?.('change', updateOrientationLock);
hoverNoneQuery.addEventListener?.('change', updateOrientationLock);
digButton.addEventListener('click', dig);
window.addEventListener('blur', stopAllMovement);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) stopAllMovement();
});

function closeAndRestart() {
  closeVictory();
  soundKit.play('reset');
  world?.reset();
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
