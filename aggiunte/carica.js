'use strict';
/* «Carica un file»: checklist, workout e dieta preparati fuori (la forma e' in «Riempire l'app con Gabriele.md») entrano in un
   colpo solo. Prima si controlla tutto: con un errore non cambia niente. Ogni parte che nel file non c'e' resta com'e';
   task e spunte non si toccano mai. I clienti si aggiungono soltanto: chi c'e' gia' resta com'e'. */
(() => {
  const G = ['domenica', 'lunedi', 'martedi', 'mercoledi', 'giovedi', 'venerdi', 'sabato'], C = x => JSON.parse(JSON.stringify(x)), slug = s => norma(s).replace(/[^a-z0-9]/g, '').slice(0, 40);
  const TIPI = { routine: ['c1', 'Routine', 1], lavoro: ['c5', 'Lavoro', 5], workout: ['c4', 'Workout', 4], cibo: ['c3', 'Cibo', 3], altro: ['', '', 0] };
  const FISSI = { pranzo: ['pranzo', 'Lunch'], cena: ['cena', 'Dinner'], snack: ['snack-mattina', 'Morning snack'], snack2: ['snack-pomeriggio', 'Afternoon snack'] };
  const oggetto = x => !!x && typeof x === 'object' && !Array.isArray(x);

  /* legge il file e prepara il risultato senza toccare niente: { errori, avvisi, conti, fai } */
  window.leggiPiano = d => {
    const err = [], avv = [], conti = [], passi = [], no = t => { err.push(t); };
    const testo = (v, max, dove) => { v = String(v == null ? '' : v).trim(); if (v.length > max) no(dove + ': più di ' + max + ' caratteri'); return v; };
    const ora = (v, dove) => { const m = /^(\d{1,2}):(\d\d)$/.exec(String(v || '').trim()), n = m ? m[1] * 60 + +m[2] : -1; if (n < 0 || n > 1440 || +m[2] > 59) { no(dove + ': ora non valida «' + v + '»'); return 0; } return n; };
    const giorni = (o, dove, f) => { if (!oggetto(o)) return no(dove + ': manca l\'elenco dei giorni'); const tutti = o.tutti; for (const n in o) if (n !== 'tutti' && G.indexOf(norma(n)) < 0) no(dove + ': giorno sconosciuto «' + n + '»');
      G.forEach((g, i) => { const k = Object.keys(o).find(x => norma(x) === g), v = k ? o[k] : tutti; if (v === undefined) return; if (!Array.isArray(v)) return no(dove + ', ' + g + ': serve un elenco'); f(i, v, g); }); };
    if (!oggetto(d) || d.gwork !== 1) return { errori: ['Non è un file di G Work'], avvisi: [], conti: [] };
    for (const k in d) if (['gwork', 'checklist', 'workout', 'dieta', 'redlines', 'clienti'].indexOf(k) < 0) no('Parte sconosciuta «' + k + '»');

    /* ---- la dieta: prima, perche' i punti della checklist si collegano ai pasti */
    let dieta = C(tstore.dieta), dietaG_ = C(PV.dietaG || {}); const schD = C(tstore.schede), pasti = new Map();
    if (d.dieta !== undefined) {
      const x = oggetto(d.dieta) ? d.dieta : (no('dieta: forma sbagliata'), {}); for (const k in x) if (['pasti', 'giorni', 'supplementi', 'info'].indexOf(k) < 0) no('dieta: voce sconosciuta «' + k + '»');
      if (x.pasti !== undefined) {
        dieta = {}; dietaG_ = {}; const altri = [];
        for (const p of Array.isArray(x.pasti) ? x.pasti : (no('dieta: pasti deve essere un elenco'), [])) {
          const n = testo(p && p.nome, 40, 'pasto'), s = slug(n), dove = 'pasto ' + n; if (!s) { no('dieta: un pasto senza nome'); continue; } if (pasti.has(s)) { no(dove + ': scritto due volte'); continue; }
          const id = FISSI[s] ? FISSI[s][0] : 'p-' + s, o = p.ora ? ora(p.ora, dove) : null; pasti.set(s, { id: id, pasto: FISSI[s] ? FISSI[s][1] : id, nome: n, ora: o });
          const c = testo(p.cosa, 120, dove); if (c) dieta[id] = c; if (!FISSI[s]) altri.push({ id: id, nome: n, da: o });
        }
        if (altri.length > 12) no('dieta: più di 12 pasti aggiunti'); if (altri.length) dieta.altri = altri; conti.push(pasti.size + ' pasti');
      }
      if (x.giorni !== undefined) { if (oggetto(x.giorni) && x.giorni.tutti) no('dieta: «tutti» va in pasti'); giorni(x.giorni, 'dieta', (g, l, nome) => { dietaG_[g] = {}; for (const p of l) { const s = slug(p && p.nome), id = FISSI[s] ? FISSI[s][0] : 'p-' + s; if (!FISSI[s] && !(dieta.altri || []).some(y => y.id === id)) no('dieta, ' + nome + ': il pasto «' + (p && p.nome) + '» non è in pasti'); else dietaG_[g][id] = testo(p.cosa, 120, 'dieta, ' + nome); } }); }
      for (const [k, n] of [['supplementi', 'Supplements'], ['info', 'Info']]) if (x[k] !== undefined) { const l = Array.isArray(x[k]) ? x[k] : (no('dieta: ' + k + ' deve essere un elenco'), []); schD[n] = { es: l.map(r => [testo(r && r[0], 60, n), testo(r && r[1], 60, n), [], '']), rec: '' }; if (!l.length) delete schD[n]; conti.push(l.length + ' righe in ' + n); }
      passi.push(() => { tstore.dieta = validDieta(dieta); tstore.schede = schD; PV.dietaG = dietaG_; });
    }

    /* ---- i workout: una scheda con lo stesso nome si sostituisce, le altre restano nell'editor */
    let wk = null;
    if (d.workout !== undefined) {
      const x = oggetto(d.workout) ? d.workout : (no('workout: forma sbagliata'), {}); wk = C(WK.valida(tstore.wk)); for (const k in x) if (['schede', 'giorni', 'esercizi'].indexOf(k) < 0) no('workout: voce sconosciuta «' + k + '»');
      const nuovi = Array.isArray(x.esercizi) ? x.esercizi : []; let ns = 0;
      for (const r of nuovi) { const n = testo(r && r.nome, 60, 'esercizio'), t = testo(r && r.descrizione, 4000, 'esercizio ' + n); if (!n || !t) { no('workout: in esercizi servono nome e descrizione'); continue; } if (!wk.libreria.some(y => WK.normEs(y[0]) === WK.normEs(n))) wk.libreria.push([n, '', [], t, '']); }
      const noti = new Set(wk.libreria.map(r => WK.normEs(r[0]))), fuori = new Set();
      if (x.schede !== undefined && !oggetto(x.schede)) no('workout: schede deve avere un nome per ogni workout'); else for (const n0 in x.schede || {}) {
        const n = testo(n0, 60, 'workout'), v = x.schede[n0] || {}, righe = Array.isArray(v) ? v : v.righe, es = [], tipi = {}; if (!n || n.indexOf('__') === 0) { no('workout: nome non valido «' + n0 + '»'); continue; } if (!Array.isArray(righe) || !righe.length) { no('workout ' + n + ': mancano le righe'); continue; }
        for (const r of righe) { const nome = testo(r && r.nome, 60, 'workout ' + n); if (!nome) { no('workout ' + n + ': una riga senza nome'); continue; } const via = (Array.isArray(r.gruppo) ? r.gruppo : r.gruppo ? [r.gruppo] : []).map(y => testo(y, 40, 'gruppo in ' + n)); if (via.length > 4) no('workout ' + n + ': più di 4 gruppi uno dentro l\'altro'); es.push([nome, testo(r.quanto, 60, n + ', ' + nome), via, testo(r.nota, 4000, n + ', ' + nome), '']); if (!noti.has(WK.normEs(nome))) fuori.add(nome); }
        for (const t in v.tipi || {}) { const via = es.map(r => r[2]).find(y => y[y.length - 1] === t), q = WK.validTipo(v.tipi[t]); if (!via || !q) no('workout ' + n + ': tipo del gruppo «' + t + '» non valido'); else tipi[JSON.stringify(via)] = q; }
        wk.schede[n] = { es: es, rec: testo(v.recupero, 60, n) }; if (Object.keys(tipi).length) wk.schede[n].tipi = tipi; ns++;
      }
      if (x.giorni !== undefined) giorni(x.giorni, 'workout', (g, l, nome) => { if (l.length > 2) no('workout, ' + nome + ': al massimo due al giorno'); const a = l.map(n => { const k = Object.keys(wk.schede).find(y => WK.normEs(y) === WK.normEs(n)); if (!k) no('workout, ' + nome + ': «' + n + '» non ha una scheda'); return k || ''; }); wk.workout[g] = a; wk.conti[g] = a.length; });
      if (fuori.size) avv.push('Esercizi che non sono in libreria: ' + [...fuori].join(', ')); conti.push(ns + ' workout'); wk = WK.valida(wk);
      passi.push(() => { tstore.wk = C(wk); tstore.wkPub = C(wk); });
    }

    /* ---- la checklist: i giorni scritti nel file si sostituiscono, gli altri restano. Un punto con lo stesso nome (o con
       lo stesso id) resta quello di prima, con le sue spunte */
    const week = C(settimana()), nuoviP = new Set();
    if (d.checklist !== undefined) {
      const era = week.sess.concat(GW_ROUTINE.week.sess).map(x => [slug(x.t), idS(x)]), vecchi = new Set(week.sess.map(idS)), base = week.cats, cat = t => { const [id, n, col] = TIPI[t]; if (!id) return ''; const c = base.find(y => norma(y.name) === norma(n)); if (c) return c.id; base.push({ id: id, name: n, color: col }); return id; }; let quanti = 0;
      giorni(d.checklist, 'checklist', (g, l, nome) => {
        week.sess = week.sess.filter(x => x.day !== g); const presi = new Set(); let s = 0; if (!l.length) avv.push('Checklist, ' + nome + ': vuota');
        for (const p of l) {
          const n = testo(p && p.nome, 80, 'checklist, ' + nome), dove = nome + ', ' + n; if (!slug(n)) { no('checklist, ' + nome + ': un punto senza nome'); continue; } for (const k in p) if (['nome', 'da', 'a', 'tipo', 'righe', 'id', 'pasto'].indexOf(k) < 0) no(dove + ': voce sconosciuta «' + k + '»');
          const t = p.tipo || 'altro'; if (!Object.prototype.hasOwnProperty.call(TIPI, t)) { no(dove + ': tipo sconosciuto «' + t + '»'); continue; }
          const da = ora(p.da, dove), linea = p.a == null, a = linea ? da : ora(p.a, dove); if (!linea && a <= da) no(dove + ': finisce prima di cominciare (oltre mezzanotte si ferma alle 24:00)'); if (da >= 1440) no(dove + ': comincia oltre le 24:00');
          if (linea && (t === 'lavoro' || t === 'workout')) no(dove + ': manca l\'ora di fine');
          let id = p.id ? String(p.id) : (era.find(y => y[0] === slug(n)) || [])[1] || slug(n); if (!/^[\w-]{2,40}$/.test(id)) no(dove + ': id non valido'); const id0 = id; for (let i = 2; presi.has(id); i++) id = id0 + '-' + i; presi.add(id);
          const righe = (Array.isArray(p.righe) ? p.righe : p.righe ? (no(dove + ': righe deve essere un elenco'), []) : []).map(r => String(r).replace(/\s*\n\s*/g, ' ').trim()).filter(Boolean); if (new Set(righe).size < righe.length) no(dove + ': due righe uguali'); if (righe.join('\n').length > 4000) no(dove + ': righe troppo lunghe');
          const x = { id: id + '~' + g + '-' + newId(), day: g, da: da, a: a, t: n, cat: cat(t), nota: righe.join('\n'), linea: linea, group: 'g-' + id, tid: id, g: t === 'lavoro' ? s++ : null };
          /* il pasto: quello detto nel file, o quello con lo stesso nome */
          const sp = slug(p.pasto || n), q = pasti.get(sp) || (FISSI[sp] && { pasto: FISSI[sp][1] }) || ((dieta.altri || []).some(y => y.id === 'p-' + sp) && { pasto: 'p-' + sp }); if (q) x.pasto = q.pasto; else if (p.pasto) no(dove + ': il pasto «' + p.pasto + '» non è nella dieta');
          week.sess.push(x); quanti++; if (!vecchi.has(id)) nuoviP.add(id);
        }
      });
      const v = validWeek(week); if (!v || v.sess.length !== week.sess.length) no('checklist: non si riesce a leggere'); const ini = Math.min(...week.sess.map(x => x.da)), fine = Math.max(...week.sess.map(x => x.a));
      if (v && !err.length) {
        if (v.sess.length) { v.settings.startHour = Math.min(v.settings.startHour, Math.floor(ini / 60)); v.settings.endHour = Math.max(v.settings.endHour, Math.min(24, Math.ceil(fine / 60))); }
        /* il nome di un punto decide anche come si comporta: si guarda che ognuno sia quello che dice il file */
        G.forEach((nome, g) => { for (const t of tappeDaSettimana(v, g)) { const x = v.sess.find(y => y.id === t.sid), c = (v.cats.find(y => y.id === x.cat) || {}).name; if (c === 'Lavoro' && t.gws == null) no(nome + ', ' + x.t + ': col nome che ha non prende le task, va cambiato'); if (c === 'Workout' && t.slot == null) avv.push(nome + ', ' + x.t + ': è il terzo workout, resta senza scheda'); } });
        conti.unshift(quanti + ' punti'); passi.push(() => { tstore.routine.week = v; for (const id of nuoviP) PV.dal[id] = PV.dal[id] || oggiK(); });
      }
    }
    if (d.redlines !== undefined) { const l = (Array.isArray(d.redlines) ? d.redlines : (no('redlines: serve un elenco'), [])).map(x => testo(x, 200, 'redlines')).filter(Boolean); conti.push(l.length + ' Red Lines'); passi.push(() => { PV.rosse = l; }); }
    if (d.clienti !== undefined) {
      const mio = CLIENTI.map(c => Object.assign({}, c)); let nc = 0;
      for (const c of Array.isArray(d.clienti) ? d.clienti : (no('clienti: serve un elenco'), [])) {
        const n = testo(c && c.nome, 60, 'cliente'), tag = testo(c && c.tag, 30, 'cliente ' + n), s = slug(n); if (!s) { no('clienti: uno senza nome'); continue; } if (mio.some(x => norma(x.nome) === norma(n))) continue;
        let id = 'cl-' + s; for (let i = 2; mio.some(x => x.id === id); i++) id = 'cl-' + s + '-' + i; mio.push(tag ? { id: id, nome: n, tag: tag } : { id: id, nome: n }); nc++;
      }
      conti.push(nc + ' clienti nuovi'); passi.push(() => { applicaClienti(mio); tstore.clienti = mio; });
    }
    /* quello che si vede solo mettendo insieme le parti */
    if (!err.length && (d.checklist !== undefined || wk)) G.forEach((nome, g) => { const w = wk || tstore.wk, n = tappeDaSettimana(validWeek(week), g).filter(t => t.slot != null).length, m = (w.workout[g] || []).slice(0, w.conti[g]).filter(Boolean).length; if (m > n) avv.push(nome + ': ' + m + ' workout ma ' + n + ' punti workout nella checklist'); });
    for (const p of pasti.values()) if (p.ora != null && FISSI[slug(p.nome)]) { const t = week.sess.filter(x => x.pasto === p.pasto || (!x.pasto && pastoDaNome(x.t, x.da) === p.pasto)); if (!t.length) avv.push('Pasto ' + p.nome + ': senza un punto nella checklist mostra un\'ora fissa, non ' + oraDa(p.ora)); else if (t.some(x => x.da !== p.ora)) avv.push('Pasto ' + p.nome + ': ' + oraDa(p.ora) + ' nella dieta, ' + [...new Set(t.map(x => oraDa(x.da)))].join(' e ') + ' nella checklist'); }
    if (!passi.length && !err.length) no('Il file è vuoto');
    return { errori: err, avvisi: avv, conti: conti, fai: err.length ? null : () => { for (const f of passi) f(); } };
  };

  window.caricaPiano = testo => {
    if (!token || !chiave || !PV.mod.vera) return { errori: ['Prima metti le tue chiavi'], avvisi: [], conti: [] };
    let d; try { d = JSON.parse(String(testo).replace(/^\ufeff/, '')); } catch (e) { return { errori: ['Il file non si legge'], avvisi: [], conti: [] }; }
    const r = leggiPiano(d); if (!r.fai) return r;
    const f = foto(); r.fai(); settimanaCambiata(); prCache = {}; touch(); salvaPV(); tutto(); render(); paintDrawer(); paintRosse(true); wkRicarica(); annullabile('Caricato: ' + r.conti.join(', '), f); return r;
  };

  /* la pagina si ridisegna dopo un caricamento: quello che e' successo si tiene qui */
  let detto = '';
  window.caricaImp = c => {
    const r = el('div', 'imp'), q = el('input'), m = el('p', 'commento-lab', detto); q.type = 'file'; q.hidden = true; m.id = 'caricaDetto'; m.hidden = !detto; m.style.whiteSpace = 'pre-line';
    q.setAttribute('aria-label', 'File con checklist, workout e dieta');
    q.addEventListener('change', async () => {
      const x = q.files[0]; q.value = ''; if (!x) return; const n = caricaPiano(await x.text());
      detto = n.errori.length ? 'Non caricato.\n' + n.errori.slice(0, 6).join('\n') : ['Caricato: ' + n.conti.join(', ')].concat(n.avvisi).join('\n');
      const v = $('caricaDetto'); if (v) { v.textContent = detto; v.hidden = false; }
    });
    r.appendChild(el('span', null, 'Checklist, workout e dieta')); r.appendChild(q); r.appendChild(bt('pb', 'Carica un file', () => q.click())); c.appendChild(r); c.appendChild(m);
  };
})();
