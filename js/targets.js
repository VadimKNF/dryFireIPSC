export function createTargetSVG(type, widthPx, heightPx, orderNumber = null) {
  const uid = Math.random().toString(36).slice(2, 7);
  let innerSvg = '';

  if (type === 'cardboard') {
    innerSvg = `
      <svg viewBox="-5 -5 460 580" width="${widthPx}" height="${heightPx}" style="overflow: visible; filter: drop-shadow(0 6px 10px rgba(0,0,0,0.5));">
        <!-- Внешний контур с 5мм незачётной кромкой (460x580 мм) -->
        <polygon points="147.6,-5 302.4,-5 455,188.2 455,381.8 302.4,575 147.6,575 -5,381.8 -5,188.2"
          fill="#c69658" stroke="#8d6332" stroke-width="2" />
        <!-- Зачётная граница зоны D (450x570 мм) -->
        <polygon points="150,0 300,0 450,190 450,380 300,570 150,570 0,380 0,190"
          fill="none" stroke="#7a5226" stroke-width="1.5" opacity="0.85" />
        <!-- Зачётная зона C -->
        <polygon points="150,25 300,25 375,190 375,350 300,450 150,450 75,350 75,190"
          fill="none" stroke="#5c3b18" stroke-width="1.8" stroke-dasharray="6 4" />
        <!-- Зачётная зона A -->
        <polygon points="175,25 275,25 300,190 300,275 250,335 200,335 150,275 150,190"
          fill="none" stroke="#5c3b18" stroke-width="1.8" stroke-dasharray="6 4" />
        <!-- Буквы зон -->
        <g fill="#5c3b18" font-family="sans-serif" font-size="22" font-weight="bold" text-anchor="middle" opacity="0.7">
          <text x="225" y="196">A</text>
          <text x="112" y="196">C</text>
          <text x="338" y="196">C</text>
          <text x="38" y="196">D</text>
          <text x="412" y="196">D</text>
        </g>
      </svg>
    `;
  } else if (type === 'popper') {
    innerSvg = `
      <svg viewBox="0 0 200 560" width="${widthPx}" height="${heightPx}" style="overflow: visible; filter: drop-shadow(0 6px 10px rgba(0,0,0,0.5));">
        <defs>
          <linearGradient id="popperGrad_${uid}" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stop-color="#cbd5e1" />
            <stop offset="40%" stop-color="#f8fafc" />
            <stop offset="100%" stop-color="#94a3b8" />
          </linearGradient>
        </defs>
        <!-- Исправленный симметричный IPSC Mini Popper (голова Ø200 мм + корпус) -->
        <path d="M 40,180 A 100,100 0 1,1 160,180 L 145,250 L 155,542 L 45,542 L 55,250 Z"
          fill="url(#popperGrad_${uid})" stroke="#475569" stroke-width="4" stroke-linejoin="round" />
        <!-- Пунктир зоны головы Ø200 мм -->
        <circle cx="100" cy="100" r="88" fill="none" stroke="#64748b" stroke-width="2" stroke-dasharray="7 5" opacity="0.45" />
        <!-- Основание -->
        <rect x="20" y="542" width="160" height="18" rx="4" fill="#64748b" />
      </svg>
    `;
  } else {
    // Тарелка Ø200 мм (диаметр равен голове поппера)
    innerSvg = `
      <svg viewBox="0 0 200 200" width="${widthPx}" height="${heightPx}" style="overflow: visible; filter: drop-shadow(0 6px 10px rgba(0,0,0,0.5));">
        <defs>
          <radialGradient id="plateGrad_${uid}" cx="35%" cy="35%" r="65%">
            <stop offset="0%" stop-color="#f8fafc" />
            <stop offset="65%" stop-color="#cbd5e1" />
            <stop offset="100%" stop-color="#94a3b8" />
          </radialGradient>
        </defs>
        <circle cx="100" cy="100" r="97" fill="url(#plateGrad_${uid})" stroke="#475569" stroke-width="5" />
        <circle cx="100" cy="100" r="84" fill="none" stroke="#64748b" stroke-width="2" stroke-dasharray="6 4" opacity="0.4" />
      </svg>
    `;
  }

  const orderBadge = orderNumber !== null ? `
    <div style="
      position: absolute;
      top: 50%;
      left: 50%;
      transform: translate(-50%, -50%);
      width: 34px;
      height: 34px;
      border-radius: 50%;
      background: rgba(15, 23, 42, 0.88);
      border: 2px solid #38bdf8;
      color: #ffffff;
      font-weight: 800;
      font-size: 16px;
      display: flex;
      align-items: center;
      justify-content: center;
      box-shadow: 0 2px 6px rgba(0,0,0,0.6);
    ">${orderNumber}</div>
  ` : '';

  return `<div style="position: relative; width: ${widthPx}px; height: ${heightPx}px;">${innerSvg}${orderBadge}</div>`;
}

export const createTargetElement = createTargetSVG;
