// Input — keyboard and mouse, one small state object the loop reads.
// Arrow keys / WASD drive, Space is the handbrake, P pauses, R
// restarts, M mutes, Enter confirms on menus. The mouse drives the
// menus (click to start, click a button) and can steer: hold the left
// button and the car steers toward the pointer.
export const ACTION_CONFIRM = 'confirm';
export const ACTION_PAUSE = 'pause';
export const ACTION_RESTART = 'restart';
export const ACTION_MUTE = 'mute';

export function createInput(canvas) {
  const keys = new Set();
  const pressed = new Set();
  const mouse = { x: 0, y: 0, down: false, clicked: false, clickX: 0, clickY: 0 };
  const handlers = {};

  function onKeyDown(e) {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) e.preventDefault();
    if (!e.repeat) {
      pressed.add(e.key.toLowerCase());
      if (e.key === 'Enter' || e.key === ' ') handlers.confirm?.();
      if (e.key.toLowerCase() === 'p' || e.key === 'Escape') handlers.pause?.();
      if (e.key.toLowerCase() === 'r') handlers.restart?.();
      if (e.key.toLowerCase() === 'm') handlers.mute?.();
    }
    keys.add(e.key.toLowerCase());
  }
  function onKeyUp(e) {
    keys.delete(e.key.toLowerCase());
  }
  function onMouseMove(e) {
    const rect = canvas.getBoundingClientRect();
    mouse.x = e.clientX - rect.left;
    mouse.y = e.clientY - rect.top;
  }
  function onMouseDown(e) {
    onMouseMove(e);
    mouse.down = true;
    mouse.clicked = true;
    mouse.clickX = mouse.x;
    mouse.clickY = mouse.y;
    handlers.confirm?.();
  }
  function onMouseUp() {
    mouse.down = false;
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('mousemove', onMouseMove);
  canvas.addEventListener('mousedown', onMouseDown);
  window.addEventListener('mouseup', onMouseUp);

  function held(...names) {
    return names.some((n) => keys.has(n));
  }

  return {
    handlers,
    mouse,
    // Driving state for this frame. Mouse steering only counts while
    // the button is held and no arrow key is steering.
    readDrive(carAngle, screenCenterX) {
      const throttle = held('arrowup', 'w') ? 1 : 0;
      const brake = held('arrowdown', 's') ? 1 : 0;
      let steer = 0;
      if (held('arrowleft', 'a')) steer -= 1;
      if (held('arrowright', 'd')) steer += 1;
      if (steer === 0 && mouse.down) {
        const dx = mouse.x - screenCenterX;
        steer = Math.max(-1, Math.min(1, dx / 160));
      }
      return {
        throttle,
        brake,
        steer,
        handbrake: held(' '),
      };
    },
    consumeClick() {
      if (!mouse.clicked) return null;
      mouse.clicked = false;
      return { x: mouse.clickX, y: mouse.clickY };
    },
    consumePressed(key) {
      if (!pressed.has(key)) return false;
      pressed.delete(key);
      return true;
    },
  };
}
