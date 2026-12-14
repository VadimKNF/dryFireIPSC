export const TARGET_SPECS = {
  cardboard: {
    id: 'cardboard',
    name: 'Картон IPSC',
    widthMm: 460,
    heightMm: 580
  },
  popper: {
    id: 'popper',
    name: 'Поппер',
    widthMm: 200,
    heightMm: 560
  },
  plate: {
    id: 'plate',
    name: 'Тарелка',
    widthMm: 200,
    heightMm: 200
  }
};

export const MQTT_BROKERS = [
  'wss://broker.emqx.io:8084/mqtt',
  'wss://hivemq.com'
];

export const DEFAULT_STATE = {
  deviceRole: 'local',      // 'local' | 'tv' | 'remote'
  mode: 'series',           // 'series' | 'sequential'
  targetCount: 3,           // 1..8
  showOrder: true,          // показывать порядок поражения (1, 2, 3...)
  seqDuration: 1.5,         // время показа в последовательном режиме (сек)
  targets: {
    cardboard: true,
    popper: true,
    plate: true
  },
  parTime: 3.0,             // пар-тайм (сек)
  pauseTime: 2.5,           // пауза между сериями (сек)
  startDelay: 'random',     // 'random' | 'fixed' | 'instant'
  soundMode: 'both',        // 'both' | 'tv' | 'remote' | 'none'
  diagonal: 55,             // диагональ ТВ (дюймы)
  distance: 5.0,            // дистанция до ТВ (м)
  isRunning: false,
  reps: 0
};

export const state = {
  ...DEFAULT_STATE,
  targets: { ...DEFAULT_STATE.targets }
};
