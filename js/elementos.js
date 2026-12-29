/* Catálogo de elementos y cálculo de dificultad (Código FIG 2025-2028).
   Elemento: { id, n: nombre, q: cuartos de mortal, t: medios giros por mortal (texto, p. ej. "20"),
               p: posición 'o' agrupado | '<' carpado | '/' extendido, d: 'b' atrás | 'f' adelante | '' }
   La dificultad se calcula a partir de q, t, p y d. Si un valor no coincide con el que usáis,
   el entrenador o la gimnasta puede escribir el valor correcto (campo "manual"). */
(function () {
  const POS = { o: 'agrupado', '<': 'carpado', '/': 'extendido' };

  // [id, nombre, cuartos, giros por mortal, posición, dirección]
  const RAW = [
    ['Saltos sin mortal', [
      ['sa', 'Salto agrupado', 0, '0', 'o', ''],
      ['sc', 'Salto carpado', 0, '0', '<', ''],
      ['sx', 'Salto abierto (straddle)', 0, '0', '<', ''],
      ['mg', 'Medio giro', 0, '1', '/', ''],
      ['gc', 'Giro completo', 0, '2', '/', ''],
      ['ce', 'Caída de espalda', 1, '0', '/', 'b'],
      ['cv', 'Caída de vientre', 1, '0', '/', 'f'],
    ]],
    ['Mortales simples atrás', [
      ['ma', 'Mortal atrás agrupado', 4, '0', 'o', 'b'],
      ['mac', 'Mortal atrás carpado', 4, '0', '<', 'b'],
      ['mae', 'Mortal atrás extendido', 4, '0', '/', 'b'],
      ['mag', 'Mortal atrás con giro (full)', 4, '2', '/', 'b'],
      ['ma2g', 'Mortal atrás doble giro (double full)', 4, '4', '/', 'b'],
      ['ma3g', 'Mortal atrás triple giro', 4, '6', '/', 'b'],
      ['tqb', '3/4 atrás (a vientre)', 3, '0', 'o', 'b'],
    ]],
    ['Mortales simples adelante', [
      ['md', 'Mortal adelante agrupado', 4, '0', 'o', 'f'],
      ['mdc', 'Mortal adelante carpado', 4, '0', '<', 'f'],
      ['mde', 'Mortal adelante extendido', 4, '0', '/', 'f'],
      ['bar', 'Barani', 4, '1', '/', 'f'],
      ['rudi', 'Rudi (1½ giros)', 4, '3', '/', 'f'],
      ['randy', 'Randy (2½ giros)', 4, '5', '/', 'f'],
      ['adolph', 'Adolph (3½ giros)', 4, '7', '/', 'f'],
      ['tqa', '3/4 adelante (a espalda)', 3, '0', 'o', 'f'],
      ['bo', 'Bola fuera (1¼ adelante)', 5, '0', 'o', 'f'],
      ['bob', 'Bola fuera barani', 5, '1', 'o', 'f'],
    ]],
    ['Dobles mortales', [
      ['dma', 'Doble atrás agrupado', 8, '00', 'o', 'b'],
      ['dmac', 'Doble atrás carpado', 8, '00', '<', 'b'],
      ['dmae', 'Doble atrás extendido', 8, '00', '/', 'b'],
      ['bao', 'Barani out agrupado (doble adelante ½ fuera)', 8, '01', 'o', 'f'],
      ['baoc', 'Barani out carpado', 8, '01', '<', 'f'],
      ['baoe', 'Barani out extendido', 8, '01', '/', 'f'],
      ['hiho', 'Half in half out agrupado', 8, '11', 'o', 'f'],
      ['hihoc', 'Half in half out carpado', 8, '11', '<', 'f'],
      ['rout', 'Rudi out agrupado (½ dentro 1½ fuera)', 8, '13', 'o', 'f'],
      ['routc', 'Rudi out carpado', 8, '13', '<', 'f'],
      ['fin', 'Full in agrupado', 8, '20', 'o', 'b'],
      ['finc', 'Full in carpado', 8, '20', '<', 'b'],
      ['fout', 'Full out agrupado', 8, '02', 'o', 'b'],
      ['foutc', 'Full out carpado', 8, '02', '<', 'b'],
      ['fifo', 'Full in full out agrupado', 8, '22', 'o', 'b'],
      ['fifoc', 'Full in full out carpado', 8, '22', '<', 'b'],
      ['fifoe', 'Full full extendido', 8, '22', '/', 'b'],
      ['mill', 'Miller (doble atrás triple giro)', 8, '24', '/', 'b'],
    ]],
    ['Triples mortales', [
      ['tma', 'Triple atrás agrupado', 12, '000', 'o', 'b'],
      ['tmac', 'Triple atrás carpado', 12, '000', '<', 'b'],
      ['trif', 'Triffis agrupado (triple adelante ½ fuera)', 12, '001', 'o', 'f'],
      ['trifc', 'Triffis carpado', 12, '001', '<', 'f'],
      ['htrif', 'Half in triffis agrupado', 12, '101', 'o', 'f'],
      ['htrifc', 'Half in triffis carpado', 12, '101', '<', 'f'],
      ['ftma', 'Full in triple atrás agrupado', 12, '200', 'o', 'b'],
    ]],
  ];

  const GRUPOS = RAW.map(([g, list]) => ({
    g, items: list.map(([id, n, q, t, p, d]) => ({ id, n, q, t, p, d }))
  }));
  const POR_ID = {};
  GRUPOS.forEach(g => g.items.forEach(e => (POR_ID[e.id] = e)));



  // ===== Trampolín: tabla de dificultades del club (dobles, triples y cuádruples) =====
  // Los simples y saltos no vienen en la tabla: se calculan con el código FIG (mismos valores que la regla general).
  // [id, código, nombre, {posición: valor}, nº de mortales]
  const TRA_RAW = [
    ['Saltos y simples', [
      ['t0', '0', 'Salto', { o: 0.1, '<': 0.1, '∨': 0.1 }, 0],
      ['t01', '0 1', 'Medio giro', { '': 0.1 }, 0],
      ['t02', '0 2', 'Giro completo', { '': 0.2 }, 0],
      ['t1e', '1 –', 'Caída de espalda', { '': 0.1 }, 0],
      ['t1v', '1 0', 'Caída de vientre', { '': 0.1 }, 0],
      ['t3a', '3 0', '3/4 adelante', { o: 0.3, '<': 0.3, '/': 0.3 }, 0],
      ['t3b', '3 –', '3/4 atrás', { o: 0.3, '<': 0.3, '/': 0.3 }, 0],
      ['t40', '4 0', 'Mortal adelante', { o: 0.5, '<': 0.6, '/': 0.6 }, 1],
      ['t4b', '4 –', 'Mortal atrás', { o: 0.5, '<': 0.6, '/': 0.6 }, 1],
      ['t41', '4 1', 'Barani', { o: 0.6, '<': 0.6, '/': 0.6 }, 1],
      ['t42', '4 2', 'Mortal atrás con giro', { '': 0.7 }, 1],
      ['t43', '4 3', 'Rudolph', { '': 0.8 }, 1],
      ['t44', '4 4', 'Mortal atrás con 2 giros', { '': 0.9 }, 1],
      ['t45', '4 5', 'Randolph', { '': 1.0 }, 1],
      ['t46', '4 6', 'Mortal atrás con 3 giros', { '': 1.1 }, 1],
      ['t47', '4 7', 'Adolph', { '': 1.2 }, 1],
      ['t50', '5 0', 'Bola fuera', { o: 0.6, '<': 0.7, '/': 0.7 }, 1],
      ['t51', '5 1', 'Bola fuera barani', { o: 0.7, '<': 0.7, '/': 0.7 }, 1],
    ]],
    ['Dobles adelante', [
      ['t801', '8 0 1', 'Half Out', { o: 1.1, '<': 1.3, '/': 1.3 }, 2],
      ['t803', '8 0 3', 'Rudy Out', { o: 1.3, '<': 1.5, '/': 1.5 }, 2],
      ['t821', '8 2 1', 'Full Half', { o: 1.3, '<': 1.5, '/': 1.5 }, 2],
      ['t823', '8 2 3', 'Full Rudy', { o: 1.6, '<': 1.8, '/': 1.8 }, 2],
      ['t805', '8 0 5', 'Randy Out', { o: 1.6, '<': 1.8, '/': 1.8 }, 2],
      ['t825', '8 2 5', 'Full Randy', { o: 2.0, '<': 2.2, '/': 2.2 }, 2],
      ['t807', '8 0 7', '3 1/2 Out', { o: 2.0, '<': 2.2, '/': 2.2 }, 2],
      ['t1100', '11 0 0', '2 3/4 Front', { o: 1.3, '<': 1.5, '/': 1.5 }, 2],
    ]],
    ['Dobles atrás', [
      ['t800', '8 0 0', 'Double Back', { o: 1.1, '<': 1.3, '/': 1.3 }, 2],
      ['t811', '8 1 1', 'Half In Half Out', { o: 1.3, '<': 1.5, '/': 1.5 }, 2],
      ['t820', '8 2 0', 'Full In Back Out', { o: 1.3, '<': 1.5, '/': 1.5 }, 2],
      ['t802', '8 0 2', 'Back In Full Out', { o: 1.3, '<': 1.5, '/': 1.5 }, 2],
      ['t831', '8 3 1', '1 1/2 In Half Out', { o: 1.5, '<': 1.7 }, 2],
      ['t822', '8 2 2', 'Full In Full Out', { o: 1.5, '/': 1.7 }, 2],
      ['t813', '8 1 3', 'Half In Rudy Out', { o: 1.5, '<': 1.7 }, 2],
      ['t833', '8 3 3', '1 1/2 In 1 1/2 Out', { o: 1.9, '<': 2.1, '/': 2.1 }, 2],
      ['t815', '8 1 5', 'Half In Randy Out', { o: 1.9, '<': 2.1 }, 2],
      ['t835', '8 3 5', '1 1/2 In Randy Out', { o: 2.3, '<': 2.5 }, 2],
      ['t844', '8 4 4', 'Double Full In Double Full Out', { '/': 2.5 }, 2],
      ['t817', '8 1 7', 'Half In 3 1/2 Out', { o: 2.3, '<': 2.5 }, 2],
      ['t1110', '11 1 0', '2 3/4 Back with Half Twist', { o: 1.5, '<': 1.7, '/': 1.7 }, 2],
    ]],
    ['Triples adelante', [
      ['t12001', '12 0 0 1', 'Front Front Half', { o: 1.7, '<': 2.0 }, 3],
      ['t12003', '12 0 0 3', 'Front Front Rudy', { o: 2.1, '<': 2.4 }, 3],
      ['t12201', '12 2 0 1', 'Full Front Half', { o: 2.1, '<': 2.4 }, 3],
      ['t12021', '12 0 2 1', 'Front Full Half', { o: 2.1, '<': 2.4 }, 3],
      ['t12203', '12 2 0 3', 'Full Front Rudy', { o: 2.7, '<': 3.0 }, 3],
      ['t12023', '12 0 2 3', 'Front Full Rudy', { o: 2.7, '<': 3.0 }, 3],
      ['t12221', '12 2 2 1', 'Full Full Half', { o: 2.7, '<': 3.0 }, 3],
    ]],
    ['Triples atrás', [
      ['t12000', '12 0 0 0', 'Triple Back', { o: 1.8, '<': 2.1, '/': 2.1 }, 3],
      ['t12101', '12 1 0 1', 'Half Front Half', { o: 2.0, '<': 2.3 }, 3],
      ['t12103', '12 1 0 3', 'Half Front Rudy', { o: 2.6, '<': 2.9 }, 3],
      ['t12121', '12 1 2 1', 'Half Full Half', { o: 2.6, '<': 2.9 }, 3],
      ['t12222', '12 2 2 2', 'Full Full Full', { o: 3.2, '/': 3.5 }, 3],
      ['t12303', '12 3 0 3', '1 1/2 Front Rudy Out', { o: 3.2, '<': 3.5 }, 3],
    ]],
    ['Cuádruples', [
      ['t160001', '16 0 0 0 1', 'Front Front Front Half', { o: 2.5, '<': 2.9 }, 4],
      ['t160003', '16 0 0 0 3', 'Front Front Front Rudy', { o: 3.1, '<': 3.5 }, 4],
      ['t161001', '16 1 0 0 1', 'Half in half out quadriffis', { o: 3.1, '<': 3.5 }, 4],
      ['t161003', '16 1 0 0 3', 'Half in rudy out quadriffis', { o: 3.7, '<': 4.1 }, 4],
    ]],
  ];
  const TRA_GRUPOS = TRA_RAW.map(([g, l]) => ({ g, items: l.map(([id, code, n, v, m]) => ({ id, code, n, v, m })) }));
  const TRA_POR_ID = {}; TRA_GRUPOS.forEach(g => g.items.forEach(e => (TRA_POR_ID[e.id] = e)));

  // ===== Doble minitramp: tabla oficial de dificultades (código, posición → valor) =====
  // [id, código, nombre, {posición: valor}]  ('' = sin posición)
  const DMT_RAW = [
    ['Adelante', [
      ['f40', '4 0', 'Mortal adelante', { o: 0.5, '<': 0.6, '/': 0.6 }],
      ['f41', '4 1', 'Barani', { o: 0.7, '<': 0.7, '/': 0.7 }],
      ['f43', '4 3', 'Rudolph', { '': 1.2 }],
      ['f45', '4 5', 'Randolph', { '': 1.9 }],
      ['f47', '4 7', 'Adolph', { '': 2.8 }],
      ['f801', '8 0 1', 'Half out', { o: 2.4, '<': 2.8, '/': 3.2 }],
      ['f810', '8 1 0', 'Half in', { o: 2.4, '<': 2.8, '/': 3.2 }],
      ['f821', '8 2 1', 'Full in Half out', { o: 3.2, '<': 3.6, '/': 4.0 }],
      ['f803', '8 0 3', 'Rudy out', { o: 3.2, '<': 3.6, '/': 4.0 }],
      ['f823', '8 2 3', 'Full in Rudy out', { o: 4.0, '<': 4.4, '/': 4.8 }],
      ['f805', '8 0 5', 'Randy out', { o: 4.0, '<': 4.4 }],
      ['f825', '8 2 5', 'Full in Randy out', { o: 4.8, '<': 5.2, '/': 5.6 }],
      ['f12001', '12 0 0 1', 'Half out Triffis', { o: 5.1, '<': 5.9 }],
    ]],
    ['Atrás', [
      ['b4', '4 –', 'Mortal atrás', { o: 0.5, '<': 0.6, '/': 0.6 }],
      ['b42', '4 2', 'Mortal atrás con 1 giro', { '': 0.9 }],
      ['b44', '4 4', 'Mortal atrás con 2 giros', { '': 1.5 }],
      ['b46', '4 6', 'Mortal atrás con 3 giros', { '': 2.3 }],
      ['b48', '4 8', 'Mortal atrás con 4 giros', { '': 3.3 }],
      ['b410', '4 10', 'Mortal atrás con 5 giros', { '': 4.5 }],
      ['b800', '8 0 0', 'Doble atrás', { o: 2.0, '<': 2.4, '/': 2.8 }],
      ['b811', '8 1 1', 'Half in half out', { o: 2.8, '<': 3.2, '/': 3.6 }],
      ['b820', '8 2 0', 'Full in', { o: 2.8, '<': 3.2, '/': 3.6 }],
      ['b802', '8 0 2', 'Full out', { o: 2.8, '/': 3.6 }],
      ['b822', '8 2 2', 'Full in Full out', { o: 3.6, '/': 4.4 }],
      ['b813', '8 1 3', 'Half in Rudy out', { o: 3.6, '<': 4.0, '/': 4.4 }],
      ['b833', '8 3 3', 'Full in Double-full out', { o: 4.4, '/': 5.2 }],
      ['b815', '8 1 5', 'Half in Randy out', { o: 4.4, '<': 4.8 }],
      ['b844', '8 4 4', 'Double-full in Double-full out', { '/': 6.0 }],
      ['b855', '8 5 5', 'Double-full in Triple-full out', { '/': 6.8 }],
      ['b12000', '12 0 0 0', 'Triple atrás', { o: 4.5, '<': 5.3, '/': 6.1 }],
      ['b12200', '12 2 0 0', 'Full in Triple', { o: 5.7, '<': 6.5 }],
      ['b12101', '12 1 0 1', 'Half in Half out Triffis', { o: 5.7, '<': 6.5 }],
      ['b12222', '12 2 2 2', 'Full Full Full', { o: 8.1 }],
      ['b160000', '16 0 0 0 0', 'Cuádruple atrás', { o: 8.0, '<': 9.6 }],
    ]],
  ];
  const DMT_GRUPOS = DMT_RAW.map(([g, l]) => ({ g, items: l.map(([id, code, n, v]) => ({ id, code, n, v })) }));
  const DMT_POR_ID = {}; DMT_GRUPOS.forEach(g => g.items.forEach(e => (DMT_POR_ID[e.id] = e)));
  const POS_SIM = { o: 'o', '<': '<', '/': '/', '': '' };
  const TABLA = { dmt: DMT_POR_ID, tra: TRA_POR_ID };
  function deTabla(cat, id, p) {
    const t = TABLA[cat][id]; if (!t) return null;
    const ps = Object.keys(t.v); const pos = ps.includes(p) ? p : ps[0];
    return { cat, id, code: t.code, n: t.n, p: pos };
  }
  const dmt = (id, p) => deTabla('dmt', id, p);
  const tra = (id, p) => deTabla('tra', id, p);
  const posTabla = e => e && TABLA[e.cat] && TABLA[e.cat][e.id] ? Object.keys(TABLA[e.cat][e.id].v) : [];
  const posDmt = posTabla;
  // Dobles, triples y cuádruples (código que empieza por 8, 12 o 16): solo el código numérico
  const soloCodigo = code => parseInt(String(code || ''), 10) >= 8;
  const nombreTabla = i => soloCodigo(i.code) ? i.code : `${i.code} · ${i.n}`;
  const txt = e => !e ? '—' : TABLA[e.cat] ? (soloCodigo(e.code) ? `${e.code}${e.p ? ' ' + e.p : ''}` : `${e.code}${e.p ? ' ' + e.p : ''} · ${e.n}`) : (e.n || '—');

  const r1 = x => Math.round(x * 10) / 10;
  const medios = e => String(e.t || '0').split('').reduce((a, c) => a + (parseInt(c, 10) || 0), 0);

  // Trampolín individual — §17.1
  function ddTra(e) {
    if (!e) return 0;
    if (e.manual != null && e.manual !== '') return Number(e.manual);
    if (e.cat === 'tra' && TRA_POR_ID[e.id]) { const v = TRA_POR_ID[e.id].v; return v[e.p] ?? v[Object.keys(v)[0]]; }
    const q = e.q | 0, h = medios(e);
    if (q === 0) return r1(h > 0 ? 0.1 * h : 0.1);
    const S = Math.floor(q / 4), rem = q % 4;
    let v = [0, 0.5, 1.0, 1.6, 2.2][Math.min(S, 4)] + rem * 0.1;
    v += 0.1 * h;
    const forma = e.p === '<' || e.p === '/';
    if (forma && S === 1 && h === 0) v += 0.1;
    if (forma && S >= 2) v += 0.1 * S;
    if (e.d === 'b') v += ({ 2: 0.1, 3: 0.2, 4: 0.3 })[S] || 0;
    if (S === 2) v += 0.1 * Math.max(0, h - 4);
    if (S === 3) v += 0.2 * Math.max(0, h - 2);
    if (S >= 4) v += 0.2 * h;
    return r1(v);
  }

  // Doble minitramp — §16.1
  function ddDmt(e) {
    if (!e) return 0;
    if (e.manual != null && e.manual !== '') return Number(e.manual);
    if (e.cat === 'dmt' && DMT_POR_ID[e.id]) { const v = DMT_POR_ID[e.id].v; return v[e.p] ?? v[Object.keys(v)[0]]; }
    const q = e.q | 0, h = medios(e);
    const S = Math.floor(q / 4);
    if (S === 0) return r1(0.1 + 0.2 * h);
    const forma = e.p === '<' || e.p === '/';
    if (S === 1) {
      let v = 0.5;
      for (let i = 1; i <= h; i++) v += i <= 2 ? 0.2 : i <= 4 ? 0.3 : i <= 6 ? 0.4 : i <= 8 ? 0.5 : 0.6;
      if (forma && h === 0) v += 0.1;
      return r1(v);
    }
    let v = (0.5 * S + 0.2 * h) * S;
    if (e.p === '<') v += ({ 2: 0.4, 3: 0.8, 4: 1.6 })[S] || 0;
    if (e.p === '/') v += ({ 2: 0.8, 3: 1.6, 4: 3.2 })[S] || 0;
    return r1(v);
  }

  const clave = e => !e ? '' : e.cat ? [e.cat, e.id, e.p || ''].join('|') : [e.q | 0, e.t || '0', e.p || '', e.d || '', e.n || ''].join('|');
  // ¿Es un triple (o más)? Para la bonificación de rutina
  const esTriple = e => !!e && (e.cat === 'tra' && TRA_POR_ID[e.id] ? TRA_POR_ID[e.id].m >= 3 : (e.q | 0) >= 12);
  const fig = e => e ? `${e.q | 0}${e.q ? (e.t || '0') : ''}${e.p || ''}`.replace(/^0(\d)/, '$1') : '';

  // Dificultad de una rutina de trampolín: suma; un elemento repetido no cuenta.
  // umbral: nº de triples sin bonus (5 chicos, 2 chicas; §17.1.7). Solo cuentan elementos diferentes.
  function ddRutina(lista, hasta, umbral = 5) {
    const vistos = new Set(); let total = 0; const det = [];
    (lista || []).forEach((e, i) => {
      if (!e || (hasta != null && i >= hasta)) { det.push(0); return; }
      const k = clave(e); let v = ddTra(e);
      if (vistos.has(k)) v = 0; vistos.add(k);
      det.push(v); total += v;
    });
    // Más de `umbral` triples diferentes: +0,3 por cada triple más
    const triples = new Set((lista || []).filter((e, i) => e && (hasta == null || i < hasta) && esTriple(e)).map(clave)).size;
    const bonus = r1(Math.max(0, triples - umbral) * 0.3);
    return { total: r1(total + bonus), bonus, triples, det, repetidos: det.map((v, i) => lista[i] && v === 0 && ddTra(lista[i]) > 0) };
  }

  // Codificación para <select>
  const aValor = e => !e ? '' : (e.id && POR_ID[e.id] && e.manual == null ? e.id
    : 'x~' + [e.n, e.q | 0, e.t || '0', e.p || '', e.d || '', e.manual ?? ''].map(encodeURIComponent).join('~'));
  function deValor(v) {
    if (!v) return null;
    if (POR_ID[v]) return { ...POR_ID[v] };
    if (v.startsWith('x~')) {
      const [n, q, t, p, d, m] = v.slice(2).split('~').map(decodeURIComponent);
      const e = { n, q: +q, t, p, d };
      if (m !== '') e.manual = +m;
      return e;
    }
    return null;
  }

  window.EL = { soloCodigo, nombreTabla, DMT_GRUPOS, DMT_POR_ID, TRA_GRUPOS, TRA_POR_ID, dmt, tra, posDmt, posTabla, txt, POS, GRUPOS, POR_ID, ddTra, ddDmt, ddRutina, clave, fig, aValor, deValor, r1 };
})();
