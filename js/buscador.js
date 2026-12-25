import { nombreCorto } from './consolas.js';

// Buscadores externos. Los dos devuelven el mismo formato para que
// el formulario no tenga que saber de dónde vino el dato.

async function pedirJson(url) {
  const r = await fetch(url);
  if (r.status === 401 || r.status === 403) throw new Error('RAWG rejected your key. Change it in Account.');
  if (!r.ok) throw new Error(`The search service returned error ${r.status}. You can fill in the details yourself.`);
  return r.json();
}

export async function buscarJuegos(texto, clave) {
  const q = new URLSearchParams({ key: clave, search: texto, page_size: '8' });
  const { results = [] } = await pedirJson(`https://api.rawg.io/api/games?${q}`);
  return results.map((j) => ({
    id: String(j.id),
    titulo: j.name,
    detalle: (j.released || '').slice(0, 4),
    genero: j.genres?.[0]?.name || '',
    plataformas: (j.platforms || []).map((p) => nombreCorto(p.platform.name)),
    caratula: (j.background_image || '').replace('/media/games/', '/media/crop/600/400/games/'),
  }));
}

export async function buscarLibros(texto) {
  const q = new URLSearchParams({
    q: texto, lang: 'es', limit: '8',
    fields: 'key,title,author_name,cover_i,number_of_pages_median,first_publish_year',
  });
  const { docs = [] } = await pedirJson(`https://openlibrary.org/search.json?${q}`);
  return docs.map((l) => ({
    id: l.key,
    titulo: l.title,
    autor: l.author_name?.[0] || '',
    detalle: [l.author_name?.[0], l.first_publish_year].filter(Boolean).join(', '),
    paginas: l.number_of_pages_median || null,
    caratula: l.cover_i ? `https://covers.openlibrary.org/b/id/${l.cover_i}-L.jpg` : '',
  }));
}
