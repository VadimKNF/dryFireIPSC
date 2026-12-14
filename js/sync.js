import { state } from './config.js';

const BROKERS = [
  'wss://broker.emqx.io:8084/mqtt',
  'wss://broker.hivemq.com:8884/mqtt'
];

let client = null;
let currentRoom = '';
let role = 'local'; // 'local' | 'tv' | 'remote'
let onRemoteCommand = null;
let onConnectionStatus = null;

export function generateRoomCode() {
  return Math.floor(1000 + Math.random() * 9000).toString();
}

export function getRoomCode() {
  return currentRoom;
}

export function initSync({ userRole, roomCode, onCommand, onStatus }) {
  role = userRole;
  currentRoom = roomCode || generateRoomCode();
  onRemoteCommand = onCommand;
  onConnectionStatus = onStatus;

  connectBroker(0);
}

function connectBroker(brokerIndex) {
  if (client) {
    try {
      client.end(true);
    } catch (_) {}
    client = null;
  }

  if (typeof window.mqtt === 'undefined') {
    if (onConnectionStatus) onConnectionStatus('Библиотека MQTT не загружена', 'error');
    return;
  }

  const url = BROKERS[brokerIndex % BROKERS.length];
  const clientId = `ipsc_${role}_${currentRoom}_${Math.random().toString(16).slice(2, 7)}`;

  if (onConnectionStatus) {
    onConnectionStatus(`Подключение (${brokerIndex === 0 ? 'EMQX' : 'HiveMQ'})...`, 'pending');
  }

  client = window.mqtt.connect(url, {
    clientId,
    clean: true,
    connectTimeout: 5000,
    reconnectPeriod: 3000
  });

  const topicCmd = `ipsc-dryfire/room/${currentRoom}/cmd`;
  const topicState = `ipsc-dryfire/room/${currentRoom}/state`;

  let connected = false;

  const fallbackTimer = setTimeout(() => {
    if (!connected && brokerIndex + 1 < BROKERS.length) {
      connectBroker(brokerIndex + 1);
    }
  }, 5500);

  client.on('connect', () => {
    connected = true;
    clearTimeout(fallbackTimer);

    if (role === 'tv') {
      client.subscribe(topicCmd);
      if (onConnectionStatus) onConnectionStatus(`Комната ${currentRoom} активна`, 'connected');
      publishState();
    } else if (role === 'remote') {
      client.subscribe(topicState);
      if (onConnectionStatus) onConnectionStatus(`Пульт подключен к ТВ #${currentRoom}`, 'connected');
      sendCommand({ action: 'sync_request' });
    }
  });

  client.on('message', (topic, payload) => {
    try {
      const data = JSON.parse(payload.toString());
      if (onRemoteCommand) onRemoteCommand(data);
    } catch (e) {
      console.warn('Ошибка разбора MQTT сообщения:', e);
    }
  });

  client.on('error', () => {
    if (!connected && brokerIndex + 1 < BROKERS.length) {
      clearTimeout(fallbackTimer);
      connectBroker(brokerIndex + 1);
    } else if (onConnectionStatus) {
      onConnectionStatus('Ошибка сети MQTT', 'error');
    }
  });
}

export function sendCommand(cmdObj) {
  if (!client || !client.connected || !currentRoom) return;
  const topicCmd = `ipsc-dryfire/room/${currentRoom}/cmd`;
  client.publish(topicCmd, JSON.stringify(cmdObj));
}

export function publishState() {
  if (!client || !client.connected || !currentRoom || role !== 'tv') return;
  const topicState = `ipsc-dryfire/room/${currentRoom}/state`;
  client.publish(topicState, JSON.stringify({
    action: 'state_update',
    state: {
      mode: state.mode,
      targetCount: state.targetCount,
      showOrder: state.showOrder,
      seqDuration: state.seqDuration,
      targets: state.targets,
      parTime: state.parTime,
      pauseTime: state.pauseTime,
      startDelay: state.startDelay,
      soundMode: state.soundMode,
      diagonal: state.diagonal,
      distance: state.distance,
      isRunning: state.isRunning,
      reps: state.reps
    }
  }));
}

export function renderQRCode(containerEl, url) {
  if (!containerEl) return;
  containerEl.innerHTML = '';

  if (typeof window.QRCode !== 'undefined') {
    new window.QRCode(containerEl, {
      text: url,
      width: 148,
      height: 148,
      colorDark: '#0f172a',
      colorLight: '#ffffff',
      correctLevel: window.QRCode.CorrectLevel.M
    });
  } else {
    containerEl.textContent = url;
  }
}

export function disconnectSync() {
  if (client) {
    try {
      client.end(true);
    } catch (_) {}
    client = null;
  }
}
