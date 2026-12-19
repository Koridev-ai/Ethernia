import { TILE_SIZE, TILE_DEFS, T, HUMAN } from '../config.js';

const TS = TILE_SIZE;
const clamp = (v) => (v < 0 ? 0 : v > 255 ? 255 : v | 0);

export class Renderer {
  constructor(canvas, camera) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.camera = camera;
    this.world = null;
    this.terrain = document.createElement('canvas');
    this.tctx = this.terrain.getContext('2d');
    this.dpr = 1;
  }

  setWorld(world) {
    this.world = world;
    this.terrain.width = world.size * TS;
    this.terrain.height = world.size * TS;
    this.drawAllTiles();
  }

  resize() {
    this.dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.canvas.width = Math.floor(w * this.dpr);
    this.canvas.height = Math.floor(h * this.dpr);
    this.camera.setView(w, h);
  }

  drawAllTiles() {
    const total = this.world.size * this.world.size;
    for (let i = 0; i < total; i++) this.drawTile(i);
    this.world.dirty.clear();
    this.world.fullDirty = false;
  }

  drawTile(i) {
    const c = this.tctx;
    const size = this.world.size;
    const x = (i % size) * TS;
    const y = Math.floor(i / size) * TS;
    const tile = this.world.tiles[i];
    const def = TILE_DEFS[tile];
    const shade = (((i * 2654435761) >>> 0) % 15) - 7;
    const base = tile === T.FOREST ? TILE_DEFS[T.GRASS].color : def.color;
    c.fillStyle = `rgb(${clamp(base[0] + shade)},${clamp(base[1] + shade)},${clamp(base[2] + shade)})`;
    c.fillRect(x, y, TS, TS);

    if (tile === T.FOREST) {
      c.fillStyle = '#5b3d22';
      c.fillRect(x + 3, y + 5, 2, 3);
      c.fillStyle = `rgb(${clamp(34 + shade)},${clamp(104 + shade)},${clamp(48 + shade)})`;
      c.fillRect(x + 1, y + 1, 6, 5);
      c.fillStyle = `rgb(${clamp(52 + shade)},${clamp(130 + shade)},${clamp(62 + shade)})`;
      c.fillRect(x + 2, y + 1, 3, 2);
    } else if (tile === T.MOUNTAIN) {
      c.fillStyle = '#8c8c97';
      c.beginPath();
      c.moveTo(x + 4, y);
      c.lineTo(x + 8, y + 8);
      c.lineTo(x, y + 8);
      c.closePath();
      c.fill();
      c.fillStyle = '#e8eef4';
      c.fillRect(x + 3, y + 1, 2, 2);
    } else if (tile === T.HILL) {
      c.fillStyle = 'rgba(255,255,255,0.14)';
      c.fillRect(x + 1, y + 2, 5, 2);
    } else if (tile === T.SNOW) {
      c.fillStyle = 'rgba(120,150,190,0.35)';
      c.fillRect(x + 2, y + 5, 3, 1);
    } else if (tile === T.WATER && shade > 4) {
      c.fillStyle = 'rgba(255,255,255,0.18)';
      c.fillRect(x + 2, y + 3, 3, 1);
    } else if (tile === T.GRASS && shade > 5) {
      c.fillStyle = 'rgba(30,90,30,0.35)';
      c.fillRect(x + 4, y + 4, 1, 2);
    }
  }

  render(game, now) {
    const world = this.world;
    if (!world) return;

    if (world.dirty.size) {
      for (const i of world.dirty) this.drawTile(i);
      world.dirty.clear();
    }

    const ctx = this.ctx;
    const cam = this.camera;
    const dpr = this.dpr;
    const z = cam.zoom;

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#0d1424';
    ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
    ctx.setTransform(dpr * z, 0, 0, dpr * z, -cam.x * z * dpr, -cam.y * z * dpr);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(this.terrain, 0, 0);

    const vx0 = cam.x - 16;
    const vy0 = cam.y - 16;
    const vx1 = cam.x + cam.vw / z + 16;
    const vy1 = cam.y + cam.vh / z + 16;

    this.drawTerritories(ctx, world, z);
    this.drawFires(ctx, world, now, vx0, vy0, vx1, vy1);
    this.drawBuildings(ctx, world, vx0, vy0, vx1, vy1);
    this.drawHumans(ctx, world, game, vx0, vy0, vx1, vy1);
    this.drawEffects(ctx, world, now);
    this.drawSelection(ctx, world, game, z);
    this.drawBrush(ctx, game, z);

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.drawLabels(ctx, world, cam);
  }

  drawTerritories(ctx, world, z) {
    for (const v of world.villages.values()) {
      const k = world.kingdoms.get(v.kingdomId);
      if (!k || !v.center) continue;
      const radius = (8 + Math.sqrt(v.houses) * 3) * TS;
      ctx.globalAlpha = 0.12;
      ctx.fillStyle = k.color;
      ctx.beginPath();
      ctx.arc(v.center.x * TS, v.center.y * TS, radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 0.45;
      ctx.strokeStyle = k.color;
      ctx.lineWidth = 1.2 / z;
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  drawFires(ctx, world, now, x0, y0, x1, y1) {
    const size = world.size;
    const phase = Math.floor(now / 110);
    for (const i of world.fires.keys()) {
      const px = (i % size) * TS;
      const py = Math.floor(i / size) * TS;
      if (px < x0 || px > x1 || py < y0 || py > y1) continue;
      const f = (phase + i) % 3;
      ctx.fillStyle = f === 0 ? '#ff7a1a' : f === 1 ? '#ff4d1a' : '#ffb21a';
      ctx.fillRect(px + 1, py + 2 + f * 0.5, 6, 5 - f * 0.5);
      ctx.fillStyle = '#ffe36b';
      ctx.fillRect(px + 3, py + 4, 2, 3);
    }
  }

  drawBuildings(ctx, world, x0, y0, x1, y1) {
    const size = world.size;
    for (const [i, b] of world.buildings) {
      const px = (i % size) * TS;
      const py = Math.floor(i / size) * TS;
      if (px < x0 || px > x1 || py < y0 || py > y1) continue;
      const v = world.villages.get(b.villageId);
      const k = v ? world.kingdoms.get(v.kingdomId) : null;
      if (b.type === 'farm') {
        ctx.fillStyle = '#7a5a2e';
        ctx.fillRect(px + 0.5, py + 1, 7, 6.5);
        ctx.fillStyle = '#b7d94c';
        ctx.fillRect(px + 1, py + 2, 6, 1);
        ctx.fillRect(px + 1, py + 4, 6, 1);
        ctx.fillRect(px + 1, py + 6, 6, 1);
      } else if (b.type === 'granary') {
        ctx.fillStyle = '#c9a66b';
        ctx.fillRect(px + 1, py + 2.5, 6, 5);
        ctx.fillStyle = k ? k.color : '#9a6a44';
        ctx.fillRect(px + 0.5, py + 0.5, 7, 2);
        ctx.fillStyle = '#f2c14e';
        ctx.fillRect(px + 2, py + 4, 4, 1);
        ctx.fillStyle = '#4a3322';
        ctx.fillRect(px + 3.5, py + 5.5, 1.5, 2);
      } else {
        ctx.fillStyle = '#ead9b0';
        ctx.fillRect(px + 1, py + 3, 6, 4);
        ctx.fillStyle = k ? k.color : '#9a6a44';
        ctx.fillRect(px + 0.5, py + 1.5, 7, 2.5);
        ctx.fillStyle = '#4a3322';
        ctx.fillRect(px + 3.5, py + 5, 1.5, 2);
      }
      if (b.hp < 100) {
        ctx.fillStyle = '#ff4d4d';
        ctx.fillRect(px + 1, py, 6 * (b.hp / 100), 1);
      }
    }
  }

  drawHumans(ctx, world, game, x0, y0, x1, y1) {
    const selected = game.selected && game.selected.type === 'human' ? game.selected.id : 0;
    for (const h of world.humans) {
      const px = h.x * TS;
      const py = h.y * TS;
      if (px < x0 || px > x1 || py < y0 || py > y1) continue;
      const v = world.villages.get(h.villageId);
      const k = v ? world.kingdoms.get(v.kingdomId) : null;
      const s = h.adult ? 1 : 0.7;
      ctx.fillStyle = 'rgba(0,0,0,0.25)';
      ctx.fillRect(px - 1.5, py, 3, 1);
      ctx.fillStyle = '#2d2a38';
      ctx.fillRect(px - 1, py - 1 * s, 2, 1 * s);
      ctx.fillStyle = k ? k.color : h.female ? '#d98ab8' : '#b9b9c4';
      ctx.fillRect(px - 1.5, py - 3.2 * s, 3, 2.2 * s);
      ctx.fillStyle = HUMAN.skins[h.skin];
      ctx.fillRect(px - 1, py - 5 * s, 2, 1.8 * s);
      if (h.task === 'fight') {
        ctx.fillStyle = '#ff3030';
        ctx.fillRect(px + 1.5, py - 4.5 * s, 1, 3);
      }
      if (h.id === selected) {
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 0.6;
        ctx.beginPath();
        ctx.arc(px, py - 2, 4, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
  }

  drawEffects(ctx, world, now) {
    world.effects = world.effects.filter((e) => e.until > now);
    for (const e of world.effects) {
      const p = (now - e.start) / (e.until - e.start);
      const px = e.x * TS;
      const py = e.y * TS;
      if (e.type === 'boom') {
        ctx.globalAlpha = (1 - p) * 0.85;
        ctx.fillStyle = '#ffb347';
        ctx.beginPath();
        ctx.arc(px, py, e.r * TS * (0.3 + p * 0.9), 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fff2b0';
        ctx.beginPath();
        ctx.arc(px, py, e.r * TS * 0.55 * (1 - p), 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1 - p;
        ctx.strokeStyle = '#ffe0a0';
        ctx.lineWidth = 2.5 * (1 - p) + 0.5;
        ctx.beginPath();
        ctx.arc(px, py, e.r * TS * (0.4 + p * 1.5), 0, Math.PI * 2);
        ctx.stroke();
        ctx.globalAlpha = 1;
      } else if (e.type === 'rain') {
        ctx.globalAlpha = 0.18 * (1 - p);
        ctx.fillStyle = '#6fa8ff';
        ctx.beginPath();
        ctx.arc(px, py, e.r * TS, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 0.85 * (1 - p * 0.5);
        ctx.strokeStyle = '#b8dcff';
        ctx.lineWidth = 0.9;
        ctx.beginPath();
        const drops = Math.min(260, Math.max(40, Math.round(e.r * e.r * 1.5)));
        for (let k = 0; k < drops; k++) {
          const a = Math.random() * Math.PI * 2;
          const d = Math.sqrt(Math.random()) * e.r * TS;
          const sx = px + Math.cos(a) * d;
          const sy = py + Math.sin(a) * d;
          ctx.moveTo(sx, sy - 5);
          ctx.lineTo(sx - 1, sy);
        }
        ctx.stroke();
        ctx.globalAlpha = 1;
      } else if (e.type === 'bolt') {
        ctx.globalAlpha = (1 - p) * 0.5;
        ctx.fillStyle = '#fffbd0';
        ctx.beginPath();
        ctx.arc(px, py, (e.r || 1.5) * TS * (0.6 + p), 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1 - p;
        ctx.strokeStyle = '#fffbd0';
        ctx.lineWidth = 2;
        ctx.beginPath();
        let cy = py - 70;
        let cx = px + (Math.random() - 0.5) * 6;
        ctx.moveTo(cx, cy);
        while (cy < py) {
          cy += 9;
          cx = px + (Math.random() - 0.5) * 9 * (1 - (cy - (py - 70)) / 70);
          ctx.lineTo(cx, Math.min(cy, py));
        }
        ctx.stroke();
        ctx.globalAlpha = 1;
      }
    }
  }

  drawSelection(ctx, world, game, z) {
    const sel = game.selected;
    if (!sel || sel.type !== 'village') return;
    const v = world.villages.get(sel.id);
    if (!v || !v.center) return;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.5 / z;
    ctx.setLineDash([4 / z, 3 / z]);
    ctx.beginPath();
    ctx.arc(v.center.x * TS, v.center.y * TS, (8 + Math.sqrt(v.houses) * 3) * TS, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  drawBrush(ctx, game, z) {
    if (!game.hover) return;
    const id = game.toolId;
    if (id === 'pan' || id === 'inspect') return;
    const r = [0, 1, 2, 4][game.brushIdx];
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 1 / z;
    ctx.beginPath();
    ctx.arc((game.hover.x + 0.5) * TS, (game.hover.y + 0.5) * TS, (r + 0.5) * TS, 0, Math.PI * 2);
    ctx.stroke();
  }

  drawLabels(ctx, world, cam) {
    if (cam.zoom < 0.7) return;
    ctx.textAlign = 'center';
    ctx.lineJoin = 'round';
    for (const v of world.villages.values()) {
      if (!v.center) continue;
      const k = world.kingdoms.get(v.kingdomId);
      const sx = (v.center.x * TS - cam.x) * cam.zoom;
      const sy = (v.center.y * TS - cam.y) * cam.zoom - 8 * cam.zoom;
      if (sx < -80 || sy < -40 || sx > cam.vw + 80 || sy > cam.vh + 40) continue;
      ctx.font = 'bold 12px system-ui, sans-serif';
      ctx.lineWidth = 3;
      ctx.strokeStyle = 'rgba(8,12,24,0.9)';
      ctx.fillStyle = k ? k.color : '#ffffff';
      ctx.strokeText(v.name, sx, sy);
      ctx.fillText(v.name, sx, sy);
      if (k && cam.zoom >= 1.3) {
        ctx.font = '10px system-ui, sans-serif';
        ctx.lineWidth = 2.5;
        ctx.fillStyle = '#e8ecf8';
        ctx.strokeText(k.name, sx, sy + 12);
        ctx.fillText(k.name, sx, sy + 12);
      }
    }
  }
}
