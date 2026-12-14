import { state } from './config.js';
import { unlockAudio, playBeep } from './audio.js';
import { startTraining, stopTraining, setOnStatsChange } from './engine.js';
import {
  initSync,
  sendCommand,
  publishState,
  renderQRCode,
  generateRoomCode,
  disconnectSync
} from './sync.js';

const params = new URLSearchParams(window.location.search);
const remoteRoomParam = params.get('room');
const isRemoteMode = Boolean(remoteRoomParam);

const els = {
  arena: document.getElementById('arena'),
  statusText: document.getElementById('status-text'),
  scaleBadge: document.getElementById('scale-badge'),
  repsBadge: document.getElementById('reps-badge'),
  startBtn: document.getElementById('btn-start'),
  unlockAudioBtn: document.getElementById('btn-unlock-audio'),
  backSettingsBtn: document.getElementById('btn-back-settings'),
  tabLocal: document.getElementById('tab-local'),
  tabTv: document.getElementById('tab-tv'),
  qrContainer: document.getElementById('qr-code'),
  roomCodeDisplay: document.getElementById('room-code-display'),
  connStatus: document.getElementById('conn-status'),
  remoteBanner: document.getElementById('remote-banner')
};

function updateBadges() {
  if (els.scaleBadge) {
    els.scaleBadge.textContent = `${state.diagonal}" / ${state.distance.toFixed(1)} м`;
  }
  if (els.repsBadge) {
    els.repsBadge.textContent = String(state.reps);
  }
  if (els.startBtn) {
    els.startBtn.textContent = state.isRunning ? 'СТОП ⏹' : 'СТАРТ 🔊';
    els.startBtn.classList.toggle('running', state.isRunning);
  }
}

function syncInputsFromState() {
  const setVal = (id, val) => {
    const el = document.getElementById(id);
    if (el) el.value = val;
  };
  const setText = (id, text) => {
    const el = document.getElementById(id);
    if (el) el.textContent = text;
  };
  const setChecked = (id, checked) => {
    const el = document.getElementById(id);
    if (el) el.checked = checked;
  };
  const syncPillGroup = (groupName, currentValue) => {
    const group = document.querySelector(`.pill-grid[data-group="${groupName}"]`);
    if (!group) return;
    group.querySelectorAll('.pill-btn').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.value === currentValue);
    });
  };

  syncPillGroup('mode', state.mode);
  syncPillGroup('startDelay', state.startDelay);
  syncPillGroup('soundMode', state.soundMode);

  setVal('target-count', state.targetCount);
  setText('target-count-val', state.targetCount);
  setChecked('show-order', state.showOrder);
  setVal('seq-duration', state.seqDuration);
  setText('seq-duration-val', `${state.seqDuration.toFixed(1)} с`);

  ['cardboard', 'popper', 'plate'].forEach(tKey => {
    const btn = document.getElementById(`btn-type-${tKey}`);
    if (btn) btn.classList.toggle('active', Boolean(state.targets[tKey]));
  });

  setVal('par-time', state.parTime);
  setText('par-time-val', `${state.parTime.toFixed(1)} с`);
  setVal('pause-time', state.pauseTime);
  setText('pause-time-val', `${state.pauseTime.toFixed(1)} с`);

  setVal('tv-diagonal', state.diagonal);
  setText('tv-diagonal-val', `${state.diagonal}"`);
  setVal('tv-distance', state.distance);
  setText('tv-distance-val', `${state.distance.toFixed(1)} м`);

  const seriesGroup = document.getElementById('series-controls');
  const seqGroup = document.getElementById('seq-controls');
  if (seriesGroup) seriesGroup.style.display = state.mode === 'series' ? 'block' : 'none';
  if (seqGroup) seqGroup.style.display = state.mode === 'sequential' ? 'block' : 'none';

  updateBadges();
}

function handleStartStopToggle() {
  unlockAudio();

  if (isRemoteMode) {
    const nextRunning = !state.isRunning;
    state.isRunning = nextRunning;
    updateBadges();
    sendCommand({ action: nextRunning ? 'start' : 'stop' });
    return;
  }

  if (state.isRunning) {
    stopTraining(els.arena, els.statusText);
  } else {
    startTraining(els.arena, els.statusText);
  }
  updateBadges();
  publishState();
}

function applySettingChange(patch) {
  Object.assign(state, patch);
  if (patch.targets) {
    state.targets = { ...state.targets, ...patch.targets };
  }
  syncInputsFromState();

  if (isRemoteMode) {
    sendCommand({ action: 'patch', patch });
  } else {
    publishState();
  }
}

