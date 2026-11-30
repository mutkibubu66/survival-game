// Keyboard + mouse input for EMBERFALL. The game reads a plain object each frame; the canvas
// converts mouse pixels to world coordinates (the renderer owns the camera).
//
// Controls: WASD / arrows move, Shift sprint, mouse aims, click (or Space) swings the axe,
// E eats a berry, R eats a cooked meal, Q cooks at a campfire,
// 1 campfire (5 wood + 3 stone), 2 torch (2 wood), 3 wall (4 wood), 4 spear (3 wood + 2 stone).
export function createInput(canvas) {
  const keys = new Set();
  const input = {
    up: false, down: false, left: false, right: false,
    sprint: false, attack: false,
    aimX: null, aimY: null,
    craft: null, eat: false, cook: false, eatMeal: false,
    anyKey: false,
  };
  let mouseDown = false;

  const KEYMAP = {
    KeyW: 'up', ArrowUp: 'up',
    KeyS: 'down', ArrowDown: 'down',
    KeyA: 'left', ArrowLeft: 'left',
    KeyD: 'right', ArrowRight: 'right',
    ShiftLeft: 'sprint', ShiftRight: 'sprint',
  };

  function refresh() {
    input.up = keys.has('KeyW') || keys.has('ArrowUp');
    input.down = keys.has('KeyS') || keys.has('ArrowDown');
    input.left = keys.has('KeyA') || keys.has('ArrowLeft');
    input.right = keys.has('KeyD') || keys.has('ArrowRight');
    input.sprint = keys.has('ShiftLeft') || keys.has('ShiftRight');
  }

  function onKeyDown(event) {
    if (event.repeat) return;
    keys.add(event.code);
    input.anyKey = true;
    if (KEYMAP[event.code]) {
      refresh();
      event.preventDefault();
    } else if (event.code === 'Space') {
      input.attack = true;
      event.preventDefault();
    } else if (event.code === 'KeyE') {
      input.eat = true;
    } else if (event.code === 'KeyR') {
      input.eatMeal = true;
    } else if (event.code === 'KeyQ') {
      input.cook = true;
    } else if (event.code === 'Digit1') {
      input.craft = 'campfire';
    } else if (event.code === 'Digit2') {
      input.craft = 'torch';
    } else if (event.code === 'Digit3') {
      input.craft = 'wall';
    } else if (event.code === 'Digit4') {
      input.craft = 'spear';
    }
  }

  function onKeyUp(event) {
    keys.delete(event.code);
    refresh();
  }

  function onMouseMove(event) {
    const rect = canvas.getBoundingClientRect();
    input.mouseX = event.clientX - rect.left;
    input.mouseY = event.clientY - rect.top;
  }

  function onMouseDown(event) {
    if (event.button !== 0) return;
    mouseDown = true;
    input.attack = true;
    input.anyKey = true;
    onMouseMove(event);
  }

  function onMouseUp() {
    mouseDown = false;
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('mousemove', onMouseMove);
  canvas.addEventListener('mousedown', onMouseDown);
  window.addEventListener('mouseup', onMouseUp);
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());

  return {
    input,
    /** Hold-to-swing: while the mouse is held the axe keeps swinging. */
    holdAttack() {
      if (mouseDown) input.attack = true;
    },
    /** Clear the one-shot flags after the frame consumed them. */
    consumeOneShots() {
      input.attack = false;
      input.craft = null;
      input.eat = false;
      input.cook = false;
      input.eatMeal = false;
      input.anyKey = false;
    },
    detach() {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      canvas.removeEventListener('mousemove', onMouseMove);
      canvas.removeEventListener('mousedown', onMouseDown);
      window.removeEventListener('mouseup', onMouseUp);
    },
  };
}
