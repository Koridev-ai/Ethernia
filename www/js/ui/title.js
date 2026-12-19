import { WORLD_SIZES } from '../config.js';
import { SLOTS, slotInfo } from '../core/storage.js';

const $ = (id) => document.getElementById(id);

const SIZE_LABELS = { pequeno: 'Pequeño', mediano: 'Mediano', grande: 'Grande' };

const randomSeedValue = () => Math.floor(Math.random() * 999999999) + 1;

const slotLabel = (slot) => (slot === 'auto' ? 'Autoguardado' : 'Ranura ' + slot);

function describe(info) {
  const date = new Date(info.date).toLocaleString('es', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  return `Año ${info.year} · ${info.pop} humanos · ${date}`;
}

function newestSlot() {
  let best = null;
  for (const slot of SLOTS) {
    const info = slotInfo(slot);
    if (info && (!best || info.date > best.info.date)) best = { slot, info };
  }
  return best;
}

export function initTitle(game, actions) {
  const root = $('title');
  const views = root.querySelectorAll('.view');
  const note = $('t-note');
  const cont = $('t-continue');
  const seed = $('t-seed');
  const sizes = $('t-sizes');
  const slots = $('t-slots');
  let sizeKey = 'mediano';
  let noteTimer = 0;

  const setView = (name) => {
    for (const v of views) v.classList.toggle('on', v.dataset.view === name);
    if (name === 'load') renderSlots();
    note.textContent = '';
  };

  const say = (text) => {
    note.textContent = text;
    clearTimeout(noteTimer);
    noteTimer = setTimeout(() => {
      note.textContent = '';
    }, 3500);
  };

  const close = () => {
    root.classList.remove('open');
    document.body.classList.remove('in-title');
  };

  const loadAndClose = (slot) => {
    if (actions.load(slot)) {
      close();
    } else {
      say('No se pudo cargar esa partida.');
    }
  };

  const renderSizes = () => {
    sizes.innerHTML = '';
    for (const key of Object.keys(WORLD_SIZES)) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'size' + (key === sizeKey ? ' on' : '');
      b.innerHTML = `<b>${SIZE_LABELS[key] || key}</b><small>${WORLD_SIZES[key]}×${WORLD_SIZES[key]}</small>`;
      b.onclick = () => {
        sizeKey = key;
        renderSizes();
      };
      sizes.appendChild(b);
    }
  };

  const renderSlots = () => {
    slots.innerHTML = '';
    for (const slot of SLOTS) {
      const info = slotInfo(slot);
      const row = document.createElement('div');
      row.className = 'slot';
      row.innerHTML = `<div class="slot-info"><b>${slotLabel(slot)}</b><small>${info ? describe(info) : 'Vacía'}</small></div>`;
      const load = document.createElement('button');
      load.textContent = 'Cargar';
      load.disabled = !info;
      load.onclick = () => loadAndClose(slot);
      row.appendChild(load);
      slots.appendChild(row);
    }
  };

  const refreshContinue = () => {
    const best = newestSlot();
    cont.hidden = !best;
    cont.classList.toggle('primary', !!best);
    $('t-new').classList.toggle('primary', !best);
    if (best) {
      cont.innerHTML = `<b>▶ Continuar</b><small>${slotLabel(best.slot)} · ${describe(best.info)}</small>`;
      cont.onclick = () => loadAndClose(best.slot);
    }
    $('t-load').disabled = !best;
  };

  $('t-new').onclick = () => {
    seed.value = randomSeedValue();
    renderSizes();
    setView('new');
  };
  $('t-load').onclick = () => setView('load');
  $('t-help').onclick = () => setView('help');
  $('t-seed-random').onclick = () => {
    seed.value = randomSeedValue();
  };
  $('t-create').onclick = () => {
    actions.create(sizeKey, parseInt(seed.value, 10) || randomSeedValue());
    close();
  };
  for (const b of root.querySelectorAll('[data-back]')) b.onclick = () => setView('main');

  return {
    open() {
      refreshContinue();
      setView('main');
      document.body.classList.add('in-title');
      root.classList.add('open');
    },
    close
  };
}
