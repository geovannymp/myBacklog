import { createApp, ref, reactive, computed, watch, nextTick } from '../vendor/vue.js';
import * as datos from './datos.js';
import { buscarJuegos, buscarLibros } from './buscador.js';
import { aCsv, deCsv } from './csv.js';
import { familiaDe, familias, colorDe } from './consolas.js';
import { camposDelBuscador, plataformas } from './config.js';

const MESES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

const hoy = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
const vacio = (tipo = 'juego') => ({
  id: '', tipo, titulo: '', autor: '', plataforma: '', genero: '', estado: 'curso', inicio: hoy(), fin: '',
  calificacion: null, horas: null, paginas: null, paginaActual: null, caratula: '', notas: '',
});
const normal = (s) => (s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const plural = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;

createApp({
  setup() {
    // ---------- sesión y datos ----------
    const sesion = ref(undefined); // undefined = revisando, null = sin entrar
    const items = ref([]);
    const ajustes = reactive({ rawgKey: '' });
    const cargando = ref(true);
    const sincronia = ref({});
    const errorAcceso = ref('');
    const errorLogin = ref('');
    const aviso = ref('');
    let dejarDeObservar = null;
    let relojAviso;

    function avisar(texto) {
      aviso.value = texto;
      clearTimeout(relojAviso);
      relojAviso = setTimeout(() => { aviso.value = ''; }, 4500);
    }
    function explicar(e) {
      if (e?.code === 'permission-denied') return 'This account does not have access. Check that the email in your Firestore rules is yours.';
      if (e?.code === 'not-found' || e?.code === 'failed-precondition') return 'Database not found. Create it in Firebase, under Firestore Database.';
      return `Something went wrong: ${e?.message || e}`;
    }

    datos.observarSesion((u) => {
      dejarDeObservar?.();
      dejarDeObservar = null;
      sesion.value = u;
      items.value = [];
      errorAcceso.value = '';
      if (!u) return;
      cargando.value = true;
      dejarDeObservar = datos.observarDatos({
        alCambiar: (lista, meta) => { items.value = lista; sincronia.value = meta; cargando.value = false; },
        alAjustes: (a) => { ajustes.rawgKey = a.rawgKey || ''; },
        alError: (e) => { cargando.value = false; items.value = []; errorAcceso.value = explicar(e); },
      });
    });

    async function entrar() {
      errorLogin.value = '';
      try { await datos.entrar(); } catch (e) {
        if (['auth/popup-closed-by-user', 'auth/cancelled-popup-request'].includes(e.code)) return;
        errorLogin.value = {
          'auth/unauthorized-domain': 'This domain is not authorized. Add it in Firebase: Authentication, Settings, Authorized domains.',
          'auth/popup-blocked': 'Your browser blocked the Google window. Allow pop-ups for this site and try again.',
          'auth/operation-not-allowed': 'Google sign-in is not enabled. Turn it on in Firebase Authentication.',
        }[e.code] || explicar(e);
      }
    }
    async function salir() {
      if (sincronia.value.pendientes && !confirm('Some changes are not in the cloud yet. If you sign out now, you will lose them. Sign out anyway?')) return;
      await datos.salir();
    }

    // Firestore actualiza la pantalla al momento y sube después,
    // por eso no se espera la promesa: sin conexión tardaría en resolverse.
    function guardar(it) {
      datos.guardar({ ...it, actualizado: Date.now(), creado: it.creado || Date.now() }).catch((e) => avisar(explicar(e)));
    }

    // ---------- estante ----------
    const vista = ref('estante');
    const filtro = reactive({ tipo: 'todo', estado: 'todos', texto: '', orden: 'reciente' });

    const etiqueta = (estado, tipo) => ({
      curso: tipo === 'libro' ? 'Reading' : tipo === 'juego' ? 'Playing' : 'In progress',
      pendiente: 'Not started', terminado: 'Finished', abandonado: 'Dropped',
    }[estado]);
    const estados = ['curso', 'pendiente', 'terminado', 'abandonado'];

    const porTipo = computed(() => items.value.filter((i) => filtro.tipo === 'todo' || i.tipo === filtro.tipo));
    const enCurso = computed(() => porTipo.value.filter((i) => i.estado === 'curso').sort((a, b) => (b.actualizado || 0) - (a.actualizado || 0)));
    const conteo = computed(() => {
      const c = { todos: porTipo.value.length };
      estados.forEach((e) => { c[e] = porTipo.value.filter((i) => i.estado === e).length; });
      return c;
    });
    const mostrarEnCurso = computed(() => enCurso.value.length > 0 && !filtro.texto && filtro.estado === 'todos');
    const lista = computed(() => {
      const t = normal(filtro.texto.trim());
      const r = porTipo.value.filter((i) => (filtro.estado === 'todos' ? !(mostrarEnCurso.value && i.estado === 'curso') : i.estado === filtro.estado)
        && (!t || normal([i.titulo, i.autor, i.plataforma, i.genero].join(' ')).includes(t)));
      const orden = {
        reciente: (a, b) => (b.fin || b.inicio || '').localeCompare(a.fin || a.inicio || '') || (b.creado || 0) - (a.creado || 0),
        titulo: (a, b) => a.titulo.localeCompare(b.titulo, 'en'),
        calificacion: (a, b) => (b.calificacion || 0) - (a.calificacion || 0),
      };
      return r.sort(orden[filtro.orden]);
    });
    const avance = (i) => (i.tipo === 'libro' && i.paginas ? Math.min(100, Math.round(((i.paginaActual || 0) / i.paginas) * 100)) : null);
    const fechaCorta = (f) => {
      if (!f) return '';
      const [a, m, d] = f.split('-');
      return `${MESES[m - 1]} ${+d}, ${a}`;
    };
    const pie = (i) => [i.tipo === 'libro' ? i.autor : i.plataforma, i.estado !== 'terminado' && etiqueta(i.estado, i.tipo)].filter(Boolean).join(', ');
    function terminar(i) {
      guardar({ ...i, estado: 'terminado', fin: hoy(), paginaActual: i.paginas || i.paginaActual });
      avisar(`${i.titulo}: finished`);
    }
    function moverPagina(i, ev) {
      const n = Math.max(0, Math.min(i.paginas || Infinity, Math.round(Number(ev.target.value) || 0)));
      ev.target.value = n;
      if (n !== i.paginaActual) guardar({ ...i, paginaActual: n });
    }

    // ---------- formulario ----------
    const dialogo = ref(null);
    const form = reactive(vacio());
    const errorForm = ref('');
    const busqueda = reactive({ texto: '', resultados: [], cargando: false, error: '', hecha: false });
    const sugeridas = ref([]); // plataformas que se ofrecen como botones
    let turno = 0;

    function limpiarBusqueda() {
      turno++;
      Object.assign(busqueda, { texto: '', resultados: [], cargando: false, error: '', hecha: false });
    }
    function abrir(it) {
      Object.keys(form).forEach((k) => delete form[k]);
      Object.assign(form, vacio(filtro.tipo === 'libro' ? 'libro' : 'juego'), it ? { ...it } : {});
      errorForm.value = '';
      sugeridas.value = plataformas;
      limpiarBusqueda();
      nextTick(() => dialogo.value.showModal());
    }
    function cambiarTipo(t) { form.tipo = t; limpiarBusqueda(); }
    function cambiarEstado(e) {
      form.estado = e;
      if (e === 'pendiente') { form.inicio = ''; form.fin = ''; }
      if (e === 'curso') { form.inicio ||= hoy(); form.fin = ''; }
      if (e === 'terminado' || e === 'abandonado') form.fin ||= hoy();
    }
    async function buscar() {
      const texto = busqueda.texto.trim();
      if (!texto) return;
      const mio = ++turno;
      Object.assign(busqueda, { cargando: true, error: '', resultados: [], hecha: false });
      try {
        const r = form.tipo === 'libro' ? await buscarLibros(texto) : await buscarJuegos(texto, ajustes.rawgKey);
        if (mio !== turno) return;
        busqueda.resultados = r;
        busqueda.hecha = true;
      } catch (e) {
        if (mio !== turno) return;
        busqueda.error = e instanceof TypeError ? 'Could not reach the search service. You can fill in the details yourself.' : e.message;
      }
      busqueda.cargando = false;
    }
    function elegir(r) {
      camposDelBuscador.forEach((c) => { if (r[c]) form[c] = r[c]; });
      if (r.plataformas?.length) {
        sugeridas.value = r.plataformas;
        if (r.plataformas.length === 1) [form.plataforma] = r.plataformas;
      }
      limpiarBusqueda();
    }
    function enviar() {
      const it = { ...form, titulo: form.titulo.trim() };
      ['calificacion', 'horas', 'paginas', 'paginaActual'].forEach((c) => { it[c] = it[c] === '' || it[c] == null ? null : Number(it[c]); });
      if (!it.titulo) errorForm.value = 'Enter a title.';
      else if (it.inicio && it.fin && it.fin < it.inicio) errorForm.value = 'The end date is before the start date.';
      else if (it.paginas && it.paginaActual > it.paginas) errorForm.value = 'The current page is higher than the total pages.';
      else {
        // No guardar campos que no corresponden al tipo.
        if (it.tipo === 'libro') Object.assign(it, { plataforma: '', horas: null });
        else Object.assign(it, { autor: '', paginas: null, paginaActual: null });
        const nuevo = !it.id;
        it.id ||= datos.nuevoId();
        guardar(it);
        dialogo.value.close();
        avisar(nuevo ? 'Added' : 'Changes saved');
      }
    }
    function eliminar() {
      if (!confirm(`Delete "${form.titulo}"? This cannot be undone.`)) return;
      datos.borrar(form.id).catch((e) => avisar(explicar(e)));
      dialogo.value.close();
      avisar('Deleted');
    }

    // ---------- resumen ----------
    const terminados = computed(() => items.value.filter((i) => i.estado === 'terminado'));
    const DIA = 86400000;
    const aDia = (f) => Date.parse(f) / DIA; // número de día, para poder restar fechas
    // Todo lo que tiene fechas. Lo que sigue en curso llega hasta hoy.
    const conFechas = computed(() => items.value.filter((i) => i.estado !== 'pendiente' && (i.inicio || i.fin)).map((i) => {
      const desde = i.inicio || i.fin;
      const hasta = i.fin || (i.estado === 'curso' && desde < hoy() ? hoy() : desde);
      return { ...i, desde, hasta, dias: aDia(hasta) - aDia(desde) + 1 };
    }).filter((i) => i.dias > 0));
    const anios = computed(() => [...new Set([hoy().slice(0, 4), ...conFechas.value.flatMap((i) => {
      const lista = [];
      for (let a = +i.desde.slice(0, 4); a <= +i.hasta.slice(0, 4); a++) lista.push(String(a));
      return lista;
    })])].sort().reverse());
    const anio = ref(hoy().slice(0, 4));
    watch(anios, (a) => { if (anio.value !== 'todos' && !a.includes(anio.value)) anio.value = a[0]; });
    const delPeriodo = computed(() => terminados.value.filter((i) => anio.value === 'todos' || i.fin?.startsWith(anio.value))
      .sort((a, b) => (a.fin || '').localeCompare(b.fin || '')));
    const frase = computed(() => {
      const j = delPeriodo.value.filter((i) => i.tipo === 'juego');
      const l = delPeriodo.value.filter((i) => i.tipo === 'libro');
      const cuando = anio.value === 'todos' ? 'So far' : `In ${anio.value}`;
      return `${cuando} you finished ${plural(j.length, 'game', 'games')} and ${plural(l.length, 'book', 'books')}`;
    });
    const extra = computed(() => {
      const horas = delPeriodo.value.reduce((s, i) => s + (i.horas || 0), 0);
      const pag = delPeriodo.value.reduce((s, i) => s + (i.paginas || 0), 0);
      return [horas && `${horas.toLocaleString('en-US')} hours played`, pag && `${pag.toLocaleString('en-US')} pages read`].filter(Boolean).join(' and ');
    });
    // ---------- gráficas ----------
    const activos = computed(() => conFechas.value.filter((i) => anio.value === 'todos'
      || (i.desde.slice(0, 4) <= anio.value && i.hasta.slice(0, 4) >= anio.value)));
    const sinFechas = computed(() => items.value.filter((i) => i.estado !== 'pendiente' && !i.inicio && !i.fin).length);

    const linea = computed(() => {
      const todos = anio.value === 'todos';
      const primero = todos ? +anios.value.at(-1) : +anio.value;
      const ultimo = todos ? +anios.value[0] : +anio.value;
      const ini = aDia(`${primero}-01-01`);
      const total = aDia(`${ultimo + 1}-01-01`) - ini;
      const pos = (dia) => ((dia - ini) / total) * 100;
      const marcas = todos
        ? Array.from({ length: ultimo - primero + 1 }, (_, n) => ({ nombre: String(primero + n), x: pos(aDia(`${primero + n}-01-01`)) }))
        : MESES.map((nombre, n) => ({ nombre, x: pos(aDia(`${primero}-${String(n + 1).padStart(2, '0')}-01`)) }));
      const salto = Math.ceil(marcas.length / 12);
      marcas.forEach((m, n) => { if (n % salto) m.nombre = ''; });
      const filas = [...activos.value].sort((a, b) => a.desde.localeCompare(b.desde)).map((i) => {
        const x = Math.max(0, pos(aDia(i.desde)));
        const abierta = i.estado === 'curso' && !i.fin;
        return {
          item: items.value.find((o) => o.id === i.id), color: colorDe(i), x, ancho: Math.min(100, pos(aDia(i.hasta) + 1)) - x, abierta,
          duracion: [i.tipo === 'libro' ? 'Book' : i.plataforma, plural(i.dias, 'day', 'days'), abierta && 'in progress'].filter(Boolean).join(', ')
        };
      });
      return { marcas, filas };
    });

    // Cada barra se divide en tramos, uno por familia de consola. Los libros llevan un solo color.
    const ordenFamilia = (n) => (familias.findIndex((f) => f.nombre === n) + 1) || 99;
    const tramos = (lista) => {
      const m = new Map();
      lista.forEach((i) => {
        const nombre = i.tipo === 'libro' ? 'Books' : familiaDe(i.plataforma).nombre;
        if (!m.has(nombre)) m.set(nombre, { nombre, color: colorDe(i), n: 0 });
        m.get(nombre).n++;
      });
      return [...m.values()].sort((a, b) => ordenFamilia(a.nombre) - ordenFamilia(b.nombre));
    };
    const leyenda = computed(() => tramos(activos.value));
    const graficas = computed(() => {
      const juegos = activos.value.filter((i) => i.tipo === 'juego');
      const libros = activos.value.filter((i) => i.tipo === 'libro');
      const barras = (pares) => {
        const max = Math.max(1, ...pares.map((p) => p[1].length));
        return pares.map(([nombre, l]) => ({ nombre, n: l.length, ancho: (l.length / max) * 100, tramos: tramos(l) }));
      };
      const agrupar = (lista, campo) => {
        const m = new Map();
        lista.forEach((i) => { const k = i[campo] || 'Unknown'; m.set(k, [...(m.get(k) || []), i]); });
        const orden = [...m].sort((a, b) => b[1].length - a[1].length || a[0].localeCompare(b[0]));
        const resto = orden.slice(8).flatMap((p) => p[1]);
        return barras([...orden.slice(0, 8), ...(resto.length ? [['Other', resto]] : [])]);
      };
      return [
        { titulo: 'By type', filas: barras([['Games', juegos], ['Books', libros]]) },
        { titulo: 'Games by console', filas: agrupar(juegos, 'plataforma') },
        { titulo: 'Games by genre', filas: agrupar(juegos, 'genero') },
        { titulo: 'Books by genre', filas: agrupar(libros, 'genero') },
      ].filter((g) => g.filas.length);
    });

    // ---------- cuenta ----------
    const claveNueva = ref('');
    watch(() => ajustes.rawgKey, (k) => { claveNueva.value = k; }, { immediate: true });
    function guardarClave() {
      datos.guardarAjustes({ rawgKey: claveNueva.value.trim() }).catch((e) => avisar(explicar(e)));
      avisar('Key saved');
    }

    // ---------- completar con RAWG ----------
    const completar = reactive({ activo: false, hechos: 0, total: 0, fallas: 0, error: '', filas: [] });
    // Faltan datos si no hay género, o si la portada no viene de internet.
    const porCompletar = computed(() => items.value.filter((i) => i.tipo === 'juego' && (!i.genero || !/^https?:/.test(i.caratula || ''))));
    const palabras = (t) => new Set(normal(t).replace(/['’]/g, '').replace(/\b(ii|iii|iv)\b/g, (r) => ({ ii: 2, iii: 3, iv: 4 }[r]))
      .split(/[^a-z0-9]+/).filter(Boolean));
    // 1 = mismas palabras, 0 = ninguna en común.
    const parecido = (a, b) => {
      const x = palabras(a), y = palabras(b);
      return (2 * [...x].filter((p) => y.has(p)).length) / (x.size + y.size || 1);
    };
    async function buscarDatos() {
      const lista = [...porCompletar.value];
      Object.assign(completar, { activo: true, hechos: 0, total: lista.length, fallas: 0, error: '', filas: [] });
      for (const i of lista) {
        try {
          const opciones = await buscarJuegos(i.titulo, ajustes.rawgKey);
          const puntos = opciones.map((o) => parecido(i.titulo, o.titulo));
          const mejor = puntos.indexOf(Math.max(...puntos));
          if (opciones.length) completar.filas.push({ id: i.id, titulo: i.titulo, opciones, elegido: puntos[mejor] >= 0.75 ? mejor : -1 });
          else completar.fallas++;
        } catch (e) {
          if (e.message.startsWith('RAWG')) { completar.error = e.message; break; }
          completar.fallas++;
        }
        completar.hechos++;
      }
      completar.filas.sort((a, b) => (a.elegido < 0 ? 0 : 1) - (b.elegido < 0 ? 0 : 1)); // primero los dudosos
      completar.activo = false;
    }
    async function aplicarDatos() {
      const cambios = completar.filas.filter((f) => f.elegido >= 0).flatMap((f) => {
        const i = items.value.find((x) => x.id === f.id);
        const r = f.opciones[f.elegido];
        if (!i) return [];
        return [{
          ...i, titulo: r.titulo, caratula: r.caratula || i.caratula, genero: i.genero || r.genero,
          plataforma: i.plataforma || (r.plataformas.length === 1 ? r.plataformas[0] : ''), actualizado: Date.now()
        }];
      });
      completar.filas = [];
      try {
        await datos.guardarVarios(cambios);
        avisar(`Updated: ${cambios.length}`);
      } catch (e) { avisar(explicar(e)); }
    }
    function exportar() {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([aCsv(items.value)], { type: 'text/csv;charset=utf-8' }));
      a.download = `backlog-${hoy()}.csv`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 10000);
    }
    async function importar(ev) {
      const archivo = ev.target.files[0];
      ev.target.value = '';
      if (!archivo) return;
      try {
        const { items: nuevos, omitidas } = deCsv(await archivo.text());
        const previos = new Map(items.value.map((i) => [i.id, i]));
        const repetidos = nuevos.filter((i) => previos.has(i.id)).length;
        const nota = [repetidos && `${repetidos} already exist and will be replaced`, omitidas && `${omitidas} rows without a type or title will be skipped`].filter(Boolean).join('; ');
        if (!nuevos.length) { avisar('The file has no valid rows.'); return; }
        if (!confirm(`${plural(nuevos.length, 'entry', 'entries')} will be imported.${nota ? ` ${nota}.` : ''} Continue?`)) return;
        await datos.guardarVarios(nuevos.map((i, n) => ({
          ...i, id: i.id || datos.nuevoId(), creado: previos.get(i.id)?.creado || Date.now() + n, actualizado: Date.now(),
        })));
        avisar(`Imported: ${nuevos.length}`);
      } catch (e) { avisar(e.code ? explicar(e) : e.message); }
    }

    return {
      modoPrueba: datos.modoPrueba, sesion, items, ajustes, cargando, sincronia, errorAcceso, errorLogin, aviso, entrar, salir,
      vista, filtro, etiqueta, estados, conteo, enCurso, mostrarEnCurso, lista, avance, fechaCorta, pie, terminar, moverPagina,
      dialogo, form, sugeridas, errorForm, busqueda, abrir, cambiarTipo, cambiarEstado, buscar, elegir, enviar, eliminar,
      anios, anio, frase, extra, linea, leyenda, colorDe, sinFechas, graficas, claveNueva, guardarClave, completar, porCompletar, buscarDatos, aplicarDatos, exportar, importar,
    };
  },
}).mount('#app');
document.getElementById('arranque').remove();
