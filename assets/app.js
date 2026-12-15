/* Vistas, reproductor, enlaces directos y avance. Sin dependencias. */
(function () {
  'use strict';

  const DATOS = window.ACADEMIA_DATOS, CONFIG = window.ACADEMIA_CONFIG || { videos: {} };
  const TODOS = DATOS.videos, LISTOS = TODOS.filter(v => v.estado === 'listo');
  const minuto = window.Buscador.minuto;
  const asistente = window.Asistente.crear({ datos: DATOS, config: CONFIG });
  const ENLOCAL = location.protocol === 'file:' || /^(localhost|127\.0\.0\.1|\[::1\]|10\.[\d.]+|192\.168\.[\d.]+|172\.(1[6-9]|2\d|3[01])\.[\d.]+)$/.test(location.hostname);
  const CHIPS = ['Preparar una reunión de mañana', 'Dejar el acta en nuestra plantilla', 'Escribir un buen prompt', 'Crear un cuaderno', 'Programar una tarea', 'Revisar un documento en Word', 'Es mi primera vez con Copilot'];
  const NIVELES = ['directo', 'parcial', 'ninguno', 'charla', 'ruta'];
  /* Las cuatro clases de la formación. */
  const CLASES = [
    ['Copilot para productividad', 'Teams, Planner, OneNote y prompting avanzado. El ciclo completo de una reunión.'],
    ['Copilot dentro de Office 365', 'Outlook, Word, Excel y PowerPoint. Un comité de punta a punta con datos propios.'],
    ['Cuadernos y agentes: construcción', 'Cuándo usar un cuaderno y cuándo un agente. Construcción de agentes reales por área.'],
    ['Agentes: pruebas y entrega', 'Casos difíciles, ajustes y plan de seguimiento. Cada área presenta su agente.']
  ];
  const ICONOS = {
    enlace: '<path d="M10 13a5 5 0 0 0 7.07 0l2.12-2.12a5 5 0 0 0-7.07-7.07L11 4.93"/><path d="M14 11a5 5 0 0 0-7.07 0L4.8 13.12a5 5 0 0 0 7.07 7.07L13 19.07"/>',
    play: '<path d="M8 5v14l11-7z" fill="currentColor" stroke="none"/>',
    check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
    flecha: '<path d="M9 6l6 6-6 6"/>'
  };

  const $ = (s, r) => (r || document).querySelector(s);
  const principal = $('#contenido');
  function h(etiqueta, atributos) {
    const e = document.createElement(etiqueta);
    Object.entries(atributos || {}).forEach(([k, v]) => {
      if (v == null || v === false) return;
      if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
      else e.setAttribute(k, v === true ? '' : v);
    });
    Array.prototype.slice.call(arguments, 2).flat(Infinity).forEach(x => { if (x != null && x !== false) e.append(x.nodeType ? x : String(x)); });
    return e;
  }
  function icono(nombre, tam) {
    const s = h('span', { 'aria-hidden': 'true' });
    s.innerHTML = '<svg width="' + tam + '" height="' + tam + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' + ICONOS[nombre] + '</svg>';
    s.style.display = 'inline-flex';
    return s;
  }
  function avisar(texto) {
    const a = $('#aviso'); a.textContent = texto; a.classList.add('ver');
    clearTimeout(avisar.reloj); avisar.reloj = setTimeout(() => a.classList.remove('ver'), 2600);
  }
  function copiar(texto) {
    const listo = () => avisar('Enlace copiado');
    const aMano = () => {
      const t = h('textarea', { class: 'oculto' }); t.value = texto; document.body.append(t); t.select();
      try { if (document.execCommand('copy')) listo(); else avisar(texto); } catch (e) { avisar(texto); }
      t.remove();
    };
    if (navigator.clipboard) navigator.clipboard.writeText(texto).then(listo, aMano); else aMano();
  }

  /* Avance guardado en el navegador. Se reinicia por video si cambia el corte. */
  const LLAVE = 'academia-allianz-v1';
  let guardado = {};
  try { guardado = JSON.parse(localStorage.getItem(LLAVE)) || {}; } catch (e) { guardado = {}; }
  const grabar = () => { try { localStorage.setItem(LLAVE, JSON.stringify(guardado)); } catch (e) { /* sin almacenamiento */ } };
  function avanceDe(v) {
    let a = guardado[v.n];
    if (!a || a.corte !== v.corte) a = guardado[v.n] = { corte: v.corte, visto: false, pos: 0, tramos: [] };
    return a;
  }
  function unir(tramos) {
    const r = [];
    tramos.slice().sort((a, b) => a[0] - b[0]).forEach(t => {
      const u = r[r.length - 1];
      if (u && t[0] <= u[1] + 1) u[1] = Math.max(u[1], t[1]); else r.push([t[0], t[1]]);
    });
    return r;
  }
  const cubierto = v => Math.min(1, avanceDe(v).tramos.reduce((s, t) => s + t[1] - t[0], 0) / Math.max(v.duracion, 1));
  const vistos = () => LISTOS.filter(v => avanceDe(v).visto).map(v => v.n);

  const videoDe = n => TODOS.find(v => v.n === n);
  const capituloEn = (v, t) => v.capitulos.reduce((r, c) => (c.inicio <= t ? c : r), v.capitulos[0]);
  const base = () => location.href.split('#')[0];
  const reemplazar = hash => history.replaceState(null, '', location.pathname + location.search + hash);

  /* Enlaces: #video=3&cap=v3-c5 · #video=3&t=117 · #video-3 · #pregunta=texto · #videos · #formacion · #asistente */
  function leerRuta(hash) {
    const s = hash.replace(/^#/, '');
    const viejo = s.match(/^video-(\d+)$/);
    const p = new URLSearchParams(viejo ? 'video=' + viejo[1] : s);
    if (p.has('video')) {
      const v = videoDe(Number(p.get('video')));
      if (!v) return { vista: 'inicio', falta: true };
      let t = null;
      if (v.estado === 'listo') {
        const c = v.capitulos.find(x => x.id === p.get('cap'));
        const seg = parseInt(p.get('t'), 10);
        if (c) t = c.inicio; else if (seg >= 0) t = Math.min(seg, Math.max(v.duracion - 1, 0));
      }
      return { vista: 'video', v: v, t: t };
    }
    const q = p.get('pregunta') || p.get('q');
    return { vista: 'inicio', ancla: /^(videos|formacion|asistente)\b/.test(s) ? s.split('&')[0] : '', pregunta: q || '' };
  }

  /* Conversación compartida entre la portada y cada video. Sobrevive a una recarga en la misma pestaña. */
  const LLAVE_CHARLA = 'academia-allianz-charla-v1', TURNOS_GUARDADOS = 30;
  const CAPITULOS = new Map();
  LISTOS.forEach(v => v.capitulos.forEach(c => CAPITULOS.set(c.id, { v: v, c: c })));
  const buscador = window.Buscador.crear(DATOS);
  const conversacion = [];
  let reproducirAlLlegar = false, actual = null, consultando = false;

  const corto = (x, max) => (typeof x === 'string' ? x.trim().slice(0, max) : '');
  const igual = s => window.Buscador.plano(s).replace(/[^a-z0-9@/]+/g, ' ').trim();
  const destinoDe = id => {
    const e = typeof id === 'string' ? CAPITULOS.get(id) : null;
    return e ? { n: e.v.n, cap: e.c.id, t: e.c.inicio, titulo: e.c.titulo, video: e.v.titulo } : null;
  };

  /* Toda respuesta, nueva o restaurada, se rearma contra el catálogo antes de mostrarla. */
  function sanear(r) {
    const texto = r && corto(r.texto, 1200);
    if (!texto || !Array.isArray(r.resultados)) return null;
    const resultados = [];
    r.resultados.forEach(x => {
      const d = x && destinoDe(x.cap);
      if (d && resultados.length < 3 && !resultados.some(y => y.cap === d.cap)) resultados.push(Object.assign(d, { porque: corto(x.porque, 220) }));
    });
    const sugeridas = [];
    (Array.isArray(r.sugerencias) ? r.sugerencias : []).forEach(x => {
      const q = corto(x, 160);
      if (q && sugeridas.length < 4 && !sugeridas.some(y => igual(y) === igual(q))) sugeridas.push(q);
    });
    return { nivel: NIVELES.indexOf(r.nivel) >= 0 ? r.nivel : (resultados.length ? 'parcial' : 'ninguno'), texto: texto, resultados: resultados,
      sugerencias: sugeridas, siguiente: r.siguiente ? destinoDe(r.siguiente.cap) : null };
  }

  function recordar() {
    try {
      const turnos = conversacion.filter(t => t.respuesta && !t.fallo).slice(-TURNOS_GUARDADOS);
      if (turnos.length) sessionStorage.setItem(LLAVE_CHARLA, JSON.stringify(turnos));
      else sessionStorage.removeItem(LLAVE_CHARLA);
    } catch (e) { /* sin almacenamiento */ }
  }
  function restaurar() {
    try {
      const datos = JSON.parse(sessionStorage.getItem(LLAVE_CHARLA));
      if (!Array.isArray(datos)) return;
      datos.slice(-TURNOS_GUARDADOS).forEach(t => {
        const pregunta = t && corto(t.pregunta, 400), respuesta = pregunta && sanear(t.respuesta);
        if (respuesta) conversacion.push({ pregunta: pregunta, respuesta: respuesta, video: videoDe(t.video) ? t.video : null, valoracion: t.valoracion === 'si' || t.valoracion === 'no' ? t.valoracion : '' });
      });
    } catch (e) { /* sin almacenamiento o dato dañado */ }
  }

  function irAMinuto(n, cap) {
    const v = videoDe(n), c = v.capitulos.find(x => x.id === cap);
    const hash = '#video=' + n + '&cap=' + cap;
    if (actual && actual.v.n === n) { saltar(c.inicio, true); reemplazar(hash); $('#pantalla').scrollIntoView({ block: 'nearest' }); anunciar('Minuto ' + minuto(c.inicio) + '. ' + c.titulo); return; }
    reproducirAlLlegar = true;
    location.hash = hash;
  }

  /* Una sola región avisa al lector de pantalla. La conversación se redibuja sin releerse entera. */
  function anunciar(texto) {
    const a = $('#anuncio');
    a.textContent = '';
    clearTimeout(anunciar.reloj); anunciar.reloj = setTimeout(() => { a.textContent = texto; }, 60);
  }
  const enfocar = e => { if (e) e.focus({ preventScroll: true }); };
  const campoActual = () => $(actual ? '#qv' : (conversacion.length ? '#qs' : '#q'));

  /* Lo que el asistente sabe de la persona al preguntar. El historial va del turno más viejo al más nuevo. */
  function contextoActual() {
    return {
      video: actual ? actual.v.n : null,
      t: actual ? Math.floor(actual.t) : null,
      capitulo: actual ? capituloEn(actual.v, actual.t).id : null,
      vistos: vistos(),
      historial: conversacion.filter(x => x.respuesta).slice(-3).map(x => ({ pregunta: x.pregunta, ids: x.respuesta.resultados.map(r => r.cap), nivel: x.respuesta.nivel }))
    };
  }

  /* foco: 'turno' cuando se pulsa un botón que desaparece, 'campo' cuando se escribe. Sin foco, la página no se mueve. */
  async function preguntar(texto, foco) {
    const q = texto.trim().slice(0, 400);
    if (!q || consultando) return;
    consultando = true;
    const contexto = contextoActual();
    const turno = { pregunta: q, respuesta: null, video: contexto.video, valoracion: '' };
    conversacion.push(turno);
    pintarConversacion();
    if (foco) {
      enfocar(foco === 'campo' ? $(actual ? '#qv' : '#qs') : elementoTurno(conversacion.length - 1));
      mostrarUltimo();
    }
    anunciar('Buscando en los videos');
    let respuesta = null;
    try { respuesta = sanear(await asistente.preguntar(q, contexto)); } catch (e) { respuesta = null; }
    if (conversacion.indexOf(turno) < 0) return; /* se empezó otra conversación mientras tanto */
    turno.fallo = !respuesta;
    turno.respuesta = respuesta || { nivel: 'ninguno', texto: 'No pude responder. Intenta preguntar de nuevo.', resultados: [], sugerencias: [], siguiente: null };
    consultando = false;
    recordar();
    pintarConversacion();
    /* Si la persona ya se fue a otra parte de la página, la respuesta no la arrastra de vuelta. */
    if (foco && document.activeElement.closest('#respuesta, .companero')) mostrarUltimo();
    const r = turno.respuesta, n = r.resultados.length;
    anunciar(r.texto + (n ? ' ' + (n === 1 ? 'Hay 1 capítulo para abrir.' : 'Hay ' + n + ' capítulos para abrir.') : ''));
  }

  function nuevaConversacion() {
    conversacion.length = 0;
    consultando = false;
    recordar();
    if (!actual && /^#(pregunta|q)=/.test(location.hash)) reemplazar('');
    pintarConversacion();
    enfocar(campoActual());
    anunciar('Conversación nueva');
  }

  function valorar(turno, valor) {
    if (consultando) return;
    turno.valoracion = valor;
    recordar();
    if (valor === 'no') { preguntar('No era eso', 'turno'); return; }
    pintarConversacion();
    enfocar($('.gracias'));
  }

  function formulario(id, marcador) {
    const campo = h('input', { id: id, type: 'text', placeholder: marcador, autocomplete: 'off', maxlength: '400', enterkeyhint: 'send' });
    return h('form', { class: 'pregunta', onsubmit: e => {
      e.preventDefault();
      if (consultando || !campo.value.trim()) return; /* lo escrito no se pierde */
      const t = campo.value; campo.value = ''; preguntar(t, 'campo');
    } },
      h('label', { class: 'oculto', for: id }, id === 'q' ? 'Qué quieres hacer con Copilot' : 'Escribe tu pregunta'), campo, h('button', { class: 'boton', type: 'submit' }, 'Preguntar'));
  }
  const chip = texto => h('button', { type: 'button', 'data-foco': 'chip:' + texto, onclick: () => preguntar(texto, 'turno') }, texto);

  /* Una pregunta real del capítulo que el buscador lleva a ese mismo capítulo. */
  const memoria = new Map();
  /* La preferida es la pregunta que coincidió, si es del capítulo y lleva a él. */
  function preguntaDe(id, preferida) {
    const llave = id + '|' + (preferida || '');
    if (memoria.has(llave)) return memoria.get(llave);
    const e = CAPITULOS.get(id);
    const candidatas = !e || /^(introducci|cierre)/.test(window.Buscador.plano(e.c.titulo)) ? [] :
      (e.c.preguntas.indexOf(preferida) >= 0 ? [preferida] : []).concat(e.c.preguntas);
    const q = candidatas.find(p => {
      const r = buscador.responder(p, { video: e.v.n });
      return r.nivel !== 'ninguno' && r.resultados[0] && r.resultados[0].cap === id;
    }) || '';
    memoria.set(llave, q);
    return q;
  }
  function chipsDeVideo(v) {
    const posibles = v.capitulos.map(c => preguntaDe(c.id)).filter(Boolean);
    const cuantas = Math.min(3, posibles.length);
    return ['¿Qué sigue?', '¿De qué trata este video?'].concat(Array.from({ length: cuantas }, (_, i) => posibles[Math.floor(i * posibles.length / cuantas)]));
  }
  const yaPreguntado = q => conversacion.some(t => igual(t.pregunta) === igual(q));

  /* Con coincidencia parcial se ofrece una pregunta concreta por cada capítulo cercano. */
  function opcionesDe(turno) {
    const r = turno.respuesta;
    if (r.nivel !== 'parcial') return [];
    return r.resultados.map(x => preguntaDe(x.cap, x.porque)).filter((q, i, l) => q && l.indexOf(q) === i && !yaPreguntado(q));
  }
  /* Si el asistente no propone seguimientos, salen de los capítulos que siguen al primer resultado. */
  function seguimientosDe(turno) {
    const r = turno.respuesta, opciones = opcionesDe(turno);
    if (r.sugerencias.length) return r.sugerencias.filter(q => igual(q) !== igual(turno.pregunta) && !opciones.some(o => igual(o) === igual(q)));
    if (opciones.length) return [];
    const primero = r.resultados[0] && CAPITULOS.get(r.resultados[0].cap);
    if (!primero) return CHIPS.filter(q => !yaPreguntado(q)).slice(0, 3);
    const caps = primero.v.capitulos, i = caps.indexOf(primero.c);
    return caps.slice(i + 1).concat(caps.slice(0, i)).map(c => preguntaDe(c.id)).filter(q => q && !yaPreguntado(q)).slice(0, 3);
  }

  /* Partes de una respuesta que comparten la portada y el panel junto al video. */
  function refieres(turno) {
    const opciones = opcionesDe(turno);
    return opciones.length > 0 && h('div', { class: 'refieres' }, h('p', {}, '¿Te refieres a...?'), h('div', { class: 'sugerencias', role: 'group', 'aria-label': '¿Te refieres a alguna de estas preguntas?' }, opciones.map(chip)));
  }
  function botonSiguiente(turno, i) {
    const s = turno.respuesta.siguiente;
    return !!s && h('button', { class: 'seguir-capitulo', type: 'button', 'data-cap': s.cap, 'data-foco': i + ':siguiente', onclick: () => irAMinuto(s.n, s.cap) },
      h('b', {}, 'Siguiente capítulo'), h('span', {}, s.titulo + ' · Video ' + s.n + ' · minuto ' + minuto(s.t)));
  }
  function valoracion(turno) {
    if (!turno.respuesta.resultados.length) return false;
    if (turno.valoracion === 'si') return h('p', { class: 'gracias', tabindex: '-1' }, 'Gracias por contarlo.');
    if (turno.valoracion === 'no') return false;
    return h('div', { class: 'valorar', role: 'group', 'aria-label': 'Valora la respuesta' },
      h('button', { type: 'button', 'data-foco': 'si', onclick: () => valorar(turno, 'si') }, 'Me sirvió'),
      h('button', { type: 'button', 'data-foco': 'no', onclick: () => valorar(turno, 'no') }, 'No era eso'));
  }
  /* El botón de siguiente queda en su turno. Las opciones y la valoración, solo en el último. */
  const cierreDe = (turno, i) => {
    const ultimo = i === conversacion.length - 1;
    return [botonSiguiente(turno, i), ultimo && refieres(turno), ultimo && valoracion(turno)].filter(Boolean);
  };

  const elementoTurno = i => $((actual ? '#charla' : '#hilo') + ' [data-turno="' + i + '"]');
  function mostrarUltimo() {
    const i = conversacion.length - 1, e = elementoTurno(i); if (!e) return;
    if (actual) { const caja = $('#charla'); caja.scrollTop += e.getBoundingClientRect().top - caja.getBoundingClientRect().top - 4; return; }
    if (i > 0) e.scrollIntoView({ block: 'start' });
  }
  /* Si al redibujar desaparece el control enfocado, el foco no vuelve al comienzo de la página. */
  function conservandoFoco(caja, dibujar) {
    const activo = document.activeElement, dentro = activo && caja.contains(activo);
    const turno = dentro && activo.closest('[data-turno]'), marca = dentro && activo.getAttribute('data-foco');
    dibujar();
    if (!dentro || activo.isConnected) return;
    const mismo = marca && Array.from(caja.querySelectorAll('[data-foco]')).find(e => e.getAttribute('data-foco') === marca);
    enfocar(mismo || (turno && caja.querySelector('[data-turno="' + turno.getAttribute('data-turno') + '"]')) || campoActual());
  }
  function pintarConversacion() { pintarPortada(); pintarCharla(); }

  /* Con una respuesta directa, el asistente contesta con lo que dice el capítulo y después muestra dónde verlo. */
  function respuestaCorta(r) {
    if (!r || r.nivel !== 'directo' || !r.resultados.length || /^Son dos temas/.test(r.texto)) return '';
    const d = CAPITULOS.get(r.resultados[0].cap);
    return (d && d.c.respuesta) || '';
  }
  /* Video en un reproductor ajeno (YouTube o Vimeo), miniatura incluida. */
  function externoDe(n) {
    const url = String((CONFIG.videos || {})[n] || ''), y = idYouTube(url), m = idVimeo(url);
    const propia = (CONFIG.miniaturas || {})[n] || '';
    if (y) return { tipo: 'youtube', id: y, mini: 'https://i.ytimg.com/vi/' + y + '/mqdefault.jpg', grande: 'https://i.ytimg.com/vi/' + y + '/maxresdefault.jpg', respaldo: 'https://i.ytimg.com/vi/' + y + '/hqdefault.jpg',
      clip: (t, fin) => 'https://www.youtube-nocookie.com/embed/' + y + '?start=' + t + (fin ? '&end=' + fin : '') + '&autoplay=1&rel=0&playsinline=1&modestbranding=1&hl=es' };
    if (m) return { tipo: 'vimeo', id: m.id, clave: m.clave, mini: propia, grande: propia, respaldo: '',
      clip: t => urlVimeo(m) + '&autoplay=1#t=' + t + 's' };
    return null;
  }
  function clip(x, i, principal) {
    const d = CAPITULOS.get(x.cap), fin = d && d.c.fin, ext = externoDe(x.n);
    const marco = h('div', { class: 'clip-marco' });
    const mirar = ext && principal && h('button', { class: 'boton claro chico', type: 'button', 'data-foco': i + ':aqui', 'aria-expanded': 'false', onclick: e => {
      const b = e.currentTarget, abierto = b.getAttribute('aria-expanded') === 'true';
      b.setAttribute('aria-expanded', String(!abierto)); b.textContent = abierto ? 'Ver aquí' : 'Cerrar';
      marco.replaceChildren(); marco.hidden = abierto;
      if (!abierto) marco.append(h('iframe', { src: ext.clip(Math.floor(x.t), fin ? Math.ceil(fin) : 0),
        title: x.titulo, allow: 'autoplay; encrypted-media; picture-in-picture; fullscreen', allowfullscreen: true, loading: 'lazy' }));
    } }, 'Ver aquí');
    marco.hidden = true;
    const miniatura = ext && ext.mini ? h('img', { class: 'clip-img', src: ext.mini, alt: '', loading: 'lazy' }) : h('span', { class: 'clip-img vacio' }, icono('play', 18));
    return h('li', { class: 'recomendado' + (principal ? ' principal' : '') },
      h('div', { class: 'clip-fila' },
        principal ? h('span', { class: 'clip-mini', 'aria-hidden': 'true' }, miniatura, h('span', { class: 'clip-min' }, minuto(x.t))) : h('span', { class: 'orden', 'aria-hidden': 'true' }, minuto(x.t)),
        h('span', { class: 'cuerpo' }, h('b', {}, x.titulo), h('span', {}, 'Video ' + x.n + ' · ' + x.video + ' · minuto ' + minuto(x.t) + (fin && principal ? ' a ' + minuto(fin) : ''))),
        h('span', { class: 'acciones' },
          h('button', { class: 'boton chico', type: 'button', 'data-cap': x.cap, 'data-foco': i + ':' + x.cap, 'aria-label': 'Ver en ' + minuto(x.t) + ', ' + x.titulo, onclick: () => irAMinuto(x.n, x.cap) }, 'Ver en ' + minuto(x.t)),
          mirar)),
      marco);
  }

  /* Portada */
  function turnoPortada(turno, i) {
    const r = turno.respuesta;
    const li = h('li', { class: 'turno', 'data-turno': i, tabindex: '-1', 'data-nivel': r && r.nivel },
      h('p', { class: 'tuya' }, h('span', { class: 'oculto' }, 'Preguntaste: '), turno.pregunta));
    if (!r) { li.append(h('p', { class: 'dice pensando' }, 'Buscando en los videos…')); return li; }
    const corta = respuestaCorta(r);
    li.append(h('div', { class: 'quien', 'aria-hidden': 'true' }, h('span', { class: 'punto' }), 'Asistente'));
    li.append(h('p', { class: 'dice' + (corta ? ' directa' : '') }, corta || r.texto));
    if (r.resultados.length) {
      const [primero, ...otros] = r.resultados;
      li.append(h('ol', { class: 'recomendados' }, clip(primero, i, true)));
      if (otros.length) li.append(h('p', { class: 'tambien' }, 'También te puede servir'), h('ol', { class: 'recomendados otros' }, otros.map(x => clip(x, i, false))));
    }
    cierreDe(turno, i).forEach(e => li.append(e));
    return li;
  }
  function pintarPortada() {
    const caja = $('#respuesta'); if (!caja) return;
    const hay = conversacion.length > 0, ultimo = conversacion[conversacion.length - 1];
    $('#arranque').hidden = hay;
    $('#asistente').classList.toggle('conversando', hay);
    caja.hidden = !hay;
    conservandoFoco(caja, () => {
      $('#hilo').replaceChildren(...conversacion.map(turnoPortada));
      const lista = ultimo && ultimo.respuesta ? seguimientosDe(ultimo) : [];
      $('#seguimiento').replaceChildren(...lista.map(chip));
      $('#seguimiento').hidden = !lista.length;
    });
  }
  const botonNueva = () => h('button', { class: 'nueva boton claro chico', type: 'button', onclick: nuevaConversacion }, 'Nueva conversación');

  function tarjeta(v) {
    if (v.estado !== 'listo') {
      return h('li', {}, h('div', { class: 'tarjeta espera' },
        h('div', { class: 'arriba' }, h('span', { class: 'num' }, String(v.n).padStart(2, '0')), h('span', { class: 'etiqueta espera' }, 'En preparación')),
        h('h3', {}, 'Video ' + v.n), h('p', {}, 'Aparece aquí cuando termine la edición.')));
    }
    const a = avanceDe(v), c = cubierto(v), num = String(v.n).padStart(2, '0');
    const estado = a.visto ? 'Visto' : (c > 0.02 ? 'En curso' : '');
    return h('li', {}, h('a', { class: 'tarjeta' + (a.visto ? ' vista' : ''), href: '#video=' + v.n },
      portada(v, num, a.visto, Math.round((a.visto ? 1 : c) * 100)),
      h('span', { class: 'info' },
        h('span', { class: 'etiqueta' + (a.visto ? ' ok' : c > 0.02 ? ' curso' : '') }, 'Video ' + num + ' · ' + (estado || v.grupo)),
        h('h3', {}, v.titulo), h('p', {}, v.resumen),
        h('span', { class: 'datos' }, v.capitulos.length + ' capítulos', h('span', { class: 'ver' }, a.visto ? 'Repasar' : c > 0.02 ? 'Seguir' : 'Ver', icono('flecha', 14))))));
  }
  /* Miniatura del video. Sin miniatura, una portada con el número. */
  function portada(v, num, visto, pct) {
    const ext = externoDe(v.n);
    const img = ext && ext.grande ? h('img', { src: ext.grande, alt: '', loading: 'lazy', decoding: 'async',
      onerror: e => { const i = e.currentTarget; if (ext.respaldo && i.src !== ext.respaldo) i.src = ext.respaldo; } }) : h('span', { class: 'portada-num' }, num);
    return h('span', { class: 'portada' + (ext && ext.grande ? '' : ' sin-imagen'), 'aria-hidden': 'true' }, img,
      h('span', { class: 'dur' }, minuto(v.duracion)),
      visto && h('span', { class: 'hecho' }, icono('check', 14)),
      h('span', { class: 'jugar' }, icono('play', 18)),
      pct > 0 && h('span', { class: 'prog' }, h('i', { style: 'width:' + pct + '%' })));
  }

  let filtroGrupo = '';
  function pintarRejilla(grupos) {
    const caja = $('#rejilla'); if (!caja) return;
    const lista = grupos.filter(g => !filtroGrupo || g.nombre === filtroGrupo).reduce((t, g) => t.concat(g.videos), []);
    caja.replaceChildren(...lista.map(tarjeta));
    document.querySelectorAll('#filtros button').forEach(b => b.setAttribute('aria-pressed', String((b.dataset.g || '') === filtroGrupo)));
  }
  function continuar() {
    let mejor = null;
    LISTOS.forEach(v => { const a = avanceDe(v); if (!a.visto && a.pos > 5 && a.pos < v.duracion - 10 && a.ult && (!mejor || a.ult > mejor.a.ult)) mejor = { v: v, a: a }; });
    if (!mejor) return null;
    const c = capituloEn(mejor.v, mejor.a.pos);
    const yt = ytDe(mejor.v.n);
    return h('a', { class: 'continuar', href: '#video=' + mejor.v.n },
      yt ? h('span', { class: 'continuar-img', 'aria-hidden': 'true' }, h('img', { src: 'https://i.ytimg.com/vi/' + yt + '/mqdefault.jpg', alt: '' }), h('span', { class: 'prog' }, h('i', { style: 'width:' + Math.round(mejor.a.pos / mejor.v.duracion * 100) + '%' }))) : h('span', { class: 'play' }, icono('play', 16)),
      h('span', { class: 'texto' }, h('small', {}, 'Continúa donde ibas'), h('b', {}, 'Video ' + mejor.v.n + ' · ' + mejor.v.titulo), h('span', {}, 'Minuto ' + minuto(mejor.a.pos) + ' · ' + c.titulo)),
      h('span', { class: 'boton claro chico' }, 'Seguir viendo'));
  }

  function pintarInicio(r) {
    actual = null;
    document.title = 'Academia Copilot · Allianz';
    const n = vistos().length;
    const grupos = [];
    LISTOS.forEach(v => { let g = grupos.find(x => x.nombre === v.grupo); if (!g) grupos.push(g = { nombre: v.grupo, videos: [] }); g.videos.push(v); });
    const espera = TODOS.filter(v => v.estado !== 'listo');
    if (espera.length) grupos.push({ nombre: 'En preparación', videos: espera });
    const minutos = Math.round(LISTOS.reduce((s, v) => s + v.duracion, 0) / 60);
    const capitulos = LISTOS.reduce((s, v) => s + v.capitulos.length, 0);

    principal.replaceChildren(
      h('section', { id: 'asistente', class: 'ancho heroe' },
        h('div', { class: 'estado' }, h('i', {}), h('span', { id: 'modo' }, textoModo())),
        h('h1', {}, '¿Qué quieres hacer hoy con Copilot?'),
        h('p', {}, 'Cuéntalo con tus palabras. Te llevo al video y al minuto donde se muestra.'),
        h('div', { id: 'arranque', class: 'arranque' },
          formulario('q', 'Por ejemplo, preparar la reunión de mañana'),
          h('div', { class: 'sugerencias', role: 'group', 'aria-label': 'Ejemplos' }, CHIPS.map(chip))),
        h('section', { id: 'respuesta', class: 'respuesta', 'aria-labelledby': 'titulo-charla', hidden: true },
          h('div', { class: 'respuesta-cabeza' }, h('h2', { id: 'titulo-charla' }, 'Tu conversación'), botonNueva()),
          h('ol', { id: 'hilo', class: 'hilo' }),
          h('div', { id: 'seguimiento', class: 'sugerencias', role: 'group', 'aria-label': 'Preguntas para seguir' }),
          formulario('qs', 'Sigue preguntando'))),
      h('section', { id: 'videos', class: 'ancho bloque' },
        h('div', { class: 'bib-cabeza' },
          h('div', {}, h('h2', {}, 'Biblioteca'), h('p', {}, 'Videos cortos por tema. Cada uno abre en el minuto que necesitas.')),
          h('div', { class: 'avance' }, h('div', { class: 'barra', role: 'progressbar', 'aria-label': 'Videos vistos', 'aria-valuemin': '0', 'aria-valuemax': LISTOS.length, 'aria-valuenow': n }, h('i', { style: 'width:' + (n / LISTOS.length * 100) + '%' })),
            h('p', {}, n + ' de ' + LISTOS.length + ' videos vistos'))),
        continuar(),
        h('div', { id: 'filtros', class: 'filtros', role: 'group', 'aria-label': 'Filtrar por tema' },
          [{ nombre: 'Todos', g: '' }].concat(grupos.map(g => ({ nombre: g.nombre, g: g.nombre }))).map(f => h('button', { type: 'button', class: 'chip', 'data-g': f.g, 'aria-pressed': 'false', onclick: () => { filtroGrupo = f.g; pintarRejilla(grupos); } }, f.nombre))),
        h('ul', { id: 'rejilla', class: 'rejilla' })),
      h('section', { id: 'formacion', class: 'ancho bloque' },
        h('div', { class: 'sobre' }, 'La formación'),
        h('h2', {}, 'Ocho horas para usar Copilot en tu puesto de trabajo, sin saber programar.'),
        h('p', { class: 'entrada' }, 'Va dirigida a equipos de negocio y soporte sin perfil técnico. Los videos acompañan las clases y sirven de consulta después, hayas asistido o no.'),
        h('ul', { class: 'cifras' }, [['8 h', 'en 4 clases de 2 horas'], [String(capitulos), 'capítulos que puedes abrir directamente'], [minutos + ' min', 'de video listos para consultar']].map(c => h('li', {}, h('b', {}, c[0]), h('span', {}, c[1])))),
        h('ol', { class: 'clases' }, CLASES.map((c, i) => h('li', {}, h('div', { class: 'sobre' }, 'Clase ' + (i + 1) + ' · 2 h'), h('h3', {}, c[0]), h('p', {}, c[1]))))));
    filtroGrupo = '';
    pintarRejilla(grupos);
    pintarPortada();
    if (r.pregunta && !yaPreguntado(r.pregunta.trim().slice(0, 400))) preguntar(r.pregunta);
    if (r.ancla) $('#' + r.ancla).scrollIntoView(); else window.scrollTo({ top: 0, behavior: 'auto' });
  }
  const textoModo = () => (asistente.proveedor() === 'local' ? 'Asistente de búsqueda en tu navegador' : 'Asistente con modelo de lenguaje');

  /* Video */
  const locales = {};
  let infoLocal = null;
  async function consultarLocal() {
    if (!/^https?:$/.test(location.protocol) || !ENLOCAL) return null;
    try {
      const r = await fetch('api/local', { cache: 'no-store' });
      if (!r.ok) return null;
      infoLocal = await r.json();
      if (infoLocal.ia) asistente.usarProxyLocal('api/asistente');
    } catch (e) { infoLocal = null; }
    return infoLocal;
  }
  const subtitulosDe = url => /\.(mp4|m4v|mov|webm)(?=$|[?#])/i.test(url) ? url.replace(/\.(mp4|m4v|mov|webm)(?=$|[?#])/i, '.vtt') : '';

  /* YouTube (no listado). Acepta youtu.be/ID, watch?v=ID, embed/ID y shorts/ID. */
  const idYouTube = url => { const m = String(url).match(/^https?:\/\/(?:www\.|m\.)?(?:youtu\.be\/|youtube(?:-nocookie)?\.com\/(?:watch\?(?:[^#]*&)?v=|embed\/|shorts\/))([\w-]{11})(?![\w-])/); return m ? m[1] : ''; };
  /* Vimeo. Acepta vimeo.com/ID, vimeo.com/ID/CLAVE (no listado) y player.vimeo.com/video/ID?h=CLAVE. */
  const idVimeo = url => { const m = String(url).match(/^https?:\/\/(?:www\.|player\.)?vimeo\.com\/(?:video\/)?(\d+)(?:\/([0-9a-f]+))?(?=$|[/?#])/i);
    if (!m) return null; const q = String(url).match(/[?&]h=([0-9a-f]+)/i); return { id: Number(m[1]), clave: m[2] || (q ? q[1] : '') }; };
  const urlVimeo = m => 'https://player.vimeo.com/video/' + m.id + '?dnt=1&playsinline=1' + (m.clave ? '&h=' + m.clave : '');
  let vmCarga = null;
  const cargarVimeo = () => {
    if (window.Vimeo && window.Vimeo.Player) return Promise.resolve();
    if (vmCarga) return vmCarga;
    vmCarga = new Promise((ok, mal) => {
      const sc = document.createElement('script'); sc.src = 'https://player.vimeo.com/api/player.js';
      sc.onload = ok; sc.onerror = () => { vmCarga = null; sc.remove(); mal(new Error('vimeo')); };
      document.head.appendChild(sc);
    });
    return vmCarga;
  };
  let yt = null, ytCarga = null; /* yt: reproductor externo activo, de YouTube o de Vimeo */
  const cargarYouTube = () => {
    if (window.YT && window.YT.Player) return Promise.resolve();
    if (ytCarga) return ytCarga;
    ytCarga = new Promise((ok, mal) => {
      const previo = window.onYouTubeIframeAPIReady;
      window.onYouTubeIframeAPIReady = () => { if (previo) previo(); ok(); };
      const sc = document.createElement('script'); sc.src = 'https://www.youtube.com/iframe_api';
      sc.onerror = () => { ytCarga = null; mal(new Error('yt')); };
      document.head.appendChild(sc);
    });
    return ytCarga;
  };
  function detenerYouTube() { if (yt) { clearInterval(yt.reloj); try { yt.p.destroy(); } catch (e) {} yt = null; } }

  /* Parte común a los dos reproductores externos: avance, capítulo actual y mensaje de error. */
  function crearExterno(marco) {
    const v = actual.v;
    const sitio = h('div', { class: 'yt-marco' }, h('div', {}));
    marco.append(sitio);
    const est = yt = { p: null, listo: false, ultimo: null };
    const falla = () => { if (yt !== est) return; marco.replaceChildren(h('div', { class: 'panel-video' }, h('b', {}, 'No se pudo cargar el video'), h('p', {}, 'Revisa tu conexión. Lo que buscas empieza en el minuto ' + minuto(actual.t) + '.'))); };
    est.ir = (t, reproducir) => { if (!est.listo) return; est.ultimo = null; est.p.seekTo(t, true); if (reproducir) est.p.playVideo(); };
    est.rate = r => { if (est.listo) { try { est.p.setPlaybackRate(r); } catch (e) {} } };
    est.pausar = () => { if (est.listo) { try { est.p.pauseVideo(); } catch (e) {} } };
    est.paso = () => {
      if (!est.listo || yt !== est || !actual || actual.v !== v) return;
      const t = est.p.getCurrentTime(); if (typeof t !== 'number') return;
      const jugando = est.p.getPlayerState() === 1;
      actual.t = t; marcar();
      if (jugando && est.ultimo != null && t >= est.ultimo && t - est.ultimo < 3) {
        const a = avanceDe(v);
        a.tramos = unir(a.tramos.concat([[Math.floor(est.ultimo), Math.ceil(t)]]));
        a.pos = Math.floor(t); a.ult = Date.now();
        const antes = a.visto;
        if (cubierto(v) >= 0.9) a.visto = true;
        if (a.visto && !antes) { pintarVisto(); avisar('Video marcado como visto'); ultimoGuardado = 0; }
        if (Date.now() - ultimoGuardado > 4000) { ultimoGuardado = Date.now(); grabar(); }
      }
      est.ultimo = jugando ? t : null;
    };
    return { est: est, sitio: sitio, falla: falla };
  }

  function crearYouTube(marco, id) {
    const { est, sitio, falla } = crearExterno(marco);
    cargarYouTube().then(() => {
      if (yt !== est) return;
      const p = actual.pendiente, ini = p ? Math.floor(p.t) : 0;
      est.p = new window.YT.Player(sitio.firstChild, {
        videoId: id, width: '100%', height: '100%',
        playerVars: { rel: 0, playsinline: 1, modestbranding: 1, hl: 'es', start: ini },
        events: {
          onReady: () => {
            est.listo = true;
            est.rate(Number($('#velocidad').value));
            est.reloj = setInterval(est.paso, 500);
            if (p) { actual.pendiente = null; if (p.reproducir) est.ir(p.t, true); }
          },
          onError: falla
        }
      });
    }).catch(falla);
  }

  function crearVimeo(marco, ref) {
    const { est, sitio, falla } = crearExterno(marco);
    cargarVimeo().then(() => {
      if (yt !== est) return;
      const marcoV = h('iframe', { src: urlVimeo(ref), title: actual.v.titulo, allow: 'autoplay; encrypted-media; picture-in-picture; fullscreen', allowfullscreen: true });
      sitio.replaceChildren(marcoV);
      const p = new window.Vimeo.Player(marcoV);
      let t = 0, jugando = false;
      const nada = () => {};
      p.on('timeupdate', d => { t = d.seconds; });
      p.on('play', () => { jugando = true; });
      ['pause', 'ended', 'bufferstart'].forEach(e => p.on(e, () => { jugando = false; }));
      p.on('bufferend', () => p.getPaused().then(x => { jugando = !x; }, nada));
      /* La misma forma que el reproductor de YouTube, para compartir el registro del avance. */
      est.p = {
        getCurrentTime: () => t,
        getPlayerState: () => (jugando ? 1 : 2),
        seekTo: x => { t = x; p.setCurrentTime(x).catch(nada); },
        playVideo: () => { p.play().catch(nada); },
        pauseVideo: () => { p.pause().catch(nada); },
        setPlaybackRate: r => { p.setPlaybackRate(r).catch(nada); },
        destroy: () => { p.destroy().catch(nada); }
      };
      p.ready().then(() => {
        if (yt !== est) return;
        est.listo = true;
        est.rate(Number($('#velocidad').value));
        est.reloj = setInterval(est.paso, 500);
        const q = actual.pendiente;
        if (q) { actual.pendiente = null; est.ir(q.t, q.reproducir); }
      }, falla);
    }).catch(falla);
  }

  function fuenteDe(v) {
    const mio = locales[v.n];
    if (mio && mio.video) return { url: mio.video, subs: mio.subs || '' };
    const publicada = String((CONFIG.videos || {})[v.n] || '').trim();
    if (publicada) return { url: publicada, subs: subtitulosDe(publicada), remota: true };
    const l = infoLocal && infoLocal.videos[v.n];
    if (!l) return { titulo: 'Video pendiente de publicación', texto: 'Mientras tanto puedes consultar los capítulos y las preguntas que responde cada uno.' };
    if (l.estado === 'listo') return { url: l.url, subs: (mio && mio.subs) || l.subtitulos || '', corte: l.corte };
    if (l.estado === 'icloud') return { titulo: 'El video está en iCloud', texto: 'Para verlo aquí, abre la carpeta en Finder, haz clic derecho sobre ' + l.archivo + ', elige Descargar ahora y vuelve a cargar esta página.' };
    if (l.estado === 'cambiando') return { titulo: 'El video se está exportando', texto: 'El archivo ' + l.archivo + ' cambió hace un momento. Vuelve a cargar la página en unos minutos.' };
    return { titulo: 'No encuentro el archivo', texto: 'Falta ' + (l.archivo || 'el corte final') + ' en la carpeta de videos.' };
  }

  function montar() {
    const v = actual.v, marco = $('#pantalla'), extra = $('#extra');
    detenerYouTube();
    const previo = $('video', marco); if (previo) { previo.pause(); previo.removeAttribute('src'); previo.load(); }
    marco.replaceChildren(); extra.replaceChildren();
    const f = fuenteDe(v);
    if (!f.url) {
      marco.append(h('div', { class: 'panel-video' }, h('b', {}, f.titulo), h('p', { id: 'espera' }), h('p', {}, f.texto)));
    } else {
      if (f.corte && f.corte !== v.corte) extra.append(h('p', { class: 'nota' }, 'Los capítulos son del corte ' + v.corte + ' y el archivo es ' + f.corte + '. Corre generar.py para actualizarlos.'));
      if (f.remota && idYouTube(f.url)) crearYouTube(marco, idYouTube(f.url));
      else if (f.remota && idVimeo(f.url)) crearVimeo(marco, idVimeo(f.url));
      else crearVideo(marco, f, !!(f.remota && /^https?:/.test(location.protocol) && new URL(f.url, location.href).origin !== location.origin), true);
    }
    if (ENLOCAL) {
      const elegir = (tipo, acepta, rotulo) => h('label', {}, rotulo, h('input', { type: 'file', accept: acepta, 'data-tipo': tipo, onchange: e => {
        const archivo = e.target.files[0]; if (!archivo) return;
        const mio = locales[v.n] = locales[v.n] || {};
        if (mio[tipo]) URL.revokeObjectURL(mio[tipo]);
        mio[tipo] = URL.createObjectURL(tipo === 'subs' ? new Blob([archivo], { type: 'text/vtt' }) : archivo);
        montar(); saltar(actual.t, false);
      } }));
      extra.append(h('details', { class: 'local', open: !!locales[v.n] }, h('summary', {}, 'Usar un archivo de este computador'),
        h('p', {}, 'El archivo no se sube a ningún lado. Corte esperado: ' + v.corte + '.'), elegir('video', 'video/*,.mov', 'Video'), elegir('subs', '.vtt', 'Subtítulos .vtt')));
    }
  }

  function crearVideo(marco, f, externo, conSubs) {
    const v = actual.v;
    const m = h('video', { controls: true, preload: 'metadata', playsinline: true, crossorigin: externo && conSubs && f.subs ? 'anonymous' : null });
    if (conSubs && f.subs) m.append(h('track', { kind: 'subtitles', srclang: 'es', label: 'Español', src: f.subs, default: CONFIG.subtitulosAlAbrir === true }));
    m.addEventListener('loadedmetadata', () => { m.playbackRate = Number($('#velocidad').value); aplicarSalto(m); });
    m.addEventListener('timeupdate', () => { if (!actual || actual.v !== v || m.readyState < 1 || m.seeking || actual.pendiente) return; actual.t = m.currentTime; marcar(); registrar(m, false); });
    ['pause', 'ended'].forEach(e => m.addEventListener(e, () => registrar(m, true)));
    m.addEventListener('error', () => {
      if (!actual || actual.v !== v || !m.isConnected) return;
      /* Un alojamiento sin permiso CORS bloquea el video entero cuando se piden subtítulos de otro dominio. */
      if (externo && conSubs && f.subs) { marco.replaceChildren(); crearVideo(marco, f, externo, false); return; }
      marco.replaceChildren(h('div', { class: 'panel-video' }, h('b', {}, 'No se pudo cargar el video'), h('p', {}, 'Revisa la dirección o el formato del archivo. Lo que buscas empieza en el minuto ' + minuto(actual.t) + '.')));
    });
    m.src = f.url;
    marco.append(m);
  }

  function aplicarSalto(m) {
    const p = actual && actual.pendiente; if (!p) return;
    actual.pendiente = null;
    m.currentTime = p.t;
    if (p.reproducir) { const r = m.play(); if (r) r.catch(() => {}); }
  }
  function saltar(t, reproducir) {
    actual.t = t;
    actual.pendiente = { t: t, reproducir: reproducir };
    if (yt) { actual.pendiente = null; if (yt.listo) yt.ir(t, reproducir); else actual.pendiente = { t: t, reproducir: reproducir }; marcar(); return; }
    const m = $('#pantalla video');
    if (m && m.readyState >= 1) aplicarSalto(m);
    marcar();
  }

  let ultimoGuardado = 0;
  function registrar(m, forzar) {
    if (!actual) return;
    const v = actual.v, a = avanceDe(v);
    if (!m.duration || Math.abs(m.duration - v.duracion) > 5) return; /* otro corte u otro archivo */
    const nuevos = [];
    for (let i = 0; i < m.played.length; i++) nuevos.push([Math.floor(m.played.start(i)), Math.ceil(m.played.end(i))]);
    a.tramos = unir(a.tramos.concat(nuevos));
    a.pos = m.ended ? 0 : Math.floor(m.currentTime); a.ult = Date.now();
    const antes = a.visto;
    if (cubierto(v) >= 0.9) a.visto = true;
    if (a.visto && !antes) { pintarVisto(); avisar('Video marcado como visto'); forzar = true; }
    if (forzar || Date.now() - ultimoGuardado > 4000) { ultimoGuardado = Date.now(); grabar(); }
  }

  function pintarVisto() {
    const b = $('#visto'); if (!b || !actual) return;
    const si = avanceDe(actual.v).visto;
    b.textContent = si ? 'Visto. Quitar la marca' : 'Marcar como visto';
    b.setAttribute('aria-pressed', si ? 'true' : 'false');
  }

  function marcar() {
    const v = actual.v, c = capituloEn(v, actual.t);
    const ahora = $('#ahora'); if (ahora) ahora.textContent = 'Minuto ' + minuto(actual.t) + ' · ' + c.titulo;
    const espera = $('#espera'); if (espera) espera.textContent = 'Lo que buscas empieza en el minuto ' + minuto(actual.t) + '.';
    document.querySelectorAll('.capitulos li').forEach(li => {
      const activo = li.dataset.id === c.id;
      li.classList.toggle('activo', activo);
      if (activo) li.firstChild.setAttribute('aria-current', 'true'); else li.firstChild.removeAttribute('aria-current');
    });
  }

  function pintarCharla() {
    const caja = $('#charla'); if (!caja || !actual) return;
    const v = actual.v, ultimo = conversacion[conversacion.length - 1];
    conservandoFoco(caja, () => {
      caja.replaceChildren(h('div', { class: 'burbuja' }, 'Pregunta algo de este video o cuéntame tu caso. Te llevo al minuto indicado.'));
      conversacion.forEach((t, i) => {
        const r = t.respuesta;
        const turno = h('div', { class: 'turno', 'data-turno': i, tabindex: '-1', 'data-nivel': r && r.nivel },
          h('div', { class: 'burbuja yo' }, h('span', { class: 'oculto' }, 'Preguntaste: '), t.pregunta));
        caja.append(turno);
        if (!r) { turno.append(h('div', { class: 'burbuja pensando' }, 'Buscando en los videos…')); return; }
        turno.append(h('div', { class: 'burbuja dice' }, respuestaCorta(r) || r.texto));
        r.resultados.forEach(x => turno.append(h('button', { type: 'button', class: 'salto', 'data-cap': x.cap, 'data-foco': i + ':' + x.cap, onclick: () => irAMinuto(x.n, x.cap) },
          h('span', { class: 'min' }, minuto(x.t)), h('span', {}, h('b', {}, x.titulo), h('small', {}, 'Video ' + x.n + ' · ' + x.video)))));
        cierreDe(t, i).forEach(e => turno.append(e));
      });
    });
    /* Tras preguntar en este video salen seguimientos. En otro caso, preguntas de sus capítulos. */
    const propio = !!ultimo && ultimo.video === v.n;
    let lista = [], seguimiento = false;
    if (!ultimo) lista = chipsDeVideo(v);
    else if (ultimo.respuesta) {
      if (propio) { lista = seguimientosDe(ultimo).slice(0, 3); seguimiento = lista.length > 0; }
      if (!seguimiento && !(propio && opcionesDe(ultimo).length)) lista = chipsDeVideo(v).filter(q => !yaPreguntado(q)).slice(0, 4);
    }
    const chips = $('#chips');
    conservandoFoco(chips, () => {
      chips.setAttribute('aria-label', seguimiento ? 'Preguntas para seguir' : 'Preguntas sobre este video');
      chips.replaceChildren(...lista.map(chip));
      chips.hidden = !lista.length;
    });
    $('.companero .nueva').hidden = !conversacion.length;
  }

  function pintarVideo(r) {
    const v = r.v;
    document.title = 'Video ' + v.n + ' · Academia Copilot';
    const volver = h('a', { class: 'volver', href: '#videos' }, '← Volver a la biblioteca');
    if (v.estado !== 'listo') {
      actual = null;
      principal.replaceChildren(h('div', { class: 'ancho' }, volver,
        h('div', { class: 'pantalla' }, h('div', { class: 'panel-video' }, h('b', {}, 'Video ' + v.n + ' en preparación'), h('p', {}, 'Aparece aquí con sus capítulos cuando termine la edición.')))));
      window.scrollTo({ top: 0, behavior: 'auto' });
      return;
    }
    const a = avanceDe(v);
    const retoma = r.t == null && !a.visto && a.pos > 5 && a.pos < v.duracion - 10;
    actual = { v: v, t: 0, pendiente: null };
    const i = LISTOS.indexOf(v), antes = LISTOS[i - 1], despues = LISTOS[i + 1];
    principal.replaceChildren(h('div', { class: 'ancho' }, volver, h('div', { class: 'dos' },
      h('div', {},
        h('div', { id: 'pantalla', class: 'pantalla' }),
        h('p', { id: 'ahora', class: 'ahora' }),
        h('div', { id: 'extra' }),
        h('div', { class: 'ficha' }, h('div', { class: 'sobre' }, 'Video ' + v.n + ' · ' + v.grupo + ' · ' + minuto(v.duracion)), h('h1', {}, v.titulo), h('p', {}, v.resumen)),
        h('div', { class: 'acciones' },
          h('button', { id: 'visto', class: 'boton', type: 'button', onclick: () => { const x = avanceDe(v); x.visto = !x.visto; if (!x.visto) x.tramos = []; grabar(); pintarVisto(); } }),
          h('button', { id: 'compartir', class: 'boton claro', type: 'button', onclick: () => copiar(base() + '#video=' + v.n + '&t=' + Math.floor(actual.t)) }, 'Copiar enlace a este minuto'),
          h('label', {}, 'Velocidad', h('select', { id: 'velocidad', onchange: e => { if (yt) yt.rate(Number(e.target.value)); const m = $('#pantalla video'); if (m) m.playbackRate = Number(e.target.value); } },
            ['1', '1.25', '1.5', '2'].map(x => h('option', { value: x }, x + 'x'))))),
        h('h2', { class: 'titulo-lista' }, 'Capítulos'),
        h('ol', { class: 'capitulos' }, v.capitulos.map(c => h('li', { 'data-id': c.id },
          h('button', { class: 'ir', type: 'button', onclick: () => { irAMinuto(v.n, c.id); } },
            h('time', {}, minuto(c.inicio)), h('span', {}, h('b', {}, c.titulo), c.preguntas.map(q => h('span', {}, q)))),
          h('button', { class: 'icono', type: 'button', 'aria-label': 'Copiar enlace al capítulo ' + c.titulo, title: 'Copiar enlace', onclick: () => copiar(base() + '#video=' + v.n + '&cap=' + c.id) }, icono('enlace', 18))))),
        h('div', { class: 'navegar' }, antes && h('a', { class: 'boton claro', href: '#video=' + antes.n }, '← Video ' + antes.n), despues && h('a', { class: 'boton claro', href: '#video=' + despues.n }, 'Siguiente: ' + despues.titulo + ' →'))),
      h('aside', { class: 'companero', 'aria-label': 'Asistente' },
        h('div', { class: 'companero-cabeza' }, h('h2', {}, 'Asistente'), botonNueva(), h('p', { class: 'sub', id: 'modo' }, textoModo())),
        h('div', { id: 'charla', class: 'charla', role: 'region', tabindex: '0', 'aria-label': 'Conversación' }),
        h('div', { id: 'chips', class: 'sugerencias', role: 'group' }),
        formulario('qv', 'Pregunta algo')))));
    pintarCharla(); pintarVisto(); montar();
    if (conversacion.length) mostrarUltimo();
    const reproducir = reproducirAlLlegar; reproducirAlLlegar = false;
    saltar(r.t != null ? r.t : (retoma ? a.pos : 0), reproducir);
    if (retoma) avisar('Sigues en el minuto ' + minuto(a.pos));
    window.scrollTo({ top: 0, behavior: 'auto' });
    /* Quien llega desde un botón de la conversación queda situado en el título del video. */
    if (reproducir) { const t = $('.ficha h1'); t.setAttribute('tabindex', '-1'); enfocar(t); }
  }

  function enrutar() {
    const r = leerRuta(location.hash);
    if (actual) { if (yt) yt.pausar(); const m = $('#pantalla video'); if (m && !(r.vista === 'video' && r.v === actual.v)) { registrar(m, true); m.pause(); } }
    if (r.vista === 'video') {
      if (actual && actual.v === r.v) { if (r.t != null) saltar(r.t, reproducirAlLlegar); reproducirAlLlegar = false; return; }
      pintarVideo(r);
    } else {
      reproducirAlLlegar = false;
      pintarInicio(r);
      if (r.falta) avisar('Ese video no está en la biblioteca');
    }
  }

  /* Un enlace a la sección que ya está en la dirección no dispara hashchange. */
  document.addEventListener('click', e => {
    const a = e.target.closest('a[href^="#"]');
    if (!a) return;
    const destino = a.getAttribute('href');
    if (destino === '#contenido') { e.preventDefault(); principal.focus(); return; }
    if (destino === location.hash || (destino === '#' && !location.hash)) { e.preventDefault(); const s = destino.length > 1 && $(destino); if (s) s.scrollIntoView(); else window.scrollTo(0, 0); }
  });
  window.addEventListener('hashchange', enrutar);
  window.addEventListener('pagehide', () => { const m = actual && $('#pantalla video'); if (m) registrar(m, true); });

  restaurar();
  consultarLocal().then(enrutar);
})();
