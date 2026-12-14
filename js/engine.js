import { TARGET_SPECS, state } from './config.js';
import { createTargetSVG } from './targets.js';
import { playBeep } from './audio.js';

let activeTimers = [];
let onStatsChangeCallback = null;

export function setOnStatsChange(cb) {
  onStatsChangeCallback = cb;
}

function clearTimers() {
  activeTimers.forEach(id => {
    clearTimeout(id);
    clearInterval(id);
  });
  activeTimers = [];
}

export function calculatePxPerMm(containerWidth, containerHeight) {
  const diagMm = state.diagonal * 25.4;
  // Соотношение сторон 16:9 -> ширина экрана ≈ 0.87156 * диагональ
  const screenWidthMm = diagMm * 0.871557;
  const distMm = Math.max(0.5, state.distance) * 1000;

  // Базовая дистанция просмотра ТВ (эталон 1:1 для выбранной диагонали ~ 1.5 м)
  const refViewDistMm = 1500;
  const scaleFactor = refViewDistMm / distMm;

  const pxPerMm = (containerWidth / screenWidthMm) * scaleFactor;
  return Math.max(0.05, pxPerMm);
}

function getAvailableTypes() {
  const types = [];
  if (state.targets.cardboard) types.push('cardboard');
  if (state.targets.popper) types.push('popper');
  if (state.targets.plate) types.push('plate');
  return types.length > 0 ? types : ['cardboard'];
}

function generateNonOverlappingPositions(items, areaW, areaH) {
  const placed = [];
  const padX = 24;
  const padY = 24;
  const gap = 18;

  for (const item of items) {
    const maxW = Math.max(20, areaW - item.w - padX * 2);
    const maxH = Math.max(20, areaH - item.h - padY * 2);
    let bestPos = null;

    for (let attempt = 0; attempt < 160; attempt++) {
      const x = padX + Math.random() * maxW;
      const y = padY + Math.random() * maxH;

      const overlaps = placed.some(p => {
        return !(
          x + item.w + gap < p.x ||
          x > p.x + p.w + gap ||
          y + item.h + gap < p.y ||
          y > p.y + p.h + gap
        );
      });

      if (!overlaps) {
        bestPos = { x, y };
        break;
      }
    }

    if (!bestPos) {
      // Fallback-сетка, если экран заполнен плотно
      const idx = placed.length;
      const cols = Math.min(4, items.length);
      const col = idx % cols;
      const row = Math.floor(idx / cols);
      const cellW = (areaW - padX * 2) / cols;
      const cellH = (areaH - padY * 2) / Math.ceil(items.length / cols);
      bestPos = {
        x: padX + col * cellW + Math.max(0, (cellW - item.w) / 2),
        y: padY + row * cellH + Math.max(0, (cellH - item.h) / 2)
      };
    }

    placed.push({ ...item, x: bestPos.x, y: bestPos.y });
  }

  return placed;
}

export function renderTargets(arenaEl, items) {
  if (!arenaEl) return;
  arenaEl.innerHTML = '';

  items.forEach((item, index) => {
    const el = document.createElement('div');
    el.className = 'target-item';
    el.style.left = `${Math.round(item.x)}px`;
    el.style.top = `${Math.round(item.y)}px`;
    el.style.width = `${Math.round(item.w)}px`;
    el.style.height = `${Math.round(item.h)}px`;

    const orderNum = state.showOrder && state.mode === 'series' ? index + 1 : null;
    el.innerHTML = createTargetSVG(item.type, item.w, item.h, orderNum);
    arenaEl.appendChild(el);
  });
}

function getStartDelayMs() {
  if (state.startDelay === 'instant') return 150;
  if (state.startDelay === 'fixed') return 2000;
  return 1500 + Math.random() * 2000;
}

export function startTraining(arenaEl, statusEl) {
  stopTraining(arenaEl);
  state.isRunning = true;
  state.reps = 0;
  if (onStatsChangeCallback) onStatsChangeCallback();

  const delayMs = getStartDelayMs();
  if (statusEl) {
    statusEl.textContent = delayMs > 300 ? 'Внимание... Ожидайте сигнал' : 'Старт!';
  }

  const startTimer = setTimeout(() => {
    if (!state.isRunning) return;
    playBeep(1200, 0.25);

    if (state.mode === 'sequential') {
      runSequentialLoop(arenaEl, statusEl);
    } else {
      runSeriesRound(arenaEl, statusEl);
    }
  }, delayMs);

  activeTimers.push(startTimer);
}

function runSequentialLoop(arenaEl, statusEl) {
  if (!state.isRunning || !arenaEl) return;

  const available = getAvailableTypes();
  const targetType = available[0];
  const spec = TARGET_SPECS[targetType];

  const rect = arenaEl.getBoundingClientRect();
  const pxPerMm = calculatePxPerMm(rect.width, rect.height);
  const w = spec.widthMm * pxPerMm;
  const h = spec.heightMm * pxPerMm;

  const positioned = generateNonOverlappingPositions([{ type: targetType, w, h }], rect.width, rect.height);
  renderTargets(arenaEl, positioned);

  state.reps += 1;
  if (onStatsChangeCallback) onStatsChangeCallback();
  if (statusEl) statusEl.textContent = `Цель #${state.reps}`;

  const stepMs = Math.max(0.3, state.seqDuration) * 1000;
  const nextTimer = setTimeout(() => {
    if (!state.isRunning) return;
    runSequentialLoop(arenaEl, statusEl);
  }, stepMs);

  activeTimers.push(nextTimer);
}

function runSeriesRound(arenaEl, statusEl) {
  if (!state.isRunning || !arenaEl) return;

  const available = getAvailableTypes();
  const count = Math.min(8, Math.max(1, state.targetCount));
  const rect = arenaEl.getBoundingClientRect();
  const pxPerMm = calculatePxPerMm(rect.width, rect.height);

  const rawItems = [];
  for (let i = 0; i < count; i++) {
    const type = available[Math.floor(Math.random() * available.length)];
    const spec = TARGET_SPECS[type];
    rawItems.push({
      type,
      w: spec.widthMm * pxPerMm,
      h: spec.heightMm * pxPerMm
    });
  }

  // Сортируем слева направо для естественного порядка 1..N
  const positioned = generateNonOverlappingPositions(rawItems, rect.width, rect.height)
    .sort((a, b) => a.x - b.x);

  renderTargets(arenaEl, positioned);
  state.reps += 1;
  if (onStatsChangeCallback) onStatsChangeCallback();
  if (statusEl) statusEl.textContent = `Серия #${state.reps} — Огонь!`;

  const parMs = Math.max(0.5, state.parTime) * 1000;
  const pauseMs = Math.max(0.5, state.pauseTime) * 1000;

  const parTimer = setTimeout(() => {
    if (!state.isRunning) return;
    playBeep(880, 0.35);
    if (arenaEl) arenaEl.innerHTML = '';
    if (statusEl) statusEl.textContent = `Пар-тайм! Пауза ${state.pauseTime.toFixed(1)} с...`;

    const restTimer = setTimeout(() => {
      if (!state.isRunning) return;
      playBeep(1200, 0.25);
      runSeriesRound(arenaEl, statusEl);
    }, pauseMs);

    activeTimers.push(restTimer);
  }, parMs);

  activeTimers.push(parTimer);
}

export function stopTraining(arenaEl, statusEl) {
  state.isRunning = false;
  clearTimers();
  if (arenaEl) arenaEl.innerHTML = '';
  if (statusEl) statusEl.textContent = 'Готов к работе';
}
