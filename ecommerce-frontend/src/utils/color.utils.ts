// Color resolution and name mapping utility

const COLOR_NAME_TO_HEX: Record<string, string> = {
  black: '#000000',
  white: '#ffffff',
  silver: '#94a3b8',
  gray: '#6b7280',
  grey: '#6b7280',
  red: '#ef4444',
  crimson: '#dc2626',
  blue: '#3b82f6',
  'midnight blue': '#1e3a8a',
  navy: '#0f172a',
  green: '#22c55e',
  emerald: '#059669',
  gold: '#d97706',
  yellow: '#eab308',
  purple: '#8b5cf6',
  violet: '#7c3aed',
  pink: '#ec4899',
  rose: '#e11d48',
  orange: '#f97316',
  cyan: '#06b6d4',
  teal: '#14b8a6',
  bronze: '#92400e',
  brown: '#78350f',
  beige: '#f5f5dc',
};

const HEX_TO_APPROX_NAME: Record<string, string> = {
  '#000000': 'Black',
  '#ffffff': 'White',
  '#94a3b8': 'Silver',
  '#1e3a8a': 'Midnight Blue',
  '#0f172a': 'Navy Blue',
  '#dc2626': 'Crimson',
  '#059669': 'Emerald Green',
  '#d97706': 'Gold',
  '#7c3aed': 'Purple',
  '#e11d48': 'Rose',
  '#2563eb': 'Royal Blue',
  '#2564eb': 'Electric Blue',
  '#06b6d4': 'Cyan',
  '#3b82f6': 'Sky Blue',
  '#10b981': 'Mint Green',
  '#f59e0b': 'Amber',
  '#8b5cf6': 'Lavender',
};

export interface ResolvedColor {
  displayName: string;
  hexCode: string;
  original: string;
}

export function resolveColor(colorStr: string): ResolvedColor {
  if (!colorStr) {
    return { displayName: '', hexCode: '#94a3b8', original: '' };
  }

  const trimmed = colorStr.trim();
  const lower = trimmed.toLowerCase();

  // Case 1: Already a Hex color code (e.g. #2564eb, #000)
  if (trimmed.startsWith('#')) {
    const matchedName = HEX_TO_APPROX_NAME[lower];
    return {
      displayName: matchedName ? `${matchedName} (${trimmed})` : trimmed,
      hexCode: trimmed,
      original: trimmed,
    };
  }

  // Case 2: Named color (e.g. "Purple", "Gold", "Rose", "Silver")
  if (COLOR_NAME_TO_HEX[lower]) {
    return {
      displayName: trimmed,
      hexCode: COLOR_NAME_TO_HEX[lower],
      original: trimmed,
    };
  }

  // Case 3: CSS recognized color or generic fallback
  return {
    displayName: trimmed,
    hexCode: trimmed, // browser CSS will resolve valid CSS names or fallback
    original: trimmed,
  };
}
