import { SPEEDS, BRUSHES, WORLD_SIZES } from '../config.js';
import { CATEGORIES, POWERS } from './powers.js';
import { SLOTS, slotInfo } from '../core/storage.js';

const TASKS = {
  idle: 'Descansando',
  wander: 'Paseando',
  food: 'Buscando comida',
  wood: 'Talando árboles',
  build: 'Construyendo',
  fight: 'Luchando',
  flee: 'Huyendo'
};

const $ = (id) => document.getElementById(id);

export function initHud(game, actions) {
  let category = 'humans';
  let lastLog = 0;

  const el = {
    year: $('st-year'),
    pop: $('st-pop'),
    vil: $('st-vil'),
    king: $('st-king'),
    pause: $('btn-pause'),
    speed: $('btn-speed'),
    cats: $('cats'),
    powers: $('powers'),
    brush: $('btn-brush'),
    inspector: $('inspector'),
    ticker: $('ticker'),
    menu: $('menu'),
    slots: $('m-slots'),
    size: $('m-size'),
    seed: $('m-seed')
  };

  const renderCats = () => {
    el.cats.innerHTML = '';
    for (const c of CATEGORIES) {
      const b = document.createElement('button');
      b.className = 'cat' + (c.id === category ? ' on' : '');
      b.textContent = c.icon;
      b.title = c.name;
      b.onclick = () => {
        category = c.id;
        renderCats();
        renderPowers();
      };
      el.cats.appendChild(b);
    }
  };

  const renderPowers = () => {
    el.powers.innerHTML = '';
    for (const p of POWERS.filter((x) => x.cat === category)) {
      const b = document.createElement('button');
      b.className = 'power' + (p.id === game.toolId ? ' on' : '');
      b.innerHTML = `<span class="ico">${p.icon}</span><span class="lbl">${p.name}</span>`;
      b.onclick = () => {
        game.toolId = p.id;
        if (p.id !== 'inspect') game.selected = null;
        renderPowers();
      };
      el.powers.appendChild(b);
    }
  };

  const renderBrush = () => {
    el.brush.textContent = '●'.repeat(1) + ' ' + (BRUSHES[game.brushIdx] * 2 + 1);
  };

  const renderSpeed = () => {
    el.speed.textContent = '×' + SPEEDS[game.speedIdx];
    el.pause.textContent = game.paused ? '▶' : '⏸';
  };

  const renderSlots = () => {
    el.slots.innerHTML = '';
    for (const slot of SLOTS) {
      const info = slotInfo(slot);
      const row = document.createElement('div');
      row.className = 'slot';
      const label = slot === 'auto' ? 'Autoguardado' : 'Ranura ' + slot;
      const detail = info ? `Año ${info.year} · ${info.pop} humanos` : 'Vacía';
      row.innerHTML = `<div class="slot-info"><b>${label}</b><small>${detail}</small></div>`;
      if (slot !== 'auto') {
        const save = document.createElement('button');
        save.textContent = 'Guardar';
        save.onclick = () => {
          actions.save(slot);
          renderSlots();
        };
        row.appendChild(save);
      }
      const load = document.createElement('button');
      load.textContent = 'Cargar';
      load.disabled = !info;
      load.onclick = () => {
        if (actions.load(slot)) closeMenu();
      };
      row.appendChild(load);
      el.slots.appendChild(row);
    }
  };

  const openMenu = () => {
    game.menuOpen = true;
    renderSlots();
    el.menu.classList.add('open');
  };

  const closeMenu = () => {
    game.menuOpen = false;
    el.menu.classList.remove('open');
  };

  el.pause.onclick = () => {
    game.paused = !game.paused;
    renderSpeed();
  };
  el.speed.onclick = () => {
    game.speedIdx = (game.speedIdx + 1) % SPEEDS.length;
    renderSpeed();
  };
  el.brush.onclick = () => {
    game.brushIdx = (game.brushIdx + 1) % BRUSHES.length;
    renderBrush();
  };
  $('btn-menu').onclick = openMenu;
  $('m-close').onclick = closeMenu;
  $('m-title').onclick = () => {
    closeMenu();
    actions.toTitle();
  };
  $('m-seed-random').onclick = () => {
    el.seed.value = Math.floor(Math.random() * 999999999) + 1;
  };
  $('m-new').onclick = () => {
    const seed = parseInt(el.seed.value, 10) || Math.floor(Math.random() * 999999999) + 1;
    actions.newWorld(el.size.value, seed);
    closeMenu();
  };

  for (const key of Object.keys(WORLD_SIZES)) {
    const o = document.createElement('option');
    o.value = key;
    o.textContent = `${key.charAt(0).toUpperCase() + key.slice(1)} (${WORLD_SIZES[key]}×${WORLD_SIZES[key]})`;
    if (key === 'mediano') o.selected = true;
    el.size.appendChild(o);
  }
  el.seed.value = Math.floor(Math.random() * 999999999) + 1;

  const inspectorHtml = () => {
    const world = game.world;
    const sel = game.selected;
    if (!sel) return '';
    if (sel.type === 'human') {
      const h = world.humanById(sel.id);
      if (!h || h.dead) return '';
      const v = world.villages.get(h.villageId);
      const k = v ? world.kingdoms.get(v.kingdomId) : null;
      const mate = h.partnerId ? world.humanById(h.partnerId) : null;
      return `<b>${h.name}</b> ${h.female ? '♀' : '♂'} · ${Math.floor(h.age)} años
        <div class="row"><span>Vida</span><i style="--p:${Math.max(0, h.hp)}%;--c:#e0584f"></i></div>
        <div class="row"><span>Hambre</span><i style="--p:${Math.min(100, h.hunger)}%;--c:#e0a83a"></i></div>
        <small>${TASKS[h.task] || h.task}${h.wood ? ' · 🪵 ' + h.wood : ''}${h.kills ? ' · ⚔️ ' + h.kills : ''}</small>
        <small>${v ? v.name : 'Nómada'}${k ? ' · ' + k.name : ''}</small>
        ${mate && !mate.dead ? `<small>💞 ${mate.name}</small>` : ''}`;
    }
    const v = world.villages.get(sel.id);
    if (!v) return '';
    const k = world.kingdoms.get(v.kingdomId);
    const enemy = k && k.war ? world.kingdoms.get(k.war) : null;
    return `<b>${v.name}</b>
      <small>${k ? k.name : ''}</small>
      <small>👥 ${v.pop} · 🏠 ${v.houses} · 🌾 ${v.farms || 0}</small>
      ${v.granary >= 0 ? `<small>🍞 Almacén: ${Math.floor(v.food)}</small>` : ''}
      ${enemy ? `<small>⚔️ En guerra con ${enemy.name}</small>` : ''}`;
  };

  const pushLogs = () => {
    for (const log of game.world.logs) {
      if (log.id <= lastLog) continue;
      lastLog = log.id;
      const d = document.createElement('div');
      d.textContent = log.text;
      el.ticker.appendChild(d);
      setTimeout(() => d.remove(), 7000);
      while (el.ticker.children.length > 4) el.ticker.firstChild.remove();
    }
  };

  renderCats();
  renderPowers();
  renderBrush();
  renderSpeed();

  return {
    syncControls: renderSpeed,
    resetLogs() {
      lastLog = game.world ? game.world.logSeq : 0;
      el.ticker.innerHTML = '';
    },
    update() {
      const world = game.world;
      if (!world) return;
      el.year.textContent = world.year();
      el.pop.textContent = world.humans.length;
      el.vil.textContent = world.villages.size;
      el.king.textContent = world.kingdoms.size;
      const html = inspectorHtml();
      el.inspector.innerHTML = html;
      el.inspector.classList.toggle('open', !!html);
      pushLogs();
    }
  };
}
