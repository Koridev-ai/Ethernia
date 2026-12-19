import { TILE_SIZE } from '../config.js';

export function setupInput(canvas, game, useTool) {
  const pointers = new Map();
  let mode = 'none';
  let last = { x: 0, y: 0 };
  let pinch = { d: 1, mx: 0, my: 0 };

  const tileAt = (cx, cy) => {
    const w = game.camera.screenToWorld(cx, cy);
    return { x: Math.floor(w.x / TILE_SIZE), y: Math.floor(w.y / TILE_SIZE) };
  };

  const applyAt = (e, first) => {
    const t = tileAt(e.clientX, e.clientY);
    game.hover = t;
    useTool(t.x, t.y, first);
  };

  const pinchState = () => {
    const [a, b] = [...pointers.values()];
    return {
      d: Math.hypot(a.x - b.x, a.y - b.y) || 1,
      mx: (a.x + b.x) / 2,
      my: (a.y + b.y) / 2
    };
  };

  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  canvas.addEventListener('pointerdown', (e) => {
    canvas.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    last = { x: e.clientX, y: e.clientY };
    if (pointers.size === 1) {
      const panning = e.button === 1 || e.button === 2 || game.toolId === 'pan';
      mode = panning ? 'pan' : 'tool';
      if (mode === 'tool') applyAt(e, true);
    } else if (pointers.size === 2) {
      mode = 'pinch';
      pinch = pinchState();
    }
  });

  canvas.addEventListener('pointermove', (e) => {
    if (!pointers.has(e.pointerId)) {
      if (e.pointerType === 'mouse') game.hover = tileAt(e.clientX, e.clientY);
      return;
    }
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (mode === 'tool') {
      applyAt(e, false);
    } else if (mode === 'pan') {
      game.camera.pan(e.clientX - last.x, e.clientY - last.y);
      last = { x: e.clientX, y: e.clientY };
    } else if (mode === 'pinch' && pointers.size >= 2) {
      const next = pinchState();
      game.camera.zoomAt(next.mx, next.my, next.d / pinch.d);
      game.camera.pan(next.mx - pinch.mx, next.my - pinch.my);
      pinch = next;
    }
  });

  const release = (e) => {
    pointers.delete(e.pointerId);
    if (e.pointerType !== 'mouse') game.hover = null;
    if (pointers.size === 0) {
      mode = 'none';
    } else if (pointers.size === 1) {
      mode = 'pan';
      const p = [...pointers.values()][0];
      last = { x: p.x, y: p.y };
    }
  };

  canvas.addEventListener('pointerup', release);
  canvas.addEventListener('pointercancel', release);

  canvas.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault();
      game.camera.zoomAt(e.clientX, e.clientY, e.deltaY < 0 ? 1.12 : 1 / 1.12);
    },
    { passive: false }
  );
}
