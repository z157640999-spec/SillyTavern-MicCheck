// 兼容旧接口的离线示意图，不是俱乐部原始队徽。
export const REAL_WORLD_TEAM_SVGS = Object.freeze({
  // ==================== LPL 中国大陆赛区 (29) ====================
  RNG: `
    <rect x="3" y="3" width="58" height="58" rx="12" fill="#0d0b07" stroke="#c89b3c" stroke-width="2.2"/>
    <path d="M9 17 H23 L26 22 L21 29 L26 47 H19 L15 32 H14 V47 H9 Z M14 22 V27 H19 L20.5 24.5 L19 22 Z" fill="#dfb75c"/>
    <path d="M27 47 V17 H32.5 L38.5 34 V17 H43.5 V47 H38 L32 30 V47 Z" fill="#f3d58d"/>
    <path d="M46 21 L50 17 H57 V23 H51 V41 H54 V34 H51.5 V29 H58.5 V43 L54.5 47 H46 Z" fill="#c89b3c"/>
    <path d="M9 13 H55" stroke="#f7e39c" stroke-width="1.2" stroke-opacity="0.55"/>
    <path d="M9 51 H55" stroke="#c89b3c" stroke-width="1.2" stroke-opacity="0.55"/>`,

  EDG: `
    <circle cx="32" cy="32" r="29" fill="#0b0d12" stroke="#f8fafc" stroke-width="2.8"/>
    <circle cx="32" cy="32" r="24.5" fill="none" stroke="#94a3b8" stroke-width="1.1"/>
    <path d="M32 7 L34.5 13 L32 11.5 L29.5 13 Z" fill="#ef4444"/>
    <path d="M12 23 H24 V27 H16.5 V30 H23 V34 H16.5 V37 H24 V41 H12 Z" fill="#f8fafc"/>
    <path d="M26 23 H34.5 C38.5 23 40.5 25.8 40.5 32 C40.5 38.2 38.5 41 34.5 41 H26 Z M30.5 27 V37 H34 C35.8 37 36.5 35.4 36.5 32 C36.5 28.6 35.8 27 34 27 Z" fill="#f8fafc"/>
    <path d="M42.5 27 C42.5 24.2 44.5 23 48 23 H53 V27 H47.5 C46.8 27 46.5 27.6 46.5 32 C46.5 36.4 46.8 37 47.8 37 H50 V33.5 H47.8 V30 H54 V41 H47.5 C44.2 41 42.5 39.2 42.5 35.5 Z" fill="#f8fafc"/>
    <path d="M18 48 H46" stroke="#ef4444" stroke-width="1.8" stroke-linecap="round"/>`,

  IG: `
    <circle cx="32" cy="32" r="29" fill="#0d0f14"/>
    <path d="M32 6 C46.8 6 58 17.5 58 32 C58 45.8 47.2 57.2 33 57.8 C19.5 58.3 7.5 47.6 6.5 33.5 C5.8 22 13.5 11.2 24.5 7.6" fill="none" stroke="#f8fafc" stroke-width="4.2" stroke-linecap="round"/>
    <circle cx="22.5" cy="19.5" r="3" fill="#ffffff"/>
    <path d="M23.5 25.5 C20.5 31 19 37.5 20.5 43.5 C21.2 45.8 23.5 45.5 25.5 42" fill="none" stroke="#ffffff" stroke-width="4" stroke-linecap="round"/>
    <path d="M43.5 22 C37 19.5 29.5 24 28.5 32.5 C27.5 40.5 33 45.5 39.5 44.5 C44.5 43.8 47.5 39.5 47.5 34.5 H38.5" fill="none" stroke="#ffffff" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>`,

  FPX: `
    <rect x="3" y="3" width="58" height="58" rx="12" fill="#1f0709" stroke="#f59e0b" stroke-width="2"/>
    <path d="M8 18 C17 19 24 25 32 36 C40 25 47 19 56 18 C51 28 45 36 32 52 C19 36 13 28 8 18 Z" fill="#dc2626"/>
    <path d="M13 24 C20 26 26 31 32 40 C38 31 44 26 51 24 C46 33 40 41 32 50 C24 41 18 33 13 24 Z" fill="#f59e0b"/>
    <path d="M32 11 L36 21 L32 31 L28 21 Z" fill="#fde047"/>
    <path d="M18 15 L27 24 L23 27 Z M46 15 L37 24 L41 27 Z" fill="#fb923c"/>`,

  WE: `
    <path d="M7 12 L32 6 L57 12 L53 44 L32 58 L11 44 Z" fill="#991b1b" stroke="#f8fafc" stroke-width="2.2"/>
    <path d="M11 15 L32 10 L53 15 L50 41 L32 53 L14 41 Z" fill="#dc2626"/>
    <path d="M13 22 L17.5 22 L20 35 L23 24 H26.5 L29.5 35 L32 22 H36.5 L32 42 H27.5 L24.8 31.5 L22 42 H17.5 Z" fill="#ffffff"/>
    <path d="M38 22 H51 V26.2 H42.5 V29.8 H49.5 V33.8 H42.5 V37.8 H51 V42 H38 Z" fill="#ffffff"/>
    <polygon points="32,12 33.6,16 38,16 34.5,18.5 35.8,22.5 32,20 28.2,22.5 29.5,18.5 26,16 30.4,16" fill="#fde047" transform="translate(0 -1) scale(0.75) translate(10.6 2)"/>`,

  TES: `
    <rect x="3" y="3" width="58" height="58" rx="12" fill="#18080a" stroke="#ef4444" stroke-width="2"/>
    <path d="M32 7 L47 15 L50 31 L42 52 L32 57 L22 52 L14 31 L17 15 Z" fill="#dc2626" stroke="#f8fafc" stroke-width="1.8"/>
    <path d="M30 8 V25 H19 L23 31 H29.5 V51 L32 54 L34.5 51 V31 H41 L45 25 H34 V8 Z" fill="#0f172a"/>
    <path d="M20 22 L29 25 L22 28 Z M44 22 L35 25 L42 28 Z" fill="#f8fafc"/>`,

  TOP: `
    <path d="M8 10 H56 L51 45 L32 58 L13 45 Z" fill="#18181b" stroke="#ef4444" stroke-width="2.4"/>
    <path d="M14 16 H50 L46 41 L32 51 L18 41 Z" fill="#27272a"/>
    <path d="M16 20 H48 L45 26 H35.5 V44 H28.5 V26 H19 Z" fill="#ef4444"/>
    <circle cx="32" cy="14" r="2" fill="#f8fafc"/>`,

  JDG: `
    <rect x="3" y="3" width="58" height="58" rx="12" fill="#1a060b" stroke="#e11d48" stroke-width="2"/>
    <path d="M15 12 L24 22 L32 18 L40 22 L49 12 L51 30 L44 46 L32 54 L20 46 L13 30 Z" fill="#be123c" stroke="#fda4af" stroke-width="1.5"/>
    <polygon points="21,29 28,32 23,35" fill="#ffffff"/>
    <polygon points="43,29 36,32 41,35" fill="#ffffff"/>
    <path d="M27 42 L32 46 L37 42 L32 39 Z" fill="#0f172a"/>
    <path d="M24 22 L32 27 L40 22" fill="none" stroke="#fecdd3" stroke-width="1.8"/>`,

  BLG: `
    <rect x="3" y="3" width="58" height="58" rx="12" fill="#062238" stroke="#38bdf8" stroke-width="2"/>
    <line x1="21" y1="10" x2="27" y2="18" stroke="#38bdf8" stroke-width="3" stroke-linecap="round"/>
    <line x1="43" y1="10" x2="37" y2="18" stroke="#38bdf8" stroke-width="3" stroke-linecap="round"/>
    <rect x="11" y="18" width="42" height="31" rx="7" fill="#0284c7" stroke="#e0f2fe" stroke-width="2"/>
    <rect x="15" y="22" width="34" height="23" rx="4" fill="#082f49"/>
    <path d="M20 31 L26 28 L24 35" fill="none" stroke="#38bdf8" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M44 31 L38 28 L40 35" fill="none" stroke="#38bdf8" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M28 39 L32 41.5 L36 39" fill="none" stroke="#f0f9ff" stroke-width="2" stroke-linecap="round"/>`,

  SN: `
    <circle cx="32" cy="32" r="29" fill="#241704" stroke="#facc15" stroke-width="2.2"/>
    <path d="M32 9 L38 15 L47 13 L46 22 L53 29 L47 38 L48 47 L39 49 L32 55 L25 49 L16 47 L17 38 L11 29 L18 22 L17 13 L26 15 Z" fill="#eab308"/>
    <circle cx="32" cy="33" r="14" fill="#fde047"/>
    <circle cx="26.5" cy="30" r="2.3" fill="#1e1b18"/>
    <circle cx="37.5" cy="30" r="2.3" fill="#1e1b18"/>
    <path d="M29 35.5 H35 L32 39 Z" fill="#92400e"/>
    <path d="M28 41.5 Q32 44.5 36 41.5" fill="none" stroke="#78350f" stroke-width="2" stroke-linecap="round"/>`,

  SNG: `
    <circle cx="32" cy="32" r="29" fill="#1e1505" stroke="#f59e0b" stroke-width="2.2"/>
    <path d="M32 10 L38 16 L46 14 L45 23 L52 30 L46 38 L47 46 L38 48 L32 54 L26 48 L17 46 L18 38 L12 30 L19 23 L18 14 L26 16 Z" fill="#d97706"/>
    <circle cx="32" cy="33" r="13.5" fill="#fbbf24"/>
    <circle cx="27" cy="30" r="2.2" fill="#1c1917"/>
    <circle cx="37" cy="30" r="2.2" fill="#1c1917"/>
    <path d="M29 35.5 H35 L32 38.8 Z" fill="#78350f"/>`,

  LNG: `
    <rect x="3" y="3" width="58" height="58" rx="12" fill="#061e36" stroke="#38bdf8" stroke-width="2"/>
    <path d="M16 47 C15 35 21 24 34 15 L43 11 L39 20 L49 18 L42 28 C47 30 49 35 46 42 C42 49 31 52 16 47 Z" fill="#0284c7" stroke="#bae6fd" stroke-width="1.6"/>
    <circle cx="36" cy="24" r="2" fill="#f0f9ff"/>
    <path d="M18 44 Q29 40 41 44" fill="none" stroke="#7dd3fc" stroke-width="2.2" stroke-linecap="round"/>`,

  SS: `
    <circle cx="32" cy="32" r="29" fill="#052018" stroke="#22c55e" stroke-width="2.2"/>
    <path d="M43 14 C27 12 17 19 21 28 C24 34 42 33 43 41 C44 49 30 53 18 48" fill="none" stroke="#22c55e" stroke-width="6.5" stroke-linecap="round"/>
    <path d="M40 11 L50 15 L42 20 Z" fill="#4ade80"/>
    <path d="M50 15 L55 13 M50 15 L55 18" stroke="#ef4444" stroke-width="1.8" stroke-linecap="round"/>`,

  OMG: `
    <circle cx="32" cy="32" r="29" fill="#09090b" stroke="#a1a1aa" stroke-width="2"/>
    <polygon points="32,12 49,45 15,45" fill="#27272a" stroke="#f4f4f5" stroke-width="2"/>
    <ellipse cx="32" cy="33" rx="25" ry="8.5" transform="rotate(-22 32 33)" fill="none" stroke="#e4e4e7" stroke-width="3"/>
    <circle cx="32" cy="32" r="5" fill="#fafafa"/>`,

  LGD: `
    <rect x="3" y="3" width="58" height="58" rx="12" fill="#1f070a" stroke="#ef4444" stroke-width="2.2"/>
    <path d="M8 42 L56 16 L52 27 L12 49 Z" fill="#dc2626"/>
    <text x="32" y="38" text-anchor="middle" fill="#ffffff" font-family="Impact,Arial Black,sans-serif" font-weight="900" font-style="italic" font-size="21" letter-spacing="1">LGD</text>`,

  RW: `
    <circle cx="32" cy="32" r="29" fill="#1f0808" stroke="#d97706" stroke-width="2.4"/>
    <path d="M12 18 L52 14" stroke="#dc2626" stroke-width="3" stroke-linecap="round"/>
    <text x="32" y="44" text-anchor="middle" fill="#fbbf24" font-family="KaiTi,STKaiti,SimSun,serif" font-weight="900" font-size="33">俠</text>`,

  VG: `
    <polygon points="32,5 57,17 49,53 32,59 15,53 7,17" fill="#0b1727" stroke="#60a5fa" stroke-width="2.2"/>
    <path d="M13 19 L24 19 L32 41 L40 19 L51 19 L36 51 H28 Z" fill="#3b82f6"/>
    <path d="M21 19 L32 45 L43 19" fill="none" stroke="#fde047" stroke-width="2"/>`,

  V5: `
    <polygon points="32,4 59,20 49,56 15,56 5,20" fill="#090d16" stroke="#eab308" stroke-width="2.2"/>
    <path d="M13 18 L22 18 L30 42 L38 18 H47 L33 50 H27 Z" fill="#facc15"/>
    <path d="M39 27 H51 V32 H43 V35 H50 V46 H38 V41 H46 V39 H39 Z" fill="#38bdf8"/>`,

  IM: `
    <path d="M9 10 H55 V36 L32 58 L9 36 Z" fill="#7f1d1d" stroke="#f8fafc" stroke-width="2.2"/>
    <rect x="16" y="19" width="6" height="22" fill="#ffffff"/>
    <path d="M26 41 V19 H32 L37 30 L42 19 H48 V41 H43 V28 L37 39 L31 28 V41 Z" fill="#fca5a5"/>`,

  QG: `
    <circle cx="32" cy="32" r="29" fill="#0f172a" stroke="#38bdf8" stroke-width="2.2"/>
    <path d="M16 20 A14 14 0 1 1 16 44 A14 14 0 1 1 16 20" fill="none"/>
    <circle cx="25" cy="32" r="10" fill="none" stroke="#38bdf8" stroke-width="4"/>
    <line x1="29" y1="36" x2="35" y2="43" stroke="#f59e0b" stroke-width="4" stroke-linecap="round"/>
    <path d="M49 25 C43 21 37 25 37 32 C37 39 43 43 49 40 V33 H43" fill="none" stroke="#ec4899" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>`,

  NB: `
    <path d="M10 8 H54 V35 C54 47 43 55 32 59 C21 55 10 47 10 35 Z" fill="#1e3a8a" stroke="#fbbf24" stroke-width="2.4"/>
    <path d="M22 16 L32 12 L42 16 L40 31 L32 37 L24 31 Z" fill="#facc15"/>
    <text x="32" y="51" text-anchor="middle" fill="#ffffff" font-family="system-ui,sans-serif" font-weight="900" font-size="13">NB</text>`,

  GT: `
    <polygon points="32,4 58,19 58,45 32,60 6,45 6,19" fill="#0f172a" stroke="#38bdf8" stroke-width="2.2"/>
    <path d="M15 24 H31 V29 H20 V38 H27 V34 H24 V30 H32 V43 H15 Z M34 24 H50 V29 H44.5 V43 H39.5 V29 H34 Z" fill="#e0f2fe"/>`,

  DAN: `
    <circle cx="32" cy="32" r="29" fill="#1e1035" stroke="#c084fc" stroke-width="2.2"/>
    <polygon points="32,10 52,44 12,44" fill="#6b21a8" stroke="#fde047" stroke-width="1.8"/>
    <text x="32" y="40" text-anchor="middle" fill="#ffffff" font-family="system-ui,sans-serif" font-weight="900" font-size="14">DAN</text>`,

  SDG: `
    <circle cx="32" cy="32" r="29" fill="#280709" stroke="#f59e0b" stroke-width="2.2"/>
    <path d="M17 44 C15 30 23 19 39 14 L46 19 L37 25 L48 28 C44 39 35 47 17 44 Z" fill="#dc2626" stroke="#fde047" stroke-width="1.5"/>
    <circle cx="35" cy="22" r="2" fill="#fef08a"/>`,

  DMO: `
    <path d="M9 10 L32 5 L55 10 L51 44 L32 59 L13 44 Z" fill="#0c2444" stroke="#60a5fa" stroke-width="2.2"/>
    <path d="M21 18 H34 C42 18 46 23 46 32 C46 41 42 46 34 46 H21 Z M27 24 V40 H33.5 C38 40 40 37 40 32 C40 27 38 24 33.5 24 Z" fill="#38bdf8"/>`,

  EPA: `
    <circle cx="32" cy="32" r="29" fill="#141829" stroke="#f472b6" stroke-width="2.2"/>
    <polygon points="32,9 38,24 54,24 41,34 46,50 32,40 18,50 23,34 10,24 26,24" fill="#ec4899" fill-opacity="0.35" stroke="#38bdf8" stroke-width="1.8"/>
    <text x="32" y="37" text-anchor="middle" fill="#ffffff" font-family="system-ui,sans-serif" font-weight="900" font-size="15">EPA</text>`,

  HYG: `
    <polygon points="32,4 58,32 32,60 6,32" fill="#271005" stroke="#fb923c" stroke-width="2.2"/>
    <text x="32" y="37" text-anchor="middle" fill="#fed7aa" font-family="system-ui,sans-serif" font-weight="900" font-size="15">HYG</text>`,

  M3: `
    <rect x="4" y="4" width="56" height="56" rx="12" fill="#26090d" stroke="#f87171" stroke-width="2.2"/>
    <path d="M12 43 V20 H18 L25 32 L32 20 H38 V43 H33 V29 L25 41 L17 29 V43 Z" fill="#ffffff"/>
    <text x="46" y="42" text-anchor="middle" fill="#ef4444" font-family="system-ui,sans-serif" font-weight="900" font-size="24">3</text>`,

  SAT: `
    <path d="M10 9 H54 V36 L32 58 L10 36 Z" fill="#172033" stroke="#eab308" stroke-width="2.2"/>
    <path d="M32 14 V48 M18 26 H46" stroke="#fde047" stroke-width="4" stroke-linecap="round"/>
    <circle cx="32" cy="26" r="5" fill="#172033" stroke="#ffffff" stroke-width="2"/>`,

  // ==================== LCK 韩国赛区 (22) ====================
  SKT: `<text x="32" y="40" font-size="24" font-weight="bold" fill="#ffdf99" text-anchor="middle">SKT</text>`,

  ROX: `
    <polygon points="32,4 56,16 52,47 32,60 12,47 8,16" fill="#231004" stroke="#f97316" stroke-width="2.2"/>
    <path d="M16 15 L24 22 L32 18 L40 22 L48 15 L46 37 L32 50 L18 37 Z" fill="#ea580c"/>
    <polygon points="21,27 28,30 23,33" fill="#fef08a"/>
    <polygon points="43,27 36,30 41,33" fill="#fef08a"/>
    <path d="M25 40 L28 46 L32 42 L36 46 L39 40" fill="#ffffff"/>`,

  SSG: `
    <rect x="3" y="3" width="58" height="58" rx="12" fill="#071226" stroke="#3b82f6" stroke-width="2"/>
    <ellipse cx="32" cy="32" rx="26" ry="14" transform="rotate(-18 32 32)" fill="#1d4ed8" stroke="#93c5fd" stroke-width="2"/>
    <text x="32" y="37" text-anchor="middle" fill="#ffffff" font-family="system-ui,sans-serif" font-weight="900" font-size="16" letter-spacing="1">SSG</text>`,

  GEN: `
    <rect x="3" y="3" width="58" height="58" rx="12" fill="#0c0a06" stroke="#d4af37" stroke-width="2"/>
    <path d="M12 16 L32 24 L52 16 L46 43 L32 54 L18 43 Z" fill="none" stroke="#eab308" stroke-width="3.4" stroke-linejoin="round"/>
    <path d="M21 24 L32 30 L43 24 L39 40 L32 46 L25 40 Z" fill="#eab308"/>
    <path d="M32 24 V47" stroke="#0c0a06" stroke-width="2.4"/>`,

  KSV: `
    <path d="M10 9 H54 V37 L32 58 L10 37 Z" fill="#141109" stroke="#eab308" stroke-width="2.2"/>
    <path d="M18 22 L25 16 L32 23 L39 16 L46 22 L43 32 H21 Z" fill="#facc15"/>
    <text x="32" y="46" text-anchor="middle" fill="#fef08a" font-family="system-ui,sans-serif" font-weight="900" font-size="13">KSV</text>`,

  KT: `
    <path d="M9 10 L32 5 L55 10 L51 43 L32 58 L13 43 Z" fill="#141418" stroke="#ef4444" stroke-width="2.2"/>
    <polygon points="32,10 34.5,17 42,17 36,21.5 38,28.5 32,24 26,28.5 28,21.5 22,17 29.5,17" fill="#dc2626"/>
    <text x="32" y="47" text-anchor="middle" fill="#ffffff" font-family="Arial Black,system-ui,sans-serif" font-weight="900" font-size="20">KT</text>`,

  LZ: `
    <circle cx="32" cy="32" r="29" fill="#061a33" stroke="#38bdf8" stroke-width="2.2"/>
    <path d="M44 17 C31 11 16 19 18 33 C20 45 35 51 47 42 C41 42 30 39 29 31 C28 24 35 20 44 17 Z" fill="#0284c7" stroke="#bae6fd" stroke-width="1.5"/>
    <circle cx="37" cy="28" r="3.5" fill="#fde047"/>`,

  KZ: `
    <polygon points="32,4 57,18 51,50 32,60 13,50 7,18" fill="#07192e" stroke="#38bdf8" stroke-width="2.2"/>
    <path d="M16 18 L48 46 M48 18 L16 46" stroke="#0284c7" stroke-width="6" stroke-linecap="round"/>
    <path d="M22 14 L32 23 L42 14 L38 33 L32 43 L26 33 Z" fill="#38bdf8"/>`,

  GRF: `
    <circle cx="32" cy="32" r="29" fill="#210709" stroke="#f87171" stroke-width="2.2"/>
    <path d="M15 44 C15 28 24 16 42 13 L38 22 L49 23 C43 29 39 31 33 32 L41 38 C33 44 24 47 15 44 Z" fill="#ef4444" stroke="#ffffff" stroke-width="1.4"/>`,

  DWG: `
    <rect x="3" y="3" width="58" height="58" rx="12" fill="#052022" stroke="#2dd4bf" stroke-width="2.2"/>
    <path d="M10 20 L21 15 V49 L10 44 Z M43 15 L54 20 V44 L43 49 Z" fill="#14b8a6"/>
    <text x="32" y="38" text-anchor="middle" fill="#ecfeff" font-family="Arial Black,system-ui,sans-serif" font-weight="900" font-size="17">DWG</text>`,

  AF: `
    <circle cx="32" cy="32" r="29" fill="#081a38" stroke="#60a5fa" stroke-width="2.2"/>
    <path d="M14 44 L26 16 H32 L42 44 H36 L34 38 H23 L20 44 Z M25 33 H32 L28.5 23 Z" fill="#38bdf8"/>
    <path d="M40 18 H52 V23 H45 V29 H51 V34 H45 V44 H40 Z" fill="#fbbf24"/>`,

  AFS: `
    <circle cx="32" cy="32" r="29" fill="#081a38" stroke="#60a5fa" stroke-width="2.2"/>
    <path d="M14 44 L26 16 H32 L42 44 H36 L34 38 H23 L20 44 Z M25 33 H32 L28.5 23 Z" fill="#38bdf8"/>
    <path d="M40 18 H52 V23 H45 V29 H51 V34 H45 V44 H40 Z" fill="#fbbf24"/>`,

  HLE: `
    <rect x="3" y="3" width="58" height="58" rx="12" fill="#1f1005" stroke="#f97316" stroke-width="2.2"/>
    <ellipse cx="28" cy="24" rx="14" ry="7" transform="rotate(-25 28 24)" fill="none" stroke="#fb923c" stroke-width="2.6"/>
    <ellipse cx="36" cy="26" rx="14" ry="7" transform="rotate(20 36 26)" fill="none" stroke="#f97316" stroke-width="2.6"/>
    <text x="32" y="49" text-anchor="middle" fill="#ffffff" font-family="system-ui,sans-serif" font-weight="900" font-size="15">HLE</text>`,

  SB: `
    <polygon points="32,5 56,19 56,45 32,59 8,45 8,19" fill="#18181b" stroke="#facc15" stroke-width="2.4"/>
    <polygon points="32,13 48,22 32,31 16,22" fill="#fde047"/>
    <polygon points="16,22 32,31 32,49 16,40" fill="#eab308"/>
    <polygon points="48,22 32,31 32,49 48,40" fill="#ca8a04"/>`,

  JAG: `
    <circle cx="32" cy="32" r="29" fill="#072213" stroke="#4ade80" stroke-width="2.2"/>
    <path d="M8 24 L28 30 L24 39 L11 33 Z M56 24 L36 30 L40 39 L53 33 Z" fill="#22c55e"/>
    <circle cx="32" cy="32" r="7" fill="#bbf7d0"/>`,

  MVP: `
    <path d="M9 11 H55 L50 44 L32 58 L14 44 Z" fill="#0c2340" stroke="#fb923c" stroke-width="2.2"/>
    <text x="32" y="38" text-anchor="middle" fill="#ffffff" font-family="system-ui,sans-serif" font-weight="900" font-size="17">MVP</text>`,

  BBQ: `
    <circle cx="32" cy="32" r="29" fill="#2c070a" stroke="#fbbf24" stroke-width="2.2"/>
    <path d="M22 20 L27 12 L32 19 L37 12 L42 20 Z" fill="#facc15"/>
    <text x="32" y="40" text-anchor="middle" fill="#ffffff" font-family="system-ui,sans-serif" font-weight="900" font-size="16">bbq</text>`,

  CJ: `
    <circle cx="32" cy="32" r="29" fill="#111827" stroke="#cbd5e1" stroke-width="2"/>
    <circle cx="24" cy="21" r="6" fill="#ef4444"/>
    <circle cx="38" cy="19" r="6" fill="#f59e0b"/>
    <circle cx="43" cy="31" r="6" fill="#0284c7"/>
    <text x="27" y="46" text-anchor="middle" fill="#ffffff" font-family="system-ui,sans-serif" font-weight="900" font-size="18">CJ</text>`,

  KDM: `
    <polygon points="32,5 55,18 50,49 32,59 14,49 9,18" fill="#0a1f38" stroke="#38bdf8" stroke-width="2.2"/>
    <path d="M17 14 L25 24 M47 14 L39 24" stroke="#38bdf8" stroke-width="4" stroke-linecap="round"/>
    <text x="32" y="41" text-anchor="middle" fill="#e0f2fe" font-family="system-ui,sans-serif" font-weight="900" font-size="14">KDM</text>`,

  ESC: `
    <rect x="4" y="4" width="56" height="56" rx="12" fill="#1c1917" stroke="#eab308" stroke-width="2.2"/>
    <text x="32" y="38" text-anchor="middle" fill="#fde047" font-family="system-ui,sans-serif" font-weight="900" font-size="17">ESC</text>`,

  EEW: `
    <circle cx="32" cy="32" r="29" fill="#0c1e38" stroke="#93c5fd" stroke-width="2.2"/>
    <text x="32" y="38" text-anchor="middle" fill="#ffffff" font-family="system-ui,sans-serif" font-weight="900" font-size="16">EEW</text>`,

  // ==================== EU / LEC 欧洲赛区 (6) ====================
  FNC: `
    <rect x="3" y="3" width="58" height="58" rx="12" fill="#140d06" stroke="#ff5900" stroke-width="2.2"/>
    <path d="M10 21 H26 L29 27 H17 V34 L10 30 Z M54 21 H38 L35 27 H47 V34 L54 30 Z" fill="#ff5900"/>
    <path d="M23 30 H41 L37 36 H27 Z M29 36 H35 V48 H29 Z" fill="#ff5900"/>`,

  G2: `
    <rect x="3" y="3" width="58" height="58" rx="12" fill="#111114" stroke="#e4e4e7" stroke-width="2"/>
    <path d="M17 12 L27 22 L32 19 L37 22 L47 12 L49 30 L41 48 L32 54 L23 48 L15 30 Z" fill="#d4d4d8"/>
    <path d="M21 29 L29 32 L22 35 Z" fill="#18181b"/>
    <path d="M43 29 L35 32 L42 35 Z" fill="#dc2626"/>
    <path d="M40 24 L37 41" stroke="#dc2626" stroke-width="2.5" stroke-linecap="round"/>
    <path d="M25 43 L32 47 L39 43" fill="none" stroke="#18181b" stroke-width="2.5"/>`,

  H2K: `
    <polygon points="32,4 57,19 50,51 32,60 14,51 7,19" fill="#0b1d36" stroke="#38bdf8" stroke-width="2.2"/>
    <text x="32" y="38" text-anchor="middle" fill="#f0f9ff" font-family="Arial Black,system-ui,sans-serif" font-weight="900" font-size="16">H2K</text>`,

  MSF: `
    <circle cx="32" cy="32" r="29" fill="#1a060a" stroke="#ef4444" stroke-width="2.2"/>
    <path d="M22 9 C19 9 19 23 24 27 C19 31 19 42 25 47 L28 52 H36 L39 47 C45 42 45 31 40 27 C45 23 45 9 42 9 C39 9 36 19 35 25 H29 C28 19 25 9 22 9 Z" fill="#f8fafc"/>
    <circle cx="27" cy="36" r="3.2" fill="#dc2626"/>
    <circle cx="37" cy="36" r="3.2" fill="#dc2626"/>`,

  SPY: `
    <circle cx="32" cy="32" r="29" fill="#171406" stroke="#facc15" stroke-width="2.2"/>
    <path d="M43 16 C28 12 18 20 22 28 C26 35 42 34 42 42 C42 49 28 52 18 47" fill="none" stroke="#facc15" stroke-width="6" stroke-linecap="round"/>
    <polygon points="41,12 51,17 41,21" fill="#fde047"/>`,

  VIT: `
    <polygon points="32,4 56,18 48,52 32,60 16,52 8,18" fill="#121214" stroke="#facc15" stroke-width="2.2"/>
    <path d="M14 18 L32 34 L50 18 L41 38 L32 53 L23 38 Z" fill="#facc15"/>
    <path d="M24 31 H40 M26 38 H38" stroke="#121214" stroke-width="2.6"/>`,

  // ==================== NA / LCS 北美赛区 (7) ====================
  TSM: `
    <circle cx="32" cy="32" r="28.5" fill="#09090b" stroke="#ffffff" stroke-width="3.4"/>
    <circle cx="32" cy="32" r="22.5" fill="none" stroke="#ffffff" stroke-width="2"/>
    <path d="M19 20 H45 V25 H35 V46 H29 V25 H19 Z" fill="#ffffff"/>
    <path d="M15 29 C15 26 22 26 22 30 C22 34 15 35 15 39 C15 42 22 42 23 39" fill="none" stroke="#ffffff" stroke-width="3" stroke-linecap="round"/>
    <path d="M39 41 V29 L44 36 L49 29 V41" fill="none" stroke="#ffffff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>`,

  C9: `
    <rect x="3" y="3" width="58" height="58" rx="12" fill="#061d33" stroke="#38bdf8" stroke-width="2"/>
    <circle cx="32" cy="24" r="8.5" fill="none" stroke="#38bdf8" stroke-width="4.5"/>
    <circle cx="21" cy="36" r="8.5" fill="none" stroke="#38bdf8" stroke-width="4.5"/>
    <circle cx="43" cy="36" r="8.5" fill="none" stroke="#38bdf8" stroke-width="4.5"/>`,

  TL: `
    <polygon points="32,4 56,18 56,46 32,60 8,46 8,18" fill="#0a192f" stroke="#cbd5e1" stroke-width="2.4"/>
    <path d="M22 49 C20 36 23 23 34 14 L43 16 L39 23 L47 26 L40 32 L43 38 C36 41 31 45 22 49 Z" fill="#f8fafc"/>
    <circle cx="36" cy="22" r="1.8" fill="#0a192f"/>`,

  CLG: `
    <polygon points="32,4 58,32 32,60 6,32" fill="#091526" stroke="#38bdf8" stroke-width="2.2"/>
    <path d="M22 25 H42 V39 H22 Z" fill="none" stroke="#38bdf8" stroke-width="3.2"/>
    <circle cx="32" cy="32" r="4" fill="#60a5fa"/>`,

  IMT: `
    <circle cx="32" cy="32" r="29" fill="#052424" stroke="#14b8a6" stroke-width="2.4"/>
    <path d="M32 10 C43 10 48 19 48 31 L43 49 L35 44 V29 H29 V44 L21 49 L16 31 C16 19 21 10 32 10 Z" fill="#2dd4bf"/>
    <path d="M22 25 L30 28 M42 25 L34 28" stroke="#052424" stroke-width="2.6" stroke-linecap="round"/>`,

  '100T': `
    <circle cx="32" cy="32" r="29" fill="#0d0d10" stroke="#ef4444" stroke-width="2.4"/>
    <circle cx="32" cy="32" r="22" fill="none" stroke="#dc2626" stroke-width="2" stroke-dasharray="9 4"/>
    <text x="32" y="38" text-anchor="middle" fill="#ffffff" font-family="Impact,Arial Black,sans-serif" font-weight="900" font-size="19">100</text>`,

  CG: `
    <polygon points="32,4 56,18 56,46 32,60 8,46 8,18" fill="#171717" stroke="#dc2626" stroke-width="2.4"/>
    <text x="32" y="40" text-anchor="middle" fill="#ffffff" font-family="Arial Black,system-ui,sans-serif" font-weight="900" font-size="20">CG</text>
    <circle cx="32" cy="15" r="3" fill="#ef4444"/>`,

  // ==================== LMS 港澳台赛区 (6) ====================
  FW: `
    <path d="M9 10 L32 5 L55 10 L50 45 L32 59 L14 45 Z" fill="#081c3a" stroke="#60a5fa" stroke-width="2.2"/>
    <path d="M18 44 L22 22 L29 28 L38 15 L45 25 L41 36 L47 41 L32 49 Z" fill="#3b82f6" stroke="#e0f2fe" stroke-width="1.4"/>
    <path d="M35 13 L29 28 H36 L30 45" fill="none" stroke="#fde047" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>`,

  AHQ: `
    <circle cx="32" cy="32" r="29" fill="#28070a" stroke="#fbbf24" stroke-width="2.2"/>
    <path d="M16 42 C18 28 26 17 42 14 L38 23 L49 21 C44 32 36 42 16 42 Z" fill="#ef4444" stroke="#fde68a" stroke-width="1.4"/>
    <text x="35" y="50" text-anchor="middle" fill="#fef08a" font-family="system-ui,sans-serif" font-weight="900" font-size="11">ahq</text>`,

  JT: `
    <rect x="4" y="4" width="56" height="56" rx="12" fill="#12131c" stroke="#ec4899" stroke-width="2.2"/>
    <path d="M36 15 H44 V39 C44 46 39 50 31 50 C24 50 20 46 20 40 H28 C28 42.5 29.5 43.5 31.5 43.5 C34.5 43.5 36 42 36 38.5 Z" fill="#38bdf8"/>
    <path d="M18 15 H46 V21 H18 Z" fill="#ec4899"/>`,

  HKA: `
    <path d="M10 9 H54 V37 L32 58 L10 37 Z" fill="#2a080c" stroke="#f59e0b" stroke-width="2.2"/>
    <text x="32" y="38" text-anchor="middle" fill="#fde68a" font-family="system-ui,sans-serif" font-weight="900" font-size="16">HKA</text>`,

  MAD: `
    <circle cx="32" cy="32" r="29" fill="#141416" stroke="#d4d4d8" stroke-width="2.2"/>
    <path d="M18 16 L24 46 M32 14 L32 48 M46 16 L40 46" stroke="#a16207" stroke-width="3.5" stroke-linecap="round"/>
    <text x="32" y="38" text-anchor="middle" fill="#ffffff" font-family="Impact,Arial Black,sans-serif" font-weight="900" font-size="18">MAD</text>`,

  GRX: `
    <polygon points="32,4 57,19 51,50 32,60 13,50 7,19" fill="#1e0b36" stroke="#4ade80" stroke-width="2.2"/>
    <path d="M18 42 L22 20 L44 17 L46 27 L34 29 L44 37 L28 45 Z" fill="#a855f7" stroke="#4ade80" stroke-width="1.5"/>`,

  // ==================== VCS 越南赛区 (7) ====================
  GAM: `
    <circle cx="32" cy="32" r="29" fill="#171305" stroke="#facc15" stroke-width="2.4"/>
    <path d="M18 24 C18 14 46 14 46 24 L48 38 L40 48 H24 L16 38 Z" fill="#facc15"/>
    <polygon points="22,29 29,32 23,35" fill="#171305"/>
    <polygon points="42,29 35,32 41,35" fill="#171305"/>
    <path d="M27 41 V47 M32 41 V47 M37 41 V47" stroke="#171305" stroke-width="2.4"/>`,

  PVB: `
    <circle cx="32" cy="32" r="29" fill="#220709" stroke="#ef4444" stroke-width="2.2"/>
    <path d="M10 18 C14 30 20 33 24 31 L32 48 L40 31 C44 33 50 30 54 18 C47 24 42 24 38 22 H26 C22 24 17 24 10 18 Z" fill="#dc2626" stroke="#fca5a5" stroke-width="1.4"/>`,

  DBL: `
    <circle cx="32" cy="32" r="29" fill="#220709" stroke="#f87171" stroke-width="2.2"/>
    <path d="M10 18 C14 30 20 33 24 31 L32 48 L40 31 C44 33 50 30 54 18 C47 24 42 24 38 22 H26 C22 24 17 24 10 18 Z" fill="#ef4444" stroke="#ffffff" stroke-width="1.4"/>`,

  EVOS: `
    <polygon points="32,4 56,18 51,49 32,60 13,49 8,18" fill="#081d38" stroke="#60a5fa" stroke-width="2.2"/>
    <path d="M17 17 L25 23 L32 19 L39 23 L47 17 L45 38 L32 49 L19 38 Z" fill="#f8fafc" stroke="#38bdf8" stroke-width="1.6"/>
    <polygon points="22,28 28,31 24,34" fill="#0284c7"/>
    <polygon points="42,28 36,31 40,34" fill="#0284c7"/>`,

  YG: `
    <circle cx="32" cy="32" r="29" fill="#1e1505" stroke="#f59e0b" stroke-width="2.2"/>
    <text x="32" y="39" text-anchor="middle" fill="#fde047" font-family="Arial Black,system-ui,sans-serif" font-weight="900" font-size="20">YG</text>`,

  LK: `
    <polygon points="32,4 57,20 49,53 15,53 7,20" fill="#141126" stroke="#a855f7" stroke-width="2.2"/>
    <text x="32" y="39" text-anchor="middle" fill="#f3e8ff" font-family="Arial Black,system-ui,sans-serif" font-weight="900" font-size="19">LK</text>`,

  SAJ: `
    <circle cx="32" cy="32" r="29" fill="#240b15" stroke="#fbbf24" stroke-width="2.2"/>
    <path d="M16 26 L25 16 L32 25 L39 16 L48 26 L43 44 H21 Z" fill="#be123c" stroke="#fde047" stroke-width="1.5"/>
    <text x="32" y="41" text-anchor="middle" fill="#ffffff" font-family="system-ui,sans-serif" font-weight="900" font-size="12">SAJ</text>`,

  // ==================== WILDCARD 外卡传奇赛区 (21) ====================
  ANX: `
    <circle cx="32" cy="32" r="29" fill="#1c0f06" stroke="#f97316" stroke-width="2.2"/>
    <path d="M38 12 A18 18 0 1 0 50 42 A15 15 0 1 1 38 12 Z" fill="#fb923c"/>
    <text x="34" y="38" text-anchor="middle" fill="#ffffff" font-family="system-ui,sans-serif" font-weight="900" font-size="14">ANX</text>`,

  UOL: `
    <circle cx="32" cy="32" r="29" fill="#2b0a1f" stroke="#f472b6" stroke-width="2.4"/>
    <path d="M39 10 L34 22 L45 25 C41 36 35 45 20 47 C21 34 25 25 32 21 Z" fill="#f472b6"/>
    <path d="M34 22 L48 11 L39 25 Z" fill="#fde047"/>`,

  GMB: `
    <path d="M10 9 H54 V36 L32 58 L10 36 Z" fill="#1f080b" stroke="#f8fafc" stroke-width="2.2"/>
    <polygon points="32,12 36.5,25 50,25 39,33 43,46 32,38 21,46 25,33 14,25 27.5,25" fill="#dc2626"/>`,

  SUP: `
    <polygon points="32,4 56,18 50,50 32,60 14,50 8,18" fill="#1f1108" stroke="#eab308" stroke-width="2.2"/>
    <path d="M16 20 L32 14 L48 20 L43 44 L32 51 L21 44 Z" fill="#991b1b" stroke="#fde047" stroke-width="1.5"/>
    <text x="32" y="38" text-anchor="middle" fill="#fef08a" font-family="system-ui,sans-serif" font-weight="900" font-size="14">SUP</text>`,

  FB: `
    <circle cx="32" cy="32" r="28.5" fill="#0a1d42" stroke="#facc15" stroke-width="3"/>
    <circle cx="32" cy="32" r="19" fill="#facc15" stroke="#ffffff" stroke-width="2"/>
    <circle cx="32" cy="32" r="11" fill="#dc2626"/>
    <text x="32" y="36" text-anchor="middle" fill="#ffffff" font-family="system-ui,sans-serif" font-weight="900" font-size="11">1907</text>`,

  FLA: `
    <path d="M10 8 H54 V36 C54 47 43 55 32 59 C21 55 10 47 10 36 Z" fill="#111111" stroke="#ef4444" stroke-width="2.2"/>
    <path d="M11 16 H53 V23 H11 Z M11 30 H53 V37 H11 Z M15 44 H49 V49 H15 Z" fill="#dc2626"/>
    <rect x="11" y="9" width="20" height="16" fill="#111111"/>
    <text x="21" y="20" text-anchor="middle" fill="#ffffff" font-family="system-ui,sans-serif" font-weight="900" font-size="9">CRF</text>`,

  DFM: `
    <polygon points="32,5 57,19 50,51 32,60 14,51 7,19" fill="#081c38" stroke="#38bdf8" stroke-width="2.2"/>
    <path d="M12 22 L30 16 L24 30 Z M52 22 L34 16 L40 30 Z" fill="#38bdf8"/>
    <text x="32" y="43" text-anchor="middle" fill="#ffffff" font-family="system-ui,sans-serif" font-weight="900" font-size="15">DFM</text>`,

  INTZ: `
    <path d="M10 9 H54 V37 L32 58 L10 37 Z" fill="#111113" stroke="#f8fafc" stroke-width="2.2"/>
    <polygon points="32,12 34,18 40,18 35,21.5 37,27 32,23.5 27,27 29,21.5 24,18 30,18" fill="#facc15"/>
    <text x="32" y="43" text-anchor="middle" fill="#ffffff" font-family="system-ui,sans-serif" font-weight="900" font-size="13.5">INTZ</text>`,

  RYL: `
    <circle cx="32" cy="32" r="29" fill="#1f1306" stroke="#f59e0b" stroke-width="2.2"/>
    <path d="M19 23 L24 15 L32 22 L40 15 L45 23 Z" fill="#fbbf24"/>
    <text x="32" y="41" text-anchor="middle" fill="#fef3c7" font-family="system-ui,sans-serif" font-weight="900" font-size="15">RYL</text>`,

  RPG: `
    <polygon points="32,4 58,32 32,60 6,32" fill="#24080c" stroke="#ef4444" stroke-width="2.2"/>
    <text x="32" y="37" text-anchor="middle" fill="#ffffff" font-family="system-ui,sans-serif" font-weight="900" font-size="15">RPG</text>`,

  DW: `
    <circle cx="32" cy="32" r="29" fill="#0a2026" stroke="#2dd4bf" stroke-width="2.2"/>
    <path d="M19 44 L23 19 L31 26 L41 16 L45 35 L32 48 Z" fill="#14b8a6"/>
    <text x="32" y="42" text-anchor="middle" fill="#ffffff" font-family="system-ui,sans-serif" font-weight="900" font-size="14">DW</text>`,

  CHF: `
    <circle cx="32" cy="32" r="29" fill="#091a2e" stroke="#38bdf8" stroke-width="2.2"/>
    <path d="M18 22 L32 12 L46 22" fill="none" stroke="#fbbf24" stroke-width="3"/>
    <text x="32" y="40" text-anchor="middle" fill="#e0f2fe" font-family="system-ui,sans-serif" font-weight="900" font-size="15">CHF</text>`,

  MMM: `
    <polygon points="32,5 56,19 50,50 32,59 14,50 8,19" fill="#1a1625" stroke="#a78bfa" stroke-width="2.2"/>
    <path d="M15 36 Q10 47 22 46 M49 36 Q54 47 42 46" fill="none" stroke="#f8fafc" stroke-width="3.2" stroke-linecap="round"/>
    <text x="32" y="36" text-anchor="middle" fill="#ede9fe" font-family="system-ui,sans-serif" font-weight="900" font-size="13">MMM</text>`,

  LYN: `
    <circle cx="32" cy="32" r="29" fill="#241405" stroke="#f59e0b" stroke-width="2.2"/>
    <text x="32" y="38" text-anchor="middle" fill="#fde68a" font-family="system-ui,sans-serif" font-weight="900" font-size="15">LYN</text>`,

  INF: `
    <circle cx="32" cy="32" r="29" fill="#0f172a" stroke="#22d3ee" stroke-width="2.2"/>
    <path d="M22 26 C15 26 15 38 22 38 C28 38 36 26 42 26 C49 26 49 38 42 38 C36 38 28 26 22 26 Z" fill="none" stroke="#22d3ee" stroke-width="4"/>`,

  KLG: `
    <path d="M10 9 H54 V37 L32 58 L10 37 Z" fill="#29070a" stroke="#ef4444" stroke-width="2.2"/>
    <text x="32" y="38" text-anchor="middle" fill="#ffffff" font-family="system-ui,sans-serif" font-weight="900" font-size="15">KLG</text>`,

  ISG: `
    <circle cx="32" cy="32" r="29" fill="#071c34" stroke="#38bdf8" stroke-width="2.2"/>
    <path d="M22 44 C24 29 31 19 42 15 C39 26 40 35 44 44 Z" fill="#0284c7" stroke="#bae6fd" stroke-width="1.4"/>`,

  ONE: `
    <polygon points="32,4 56,18 56,46 32,60 8,46 8,18" fill="#141824" stroke="#eab308" stroke-width="2.2"/>
    <text x="32" y="38" text-anchor="middle" fill="#fef08a" font-family="system-ui,sans-serif" font-weight="900" font-size="15">oNe</text>`,

  KBM: `
    <circle cx="32" cy="32" r="29" fill="#1f1005" stroke="#f97316" stroke-width="2.2"/>
    <polygon points="32,10 38,24 53,22 42,33 48,47 32,39 16,47 22,33 11,22 26,24" fill="#ea580c"/>
    <text x="32" y="37" text-anchor="middle" fill="#ffffff" font-family="system-ui,sans-serif" font-weight="900" font-size="13">KBM</text>`,

  ASC: `
    <polygon points="32,4 58,32 32,60 6,32" fill="#1e1030" stroke="#f59e0b" stroke-width="2.2"/>
    <text x="32" y="37" text-anchor="middle" fill="#fde68a" font-family="system-ui,sans-serif" font-weight="900" font-size="14">ASC</text>`,

  MEGA: `
    <rect x="4" y="4" width="56" height="56" rx="12" fill="#240814" stroke="#ec4899" stroke-width="2.2"/>
    <text x="32" y="37" text-anchor="middle" fill="#fbcfe8" font-family="system-ui,sans-serif" font-weight="900" font-size="13.5">MEGA</text>`,
});

export function buildRealTeamSvgMarkup(tag, px, { className = 'mc-team-logo-fallback', hidden = false, fallbackSvgInner = '' } = {}) {
  const upper = String(tag || '').trim().toUpperCase();
  const inner = Object.hasOwn(REAL_WORLD_TEAM_SVGS, upper) ? REAL_WORLD_TEAM_SVGS[upper] : fallbackSvgInner;
  if (!inner) return '';
  const clean = inner.replace(/\s+/g, ' ').trim();
  const styleAttr = hidden ? ' style="display:none"' : '';
  return `<svg class="${className}" viewBox="0 0 64 64" width="${px}" height="${px}" role="img" aria-label="${upper} 队标"${styleAttr} xmlns="http://www.w3.org/2000/svg">${clean}</svg>`;
}

export function getRealTeamSvgDataUri(tag) {
  const upper = String(tag || '').trim().toUpperCase();
  if (!Object.hasOwn(REAL_WORLD_TEAM_SVGS, upper)) return '';
  const clean = REAL_WORLD_TEAM_SVGS[upper].replace(/\s+/g, ' ').trim();
  const svg = `<svg viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg">${clean}</svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}
