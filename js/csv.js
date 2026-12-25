// Exportar e importar en CSV, que Excel, Numbers y Google Sheets abren directo.

export const COLUMNAS = ['id', 'tipo', 'titulo', 'autor', 'plataforma', 'genero', 'estado', 'inicio', 'fin',
  'calificacion', 'horas', 'paginas', 'paginaActual', 'caratula', 'notas'];
// Nombres en inglés que se ven en el archivo. Por dentro los datos conservan los suyos.
const TITULOS = { tipo: 'type', titulo: 'title', autor: 'author', plataforma: 'platform', genero: 'genre', estado: 'status', inicio: 'start',
  fin: 'end', calificacion: 'rating', horas: 'hours', paginas: 'pages', paginaActual: 'currentPage', caratula: 'cover', notas: 'notes' };
const VALORES = {
  tipo: { juego: 'game', libro: 'book' },
  estado: { pendiente: 'not started', curso: 'in progress', terminado: 'finished', abandonado: 'dropped' },
};
const titulo = (c) => TITULOS[c] || c;
const aInterno = (c, v) => Object.keys(VALORES[c]).find((k) => VALORES[c][k] === v.toLowerCase()) || v.toLowerCase();
const NUMEROS = ['calificacion', 'horas', 'paginas', 'paginaActual'];
const ESTADOS = ['pendiente', 'curso', 'terminado', 'abandonado'];

export function aCsv(items) {
  const celda = (v) => {
    let s = v == null ? '' : String(v);
    if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`; // evita que Excel lo ejecute como fórmula
    return /[",\r\n]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s;
  };
  const filas = items.map((i) => COLUMNAS.map((c) => celda(VALORES[c]?.[i[c]] || i[c])).join(','));
  return '\ufeff' + [COLUMNAS.map(titulo).join(','), ...filas].join('\r\n');
}

function leerFilas(texto) {
  const t = texto.replace(/^\ufeff/, '');
  const primera = t.split(/\r?\n/, 1)[0];
  const sep = [',', ';', '\t'].sort((a, b) => primera.split(b).length - primera.split(a).length)[0];
  const filas = [];
  let fila = [], campo = '', comillas = false;
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (comillas) {
      if (c === '"' && t[i + 1] === '"') { campo += '"'; i++; }
      else if (c === '"') comillas = false;
      else campo += c;
    } else if (c === '"') comillas = true;
    else if (c === sep) { fila.push(campo); campo = ''; }
    else if (c === '\n') { fila.push(campo.replace(/\r$/, '')); filas.push(fila); fila = []; campo = ''; }
    else campo += c;
  }
  if (campo || fila.length) { fila.push(campo.replace(/\r$/, '')); filas.push(fila); }
  return filas;
}

// Acepta 2026-12-24 y también 24/12/2026, que es como Excel suele guardarlo en México.
function fecha(v) {
  let m = v.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) {
    const d = v.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
    if (!d) return '';
    m = [null, d[3], d[2].padStart(2, '0'), d[1].padStart(2, '0')];
  }
  const f = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
  const iso = `${m[1]}-${m[2]}-${m[3]}`;
  return !Number.isNaN(+f) && f.toISOString().slice(0, 10) === iso ? iso : '';
}

export function deCsv(texto) {
  const [cabecera = [], ...filas] = leerFilas(texto);
  const col = cabecera.map((c) => c.trim().toLowerCase());
  const donde = (c) => Math.max(col.indexOf(titulo(c).toLowerCase()), col.indexOf(c.toLowerCase())); // acepta inglés o español
  if (donde('titulo') < 0 || donde('tipo') < 0) {
    throw new Error('The file needs at least the "type" and "title" columns.');
  }
  const items = [];
  let omitidas = 0;
  for (const f of filas) {
    if (f.every((v) => !v.trim())) continue;
    const it = {};
    for (const c of COLUMNAS) {
      const pos = donde(c);
      let v = pos < 0 ? '' : (f[pos] || '').trim();
      if (/^'[=+\-@]/.test(v)) v = v.slice(1);
      it[c] = NUMEROS.includes(c) ? (v !== '' && Number(v) >= 0 ? Number(v) : null) : v;
    }
    it.tipo = aInterno('tipo', it.tipo);
    it.estado = aInterno('estado', it.estado);
    if (!it.titulo || !['juego', 'libro'].includes(it.tipo)) { omitidas++; continue; }
    it.estado = ESTADOS.includes(it.estado) ? it.estado : 'pendiente';
    it.inicio = fecha(it.inicio);
    it.fin = fecha(it.fin);
    if (!/^[\w-]{1,64}$/.test(it.id)) it.id = '';
    items.push(it);
  }
  return { items, omitidas };
}
