// Keyboard and pointer input. Held keys give the slide; one-shot presses (jump,
// start, restart, pause, mute) are queued as bit flags and taken once by the loop,
// so a press between two frames is never lost and never counted twice.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_MUTE = 4;

const JUMP = new Set(['Space', 'ArrowUp', 'KeyW']);
const SLIDE = new Set(['ArrowDown', 'KeyS']);
const CONFIRM = new Set(['Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);
const MUTE = new Set(['KeyM']);

export function createInput(target) {
  let slideHeld = false;
  let jumpQueued = false;
  let actions = 0;

  window.addEventListener('keydown', (event) => {
    if (JUMP.has(event.code)) {
      if (!event.repeat) {
        jumpQueued = true;
        actions |= ACTION_CONFIRM;
      }
    } else if (SLIDE.has(event.code)) {
      slideHeld = true;
    } else if (CONFIRM.has(event.code)) {
      if (!event.repeat) actions |= ACTION_CONFIRM;
    } else if (PAUSE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PAUSE;
    } else if (MUTE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_MUTE;
    } else return;
    event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    if (SLIDE.has(event.code)) slideHeld = false;
  });
  // A key released while the tab is hidden never sends keyup: let go on blur.
  window.addEventListener('blur', () => {
    slideHeld = false;
  });
  // A click or tap jumps in play and confirms on the menus, like Space.
  target.addEventListener('pointerdown', () => {
    jumpQueued = true;
    actions |= ACTION_CONFIRM;
  });

  return {
    /** True while a slide key is held down. */
    slideHeld() {
      return slideHeld;
    },
    /** One queued jump since the last call; a jump is spent once. */
    takeJump() {
      const taken = jumpQueued;
      jumpQueued = false;
      return taken;
    },
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
  };
}
