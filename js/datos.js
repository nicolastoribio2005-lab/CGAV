/* Capa de datos. Dos modos con la misma interfaz:
   - Supabase (si config.js tiene url y clave): datos compartidos con todo el equipo.
   - Demo (sin configurar): todo se guarda en este dispositivo, para probar la app. */
(function () {
  const CFG = window.APP_CONFIG || {};
  // Cuenta, para cada gimnasta, lo que da puntos entre dos fechas (modo de prueba)
  function calcularClasif(s, desde, hasta) {
    const en = f => f && f >= desde && f <= hasta;
    return s.perfiles.filter(p => p.rol === 'gimnasta').map(p => {
      const regs = s.registros.filter(r => r.gimnasta === p.id);
      const ents = regs.filter(r => (r.tipo === 'entreno_tra' || r.tipo === 'entreno_dmt') && en(r.datos.fecha));
      const comp = ents.filter(r => r.tipo === 'entreno_tra').flatMap(r => Array.isArray(r.datos.pasadas) ? r.datos.pasadas : []).filter(x => x.tipo === 'completa' && !x.caida);
      const hechosEn = (p.datos && p.datos.hechosEn) || {};
      const obj = s.registros.filter(o => o.tipo === 'objetivo' && o.autor === p.id && o.datos.hecho && en(o.datos.hechoEn || String(o.actualizado || o.creado || '').slice(0, 10))).length
        + Object.values(hechosEn).filter(en).length;
      const pdmt = ents.filter(r => r.tipo === 'entreno_dmt').flatMap(r => Array.isArray(r.datos.pases) ? r.datos.pases : []).filter(x => x.entrada && x.salida);
      return { gimnasta: p.id, muelles: ents.reduce((a, r) => a + (parseInt(r.datos.muelles, 10) || 0), 0), completas: comp.filter(x => !x.modificado).length, modificadas: comp.filter(x => x.modificado).length, objetivos: obj,
        dmt_completos: pdmt.filter(x => !x.modificado).length, dmt_modificados: pdmt.filter(x => x.modificado).length };
    });
  }
  const uid = () => (crypto.randomUUID ? crypto.randomUUID() : 'id' + Date.now() + Math.random().toString(16).slice(2));
  const ahora = () => new Date().toISOString();

  // ---------- almacenamiento local seguro ----------
  const mem = {};
  const ls = {
    get(k) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : null; } catch { return mem[k] ?? null; } },
    set(k, v) { mem[k] = v; try { localStorage.setItem(k, JSON.stringify(v)); } catch { } },
  };

  // ---------- IndexedDB para vídeos en modo demo ----------
  function idb() {
    return new Promise((res, rej) => {
      try {
        const r = indexedDB.open('entrenos-videos', 1);
        r.onupgradeneeded = () => r.result.createObjectStore('v');
        r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
      } catch (e) { rej(e); }
    });
  }
  const blobsMem = {};
  async function idbPut(k, blob) { try { const d = await idb(); await new Promise((r, j) => { const t = d.transaction('v', 'readwrite'); t.objectStore('v').put(blob, k); t.oncomplete = r; t.onerror = j; }); } catch { blobsMem[k] = blob; } }
  async function idbGet(k) { if (blobsMem[k]) return blobsMem[k]; try { const d = await idb(); return await new Promise((r, j) => { const q = d.transaction('v').objectStore('v').get(k); q.onsuccess = () => r(q.result); q.onerror = j; }); } catch { return null; } }
  async function idbDel(k) { delete blobsMem[k]; try { const d = await idb(); d.transaction('v', 'readwrite').objectStore('v').delete(k); } catch { } }

  // ================= MODO DEMO =================
  const KEY = 'entrenos-demo-v1';
  const demo = {
    modo: 'demo',
    _s() { return ls.get(KEY) || { perfiles: [], registros: [], yo: null }; },
    _g(s) { ls.set(KEY, s); },
    async sesion() { const s = this._s(); return s.yo ? { id: s.yo } : null; },
    async salir() { const s = this._s(); s.yo = null; this._g(s); },
    async entrarComo(id) { const s = this._s(); s.yo = id; this._g(s); },
    async nuevoUsuario() { const s = this._s(); s.yo = uid(); this._g(s); return { id: s.yo }; },
    async miPerfil() { const s = this._s(); return s.perfiles.find(p => p.id === s.yo) || null; },
    async crearPerfil(p, codigo) {
      if (String(codigo || '').trim().toUpperCase() !== 'CGAV') throw new Error('codigo_club');
      const s = this._s(); const n = { ...p, id: s.yo, rol: 'gimnasta', datos: p.datos || {}, creado: ahora() }; s.perfiles.push(n); this._g(s); return n; },
    async actualizarPerfil(patch) { const s = this._s(); const p = s.perfiles.find(x => x.id === s.yo); delete patch.rol; Object.assign(p, patch); this._g(s); return p; },
    async hacermeEntrenador(codigo) {
      if (String(codigo).trim().toUpperCase() !== 'ENTRENA') return false;
      const s = this._s(); s.perfiles.find(x => x.id === s.yo).rol = 'entrenador'; this._g(s); return true;
    },
    // Puntos del mes: lo mismo que la función clasificacion() de Supabase
    async clasificacion(desde, hasta) { return calcularClasif(this._s(), desde, hasta); },
    async hacermeGimnasta(codigo) {
      if (String(codigo).trim().toUpperCase() !== 'CGAV') return false;
      const s = this._s(); s.perfiles.find(x => x.id === s.yo).rol = 'gimnasta'; this._g(s); return true;
    },
    async perfiles() { return this._s().perfiles.slice().sort((a, b) => a.nombre.localeCompare(b.nombre)); },
    async listar(f = {}) {
      const s = this._s(); const yo = s.perfiles.find(p => p.id === s.yo); const coach = yo && yo.rol === 'entrenador';
      const equipo = ['competicion', 'aviso', 'objetivo', 'ejercicio', 'video_entreno'];
      return s.registros.filter(r => {
        const ver = coach || r.autor === s.yo || r.gimnasta === s.yo || (r.gimnasta == null && equipo.includes(r.tipo));
        if (!ver) return false;
        if (f.tipo && (Array.isArray(f.tipo) ? !f.tipo.includes(r.tipo) : r.tipo !== f.tipo)) return false;
        if (f.gimnasta !== undefined && r.gimnasta !== f.gimnasta) return false;
        return true;
      }).sort((a, b) => b.creado.localeCompare(a.creado));
    },
    async agregar(tipo, datos, gimnasta = null) {
      const s = this._s(); const r = { id: uid(), tipo, autor: s.yo, gimnasta, datos, creado: ahora(), actualizado: ahora() };
      s.registros.push(r); this._g(s); return r;
    },
    async actualizar(id, datos) { const s = this._s(); const r = s.registros.find(x => x.id === id); r.datos = datos; r.actualizado = ahora(); this._g(s); return r; },
    async borrar(id) { const s = this._s(); s.registros = s.registros.filter(x => x.id !== id); this._g(s); },
    // «Es mío»: apunta (o quita) tu nombre en un vídeo del entreno
    async marcarVideo(id, si) {
      const s = this._s(); const r = s.registros.find(x => x.id === id && x.tipo === 'video_entreno'); if (!r) return null;
      const de = (r.datos.de || []).filter(x => x !== s.yo); if (si) de.push(s.yo); r.datos = { ...r.datos, de }; this._g(s); return r;
    },
    async todo() { return this._s().registros.slice(); },
    async usoVideos() {
      const s = this._s(); let bytes = 0, n = 0;
      s.registros.forEach(r => { if (r.tipo === 'video_entreno') { n++; bytes += +r.datos.tam || 0; } if (r.tipo === 'entreno_tra' || r.tipo === 'entreno_dmt') (r.datos.pasadas || r.datos.pases || []).forEach(x => { if (x.video) { n++; bytes += (+x.videoMB || 5) * 1e6; } }); });
      return { bytes, n, aprox: true };
    },
    async avisar() { return null; },
    async clavePush() { return null; },
    async guardarPush() { },
    async quitarPush() { },
    async subirVideo(blob) { const k = 'v-' + uid(); await idbPut(k, blob); return k; },
    async urlVideo(k) { const b = await idbGet(k); return b ? URL.createObjectURL(b) : null; },
    async borrarVideo(k) { await idbDel(k); },
    // Datos de ejemplo para probar
    async sembrar() {
      const E = window.EL.POR_ID, s = { perfiles: [], registros: [], yo: null };
      const c = { id: uid(), nombre: 'Álex', rol: 'entrenador', categoria: null, disciplinas: [], datos: {}, creado: ahora() };
      const g1 = { id: uid(), nombre: 'Lucía', rol: 'gimnasta', categoria: '15-16', disciplinas: ['tra', 'dmt'], datos: { sexo: 'f' }, creado: ahora() };
      const g2 = { id: uid(), nombre: 'Martín', rol: 'gimnasta', categoria: '13-14', disciplinas: ['tra'], datos: { sexo: 'm' }, creado: ahora() };
      const g3 = { id: uid(), nombre: 'Sara', rol: 'gimnasta', categoria: '17-21', disciplinas: ['dmt'], datos: { sexo: 'f' }, creado: ahora() };
      s.perfiles.push(c, g1, g2, g3);
      const add = (tipo, autor, gimnasta, datos, diasAtras = 0) => {
        const t = new Date(Date.now() - diasAtras * 864e5).toISOString();
        s.registros.push({ id: uid(), tipo, autor, gimnasta, datos, creado: t, actualizado: t });
      };
      const d = n => { const x = new Date(Date.now() + n * 864e5); return x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0') + '-' + String(x.getDate()).padStart(2, '0'); };
      const rut = ['t820:o', 't41:/', 't800:<', 't42:', 't801:o', 't4b:/', 't43:', 't800:o', 't4b:<', 't802:o'].map(k => window.EL.tra(...k.split(':')));
      const obl = ['t4b:<', 't41:o', 't4b:o', 't40:<', 't4b:/', 't42:', 't3b:o', 't50:o', 't40:o', 't0:<'].map(k => window.EL.tra(...k.split(':')));
      const rut2 = ['t41:/', 't4b:o', 't40:<', 't42:', 't4b:<', 't3b:o', 't50:o', 't4b:/', 't40:o', 't01:'].map(k => window.EL.tra(...k.split(':')));
      add('rutina', g1.id, g1.id, { elementos: rut, obligatorio: obl });
      add('rutina', g2.id, g2.id, { elementos: rut2, obligatorio: obl });
      const D = (id, p) => window.EL.dmt(id, p);
      const pase = (a, pa, b, pb) => ({ entrada: D(a, pa), salida: D(b, pb) });
      add('pases_dmt', g1.id, g1.id, { actuales: { p1: pase('b42', '', 'b800', 'o'), p2: pase('f41', '/', 'b800', '<') }, objetivo: { p1: pase('b44', '', 'b820', 'o'), p2: pase('f43', '', 'b800', '<') } });
      add('pases_dmt', g3.id, g3.id, { actuales: { p1: pase('b4', '/', 'b800', 'o'), p2: pase('f41', '<', 'b42', '') }, objetivo: { p1: pase('b42', '', 'b800', '<'), p2: pase('f43', '', 'b820', 'o') } });
      add('competicion', c.id, null, { nombre: 'Copa autonómica', fecha: d(24), fechaFin: d(26), hora: '10:00', lugar: 'Pabellón municipal', notas: 'Salida en autobús a las 8:00' });
      add('competicion', c.id, null, { nombre: 'Trofeo de invierno', fecha: d(-12), hora: '09:30', lugar: 'Polideportivo', notas: '', resultados: 'Lucía 2ª en 15-16. Martín 5º en 13-14.' });
      add('aviso', c.id, null, { tipo: 'sin_entreno', titulo: 'No hay entreno el 31', texto: 'Felices fiestas.', fecha: d(11) });
      add('aviso', c.id, null, { tipo: 'horario', titulo: 'Cambio de horario el jueves', texto: 'Entrenamos de 18:00 a 20:00.', fecha: d(-1) }, 1);
      add('objetivo', c.id, null, { periodo: 'semana', texto: 'Todos: 3 rutinas completas sin caída', hechos: {} });
      add('objetivo', c.id, g1.id, { periodo: 'mes', texto: 'Full in carpado con colchoneta', hechos: {} });
      add('objetivo', g1.id, g1.id, { periodo: 'dia', texto: 'Estirar 15 minutos', hecho: false });
      add('objetivo', g1.id, g1.id, { periodo: 'año', texto: 'Clasificar para el campeonato nacional', hecho: false });
      add('pendiente', g1.id, g1.id, { elemento: window.EL.tra('t820', '<'), nota: 'Con cinturón', conseguido: false });
      add('pendiente', g1.id, g1.id, { elemento: window.EL.tra('t44', ''), nota: '', conseguido: false });
      add('lesion', g2.id, g2.id, { fecha: d(-3), zona: 'Tobillo', tipo: 'Dolor', intensidad: 4, descripcion: 'Molestia al aterrizar', activa: true }, 3);
      add('entreno_tra', g1.id, g1.id, { fecha: d(-1), notas: 'Buena altura', pasadas: [
        { tipo: 'completa', rutina: 'libre', tof: 15.8, elementos: rut, caida: false },
        { tipo: 'completa', rutina: 'obligatorio', tof: 15.1, elementos: obl, caida: false },
        { tipo: 'partes', rutina: 'libre', desde: 5, hasta: 6, reps: 4, elementos: rut }], wellness: { cansancio: 6, estres: 4, sueno: 7, animo: 8 } }, 1);
      add('entreno_tra', g1.id, g1.id, { fecha: d(-2), notas: '', pasadas: [{ tipo: 'partes', rutina: 'libre', desde: 4, hasta: 8, reps: 6, elementos: rut }] }, 2);
      add('entreno_tra', g2.id, g2.id, { fecha: d(-1), notas: 'Me caí en la bola fuera', pasadas: [{ tipo: 'completa', rutina: 'libre', tof: 13.2, elementos: rut2, caida: true, elementoCaida: 7 }], wellness: { cansancio: 9, estres: 8, dolor: 6 } }, 1);
      add('entreno_dmt', g3.id, g3.id, { fecha: d(-1), entradas: [{ elemento: D('b42', ''), reps: 8 }], salidas: [{ elemento: D('b800', 'o'), reps: 6 }], pases: [{ ...pase('b4', '/', 'b800', 'o'), zona: 'azul', pasos: 0, cambio: '' }, { ...pase('f41', '<', 'b42', ''), zona: 'amarillo', pasos: 2, cambio: 'amarillo-rojo' }], notas: '' }, 1);
      add('ejercicio', c.id, null, { area: 'tobillos', nombre: 'Elevaciones de talón a una pierna', descripcion: 'Sube despacio y baja en 3 segundos.', dosis: '3 × 15 por pierna', imagen: null });
      add('ejercicio', c.id, null, { area: 'core', nombre: 'Hollow hold', descripcion: 'Espalda baja pegada al suelo, brazos estirados.', dosis: '4 × 30 s', imagen: null });
      add('ejercicio', c.id, null, { area: 'explosividad', nombre: 'Saltos al cajón', descripcion: 'Aterriza suave, rodillas alineadas.', dosis: '4 × 6', imagen: null });
      const asis = [[3, [g2.id]], [5, []], [7, [g2.id, g3.id]], [10, [g3.id]]];
      asis.forEach(([n, aus]) => add('asistencia', c.id, null, { fecha: d(-n), ausentes: aus, presentes: [g1.id, g2.id, g3.id].filter(x => !aus.includes(x)) }, n));
      add('ausencia', g3.id, g3.id, { fecha: d(0), fechaFin: null, motivo: 'estudios', texto: 'Tengo examen mañana' });
      add('resultado', g1.id, g1.id, { competicion: 'Trofeo de invierno', fecha: d(-12), aparato: 'tra', pases: [{ nombre: 'Libre', nota: 46.215 }, { nombre: 'Obligatorio', nota: 41.87 }], total: null, posicion: 2 }, 12);
      add('resultado', g1.id, g1.id, { competicion: 'Trofeo de invierno', fecha: d(-12), aparato: 'dmt', pases: [{ nombre: 'Pase 1', nota: 25.4 }, { nombre: 'Pase 2', nota: 24.9 }], total: null, posicion: 4 }, 12);
      s.yo = g1.id; this._g(s);
    },
    async borrarTodo() { this._g({ perfiles: [], registros: [], yo: null }); },
  };

  // ================= MODO SUPABASE =================
  function crearSupabase() {
    const sb = window.supabase.createClient(CFG.supabaseUrl, CFG.supabaseKey, { auth: { persistSession: true, autoRefreshToken: true } });
    let yo = null;
    const ok = ({ data, error }) => { if (error) throw error; return data; };
    const cacheKey = k => 'entrenos-cache-' + (yo || '') + '-' + k;
    return {
      modo: 'supabase', sb,
      async sesion() { const { data } = await sb.auth.getSession(); yo = data.session?.user?.id || null; return yo ? { id: yo, email: data.session.user.email } : null; },
      async registrarse(email, password) { const d = ok(await sb.auth.signUp({ email, password })); if (!d.session) throw new Error('confirmar'); yo = d.user.id; return d.user; },
      async entrar(email, password) { const d = ok(await sb.auth.signInWithPassword({ email, password })); yo = d.user.id; return d.user; },
      async salir() { await sb.auth.signOut(); yo = null; },
      async miPerfil() { return ok(await sb.from('perfiles').select('*').eq('id', yo).maybeSingle()); },
      async crearPerfil(p, codigo) { return ok(await sb.rpc('crear_perfil', { codigo: String(codigo || '').trim(), nombre: p.nombre, categoria: p.categoria, disciplinas: p.disciplinas || [], datos: p.datos || {} })); },
      async actualizarPerfil(patch) { delete patch.rol; return ok(await sb.from('perfiles').update(patch).eq('id', yo).select().single()); },
      async hacermeEntrenador(codigo) { return ok(await sb.rpc('hacerme_entrenador', { codigo: String(codigo).trim() })); },
      async hacermeGimnasta(codigo) { return ok(await sb.rpc('hacerme_gimnasta', { codigo: String(codigo).trim() })); },
      async clasificacion(desde, hasta) { return ok(await sb.rpc('clasificacion', { desde, hasta })) || []; },
      async perfiles() {
        try { const d = ok(await sb.from('perfiles').select('*').order('nombre')); ls.set(cacheKey('perfiles'), d); return d; }
        catch (e) { const c = ls.get(cacheKey('perfiles')); if (c && !navigator.onLine) return c; throw e; }
      },
      async listar(f = {}) {
        const k = cacheKey(JSON.stringify(f));
        try {
          let q = sb.from('registros').select('*');
          if (f.tipo) q = Array.isArray(f.tipo) ? q.in('tipo', f.tipo) : q.eq('tipo', f.tipo);
          if (f.gimnasta !== undefined) q = f.gimnasta === null ? q.is('gimnasta', null) : q.eq('gimnasta', f.gimnasta);
          const d = ok(await q.order('creado', { ascending: false }).limit(1000));
          ls.set(k, d); return d;
        } catch (e) { const c = ls.get(k); if (c && !navigator.onLine) return c; throw e; }
      },
      async agregar(tipo, datos, gimnasta = null) { return ok(await sb.from('registros').insert({ tipo, datos, gimnasta, autor: yo }).select().single()); },
      async actualizar(id, datos) { return ok(await sb.from('registros').update({ datos }).eq('id', id).select().single()); },
      async borrar(id) { ok(await sb.from('registros').delete().eq('id', id)); },
      async subirVideo(blob, carpeta) {
        const ext = (blob.type || '').includes('mp4') ? 'mp4' : (blob.type || '').includes('webm') ? 'webm' : 'mov';
        // carpeta: la del gimnasta cuando el entrenador sube los vídeos del entreno
        const path = `${carpeta || yo}/${Date.now()}-${Math.random().toString(36).slice(2, 7)}.${ext}`;
        ok(await sb.storage.from('videos').upload(path, blob, { contentType: blob.type || 'video/mp4', upsert: false }));
        return path;
      },
      async urlVideo(path) { const d = ok(await sb.storage.from('videos').createSignedUrl(path, 3600)); return d.signedUrl; },
      async borrarVideo(path) { ok(await sb.storage.from('videos').remove([path])); },
      // Copia de seguridad: todos los registros (de 1000 en 1000)
      async todo() { const out = []; for (let o = 0; ; o += 1000) { const l = ok(await sb.from('registros').select('*').order('creado').range(o, o + 999)); out.push(...l); if (l.length < 1000) break; } return out; },
      async marcarVideo(id, si) { return ok(await sb.rpc('marcar_video', { video: id, mio: !!si })); },
      // Espacio usado por los vídeos (suma de todas las carpetas del almacén)
      async usoVideos() {
        let bytes = 0, n = 0;
        const raiz = ok(await sb.storage.from('videos').list('', { limit: 1000 }));
        for (const c of raiz) {
          if (c.id) { n++; bytes += c.metadata?.size || 0; continue; }
          for (let o = 0; ; o += 1000) { const l = ok(await sb.storage.from('videos').list(c.name, { limit: 1000, offset: o })); l.forEach(f => { if (f.id) { n++; bytes += f.metadata?.size || 0; } }); if (l.length < 1000) break; }
        }
        return { bytes, n, aprox: false };
      },
      // Notificaciones: la función «avisar» de Supabase manda el aviso a los móviles
      async clavePush() { const { data, error } = await sb.functions.invoke('avisar', { body: { accion: 'clave' } }); if (error) throw error; return data?.clave || null; },
      async guardarPush(sub) { ok(await sb.from('push_subs').upsert({ usuario: yo, endpoint: sub.endpoint, sub }, { onConflict: 'endpoint' })); },
      async quitarPush(endpoint) { ok(await sb.from('push_subs').delete().eq('endpoint', endpoint)); },
      async avisar(ids, motivo = 'nuevo') { try { await sb.functions.invoke('avisar', { body: { accion: 'avisar', ids: [].concat(ids), motivo } }); } catch (e) { console.warn('avisar', e); } },
    };
  }

  window.CONFIGURADA = !!(CFG.supabaseUrl && CFG.supabaseKey);
  window.crearDB = () => (window.CONFIGURADA && window.supabase) ? crearSupabase() : demo;
  window.DB_LS = ls;
})();
