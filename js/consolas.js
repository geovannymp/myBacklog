// Color de cada familia de consolas. Cambia aquí los colores si quieres otros.
// Se usa la primera familia cuyo patrón coincida con la plataforma escrita.
export const familias = [
  { nombre: 'PlayStation', color: '#3b82f6', patron: /play ?station|^ps ?\d|^ps ?one|^psx|^psp|^ps ?vita/i },
  { nombre: 'Nintendo', color: '#e5484d', patron: /nintendo|switch|\bwii|\b3?ds\b|game ?boy|\bgba\b|game ?cube|\bs?nes\b|\bn64\b/i },
  { nombre: 'Xbox', color: '#5cc489', patron: /xbox/i },
  { nombre: 'Apple', color: '#8a94a6', patron: /\bmac|iphone|ipad|\bios\b|apple/i },
  { nombre: 'PC', color: '#22a6c3', patron: /\bpc\b|steam|windows|linux/i },
  { nombre: 'Retro', color: '#d19a2a', patron: /retro|sega|genesis|dreamcast|atari|arcade/i },
];
const otra = { nombre: 'Other', color: '#5b6779' };
export const colorLibro = '#c9d3e3';

export const familiaDe = (plataforma) => familias.find((f) => f.patron.test((plataforma || '').trim())) || otra;
export const colorDe = (i) => (i.tipo === 'libro' ? colorLibro : familiaDe(i.plataforma).color);

// Nombres de RAWG pasados a los que usas tú.
const CORTOS = {
  'PlayStation 5': 'PS5', 'PlayStation 4': 'PS4', 'PlayStation 3': 'PS3', 'PlayStation 2': 'PS2', PlayStation: 'PS1',
  'Xbox Series S/X': 'Xbox Series', macOS: 'Mac', iOS: 'iPhone',
};
export const nombreCorto = (n) => CORTOS[n] || n;
