// Keyboard, mouse and touch input merged into one control state per frame.
export const controls = {
  gas: false, brake: false, left: false, right: false,
  drift: false, item: false, itemPressed: false,
};

const KEYMAP = {
  ArrowUp: 'gas', KeyW: 'gas',
  ArrowDown: 'brake', KeyS: 'brake',
  ArrowLeft: 'left', KeyA: 'left',
  ArrowRight: 'right', KeyD: 'right',
  ShiftLeft: 'drift', ShiftRight: 'drift', Space: 'drift',
  KeyE: 'item', KeyX: 'item', Enter: 'item',
};

export function initInput(handlers) {
  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    const action = KEYMAP[event.code];
    if (action) {
      controls[action] = true;
      if (action === 'item') controls.itemPressed = true;
      event.preventDefault();
    }
    if (event.code === 'KeyP' || event.code === 'Escape') handlers.onPause();
    if (event.code === 'KeyR') handlers.onRestart();
    if (event.code === 'KeyM') handlers.onMute();
    if (event.code === 'Enter' || event.code === 'Space') handlers.onConfirm();
  });
  window.addEventListener('keyup', (event) => {
    const action = KEYMAP[event.code];
    if (action) { controls[action] = false; event.preventDefault(); }
  });
  window.addEventListener('blur', () => {
    for (const key of Object.keys(controls)) controls[key] = false;
  });

  // Mouse: hold left/right half of the canvas to steer, click the middle for item.
  const canvas = document.getElementById('game');
  let mouseSteer = null;
  canvas.addEventListener('pointerdown', (event) => {
    handlers.onAnyInput();
    const rect = canvas.getBoundingClientRect();
    const fx = (event.clientX - rect.left) / rect.width;
    if (fx < 0.38) { controls.left = true; mouseSteer = 'left'; }
    else if (fx > 0.62) { controls.right = true; mouseSteer = 'right'; }
    else { controls.itemPressed = true; handlers.onConfirm(); }
    controls.gas = true;
  });
  const releaseMouse = () => {
    if (mouseSteer) controls[mouseSteer] = false;
    mouseSteer = null;
    controls.gas = false;
  };
  canvas.addEventListener('pointerup', releaseMouse);
  canvas.addEventListener('pointerleave', releaseMouse);

  // Touch pads mirror the same control flags.
  document.querySelectorAll('#touch button').forEach((button) => {
    const key = button.dataset.key;
    const on = (event) => {
      event.preventDefault();
      handlers.onAnyInput();
      controls[key] = true;
      if (key === 'item') controls.itemPressed = true;
      button.classList.add('on');
    };
    const off = (event) => {
      event.preventDefault();
      controls[key] = false;
      button.classList.remove('on');
    };
    button.addEventListener('pointerdown', on);
    button.addEventListener('pointerup', off);
    button.addEventListener('pointercancel', off);
    button.addEventListener('pointerleave', off);
  });
}

export function consumeItemPress() {
  const pressed = controls.itemPressed;
  controls.itemPressed = false;
  return pressed;
}
