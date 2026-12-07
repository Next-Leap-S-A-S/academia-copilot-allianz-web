/* Búsqueda local en español sobre los capítulos. No usa red ni claves y no toca la página.
   Buscador.crear(datos) devuelve { buscar(consulta, opciones), responder(consulta, contexto) }. */
(function (raizGlobal) {
  'use strict';

  const lista = s => s.split(/\s+/).filter(Boolean);
  const VACIAS = new Set(lista(
    'de la el los las un una unos unas y o u en con por para a al del que como donde cuando cual cuales quien quienes ' +
    'se me mi mis su sus le les lo es son esta este esto estos estas ese esa eso puedo puede pueden podemos hago hace hacer hacen haciendo ' +
    'uso usar usa utilizo utilizar si no ya tengo tiene tienes quiero quisiera necesito necesitamos sirve dentro desde sobre mas algo yo e he ha hay ser estar ' +
    'video videos manana hoy ayer ayuda ayudame ayudar favor hola buenas buenos dias gracias saber poder entender aprender explicame explica dime muestrame ' +
    'cosa cosas manera forma trabajo voy va vamos llego llega llegaron mandaron alguien persona mucho muchos mucha muchas poco muy tambien pero porque ' +
    'hacerlo hacerla estoy estamos nos nuestro nuestra equipo todo toda todos todas otro otra cada vez sin tan solo asi ahi aqui entonces ' +
    'puedes podria deberia debo quiere queremos fue sea sera era te tu tus ti ' +
    'dar doy pasar paso ver veo sacar saco tener dejar dejo poner pongo mejor bien armar armo montar monto elaborar ' +
    'hice hizo hecho acabo mismo misma sitio lugar parte opcion varios varias toca tenia solamente segun cuanto cuanta cuantos cuantas vale'));
  const DEBILES = new Set(['copilot', 'pid', 'ped', 'pedir']);
  /* Palabras del negocio. Dicen de qué trata el trabajo, no qué se quiere hacer con Copilot.
     Pesan poco, no se corrigen y por sí solas no llevan a ningún capítulo. */
  const NEGOCIO = lista(
    'poliza polizas siniestro siniestros asegurado asegurados asegurada asegurar aseguro aseguradora reasegurador seguro seguros ' +
    'clausulado clausulados condicionado condicionados cobertura coberturas deducible prima primas renovacion renovaciones renovar ' +
    'suscripcion suscriptor ramo ramos indemnizacion indemnizaciones beneficiario tomador reserva subrogacion hurto ' +
    'carro carros vehiculo vehiculos auto autos hogar vida salud mascota soat cotizar cotizacion');
  /* Junto a palabras del negocio, estos verbos solos tampoco apuntan a un capítulo. */
  const GENERICAS = lista('cambiar cambio pagar pago demora cancelar calcular reportar consultar');
  /* Temas con video propio. Nombrarlos acerca la búsqueda a ese video. */
  const PROPIOS = [/\bagentes?\b/, /\bcuadernos?\b/, /\btareas? programadas?\b/, /\bword\b/];
  const FINALES = lista('aciones acion ando iendo ados adas idos idas ado ada ido ida ar er ir es os as s o a e');
  const SINONIMOS = [
    'celular movil telefono iphone android', 'acta actas minuta relatoria', 'correo email mail mensaje', 'adjuntar agregar subir cargar anadir anexar sumar meter incorporar',
    'habilidad aptitud skill', 'memoria recuerdos recuerda acordarse', 'resumen resumir resumo sintetizar sintesis', 'configuracion ajustes configurar',
    'agenda calendario', 'compromisos pendientes acuerdos', 'dictar voz hablar', 'foto imagen fotografia grafico', 'prompt prompting instruccion',
    'comprobar verificar validar revisar contrastar', 'invitacion invitar citar', 'documento archivo fichero pdf informe', 'perfil personalizacion personalizar',
    'conectar conectores integrar vincular', 'reunion junta comite sesion', 'plantilla formato modelo_de_acta',
    'ingles traducir traduccion', 'licencia suscripcion_copilot plan', 'chat conversacion hilo', 'navegador web', 'estilo tono redaccion',
    'clausulado condicionado', 'cuaderno notebook', 'unir unificar juntar fusionar combinar consolidar organizar', 'editar edicion modificar',
    'comentario observacion anotacion', 'seccion apartado fragmento', 'extenso extender alargar ampliar', 'parrafo texto',
    'ejecutar ejecuta ejecucion correr corra corrio', 'aviso avisar avisa notificacion alerta', 'borrar eliminar quitar',
    'limite tope maximo cabe caben', 'finalizar finalizacion terminar termine', 'nombre bautizar bautizo', 'diligenciar diligencie llenar llene rellenar completar',
    'volver regresar', 'limitar restringir prohibir', 'hueco espacio disponibilidad', 'boton icono'
  ];
  /* Formas cotidianas de pedir algo, llevadas al vocabulario de los videos. */
  const FRASES = [
    /* "Es seguro subirlo" habla de seguridad y no de una póliza. */
    [/\b(es|sera|que tan) seguro (es )?(?=(subir|cargar|usar|poner|compartir|pegar|meter|copilot)\b)/g, ' seguridad '],
    /* Un agente de seguros es una persona, no un agente de Copilot. */
    [/\bagentes? de (seguros?|viajes?|transito|bolsa)\b/g, ' intermediario '],
    [/\b(chat)?bots?\b|\b(propio (asistente|copiloto)|(asistente|copiloto) (propio|virtual|personalizado))\b/g, ' agente '],
    /* Muchos documentos juntos: límites y cuadernos. */
    [/\b(juntar|reunir|centralizar|concentrar)\b(?=.*\b(documentos|archivos|clausulados|condicionados|pdfs?)\b)/g, ' muchos documentos crear cuaderno '],
    [/\b\d{2,} (documentos|archivos|clausulados|condicionados|pdfs?)\b/g, ' $& muchos documentos limite '],
    [/\bcuant[oa]s? (\w+ ){0,3}(caben?|puedo (cargar|subir|meter\w*|adjuntar))\b/g, ' $& limite '],
    [/\blo que (dice|responde|respondio|contesta)\b(?=.*\b(esta|aparece|es cierto|sea cierto|es verdad)\b)/g, ' $& preguntar revisar fuente '],
    /* Lo que se repite solo en el tiempo es una tarea programada. */
    [/\b(todos los (dias|lunes|martes|miercoles|jueves|viernes|meses)|todas las (mananas|semanas)|cada (dia|manana|semana|mes|lunes|martes|miercoles|jueves|viernes)|a diario|diariamente|semanalmente|mensualmente|una vez (al|por) (dia|mes|semana)|automaticamente|automatiz\w*|(algo|recordatorio|aviso|reporte|informe|envio|tarea) automatic[oa]|(haga|ejecute|corra|envie|mande) sol[oa])\b/g, ' $& frecuencia tarea programada '],
    [/\ba las \d{1,2}( de la (manana|tarde|noche))?\b/g, ' $& hora frecuencia '],
    [/\bprogram(ar|o|a|e) (algo|cosas)\b/g, ' programar tarea '],
    [/\b(ya|ahora) mismo\b|\bsin esperar( a)?( la hora| manana)?\b|\bforzar\b/g, ' ejecutar ahora probar '],
    [/\bsin que (me )?haga preguntas\b/g, ' omitir '],
    [/\bque (me )?(responda|conteste) (las )?(preguntas|dudas|consultas)\b/g, ' '],
    [/\b(solo|solamente|unicamente) (en )?(un|una) (parte|apartado|seccion|fragmento)\b/g, ' seccion concreta '],
    /* Word: permiso de edición y control de cambios. */
    [/\bsin que (me )?(lo |la )?(cambie|modifique|edite|toque)\b|\bsolo (me )?(contesta|responde)\b|\bno (me )?(deja|permite) (modificar|editar|cambiar) (el |mi |este )?(documento|archivo|texto|word)\b/g, ' solo preguntar permitir edicion '],
    [/\btachad\w*\b|\b(dejando|dejar|quede|queden) (marcad[oa]s?|senalad[oa]s?|resaltad[oa]s?)( lo que (cambio|cambie|corrigio))?\b/g, ' control cambios '],
    [/\ba mano\b/g, ' manual '],
    [/\b(le )?(cuento|contarle|digo|decirle|explico|explicarle) (a copilot )?(que|en que|donde) (trabajo|soy|hago)\b|\bmi (cargo|puesto)\b/g, ' perfil personalizar '],
    [/\b(entr\w+|acced\w+|ingres\w+|abr\w+)( a)?( copilot)? (por|desde) (el )?internet\b/g, ' entrar navegador web '],
    [/\bque (hice|genere|cree) (ayer|antes|hoy|la semana pasada)\b/g, ' creaciones biblioteca '],
    [/\bponerme al (dia|corriente) (con|de|en) (un |el |este |ese )?(chat|hilo|conversacion)\b/g, ' resumir chat '],
    [/\bqued(e|o|amos|aron) (de|en) (hacer|enviar|entregar|mandar|revisar)\b/g, ' compromisos '],
    [/\b(llegue|llego|entre|me conecte|conecte) (un poco |muy )?tarde\b/g, ' llegue tarde reunion '],
    [/\bme perdi (la |una |el )?|\bno (pude |alcance a )(entrar|asistir|estar)( a)?\b|\bponerme al (dia|corriente)\b/g, ' llegue tarde reunion '],
    [/\bquien (quedo|queda) de\b|\bquedo pendiente\b|\bto dos?\b/g, ' compromisos '],
    [/\b(no quiero|me canse de|sin tener que|para no) (volver a )?(repetir(le)?|explicar(le)?|escribir(le)?)( siempre)?( lo mismo)?\b/g, ' reutilizar habilidad memoria '],
    [/\b(cada vez|siempre) (le )?(tengo que|debo) (repetir(le)?|explicar(le)?|decir(le)?|escribir(le)?)( lo mismo)?\b/g, ' reutilizar habilidad memoria '],
    [/\b(se )?(acuerde|recuerde|aprenda)( de)?\b/g, ' memoria '],
    [/\b(inventa\w*|alucina\w*|se equivoca\w*|dice mentiras|es confiable|puedo confiar)\b/g, ' inventes verificar fuente '],
    [/\bde (donde|que (pagina|documento|archivo|clausula)\b.{0,40}?)\s*\b(saco|salio|viene|sale)\b/g, ' $& fuente cita verificar '],
    [/\bno (me )?(encuentra|ve|lee|muestra|reconoce) (mis |los |las )?(correos?|archivos?|reuniones|documentos?|calendario)\b/g, ' no encuentra work iq $4 '],
    [/\b(escribo|escribir|redacto|pido|pedir|pedirle|armar|armo) (un |mejores |buenos )?(buen )?(prompts?|instrucciones)\b|\bpedir(le)? mejor\b|\bmejores respuestas\b/g, ' prompt rol contexto instruccion '],
    [/\bno (me )?(escriba|redacte|hable) como\b|\b(mi )?(estilo|forma) de (escribir|redactar)\b|\bescrib\w+ como yo\b/g, ' memoria estilo redaccion '],
    [/\bpasar(los|las|lo|la)? a (mis )?tareas\b/g, ' compromisos planner tareas ']
  ];
  const TEMAS = [
    { nombre: 'crear agentes', marca: /\bagentes?\b/, raiz: 'agent', tope: true },
    { nombre: 'cuadernos', marca: /\bcuadernos?\b/, raiz: 'cuadern', tope: true },
    { nombre: 'Excel', marca: /\bexcel\b/, raiz: 'excel' },
    { nombre: 'Outlook', marca: /\boutlook\b|\bcorreos?\b/, raiz: 'outlook' },
    { nombre: 'PowerPoint', marca: /\bpowerpoint\b|\bdiapositivas?\b|\bpresentacion(es)?\b/, raiz: 'powerpoint' },
    { nombre: 'OneNote', marca: /\bonenote\b/, raiz: 'onenot' },
    { nombre: 'SharePoint', marca: /\bsharepoint\b/, raiz: 'sharepoint' }
  ];
  const RUTA = /\bpor donde (empiezo|comienzo|arranco)\b|\bprimera vez\b|\bsoy nuev[oa]\b|\bapenas (estoy )?(empez|comenz|empiez|comienz)\w*\b|\bnunca (he )?usado\b|\bempezar desde cero\b/g;

  const plano = s => String(s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  /* Verbos que cambian la vocal al conjugarse: "encuentro" se busca como "encontrar". */
  const DIPTONGOS = [[/^encuentr/, 'encontr'], [/^compru[e]b/, 'comprob'], [/^prueb/, 'prob'], [/^vuelv/, 'volv'], [/^empiez/, 'empez'], [/^comienz/, 'comenz'], [/^cierr(?=a[ns]?$|en$)/, 'cerr'], [/^muestr/, 'mostr']];
  function raiz(w) {
    for (const d of DIPTONGOS) if (d[0].test(w)) { w = w.replace(d[0], d[1]); break; }
    for (const f of FINALES) if (w.length - f.length >= 3 && w.endsWith(f)) return w.slice(0, -f.length);
    return w;
  }
  /* "prepararla" y "mandarlos" se buscan como "preparar" y "mandar". */
  const sinEnclitico = w => w.replace(/^(\w{2,}(?:ar|er|ir))(?:me|te|se|nos|le|les|lo|la|los|las){1,2}$/, '$1');

  function normalizar(texto) {
    let t = plano(texto).replace(/@/g, ' arroba ').replace(/(^|\s)\/(?=\s|$)/g, ' barra inclinada ');
    t = t.replace(/[^a-z0-9]+/g, ' ').trim();
    if (/^barra inclinada$|^arroba$/.test(t)) return t;
    return t;
  }
  function expandir(t) {
    FRASES.forEach(f => { t = t.replace(f[0], f[1]); });
    return t;
  }
  function partir(t, vacias) {
    const w = t.split(' ').filter(Boolean).map(sinEnclitico).filter(x => !vacias.has(x));
    return Array.from(new Set(w.map(raiz)));
  }
  const deTexto = s => partir(normalizar(s), VACIAS);
  const deConsulta = s => partir(expandir(normalizar(s)).replace(/\s+/g, ' ').trim(), VACIAS);
  const GRUPOS = SINONIMOS.map(g => lista(g).filter(x => x.indexOf('_') < 0).map(raiz));
  const DE_NEGOCIO = new Set(NEGOCIO.map(raiz));
  const DE_GENERICAS = new Set(GENERICAS.map(raiz));
  /* Los números sueltos tampoco dicen qué se quiere hacer. */
  const accesoria = w => DE_NEGOCIO.has(w) || /^\d+$/.test(w);

  /* 1 misma raíz, 0.75 sinónimo, 0.6 una empieza como la otra. */
  function parecido(q, conjunto) {
    if (conjunto.has(q)) return 1;
    if (GRUPOS.some(g => g.indexOf(q) >= 0 && g.some(s => conjunto.has(s)))) return 0.75;
    if (q.length >= 4) {
      for (const w of conjunto) if (w.length >= 4 && ((w.startsWith(q) && w.length - q.length <= 4) || (q.startsWith(w) && q.length - w.length <= 3))) return 0.6;
    }
    return 0;
  }
  /* Distancia de edición con transposición, cortada en el máximo permitido. */
  function distancia(a, b, max) {
    if (Math.abs(a.length - b.length) > max) return max + 1;
    let antes = [], fila = Array.from({ length: b.length + 1 }, (_, j) => j);
    for (let i = 1; i <= a.length; i++) {
      const nueva = [i];
      for (let j = 1; j <= b.length; j++) {
        let v = Math.min(fila[j] + 1, nueva[j - 1] + 1, fila[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
        if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) v = Math.min(v, antes[j - 2] + 1);
        nueva.push(v);
      }
      antes = fila; fila = nueva;
    }
    return fila[b.length];
  }
  function minuto(s) { s = Math.floor(s); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); }

  function crear(datos) {
    const videos = datos.videos.filter(v => v.estado === 'listo');
    const docs = [];
    const vocabulario = new Map();
    videos.forEach(v => v.capitulos.forEach(c => {
      const titulo = new Set(deTexto(c.titulo));
      const preguntas = new Set(deTexto(c.preguntas.join(' ')));
      const claves = new Set(deTexto(c.claves.join(' ')));
      const delVideo = new Set(deTexto(v.titulo));
      const hablado = new Set(deTexto((c.terminos || []).join(' ')));
      const plan = plano(c.titulo);
      const d = {
        v: v, c: c, cierre: /^cierre/.test(plan),
        peso: /^cierre/.test(plan) ? 0.35 : (/^introduccion/.test(plan) ? 0.6 : 1),
        fuertes: [titulo, preguntas, claves], delVideo: delVideo, hablado: hablado, titulo: titulo,
        preguntas: c.preguntas.map(q => [q, new Set(deTexto(q))])
      };
      d.todo = new Set([].concat(Array.from(titulo), Array.from(preguntas), Array.from(claves), Array.from(hablado), Array.from(delVideo)));
      d.todo.forEach(w => vocabulario.set(w, (vocabulario.get(w) || 0) + 1));
      docs.push(d);
    }));

    function corregir(q) {
      if (q.length < 5 || DE_NEGOCIO.has(q) || docs.some(d => parecido(q, d.todo) > 0)) return { t: q, factor: 1 };
      const max = q.length > 8 ? 2 : 1;
      let mejor = null, dm = max + 1, veces = 0;
      vocabulario.forEach((n, w) => {
        if (w[0] !== q[0] || w.length < 5) return;
        const x = distancia(q, w, max);
        if (x < dm || (x === dm && n > veces)) { mejor = w; dm = x; veces = n; }
      });
      return mejor && dm <= max ? { t: mejor, factor: 0.75 } : { t: q, factor: 1 };
    }

    function buscar(consulta, opciones) {
      const o = opciones || {};
      const qs = deConsulta(consulta).map(corregir);
      if (!qs.length) return [];
      const idf = qs.map(q => {
        const n = docs.filter(d => parecido(q.t, d.todo) >= 0.75).length;
        return Math.log(1 + docs.length / (1 + n)) * (DEBILES.has(q.t) ? 0.3 : (accesoria(q.t) ? 0.35 : 1));
      });
      const total = idf.reduce((a, b) => a + b, 0);
      const res = [];
      const dicho = expandir(normalizar(consulta));
      const delNegocio = qs.some(q => DE_NEGOCIO.has(q.t));
      docs.forEach(d => {
        let puntos = 0, cubierto = 0, fuertes = 0, anclas = 0;
        qs.forEach((q, i) => {
          const s = d.fuertes.map(f => parecido(q.t, f));
          const enFuerte = Math.max.apply(null, s) * q.factor;
          const enVideo = parecido(q.t, d.delVideo) * q.factor;
          const enHabla = parecido(q.t, d.hablado) * q.factor;
          const valores = [s[0] * 3.2, s[1] * 3, s[2] * 3, parecido(q.t, d.delVideo) * 0.8, parecido(q.t, d.hablado) * 0.7].map(x => x * q.factor).sort((a, b) => b - a);
          puntos += idf[i] * (valores[0] + 0.2 * valores.slice(1).reduce((a, b) => a + b, 0));
          cubierto += idf[i] * Math.max(enFuerte, enVideo * 0.5, enHabla * 0.6);
          if (!accesoria(q.t) && Math.max(enFuerte, enVideo, enHabla) > 0) {
            if (!(delNegocio && DE_GENERICAS.has(q.t))) anclas++;
            if (enFuerte >= 0.55 && !DEBILES.has(q.t)) fuertes++;
          }
        });
        const cobertura = cubierto / total;
        if (!anclas || cobertura < 0.28) return;
        let extra = 0, pregunta = d.c.preguntas[0] || d.c.titulo;
        d.preguntas.forEach(par => {
          if (!par[1].size) return;
          let comun = 0; qs.forEach((q, i) => { comun += parecido(q.t, par[1]) * idf[i]; });
          const consultaSet = new Set(qs.map(q => q.t));
          const llena = Array.from(par[1]).filter(w => parecido(w, consultaSet)).length / par[1].size;
          const valor = comun * llena * 2.5;
          if (valor > extra) { extra = valor; pregunta = par[0]; }
        });
        const bono = o.video === d.v.n ? 1.12 : 1;
        /* Un video dedicado a cuadernos o agentes pesa menos si la pregunta no los nombra. */
        const suyo = plano(d.v.titulo);
        const ajeno = TEMAS.some(x => x.tope && x.marca.test(suyo) && !x.marca.test(dicho)) ? 0.8 : 1;
        const propio = PROPIOS.some(m => m.test(suyo) && m.test(dicho)) ? 1.25 : 1;
        res.push({ n: d.v.n, cap: d.c.id, t: d.c.inicio, titulo: d.c.titulo, video: d.v.titulo, pregunta: pregunta, cobertura: cobertura, fuertes: fuertes, cierre: d.cierre,
          puntos: (puntos + extra) * d.peso * bono * ajeno * propio * cobertura * cobertura });
      });
      res.sort((a, b) => b.puntos - a.puntos || a.n - b.n || a.t - b.t);
      return res.filter(r => r.puntos >= res[0].puntos * 0.45).slice(0, o.max || 3);
    }

    function temaSinVideo(texto) {
      return TEMAS.find(t => t.marca.test(texto) && !videos.some(v =>
        deTexto(v.titulo).indexOf(raiz(t.raiz)) >= 0 || v.capitulos.filter(c => deTexto(c.titulo).indexOf(raiz(t.raiz)) >= 0).length >= 2));
    }
    const enPreparacion = () => datos.videos.filter(v => v.estado !== 'listo').map(v => v.n);
    function alInicio(n, porque) {
      const v = videos.find(x => x.n === n), c = v.capitulos[0];
      return { n: n, cap: c.id, t: 0, titulo: c.titulo, video: v.titulo, pregunta: porque || v.resumen };
    }
    const corto = r => ({ n: r.n, cap: r.cap, t: r.t, titulo: r.titulo, video: r.video });
    const respuesta = (nivel, texto, resultados, extra) => Object.assign({ nivel: nivel, texto: texto, resultados: resultados.map(r => Object.assign(corto(r), { porque: r.pregunta })) }, extra);

    const MAX_PALABRAS = 60;
    const palabras = s => s.split(/\s+/).filter(Boolean).length;
    /* Suma frases opcionales solo mientras la respuesta siga siendo corta. */
    const unir = (base, extras) => extras.filter(Boolean).reduce((t, f) => palabras(t + ' ' + f) <= MAX_PALABRAS ? t + ' ' + f : t, base);
    const enumerar = l => l.length < 2 ? l.join('') : l.slice(0, -1).join(', ') + ' y ' + l[l.length - 1];
    const ubicar = r => 'video ' + r.n + ', minuto ' + minuto(r.t) + ': ' + r.titulo + '.';
    const capitulo = id => docs.find(d => d.c.id === id);
    const comoResultado = d => ({ n: d.v.n, cap: d.c.id, t: d.c.inicio, titulo: d.c.titulo, video: d.v.titulo });
    /* Preguntas que solo se entienden mirando su propio video. No sirven como seguimiento. */
    const DE_PASO = /este video|siguiente video|despues de este|que (viene|sigue)|la encuentro/;

    /* Explica por qué el capítulo contesta, solo con lo que el catálogo dice de él. */
    function motivo(consulta, r) {
      const d = capitulo(r.cap);
      if (!d) return { frase: '', cercana: '', pregunta: r.pregunta };
      const utiles = l => l.filter(q => !DEBILES.has(q));
      const qs = utiles(deConsulta(consulta)), literales = utiles(deTexto(consulta));
      const comunes = (s, terminos) => { const c = new Set(deTexto(s)); return (terminos || qs).filter(q => parecido(q, c) >= 0.6).length; };
      let pregunta = '', mejor = 0;
      [r.pregunta].concat(d.c.preguntas).forEach(p => {
        if (d.c.preguntas.indexOf(p) < 0 || DE_PASO.test(plano(p))) return;
        /* A igual coincidencia gana la que repite las palabras de la persona. */
        const propias = comunes(p, literales), n = comunes(p) ? (comunes(p) + propias) * 10 + propias : 0;
        if (n > mejor) { mejor = n; pregunta = p; }
      });
      if (pregunta) return { frase: 'Ahí se responde «' + pregunta + '».', cercana: 'Toca la pregunta «' + pregunta + '».', pregunta: pregunta };
      const claves = d.c.claves.filter(k => comunes(k) > 0).slice(0, 3);
      const frase = claves.length ? 'Entre sus palabras clave ' + (claves.length > 1 ? 'están ' : 'está ') + enumerar(claves) + '.' : '';
      return { frase: frase, cercana: frase, pregunta: r.pregunta };
    }
    const conMotivo = (consulta, r) => Object.assign({}, r, { pregunta: motivo(consulta, r).pregunta });

    /* El capítulo que continúa. Al terminar un video, el comienzo del siguiente publicado. */
    function continuacion(r) {
      const i = videos.findIndex(v => v.n === r.n);
      if (i < 0) return null;
      let v = videos[i], c = v.capitulos[v.capitulos.findIndex(x => x.id === r.cap) + 1];
      if (!c || /^cierre/.test(plano(c.titulo))) {
        v = videos[i + 1];
        c = v && v.capitulos[0];
      }
      return c ? { n: v.n, cap: c.id, t: c.inicio, titulo: c.titulo, video: v.titulo } : null;
    }
    const fraseSiguiente = (r, s) => !s ? '' : (s.n === r.n ? 'Después sigue «' + s.titulo + '», minuto ' + minuto(s.t) + '.' : 'Luego puedes pasar al video ' + s.n + ', ' + s.video + '.');

    function clasificar(consulta, ctx) {
      const t = normalizar(consulta);
      const res = buscar(consulta, { video: ctx.video, max: 3 });
      const pideSiguiente = /\b(siguiente|proximo)\b/.test(t);
      const top = res[0];
      const tema = temaSinVideo(t);
      let nivel = 'ninguno';
      if (top) nivel = top.fuertes >= 1 && top.cobertura >= 0.68 && (!top.cierre || pideSiguiente) ? 'directo' : 'parcial';
      if (nivel === 'parcial' && top.cobertura < (top.fuertes === 0 ? 0.45 : 0.36)) nivel = 'ninguno';
      if (tema && tema.tope && nivel === 'directo') nivel = 'parcial';
      return { nivel: nivel, res: res, top: top, tema: tema };
    }
    const sinVideo = tema => 'Todavía no hay un video publicado dedicado a ' + tema.nombre + '.';

    /* "crear un cuaderno y programar una tarea" trae dos preguntas. */
    function partes(consulta) {
      const p = String(consulta).split(/\s+(?:y\s+(?:luego|despu[eé]s|tambi[eé]n|adem[aá]s)|y|adem[aá]s|tambi[eé]n)\s+/i)
        .map(x => x.replace(/[¿?¡!.,;]/g, ' ').trim()).filter(Boolean);
      if (p.length !== 2) return null;
      /* La segunda parte debe pedir algo. "agregar correos y reuniones al cuaderno" es una sola pregunta. */
      if (!/^(c[oó]mo|qu[eé]|d[oó]nde|cu[aá]ndo|un|una|quiero|necesito|puedo|\S+(ar|er|ir)(me|lo|la|le|los|las)?)(\s|$)/i.test(p[1])) return null;
      /* En "crear un cuaderno y un agente" la segunda parte hereda el verbo. */
      const verbo = /^(.*?)\s+(?:un|una)\s/i.exec(p[0]);
      if (verbo && /^(un|una)\s/i.test(p[1])) p[1] = verbo[1] + ' ' + p[1];
      return p.every(x => deConsulta(x).length >= 2) ? p : null;
    }

    function dosPreguntas(consulta, ctx, entera) {
      /* Si un solo capítulo cubre casi todo, es una sola pregunta. */
      if (entera.nivel === 'directo' && entera.top.cobertura >= 0.9) return null;
      const p = partes(consulta);
      if (!p) return null;
      const c = p.map(x => clasificar(x, ctx));
      const mismo = !!(c[0].top && c[1].top && c[0].top.cap === c[1].top.cap);
      /* Si ambas caen en el mismo capítulo y solo una lo hace con seguridad, la otra queda sin cubrir. */
      const hay = c.map((x, i) => x.nivel !== 'ninguno' && !(mismo && x.nivel !== 'directo' && c[1 - i].nivel === 'directo' && entera.nivel !== 'directo'));
      if (hay[0] && hay[1]) {
        if (mismo) return null;
        const res = c.map((x, i) => conMotivo(p[i], x.top));
        const nivel = c.every(x => x.nivel === 'directo') ? 'directo' : 'parcial';
        const frases = c.map((x, i) => 'Para el ' + (i ? 'segundo' : 'primero') + ', ' + (x.nivel === 'directo' ? '' : 'lo más cercano está en el ') + ubicar(res[i]));
        const avisos = c.filter(x => x.tema && x.nivel !== 'directo').map(x => sinVideo(x.tema));
        return { nivel: nivel, texto: unir('Son dos temas. ' + frases.join(' '), avisos), res: res, seguir: res };
      }
      /* Una parte cubierta y la otra no. Se dice cuál falta. */
      if (entera.nivel === 'directo' || (!hay[0] && !hay[1])) return null;
      const i = hay[0] ? 0 : 1;
      if (c[i].nivel !== 'directo') return null;
      const r = conMotivo(p[i], c[i].top), orden = ['primera', 'segunda'];
      return { nivel: 'parcial', texto: 'Para la ' + orden[i] + ' parte, ' + ubicar(r) + ' Para la ' + orden[1 - i] + ' no encontré un capítulo que la cubra.', res: [r], seguir: [r] };
    }

    function sinCobertura(tema) {
      const pendientes = enPreparacion().length ? 'Hay videos en preparación.' : '';
      if (!tema) return { texto: unir('Eso no está cubierto en los videos publicados.', ['Prueba con una pregunta de ejemplo o nombra la herramienta y la tarea.', pendientes]), cerca: [] };
      const en = campo => docs.filter(d => !d.cierre && tema.marca.test(plano(campo(d.c))));
      const cerca = Array.from(new Set([].concat(en(c => c.titulo), en(c => c.preguntas.join(' ')), en(c => c.claves.join(' ')))));
      return { texto: unir(sinVideo(tema), [cerca[0] ? 'El tema aparece en el ' + ubicar(comoResultado(cerca[0])) : '', pendientes]), cerca: cerca };
    }

    /* Decide la respuesta sin las sugerencias, que se comprueban con esta misma función. */
    function contestar(consulta, ctx) {
      const charla = (texto, conEjemplos) => ({ nivel: 'charla', texto: texto, res: [], ejemplos: conEjemplos });
      const t = normalizar(consulta);
      if (!t) return charla('Cuéntame qué quieres hacer con Copilot.', true);
      if (/^(hola|buenas|buenos dias|buenas tardes|buenas noches|hey|que tal)( [a-z]+)?$/.test(t) && !deConsulta(t).length)
        return charla('Hola. Cuéntame qué quieres hacer con Copilot y te llevo al minuto del video que lo muestra.', true);
      if (/^(muchas )?gracias( [a-z]+)?$/.test(t)) return charla('Con gusto. Si te queda otra duda, escríbela.');

      const actual = videos.find(v => v.n === ctx.video);
      const delVideo = n => docs.filter(d => d.v.n === n);
      if (/\bque (sigue|veo (despues|ahora|luego))\b|^(el )?siguiente( video)?$/.test(t)) {
        const vistos = ctx.vistos || [];
        const sig = videos.find(v => v.n > (actual ? actual.n : 0) && vistos.indexOf(v.n) < 0) || videos.find(v => vistos.indexOf(v.n) < 0 && (!actual || v.n !== actual.n));
        if (sig) return { nivel: 'ruta', texto: unir('Te sugiero seguir con el video ' + sig.n + ', ' + sig.titulo + '.', [sig.resumen]), res: [alInicio(sig.n)], candidatos: delVideo(sig.n) };
        return charla(enPreparacion().length ? 'Ya viste los videos publicados. Los siguientes están en preparación.' : 'Ya viste los videos publicados. Si quieres repasar algo, pregúntame.', true);
      }
      if (actual && /\bde que (trata|va)\b.*\beste video\b|\bresumen de este video\b|^de que trata$/.test(t))
        return { nivel: 'directo', texto: unir('Este es el video ' + actual.n + ', desde el minuto 0:00.', [actual.resumen]), res: [alInicio(actual.n)], candidatos: delVideo(actual.n) };

      RUTA.lastIndex = 0;
      if (RUTA.test(t)) {
        RUTA.lastIndex = 0;
        const resto = deConsulta(t.replace(RUTA, ' ')).filter(w => !DEBILES.has(w) && ['empez', 'empiez', 'comenz', 'comienz', 'us', 'con'].indexOf(w) < 0);
        if (!resto.length) {
          const inicio = videos.filter(v => v.n <= 2);
          return { nivel: 'ruta', texto: unir('Si apenas empiezas, mira estos en orden.', inicio.map((v, i) => (i ? 'Después, ' : 'Primero, ') + v.titulo + '.')),
            res: inicio.map(v => alInicio(v.n)), candidatos: docs.filter(d => d.v.n <= 2 && d.peso === 1) };
        }
      }

      const c = clasificar(consulta, ctx);
      const doble = dosPreguntas(consulta, ctx, c);
      if (doble) return doble;
      if (c.nivel === 'directo') {
        const m = motivo(consulta, c.top), sig = continuacion(c.top);
        const res = c.res.filter((r, i) => i === 0 || (r.cobertura >= 0.55 && !r.cierre));
        res[0] = Object.assign({}, c.top, { pregunta: m.pregunta });
        const abierto = c.top.n === ctx.video ? 'Es el video que tienes abierto.' : '';
        return { nivel: c.nivel, texto: unir('Está en el ' + ubicar(c.top), [m.frase, abierto, fraseSiguiente(c.top, sig)]), res: res, siguiente: sig, seguir: res };
      }
      if (c.nivel === 'parcial') {
        const res = c.res.filter(r => !r.cierre || c.res.length === 1);
        if (!res.length) res.push(c.top);
        const primero = res[0], m = motivo(consulta, primero);
        const aviso = c.tema ? sinVideo(c.tema) : 'No encontré un capítulo que resuelva eso completo.';
        res[0] = Object.assign({}, primero, { pregunta: m.pregunta });
        const detalle = primero.cierre ? 'Se menciona al cierre del video ' + primero.n + '.' : m.cercana;
        return { nivel: c.nivel, texto: unir(aviso + ' Lo más cercano está en el ' + ubicar(primero), [detalle]), res: res, seguir: res };
      }
      const nada = sinCobertura(c.tema);
      return { nivel: 'ninguno', texto: nada.texto, res: [], candidatos: nada.cerca, ejemplos: true };
    }

    /* Una sugerencia solo se ofrece si el propio buscador la lleva a su capítulo. */
    const comprobadas = new Map();
    function resuelve(pregunta, cap, video) {
      const llave = video + '|' + cap + '|' + pregunta;
      if (!comprobadas.has(llave)) {
        const r = contestar(pregunta, { video: video });
        comprobadas.set(llave, r.nivel === 'directo' && r.res[0].cap === cap);
      }
      return comprobadas.get(llave);
    }
    /* Hasta tres preguntas, una por capítulo. */
    function elegir(candidatos, ctx, consulta, lista) {
      const dicho = normalizar(consulta);
      for (const d of candidatos) {
        if (lista.length >= 3) break;
        if (!d || d.cierre) continue;
        if (d.c.preguntas.some(q => lista.indexOf(q) >= 0)) continue;
        const p = d.c.preguntas.find(q => !DE_PASO.test(plano(q)) && normalizar(q) !== dicho && resuelve(q, d.c.id, ctx.video));
        if (p) lista.push(p);
      }
      return lista;
    }
    /* Un ejemplo por grupo de la biblioteca, empezando por el video abierto. */
    function ejemplos(ctx, consulta, lista) {
      const grupos = new Set();
      for (const d of docs.filter(d => d.v.n === ctx.video).concat(docs)) {
        if (lista.length >= 3) break;
        const grupo = d.v.grupo || d.v.n;
        if (grupos.has(grupo) || d.peso < 1) continue;
        const antes = lista.length;
        elegir([d], ctx, consulta, lista);
        if (lista.length > antes) grupos.add(grupo);
      }
      return lista;
    }
    function seguimiento(r, ctx, consulta) {
      /* Un capítulo que ya está en la respuesta no se vuelve a ofrecer. */
      const enPantalla = new Set(r.res.map(x => x.cap));
      const nuevos = l => l.filter(d => d && !enPantalla.has(d.c.id));
      if (r.candidatos || r.ejemplos) {
        const lista = elegir(nuevos(r.candidatos || []), ctx, consulta, []);
        return r.ejemplos ? ejemplos(ctx, consulta, lista) : lista;
      }
      if (!r.seguir || !r.seguir.length) return [];
      const base = r.seguir[0], i = docs.findIndex(d => d.c.id === base.cap), mismo = d => d.v.n === base.n;
      const despues = docs.slice(i + 1).filter(mismo), antes = docs.slice(0, i).filter(mismo).reverse();
      const otros = r.seguir.slice(1).map(x => capitulo(x.cap));
      return elegir(nuevos(despues.slice(0, 1).concat(otros, despues.slice(1), antes, docs.slice(i + 1))), ctx, consulta, []);
    }

    function responder(consulta, contexto) {
      const ctx = contexto || {};
      const r = contestar(consulta, ctx);
      const extra = {};
      const sugerencias = seguimiento(r, ctx, consulta);
      if (sugerencias.length) extra.sugerencias = sugerencias;
      if (r.siguiente) extra.siguiente = r.siguiente;
      return respuesta(r.nivel, r.texto, r.res, extra);
    }

    return { buscar: buscar, responder: responder };
  }

  const api = { crear: crear, minuto: minuto, plano: plano };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else raizGlobal.Buscador = api;
})(typeof window !== 'undefined' ? window : globalThis);
