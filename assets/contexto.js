/* Preguntas que dependen de lo conversado o de lo que se está viendo.
   Contexto.resolver(pregunta, contexto, buscador, datos) devuelve una respuesta o null.
   Con null responde el buscador. Es una función síncrona, sin red y sin tocar la página.
   contexto = { video, t, capitulo, vistos, historial: [{ pregunta, ids, nivel }] } */
(function (raiz) {
  'use strict';

  /* Frases completas que solo se entienden con contexto. Se comparan contra toda la pregunta,
     así una pregunta que además nombra un tema sigue su camino al buscador. */
  const POSICION = /^(en )?(que|cual) (capitulo|parte|minuto|seccion|video) (es este |)(voy|estoy|vamos|estamos|estoy viendo)$|^(por )?donde (voy|vamos|estoy)$|^que (capitulo|parte) es (este|esta)$|^que estoy viendo$/;
  const SIGUE = /^(que (sigue|viene)( (despues|ahora|luego|aqui))?( de (esto|eso|este capitulo|esta parte))?|que veo (despues|ahora|luego)|(despues|luego)( que( (sigue|viene|veo))?)?|(ahora )?que (mas )?sigue|ahora que( (veo|hago))?|(el )?(siguiente|proximo)( capitulo| tema| paso)?|(la )?(siguiente|proxima) parte|sigamos|continua|continuemos)$/;
  const RETROCEDE = /^((ir|volver|vuelve|regresa) al )?(el )?(capitulo anterior|anterior capitulo)$/;
  const MAS = /^((explicame|cuentame|dime|muestrame|ensename) )?((un poco|algo) )?mas( (detalles?|informacion|a fondo|despacio|sobre (eso|esto|el tema|ese tema)|de (eso|esto|ese tema)))?$|^(amplia|ampliame|profundiza|detalla|detallame)( (eso|esto|mas))?$|^(quiero|necesito|puedo) (saber|ver|aprender) mas( (de|sobre) (eso|esto|el tema|ese tema))?$|^(mas )?detalles$|^no (lo |la )?(entendi|entiendo)( bien| nada| eso)?$/;
  const REPITE = /^(repite|repitelo|repitemelo|repiteme|repetir|otra vez|de nuevo|(me )?(lo )?puedes repetir(lo)?)( (eso|lo anterior|lo de antes))?( otra vez| de nuevo)?$|^(muestrame|dame|ver) (otra vez |de nuevo )?(eso|lo anterior|lo de antes)( otra vez| de nuevo)?$|^(en )?(donde|cual) (estaba|era|quedo) (lo anterior|lo de antes|lo otro|eso|el anterior|el video anterior|el capitulo anterior|el video|el capitulo|el minuto)$|^((volver|vuelve|volvamos|regresa|regresemos) a )?(lo anterior|lo de antes)$|^(volver|vuelve|regresa) al anterior$|^que me (dijiste|mostraste)( antes)?$/;
  const RECHAZO = /^(no )?(no )?(era|es) (eso|esto|ese|esa)( lo que (busco|buscaba|necesito|queria|pregunte))?$|^no (era|es) lo que (busco|buscaba|necesito|queria|pregunte)$|^(eso |esto |ese |no )?no (me )?(sirve|sirvio|ayuda|ayudo)( eso)?$|^(eso|asi) no$|^ninguno( de (esos|estos))?( me sirve)?$|^((dame|hay|tienes|muestrame|busca|quiero|necesito) )?(otra|otro|otras|otros)( (opcion|opciones|alternativa|alternativas|capitulo|respuesta|forma|manera|video))?( (distinta|distinto|diferente))?$|^(hay )?(algo|alguna) (distinto|diferente|otra opcion)$|^tampoco( (era|es)( eso)?)?$|^te equivocaste$/;
  const CORRIGE = /^no (?:(?:era|es) eso )?(?:me referia a|me refiero a|hablaba de|hablo de|quise decir|yo decia) (.+)$/;

  /* Herramientas entre las que se puede saltar sin cambiar de tema. */
  const HERRAMIENTAS = [
    { nombre: 'Word', marca: /\bword\b/g },
    { nombre: 'Teams', marca: /\bteams\b/g },
    { nombre: 'Excel', marca: /\bexcel\b/g },
    { nombre: 'PowerPoint', marca: /\b(power ?point|ppt)\b/g },
    { nombre: 'Outlook', marca: /\boutlook\b/g },
    { nombre: 'OneNote', marca: /\bone ?note\b/g },
    { nombre: 'OneDrive', marca: /\bone ?drive\b/g },
    { nombre: 'SharePoint', marca: /\bshare ?point\b/g },
    { nombre: 'Planner', marca: /\bplanner\b/g },
    { nombre: 'el celular', marca: /\b(celular|movil|telefono|iphone|android)\b/g }
  ];
  const RELLENO = new Set(('y pero entonces ahora ok bueno vale en con desde para dentro de el la los las mi un una que tal como se puede puedo ' +
    'hace hago hacer seria es lo mismo tambien si fuera eso esto funciona copilot app aplicacion version por favor').split(' '));
  const GENERICAS = new Set(('copilot donde esta estan encuentro uso usar utilizo abro entro hay boton premium dentro').split(' '));

  /* Temas con casa propia. Si la pregunta nombra uno que no vive en el video del que se venía, cambió de tema. */
  const PROPIOS = [
    [/\bcuadern\w*/, [7]], [/\bagentes?\b/, [9, 6]], [/\btareas? programad\w+|\bprogram(o|ar|a) una tarea\b/, [8]],
    [/\bfacilitator\b|\bfacilitador\b|\bactas?\b|\bminutas?\b/, [4, 3]], [/\breunion\w*|\bjunta\b/, [3, 4]],
    [/\bmemoria\b/, [6, 5]], [/\bhabilidad\w*|\bskills?\b/, [6, 9, 10]], [/\bprompts?\b/, [5, 2, 6]],
    [/\blicencia\b/, [1, 5]], [/\bword\b/, [10, 1, 4, 6]], [/\bteams\b/, [3, 1]], [/\bexcel\b/, [5, 1]],
    [/\bpower ?point\b/, [1]], [/\b(celular|movil|telefono|iphone)\b/, [1]], [/\bplanner\b/, [3, 4]], [/\bgmail\b|\bzoom\b/, [5]]
  ];
  const INICIO = /^((ok|okey|vale|bueno|listo|perfecto|genial|gracias|y|pero|entonces|oye|ademas|tambien) )+/;
  const FINAL = /( (por favor|porfa|porfavor|gracias|entonces|pues))+$/;
  const ELIPSIS = /^((ok|vale|bueno|listo|perfecto) )?(y|pero|entonces|ademas|tambien) /;
  const LUGAR = /\b(ahi|alli|alla|en ese|en esa|con eso|con ese|con esa|sobre eso|de eso|a eso)\b/g;
  const PRONOMBRE = /\b(como|donde|puedo|se puede) (lo|la|los|las) \w+(o|amos|emos|imos)\b|\b(puedo|puede|podemos|quiero|necesito) \w+(ar|er|ir)(lo|la|los|las)\b/;

  const minuto = s => raiz.Buscador.minuto(s);
  const normal = s => raiz.Buscador.plano(s || '').replace(/[^a-z0-9]+/g, ' ').trim();
  const recortar = t => t.replace(INICIO, '').replace(FINAL, '').trim();
  const esIntro = c => /^introduccion/.test(normal(c.titulo));
  const esCierre = c => /^cierre/.test(normal(c.titulo));
  const sinMarca = (t, marca) => t.replace(new RegExp(marca.source, 'g'), ' ').replace(/\s+/g, ' ').trim();
  const nombra = (texto, h) => new RegExp(h.marca.source).test(texto);

  const memo = new WeakMap();
  function indice(datos) {
    let x = memo.get(datos);
    if (x) return x;
    const videos = datos.videos.filter(v => v.estado === 'listo' && v.capitulos && v.capitulos.length);
    const caps = new Map();
    videos.forEach(v => v.capitulos.forEach((c, i) => caps.set(c.id, { v: v, c: c, i: i })));
    /* Una parte del catálogo conserva todo el vocabulario. Sin esto, una palabra válida que falta en esa
       parte se tomaría por error de digitación y se cambiaría por otra. */
    const palabras = [];
    videos.forEach(v => v.capitulos.forEach(c => palabras.push(v.titulo, c.titulo, c.preguntas.join(' '), (c.claves || []).join(' '), (c.terminos || []).join(' '))));
    const vocabulario = { n: 0, estado: 'listo', titulo: '', resumen: '', capitulos: [{ id: '', titulo: 'Cierre', inicio: 0, preguntas: [], claves: [], terminos: [palabras.join(' ')] }] };
    x = { videos: videos, caps: caps, subs: new Map(), vocabulario: vocabulario };
    memo.set(datos, x);
    return x;
  }
  /* Buscador limitado a una parte de los capítulos. */
  function parte(ix, clave, filtro) {
    let b = ix.subs.get(clave);
    if (b !== undefined) return b;
    const videos = ix.videos.map(v => Object.assign({}, v, { capitulos: v.capitulos.filter(c => filtro(v, c)) })).filter(v => v.capitulos.length);
    if (videos.length) {
      const todo = raiz.Buscador.crear({ videos: videos.concat(ix.vocabulario) });
      b = { buscar: (q, o) => todo.buscar(q, o).filter(r => r.n) };
    } else b = null;
    ix.subs.set(clave, b);
    return b;
  }

  const ficha = (e, porque) => ({ n: e.v.n, cap: e.c.id, t: e.c.inicio, titulo: e.c.titulo, video: e.v.titulo, porque: porque || e.c.preguntas[0] || e.c.titulo });
  const deBusqueda = r => ({ n: r.n, cap: r.cap, t: r.t, titulo: r.titulo, video: r.video, porque: r.pregunta });
  const corta = e => ({ n: e.v.n, cap: e.c.id, t: e.c.inicio, titulo: e.c.titulo, video: e.v.titulo });
  function respuesta(nivel, texto, resultados, extra) {
    return Object.assign({ nivel: nivel, texto: texto, resultados: resultados || [] }, extra || {});
  }
  const donde = e => 'video ' + e.v.n + ', minuto ' + minuto(e.c.inicio) + ': ' + e.c.titulo;

  const turnos = ctx => (ctx.historial || []).filter(x => x && typeof x.pregunta === 'string');
  const mostrados = (ix, turno) => ((turno && turno.ids) || []).map(id => ix.caps.get(id)).filter(Boolean);
  /* El último turno que mostró capítulos. */
  function ultimoConCapitulos(ix, ctx) {
    const h = turnos(ctx);
    for (let i = h.length - 1; i >= 0; i--) if (mostrados(ix, h[i]).length) return h[i];
    return null;
  }
  /* Posición dentro del video abierto. */
  function actual(ix, ctx) {
    const v = ix.videos.find(x => x.n === ctx.video);
    if (!v) return null;
    let e = ctx.capitulo ? ix.caps.get(ctx.capitulo) : null;
    if (e && e.v !== v) e = null;
    if (!e && typeof ctx.t === 'number') {
      const c = v.capitulos.reduce((r, x) => (x.inicio <= ctx.t ? x : r), v.capitulos[0]);
      e = ix.caps.get(c.id);
    }
    return e;
  }
  /* De qué se venía hablando. Un turno sin capítulos que no sea un saludo corta el hilo. */
  function ancla(ix, ctx) {
    const h = turnos(ctx);
    for (let i = h.length - 1; i >= 0; i--) {
      const m = mostrados(ix, h[i]);
      if (m.length) return { caps: m, turno: h[i], indice: i };
      if (h[i].nivel !== 'charla') return null;
    }
    const e = actual(ix, ctx);
    return e ? { caps: [e], turno: null, indice: -1 } : null;
  }

  function esDependiente(pregunta) {
    const t = normal(pregunta), r = recortar(t);
    return [t, r].some(x => POSICION.test(x) || SIGUE.test(x) || RETROCEDE.test(x) || MAS.test(x) || REPITE.test(x) || RECHAZO.test(x)) ||
      t === 'no' || CORRIGE.test(t) || !!soloHerramienta(t);
  }
  /* "¿y en Word?" nombra una herramienta y nada más. */
  function soloHerramienta(t) {
    if (!/^(y|en|con|desde|para|pero|entonces|que tal|lo mismo)\b|\blo mismo\b|\btambien\b|\bse hace\b/.test(t)) return null;
    const h = HERRAMIENTAS.filter(x => nombra(t, x));
    if (h.length !== 1) return null;
    return sinMarca(t, h[0].marca).split(' ').filter(w => w && !RELLENO.has(w)).length ? null : h[0];
  }

  function enQueVoy(ix, ctx) {
    const e = actual(ix, ctx);
    if (e) {
      const sig = e.v.capitulos[e.i + 1];
      return respuesta('directo', 'Vas en el capítulo ' + (e.i + 1) + ' de ' + e.v.capitulos.length + ' del video ' + e.v.n + ': ' + e.c.titulo + '.',
        [ficha(e)], Object.assign({ sugerencias: ['¿Qué sigue?'] }, sig ? { siguiente: corta(ix.caps.get(sig.id)) } : {}));
    }
    if (ctx.video) return null;
    const u = ultimoConCapitulos(ix, ctx);
    if (!u) return respuesta('charla', 'No tienes un video abierto. Abre uno y te digo en qué capítulo vas.');
    const p = mostrados(ix, u)[0];
    return respuesta('charla', 'No tienes un video abierto. Lo último que te mostré está en el ' + donde(p) + '.', [ficha(p)]);
  }

  function otroVideo(ix, ctx, desde, antes) {
    const vistos = ctx.vistos || [];
    const v = ix.videos.find(x => x.n > desde && vistos.indexOf(x.n) < 0) || ix.videos.find(x => x.n !== desde && vistos.indexOf(x.n) < 0);
    if (!v) return respuesta('charla', antes + 'Ya viste los demás videos publicados.');
    const e = ix.caps.get(v.capitulos[0].id);
    return respuesta('ruta', antes + 'Sigue con el video ' + v.n + ', ' + v.titulo + '.', [ficha(e, v.resumen)], { siguiente: corta(e) });
  }

  function queSigue(ix, ctx) {
    let e = actual(ix, ctx);
    const abierto = !!e;
    if (!e) {
      if (ctx.video) return null;
      const h = turnos(ctx), u = h[h.length - 1];
      if (!u || u.nivel === 'ruta' || u.nivel === 'ninguno') return null;
      e = mostrados(ix, u)[0];
      if (!e) return null;
    }
    const c = e.v.capitulos[e.i + 1];
    if (c && !esCierre(c)) {
      const s = ix.caps.get(c.id);
      return respuesta('ruta', (abierto ? 'Ahora sigue el minuto ' : 'Después de lo último que te mostré viene el minuto ') + minuto(c.inicio) + ': ' + c.titulo + '.',
        [ficha(s)], { siguiente: corta(s) });
    }
    return otroVideo(ix, ctx, e.v.n, c ? 'De este video solo queda el cierre. ' : 'Aquí termina este video. ');
  }

  function capituloAnterior(ix, ctx) {
    const e = actual(ix, ctx);
    if (!e) return null;
    if (!e.i) return respuesta('charla', 'Estás en el primer capítulo de este video.', [ficha(e)]);
    const a = ix.caps.get(e.v.capitulos[e.i - 1].id);
    return respuesta('directo', 'El capítulo anterior empieza en el minuto ' + minuto(a.c.inicio) + ': ' + a.c.titulo + '.', [ficha(a)]);
  }

  function repetir(ix, ctx) {
    const u = ultimoConCapitulos(ix, ctx);
    if (!u) return respuesta('charla', 'Todavía no te he mostrado ningún capítulo. Cuéntame qué quieres hacer con Copilot.');
    const m = mostrados(ix, u);
    return respuesta('directo', 'Lo anterior está en el ' + donde(m[0]) + '.', m.slice(0, 3).map(e => ficha(e)));
  }

  function explicarMas(ix, ctx, buscador) {
    const h = turnos(ctx), a = ancla(ix, ctx);
    if (!a) return respuesta('charla', h.length ? 'No tengo un capítulo del que partir. Dime la tarea o la herramienta que te interesa.' : 'Dime sobre qué tema quieres saber más.');
    const base = a.caps[0];
    const ya = new Set([base.c.id]);
    h.forEach(x => (x.ids || []).forEach(id => ya.add(id)));
    const lista = [];
    const c = base.v.capitulos.slice(base.i + 1).find(x => !esCierre(x) && !ya.has(x.id));
    const sig = c ? ix.caps.get(c.id) : null;
    if (sig) lista.push(ficha(sig));
    buscador.buscar(base.c.preguntas.concat(base.c.titulo).join(' '), { max: 12 })
      .filter(r => !ya.has(r.cap) && !r.cierre && !esIntro(r) && r.fuertes >= 1 && (!sig || r.cap !== sig.c.id))
      .slice(0, 2).forEach(r => lista.push(deBusqueda(r)));
    if (!lista.length) return respuesta('parcial', 'No tengo más sobre esto que el ' + donde(base) + '.', [ficha(base)]);
    const texto = sig ? 'El video continúa en el minuto ' + minuto(sig.c.inicio) + ': ' + sig.c.titulo + '.' + (lista.length > 1 ? ' También te dejo capítulos relacionados.' : '')
      : 'Para ampliar, mira estos capítulos relacionados.';
    return respuesta('parcial', texto, lista.slice(0, 3), sig ? { siguiente: corta(sig) } : {});
  }

  /* La última pregunta con tema propio, mirando hacia atrás. */
  function preguntaBase(ix, ctx) {
    const h = turnos(ctx);
    for (let i = h.length - 1; i >= 0; i--) if (!esDependiente(h[i].pregunta) && h[i].nivel !== 'charla') return { turno: h[i], indice: i };
    return null;
  }

  function otraOpcion(ix, ctx) {
    const h = turnos(ctx);
    if (!ultimoConCapitulos(ix, ctx) && !h.length) return respuesta('charla', 'Cuéntame con otras palabras qué quieres hacer.');
    const base = preguntaBase(ix, ctx);
    const ya = new Set();
    h.forEach(x => (x.ids || []).forEach(id => ya.add(id)));
    let consulta = '';
    if (base) consulta = recortar(normal(base.turno.pregunta));
    else {
      const u = ultimoConCapitulos(ix, ctx);
      if (u) consulta = mostrados(ix, u)[0].c.preguntas.join(' ');
    }
    const sinTema = !consulta || (base && base.turno.nivel === 'ninguno');
    const resto = sinTema ? null : parte(ix, 'sin:' + Array.from(ya).sort().join(','), (v, c) => !ya.has(c.id) && !esCierre(c) && !esIntro(c));
    let res = resto ? resto.buscar(consulta, { max: 8 }).filter(r => r.fuertes >= 1 && r.cobertura >= 0.55) : [];
    /* Si la pregunta dependía de otra, van primero las alternativas de los videos que ya se mostraron. */
    if (base && ELIPSIS.test(normal(base.turno.pregunta))) {
      const suyos = new Set(mostrados(ix, base.turno).map(e => e.v.n));
      res.sort((a, b) => suyos.has(b.n) - suyos.has(a.n));
    }
    if (!res.length) return respuesta('ninguno', 'No tengo otra opción clara sobre eso. Cuéntalo con otras palabras o nombra la herramienta y la tarea.');
    return respuesta('parcial', (res.length > 1 ? 'Prueba con estas otras opciones. La primera' : 'Prueba con esta otra opción. Es la que') + ' está en el video ' +
      res[0].n + ', minuto ' + minuto(res[0].t) + '.', res.slice(0, 3).map(deBusqueda));
  }

  function cambiarHerramienta(ix, ctx, h) {
    const a = ancla(ix, ctx);
    if (!a) return null;
    const base = preguntaBase(ix, ctx);
    let consulta = base ? recortar(normal(base.turno.pregunta)) : a.caps[0].c.preguntas.join(' ');
    HERRAMIENTAS.forEach(x => { consulta = sinMarca(consulta, x.marca); });
    consulta = consulta.split(' ').filter(w => !GENERICAS.has(w)).join(' ');

    const delVideo = v => nombra(normal(v.titulo), h);
    const toca = (v, c) => delVideo(v) || nombra(normal([c.titulo].concat(c.preguntas, c.claves || []).join(' ')), h);
    const propio = ix.videos.some(delVideo);
    const sub = parte(ix, 'h:' + h.nombre, toca);
    if (!sub) return respuesta('ninguno', 'Los videos publicados no muestran eso en ' + h.nombre + '.');
    const sirve = r => !r.cierre && !esIntro(r) && r.fuertes >= 1 && r.cobertura >= 0.5;
    let res = consulta ? sub.buscar(consulta + ' ' + h.nombre.replace(/^el /, ''), { max: 8 }) : [];
    /* El nombre de la herramienta ayuda a ordenar, pero el tema anterior tiene que aparecer por sí solo. */
    const solo = consulta ? new Set(sub.buscar(consulta, { max: 40 }).filter(sirve).map(r => r.cap)) : new Set();
    res = res.filter(r => solo.has(r.cap));
    if (res.length) {
      const top = res[0], directo = propio && top.cobertura >= 0.68;
      return respuesta(directo ? 'directo' : 'parcial', (directo ? 'En ' + h.nombre + ' está en el ' : 'Lo más cercano en ' + h.nombre + ' está en el ') +
        'video ' + top.n + ', minuto ' + minuto(top.t) + ': ' + top.titulo + '.', res.slice(0, 3).map(deBusqueda));
    }
    const todos = [];
    ix.videos.forEach(v => v.capitulos.forEach(c => { if (toca(v, c) && !esCierre(c) && !esIntro(c)) todos.push(ix.caps.get(c.id)); }));
    todos.sort((x, y) => {
      const peso = e => (delVideo(e.v) ? 4 : 0) + (nombra(normal(e.c.preguntas.join(' ')), h) ? 2 : 0) + (/\bdonde\b/.test(normal(e.c.preguntas.join(' '))) ? 1 : 0);
      return peso(y) - peso(x);
    });
    if (!todos.length) return respuesta('ninguno', 'Los videos publicados no muestran eso en ' + h.nombre + '.');
    const aviso = consulta ? 'No encontré eso mismo en ' + h.nombre + '. ' : '';
    return respuesta('parcial', aviso + 'Esto es lo que sí se muestra, desde el video ' + todos[0].v.n + ', minuto ' + minuto(todos[0].c.inicio) + '.',
      todos.slice(0, 3).map(e => ficha(e, e.c.preguntas.find(q => nombra(normal(q), h)))));
  }

  /* "¿y cómo le subo archivos?": se busca primero dentro de los videos de los que se venía hablando. */
  function seguimiento(ix, ctx, t, buscador) {
    const conY = ELIPSIS.test(t);
    LUGAR.lastIndex = 0;
    const lugar = LUGAR.test(t), pronombre = PRONOMBRE.test(t);
    LUGAR.lastIndex = 0;
    if (!conY && !lugar && !pronombre) return null;
    const a = ancla(ix, ctx);
    if (!a) return null;
    const nucleo = recortar(t.replace(ELIPSIS, '')).replace(LUGAR, ' ').replace(/\s+/g, ' ').trim();
    if (!nucleo) return null;
    const numeros = Array.from(new Set(a.caps.map(e => e.v.n)));
    if (PROPIOS.some(p => p[0].test(nucleo) && !p[1].some(n => numeros.indexOf(n) >= 0))) return null;

    let mejor = null;
    numeros.forEach((n, orden) => {
      const sub = parte(ix, 'v:' + n, v => v.n === n);
      const res = sub.buscar(nucleo, { max: 3 }).filter(r => !r.cierre && !esIntro(r) && r.fuertes >= 1 && r.cobertura >= 0.55);
      if (!res.length) return;
      const nota = res[0].cobertura - orden * 0.15;
      if (!mejor || nota > mejor.nota) mejor = { nota: nota, res: res };
    });
    const general = buscador.buscar(nucleo, { max: 1 })[0];
    /* Otro video que cubre mucho mejor la pregunta indica que la respuesta está fuera del tema. */
    if (mejor && general && numeros.indexOf(general.n) < 0 && general.cobertura > mejor.res[0].cobertura + 0.25) mejor = null;
    if (mejor) {
      const top = mejor.res[0];
      /* Nombró un tema que tiene su propio video y allí está igual o mejor respondido. */
      if (general && general.cobertura >= top.cobertura && PROPIOS.some(p => p[0].test(nucleo) && numeros.indexOf(p[1][0]) < 0 && general.n === p[1][0])) return null;
      const directo = top.cobertura >= 0.68;
      return respuesta(directo ? 'directo' : 'parcial', (directo ? 'Sin salir del tema, está en el ' : 'Dentro del mismo tema, lo más cercano está en el ') +
        'video ' + top.n + ', minuto ' + minuto(top.t) + ': ' + top.titulo + '.', mejor.res.filter((r, i) => !i || r.cobertura >= 0.68).map(deBusqueda));
    }
    /* Con "lo", "la" o "ahí" la persona sigue hablando de lo mismo. Lo hallado en otra parte se avisa. */
    if (!conY && general) {
      const r = buscador.responder(nucleo, ctx);
      if (r.nivel === 'directo' && numeros.indexOf(r.resultados[0].n) < 0)
        return respuesta('parcial', 'No encontré eso en el video ' + numeros[0] + '. Lo más cercano está en el video ' + r.resultados[0].n + ', minuto ' + minuto(r.resultados[0].t) + '.', r.resultados);
    }
    return null;
  }

  function resolver(pregunta, contexto, buscador, datos) {
    const ctx = contexto || {};
    const t = normal(pregunta);
    if (!t || !datos || !buscador || !raiz.Buscador) return null;
    const ix = indice(datos);
    const formas = [t, recortar(t)];
    const es = patron => formas.some(x => patron.test(x));

    if (es(POSICION)) return enQueVoy(ix, ctx);
    if (es(SIGUE)) return queSigue(ix, ctx);
    if (es(RETROCEDE)) return capituloAnterior(ix, ctx) || repetir(ix, ctx);
    if (es(REPITE)) return repetir(ix, ctx);
    if (es(MAS)) return explicarMas(ix, ctx, buscador);
    if (t === 'no' || es(RECHAZO)) return otraOpcion(ix, ctx);

    const corrige = t.match(CORRIGE);
    if (corrige) {
      const resto = corrige[1];
      const h = soloHerramienta('en ' + resto.replace(/^(el|la|lo de|las de|los de) /, ''));
      return (h && cambiarHerramienta(ix, ctx, h)) || buscador.responder(resto, ctx);
    }
    const herramienta = soloHerramienta(t);
    if (herramienta) return cambiarHerramienta(ix, ctx, herramienta);
    return seguimiento(ix, ctx, t, buscador);
  }

  raiz.Contexto = { resolver: resolver };
})(typeof window !== 'undefined' ? window : globalThis);
