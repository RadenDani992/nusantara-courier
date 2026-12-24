// Keyboard, mouse and touch input, gathered into one small state object.
// WASD/arrows walk or sail, Shift sprints, E boards the boat or talks,
// M opens the big map, holding the mouse steers toward the pointer.
export const input = {
  keys: new Set(),
  pointerDown: false,
  pointerX: 0,
  pointerY: 0,
  pressed: new Set(), // edge-triggered, cleared each frame by main
  touchVector: null, // {x, y} from the on-screen joystick
  touchAction: false,
};

export function initInput(canvas, onFirstGesture) {
  window.addEventListener('keydown', (e) => {
    const k = e.key.toLowerCase();
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
    if (!input.keys.has(k)) input.pressed.add(k);
    input.keys.add(k);
    onFirstGesture();
  });
  window.addEventListener('keyup', (e) => input.keys.delete(e.key.toLowerCase()));
  window.addEventListener('blur', () => input.keys.clear());

  canvas.addEventListener('pointerdown', (e) => {
    input.pointerDown = true;
    input.pointerX = e.clientX;
    input.pointerY = e.clientY;
    input.pressed.add('pointer');
    onFirstGesture();
  });
  window.addEventListener('pointermove', (e) => {
    input.pointerX = e.clientX;
    input.pointerY = e.clientY;
  });
  window.addEventListener('pointerup', () => { input.pointerDown = false; });
  canvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    input.pressed.add(e.deltaY < 0 ? 'zoomin' : 'zoomout');
  }, { passive: false });
}

// The movement wish as a unit vector, from keys, touch or held pointer.
export function moveVector(playerScreenX, playerScreenY) {
  let x = 0, y = 0;
  const k = input.keys;
  if (k.has('a') || k.has('arrowleft')) x -= 1;
  if (k.has('d') || k.has('arrowright')) x += 1;
  if (k.has('w') || k.has('arrowup')) y -= 1;
  if (k.has('s') || k.has('arrowdown')) y += 1;
  if (x === 0 && y === 0 && input.touchVector) {
    x = input.touchVector.x;
    y = input.touchVector.y;
  }
  if (x === 0 && y === 0 && input.pointerDown) {
    const dx = input.pointerX - playerScreenX;
    const dy = input.pointerY - playerScreenY;
    if (Math.hypot(dx, dy) > 36) { x = dx; y = dy; }
  }
  const len = Math.hypot(x, y);
  return len > 0.01 ? { x: x / len, y: y / len, active: true } : { x: 0, y: 0, active: false };
}

export const sprinting = () => input.keys.has('shift');
export const wasPressed = (key) => input.pressed.has(key);
export function endFrameInput() {
  input.pressed.clear();
  input.touchAction = false;
}