function bindUIControls() {
  document.addEventListener('pointerdown', () => unlockAudio(), { once: true });

  if (els.unlockAudioBtn) {
    els.unlockAudioBtn.addEventListener('click', () => {
      unlockAudio();
      playBeep(1000, 0.12, true);
      els.unlockAudioBtn.textContent = '🔊 Звук активен';
    });
  }

  if (els.startBtn) {
    els.startBtn.addEventListener('click', handleStartStopToggle);
  }

  if (els.backSettingsBtn) {
    els.backSettingsBtn.addEventListener('click', () => switchDisplayMode('local'));
  }

  const bindRange = (id, key, parser = parseFloat) => {
    const el = document.getElementById(id);
    if (!el) return;
    el.addEventListener('input', () => {
      applySettingChange({ [key]: parser(el.value) });
    });
  };

  bindRange('target-count', 'targetCount', v => parseInt(v, 10));
  bindRange('seq-duration', 'seqDuration', parseFloat);
  bindRange('par-time', 'parTime', parseFloat);
  bindRange('pause-time', 'pauseTime', parseFloat);
  bindRange('tv-diagonal', 'diagonal', v => parseInt(v, 10));
  bindRange('tv-distance', 'distance', parseFloat);

  document.querySelectorAll('.pill-grid[data-group]').forEach(group => {
    const groupKey = group.dataset.group;
    group.querySelectorAll('.pill-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        applySettingChange({ [groupKey]: btn.dataset.value });
      });
    });
  });

  const showOrderEl = document.getElementById('show-order');
  if (showOrderEl) {
    showOrderEl.addEventListener('change', () => {
      applySettingChange({ showOrder: showOrderEl.checked });
    });
  }

  ['cardboard', 'popper', 'plate'].forEach(tKey => {
    const btn = document.getElementById(`btn-type-${tKey}`);
    if (!btn) return;
    btn.addEventListener('click', () => {
      const nextVal = !state.targets[tKey];
      const nextTargets = { ...state.targets, [tKey]: nextVal };
      if (!nextTargets.cardboard && !nextTargets.popper && !nextTargets.plate) {
        return;
      }
      applySettingChange({ targets: nextTargets });
    });
  });

  if (els.tabLocal && els.tabTv) {
    els.tabLocal.addEventListener('click', () => switchDisplayMode('local'));
    els.tabTv.addEventListener('click', () => switchDisplayMode('tv'));
  }
}

function switchDisplayMode(displayMode) {
  state.deviceRole = displayMode;
  document.body.classList.toggle('tv-mode', displayMode === 'tv');

  if (els.tabLocal) els.tabLocal.classList.toggle('active', displayMode === 'local');
  if (els.tabTv) els.tabTv.classList.toggle('active', displayMode === 'tv');

  if (displayMode === 'tv') {
    const room = generateRoomCode();
    if (els.roomCodeDisplay) els.roomCodeDisplay.textContent = room;

    const remoteUrl = `${window.location.origin}${window.location.pathname}?room=${room}`;
    renderQRCode(els.qrContainer, remoteUrl);

    initSync({
      userRole: 'tv',
      roomCode: room,
      onStatus: (text, status) => {
        if (els.connStatus) {
          els.connStatus.textContent = text;
          els.connStatus.dataset.status = status;
        }
      },
      onCommand: msg => {
        if (msg.action === 'sync_request') {
          publishState();
        } else if (msg.action === 'patch' && msg.patch) {
          Object.assign(state, msg.patch);
          if (msg.patch.targets) {
            state.targets = { ...state.targets, ...msg.patch.targets };
          }
          syncInputsFromState();
          publishState();
        } else if (msg.action === 'start') {
          startTraining(els.arena, els.statusText);
          updateBadges();
          publishState();
        } else if (msg.action === 'stop') {
          stopTraining(els.arena, els.statusText);
          updateBadges();
          publishState();
        }
      }
    });
  } else {
    disconnectSync();
  }
}

function initRemoteController() {
  state.deviceRole = 'remote';
  document.body.classList.add('remote-mode');
  if (els.remoteBanner) {
    els.remoteBanner.style.display = 'flex';
  }

  initSync({
    userRole: 'remote',
    roomCode: remoteRoomParam,
    onStatus: (text, status) => {
      if (els.remoteBanner) {
        els.remoteBanner.textContent = `📱 Пульт: ${text}`;
      }
    },
    onStateUpdate: remoteState => {
      Object.assign(state, remoteState);
      if (remoteState.targets) {
        state.targets = { ...state.targets, ...remoteState.targets };
      }
      syncInputsFromState();
    }
  });
}

setOnStatsChange(() => {
  updateBadges();
  if (!isRemoteMode) publishState();
});

bindUIControls();
syncInputsFromState();

if (isRemoteMode) {
  initRemoteController();
}
