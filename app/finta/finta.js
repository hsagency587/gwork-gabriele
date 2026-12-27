/* Dati finti, solo per guardare la copia in locale. Lo aggiunge alla pagina `apri-finta.py`: nell'app non c'e' nessun
   richiamo a questo file. Da qui non esce niente: GitHub e' finto e sta in questo browser, ogni altro indirizzo e' chiuso.
   Tutti i nomi sono inventati. Per ripartire da capo: http://127.0.0.1:8791/?daccapo */
(() => {
  if (!/^(127\.0\.0\.1|localhost)$/.test(location.hostname)) return;
  if (/[?&]daccapo\b/.test(location.search)) { localStorage.clear(); try { indexedDB.deleteDatabase('gwgab-wk-video'); } catch (e) { /* niente */ } history.replaceState(null, '', location.pathname); }
  const LS = (k, v) => { if (!localStorage.getItem(k)) localStorage.setItem(k, v); };
  LS('gwgab-token-v1', 'finta'); LS('gwgab-chiave-v1', 'finta');

  /* ---- il GitHub finto ---- */
  const vera = window.fetch.bind(window), D = 'finta-deposito', leggi = () => { try { return JSON.parse(localStorage.getItem(D)) || {}; } catch (e) { return {}; } };
  const di = (stato, corpo) => new Response(typeof corpo === 'string' ? corpo : JSON.stringify(corpo), { status: stato });
  const due = n => String(n).padStart(2, '0'), giorno = n => { const d = new Date(); d.setDate(d.getDate() + n); return d.getFullYear() + '-' + due(d.getMonth() + 1) + '-' + due(d.getDate()); };
  const calendario = () => {
    const days = {}, ev = (n, da, a, t, x) => days[giorno(n)].push({ id: 'finto-' + giorno(n) + da, title: t, start: giorno(n) + 'T' + da + ':00', end: giorno(n) + 'T' + a + ':00', description: x || '' });
    for (let n = -14; n <= 30; n++) days[giorno(n)] = [];
    ev(-1, '10:00', '11:00', 'Call con Studio Betulla'); ev(0, '10:00', '10:45', 'Call con Studio Betulla', 'Rivedere la home nuova'); ev(0, '15:30', '16:00', 'Commercialista'); ev(1, '09:30', '10:30', 'Sales call Officina Prisma'); ev(2, '16:00', '17:00', 'Call Pizzeria Tre Lune'); ev(5, '11:00', '12:00', 'Incontro Forno Aurora');
    return { generatedAt: giorno(0), days: days };
  };
  window.fetch = async (r, o) => {
    const q = r instanceof Request ? r : null, u = new URL(q ? q.url : r, location.href), met = ((o && o.method) || (q && q.method) || 'GET').toUpperCase();
    if (u.origin === location.origin || /^(blob|data):$/.test(u.protocol)) return vera(r, o);
    if (/\/dati\/calendar\.json$/.test(u.pathname)) return di(200, calendario());
    if (/\/actions\/workflows\//.test(u.pathname)) return di(200, { workflow_runs: [{ status: 'completed', conclusion: 'success', created_at: new Date().toISOString(), updated_at: new Date().toISOString(), run_started_at: new Date().toISOString() }] });
    const m = u.hostname === 'api.github.com' && /\/contents\/([\w-]+\.json)$/.exec(u.pathname);
    if (m) {
      const p = leggi(), x = p[m[1]];
      if (met !== 'PUT') return x ? di(200, { sha: x.sha, content: x.c }) : di(404, {});
      const b = JSON.parse(o.body); if (x && b.sha !== x.sha) return di(409, {});
      p[m[1]] = { sha: 'f' + Date.now().toString(16) + Math.random().toString(16).slice(2, 10), c: b.content }; localStorage.setItem(D, JSON.stringify(p));
      return di(200, { content: { sha: p[m[1]].sha } });
    }
    return di(404, {});
  };
  if (navigator.serviceWorker) navigator.serviceWorker.register = () => Promise.reject(new Error('finta'));
  { const p = leggi(); if (!p['tasks.json']) { p['tasks.json'] = { sha: 'f0', c: btoa('{"tasks":[]}') }; localStorage.setItem(D, JSON.stringify(p)); } }

  /* ---- la prima volta: si riempie passando dalle funzioni dell'app ---- */
  const PIANO = {
    gwork: 1,
    checklist: {
      tutti: [
        { nome: 'Routine mattutina', da: '6:30', a: '7:15', tipo: 'routine', righe: ['Letto rifatto', 'Acqua', 'Doccia fredda'] }, { nome: 'Colazione', da: '7:15', a: '7:30', tipo: 'cibo' },
        { nome: 'Golden Hour', da: '7:30', a: '11:00', tipo: 'lavoro' }, { nome: 'Snack', da: '11:00', tipo: 'cibo' }, { nome: 'Primo workout', da: '12:00', a: '13:00', tipo: 'workout' },
        { nome: 'Pranzo', da: '13:00', a: '14:00', tipo: 'cibo' }, { nome: 'G-Work Session 2', da: '14:00', a: '17:00', tipo: 'lavoro', righe: ['Mail', 'Messaggi ai clienti'] },
        { nome: 'G-Work Session 3', da: '17:00', a: '19:00', tipo: 'lavoro' }, { nome: 'Secondo workout', da: '19:00', a: '19:45', tipo: 'workout' }, { nome: 'Cena', da: '20:00', a: '20:30', tipo: 'cibo' },
        { nome: 'Routine serale', da: '21:30', a: '22:30', tipo: 'routine', righe: ['Resoconto', 'Telefono via'] }
      ]
    },
    workout: {
      schede: {
        Gambe: { recupero: "2'", righe: [{ nome: 'Squat', quanto: '4x8' }, { nome: 'Affondi', quanto: '3x12' }, { nome: 'Plank', quanto: '20"', gruppo: 'Core' }, { nome: 'Crunch', quanto: '20"', gruppo: 'Core' }], tipi: { Core: { t: 'tabata', l: 20, r: 10, g: 8 } } },
        Spinta: { recupero: "90\"", righe: [{ nome: 'Panca piana', quanto: '4x8' }, { nome: 'Lento avanti', quanto: '3x10' }, { nome: 'Dip', quanto: '3x10' }] },
        Tirata: { recupero: "90\"", righe: [{ nome: 'Trazioni', quanto: '4x6' }, { nome: 'Rematore', quanto: '4x10' }, { nome: 'Curl', quanto: '3x12' }] },
        Corsa: { righe: [{ nome: 'Corsa', quanto: "30'", nota: 'piano' }] }, Stretching: { righe: [{ nome: 'Schiena', quanto: "5'" }, { nome: 'Gambe', quanto: "5'" }] }
      },
      giorni: { lunedi: ['Gambe', 'Stretching'], martedi: ['Spinta', 'Corsa'], mercoledi: ['Tirata', 'Stretching'], giovedi: ['Gambe', 'Corsa'], venerdi: ['Spinta', 'Stretching'], sabato: ['Tirata', 'Corsa'], domenica: ['Corsa', 'Stretching'] }
    },
    dieta: { pasti: [{ nome: 'Colazione', ora: '7:15', cosa: 'Yogurt, avena e frutti di bosco' }, { nome: 'Snack', ora: '11:00', cosa: 'Mela e mandorle' }, { nome: 'Pranzo', cosa: 'Riso, pollo e zucchine' }, { nome: 'Cena', cosa: 'Salmone e verdure' }], giorni: { domenica: [{ nome: 'Pranzo', cosa: 'Lasagne' }] }, supplementi: [['Creatina', '5 g'], ['Magnesio', 'la sera']], info: [['Caffè', 'entro le 15:00'], ['Acqua', '3 litri']] },
    redlines: ['Niente telefono a letto', 'Niente zuccheri', 'Mai saltare due workout', 'Niente schermo dopo le 22'],
    clienti: [{ nome: 'Studio Betulla', tag: 'Sito' }, { nome: 'Pizzeria Tre Lune', tag: 'Maps' }, { nome: 'Officina Prisma', tag: 'Ads' }, { nome: 'Forno Aurora', tag: 'Video' }]
  };
  function semina() {
    const r = caricaPiano(JSON.stringify(PIANO)); if (r.errori.length) return console.warn('Dati finti: ' + r.errori.join(' · '));
    nuovoCliente('Bottega Digitale', true); nascondiUndo();
    const cl = n => (CLIENTI.find(c => c.nome === n) || {}).id || null, o = oggiK(), task = (nome, rank, c, g, gws, desc) => { const x = validTask({ id: newId() + Math.random().toString(36).slice(2, 6), nome: nome, rank: rank, cliente: cl(c), giorno: g == null ? null : kPiu(o, g), gws: gws == null ? null : [gws], desc: desc || '', creata: new Date().toISOString() }); tstore.tasks.push(x); return x; };
    /* i punti valgono anche nei giorni passati: se no lo storico sarebbe vuoto */
    for (const k in PV.dal) PV.dal[k] = kPiu(o, -30); prCache = {};
    const f = [task('Bozza della home', 'A', 'Studio Betulla', 0, 0, 'Prima schermata, servizi e contatti.'), task('Preparare la proposta', 'A', 'Officina Prisma', 0, 0), task('Post di domani', 'B', 'Bottega Digitale', 0, 1), task('Foto nuove sulla scheda', 'B', 'Pizzeria Tre Lune', 0, 1), task('Sistemare le fatture', 'C', '', 0, 2)];
    task('Montare il video del forno', 'A', 'Forno Aurora', 1, 0); task('Controllo degli annunci', 'B', 'Officina Prisma', 1, 1); task('Report di Maps', 'A', 'Pizzeria Tre Lune', 2, 0);
    task('Testi della pagina servizi', 'A', 'Studio Betulla'); task('Raccogliere le recensioni', 'B', 'Pizzeria Tre Lune'); task('Nuovo titolo per l\'annuncio', 'B', 'Officina Prisma'); task('Copione del secondo video', 'C', 'Forno Aurora'); task('Rinnovare il dominio', 'A', ''); task('Leggere il libro sulla vendita', 'C', ''); task('Ordinare la scrivania', 'C', '');
    for (let n = -13; n < 0; n++) { const k = kPiu(o, n), l = routineFor(k); l.forEach((t, i) => { if (n % 3 === 0 || (i * 7 + n * n) % 5) { checks[k] = checks[k] || {}; checks[k][t.id] = true; } }); }
    for (const [n, t] of [[-1, 'Finita la bozza e mandata. Il pomeriggio più lento.'], [-2, 'Giornata piena: due call e la proposta scritta.']]) PV.pareri[kPiu(o, n)] = t;
    PV.rapporti[kPiu(o, -1)] = { golden: 'Scritta la struttura della home, sistemati i testi del menu.' };
    { const l = routineFor(o), ora = new Date().getHours() * 60 + new Date().getMinutes(); l.forEach((t, i) => { if (l[i + 1] && l[i + 1].da <= ora) { checks[o] = checks[o] || {}; checks[o][t.id] = true; } }); }
    PV.storie = [{ id: newId(), titolo: 'La prima vendita', testo: 'Il primo cliente l\'ho trovato in palestra, parlando di tutt\'altro.' }, { id: newId(), titolo: 'Il treno perso', testo: 'Ho perso il treno e in stazione ho scritto metà della proposta.' }, { id: newId(), titolo: 'Il consiglio del nonno', testo: 'Prima si ascolta, poi si parla.' }];
    writeStore(CHECKS_KEY, checks); settimanaCambiata(); caricaEventi(); touch(); salvaPV(); tutto(); render(); paintDrawer(); nascondiUndo(); wkRicarica();
  }
  window.addEventListener('load', () => { const t = setInterval(() => { if (typeof caricaPiano !== 'function' || !PV.mod.vera) return; clearInterval(t); if (localStorage.getItem('finta-seme')) return; localStorage.setItem('finta-seme', '1'); semina(); }, 150); });
})();
