// Gol Kilat — keyboard + mouse input, with edge detection.
// The simulation polls `held` every step and consumes `pressed`
// once, so a tap of J or K fires exactly one pass or shot.

const MOVE_KEYS = {
  KeyW: 'up',
  ArrowUp: 'up',
  KeyS: 'down',
  ArrowDown: 'down',
  KeyA: 'left',
  ArrowLeft: 'left',
  KeyD: 'right',
  ArrowRight: 'right',
};

export function createInput() {
  return {
    held: new Set(), // directions + 'sprint' while held
    pressed: new Set(), // one-shot actions, consumed by the loop
    mouse: { x: 0, y: 0, inside: false },
    attach(target) {
      target.addEventListener('keydown', (event) => {
        const dir = MOVE_KEYS[event.code];
        if (dir) {
          this.held.add(dir);
          event.preventDefault();
        } else if (event.code === 'ShiftLeft' || event.code === 'ShiftRight') {
          this.held.add('sprint');
        } else if (event.code === 'Space' || event.code === 'KeyK') {
          if (!event.repeat) this.pressed.add('shoot');
          event.preventDefault();
        } else if (event.code === 'KeyJ') {
          if (!event.repeat) this.pressed.add('pass');
        } else if (event.code === 'KeyP' || event.code === 'Escape') {
          if (!event.repeat) this.pressed.add('pause');
        }
      });
      target.addEventListener('keyup', (event) => {
        const dir = MOVE_KEYS[event.code];
        if (dir) this.held.delete(dir);
        if (event.code === 'ShiftLeft' || event.code === 'ShiftRight') {
          this.held.delete('sprint');
        }
      });
      target.addEventListener('blur', () => this.held.clear());
    },
    attachMouse(canvas) {
      canvas.addEventListener('mousemove', (event) => {
        const rect = canvas.getBoundingClientRect();
        this.mouse.x = ((event.clientX - rect.left) / rect.width) * canvas.width;
        this.mouse.y = ((event.clientY - rect.top) / rect.height) * canvas.height;
        this.mouse.inside = true;
      });
      canvas.addEventListener('mousedown', (event) => {
        if (event.button === 0) this.pressed.add('pass');
      });
      canvas.addEventListener('mouseleave', () => {
        this.mouse.inside = false;
      });
    },
    // Aim point for a pass: the mouse when it is over the pitch,
    // otherwise straight toward the goal the team attacks.
    aimPoint(fromX, fromY, attackDir) {
      if (this.mouse.inside) return { x: this.mouse.x, y: this.mouse.y };
      return { x: fromX + attackDir * 400, y: fromY };
    },
    moveVector() {
      let x = 0;
      let y = 0;
      if (this.held.has('left')) x -= 1;
      if (this.held.has('right')) x += 1;
      if (this.held.has('up')) y -= 1;
      if (this.held.has('down')) y += 1;
      if (x !== 0 && y !== 0) {
        x *= Math.SQRT1_2;
        y *= Math.SQRT1_2;
      }
      return { x, y };
    },
    consume(action) {
      if (this.pressed.has(action)) {
        this.pressed.delete(action);
        return true;
      }
      return false;
    },
  };
}
