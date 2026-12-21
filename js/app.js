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
  const TITULOS = { resultados: 'Mis resultados', inicio: 'Inicio', rutina: 'Mi rutina', entreno: 'Entrenos', objetivos: 'Objetivos', mas: 'Más', competiciones: 'Competiciones', pendientes: 'Por aprender', lesiones: 'Lesiones y dolor', prep: 'Preparación física', perfil: 'Mi perfil', equipo: 'Equipo', gimnasta: 'Gimnasta', asistencia: 'Asistencia', calendario: 'Calendario y avisos', objetivosEquipo: 'Objetivos del equipo' };
  function nav() {
    const tabs = coach()
      ? [['inicio', 'Inicio'], ['equipo', 'Equipo'], ['asistencia', 'Asistencia'], ['calendario', 'Calendario'], ['mas', 'Más']]
      : [['inicio', 'Inicio'], ['rutina', tiene('tra') ? 'Rutina' : 'Pases'], ['entreno', 'Entreno'], ['objetivos', 'Objetivos'], ['mas', 'Más']];
    const ic = { inicio: 'inicio', equipo: 'equipo', asistencia: 'asistencia', calendario: 'calendario', mas: 'mas', rutina: 'rutina', entreno: 'entreno', objetivos: 'objetivos' };
    const activa = { gimnasta: 'equipo', competiciones: coach() ? 'calendario' : 'mas', resultados: 'mas', pendientes: 'mas', lesiones: 'mas', prep: 'mas', perfil: 'mas', objetivosEquipo: 'mas' }[S.vista] || S.vista;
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
  const avisoHTML = a => `<div class="aviso t-${esc(a.datos.tipo)}"><small>${esc(TIPO_AVISO[a.datos.tipo] || 'Aviso')} · ${esc(fmtF(a.datos.fecha))}</small><b>${esc(a.datos.titulo)}</b>${a.datos.texto ? `<p>${esc(a.datos.texto)}</p>` : ''}${coach() ? `<div class="fila"><button class="mini" data-act="editarAviso" data-id="${a.id}">Editar</button><button class="mini" data-act="borrar" data-id="${a.id}">Borrar</button></div>` : ''}</div>`;
  const ausHTML = (a, conNombre, nom = '') => `<div class="aviso ausencia"><small>${conNombre ? esc(nom) + ' · ' : ''}${a.datos.fecha === hoy() ? 'Hoy' : esc(fmtF(a.datos.fecha))}${a.datos.fechaFin && a.datos.fechaFin > a.datos.fecha ? ' – ' + esc(fmtF(a.datos.fechaFin)) : ''}</small><b>${esc(MOTIVOS[a.datos.motivo] || 'No viene')}</b>${a.datos.texto ? `<p>${esc(a.datos.texto)}</p>` : ''}${a.autor === S.perfil?.id ? `<button class="mini" data-act="borrar" data-id="${a.id}">Borrar</button>` : ''}</div>`;
  const ausenteEl = (a, f) => a.datos.fecha <= f && (a.datos.fechaFin || a.datos.fecha) >= f;
  const iniciales = n => String(n || '?').trim().split(/\s+/).slice(0, 2).map(w => w[0]).join('').toUpperCase();
  const avatar = (p, cls = '') => p?.datos?.foto ? `<img class="avatar ${cls}" src="${esc(p.datos.foto)}" alt="">` : `<span class="avatar ${cls}" aria-hidden="true">${esc(iniciales(p?.nombre))}</span>`;
  const tags = ds => (ds || []).map(d => `<span class="tag ${d}">${d === 'dmt' ? 'DMT' : 'TRA'}</span>`).join(' ');
  const ESQ = { atras: 'Esqueleto atrás', adelante: 'Esqueleto adelante' };
  // Selector de vídeo: el archivo se guarda en el borrador, así no se pierde al redibujar la pantalla
  const elegirVideo = (k, f) => f ? `<p class="video-listo">✓ Vídeo listo: ${esc(f.name || 'vídeo')} <button type="button" class="mini" data-act="quitarVid" data-k="${k}">Quitar</button></p>`
    : `<label class="subir-video">Elegir vídeo de la galería<input type="file" accept="video/*" data-vid="${k}"></label>
      <p class="ayuda">Opcional, para que tu entrenador/a lo puntúe. Se comprime al guardar y se borra cuando lo puntúa.</p>`;
  const vacio = t => `<p class="vacio">${esc(t)}</p>`;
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
    if (!lista.length) return vacio('Aún no hay entrenos apuntados.');
    const ps = await P();
    return `<ul class="lista">${lista.map(r => {
      const d = r.datos, nom = conNombre ? (ps.find(p => p.id === r.gimnasta) || {}).nombre : '';
      const notas = itemsDe(r).filter(x => x.puntuacion).map(x => x.puntuacion.total);
      const badge = porPuntuar(r) ? '<span class="pill alerta">Vídeo por puntuar</span>' : notas.length ? `<span class="pill ok">${f2(Math.max(...notas))}</span>` : '';
      return `<li class="${r.tipo === 'entreno_dmt' ? 'dmt' : 'tra'}"><button class="fila-btn" data-act="verEntreno" data-id="${r.id}"><span><b>${conNombre ? esc(nom) + ' · ' : ''}${esc(fmtF(d.fecha))}</b><small>${esc(resumenEntreno(r).replace(/^(Trampolín|DMT) · /, ''))}</small></span><span class="der">${tags([r.tipo === 'entreno_dmt' ? 'dmt' : 'tra'])}${estrellas(d.valoracion)}${badge}</span></button></li>`;
    }).join('')}</ul>`;
  }

  // ================= VISTAS =================
  const V = {};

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
    const banner = ios ? `<div class="tarjeta instalar"><b>Instala la app</b><p>En Safari pulsa el botón Compartir y luego <b>Añadir a pantalla de inicio</b>.</p><button class="mini" data-act="instalarVisto">Entendido</button></div>` : '';
    if (coach()) {
      const [ents, les, gs, aus] = await Promise.all([L({ tipo: ['entreno_tra', 'entreno_dmt'] }), L({ tipo: 'lesion' }), gimnastas(), L({ tipo: 'ausencia' })]);
      const ausP = aus.filter(a => (a.datos.fechaFin || a.datos.fecha) >= hoy()).sort((a, b) => a.datos.fecha.localeCompare(b.datos.fecha));
      const nomG = id => gs.find(g => g.id === id)?.nombre || '—';
      const hace3 = new Date(Date.now() - 3 * 864e5).toISOString().slice(0, 10);
      const wAlert = ents.filter(r => r.datos.wellness && (r.datos.fecha || '') >= hace3 && WELL.some(([c]) => wellMal(c, +r.datos.wellness[c]) && ['cansancio', 'estres', 'dolor'].includes(c)));
      const pend = ents.filter(porPuntuar);
      const activas = les.filter(l => l.datos.activa);
      return `${banner}${cuentaAtras(comps, avisos)}
        <section><div class="tit"><h3>Vídeos por puntuar</h3><span class="pill">${pend.length}</span></div>${pend.length ? await listaEntrenos(pend, true) : vacio('No hay vídeos pendientes.')}</section>
        <section><div class="tit"><h3>Ausencias avisadas</h3><span class="pill">${ausP.length}</span></div>${ausP.length ? ausP.map(a => ausHTML(a, true, nomG(a.gimnasta))).join('') : vacio('Nadie ha avisado de que falta.')}</section>
        ${wAlert.length ? `<section><div class="tit"><h3>Wellness para vigilar</h3><span class="pill alerta">${wAlert.length}</span></div><ul class="lista">${wAlert.map(r => `<li><button class="fila-btn" data-act="verEntreno" data-id="${r.id}"><span><b>${esc(nomG(r.gimnasta))} · ${esc(fmtF(r.datos.fecha))}</b><small>${wellResumen(r.datos.wellness)}</small></span></button></li>`).join('')}</ul></section>` : ''}
        <section><div class="tit"><h3>Lesiones activas</h3><span class="pill">${activas.length}</span></div>${activas.length ? `<ul class="lista">${activas.map(l => `<li><button class="fila-btn" data-act="verGimnasta" data-id="${l.gimnasta}" data-tab="lesiones"><span><b>${esc(gs.find(g => g.id === l.gimnasta)?.nombre || '—')}</b><small>${esc(l.datos.tipo)} · ${esc(l.datos.zona)} · ${l.datos.intensidad}/10</small></span></button></li>`).join('')}</ul>` : vacio('Nadie tiene lesiones activas.')}</section>
        <section><div class="tit"><h3>Avisos</h3><button class="mini" data-act="tab" data-v="calendario">Nuevo aviso</button></div>${avisosR.map(avisoHTML).join('') || vacio('Sin avisos.')}</section>
        <p class="pie">${gs.length} gimnastas en el equipo.</p>`;
    }
    const yo = S.perfil.id;
    const [obj, ents, les, aus] = await Promise.all([L({ tipo: 'objetivo' }), L({ tipo: ['entreno_tra', 'entreno_dmt'], gimnasta: yo }), L({ tipo: 'lesion', gimnasta: yo }), L({ tipo: 'ausencia', gimnasta: yo })]);
    const misAus = aus.filter(a => a.datos.fecha >= hoy()).sort((a, b) => a.datos.fecha.localeCompare(b.datos.fecha));
    const hoyObj = obj.filter(o => (o.gimnasta === yo || o.gimnasta == null) && (o.datos.periodo === 'dia' || (o.autor !== yo && o.datos.periodo === 'semana')));
    const activa = les.find(l => l.datos.activa);
    return `${banner}${cuentaAtras(comps, avisos)}
      <div class="fila"><button class="btn grande" data-act="tab" data-v="entreno">Apuntar entreno</button></div>
      <button class="btn sec" data-act="nuevaAusencia">No puedo ir a entrenar</button>
      ${misAus.length ? `<section><h3>Mis avisos de ausencia</h3>${misAus.map(a => ausHTML(a, false)).join('')}</section>` : ''}
      ${!S.perfil.datos?.foto ? `<div class="tarjeta instalar"><b>Pon tu foto de perfil</b><p>Así tu entrenador/a te reconoce más fácilmente.</p><button class="mini" data-act="ir" data-v="perfil">Añadir foto</button></div>` : ''}
      ${activa ? `<div class="tarjeta aviso-err"><b>Tienes una lesión activa</b><p>${esc(activa.datos.zona)} · ${activa.datos.intensidad}/10. Avísala a tu entrenador/a.</p><button class="mini" data-act="ir" data-v="lesiones">Ver</button></div>` : ''}
      <section><div class="tit"><h3>Para hoy y esta semana</h3><button class="mini" data-act="tab" data-v="objetivos">Todos</button></div>${hoyObj.length ? `<ul class="checks">${hoyObj.map(objetivoItem).join('')}</ul>` : vacio('Sin objetivos para hoy.')}</section>
      <section><div class="tit"><h3>Avisos</h3></div>${avisosR.map(avisoHTML).join('') || vacio('Sin avisos.')}</section>
      <section><div class="tit"><h3>Últimos entrenos</h3></div>${await listaEntrenos(ents.slice(0, 3))}</section>`;
  };

  // ---------- rutina / pases ----------
  V.rutina = async () => {
    const yo = S.perfil.id; let html = '';
    if (tiene('tra')) {
      const rec = (await L({ tipo: 'rutina', gimnasta: yo }))[0];
      const bloque = (k, campo, titulo) => {
        const els = S.draft[k] || (S.draft[k] = (rec?.datos[campo] || []).slice());
        while (els.length < 10) els.push(null);
        const dd = EL.ddRutina(els);
        return `<section class="tarjeta tra"><div class="tit"><h2>${titulo} <span class="tag tra">TRA</span></h2><span class="dd">D ${f1(dd.total)}</span></div>
          <ol class="rut">${els.map((e, i) => `<li><span class="n">${i + 1}</span>${selEl(k + '.' + i, e, 'tra')}<span class="v${dd.repetidos[i] ? ' rep' : ''}">${e ? f1(dd.det[i]) : ''}</span></li>`).join('')}</ol>
          ${dd.repetidos.some(Boolean) ? '<p class="ayuda">Los elementos repetidos no suman dificultad.</p>' : ''}
          ${dd.bonus ? `<p class="ayuda">Incluye +${f1(dd.bonus)} por ${dd.triples} triples (0,3 por cada triple a partir del sexto).</p>` : ''}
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
    const seg = tiene('tra') && tiene('dmt') ? `<div class="seg ancho">${['tra', 'dmt'].map(d => `<button data-act="setP" data-k="disc" data-v="${d}" class="${disc === d ? 'on' : ''} b-${d}">${DISC[d]}</button>`).join('')}</div>` : '';
    const form = disc === 'tra' ? await formTra(yo) : await formDmt(yo);
    const ents = await L({ tipo: ['entreno_tra', 'entreno_dmt'], gimnasta: yo });
    return `${seg}<div class="${disc}">${form}</div><section><div class="tit"><h3>Historial</h3></div>${await listaEntrenos(ents)}</section>`;
  };

  async function formTra(yo) {
    const rec = (await L({ tipo: 'rutina', gimnasta: yo }))[0]?.datos || {};
    const rutDe = k => (k === 'obligatorio' ? rec.obligatorio : rec.elementos) || [];
    const d = S.draft.et || (S.draft.et = { fecha: hoy(), notas: '', pasadas: [], nueva: null });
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
          <label>¿Cuántos has hecho?<input id="et-veces" type="number" inputmode="numeric" min="1" data-b="et.nueva.veces" value="${esc(n.veces ?? 1)}"></label>
          <label class="check"><input type="checkbox" data-b="et.nueva.caida" ${n.caida ? 'checked' : ''}> Me he caído</label>`;
      } else {
        const sal = n.saltos || (n.saltos = [null]); const dd = EL.ddRutina(sal);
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
      const dd = EL.ddRutina(n.elementos, hasta);
      cuerpo = `${!rutDe(n.rutina).length ? `<p class="ayuda">Aún no has apuntado tu ejercicio ${RUT[n.rutina].toLowerCase()} en la pestaña Rutina.</p>` : ''}
        <label>Tiempo de vuelo (s)<input id="et-tof" type="number" inputmode="decimal" step="0.01" min="0" data-b="et.nueva.tof" value="${esc(n.tof)}"></label>
        <p class="ayuda">Si has cambiado algún elemento, elígelo en su número y la dificultad se recalcula.</p>
        <ol class="rut">${n.elementos.map((e, i) => `<li class="${hasta != null && i >= hasta ? 'tachado' : ''}"><span class="n">${i + 1}</span>${selEl('et.nueva.elementos.' + i, e, 'tra')}<span class="v">${e ? f1(dd.det[i]) : ''}</span></li>`).join('')}</ol>
        <div class="tit"><span>Dificultad</span><span class="dd">D ${f1(dd.total)}</span></div>
        <label class="check"><input type="checkbox" data-b="et.nueva.caida" data-r ${n.caida ? 'checked' : ''}> Me he caído / he parado la rutina</label>
        ${n.caida ? `<label>¿En qué elemento?<select data-b="et.nueva.elementoCaida" data-r>${[...Array(10)].map((_, i) => `<option value="${i + 1}"${+n.elementoCaida === i + 1 ? ' selected' : ''}>Elemento ${i + 1}</option>`).join('')}</select></label>` : ''}
        <h4>Vídeo</h4>${elegirVideo('et.nueva._file', n._file)}`;
    }
    const lista = d.pasadas.length ? `<ul class="lista pasadas">${d.pasadas.map((x, i) => `<li><span><b>${i + 1}. ${esc(resumenPasada(x))}</b>${x.tipo === 'completa' ? `<small>D ${f1(EL.ddRutina(x.elementos, x.caida ? +x.elementoCaida - 1 : null).total)}${x._file ? ' · con vídeo' : ''}</small>` : x.tipo === 'otro' && x.modo !== 'esqueleto' ? `<small>${esc((x.saltos || []).filter(Boolean).map(e => e.cat ? EL.txt(e) : (EL.fig(e) || e.n)).join(' · '))}</small>` : ''}</span><button type="button" class="icobtn" data-act="quitarFila" data-k="et.pasadas" data-i="${i}" aria-label="Quitar pasada">${ico('x')}</button></li>`).join('')}</ul>`
      : '<p class="ayuda">Aún no hay pasadas. Apunta cada una con "Añadir pasada".</p>';
    return `<form class="tarjeta tra" data-f="entrenoTra"><div class="tit"><h2>Nuevo entreno · trampolín</h2></div>
      <label>Fecha<input id="et-fecha" type="date" data-b="et.fecha" value="${esc(d.fecha)}"></label>
      <div class="tit"><h3>Pasadas de hoy</h3><span class="pill">${nPasadas(d.pasadas)}</span></div>${lista}
      <div class="nueva-pasada"><h3>Nueva pasada</h3>
      <div class="seg ancho">${opciones.map(([v, t]) => `<button type="button" data-act="tipoPasada" data-v="${v}" class="${tipoSel === v ? 'on' : ''}">${t}</button>`).join('')}</div>
      ${cuerpo}
      <button type="button" class="btn sec" data-act="addPasada">+ Añadir pasada</button></div>
      <label>Notas del entreno<textarea id="et-notas" data-b="et.notas" rows="2">${esc(d.notas)}</textarea></label>
      ${wellnessHTML('et.wellness')}
      <button class="btn">Guardar entreno${d.pasadas.length ? ` (${nPasadas(d.pasadas)} pasadas)` : ''}</button></form>`;
  }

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
    const pases = (await L({ tipo: 'pases_dmt', gimnasta: yo }))[0]?.datos.actuales || {};
    const d = S.draft.ed || (S.draft.ed = { fecha: hoy(), entradas: [], salidas: [], pases: [], notas: '' });
    const filas = (k, t) => `<h3>${t}</h3>${d[k].map((x, i) => `<div class="fila elrep">${selEl(`ed.${k}.${i}.elemento`, x.elemento, 'dmt')}<input type="number" inputmode="numeric" min="0" placeholder="Rep." aria-label="Repeticiones" data-b="ed.${k}.${i}.reps" value="${esc(x.reps ?? '')}"><button type="button" class="icobtn" data-act="quitarFila" data-k="ed.${k}" data-i="${i}" aria-label="Quitar">${ico('x')}</button></div>`).join('')}
      <button type="button" class="mini" data-act="addFila" data-k="ed.${k}">+ Añadir ${t.toLowerCase().slice(0, -1)}</button>`;
    const pasesH = d.pases.map((x, i) => `<div class="pase"><div class="tit"><b>Pase ${i + 1}</b><span class="dd">D ${f1(EL.ddDmt(x.entrada) + EL.ddDmt(x.salida))}</span><button type="button" class="icobtn" data-act="quitarFila" data-k="ed.pases" data-i="${i}" aria-label="Quitar pase">${ico('x')}</button></div>
      <label>Entrada${selEl(`ed.pases.${i}.entrada`, x.entrada, 'dmt')}</label><label>Salida${selEl(`ed.pases.${i}.salida`, x.salida, 'dmt')}</label>
      <fieldset><legend>Zona de aterrizaje</legend><div class="seg zonas">${Object.entries(ZONAS_DMT).map(([v, t]) => `<button type="button" data-act="setD" data-k="ed.pases.${i}.zona" data-v="${v}" class="z-${v} ${x.zona === v ? 'on' : ''}">${t}</button>`).join('')}</div></fieldset>
      <div class="fila"><label>Pasos al aterrizar<input type="number" inputmode="numeric" min="0" data-b="ed.pases.${i}.pasos" value="${esc(x.pasos ?? 0)}"></label>
      <label>Cambio de zona<select data-b="ed.pases.${i}.cambio">${Object.entries(CAMBIOS).map(([v, t]) => `<option value="${v}"${(x.cambio || '') === v ? ' selected' : ''}>${t}</option>`).join('')}</select></label></div>
      <h4>Vídeo</h4>${elegirVideo(`ed.pases.${i}._file`, x._file)}</div>`).join('');
    return `<form class="tarjeta dmt" data-f="entrenoDmt"><div class="tit"><h2>Nuevo entreno · DMT</h2></div>
      <label>Fecha<input id="ed-fecha" type="date" data-b="ed.fecha" value="${esc(d.fecha)}"></label>
      ${filas('entradas', 'Entradas')}${filas('salidas', 'Salidas')}
      <h3>Pases completos</h3>${pasesH}
      <div class="fila">${['p1', 'p2'].map(n => pases[n] ? `<button type="button" class="mini" data-act="addPase" data-n="${n}">+ Pase ${n.slice(1)}</button>` : '').join('')}<button type="button" class="mini" data-act="addPase">+ Otro pase</button></div>
      <label>Notas<textarea id="ed-notas" data-b="ed.notas" rows="2">${esc(d.notas)}</textarea></label>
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
      <button class="btn">Añadir</button></form>${grupos || vacio('Aún no hay objetivos.')}`;
  };

  // ---------- más ----------
  V.mas = async () => {
    const items = coach()
      ? [['objetivosEquipo', 'Objetivos del equipo'], ['prep', 'Preparación física'], ['competiciones', 'Competiciones'], ['perfil', 'Mi perfil']]
      : [['competiciones', 'Competiciones'], ['resultados', 'Mis resultados'], ['pendientes', 'Elementos por aprender'], ['lesiones', 'Lesiones y dolor'], ['prep', 'Preparación física'], ['perfil', 'Mi perfil']];
    return `<ul class="lista grande">${items.map(([v, t]) => `<li><button class="fila-btn" data-act="ir" data-v="${v}"><b>${t}</b></button></li>`).join('')}</ul>
      <div class="col">${DB.modo === 'demo' ? '<button class="btn sec" data-act="cambiarUsuario">Cambiar de usuario (prueba)</button>' : '<button class="btn sec" data-act="salir">Cerrar sesión</button>'}</div>
      <p class="pie">Versión 13 · ${DB.modo === 'demo' ? 'modo de prueba, datos solo en este dispositivo' : 'datos compartidos con el equipo'}</p>`;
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
    return `${calendario(comps, avisos)}<section><h3>Próximas</h3>${prox.length ? `<ul class="lista comps">${prox.map(item).join('')}</ul>` : vacio('No hay competiciones programadas.')}</section>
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
  function listaResultados(l, propias) {
    if (!l.length) return vacio('Aún no hay resultados.');
    return `<ul class="lista resultados">${l.slice().sort((a, b) => (b.datos.fecha || '').localeCompare(a.datos.fecha || '')).map(r => { const d = r.datos;
      return `<li class="${d.aparato === 'dmt' ? 'dmt' : 'tra'}"><div class="res-cab"><div><b>${esc(d.competicion)}</b><small>${esc(fmtF(d.fecha))} · ${tags([d.aparato])}</small></div>
        <div class="res-num">${d.posicion ? `<span class="pos">${+d.posicion}º</span>` : ''}<span class="tot">${f3(totalRes(d))}</span></div></div>
        ${(d.pases || []).length ? `<p class="res-pases">${d.pases.map(x => `<span>${esc(x.nombre)}: <b>${f3(+x.nota || 0)}</b></span>`).join('')}</p>` : ''}
        ${propias ? `<div class="fila"><button class="mini" data-act="editarRes" data-id="${r.id}">Editar</button><button class="mini" data-act="borrar" data-id="${r.id}">Borrar</button></div>` : ''}</li>`; }).join('')}</ul>`;
  }
  V.resultados = async () => {
    const yo = S.perfil.id;
    const [l, comps] = await Promise.all([L({ tipo: 'resultado', gimnasta: yo }), L({ tipo: 'competicion' })]);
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
      <section><h3>Historial</h3>${listaResultados(l, true)}</section>`;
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
      <section><h3>Por practicar</h3>${l.filter(r => !r.datos.conseguido).length ? `<ul class="checks">${l.filter(r => !r.datos.conseguido).map(fila).join('')}</ul>` : vacio('Nada pendiente.')}</section>
      ${l.some(r => r.datos.conseguido) ? `<section><h3>Conseguidos</h3><ul class="checks">${l.filter(r => r.datos.conseguido).map(fila).join('')}</ul></section>` : ''}`;
  };

  // ---------- lesiones ----------
  function listaLesiones(l, propias) {
    if (!l.length) return vacio('Sin registros.');
    return `<ul class="lista">${l.map(r => `<li class="les ${r.datos.activa ? 'activa' : ''}"><div><b>${esc(r.datos.tipo)} · ${esc(r.datos.zona)} <span class="pill ${r.datos.activa ? 'alerta' : 'ok'}">${r.datos.activa ? 'Activa' : 'Recuperada'}</span></b>
      <small>${esc(fmtF(r.datos.fecha))} · intensidad ${r.datos.intensidad}/10</small>${r.datos.descripcion ? `<p>${esc(r.datos.descripcion)}</p>` : ''}</div>
      ${propias ? `<div class="fila"><button class="mini" data-act="toggleLesion" data-id="${r.id}">${r.datos.activa ? 'Marcar recuperada' : 'Reabrir'}</button><button class="mini" data-act="borrar" data-id="${r.id}">Borrar</button></div>` : ''}</li>`).join('')}</ul>`;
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
    return `${form}${miPlan}<div class="chips scroll"><button class="chip ${!area ? 'on' : ''}" data-act="setP" data-k="area" data-v="">Todas</button>${AREAS.map(([k, t]) => `<button class="chip ${area === k ? 'on' : ''}" data-act="setP" data-k="area" data-v="${k}">${t}</button>`).join('')}</div>
      <div class="ejs">${lista.map(card).join('') || vacio(coach() ? 'Añade el primer ejercicio de esta zona.' : 'Tu entrenador/a aún no ha añadido ejercicios aquí.')}</div>`;
  };

  // ---------- perfil ----------
  V.perfil = async () => {
    const p = S.perfil;
    return `<form class="tarjeta" data-f="perfil"><h2>Mis datos</h2>
      <div class="foto-fila">${avatar(p, 'grande')}<label>Foto de perfil${p.rol === 'gimnasta' ? ' (muy recomendable: así tu entrenador te reconoce)' : ''}<input id="pf-foto" type="file" accept="image/*"></label></div>
      <label>Nombre<input id="pf-nombre" name="nombre" value="${esc(p.nombre)}" required></label>
      ${p.rol === 'gimnasta' ? `<label>Categoría<select id="pf-cat" name="categoria">${CATS.map(c => `<option${p.categoria === c ? ' selected' : ''}>${c}</option>`).join('')}</select></label>
      <fieldset><legend>Disciplinas</legend>${Object.entries(DISC).map(([k, t]) => `<label class="check"><input type="checkbox" name="disc" value="${k}" ${(p.disciplinas || []).includes(k) ? 'checked' : ''}> ${t}</label>`).join('')}</fieldset>` : '<p>Rol: entrenador/a</p>'}
      <button class="btn">Guardar</button></form>
      ${p.rol === 'entrenador' ? `<form class="tarjeta" data-f="serGimnasta"><h3>¿Eres gimnasta?</h3><p class="ayuda">Vuelve a tu perfil de gimnasta con el código del club.</p>
        <label>Código del club<input id="pf-club" name="codigo" autocomplete="off" autocapitalize="off" required></label>
        <label>Categoría<select id="pf-gcat" name="categoria" required>${CATS.map(c => `<option${p.categoria === c ? ' selected' : ''}>${c}</option>`).join('')}</select></label>
        <fieldset><legend>Disciplinas</legend>${Object.entries(DISC).map(([k, t]) => `<label class="check"><input type="checkbox" name="disc" value="${k}" ${(p.disciplinas?.length ? p.disciplinas : ['tra']).includes(k) ? 'checked' : ''}> ${t}</label>`).join('')}</fieldset>
        <button class="btn sec">Volver a modo gimnasta</button></form>` : ''}
      ${p.rol === 'gimnasta' ? `<form class="tarjeta" data-f="codigo"><h3>¿Eres entrenador/a?</h3><label>Código<input id="pf-cod" name="codigo" autocomplete="off" required></label><button class="btn sec">Activar modo entrenador</button></form>` : ''}`;
  };

  // ================= VISTAS DEL ENTRENADOR =================
  V.equipo = async () => {
    const [gs, les, ents] = await Promise.all([gimnastas(), L({ tipo: 'lesion' }), L({ tipo: ['entreno_tra', 'entreno_dmt'] })]);
    if (!gs.length) return vacio('Aún no hay gimnastas. Comparte el enlace de la app con el equipo.');
    return `<div class="equipo">${gs.map(g => {
      const lesA = les.some(x => x.gimnasta === g.id && x.datos.activa); const pend = ents.some(e => e.gimnasta === g.id && porPuntuar(e));
      return `<button class="gim" data-act="verGimnasta" data-id="${g.id}">${avatar(g, 'grande')}<b>${esc(g.nombre)}</b><span>${tags(g.disciplinas)}</span>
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
        const ver = (els, t) => { const dd = EL.ddRutina(els); return `<section class="tarjeta tra"><div class="tit"><h3>${t} <span class="tag tra">TRA</span></h3><span class="dd">D ${f1(dd.total)}</span></div>${els.length ? `<ol class="rut ver">${els.map((e, i) => `<li><span class="n">${i + 1}</span><span>${esc(EL.txt(e))}</span><span class="v">${e ? f1(dd.det[i]) : ''}</span></li>`).join('')}</ol>` : vacio('No lo ha apuntado.')}</section>`; };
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
      body = listaResultados(await L({ tipo: 'resultado', gimnasta: id }), false);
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
    return `<div class="perfil-cab">${avatar(g, 'grande')}<div><h2>${esc(g.nombre)}</h2><p>${esc(g.categoria || '')} · ${tags(g.disciplinas)}</p></div></div>
      <div class="chips scroll">${tabs.map(([k, t]) => `<button class="chip ${tab === k ? 'on' : ''}" data-act="setP" data-k="tab" data-v="${k}">${t}</button>`).join('')}</div>${body}`;
  };

  V.asistencia = async () => {
    const [gs, regs, avisAus] = await Promise.all([gimnastas(), L({ tipo: 'asistencia' }), L({ tipo: 'ausencia' })]);
    const fecha = S.p.fecha || hoy();
    const rec = regs.find(r => r.datos.fecha === fecha);
    const avisoDe = id => avisAus.find(a => a.gimnasta === id && ausenteEl(a, fecha));
    const aus = S.draft.aus || (S.draft.aus = rec ? (rec.datos.ausentes || []).slice() : gs.filter(g => avisoDe(g.id)).map(g => g.id));
    const stats = gs.map(g => { const ses = regs.filter(r => (r.datos.presentes || []).includes(g.id) || (r.datos.ausentes || []).includes(g.id)); const f = ses.filter(r => r.datos.ausentes.includes(g.id)).length; return { g, f, t: ses.length }; })
      .sort((a, b) => b.f - a.f || (b.t ? b.f / b.t : 0) - (a.t ? a.f / a.t : 0));
    const max = Math.max(1, ...stats.map(s => s.f));
    return `<section class="tarjeta"><div class="tit"><h2>Pasar lista</h2></div>
      <label>Día<input id="as-fecha" type="date" value="${esc(fecha)}" data-act-change="fechaAsis"></label>
      ${gs.length ? `<ul class="lista asis">${gs.map(g => { const falta = aus.includes(g.id); return `<li><span><b>${esc(g.nombre)}</b><small>${esc(g.categoria || '')}${avisoDe(g.id) ? ` · <span class="avisa">avisó: ${esc(MOTIVOS[avisoDe(g.id).datos.motivo] || 'no viene')}${avisoDe(g.id).datos.texto ? ' (' + esc(avisoDe(g.id).datos.texto) + ')' : ''}</span>` : ''}</small></span><button class="pill grande ${falta ? 'alerta' : 'ok'}" data-act="toggleAus" data-id="${g.id}" aria-pressed="${falta}">${falta ? 'Falta' : 'Presente'}</button></li>`; }).join('')}</ul>
      <button class="btn" data-act="guardarAsis" data-id="${rec?.id || ''}">${rec ? 'Actualizar lista' : 'Guardar lista'}</button>` : vacio('Aún no hay gimnastas.')}</section>
      <section><div class="tit"><h3>Quién falta más</h3><small>${regs.length} entrenos registrados</small></div>
      ${stats.length && regs.length ? `<ul class="barras">${stats.map(s => `<li><span>${esc(s.g.nombre)}</span><div class="barra"><i style="width:${(s.f / max) * 100}%"></i></div><b>${s.f}</b><small>${s.t ? Math.round(s.f / s.t * 100) : 0}%</small></li>`).join('')}</ul>` : vacio('Cuando pases lista verás aquí las faltas.')}</section>
      ${regs.length ? `<section><h3>Días registrados</h3><div class="chips">${regs.slice().sort((a, b) => b.datos.fecha.localeCompare(a.datos.fecha)).slice(0, 20).map(r => `<button class="chip ${r.datos.fecha === fecha ? 'on' : ''}" data-act="setP" data-k="fecha" data-v="${r.datos.fecha}">${esc(fmtF(r.datos.fecha))} · ${r.datos.ausentes.length} faltas</button>`).join('')}</div></section>` : ''}`;
  };

  const formAviso = (a = null) => { const d = a?.datos || {}; return `<form data-f="aviso"${a ? ` data-id="${a.id}"` : ''}>${a ? '<h2>Editar aviso</h2>' : ''}
      <label>Tipo<select id="av-tipo" name="tipo">${Object.entries(TIPO_AVISO).map(([k, t]) => `<option value="${k}"${d.tipo === k ? ' selected' : ''}>${t}</option>`).join('')}</select></label>
      <label>Título<input id="av-tit" name="titulo" required placeholder="Ej.: El jueves entrenamos a las 18:00" value="${esc(d.titulo || '')}"></label>
      <label>Día al que se refiere<input id="av-fecha" name="fecha" type="date" value="${esc(d.fecha || hoy())}"></label>
      <label>Detalles<textarea id="av-txt" name="texto" rows="2">${esc(d.texto || '')}</textarea></label>
      ${a ? `<div class="fila fin"><button type="button" class="btn sec" data-act="cerrar">Cancelar</button><button class="btn">Guardar cambios</button></div>` : '<button class="btn">Publicar aviso</button>'}</form>`; };
  V.calendario = async () => {
    const avisos = (await L({ tipo: 'aviso' })).slice().sort((a, b) => (b.datos.fecha || '').localeCompare(a.datos.fecha || ''));
    const form = formAviso();
    return `${desplegable('avisos', `Avisos <span class="pill">${avisos.length}</span>`,
      desplegable('nuevoAviso', 'Nuevo aviso', form) + desplegable('publicados', 'Avisos publicados', avisos.map(avisoHTML).join('') || vacio('Sin avisos.'), true))}
      <button class="despl-btn" data-act="ir" data-v="competiciones">Competiciones</button>`;
  };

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
  function calcPunt(d, pu) {
    const n = d.caida ? Math.max(0, +d.elementoCaida - 1) : 10;
    const D = EL.ddRutina(d.elementos || [], n).total;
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
    return { D, E, total: Math.round((D + E) * 100) / 100 };
  }
  async function modalEntreno(id) {
    const r = await buscarRegistro(id); if (!r) return vacio('No encontrado.');
    const d = r.datos; const nom = await nombreDe(r.gimnasta);
    let h = `<div class="tit"><h2>${esc(nom)} · ${esc(fmtF(d.fecha))}</h2><button class="icobtn" data-act="cerrar" aria-label="Cerrar">${ico('x')}</button></div><p>${esc(resumenEntreno(r))}</p>`;
    if (r.tipo === 'entreno_tra') {
      const pas = pasadasDe(r);
      for (const [i, x] of pas.entries()) {
        h += `<div class="pasada"><div class="tit"><b>${i + 1}. ${esc(resumenPasada(x))}</b>${x.puntuacion ? `<span class="pill ok">${f2(x.puntuacion.total)}</span>` : x.video ? '<span class="pill alerta">Vídeo</span>' : ''}</div>`;
        if (x.tipo === 'otro') {
          if (x.modo !== 'esqueleto') { const dd = EL.ddRutina(x.saltos || []); h += `<ol class="rut ver">${(x.saltos || []).map((e, j) => `<li><span class="n">${j + 1}</span><span>${esc(EL.txt(e))}</span><span class="v">${f1(dd.det[j])}</span></li>`).join('')}</ol><p class="ayuda">D ${f1(dd.total)}</p>`; }
        } else if (x.tipo === 'partes') {
          h += `<ol class="rut ver">${(x.elementos || []).slice(x.desde - 1, x.hasta).map((e, j) => `<li><span class="n">${+x.desde + j}</span><span>${esc(EL.txt(e))}</span></li>`).join('')}</ol>`;
        } else if (S.draft.pi !== i) {
          const c = calcPunt(x, x.puntuacion || {});
          h += `<p class="ayuda">D ${f1(c.D)}${x.puntuacion ? ` · E ${f2(x.puntuacion.E)} · T ${f2(x.puntuacion.T)}${x.puntuacion.H != null && x.puntuacion.H !== '' ? ' · H ' + f2(x.puntuacion.H) : ''}` : ''}${x.videoBorrado ? ' · vídeo ya borrado' : ''}</p>
            <button class="mini" data-act="abrirPasada" data-i="${i}">${coach() && !x.puntuacion ? (x.video ? 'Ver vídeo y puntuar' : 'Puntuar') : 'Ver detalle'}</button>`;
        } else {
          const pu = S.draft.pu || (S.draft.pu = JSON.parse(JSON.stringify(x.puntuacion || { ded: Array(10).fill(0), aterr: 0, H: '' })));
          const c = calcPunt(x, pu); const puede = coach() && !x.puntuacion;
          const dd = EL.ddRutina(x.elementos || [], c.n);
          if (x.video) h += await videoHTML(r, i, x);
          h += `<ol class="rut ver punt">${(x.elementos || []).map((e, j) => `<li class="${j >= c.n ? 'tachado' : ''}"><span class="n">${j + 1}</span><span>${esc(EL.txt(e))}<small> D ${f1(dd.det[j])}</small></span>
            ${j < c.n && (puede || x.puntuacion) ? (puede ? `<select aria-label="Deducción elemento ${j + 1}" data-b="pu.ded.${j}" data-r data-num>${DED.map(v => `<option value="${v}"${+pu.ded[j] === v ? ' selected' : ''}>-${v.toFixed(1)}</option>`).join('')}</select>` : `<span class="v">-${(+pu.ded[j] || 0).toFixed(1)}</span>`) : ''}</li>`).join('')}</ol>`;
          if (!x.video && x.videoBorrado) h += `<p class="ayuda">El vídeo se borró después de puntuarlo.</p>`;
          if (puede) h += `<div class="fila"><label>Aterrizaje<select data-b="pu.aterr" data-r data-num>${DED_ATERR.map(v => `<option value="${v}"${+pu.aterr === v ? ' selected' : ''}>-${v.toFixed(1)}</option>`).join('')}</select></label>
            <label>H (desplazamiento, opcional)<input type="number" step="0.1" min="0" max="10" data-b="pu.H" value="${esc(pu.H ?? '')}" data-r-blur></label></div>`;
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
          const info = `${x.pasos || 0} pasos${x.cambio ? ' · ' + esc(CAMBIOS[x.cambio]) : ''}${x.zona ? ` · <span class="pill z-${esc(x.zona)}">${esc(ZONAS_DMT[x.zona])}</span>` : ''}`;
          h += `<div class="pasada"><div class="tit"><b>${i + 1}. ${esc(EL.txt(x.entrada))} + ${esc(EL.txt(x.salida))}</b>${x.puntuacion ? `<span class="pill ok">${f2(x.puntuacion.total)}</span>` : x.video ? '<span class="pill alerta">Vídeo</span>' : ''}</div>`;
          if (S.draft.pi !== i) {
            const D = EL.ddDmt(x.entrada) + EL.ddDmt(x.salida);
            h += `<p class="ayuda">D ${f1(D)}${x.puntuacion ? ` · E ${f2(x.puntuacion.E)}` : ''} · ${info}${x.videoBorrado ? ' · vídeo ya borrado' : ''}</p>
              ${coach() || x.puntuacion ? `<button class="mini" data-act="abrirPasada" data-i="${i}">${coach() && !x.puntuacion ? (x.video ? 'Ver vídeo y puntuar' : 'Puntuar') : 'Ver detalle'}</button>` : ''}`;
          } else {
            const pu = S.draft.pu || (S.draft.pu = JSON.parse(JSON.stringify(x.puntuacion || { ded: [0, 0], aterr: 0 })));
            const c = calcPuntDmt(x, pu); const puede = coach() && !x.puntuacion;
            h += `<p class="ayuda">Apuntado por el gimnasta: ${info}</p>`;
            if (x.video) h += await videoHTML(r, i, x);
            h += `<ol class="rut ver punt">${[['Entrada', x.entrada], ['Salida', x.salida]].map(([t, e], j) => `<li><span class="n">${j + 1}</span><span>${t}: ${esc(EL.txt(e))}<small> D ${f1(EL.ddDmt(e))}</small></span>
              ${puede ? `<select aria-label="Deducción ${t.toLowerCase()}" data-b="pu.ded.${j}" data-r data-num>${DED.map(v => `<option value="${v}"${+pu.ded[j] === v ? ' selected' : ''}>-${v.toFixed(1)}</option>`).join('')}</select>` : `<span class="v">-${(+pu.ded[j] || 0).toFixed(1)}</span>`}</li>`).join('')}</ol>`;
            if (puede) h += `<label>Aterrizaje<select data-b="pu.aterr" data-r data-num>${DED_ATERR.map(v => `<option value="${v}"${+pu.aterr === v ? ' selected' : ''}>-${v.toFixed(1)}</option>`).join('')}</select></label>`;
            else h += `<p class="ayuda">Aterrizaje -${(+pu.aterr || 0).toFixed(1)}</p>`;
            h += `<div class="nota-total"><span>D <b>${f1(c.D)}</b></span><span>E <b>${f2(c.E)}</b></span><span class="tot">Total <b>${f2(c.total)}</b></span></div>`;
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
  const A = {};
  const guardando = async (fn, msg) => { try { await fn(); limpiar(); if (msg) toast(msg); else render(); } catch (e) { console.error(e); toast(errorMsg(e)); } };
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
    e.nueva = { ...(e.nueva || { desde: 1, hasta: 10 }), tipo: d.v === 'partes' ? 'partes' : 'completa', rutina, reps: 1, tof: '', caida: false, elementoCaida: 10,
      elementos: ((rutina === 'obligatorio' ? rec.obligatorio : rec.elementos) || []).slice() };
    render();
  };
  A.addPasada = () => {
    const e = S.draft.et; const n = e.nueva;
    const x = JSON.parse(JSON.stringify({ ...n, _file: null })); delete x._file;
    if (x.tipo === 'otro') {
      const keep = { tipo: 'otro', modo: n.modo || 'saltos', caida: !!n.caida };
      if (keep.modo === 'esqueleto') Object.assign(keep, { esq: n.esq || 'atras', veces: Math.max(1, +n.veces || 1) });
      else { keep.saltos = (n.saltos || []).filter(Boolean); if (!keep.saltos.length) return toast('Añade al menos un salto'); }
      e.pasadas.push(keep); e.nueva = { ...n, veces: 1, caida: false, saltos: [null] }; render(); return toast(`Pasada ${e.pasadas.length} añadida`);
    }
    if (x.tipo === 'partes') { x.desde = Math.min(+n.desde, +n.hasta); x.hasta = Math.max(+n.desde, +n.hasta); x.reps = Math.max(1, +n.reps || 1); delete x.tof; delete x.caida; delete x.elementoCaida; }
    else { x.tof = n.tof === '' ? null : +n.tof; x.elementoCaida = n.caida ? +n.elementoCaida : null; if (n._file) x._file = n._file; }
    e.pasadas.push(x);
    e.nueva = { ...n, reps: 1, tof: '', caida: false, elementoCaida: 10, _file: null };
    if (n.tipo !== 'partes') A.tipoPasada({ v: n.rutina });
    toast(`Pasada ${e.pasadas.length} añadida`);
  };
  A.quitarVideoPase = d => { delete S.draft.ed.pases[+d.i]._file; render(); };
  A.addSalto = () => { S.draft.et.nueva.saltos.push(null); render(); };
  A.addPase = async d => {
    const pases = (await L({ tipo: 'pases_dmt', gimnasta: S.perfil.id }))[0]?.datos.actuales || {};
    const base = d.n && pases[d.n] ? JSON.parse(JSON.stringify(pases[d.n])) : { entrada: null, salida: null };
    S.draft.ed.pases.push({ ...base, zona: '', pasos: 0, cambio: '' }); render();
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
    await guardando(async () => {
      if (r.autor === S.perfil.id) await DB.actualizar(r.id, { ...r.datos, hecho: !r.datos.hecho });
      else { const datos = { ...(S.perfil.datos || {}) }; datos.hechos = { ...(datos.hechos || {}), [r.id]: !(datos.hechos || {})[r.id] }; S.perfil = await DB.actualizarPerfil({ datos }); }
    });
  };
  A.togglePend = async d => { const r = await buscarRegistro(d.id); await guardando(() => DB.actualizar(r.id, { ...r.datos, conseguido: !r.datos.conseguido }), r.datos.conseguido ? null : '¡Conseguido!'); };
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
    const pu = S.draft.pu; const c = dmt ? calcPuntDmt(x, pu) : calcPunt(x, pu);
    if (x.video && !(await confirmar('Se guardará la nota y se borrará el vídeo para liberar espacio. ¿Continuar?', 'Guardar y borrar'))) return;
    S.modal = () => modalEntreno(r.id);
    await guardando(async () => {
      x.puntuacion = dmt ? { ded: pu.ded.map(Number), aterr: +pu.aterr || 0, D: c.D, E: c.E, total: c.total, fecha: hoy() }
        : { ded: pu.ded.map(Number), aterr: +pu.aterr || 0, H: pu.H === '' ? null : pu.H, D: c.D, E: c.E, T: c.T, total: c.total, fecha: hoy() };
      if (x.video) { try { await DB.borrarVideo(x.video); } catch (e) { console.warn(e); } x.video = null; x.videoBorrado = true; }
      if (dmt) await DB.actualizar(r.id, { ...r.datos, pases: pas });
      else { const { fecha, notas, valoracion, observacion } = r.datos; await DB.actualizar(r.id, { fecha, notas: notas || '', valoracion, observacion, pasadas: pas }); } S.draft.pu = undefined; S.draft.pi = undefined;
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
  A.toggleAus = d => { const a = S.draft.aus; const i = a.indexOf(d.id); i >= 0 ? a.splice(i, 1) : a.push(d.id); render(); };
  A.guardarAsis = async d => {
    const gs = await gimnastas(); const aus = S.draft.aus;
    const datos = { fecha: S.p.fecha || hoy(), ausentes: aus.slice(), presentes: gs.map(g => g.id).filter(id => !aus.includes(id)) };
    await guardando(() => d.id ? DB.actualizar(d.id, datos) : DB.agregar('asistencia', datos, null), 'Lista guardada');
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
    try {
      const datos = { nombre: d.nombre.trim(), categoria: d.rol === 'gimnasta' ? d.categoria : null, disciplinas: d.rol === 'gimnasta' ? d.disciplinas : [] };
      const extra = fFoto ? { foto: await fotoPerfil(fFoto) } : {};
      S.perfil = S.perfil ? await DB.actualizarPerfil({ ...datos, datos: { ...(S.perfil.datos || {}), ...extra } }) : await DB.crearPerfil({ ...datos, datos: extra }, d.club);
      if (d.rol === 'entrenador') {
        const ok = await DB.hacermeEntrenador(d.codigo || '');
        if (!ok) { S.p = { err: 'El código no es correcto.' }; return render(); }
        S.perfil = await DB.miPerfil();
      }
      limpiar(); S.hist = []; ir('inicio', {}, false);
    } catch (e) { S.p = { err: errorMsg(e) }; render(); }
  };
  F.entrenoTra = async () => {
    const d = S.draft.et; const yo = S.perfil.id;
    if (!d.pasadas.length) return toast('Añade al menos una pasada antes de guardar');
    if (!wellOk(d.wellness)) return toast('Rellena el Wellness: cansancio y estrés');
    const pasadas = d.pasadas.map(x => { const y = { ...x }; delete y._file; return y; });
    const conVideo = d.pasadas.map((x, i) => [x._file, i]).filter(([f]) => f);
    try {
      for (let k = 0; k < conVideo.length; k++) {
        const [file, i] = conVideo[k];
        abrir(async () => `<h2>Preparando vídeos</h2><p id="prog-t">Vídeo ${k + 1} de ${conVideo.length}: comprimiendo. No cierres la app.</p><div class="barra grande"><i id="prog" style="width:0%"></i></div>`);
        await new Promise(r => setTimeout(r, 50));
        const blob = await comprimirVideo(file, p => { const b = document.getElementById('prog'); if (b) b.style.width = Math.round(p * 100) + '%'; });
        if (blob.size > 48 * 1024 * 1024) throw new Error(`El vídeo de la pasada ${i + 1} es demasiado grande (máximo 48 MB). Recórtalo y vuelve a intentarlo.`);
        const t = document.getElementById('prog-t'); if (t) t.textContent = `Vídeo ${k + 1} de ${conVideo.length}: subiendo…`;
        pasadas[i].video = await DB.subirVideo(blob); pasadas[i].videoMB = Math.round(blob.size / 1e5) / 10;
      }
      await DB.agregar('entreno_tra', { fecha: d.fecha || hoy(), notas: d.notas || '', pasadas, wellness: d.wellness }, yo);
      S.modal = null; S.draft.et = null; limpiar(); toast('Entreno guardado');
    } catch (e) { S.modal = null; toast(errorMsg(e)); }
  };
  F.entrenoDmt = async () => {
    const d = S.draft.ed;
    if (!wellOk(d.wellness)) return toast('Rellena el Wellness: cansancio y estrés');
    const pases = d.pases.map(x => { const y = { ...x }; delete y._file; return y; });
    const conVideo = d.pases.map((x, i) => [x._file, i]).filter(([f]) => f);
    try {
      for (let k = 0; k < conVideo.length; k++) {
        const [file, i] = conVideo[k];
        abrir(async () => `<h2>Preparando vídeos</h2><p id="prog-t">Vídeo ${k + 1} de ${conVideo.length}: comprimiendo. No cierres la app.</p><div class="barra grande"><i id="prog" style="width:0%"></i></div>`, 'dmt');
        await new Promise(r => setTimeout(r, 50));
        const blob = await comprimirVideo(file, p => { const b = document.getElementById('prog'); if (b) b.style.width = Math.round(p * 100) + '%'; });
        if (blob.size > 48 * 1024 * 1024) throw new Error(`El vídeo del pase ${i + 1} es demasiado grande (máximo 48 MB).`);
        const t = document.getElementById('prog-t'); if (t) t.textContent = `Vídeo ${k + 1} de ${conVideo.length}: subiendo…`;
        pases[i].video = await DB.subirVideo(blob); pases[i].videoMB = Math.round(blob.size / 1e5) / 10;
      }
      await DB.agregar('entreno_dmt', { ...d, pases, fecha: d.fecha || hoy(), entradas: d.entradas.filter(x => x.elemento), salidas: d.salidas.filter(x => x.elemento) }, S.perfil.id);
      S.modal = null; S.draft.ed = null; limpiar(); toast('Entreno guardado');
    } catch (e) { S.modal = null; toast(errorMsg(e)); }
  };
  F.objetivo = async () => {
    const d = S.draft.ob || {}; if (!d.texto?.trim()) return;
    await guardando(async () => { await DB.agregar('objetivo', { periodo: d.periodo || 'dia', texto: d.texto.trim(), hecho: false }, S.perfil.id); S.draft.ob = { periodo: d.periodo }; }, 'Objetivo añadido');
  };
  F.objetivoCoach = async (o, form) => guardando(async () => { await DB.agregar('objetivo', { periodo: o.periodo, texto: o.texto.trim(), hechos: {} }, form.dataset.g || o.gimnasta || null); form.reset(); }, 'Objetivo añadido');
  F.competicion = (o, form) => {
    if (o.fechaFin && o.fechaFin < o.fecha) return toast('La fecha "Hasta" no puede ser anterior a "Desde"');
    const datos = { nombre: o.nombre, fecha: o.fecha, fechaFin: o.fechaFin && o.fechaFin > o.fecha ? o.fechaFin : null, hora: o.hora, lugar: o.lugar, notas: o.notas };
    if (form.dataset.id) return (async () => { const r = await buscarRegistro(form.dataset.id); S.modal = null; S.p = { ...S.p, mes: o.fecha.slice(0, 7) }; await guardando(() => DB.actualizar(r.id, { ...r.datos, ...datos }), 'Competición actualizada'); })();
    return guardando(async () => { await DB.agregar('competicion', datos, null); form.reset(); S.modal = null; S.p = { ...S.p, mes: o.fecha.slice(0, 7) }; }, 'Competición añadida');
  };
  F.resultados = async (o, form) => { const r = await buscarRegistro(form.dataset.id); S.modal = null; await guardando(() => DB.actualizar(r.id, { ...r.datos, resultados: o.resultados }), 'Resultados guardados'); };
  F.resultado = async () => {
    const d = S.draft.res; if (!d.competicion?.trim()) return toast('Escribe la competición');
    const datos = { competicion: d.competicion.trim(), fecha: d.fecha || hoy(), aparato: d.aparato, pases: d.pases.filter(x => x.nombre || x.nota !== '').map(x => ({ nombre: (x.nombre || '').trim() || 'Pase', nota: x.nota === '' ? null : +x.nota })),
      total: d.total === '' || d.total == null ? null : +d.total, posicion: d.posicion === '' || d.posicion == null ? null : +d.posicion };
    await guardando(async () => { if (d.id) await DB.actualizar(d.id, datos); else await DB.agregar('resultado', datos, S.perfil.id); S.draft.res = null; }, d.id ? 'Resultado actualizado' : 'Resultado guardado');
  };

  F.ausencia = (o) => { if (o.fechaFin && o.fechaFin < o.fecha) return toast('"Hasta" no puede ser antes del día');
    S.modal = null; return guardando(() => DB.agregar('ausencia', { fecha: o.fecha, fechaFin: o.fechaFin && o.fechaFin > o.fecha ? o.fechaFin : null, motivo: o.motivo, texto: o.texto || '' }, S.perfil.id), 'Aviso enviado a tu entrenador/a'); };
  F.aviso = async (o, form) => {
    const datos = { tipo: o.tipo, titulo: o.titulo, texto: o.texto, fecha: o.fecha || hoy() };
    if (form.dataset.id) { const r = await buscarRegistro(form.dataset.id); S.modal = null; return guardando(() => DB.actualizar(r.id, { ...r.datos, ...datos }), 'Aviso actualizado'); }
    return guardando(async () => { await DB.agregar('aviso', datos, null); form.reset(); }, 'Aviso publicado');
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
  F.lesion = (o) => guardando(async () => { await DB.agregar('lesion', { fecha: o.fecha, tipo: o.tipo, zona: o.zona, intensidad: +o.intensidad, descripcion: o.descripcion, activa: true }, S.perfil.id); S.draft.le = null; }, 'Guardado. Cuéntaselo a tu entrenador/a.');
  F.ejercicio = async (o, form) => {
    const file = form.querySelector('#ej-img').files[0];
    await guardando(async () => { const imagen = file ? await comprimirImagen(file) : null; await DB.agregar('ejercicio', { area: o.area, nombre: o.nombre, dosis: o.dosis, descripcion: o.descripcion, imagen }, null); form.reset(); }, 'Ejercicio añadido');
  };
  F.observacion = (o, form) => guardando(async () => { await DB.agregar('observacion', { texto: o.texto }, form.dataset.g); form.reset(); }, 'Observación guardada');
  F.perfil = (o, form) => guardando(async () => {
    const disc = [...form.querySelectorAll('input[name=disc]:checked')].map(i => i.value);
    const patch = { nombre: o.nombre.trim() };
    const f = form.querySelector('#pf-foto')?.files?.[0]; if (f) patch.datos = { ...(S.perfil.datos || {}), foto: await fotoPerfil(f) };
    if (S.perfil.rol === 'gimnasta') { patch.categoria = o.categoria; patch.disciplinas = disc.length ? disc : S.perfil.disciplinas; }
    S.perfil = await DB.actualizarPerfil(patch);
  }, 'Perfil guardado');
  F.serGimnasta = async (o, form) => {
    const disc = [...form.querySelectorAll('input[name=disc]:checked')].map(i => i.value);
    if (!disc.length) return toast('Elige al menos una disciplina');
    try {
      const ok = await DB.hacermeGimnasta(o.codigo); if (!ok) return toast('El código del club no es correcto');
      await DB.actualizarPerfil({ categoria: o.categoria, disciplinas: disc });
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
