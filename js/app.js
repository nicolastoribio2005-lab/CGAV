/* App de entrenos — trampolín y doble minitramp */
(function () {
  'use strict';
  const EL = window.EL;
  let DB = null;

  // ---------- utilidades ----------
  const app = document.getElementById('app');
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const pad = n => String(n).padStart(2, '0');
  const fechaTxt = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  const hoy = () => fechaTxt(new Date());
  const aFecha = s => { const [y, m, d] = String(s || '').split('-').map(Number); return new Date(y, (m || 1) - 1, d || 1); };
  const DIAS = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];
  const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
  const fmtF = s => { if (!s) return ''; const d = aFecha(s); return `${DIAS[d.getDay()]} ${d.getDate()} ${MESES[d.getMonth()]}${d.getFullYear() !== new Date().getFullYear() ? ' ' + d.getFullYear() : ''}`; };
  const diasHasta = s => Math.round((aFecha(s) - aFecha(hoy())) / 864e5);
  const n1 = v => (Math.round((+v || 0) * 100) / 100).toFixed(2).replace(/\.?0+$/, m => m.includes('.') ? '' : m);
  const f1 = v => (+v || 0).toFixed(1);
  const f2 = v => (+v || 0).toFixed(2);
  const f3 = v => String(Math.round((+v || 0) * 1000) / 1000);
  const get = (o, path) => path.split('.').reduce((a, k) => (a == null ? a : a[k]), o);
  const set = (o, path, v) => { const ks = path.split('.'); let a = o; ks.slice(0, -1).forEach((k, i) => { if (a[k] == null) a[k] = /^\d+$/.test(ks[i + 1]) ? [] : {}; a = a[k]; }); a[ks[ks.length - 1]] = v; };

  const CATS = ['11-12', '13-14', '15-16', '17-21', 'senior'];
  const DISC = { tra: 'Trampolín', dmt: 'Doble minitramp' };
  const AREAS = [['cuerpo', 'Cuerpo completo'], ['rodillas', 'Rodillas'], ['tobillos', 'Tobillos'], ['espalda', 'Espalda'], ['lumbares', 'Lumbares'], ['propio', 'Propiocepción'], ['explosividad', 'Explosividad'], ['core', 'Core']];
  const AREA = Object.fromEntries(AREAS);
  const PERIODOS = { dia: 'Hoy', semana: 'Esta semana', mes: 'Este mes', 'año': 'Este año' };
  const ZONAS_CUERPO = ['Tobillo', 'Rodilla', 'Cadera', 'Espalda', 'Lumbares', 'Cuello', 'Hombro', 'Codo', 'Muñeca', 'Pie', 'Otra'];
  const TIPO_AVISO = { aviso: 'Aviso', horario: 'Cambio de horario', sin_entreno: 'No hay entreno' };
  const ZONAS_DMT = { rojo: 'Rojo', amarillo: 'Amarillo', azul: 'Azul' };
  const MOTIVOS = { enfermedad: 'Enfermedad', lesion: 'Lesión o molestia', estudios: 'Estudios o exámenes', familia: 'Familia', viaje: 'Viaje', otro: 'Otro motivo' };
  // Wellness: alto = malo en cansancio, estrés y dolor; alto = bueno en sueño y ánimo
  const WELL = [['cansancio', 'Cansancio tras el entreno', '1 nada · 10 agotado/a', true, true, 'Cansancio'], ['estres', 'Nivel de estrés', '1 nada · 10 muchísimo', true, true, 'Estrés'],
    ['sueno', 'Cómo has dormido', '1 fatal · 10 genial', false, false, 'Sueño'], ['dolor', 'Dolor o agujetas', '1 nada · 10 mucho', true, false, 'Dolor'], ['animo', 'Ánimo y motivación', '1 muy bajo · 10 a tope', false, false, 'Ánimo']];
  const wellMal = (k, v) => { const w = WELL.find(x => x[0] === k); return v != null && (w[3] ? v >= 8 : v <= 3); };
  const CAMBIOS = { '': 'Sin cambio de zona', 'rojo-amarillo': 'Rojo → amarillo', 'amarillo-rojo': 'Amarillo → rojo', 'amarillo-azul': 'Amarillo → azul', 'azul-amarillo': 'Azul → amarillo' };
  const DED = [0, 0.1, 0.2, 0.3, 0.4, 0.5];
  const DED_ATERR = [0, 0.1, 0.2, 0.3, 0.5, 1.0];

  const S = { abiertos: {}, vurl: {}, perfil: null, vista: 'inicio', p: {}, draft: {}, modal: null, cache: {}, toast: null, hist: [] };
  const coach = () => S.perfil && S.perfil.rol === 'entrenador';
  // Bonus de triples (§17.1.7): chicas a partir del 3.º, chicos a partir del 6.º
  const umbralTriples = p => (p?.datos?.sexo === 'f' ? 2 : 5);
  const SEXO = { f: 'Chica', m: 'Chico' };
  const CATS_OBLIG = ['11-12', '13-14', '15-16'];
  const conObligatorio = p => CATS_OBLIG.includes((p || S.perfil || {}).categoria);
  const RUT = { libre: 'Libre', obligatorio: 'Obligatorio' };
  // Pasadas de un entreno de trampolín (los entrenos antiguos eran una sola pasada)
  const pasadasDe = r => r.datos.pasadas || [{ tipo: r.datos.modo || 'completa', rutina: 'libre', ...r.datos }];
  const nPasadas = l => l.reduce((a, x) => a + (x.tipo === 'partes' ? Math.max(1, +x.reps || 1) : x.tipo === 'otro' && x.modo === 'esqueleto' ? Math.max(1, +x.veces || 1) : 1), 0);
  // Entrenos que quedan: días de lunes a viernes desde hoy hasta la víspera, sin contar días con aviso "No hay entreno"
  function entrenosHasta(fecha, sinEntreno) {
    let n = 0; const d = aFecha(hoy()), fin = aFecha(fecha);
    while (d < fin) { const w = d.getDay(); if (w !== 0 && w !== 6 && !sinEntreno.has(fechaTxt(d))) n++; d.setDate(d.getDate() + 1); }
    return n;
  }
  const diasSinEntreno = avisos => new Set(avisos.filter(a => a.datos.tipo === 'sin_entreno' && a.datos.fecha).map(a => a.datos.fecha));
  const tiene = d => S.perfil && (S.perfil.disciplinas || []).includes(d);

  // ---------- caché de datos ----------
  async function L(f = {}) { const k = JSON.stringify(f); if (!S.cache[k]) S.cache[k] = DB.listar(f); try { return await S.cache[k]; } catch (e) { delete S.cache[k]; throw e; } }
  async function P() { if (!S.cache._p) S.cache._p = DB.perfiles(); try { return await S.cache._p; } catch (e) { delete S.cache._p; throw e; } }
  const limpiar = () => { S.cache = {}; };
  const gimnastas = async () => (await P()).filter(p => p.rol === 'gimnasta');
  const nombreDe = async id => ((await P()).find(p => p.id === id) || {}).nombre || '—';

  // ---------- guardar sin cobertura ----------
  // Si no hay conexión, lo que se guarda (entrenos con sus vídeos, ausencias, lesiones…) se queda en el móvil y se envía solo al volver la red.
  const COLA = 'cola-envios';
  const cola = () => (window.DB_LS.get(COLA) || []).filter(x => x.yo === S.perfil?.id);
  const esRed = e => !navigator.onLine || /Failed to fetch|NetworkError|Load failed|network|Sin conexión/i.test((e && (e.message || e.error_description)) || String(e));
  function idbCola() { return new Promise((res, rej) => { try { const r = indexedDB.open('entrenos-cola', 1); r.onupgradeneeded = () => r.result.createObjectStore('b'); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); } catch (e) { rej(e); } }); }
  async function blobPut(k, b) { const d = await idbCola(); await new Promise((r, j) => { const t = d.transaction('b', 'readwrite'); t.objectStore('b').put(b, k); t.oncomplete = r; t.onerror = () => j(t.error); }); }
  async function blobGet(k) { const d = await idbCola(); return new Promise((r, j) => { const q = d.transaction('b').objectStore('b').get(k); q.onsuccess = () => r(q.result); q.onerror = () => j(q.error); }); }
  async function blobDel(k) { try { const d = await idbCola(); d.transaction('b', 'readwrite').objectStore('b').delete(k); } catch (e) { } }
  async function encolar(tipo, datos, gimnasta, vids = []) {
    const id = (crypto.randomUUID ? crypto.randomUUID() : 'c' + Date.now() + Math.random().toString(16).slice(2));
    const vs = [];
    for (const [k, v] of vids.entries()) { const key = id + '-' + k; await blobPut(key, v.blob); vs.push({ campo: v.campo, i: v.i, key, mb: Math.round(v.blob.size / 1e5) / 10 }); }
    const l = window.DB_LS.get(COLA) || []; l.push({ id, yo: S.perfil.id, tipo, datos, gimnasta, vids: vs, creado: new Date().toISOString() }); window.DB_LS.set(COLA, l);
    S._encolado = true;
  }
  // Guarda un registro nuevo; los vídeos (vids: [{campo, i, blob}]) se suben antes y su ruta se apunta en datos[campo][i].video
  async function agregarSeguro(tipo, datos, gimnasta = null, vids = []) {
    const pend = vids.slice();
    try {
      if (!navigator.onLine) throw new Error('Failed to fetch');
      while (pend.length) { const v = pend[0]; datos[v.campo][v.i].video = await DB.subirVideo(v.blob); datos[v.campo][v.i].videoMB = Math.round(v.blob.size / 1e5) / 10; pend.shift(); }
      return await DB.agregar(tipo, datos, gimnasta);
    } catch (e) { if (!esRed(e)) throw e; await encolar(tipo, datos, gimnasta, pend); return null; }
  }
  async function enviarCola(silencio = false) {
    if (S._enviandoCola || !S.perfil || !navigator.onLine) return; const mia = cola(); if (!mia.length) return;
    S._enviandoCola = true; let n = 0;
    try {
      for (const it of mia) {
        try {
          for (const v of it.vids.slice()) {
            const b = await blobGet(v.key); if (b) { it.datos[v.campo][v.i].video = await DB.subirVideo(b); it.datos[v.campo][v.i].videoMB = v.mb; }
            it.vids = it.vids.filter(x => x !== v); window.DB_LS.set(COLA, (window.DB_LS.get(COLA) || []).map(x => x.id === it.id ? it : x)); blobDel(v.key);
          }
          await DB.agregar(it.tipo, it.datos, it.gimnasta);
          window.DB_LS.set(COLA, (window.DB_LS.get(COLA) || []).filter(x => x.id !== it.id)); n++;
        } catch (e) { console.warn('cola', e); if (esRed(e)) break; }
      }
    } finally { S._enviandoCola = false; }
    if (n) { limpiar(); if (!silencio) toast(`Enviado ${n === 1 ? '1 registro guardado' : n + ' registros guardados'} sin conexión ✓`); else render(); }
  }
  window.addEventListener('online', () => enviarCola());
  const NOM_COLA = { entreno_tra: 'entreno de trampolín', entreno_dmt: 'entreno de DMT', ausencia: 'aviso de ausencia', lesion: 'lesión', objetivo: 'objetivo', resultado: 'resultado', asistencia: 'lista de asistencia', observacion: 'observación', aviso: 'aviso', competicion: 'competición' };
  function tarjetaCola() {
    const l = cola(); if (!l.length) return '';
    return `<div class="tarjeta cola"><b>${l.length === 1 ? '1 cosa guardada' : l.length + ' cosas guardadas'} en el móvil sin enviar</b>
      <p>${esc(l.map(x => (NOM_COLA[x.tipo] || x.tipo) + (x.datos?.fecha ? ' del ' + fmtF(x.datos.fecha) : '')).join(' · '))}. ${l.length === 1 ? 'Se enviará sola' : 'Se enviarán solas'} cuando vuelva la conexión.</p>
      <button class="mini" data-act="enviarCola">Enviar ahora</button></div>`;
  }

  // ---------- iconos ----------
  const I = {
    inicio: '<path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
    rutina: '<path d="M4 6h16M4 12h16M4 18h10"/>',
    entreno: '<path d="M12 5v14M5 12h14"/>',
    objetivos: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="4"/><circle cx="12" cy="12" r="0.5"/>',
    mas: '<circle cx="5" cy="12" r="1.5"/><circle cx="12" cy="12" r="1.5"/><circle cx="19" cy="12" r="1.5"/>',
    equipo: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.8-3.6 3.4-5.5 6.5-5.5s5.7 1.9 6.5 5.5"/><path d="M16 4.6a3.5 3.5 0 0 1 0 6.8M18 14.8c1.7.8 3 2.5 3.5 5.2"/>',
    asistencia: '<path d="M4 12.5l5 5L20 6.5"/>',
    calendario: '<rect x="3.5" y="5" width="17" height="15" rx="2"/><path d="M3.5 10h17M8 3v4M16 3v4"/>',
    atras: '<path d="M15 5l-7 7 7 7"/>',
    x: '<path d="M6 6l12 12M18 6L6 18"/>',
    sig: '<path d="M9 5l7 7-7 7"/>',
    play: '<path d="M8 5l11 7-11 7z"/>',
    copa: '<path d="M7 4h10v5a5 5 0 0 1-10 0z"/><path d="M7 6H4v1a3 3 0 0 0 3 3M17 6h3v1a3 3 0 0 1-3 3M12 14v4M8 20h8"/>',
    informe: '<path d="M6 3h9l4 4v14H6z"/><path d="M9 17v-3M12 17v-6M15 17v-4"/>',
    medalla: '<circle cx="12" cy="15" r="5"/><path d="M8.5 11 6 3h4l2 5 2-5h4l-2.5 8"/>',
    estrella: '<path d="M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.8L12 16.8 6.8 19.6l1-5.8L3.5 9.7l5.9-.8z"/>',
    tirita: '<rect x="3" y="8.5" width="18" height="7" rx="3.5" transform="rotate(-45 12 12)"/><path d="M10.5 10.5h.01M13.5 13.5h.01M13.5 10.5h.01M10.5 13.5h.01"/>',
    pesa: '<path d="M6 7v10M18 7v10M3 9.5v5M21 9.5v5M6 12h12"/>',
    perfil: '<circle cx="12" cy="8" r="4"/><path d="M4 21c1-4.4 4.1-6.5 8-6.5s7 2.1 8 6.5"/>',
    disco: '<ellipse cx="12" cy="6" rx="7" ry="2.5"/><path d="M5 6v12c0 1.4 3.1 2.5 7 2.5s7-1.1 7-2.5V6M5 12c0 1.4 3.1 2.5 7 2.5s7-1.1 7-2.5"/>',
    campana: '<path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15z"/><path d="M10 20.5a2 2 0 0 0 4 0"/>',
    ayuda: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.7.3-1 .9-1 1.7M12 17h.01"/>',
  };
  const ico = n => `<svg viewBox="0 0 24 24" class="ico" aria-hidden="true">${I[n]}</svg>`;

  // ---------- selectores de elementos ----------
  // Elementos de tabla (TRA y DMT): se elige el código y luego la posición (o, <, /); la dificultad sale de la tabla.
  // En DMT, las entradas solo muestran elementos hacia adelante y las salidas solo hacia atrás.
  function selTabla(bind, e, cat) {
    const enTabla = e && e.cat === cat;
    const dd = cat === 'dmt' ? EL.ddDmt : EL.ddTra;
    const solo = cat !== 'dmt' ? null : /entrada/.test(bind) ? 'Adelante' : /salida/.test(bind) ? 'Atrás' : null;
    const grupos = (cat === 'dmt' ? EL.DMT_GRUPOS : EL.TRA_GRUPOS).filter(g => !solo || g.g === solo);
    let opts = `<option value="">— elemento —</option>`;
    if (e && !enTabla) opts += `<option value="${esc(EL.aValor(e))}" selected>${esc(e.n || 'Personalizado')} · ${f1(dd(e))}</option>`;
    opts += grupos.map(g => `<optgroup label="${esc(g.g)}">${g.items.map(i => `<option value="${cat}:${i.id}"${enTabla && e.id === i.id ? ' selected' : ''}>${esc(EL.nombreTabla(i))}</option>`).join('')}</optgroup>`).join('');
    opts += `<option value="__nuevo">Otro elemento (personalizado)…</option>`;
    const ps = EL.posTabla(e);
    const pos = ps.length > 1 || (ps.length === 1 && ps[0]) ? `<select class="pos" data-elp="${esc(bind)}" aria-label="Posición">${ps.map(p => `<option value="${esc(p)}"${e.p === p ? ' selected' : ''}>${esc(p || '—')}</option>`).join('')}</select>` : '';
    return `<span class="sel-dmt"><select data-el="${esc(bind)}" data-disc="${cat}">${opts}</select>${pos}${e && cat === 'dmt' ? `<span class="dd-mini">${f1(dd(e))}</span>` : ''}</span>`;
  }
  function selEl(bind, e, disc = 'tra', extra = '') {
    return selTabla(bind, e, disc === 'dmt' ? 'dmt' : 'tra');
    const dd = disc === 'dmt' ? EL.ddDmt : EL.ddTra;
    const val = EL.aValor(e);
    let opts = `<option value="">— elige elemento —</option>`;
    if (e && val.startsWith('x~')) opts += `<option value="${esc(val)}" selected>${esc(e.n || 'Personalizado')} · ${f1(dd(e))}</option>`;
    opts += EL.GRUPOS.map(g => `<optgroup label="${esc(g.g)}">${g.items.map(i => `<option value="${i.id}"${val === i.id ? ' selected' : ''}>${esc(i.n)} · ${f1(dd(i))}</option>`).join('')}</optgroup>`).join('');
    opts += `<option value="__nuevo">Otro elemento (personalizado)…</option>`;
    return `<select data-el="${esc(bind)}" data-disc="${disc}" ${extra}>${opts}</select>`;
  }

  // ---------- render ----------
  let tok = 0;
  async function render() {
    const t = ++tok; const mismo = S._ultimaVista === S.vista + JSON.stringify(S.p); const y = window.scrollY;
    let main, modal = '';
    try { main = await (V[S.vista] || V.inicio)(S.p); } catch (e) { console.error(e); main = errorHTML(e); }
    try { if (S.modal) modal = await S.modal(); } catch (e) { console.error(e); modal = errorHTML(e); }
    if (t !== tok) return;
    const vids = [...document.querySelectorAll('.video video')].map(v => [v.parentNode.id, v]);
    const filesVivos = [...document.querySelectorAll('input[type=file][data-vid]')].map(i => [i.dataset.vid, i]);
    const sinNav = ['login', 'bienvenida', 'onboarding'].includes(S.vista);
    app.innerHTML = (sinNav ? main : `${cabecera()}<main class="main">${main}</main>${nav()}`)
      + (modal ? `<div class="velo" data-act="cerrarFondo"><div class="hoja ${S.modalCls || ''}" role="dialog" aria-modal="true">${modal}</div></div>` : '')
      ;
    vids.forEach(([id, v]) => { const box = id && document.getElementById(id); if (box) box.replaceChildren(v); });
    // Si el selector de vídeo sigue en pantalla, se conserva el mismo elemento (el móvil puede tener la galería abierta)
    filesVivos.forEach(([k, i]) => { const nuevo = [...document.querySelectorAll('input[type=file][data-vid]')].find(x => x.dataset.vid === k); if (nuevo && !i.files?.length) nuevo.replaceWith(i); });
    document.body.classList.toggle('con-modal', !!modal);
    if (mismo) window.scrollTo(0, y); else window.scrollTo(0, 0);
    S._ultimaVista = S.vista + JSON.stringify(S.p);
  }
  function ir(vista, p = {}, guardar = true) { if (guardar && S.vista !== vista) S.hist.push([S.vista, S.p]); S.vista = vista; S.p = p; S.draft = {}; S.modal = null; render(); }
  function atras() { const h = S.hist.pop(); if (h) { S.vista = h[0]; S.p = h[1]; S.draft = {}; render(); } else ir('inicio', {}, false); }
  // El aviso flotante va fuera de la app: al ocultarse no redibuja la pantalla (así no se pierde un vídeo que se está eligiendo)
  function toast(m) {
    let t = document.getElementById('toast'); if (!t) { t = document.createElement('div'); t.id = 'toast'; t.className = 'toast'; t.setAttribute('role', 'status'); document.body.appendChild(t); }
    t.textContent = m; t.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(() => { t.hidden = true; }, 2600);
    render();
  }
  function abrir(fn, cls = '') { S.modal = fn; S.modalCls = cls; render(); }
  function cerrar() { S.modal = null; render(); }
  function confirmar(texto, ok = 'Sí, borrar') {
    return new Promise(res => {
      S._conf = res;
      abrir(async () => `<p class="conf">${esc(texto)}</p><div class="fila fin"><button class="btn sec" data-act="confNo">Cancelar</button><button class="btn peligro" data-act="confSi">${esc(ok)}</button></div>`);
    });
  }
  function errorMsg(e) {
    const m = (e && (e.message || e.error_description)) || String(e);
    if (/Invalid login/i.test(m)) return 'Email o contraseña incorrectos.';
    if (/already registered/i.test(m)) return 'Ya existe una cuenta con ese email. Pulsa "Entrar".';
    if (/Password should be/i.test(m)) return 'La contraseña debe tener al menos 6 caracteres.';
    if (m === 'confirmar') return 'Te hemos enviado un email para confirmar la cuenta. Ábrelo y luego entra aquí.';
    if (/codigo_club/.test(m)) return 'El código del club no es correcto.';
    if (/Failed to fetch|NetworkError|Load failed/i.test(m)) return 'Sin conexión. Inténtalo cuando tengas internet.';
    if (/row-level security|permission/i.test(m)) return 'No tienes permiso para hacer esto.';
    return m;
  }
  const errorHTML = e => `<div class="tarjeta aviso-err"><b>Algo ha fallado.</b><p>${esc(errorMsg(e))}</p><button class="btn sec" data-act="recargar">Reintentar</button></div>`;

  function cabecera() {
    const back = S.hist.length && !['inicio', 'equipo', 'rutina', 'entreno', 'objetivos', 'mas', 'asistencia', 'calendario'].includes(S.vista);
    return `<header class="cab">${back ? `<button class="icobtn" data-act="atras" aria-label="Atrás">${ico('atras')}</button>` : '<span class="logo" aria-hidden="true"></span>'}
      <div class="cab-t"><b>${esc(TITULOS[S.vista] || 'Entrenos')}</b><small>${esc(S.perfil?.nombre || '')}${coach() ? ' · entrenador/a' : ''}</small></div>
      ${DB.modo === 'demo' ? '<button class="pill demo" data-act="cambiarUsuario">Prueba · cambiar</button>' : ''}</header>`;
  }
  const TITULOS = { datosClub: 'Espacio y copia', avisosMovil: 'Notificaciones', videosEntreno: 'Vídeos del entreno', clasificacion: 'Clasificación', informe: 'Informe del mes', resultados: 'Mis resultados', inicio: 'Inicio', rutina: 'Mi rutina', entreno: 'Entrenos', objetivos: 'Objetivos', mas: 'Más', competiciones: 'Competiciones', pendientes: 'Por aprender', lesiones: 'Lesiones y dolor', prep: 'Preparación física', perfil: 'Mi perfil', equipo: 'Equipo', gimnasta: 'Gimnasta', asistencia: 'Asistencia', calendario: 'Calendario', objetivosEquipo: 'Objetivos del equipo' };
  function nav() {
    const tabs = coach()
      ? [['inicio', 'Inicio'], ['equipo', 'Equipo'], ['asistencia', 'Asistencia'], ['calendario', 'Calendario'], ['mas', 'Más']]
      : [['inicio', 'Inicio'], ['rutina', tiene('tra') ? 'Rutina' : 'Pases'], ['entreno', 'Entreno'], ['objetivos', 'Objetivos'], ['mas', 'Más']];
    const ic = { inicio: 'inicio', equipo: 'equipo', asistencia: 'asistencia', calendario: 'calendario', mas: 'mas', rutina: 'rutina', entreno: 'entreno', objetivos: 'objetivos' };
    const activa = { gimnasta: 'equipo', competiciones: coach() ? 'calendario' : 'mas', datosClub: 'mas', avisosMovil: 'mas', clasificacion: 'mas', informe: coach() ? 'equipo' : 'mas', resultados: 'mas', pendientes: 'mas', lesiones: 'mas', prep: 'mas', perfil: 'mas', objetivosEquipo: 'mas' }[S.vista] || S.vista;
    return `<nav class="nav">${tabs.map(([v, t]) => `<button data-act="tab" data-v="${v}" class="${activa === v ? 'on' : ''}" aria-label="${t}">${ico(ic[v])}<span>${t}</span></button>`).join('')}</nav>`;
  }

  // ---------- bloques reutilizables ----------
  function cuentaAtras(comps, avisos = []) {
    const prox = comps.filter(c => diasHasta(c.datos.fecha) >= 0).sort((a, b) => a.datos.fecha.localeCompare(b.datos.fecha))[0];
    if (!prox) return `<section class="cuenta vacia"><small>Próxima competición</small><b>Sin competiciones programadas</b></section>`;
    const d = diasHasta(prox.datos.fecha), e = entrenosHasta(prox.datos.fecha, diasSinEntreno(avisos));
    return `<section class="cuenta"><div class="nums"><div class="num"><b>${d === 0 ? '¡Hoy!' : d}</b>${d ? `<small>${d === 1 ? 'día' : 'días'}</small>` : ''}</div>
      ${d ? `<div class="num ent"><b>${e}</b><small>${e === 1 ? 'entreno' : 'entrenos'}</small></div>` : ''}</div>
      <div><small>Próxima competición</small><h2>${esc(prox.datos.nombre)}</h2><p>${esc(fmtF(prox.datos.fecha))}${prox.datos.hora ? ' · ' + esc(prox.datos.hora) : ''}${prox.datos.lugar ? ' · ' + esc(prox.datos.lugar) : ''}</p></div></section>`;
  }
  // ---------- ilustraciones (dibujos propios, en SVG) ----------
  const ILU = {
    tra: `<path class="i-f" d="M8 44h48"/><path class="i-f" d="M12 44l-4 14M52 44l4 14M14 44l2 6M50 44l-2 6"/><path class="i-b" d="M14 44q18 7 36 0"/><path class="i-s" d="M17 44l2 2M23 46l1 2M41 46l-1 2M47 44l-2 2"/>
      <circle class="i-p" cx="32" cy="8" r="4"/><path class="i-p" d="M32 13v14M32 16l-6-6M32 16l6-6M32 27l-4 10M32 27l4 10"/><path class="i-m" d="M20 30q-4-8 2-14M44 30q4-8-2-14"/>`,
    dmt: `<path class="i-f" d="M2 56h60"/><path class="i-f" d="M6 56l14-14h20l2 14"/><path class="i-b" d="M8 54l12-12h20"/><rect class="i-c" x="44" y="47" width="18" height="9" rx="2"/>
      <circle class="i-p" cx="33" cy="9" r="5"/><path class="i-p" d="M28 15q-9 9 0 17q7 4 13-3M31 20l10 3M30 29l11 5"/><path class="i-m" d="M18 34q1-18 12-28M50 14q5 10 0 22"/>`,
    lesion: `<circle class="i-p" cx="28" cy="11" r="5"/><path class="i-p" d="M28 17v18M28 22l-8 8M28 22l10 6M28 35l-6 18M28 35l5 18"/><rect class="i-v" x="29" y="41" width="7" height="6" rx="1.5" transform="rotate(14 32 44)"/>
      <path class="i-f" d="M44 26l4 30M41 26h6"/><path class="i-r" d="M50 8v8M46 12h8"/>`,
    puntuar: `<rect class="i-p" x="8" y="12" width="40" height="40" rx="7"/><text x="28" y="39" text-anchor="middle" style="fill:#fff;stroke:none;font:700 18px Inter,system-ui,sans-serif">9.5</text><path class="i-r" d="M44 44l12-12 4 4-12 12-6 2z"/><path class="i-m" d="M14 20h28"/>`,
    video: `<rect class="i-p" x="8" y="18" width="34" height="28" rx="5"/><path class="i-p" d="M42 28l14-8v24l-14-8z"/><path class="i-r" d="M20 26l10 6-10 6z"/>`,
    aviso: `<path class="i-p" d="M10 26v12h8l18 10V16L18 26z"/><path class="i-p" d="M18 38l4 12h6l-3-11"/><path class="i-m" d="M44 24q4 8 0 16M50 19q7 13 0 26"/>`,
    ausencia: `<rect class="i-p" x="10" y="14" width="44" height="40" rx="5"/><path class="i-p" d="M10 24h44M22 9v9M42 9v9"/><path class="i-r" d="M26 32l12 12M38 32L26 44"/>`,
    corazon: `<path class="i-p" d="M32 52S10 39 10 24a10 10 0 0 1 22-6 10 10 0 0 1 22 6c0 15-22 28-22 28z"/><path class="i-r" d="M16 32h8l4-7 5 13 4-6h11"/>`,
    medalla: `<path class="i-r" d="M22 6l10 18 10-18"/><circle class="i-p" cx="32" cy="38" r="16"/><path class="i-m" d="M32 30l2.6 5.3 5.8.8-4.2 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8-4.2-4.1 5.8-.8z"/>`,
    estrella: `<path class="i-p" d="M32 8l7 15 16 2-12 11 3 16-14-8-14 8 3-16L9 25l16-2z"/><path class="i-r" d="M50 6v8M46 10h8"/>`,
    pesa: `<path class="i-p" d="M18 20v24M46 20v24M10 26v12M54 26v12M18 32h28"/>`,
    copia: `<path class="i-p" d="M14 12h26l10 10v30H14z"/><path class="i-p" d="M40 12v10h10"/><path class="i-r" d="M32 28v16M25 37l7 7 7-7"/>`,
    campana: `<path class="i-p" d="M18 44V30a14 14 0 0 1 28 0v14l4 4H14z"/><path class="i-r" d="M27 52a5 5 0 0 0 10 0"/><path class="i-m" d="M50 14q5 5 5 12M14 14q-5 5-5 12"/>`,
    objetivo: `<circle class="i-p" cx="32" cy="32" r="21"/><circle class="i-p" cx="32" cy="32" r="11"/><circle class="i-r" cx="32" cy="32" r="3" style="fill:var(--amarillo)"/>`,
  };
  const ilu = (n, cls = '') => `<span class="ilu ilu-${n} ${cls}" aria-hidden="true"><svg viewBox="0 0 64 64">${ILU[n]}</svg></span>`;
  const secTit = (n, t, der = '') => `<div class="tit sec-ilu">${ilu(n)}<h3>${t}</h3>${der}</div>`;
  const avisoHTML = a => `<div class="aviso t-${esc(a.datos.tipo)}"><small>${esc(TIPO_AVISO[a.datos.tipo] || 'Aviso')} · ${esc(fmtF(a.datos.fecha))}</small><b>${esc(a.datos.titulo)}</b>${a.datos.texto ? `<p>${esc(a.datos.texto)}</p>` : ''}${coach() ? `<div class="fila"><button class="mini" data-act="editarAviso" data-id="${a.id}">Editar</button><button class="mini" data-act="borrar" data-id="${a.id}">Borrar</button></div>` : ''}</div>`;
  const ausHTML = (a, conNombre, nom = '') => `<div class="aviso ausencia"><small>${conNombre ? esc(nom) + ' · ' : ''}${a.datos.fecha === hoy() ? 'Hoy' : esc(fmtF(a.datos.fecha))}${a.datos.fechaFin && a.datos.fechaFin > a.datos.fecha ? ' – ' + esc(fmtF(a.datos.fechaFin)) : ''}</small><b>${esc(MOTIVOS[a.datos.motivo] || 'No viene')}</b>${a.datos.texto ? `<p>${esc(a.datos.texto)}</p>` : ''}${a.autor === S.perfil?.id ? `<button class="mini" data-act="borrar" data-id="${a.id}">Borrar</button>` : ''}</div>`;
  const ausenteEl = (a, f) => a.datos.fecha <= f && (a.datos.fechaFin || a.datos.fecha) >= f;
  const iniciales = n => String(n || '?').trim().split(/\s+/).slice(0, 2).map(w => w[0]).join('').toUpperCase();
  const avatar = (p, cls = '') => p?.datos?.foto ? `<img class="avatar ${cls}" src="${esc(p.datos.foto)}" alt="">` : `<span class="avatar ${cls}" aria-hidden="true">${esc(iniciales(p?.nombre))}</span>`;
  const tags = ds => (ds || []).map(d => `<span class="tag ${d}">${d === 'dmt' ? 'DMT' : 'TRA'}</span>`).join(' ');
  const ESQ = { atras: 'Esqueleto atrás', adelante: 'Esqueleto adelante' };
  const ESQ_AYUDA = {
    adelante: 'Solo haces los elementos hacia delante del ejercicio. Los que son hacia atrás se cambian por mortales básicos atrás.',
    atras: 'Solo haces los elementos hacia atrás del ejercicio. Los que son hacia delante se cambian por baranis (4 1).'
  };
  // Sentido de un elemento de trampolín: 'f' adelante, 'b' atrás, '' salto sin mortal
  const SIMPLES_DIR = { t40: 'f', t41: 'f', t43: 'f', t45: 'f', t47: 'f', t50: 'f', t51: 'f', t3a: 'f', t4b: 'b', t42: 'b', t44: 'b', t46: 'b', t3b: 'b' };
  const DIR_TRA = {}; EL.TRA_GRUPOS.forEach(g => g.items.forEach(i => { const n = g.g.toLowerCase(); DIR_TRA[i.id] = SIMPLES_DIR[i.id] || (n.includes('adelante') ? 'f' : n.includes('atrás') ? 'b' : i.m >= 2 ? (+String(i.code).trim().split(/\s+/).pop() % 2 ? 'f' : 'b') : ''); }));
  const dirEl = e => !e ? '' : e.cat === 'tra' ? (DIR_TRA[e.id] || '') : (e.d || '');
  // Esqueleto de una rutina: los elementos del otro sentido se cambian por un básico
  function esqueleto(els, tipo) {
    return (els || []).filter(Boolean).map(e => {
      const d = dirEl(e);
      if (tipo === 'adelante' && d === 'b') return { ...EL.tra('t4b', 'o'), cambiado: true };
      if (tipo === 'atras' && d === 'f') return { ...EL.tra('t41', 'o'), cambiado: true };
      return e;
    });
  }
  const listaEsq = l => `<ol class="rut ver">${l.map((e, i) => `<li class="${e.cambiado ? 'cambiado' : ''}"><span class="n">${i + 1}</span><span>${esc(EL.txt(e))}${e.cambiado ? ' <small>(cambiado)</small>' : ''}</span></li>`).join('')}</ol>`;
  // ¿Un ejercicio completo tiene elementos distintos a la rutina apuntada?
  const esModificada = (x, rut) => (x.elementos || []).some((e, i) => EL.clave(e) !== EL.clave((rut || [])[i]));

  // ----- Clasificación por puntos -----
  // Decidido por Nico: pase completo de DMT igual a sus pases actuales +10, distinto +5 (2 pases = 1 rutina de trampolín)
  const PUNTOS = { completa: 20, modificada: 10, dmt: 10, dmtMod: 5, objetivo: 5, muelle: -3 };
  const puntosDe = c => c.completas * PUNTOS.completa + c.modificadas * PUNTOS.modificada + (c.dmt || 0) * PUNTOS.dmt + (c.dmtMod || 0) * PUNTOS.dmtMod + c.objetivos * PUNTOS.objetivo + c.muelles * PUNTOS.muelle;
  const mesDe = f => String(f || hoy()).slice(0, 7);
  const finMes = m => { const [y, mm] = m.split('-').map(Number); return fechaTxt(new Date(y, mm, 0)); };
  const mesTxt = m => { const [y, mm] = m.split('-').map(Number); return `${MESES_L[mm - 1]} ${y}`; };
  const MESES_L = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
  const mesMas = (m, n) => { const [y, mm] = m.split('-').map(Number); const d = new Date(y, mm - 1 + n, 1); return fechaTxt(d).slice(0, 7); };
  async function clasificacion(mes, desde, hasta) {
    const [filas, ps] = await Promise.all([DB.clasificacion(desde || mes + '-01', hasta || finMes(mes)), P()]);
    return ps.filter(p => p.rol === 'gimnasta').map(p => {
      const f = filas.find(x => x.gimnasta === p.id) || {};
      const c = { completas: +f.completas || 0, modificadas: +f.modificadas || 0, dmt: +f.dmt_completos || 0, dmtMod: +f.dmt_modificados || 0, objetivos: +f.objetivos || 0, muelles: +f.muelles || 0 };
      return { p, c, pts: puntosDe(c) };
    }).sort((a, b) => b.pts - a.pts || a.p.nombre.localeCompare(b.p.nombre));
  }

  // ----- Cama elástica: marcas de cada salto para el HD -----
  // Dibujo de 214 × 428 (la cama mide 2,14 × 4,28 m), a lo largo en vertical. Zonas del dibujo de jueces que mandó Nico:
  // centro 0,0 · a cada lado (a lo largo) 0,1 · bandas laterales y extremos 0,3 · esquinas 0,5
  const HD_X = [52, 162], HD_Y = [104, 154, 276, 324];
  const dedHD = p => {
    const lado = p.x < HD_X[0] || p.x > HD_X[1], extremo = p.y < HD_Y[0] || p.y > HD_Y[3];
    if (lado) return extremo ? 0.5 : 0.3;
    if (extremo) return 0.3;
    return p.y >= HD_Y[1] && p.y <= HD_Y[2] ? 0 : 0.1;
  };
  // H = elementos válidos (10 si no hay caída) − suma de deducciones
  const calcHD = (m, max = 10) => { const l = (m || []).slice(0, max); const ded = Math.round(l.reduce((a, p) => a + dedHD(p), 0) * 10) / 10; return { n: l.length, ded, H: Math.round(Math.max(0, max - ded) * 10) / 10 }; };
  const camaFondo = `<rect x="0" y="0" width="214" height="428" class="z3"/>
    <rect x="0" y="0" width="52" height="104" class="z5"/><rect x="162" y="0" width="52" height="104" class="z5"/><rect x="0" y="324" width="52" height="104" class="z5"/><rect x="162" y="324" width="52" height="104" class="z5"/>
    <rect x="52" y="104" width="110" height="220" class="z1"/><rect x="52" y="154" width="110" height="122" class="z0"/>
    <g class="lin"><rect x="0" y="0" width="214" height="428"/><line x1="52" y1="0" x2="52" y2="428"/><line x1="162" y1="0" x2="162" y2="428"/><line x1="0" y1="104" x2="214" y2="104"/><line x1="0" y1="324" x2="214" y2="324"/><line x1="52" y1="154" x2="162" y2="154"/><line x1="52" y1="276" x2="162" y2="276"/></g>
    <line x1="107" y1="200" x2="107" y2="230" class="eje"/><line x1="92" y1="215" x2="122" y2="215" class="eje"/>
    <text x="26" y="56" class="zt">0,5</text><text x="188" y="56" class="zt">0,5</text><text x="26" y="380" class="zt">0,5</text><text x="188" y="380" class="zt">0,5</text>
    <text x="107" y="56" class="zt">0,3</text><text x="107" y="380" class="zt">0,3</text><text x="26" y="218" class="zt">0,3</text><text x="188" y="218" class="zt">0,3</text>
    <text x="107" y="134" class="zt">0,1</text><text x="107" y="304" class="zt">0,1</text><text x="107" y="248" class="zt">0,0</text>`;
  function camaHTML(k, marcas, editable, max = 10) {
    const m = marcas || []; const c = calcHD(m, max);
    return `<div class="dibujo"><svg class="cama" viewBox="0 0 214 428" ${editable ? `data-act="marcaCama" data-k="${k}"` : ''} role="img" aria-label="Cama elástica con ${m.length} marcas">${camaFondo}
      ${m.map((p, i) => `<g class="marca"><circle cx="${p.x}" cy="${p.y}" r="12"/><text x="${p.x}" y="${p.y + 4}">${i + 1}</text></g>`).join('')}</svg>
      <div class="dib-info">${editable ? `<p class="ayuda">Toca la cama donde cae cada salto, en orden (hasta 10).</p>` : ''}
      <p><b>${c.n}/${max}</b> saltos marcados</p><p>Deducción <b>−${f1(c.ded)}</b></p><p class="hd-n">H <b>${f1(c.H)}</b></p>
      ${editable && m.length ? `<div class="fila"><button type="button" class="mini" data-act="quitarMarca" data-k="${k}">Quitar última</button><button type="button" class="mini" data-act="borrarMarcas" data-k="${k}">Borrar</button></div>` : ''}
      <p class="ayuda">Zonas y deducciones del dibujo de jueces.</p></div></div>`;
  }
  // ----- Colchoneta de DMT con rectángulos: rojo (zona A), amarillo (B), azul (C) -----
  // Un toque = clavado. Cada toque más = un paso (a otra zona o dentro de la misma).
  // FIG DMT 2025-2028: caer en B penaliza 0,6 y en C 1,0 (§18.8.1-2); pasar de A a B, de A a C o de B a C penaliza 0,2 (§18.8.3);
  // cada paso resta 0,1 de ejecución, máximo 0,3 por falta de estabilidad (§19.2.2.1).
  const DIANA = [['rojo', 'A', 0, 40, 55], ['amarillo', 'B', 0.6, 67, 96], ['azul', 'C', 1.0, 92, 136]];
  const zonaDiana = p => { for (let i = 0; i < DIANA.length; i++) { const [, , , rx, ry] = DIANA[i]; if (Math.abs(p.x - 100) <= rx && Math.abs(p.y - 150) <= ry) return i; } return 2; };
  function calcAterr(t) {
    if (!t || !t.length) return null;
    const z = t.map(zonaDiana); let salidas = 0;
    for (let i = 1; i < z.length; i++) if (z[i] > z[i - 1]) salidas++;
    const pasos = t.length - 1;
    return { zonas: z.map(i => DIANA[i][0]), pasos, salidas, P: Math.round((DIANA[z[0]][2] + 0.2 * salidas) * 10) / 10, aterr: Math.min(0.3, pasos / 10), clavado: pasos === 0 };
  }
  const nomZ = z => (ZONAS_DMT[z] || z).toLowerCase();
  const aterrTexto = a => !a ? '' : a.clavado ? `Clavado en ${nomZ(a.zonas[0])}`
    : `Cae en ${nomZ(a.zonas[0])} y da ${a.pasos} ${a.pasos === 1 ? 'paso' : 'pasos'} (${a.zonas.map(nomZ).join(' → ')})`;
  function dianaHTML(k, toques, editable) {
    const t = toques || []; const a = calcAterr(t);
    return `<div class="dibujo"><svg class="diana" viewBox="0 0 200 300" ${editable ? `data-act="marcaDiana" data-k="${k}"` : ''} role="img" aria-label="Colchoneta de DMT. ${esc(aterrTexto(a) || 'Sin marcar')}">
      <rect x="0" y="0" width="200" height="300" rx="10" class="d-fondo"/>${DIANA.slice().reverse().map(([z, , , rx, ry]) => `<rect x="${100 - rx}" y="${150 - ry}" width="${2 * rx}" height="${2 * ry}" rx="6" class="d-${z}"/>`).join('')}
      <text x="100" y="12" class="zt">↓ llegada del pase</text>
      ${t.map((p, i) => `<g class="${i ? 'paso-m' : 'marca'}">${i ? `<rect x="${p.x - 9}" y="${p.y - 9}" width="18" height="18" rx="5"/>` : `<circle cx="${p.x}" cy="${p.y}" r="11"/>`}<text x="${p.x}" y="${p.y + 4}">${i || 'C'}</text></g>`).join('')}</svg>
      <div class="dib-info">${editable ? `<p class="ayuda">Toca dónde caes: un toque = clavado. Si das pasos, toca después dónde pones cada uno (en otra zona o en la misma).</p>` : ''}
      ${a ? `<p><b>${esc(aterrTexto(a))}</b></p><p>Penalización zona <b>−${f1(a.P)}</b></p><p>Pasos <b>−${f1(a.aterr)}</b> de ejecución</p>` : '<p>Sin marcar</p>'}
      ${editable && t.length ? `<div class="fila"><button type="button" class="mini" data-act="quitarMarca" data-k="${k}">Quitar última</button><button type="button" class="mini" data-act="borrarMarcas" data-k="${k}">Borrar</button></div>` : ''}
      <p class="ayuda">Rojo sin penalización · amarillo −0,6 · azul −1,0 · salir a una zona peor −0,2 · cada paso −0,1 (máx. 0,3).</p></div></div>`;
  }
  // Coordenadas de un toque dentro del dibujo
  const toqueSvg = (el, e, w, h) => { const svg = el.closest('svg'); const r = svg.getBoundingClientRect(); return { x: Math.round(Math.min(w, Math.max(0, (e.clientX - r.left) / r.width * w))), y: Math.round(Math.min(h, Math.max(0, (e.clientY - r.top) / r.height * h))) }; };
  // Selector de vídeo: el archivo se guarda en el borrador, así no se pierde al redibujar la pantalla
  const elegirVideo = (k, f) => f ? `<p class="video-listo">✓ Vídeo listo: ${esc(f.name || 'vídeo')} <button type="button" class="mini" data-act="quitarVid" data-k="${k}">Quitar</button></p>`
    : `<label class="subir-video">Elegir vídeo de la galería<input type="file" accept="video/*" data-vid="${k}"></label>
      <p class="ayuda">Opcional, para que tu entrenador/a lo puntúe. Se comprime al guardar y se borra cuando lo puntúa.</p>`;
  const sinTilde = t => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const vacio = t => `<p class="vacio">${esc(t)}</p>`;
  // Pantalla vacía con dibujo y, si hace falta, un botón para empezar
  const vacioIlu = (n, t, btn = '') => `<div class="vacio-ilu">${ilu(n)}<p>${esc(t)}</p>${btn}</div>`;
  // Confeti con los colores del club al cumplir un objetivo
  function confeti() { return; // v23: sin confeti (estilo más sobrio)
  }
  function confetiViejo() {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const box = document.createElement('div'); box.className = 'confeti'; box.setAttribute('aria-hidden', 'true');
    const col = ['#84018f', '#f3e60e', '#138a4b', '#b23ad1', '#ffffff'];
    for (let i = 0; i < 46; i++) { const c = document.createElement('i'); c.style.cssText = `left:${Math.random() * 100}%;background:${col[i % col.length]};animation-delay:${Math.random() * 0.35}s;animation-duration:${1.4 + Math.random()}s;--x:${(Math.random() - 0.5) * 160}px;--r:${Math.random() * 720 - 360}deg`; box.appendChild(c); }
    document.body.appendChild(box); setTimeout(() => box.remove(), 2800);
  }
  // Pantalla encendida mientras se suben vídeos (si el móvil lo permite) y aviso si se intenta cerrar la app
  async function pantallaEncendida() {
    let lock = null; try { lock = await navigator.wakeLock?.request('screen'); } catch (e) { }
    S._subiendo = true;
    return () => { S._subiendo = false; try { lock && lock.release(); } catch (e) { } };
  }
  window.addEventListener('beforeunload', e => { if (S._subiendo) { e.preventDefault(); e.returnValue = ''; } });
  const estrellas = n => n ? `<span class="estrellas" aria-label="${n} de 5">${'★'.repeat(n)}${'☆'.repeat(5 - n)}</span>` : '';

  function resumenPasada(x) {
    if (x.tipo === 'otro') return x.modo === 'esqueleto' ? `${ESQ[x.esq] || 'Esqueleto'} ×${+x.veces || 1}${x.caida ? ' · con caída' : ' · sin caída'}`
      : `Salto a salto · ${(x.saltos || []).length} saltos${x.caida ? ' · con caída' : ''}`;
    if (x.tipo === 'partes') return `Partes ${x.desde}–${x.hasta}${(+x.reps || 1) > 1 ? ' ×' + x.reps : ''}`;
    return `${RUT[x.rutina] || 'Libre'} completa${x.caida ? ` · caída en el ${x.elementoCaida}` : ''}${x.tof ? ` · ToF ${f2(x.tof)}` : ''}`;
  }
  function resumenEntreno(r) {
    const d = r.datos;
    if (r.tipo === 'entreno_tra') {
      const l = pasadasDe(r); const comp = l.filter(x => x.tipo === 'completa').length;
      return `Trampolín · ${nPasadas(l)} pasadas${comp ? ` (${comp} ${comp === 1 ? 'rutina completa' : 'rutinas completas'})` : ''}`;
    }
    return `DMT · ${(d.pases || []).length} pases · ${(d.entradas || []).reduce((a, x) => a + (+x.reps || 0), 0)} entradas · ${(d.salidas || []).reduce((a, x) => a + (+x.reps || 0), 0)} salidas`;
  }
  // Lo que se puede puntuar: pasadas de trampolín o pases completos de DMT
  const itemsDe = r => r.tipo === 'entreno_tra' ? pasadasDe(r) : (r.datos.pases || []);
  const porPuntuar = r => itemsDe(r).some(x => x.video && !x.puntuacion);
  async function listaEntrenos(lista, conNombre) {
    if (!lista.length) return vacioIlu('tra', 'Aún no hay entrenos apuntados.', !coach() && S.vista !== 'entreno' ? '<button class="btn sec" data-act="tab" data-v="entreno">Apuntar mi primer entreno</button>' : '');
    const ps = await P();
    return `<ul class="lista">${lista.map(r => {
      const d = r.datos, nom = conNombre ? (ps.find(p => p.id === r.gimnasta) || {}).nombre : '';
      const notas = itemsDe(r).filter(x => x.puntuacion).map(x => x.puntuacion.total);
      const nPend = itemsDe(r).filter(x => x.video && !x.puntuacion).length;
      const badge = `${notas.length ? `<span class="pill ok" title="Mejor nota del entreno">★ ${f2(Math.max(...notas))}</span>` : ''}${nPend ? `<span class="pill alerta">${nPend === 1 ? 'Vídeo' : nPend + ' vídeos'} por puntuar</span>` : ''}`;
      return `<li class="${r.tipo === 'entreno_dmt' ? 'dmt' : 'tra'}"><button class="fila-btn con-ilu" data-act="verEntreno" data-id="${r.id}">${ilu(r.tipo === 'entreno_dmt' ? 'dmt' : 'tra', 'mini-ilu')}<span><small class="disc-n">${r.tipo === 'entreno_dmt' ? 'Doble minitramp' : 'Trampolín'}</small><b>${conNombre ? esc(nom) + ' · ' : ''}${esc(fmtF(d.fecha))}</b><small>${esc(resumenEntreno(r).replace(/^(Trampolín|DMT) · /, ''))}</small></span><span class="der">${estrellas(d.valoracion)}${badge}</span></button></li>`;
    }).join('')}</ul>`;
  }

  // ================= VISTAS =================
  const V = {};
  const A = {};

  V.bienvenida = async () => {
    const s = window.DB_LS.get('entrenos-demo-v1');
    const ps = s ? s.perfiles : [];
    return `<div class="portada"><div class="marca"><span class="logo grande"></span><h1>Entrenos CGAV</h1><div class="disc"><span class="tag tra">Trampolín</span><span class="tag dmt">Doble minitramp</span></div></div>
      <div class="tarjeta"><h2>Modo de prueba</h2><p>Esta vista previa guarda los datos solo en este dispositivo. Cuando conectemos la base de datos gratuita, todo el equipo compartirá la misma información.</p>
      <div class="col"><button class="btn" data-act="sembrar">Probar con datos de ejemplo</button><button class="btn sec" data-act="nuevoDemo">Empezar de cero</button></div></div>
      ${ps.length ? `<div class="tarjeta"><h3>Entrar como</h3><ul class="lista">${ps.map(p => `<li><button class="fila-btn" data-act="entrarComo" data-id="${p.id}"><span><b>${esc(p.nombre)}</b><small>${p.rol === 'entrenador' ? 'Entrenador/a' : 'Gimnasta ' + esc(p.categoria || '')}</small></span></button></li>`).join('')}</ul>
      <button class="mini" data-act="borrarDemo">Borrar los datos de prueba</button></div>` : ''}</div>`;
  };

  V.login = async () => `<div class="portada"><div class="marca"><span class="logo grande"></span><h1>Entrenos CGAV</h1><div class="disc"><span class="tag tra">Trampolín</span><span class="tag dmt">Doble minitramp</span></div></div>
    <form class="tarjeta" data-f="login"><h2>${S.p.crear ? 'Crear cuenta' : 'Entrar'}</h2>
      <label>Email<input id="l-email" name="email" type="email" autocomplete="email" required></label>
      <label>Contraseña<input name="password" type="password" autocomplete="${S.p.crear ? 'new-password' : 'current-password'}" minlength="6" required></label>
      ${S.p.err ? `<p class="err">${esc(S.p.err)}</p>` : ''}
      <button class="btn">${S.p.crear ? 'Crear cuenta' : 'Entrar'}</button>
      <button type="button" class="btn sec" data-act="loginModo">${S.p.crear ? 'Ya tengo cuenta' : 'Soy nuevo/a: crear cuenta'}</button></form></div>`;

  V.onboarding = async () => {
    const d = S.draft.on || (S.draft.on = { rol: 'gimnasta', disciplinas: ['tra'], nombre: S.perfil?.nombre || '' });
    return `<div class="portada"><form class="tarjeta" data-f="onboarding"><h2>¡Bienvenido/a!</h2><p>Cuéntanos quién eres.</p>
      ${S.perfil ? '' : `<label>Código del club<input id="on-club" data-b="on.club" value="${esc(d.club || '')}" autocomplete="off" autocapitalize="characters" required></label>
      <p class="ayuda">Solo los miembros del club pueden entrar. Pídeselo a tu entrenador/a.${DB.modo === 'demo' ? ' En el modo de prueba es <b>CGAV</b>.' : ''}</p>`}
      <label>Nombre<input id="on-nombre" data-b="on.nombre" value="${esc(d.nombre)}" required autocomplete="given-name"></label>
      <fieldset><legend>Soy</legend><div class="seg">${[['gimnasta', 'Gimnasta'], ['entrenador', 'Entrenador/a']].map(([v, t]) => `<button type="button" data-act="setD" data-k="on.rol" data-v="${v}" class="${d.rol === v ? 'on' : ''}">${t}</button>`).join('')}</div></fieldset>
      ${d.rol === 'gimnasta' ? `
        <fieldset><legend>Soy</legend><div class="seg">${Object.entries(SEXO).map(([v, t]) => `<button type="button" data-act="setD" data-k="on.sexo" data-v="${v}" class="${d.sexo === v ? 'on' : ''}">${t}</button>`).join('')}</div></fieldset>
        <label>Categoría<select id="on-cat" data-b="on.categoria" required><option value="">Elige…</option>${CATS.map(c => `<option${d.categoria === c ? ' selected' : ''}>${c}</option>`).join('')}</select></label>
        <fieldset><legend>Disciplina</legend><div class="seg">${[['tra', 'Trampolín'], ['dmt', 'Doble minitramp'], ['ambas', 'Las dos']].map(([v, t]) => {
          const on = v === 'ambas' ? d.disciplinas.length === 2 : d.disciplinas.length === 1 && d.disciplinas[0] === v;
          return `<button type="button" data-act="setDisc" data-v="${v}" class="${on ? 'on' : ''} b-${v === 'dmt' ? 'dmt' : 'tra'}">${t}</button>`;
        }).join('')}</div></fieldset>`
        : `<label>Código de entrenador<input id="on-cod" data-b="on.codigo" value="${esc(d.codigo || '')}" autocomplete="off" required></label>
           <p class="ayuda">Te lo da quien administra la app.${DB.modo === 'demo' ? ' En el modo de prueba es <b>ENTRENA</b>.' : ''}</p>`}
      <label>Foto de perfil (opcional, muy recomendable)<input id="on-foto" type="file" accept="image/*"></label>
      ${S.p.err ? `<p class="err">${esc(S.p.err)}</p>` : ''}
      <button class="btn">Empezar</button></form></div>`;
  };

  // ---------- inicio ----------
  V.inicio = async () => {
    const [comps, avisos] = await Promise.all([L({ tipo: 'competicion' }), L({ tipo: 'aviso' })]);
    const avisosR = avisos.slice().sort((a, b) => (b.datos.fecha || '').localeCompare(a.datos.fecha || '')).slice(0, 3);
    const ios = /iphone|ipad|ipod/i.test(navigator.userAgent) && !navigator.standalone && !matchMedia('(display-mode: standalone)').matches && DB.modo !== 'demo' && !window.DB_LS.get('instalar-visto');
    const banner = (ios ? `<div class="tarjeta instalar"><b>Instala la app</b><p>En Safari pulsa el botón Compartir y luego <b>Añadir a pantalla de inicio</b>.</p><button class="mini" data-act="instalarVisto">Entendido</button></div>` : '')
      + tarjetaCola()
      + (pushPosible() && Notification.permission === 'default' && !window.DB_LS.get('push-visto') ? `<div class="tarjeta instalar push">${ilu('campana')}<div><b>Activa las notificaciones</b><p>${coach() ? 'Te avisamos cuando un gimnasta diga que no viene.' : 'Te avisamos cuando haya vídeos del entreno, avisos o notas nuevas.'}</p><div class="fila"><button class="mini on" data-act="pushOn">Activar</button><button class="mini" data-act="pushVisto">Ahora no</button></div></div></div>` : '');
    if (coach()) {
      const [ents, les, gs, aus] = await Promise.all([L({ tipo: ['entreno_tra', 'entreno_dmt'] }), L({ tipo: 'lesion' }), gimnastas(), L({ tipo: 'ausencia' })]);
      const ausP = aus.filter(a => (a.datos.fechaFin || a.datos.fecha) >= hoy()).sort((a, b) => a.datos.fecha.localeCompare(b.datos.fecha));
      const nomG = id => gs.find(g => g.id === id)?.nombre || '—';
      const hace3 = new Date(Date.now() - 3 * 864e5).toISOString().slice(0, 10);
      const wAlert = ents.filter(r => r.datos.wellness && (r.datos.fecha || '') >= hace3 && WELL.some(([c]) => wellMal(c, +r.datos.wellness[c]) && ['cansancio', 'estres', 'dolor'].includes(c)));
      const pend = ents.filter(porPuntuar);
      const activas = les.filter(l => l.datos.activa);
      limpiarVideosEntreno();
      // Resumen de la semana: quién no ha apuntado entrenos en 7 días y quién lleva el wellness mal dos entrenos seguidos
      const sinApuntar = gs.filter(g => !ents.some(e => e.gimnasta === g.id && (e.datos.fecha || '') >= hace(7)));
      const racha = gs.filter(g => { const l = ents.filter(e => e.gimnasta === g.id && e.datos.wellness).sort((a, b) => (b.datos.fecha || '').localeCompare(a.datos.fecha || '')).slice(0, 2);
        return l.length === 2 && l.every(r => ['cansancio', 'estres', 'dolor'].some(c => wellMal(c, +r.datos.wellness[c]))); });
      const pillsG = (l, tab) => l.map(g => `<button class="pill gim-pill" data-act="verGimnasta" data-id="${g.id}" data-tab="${tab}">${esc(g.nombre)}</button>`).join(' ');
      const resumen = gs.length ? `<section class="tarjeta resumen-sem panel p-violeta">${secTit('objetivo', 'Resumen de la semana')}
        <p><b>Sin apuntar entrenos en 7 días</b> <span class="pill${sinApuntar.length ? ' alerta' : ' ok'}">${sinApuntar.length}</span></p>${sinApuntar.length ? `<p class="pills">${pillsG(sinApuntar, 'entrenos')}</p>` : '<p class="ayuda">Todo el equipo ha apuntado algún entreno esta semana.</p>'}
        <p><b>Wellness mal dos entrenos seguidos</b> <span class="pill${racha.length ? ' alerta' : ' ok'}">${racha.length}</span></p>${racha.length ? `<p class="pills">${pillsG(racha, 'wellness')}</p>` : '<p class="ayuda">Nadie lleva cansancio, estrés o dolor altos varios días.</p>'}</section>` : '';
      const ult = window.DB_LS.get('ultima-copia');
      const copia = DB.modo !== 'demo' && (!ult || ult < hace(30)) ? `<div class="tarjeta instalar"><b>Haz una copia de seguridad</b><p>${ult ? 'La última es del ' + esc(fmtF(ult)) + '.' : 'Aún no has hecho ninguna.'} El plan gratis no guarda copias: descárgala una vez al mes.</p><button class="mini" data-act="ir" data-v="datosClub">Hacer copia</button></div>` : '';
      return `${banner}${copia}${cuentaAtras(comps, avisos)}
        <button class="tarjeta ve-boton panel p-morado" data-act="ir" data-v="videosEntreno">${ilu('video')}<span><b>Vídeos del entreno</b><small>Envía al equipo los vídeos de hoy</small></span><span class="m-sig">${ico('sig')}</span></button>
        <section class="panel p-violeta">${secTit('puntuar', 'Vídeos por puntuar', `<span class="pill">${pend.length}</span>`)}${pend.length ? await listaEntrenos(pend, true) : vacio('No hay vídeos pendientes.')}</section>
        <section class="panel p-oro">${secTit('ausencia', 'Ausencias avisadas', `<span class="pill">${ausP.length}</span>`)}${ausP.length ? ausP.map(a => ausHTML(a, true, nomG(a.gimnasta))).join('') : vacio('Nadie ha avisado de que falta.')}</section>
        ${wAlert.length ? `<section class="panel p-magenta">${secTit('corazon', 'Wellness para vigilar', `<span class="pill alerta">${wAlert.length}</span>`)}<ul class="lista">${wAlert.map(r => `<li><button class="fila-btn" data-act="verEntreno" data-id="${r.id}"><span><b>${esc(nomG(r.gimnasta))} · ${esc(fmtF(r.datos.fecha))}</b><small>${wellResumen(r.datos.wellness)}</small></span></button></li>`).join('')}</ul></section>` : ''}
        <section class="sec-lesion panel p-granate">${secTit('lesion', 'Lesiones activas', `<span class="pill">${activas.length}</span>`)}${activas.length ? `<ul class="lista">${activas.map(l => `<li><button class="fila-btn" data-act="verGimnasta" data-id="${l.gimnasta}" data-tab="lesiones"><span><b>${esc(gs.find(g => g.id === l.gimnasta)?.nombre || '—')}</b><small>${esc(l.datos.tipo)} · ${esc(l.datos.zona)} · ${l.datos.intensidad}/10</small></span></button></li>`).join('')}</ul>` : vacio('Nadie tiene lesiones activas.')}</section>
        ${resumen}
        <section class="tablon panel p-amarillo">${secTit('aviso', 'Avisos', '<button class="mini" data-act="tab" data-v="calendario">Nuevo aviso</button>')}${avisosR.map(avisoHTML).join('') || vacio('Sin avisos.')}</section>
        <p class="pie">${gs.length} gimnastas en el equipo.</p>`;
    }
    const yo = S.perfil.id;
    const [obj, ents, les, aus] = await Promise.all([L({ tipo: 'objetivo' }), L({ tipo: ['entreno_tra', 'entreno_dmt'], gimnasta: yo }), L({ tipo: 'lesion', gimnasta: yo }), L({ tipo: 'ausencia', gimnasta: yo })]);
    const misAus = aus.filter(a => a.datos.fecha >= hoy()).sort((a, b) => a.datos.fecha.localeCompare(b.datos.fecha));
    const hoyObj = obj.filter(o => (o.gimnasta === yo || o.gimnasta == null) && (o.datos.periodo === 'dia' || (o.autor !== yo && o.datos.periodo === 'semana')));
    const activa = les.find(l => l.datos.activa);
    limpiarVideosEntreno(); const misVids = await tarjetaVideosEntreno();
    return `${banner}${cuentaAtras(comps, avisos)}
      <div class="fila"><button class="btn grande" data-act="tab" data-v="entreno">Apuntar entreno</button></div>
      <button class="btn sec" data-act="nuevaAusencia">No puedo ir a entrenar</button>${misVids}
      ${misAus.length ? `<section><h3>Mis avisos de ausencia</h3>${misAus.map(a => ausHTML(a, false)).join('')}</section>` : ''}
      ${!S.perfil.datos?.sexo ? `<div class="tarjeta instalar"><b>Dinos si eres chica o chico</b><p>Lo necesita la app para calcular bien el bonus de triples de tu rutina.</p><button class="mini" data-act="ir" data-v="perfil">Ir a mi perfil</button></div>` : ''}
      ${!S.perfil.datos?.foto ? `<div class="tarjeta instalar"><b>Pon tu foto de perfil</b><p>Así tu entrenador/a te reconoce más fácilmente.</p><button class="mini" data-act="ir" data-v="perfil">Añadir foto</button></div>` : ''}
      ${activa ? `<div class="tarjeta aviso-err"><b>Tienes una lesión activa</b><p>${esc(activa.datos.zona)} · ${activa.datos.intensidad}/10. Avísala a tu entrenador/a.</p><button class="mini" data-act="ir" data-v="lesiones">Ver</button></div>` : ''}
      ${await tarjetaClasif()}
      <section class="panel p-violeta">${secTit('objetivo', 'Para hoy y esta semana', '<button class="mini" data-act="tab" data-v="objetivos">Todos</button>')}${hoyObj.length ? `<ul class="checks">${hoyObj.map(objetivoItem).join('')}</ul>` : vacioIlu('objetivo', 'Sin objetivos para hoy.', '<button class="mini" data-act="tab" data-v="objetivos">Poner un objetivo</button>')}</section>
      <section class="tablon panel p-amarillo">${secTit('aviso', 'Avisos')}${avisosR.map(avisoHTML).join('') || vacio('Sin avisos.')}</section>
      <section class="tarjeta contorno c-oscuro"><div class="tit sec-ilu">${ilu('tra')}<h3>Últimos entrenos</h3></div>${await listaEntrenos(ents.slice(0, 3))}</section>`;
  };

  // ---------- rutina / pases ----------
  V.rutina = async () => {
    const yo = S.perfil.id; let html = '';
    if (tiene('tra')) {
      const rec = (await L({ tipo: 'rutina', gimnasta: yo }))[0];
      const bloque = (k, campo, titulo) => {
        const els = S.draft[k] || (S.draft[k] = (rec?.datos[campo] || []).slice());
        while (els.length < 10) els.push(null);
        const dd = EL.ddRutina(els, null, umbralTriples(S.perfil));
        return `<section class="tarjeta tra"><div class="tit"><h2>${titulo} <span class="tag tra">TRA</span></h2><span class="dd">D ${f1(dd.total)}</span></div>
          <ol class="rut">${els.map((e, i) => `<li><span class="n">${i + 1}</span>${selEl(k + '.' + i, e, 'tra')}<span class="v${dd.repetidos[i] ? ' rep' : ''}">${e ? f1(dd.det[i]) : ''}</span></li>`).join('')}</ol>
          ${dd.repetidos.some(Boolean) ? '<p class="ayuda">Los elementos repetidos no suman dificultad.</p>' : ''}
          ${dd.bonus ? `<p class="ayuda">Incluye +${f1(dd.bonus)} por ${dd.triples} triples (0,3 por cada triple diferente a partir del ${umbralTriples(S.perfil) + 1}.º).</p>` : ''}
          <button class="btn" data-act="guardarRutina" data-id="${rec?.id || ''}">Guardar rutinas</button></section>`;
      };
      html += bloque('rut', 'elementos', conObligatorio() ? 'Ejercicio libre' : 'Rutina de trampolín');
      if (conObligatorio()) html += bloque('obl', 'obligatorio', 'Ejercicio obligatorio');
    }
    if (tiene('dmt')) {
      const rec = (await L({ tipo: 'pases_dmt', gimnasta: yo }))[0];
      const p = S.draft.pas || (S.draft.pas = JSON.parse(JSON.stringify(rec?.datos || { actuales: {}, objetivo: {} })));
      const bloque = (k, t) => `<h3>${t}</h3>${['p1', 'p2'].map(n => {
        const x = get(p, `${k}.${n}`) || {}; const tot = EL.ddDmt(x.entrada) + EL.ddDmt(x.salida);
        return `<div class="pase"><div class="tit"><b>Pase ${n.slice(1)}</b><span class="dd">D ${f1(tot)}</span></div>
          <label>Entrada${selEl(`pas.${k}.${n}.entrada`, x.entrada, 'dmt')}</label><label>Salida${selEl(`pas.${k}.${n}.salida`, x.salida, 'dmt')}</label></div>`;
      }).join('')}`;
      html += `<section class="tarjeta dmt"><h2>Doble minitramp <span class="tag dmt">DMT</span></h2>${bloque('actuales', 'Pases actuales')}${bloque('objetivo', 'Pases objetivo')}
        <button class="btn" data-act="guardarPases" data-id="${rec?.id || ''}">Guardar pases</button></section>`;
    }
    return html + `<p class="pie">Dificultad calculada con el código FIG 2025-2028. Si un valor no coincide, elige "Otro elemento" y escribe el valor correcto.</p>`;
  };

  // ---------- entreno ----------
  V.entreno = async () => {
    const yo = S.perfil.id;
    const disc = S.p.disc || (tiene('tra') ? 'tra' : 'dmt');
    const seg = tiene('tra') && tiene('dmt') ? `<div class="seg ancho con-img">${['tra', 'dmt'].map(d => `<button data-act="setP" data-k="disc" data-v="${d}" class="${disc === d ? 'on' : ''} b-${d}">${ilu(d)}<span>${DISC[d]}</span></button>`).join('')}</div>` : `<div class="disc-cab ${disc}">${ilu(disc)}<b>${DISC[disc]}</b></div>`;
    const form = disc === 'tra' ? await formTra(yo) : await formDmt(yo);
    const ents = await L({ tipo: ['entreno_tra', 'entreno_dmt'], gimnasta: yo });
    return `${seg}<div class="${disc}">${form}</div><section><div class="tit"><h3>Historial</h3></div>${await listaEntrenos(ents)}</section>`;
  };

  async function formTra(yo) {
    const rec = (await L({ tipo: 'rutina', gimnasta: yo }))[0]?.datos || {};
    const rutDe = k => (k === 'obligatorio' ? rec.obligatorio : rec.elementos) || [];
    const d = S.draft.et || (S.draft.et = { fecha: hoy(), notas: '', pasadas: [], nueva: null, muelles: 0 });
    S._rut = rec;
    const nuevaBase = (tipo, prev = {}) => ({ tipo, rutina: tipo === 'obligatorio' ? 'obligatorio' : 'libre', desde: prev.desde || 1, hasta: prev.hasta || 10, reps: 1, elementos: rutDe(tipo === 'obligatorio' ? 'obligatorio' : 'libre').slice(), caida: false, elementoCaida: 10, tof: '' });
    const n = d.nueva || (d.nueva = nuevaBase('partes'));
    const tipoSel = n.tipo === 'partes' || n.tipo === 'otro' ? n.tipo : n.rutina;
    while (n.elementos.length < 10) n.elementos.push(null);
    const opciones = [['partes', 'Por partes'], ['libre', conObligatorio() ? 'Libre completo' : 'Rutina completa']].concat(conObligatorio() ? [['obligatorio', 'Obligatorio completo']] : []).concat([['otro', 'Otro']]);
    let cuerpo;
    if (n.tipo === 'otro') {
      const modo = n.modo || 'saltos';
      const sub = `<div class="seg ancho">${[['saltos', 'Salto a salto'], ['esqueleto', 'Esqueletos']].map(([v, t]) => `<button type="button" data-act="setD" data-k="et.nueva.modo" data-v="${v}" class="${modo === v ? 'on' : ''}">${t}</button>`).join('')}</div>`;
      if (modo === 'esqueleto') {
        cuerpo = `${sub}<div class="seg ancho">${Object.entries(ESQ).map(([v, t]) => `<button type="button" data-act="setD" data-k="et.nueva.esq" data-v="${v}" class="${(n.esq || 'atras') === v ? 'on' : ''}">${t}</button>`).join('')}</div>
          <p class="ayuda esq-ayuda">${ESQ_AYUDA[n.esq || 'atras']}</p>
          ${rutDe('libre').length ? listaEsq(esqueleto(rutDe('libre'), n.esq || 'atras')) : '<p class="ayuda">Apunta tu rutina en la pestaña Rutina para ver aquí tu esqueleto.</p>'}
          <label>¿Cuántos has hecho?<input id="et-veces" type="number" inputmode="numeric" min="1" data-b="et.nueva.veces" value="${esc(n.veces ?? 1)}"></label>
          <label class="check"><input type="checkbox" data-b="et.nueva.caida" ${n.caida ? 'checked' : ''}> Me he caído</label>`;
      } else {
        const sal = n.saltos || (n.saltos = [null]); const dd = EL.ddRutina(sal, null, umbralTriples(S.perfil));
        cuerpo = `${sub}<p class="ayuda">Pon el elemento de cada salto, en orden.</p>
          <ol class="rut">${sal.map((e, i) => `<li class="con-x"><span class="n">${i + 1}</span>${selEl('et.nueva.saltos.' + i, e, 'tra')}<span class="v">${e ? f1(dd.det[i]) : ''}</span><button type="button" class="icobtn" data-act="quitarFila" data-k="et.nueva.saltos" data-i="${i}" aria-label="Quitar salto">${ico('x')}</button></li>`).join('')}</ol>
          <button type="button" class="mini" data-act="addSalto">+ Añadir salto</button>
          <div class="tit"><span>Dificultad</span><span class="dd">D ${f1(dd.total)}</span></div>
          <label class="check"><input type="checkbox" data-b="et.nueva.caida" ${n.caida ? 'checked' : ''}> Me he caído</label>`;
      }
    } else if (n.tipo === 'partes') {
      const rut = rutDe('libre'); const des = Math.min(+n.desde, +n.hasta), has = Math.max(+n.desde, +n.hasta);
      cuerpo = `<div class="fila"><label>Desde<select data-b="et.nueva.desde" data-r>${[...Array(10)].map((_, i) => `<option${+n.desde === i + 1 ? ' selected' : ''}>${i + 1}</option>`).join('')}</select></label>
        <label>Hasta<select data-b="et.nueva.hasta" data-r>${[...Array(10)].map((_, i) => `<option${+n.hasta === i + 1 ? ' selected' : ''}>${i + 1}</option>`).join('')}</select></label>
        <label>Veces<input id="et-reps" type="number" inputmode="numeric" min="1" data-b="et.nueva.reps" value="${esc(n.reps)}"></label></div>
        ${rut.length ? `<ol class="rut ver">${rut.slice(des - 1, has).map((e, i) => `<li><span class="n">${des + i}</span><span>${esc(EL.txt(e))}</span><span class="v">${e ? f1(EL.ddTra(e)) : ''}</span></li>`).join('')}</ol>`
        : `<p class="ayuda">Apunta primero tu rutina en la pestaña Rutina para ver aquí los elementos.</p>`}`;
    } else {
      const hasta = n.caida ? Math.max(0, +n.elementoCaida - 1) : null;
      const dd = EL.ddRutina(n.elementos, hasta, umbralTriples(S.perfil));
      cuerpo = `${!rutDe(n.rutina).length ? `<p class="ayuda">Aún no has apuntado tu ejercicio ${RUT[n.rutina].toLowerCase()} en la pestaña Rutina.</p>` : ''}
        <label>Tiempo de vuelo (s)<input id="et-tof" type="number" inputmode="decimal" step="0.01" min="0" data-b="et.nueva.tof" value="${esc(n.tof)}"></label>
        <p class="ayuda">Si has cambiado algún elemento, elígelo en su número y la dificultad se recalcula.</p>
        <ol class="rut">${n.elementos.map((e, i) => `<li class="${hasta != null && i >= hasta ? 'tachado' : ''}"><span class="n">${i + 1}</span>${selEl('et.nueva.elementos.' + i, e, 'tra')}<span class="v">${e ? f1(dd.det[i]) : ''}</span></li>`).join('')}</ol>
        <div class="tit"><span>Dificultad</span><span class="dd">D ${f1(dd.total)}</span></div>
        <label class="check"><input type="checkbox" data-b="et.nueva.caida" data-r ${n.caida ? 'checked' : ''}> Me he caído / he parado la rutina</label>
        ${n.caida ? `<label>¿En qué elemento?<select data-b="et.nueva.elementoCaida" data-r>${[...Array(10)].map((_, i) => `<option value="${i + 1}"${+n.elementoCaida === i + 1 ? ' selected' : ''}>Elemento ${i + 1}</option>`).join('')}</select></label>` : ''}
        <h4>Vídeo</h4>${elegirVideo('et.nueva._file', n._file)}
        ${desplegable('hdTra', 'Marcar dónde caes en la cama (HD, opcional)', camaHTML('et.nueva.hd', n.hd, true))}`;
    }
    const lista = d.pasadas.length ? `<ul class="lista pasadas">${d.pasadas.map((x, i) => `<li><span><b>${i + 1}. ${esc(resumenPasada(x))}</b>${x.tipo === 'completa' ? `<small>D ${f1(EL.ddRutina(x.elementos, x.caida ? +x.elementoCaida - 1 : null, umbralTriples(S.perfil)).total)}${x._file ? ' · con vídeo' : ''}</small>` : x.tipo === 'otro' && x.modo !== 'esqueleto' ? `<small>${esc((x.saltos || []).filter(Boolean).map(e => e.cat ? EL.txt(e) : (EL.fig(e) || e.n)).join(' · '))}</small>` : ''}</span><button type="button" class="icobtn" data-act="quitarFila" data-k="et.pasadas" data-i="${i}" aria-label="Quitar pasada">${ico('x')}</button></li>`).join('')}</ul>`
      : '<p class="ayuda">Aún no hay pasadas. Apunta cada una con "Añadir pasada".</p>';
    return `<form class="tarjeta tra" data-f="entrenoTra"><div class="tit"><h2>Nuevo entreno · trampolín</h2></div>
      <label>Fecha<input id="et-fecha" type="date" data-b="et.fecha" value="${esc(d.fecha)}"></label>
      <div class="tit"><h3>Pasadas de hoy</h3><span class="pill">${nPasadas(d.pasadas)}</span></div>${lista}
      <div class="nueva-pasada"><h3>Nueva pasada</h3>
      <div class="seg ancho">${opciones.map(([v, t]) => `<button type="button" data-act="tipoPasada" data-v="${v}" class="${tipoSel === v ? 'on' : ''}">${t}</button>`).join('')}</div>
      ${cuerpo}
      <button type="button" class="btn sec" data-act="addPasada">+ Añadir pasada</button></div>
      <label>Notas del entreno<textarea id="et-notas" data-b="et.notas" rows="2">${esc(d.notas)}</textarea></label>
      ${muellesHTML('et', d.muelles)}
      ${wellnessHTML('et.wellness')}
      <button class="btn">Guardar entreno${d.pasadas.length ? ` (${nPasadas(d.pasadas)} pasadas)` : ''}</button></form>`;
  }

  const muellesHTML = (k, v) => `<label class="muelles">Muelles rotos hoy<input id="${k}-muelles" type="number" inputmode="numeric" min="0" step="1" data-b="${k}.muelles" data-num value="${esc(v ?? 0)}"></label><p class="ayuda">Cada muelle roto resta ${-PUNTOS.muelle} puntos en la clasificación del mes.</p>`;
  function wellnessHTML(k) {
    const w = get(S.draft, k) || {};
    return `<section class="wellness"><div class="tit"><h3>Wellness</h3><small>Cómo te sientes hoy</small></div>
      <p class="ayuda">Mueve cada barra. Cansancio y estrés son obligatorios.</p>
      ${WELL.map(([c, t, ayuda, , oblig]) => { const id = 'w-' + k.replace(/\W/g, '') + c; const v = w[c];
        return `<label class="escala">${t}${oblig ? '' : ' <small>(opcional)</small>'}: <b id="${id}-v">${v ? v : '—'}</b>/10
        <input type="range" min="1" max="10" step="1" value="${v || 5}" data-b="${k}.${c}" data-num data-out="${id}-v" class="${v ? 'tocado' : 'sin-tocar'}" aria-label="${t}">
        <small class="extremos">${ayuda}</small></label>`; }).join('')}</section>`;
  }
  const wellOk = w => w && w.cansancio && w.estres;
  const wellResumen = w => w ? WELL.filter(([c]) => w[c]).map(([c, , , , , corto]) => `<span class="pill${wellMal(c, +w[c]) ? ' alerta' : ''}">${corto} ${w[c]}</span>`).join(' ') : '';
  async function formDmt(yo) {
    const pases = (await L({ tipo: 'pases_dmt', gimnasta: yo }))[0]?.datos.actuales || {}; S._pasesAct = pases;
    const d = S.draft.ed || (S.draft.ed = { fecha: hoy(), entradas: [], salidas: [], pases: [], notas: '', muelles: 0 });
    const filas = (k, t) => `<h3>${t}</h3>${d[k].map((x, i) => `<div class="fila elrep">${selEl(`ed.${k}.${i}.elemento`, x.elemento, 'dmt')}<input type="number" inputmode="numeric" min="0" placeholder="Rep." aria-label="Repeticiones" data-b="ed.${k}.${i}.reps" value="${esc(x.reps ?? '')}"><button type="button" class="icobtn" data-act="quitarFila" data-k="ed.${k}" data-i="${i}" aria-label="Quitar">${ico('x')}</button></div>`).join('')}
      <button type="button" class="mini" data-act="addFila" data-k="ed.${k}">+ Añadir ${t.toLowerCase().slice(0, -1)}</button>`;
    const pasesH = d.pases.map((x, i) => `<div class="pase"><div class="tit"><b>Pase ${i + 1}</b><span class="dd">D ${f1(EL.ddDmt(x.entrada) + EL.ddDmt(x.salida))}</span><button type="button" class="icobtn" data-act="quitarFila" data-k="ed.pases" data-i="${i}" aria-label="Quitar pase">${ico('x')}</button></div>
      <label>Entrada${selEl(`ed.pases.${i}.entrada`, x.entrada, 'dmt')}</label><label>Salida${selEl(`ed.pases.${i}.salida`, x.salida, 'dmt')}</label>
      <h4>Aterrizaje</h4>${dianaHTML(`ed.pases.${i}.toques`, x.toques, true)}
      <h4>Vídeo</h4>${elegirVideo(`ed.pases.${i}._file`, x._file)}</div>`).join('');
    return `<form class="tarjeta dmt" data-f="entrenoDmt"><div class="tit"><h2>Nuevo entreno · DMT</h2></div>
      <label>Fecha<input id="ed-fecha" type="date" data-b="ed.fecha" value="${esc(d.fecha)}"></label>
      ${filas('entradas', 'Entradas')}${filas('salidas', 'Salidas')}
      <h3>Pases completos</h3>${pasesH}
      <div class="fila">${['p1', 'p2'].map(n => pases[n] ? `<button type="button" class="mini" data-act="addPase" data-n="${n}">+ Pase ${n.slice(1)}</button>` : '').join('')}<button type="button" class="mini" data-act="addPase">+ Otro pase</button></div>
      <label>Notas<textarea id="ed-notas" data-b="ed.notas" rows="2">${esc(d.notas)}</textarea></label>
      ${muellesHTML('ed', d.muelles)}
      ${wellnessHTML('ed.wellness')}
      <button class="btn">Guardar entreno</button></form>`;
  }

  // ---------- objetivos ----------
  function objetivoItem(o) {
    const yo = S.perfil.id; const delCoach = o.autor !== yo;
    const hecho = delCoach ? !!(S.perfil.datos?.hechos || {})[o.id] : !!o.datos.hecho;
    return `<li class="${hecho ? 'hecho' : ''}"><label class="check"><input type="checkbox" data-act="toggleObj" data-id="${o.id}" ${hecho ? 'checked' : ''}><span>${esc(o.datos.texto)}${delCoach ? ` <small class="pill">${o.gimnasta ? 'del entrenador' : 'equipo'}</small>` : ''}</span></label>
      ${!delCoach ? `<button class="mini" data-act="borrar" data-id="${o.id}" aria-label="Borrar">Borrar</button>` : ''}</li>`;
  }
  V.objetivos = async () => {
    const yo = S.perfil.id;
    const obj = (await L({ tipo: 'objetivo' })).filter(o => o.gimnasta === yo || o.gimnasta == null);
    const grupos = Object.entries(PERIODOS).map(([k, t]) => {
      const l = obj.filter(o => o.datos.periodo === k);
      return l.length ? `<section><h3>${t}</h3><ul class="checks">${l.map(objetivoItem).join('')}</ul></section>` : '';
    }).join('');
    return `<form class="tarjeta" data-f="objetivo"><h2>Nuevo objetivo</h2>
      <div class="seg ancho">${Object.entries(PERIODOS).map(([k, t]) => `<button type="button" data-act="setD" data-k="ob.periodo" data-v="${k}" class="${(S.draft.ob?.periodo || 'dia') === k ? 'on' : ''}">${{ dia: 'Día', semana: 'Semana', mes: 'Mes', 'año': 'Año' }[k]}</button>`).join('')}</div>
      <label>Objetivo<input id="ob-texto" name="texto" data-b="ob.texto" value="${esc(S.draft.ob?.texto || '')}" required placeholder="Por ejemplo: 5 rutinas sin caída"></label>
      <button class="btn">Añadir</button></form>${grupos || vacioIlu('objetivo', 'Aún no tienes objetivos. Escribe el primero arriba: algo que quieras conseguir hoy o esta semana.')}`;
  };

  // ---------- más ----------
  V.mas = async () => {
    const items = coach()
      ? [['clasificacion', 'Clasificación'], ['objetivosEquipo', 'Objetivos del equipo'], ['prep', 'Preparación física'], ['datosClub', 'Espacio y copia de seguridad'], ['avisosMovil', 'Notificaciones'], ['perfil', 'Mi perfil'], ['guia', 'Cómo funciona la app']]
      : [['clasificacion', 'Clasificación'], ['informe', 'Mi informe del mes'], ['competiciones', 'Competiciones'], ['resultados', 'Mis resultados y progreso'], ['pendientes', 'Elementos por aprender'], ['lesiones', 'Lesiones y dolor'], ['prep', 'Preparación física'], ['avisosMovil', 'Notificaciones'], ['perfil', 'Mi perfil'], ['guia', 'Cómo funciona la app']];
    const acc = { clasificacion: 'verClasif', informe: 'verInforme', guia: 'verGuia' };
    const icM = { clasificacion: 'copa', informe: 'informe', competiciones: 'calendario', resultados: 'medalla', pendientes: 'estrella', lesiones: 'tirita', prep: 'pesa', perfil: 'perfil', objetivosEquipo: 'objetivos', datosClub: 'disco', avisosMovil: 'campana', guia: 'ayuda' };
    // v23: fotos en blanco y negro de fondo (las eligió Nico); sin foto en Notificaciones, Mi perfil y Cómo funciona
    const FOTO = { clasificacion: 'clasificacion', informe: 'informe', competiciones: 'competiciones', resultados: 'resultados', pendientes: 'pendientes', lesiones: 'lesiones', prep: 'prep', objetivosEquipo: 'resultados' };
    return `<ul class="lista grande menu">${items.map(([v, t]) => `<li class="${FOTO[v] ? 'con-foto' : ''}"><button class="fila-btn" data-act="${acc[v] || 'ir'}" data-v="${v}"${FOTO[v] ? ` style="background-image:url('img/menu/${FOTO[v]}.jpg')"` : ''}><span class="m-ico">${ico(icM[v] || 'sig')}</span><b>${t}</b>${FOTO[v] ? '' : `<span class="m-sig">${ico('sig')}</span>`}</button></li>`).join('')}</ul>
      <div class="col">${DB.modo === 'demo' ? '<button class="btn sec" data-act="cambiarUsuario">Cambiar de usuario (prueba)</button>' : '<button class="btn sec" data-act="salir">Cerrar sesión</button>'}</div>
      <p class="pie">Versión 24 · ${DB.modo === 'demo' ? 'modo de prueba, datos solo en este dispositivo' : 'datos compartidos con el equipo'}</p>`;
  };

  // ---------- competiciones ----------
  const finDe = c => c.datos.fechaFin && c.datos.fechaFin > c.datos.fecha ? c.datos.fechaFin : c.datos.fecha;
  const rango = c => finDe(c) !== c.datos.fecha ? `${fmtF(c.datos.fecha)} – ${fmtF(finDe(c))}` : fmtF(c.datos.fecha);
  const desplegable = (id, titulo, cont, abiertoPorDefecto = false) => {
    const abierto = S.abiertos[id] ?? abiertoPorDefecto;
    return `<details class="despl" data-id="${id}"${abierto ? ' open' : ''}><summary>${titulo}</summary><div class="despl-c">${cont}</div></details>`;
  };
  const COLORES = ['#e5372a', '#1747d1', '#f6b800', '#138a4b', '#8a3ffc', '#0d7680'];
  function calendario(comps, avisos) {
    const mes = S.p.mes || hoy().slice(0, 7);
    const [y, m] = mes.split('-').map(Number);
    const primero = new Date(y, m - 1, 1), dias = new Date(y, m, 0).getDate(), hueco = (primero.getDay() + 6) % 7;
    const orden = comps.slice().sort((a, b) => a.datos.fecha.localeCompare(b.datos.fecha));
    const color = c => COLORES[orden.indexOf(c) % COLORES.length];
    const sinE = diasSinEntreno(avisos);
    const mover = n => { const d = new Date(y, m - 1 + n, 1); return d.getFullYear() + '-' + pad(d.getMonth() + 1); };
    let celdas = '';
    for (let i = 0; i < hueco; i++) celdas += '<div class="dia fuera"></div>';
    for (let d = 1; d <= dias; d++) {
      const f = `${y}-${pad(m)}-${pad(d)}`, w = (hueco + d - 1) % 7;
      const enCurso = orden.filter(c => c.datos.fecha <= f && finDe(c) >= f);
      celdas += `<div class="dia${f === hoy() ? ' hoy' : ''}${w >= 5 ? ' finde' : ''}${coach() ? ` pulsable" data-act="diaCal" data-f="${f}" role="button" tabindex="0" aria-label="${d}: añadir o ver competiciones` : ''}"><span class="num-d">${d}</span>${sinE.has(f) ? '<span class="sin" title="No hay entreno">sin entreno</span>' : ''}
        ${enCurso.map(c => { const ini = c.datos.fecha === f || w === 0 || d === 1, fin = finDe(c) === f || w === 6 || d === dias;
          return `<span class="barra-c${ini ? ' ini' : ''}${fin ? ' fin' : ''}" style="background:${color(c)}">${ini ? esc(c.datos.nombre) : '&nbsp;'}</span>`; }).join('')}</div>`;
    }
    const delMes = orden.filter(c => c.datos.fecha.slice(0, 7) <= mes && finDe(c).slice(0, 7) >= mes);
    return `<section class="tarjeta cal"><div class="tit"><button class="icobtn" data-act="setP" data-k="mes" data-v="${mover(-1)}" aria-label="Mes anterior">${ico('atras')}</button>
      <h2>${['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'][m - 1]} ${y}</h2>
      <button class="icobtn sig" data-act="setP" data-k="mes" data-v="${mover(1)}" aria-label="Mes siguiente">${ico('atras')}</button></div>
      <div class="cal-g">${['L', 'M', 'X', 'J', 'V', 'S', 'D'].map(x => `<div class="cab-d">${x}</div>`).join('')}${celdas}</div>
      ${delMes.length ? `<ul class="leyenda">${delMes.map(c => `<li><i style="background:${color(c)}"></i><b>${esc(c.datos.nombre)}</b> <small>${esc(rango(c))}${c.datos.lugar ? ' · ' + esc(c.datos.lugar) : ''}</small></li>`).join('')}</ul>` : '<p class="ayuda">No hay competiciones este mes.</p>'}
      ${coach() ? '<p class="ayuda">Pulsa un día para añadir una competición que empiece ese día.</p>' : ''}
      ${mes !== hoy().slice(0, 7) ? `<button class="mini" data-act="setP" data-k="mes" data-v="${hoy().slice(0, 7)}">Volver a hoy</button>` : ''}</section>`;
  }
  V.competiciones = async () => {
    const [comps, avisos] = await Promise.all([L({ tipo: 'competicion' }), L({ tipo: 'aviso' })]);
    const sinE = diasSinEntreno(avisos);
    const prox = comps.filter(c => diasHasta(finDe(c)) >= 0).sort((a, b) => a.datos.fecha.localeCompare(b.datos.fecha));
    const pas = comps.filter(c => diasHasta(finDe(c)) < 0).sort((a, b) => b.datos.fecha.localeCompare(a.datos.fecha));
    const item = c => `<li class="comp"><div class="fecha-blq"><b>${aFecha(c.datos.fecha).getDate()}</b><small>${MESES[aFecha(c.datos.fecha).getMonth()]}</small></div>
      <div><b>${esc(c.datos.nombre)}</b><small>${esc(rango(c))}${c.datos.hora ? ' · ' + esc(c.datos.hora) : ''}${c.datos.lugar ? ' · ' + esc(c.datos.lugar) : ''}</small>
      ${diasHasta(finDe(c)) >= 0 ? `<small class="pill">${diasHasta(c.datos.fecha) <= 0 ? 'en curso' : 'faltan ' + diasHasta(c.datos.fecha) + ' días · ' + entrenosHasta(c.datos.fecha, sinE) + ' entrenos'}</small>` : ''}
      ${c.datos.notas ? `<p>${esc(c.datos.notas)}</p>` : ''}${c.datos.resultados ? `<p class="res"><b>Resultados:</b> ${esc(c.datos.resultados)}</p>` : ''}
      ${coach() ? `<div class="fila"><button class="mini" data-act="resultados" data-id="${c.id}">${c.datos.resultados ? 'Editar resultados' : 'Añadir resultados'}</button><button class="mini" data-act="editarComp" data-id="${c.id}">Editar</button><button class="mini" data-act="borrar" data-id="${c.id}">Borrar</button></div>` : ''}</div></li>`;
    return `${calendario(comps, avisos)}<!--fin-cal--><section><h3>Próximas</h3>${prox.length ? `<ul class="lista comps">${prox.map(item).join('')}</ul>` : vacio('No hay competiciones programadas.')}</section>
      <section><h3>Recientes</h3>${pas.length ? `<ul class="lista comps">${pas.slice(0, 10).map(item).join('')}</ul>` : vacio('Aún no hay competiciones pasadas.')}</section>`;
  };
  const formCompeticion = (c = null, nueva = false) => { const d = c?.datos || {}; const edit = c && !nueva; return `<form data-f="competicion"${edit ? ` data-id="${c.id}"` : ''}>
    <label>Nombre<input id="co-nombre" name="nombre" required value="${esc(d.nombre || '')}"></label>
    <div class="fila"><label>Desde<input id="co-fecha" name="fecha" type="date" required value="${esc(d.fecha || '')}"></label><label>Hasta<input id="co-fin" name="fechaFin" type="date" value="${esc(d.fechaFin || '')}"${d.fecha ? ` min="${esc(d.fecha)}"` : ''}></label></div>
    <p class="ayuda">Si dura un solo día, deja "Hasta" vacío.</p>
    <div class="fila"><label>Hora<input id="co-hora" name="hora" type="time" value="${esc(d.hora || '')}"></label><label>Lugar<input id="co-lugar" name="lugar" value="${esc(d.lugar || '')}"></label></div>
    <label>Notas<textarea id="co-notas" name="notas" rows="2">${esc(d.notas || '')}</textarea></label>
    ${c ? `<div class="fila fin"><button type="button" class="btn sec" data-act="cerrar">Cancelar</button><button class="btn">${edit ? 'Guardar cambios' : 'Añadir al calendario'}</button></div>` : '<button class="btn">Añadir al calendario</button>'}</form>`; };

  // ---------- resultados de competición ----------
  const totalRes = d => d.total != null && d.total !== '' ? +d.total : (d.pases || []).reduce((a, x) => a + (+x.nota || 0), 0);
  // Notas de los entrenos puntuados: [{f, v, ap}]
  const notasEnt = ents => ents.flatMap(r => itemsDe(r).filter(x => x.puntuacion && x.puntuacion.total != null).map(x => ({ f: r.datos.fecha || '', v: +x.puntuacion.total, ap: r.tipo === 'entreno_dmt' ? 'dmt' : 'tra' })));
  const mediaL = l => l.length ? l.reduce((a, b) => a + b, 0) / l.length : null;
  // Progreso de los últimos 6 meses: mejor dificultad de las rutinas completas sin caída y mejor nota de los entrenos
  function progresoHTML(ents, g) {
    const meses = [...Array(6)].map((_, i) => mesMas(mesDe(), i - 5)); const umb = umbralTriples(g);
    const notas = notasEnt(ents);
    const dTra = meses.map(m => { const vs = ents.filter(r => r.tipo === 'entreno_tra' && mesDe(r.datos.fecha) === m).flatMap(r => pasadasDe(r)).filter(x => x.tipo === 'completa' && !x.caida).map(x => EL.ddRutina(x.elementos || [], null, umb).total); return vs.length ? { f: m + '-01', v: Math.max(...vs) } : null; }).filter(Boolean);
    const nTop = meses.map(m => { const vs = notas.filter(n => mesDe(n.f) === m).map(n => n.v); return vs.length ? { f: m + '-01', v: Math.max(...vs) } : null; }).filter(Boolean);
    const etq = f => MESES[aFecha(f).getMonth()];
    if (!dTra.length && !nTop.length) return `<section class="tarjeta">${secTit('estrella', 'Mi progreso')}${vacio('Cuando apuntes rutinas completas y te puntúen, verás aquí cómo mejoras mes a mes.')}</section>`;
    return `<section class="tarjeta progreso">${secTit('estrella', 'Mi progreso', '<small>últimos 6 meses</small>')}
      ${dTra.length ? `<h4>Mejor dificultad (rutina completa sin caída)</h4>${grafLinea(dTra, 's1', 1, etq)}` : ''}
      ${nTop.length ? `<h4>Mejor nota en los entrenos</h4>${grafLinea(nTop, 's2', 2, etq)}` : ''}</section>`;
  }
  function listaResultados(l, propias, ents = []) {
    if (!l.length) return vacioIlu('medalla', 'Aún no hay resultados de competiciones.');
    const notas = notasEnt(ents);
    return `<ul class="lista resultados">${l.slice().sort((a, b) => (b.datos.fecha || '').localeCompare(a.datos.fecha || '')).map(r => { const d = r.datos;
      return `<li class="${d.aparato === 'dmt' ? 'dmt' : 'tra'}"><div class="res-cab"><div><b>${esc(d.competicion)}</b><small>${esc(fmtF(d.fecha))} · ${tags([d.aparato])}</small></div>
        <div class="res-num">${d.posicion ? `<span class="pos">${+d.posicion}º</span>` : ''}<span class="tot">${f3(totalRes(d))}</span></div></div>
        ${(d.pases || []).length ? `<p class="res-pases">${d.pases.map(x => `<span>${esc(x.nombre)}: <b>${f3(+x.nota || 0)}</b></span>`).join('')}</p>` : ''}
        ${(() => { const m = mediaL(notas.filter(n => n.ap === (d.aparato || 'tra') && mesDe(n.f) === mesDe(d.fecha)).map(n => n.v)); const comp = (d.pases || []).map(x => +x.nota).filter(Boolean);
          if (m == null) return ''; const mc = mediaL(comp); const dif = mc != null ? mc - m : null;
          return `<p class="res-cmp">Media en los entrenos de ese mes: <b>${f2(m)}</b> por ${d.aparato === 'dmt' ? 'pase' : 'ejercicio'}${dif != null ? ` · en la competición <b class="${dif >= 0 ? 'mejor' : 'peor'}">${dif >= 0 ? '+' : ''}${f2(dif)}</b>` : ''}</p>`; })()}
        ${propias ? `<div class="fila"><button class="mini" data-act="editarRes" data-id="${r.id}">Editar</button><button class="mini" data-act="borrar" data-id="${r.id}">Borrar</button></div>` : ''}</li>`; }).join('')}</ul>`;
  }
  V.resultados = async () => {
    const yo = S.perfil.id;
    const [l, comps, ents] = await Promise.all([L({ tipo: 'resultado', gimnasta: yo }), L({ tipo: 'competicion' }), L({ tipo: ['entreno_tra', 'entreno_dmt'], gimnasta: yo })]);
    const d = S.draft.res || (S.draft.res = { competicion: '', fecha: hoy(), aparato: tiene('tra') ? 'tra' : 'dmt', pases: [{ nombre: 'Pase 1', nota: '' }, { nombre: 'Pase 2', nota: '' }], total: '', posicion: '' });
    const mejor = ap => { const m = l.filter(r => r.datos.aparato === ap); return m.length ? Math.max(...m.map(r => totalRes(r.datos))) : null; };
    return `<form class="tarjeta ${d.aparato}" data-f="resultado"><h2>${d.id ? 'Editar resultado' : 'Nuevo resultado'}</h2>
      <label>Competición<input id="rs-comp" data-b="res.competicion" list="rs-lista" required value="${esc(d.competicion)}" placeholder="Nombre de la competición"></label>
      <datalist id="rs-lista">${comps.map(c => `<option value="${esc(c.datos.nombre)}">`).join('')}</datalist>
      <div class="fila"><label>Fecha<input id="rs-fecha" type="date" data-b="res.fecha" value="${esc(d.fecha)}" required></label><label>Posición<input id="rs-pos" type="number" inputmode="numeric" min="1" data-b="res.posicion" value="${esc(d.posicion)}" placeholder="Ej.: 3"></label></div>
      <fieldset><legend>Aparato</legend><div class="seg">${[['tra', 'Trampolín'], ['dmt', 'Doble minitramp']].map(([v, t]) => `<button type="button" data-act="setD" data-k="res.aparato" data-v="${v}" class="${d.aparato === v ? 'on' : ''} b-${v}">${t}</button>`).join('')}</div></fieldset>
      <h3>Puntuación de cada pase</h3>
      ${d.pases.map((x, i) => `<div class="fila elrep"><input aria-label="Nombre del pase ${i + 1}" data-b="res.pases.${i}.nombre" value="${esc(x.nombre)}"><input type="number" inputmode="decimal" step="0.001" min="0" aria-label="Nota del pase ${i + 1}" placeholder="Nota" data-b="res.pases.${i}.nota" value="${esc(x.nota)}"><button type="button" class="icobtn" data-act="quitarFila" data-k="res.pases" data-i="${i}" aria-label="Quitar pase">${ico('x')}</button></div>`).join('')}
      <button type="button" class="mini" data-act="addPaseRes">+ Añadir pase</button>
      <label>Puntuación total<input id="rs-tot" type="number" inputmode="decimal" step="0.001" min="0" data-b="res.total" value="${esc(d.total)}" placeholder="Vacío = suma de los pases"></label>
      <div class="fila fin">${d.id ? '<button type="button" class="btn sec" data-act="cancelarRes">Cancelar</button>' : ''}<button class="btn">${d.id ? 'Guardar cambios' : 'Guardar resultado'}</button></div></form>
      ${l.length ? `<div class="mejores">${['tra', 'dmt'].filter(ap => mejor(ap) != null).map(ap => `<div class="${ap}"><small>Mejor nota ${ap === 'dmt' ? 'DMT' : 'TRA'}</small><b>${f3(mejor(ap))}</b></div>`).join('')}</div>` : ''}
      ${progresoHTML(ents, S.perfil)}
      <section><h3>Historial</h3>${listaResultados(l, true, ents)}</section>`;
  };
  // ---------- pendientes ----------
  V.pendientes = async () => {
    const yo = S.perfil.id; const l = await L({ tipo: 'pendiente', gimnasta: yo });
    const d = S.draft.pe || (S.draft.pe = { elemento: null, nota: '' });
    const disc = tiene('tra') ? 'tra' : 'dmt';
    const fila = r => `<li class="${r.datos.conseguido ? 'hecho' : ''}"><label class="check"><input type="checkbox" data-act="togglePend" data-id="${r.id}" ${r.datos.conseguido ? 'checked' : ''}><span><b>${esc(EL.txt(r.datos.elemento))}</b>${r.datos.nota ? `<small>${esc(r.datos.nota)}</small>` : ''}</span></label><button class="mini" data-act="borrar" data-id="${r.id}">Borrar</button></li>`;
    return `<form class="tarjeta" data-f="pendiente"><h2>Elemento que quiero aprender</h2>
      <label>Elemento${selEl('pe.elemento', d.elemento, disc)}</label>
      <label>Nota<input id="pe-nota" data-b="pe.nota" value="${esc(d.nota)}" placeholder="Con cinturón, con colchoneta…"></label>
      <button class="btn">Añadir</button></form>
      <section><h3>Por practicar</h3>${l.filter(r => !r.datos.conseguido).length ? `<ul class="checks">${l.filter(r => !r.datos.conseguido).map(fila).join('')}</ul>` : vacioIlu('estrella', 'Apunta arriba los elementos nuevos que quieres aprender.')}</section>
      ${l.some(r => r.datos.conseguido) ? `<section><h3>Conseguidos</h3><ul class="checks">${l.filter(r => r.datos.conseguido).map(fila).join('')}</ul></section>` : ''}`;
  };

  // ---------- lesiones ----------
  // Evolución: cada vez que el gimnasta cambia la intensidad se guarda en datos.historial [{fecha, intensidad}]
  const evolLesion = r => { const h = r.datos.historial || []; if (!h.length) return '';
    const pasos = h.map(x => `${x.intensidad}`).concat(String(r.datos.intensidad));
    return `<small class="les-evol">Evolución: ${pasos.join(' → ')}/10 · actualizada ${esc(fmtF(r.datos.actualizada || r.datos.fecha))}</small>`; };
  function listaLesiones(l, propias) {
    if (!l.length) return vacioIlu('corazon', propias ? 'Sin dolores ni lesiones apuntadas. ¡Sigue así!' : 'Sin dolores ni lesiones apuntadas.');
    return `<ul class="lista">${l.map(r => `<li class="les ${r.datos.activa ? 'activa' : ''}"><div><b>${esc(r.datos.tipo)} · ${esc(r.datos.zona)} <span class="pill ${r.datos.activa ? 'alerta' : 'ok'}">${r.datos.activa ? 'Activa' : 'Recuperada'}</span></b>
      <small>${esc(fmtF(r.datos.fecha))} · intensidad ${r.datos.intensidad}/10</small>${evolLesion(r)}${r.datos.descripcion ? `<p>${esc(r.datos.descripcion)}</p>` : ''}</div>
      ${propias ? `<div class="fila"><button class="mini" data-act="editarLesion" data-id="${r.id}">Editar</button><button class="mini" data-act="toggleLesion" data-id="${r.id}">${r.datos.activa ? 'Marcar recuperada' : 'Reabrir'}</button><button class="mini" data-act="borrar" data-id="${r.id}">Borrar</button></div>` : ''}</li>`).join('')}</ul>`;
  }
  V.lesiones = async () => {
    const l = await L({ tipo: 'lesion', gimnasta: S.perfil.id });
    const d = S.draft.le || (S.draft.le = { intensidad: 3 });
    return `<form class="tarjeta" data-f="lesion"><h2>Apuntar dolor o lesión</h2>
      <div class="fila"><label>Fecha<input id="le-fecha" name="fecha" type="date" value="${hoy()}" required></label>
      <label>Tipo<select id="le-tipo" name="tipo"><option>Dolor</option><option>Lesión</option><option>Molestia</option></select></label></div>
      <label>Zona<select id="le-zona" name="zona">${ZONAS_CUERPO.map(z => `<option>${z}</option>`).join('')}</select></label>
      <label>Intensidad: <b id="le-int-v">${d.intensidad}</b>/10<input id="le-int" name="intensidad" type="range" min="1" max="10" value="${d.intensidad}" data-b="le.intensidad" data-out="le-int-v"></label>
      <label>Descripción<textarea id="le-desc" name="descripcion" rows="2" placeholder="Cuándo duele, qué movimiento…"></textarea></label>
      <button class="btn">Guardar</button></form><section><h3>Historial</h3>${listaLesiones(l, true)}</section>`;
  };

  // ---------- preparación física ----------
  // Qué zonas de ejercicios convienen para cada zona del cuerpo lesionada, y cuáles mejor evitar por ahora
  const ZONA_AREAS = { Tobillo: ['tobillos', 'propio'], Pie: ['tobillos', 'propio'], Rodilla: ['rodillas', 'propio', 'core'], Cadera: ['core', 'lumbares'], Espalda: ['espalda', 'core'], Lumbares: ['lumbares', 'core'], Cuello: ['espalda'], Hombro: ['cuerpo', 'core'], Codo: ['cuerpo', 'core'], 'Muñeca': ['cuerpo', 'core'], Otra: ['core'] };
  const PIERNA = ['Tobillo', 'Pie', 'Rodilla', 'Cadera'];
  // Sugerencias generales de readaptación suave (por si el club aún no tiene ejercicios de esa zona)
  const SUGER = {
    Tobillo: [['Equilibrio a una pierna', '3 × 30 s', 'Descalzo/a, rodilla un poco flexionada. Si es fácil, cierra los ojos.'], ['Elevaciones de talones', '3 × 12 lentas', 'Sube en 2 s y baja en 3 s, apoyado/a en la pared.'], ['Alfabeto con el pie', '2 rondas', 'Sentado/a, dibuja las letras con la punta del pie sin dolor.'], ['Goma en 4 direcciones', '2 × 12 por lado', 'Empuja la goma hacia arriba, abajo, dentro y fuera.']],
    Rodilla: [['Isométrico de cuádriceps', '3 × 10 de 5 s', 'Sentado/a con la pierna estirada, aprieta la rodilla contra una toalla.'], ['Puente de glúteo', '3 × 12', 'Tumbado/a boca arriba, sube la cadera sin arquear la espalda.'], ['Sentadilla parcial a cajón', '3 × 8', 'Solo hasta donde no duela, bajando despacio.'], ['Equilibrio a una pierna', '3 × 30 s', 'Rodilla un poco flexionada, sin que se meta hacia dentro.']],
    Cadera: [['Puente de glúteo', '3 × 12', 'Sube la cadera apretando glúteos.'], ['Almeja con goma', '3 × 12 por lado', 'Tumbado/a de lado, abre la rodilla sin mover la cadera.'], ['Plancha lateral', '3 × 20 s', 'Apoyado/a en el codo, cuerpo en línea recta.']],
    Espalda: [['Gato-camello', '2 × 10', 'A cuatro patas, redondea y arquea la espalda despacio.'], ['Bird-dog', '3 × 8 por lado', 'A cuatro patas, estira brazo y pierna contrarios sin mover la espalda.'], ['Plancha', '3 × 20 s', 'Abdomen activo, sin hundir la zona lumbar.']],
    Lumbares: [['Dead bug', '3 × 8 por lado', 'Boca arriba, baja brazo y pierna contrarios con la zona lumbar pegada al suelo.'], ['Bird-dog', '3 × 8 por lado', 'Sin rotar la cadera.'], ['Puente de glúteo', '3 × 12', 'Sin arquear la espalda arriba.']],
    Cuello: [['Retracción de barbilla', '2 × 10', 'Mete la barbilla hacia atrás como haciendo papada, sin bajar la cabeza.'], ['Movilidad suave del cuello', '2 × 5 por lado', 'Gira e inclina despacio, solo en el rango sin dolor.']],
    Hombro: [['Rotación externa con goma', '3 × 12', 'Codo pegado al cuerpo, gira el antebrazo hacia fuera.'], ['Y-T-W boca abajo', '2 × 8', 'Tumbado/a boca abajo, sube los brazos formando cada letra, sin peso.']],
    Codo: [['Flexo-extensión de muñeca con peso ligero', '2 × 12', 'Antebrazo apoyado, sube y baja la mano despacio.'], ['Movilidad de codo', '2 × 10', 'Dobla y estira el codo y gira la palma arriba y abajo.']],
    'Muñeca': [['Movilidad de muñeca', '2 × 10', 'Círculos y flexión/extensión suaves.'], ['Apretar una pelota blanda', '3 × 15', 'Aprieta 2 s y suelta.']],
    Pie: [['Toalla con los dedos', '2 × 10', 'Arruga una toalla con los dedos del pie.'], ['Equilibrio a una pierna', '3 × 30 s', 'Descalzo/a.']],
    Otra: [['Plancha', '3 × 20 s', 'Abdomen activo.'], ['Dead bug', '3 × 8 por lado', 'Zona lumbar pegada al suelo.']]
  };
  async function recomLesion(ej, card) {
    const act = (await L({ tipo: 'lesion', gimnasta: S.perfil.id })).filter(l => l.datos.activa);
    if (!act.length) return '';
    const zonas = [...new Set(act.map(l => l.datos.zona))];
    const areas = [...new Set(zonas.flatMap(z => ZONA_AREAS[z] || ['core']))];
    const max = Math.max(...act.map(l => +l.datos.intensidad || 0));
    const delClub = ej.filter(e => areas.includes(e.datos.area));
    const evitar = zonas.some(z => PIERNA.includes(z)) ? '<p class="ayuda">Mejor evita por ahora los ejercicios de <b>Explosividad</b> (saltos y pliometría) hasta que baje el dolor.</p>' : '';
    const sug = zonas.map(z => `<h4>${esc(z)}</h4>${(SUGER[z] || SUGER.Otra).map(([n, d, t]) => `<p class="plan sug"><span><b>${esc(n)}</b><small>${esc(t)}</small></span><span class="pill">${esc(d)}</span></p>`).join('')}`).join('');
    return `<section class="tarjeta recom panel p-granate">${secTit('lesion', 'Recomendado para tu lesión')}
      <p>${act.map(l => `${esc(l.datos.zona)} ${l.datos.intensidad}/10`).join(' · ')}. Zonas que te convienen: <b>${areas.map(a => esc(AREA[a])).join(', ')}</b>.</p>
      ${max >= 7 ? '<p class="no-cierres">Con un dolor de 7 o más, consulta antes a tu entrenador/a o a un fisio y no fuerces.</p>' : ''}${evitar}
      ${delClub.length ? `<h4>Ejercicios del club</h4><div class="ejs">${delClub.map(card).join('')}</div>` : ''}
      <details class="plegado"><summary>Ejercicios suaves recomendados</summary>${sug}<p class="ayuda">Son ejercicios generales de readaptación. Para si el dolor pasa de 3/10 mientras los haces.</p></details></section>`;
  }
  V.prep = async () => {
    const ej = await L({ tipo: 'ejercicio' });
    const area = S.p.area || '';
    const mio = S.perfil.datos?.prep || [];
    const lista = ej.filter(e => !area || e.datos.area === area);
    const card = e => `<article class="ej">${e.datos.imagen ? `<img src="${esc(e.datos.imagen)}" alt="${esc(e.datos.nombre)}" loading="lazy">` : `<div class="ej-ph">${esc(AREA[e.datos.area] || '')}</div>`}
      <div><small>${esc(AREA[e.datos.area] || '')}</small><b>${esc(e.datos.nombre)}</b>${e.datos.dosis ? `<span class="pill">${esc(e.datos.dosis)}</span>` : ''}${e.datos.descripcion ? `<p>${esc(e.datos.descripcion)}</p>` : ''}
      ${coach() ? `<button class="mini" data-act="borrar" data-id="${e.id}">Borrar</button>` : `<button class="mini ${mio.includes(e.id) ? 'on' : ''}" data-act="togglePrep" data-id="${e.id}">${mio.includes(e.id) ? 'En mi plan ✓' : '+ Añadir a mi plan'}</button>`}</div></article>`;
    const miPlan = !coach() && mio.length ? `<section class="tarjeta"><h2>Mi plan</h2>${ej.filter(e => mio.includes(e.id)).map(e => `<p class="plan"><b>${esc(e.datos.nombre)}</b> <small>${esc(e.datos.dosis || '')}</small></p>`).join('') || vacio('Los ejercicios de tu plan se han borrado.')}</section>` : '';
    const form = coach() ? `<form class="tarjeta" data-f="ejercicio"><h2>Nuevo ejercicio</h2>
      <label>Zona<select id="ej-area" name="area">${AREAS.map(([k, t]) => `<option value="${k}">${t}</option>`).join('')}</select></label>
      <label>Nombre<input id="ej-nombre" name="nombre" required></label><label>Series / repeticiones<input id="ej-dosis" name="dosis" placeholder="3 × 12"></label>
      <label>Explicación<textarea id="ej-desc" name="descripcion" rows="2"></textarea></label>
      <label>Imagen (opcional)<input id="ej-img" name="imagen" type="file" accept="image/*"></label><button class="btn">Añadir ejercicio</button></form>` : '';
    const recom = coach() ? '' : await recomLesion(ej, card);
    return `${form}${recom}${miPlan}<div class="chips scroll"><button class="chip ${!area ? 'on' : ''}" data-act="setP" data-k="area" data-v="">Todas</button>${AREAS.map(([k, t]) => `<button class="chip ${area === k ? 'on' : ''}" data-act="setP" data-k="area" data-v="${k}">${t}</button>`).join('')}</div>
      <div class="ejs">${lista.map(card).join('') || vacioIlu('pesa', coach() ? 'Añade el primer ejercicio de esta zona.' : 'Tu entrenador/a aún no ha añadido ejercicios aquí.')}</div>`;
  };

  // ---------- perfil ----------
  V.perfil = async () => {
    const p = S.perfil;
    return `<form class="tarjeta" data-f="perfil"><h2>Mis datos</h2>
      <div class="foto-fila">${avatar(p, 'grande')}<label>Foto de perfil${p.rol === 'gimnasta' ? ' (muy recomendable: así tu entrenador te reconoce)' : ''}<input id="pf-foto" type="file" accept="image/*"></label></div>
      <label>Nombre<input id="pf-nombre" name="nombre" value="${esc(p.nombre)}" required></label>
      ${p.rol === 'gimnasta' ? `<label>Soy<select id="pf-sexo" name="sexo"><option value="">Elige…</option>${Object.entries(SEXO).map(([v, t]) => `<option value="${v}"${p.datos?.sexo === v ? ' selected' : ''}>${t}</option>`).join('')}</select></label>
      <p class="ayuda">Sirve para el bonus de triples: las chicas lo tienen a partir del 3.º triple y los chicos a partir del 6.º.</p>
      <label>Categoría<select id="pf-cat" name="categoria">${CATS.map(c => `<option${p.categoria === c ? ' selected' : ''}>${c}</option>`).join('')}</select></label>
      <fieldset><legend>Disciplinas</legend>${Object.entries(DISC).map(([k, t]) => `<label class="check"><input type="checkbox" name="disc" value="${k}" ${(p.disciplinas || []).includes(k) ? 'checked' : ''}> ${t}</label>`).join('')}</fieldset>` : '<p>Rol: entrenador/a</p>'}
      <button class="btn">Guardar</button></form>
      ${p.rol === 'entrenador' ? `<form class="tarjeta" data-f="serGimnasta"><h3>¿Eres gimnasta?</h3><p class="ayuda">Vuelve a tu perfil de gimnasta con el código del club.</p>
        <label>Código del club<input id="pf-club" name="codigo" autocomplete="off" autocapitalize="off" required></label>
        <label>Soy<select id="pf-gsexo" name="sexo" required><option value="">Elige…</option>${Object.entries(SEXO).map(([v, t]) => `<option value="${v}"${p.datos?.sexo === v ? ' selected' : ''}>${t}</option>`).join('')}</select></label>
        <label>Categoría<select id="pf-gcat" name="categoria" required>${CATS.map(c => `<option${p.categoria === c ? ' selected' : ''}>${c}</option>`).join('')}</select></label>
        <fieldset><legend>Disciplinas</legend>${Object.entries(DISC).map(([k, t]) => `<label class="check"><input type="checkbox" name="disc" value="${k}" ${(p.disciplinas?.length ? p.disciplinas : ['tra']).includes(k) ? 'checked' : ''}> ${t}</label>`).join('')}</fieldset>
        <button class="btn sec">Volver a modo gimnasta</button></form>` : ''}
      ${p.rol === 'gimnasta' ? `<form class="tarjeta" data-f="codigo"><details class="plegado"><summary>¿Eres entrenador/a?</summary><p class="ayuda">Solo para entrenadores del club, con su código.</p><label>Código<input id="pf-cod" name="codigo" autocomplete="off" required></label><button class="btn sec">Activar modo entrenador</button></details></form>` : ''}`;
  };

  // ================= CLASIFICACIÓN =================
  async function tarjetaClasif() {
    try {
      const l = await clasificacion(mesDe()); const i = l.findIndex(x => x.p.id === S.perfil.id); if (i < 0) return '';
      const top = l.filter(x => x.pts > 0).slice(0, 3);
      const pod = `<div class="mini-podio">${[1, 0, 2].map(j => top[j] ? `<div class="mp p${j + 1}${top[j].p.id === S.perfil.id ? ' yo' : ''}">${avatar(top[j].p)}<b>${esc(top[j].p.nombre.split(' ')[0])}</b><span class="esc">${j + 1}</span></div>` : `<div class="mp p${j + 1} libre"><span class="avatar">?</span><b>Libre</b><span class="esc">${j + 1}</span></div>`).join('')}</div>`;
      const dif = i > 0 ? l[i - 1].pts - l[i].pts : 0;
      const frase = i === 0 ? (l[i].pts > 0 ? '¡Vas en cabeza!' : 'Aún nadie tiene puntos este mes.') : dif > 0 ? `Te faltan ${dif} ${dif === 1 ? 'punto' : 'puntos'} para pasar al ${i}.º` : `Empatado/a con el ${i}.º`;
      return `<button class="tarjeta clasif-mini con-podio contorno c-oro" data-act="verClasif"><span class="cm-cab"><span><small>Clasificación de ${esc(mesTxt(mesDe()))}</small><b>Vas ${i + 1}º · ${l[i].pts} puntos</b><small class="cm-dif">${esc(frase)}</small></span><span class="ver">Ver ›</span></span>${pod}</button>`;
    } catch (e) { return ''; }
  }
  const detClasif = c => [c.completas && `${c.completas} ${c.completas === 1 ? 'completo' : 'completos'}`, c.modificadas && `${c.modificadas} ${c.modificadas === 1 ? 'modificado' : 'modificados'}`,
    (c.dmt || c.dmtMod) && `${c.dmt + c.dmtMod} ${c.dmt + c.dmtMod === 1 ? 'pase DMT' : 'pases DMT'}`, c.objetivos && `${c.objetivos} ${c.objetivos === 1 ? 'objetivo' : 'objetivos'}`, c.muelles && `${c.muelles} ${c.muelles === 1 ? 'muelle' : 'muelles'}`].filter(Boolean).join(' · ') || 'Sin puntos aún';
  const tieneAlgo = x => x.pts || x.c.completas || x.c.modificadas || x.c.dmt || x.c.dmtMod || x.c.objetivos || x.c.muelles;
  const listaClasif = l => `<ol class="clasif">${l.map((x, i) => `<li class="${x.p.id === S.perfil.id ? 'yo' : ''}"><span class="n">${i + 1}</span>${avatar(x.p)}<span class="nom"><b>${esc(x.p.nombre)}</b><small>${esc(detClasif(x.c))}</small></span><span class="pts${x.pts < 0 ? ' neg' : ''}">${x.pts}</span></li>`).join('')}</ol>`;
  const podioHTML = podio => podio.length ? `<div class="podio">${[1, 0, 2].map(i => podio[i] ? `<div class="pod p${i + 1}">${avatar(podio[i].p)}<b>${esc(podio[i].p.nombre.split(' ')[0])}</b><span class="esc">${i + 1}º</span><small>${podio[i].pts} pts</small></div>` : '<div></div>').join('')}</div>` : '';
  V.clasificacion = async ({ mes = mesDe(), modo = 'mes', anio }) => {
    const seg = `<div class="seg ancho"><button data-act="verClasif" data-mes="${mes}" class="${modo !== 'temporada' ? 'on' : ''}">Mes</button><button data-act="verTemporada" data-anio="${anio || mes.slice(0, 4)}" class="${modo === 'temporada' ? 'on' : ''}">Temporada</button></div>`;
    const reglas = `<section class="tarjeta reglas"><h3>Cómo se ganan puntos</h3><ul>
        <li><b>+${PUNTOS.completa}</b> ejercicio completo de trampolín sin caída y sin modificar</li>
        <li><b>+${PUNTOS.modificada}</b> ejercicio completo sin caída con algún elemento cambiado</li>
        <li><b>+${PUNTOS.dmt}</b> pase completo de DMT igual a tus pases actuales</li>
        <li><b>+${PUNTOS.dmtMod}</b> pase completo de DMT distinto de tus pases actuales</li>
        <li><b>+${PUNTOS.objetivo}</b> objetivo cumplido</li>
        <li><b>${PUNTOS.muelle}</b> cada muelle roto</li></ul>
        <p class="ayuda">Es solo para pasarlo bien. Faltar o estar lesionado/a no resta puntos.</p></section>`;
    if (modo === 'temporada') {
      const y = +(anio || mes.slice(0, 4)); const actual = y === +hoy().slice(0, 4);
      const ultMes = actual ? +hoy().slice(5, 7) : 12;
      const meses = [...Array(ultMes)].map((_, i) => `${y}-${pad(i + 1)}`);
      const [l, porMes] = await Promise.all([clasificacion(null, `${y}-01-01`, `${y}-12-31`), Promise.all(meses.map(m => clasificacion(m).catch(() => [])))]);
      const ganadores = meses.map((m, i) => ({ m, g: (porMes[i] || []).find(x => x.pts > 0) })).reverse();
      return `${seg}<div class="mes-nav"><button class="icobtn" data-act="verTemporada" data-anio="${y - 1}" aria-label="Año anterior">‹</button><h2>Temporada ${y}</h2>${actual ? '<span></span>' : `<button class="icobtn" data-act="verTemporada" data-anio="${y + 1}" aria-label="Año siguiente">›</button>`}</div>
        <p class="ayuda">Suma los puntos de todos los meses de ${y}, de enero a diciembre.</p>
        ${podioHTML(l.filter(tieneAlgo).slice(0, 3))}${listaClasif(l)}
        <section class="tarjeta"><h3>Ganadores de cada mes</h3><ul class="lista ganadores">${ganadores.map(({ m, g }) => `<li><span>${esc(mesTxt(m))}${m === mesDe() ? ' <small class="pill">en juego</small>' : ''}</span>${g ? `<span class="gan">${avatar(g.p)}<b>${esc(g.p.nombre)}</b><small>${g.pts} pts</small></span>` : '<small>Sin puntos</small>'}</li>`).join('')}</ul></section>${reglas}`;
    }
    const l = await clasificacion(mes); const actual = mes === mesDe(); const pasado = mes < mesDe();
    const podio = l.filter(tieneAlgo).slice(0, 3);
    return `${seg}<div class="mes-nav"><button class="icobtn" data-act="verClasif" data-mes="${mesMas(mes, -1)}" aria-label="Mes anterior">‹</button><h2>${esc(mesTxt(mes))}</h2>${actual ? '<span></span>' : `<button class="icobtn" data-act="verClasif" data-mes="${mesMas(mes, 1)}" aria-label="Mes siguiente">›</button>`}</div>
      ${pasado && podio[0] ? `<div class="tarjeta ganador">${avatar(podio[0].p, 'grande')}<div><small>Ganador/a de ${esc(mesTxt(mes))}</small><h2>${esc(podio[0].p.nombre)}</h2><p>${podio[0].pts} puntos</p></div></div>` : ''}
      ${actual ? `<p class="ayuda">La clasificación se cierra el ${esc(fmtF(finMes(mes)))}. Quien tenga más puntos ese día gana el mes.</p>` : ''}
      ${podioHTML(podio)}${listaClasif(l)}${reglas}`;
  };

  // ================= INFORME MENSUAL =================
  // Gráfica de barras sencilla en SVG
  function grafBarras(etqs, series, alto = 140) {
    const W = 320, H = alto, pad = 22; const max = Math.max(1, ...series.flatMap(s => s.v));
    const gw = (W - pad) / etqs.length; const bw = Math.min(26, (gw - 8) / series.length);
    let g = `<svg class="graf" viewBox="0 0 ${W} ${H + 24}" role="img" aria-label="${esc(series.map(s => s.n + ': ' + s.v.join(', ')).join('; '))}">`;
    [0, 0.5, 1].forEach(t => { const y = H - t * (H - 10); g += `<line x1="${pad}" x2="${W}" y1="${y}" y2="${y}" class="gl"/><text x="${pad - 4}" y="${y + 4}" class="ge">${Math.round(max * t)}</text>`; });
    etqs.forEach((e, i) => {
      series.forEach((s, j) => { const v = s.v[i] || 0; const h = v / max * (H - 10); const x = pad + i * gw + (gw - bw * series.length) / 2 + j * bw; g += `<rect x="${x}" y="${H - h}" width="${bw - 2}" height="${h}" rx="3" class="${s.c}"/>${v ? `<text x="${x + bw / 2 - 1}" y="${H - h - 3}" class="gv">${v}</text>` : ''}`; });
      g += `<text x="${pad + i * gw + gw / 2}" y="${H + 16}" class="gx">${esc(e)}</text>`;
    });
    return g + `</svg><p class="leyenda">${series.map(s => `<span class="${s.c}">${esc(s.n)}</span>`).join('')}</p>`;
  }
  // Línea de evolución (fecha → valor)
  function grafLinea(pts, cls, dec = 2, etq = null) {
    if (!pts.length) return vacio('Sin datos este mes.');
    const W = 320, H = 130, pad = 30; const vs = pts.map(p => p.v); let lo = Math.min(...vs), hi = Math.max(...vs); if (hi - lo < 0.5) { lo -= 0.5; hi += 0.5; }
    const X = i => pad + (pts.length === 1 ? (W - pad) / 2 : i * (W - pad - 10) / (pts.length - 1)); const Y = v => H - 8 - (v - lo) / (hi - lo) * (H - 24);
    let g = `<svg class="graf" viewBox="0 0 ${W} ${H + 22}" role="img" aria-label="${esc(pts.map(p => fmtF(p.f) + ' ' + p.v.toFixed(dec)).join(', '))}">`;
    [lo, (lo + hi) / 2, hi].forEach(v => { g += `<line x1="${pad}" x2="${W}" y1="${Y(v)}" y2="${Y(v)}" class="gl"/><text x="${pad - 4}" y="${Y(v) + 4}" class="ge">${v.toFixed(1)}</text>`; });
    g += `<polyline points="${pts.map((p, i) => X(i) + ',' + Y(p.v)).join(' ')}" class="gline ${cls}"/>`;
    pts.forEach((p, i) => { g += `<circle cx="${X(i)}" cy="${Y(p.v)}" r="4" class="gp ${cls}"/>`; });
    if (etq) pts.forEach((p, i) => { g += `<text x="${X(i)}" y="${H + 16}" class="gx">${esc(etq(p.f))}</text><text x="${X(i)}" y="${Y(p.v) - 8}" class="gv">${p.v.toFixed(dec)}</text>`; });
    else g += `<text x="${X(0)}" y="${H + 16}" class="gx">${esc(p0(pts[0].f))}</text>${pts.length > 1 ? `<text x="${X(pts.length - 1)}" y="${H + 16}" class="gx">${esc(p0(pts[pts.length - 1].f))}</text>` : ''}`;
    return g + '</svg>';
  }
  const p0 = f => { const d = aFecha(f); return `${d.getDate()}/${d.getMonth() + 1}`; };
  // Mapa de caídas en la cama (todas las marcas del mes)
  function mapaCama(marcas) {
    const n = marcas.length; const z = { 0: 0, 0.1: 0, 0.3: 0, 0.5: 0 }; marcas.forEach(p => z[dedHD(p)]++);
    return `<div class="dibujo"><svg class="cama" viewBox="0 0 214 428" role="img" aria-label="Mapa de caídas: ${n} marcas">${camaFondo}${marcas.map(p => `<circle cx="${p.x}" cy="${p.y}" r="9" class="calor"/>`).join('')}</svg>
      <div class="dib-info"><p><b>${n}</b> saltos marcados</p>${n ? Object.entries(z).map(([k, v]) => `<p>Zona ${k === '0' ? '0,0' : String(k).replace('.', ',')}: <b>${Math.round(v / n * 100)}%</b></p>`).join('') : ''}</div></div>`;
  }
  V.informe = async ({ id, mes = mesDe() }) => {
    const g = (await P()).find(p => p.id === id); if (!g) return vacio('No encontrado.');
    const ini = mes + '-01', fin = finMes(mes); const en = f => f && f >= ini && f <= fin;
    const [ents, objs, aus, les, asis, cla] = await Promise.all([L({ tipo: ['entreno_tra', 'entreno_dmt'], gimnasta: id }), L({ tipo: 'objetivo' }), L({ tipo: 'ausencia', gimnasta: id }), L({ tipo: 'lesion', gimnasta: id }), coach() ? L({ tipo: 'asistencia' }) : Promise.resolve([]), clasificacion(mes).catch(() => [])]);
    const e = ents.filter(r => en(r.datos.fecha)).sort((a, b) => a.datos.fecha.localeCompare(b.datos.fecha));
    const tra = e.filter(r => r.tipo === 'entreno_tra'); const dmt = e.filter(r => r.tipo === 'entreno_dmt');
    const pas = tra.flatMap(r => pasadasDe(r).map(x => ({ ...x, f: r.datos.fecha })));
    const comp = pas.filter(x => x.tipo === 'completa'); const compOk = comp.filter(x => !x.caida);
    const pases = dmt.flatMap(r => (r.datos.pases || []).map(x => ({ ...x, f: r.datos.fecha })));
    const notas = [...pas, ...pases].filter(x => x.puntuacion).map(x => ({ f: x.f, v: +x.puntuacion.total })).sort((a, b) => a.f.localeCompare(b.f));
    const tofs = comp.filter(x => +x.tof).map(x => ({ f: x.f, v: +x.tof }));
    const hs = comp.map(x => x.puntuacion?.H).filter(v => v != null && v !== '').map(Number);
    const marcas = comp.flatMap(x => x.puntuacion?.hdm || x.hd || []);
    const hechos = g.datos?.hechosEn || {};
    const objHechos = objs.filter(o => (o.autor === id && o.datos.hecho && en(o.datos.hechoEn || (o.actualizado || o.creado || '').slice(0, 10))) || (o.autor !== id && en(hechos[o.id])));
    // Semanas del mes (1-7, 8-14...)
    const sem = f => Math.min(4, Math.floor((+f.slice(8, 10) - 1) / 7)); const semanas = ['1-7', '8-14', '15-21', '22-28', '29-' + fin.slice(8)];
    const porSem = (l, fecha) => semanas.map((_, i) => l.filter(x => sem(fecha(x)) === i).length);
    const objFecha = o => o.autor === id ? (o.datos.hechoEn || (o.actualizado || o.creado || '').slice(0, 10)) : hechos[o.id];
    const w = e.map(r => r.datos.wellness).filter(Boolean); const media = k => { const l = w.map(x => +x[k]).filter(Boolean); return l.length ? (l.reduce((a, b) => a + b, 0) / l.length).toFixed(1) : '—'; };
    const ausM = aus.filter(a => en(a.datos.fecha) || en(a.datos.fechaFin)); const lesM = les.filter(l => en(l.datos.fecha));
    const asisM = asis.filter(r => en(r.datos.fecha) && ((r.datos.presentes || []).includes(id) || (r.datos.ausentes || []).includes(id)));
    const faltas = asisM.filter(r => (r.datos.ausentes || []).includes(id)).length; const tardes = asisM.filter(r => r.datos.tarde && r.datos.tarde[id] != null);
    const pos = cla.findIndex(x => x.p.id === id); const muelles = e.reduce((a, r) => a + (+r.datos.muelles || 0), 0);
    const med = l => l.length ? l.reduce((a, b) => a + b, 0) / l.length : null;
    const notaMed = med(notas.map(n => n.v)), tofMed = med(tofs.map(t => t.v)), hMed = med(hs);
    const frase = [`${e.length} ${e.length === 1 ? 'entreno apuntado' : 'entrenos apuntados'}`, comp.length ? `${comp.length} ejercicios completos (${compOk.length} sin caída, ${comp.length ? Math.round(compOk.length / comp.length * 100) : 0}%)` : null, pases.length ? `${pases.length} pases completos de DMT` : null, `${objHechos.length} objetivos cumplidos`].filter(Boolean).join(', ') + '.';
    return `<div class="informe">
      <div class="inf-cab"><span class="logo" aria-hidden="true"></span><div><small>Informe mensual · CGAV</small><h2>${esc(g.nombre)}</h2><p>${esc(mesTxt(mes))} · ${esc(g.categoria || '')} ${tags(g.disciplinas)}</p></div></div>
      <div class="mes-nav no-print"><button class="icobtn" data-act="verInforme" data-id="${id}" data-mes="${mesMas(mes, -1)}" aria-label="Mes anterior">‹</button><span>${esc(mesTxt(mes))}</span>${mes < mesDe() ? `<button class="icobtn" data-act="verInforme" data-id="${id}" data-mes="${mesMas(mes, 1)}" aria-label="Mes siguiente">›</button>` : '<span></span>'}</div>
      <button class="btn no-print" data-act="imprimir">Descargar PDF</button>
      <p class="ayuda no-print">En la ventana que se abre, elige «Guardar como PDF».</p>
      <section class="tarjeta"><h3>Cómo está rindiendo</h3><p>${esc(frase)}</p>
        <div class="kpis">
          <div><b>${e.length}</b><small>entrenos</small></div><div><b>${comp.length}</b><small>completos</small></div>
          <div><b>${notaMed != null ? f2(notaMed) : '—'}</b><small>nota media</small></div><div><b>${tofMed != null ? f2(tofMed) : '—'}</b><small>ToF medio (s)</small></div>
          <div><b>${hMed != null ? f1(hMed) : '—'}</b><small>H medio</small></div><div><b>${pos >= 0 ? (pos + 1) + 'º' : '—'}</b><small>clasificación${pos >= 0 ? ' · ' + cla[pos].pts + ' pts' : ''}</small></div>
        </div></section>
      <section class="tarjeta"><h3>Entrenos y objetivos por semana</h3>${grafBarras(semanas, [{ n: 'Entrenos', v: porSem(e, r => r.datos.fecha), c: 's1' }, { n: 'Objetivos cumplidos', v: porSem(objHechos, objFecha), c: 's2' }])}</section>
      <section class="tarjeta"><h3>Puntuaciones</h3>${grafLinea(notas, 's1')}${notas.length ? `<p class="ayuda">${notas.length} ${notas.length === 1 ? 'nota' : 'notas'} · mejor ${f2(Math.max(...notas.map(n => n.v)))}</p>` : ''}</section>
      ${(g.disciplinas || []).includes('tra') ? `<section class="tarjeta"><h3>Altura: tiempo de vuelo</h3>${grafLinea(tofs, 's2')}${tofMed != null ? `<p class="ayuda">ToF medio ${f2(tofMed)} s · máximo ${f2(Math.max(...tofs.map(t => t.v)))} s</p>` : ''}</section>
      <section class="tarjeta"><h3>Dónde suele caer (HD)</h3>${marcas.length ? mapaCama(marcas) : vacio('Este mes no se ha marcado ningún salto en el dibujo de la cama.')}</section>` : ''}
      <section class="tarjeta"><h3>Asistencia y ausencias</h3>
        ${coach() ? `<p>${asisM.length} entrenos con lista · <b>${faltas}</b> ${faltas === 1 ? 'falta' : 'faltas'} · <b>${tardes.length}</b> ${tardes.length === 1 ? 'vez tarde' : 'veces tarde'}${tardes.length ? ` (${tardes.reduce((a, r) => a + (+r.datos.tarde[id] || 0), 0)} min)` : ''}</p>` : ''}
        ${ausM.length ? `<ul class="lista">${ausM.map(a => `<li><span>${esc(fmtF(a.datos.fecha))}</span><b>${esc(MOTIVOS[a.datos.motivo] || 'Ausencia')}</b></li>`).join('')}</ul>` : '<p>No ha avisado de ninguna ausencia.</p>'}</section>
      <section class="tarjeta"><h3>Cómo se ha sentido</h3><div class="kpis"><div><b>${media('cansancio')}</b><small>cansancio</small></div><div><b>${media('estres')}</b><small>estrés</small></div><div><b>${media('sueno')}</b><small>sueño</small></div><div><b>${media('dolor')}</b><small>dolor</small></div><div><b>${media('animo')}</b><small>ánimo</small></div><div><b>${muelles}</b><small>muelles rotos</small></div></div>
        ${lesM.length ? `<p>Lesiones o dolor: ${lesM.map(l => esc(l.datos.zona) + ' ' + l.datos.intensidad + '/10').join(', ')}</p>` : ''}</section>
      <p class="pie">Generado el ${esc(fmtF(hoy()))} con la app de entrenos del CGAV.</p></div>`;
  };

  // ================= VISTAS DEL ENTRENADOR =================
  V.equipo = async () => {
    const [gs, les, ents] = await Promise.all([gimnastas(), L({ tipo: 'lesion' }), L({ tipo: ['entreno_tra', 'entreno_dmt'] })]);
    if (!gs.length) return vacioIlu('tra', 'Aún no hay gimnastas. Comparte el enlace de la app con el equipo.');
    return `${gs.length > 8 ? `<label class="buscar"><span class="sr">Buscar gimnasta</span><input type="search" data-filtro=".equipo .gim" placeholder="Buscar por nombre" autocomplete="off"></label>` : ''}
      <div class="equipo">${gs.map(g => {
      const lesA = les.some(x => x.gimnasta === g.id && x.datos.activa); const pend = ents.some(e => e.gimnasta === g.id && porPuntuar(e));
      return `<button class="gim" data-act="verGimnasta" data-id="${g.id}" data-nombre="${esc(sinTilde(g.nombre))}">${avatar(g, 'grande')}<b>${esc(g.nombre)}</b>${g.categoria ? `<small class="gcat">${esc(g.categoria)}</small>` : ''}<span>${tags(g.disciplinas)}</span>
        <span class="marcas">${pend ? '<span class="pill alerta">Vídeo</span>' : ''}${lesA ? '<span class="pill alerta">Lesión</span>' : ''}</span></button>`;
    }).join('')}</div>`;
  };

  V.gimnasta = async ({ id, tab = 'resumen' }) => {
    const g = (await P()).find(p => p.id === id); if (!g) return vacio('No encontrado.');
    const tabs = [['resumen', 'Resumen'], ['entrenos', 'Entrenos'], ['wellness', 'Wellness'], ['resultados', 'Resultados'], ['objetivos', 'Objetivos'], ['lesiones', 'Lesiones'], ['notas', 'Notas']];
    let body = '';
    if (tab === 'resumen') {
      const [rut, pas, pen] = await Promise.all([L({ tipo: 'rutina', gimnasta: id }), L({ tipo: 'pases_dmt', gimnasta: id }), L({ tipo: 'pendiente', gimnasta: id })]);
      if ((g.disciplinas || []).includes('tra')) {
        const ver = (els, t) => { const dd = EL.ddRutina(els, null, umbralTriples(g)); return `<section class="tarjeta tra"><div class="tit"><h3>${t} <span class="tag tra">TRA</span></h3><span class="dd">D ${f1(dd.total)}</span></div>${els.length ? `<ol class="rut ver">${els.map((e, i) => `<li><span class="n">${i + 1}</span><span>${esc(EL.txt(e))}</span><span class="v">${e ? f1(dd.det[i]) : ''}</span></li>`).join('')}</ol>` : vacio('No lo ha apuntado.')}</section>`; };
        body += ver(rut[0]?.datos.elementos || [], conObligatorio(g) ? 'Ejercicio libre' : 'Rutina de trampolín');
        if (conObligatorio(g)) body += ver(rut[0]?.datos.obligatorio || [], 'Ejercicio obligatorio');
      }
      if ((g.disciplinas || []).includes('dmt')) {
        const p = pas[0]?.datos || {};
        const pase = (k, n) => { const x = get(p, `${k}.${n}`); return x ? `<p><b>Pase ${n.slice(1)}:</b> ${esc(EL.txt(x.entrada))} + ${esc(EL.txt(x.salida))} <span class="dd">D ${f1(EL.ddDmt(x.entrada) + EL.ddDmt(x.salida))}</span></p>` : ''; };
        body += `<section class="tarjeta dmt"><h3>Pases DMT <span class="tag dmt">DMT</span></h3><h4>Actuales</h4>${pase('actuales', 'p1')}${pase('actuales', 'p2') || ''}${!p.actuales ? vacio('Sin pases.') : ''}<h4>Objetivo</h4>${pase('objetivo', 'p1')}${pase('objetivo', 'p2')}</section>`;
      }
      body += `<section class="tarjeta"><h3>Por aprender</h3>${pen.length ? `<ul class="checks">${pen.map(r => `<li class="${r.datos.conseguido ? 'hecho' : ''}"><span>${r.datos.conseguido ? '✓ ' : ''}${esc(EL.txt(r.datos.elemento))}${r.datos.nota ? ` <small>${esc(r.datos.nota)}</small>` : ''}</span></li>`).join('')}</ul>` : vacio('Nada apuntado.')}</section>`;
    } else if (tab === 'entrenos') {
      body = await listaEntrenos(await L({ tipo: ['entreno_tra', 'entreno_dmt'], gimnasta: id }));
    } else if (tab === 'objetivos') {
      const obj = (await L({ tipo: 'objetivo' })).filter(o => o.gimnasta === id || o.gimnasta == null);
      const hechos = g.datos?.hechos || {};
      body = `<form class="tarjeta" data-f="objetivoCoach" data-g="${id}"><h3>Objetivo para ${esc(g.nombre)}</h3>
        <select id="oc-per" name="periodo"><option value="dia">Hoy</option><option value="semana">Esta semana</option><option value="mes">Este mes</option></select>
        <input id="oc-txt" name="texto" required placeholder="Objetivo"><button class="btn">Añadir</button></form>
        ${Object.entries(PERIODOS).map(([k, t]) => { const l = obj.filter(o => o.datos.periodo === k); return l.length ? `<h3>${t}</h3><ul class="checks">${l.map(o => { const h = o.autor === id ? o.datos.hecho : hechos[o.id]; return `<li class="${h ? 'hecho' : ''}"><span>${h ? '✓ ' : ''}${esc(o.datos.texto)} <small class="pill">${o.autor === id ? 'suyo' : o.gimnasta ? 'tuyo' : 'equipo'}</small></span>${o.autor !== id ? `<button class="mini" data-act="borrar" data-id="${o.id}">Borrar</button>` : ''}</li>`; }).join('')}</ul>` : ''; }).join('')}`;
    } else if (tab === 'resultados') {
      const [res, ents] = await Promise.all([L({ tipo: 'resultado', gimnasta: id }), L({ tipo: ['entreno_tra', 'entreno_dmt'], gimnasta: id })]);
      body = progresoHTML(ents, g).replace('Mi progreso', 'Progreso') + listaResultados(res, false, ents);
    } else if (tab === 'wellness') {
      const ents = (await L({ tipo: ['entreno_tra', 'entreno_dmt'], gimnasta: id })).filter(r => r.datos.wellness).sort((a, b) => (b.datos.fecha || '').localeCompare(a.datos.fecha || ''));
      const media = c => { const v = ents.slice(0, 7).map(r => +r.datos.wellness[c]).filter(Boolean); return v.length ? v.reduce((a, x) => a + x, 0) / v.length : null; };
      body = ents.length ? `<section class="tarjeta"><h3>Media de los últimos ${Math.min(7, ents.length)} entrenos</h3><ul class="barras well">${WELL.map(([c, , , , , t]) => { const m = media(c); return m == null ? '' : `<li><span>${t}</span><div class="barra"><i class="${wellMal(c, Math.round(m)) ? 'mal' : ''}" style="width:${m * 10}%"></i></div><b>${f1(m)}</b></li>`; }).join('')}</ul></section>
        <ul class="lista">${ents.slice(0, 20).map(r => `<li><button class="fila-btn" data-act="verEntreno" data-id="${r.id}"><span><b>${esc(fmtF(r.datos.fecha))}</b><small>${wellResumen(r.datos.wellness)}</small></span></button></li>`).join('')}</ul>`
        : vacio('Aún no ha rellenado el Wellness en ningún entreno.');
    } else if (tab === 'lesiones') {
      body = listaLesiones(await L({ tipo: 'lesion', gimnasta: id }), false);
    } else {
      const notas = await L({ tipo: 'observacion', gimnasta: id });
      body = `<form class="tarjeta" data-f="observacion" data-g="${id}"><h3>Nueva observación</h3><textarea id="obs-txt" name="texto" rows="3" required></textarea><button class="btn">Guardar</button></form>
        ${notas.length ? `<ul class="lista">${notas.map(n => `<li class="nota"><small>${esc(fmtF(n.creado.slice(0, 10)))}</small><p>${esc(n.datos.texto)}</p><button class="mini" data-act="borrar" data-id="${n.id}">Borrar</button></li>`).join('')}</ul>` : vacio('Sin observaciones.')}`;
    }
    return `<div class="perfil-cab">${avatar(g, 'grande')}<div><h2>${esc(g.nombre)}</h2><p>${esc(g.categoria || '')} · ${tags(g.disciplinas)}</p><button class="mini" data-act="verInforme" data-id="${id}">Informe del mes (PDF)</button></div></div>
      <div class="chips scroll">${tabs.map(([k, t]) => `<button class="chip ${tab === k ? 'on' : ''}" data-act="setP" data-k="tab" data-v="${k}">${t}</button>`).join('')}</div>${body}`;
  };

  V.asistencia = async () => {
    const [gs, regs, avisAus] = await Promise.all([gimnastas(), L({ tipo: 'asistencia' }), L({ tipo: 'ausencia' })]);
    const fecha = S.p.fecha || hoy();
    const rec = regs.find(r => r.datos.fecha === fecha);
    const avisoDe = id => avisAus.find(a => a.gimnasta === id && ausenteEl(a, fecha));
    const aus = S.draft.aus || (S.draft.aus = rec ? (rec.datos.ausentes || []).slice() : gs.filter(g => avisoDe(g.id)).map(g => g.id));
    const tar = S.draft.tar || (S.draft.tar = { ...(rec?.datos.tarde || {}) });
    const tardes = gs.map(g => { const l = regs.filter(r => r.datos.tarde && r.datos.tarde[g.id] != null); return { g, n: l.length, min: l.reduce((a, r) => a + (+r.datos.tarde[g.id] || 0), 0) }; }).filter(t => t.n).sort((a, b) => b.min - a.min || b.n - a.n);
    const maxT = Math.max(1, ...tardes.map(t => t.min));
    const stats = gs.map(g => { const ses = regs.filter(r => (r.datos.presentes || []).includes(g.id) || (r.datos.ausentes || []).includes(g.id)); const f = ses.filter(r => r.datos.ausentes.includes(g.id)).length; return { g, f, t: ses.length }; })
      .sort((a, b) => b.f - a.f || (b.t ? b.f / b.t : 0) - (a.t ? a.f / a.t : 0));
    const max = Math.max(1, ...stats.map(s => s.f));
    return `<section class="tarjeta"><div class="tit"><h2>Pasar lista</h2></div>
      <label>Día<input id="as-fecha" type="date" value="${esc(fecha)}" data-act-change="fechaAsis"></label>
      ${gs.length ? `<ul class="lista asis">${gs.map(g => { const falta = aus.includes(g.id); return `<li><span><b>${esc(g.nombre)}</b><small>${esc(g.categoria || '')}${avisoDe(g.id) ? ` · <span class="avisa">avisó: ${esc(MOTIVOS[avisoDe(g.id).datos.motivo] || 'no viene')}${avisoDe(g.id).datos.texto ? ' (' + esc(avisoDe(g.id).datos.texto) + ')' : ''}</span>` : ''}</small></span><span class="asis-der">${!falta && tar[g.id] != null ? `<label class="min">min<input type="number" inputmode="numeric" min="0" aria-label="Minutos tarde de ${esc(g.nombre)}" data-b="tar.${g.id}" data-num value="${esc(tar[g.id])}"></label>` : ''}<button class="pill grande ${falta ? 'alerta' : tar[g.id] != null ? 'tarde' : 'ok'}" data-act="toggleAus" data-id="${g.id}">${falta ? 'Falta' : tar[g.id] != null ? 'Tarde' : 'Presente'}</button></span></li>`; }).join('')}</ul>
      <p class="ayuda">Toca para cambiar: Presente → Tarde → Falta. Si llega tarde, pon cuántos minutos.</p>
      <button class="btn" data-act="guardarAsis" data-id="${rec?.id || ''}">${rec ? 'Actualizar lista' : 'Guardar lista'}</button>` : vacio('Aún no hay gimnastas.')}</section>
      <section><div class="tit"><h3>Quién falta más</h3><small>${regs.length} entrenos registrados</small></div>
      ${stats.length && regs.length ? `<ul class="barras">${stats.map(s => `<li><span>${esc(s.g.nombre)}</span><div class="barra"><i style="width:${(s.f / max) * 100}%"></i></div><b>${s.f}</b><small>${s.t ? Math.round(s.f / s.t * 100) : 0}%</small></li>`).join('')}</ul>` : vacio('Cuando pases lista verás aquí las faltas.')}</section>
      <section><div class="tit"><h3>Quién llega tarde</h3><small>minutos en total</small></div>
      ${tardes.length ? `<ul class="barras tarde">${tardes.map(t => `<li><span>${esc(t.g.nombre)}</span><div class="barra"><i style="width:${(t.min / maxT) * 100}%"></i></div><b>${t.min}′</b><small>${t.n} ${t.n === 1 ? 'vez' : 'veces'}</small></li>`).join('')}</ul>` : vacio('Nadie ha llegado tarde todavía.')}</section>
      ${regs.length ? `<section><h3>Días registrados</h3><div class="chips">${regs.slice().sort((a, b) => b.datos.fecha.localeCompare(a.datos.fecha)).slice(0, 20).map(r => `<button class="chip ${r.datos.fecha === fecha ? 'on' : ''}" data-act="setP" data-k="fecha" data-v="${r.datos.fecha}">${esc(fmtF(r.datos.fecha))} · ${r.datos.ausentes.length} ${r.datos.ausentes.length === 1 ? 'falta' : 'faltas'}</button>`).join('')}</div></section>` : ''}`;
  };

  const formAviso = (a = null) => { const d = a?.datos || {}; return `<form data-f="aviso"${a ? ` data-id="${a.id}"` : ''}>${a ? '<h2>Editar aviso</h2>' : ''}
      <label>Tipo<select id="av-tipo" name="tipo">${Object.entries(TIPO_AVISO).map(([k, t]) => `<option value="${k}"${d.tipo === k ? ' selected' : ''}>${t}</option>`).join('')}</select></label>
      <label>Título<input id="av-tit" name="titulo" required placeholder="Ej.: El jueves entrenamos a las 18:00" value="${esc(d.titulo || '')}"></label>
      <label>Día al que se refiere<input id="av-fecha" name="fecha" type="date" value="${esc(d.fecha || hoy())}"></label>
      <label>Detalles<textarea id="av-txt" name="texto" rows="2">${esc(d.texto || '')}</textarea></label>
      ${a ? `<div class="fila fin"><button type="button" class="btn sec" data-act="cerrar">Cancelar</button><button class="btn">Guardar cambios</button></div>` : '<button class="btn">Publicar aviso</button>'}</form>`; };
  // Calendario del entrenador: el calendario de competiciones directamente, y debajo los avisos
  V.calendario = async () => {
    const avisos = (await L({ tipo: 'aviso' })).slice().sort((a, b) => (b.datos.fecha || '').localeCompare(a.datos.fecha || ''));
    const form = formAviso();
    const [cal, resto] = (await V.competiciones()).split('<!--fin-cal-->');
    return `${cal}${desplegable('avisos', `Avisos <span class="pill">${avisos.length}</span>`,
      desplegable('nuevoAviso', 'Nuevo aviso', form) + desplegable('publicados', 'Avisos publicados', avisos.map(avisoHTML).join('') || vacio('Sin avisos.'), true))}${resto}`;
  };

  // ---------- Vídeos del entreno: el entrenador los sube y cada gimnasta descarga los suyos ----------
  const MB = n => n < 1048576 ? Math.max(1, Math.round(n / 1024)) + ' KB' : (n / 1048576).toLocaleString('es-ES', { maximumFractionDigits: 1 }) + ' MB';
  const LIMITE_SIN_COMPRIMIR = 10 * 1048576; // los que pesan poco se suben tal cual (sin esperar)
  async function limpiarVideosEntreno() {
    if (S._limpioVE) return; S._limpioVE = true;
    try {
      const l = (await L({ tipo: 'video_entreno' })).filter(r => (r.datos.fecha || '') < hoy());
      for (const r of l) { try { await DB.borrarVideo(r.datos.path); } catch (e) { } try { await DB.borrar(r.id); } catch (e) { } }
      if (l.length) { limpiar(); render(); }
    } catch (e) { console.warn(e); }
  }
  // Miniatura pequeña (JPEG) del vídeo, hecha en el iPad antes de subirlo: así los gimnastas ven todos sin gastar datos
  function miniaturaVideo(file) {
    return new Promise(res => {
      const v = document.createElement('video'); const url = URL.createObjectURL(file); let hecho = false;
      const fin = x => { if (hecho) return; hecho = true; URL.revokeObjectURL(url); res(x); };
      v.muted = true; v.playsInline = true; v.preload = 'auto'; v.src = url;
      v.onloadedmetadata = () => { try { v.currentTime = Math.min(1, (v.duration || 2) / 3); } catch (e) { fin(null); } };
      v.onseeked = () => {
        try {
          const w = 240, h = Math.round(w * (v.videoHeight || 320) / (v.videoWidth || 240)); const c = document.createElement('canvas'); c.width = w; c.height = Math.min(h, 420);
          c.getContext('2d').drawImage(v, 0, 0, w, h); fin({ mini: c.toDataURL('image/jpeg', 0.6), dur: Math.round(v.duration || 0) });
        } catch (e) { fin(null); }
      };
      v.onerror = () => fin(null); setTimeout(() => fin(null), 8000);
    });
  }
  const horaDe = ms => new Date(ms).toTimeString().slice(0, 5);
  const ordenVE = l => l.slice().sort((a, b) => (a.datos.hora || '').localeCompare(b.datos.hora || '') || (a.creado || '').localeCompare(b.creado || ''));
  // Nombres de quienes han dicho «Es mío» en un vídeo
  const duenosVE = (r, ps) => (r.datos.de || []).map(id => (ps.find(p => p.id === id)?.nombre || '').split(' ')[0]).filter(Boolean);
  const miniVE = (r, i, extra = '', ps = []) => { const de = duenosVE(r, ps); const mio = (r.datos.de || []).includes(S.perfil?.id);
    return `<span class="ve-v${de.length ? ' con-dueno' : ''}">${r.datos.mini ? `<img src="${esc(r.datos.mini)}" alt="">` : `<span class="ve-sin">${ico('play')}</span>`}<span class="ve-n">${i + 1}</span>
      ${de.length ? `<span class="ve-de${mio ? ' mio' : ''}">${mio ? '✓ Tuyo' : esc(de.join(', '))}</span>` : ''}${r.datos.hora ? `<span class="ve-hora"><b>${esc(r.datos.hora)}</b>${r.datos.dur ? ` · ${r.datos.dur} s` : ''}</span>` : ''}${extra}</span>`; };
  V.videosEntreno = async () => {
    const ve = S.draft.ve || [];
    const [hoyL, ps] = await Promise.all([L({ tipo: 'video_entreno' }).then(l => ordenVE(l.filter(r => r.datos.fecha === hoy()))), P()]);
    return `<section class="tarjeta"><div class="tit sec-ilu">${ilu('video')}<h2>Vídeos del entreno</h2></div>
      <p class="ayuda">Elige todos los vídeos de hoy y pulsa Enviar. Todo el equipo los verá en Inicio y cada gimnasta guardará los suyos en su móvil. <b>Se borran solos al día siguiente.</b></p>
      <label class="subir-video">Elegir vídeos de la galería<input type="file" accept="video/*" multiple data-vids="1"></label>
      ${ve.length ? `<div class="ve-grid">${ve.map((v, i) => `<span class="ve-v"><video src="${esc(v.url)}#t=0.5" muted playsinline preload="metadata"></video><span class="ve-n">${i + 1}</span><span class="ve-hora">${horaDe(v.file.lastModified || Date.now())}</span><button type="button" class="ve-x" data-act="veQuitar" data-i="${i}" aria-label="Quitar vídeo ${i + 1}">×</button></span>`).join('')}</div>
        <button type="button" class="btn" data-act="veSubir">Enviar ${ve.length} ${ve.length === 1 ? 'vídeo' : 'vídeos'} al equipo</button>` : ''}</section>
      <section><div class="tit"><h3>Enviados hoy</h3><span class="pill">${hoyL.length}</span></div>${hoyL.length ? `<p class="ayuda">${hoyL.filter(r => (r.datos.de || []).length).length} de ${hoyL.length} ya tienen dueño.</p><div class="ve-grid">${hoyL.map((r, i) => miniVE(r, i, `<button type="button" class="ve-x" data-act="veBorrar" data-id="${r.id}" aria-label="Borrar vídeo ${i + 1}">×</button>`, ps)).join('')}</div>` : vacioIlu('video', 'Aún no has enviado vídeos hoy.')}</section>`;
  };
  async function tarjetaVideosEntreno() {
    let l = [], ps = [];
    try { [l, ps] = await Promise.all([L({ tipo: 'video_entreno' }).then(x => ordenVE(x.filter(r => r.datos.fecha === hoy()))), P()]); } catch (e) { }
    const guard = window.DB_LS.get('ve-guardados') || [];
    const sinDueno = l.filter(r => !(r.datos.de || []).length || (r.datos.de || []).includes(S.perfil.id));
    const ver = S.veTodos || sinDueno.length === l.length ? l : sinDueno;
    const extra = r => !(r.datos.de || []).length && guard.includes(r.id) ? '<span class="ve-ok">✓ Guardado</span>' : '';
    return `<section class="tarjeta ve-mios panel p-morado">${secTit('video', 'Vídeos del entreno de hoy', `<span class="pill">${l.length}</span>`)}
      ${l.length ? `<p class="ayuda">Mira la hora y la imagen para encontrar los tuyos. Al guardarlos pulsa «Es mío»: así los demás saben que ya tienen dueño. Mañana se borran de la app.</p>
        ${sinDueno.length !== l.length ? `<div class="seg ancho"><button type="button" data-act="veFiltro" data-v="" class="${!S.veTodos ? 'on' : ''}">Sin dueño (${sinDueno.length})</button><button type="button" data-act="veFiltro" data-v="1" class="${S.veTodos ? 'on' : ''}">Todos (${l.length})</button></div>` : ''}
        ${ver.length ? `<div class="ve-grid">${ver.map(r => { const i = l.indexOf(r); return `<button type="button" class="ve-b" data-act="veAbrir" data-id="${r.id}" data-i="${i}">${miniVE(r, i, extra(r), ps)}</button>`; }).join('')}</div>` : vacio('Todos los vídeos de hoy ya tienen dueño.')}`
        : vacioIlu('video', 'Cuando tu entrenador/a suba los vídeos de hoy, aparecerán aquí.')}</section>`;
  }

  // ---------- Espacio y copia de seguridad (entrenador) ----------
  const LIMITE_GRATIS = 1024 ** 3; // 1 GB de almacenamiento en el plan gratis de Supabase
  const hace = n => fechaTxt(new Date(Date.now() - n * 864e5));
  async function videosViejos() {
    const ents = await L({ tipo: ['entreno_tra', 'entreno_dmt'] });
    return ents.filter(r => (r.datos.fecha || '') < hace(30)).map(r => ({ r, n: itemsDe(r).filter(x => x.video && !x.puntuacion).length })).filter(x => x.n);
  }
  V.datosClub = async () => {
    let uso = null; try { uso = await DB.usoVideos(); } catch (e) { console.warn(e); }
    const viejos = await videosViejos(); const nViejos = viejos.reduce((a, x) => a + x.n, 0);
    const ult = window.DB_LS.get('ultima-copia');
    const pc = uso ? Math.min(100, uso.bytes / LIMITE_GRATIS * 100) : 0;
    return `<section class="tarjeta">${secTit('video', 'Espacio de los vídeos')}
      ${uso ? `<p><b>${MB(uso.bytes)}</b> de 1 GB · ${uso.n} ${uso.n === 1 ? 'vídeo' : 'vídeos'}${uso.aprox ? ' (aproximado)' : ''}</p>
        <div class="barra grande uso"><i class="${pc > 80 ? 'mal' : ''}" style="width:${Math.max(2, pc)}%"></i></div>
        <p class="ayuda">${pc > 80 ? '<b>Queda poco espacio.</b> Puntúa o borra vídeos para liberar sitio.' : 'El plan gratis permite 1 GB. Los vídeos se borran al puntuarlos y los del entreno al día siguiente.'}</p>` : '<p class="ayuda">No se ha podido calcular el espacio ahora mismo.</p>'}
      <h3>Vídeos sin puntuar de hace más de 30 días</h3>
      ${nViejos ? `<p>${nViejos} ${nViejos === 1 ? 'vídeo' : 'vídeos'} en ${viejos.length} ${viejos.length === 1 ? 'entreno' : 'entrenos'}. Se borra solo el vídeo; el entreno y sus datos se quedan.</p>
        <button class="btn sec" data-act="borrarViejos">Borrar ${nViejos === 1 ? 'ese vídeo' : 'esos ' + nViejos + ' vídeos'}</button>` : vacio('No hay vídeos viejos sin puntuar.')}</section>
      <section class="tarjeta">${secTit('copia', 'Copia de seguridad')}
      <p>Descarga en un archivo todos los datos del club: perfiles, entrenos, rutinas, notas, objetivos, asistencia, competiciones y avisos. Los vídeos no van en la copia.</p>
      <p class="ayuda">${ult ? `Última copia en este dispositivo: <b>${esc(fmtF(ult))}</b>.` : 'Aún no has hecho ninguna copia en este dispositivo.'} Haz una al mes y guárdala en tu ordenador o en la nube.</p>
      <button class="btn" data-act="copia">Descargar copia de seguridad</button></section>`;
  };
  A.borrarViejos = async () => {
    const viejos = await videosViejos(); const n = viejos.reduce((a, x) => a + x.n, 0); if (!n) return;
    if (!(await confirmar(`¿Borrar ${n} ${n === 1 ? 'vídeo' : 'vídeos'} sin puntuar de hace más de 30 días? Los entrenos no se borran.`, 'Sí, borrar vídeos'))) return;
    await guardando(async () => {
      for (const { r } of viejos) {
        const campo = r.tipo === 'entreno_tra' ? 'pasadas' : 'pases';
        const l = JSON.parse(JSON.stringify(itemsDe(r)));
        for (const x of l) if (x.video && !x.puntuacion) { try { await DB.borrarVideo(x.video); } catch (e) { console.warn(e); } x.video = null; x.videoCaducado = true; }
        await DB.actualizar(r.id, { ...r.datos, [campo]: l });
      }
    }, 'Vídeos viejos borrados');
  };
  A.copia = async () => {
    try {
      toast('Preparando la copia…');
      const [perfiles, registros] = await Promise.all([DB.perfiles(), DB.todo()]);
      const datos = { app: 'Entrenos CGAV', version: 22, fecha: new Date().toISOString(), perfiles, registros };
      const file = new File([JSON.stringify(datos)], `copia-CGAV-${hoy()}.json`, { type: 'application/json' });
      const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = file.name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000);
      window.DB_LS.set('ultima-copia', hoy()); toast(`Copia descargada: ${registros.length} registros ✓`);
    } catch (e) { console.error(e); toast(errorMsg(e)); }
  };

  // ---------- Notificaciones en el móvil ----------
  const pushPosible = () => DB.modo !== 'demo' && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
  const esIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const instalada = () => navigator.standalone || matchMedia('(display-mode: standalone)').matches;
  async function miSuscripcion() { try { const reg = await navigator.serviceWorker.getRegistration(); return reg ? await reg.pushManager.getSubscription() : null; } catch (e) { return null; } }
  const b64aBytes = b => { const p = '='.repeat((4 - b.length % 4) % 4); const r = atob((b + p).replace(/-/g, '+').replace(/_/g, '/')); return Uint8Array.from(r, c => c.charCodeAt(0)); };
  V.avisosMovil = async () => {
    const qu = coach() ? 'cuando un gimnasta avise de que falta' : 'cuando tu entrenador/a suba los vídeos del entreno, publique un aviso o una competición, te ponga un objetivo o puntúe tu entreno';
    let cuerpo;
    if (DB.modo === 'demo') cuerpo = '<p class="ayuda">En el modo de prueba no hay notificaciones.</p>';
    else if (esIOS() && !instalada()) cuerpo = `<p>En iPhone y iPad solo llegan si la app está instalada.</p><p class="ayuda">En Safari pulsa Compartir y luego <b>Añadir a pantalla de inicio</b>. Después abre la app desde el icono y vuelve aquí.</p>`;
    else if (!pushPosible()) cuerpo = '<p class="ayuda">Este navegador no admite notificaciones. En Android usa Chrome; en iPhone, la app instalada desde Safari.</p>';
    else if (Notification.permission === 'denied') cuerpo = '<p>Las notificaciones están bloqueadas para esta app.</p><p class="ayuda">Actívalas en los ajustes del móvil (Notificaciones) y vuelve aquí.</p>';
    else { const sub = await miSuscripcion();
      cuerpo = sub ? `<p><b>✓ Activadas en este móvil.</b></p><button class="btn sec" data-act="pushOff">Desactivar</button>` : `<button class="btn" data-act="pushOn">Activar notificaciones</button>`; }
    return `<section class="tarjeta">${secTit('campana', 'Notificaciones')}<p>Te avisamos ${qu}${coach() ? '.' : '.'}</p>${cuerpo}</section>`;
  };
  A.pushOn = async () => {
    try {
      if ((await Notification.requestPermission()) !== 'granted') { render(); return toast('No has dado permiso para las notificaciones'); }
      const reg = await navigator.serviceWorker.ready; const clave = await DB.clavePush();
      if (!clave) throw new Error('sin clave');
      const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64aBytes(clave) });
      await DB.guardarPush(sub.toJSON()); window.DB_LS.set('push-visto', true); toast('Notificaciones activadas ✓');
    } catch (e) { console.error(e); toast(/sin clave|FunctionsFetchError|FunctionsHttpError|Failed to send|relation|push_subs/i.test(String(e?.message || e) + (e?.name || '')) ? 'Falta preparar las notificaciones en Supabase (pasos de la versión 22).' : 'No se han podido activar: ' + errorMsg(e)); }
  };
  A.pushOff = async () => { const sub = await miSuscripcion(); if (sub) { try { await DB.quitarPush(sub.endpoint); } catch (e) { } await sub.unsubscribe(); } toast('Notificaciones desactivadas'); };
  A.pushVisto = () => { window.DB_LS.set('push-visto', true); render(); };

  // ---------- Guía del primer uso ----------
  const GUIA = {
    gimnasta: [['tra', 'Apunta cada entreno', 'En <b>Entreno</b> añade las pasadas que haces (por partes, completas, esqueletos…) y al final rellena el Wellness. Tu entrenador/a lo ve todo.'],
      ['objetivo', 'Tu rutina y tus objetivos', 'En <b>Rutina</b> apunta tus 10 elementos y la app calcula la dificultad. En <b>Objetivos</b> pon metas para el día, la semana o el año.'],
      ['video', 'Vídeos del entreno', 'En <b>Inicio</b> salen los vídeos que sube tu entrenador/a. Busca los tuyos por la hora y pulsa <b>Es mío</b> para guardarlos en el móvil.'],
      ['medalla', 'Clasificación del club', 'Ganas puntos con ejercicios completos, pases de DMT y objetivos cumplidos. Los muelles rotos restan. Cada mes hay ganador.']],
    entrenador: [['puntuar', 'Puntúa los vídeos', 'En <b>Inicio</b> salen los entrenos con vídeo por puntuar. Al guardar la nota el vídeo se borra para no llenar el espacio gratis.'],
      ['video', 'Vídeos del entreno', 'Pulsa <b>Vídeos del entreno</b>, elige todos los del día y envíalos. Cada gimnasta guarda los suyos y al día siguiente se borran solos.'],
      ['ausencia', 'Asistencia y equipo', 'En <b>Asistencia</b> pasa lista (presente, tarde o falta). En <b>Equipo</b> ves la rutina, entrenos, wellness y lesiones de cada gimnasta.'],
      ['aviso', 'Calendario, avisos y copias', 'En <b>Calendario</b> pulsa un día para añadir una competición y publica avisos. En <b>Más</b> haz una copia de seguridad cada mes.']],
  };
  const guiaModal = () => { const l = GUIA[coach() ? 'entrenador' : 'gimnasta']; const i = Math.min(S.guia || 0, l.length - 1); const [n, t, txt] = l[i];
    return `<div class="guia"><button type="button" class="icobtn guia-x" data-act="cerrar" aria-label="Cerrar">${ico('x')}</button>${ilu(n)}<small>${i + 1} de ${l.length}</small><h2>${t}</h2><p>${txt}</p>
      <div class="puntos">${l.map((_, j) => `<i class="${j === i ? 'on' : ''}"></i>`).join('')}</div>
      <div class="fila fin">${i ? '<button class="btn sec" data-act="guiaPaso" data-v="-1">Atrás</button>' : '<button class="btn sec" data-act="guiaFin">Saltar</button>'}${i < l.length - 1 ? '<button class="btn" data-act="guiaPaso" data-v="1">Siguiente</button>' : '<button class="btn" data-act="guiaFin">¡Empezar!</button>'}</div></div>`; };
  A.verGuia = () => { S.guia = 0; abrir(async () => guiaModal(), 'guia-hoja'); };
  A.guiaPaso = d => { S.guia = (S.guia || 0) + +d.v; render(); };
  A.guiaFin = () => { window.DB_LS.set('guia-' + (coach() ? 'entrenador' : 'gimnasta'), true); S.modal = null; render(); };

  V.objetivosEquipo = async () => {
    const [obj, gs] = await Promise.all([L({ tipo: 'objetivo' }), gimnastas()]);
    const mios = obj.filter(o => o.autor === S.perfil.id);
    return `<form class="tarjeta" data-f="objetivoCoach"><h2>Nuevo objetivo</h2>
      <label>Para<select id="oe-g" name="gimnasta"><option value="">Todo el equipo</option>${gs.map(g => `<option value="${g.id}">${esc(g.nombre)}</option>`).join('')}</select></label>
      <label>Periodo<select id="oe-per" name="periodo"><option value="dia">Hoy</option><option value="semana">Esta semana</option><option value="mes">Este mes</option></select></label>
      <label>Objetivo<input id="oe-txt" name="texto" required></label><button class="btn">Añadir</button></form>
      ${Object.entries(PERIODOS).map(([k, t]) => { const l = mios.filter(o => o.datos.periodo === k); return l.length ? `<section><h3>${t}</h3><ul class="checks">${l.map(o => {
        const dest = o.gimnasta ? gs.filter(g => g.id === o.gimnasta) : gs; const n = dest.filter(g => (g.datos?.hechos || {})[o.id]).length;
        return `<li><span>${esc(o.datos.texto)} <small class="pill">${o.gimnasta ? esc(dest[0]?.nombre || '') : 'Equipo'}</small> <small>${n}/${dest.length} hecho</small></span><button class="mini" data-act="borrar" data-id="${o.id}">Borrar</button></li>`;
      }).join('')}</ul></section>` : ''; }).join('') || vacio('Aún no has puesto objetivos.')}`;
  };

  // ---------- detalle de entreno (modal) ----------
  async function buscarRegistro(id) {
    for (const k of Object.keys(S.cache)) { if (k === '_p') continue; try { const r = (await S.cache[k]).find(x => x.id === id); if (r) return r; } catch { } }
    return (await L({ tipo: ['entreno_tra', 'entreno_dmt'] })).find(x => x.id === id);
  }
  function calcPunt(d, pu, umb = 5) {
    const n = d.caida ? Math.max(0, +d.elementoCaida - 1) : 10;
    const D = EL.ddRutina(d.elementos || [], n, umb).total;
    const ded = (pu.ded || []).slice(0, n).reduce((a, x) => a + (+x || 0), 0);
    const falt = 10 - n;
    const E = Math.max(0, 20 - 2 * (ded + (+pu.aterr || 0)) - falt * 1.0);
    const T = +d.tof || 0; const H = pu.H === '' || pu.H == null ? null : +pu.H;
    return { n, D, E: Math.round(E * 100) / 100, T, H, total: Math.round((D + E + T + (H || 0)) * 100) / 100 };
  }
  async function videoHTML(r, i, x) {
    let url = S.vurl[x.video];
    if (url === undefined) { try { url = S.vurl[x.video] = await DB.urlVideo(x.video); } catch (e) { url = null; } }
    return `<div class="video" id="vid-${r.id}-${i}">${url ? `<video src="${esc(url)}" controls playsinline preload="metadata"></video>` : `<p class="ayuda">No se ha podido cargar el vídeo.</p><button class="btn sec" data-act="verVideo" data-id="${r.id}" data-i="${i}">Reintentar</button>`}</div>`;
  }
  function calcPuntDmt(x, pu) {
    const D = Math.round((EL.ddDmt(x.entrada) + EL.ddDmt(x.salida)) * 10) / 10;
    const ded = (+pu.ded?.[0] || 0) + (+pu.ded?.[1] || 0);
    const E = Math.max(0, Math.round((20 - 2 * (ded + (+pu.aterr || 0))) * 100) / 100);
    // Penalización por zona de aterrizaje (§18.8): se resta del total
    const a = calcAterr(pu.toques); const P = a ? a.P : +pu.P || 0;
    return { D, E, P, total: Math.max(0, Math.round((D + E - P) * 100) / 100) };
  }
  async function modalEntreno(id) {
    const r = await buscarRegistro(id); if (!r) return vacio('No encontrado.'); const umb = umbralTriples((await P()).find(p => p.id === r.gimnasta));
    const d = r.datos; const nom = await nombreDe(r.gimnasta);
    let h = `<div class="tit"><h2>${esc(nom)} · ${esc(fmtF(d.fecha))}</h2><button class="icobtn" data-act="cerrar" aria-label="Cerrar">${ico('x')}</button></div><p>${esc(resumenEntreno(r))}</p>`;
    if (r.tipo === 'entreno_tra') {
      const pas = pasadasDe(r);
      for (const [i, x] of pas.entries()) {
        h += `<div class="pasada"><div class="tit"><b>${i + 1}. ${esc(resumenPasada(x))}</b>${x.puntuacion ? `<span class="pill ok">${f2(x.puntuacion.total)}</span>` : x.video ? '<span class="pill alerta">Vídeo</span>' : ''}</div>`;
        if (x.tipo === 'otro') {
          if (x.modo === 'esqueleto' && x.elementos?.length) h += listaEsq(x.elementos);
          if (x.modo !== 'esqueleto') { const dd = EL.ddRutina(x.saltos || [], null, umb); h += `<ol class="rut ver">${(x.saltos || []).map((e, j) => `<li><span class="n">${j + 1}</span><span>${esc(EL.txt(e))}</span><span class="v">${f1(dd.det[j])}</span></li>`).join('')}</ol><p class="ayuda">D ${f1(dd.total)}</p>`; }
        } else if (x.tipo === 'partes') {
          h += `<ol class="rut ver">${(x.elementos || []).slice(x.desde - 1, x.hasta).map((e, j) => `<li><span class="n">${+x.desde + j}</span><span>${esc(EL.txt(e))}</span></li>`).join('')}</ol>`;
        } else if (S.draft.pi !== i) {
          const c = calcPunt(x, x.puntuacion || {}, umb);
          h += `<p class="ayuda">D ${f1(c.D)}${x.puntuacion ? ` · E ${f2(x.puntuacion.E)} · T ${f2(x.puntuacion.T)}${x.puntuacion.H != null && x.puntuacion.H !== '' ? ' · H ' + f2(x.puntuacion.H) : ''}` : ''}${x.videoBorrado ? ' · vídeo ya borrado' : ''}</p>
            <button class="mini" data-act="abrirPasada" data-i="${i}">${coach() && !x.puntuacion ? (x.video ? 'Ver vídeo y puntuar' : 'Puntuar') : 'Ver detalle'}</button>`;
        } else {
          const pu = S.draft.pu || (S.draft.pu = JSON.parse(JSON.stringify(x.puntuacion || { ded: Array(10).fill(0), aterr: 0, H: x.hd?.length ? calcHD(x.hd, x.caida ? Math.max(0, +x.elementoCaida - 1) : 10).H : '', hdm: x.hd || [] })));
          S.draft.puMax = x.caida ? Math.max(0, +x.elementoCaida - 1) : 10;
          const c = calcPunt(x, pu, umb); const puede = coach() && !x.puntuacion;
          const dd = EL.ddRutina(x.elementos || [], c.n, umb);
          if (x.video) h += await videoHTML(r, i, x);
          h += `<ol class="rut ver punt">${(x.elementos || []).map((e, j) => `<li class="${j >= c.n ? 'tachado' : ''}"><span class="n">${j + 1}</span><span>${esc(EL.txt(e))}<small> D ${f1(dd.det[j])}</small></span>
            ${j < c.n && (puede || x.puntuacion) ? (puede ? `<select aria-label="Deducción elemento ${j + 1}" data-b="pu.ded.${j}" data-r data-num>${DED.map(v => `<option value="${v}"${+pu.ded[j] === v ? ' selected' : ''}>-${v.toFixed(1)}</option>`).join('')}</select>` : `<span class="v">-${(+pu.ded[j] || 0).toFixed(1)}</span>`) : ''}</li>`).join('')}</ol>`;
          if (!x.video && x.videoBorrado) h += `<p class="ayuda">El vídeo se borró después de puntuarlo.</p>`;
          if (puede) h += `<div class="fila"><label>Aterrizaje<select data-b="pu.aterr" data-r data-num>${DED_ATERR.map(v => `<option value="${v}"${+pu.aterr === v ? ' selected' : ''}>-${v.toFixed(1)}</option>`).join('')}</select></label>
            <label>H (desplazamiento, opcional)<input type="number" step="0.1" min="0" max="10" data-b="pu.H" value="${esc(pu.H ?? '')}" data-r-blur></label></div>
            ${desplegable('hdCoach', 'Calcular el H con el dibujo de la cama', `${x.hd?.length ? '<p class="ayuda">Marcas puestas por el gimnasta. Puedes cambiarlas.</p>' : ''}${camaHTML('pu.hdm', pu.hdm, true, S.draft.puMax || 10)}`, !!(pu.hdm || []).length)}`;
          else if (pu.hdm?.length) h += camaHTML('', pu.hdm, false);
          if (puede || x.puntuacion) h += `<div class="nota-total"><span>D <b>${f1(c.D)}</b></span><span>E <b>${f2(c.E)}</b></span><span>T <b>${f2(c.T)}</b></span>${c.H != null ? `<span>H <b>${f2(c.H)}</b></span>` : ''}<span class="tot">Total <b>${f2(c.total)}</b></span></div>
            ${c.H == null ? '<p class="ayuda">Sin H: el total no incluye el desplazamiento.</p>' : ''}${c.n < 10 ? '<p class="ayuda">Cada elemento no realizado resta 1,0 en E.</p>' : ''}`;
          if (puede) h += `<button class="btn" data-act="guardarPunt" data-id="${r.id}" data-i="${i}">Guardar puntuación${x.video ? ' y borrar vídeo' : ''}</button>`;
          h += `<button class="mini" data-act="abrirPasada" data-i="">Cerrar pasada</button>`;
        }
        h += `</div>`;
      }
    } else {
      const fil = (t, l) => l?.length ? `<h3>${t}</h3><ul class="lista">${l.map(x => `<li><span>${esc(EL.txt(x.elemento))}</span><b>${x.reps || 0} rep.</b></li>`).join('')}</ul>` : '';
      h += fil('Entradas', d.entradas) + fil('Salidas', d.salidas);
      if (d.pases?.length) {
        h += `<h3>Pases completos</h3>`;
        for (const [i, x] of d.pases.entries()) {
          const at = calcAterr(x.toques);
          const info = at ? `<span class="pill z-${esc(at.zonas[0])}">${esc(aterrTexto(at))}</span>` : `${x.pasos || 0} pasos${x.cambio ? ' · ' + esc(CAMBIOS[x.cambio]) : ''}${x.zona ? ` · <span class="pill z-${esc(x.zona)}">${esc(ZONAS_DMT[x.zona])}</span>` : ''}`;
          h += `<div class="pasada"><div class="tit"><b>${i + 1}. ${esc(EL.txt(x.entrada))} + ${esc(EL.txt(x.salida))}</b>${x.puntuacion ? `<span class="pill ok">${f2(x.puntuacion.total)}</span>` : x.video ? '<span class="pill alerta">Vídeo</span>' : ''}</div>`;
          if (S.draft.pi !== i) {
            const D = EL.ddDmt(x.entrada) + EL.ddDmt(x.salida);
            h += `<p class="ayuda">D ${f1(D)}${x.puntuacion ? ` · E ${f2(x.puntuacion.E)}` : ''} · ${info}${x.videoBorrado ? ' · vídeo ya borrado' : ''}</p>
              ${coach() || x.puntuacion ? `<button class="mini" data-act="abrirPasada" data-i="${i}">${coach() && !x.puntuacion ? (x.video ? 'Ver vídeo y puntuar' : 'Puntuar') : 'Ver detalle'}</button>` : ''}`;
          } else {
            const pu = S.draft.pu || (S.draft.pu = JSON.parse(JSON.stringify(x.puntuacion || { ded: [0, 0], aterr: calcAterr(x.toques)?.aterr || 0, toques: x.toques || [] })));
            const c = calcPuntDmt(x, pu); const puede = coach() && !x.puntuacion;
            h += `<p class="ayuda">Apuntado por el gimnasta: ${info}</p>`;
            if (puede) h += `<p class="ayuda">${x.toques?.length ? 'Marcas del gimnasta: puedes corregirlas viendo el vídeo.' : 'Marca el aterrizaje en la colchoneta.'}</p>${dianaHTML('pu.toques', pu.toques, true)}`;
            else if ((pu.toques || []).length) h += dianaHTML('', pu.toques, false);
            if (x.video) h += await videoHTML(r, i, x);
            h += `<ol class="rut ver punt">${[['Entrada', x.entrada], ['Salida', x.salida]].map(([t, e], j) => `<li><span class="n">${j + 1}</span><span>${t}: ${esc(EL.txt(e))}<small> D ${f1(EL.ddDmt(e))}</small></span>
              ${puede ? `<select aria-label="Deducción ${t.toLowerCase()}" data-b="pu.ded.${j}" data-r data-num>${DED.map(v => `<option value="${v}"${+pu.ded[j] === v ? ' selected' : ''}>-${v.toFixed(1)}</option>`).join('')}</select>` : `<span class="v">-${(+pu.ded[j] || 0).toFixed(1)}</span>`}</li>`).join('')}</ol>`;
            if (puede) h += `<label>Estabilidad al aterrizar (pasos, manos…)<select data-b="pu.aterr" data-r data-num>${DED_ATERR.map(v => `<option value="${v}"${+pu.aterr === v ? ' selected' : ''}>-${v.toFixed(1)}</option>`).join('')}</select></label>`;
            else h += `<p class="ayuda">Aterrizaje -${(+pu.aterr || 0).toFixed(1)}</p>`;
            h += `<div class="nota-total"><span>D <b>${f1(c.D)}</b></span><span>E <b>${f2(c.E)}</b></span>${c.P ? `<span>Pen. <b>−${f1(c.P)}</b></span>` : ''}<span class="tot">Total <b>${f2(c.total)}</b></span></div>`;
            if (!x.video && x.videoBorrado) h += `<p class="ayuda">El vídeo se borró después de puntuarlo.</p>`;
            if (puede) h += `<button class="btn" data-act="guardarPunt" data-id="${r.id}" data-i="${i}">Guardar puntuación${x.video ? ' y borrar vídeo' : ''}</button>`;
            h += `<button class="mini" data-act="abrirPasada" data-i="">Cerrar pase</button>`;
          }
          h += `</div>`;
        }
      }
    }
    if (d.notas) h += `<p><b>Notas:</b> ${esc(d.notas)}</p>`;
    if (d.wellness) h += `<div class="well-res"><h3>Wellness</h3><p>${wellResumen(d.wellness)}</p></div>`;
    if (coach()) {
      const v = S.draft.val ?? d.valoracion ?? 0;
      h += `<div class="valorar"><h3>Valoración del entrenador</h3><div class="estrellas-in">${[1, 2, 3, 4, 5].map(n => `<button data-act="setD" data-k="val" data-v="${n}" data-num class="${n <= v ? 'on' : ''}" aria-label="${n} estrellas">★</button>`).join('')}</div>
        <textarea id="obs-ent" data-b="obs" rows="2" placeholder="Observación">${esc(S.draft.obs ?? d.observacion ?? '')}</textarea><button class="btn sec" data-act="guardarValoracion" data-id="${r.id}">Guardar valoración</button></div>`;
    } else if (d.valoracion || d.observacion) {
      h += `<div class="valorar"><h3>Tu entrenador/a</h3>${estrellas(d.valoracion)}${d.observacion ? `<p>${esc(d.observacion)}</p>` : ''}</div>`;
    }
    if (r.autor === S.perfil.id) h += `<button class="mini" data-act="borrar" data-id="${r.id}">Borrar entreno</button>`;
    return h;
  }

  // ---------- compresión ----------
  async function comprimirImagen(file, max = 900) {
    const url = URL.createObjectURL(file);
    const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = url; });
    const k = Math.min(1, max / Math.max(img.width, img.height));
    const c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(url);
    return c.toDataURL('image/jpeg', 0.72);
  }
  async function fotoPerfil(file, lado = 320) {
    const url = URL.createObjectURL(file);
    const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error('No se pudo leer la foto')); i.src = url; });
    const m = Math.min(img.width, img.height); const c = document.createElement('canvas'); c.width = c.height = lado;
    c.getContext('2d').drawImage(img, (img.width - m) / 2, (img.height - m) / 2, m, m, 0, 0, lado, lado); URL.revokeObjectURL(url);
    return c.toDataURL('image/jpeg', 0.78);
  }
  async function comprimirVideo(file, onP) {
    const tipos = ['video/mp4;codecs=avc1', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm'];
    const mime = window.MediaRecorder && tipos.find(t => MediaRecorder.isTypeSupported(t));
    if (!mime || !HTMLCanvasElement.prototype.captureStream) return file;
    const url = URL.createObjectURL(file);
    const v = document.createElement('video'); v.muted = true; v.playsInline = true; v.setAttribute('playsinline', ''); v.src = url;
    v.style.cssText = 'position:fixed;width:2px;height:2px;opacity:0;pointer-events:none;left:0;top:0'; document.body.appendChild(v);
    try {
      await new Promise((res, rej) => { v.onloadedmetadata = res; v.onerror = () => rej(new Error('No se pudo leer el vídeo')); setTimeout(() => rej(new Error('tiempo')), 10000); });
      if (!v.videoWidth || !isFinite(v.duration) || v.duration > 300) return file;
      const k = Math.min(1, 640 / Math.max(v.videoWidth, v.videoHeight));
      const c = document.createElement('canvas'); c.width = Math.round(v.videoWidth * k / 2) * 2; c.height = Math.round(v.videoHeight * k / 2) * 2;
      const ctx = c.getContext('2d'); const stream = c.captureStream(30);
      const rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 1_000_000 });
      const trozos = []; rec.ondataavailable = e => e.data.size && trozos.push(e.data);
      const fin = new Promise(res => (rec.onstop = res));
      rec.start(500); await v.play();
      await new Promise(res => {
        const paso = () => { ctx.drawImage(v, 0, 0, c.width, c.height); onP && onP(v.currentTime / (v.duration || 1)); if (v.ended || v.paused) return res(); (v.requestVideoFrameCallback ? v.requestVideoFrameCallback(paso) : requestAnimationFrame(paso)); };
        v.onended = res; paso();
        setTimeout(res, (v.duration * 1.5 + 10) * 1000);
      });
      rec.stop(); await fin;
      const out = new Blob(trozos, { type: mime.split(';')[0] });
      return out.size > 0 && out.size < file.size ? out : file;
    } catch (e) { console.warn('compresión', e); return file; }
    finally { v.remove(); URL.revokeObjectURL(url); }
  }

  // ================= ACCIONES =================
  const guardando = async (fn, msg) => { S._encolado = false; try { await fn(); limpiar(); if (S._encolado) { S._encolado = false; toast('Sin conexión: guardado en el móvil. Se enviará solo al volver la red.'); } else if (msg) toast(msg); else render(); } catch (e) { console.error(e); toast(errorMsg(e)); } };
  A.enviarCola = () => { if (!navigator.onLine) return toast('Sigues sin conexión'); enviarCola(); };
  A.tab = d => { S.hist = []; ir(d.v, {}, false); };
  A.ir = d => ir(d.v);
  A.atras = () => atras();
  A.recargar = () => { limpiar(); render(); };
  A.cerrar = () => cerrar();
  A.cerrarFondo = (d, el, e) => { if (e.target === el) { S.draft.pu = undefined; S.draft.pi = undefined; S.draft.val = undefined; S.draft.obs = undefined; cerrar(); } };
  A.confSi = () => { S.modal = null; S._conf && S._conf(true); };
  A.confNo = () => { S.modal = null; render(); S._conf && S._conf(false); };
  A.setP = d => { S.p = { ...S.p, [d.k]: d.v }; if (d.k !== 'area' && d.k !== 'cat') S.draft = {}; render(); };
  A.setD = (d, el) => { set(S.draft, d.k, 'num' in el.dataset ? +d.v : d.v); render(); };
  A.setDisc = d => { S.draft.on.disciplinas = d.v === 'ambas' ? ['tra', 'dmt'] : [d.v]; render(); };
  A.addFila = d => { get(S.draft, d.k).push({ elemento: null, reps: '' }); render(); };
  A.quitarFila = d => { get(S.draft, d.k).splice(+d.i, 1); render(); };
  A.tipoPasada = async d => {
    const e = S.draft.et; const rec = (await L({ tipo: 'rutina', gimnasta: S.perfil.id }))[0]?.datos || {};
    const rutina = d.v === 'obligatorio' ? 'obligatorio' : 'libre';
    if (d.v === 'otro') { e.nueva = { ...(e.nueva || { desde: 1, hasta: 10 }), tipo: 'otro', modo: e.nueva?.modo || 'saltos', esq: 'atras', veces: 1, caida: false, saltos: [null] }; return render(); }
    e.nueva = { ...(e.nueva || { desde: 1, hasta: 10 }), tipo: d.v === 'partes' ? 'partes' : 'completa', rutina, reps: 1, tof: '', caida: false, elementoCaida: 10, hd: [],
      elementos: ((rutina === 'obligatorio' ? rec.obligatorio : rec.elementos) || []).slice() };
    render();
  };
  A.addPasada = () => {
    const e = S.draft.et; const n = e.nueva;
    const x = JSON.parse(JSON.stringify({ ...n, _file: null })); delete x._file;
    if (x.tipo === 'otro') {
      const keep = { tipo: 'otro', modo: n.modo || 'saltos', caida: !!n.caida };
      if (keep.modo === 'esqueleto') Object.assign(keep, { esq: n.esq || 'atras', veces: Math.max(1, +n.veces || 1), elementos: esqueleto(S._rut?.elementos || [], n.esq || 'atras') });
      else { keep.saltos = (n.saltos || []).filter(Boolean); if (!keep.saltos.length) return toast('Añade al menos un salto'); }
      e.pasadas.push(keep); e.nueva = { ...n, veces: 1, caida: false, saltos: [null] }; render(); return toast(`Pasada ${e.pasadas.length} añadida`);
    }
    if (x.tipo === 'partes') { x.desde = Math.min(+n.desde, +n.hasta); x.hasta = Math.max(+n.desde, +n.hasta); x.reps = Math.max(1, +n.reps || 1); delete x.tof; delete x.caida; delete x.elementoCaida; }
    else { x.tof = n.tof === '' ? null : +n.tof; x.elementoCaida = n.caida ? +n.elementoCaida : null; if (n._file) x._file = n._file; if (!(x.hd || []).length) delete x.hd; }
    e.pasadas.push(x);
    e.nueva = { ...n, reps: 1, tof: '', caida: false, elementoCaida: 10, _file: null, hd: [] };
    if (n.tipo !== 'partes') A.tipoPasada({ v: n.rutina });
    toast(`Pasada ${e.pasadas.length} añadida`);
  };
  A.marcaCama = (d, el, e) => {
    const l = get(S.draft, d.k) || []; const mx = d.k === 'pu.hdm' ? (S.draft.puMax || 10) : 10; if (l.length >= mx) return toast(`Ya hay ${mx} saltos marcados`);
    l.push(toqueSvg(el, e, 214, 428)); set(S.draft, d.k, l);
    if (d.k === 'pu.hdm' && S.draft.pu) S.draft.pu.H = calcHD(l, S.draft.puMax || 10).H;
    render();
  };
  A.quitarMarca = d => { const l = get(S.draft, d.k) || []; l.pop(); aterrPu(d.k); if (d.k === 'pu.hdm' && S.draft.pu) S.draft.pu.H = l.length ? calcHD(l, S.draft.puMax || 10).H : ''; render(); };
  A.borrarMarcas = d => { set(S.draft, d.k, []); aterrPu(d.k); if (d.k === 'pu.hdm' && S.draft.pu) S.draft.pu.H = ''; render(); };
  A.marcaDiana = (d, el, e) => {
    const l = get(S.draft, d.k) || []; if (l.length >= 6) return toast('Como mucho 5 pasos');
    l.push(toqueSvg(el, e, 200, 300)); set(S.draft, d.k, l); aterrPu(d.k); render();
  };
  const aterrPu = k => { if (k === 'pu.toques' && S.draft.pu) { const a = calcAterr(S.draft.pu.toques); S.draft.pu.aterr = a ? a.aterr : 0; } };
  A.veQuitar = d => { const v = S.draft.ve?.[+d.i]; if (v) URL.revokeObjectURL(v.url); S.draft.ve.splice(+d.i, 1); render(); };
  A.veBorrar = async d => {
    const r = await buscarRegistro(d.id); if (!r) return;
    await guardando(async () => { try { await DB.borrarVideo(r.datos.path); } catch (e) { } await DB.borrar(r.id); }, 'Vídeo borrado');
  };
  A.veSubir = async () => {
    const l = S.draft.ve || []; if (!l.length) return;
    if (!navigator.onLine) return toast('Sin conexión. Envía los vídeos cuando tengas internet.');
    const fallos = [], ids = []; const soltar = await pantallaEncendida();
    const uno = async (k, v) => {
      const m = await miniaturaVideo(v.file);
      const blob = v.file.size > LIMITE_SIN_COMPRIMIR ? await comprimirVideo(v.file, p => { const b = document.getElementById('prog'); if (b) b.style.width = Math.round((k + p * 0.9) / l.length * 100) + '%'; }) : v.file;
      if (blob.size > 50 * 1048576) throw new Error('El vídeo pesa demasiado (más de 50 MB)');
      const t = document.getElementById('prog-t'); if (t) t.textContent = `Vídeo ${k + 1} de ${l.length}: subiendo…`;
      const path = await DB.subirVideo(blob, 'equipo');
      const r = await DB.agregar('video_entreno', { fecha: hoy(), path, tam: blob.size, hora: horaDe(v.file.lastModified || Date.now()), dur: m?.dur || null, mini: m?.mini || null, de: [] });
      if (r?.id) ids.push(r.id);
    };
    try {
      for (const [k, v] of l.entries()) {
        abrir(async () => `<h2>Enviando vídeos</h2><p id="prog-t">Vídeo ${k + 1} de ${l.length}${v.file.size > LIMITE_SIN_COMPRIMIR ? ': comprimiendo' : ''}.</p><div class="barra grande"><i id="prog" style="width:${Math.round(k / l.length * 100)}%"></i></div><p class="no-cierres">No cierres la app ni bloquees el iPad hasta que termine.</p>`); await render();
        // Si falla (corte de red), se reintenta una vez sola
        try { await uno(k, v); v.enviado = true; }
        catch (e) { console.warn(e); await new Promise(r => setTimeout(r, 2000)); try { await uno(k, v); v.enviado = true; } catch (e2) { console.error(e2); fallos.push(k + 1); } }
      }
    } finally { soltar(); }
    S.modal = null; limpiar();
    S.draft.ve = l.filter(v => !v.enviado);
    if (ids.length) DB.avisar(ids, 'videos');
    toast(fallos.length ? `No se pudieron enviar ${fallos.length}. Pulsa Enviar otra vez.` : `Enviados ${l.length} ${l.length === 1 ? 'vídeo' : 'vídeos'} al equipo`);
  };
  async function urlVE(r) { S.vurl = S.vurl || {}; if (!S.vurl[r.datos.path]) S.vurl[r.datos.path] = await DB.urlVideo(r.datos.path); return S.vurl[r.datos.path]; }
  // El vídeo se descarga una sola vez: el mismo archivo sirve para verlo y para guardarlo (así se gastan menos datos)
  async function blobVE(r) {
    S.vblob = S.vblob || {}; if (S.vblob[r.id]) return S.vblob[r.id];
    const blob = await (await fetch(await urlVE(r))).blob();
    return (S.vblob[r.id] = { blob, url: URL.createObjectURL(blob) });
  }
  A.veFiltro = d => { S.veTodos = !!d.v; render(); };
  A.veAbrir = async d => {
    const r = await buscarRegistro(d.id); if (!r) return;
    abrir(async () => `<h2>Vídeo ${+d.i + 1}${r.datos.hora ? ` · ${esc(r.datos.hora)}` : ''}</h2><p class="ayuda">Cargando el vídeo…</p><div class="barra grande"><i class="indet"></i></div>`);
    let v; try { v = await blobVE(r); } catch (e) { S.modal = null; return toast('No se puede abrir el vídeo'); }
    abrir(async () => {
      const r2 = (await buscarRegistro(d.id)) || r; const ps = await P(); const mio = (r2.datos.de || []).includes(S.perfil.id); const otros = duenosVE({ datos: { de: (r2.datos.de || []).filter(x => x !== S.perfil.id) } }, ps);
      return `<h2>Vídeo ${+d.i + 1}${r2.datos.hora ? ` · ${esc(r2.datos.hora)}` : ''}</h2>${otros.length ? `<p class="ayuda">Ya lo han marcado como suyo: <b>${esc(otros.join(', '))}</b></p>` : ''}
        <video class="ve-grande" src="${esc(v.url)}" controls playsinline autoplay muted></video>
        <button class="btn" data-act="veGuardar" data-id="${r2.id}">${mio ? 'Guardar otra vez en mi móvil' : 'Es mío: guardar en mi móvil'}</button>
        ${mio ? `<button class="btn sec" data-act="veNoMio" data-id="${r2.id}">No es mío</button>` : ''}<button class="btn sec" data-act="cerrar">Cerrar</button>`;
    });
  };
  async function marcarVE(r, si) {
    try { const n = await DB.marcarVideo(r.id, si); const de = (n && n.datos && n.datos.de) || ((r.datos.de || []).filter(x => x !== S.perfil.id).concat(si ? [S.perfil.id] : [])); r.datos = { ...r.datos, de }; }
    catch (e) { console.warn('marcar vídeo', e); }
  }
  A.veNoMio = async d => { const r = await buscarRegistro(d.id); if (!r) return; await marcarVE(r, false); S.modal = null; limpiar(); toast('Quitado'); };
  A.veGuardar = async d => {
    const r = await buscarRegistro(d.id); if (!r) return;
    try {
      // Nada de esperas antes de compartir: el iPhone solo abre el menú justo después del toque
      const v = (S.vblob || {})[r.id] || await blobVE(r); const blob = v.blob;
      const ext = (blob.type || '').includes('webm') ? 'webm' : (blob.type || '').includes('quicktime') ? 'mov' : 'mp4';
      const file = new File([blob], `CGAV-${r.datos.fecha}-${(r.datos.hora || '').replace(':', '')}-${String(r.id).slice(-4)}.${ext}`, { type: blob.type || 'video/mp4' });
      // En iPhone y Android se abre el menú de compartir: «Guardar vídeo» lo deja en la galería
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        try { await navigator.share({ files: [file] }); } catch (e) { if (e.name === 'AbortError') return; throw e; }
      } else {
        const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = file.name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000);
      }
      const g = window.DB_LS.get('ve-guardados') || []; if (!g.includes(r.id)) { g.push(r.id); window.DB_LS.set('ve-guardados', g.slice(-300)); }
      if (!(r.datos.de || []).includes(S.perfil.id)) await marcarVE(r, true);
      S.modal = null; limpiar(); toast('Vídeo listo ✓');
    } catch (e) { console.error(e); toast('No se ha podido guardar. Mantén pulsado el vídeo para guardarlo.'); }
  };
  A.verClasif = d => { if (S.vista === 'clasificacion') { S.p = { mes: d.mes || mesDe() }; render(); } else ir('clasificacion', { mes: d.mes || mesDe() }); };
  A.verTemporada = d => { S.p = { modo: 'temporada', anio: d.anio || hoy().slice(0, 4) }; render(); };
  A.verInforme = d => ir('informe', { id: d.id || S.perfil.id, mes: d.mes || mesDe() });
  A.imprimir = () => window.print();
  A.quitarVideoPase = d => { delete S.draft.ed.pases[+d.i]._file; render(); };
  A.addSalto = () => { S.draft.et.nueva.saltos.push(null); render(); };
  A.addPase = async d => {
    const pases = (await L({ tipo: 'pases_dmt', gimnasta: S.perfil.id }))[0]?.datos.actuales || {};
    const base = d.n && pases[d.n] ? JSON.parse(JSON.stringify(pases[d.n])) : { entrada: null, salida: null };
    S.draft.ed.pases.push({ ...base, toques: [] }); render();
  };
  A.instalarVisto = () => { window.DB_LS.set('instalar-visto', true); render(); };
  A.loginModo = () => { S.p = { crear: !S.p.crear }; render(); };

  // demo
  A.sembrar = async () => { await DB.sembrar(); await arrancar(); };
  A.nuevoDemo = async () => { await DB.nuevoUsuario(); await arrancar(); };
  A.entrarComo = async d => { await DB.entrarComo(d.id); await arrancar(); };
  A.cambiarUsuario = async () => { await DB.salir(); S.perfil = null; S.hist = []; limpiar(); ir('bienvenida', {}, false); };
  A.borrarDemo = async () => { if (await confirmar('¿Borrar todos los datos de prueba de este dispositivo?')) { await DB.borrarTodo(); render(); } };
  A.salir = async () => { await DB.salir(); S.perfil = null; S.hist = []; limpiar(); ir('login', {}, false); };

  A.addPaseRes = () => { const p = S.draft.res.pases; p.push({ nombre: `Pase ${p.length + 1}`, nota: '' }); render(); };
  A.cancelarRes = () => { S.draft.res = null; render(); };
  A.editarRes = async d => { const r = await buscarRegistro(d.id); if (!r) return; S.draft.res = { ...JSON.parse(JSON.stringify(r.datos)), id: r.id, total: r.datos.total ?? '', posicion: r.datos.posicion ?? '' }; render(); window.scrollTo(0, 0); };
  A.nuevaAusencia = () => abrir(async () => `<form data-f="ausencia"><div class="tit"><h2>No puedo ir a entrenar</h2><button type="button" class="icobtn" data-act="cerrar" aria-label="Cerrar">${ico('x')}</button></div>
    <p class="ayuda">Le llega a tu entrenador/a y te marca la falta como avisada.</p>
    <div class="fila"><label>Día<input id="au-fecha" name="fecha" type="date" value="${hoy()}" min="${hoy()}" required></label><label>Hasta (opcional)<input id="au-fin" name="fechaFin" type="date" min="${hoy()}"></label></div>
    <label>Motivo<select id="au-mot" name="motivo">${Object.entries(MOTIVOS).map(([k, t]) => `<option value="${k}">${t}</option>`).join('')}</select></label>
    <label>Explícalo un poco (opcional)<textarea id="au-txt" name="texto" rows="2" placeholder="Ej.: Tengo examen de matemáticas"></textarea></label>
    <button class="btn">Avisar</button></form>`);
  A.quitarVid = d => { set(S.draft, d.k, null); render(); };
  A.borrar = async d => {
    if (!(await confirmar('¿Seguro que quieres borrarlo?'))) return;
    const r = await buscarRegistro(d.id);
    const vids = r ? (r.tipo?.startsWith('entreno') ? itemsDe(r).map(x => x.video) : [r.datos?.video]).filter(Boolean) : [];
    await guardando(async () => { for (const v of vids) { try { await DB.borrarVideo(v); } catch { } } await DB.borrar(d.id); S.modal = null; }, 'Borrado');
  };
  A.guardarRutina = d => guardando(async () => {
    const datos = { elementos: (S.draft.rut || []).map(e => e || null) };
    if (S.draft.obl) datos.obligatorio = S.draft.obl.map(e => e || null);
    const prev = (await L({ tipo: 'rutina', gimnasta: S.perfil.id }))[0];
    if (d.id) await DB.actualizar(d.id, { ...(prev?.datos || {}), ...datos }); else await DB.agregar('rutina', datos, S.perfil.id);
    S.draft.rut = null; S.draft.obl = null;
  }, 'Rutina guardada');
  A.guardarPases = d => guardando(async () => {
    if (d.id) await DB.actualizar(d.id, S.draft.pas); else await DB.agregar('pases_dmt', S.draft.pas, S.perfil.id);
    S.draft.pas = null;
  }, 'Pases guardados');
  A.toggleObj = async d => {
    const r = await buscarRegistro(d.id);
    const yaHecho = r.autor === S.perfil.id ? !!r.datos.hecho : !!(S.perfil.datos?.hechos || {})[r.id];
    if (!yaHecho) confeti();
    await guardando(async () => {
      if (r.autor === S.perfil.id) await DB.actualizar(r.id, { ...r.datos, hecho: !r.datos.hecho, hechoEn: !r.datos.hecho ? hoy() : null });
      else {
        const datos = { ...(S.perfil.datos || {}) }; const ya = !!(datos.hechos || {})[r.id];
        datos.hechos = { ...(datos.hechos || {}), [r.id]: !ya };
        const en = { ...(datos.hechosEn || {}) }; if (ya) delete en[r.id]; else en[r.id] = hoy(); datos.hechosEn = en;
        S.perfil = await DB.actualizarPerfil({ datos });
      }
    }, yaHecho ? null : '¡Objetivo cumplido! +' + PUNTOS.objetivo + ' puntos');
  };
  A.togglePend = async d => { const r = await buscarRegistro(d.id); if (!r.datos.conseguido) confeti(); await guardando(() => DB.actualizar(r.id, { ...r.datos, conseguido: !r.datos.conseguido }), r.datos.conseguido ? null : '¡Conseguido!'); };
  A.editarLesion = async d => { const r = await buscarRegistro(d.id); if (!r) return; const x = r.datos; S.draft.leEd = { intensidad: x.intensidad };
    abrir(async () => `<form data-f="lesionEd" data-id="${r.id}"><div class="tit"><h2>Editar ${esc(String(x.tipo || 'lesión').toLowerCase())}</h2><button type="button" class="icobtn" data-act="cerrar" aria-label="Cerrar">${ico('x')}</button></div>
      <div class="fila"><label>Tipo<select name="tipo">${['Dolor', 'Lesión', 'Molestia'].map(t => `<option${t === x.tipo ? ' selected' : ''}>${t}</option>`).join('')}</select></label>
      <label>Zona<select name="zona">${ZONAS_CUERPO.map(z => `<option${z === x.zona ? ' selected' : ''}>${z}</option>`).join('')}</select></label></div>
      <label>¿Cuánto te duele ahora? <b id="leEd-v">${x.intensidad}</b>/10<input name="intensidad" type="range" min="1" max="10" value="${x.intensidad}" data-b="leEd.intensidad" data-out="leEd-v"></label>
      <p class="ayuda">Antes: ${x.intensidad}/10. Se guarda la evolución para que tu entrenador/a vea si mejoras.</p>
      <label>Descripción<textarea name="descripcion" rows="2">${esc(x.descripcion || '')}</textarea></label>
      <button class="btn">Guardar cambios</button></form>`); };
  A.toggleLesion = async d => { const r = await buscarRegistro(d.id); await guardando(() => DB.actualizar(r.id, { ...r.datos, activa: !r.datos.activa })); };
  A.togglePrep = async d => guardando(async () => {
    const datos = { ...(S.perfil.datos || {}) }; const l = new Set(datos.prep || []);
    l.has(d.id) ? l.delete(d.id) : l.add(d.id); datos.prep = [...l];
    S.perfil = await DB.actualizarPerfil({ datos });
  });
  A.verGimnasta = d => ir('gimnasta', { id: d.id, tab: d.tab || 'resumen' });
  A.verEntreno = async d => {
    S.draft.pu = undefined; S.draft.pi = undefined; S.draft.val = undefined; S.draft.obs = undefined;
    if (coach()) { const r = await buscarRegistro(d.id); if (r?.tipo?.startsWith('entreno')) { const i = itemsDe(r).findIndex(x => x.video && !x.puntuacion); if (i >= 0) S.draft.pi = i; } }
    const rr = await buscarRegistro(d.id);
    abrir(() => modalEntreno(d.id), rr?.tipo === 'entreno_dmt' ? 'dmt' : 'tra');
  };
  A.verVideo = async d => {
    const r = await buscarRegistro(d.id); const x = itemsDe(r)[+d.i]; const box = document.getElementById(`vid-${d.id}-${d.i}`);
    try { const url = await DB.urlVideo(x.video); box.innerHTML = url ? `<video src="${esc(url)}" controls playsinline preload="metadata"></video>` : '<p class="ayuda">No se encuentra el vídeo.</p>'; }
    catch (e) { box.innerHTML = `<p class="err">${esc(errorMsg(e))}</p>`; }
  };
  A.abrirPasada = d => { S.draft.pi = d.i === '' ? undefined : +d.i; S.draft.pu = undefined; render(); };
  A.guardarPunt = async d => {
    const r = await buscarRegistro(d.id); const i = +d.i; const dmt = r.tipo === 'entreno_dmt';
    const pas = JSON.parse(JSON.stringify(itemsDe(r))); const x = pas[i];
    const pu = S.draft.pu; const c = dmt ? calcPuntDmt(x, pu) : calcPunt(x, pu, umbralTriples((await P()).find(p => p.id === r.gimnasta)));
    if (x.video && !(await confirmar('Se guardará la nota y se borrará el vídeo para liberar espacio. ¿Continuar?', 'Guardar y borrar'))) return;
    S.modal = () => modalEntreno(r.id);
    await guardando(async () => {
      x.puntuacion = dmt ? { ded: pu.ded.map(Number), aterr: +pu.aterr || 0, toques: (pu.toques || []).length ? pu.toques : null, P: c.P, D: c.D, E: c.E, total: c.total, fecha: hoy() }
        : { ded: pu.ded.map(Number), aterr: +pu.aterr || 0, H: pu.H === '' ? null : pu.H, hdm: (pu.hdm || []).length ? pu.hdm : null, D: c.D, E: c.E, T: c.T, total: c.total, fecha: hoy() };
      if (x.video) { try { await DB.borrarVideo(x.video); } catch (e) { console.warn(e); } x.video = null; x.videoBorrado = true; }
      if (dmt) await DB.actualizar(r.id, { ...r.datos, pases: pas });
      else await DB.actualizar(r.id, { ...r.datos, pasadas: pas }); S.draft.pu = undefined; S.draft.pi = undefined;
      DB.avisar(r.id, 'puntuado-' + i);
    }, 'Puntuación guardada');
  };
  A.guardarValoracion = async d => {
    const r = await buscarRegistro(d.id);
    await guardando(() => DB.actualizar(r.id, { ...r.datos, valoracion: S.draft.val ?? r.datos.valoracion ?? 0, observacion: S.draft.obs ?? r.datos.observacion ?? '' }), 'Valoración guardada');
  };
  A.resultados = async d => {
    const r = await buscarRegistro(d.id);
    abrir(async () => `<form data-f="resultados" data-id="${r.id}"><h2>Resultados · ${esc(r.datos.nombre)}</h2><textarea id="res-txt" name="resultados" rows="4">${esc(r.datos.resultados || '')}</textarea>
      <div class="fila fin"><button type="button" class="btn sec" data-act="cerrar">Cancelar</button><button class="btn">Guardar</button></div></form>`);
  };
  // Presente → Tarde → Falta → Presente
  A.toggleAus = d => {
    const a = S.draft.aus; const t = S.draft.tar || (S.draft.tar = {}); const i = a.indexOf(d.id);
    if (i >= 0) a.splice(i, 1); else if (t[d.id] != null) { delete t[d.id]; a.push(d.id); } else t[d.id] = 5;
    render();
  };
  A.guardarAsis = async d => {
    const gs = await gimnastas(); const aus = S.draft.aus;
    const tarde = {}; Object.entries(S.draft.tar || {}).forEach(([id, m]) => { if (!aus.includes(id)) tarde[id] = Math.max(0, +m || 0); });
    const datos = { fecha: S.p.fecha || hoy(), ausentes: aus.slice(), presentes: gs.map(g => g.id).filter(id => !aus.includes(id)), tarde };
    await guardando(() => d.id ? DB.actualizar(d.id, datos) : agregarSeguro('asistencia', datos, null), 'Lista guardada');
  };
  A.elNuevo = (d) => {
    S._elDestino = d; abrir(async () => `<form data-f="elNuevo"><h2>Otro elemento</h2>
      <label>Nombre<input id="en-n" name="n" required></label>
      <label>Rotación<select id="en-q" name="q">${[[0, 'Sin mortal'], [1, '¼ de mortal'], [3, '¾ de mortal'], [4, 'Mortal simple'], [5, '1¼ mortal'], [8, 'Doble mortal'], [12, 'Triple mortal'], [16, 'Cuádruple mortal']].map(([v, t]) => `<option value="${v}"${v === 4 ? ' selected' : ''}>${t}</option>`).join('')}</select></label>
      <label>Medios giros en cada mortal<input id="en-t" name="t" value="0" inputmode="numeric" pattern="[0-9]+"></label><p class="ayuda">Una cifra por mortal, como en la notación FIG: 20 = giro completo en el primer mortal y nada en el segundo.</p>
      <div class="fila"><label>Posición<select id="en-p" name="p"><option value="o">Agrupado</option><option value="<">Carpado</option><option value="/">Extendido</option></select></label>
      <label>Dirección<select id="en-d" name="d"><option value="b">Atrás</option><option value="f">Adelante</option></select></label></div>
      <label>Valor de dificultad manual (opcional)<input id="en-m" name="manual" type="number" step="0.1" min="0" inputmode="decimal"></label>
      <div class="fila fin"><button type="button" class="btn sec" data-act="cerrar">Cancelar</button><button class="btn">Usar este elemento</button></div></form>`);
  };

  // ================= FORMULARIOS =================
  const F = {};
  F.login = async (o) => {
    try { if (S.p.crear) await DB.registrarse(o.email, o.password); else await DB.entrar(o.email, o.password); await arrancar(); }
    catch (e) { S.p = { ...S.p, err: errorMsg(e) }; render(); }
  };
  F.onboarding = async (o, form) => {
    const d = S.draft.on; const fFoto = form.querySelector('#on-foto')?.files?.[0];
    if (!d.nombre?.trim()) return;
    if (d.rol === 'gimnasta' && !d.categoria) { S.p = { err: 'Elige tu categoría.' }; return render(); }
    if (d.rol === 'gimnasta' && !d.sexo) { S.p = { err: 'Elige si eres chica o chico.' }; return render(); }
    try {
      const datos = { nombre: d.nombre.trim(), categoria: d.rol === 'gimnasta' ? d.categoria : null, disciplinas: d.rol === 'gimnasta' ? d.disciplinas : [] };
      const extra = fFoto ? { foto: await fotoPerfil(fFoto) } : {};
      if (d.rol === 'gimnasta' && d.sexo) extra.sexo = d.sexo;
      S.perfil = S.perfil ? await DB.actualizarPerfil({ ...datos, datos: { ...(S.perfil.datos || {}), ...extra } }) : await DB.crearPerfil({ ...datos, datos: extra }, d.club);
      if (d.rol === 'entrenador') {
        const ok = await DB.hacermeEntrenador(d.codigo || '');
        if (!ok) { S.p = { err: 'El código no es correcto.' }; return render(); }
        S.perfil = await DB.miPerfil();
      }
      limpiar(); S.hist = []; ir('inicio', {}, false);
    } catch (e) { S.p = { err: errorMsg(e) }; render(); }
  };
  // Comprime los vídeos elegidos (también sin conexión) y devuelve [{campo, i, blob}]
  async function prepararVideos(lista, campo, nombre, cls) {
    const conVideo = lista.map((x, i) => [x._file, i]).filter(([f]) => f); const out = [];
    for (let k = 0; k < conVideo.length; k++) {
      const [file, i] = conVideo[k];
      abrir(async () => `<h2>Preparando vídeos</h2><p id="prog-t">Vídeo ${k + 1} de ${conVideo.length}: comprimiendo.</p><div class="barra grande"><i id="prog" style="width:0%"></i></div><p class="no-cierres">No cierres la app ni bloquees el móvil hasta que termine.</p>`, cls);
      await new Promise(r => setTimeout(r, 50));
      const blob = await comprimirVideo(file, p => { const b = document.getElementById('prog'); if (b) b.style.width = Math.round(p * 100) + '%'; });
      if (blob.size > 48 * 1024 * 1024) throw new Error(`El vídeo ${nombre} ${i + 1} es demasiado grande (máximo 48 MB). Recórtalo y vuelve a intentarlo.`);
      out.push({ campo, i, blob });
    }
    if (out.length) abrir(async () => `<h2>Subiendo vídeos</h2><p>${out.length === 1 ? 'Subiendo el vídeo' : 'Subiendo ' + out.length + ' vídeos'}…</p><div class="barra grande"><i class="indet"></i></div><p class="no-cierres">No cierres la app ni bloquees el móvil hasta que termine.</p>`, cls);
    return out;
  }
  F.entrenoTra = async () => {
    const d = S.draft.et; const yo = S.perfil.id;
    if (!d.pasadas.length) return toast('Añade al menos una pasada antes de guardar');
    if (!wellOk(d.wellness)) return toast('Rellena el Wellness: cansancio y estrés');
    const pasadas = d.pasadas.map(x => { const y = { ...x }; delete y._file; return y; });
    const soltar = await pantallaEncendida();
    try {
      const vids = await prepararVideos(d.pasadas, 'pasadas', 'de la pasada', '');
      const rec = S._rut || {};
      pasadas.forEach(x => { if (x.tipo === 'completa') x.modificado = esModificada(x, x.rutina === 'obligatorio' ? rec.obligatorio : rec.elementos); });
      S._encolado = false;
      await agregarSeguro('entreno_tra', { fecha: d.fecha || hoy(), notas: d.notas || '', pasadas, wellness: d.wellness, muelles: Math.max(0, +d.muelles || 0) }, yo, vids);
      S.modal = null; S.draft.et = null; limpiar(); toast(S._encolado ? 'Sin conexión: entreno guardado en el móvil. Se enviará solo.' : 'Entreno guardado'); S._encolado = false;
    } catch (e) { S.modal = null; toast(errorMsg(e)); }
    finally { soltar(); }
  };
  // ¿Un pase de DMT es distinto de los pases actuales del gimnasta?
  const clavePase = x => EL.clave(x.entrada) + '|' + EL.clave(x.salida);
  F.entrenoDmt = async () => {
    const d = S.draft.ed;
    if (!wellOk(d.wellness)) return toast('Rellena el Wellness: cansancio y estrés');
    const act = ['p1', 'p2'].map(n => (S._pasesAct || {})[n]).filter(x => x && x.entrada && x.salida).map(clavePase);
    const pases = d.pases.map(x => { const y = { ...x }; delete y._file; if (y.entrada && y.salida) y.modificado = !act.includes(clavePase(y)); return y; });
    const soltar = await pantallaEncendida();
    try {
      const vids = await prepararVideos(d.pases, 'pases', 'del pase', 'dmt');
      S._encolado = false;
      await agregarSeguro('entreno_dmt', { ...d, muelles: Math.max(0, +d.muelles || 0), pases, fecha: d.fecha || hoy(), entradas: d.entradas.filter(x => x.elemento), salidas: d.salidas.filter(x => x.elemento) }, S.perfil.id, vids);
      S.modal = null; S.draft.ed = null; limpiar(); toast(S._encolado ? 'Sin conexión: entreno guardado en el móvil. Se enviará solo.' : 'Entreno guardado'); S._encolado = false;
    } catch (e) { S.modal = null; toast(errorMsg(e)); }
    finally { soltar(); }
  };
  F.objetivo = async () => {
    const d = S.draft.ob || {}; if (!d.texto?.trim()) return;
    await guardando(async () => { await agregarSeguro('objetivo', { periodo: d.periodo || 'dia', texto: d.texto.trim(), hecho: false }, S.perfil.id); S.draft.ob = { periodo: d.periodo }; }, 'Objetivo añadido');
  };
  F.objetivoCoach = async (o, form) => guardando(async () => { const r = await agregarSeguro('objetivo', { periodo: o.periodo, texto: o.texto.trim(), hechos: {} }, form.dataset.g || o.gimnasta || null); form.reset(); if (r) DB.avisar(r.id); }, 'Objetivo añadido');
  F.competicion = (o, form) => {
    if (o.fechaFin && o.fechaFin < o.fecha) return toast('La fecha "Hasta" no puede ser anterior a "Desde"');
    const datos = { nombre: o.nombre, fecha: o.fecha, fechaFin: o.fechaFin && o.fechaFin > o.fecha ? o.fechaFin : null, hora: o.hora, lugar: o.lugar, notas: o.notas };
    if (form.dataset.id) return (async () => { const r = await buscarRegistro(form.dataset.id); S.modal = null; S.p = { ...S.p, mes: o.fecha.slice(0, 7) }; await guardando(() => DB.actualizar(r.id, { ...r.datos, ...datos }), 'Competición actualizada'); })();
    return guardando(async () => { const r = await agregarSeguro('competicion', datos, null); form.reset(); S.modal = null; S.p = { ...S.p, mes: o.fecha.slice(0, 7) }; if (r) DB.avisar(r.id); }, 'Competición añadida');
  };
  F.resultados = async (o, form) => { const r = await buscarRegistro(form.dataset.id); S.modal = null; await guardando(() => DB.actualizar(r.id, { ...r.datos, resultados: o.resultados }), 'Resultados guardados'); };
  F.resultado = async () => {
    const d = S.draft.res; if (!d.competicion?.trim()) return toast('Escribe la competición');
    const datos = { competicion: d.competicion.trim(), fecha: d.fecha || hoy(), aparato: d.aparato, pases: d.pases.filter(x => x.nombre || x.nota !== '').map(x => ({ nombre: (x.nombre || '').trim() || 'Pase', nota: x.nota === '' ? null : +x.nota })),
      total: d.total === '' || d.total == null ? null : +d.total, posicion: d.posicion === '' || d.posicion == null ? null : +d.posicion };
    await guardando(async () => { if (d.id) await DB.actualizar(d.id, datos); else await agregarSeguro('resultado', datos, S.perfil.id); S.draft.res = null; }, d.id ? 'Resultado actualizado' : 'Resultado guardado');
  };

  F.ausencia = (o) => { if (o.fechaFin && o.fechaFin < o.fecha) return toast('"Hasta" no puede ser antes del día');
    S.modal = null; return guardando(async () => { const r = await agregarSeguro('ausencia', { fecha: o.fecha, fechaFin: o.fechaFin && o.fechaFin > o.fecha ? o.fechaFin : null, motivo: o.motivo, texto: o.texto || '' }, S.perfil.id); if (r) DB.avisar(r.id); }, 'Aviso enviado a tu entrenador/a'); };
  F.aviso = async (o, form) => {
    const datos = { tipo: o.tipo, titulo: o.titulo, texto: o.texto, fecha: o.fecha || hoy() };
    if (form.dataset.id) { const r = await buscarRegistro(form.dataset.id); S.modal = null; return guardando(() => DB.actualizar(r.id, { ...r.datos, ...datos }), 'Aviso actualizado'); }
    return guardando(async () => { const r = await agregarSeguro('aviso', datos, null); form.reset(); if (r) DB.avisar(r.id); }, 'Aviso publicado');
  };
  A.editarAviso = async d => { const r = await buscarRegistro(d.id); if (r) abrir(async () => formAviso(r)); };
  A.editarComp = async d => { const r = await buscarRegistro(d.id); if (r) abrir(async () => `<h2>Editar competición</h2>${formCompeticion(r)}`); };
  A.diaCal = async d => {
    const comps = (await L({ tipo: 'competicion' })).filter(c => c.datos.fecha <= d.f && finDe(c) >= d.f);
    abrir(async () => `<div class="tit"><h2>${esc(fmtF(d.f))}</h2><button class="icobtn" data-act="cerrar" aria-label="Cerrar">${ico('x')}</button></div>
      ${comps.map(c => `<div class="aviso"><b>${esc(c.datos.nombre)}</b><small>${esc(rango(c))}${c.datos.lugar ? ' · ' + esc(c.datos.lugar) : ''}</small><div class="fila"><button class="mini" data-act="editarComp" data-id="${c.id}">Editar</button><button class="mini" data-act="borrar" data-id="${c.id}">Borrar</button></div></div>`).join('')}
      <h3>Nueva competición desde este día</h3>${formCompeticion({ datos: { fecha: d.f } }, true)}`);
  };
  F.pendiente = async () => {
    const d = S.draft.pe; if (!d.elemento) return toast('Elige un elemento');
    await guardando(async () => { await DB.agregar('pendiente', { elemento: d.elemento, nota: d.nota || '', conseguido: false }, S.perfil.id); S.draft.pe = null; }, 'Añadido');
  };
  F.lesionEd = async (o, form) => { const r = await buscarRegistro(form.dataset.id); if (!r) return; S.modal = null;
    const x = r.datos, ni = +o.intensidad, cambia = ni !== +x.intensidad;
    const historial = cambia ? [...(x.historial || []), { fecha: x.actualizada || x.fecha, intensidad: +x.intensidad }] : (x.historial || []);
    await guardando(() => DB.actualizar(r.id, { ...x, tipo: o.tipo, zona: o.zona, intensidad: ni, descripcion: o.descripcion, historial, actualizada: cambia ? hoy() : (x.actualizada || undefined) }), 'Lesión actualizada'); };
  F.lesion = (o) => guardando(async () => { await agregarSeguro('lesion', { fecha: o.fecha, tipo: o.tipo, zona: o.zona, intensidad: +o.intensidad, descripcion: o.descripcion, activa: true }, S.perfil.id); S.draft.le = null; }, 'Guardado. Cuéntaselo a tu entrenador/a.');
  F.ejercicio = async (o, form) => {
    const file = form.querySelector('#ej-img').files[0];
    await guardando(async () => { const imagen = file ? await comprimirImagen(file) : null; await DB.agregar('ejercicio', { area: o.area, nombre: o.nombre, dosis: o.dosis, descripcion: o.descripcion, imagen }, null); form.reset(); }, 'Ejercicio añadido');
  };
  F.observacion = (o, form) => guardando(async () => { await agregarSeguro('observacion', { texto: o.texto }, form.dataset.g); form.reset(); }, 'Observación guardada');
  F.perfil = (o, form) => guardando(async () => {
    const disc = [...form.querySelectorAll('input[name=disc]:checked')].map(i => i.value);
    const patch = { nombre: o.nombre.trim() };
    const f = form.querySelector('#pf-foto')?.files?.[0]; if (f) patch.datos = { ...(S.perfil.datos || {}), foto: await fotoPerfil(f) };
    if (S.perfil.rol === 'gimnasta') { patch.categoria = o.categoria; patch.disciplinas = disc.length ? disc : S.perfil.disciplinas; if (o.sexo) patch.datos = { ...(patch.datos || S.perfil.datos || {}), sexo: o.sexo }; }
    S.perfil = await DB.actualizarPerfil(patch);
  }, 'Perfil guardado');
  F.serGimnasta = async (o, form) => {
    const disc = [...form.querySelectorAll('input[name=disc]:checked')].map(i => i.value);
    if (!disc.length) return toast('Elige al menos una disciplina');
    try {
      const ok = await DB.hacermeGimnasta(o.codigo); if (!ok) return toast('El código del club no es correcto');
      await DB.actualizarPerfil({ categoria: o.categoria, disciplinas: disc, ...(o.sexo ? { datos: { ...(S.perfil.datos || {}), sexo: o.sexo } } : {}) });
      S.perfil = await DB.miPerfil(); limpiar(); S.hist = []; ir('inicio', {}, false); toast('Modo gimnasta activado');
    } catch (e) { toast(e.message?.includes('hacerme_gimnasta') || e.code === 'PGRST202' ? 'Falta actualizar la base de datos (paso SQL de la v13)' : 'No se ha podido cambiar: ' + (e.message || e)); }
  };
  F.codigo = async (o) => {
    try { const ok = await DB.hacermeEntrenador(o.codigo); if (!ok) return toast('El código no es correcto'); S.perfil = await DB.miPerfil(); limpiar(); S.hist = []; ir('inicio', {}, false); toast('Modo entrenador activado'); }
    catch (e) { toast(errorMsg(e)); }
  };
  F.elNuevo = (o) => {
    const e = { n: o.n.trim(), q: +o.q, t: (o.t || '0').replace(/\D/g, '') || '0', p: o.p, d: +o.q === 0 ? '' : o.d };
    if (o.manual !== '') e.manual = +o.manual;
    const dest = S._elDestino; set(S.draft, dest.bind, e); S.modal = null; render();
  };

  // ================= EVENTOS =================
  document.addEventListener('click', e => {
    const el = e.target.closest('[data-act]'); if (!el || el.tagName === 'INPUT') return;
    const fn = A[el.dataset.act]; if (!fn) return;
    if (el.tagName === 'BUTTON' && el.type !== 'submit') e.preventDefault();
    fn(el.dataset, el, e);
  });
  const alElegirVideo = el => { const f = el.files?.[0]; if (f && get(S.draft, el.dataset.vid) !== f) { set(S.draft, el.dataset.vid, f); render(); } };
  // Escucha directa en cada selector de vídeo (algunos móviles avisan al propio elemento y no al documento)
  const alElegirVideos = el => { const fs = [...(el.files || [])].filter(f => (f.type || '').startsWith('video') || /\.(mov|mp4|m4v|webm)$/i.test(f.name)); if (!fs.length) return; S.draft.ve = [...(S.draft.ve || []), ...fs.map(f => ({ file: f, url: URL.createObjectURL(f) }))]; el.value = ''; render(); };
  new MutationObserver(() => document.querySelectorAll('input[type=file][data-vids]:not([data-oye])').forEach(i => { i.dataset.oye = '1'; i.addEventListener('change', ev => { ev.stopPropagation(); alElegirVideos(i); }); })).observe(document.body, { childList: true, subtree: true });
  new MutationObserver(() => document.querySelectorAll('input[type=file][data-vid]:not([data-oye])').forEach(i => { i.dataset.oye = '1'; i.addEventListener('change', ev => { ev.stopPropagation(); alElegirVideo(i); }); i.addEventListener('input', ev => { if (i.files?.length) alElegirVideo(i); }); })).observe(document.body, { childList: true, subtree: true });
  document.addEventListener('change', e => {
    const el = e.target;
    if (el.matches('input[type=checkbox][data-act]')) { A[el.dataset.act](el.dataset, el, e); return; }
    if (el.dataset.vid) { alElegirVideo(el); return; }
    if (el.dataset.actChange === 'fechaAsis') { S.p = { ...S.p, fecha: el.value }; S.draft = {}; render(); return; }
    if (el.dataset.el) {
      if (el.value === '__nuevo') { A.elNuevo({ bind: el.dataset.el }); return; }
      set(S.draft, el.dataset.el, /^(dmt|tra):/.test(el.value) ? EL[el.value.split(':')[0]](el.value.slice(el.value.indexOf(':') + 1), get(S.draft, el.dataset.el)?.p) : EL.deValor(el.value)); render(); return;
    }
    if (el.dataset.elp) {
      const e = get(S.draft, el.dataset.elp); if (e) set(S.draft, el.dataset.elp, { ...e, p: el.value }); render(); return;
    }
    if (el.dataset.b) { bind(el); if ('r' in el.dataset || 'rBlur' in el.dataset) render(); }
  });
  // Buscador: oculta las tarjetas cuyo nombre no coincide (sin redibujar, así no se pierde el teclado)
  document.addEventListener('input', e => { const el = e.target; if (!el.dataset.filtro) return; const q = sinTilde(el.value.trim());
    document.querySelectorAll(el.dataset.filtro).forEach(c => { c.hidden = !!q && !(c.dataset.nombre || '').includes(q); }); });
  document.addEventListener('input', e => { const el = e.target; if (el.dataset.b && el.type !== 'checkbox' && el.tagName !== 'SELECT') bind(el); });
  function bind(el) {
    let v = el.type === 'checkbox' ? el.checked : el.value;
    if ('num' in el.dataset) v = +v;
    set(S.draft, el.dataset.b, v);
    if (el.dataset.out) { const o = document.getElementById(el.dataset.out); if (o) o.textContent = v; }
    if (el.type === 'range') el.classList.replace('sin-tocar', 'tocado');
  }
  document.addEventListener('submit', e => {
    const f = e.target.closest('form[data-f]'); if (!f) return; e.preventDefault();
    const o = Object.fromEntries(new FormData(f).entries());
    const btn = f.querySelector('button:not([type=button])'); if (btn) btn.disabled = true;
    Promise.resolve(F[f.dataset.f](o, f)).finally(() => { if (btn && btn.isConnected) btn.disabled = false; });
  });
  document.addEventListener('toggle', e => { const d = e.target; if (d.matches && d.matches('details[data-id]')) S.abiertos[d.dataset.id] = d.open; }, true);
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && S.modal) cerrar(); });

  // ================= ARRANQUE =================
  async function arrancar() {
    limpiar(); S.hist = [];
    try {
      const ses = await DB.sesion();
      if (!ses) return ir(DB.modo === 'demo' ? 'bienvenida' : 'login', {}, false);
      S.perfil = await DB.miPerfil();
      if (!S.perfil || (S.perfil.rol === 'gimnasta' && !S.perfil.categoria)) return ir('onboarding', {}, false);
      ir('inicio', {}, false);
      if (!window.DB_LS.get('guia-' + (coach() ? 'entrenador' : 'gimnasta'))) A.verGuia();
      setTimeout(() => enviarCola(true), 1500);
    } catch (e) { app.innerHTML = `<div class="portada">${errorHTML(e)}</div>`; }
  }
  function cargarScript(src) { return new Promise((res, rej) => { const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = rej; document.head.appendChild(s); }); }
  (async () => {
    if (window.CONFIGURADA) { try { await cargarScript('js/vendor/supabase.js'); } catch (e) { console.error(e); } }
    DB = window.crearDB();
    if (DB.sb) DB.sb.auth.onAuthStateChange((ev) => { if (ev === 'SIGNED_OUT' && S.vista !== 'login') { S.perfil = null; ir('login', {}, false); } });
    arrancar();
  })();
})();
