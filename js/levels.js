(function (global) {
  const GRID_SIZE = 20;

  const FRUITS = [
    { id: "apple", name: "تفاحة مقرمشة", points: 10, color: "#ef4444", highlight: "#fca5a5", leaf: "#4ade80", weight: 45 },
    { id: "berry", name: "توت بري", points: 15, color: "#a855f7", highlight: "#e9d5ff", leaf: "#34d399", weight: 30 },
    { id: "citrus", name: "برتقالة الشمس", points: 20, color: "#f97316", highlight: "#fed7aa", leaf: "#22c55e", weight: 18 },
    { id: "melon", name: "شمامة زمردية", points: 25, color: "#ec4899", highlight: "#fbcfe8", leaf: "#86efac", weight: 7 },
  ];

  const GOLDEN_FRUIT = {
    id: "golden",
    name: "فاكهة النجمة الذهبية",
    points: 45,
    color: "#facc15",
    highlight: "#fef9c3",
    leaf: "#fde047",
    durationMs: 7500,
  };

  const PACES = {
    chill: { label: "هادئ", multiplier: 1.24, scoreMult: 0.9 },
    classic: { label: "عادي", multiplier: 1.0, scoreMult: 1.0 },
    turbo: { label: "سريع", multiplier: 0.78, scoreMult: 1.25 },
  };

  function rect(x1, y1, x2, y2) {
    const cells = [];
    for (let y = y1; y <= y2; y++) {
      for (let x = x1; x <= x2; x++) {
        cells.push({ x, y });
      }
    }
    return cells;
  }

  function dedupeWalls(cells) {
    const map = new Map();
    for (const c of cells) {
      if (c.x >= 0 && c.x < GRID_SIZE && c.y >= 0 && c.y < GRID_SIZE) {
        map.set(`${c.x},${c.y}`, { x: c.x, y: c.y });
      }
    }
    return Array.from(map.values());
  }

  const LEVELS = [
    {
      id: 1,
      name: "مرج الحديقة",
      description: "ساحة مفتوحة — بداية مثالية",
      targetFruits: 6,
      baseTickMs: 142,
      wrapWalls: false,
      clearBonus: 50,
      spawn: { x: 5, y: 10, dir: "RIGHT" },
      theme: {
        bgA: "#0a1b14",
        bgB: "#0d2219",
        wallFill: "#264e3e",
        wallEdge: "#4ade80",
        snakeHead: "#34d399",
        snakeBody: "#10b981",
        snakeBelly: "#a7f3d0",
      },
      walls: [],
    },
    {
      id: 2,
      name: "العمودان التوأمان",
      description: "أربعة أعمدة حجرية تحيط بالممرات",
      targetFruits: 8,
      baseTickMs: 132,
      wrapWalls: false,
      clearBonus: 75,
      spawn: { x: 4, y: 10, dir: "RIGHT" },
      theme: {
        bgA: "#0a1c19",
        bgB: "#0d2420",
        wallFill: "#2a524c",
        wallEdge: "#2dd4bf",
        snakeHead: "#2dd4bf",
        snakeBody: "#0d9488",
        snakeBelly: "#99f6e4",
      },
      walls: dedupeWalls([
        ...rect(6, 4, 6, 7),
        ...rect(13, 4, 13, 7),
        ...rect(6, 12, 6, 15),
        ...rect(13, 12, 13, 15),
      ]),
    },
    {
      id: 3,
      name: "بوابات البستان",
      description: "زوايا جانبية وبوابات في الوسط",
      targetFruits: 10,
      baseTickMs: 124,
      wrapWalls: false,
      clearBonus: 100,
      spawn: { x: 4, y: 10, dir: "RIGHT" },
      theme: {
        bgA: "#111b11",
        bgB: "#152315",
        wallFill: "#3b582d",
        wallEdge: "#a3e635",
        snakeHead: "#84cc16",
        snakeBody: "#4d7c0f",
        snakeBelly: "#d9f99d",
      },
      walls: dedupeWalls([
        ...rect(3, 3, 5, 3),
        ...rect(3, 4, 3, 5),
        ...rect(14, 3, 16, 3),
        ...rect(16, 4, 16, 5),
        ...rect(3, 16, 5, 16),
        ...rect(3, 14, 3, 15),
        ...rect(14, 16, 16, 16),
        ...rect(16, 14, 16, 15),
        ...rect(9, 5, 10, 5),
        ...rect(9, 14, 10, 14),
      ]),
    },
    {
      id: 4,
      name: "ملتقى الرياح",
      description: "تقسم الساحةَ حواجزُ متقاطعة",
      targetFruits: 11,
      baseTickMs: 116,
      wrapWalls: false,
      clearBonus: 125,
      spawn: { x: 4, y: 3, dir: "RIGHT" },
      theme: {
        bgA: "#121824",
        bgB: "#161e2e",
        wallFill: "#334766",
        wallEdge: "#60a5fa",
        snakeHead: "#38bdf8",
        snakeBody: "#0284c7",
        snakeBelly: "#bae6fd",
      },
      walls: dedupeWalls([
        ...rect(9, 5, 10, 14),
        ...rect(5, 9, 14, 10),
      ]),
    },
    {
      id: 5,
      name: "ملاذ البوابات",
      description: "الحواف تلتف — احذر الأعمدة",
      targetFruits: 12,
      baseTickMs: 112,
      wrapWalls: true,
      clearBonus: 150,
      spawn: { x: 4, y: 10, dir: "RIGHT" },
      theme: {
        bgA: "#131326",
        bgB: "#191932",
        wallFill: "#433878",
        wallEdge: "#a78bfa",
        snakeHead: "#c084fc",
        snakeBody: "#7e22ce",
        snakeBelly: "#e9d5ff",
      },
      walls: dedupeWalls([
        ...rect(4, 4, 6, 4),
        ...rect(13, 4, 15, 4),
        ...rect(4, 15, 6, 15),
        ...rect(13, 15, 15, 15),
        ...rect(9, 7, 10, 8),
        ...rect(9, 11, 10, 12),
      ]),
    },
    {
      id: 6,
      name: "البستان الحلزوني",
      description: "تنقّل بين الممرات الحلزونية",
      targetFruits: 13,
      baseTickMs: 104,
      wrapWalls: false,
      clearBonus: 180,
      spawn: { x: 4, y: 2, dir: "RIGHT" },
      theme: {
        bgA: "#1b1410",
        bgB: "#241b15",
        wallFill: "#5c402c",
        wallEdge: "#fb923c",
        snakeHead: "#fbbf24",
        snakeBody: "#d97706",
        snakeBelly: "#fde68a",
      },
      walls: dedupeWalls([
        ...rect(4, 4, 15, 4),
        ...rect(15, 5, 15, 14),
        ...rect(5, 15, 14, 15),
        ...rect(4, 8, 4, 15),
        ...rect(8, 8, 11, 8),
      ]),
    },
    {
      id: 7,
      name: "حصن الماسة",
      description: "حواف ملتفة وحصن ماسي قطري",
      targetFruits: 14,
      baseTickMs: 96,
      wrapWalls: true,
      clearBonus: 220,
      spawn: { x: 6, y: 16, dir: "RIGHT" },
      theme: {
        bgA: "#19101d",
        bgB: "#221528",
        wallFill: "#582c5b",
        wallEdge: "#f472b6",
        snakeHead: "#f472b6",
        snakeBody: "#db2777",
        snakeBelly: "#fbcfe8",
      },
      walls: dedupeWalls([
        { x: 6, y: 9 }, { x: 7, y: 8 }, { x: 8, y: 7 },
        { x: 11, y: 7 }, { x: 12, y: 8 }, { x: 13, y: 9 },
        { x: 6, y: 10 }, { x: 7, y: 11 }, { x: 8, y: 12 },
        { x: 11, y: 12 }, { x: 12, y: 11 }, { x: 13, y: 10 },
        ...rect(2, 2, 3, 2), { x: 2, y: 3 },
        ...rect(16, 2, 17, 2), { x: 17, y: 3 },
        ...rect(2, 17, 3, 17), { x: 2, y: 16 },
        ...rect(16, 17, 17, 17), { x: 17, y: 16 },
      ]),
    },
    {
      id: 8,
      name: "متاهة النيون",
      description: "الساحة الأصعب — أربع حجرات وسرعة عالية",
      targetFruits: 16,
      baseTickMs: 88,
      wrapWalls: false,
      clearBonus: 300,
      spawn: { x: 4, y: 3, dir: "RIGHT" },
      theme: {
        bgA: "#08141c",
        bgB: "#0b1b26",
        wallFill: "#1e4b5c",
        wallEdge: "#22d3ee",
        snakeHead: "#22d3ee",
        snakeBody: "#0891b2",
        snakeBelly: "#a5f3fc",
      },
      walls: dedupeWalls([
        ...rect(9, 2, 9, 6),
        ...rect(9, 13, 9, 17),
        ...rect(2, 9, 6, 9),
        ...rect(13, 9, 17, 9),
        ...rect(4, 5, 5, 5),
        ...rect(14, 5, 15, 5),
        ...rect(4, 14, 5, 14),
        ...rect(14, 14, 15, 14),
      ]),
    },
    {
      id: 9,
      name: "جسر الشفق",
      description: "ممرات متعرجة وحواف تلتف حول الساحة",
      targetFruits: 18,
      baseTickMs: 82,
      wrapWalls: true,
      clearBonus: 350,
      spawn: { x: 2, y: 10, dir: "RIGHT" },
      theme: {
        bgA: "#17142a",
        bgB: "#241a35",
        wallFill: "#563b72",
        wallEdge: "#c084fc",
        snakeHead: "#e879f9",
        snakeBody: "#a21caf",
        snakeBelly: "#f5d0fe",
      },
      walls: dedupeWalls([
        ...rect(3, 5, 8, 5),
        ...rect(11, 5, 16, 5),
        ...rect(3, 14, 7, 14),
        ...rect(10, 14, 16, 14),
        ...rect(3, 6, 3, 9),
        ...rect(16, 10, 16, 13),
      ]),
    },
    {
      id: 10,
      name: "قلعة البلّور",
      description: "الساحة الأخيرة — بوابات ضيقة وحصن متشابك",
      targetFruits: 20,
      baseTickMs: 76,
      wrapWalls: false,
      clearBonus: 500,
      spawn: { x: 2, y: 10, dir: "RIGHT" },
      theme: {
        bgA: "#101e27",
        bgB: "#122c35",
        wallFill: "#28616a",
        wallEdge: "#67e8f9",
        snakeHead: "#5eead4",
        snakeBody: "#0f766e",
        snakeBelly: "#ccfbf1",
      },
      walls: dedupeWalls([
        ...rect(5, 3, 14, 3),
        ...rect(5, 16, 14, 16),
        ...rect(5, 4, 5, 7),
        ...rect(14, 4, 14, 7),
        ...rect(5, 12, 5, 15),
        ...rect(14, 12, 14, 15),
        ...rect(8, 7, 11, 7),
        ...rect(8, 12, 11, 12),
        ...rect(9, 8, 10, 8),
        ...rect(9, 11, 10, 11),
      ]),
    },
  ];

  const api = { GRID_SIZE, FRUITS, GOLDEN_FRUIT, PACES, LEVELS };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  } else {
    global.SnakeLevels = api;
  }
})(typeof window !== "undefined" ? window : globalThis);
