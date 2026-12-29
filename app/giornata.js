'use strict';
/* G Work: la giornata a checklist, il campo unico, storico, storie, settimana e widget.
   Gira dopo app.js e ne sostituisce i pezzi della giornata. Qui le frasi si capiscono a regole fisse:
   nell'app vera, con la chiave, le capisce un modello di Anthropic (voce.js). */

/* il Check visibilita' nella scheda del cliente: qui e' acceso. Vale per tutto: la scheda, il
   report da copiare e la procedura. Quello gia' scritto resta e si legge nello Storico (Simone, 27 dicembre 2026) */
const CHECK_VIS = true;

/* ---------------------------------------------------------------- memoria --- */
const PVK = window.PROVA ? 'prova-pv' : 'gwgab-pv-v1', BOZZAK = window.PROVA ? 'prova-bozza' : 'gwgab-bozza-v1';
function normaPV(p) {
  for (const k of ['date', 'giovedi', 'rapporti', 'esiti', 'tolte', 'orari', 'piani', 'spenti', 'fermi', 'serie', 'evst', 'chiusi', 'ordine', 'dal', 'auto', 'pareri', 'pareriS', 'revDom', 'nomiO', 'cancl', 'giornate', 'forme', 'impG', 'rosseG', 'rosseL', 'rosseV', 'mieRev']) p[k] = p[k] || {};
  for (const k of ['eventi', 'storie', 'gioWC']) p[k] = p[k] || [];
  p.mod = p.mod || {};                 /* le scelte delle Impostazioni */
  /* le due versioni di un giorno: `ver` ha il nome della seconda per giorno della settimana, `gioWC` i suoi punti (con `day`),
     `giovedi` le date in cui vale. La prima e' stata il giovedi' con Wing Chun, senza terza sessione */
  if (!p.ver) {
    p.ver = {};
    if (!p.mod.vera && p.gioWC.some(x => x.tid === 's3')) { p.gioWC = p.gioWC.filter(x => x.tid !== 's3'); for (const x of p.gioWC) if (x.tid === 's2') x.a = 1050; }
  }
  for (const x of p.gioWC) if (!Number.isInteger(x.day)) x.day = 4;
  return p;
}
let PV = normaPV(readStore(PVK));
window.altezzaSchede = () => (Number.isFinite(PV.mod.alt) ? Math.max(0, Math.min(100, PV.mod.alt)) : 50);      /* «Altezza schede»: ognuno ha la sua, sta coi suoi dati */
const salvaPV = () => { writeStore(PVK, PV); prCache = {}; };
/* quello che scrivo a mano in un campo che si salva da solo resta, anche se poi annullo una cosa fatta prima di scriverlo */
let manoN = 0; const mano = new Map();
const foto = () => JSON.stringify({ t: tstore, c: checks, p: PV, a: archivio, m: mancate, h: chiaroOra() ? 'light' : 'dark', n: manoN });
const salvaArch = () => { writeStore(ARCHIVIO_KEY, archivio); writeStore(MANCATE_KEY, mancate); };
/* tornando indietro, quello che so del file online resta quello di adesso: se le task non sono piu' quelle gia' mandate, si rimandano */
function statoDa(f) {
  const v = JSON.parse(f), ora = tstore; repVisti.clear();
  tstore = v.t; checks = v.c; PV = v.p; archivio = v.a; mancate = v.m; for (const x of mano.values()) if (x.n > (v.n || 0)) x.fai(); applicaClienti(tstore.clienti);
  tstore.sha = ora.sha; tstore.known = ora.known; tstore.dirty = !!ora.dirty || !sameDati(ora, tstore); prCache = {}; settimanaCambiata(); caricaEventi();
  if (v.h && (v.h === 'light') !== chiaroOra()) FAI.tema(v.h === 'light');
}
/* le task cambiate vanno online, non solo su questo apparecchio: si confronta con l'ultima copia salvata qui */
const salvaT = () => (tstore.dirty || !sameDati(readStore(TASKS_KEY), tstore) ? touch() : saveLocal());
function rimetti(f) { statoDa(f); paintMod(); salvaT(); salvaArch(); writeStore(CHECKS_KEY, checks); salvaPV(); tutto(); wkRicarica(); }
function annullabile(t, f) { mostraUndo(t, () => rimetti(f)); $('undo').querySelector('.undob').textContent = 'Annulla'; }
/* mentre si trascina una riga non si ridisegna: si aspetta che finisca */
let tirando = false, rimandato = false;
function tutto() {
  if (tirando || (document.activeElement && document.activeElement.closest('.chv'))) { rimandato = true; return; }
  render(); paintDrawer(); if ($('wdrawer').classList.contains('open')) paintW(); if (pagina) { if (scrivo()) { fermo = true; allinea(); } else { fermo = false; PAGINE[pagina.n](pagina.a); } } if (stb) disSotto();
}
/* mentre scrivo in un campo che si salva da solo la pagina non si ridisegna sotto le mani: lo fa appena ne esco, e mai fra
   quando premo un tasto e quando lo lascio. Se intanto quel testo e' cambiato da un'altra parte, il campo si aggiorna */
let fermo = false, giu = false;
const scrivo = () => !!(document.activeElement && document.activeElement.closest('[data-scrive]'));
function allinea() {
  for (const x of document.querySelectorAll('[data-scrive]')) {
    const v = x.leggi(); if ((x.value.trim() ? x.value : '') === v) continue;
    const a = x.selectionStart, z = x === document.activeElement; x.value = v; if (z) x.setSelectionRange(Math.min(a, v.length), Math.min(a, v.length));
  }
}
function riprendi() { if (fermo && !giu && !scrivo()) { fermo = false; tutto(); } }
for (const [e, v] of [['pointerdown', true], ['pointerup', false], ['pointercancel', false]]) window.addEventListener(e, () => { if (v) giu = true; else setTimeout(() => { giu = false; riprendi(); }); }, true);
document.addEventListener('focusout', e => { if (e.target.closest && e.target.closest('[data-scrive]')) setTimeout(riprendi); });
/* un campo che si salva a ogni lettera, com'e' scritto. `chi` e' il suo nome: serve ad Annulla per non cancellarlo */
function campoLibero(cls, lab, segna, chi, leggi, metti) {
  const x = el('textarea', cls); x.rows = 1; x.dataset.scrive = chi; x.placeholder = segna; x.setAttribute('aria-label', lab); x.value = leggi(); x.leggi = leggi;
  x.addEventListener('input', () => { const v = x.value.trim() ? x.value : ''; metti(v); mano.set(chi, { n: ++manoN, fai: () => metti(v) }); salvaPV(); });
  return x;
}
/* i miei pareri: `pareri` per giorno, `pareriS` per settimana (sul suo lunedi'). Vuoto = non c'e' */
const mettiPar = (g, k, t) => { if (t.trim()) PV[g][k] = t; else delete PV[g][k]; };
const campoPar = (cls, lab, segna, g, k) => campoLibero(cls, lab, segna, g + k, () => PV[g][k] || '', v => mettiPar(g, k, v));
const suPC = matchMedia('(min-width:1000px)');   /* sul PC: giornata a sinistra, pannello accanto */
const oggiK = () => dayKey(today());
const kPiu = (k, n) => dayKey(shift(new Date(k + 'T00:00:00'), n));
/* le task si mettono fino a due settimane avanti: quanto dura il programma di un cliente (canSchedule, in ritocchi.py) */
const AVANTI = 14, giorniAv = () => Array.from({ length: AVANTI + 1 }, (_, n) => kPiu(oggiK(), n));
const fG = new Intl.DateTimeFormat('it-IT', { weekday: 'long', day: 'numeric', month: 'long' });
const fGc = new Intl.DateTimeFormat('it-IT', { weekday: 'short', day: 'numeric', month: 'short' });
const lungo = k => fG.format(new Date(k + 'T00:00:00'));
const IC = {
  su: '<path d="M12 19V5M6 11l6-6 6 6"/>',
  og: '<path d="M4 11l8-7 8 7v8.5a1.5 1.5 0 0 1-1.5 1.5H15v-6H9v6H5.5A1.5 1.5 0 0 1 4 19.5z"/>', ck: '<rect x="4" y="4" width="16" height="16" rx="4"/><path d="M8.5 12.2l2.5 2.5 4.7-5.2"/>',
  ro: '<path d="M17 3l3.5 3.5L17 10M20 6.5H8A4 4 0 0 0 4 10.5V12M7 21l-3.5-3.5L7 14M4 17.5h12a4 4 0 0 0 4-4V12"/>', gi: '<rect x="4" y="5" width="16" height="15" rx="3"/><path d="M4 10h16M8 3v4M16 3v4"/>',
  se: '<rect x="4" y="5" width="16" height="15" rx="3"/><path d="M4 10h16M9.3 10v10M14.7 10v10M8 3v4M16 3v4"/>', do: '<rect x="4" y="5" width="16" height="15" rx="3"/><path d="M4 10h16M8 3v4M16 3v4M9 15h6M12.5 12.5L15 15l-2.5 2.5"/>',
  rv: '<path d="M5 20V11M12 20V4M19 20v-6"/>', cl: '<circle cx="9" cy="8.5" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0M16 5.2a3.5 3.5 0 0 1 0 6.6M18 14.5a6.5 6.5 0 0 1 3.5 5.5"/>',
  im: '<circle cx="12" cy="12" r="3"/><path d="M12 3.5v2.5M12 18v2.5M3.5 12H6M18 12h2.5M6 6l1.8 1.8M16.2 16.2L18 18M18 6l-1.8 1.8M7.8 16.2L6 18"/>',
  sx: '<path d="M14.5 5.5L8 12l6.5 6.5"/>', dx: '<path d="M9.5 5.5L16 12l-6.5 6.5"/>', al: '<path d="M5.5 12h.01M12 12h.01M18.5 12h.01"/>',
  wo: '<path d="M4 9v6M7 6v12M17 6v12M20 9v6M7 12h10"/>', st: '<circle cx="12" cy="12" r="8"/><path d="M12 7v5l3 2"/>',
  gr: '<path d="M3.5 19.5v-4.6h5.7v-4.7h5.6V5.5h5.7v14z"/>',
  li: '<path d="M5 4h6a2 2 0 0 1 2 2v14a2 2 0 0 0-2-2H5zM19 4h-4a2 2 0 0 0-2 2v14a2 2 0 0 1 2-2h4z"/>',
  pe: '<path d="M4 20l1-4L16 5l3 3L8 19zM14 7l3 3"/>', re: '<path d="M6 3.5h8.5L19 8v12.5H6zM9 10h5M9 13.5h7M9 17h7"/>', pi: '<path d="M12 5v14M5 12h14"/>',
  me: '<circle cx="12" cy="12" r="8"/><path d="M8.5 12h7"/>', ce: '<path d="M4.5 7h15M9.5 7V4.5h5V7M6.5 7l1 13h9l1-13M10.5 11v5M13.5 11v5"/>',
  lu: '<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3z"/>', pa: '<path d="M8 5v14M16 5v14"/>',
  mn: '<rect x="4" y="4" width="6.6" height="6.6" rx="2"/><rect x="13.4" y="4" width="6.6" height="6.6" rx="2"/><rect x="4" y="13.4" width="6.6" height="6.6" rx="2"/><rect x="13.4" y="13.4" width="6.6" height="6.6" rx="2"/>',
  ta: '<path d="M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01"/>'
};
const ico = n => '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">' + IC[n] + '</svg>';
function bt(cls, txt, fn, ic, lab) {
  const b = el('button', cls); b.type = 'button';
  if (ic) b.innerHTML = ico(ic);
  if (txt) b.appendChild(document.createTextNode(txt));
  if (lab) b.setAttribute('aria-label', lab);
  if (fn) b.addEventListener('click', e => { e.stopPropagation(); fn(e); });
  return b;
}

/* ------------------------------------------------- la routine di una data --- */
let prCache = {};
const haWC = k => !!PV.ver[new Date(k + 'T00:00:00').getDay()] && !!PV.giovedi[k], seconda = wd => PV.gioWC.filter(x => x.day === wd);
function reportClienti(k) {
  const n = Math.round((new Date(k + 'T12:00:00') - new Date('2026-12-25T12:00:00')) / 86400000);
  return n >= 0 && n % 14 === 0;
}
/* Il report ai clienti e' una task come le altre: nasce nella Golden Hour di quel venerdi' e il momento glielo da' lui (l’autore,
   25 dicembre 2026: niente avviso in alto). Il nome fisso `report-<giorno>` la fa uguale su telefono e PC; si crea in memoria e
   parte col primo salvataggio, senza accenderne uno. PV.rep ricorda quelle tolte, che non devono tornare. Sparita perche' sono
   arrivati i dati di un altro apparecchio (tstore.sha cambia) non vuol dire tolta: rinasce. In r125 contava come tolta. */
const REPORT = 'Report per i clienti', idRep = k => 'report-' + k, repVisti = new Set(), repNati = new Set(); let repSha;
function guardaReport() { const s = tstore.sha || ''; if (s !== repSha) { repVisti.clear(); repSha = s; } for (const x of tstore.tasks) if (/^report-\d{4}/.test(x.id)) repVisti.add(x.id); }
function mettiReport() {
  if (PV.rep && !PV.rep.v) { for (const k in PV.rep) if (k >= oggiK()) delete PV.rep[k]; PV.rep.v = 1; salvaPV(); }   /* una volta sola: i segni sbagliati di r125 */
  for (const k of giorniAv()) {
    const id = idRep(k); if (!reportClienti(k)) continue;
    if ((PV.rep || {})[k]) { if (repNati.has(id) && findTask(id)) { tstore.tasks = tstore.tasks.filter(x => x.id !== id); repVisti.delete(id); } continue; }   /* tolta sull'altro apparecchio */
    if (findTask(id)) continue;
    if (repVisti.has(id)) { (PV.rep = PV.rep || { v: 1 })[k] = 1; salvaPV(); continue; }
    const l = routineFor(k), t = l.find(x => x.id === 'golden' && lavoro(x)) || l.find(lavoro); if (!t) continue;
    tstore.tasks.unshift({ id: id, nome: REPORT, desc: '', rank: 'A', cliente: null, giorno: k, gws: [t.gws], creata: k + 'T00:00:00.000Z' }); repVisti.add(id); repNati.add(id);
    const v = chiaveNota('golden', REPORT); if (dayChecks(k)[v]) { setCheck(k, id + '@' + t.gws, true); setCheck(k, v, false); }   /* la riga di prima, se era gia' spuntata */
  }
}
/* il primo report era una riga della Golden Hour: nello storico di quel giorno resta cosi' */
const repRiga = k => k === '2026-12-25' && k < oggiK() && !(PV.rep || {})[k] && !findTask(idRep(k)) && ![].concat(archivio[k] || [], mancate[k] || []).some(x => x.nome === REPORT);
/* «report ai clienti nella sessione 2», «sposta il report alle 15»: si sposta quello che c'e', non ne nasce un altro */
const REPDI = /^(?:(?:aggiungi|inserisci|metti|segna|programma|sposta|anticipa|posticipa|rimanda|devo|voglio|fare|faccio|fai|preparo|preparare|mando|mandare|invio|inviare|scrivo|scrivere)\s+)*(?:(?:il|i|un)\s+)?report\s*(?:mensil[ei]\s+)?(?:(?:per\s+i|per|ai|a|dei|di)\s+(?:miei\s+|nostri\s+)?clienti)?$/i;
const eReport = n => REPDI.test(n.trim()) && (/clienti$/i.test(n.trim()) || /^(?:programma|sposta|anticipa|posticipa|rimanda)\s/i.test(n.trim()));
const reportDa = k => { const c = tstore.tasks.filter(x => /^report-\d{4}/.test(x.id) && !x.fatta && !(x.giorno && taskFatta(x, dayChecks(x.giorno)))); return c.find(x => k && x.giorno === k) || c.find(x => !x.giorno) || c.sort((a, b) => (a.giorno < b.giorno ? -1 : 1))[0] || null; };
function azReport(k, pid, ore) {
  const t = reportDa(k); if (!t) return null; const kk = k || t.giorno || oggiK(); if (!canSchedule(kk)) return fuori(t.nome, kk);
  const l = routineFor(kk), dentro = y => lavoro(y) && y.da <= ore.da && ore.da < fineTappa(l, l.indexOf(y)), p = pid ? l.find(y => y.id === pid) : ore ? l.find(dentro) : null, o = ore && (ore.a > ore.da ? { da: ore.da, a: ore.a } : { da: ore.da });
  if (p && lavoro(p) && ore && !dentro(p)) return ko('«' + t.nome + '»: ' + oraT(o) + ' è fuori da ' + nomeTappa(p) + ' (' + orario(l, l.indexOf(p)) + ')');
  const a = { txt: 'Sposto «' + t.nome + '» → ' + (p && lavoro(p) ? nomeTappa(p) + ', ' : '') + quandoP(kk) + (o && p ? ' · ' + oraT(o) : '') };
  if (!p || !lavoro(p)) { a.sel = null; a.kk = k; a.txt += (o && !pid ? ': alle ' + oraDa(o.da) + ' non c\'è una sessione' : '') + ', in quale punto?'; a.scelte = l.filter(lavoro).map(x => [nomeTappa(x), x.id]); }
  a.fai = () => { const x = findTask(t.id), q = puntoDi(kk, a.scelte ? a.sel : p.id); if (!x || !q) return; togliSpunte(x); x.giorno = kk; x.gws = [q.gws]; delete x.fatta; delete PV.ordine[x.id]; if (o && p) PV.orari[x.id] = o; else delete PV.orari[x.id]; };
  return a;
}
routineFor = function (k) {
  const w = settimana();
  if (prCache.w !== w) prCache = { w: w, g: {} };
  if (prCache.g[k]) return prCache.g[k];
  const com = k < oggiK() && (PV.forme || {})[(PV.giornate || {})[k]]; if (com) return (prCache.g[k] = JSON.parse(JSON.stringify(com)));
  const wd = new Date(k + 'T00:00:00').getDay(), d = PV.date[k] || {};
  let l = (haWC(k) ? seconda(wd) : w.sess.filter(x => x.day === wd)).filter(x => (d.via || []).indexOf(x.tid || x.id) < 0 && !(k < PV.dal[x.tid || x.id]))   /* PV.dal: un punto nuovo non tocca i giorni prima */
    .map(x => Object.assign({}, x, (d.cam || {})[x.tid || x.id]));
  l = l.concat((d.agg || []).map(x => Object.assign({ day: wd, cat: '', nota: '' }, x, { day: wd })));
  if (repRiga(k)) for (const x of l) if (x.tid === 'golden') x.nota = ['Report per i clienti', x.nota].filter(Boolean).join('\n');
  const v = tappeDaSettimana({ cats: w.cats, sess: l, settings: w.settings }, wd); for (const x of d.agg || []) if (x.imp) { const t = v.find(y => y.id === x.id); if (t) t.imp = true; }
  return (prCache.g[k] = v);
};
/* Un giorno passato resta com'era, anche se poi cambia la Routine fissa (28 dicembre 2026). La giornata di oggi, con le sue
   sessioni e i suoi orari, si segna ogni volta che cambia; passata la mezzanotte non si tocca piu'. PV.giornate[giorno] dice quale
   forma ha, PV.forme le tiene una volta sola: i giorni uguali non occupano altro posto. Dove manca si calcola come prima. Come per
   le task saltate, aspetta di aver letto i dati dell'altro apparecchio */
function segnaGiornata() {
  if (window.spunteDaLeggere ? window.spunteDaLeggere() : token && chiave) return; let si = false;
  for (let n = 0; n < 7; n++) {
    const k = kPiu(oggiK(), -n); if (n && PV.forme[PV.giornate[k]]) continue; const f = JSON.stringify(routineFor(k)); let h = 5381; for (let i = 0; i < f.length; i++) h = (h * 33 ^ f.charCodeAt(i)) >>> 0;
    const id = h.toString(36) + f.length.toString(36); if (PV.giornate[k] === id && PV.forme[id]) continue; PV.giornate[k] = id; PV.forme[id] = JSON.parse(f); si = true;
  }
  /* il file di Google tiene solo da ieri in avanti: gli impegni di quel giorno si ricordano qui, e li rimette caricaEventi */
  if (cal && cal.days && !window.PROVA) for (const n of [0, 1]) { const k = kPiu(oggiK(), -n); if (!isCovered(k) || (n && PV.impG[k])) continue; const v = cal.days[k].filter(e => !e.mio); if (JSON.stringify(v) !== JSON.stringify(PV.impG[k] || [])) { PV.impG[k] = JSON.parse(JSON.stringify(v)); si = true; } }
  if (!si) return; const usate = new Set(Object.values(PV.giornate)); for (const id in PV.forme) if (!usate.has(id)) delete PV.forme[id]; salvaPV();
}
const puntoDi = (k, id) => routineFor(k).find(t => t.id === id);
const lavoro = t => t.gws != null;
/* un impegno aggiunto a un giorno (il riquadro blu) tiene le task come una sessione, ma non ha il rapporto. `vuoleRap` = Golden Hour e
   G Work, quelle col rapporto */
const vuoleRap = t => lavoro(t) && !t.imp;
const allena = t => t.slot != null || t.id === 'wc';
/* dove si puo' fare il resoconto: sessioni, workout e i punti con le loro righe (le routine) */
const conRap = t => !t.imp && (lavoro(t) || allena(t) || !!t.nota);
/* MED (Minimum Effective Dose): quando manca il tempo o si e' stanchi prende il posto del workout, solo per quel giorno.
   PV.med[giorno][0] il primo workout, [1] il secondo. Sono solo nomi: non hanno esercizi loro. */
const MED = GW_IO.med;
const medDi = (k, slot) => (slot != null && ((PV.med || {})[k] || {})[slot ? 1 : 0]) || '';
/* Il workout di quel punto. Senza Wing Chun, il giovedi' non prende il nome «Wing chun» dal piano. */
function workoutQui(k, t) {
  const med = medDi(k, t.slot); if (med) return med;
  const w0 = PV.mod.wkPrima, n = t.slot != null ? (w0 && k < w0.al ? WK.workoutDi(w0, k, t.slot) : workoutDi(k, t.slot)) || '' : '';   /* i giorni prima della settimana nuova tengono i nomi di allora */
  /* un nome scritto da lui nell'editor vale piu' di quello del piano */
  return (/wing\s*chun/i.test(n) && t.id !== 'wc') || !/^((primo|secondo|terzo|first|second)\s+)?(workout|allenamento)( \d)?$/i.test(nomeTappa(t).trim()) ? '' : n;
}
/* Con la spunta accesa («Nome del workout nella giornata») il punto si chiama come il workout. */
/* Lo stesso con la dieta («Mostra nella giornata»): al posto di «Pranzo» si legge cosa si mangia. */
/* La dieta puo' avere un giorno diverso (il martedi'): PV.dietaG[giorno della settimana][pasto]. Quello che li' non c'e' vale
   come gli altri giorni; vuoto = quel giorno quel pasto non c'e'. */
const dietaG = wd => (PV.dietaG && PV.dietaG[wd]) || null;
const cibo = (id, wd) => { const v = dietaG(wd); return v && id in v ? v[id] : tstore.dieta[id] || ''; };
const mettiCibo = (id, v, wd) => { const d = dietaG(wd); if (d && id in d) d[id] = v; else tstore.dieta[id] = v; };
infoDi = function (t, k) { const p = t.pasto && mostra.d && tuttiPasti().find(v => v.pasto === t.pasto); return p ? cibo(p.id, wdDi(k || viewKey)) : ''; };
Object.assign(PASTI[0], { nome: 'Snack', t: '11:15 | Morning snack' }); Object.assign(PASTI[2], { nome: 'Snack 2', t: '17:15 | Afternoon snack' });
const visto = (k, t) => medDi(k, t.slot) || (mostra.w && t.id !== 'wc' && workoutQui(k, t)) || infoDi(t, k).replace(/\s*\n\s*/g, ', ').trim() || nomeTappa(t);
schedaDi = (t, k) => medDi(k || viewKey, t.slot) || (t.slot != null && mostra.w && t.id !== 'wc' ? workoutQui(k || viewKey, t) : '');
/* quale versione vale quel giorno. Se manca una sessione, le sue task passano a quella prima */
function giovediWC(k, si) {
  PV.giovedi[k] = si; prCache = {};
  const c = routineFor(k).map(t => t.gws).filter(g => g != null).sort((a, b) => a - b);
  if (si && c.length) for (const x of tstore.tasks) if (x.giorno === k && !x.evento && gwsDi(x.gws).some(g => c.indexOf(g) < 0)) x.gws = [...new Set(gwsDi(x.gws).map(g => c.indexOf(g) >= 0 ? g : c.filter(y => y < g).pop() ?? c[0]))];
}
tappaState = (t, c) => ({ total: 1, done: c[t.id] ? 1 : 0 });
/* Ora i giorni passati si leggono dalle spunte; un evento sta solo sotto il punto in cui comincia. */
const _gruppi = groupEvents;
groupEvents = k => _gruppi(k).map((l, i) => l.filter(e => e.fascia === i).map(e => Object.assign({}, e, { id: e.evId })));

/* il punto di adesso: quello in corso, o il prossimo se si e' in un'ora libera */
function adesso() {
  const k = oggiK(), l = routineFor(k), d = new Date(), m = d.getHours() * 60 + d.getMinutes();
  let i = l.findIndex((t, j) => !t.linea && m >= t.da && m < fineTappa(l, j));
  if (i < 0) i = l.findIndex(t => !t.linea && t.da > m);
  return i < 0 ? null : l[i].id;
}

/* ------------------------------------------------------------ la checklist --- */
let aperti = {}, stb = null;
const eAperto = (k, id) => (k + id in aperti ? aperti[k + id] : k === oggiK() && id === adesso());
/* spuntare a mano una sessione o una routine vuol dire «ho fatto tutto»: si barra tutto quello che ha dentro, senza resoconto.
   Togliendo la spunta torna com'era prima. Un appuntamento segnato saltato resta saltato */
function spuntaPunto(k, t, on) {
  const l = routineFor(k), i = l.findIndex(x => x.id === t.id); setCheck(k, t.id, on); if (i < 0 || (allena(t) && !t.imp) || !isEditable(k)) return;
  const d = PV.auto[k] = PV.auto[k] || {};
  if (on) {
    const c = dayChecks(k), ch = childrenOf(k)[i], v = inVista(k, t).map(r => chiaveNota(t.id, r)).concat(ch.filter(e => e.task).map(e => e.id)).filter(q => !c[q]), ev = ch.filter(e => !e.task && !e.mancata && !statoEv(e.evId));
    for (const q of v) setCheck(k, q, true); for (const e of ev) PV.evst[e.evId] = { s: 'ok', min: durataEv(e) || 60 };
    const era = d[t.id] || { c: [], e: [] }; d[t.id] = { c: [...new Set(era.c.concat(v))], e: [...new Set(era.e.concat(ev.map(e => e.evId)))] };
  } else if (d[t.id]) { for (const q of d[t.id].c) setCheck(k, q, false); for (const e of d[t.id].e) if ((PV.evst[e] || {}).s === 'ok' && !PV.esiti[e]) delete PV.evst[e]; delete d[t.id]; }
  salvaPV();
}
function casella(k, t, ro) {
  const on = !!dayChecks(k)[t.id];
  const b = el('button', 'cas'); b.type = 'button';
  b.setAttribute('role', 'checkbox'); b.setAttribute('aria-checked', on); b.setAttribute('aria-label', visto(k, t));
  b.appendChild(el('i', null, '✓')); b.disabled = !!ro;
  b.addEventListener('click', e => { e.stopPropagation(); spuntaPunto(k, t, !on); tutto(); });
  return b;
}
/* gli orari corti: «17», e i minuti solo se ci sono, «17:30» */
const oraB = m => (m % 60 ? oraDa(m) : String(m / 60)), txtB = s => s.replace(/\b0?(\d{1,2}):(\d\d)\b/g, (x, h, m) => (m === '00' ? h : h + ':' + m));
function orario(l, i) { const t = l[i]; return t.linea ? oraB(t.da) : oraB(t.da) + '–' + oraB(fineTappa(l, i)); }
/* l'orario di una sotto-task: vale solo se cade dentro la sua sessione. In PV.orari, per id della task */
function oraDi(x, l, i) { const o = PV.orari[x.id]; return o && o.da < fineTappa(l, i) && (o.a || o.da + 1) > l[i].da ? o : null; }
const oraT = o => oraB(o.da) + (o.a ? '–' + oraB(o.a) : '');
/* prima quello che ha un'ora, in ordine; poi il resto come stava */
function inOrdine(ch, l, i) {
  const q = e => e.task ? (oraDi(e.task, l, i) || {}).da : e.mancata ? undefined : minutesOf(e.txt.split('–')[0]);
  const po = e => e.task && PV.ordine[e.task.id] != null ? PV.ordine[e.task.id] : 999;   /* l'ordine messo a mano */
  return ch.some(e => e.task && (oraDi(e.task, l, i) || po(e) < 999)) ? ch.map((e, n) => [q(e), n, e]).sort((a, b) => (a[0] == null ? 9999 : a[0]) - (b[0] == null ? 9999 : b[0]) || po(a[2]) - po(b[2]) || a[1] - b[1]).map(x => x[2]) : ch;
}
/* la striscia: la sessione da capo a fondo, coi pezzi che hanno un orario */
function striscia(k, l, i, ch) {
  const v = ch.filter(e => e.task && oraDi(e.task, l, i)); if (!v.length) return null;
  const da = l[i].da, a = fineTappa(l, i), li = el('li', 'str'), z = el('span'), d = new Date(), m = d.getHours() * 60 + d.getMinutes(), pos = x => Math.max(0, Math.min(100, (x - da) / (a - da) * 100));
  li.setAttribute('aria-hidden', 'true');
  v.forEach(e => { const o = oraDi(e.task, l, i), p = el('i'); p.style.left = pos(o.da) + '%'; p.style.width = 'calc(' + (pos(o.a || Math.min(a, o.da + 15)) - pos(o.da)) + '% - 2px)'; z.appendChild(p); });
  if (k === oggiK() && m >= da && m < a) { const u = el('u'); u.style.left = pos(m) + '%'; z.appendChild(u); }
  li.appendChild(z); return li;
}
/* com'e' andato un appuntamento: { s: 'ok' | 'no', min }. Un esito scritto senza altro vuol dire fatto */
const statoEv = id => PV.evst[id] || (PV.esiti[id] ? { s: 'ok' } : null);
const durataEv = e => { const [a, b] = e.txt.split('–'); return b ? minutesOf(b) - minutesOf(a) : 0; };
const chiaveNota = (id, r) => 'nota:' + id + ':' + norma(r);
/* la descrizione di una sessione di lavoro (Golden Hour, G-Work Session) si legge solo nella sua finestra; nelle routine le righe sono
   le sotto-task e si vedono. Resta in vista solo il primo report ai clienti, che era una riga */
const righeN = t => (t.nota || '').split('\n').filter(Boolean);
const inVista = (k, t) => (lavoro(t) ? righeN(t).filter(r => r === REPORT && repRiga(k)) : righeN(t)), descr = (k, t) => lavoro(t) && righeN(t).length > inVista(k, t).length;
/* il punto di adesso e' sempre aperto, anche se la sessione era stata chiusa un altro giorno: lo chiude «Chiudi tutto» (o un
   tocco, fino al punto dopo) */
const diAdesso = (k, id) => k === oggiK() && id === adesso(), chiusaS = (k, t) => (diAdesso(k, t.id) ? !eAperto(k, t.id) : !!PV.chiusi[t.id]);
/* nella checklist la descrizione non si vede mai, nemmeno a sessione aperta: si legge nella finestra della sessione */
const apertaS = (k, t) => !chiusaS(k, t);
let tuttoChiuso = false, apertoAdesso = null;
/* le sotto-task: quelle fisse del punto, gli eventi e le task. Mai una casella. */
const lette = new Set();      /* le task aperte da leggere nella checklist */
function sotto(k, i, tutte, azioni, leggi) {      /* `azioni`: dalla checklist di Oggi */
  const l = routineFor(k), t = l[i], c = dayChecks(k), ul = el('ul', 'bul' + (c[t.id] ? ' spenta' : ''));
  const riga = (cls, txt, cosa) => { const li = el('li', cls); li.dataset.cosa = cosa || txt; li.appendChild(el('span', 'x', txt)); ul.appendChild(li); return li; };
  if (tutte || lavoro(t)) for (const r of tutte ? righeN(t) : inVista(k, t)) {
    const li = riga(c[chiaveNota(t.id, r)] ? 'barrata' : '', r);
    if (azioni && puoEd(k) && !lavoro(t)) { li.classList.add('legge'); li.setAttribute('role', 'button'); li.addEventListener('click', ev => { ev.stopPropagation(); apriPunto(t.id, r); }); }      /* una riga si cambia li' dov'e' */
    if (azioni && /weekly review/i.test(r)) li.appendChild(bt('apri', 'Apri ›', () => { revPasso = 0; vai('review'); }));
  }
  /* nelle sessioni di lavoro un tocco su una task ne mostra la descrizione, da leggere: per cambiarla c'e' la matita della sessione. Il punto si cambia toccando il suo orario */
  if (leggi) { ul.classList.add('ferma'); ul.addEventListener('click', ev => ev.stopPropagation()); }      /* il tocco non arriva alla sessione, che si chiuderebbe */
  const figli = inOrdine(childrenOf(k)[i], l, i), st = striscia(k, l, i, figli);
  if (st) ul.appendChild(st);
  for (const e of figli) {
    if (e.task) {
      const li = riga(c[e.id] ? 'barrata' : '', (clienteCorto(e.task.cliente) ? clienteCorto(e.task.cliente) + ' | ' : '') + e.task.nome, e.task.id);
      const o = oraDi(e.task, l, i);
      if (o) { li.classList.add('co'); li.appendChild(el('b', 'ptime', oraT(o))); }
      /* nella checklist un tocco su una task apre il suo editor */
      if (leggi) { li.classList.add('legge'); li.setAttribute('role', 'button'); li.addEventListener('click', ev => { ev.stopPropagation(); openEditor(e.task.id); }); }
    } else if (e.mancata) riga('', e.mancata.nome + ' (non fatta)');
    else {
      const se = statoEv(e.evId), li = el('li', 'ev' + (e.alarm ? ' alarm' : '') + (!se ? '' : se.s === 'no' ? ' saltato' : ' evfatto')), x = el('span', 'x'); li.dataset.cosa = e.evId; x.appendChild(el('span', 'evn', e.title)); li.appendChild(x);
      if (azioni && k <= oggiK()) x.addEventListener('click', ev => { ev.stopPropagation(); foglioEsito({ ev: e.evId, nome: e.title, k: k }); });
      if (PV.esiti[e.evId]) x.appendChild(el('span', 'esito', PV.esiti[e.evId]));
      li.appendChild(el('b', 'ptime', se && se.s === 'no' ? 'saltato' : txtB(e.txt.split('–')[0]) + (se && se.min ? ' · ' + durataP(se.min) : '')));
      ul.appendChild(li);
    }
  }
  return ul;
}
/* la domenica, nella sessione 2, si apre la Weekly Review. E' un collegamento: non si spunta e non si conta */
const conReview = (k, t) => t.id === 's2' && wdDi(k) === 0;
function rigaReview() {
  const u = el('ul', 'bul ferma'), li = el('li', 'revi'), b = bt('x', 'Weekly Review ›', () => { revPasso = 0; vai('review'); }); li.appendChild(b); u.appendChild(li); u.addEventListener('click', e => e.stopPropagation()); return u;
}
/* i tastini di un punto: si vedono sempre, senza aprirlo */
function tastini(k, t) {
  const z = el('span', 'tks'), wn = workoutQui(k, t), n = nomeTappa(t);
  if (lavoro(t)) {      /* solo Golden Hour e G-Work Session: la matita apre la finestra con le task, il foglio il resoconto */
    z.appendChild(bt('tk', '', () => apriSotto(k, t.id), 'pe', 'Modifica le task di ' + n));
    if (vuoleRap(t) && k <= oggiK() && isEditable(k)) { const c = !!(PV.rapporti[k] || {})[t.id], b = bt('tk trap' + (c ? ' si' : ''), '', () => apriRapporto(k, t), 're', 'Rapporto di ' + n + (c ? ', salvato' : '')); if (c) b.appendChild(el('i', null, '✓')); z.appendChild(b); }
    if (canSchedule(k)) z.appendChild(bt('tk', '', () => apriCampo({ tipo: 'programma', k: k, id: t.id }), 'pi', 'Aggiungi una task a ' + n));
  } else if (wn) z.appendChild(bt('tk', '', () => apriWorkout(wn), 'wo', 'Apri il workout ' + wn));
  return z;
}
/* l'orario nella finestra della task: due caselle, solo se la task sta in una sessione */
{
  const z = el('div', 'orari'); z.id = 'tOrari'; z.appendChild(el('p', 'commento-lab', 'Orario'));
  const r = el('div', 'oraz'), mk = (id, lab) => { const i = el('input', 'campo'); i.type = 'time'; i.id = id; i.step = 300; i.setAttribute('aria-label', lab); r.appendChild(i); return i; };
  const da = mk('tDa', 'Dalle'); r.appendChild(el('span', null, '–')); const a = mk('tA', 'Alle'); r.appendChild(bt('tk', '×', () => { da.value = a.value = ''; }, null, 'Togli l\'orario')); z.appendChild(r); $('tCampiGiorno').appendChild(z);
  const h = m => m == null ? '' : String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'), min = v => { const m = /^(\d+):(\d+)/.exec(v); return m ? +m[1] * 60 + +m[2] : null; };
  const _open = openEditor, _paint = paintEditor, F = $('editorForm'); let chi = null;
  openEditor = (id, p) => { const o = id && PV.orari[id] || {}; da.value = h(o.da); a.value = h(o.a); _open(id, p); };
  paintEditor = () => { _paint(); z.hidden = !ed || !!ed.evento || !ed.giorno; };
  F.addEventListener('submit', e => {      /* una task nuova uguale a una che c'e' gia' in quella sessione */
    doppie = []; const n = $('tNome').value.trim(); if (!n || !ed || ed.evento || ed.id || !ed.giorno || !ed.gws.some(q => giaC(n, ed.giorno, routineFor(ed.giorno).find(t => t.gws === q), ed.cliente))) return; e.preventDefault(); e.stopImmediatePropagation(); avvisa(doppie[0]);
  }, true);
  F.addEventListener('submit', () => { chi = ed && !ed.evento ? { id: ed.id, prima: tstore.tasks.length } : null; }, true);
  F.addEventListener('submit', () => {
    if (!chi || ed) return; const x = chi.id ? findTask(chi.id) : tstore.tasks.length > chi.prima ? tstore.tasks[tstore.tasks.length - 1] : null; if (!x) return;
    const d = min(da.value), f = min(a.value); if (x.giorno && d != null) PV.orari[x.id] = f != null && f > d ? { da: d, a: f } : { da: d }; else delete PV.orari[x.id];
    salvaPV(); tutto(); if (!chi.id) rigaCreata(x);
  });
}
/* i giorni con due versioni: un tasto solo, acceso o spento */
function tastoWC(k) {
  const si = haWC(k), b = bt('vgb' + (si ? ' on' : ''), PV.ver[wdDi(k)].nome, () => { giovediWC(k, !si); saveLocal(); salvaPV(); tutto(); }); b.setAttribute('aria-pressed', si); return b;
}
/* due modi di vedere la giornata: la checklist, e il calendario di prima («Routine fissa») */
const _render = render, _adesso = paintAdesso, _vai = vaiAdesso;
let fissa = false;
function modoFissa(on, v) {
  fissa = on; vista = on && v === 'week' ? 'week' : 'day'; document.body.classList.toggle('fissa', on); chiudiTutto();
  $('list').style.height = ''; render(); paintVista(); window.scrollTo(0, 0); if (vista === 'day') vaiAdesso();
}
misuraSett = () => { const f = $('settFrame'); if (f) f.style.height = Math.max(240, innerHeight - $('top').offsetHeight - (parseFloat(getComputedStyle(document.body).getPropertyValue('--tab')) || 0) - ($('cmp') ? $('cmp').offsetHeight : 0)) + 'px'; };
/* dalla vista fissa si apriva l'editor su quel blocco, nella versione di quel giorno: era il «Modifica» della finestra vecchia di un
   blocco, che non c'e' piu'. Ora non la chiama nessuno, e con lei «Modifica i giorni» (apriGiorni): decide Gabriele se rimetterla o toglierla */
let vedeDopo = null;
function modificaFisso(k, sid) {
  const wd = wdDi(k), due = haWC(k), x = (due ? seconda(wd) : settimana().sess).find(v => v.id === sid);
  if (!x) { modoFissa(false); view = new Date(k + 'T00:00:00'); viewKey = k; render(); return apriGiorni(k, (routineFor(k).find(y => y.sid === sid) || {}).id); }
  vedeDopo = due ? { [wd]: true } : null; apriRoutine({ day: x.day, sid: sid });
}
/* in «Settimana» il tocco non porta piu' nell'editor: Golden Hour e G Work aprono la finestra di quel giorno con
   le task, gli altri blocchi niente. La Routine fissa si cambia solo dal tasto «Editor» */
window.RoutineWeek.modifica = (k, sid) => { const t = routineFor(k).find(y => y.sid === sid); if (t && lavoro(t)) apriSotto(k, t.id); };
/* una scritta breve in basso, senza bottoni */
function avvisa(t) { let a = $('avvisa'); if (a) a.remove(); a = el('div', 'avvisa', t); a.id = 'avvisa'; a.setAttribute('role', 'status'); ([...document.querySelectorAll('dialog[open]')].pop() || document.body).appendChild(a); setTimeout(() => a.remove(), 2600); }
/* i cambi fatti a mano nella checklist per quel giorno coprono la base: si dice, e con un tocco si torna alla base */
const aMano = k => { const d = PV.date[k] || {}; return Object.keys(d.cam || {}).length + (d.via || []).length + (d.agg || []).length; };
/* la riga «Cambiata a mano» in cima alla checklist non c'e' piu': i cambi di un giorno si vedono e si tolgono da Programma, Settimana */
/* L'editor e' la settimana base: la checklist la segue dove non e' stata toccata a mano (PV.date resta com'e').
   Un giorno puo' avere due versioni; `vede` dice quale si sta guardando. Un cambio fatto su piu' giorni collegati passa
   anche alla seconda versione, dove era uguale; quello che si cambia guardando la seconda versione resta li'. */
{ const RW = window.RoutineWeek, _metti = RW.set, copia = x => JSON.parse(JSON.stringify(x)), CAMPI = ['t', 'da', 'a', 'nota', 'cat', 'linea', 'pasto']; let vede = {};
  const ug = (x, y, n) => (x[n] || '') === (y[n] || ''), inB = x => !!vede[x.day] && !!PV.ver[x.day];
  const vista7 = () => { const w = copia(settimana()); w.sess = w.sess.filter(x => !inB(x)).concat(copia(PV.gioWC.filter(inB))); return w; };
  const leg = (x, y) => idS(x) === idS(y) || (!!x.group && x.group === y.group), conta = (l, o) => new Set(l.filter(x => leg(x, o)).map(x => x.day)).size;
  const fatto = () => { prCache = {}; salvaPV(); touch(); tutto(); };
  /* si apre sulla versione che vale davvero: quella del giorno che si guarda, o del prossimo con quel nome. Se no si
     cambiava la Base mentre la checklist mostrava l'altra */
  const prossimo = d => { if (wdDi(viewKey) === d && viewKey >= oggiK()) return viewKey; let k = oggiK(); while (wdDi(k) !== d) k = kPiu(k, 1); return k; };
  RW.inizio = () => { vede = {}; for (const d in PV.ver) vede[d] = haWC(prossimo(+d)); Object.assign(vede, vedeDopo || {}); vedeDopo = null; };
  RW.salva = () => { RW.chiudi(); if (window.salvaOra) salvaOra().then(() => avvisa(gwStato() || 'Salvato')); else avvisa('Salvato'); };
  RW.versioneDi = k => PV.ver[wdDi(k)] ? { nome: PV.ver[wdDi(k)].nome, si: haWC(k) } : null;
  RW.scegli = (k, si) => { giovediWC(k, si); saveLocal(); salvaPV(); tutto(); };
  RW.get = () => { const w = vista7(); for (const x of w.sess) if (inB(x)) x.group = ''; return w; };   /* nella seconda versione niente e' collegato agli altri giorni */
  RW.versioni = () => { const o = {}; for (const d in PV.ver) o[d] = { nome: PV.ver[d].nome, vede: !!vede[d] }; return o; };
  RW.guarda = (d, b) => { vede[d] = b; };
  RW.creaV = d => { PV.ver[d] = { nome: 'Versione 2' }; PV.gioWC = PV.gioWC.filter(x => x.day !== d).concat(settimana().sess.filter(x => x.day === d).map(x => Object.assign(copia(x), { id: newId(), tid: idS(x) }))); for (const k in PV.giovedi) if (wdDi(k) === d) delete PV.giovedi[k]; vede[d] = true; fatto(); };
  RW.nomeV = (d, n) => { if (PV.ver[d]) { PV.ver[d].nome = String(n).trim().slice(0, 24) || 'Versione 2'; fatto(); } };
  RW.togliV = d => { const p = copia([PV.ver, PV.gioWC, PV.giovedi]); delete PV.ver[d]; PV.gioWC = PV.gioWC.filter(x => x.day !== d); vede[d] = false; fatto(); return () => { [PV.ver, PV.gioWC, PV.giovedi] = p; vede[d] = true; fatto(); }; };
  RW.set = w => {
    const v = validWeek(w); if (!v) return;
    const era = vista7().sess, prima = new Map(era.map(x => [x.id, x])), nasc = x => !!PV.ver[x.day];
    let altro = copia(settimana().sess.filter(inB).concat(PV.gioWC.filter(x => !inB(x))));      /* le versioni che non si vedono */
    const cambi = [], nuovi = new Map();
    for (const x of v.sess) {
      const o = prima.get(x.id), id = idS(x); if (o && inB(x) && !x.group) x.group = o.group;
      if (!o) { PV.dal[id] = PV.dal[id] || oggiK(); if (x.group) nuovi.set(x.group, (nuovi.get(x.group) || []).concat(x)); continue; }
      if (x.day !== o.day) continue; const d = CAMPI.filter(n => !ug(x, o, n)); if (d.length) if (!inB(x)) cambi.push({ x: x, o: o, d: d });
    }
    for (const c of cambi) {
      if (new Set(cambi.filter(y => leg(y.o, c.o)).map(y => y.x.day)).size < 2) continue; const ore = c.d.indexOf('da') >= 0 || c.d.indexOf('a') >= 0;
      for (const y of altro) if (y.day === c.x.day && leg(y, c.o)) { if (ore && y.da === c.o.da && y.a === c.o.a) { y.da = c.x.da; y.a = c.x.a; } for (const n of c.d) if (n !== 'da' && n !== 'a' && ug(y, c.o, n)) y[n] = c.x[n]; }
    }
    for (const l of nuovi.values()) if (new Set(l.map(x => x.day)).size > 1) for (const x of l) if (nasc(x) && !altro.some(y => y.day === x.day && y.group === x.group)) altro.push(Object.assign(copia(x), { id: newId(), tid: idS(x) }));
    for (const o of era) if (conta(era, o) > 1 && !conta(v.sess, o)) altro = altro.filter(y => !leg(y, o));
    const A = v.sess.filter(x => !inB(x)), ids = new Set(A.map(x => x.id)), B = v.sess.filter(inB);
    PV.gioWC = B.concat(altro.filter(x => !inB(x))); for (const y of altro.filter(inB)) { if (ids.has(y.id)) y.id = newId(); A.push(y); }
    v.sess = A; salvaPV(); _metti(v);
  };
}
/* la dieta: la tabella dei pasti e' come Supplements e Info: titolo e «edit» nella testata, i campi nello stesso
   riquadro, e solo li' si aggiunge o si toglie un pasto. Se ne modifica una alla volta. */
{ const _paintD = paintD, _switch = paintSwitch, _apre = openW, _tab = setTab, altri = () => (tstore.dieta.altri = tstore.dieta.altri || []);
  const dopo = () => { settimanaCambiata(); prCache = {}; touch(); render(); };
  let gD = null; const oggiD = () => { const w = wdDi(oggiK()); gD = dietaG(w) ? w : null; };   /* il giorno diverso che si sta guardando; null = gli altri */
  const smette = () => { if (mostra.md) { mostra.md = false; salvaMostra(); } };
  openW = function (on) { if (!on || !$('wdrawer').classList.contains('open')) { smette(); oggiD(); const f = on && $('wframe').contentWindow; if (f && f.apertura) f.apertura(); } if (!on && wkPieno()) chiudiWkPieno(true); _apre(on); };
  setTab = function (t) { smette(); oggiD(); _tab(t); };
  paintSwitch = function () { _switch(); $('wMod').style.display = wTab === 'd' ? 'none' : ''; };
  const campo = (cls, v, nome, max, fn) => { const n = el('input', 'wcampo ' + cls); n.type = 'text'; n.value = v; n.maxLength = max; n.setAttribute('aria-label', nome); if (fn) n.addEventListener('change', () => fn(n)); return n; };
  paintD = function () {
    if (scheda) smette(); _paintD(); const tab = $('wlist').querySelector('.tab-d'), mod = modifica(); if (!tab) return;
    const capo = tabScheda('Pasti', { es: [], rec: '' }, bt('schbtn', mod ? 'fatto' : 'modifica', () => { mostra.md = !mod; if (!mod) scheda = null; salvaMostra(); paintW(); }, null, mod ? 'Fine: pasti' : 'Modifica i pasti')).firstChild;
    if (gD != null && !dietaG(gD)) gD = null; const quali = Object.keys(PV.dietaG || {}).filter(dietaG).map(Number);
    if (quali.length) { const z = el('span', 'dgio'); for (const w of [null].concat(quali)) { const b = bt(gD === w ? 'on' : '', w == null ? 'Tutti' : ['Dom', 'Lun', 'Mar', 'Mer', 'Gio', 'Ven', 'Sab'][w], () => { gD = w; paintW(); }); b.setAttribute('aria-pressed', gD === w); z.appendChild(b); } capo.classList.add('congio'); capo.querySelector('.schbtn').before(z); }
    if (!mod) { tab.firstChild.replaceWith(capo); if (gD != null) tuttiPasti().map((t, i) => [t, tab.children[i + 1]]).forEach(([t, riga]) => { const v = cibo(t.id, gD), c = riga.children[2]; if (!v) return riga.remove(); c.textContent = v; c.classList.remove('vuota'); }); return; }
    const box = el('div', 'schapri mangia'), t0 = el('div', 'tab tab-i'), r = routineFor(oggiK()); t0.appendChild(capo); box.appendChild(t0);
    for (const t of tuttiPasti()) {
      const x = gD == null && t.mio && altri().find(y => y.id === t.id), qui = r.find(v => v.pasto === t.pasto), ora = (qui || t).t.split('|')[0].trim(), nome = t.nome || t.pasto.split(' ')[0], riga = el('div', 'wrow');
      riga.appendChild(x ? campo('pnn', x.nome, 'Nome del pasto', 40, n => { x.nome = n.value.trim() || 'Pasto'; dopo(); }) : el('span', 'pfn', nome));
      if (x && !qui) { const o = campo('pno', x.da == null ? '' : oraDa(x.da), 'Ora del pasto', 5, o => { x.da = minV(o.value); o.value = x.da == null ? '' : oraDa(x.da); dopo(); }); o.inputMode = 'numeric'; o.placeholder = '--:--'; riga.appendChild(o); } else riga.appendChild(el('span', 'pfo', ora));
      const w = campo('pnw', gD == null ? tstore.dieta[t.id] || '' : cibo(t.id, gD), nome + ': cosa mangi', 120, gD == null ? null : n => { dietaG(gD)[t.id] = n.value.trim(); salvaPV(); dopo(); }); if (gD == null) w.dataset.pasto = t.id; w.placeholder = 'cosa'; riga.appendChild(w);
      if (x) riga.appendChild(bt('schx pvia', '×', () => {
        const f = [JSON.stringify(tstore.dieta), JSON.stringify(settimana()), JSON.stringify(PV.gioWC)]; tstore.dieta.altri = altri().filter(y => y !== x); delete tstore.dieta[x.id];
        for (const y of settimanaDaScrivere().sess.concat(PV.gioWC)) if (y.pasto === x.id) delete y.pasto; salvaPV(); dopo(); paintD();
        mostraUndo('Tolto ' + x.nome, () => { tstore.dieta = JSON.parse(f[0]); tstore.routine.week = JSON.parse(f[1]); PV.gioWC = JSON.parse(f[2]); salvaPV(); dopo(); paintD(); }); $('undo').querySelector('.undob').textContent = 'Annulla';
      }, null, 'Togli ' + x.nome)); else if (gD == null && altri().length) riga.appendChild(el('span', 'pfx'));
      box.appendChild(riga);
    }
    if (gD == null) box.appendChild(bt('lpiu', '+  Aggiungi un pasto', () => {
      const x = { id: 'p-' + newId(), nome: 'Pasto', da: null }; altri().push(x); dopo(); paintD();
      const n = $('wlist').querySelector('[data-pasto="' + x.id + '"]').closest('.wrow').querySelector('.pnn'); n.focus(); n.select();
    }));
    tab.replaceWith(box);
  };
}
/* Routine fissa, vista Giorno: le task, e le righe delle routine, si leggono dentro il blocco, nello stesso ordine della checklist. Quelle che non entrano diventano «+N»; in un blocco basso la prima sta accanto al nome */
function taskNeiBlocchi() {
  const l = routineFor(viewKey), c = dayChecks(viewKey), ch = childrenOf(viewKey), ora = $('list').querySelector('.adesso'), y = ora ? parseFloat(ora.style.top) : -1; $('list').style.setProperty('--sutop', (suPC.matches && scorreL() !== document.scrollingElement ? 0 : $('top').offsetHeight) + 'px');
  for (const r of rows) {
    const i = l.findIndex(t => t.id === r.t.id), li = r.el, lav = i >= 0 && lavoro(l[i]); if (i < 0 || !li.classList.contains('blk')) continue; li.querySelectorAll('.btask,.btx').forEach(v => v.remove());
    const f = inOrdine(ch[i], l, i).filter(e => e.task || e.mancata), bn = li.querySelector('.bn'), no = li.querySelector('.bnota'), righe = !lav && no ? no.textContent.split('\n').map(v => v.trim()).filter(Boolean) : []; if (bn) bn.hidden = false; if (no) no.hidden = righe.length > 1;
    const v = f.map(e => { const x = e.task, q = el('li', !x ? 'salt' : c[e.id] ? 'fatta' : ''); q.appendChild(el('span', null, x ? x.nome : e.mancata.nome)); if (x && oraDi(x, l, i)) q.appendChild(el('b', null, oraT(PV.orari[x.id]))); return q; });
    if (righe.length > 1) for (const n of righe) { const q = el('li', c[chiaveNota(l[i].id, n)] ? 'fatta' : ''); q.appendChild(el('span', null, n)); v.push(q); } if (!v.length) continue;
    const u = el('ul', 'btask'); let messe = 0;
    if (!li.classList.contains('corta')) {
      let b = li.querySelector('.bcorpo'); if (!b) { b = el('div', 'bcorpo'); li.appendChild(b); } b.insertBefore(u, no); u.append(...v);
      const alto = li.clientHeight - 32, base = b.getBoundingClientRect().top, riga = y - parseFloat(li.style.top) - 28, dove = q => { const z = q.getBoundingClientRect(); return [z.top - base, z.bottom - base]; };
      if (riga > 0 && riga < alto) for (const q of u.children) { const [a, z] = dove(q); if (a < riga + 3 && z > riga - 3) { q.style.marginTop = riga + 5 - a + 'px'; break; } }
      const basso = alto < 44; u.classList.toggle('bassa', basso);      /* poco posto: il «+N» sta in fondo all'ultima riga */
      messe = v.length; while (messe && dove(u.lastChild)[1] > alto + (basso ? 3 : 0)) { messe--; u.replaceChildren(...v.slice(0, messe), ...(messe && !basso ? [el('li', 'piu', '+' + (v.length - messe))] : [])); }
      if (basso && messe && messe < v.length) u.lastChild.appendChild(el('b', 'altri', '+' + (v.length - messe)));
      if (!messe) u.remove();
    }
    if (messe) { if (bn) bn.hidden = true; } else if (f.length && !li.classList.contains('stretta')) { const x = f[0].task || f[0].mancata; li.querySelector('.row').insertBefore(el('span', 'btx', x.nome), bn); if (bn) { bn.hidden = f.length < 2; bn.textContent = '+' + (f.length - 1); } }
  }
}
render = function () {
  $('vgio').textContent = ''; paintRosse();
  if (fissa) {
    _render(); if (vista === 'day' && PV.ver[wdDi(viewKey)]) $('vgio').appendChild(tastoWC(viewKey));   /* qui la versione si cambia; una nuova si crea solo nell'editor */
    for (const r of rows) if (lavoro(r.t)) for (const n of r.el.querySelectorAll('.bnota,.bi')) { const v = inVista(viewKey, r.t).join('\n'); if (v) n.textContent = v; else n.remove(); }   /* le sessioni di lavoro non hanno altro li' */
    if (vista === 'day') taskNeiBlocchi();
    /* in un blocco corto la nota mostra solo le righe intere che ci stanno */
    if (vista === 'day') for (const n of $('list').querySelectorAll('.blk .bnota:not([hidden])')) {
      const s = getComputedStyle(n), c = n.parentElement, q = Math.floor((c.getBoundingClientRect().bottom - parseFloat(getComputedStyle(c).paddingBottom) - n.getBoundingClientRect().top + 1) / parseFloat(s.lineHeight));
      n.classList.toggle('corta', q > 0); n.hidden = q < 1; n.style.setProperty('--righe', q);
    }
    paintNav(); return;
  }
  const t0 = oggiK();
  if (renderedDay && t0 !== renderedDay && viewKey === renderedDay) { view = today(); viewKey = t0; }
  if (renderedDay && t0 !== renderedDay && pagina) setTimeout(tutto);      /* e' passata la mezzanotte: anche la pagina aperta, la settimana per prima */
  renderedDay = t0; guardaReport(); tidyTasks(); mettiReport(); segnaGiornata();
  { const a = adesso(); if (a !== apertoAdesso) { apertoAdesso = a; if (!tuttoChiuso) delete aperti[t0 + a]; } }   /* comincia un punto nuovo: si apre */
  const k = viewKey, l = routineFor(k), g = childrenOf(k), c = dayChecks(k), ro = !isEditable(k) && !canSchedule(k), list = $('list');
  const wd = new Date(k + 'T00:00:00').getDay();
  if (PV.ver[wd]) $('vgio').appendChild(tastoWC(k));
  if (modL && (modL.k !== k || !puoEd(k) || (modL.id !== NUOVO && !l.some(t => t.id === modL.id)))) modL = null;
  /* mentre scrive, la riga sotto le dita non si ridisegna */
  const fermo = modL && modL.k === k && (modL.zitto || scriveIn(list)); if (fermo) modL.dopo = modL.dopo || !modL.zitto;
  else { list.className = 'list cal'; list.textContent = ''; rows = []; if (modL) modL.dopo = false; }
  if (!fermo) l.forEach((t, i) => {
    if (modL && modL.id === t.id) { const li = schedaPunto(k, i, t); list.appendChild(li); rows.push({ t: t, el: li, evs: g[i] }); return; }
    const on = !!c[t.id], ap = eAperto(k, t.id), li = el('li', 'blk pt' + (on ? ' fatto' : '')); li.dataset.tappa = t.id; li._t = t;
    const r = el('div', 'pr'); r.appendChild(casella(k, t, !isEditable(k))); const pn = el('span', 'pn'); pn.appendChild(el('span', 'pnome' + (infoDi(t, k) ? ' cibo' : ''), visto(k, t))); r.appendChild(pn); pn.appendChild(puoEd(k) ? bt('ptime', orario(l, i), () => apriPunto(t.id), null, 'Modifica ' + nomeTappa(t) + ', ' + orario(l, i)) : el('span', 'ptime', orario(l, i)));
    if (!ro) r.appendChild(tastini(k, t));
    li.appendChild(r);
    const b = sotto(k, i, !lavoro(t) && ap, !ro, true), chiu = lavoro(t) && chiusaS(k, t), nn = b.querySelectorAll('li:not(.str)').length;
    if (lavoro(t) && (nn || descr(k, t))) { li.classList.add(chiu && nn ? 'chiusa' : 'aperta'); r.querySelector('.ptime').dataset.n = nn; const q = r.querySelector('.pnome'); q.setAttribute('role', 'button'); if (nn) q.setAttribute('aria-expanded', apertaS(k, t)); }
    if (b.childNodes.length && !chiu) li.appendChild(b); if (conReview(k, t)) li.appendChild(rigaReview());
    const rap = lavoro(t) ? '' : (PV.rapporti[k] || {})[t.id];      /* il rapporto di una sessione qui occuperebbe troppo: si legge aprendo la sessione, o nello Storico */
    if (rap && !chiu && (ap || allena(t))) li.appendChild(el('p', 'rap' + (ap ? '' : ' corto'), rap));
    list.appendChild(li); rows.push({ t: t, el: li, evs: g[i] });
  });
  if (!fermo && puoEd(k)) list.appendChild(rigaNuovo(k));
  paintDate(); syncDerived(); paintAdesso(); paintNav(); paintApriTutto(); misuraLista();
  const f = $('widget-vivo'); if (f) disegnaWidget(f);
  for (const fn of rtAscolta) { try { fn(); } catch (e) { rtAscolta.delete(fn); } }
};
/* la checklist segue «Altezza schede»: le misure stanno in giornata.css, qui si dice quanto allargare (--su) o stringere (--giu) */
function misuraLista() {
  if (fissa || modL) return; const l = $('list'), q = altezzaSchede(), metti = g => l.style.setProperty('--giu', g);
  const posto = postoLista(), nu = l.querySelector('.nuovop'), alto = g => { metti(g); return l.offsetHeight - (nu ? l.getBoundingClientRect().bottom - nu.previousElementSibling.getBoundingClientRect().bottom : 0); };      /* «Nuovo punto» sta sotto la giornata e non la stringe */
  l.style.setProperty('--su', ALTEZZA.su(q)); l.classList.remove('accanto'); metti(0);
  if (q < 25 && PV.mod.ora === 'sotto' && alto(1) > posto) l.classList.add('accanto');      /* con l'orario sotto il nome non ci starebbe: qui torna di fianco */
  metti(ALTEZZA.giu(q, posto, alto));
}
/* a 0 l'altezza dipende dallo schermo: finestra piu' grande o telefono girato, si rifanno i conti. La tastiera aperta non conta */
let finestra = '', finestraT = 0;
addEventListener('resize', () => { clearTimeout(finestraT); finestraT = setTimeout(() => { const f = innerWidth + 'x' + document.documentElement.clientHeight; if (f === finestra || document.body.classList.contains('tasti') || altezzaSchede() >= 50) return; finestra = f; if (fissa) render(); else misuraLista(); }, 150); });
/* in fondo alla giornata, un bottone solo: apre tutte le sotto-task, o le chiude tutte se sono gia' aperte */
const conSotto = k => { const ch = childrenOf(k); return routineFor(k).filter((t, i) => (lavoro(t) ? ch[i].length || inVista(k, t).length : t.nota)); };
const tuttoAperto = k => conSotto(k).every(t => (lavoro(t) ? apertaS(k, t) : eAperto(k, t.id)));
const bApri = bt('apritutto', '', () => {
  const k = viewKey, apri = !tuttoAperto(k); tuttoChiuso = !apri; for (const t of conSotto(k)) { if (lavoro(t)) { if (apri) delete PV.chiusi[t.id]; else PV.chiusi[t.id] = 1; } aperti[k + t.id] = apri; }
  salvaPV(); render();
});
const fondoL = el('div', 'fondo'); fondoL.appendChild(bApri);
document.querySelector('.redlines').after(fondoL);
/* le Red Lines si cambiano li' dove stanno, con la loro matita: stanno in PV.rosse; finche' non si toccano valgono quelle scritte nella pagina */
const boxR = document.querySelector('.redlines'), ROSSE = GW_IO.rosse; let modR = false;
const rosse = () => (Array.isArray(PV.rosse) ? PV.rosse : ROSSE);
/* qui le Red Lines non si spuntano: si fa nell'app di Simone, che puo' usare gli stessi dati. PV.rosseG[giorno] = le spunte, col testo di quel
   giorno; PV.rosseL[giorno] = l'elenco com'era fino a quel giorno. Cambiando l'elenco i giorni passati restano com'erano, e la spunta di oggi pure */
function scriviRosse(l) {
  const era = rosse(), o = oggiK(), ieri = kPiu(o, -1), g = PV.rosseG[o]; if (uguali(l, era)) return; if (!PV.rosseL[ieri]) PV.rosseL[ieri] = era.slice();
  if (g && l.length === era.length) era.forEach((r, i) => { if (g[r] && !l.includes(r)) { delete g[r]; g[l[i]] = 1; } });
  PV.rosse = l;
}
function paintRosse(forza) {
  if (!forza && boxR.contains(document.activeElement) && document.activeElement.tagName === 'INPUT') return;   /* si sta scrivendo */
  let m = boxR.querySelector('.tk'); if (!m || !m.classList.contains('rmat')) { m = bt('tk rmat', '', () => { modR = !modR; paintRosse(true); }, 'pe', 'Modifica le Red Lines'); boxR.querySelector('.red-tit').after(m); }
  m.classList.toggle('acceso', modR); m.setAttribute('aria-pressed', modR); boxR.classList.toggle('mod', modR);
  const u = boxR.querySelector('.red-list'); u.textContent = ''; const metti = l => { scriviRosse(l); salvaPV(); };
  rosse().forEach((r, i) => {
    const li = el('li', null, modR ? '' : r); u.appendChild(li); if (!modR) return;
    li.appendChild(campoE('en', r, 'Red line', x => metti(rosse().map((y, j) => (j === i ? x : y)))));
    li.appendChild(bt('tk', '×', () => { const f = foto(); metti(rosse().filter((y, j) => j !== i)); paintRosse(true); annullabile('Tolta', f); }, null, 'Togli ' + r));
  });
  if (!modR) return;
  const li = el('li', 'rnuova'), q = el('input', 'en'); q.placeholder = 'Aggiungi'; q.maxLength = 200; q.setAttribute('aria-label', 'Nuova red line');
  const ag = () => { const x = q.value.trim(); if (!x) return q.focus(); metti(rosse().concat(maiu(x))); paintRosse(true); boxR.querySelector('.rnuova input').focus(); };
  q.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); ag(); } }); li.appendChild(q); li.appendChild(bt('tk', '', ag, 'pi', 'Aggiungi')); u.appendChild(li);
}
function paintApriTutto() { bApri.hidden = !conSotto(viewKey).length; bApri.textContent = tuttoAperto(viewKey) ? 'Chiudi tutto' : 'Apri tutto'; }
openSessione = id => { if (fissa) return apriSotto(viewKey, id);      /* anche dal calendario si apre la stessa finestra (Gabriele, 29 dicembre 2026) */
  const t = puntoDi(viewKey, id);
  /* il tocco apre e chiude le sotto-task, e basta: senza niente sotto non fa nulla. Il punto si cambia toccando l'orario */
  if (t && !conSotto(viewKey).some(x => x.id === id)) return;
  if (t && lavoro(t)) { const apri = !apertaS(viewKey, t); if (apri) delete PV.chiusi[id]; else PV.chiusi[id] = 1; aperti[viewKey + id] = apri; salvaPV(); return render(); }   /* le sessioni si chiudono e restano chiuse */
  aperti[viewKey + id] = !eAperto(viewKey, id); render(); };
paintAdesso = () => { if (fissa) { _adesso(); if (vista === 'day') taskNeiBlocchi(); return; } const a = viewKey === oggiK() ? adesso() : null; for (const r of rows) r.el.classList.toggle('ora-qui', r.t.id === a); };
vaiAdesso = () => { if (fissa) return _vai(); const n = $('list').querySelector('.ora-qui'); if (n) n.scrollIntoView({ block: 'center' }); };
paintDate = () => {
  const n = fraQuanti(viewKey);
  $('dateMain').textContent = fGc.format(view);
  $('dateRel').textContent = n === 0 ? 'oggi' : n === 1 ? 'domani' : n === -1 ? 'ieri' : n > 0 ? 'fra ' + n + ' giorni' : '';
};
syncDerived = () => {
  const y = tally(viewKey); $('pconta').textContent = y.done + '/' + y.total;
  const q = y.total ? Math.round(y.done / y.total * 100) : 0; $('progFill').style.width = q + '%'; $('contoq').textContent = q + '%'; $('dateRel').dataset.n = y.total ? y.done + '/' + y.total : '';
};
/* la spunta al minuto: quando cambia il punto di adesso, si ridisegna */
let ultimoAdesso = null;
setInterval(() => { const a = adesso(); if (a !== ultimoAdesso) { ultimoAdesso = a; tutto(); } }, 20000);

/* il workout di oggi: quello di adesso o il prossimo; finiti tutti, l'ultimo. Niente se oggi non ce n'e' */
const workoutOra = () => { const k = oggiK(), l = routineFor(k), d = new Date(), ora = d.getHours() * 60 + d.getMinutes(), v = l.map((t, i) => [workoutQui(k, t), fineTappa(l, i)]).filter(x => x[0]), x = v.find(y => y[1] > ora) || v[v.length - 1]; return x ? x[0] : ''; };
/* la Routine mattutina di oggi e' in corso: nella pagina dei workout la Morning activity passa prima (workout-prova.js) */
window.mattinaOra = () => { const l = routineFor(oggiK()), i = l.findIndex(t => idS(t) === 'mattina'), d = new Date(), m = d.getHours() * 60 + d.getMinutes(); return i >= 0 && m >= l[i].da && m < fineTappa(l, i); };
/* Il tasto in basso e il dito aprono nello stesso modo: i workout di oggi in cima, e si scende solo se quello di adesso non si vede tutto */
function apriPagWk() { const w = wTab === 'w' && !mattinaOra() && workoutOra(); if (w) return apriWorkout(w, true); chiudiTutto(); openW(true); paintNav(); }
/* Porta proprio a quel workout. La cornice dei workout la prima volta ci mette un attimo a caricarsi. */
function apriWorkout(nome, seServe) {
  chiudiTutto(); setTab('w'); openW(true); paintNav();
  let n = 0;
  (function prova() { const f = $('wframe').contentWindow; if (f && f.vaiWorkout) f.vaiWorkout(nome, seServe); else if (n++ < 60) setTimeout(prova, 50); })();
}
/* un esercizio a schermo intero (workout/giornata.js): qui si sa solo che e' aperto, per il tasto indietro ed Esc */
window.ponteWk.pieno = on => $('wdrawer').classList.toggle('wkp', on);
const wkPieno = () => $('wdrawer').classList.contains('wkp'), chiudiWkPieno = subito => wkApp().chiudiPieno(subito === true);
/* la scritta della spunta: per i workout dice cosa fa */
{ const a = paintSwitch; paintSwitch = () => { a(); $('wMostra').parentElement.querySelector('span').textContent = wTab === 'w' ? 'Nome del workout nella giornata' : 'Mostra nella giornata'; }; }

/* ------------------------------------------------------ il colore dei dettagli --- */
/* Un colore solo per tutta l'app: orari, pulsanti, testate, workout, dieta, editor. PV.mod.tinta = '#rrggbb', vuoto = oro. Il codice scrive quattro
   variabili di tema.css: --accent (si legge), --pieno (riempie), --su-pieno (la scritta sopra) e --pieno-labbro (il bordo sotto).
   Se sul fondo non si leggerebbe, si schiarisce (tema scuro) o si scurisce (tema chiaro) quanto basta. */
const ORO = '#ecc978';
/* i colori pregiati: sfumati, coi riflessi (27 dicembre 2026). [nome, tinta unita, sfumatura]. In PV.mod.tinta resta la tinta unita, che e' un colore
   semplice: la leggono il widget e gli apparecchi non aggiornati; chi la riconosce qui mette la sfumatura sui pieni (--sf di tema.css), con la scritta scura sopra (--su-pieno).
   Scritte, icone e linee sottili usano la tinta unita. Un punto scuro della sfumatura deve reggere la scritta: lo controlla la prova colori-g.py */
const RIFLESSO = 'radial-gradient(90% 130% at 22% 0,rgba(255,255,255,.5),rgba(255,255,255,0) 60%),', SU_SF = '#170f08';
const PREGIATI = [
  ['Oro sfumato', '#ecc879', RIFLESSO + 'linear-gradient(135deg,#f6dc98,#d9a94a 45%,#b98a35 68%,#f0cd82)'],
  ['Ocra', '#d1963c', RIFLESSO + 'linear-gradient(135deg,#e2ad55,#c08428 55%,#b07a2c 75%,#d99f48)'],
  ['Tramonto', '#e8854f', RIFLESSO + 'linear-gradient(180deg,#c56c42,#e06f35 62%,#f0a070)'],
  ['Rame', '#d98e66', RIFLESSO + 'linear-gradient(135deg,#efb48f,#c97b50 48%,#b87048 70%,#e39d76)'],
  ['Rosa oro', '#e6b09c', RIFLESSO + 'linear-gradient(135deg,#f6d3c4,#dc9d89 48%,#c48472 70%,#efbfae)'],
  ['Champagne', '#e2cfab', RIFLESSO + 'linear-gradient(135deg,#f6ead2,#d8c196 48%,#bda478 70%,#ecdcbc)'],
  ['Platino', '#cbd4dd', RIFLESSO + 'linear-gradient(135deg,#f0f4f8,#bcc7d2 45%,#97a4b1 68%,#dde4eb)'],
  ['Giada', '#5cc7a2', RIFLESSO + 'linear-gradient(135deg,#94e3c3,#43b48c 50%,#36997a 72%,#74d3b0)'],
  ['Zaffiro', '#7d9ff5', RIFLESSO + 'linear-gradient(135deg,#8fc1fb,#6489ee 52%,#7a7cec 76%,#a3a6fa)'],
  ['Ametista', '#b69cf6', RIFLESSO + 'linear-gradient(135deg,#d3bcff,#a184ee 48%,#b673d8 74%,#dba2ea)'],
  ['Rubino', '#ee7488', RIFLESSO + 'linear-gradient(135deg,#ffa3a0,#e4607a 50%,#cc5878 74%,#f28a9c)'],
  ['Aurora', '#72cfc9', RIFLESSO + 'linear-gradient(120deg,#86e0a8,#54c3cc 36%,#7ba4f2 66%,#c493ee)']
];
const pregiato = () => PREGIATI.find(p => p[1] === PV.mod.tinta);
const inRgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), inHex = a => '#' + a.map(x => Math.round(Math.max(0, Math.min(255, x))).toString(16).padStart(2, '0')).join('');
const luce = a => { const [r, g, b] = a.map(x => { x /= 255; return x <= .03928 ? x / 12.92 : Math.pow((x + .055) / 1.055, 2.4); }); return .2126 * r + .7152 * g + .0722 * b; };
const stacco = (a, b) => { const x = luce(a), y = luce(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); };
function leggibile(h, chiaro) {
  const fondo = chiaro ? [223, 230, 240] : [52, 58, 72], verso = chiaro ? 0 : 255, a = inRgb(h);
  for (let q = 0; q <= 1; q += .02) { const v = a.map(x => x + (verso - x) * q); const x = inHex(v); if (stacco(inRgb(x), fondo) >= 4.5) return x; }
  return inHex([verso, verso, verso]);
}
const chiaroOra = () => document.documentElement.dataset.theme === 'light';
function tingi(doc, editor, date) {
  const st = doc.documentElement.style, t = PV.mod.tinta || (date ? ORO : ''), v = t && leggibile(t, chiaroOra());
  const metti = (k, x) => (v ? st.setProperty(k, x) : st.removeProperty(k));
  metti('--accent', v); if (t) { const a = inRgb(t); metti('--pieno', t); metti('--su-pieno', luce(a) > .22 ? '#1d1a10' : '#ffffff'); metti('--pieno-labbro', inHex(a.map(x => x * .7))); } else for (const k of ['--pieno', '--su-pieno', '--pieno-labbro']) metti(k);
  const p = pregiato(); if (p) { st.setProperty('--sf', p[2]); st.setProperty('--su-pieno', SU_SF); } else st.removeProperty('--sf');
  if (editor) { metti('--accent-fg', chiaroOra() ? '#ffffff' : '#0e1116'); metti('--accent-soft', 'color-mix(in srgb,' + v + ' 20%,' + (chiaroOra() ? '#ffffff' : '#14171c') + ')'); }
  else if (doc === document) metti('--accent-scuro', t && leggibile(t, false));
}
function tingiCornice(f) { try { if (f.contentDocument && f.contentDocument.documentElement) { const d = f.parentNode.dataset.ed === 'date'; tingi(f.contentDocument, f.id !== 'wframe' && !d, d); } } catch (e) { /* non ancora pronta: ci pensa il suo load */ } }
function paintTinta() { tingi(document); for (const f of document.querySelectorAll('iframe')) tingiCornice(f); }
document.addEventListener('load', e => { if (e.target.tagName === 'IFRAME') tingiCornice(e.target); }, true);
new MutationObserver(paintTinta).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
/* tinta (0-360), forza (0-1), luce (0-1) */
function daHsv(h, s, v) { const f = n => { const k = (n + h / 60) % 6; return 255 * (v - v * s * Math.max(0, Math.min(k, 4 - k, 1))); }; return inHex([f(5), f(3), f(1)]); }
function inHsv(x) { const [r, g, b] = inRgb(x).map(y => y / 255), v = Math.max(r, g, b), d = v - Math.min(r, g, b); const h = !d ? 0 : v === r ? ((g - b) / d + 6) % 6 : v === g ? (b - r) / d + 2 : (r - g) / d + 4; return [h * 60, v ? d / v : 0, v]; }
/* la barra di «Altezza schede»: mentre si tira cambia la giornata, la pagina delle Impostazioni resta ferma */
function sceltaAltezza(c) {
  const r = el('label', 'imp alte'), n = el('em'), i = el('input'); let va = 0; r.appendChild(el('span', null, 'Altezza schede')); r.appendChild(n); r.appendChild(i); c.appendChild(r);
  i.type = 'range'; i.min = 0; i.max = 100; i.step = 5; i.value = altezzaSchede();
  const di = () => { n.textContent = i.value + '%'; i.setAttribute('aria-valuetext', n.textContent); i.style.setProperty('--v', i.value / 100); }; di();
  i.addEventListener('input', () => { PV.mod.alt = +i.value; di(); cancelAnimationFrame(va); va = requestAnimationFrame(() => render()); });
  i.addEventListener('change', salvaPV);
  i.addEventListener('pointerdown', () => {
    tirando = true; const via = () => { for (const e of ['pointerup', 'pointercancel']) removeEventListener(e, via, true); setTimeout(() => { tirando = false; i.blur(); if (rimandato) { rimandato = false; tutto(); } }); };
    for (const e of ['pointerup', 'pointercancel']) addEventListener(e, via, true);
  });
}
let rotella = false;
function sceltaTinta(c) {
  const r = el('div', 'imp tinta'), z = el('div', 'tinte'), ora = PV.mod.tinta || ORO; r.appendChild(el('span', null, 'Colore dei dettagli')); r.appendChild(z); c.appendChild(r);
  for (const [n, x, sf] of TINTE) { if (sf) continue; const b = bt('tin' + (x === ora ? ' on' : ''), '', () => { PV.mod.tinta = x === ORO ? '' : x; salvaPV(); paintMod(); tutto(); }, null, n); b.setAttribute('aria-pressed', x === ora); b.style.background = x; z.appendChild(b); }
  const suo = !TINTE.some(p => p[1] === ora), b = bt('tin arco' + (suo ? ' on' : ''), '', () => { rotella = !rotella; tutto(); }, null, 'Scegli un colore dalla rotella'); b.setAttribute('aria-expanded', rotella); z.appendChild(b);
  { const y = el('div', 'tinte preg'); r.appendChild(y); for (const [n, x, sf] of PREGIATI) { const b = bt('tin' + (x === ora ? ' on' : ''), '', () => { FAI.tinta(x); salvaPV(); tutto(); }, null, n); b.title = n; b.setAttribute('aria-pressed', x === ora); b.style.background = sf; y.appendChild(b); } }
  if (!rotella) return;
  const L = 220, q = el('div', 'rota'), d = el('div', 'disco'), cv = el('canvas'), p = el('i'), lu = el('input'), sotto = el('div', 'rotas'), prova = el('b', 'rotac'), nt = el('p', 'nt');
  let [h, s, v] = inHsv(ora);
  cv.width = cv.height = L; const g = cv.getContext('2d'), im = g.createImageData(L, L), R = L / 2;
  for (let y = 0; y < L; y++) for (let x = 0; x < L; x++) { const X = x + .5 - R, Y = y + .5 - R, k = Math.hypot(X, Y) / R; if (k > 1) continue; const a = inRgb(daHsv((Math.atan2(Y, X) * 180 / Math.PI + 360) % 360, k, 1)), i = (y * L + x) * 4; im.data.set([a[0], a[1], a[2], 255], i); }
  g.putImageData(im, 0, 0);
  lu.type = 'range'; lu.min = 20; lu.max = 100; lu.setAttribute('aria-label', 'Più scuro o più chiaro'); lu.value = Math.round(v * 100);
  const mostraT = () => {
    const x = daHsv(h, s, v), y = leggibile(x, chiaroOra()), a = h * Math.PI / 180; p.style.left = 50 + Math.cos(a) * s * 50 + '%'; p.style.top = 50 + Math.sin(a) * s * 50 + '%'; p.style.background = x;
    lu.style.background = 'linear-gradient(90deg,' + daHsv(h, s, .2) + ',' + daHsv(h, s, 1) + ')'; prova.style.background = y;
    nt.textContent = x === y ? '' : 'Così com\'è si leggerebbe male: nell\'app è un po\' più ' + (chiaroOra() ? 'scuro.' : 'chiaro.');
  };
  const cambiaT = () => { PV.mod.tinta = daHsv(h, s, v); mostraT(); paintTinta(); b.classList.add('on'); for (const o of r.querySelectorAll('.tin')) if (o !== b) { o.classList.remove('on'); o.setAttribute('aria-pressed', false); } };
  const tocca = e => { const o = d.getBoundingClientRect(), X = (e.clientX - o.left) / o.width * 2 - 1, Y = (e.clientY - o.top) / o.height * 2 - 1; h = (Math.atan2(Y, X) * 180 / Math.PI + 360) % 360; s = Math.min(1, Math.hypot(X, Y)); if (v < .35) { v = .85; lu.value = 85; } cambiaT(); };
  let giu = false;
  d.addEventListener('pointerdown', e => { giu = true; try { d.setPointerCapture(e.pointerId); } catch (x) { /* va lo stesso */ } tocca(e); e.preventDefault(); });
  d.addEventListener('pointermove', e => { if (giu) tocca(e); });
  for (const n of ['pointerup', 'pointercancel']) d.addEventListener(n, () => { if (giu) { giu = false; salvaPV(); } });
  lu.addEventListener('input', () => { v = lu.value / 100; cambiaT(); }); lu.addEventListener('change', salvaPV);
  d.appendChild(cv); d.appendChild(p); q.appendChild(d); sotto.appendChild(lu); sotto.appendChild(prova); q.appendChild(sotto); q.appendChild(nt); c.appendChild(q); mostraT();
}
if (PV.mod.col) { PV.mod.tinta = PV.mod.col === 'blu' ? '#7fb2e6' : '#98a1ae'; delete PV.mod.col; salvaPV(); }

/* ------------------------------------------------------ la pool e i clienti --- */
for (const r of RADICI) r.nome = r.mie ? 'Le mie attività' : 'Clienti';
/* Di base la pool mostra solo le task senza cliente. Le due bolle in basso, «Clienti» e «Attività», aprono li' sopra l'elenco: si sceglie
   uno e le sue task vanno in cima, anche quelle gia' su un giorno; quelle senza cliente restano sotto. Le tendine in alto non ci sono piu' */
let soloCl = '';      /* '' le mie, 'cli' tutti i clienti, 'mie' tutte le attivita', o l'id di uno */
vedeSchedulate = false; const viveT = x => (fattaMenu(x) ? fattaDaPoco(x) : !x.giorno || !schedFatta(x)), taskDiCl = (id, pick) => tstore.tasks.filter(x => x.cliente === id && (pick ? !x.evento && !x.giorno && !fattaMenu(x) : viveT(x))).sort(byMenu);
const scegliSolo = v => { soloCl = v; paintDrawer(); $('drawerList').scrollTop = 0; }, bolleT = [], bolleP = [];
let soloP = '';      /* lo stesso, nella finestra «Aggiungi alla sessione»: ogni volta riparte dalle mie */
const scegliP = v => { soloP = v; paintPesca(); $('pescaList').scrollTop = 0; };
let soloC = '';      /* e nell'elenco che si apre col + sopra il campo */
const poolC = el('div', 'pesca-list'), poolB = el('div', 'pbolle'), bolleC = [], scegliC = v => { soloC = v; disCampo(); poolC.scrollTop = 0; };
{
  const z = $('tutte').closest('.switches'), cal_ = $('calendar').closest('.switch'), sp = cal_.querySelector('span'); $('tutte').closest('.switch').remove();
  sp.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3.5" y="5" width="17" height="15.5" rx="2.5"/><path d="M3.5 10h17M8 2.8V6.5M16 2.8V6.5"/></svg>'; sp.className = 'solo-ic'; $('calendar').setAttribute('aria-label', 'Calendario'); cal_.title = 'Calendario';
  const zp = el('div', 'pbolle'); $('pescaList').after(zp);
  for (const [Z, prima, lista, ora, scegli, pick] of [[z, cal_, bolleT, () => soloCl, scegliSolo, false], [zp, null, bolleP, () => soloP, scegliP, true], [poolB, null, bolleC, () => soloC, scegliC, true]]) for (const [tipo, nome] of [['cli', 'Clients'], ['mie', 'My bus.']]) {
    const b = bt('switch', nome, () => {
      const mia = tipo === 'mie', l = CLIENTI.filter(x => (mia ? x.mia : attivo(x))), v = l.map(x => ({ k: x.id, lab: x.nome })).concat({ k: tipo, lab: mia ? 'Tutte' : 'Tutti' }); if (ora()) v.push({ k: '', lab: 'Chiudi' });
      if (!l.length) return avvisa(mia ? 'Nessuna attività' : 'Nessun cliente attivo'); dlgTend.classList.add('sale'); apriFoglio(mia ? 'My bus.' : 'Clients', v, scegli); dlgTend.addEventListener('close', () => { dlgTend.classList.remove('sale'); dlgTend.style.left = dlgTend.style.top = ''; }, { once: true });
      for (const li of dlgTend.querySelectorAll('.tendrow')) { const k = li.dataset.v, n = l.some(x => x.id === k) ? taskDiCl(k, pick).length : 0; if (n) li.appendChild(el('b', null, String(n))); if (k === ora() && k) li.classList.add('on'); if (k === tipo || !k) li.classList.add('gen'); }
      /* l'elenco piccolo, subito sopra la bolla */
      const r = b.getBoundingClientRect(), q = dlgTend.getBoundingClientRect(); dlgTend.style.left = Math.max(8, Math.min(r.right - q.width, innerWidth - q.width - 8)) + 'px'; dlgTend.style.top = Math.max(8, r.top - q.height - 8) + 'px';
    }); b.setAttribute('aria-haspopup', 'dialog'); b.dataset.tipo = tipo; Z.insertBefore(b, prima); lista.push([b, tipo, nome]);
  }
}
const _pool = paintDrawer;
/* la pool si guarda allo stesso modo nella pagina Task, nella finestra «Aggiungi alla sessione» e nell'elenco del + (pick) */
const pescaIn = box => paintLista(box, { pick: true, tutte: false, cal: false, riga: true });
function vistaPool(box, solo, scegli, bolle, disegna, pick) {
  /* senza tendine aperte; il cliente tolto o messo in stand-by non resta scelto */
  const cl = CLIENTI.find(x => x.id === solo); if (solo.length > 3 && !(cl && (cl.mia || attivo(cl)))) solo = '';
  const era = rootAperte; rootAperte = new Set(); try { disegna(); } finally { rootAperte = era; } for (const r of box.querySelectorAll('.radici')) r.remove();
  for (const [b, tipo, nome] of bolle) { const x = CLIENTI.find(y => y.id === solo), on = solo === tipo || !!(x && !!x.mia === (tipo === 'mie')); b.textContent = on && x ? x.nome.replace(/\s*[(—].*$/, '') : nome; b.classList.toggle('on', on); b.setAttribute('aria-label', nome + (on ? ': ' + (x ? x.nome : 'tutti') : '')); }
  let scelte = null;      /* le task del filtro: vanno in cima, e quelle senza cliente restano sotto, col titolo scritto come «Già in altre sessioni» (28 dicembre 2026) */
  if (solo) {
    const uno = CLIENTI.find(x => x.id === solo), l = uno ? [uno] : CLIENTI.filter(x => !!x.mia === (solo === 'mie')).filter(x => taskDiCl(x.id, pick).length), z = el('div', 'percli');
    for (const x of l) {
      const t = taskDiCl(x.id, pick), h = el('div', 'clin'); h.appendChild(el('b', null, x.nome)); if (uno) h.appendChild(bt('tk', '×', () => scegli(''), null, 'Torna alle mie task')); z.appendChild(h);
      if (!t.length) { z.appendChild(el('p', 'vuoto', 'Nessuna task')); continue; } const u = el('ul', 'trows'); for (const y of t) u.appendChild(trowNode(y, pick)); z.appendChild(u);
    }
    if (!l.length) z.appendChild(el('p', 'vuoto', 'Nessuna task')); scelte = z;
  }
  for (const h of [...box.querySelectorAll('.grpsub')]) {
    const u = h.nextElementSibling;
    for (const li of [...u.children]) { const x = findTask(li.dataset.task); if (x && !x.evento && x.cliente) li.remove(); }
    if (!u.children.length) { h.remove(); u.remove(); }
  }
  /* le linee rimaste senza niente sotto, e quella in cima */
  for (const g of [...box.querySelectorAll('.rankgap')]) if (!g.nextElementSibling || g.nextElementSibling.classList.contains('rankgap')) g.remove();
  if (box.firstElementChild && box.firstElementChild.classList.contains('rankgap')) box.firstElementChild.remove();
  if (scelte) { if (box.querySelector('.trow')) { const h = el('div', 'clin giam'); h.appendChild(el('b', null, 'Senza cliente')); box.prepend(scelte, h); } else box.replaceChildren(scelte); }
  else if (!box.childNodes.length) box.appendChild(el('p', 'vuoto', 'Nessuna task tua nella pool')); return solo;
}
paintDrawer = () => { soloCl = vistaPool($('drawerList'), soloCl, scegliSolo, bolleT, _pool, false); };
paintPesca = () => { const b = $('pescaList'); soloP = vistaPool(b, soloP, scegliP, bolleP, () => pescaIn(b), true); };
/* ---- una task in piu' sessioni, anche di giorni diversi ----
   Si toccano tutte quelle che servono e si conferma. Nello stesso giorno resta una task sola, con una spunta per sessione. Per ogni altro
   giorno c'e' una copia: PV.serie[id] = gruppo dice che sono la stessa cosa, cosi' riaprendo la scelta si vedono tutte accese */
const dlgPS = (() => { const d = el('dialog', 'chiusura'); d.id = 'piusess'; document.body.appendChild(d); d.addEventListener('click', e => { if (e.target === d) d.close(); }); return d; })();
const serieDi = id => { const g = PV.serie[id]; return g ? tstore.tasks.filter(x => PV.serie[x.id] === g) : tstore.tasks.filter(x => x.id === id); };
/* sono una cosa sola: nome, cliente, importanza e descrizione cambiati in una cambiano in tutte */
{ const CAMPI = ['nome', 'cliente', 'rank', 'desc'], ora = x => JSON.stringify(CAMPI.map(c => x[c] || '')), viste = new Map(), _t = touch;
  touch = () => {
    const gr = new Map(); for (const x of tstore.tasks) if (!x.evento && PV.serie[x.id]) { const g = PV.serie[x.id]; if (!gr.has(g)) gr.set(g, []); gr.get(g).push(x); }
    for (const l of gr.values()) { const m = l.filter(x => viste.has(x.id) && viste.get(x.id) !== ora(x)); if (m.length && m.length < l.length) for (const y of l) for (const c of CAMPI) y[c] = m[0][c]; }
    viste.clear(); for (const l of gr.values()) for (const x of l) viste.set(x.id, ora(x)); _t();
  }; }
const giorniS = () => [0, 1, 2, 3, 4, 5, 6, 7].map(n => kPiu(oggiK(), n)).filter(canSchedule);
const fattaT = x => fattaMenu(x) || !!(x.giorno && taskFatta(x, dayChecks(x.giorno)));
/* una task di un cliente cancellata prima di farla: nella sua scheda resta la riga barrata, PV.cancl[id] = { n, c, q }. Se torna, con
   Annulla o dall'altro apparecchio, non conta piu' (schedaCl). Si chiama prima di toglierla */
function segnaCanc(x) {
  if (!x || x.evento || !x.cliente || fattaT(x) || serieDi(x.id).some(y => y.id !== x.id)) return;
  PV.cancl[x.id] = { n: x.nome, c: x.cliente, q: oggiK() }; for (const id in PV.cancl) if (PV.cancl[id].q < kPiu(oggiK(), -60)) delete PV.cancl[id]; salvaPV();
}
{ const _el = eliminaTask; eliminaTask = id => { segnaCanc(findTask(id)); _el(id); }; }
{ let x = null; $('tElimina').addEventListener('click', () => { const y = ed && ed.id && findTask(ed.id); x = y && !y.evento && !fattaT(y) ? Object.assign({}, y, { giorno: null }) : null; }, true);
  $('tElimina').addEventListener('click', () => { if (x && !findTask(x.id)) { segnaCanc(x); tutto(); } x = null; }); }
/* le sessioni in cui sta adesso, contando le copie negli altri giorni */
function selDi(id, piu) { const sel = new Map(giorniS().map(k => [k, new Set()])); if (piu && !sel.has(piu.k)) sel.set(piu.k, new Set()); for (const y of id ? serieDi(id) : []) if (y.giorno && sel.has(y.giorno)) for (const g of gwsDi(y.gws)) sel.get(y.giorno).add(g); if (piu) sel.get(piu.k).add(piu.g); return sel; }
/* un giorno per riga, le sue sessioni accanto: un tocco accende, un altro spegne */
const corteS = n => n.replace(/^Golden Hour$/i, 'Golden').replace(/^Easiest G-?\s?Work Session$/i, 'Easiest').replace(/\s*G-?\s?Work\b/i, m => (/^G/i.test(m.trim()) && /^G-?\s?Work\s+Session/i.test(n) ? '' : ' GW')).replace(/^\s*Session /i, 'S. ').replace(/ Sess(?:ion)?\.?$/i, '').trim();
/* chiusi = nell'editor: si vedono oggi, domani e dopodomani, gli altri giorni stanno in una tendina */
function grigliaSess(sel, cambia, chiusi) {
  const l = el('div', 'psl'), o = oggiK(), ult = kPiu(o, 2), piu = el('div', 'psaltri'), tn = bt('pstog', '', () => { piu.hidden = !piu.hidden; dice(); }); tn.type = 'button'; piu.hidden = true;
  const dice = () => { const n = [...sel].reduce((a, [k, q]) => a + (k > ult ? q.size : 0), 0); tn.textContent = 'Altri giorni'; if (n) tn.appendChild(el('em', null, n + (n === 1 ? ' scelta' : ' scelte'))); tn.appendChild(el('i', null, piu.hidden ? '▾' : '▴')); tn.setAttribute('aria-expanded', !piu.hidden); };
  for (const [k, q] of sel) {
    const v = routineFor(k).filter(lavoro); if (!v.length) continue; const r = el('div', 'psr'), w = el('div', 'psc'); r.appendChild(el('b', null, k === o ? 'Oggi' : k === kPiu(o, 1) ? 'Domani' : maiu(corto(k).split(' ').slice(0, 2).join(' '))));
    for (const t of v) { const b = bt('chip', corteS(nomeTappa(t)), () => { if (q.has(t.gws)) q.delete(t.gws); else q.add(t.gws); dis(); dice(); cambia(); }, null, nomeTappa(t) + ', ' + lungo(k)), dis = () => { const su = q.has(t.gws); b.classList.toggle('sel', su); b.setAttribute('aria-pressed', su); }; b.type = 'button'; dis(); w.appendChild(b); }
    r.appendChild(w); (chiusi && k > ult ? piu : l).appendChild(r);
  }
  if (piu.childNodes.length) { dice(); l.appendChild(tn); l.appendChild(piu); }
  return l;
}
function scegliSessioni(id, prima) {
  const x = findTask(id); if (!x || x.evento) return; const sel = selDi(id, prima), box = el('div', 'chiusura-box'), z = el('div', 'chiusura-btn'), si = bt('btn btn-ok', '', () => { dlgPS.close(); mettiSessioni(id, sel); });
  const conta = () => { const n = [...sel.values()].reduce((a, v) => a + v.size, 0); si.textContent = n ? 'Metti in ' + n + (n === 1 ? ' sessione' : ' sessioni') : 'Rimetti nella pool'; };
  box.appendChild(el('h2', 'chiusura-tit', x.nome)); box.appendChild(el('p', 'chiusura-day', 'Tocca tutte le sessioni che vuoi')); box.appendChild(grigliaSess(sel, conta));
  z.appendChild(bt('btn', 'Annulla', () => dlgPS.close())); z.appendChild(si); box.appendChild(z); conta(); dlgPS.textContent = ''; dlgPS.appendChild(box); dlgPS.showModal();
}
/* le task gia' messe in altre sessioni e non ancora spuntate: si possono mettere anche in questa */
/* all'inizio solo le mie generali; quelle dei clienti, col report ai clienti, stanno sotto «Clients», quelle delle attivita' sotto «My bus.» */
const dove_ = (x, solo) => { const c = CLIENTI.find(y => y.id === x.cliente), rep = /^report-\d{4}/.test(x.id); return (!c && !rep) || (solo === 'cli' ? rep || !!(c && !c.mia) : solo === 'mie' ? !!(c && c.mia) : !!solo && x.cliente === solo); };      /* col filtro, le sue e quelle senza cliente */
function giaMesse(k, g, solo) {
  const viste = new Set(), o = oggiK();
  return tstore.tasks.filter(x => !x.evento && x.giorno && x.giorno >= o && !taskFatta(x, dayChecks(x.giorno)) && dove_(x, solo) && !serieDi(x.id).some(y => y.giorno === k && gwsDi(y.gws).includes(g)))
    .sort((a, b) => (solo ? dove_(a, '') - dove_(b, '') : 0) || (a.giorno < b.giorno ? -1 : a.giorno > b.giorno ? 1 : a.rank < b.rank ? -1 : a.rank > b.rank ? 1 : 0)).filter(x => { const q = PV.serie[x.id] || x.id; return !viste.has(q) && viste.add(q); });
}
const doveSta = x => serieDi(x.id).filter(y => y.giorno && y.giorno >= oggiK()).sort((a, b) => (a.giorno < b.giorno ? -1 : 1)).map(y => (y.giorno === oggiK() ? 'oggi' : y.giorno === kPiu(oggiK(), 1) ? 'domani' : corto(y.giorno).split(' ').slice(0, 2).join(' ')) + ' ' + gwsDi(y.gws).map(g => { const t = routineFor(y.giorno).find(q => q.gws === g); return t ? corteS(nomeTappa(t)) : ''; }).filter(Boolean).join(', ')).join(' · ');
const ancheQui = (id, k, g) => mettiSessioni(id, selDi(id, { k: k, g: g }));
function mettiSessioni(id, sel) {
  const x = findTask(id); if (!x) return; const f = foto(), l = serieDi(id).filter(y => !y.giorno || sel.has(y.giorno)), via = y => { togliSpunte(y); delete PV.orari[y.id]; delete PV.ordine[y.id]; }, libere = []; let n = 0; const usate = [];
  for (const y of l) if (!y.giorno || !sel.get(y.giorno).size) { via(y); y.giorno = null; y.gws = null; delete y.fatta; if (y.id === id) libere.unshift(y); else libere.push(y); }      /* si riusano per i giorni nuovi, prima quella toccata */
  for (const [k, g] of sel) {
    if (!g.size) continue; const gws = [...g].sort((a, b) => a - b); n += gws.length; let y = l.find(q => q.giorno === k);
    if (y) for (const q of gwsDi(y.gws)) { if (!g.has(q)) setCheck(k, chiaveTask(y, q), false); }
    else if ((y = libere.shift())) y.giorno = k; else { y = { id: newId(), nome: x.nome, desc: x.desc || '', rank: x.rank, cliente: x.cliente || null, giorno: k, gws: null, creata: new Date().toISOString() }; tstore.tasks.push(y); }
    y.gws = gws; delete y.fatta; riapriSessione(y); usate.push(y);
  }
  /* avanzate: se non ne resta nessuna una torna nella pool, le altre erano copie */
  if (!usate.length && libere.length) usate.push(libere.shift()); for (const y of libere) { tstore.tasks = tstore.tasks.filter(q => q !== y); delete PV.serie[y.id]; }
  const gr = PV.serie[id] || 's' + newId(), tutte = new Set(usate.concat(serieDi(id)).map(y => y.id)); for (const q of tutte) { if (tutte.size > 1) PV.serie[q] = gr; else delete PV.serie[q]; }
  salvaTutto(); annullabile(n ? 'Messa in ' + n + (n === 1 ? ' sessione' : ' sessioni') : 'Rimessa nella pool', f);
}
/* dai tre puntini di una task */
menuDalMenu = (id, b) => { const x = rigaMenu(id); if (!x) return; if (x.evento) return openEditor(id); apriFoglio(x.nome, [{ k: 'sess', lab: 'Metti nelle sessioni', ic: 'gi' }, { k: 'modifica', lab: 'Modifica', ic: 'pe' }, { k: 'elimina', lab: 'Elimina', ic: 'ce', rosso: true }], v => { if (v === 'sess') scegliSessioni(id); else if (v === 'modifica') openEditor(id); else if (v === 'elimina') eliminaTask(id); }); };
/* da dentro la task le sessioni si toccano subito, senza altre finestre: anche piu' d'una e in giorni diversi */
{
  const z = el('div', 'edsess'), F = $('editorForm'), _oe = openEditor; let sel = null, chi = null; $('tGiorno').hidden = true; $('tGiorno').after(z); { const t = $('tCampiGiorno').querySelector('.commento-lab'); if (t) t.textContent = 'Sessioni'; }
  const pieni = () => [...sel].filter(([, v]) => v.size);
  openEditor = (id, q) => {
    const diretta = !id && !!q && q.gws != null;      /* nuova, dal + di una sessione: va li', senza chiedere altro */
    _oe(id, q); $('tCampiGiorno').classList.toggle('diretta', diretta); z.textContent = ''; sel = null; if (!ed || ed.evento) return; sel = selDi(ed.id, null); if (ed.giorno && sel.has(ed.giorno)) for (const g of ed.gws) sel.get(ed.giorno).add(g);
    z.appendChild(grigliaSess(sel, () => { const p = pieni(), mio = p.find(([k]) => k === ed.giorno) || p[0]; ed.giorno = mio ? mio[0] : null; ed.gws = mio ? [...mio[1]].sort((a, b) => a - b) : []; paintEditor(); }, true));
  };
  F.addEventListener('submit', () => { chi = sel && ed && !ed.evento ? { id: ed.id, n: tstore.tasks.length, sel: sel } : null; }, true);
  F.addEventListener('submit', () => setTimeout(() => {
    const q = chi; chi = null; if (!q || ed || dlgEd.open) return; const x = q.id ? findTask(q.id) : tstore.tasks.length > q.n ? tstore.tasks[tstore.tasks.length - 1] : null; if (!x) return;
    /* una sessione sola in un giorno l'ha gia' salvata la finestra; il resto si sistema qui */
    if ([...q.sel.values()].filter(v => v.size).length > 1 || serieDi(x.id).length > 1) mettiSessioni(x.id, q.sel);
  }));
}
/* dalla finestra «Aggiungi alla sessione»: un tocco sulla task la mette li', «Più sessioni» apre la scelta con quella gia' accesa */
/* in fondo alla pool, le task gia' in altre sessioni */
function righeGia(box, v) {
  if (!v.length) return; box.appendChild(el('div', 'clin giam')).appendChild(el('b', null, 'Già in altre sessioni')); const u = el('ul', 'trows');
  for (const x of v) { const li = el('li', 'trow'); li.dataset.gia = x.id; li.appendChild(rango(x.rank, x.id)); li.appendChild(el('span', 'tname', x.nome)); li.appendChild(el('span', 'twhen', doveSta(x))); u.appendChild(li); } box.appendChild(u);
}
{ const _pp = paintPesca; paintPesca = () => { _pp(); righeGia($('pescaList'), giaMesse(pescaKey, pescaGws, soloP)); };
  $('pescaList').addEventListener('click', ev => { const li = ev.target.closest('[data-gia]'); if (!li) return; const k = pescaKey, g = pescaGws; dlgPesca.close(); ancheQui(li.dataset.gia, k, g); }); }      /* un tocco sulla riga e la task entra nella sessione: le altre sessioni si scelgono poi, dalla task */
{ const _op = openPesca; openPesca = (g, k) => { soloP = ''; _op(g, k); $('pescaList').scrollTop = 0; }; }

/* ------------------------------------------------- calendario, per finta --- */
function caricaEventi() {
  if (!window.PROVA) {                 /* gli appuntamenti scritti qui si uniscono a quelli di Google */
    if (!cal || !cal.days) return; for (const k in PV.impG) if (k < oggiK() && !cal.days[k]) cal.days[k] = JSON.parse(JSON.stringify(PV.impG[k]));
    for (const k in cal.days) if (Array.isArray(cal.days[k])) cal.days[k] = cal.days[k].filter(e => !e.mio);
    for (const e of PV.eventi) (cal.days[e.k] = cal.days[e.k] || []).push(Object.assign({ mio: true }, e));
    for (const k in cal.days) if (Array.isArray(cal.days[k])) cal.days[k].sort((a, b) => String(a.start).localeCompare(String(b.start)));
    return;
  }
  const days = {};
  for (let n = -30; n <= 30; n++) days[dayKey(shift(today(), n))] = [];
  for (const e of PV.eventi) if (days[e.k]) days[e.k].push(e);
  for (const k in days) days[k].sort((a, b) => a.start.localeCompare(b.start));
  cal = { generatedAt: 'prova', days: days }; calAt = Date.now(); calErr = false; loaded = true;
}
if (window.PROVA) { loadCalendar = async () => {}; pullTasks = async () => {}; pushTasks = async () => {}; loadBeat = async () => {}; }

/* ------------------------------------------------- testata e barra bassa --- */
const VOCI = [['storie', 'Storie', 'li'], ['storico', 'Storico', 'st'], ['review', 'Weekly Review', 'rv'], ['clienti', 'Clienti', 'cl'], ['impostazioni', 'Impostazioni', 'im']];
(() => {
  const d = document.querySelector('.daybar');
  const g = el('span'); g.id = 'vgio'; d.insertBefore(g, $('next'));
  /* la card dell'avanzamento: scorre via con la giornata; quando non si vede piu' il conto passa accanto a «oggi» */
  const c = el('section', 'conto'), cs = el('div', 'contos'), n = el('span', 'pconta'); c.setAttribute('aria-label', 'Avanzamento della checklist'); n.id = 'pconta';
  const ct = el('p', 'contot'), cq = el('b'); cq.id = 'contoq'; ct.appendChild(el('span', null, 'Checklist')); ct.appendChild(cq); cs.appendChild(ct); cs.appendChild(document.querySelector('.prog')); c.appendChild(cs); c.appendChild(n); document.querySelector('main').prepend(c);
  if (window.IntersectionObserver) new IntersectionObserver(v => document.body.classList.toggle('contovia', !v[v.length - 1].isIntersecting), { rootMargin: '-90px 0px 0px' }).observe(c);
  for (const [id, i] of [['prev', 'sx'], ['next', 'dx']]) $(id).innerHTML = ico(i);
  /* sul PC le viste stanno in riga, senza passare dal Menu */
  const z = el('div', 'vpc'); z.id = 'vpc';
  for (const [m, t, f] of [['lista', 'Checklist', () => modoFissa(false)], ['day', 'Giorno', () => modoFissa(true, 'day')], ['week', 'Settimana', () => modoFissa(true, 'week')], ['ed', 'Editor', () => apriRoutine(null)]]) { const b = bt('', t, f); b.dataset.m = m; z.appendChild(b); }
  d.appendChild(z);
  $('prev').setAttribute('aria-label', 'Giorno prima'); $('next').setAttribute('aria-label', 'Giorno dopo');

  const nav = el('nav', 'pnav'); nav.id = 'pnav';
  const v = (id, t, i, fn) => { const b = bt('', t, () => { if (id !== 'menu' && chiudiMenu() && b.classList.contains('on')) return; fn(); }, i); b.dataset.v = id;      /* a menu aperto, un tocco su dove si e' gia' lo chiude e basta */ nav.appendChild(b); return b; };
  v('oggi', 'Oggi', 'og', () => { chiudiTutto(); if (modL) apriPunto(null); if (fissa) modoFissa(false); vaiOggi(); });
  v('wo', 'Workout', 'wo', () => { if ($('wdrawer').classList.contains('open')) { chiudiTutto(); paintNav(); } else { setTab('w'); apriPagWk(); } });
  v('prog', 'Settimana', 'gr', () => { if (pagina && PROG.includes(pagina.n)) { chiudiTutto(); return paintNav(); } chiudiTutto(); vai(progr); });
  v('ta', 'Task', 'ta', () => { const on = !$('drawer').classList.contains('open'); chiudiTutto(); if (on) openMenu(true); paintNav(); });
  v('menu', 'Menu', 'mn', apriMenu).setAttribute('aria-haspopup', 'menu');      /* il Menu sta qui e in nessun altro posto: si apre da ogni schermata (Gabriele, 29 dicembre 2026) */
  /* sul PC la barra sta a sinistra e ha gia' le voci del Menu una per una */
  nav.appendChild(el('hr')); for (const [id, t, i] of VOCI) v(id, t, i, () => apriVoce(id)).classList.add('solopc');
  document.body.appendChild(nav);
})();
const apriVoce = n => { svAp = false; if (n === 'review') revPasso = 0; cambia(n); };
function vaiOggi() { if (viewKey !== oggiK()) $('dateBtn').click(); else scrollTo({ top: 0 }); }
/* «Settimana», che fino al 29 dicembre 2026 si chiamava «Programma»: la settimana e le task di domani, in due linguette. Si riapre sull'ultima guardata */
const PROG = ['settimana', 'domani']; let progr = 'settimana';
function linguette(c, q) { progr = q; const z = el('div', 'viste due'); for (const [n, t] of [['settimana', 'Settimana'], ['domani', 'Domani']]) { const b = bt(q === n ? 'on' : '', t, () => { if (q !== n) { vai(n); $('pag').querySelector('.pagc').scrollTop = 0; } }); b.setAttribute('aria-pressed', q === n); z.appendChild(b); } c.appendChild(z); }
const cambia = n => { const era = pagina && pagina.n === n; chiudiTutto(); if (!era) vai(n); };
function paintNav() {
  const q = pagina ? (PROG.includes(pagina.n) ? 'prog' : pagina.n) : $('wdrawer').classList.contains('open') ? 'wo' : $('drawer').classList.contains('open') ? 'ta' : '';
  const qv = { '': fissa ? '' : 'oggi', storia: 'storie', widget: 'impostazioni' }[q], qn = qv === undefined ? q : qv;
  const me = !!$('pmenu'), quiM = me || !['oggi', 'wo', 'prog', 'ta'].includes(qn);      /* tutto quello che non sta nella barra sta nel Menu */
  for (const b of document.querySelectorAll('#pnav [data-v]')) { const on = b.dataset.v === 'menu' ? quiM : !me && b.dataset.v === qn; if (b.dataset.v === 'menu') b.setAttribute('aria-expanded', me); b.classList.toggle('on', on); if (on) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); }
  const m = $('vpc'); if (m) for (const b of m.children) b.setAttribute('aria-pressed', b.dataset.m === (!fissa ? 'lista' : vista));
  document.body.classList.toggle('pan', !!q); document.body.classList.toggle('edi', q === 'modifica' || q === 'fissa');
  if (!q) riempi();
}
/* sul PC accanto alla giornata c'e' sempre qualcosa: se non si e' scelto altro, le task */
let riempiT = 0;
function riempi() { clearTimeout(riempiT); if (!suPC.matches) return; riempiT = setTimeout(() => { if (suPC.matches && !(fissa && vista === 'week') && !pagina && !$('drawer').classList.contains('open') && !$('wdrawer').classList.contains('open')) openMenu(true); }); }
suPC.addEventListener('change', () => { chiudiTutto(); render(); });
{ const a = openMenu, b = openW; openMenu = on => { a(on); paintNav(); }; openW = on => { b(on); paintNav(); }; }
/* il dito di lato (27 dicembre 2026). Dalla checklist: a destra Workout, a sinistra Task. Da Settimana: a destra Workout, a sinistra la
   checklist. Dalle altre pagine, che stanno nel Menu, si torna alla checklist. Non vale dove il dito serve ad altro: scrivere, trascinare, una fila che scorre di lato */
{ let da = null; document.addEventListener('touchstart', e => { da = e.target; }, { passive: true, capture: true });
  const occupato = n => { for (; n && n.nodeType === 1 && n !== document.body; n = n.parentElement) if (n.matches('input,textarea,select,[contenteditable=true],.man,.disco,.chiprow') || (n.scrollWidth > n.clientWidth + 2 && /auto|scroll/.test(getComputedStyle(n).overflowX))) return true; return false; };
  const _gf = gestoFine; gestoFine = (x, y) => {
    if (!pagina || suPC.matches || $('drawer').classList.contains('open') || $('wdrawer').classList.contains('open')) return _gf(x, y);
    const dx = x - gx0, ok = gValido && Math.abs(dx) >= CORSA && Math.abs(dx) >= Math.abs(y - gy0) * DECISO; gValido = false;
    if (!ok || $('pag').dataset.ed || occupato(da)) return;
    const n = pagina.n, dove = PROG.includes(n) && dx > 0 ? 'wo' : ''; chiudiTutto(); if (dove) $('pnav').querySelector('[data-v=' + dove + ']').click();
  }; }
function chiudiTutto() { const m = $('pmenu'); if (m) m.remove(); chiudiSotto(); openMenu(false); openW(false); $('velo').hidden = true; chiudiPagina(); }
/* torna true se era aperto */
function chiudiMenu() { const m = $('pmenu'); if (!m) return false; m.remove(); paintNav(); return true; }
function apriMenu() {
  if (chiudiMenu()) return;
  /* il foglio che sale dal basso: #pmenu e' il velo, dentro c'e' il foglio. Si chiude toccando fuori, tirandolo giu' o ritoccando «Menu» */
  const m = el('div', 'pmenu'), z = el('div', 'foglio'); m.id = 'pmenu'; z.setAttribute('role', 'menu'); m.appendChild(z);
  const giornata = !pagina && !$('wdrawer').classList.contains('open') && !$('drawer').classList.contains('open');
  /* la voce di dove si e' gia' ha il segno, e toccarla chiude il menu e basta */
  const v = (t, qui, f, i) => { const b = bt('', t, () => { chiudiMenu(); if (!qui) f(); }, i); b.setAttribute('role', 'menuitem'); if (qui) { b.setAttribute('aria-current', 'page'); b.appendChild(el('em', null, '✓')); } z.appendChild(b); return b; };
  const voce = ([id, t, i]) => v(t, !!pagina && pagina.n === id, () => apriVoce(id), i);
  voce(VOCI[0]);
  v('Checklist', giornata && !fissa, () => { chiudiTutto(); if (fissa) modoFissa(false); }, 'ck'); v('Routine fissa', giornata && fissa, () => { if (fissa) chiudiTutto(); else modoFissa(true); }, 'ro');
  if (fissa) {
    for (const [k, n, i] of [['day', 'Giorno', 'gi'], ['week', 'Settimana', 'se']]) v(n, giornata && vista === k, () => modoFissa(true, k), i).classList.add('vsub');
    v('Editor', !!pagina && pagina.n === 'fissa', () => apriRoutine(null), 'pe').classList.add('vsub');
  }
  VOCI.slice(1).forEach(voce);
  document.body.appendChild(m); paintNav(); m.addEventListener('click', chiudiMenu);
  let y0 = null; z.addEventListener('touchstart', e => { y0 = z.scrollTop > 0 ? null : e.touches[0].clientY; }, { passive: true });
  z.addEventListener('touchend', e => { if (y0 != null && e.changedTouches[0].clientY - y0 > 70) chiudiMenu(); y0 = null; }, { passive: true });
}

const cambiaTema = chiaro => { document.querySelector('#temaScelta [data-tema=' + (chiaro ? 'light' : 'dark') + ']').click(); tutto(); };

/* ---------------------------------------------------------------- pagine --- */
let pagina = null;
function vai(n, a) { chiudiSotto(); openMenu(false); openW(false); pagina = { n: n, a: a }; PAGINE[n](a); paintNav(); }
function chiudiPagina() { Object.assign(vale, { k: '', v: 'g', n: 2 }); pagina = null; const p = $('pag'); if (p) p.remove(); paintNav(); }
function foglio(tit, indietro, destra) {
  let p = $('pag'); if (p && p.dataset.ed) { p.remove(); p = null; } const y = p && p.dataset.t === tit ? p.querySelector('.pagc').scrollTop : 0;
  if (!p) { p = el('section', 'pag'); p.id = 'pag'; document.body.appendChild(p); }
  p.textContent = ''; p.dataset.t = tit;
  const h = el('div', 'pagt'); h.appendChild(bt('ind', '', indietro || chiudiPagina, 'sx', 'Indietro')); h.appendChild(el('h2', null, tit));
  if (destra) h.appendChild(destra);
  p.appendChild(h); const c = el('div', 'pagc'); p.appendChild(c); setTimeout(() => { c.scrollTop = y; });
  return c;
}
const apertiSt = {};
const durataP = m => m >= 60 ? Math.floor(m / 60) + ' h' + (m % 60 ? ' ' + m % 60 + ' min' : '') : m + ' min';
/* Un giorno, punto per punto in ordine di ora. Di oggi solo quello che e' gia' passato. */
function puntiDel(k) {
  const l = routineFor(k), c = dayChecks(k), ch = childrenOf(k), posti = {}, d = new Date(), ora = d.getHours() * 60 + d.getMinutes();
  l.forEach((t, i) => { if (t.gws != null) posti[t.gws] = i; });
  return l.map((t, i) => ({
    t: t, i: i, ora: orario(l, i), nome: t.pasto ? nomeTappa(t) : visto(k, t), fatto: !!c[t.id], futuro: k === oggiK() && fineTappa(l, i) > ora,
    task: ch[i].filter(e => e.task || e.mancata).map(e => ({ nome: (e.task || e.mancata).nome, fatto: !!(e.task && c[e.id]) }))
      .concat((archivio[k] || []).filter(x => gwsDi(x.gws).some(g => posti[g] === i)).map(x => ({ nome: x.nome, fatto: true })))
      .concat(lavoro(t) ? inVista(k, t).filter(r => c[chiaveNota(t.id, r)]).map(r => ({ nome: r, fatto: true })) : (PV.rapporti[k] || {})[t.id] && !allena(t) ? (t.nota || '').split('\n').filter(Boolean).map(r => ({ nome: r, fatto: !!c[chiaveNota(t.id, r)] })) : [])
      .concat(((PV.tolte[k] || {})[t.id] || []).map(n => ({ nome: n, tolta: true }))),
    eventi: ch[i].filter(e => !e.task && !e.mancata), rap: (PV.rapporti[k] || {})[t.id]
  })).filter(p => !p.futuro || p.fatto || p.rap);
}
const traccia = k => routineFor(k).length > 0 && (!!(checks[k] && Object.keys(checks[k]).length));
const completo = k => { const y = tally(k); return y.total > 0 && y.done === y.total; };
/* quello che ne penso io, nel suo giorno e nella sua settimana */
function parereT(t) { const d = el('div', 'par'); d.appendChild(el('small', null, 'Il mio parere')); d.appendChild(testoLungo(t)); return d; }
const contoT = k => { const y = tally(k); return y.total ? y.done + '/' + y.total : ''; };
/* chiuso: data e conto. Un tocco e si apre, ora per ora. */
function giornoPassato(k) {
  const box = el('div', 'gio'), ap = !!apertiSt[k], h = bt('giot', '', () => { apertiSt[k] = !ap; tutto(); }), pa = PV.pareri[k];
  box.dataset.k = k; h.setAttribute('aria-expanded', ap);
  h.appendChild(el('span', null, lungo(k) + (k === oggiK() ? ' · oggi' : ''))); h.appendChild(el('em', null, [pa && !ap && 'parere', !ap && storieDi(k).length && 'storia', contoT(k)].filter(Boolean).join(' · ') + (ap ? '  ▴' : '  ▾'))); box.appendChild(h);
  if (!ap) return box;
  const st = storieGiorno(k); if (pa) box.appendChild(parereT(pa)); if (st) box.appendChild(st); if ((pa || st) && k < oggiK() && !traccia(k)) return box;
  box.appendChild(corpoGiorno(k)); return box;
}
/* il giorno punto per punto. Senza nessuna spunta si vedono solo i punti che avevano dentro qualcosa */
function corpoGiorno(k) {
  const u = el('ul', 'ore'), vuoto = k < oggiK() && !traccia(k);
  for (const p of puntiDel(k)) {
    if (vuoto && !p.task.length && !p.eventi.length && !p.rap) continue;
    const li = el('li', p.fatto ? 'f' : 'n'); li.appendChild(el('i', null, p.fatto ? '✓' : '○'));
    const d = el('div'), h = el('p', 'oh'); h.appendChild(el('b', null, p.nome)); h.appendChild(el('span', 'ptime', p.ora)); d.appendChild(h);
    /* le sotto-task in fila, una di fianco all'altra */
    if (p.task.length && lavoro(p.t)) { const f = el('ul', 'stt'); for (const x of p.task) f.appendChild(el('li', x.tolta ? 'tol' : x.fatto ? 'si' : 'no', x.nome)); d.appendChild(f); }      /* una per riga: la spunta c'e' solo se l'ho messa davvero */
    else if (p.task.length) { const f = el('p', 'fila'); for (const x of p.task) f.appendChild(el('span', x.tolta ? 'tol' : x.fatto ? '' : 'no', (x.tolta ? '– ' : x.fatto ? '✓ ' : '○ ') + x.nome)); d.appendChild(f); }
    for (const e of p.eventi) {
      const [a, b] = txtB(e.txt).split('–'), se = statoEv(e.evId), v = el('p', 'oh ev' + (se && se.s === 'no' ? ' saltato' : '')); v.appendChild(el('span', 'evn', (!se ? '○ ' : se.s === 'no' ? '✕ ' : '✓ ') + e.title)); v.appendChild(el('span', 'ptime', a + ' · ' + (se && se.s === 'no' ? 'saltato' : durataP(se && se.min || minutesOf(b) - minutesOf(a))))); d.appendChild(v);
      if (PV.esiti[e.evId]) d.appendChild(testoLungo(PV.esiti[e.evId]));
    }
    if (p.rap) d.appendChild(rapStorico(k, p));
    li.appendChild(d); u.appendChild(li);
  }
  if (!u.childNodes.length) u.appendChild(el('li', '', k < oggiK() ? 'Nessuna spunta' : 'Ancora niente'));
  return u;
}
/* il rapporto di una sessione, chiuso: aprendolo si legge parola per parola quello che ho detto */
const rapAp = new Set();
function rapStorico(k, p) {
  const q = k + '|' + p.t.id, d = el('div', 'strap'), x = el('p', 'strt', p.rap), b = bt('strb', '', () => { if (rapAp.has(q)) rapAp.delete(q); else rapAp.add(q); dis(); });
  const dis = () => { const su = rapAp.has(q); x.hidden = !su; b.textContent = 'Rapporto ' + (su ? '▴' : '▾'); b.setAttribute('aria-expanded', su); }; b.setAttribute('aria-label', 'Rapporto di ' + p.nome); d.appendChild(b); d.appendChild(x); dis(); return d;
}
/* un resoconto lungo: tre righe, un tocco e si legge tutto */
function testoLungo(t) {
  const p = el('p', 'lungo', t); p.addEventListener('click', () => p.classList.toggle('tutto'));
  setTimeout(() => { if (p.scrollHeight > p.clientHeight + 2) p.classList.add('taglia'); }); return p;
}
const lunediDi = k => kPiu(k, -((new Date(k + 'T00:00:00').getDay() + 6) % 7));
const fMese = new Intl.DateTimeFormat('it-IT', { month: 'long', year: 'numeric' });
const corto = k => fGc.format(new Date(k + 'T00:00:00'));
let stVista = 'giorni', stSett = 0, stMese = 0, stQuanti = 14;
/* ‹ periodo › : avanti solo fino ad adesso */
function sceltaPeriodo(txt, n, set) {
  const d = el('div', 'peri'); d.appendChild(bt('ind', '', () => { set(n - 1); tutto(); }, 'sx', 'Prima')); d.appendChild(el('b', null, txt));
  const a = bt('ind', '', () => { set(n + 1); tutto(); }, 'dx', 'Dopo'); a.disabled = n >= 0; d.appendChild(a); return d;
}
/* la settimana: per ogni giorno, solo quello che ho mancato */
function vistaSettimana(c) {
  const lun = kPiu(lunediDi(oggiK()), stSett * 7), gg = [0, 1, 2, 3, 4, 5, 6].map(n => kPiu(lun, n)).filter(k => k <= oggiK() && traccia(k)), vg = [0, 1, 2, 3, 4, 5, 6].map(n => kPiu(lun, n)).filter(k => gg.includes(k) || PV.pareri[k]);
  c.appendChild(sceltaPeriodo(corto(lun).replace(/^\S+ /, '') + ' – ' + corto(kPiu(lun, 6)).replace(/^\S+ /, ''), stSett, v => { stSett = v; }));
  if (PV.pareriS[lun]) c.appendChild(parereT(PV.pareriS[lun]));
  if (!vg.length) { if (!PV.pareriS[lun]) c.appendChild(el('p', 'nt', 'Nessun dato in questa settimana')); return; }
  const chiusi = gg.filter(k => k < oggiK() || completo(k)), si = chiusi.filter(completo).length;
  /* in alto l'anello e i sette giorni; sotto, un riquadro per ogni giorno con quello che manca */
  const t = el('div', 'settv'), an = el('div', 'anello'), gz = el('div', 'settg'); an.style.setProperty('--q', (chiusi.length ? si / chiusi.length * 100 : 0) + '%'); an.appendChild(el('b', null, si + '/' + chiusi.length)); an.setAttribute('role', 'img'); an.setAttribute('aria-label', 'Checklist completa ' + si + ' giorni su ' + chiusi.length); t.appendChild(an);
  for (let n = 0; n < 7; n++) { const k = kPiu(lun, n), c1 = gg.indexOf(k) >= 0, y = c1 && tally(k), d = el('span', c1 && completo(k) ? 'pieno' : c1 ? '' : 'spento'); d.appendChild(el('small', null, 'LMMGVSD'[n])); d.appendChild(el('i', null, !c1 ? '' : completo(k) ? '✓' : String(y.total - y.done))); gz.appendChild(d); }
  t.appendChild(gz); c.appendChild(t);
  for (const k of vg) {
    const u = el('ul', 'no'), y = tally(k), con = gg.includes(k);
    if (con) for (const p of puntiDel(k)) { if (!p.fatto) u.appendChild(el('li', '', p.nome)); for (const x of p.task) if (!x.fatto && !x.tolta) u.appendChild(el('li', p.fatto ? '' : 'so', x.nome + (p.fatto ? ' · ' + p.nome : '')));
      for (const e of p.eventi) { const se = statoEv(e.evId); if (!se || se.s === 'no') u.appendChild(el('li', (p.fatto ? '' : 'so') + (se ? ' saltato' : ''), e.title + (se ? ' · saltato' : ''))); } }
    const b = el('div', 'gio riq' + (u.childNodes.length || !con ? '' : ' tuttook')), h = bt('giot', '', () => vaiGiorno(k)); b.dataset.k = k; h.appendChild(el('span', null, lungo(k) + (k === oggiK() ? ' · oggi' : ''))); h.appendChild(el('em', null, completo(k) ? '✓' : contoT(k))); b.appendChild(h);
    if (PV.pareri[k]) b.appendChild(parereT(PV.pareri[k]));
    if (u.childNodes.length) b.appendChild(u); c.appendChild(b);
  }
}
/* il mese: quante volte tutta la checklist, e il calendario dei giorni */
/* Storico, Clienti: i problemi ancora aperti in cima, poi per ogni cliente le visibilita' e i problemi scritti nella review, dai piu' nuovi */
const stCl = {};
function vistaClienti(c) {
  const v = CLIENTI.filter(x => x.mia || mioCl(x)).map(x => {
    const l = []; for (const p of pianiDi(x.id)) {
      for (const y of (p.visS || []).concat(p.visT ? [{ t: p.visT, q: p.visQ }] : [])) l.push({ g: 'v', t: y.t, q: y.q || p.dal });
      for (const y of p.probS || []) l.push({ g: 'p', t: y.t, q: y.q || p.dal, f: y.f });
      if (p.prob && (p.probT || '').trim()) { const on = probOn(p); l.push({ g: 'p', on: on, t: p.probT.trim(), q: p.probQ || p.dal, f: on ? '' : quandoCosa(probTask(p)) || '', k: p.probK }); }
    }
    return { x: x, l: l.sort((a, b) => (a.q < b.q ? 1 : a.q > b.q ? -1 : 0)) };
  }).filter(o => o.l.length);
  if (!v.length) return c.appendChild(el('p', 'nt', 'Qui trovi ' + (CHECK_VIS ? 'le visibilità e ' : '') + 'i problemi che scrivi nei clienti della Weekly Review'));
  const riga = (y, nome) => {
    const t = y.on && y.k && findTask(y.k), r = t ? bt('stc', '', () => openEditor(t.id), null, 'Apri la task: ' + y.t) : el('div', 'stc'); r.classList.toggle('ros', !!y.on);
    r.appendChild(el('small', null, (nome ? nome + ' · ' : y.g === 'v' ? 'Visibilità · ' : y.on ? 'Problema · ' : 'Problema risolto · ') + (y.g === 'p' && y.f ? 'dal ' + corto(y.q) + ' al ' + corto(y.f) : maiu(corto(y.q))) + (t ? ' · ' + (t.giorno ? 'task di ' + corto(t.giorno) : 'task nella pool') : ''))); r.appendChild(el('p', null, y.t)); return r;
  };
  const ap = v.flatMap(o => o.l.filter(y => y.on).map(y => [y, o.x.nome])); if (ap.length) { c.appendChild(el('h3', null, 'Problemi aperti')); for (const [y, n] of ap) c.appendChild(riga(y, n)); }
  for (const o of v) {
    const l = o.l.filter(y => !y.on); if (!l.length) continue; c.appendChild(el('h3', null, o.x.nome)); const n = stCl[o.x.id] || l.length < 5 ? l.length : 3; for (const y of l.slice(0, n)) c.appendChild(riga(y));
    if (n < l.length) c.appendChild(bt('pb', 'Altre ' + (l.length - n), () => { stCl[o.x.id] = true; tutto(); }));
  }
}
function vistaMese(c) {
  const o = today(), m = new Date(o.getFullYear(), o.getMonth() + stMese, 1), gg = [];
  for (let d = new Date(m); d.getMonth() === m.getMonth(); d = shift(d, 1)) gg.push(dayKey(d));
  c.appendChild(sceltaPeriodo(fMese.format(m), stMese, v => { stMese = v; }));
  const con = gg.filter(k => traccia(k) && (k < oggiK() || (k === oggiK() && completo(k)))), si = con.filter(completo).length;
  const b = el('div', 'mesen'); b.appendChild(el('b', null, String(si))); b.appendChild(el('span', null, (si === 1 ? 'volta' : 'volte') + ' ho rispettato tutta la checklist, su ' + con.length + ' giorni')); c.appendChild(b);
  const g = el('div', 'cale'); for (const x of ['L', 'M', 'M', 'G', 'V', 'S', 'D']) g.appendChild(el('em', null, x));
  for (let n = (m.getDay() + 6) % 7; n > 0; n--) g.appendChild(el('span'));
  for (const k of gg) {
    const dati = k <= oggiK() && traccia(k), y = dati ? tally(k) : null, pa = !!PV.pareri[k], x = bt('cg' + (dati && completo(k) ? ' pieno' : ''), '', dati || pa ? () => vaiGiorno(k) : null, null, lungo(k) + (y ? ', ' + y.done + ' su ' + y.total : ''));
    x.disabled = !dati && !pa; x.appendChild(el('b', null, String(+k.slice(8)))); x.appendChild(el('small', null, !dati ? '' : completo(k) ? '✓' : y.done + '/' + y.total)); g.appendChild(x);
  }
  c.appendChild(g); 
}
function vaiGiorno(k) {
  stVista = 'giorni'; apertiSt[k] = true; stQuanti = Math.max(stQuanti, Math.round((today() - new Date(k + 'T00:00:00')) / 86400000) + 3);
  vai('storico'); setTimeout(() => { const n = document.querySelector('.gio[data-k="' + k + '"]'); if (n) n.scrollIntoView({ block: 'start' }); }, 20);
}
let cerca = '';
/* nelle Storie il + grande apre la scelta: scrivere, una foto, un file (Simone, 28 dicembre 2026). Sul telefono sta accanto al campo, come
   quello delle altre pagine; sul PC, dove quello non c'e', in basso a destra nel riquadro. Il foglietto e' lo stesso di «Clients» */
function piuStorie(dove) {
  const f = (acc, cap, fn) => { const x = el('input'); x.type = 'file'; x.accept = acc; if (cap) x.setAttribute('capture', 'environment'); x.addEventListener('change', () => x.files[0] && fn(x.files[0])); x.click(); };
  const fa = { scrivi: ['Scrivi', () => nuovaStoria('', 'scritta')], foto: ['Foto', () => f('image/*', true, x => leggiFile(x, 'readAsDataURL', u => nuovaStoria('', 'foto', u)))], file: ['File', () => f('.txt,.md,text/plain', false, x => leggiFile(x, 'readAsText', u => nuovaStoria(u, 'file')))] };
  const b = bt('cmpiu stpiu ' + dove, '', () => {
    dlgTend.classList.add('sale'); apriFoglio('Nuova storia', Object.keys(fa).map(k => ({ k: k, lab: fa[k][0] })), k => fa[k][1]());
    dlgTend.addEventListener('close', () => { dlgTend.classList.remove('sale'); dlgTend.style.left = dlgTend.style.top = ''; }, { once: true });
    const r = b.getBoundingClientRect(), q = dlgTend.getBoundingClientRect(); dlgTend.style.left = Math.max(8, Math.min(r.right - q.width, innerWidth - q.width - 8)) + 'px'; dlgTend.style.top = Math.max(8, r.top - q.height - 8) + 'px';
  }, 'pi', 'Nuova storia'); b.setAttribute('aria-haspopup', 'dialog'); return b;
}
const PAGINE = {
  storico() {
    const c = foglio('Storico'), z = el('div', 'viste quattro');
    for (const [v, n] of [['giorni', 'Giorni'], ['sett', 'Settimana'], ['mese', 'Mese'], ['cli', 'Clienti']]) { const b = bt(stVista === v ? 'on' : '', n, () => { stVista = v; tutto(); $('pag').querySelector('.pagc').scrollTop = 0; }); b.setAttribute('aria-pressed', stVista === v); z.appendChild(b); }
    c.appendChild(z);
    if (stVista === 'sett') vistaSettimana(c); else if (stVista === 'mese') vistaMese(c); else if (stVista === 'cli') vistaClienti(c);
    else {
      /* oggi, e poi ogni giorno passato con una spunta o un parere, anche di mesi fa */
      const o = oggiK(), lim = kPiu(o, -stQuanti); c.appendChild(giornoPassato(o));
      for (const k of [...new Set(Object.keys(checks).concat(Object.keys(PV.pareri), PV.storie.flatMap(s => Object.keys(s.gg || {}))))].filter(k => /^\d{4}-\d\d-\d\d$/.test(k) && k < o).sort().reverse()) {
        if (!PV.pareri[k] && !storieDi(k).length && !traccia(k)) continue; if (k > lim) { c.appendChild(giornoPassato(k)); continue; }
        c.appendChild(bt('pb', 'Giorni prima', () => { stQuanti = Math.max(stQuanti + 14, giorniTra(k, o) + 1); tutto(); })); break;
      }
    }
    
  },
  storie() {
    const c = foglio('Storie'), r = el('div', 'cerca'), i = el('input', 'campo'); i.type = 'search'; i.placeholder = 'Cerca il nome della storia'; i.value = cerca;
    r.appendChild(i); c.appendChild(r);
    $('pag').appendChild(piuStorie('inpag')); const box = el('div'); c.appendChild(box);
    const dis = () => { box.textContent = ''; const q = norma(cerca); const v = PV.storie.filter(s => norma(nomeSt(s)).includes(q));
      for (const s of v) { const b = bt('storia', '', () => vai('storia', s.id)); b.appendChild(el('b', null, nomeSt(s))); b.appendChild(el('p', null, inizioSt(s))); box.appendChild(b); }
      if (!v.length) box.appendChild(el('p', 'nt', 'Nessuna storia con questo nome')); };
    i.addEventListener('input', () => { cerca = i.value; dis(); }); dis();
  },
  storia(id) {
    const di = () => PV.storie.find(x => x.id === id), s = di(); if (!s) return vai('storie');
    if (stRit && stRit.id !== id) stRit = null;
    if (!(stMod && stMod.id === id)) stMod = s.testo.trim() || s.img ? null : { id: id };
    const via = bt('pb', 'Elimina', () => { const f = foto(); PV.storie = PV.storie.filter(x => x.id !== id); mano.delete('storia' + id); stMod = null; salvaPV(); tornaDaStoria(); annullabile('Storia eliminata', f); }), tasti = el('div', 'sttas'); tasti.appendChild(via);
    if (!stMod) {      /* da leggere: a tutta pagina, con elenchi e titoli */
      tasti.appendChild(bt('pb', 'Modifica', () => scriviStoria(id))); const c = foglio('Storia', tornaDaStoria, tasti), a = el('article', 'lett'); c.appendChild(a);
      if (s.titolo) a.appendChild(el('h1', null, s.titolo)); const st = el('div', 'stost'); a.appendChild(st);
      /* controllata da Claude: quello che avevi scritto resta, e si rimette con un tocco */
      if (storieIn.has(id)) st.appendChild(el('p', 'nt', 'Controllo parole e punteggiatura…'));
      else if (s.orig != null) st.appendChild(bt('pb', s.com ? 'Versione corretta' : 'Com\'era scritto', () => { const z = di(); if (!z) return; [z.testo, z.orig] = [z.orig, z.testo]; z.com = !z.com; z.visto = z.testo; mano.delete('storia' + id); salvaPV(); tutto(); }));
      if (s.img) { const g = el('img'); g.src = s.img; g.alt = 'Foto della storia'; a.appendChild(g); }
      disegnaSt(a, s.testo, s.titolo); return vestiSt();
    }
    /* da scrivere: il campo prende tutto lo schermo. Si salva a ogni lettera; «Salva» chiude il campo e fa leggere */
    const v0 = document.querySelector('#pag textarea.commento'), y0 = v0 ? v0.scrollTop : 0, sal = bt('pb pieno', 'Salva', () => leggiStoria()); stMod.vista = true; tasti.appendChild(sal);
    const c = foglio('Storia', stMod.letta ? leggiStoria : tornaDaStoria, tasti), t = el('input', 'campo'), x = el('textarea', 'commento'); c.classList.add('scr');
    t.value = s.titolo; t.placeholder = 'Titolo'; t.setAttribute('aria-label', 'Titolo'); x.value = s.testo; x.placeholder = 'Scrivi o incolla qui'; x.setAttribute('aria-label', 'Testo');
    const rt = el('div', 'titolo'), sp = el('div', 'chips spunti'); rt.appendChild(t);
    rt.appendChild(bt('tk', '', () => {
      if (sp.childNodes.length) { sp.textContent = ''; return; }
      const v = spuntiTitolo(x.value);
      for (const q of v) sp.appendChild(bt('chip', q, () => { t.value = q; sv(); sp.textContent = ''; }));
      if (!v.length) sp.appendChild(el('p', 'nt', 'La storia è vuota'));
    }, 'lu', 'Spunti per il titolo')); c.appendChild(rt); c.appendChild(sp);
    if (s.img) { const g = el('img'); g.src = s.img; g.alt = 'Foto della storia'; c.appendChild(g); }
    c.appendChild(x); t.dataset.scrive = x.dataset.scrive = 'storia' + id; t.leggi = () => (di() || s).titolo; x.leggi = () => { const v = (di() || s).testo; return v.trim() ? v : ''; };
    const puo = () => { sal.disabled = !x.value.trim() && !s.img; }; puo();
    /* la storia si cerca ogni volta: se intanto arrivano i dati dell'altro apparecchio, quella di prima non conta piu' */
    const metti = (ti, te) => { let z = di(); if (!z) PV.storie.unshift(z = Object.assign({}, s)); if (ti !== z.titolo) z.proposto = false; z.titolo = ti; if (te !== z.testo) { z.testo = te; delete z.orig; delete z.com; } };
    const sv = () => { const ti = t.value, te = x.value; metti(ti, te); mano.set('storia' + id, { n: ++manoN, fai: () => metti(ti, te) }); salvaPV(); puo(); };
    t.addEventListener('input', sv); x.addEventListener('input', e => { continuaEl(x, e); sv(); }); if (y0) x.scrollTop = y0; vestiSt();
  },
  domani() {
    const k = kPiu(oggiK(), 1), c = foglio('Settimana'); linguette(c, 'domani');
    const q = el('p', 'nt vgr', lungo(k)); if (PV.ver[wdDi(k)]) q.appendChild(tastoWC(k)); c.appendChild(q);
    c.appendChild(sessGiorno(k));
  },
  settimana() { const c = foglio('Settimana'); linguette(c, 'settimana'); griglia(c); campoSett(c); },
  review() {
    const c = foglio('Weekly Review'), z = el('div', 'viste rev');
    for (const [n, i] of [['Procedura di review', 2], ['Com\'è andata', 0], ['Clienti', 1]]) { const b = bt(revPasso === i ? 'on' : '', n, () => { revPasso = i; procMod = false; tutto(); $('pag').querySelector('.pagc').scrollTop = 0; }); b.setAttribute('aria-pressed', revPasso === i); z.appendChild(b); }
    c.appendChild(z); [revAndata, revClienti, revProcedura][revPasso](c);
  },
  clienti() {
    const c = foglio('Clienti');
    const scrivi = () => { tstore.clienti = CLIENTI.map(x => Object.assign({}, x)); touch(); saveLocal(); tutto(); };
    for (const [mia, tit, nuovo] of [[false, 'Clienti', 'Nuovo cliente'], [true, 'Le mie attività', 'Nuova attività']]) {
      c.appendChild(el('h3', null, tit));
      for (const x of CLIENTI.filter(y => !!y.mia === mia && (mia || attivo(y)))) {
        const r = el('div', 'cli'), n = el('input'), g = el('input', 'tag'); n.value = x.nome; g.value = x.tag || ''; g.placeholder = 'tipo'; n.maxLength = 60; g.maxLength = 30;
        n.setAttribute('aria-label', 'Nome'); g.setAttribute('aria-label', 'Tipo di lavoro di ' + x.nome);
        n.addEventListener('change', () => { const v = n.value.trim(); if (v) { x.nome = v; scrivi(); } else n.value = x.nome; });
        g.addEventListener('change', () => { const v = g.value.trim(); if (v) x.tag = v; else delete x.tag; scrivi(); });
        for (const i of [n, g]) i.addEventListener('keydown', e => { if (e.key === 'Enter') i.blur(); });
        r.appendChild(n); r.appendChild(g); r.appendChild(bt('tk', '×', () => { const f = foto(); togliCliente(x.id); scrivi(); annullabile(x.nome + ' tolto', f); }, null, 'Togli ' + x.nome)); c.appendChild(r);
      }
      const r = el('div', 'cli nuovo'), n = el('input'); n.placeholder = nuovo; n.maxLength = 60; n.setAttribute('aria-label', nuovo);
      const ag = () => { const v = n.value.trim(); if (!v) return n.focus(); nuovoCliente(v, mia); scrivi(); };
      n.addEventListener('keydown', e => { if (e.key === 'Enter') ag(); }); r.appendChild(n); r.appendChild(bt('tk', '', ag, 'pi', 'Aggiungi')); c.appendChild(r); if (!mia) standby(c, scrivi);
    }
    c.classList.add('conbolla'); const v = CLIENTI.filter(x => !x.mia && (PV.spenti[x.id] || !PV.fermi[x.id])), bo = bt('bolla', 'Miei', scegliAttivi); bo.appendChild(el('b', null, v.filter(attivo).length + '/' + v.length)); $('pag').appendChild(bo);
  },
  impostazioni() {
    const c = foglio('Impostazioni'), html = document.documentElement;
    const scelta = (t, v, ora, f) => { const r = el('div', 'imp'); r.appendChild(el('span', null, t)); const z = el('div', 'seg'); for (const [n, x] of v) { const b = bt(x === ora ? 'on' : '', n, () => { f(x); tutto(); }); b.setAttribute('aria-pressed', x === ora); z.appendChild(b); } r.appendChild(z); c.appendChild(r); };
    const riga = (t, f, dove) => { const b = bt('imp', '', f); b.appendChild(el('span', null, t)); b.appendChild(el('em', null, '›')); (dove || c).appendChild(b); };
    scelta('Tema', [['Scuro', false], ['Chiaro', true]], html.dataset.theme === 'light', x => cambiaTema(x));
    if (window.scambio) riga(window.scambio.voce, window.scambio.tocca);
    scelta('Orario dei punti', [['A destra', ''], ['Sotto il nome', 'sotto']], PV.mod.ora || '', x => { PV.mod.ora = x; salvaPV(); paintMod(); });
    sceltaAltezza(c);
    sceltaTinta(c);
    scelta('Scala di grigi', [['Sì', true], ['No', false]], html.classList.contains('grigio'), x => html.classList.toggle('grigio', x));
    if (!window.GW_OSPITE) comuneImp(c); caricaImp(c);
    { const a = el('a', 'imp giuw'); a.href = (window.GW_OSPITE ? GW_OSPITE.casa : '') + 'G-Work-Widget.apk'; a.setAttribute('download', GW_IO.apk); a.appendChild(el('span', null, 'Scarica il widget')); a.appendChild(el('em', null, '↓')); c.appendChild(a); }
    /* chiavi e storico stanno chiusi: si toccano di rado */
    const z = el('div', 'svil'), s = bt('imp', '', () => { svAp = !svAp; dice(); }), fr = el('em'), dice = () => { z.hidden = !svAp; fr.textContent = svAp ? '▴' : '▾'; s.setAttribute('aria-expanded', svAp); };
    s.appendChild(el('span', null, 'Sviluppatore')); s.appendChild(fr); c.appendChild(s); c.appendChild(z); chiaviImp(z); riga('Cancella tutto lo storico', chiediStorico, z); dice();
    if (window.PROVA) riga('Ricomincia la prova da capo', () => { localStorage.removeItem('prova-ver'); localStorage.removeItem('prova-bozza'); location.reload(); });
    
  },
  widget() {
    const c = foglio('Il widget', () => vai('impostazioni')); 
    const t = el('div', 'tel'), w = el('div', 'wid'); w.id = 'widget-vivo'; t.appendChild(w); c.appendChild(t); disegnaWidget(w, true);
  }
};
/* le chiavi: Anthropic, GitHub e quella che cifra i dati. Nella prova stanno a parte, e serve solo quella di Anthropic: senza, dalla prova non esce niente */
const CHIAVI_KEY = 'prova-chiavi'; let svAp = false; window.apriChiavi = () => { svAp = true; vai('impostazioni'); };
/* cancella i giorni prima di oggi: spunte, resoconti, pareri, esiti, task fatte e saltate. Oggi, la routine, le task da fare, le
   storie e i clienti restano. PV.sts resta: dice al widget quali spunte ha gia' passato, se no le rimetterebbe */
function haStorico() { const o = oggiK(), p = x => Object.keys(x || {}).some(k => k < o); return [checks, archivio, mancate, PV.rapporti, PV.tolte, PV.pareri, PV.pareriS, PV.rosseG].some(p) || Object.keys(PV.esiti).concat(Object.keys(PV.evst)).some(id => !evOggi().has(id)); }
const evOggi = () => new Set(childrenOf(oggiK()).flat().map(e => e.evId).filter(Boolean));
function cancellaStorico() {
  for (const x of PV.storie) if (x.gg) { for (const k in x.gg) if (k < oggiK()) delete x.gg[k]; if (!Object.keys(x.gg).length) delete x.gg; }      /* le storie restano, si scollegano dai giorni tolti */
  const o = oggiK(), ev = evOggi(), via = new Set(tstore.tasks.filter(x => !x.evento && (fattaMenu(x) ? dayKey(new Date(x.fatta)) < o : x.giorno && x.giorno < o)).map(x => x.id));
  /* le cose fatte per un cliente restano fatte, anche se la loro task se ne va dall'archivio */
  for (const l of Object.values(PV.piani)) for (const p of l) for (const x of p.cose) if (x.task && cosaFatta(x) && (via.has(x.task) || !findTask(x.task))) { x.t = nomeCosa(x); x.f = quandoCosa(x) || x.f; x.ok = true; }      /* x.f = quando: l'archivio non lo dira' piu' */
  tstore.tasks = tstore.tasks.filter(x => !via.has(x.id)); for (const id of via) { delete PV.orari[id]; delete PV.ordine[id]; }
  for (const d of [checks, archivio, mancate, PV.rapporti, PV.tolte, PV.auto, PV.pareri, PV.pareriS, PV.revDom, PV.giornate, PV.impG, PV.rosseG, PV.rosseL, PV.rosseV]) for (const k in d) if (k < o) delete d[k];
  for (const d of [PV.esiti, PV.evst]) for (const id in d) if (!ev.has(id)) delete d[id];
  for (const id in PV.cancl) if (PV.cancl[id].q < o) delete PV.cancl[id];
  PV.stVia = { k: o, ids: [...via] };
  for (const k in apertiSt) delete apertiSt[k]; stSett = stMese = 0; writeStore(CHECKS_KEY, checks); salvaTutto();
}
/* sull'altro apparecchio le spunte cancellate possono arrivare prima delle task: senza PV.stVia una task fatta ieri li' sembrerebbe
   saltata e tornerebbe nello storico. Le saltate le scrive solo l'app: quelle di prima della cancellazione si possono togliere sempre */
/* una task rimessa nella pool come saltata, ma la spunta di quel giorno c'e' (e' arrivata dopo, dall'altro apparecchio): torna fatta li' */
function ripesca() {
  let si = false;
  for (const k in mancate) if (k < oggiK() && checks[k]) for (const m of mancate[k].slice()) {
    const x = tstore.tasks.find(y => !y.evento && !y.giorno && !y.fatta && y.nome === m.nome && m.gws != null && taskFatta(Object.assign({}, y, { giorno: k, gws: m.gws }), checks[k])); if (!x) continue;
    x.giorno = k; x.gws = m.gws; mancate[k].splice(mancate[k].indexOf(m), 1); if (!mancate[k].length) delete mancate[k]; si = true;
  }
  if (si) { writeStore(MANCATE_KEY, mancate); touch(); }
}
{ const _tidy = tidyTasks; tidyTasks = () => {
  const v = PV.stVia; if (v && v.ids.length) tstore.tasks = tstore.tasks.filter(x => !v.ids.includes(x.id)); ripesca();
  /* proseguita e poi saltata: la sessione in cui l'ho fatta resta fatta nello storico, saltata e' solo l'altra */
  if (!(window.spunteDaLeggere ? window.spunteDaLeggere() : token && chiave)) for (const x of tstore.tasks) if (!x.evento && x.giorno && x.giorno < oggiK()) { const g = gwsDi(x.gws), si = g.filter(n => dayChecks(x.giorno)[chiaveTask(x, n)]); if (si.length && si.length < g.length) { (archivio[x.giorno] = archivio[x.giorno] || []).push(Object.assign({ id: x.id, nome: x.nome, rank: x.rank, gws: si }, x.cliente ? { cliente: x.cliente } : {})); x.gws = g.filter(n => !si.includes(n)); } }
  _tidy();
  /* piu' giorni della stessa task: nella pool torna una volta sola, e non torna se e' ancora in programma */
  { const gr = {}, via = new Set(); for (const x of tstore.tasks) if (!x.evento && PV.serie[x.id]) (gr[PV.serie[x.id]] = gr[PV.serie[x.id]] || []).push(x); for (const g in gr) { const p = gr[g].filter(x => !x.giorno && !x.fatta), viva = gr[g].some(x => x.giorno && x.giorno >= oggiK() && !taskFatta(x, dayChecks(x.giorno))); p.slice(viva ? 0 : 1).forEach(x => via.add(x)); } if (via.size) { tstore.tasks = tstore.tasks.filter(x => !via.has(x)); touch(); } }
  const l = v ? Object.keys(mancate).filter(k => k < v.k) : []; if (l.length) { for (const k of l) delete mancate[k]; writeStore(MANCATE_KEY, mancate); }
}; }
function chiediStorico() {
  if (!haStorico()) return avvisa('Lo storico è già vuoto'); const box = el('div', 'chiusura-box'), z = el('div', 'chiusura-btn'); box.tabIndex = -1; box.autofocus = true; box.style.outline = 'none';
  box.appendChild(el('h2', 'chiusura-tit', 'Cancellare tutto lo storico?')); box.appendChild(el('p', 'nt', 'Spunte, resoconti, pareri e task fatte dei giorni prima di oggi, su tutti gli apparecchi.'));
  z.appendChild(bt('btn', 'Annulla', () => dlgV.close())); z.appendChild(bt('btn btn-via', 'Cancella', () => { const f = foto(); dlgV.close(); cancellaStorico(); annullabile('Storico cancellato', f); })); box.appendChild(z);
  dlgV.textContent = ''; dlgV.appendChild(box); if (!dlgV.open) dlgV.showModal();
}
function chiaviImp(c) {
  const leggi = () => { try { return JSON.parse(localStorage.getItem(CHIAVI_KEY)) || {}; } catch (e) { return {}; } };
  const V = window.chiaviVere, tit = el('p', 'grp chvt', 'Chiavi'); c.appendChild(tit); if (V) { const s = el('em', null, gwStato()); s.id = 'chvStato'; tit.appendChild(s); }
  for (const [id, nome, ph] of [['anthropic', 'Anthropic', 'sk-ant-…'], ['github', 'GitHub', 'github_pat_…'], ['dati', 'Crittografia', 'DATA_KEY']]) {
    if (!V && id !== 'anthropic') continue;
    const r = el('div', 'imp chv'), q = el('input', 'campo'), b = bt('pb', 'Copia', async () => {
      try { await navigator.clipboard.writeText(q.value); b.textContent = 'Copiata'; } catch (e) { q.type = 'text'; q.focus(); q.select(); let si = false; try { si = document.execCommand('copy'); } catch (e2) { /* si copia a mano */ } b.textContent = si ? 'Copiata' : 'Copia a mano'; }
      setTimeout(() => { b.textContent = 'Copia'; q.type = 'password'; }, 2500);
    });
    q.type = 'password'; q.autocomplete = 'off'; q.spellcheck = false; q.placeholder = ph; q.value = (V ? V.leggi(id) : leggi()[id]) || ''; q.setAttribute('aria-label', 'Chiave ' + nome); b.hidden = !q.value;
    if (V) { q.addEventListener('input', () => { b.hidden = !q.value.trim(); }); q.addEventListener('change', () => V.scrivi(id, q.value.trim())); } else q.addEventListener('input', () => { const x = leggi(), v = q.value.trim(); if (v) x[id] = v; else delete x[id]; localStorage.setItem(CHIAVI_KEY, JSON.stringify(x)); b.hidden = !v; });
    r.appendChild(el('span', null, nome)); r.appendChild(q); r.appendChild(b); c.appendChild(r);
  }
  if (!V) c.appendChild(el('p', 'nt', 'Con la chiave capisce Claude, come nell\'app vera. Senza, capiscono le regole e non esce niente.'));
}
/* ---- quello che viene: si capisce a colpo d'occhio, numeri prima e parole dopo ---- */
/* revPasso: 0 com'e' andata (si apre qui), 1 clienti, 2 procedura */
let revPasso = 0, settAperto = null, procMod = false; const revAperti = {};
function paintMod() { document.body.dataset.ora = PV.mod.ora || ''; paintTinta(); }
function nuovoCliente(nome, mia) { const x = { id: 'c' + newId(), nome: maiu(nome) }; if (mia) x.mia = true; CLIENTI.push(x); tstore.clienti = CLIENTI.map(y => Object.assign({}, y)); }
function togliCliente(id) {
  CLIENTI.splice(CLIENTI.findIndex(x => x.id === id), 1); tstore.clienti = CLIENTI.map(y => Object.assign({}, y));
  tstore.tasks = tstore.tasks.filter(t => !(t.evento && t.cliente === id)); for (const t of tstore.tasks) if (t.cliente === id) t.cliente = null;
}
function numeri(l) { const d = el('div', 'numeri'); for (const [n, t] of l) { const x = el('div', n ? '' : 'zero'); x.appendChild(el('b', null, String(n))); x.appendChild(el('span', null, t)); d.appendChild(x); } return d; }
const rango = (r, id) => { const n = el('span', 'rank r' + r, r); if (id) n.dataset.rk = id; return n; };
/* un tocco sulla lettera di una task, dovunque sia: A, B e C li' accanto, se ne tocca una e basta */
const dlgR = (() => { const d = el('dialog', 'abcd'); d.setAttribute('aria-label', 'Importanza'); document.body.appendChild(d); d.addEventListener('click', e => { if (e.target === d) d.close(); }); return d; })();
function scegliRank(n, x) {
  dlgR.textContent = '';
  for (const q of RANKS) { const b = bt(x.rank === q ? 'on' : '', '', () => { dlgR.close(); const y = findTask(x.id); if (!y || y.rank === q) return; y.rank = q; n.className = 'rank r' + q; n.textContent = q; touch(); saveLocal(); tutto(); }, null, 'Importanza ' + q); b.setAttribute('aria-pressed', x.rank === q); b.appendChild(el('span', 'rank r' + q, q)); dlgR.appendChild(b); }
  /* con la matita accesa la lettera apriva anche cliente, sessione e orario: restano dietro i puntini */
  const rk = n.closest('.rk'); if (rk) dlgR.appendChild(bt('', '⋯', () => { dlgR.close(); rk.click(); }, null, 'Cliente, sessione e orario'));
  dlgR.showModal(); const r = n.getBoundingClientRect(), w = dlgR.offsetWidth, h = dlgR.offsetHeight; dlgR.style.left = Math.max(6, Math.min(innerWidth - w - 6, r.left + r.width / 2 - w / 2)) + 'px'; dlgR.style.top = (r.top - h - 6 > 6 ? r.top - h - 6 : r.bottom + 6) + 'px';
}
document.addEventListener('click', ev => {
  const n = ev.target.closest && ev.target.closest('.rank'); if (!n || n.closest('.abc,.abcd,.cms') || Date.now() - dragFinitoAlle < 500) return;
  const li = n.closest('[data-task]'), x = findTask(n.dataset.rk || (li && li.dataset.task)); if (!x || x.evento) return; ev.stopPropagation(); ev.preventDefault(); scegliRank(n, x);
}, true);
/* un appuntamento scritto qui, non quelli di Google */
function togliImpegno(id) { const e = PV.eventi.find(y => y.id === id); if (!e) return; const f = foto(); PV.eventi = PV.eventi.filter(y => y.id !== id); caricaEventi(); salvaTutto(); annullabile(e.title + ': tolto', f); }
/* la × accanto a una task, in Programma, nella finestra della sessione, nell'editor dei giorni e nel rapporto, la toglie solo da quella sessione, non la cancella (Simone, 28 dicembre 2026). Se sta anche in un'altra sessione, o
   in un altro giorno da oggi in poi, resta li'; se no torna nella pool com'era, da fare */
function viaDaSess(id, l, i) {
  const y = findTask(id); if (!y || !y.giorno) return false; const g = gwsDi(y.gws).filter(w => w !== l[i].gws); setCheck(y.giorno, chiaveTask(y, l[i].gws), false);
  if (g.length) { if (oraDi(y, l, i)) delete PV.orari[id]; y.gws = g; return true; }
  const z = serieDi(id).find(x => x !== y && (x.giorno ? x.giorno >= oggiK() : !x.fatta)); delete PV.orari[id]; delete PV.ordine[id]; delete y.fatta; y.giorno = y.gws = null; if (!z) return true;
  /* c'e' un'altra copia: questa se ne va, e il programma del cliente segue quella che resta */
  for (const p of Object.values(PV.piani).flat()) { for (const c of p.cose) if (c.task === id) c.task = z.id; if (p.probK === id) p.probK = z.id; } tstore.tasks = tstore.tasks.filter(x => x !== y); delete PV.serie[id]; return true;
}
/* le sessioni di un giorno, con lo stile della checklist */
function sessGiorno(k) {
  const l = routineFor(k), ch = childrenOf(k), box = el('div', 'sess');
  l.forEach((t, i) => {
    /* qui si mettono le task: Golden Hour, G Work e gli impegni veri. Gli altri cambi stanno nella checklist e nell'elenco sotto il campo */
    const D = PV.date[k] || {}, nuovo = (D.agg || []).some(x => x.id === t.id), camb = !nuovo && !!(D.cam || {})[t.id]; if (!vuoleRap(t) && !ch[i].length && !(nuovo && !t.linea && !notoB(t.t))) return;
    const d = el('div', 'se' + (t.imp || (!lavoro(t) && nuovo && !t.linea && !notoB(t.t)) ? ' blocco' : ch[i].length || !lavoro(t) ? '' : ' vuota')), r = el('div', 'pr');
    const pn = el('span', 'pnome', visto(k, t)); if (nuovo || camb) pn.appendChild(el('small', 'nuo', nuovo ? 'nuovo' : 'cambiato')); r.appendChild(pn); r.appendChild(el('span', 'ptime', orario(l, i)));
    if (nuovo) r.appendChild(bt('tk', '×', () => { const f = foto(); togliV(k, t.id, 'g'); salvaEd(); annullabile(nomeTappa(t) + ': tolto ' + quandoP(k), f); }, null, 'Togli ' + nomeTappa(t)));
    if (lavoro(t)) { const z = el('span', 'tks'); z.appendChild(bt('tk', '', () => apriCampo({ tipo: 'programma', k: k, id: t.id }), 'pi', 'Aggiungi una task a ' + nomeTappa(t))); z.prepend(bt('pb dpool', 'Task pool', () => openPesca(t.gws, k), null, 'Metti task dalla pool in ' + nomeTappa(t))); r.appendChild(z); }
    d.appendChild(r); const u = el('ul', 'bul');
    if (lavoro(t)) for (const x of inVista(k, t)) { const li = el('li'); li.appendChild(el('span', 'x', x)); u.appendChild(li); }
    for (const e of inOrdine(ch[i], l, i)) {
      const li = el('li', e.task ? 'tt' : 'ev'), o = e.task && oraDi(e.task, l, i); if (e.task) li.appendChild(rango(e.task.rank, e.task.id));
      li.appendChild(el('span', 'x', e.task ? e.task.nome : e.mancata ? e.mancata.nome : e.title)); if (!e.task && !e.mancata) li.appendChild(el('b', 'ptime', txtB(e.txt.split('–')[0])));
      if (o) li.appendChild(el('b', 'ptime', oraT(o)));
      if (e.task) {
        li.addEventListener('click', () => openEditor(e.task.id));      /* la task si apre subito nel suo editor */
        const x = bt('tk canc', '×', ev => { ev.stopPropagation(); const f = foto(); if (!viaDaSess(e.task.id, l, i)) return; salvaTutto(); annullabile('Tolta dalla sessione', f); }, null, 'Togli dalla sessione: ' + e.task.nome); li.appendChild(x);
      }
      const mio = !e.task && !e.mancata && PV.eventi.find(y => y.id === e.evId); if (mio) li.appendChild(bt('tk canc', '×', ev => { ev.stopPropagation(); togliImpegno(mio.id); }, null, 'Togli ' + mio.title));
      u.appendChild(li);
    }
    if (u.childNodes.length) d.appendChild(u); box.appendChild(d);
  });
  return box;
}
/* La settimana: un campo per cambiare i punti della checklist, e sotto i cambi in vigore da oggi in poi. L'elenco non e' un
   diario: si confrontano i giorni con la loro base, cosi' dice sempre com'e' davvero, anche se il cambio e' fatto con la matita */
function cambiSett() {
  const g = nuovoGiro({ tipo: 'centrale' }, ''), v = JSON.parse(g.f), o = oggiK(); v.p = normaPV(v.p);
  for (const k in v.p.date) if (k >= o) for (const n of ['cam', 'via', 'agg']) delete v.p.date[k][n];
  for (const n of ['med', 'giovedi']) for (const k in v.p[n] || {}) if (k >= o) delete v.p[n][k];
  g.f = JSON.stringify(v); g.vicini = kPiu(o, AVANTI);      /* nelle due settimane che si programmano ogni giorno ha le sue righe; piu' avanti gli uguali stanno insieme */
  return differenze(g).filter(x => x.k >= o && ['punto', 'riga', 'med', 'ver'].includes(x.tipo));
}
/* La Routine fissa la cambia solo l'editor. L'elenco dei suoi cambi (r136) non c'e' piu': la × sulle righe «tolto» rimetteva i punti
   vecchi sopra quelli nuovi. Se nella settimana base ci sono punti uno sull'altro, da qui si rimette una copia online di prima */
function sopraBase(w) {
  let n = 0; for (let d = 0; d < 7; d++) { const l = w.sess.filter(x => x.day === d && !x.linea && x.a > x.da).sort((a, b) => a.da - b.da); for (let i = 0; i < l.length; i++) for (let j = i + 1; j < l.length && l[j].da < l[i].a; j++) n++; } return n;
}
const testoB = x => x.t + ' ' + oreP(x.da, x.linea ? x.da : x.a);
function giorniB(l) { const m = new Map(); for (const x of l) { const k = testoB(x); m.set(k, (m.get(k) || new Set()).add(x.day)); } return [...m].map(([k, g]) => k + ' · ' + (g.size === 7 ? 'tutti i giorni' : [1, 2, 3, 4, 5, 6, 0].filter(d => g.has(d)).map(d => ['dom', 'lun', 'mar', 'mer', 'gio', 'ven', 'sab'][d]).join(', '))); }
async function rimettiBase(b) {
  if (!window.copieRoutine) return avvisa('Le copie sono online: serve l\'app vera'); const t0 = b.textContent; b.disabled = true; let r;
  try { r = await copieRoutine(sopraBase, (n, t) => { b.textContent = 'Cerco la copia giusta… ' + n + ' di ' + t; }); } catch (e) { console.error(e); r = null; } b.disabled = false; b.textContent = t0;
  if (!r || r.sopra >= sopraBase(settimana())) return avvisa(r === null ? 'Non riesco a leggere le copie online' : 'Non ho trovato una copia migliore');
  const ora = settimana().sess, k = x => x.day + '|' + testoB(x), A = new Set(ora.map(k)), P = new Set(r.week.sess.map(k)), via = ora.filter(x => !P.has(k(x))), su = r.week.sess.filter(x => !A.has(k(x))), box = el('div', 'chiusura-box'), z = el('div', 'chiusura-btn');
  box.appendChild(el('h2', 'chiusura-tit', 'Routine fissa di ' + r.quando)); for (const [t, l] of [['Toglie', giorniB(via)], ['Rimette', giorniB(su)]]) if (l.length) { box.appendChild(el('h3', null, t)); const u = el('ul', 'copb'); for (const x of l) u.appendChild(el('li', null, x)); box.appendChild(u); }
  z.appendChild(bt('btn', 'Annulla', () => dlgA.close())); z.appendChild(bt('btn btn-ok', 'Rimetti così', () => { const f = foto(); tstore.routine.week = validWeek(copiaDi(r.week)) || tstore.routine.week; if (r.gioWC) PV.gioWC = copiaDi(r.gioWC); settimanaCambiata(); prCache = {}; dlgA.close(); salvaTutto(); annullabile('Routine fissa di ' + r.quando, f); })); box.appendChild(z);
  dlgA.textContent = ''; dlgA.appendChild(box); dlgA.showModal();
}
/* un cambio a parole: [di cosa si parla, cosa e' cambiato] */
function cambioP(x) {
  const era = (/^era «(.*)»$/s.exec(x.nota || '') || [])[1];
  if (x.tipo === 'base') return [x.nome, [x.segno === '+' ? 'nuovo, ' + x.ora : x.segno === '-' ? 'tolto, era ' + x.prima : x.prima ? x.ora + ', prima ' + x.prima : '', x.nota].filter(Boolean).join(' · ')];
  if (x.tipo === 'riga') return [nomeP(x.k, x.p), x.segno === '+' ? 'aggiunto «' + x.nome + '»' : x.segno === '-' ? 'tolto «' + x.nome + '»' : '«' + era + '» diventa «' + x.nome + '»'];
  if (x.tipo === 'med') return [nomeP(x.k, x.p) || 'Workout', x.nome]; if (x.tipo === 'ver') return ['Versione del giorno', x.nome];
  if (x.segno === '+') return [x.nome, 'nuovo, ' + x.ora]; if (x.segno === '-') return [x.nome, 'tolto, era ' + x.prima];
  return [x.nome, [era && 'prima si chiamava «' + era + '»', x.prima && x.ora + ', prima ' + x.prima].filter(Boolean).join(' · ')];
}
/* via tutti i cambi di quel giorno, insieme. Le task restano; quelle in una sessione che nella base non c'e' tornano nella pool */
function ripristina(k) {
  const f = foto(), d = PV.date[k]; if (!d) return; for (const n of ['cam', 'via', 'agg']) delete d[n]; if (!Object.keys(d).length) delete PV.date[k]; for (const id in PV.cop || {}) if (PV.cop[id].k === k) delete PV.cop[id];
  salvaTutto(); annullabile(maiu(lungo(k)) + ': come nella Routine fissa', f);
}
const cambAp = new Set();      /* i giorni aperti, solo finche' l'app resta aperta */
function campoSett(c) {
  const id = '_sett', z = quadro('Aggiungi task o modifica la checklist', 'Aggiungi task o modifica i punti della checklist', () => {
    const t = z.q.value.trim(); if (!t) return z.q.focus(); z.q.blur(); z.metti(''); mettiBz(id, ''); const x = Object.assign({ tipo: 'centrale', lista: true }, settAperto && settAperto >= oggiK() ? { k: settAperto } : {}), [a, par] = staccaPar(x, t);      /* col giorno aperto, quello che non dice il giorno va li'; in un giorno passato no */
    cm.coda.push({ t: a, par: par, c: x }); salvaB(); gira(); const q = document.querySelector('.csett textarea'); if (topo.matches && !dlgV.open && q) q.focus();
  });
  z.z.classList.add('csett'); z.metti(bozzeCl[id] || ''); z.q.dataset.scrive = 'bozza' + id; z.q.leggi = () => bozzeCl[id] || ''; z.q.addEventListener('input', () => mettiBz(id, z.q.value)); c.appendChild(z.z);
  /* solo quello che per qualche giorno cambia la checklist rispetto alla Routine fissa */
  const r = cambiSett(), sp = sopraBase(settimana());
  if (sp > 5) { const q = el('div', 'spb'); q.appendChild(el('span', null, 'Nella Routine fissa ci sono punti uno sull\'altro')); const b = bt('pb', 'Rimetti com\'era prima', () => rimettiBase(b)); q.appendChild(b); c.appendChild(q); }
  if (!r.length) return; const box = el('div', 'cambi');
  const riga = x => {
    const d = el('div', 'camb' + (x.segno === '-' ? ' via' : '')), p = el('p'), [n, t] = cambioP(x); p.appendChild(el('b', null, n)); p.appendChild(el('span', null, t + (x.giorni ? ' · ' + altriGiorni(x) : ''))); d.appendChild(p);
    d.appendChild(bt('tk', '×', () => { const f = foto(); x.via(); salvaTutto(); annullabile('Tornato com\'era', f); }, null, (x.segno === '+' ? 'Cancella: ' : 'Annulla il cambio: ') + n + ', ' + t)); box.appendChild(d);
  };
  /* chiusi, un giorno per riga: un tocco li apre e li richiude */
  for (const k of [...new Set(r.map(x => x.k))].sort()) {
    const v = r.filter(x => x.k === k), ap = cambAp.has(k), h = bt('cgio', '', () => { if (ap) cambAp.delete(k); else cambAp.add(k); tutto(); }); h.setAttribute('aria-expanded', ap); h.appendChild(el('b', null, maiu(lungo(k)))); h.appendChild(el('span', null, v.length === 1 ? '1 cambio' : v.length + ' cambi')); h.appendChild(el('i', null, ap ? '▴' : '▾')); box.appendChild(h);
    if (ap) for (const x of v) riga(x);
  }
  c.appendChild(box);
}
/* un impegno che sta in una sessione sola va nel suo quadretto; se ne tocca di piu', o e' fuori dalle sessioni, resta sotto il
   giorno e si vede che e' particolare */
function dentroUna(l, i, suoi, e) {
  if (!suoi.includes(e)) return false; const da = minutesOf(e.txt.split('–')[0]), a = da + durataEv(e);
  return !l.some((t, j) => j !== i && lavoro(t) && t.da < a && fineTappa(l, j) > da);
}
/* quale settimana fa vedere «Settimana»: qui e basta. Da lunedi' a domenica, ferma; a mezzanotte fra sabato e domenica passa alla
   settimana dopo, cosi' di domenica la si programma durante la review (28 dicembre 2026). Torna il suo lunedi' */
function lunInVista() { return lunediDi(kPiu(oggiK(), 1)); }
/* di un giorno passato, le task di una sessione: quante erano e quante fatte. Quelle fatte da piu' di un giorno stanno in archivio */
function contoPassato(k, i, g) { const c = dayChecks(k), v = childrenOf(k)[i].filter(e => e.task || e.mancata), a = (archivio[k] || []).filter(x => gwsDi(x.gws).includes(g)).length; return [a + v.filter(e => e.task && c[e.id]).length, a + v.length]; }
/* sette giorni per quattro sessioni: in ogni quadretto, quante task e quale impegno. I giorni passati si guardano e basta: fatte su quante erano */
function griglia(c) {
  const oggi = oggiK(), gg = [0, 1, 2, 3, 4, 5, 6].map(n => kPiu(lunInVista(), n)), z = el('div', 'gri');
  /* ogni giorno mostra le sue sessioni in fila, col nome dentro: dall'editor possono essere diverse da un giorno all'altro, e le
     colonne fisse lasciavano dei buchi */
  const breve = n => n.replace(/^G-?Work (?=Session)/i, '').replace(/^Golden Hour$/i, 'Golden').replace(/^Easiest G-?Work Session$/i, 'Easiest').replace(/ Sess(?:ion)?\.?$/i, '');
  if (!gg.includes(settAperto)) settAperto = null;
  gg.forEach(k => {
    const pass = k < oggi, l = routineFor(k), ch = childrenOf(k), r = bt('gr' + (settAperto === k ? ' on' : '') + (k === oggi ? ' oggi' : pass ? ' passato' : ''), '', () => { settAperto = settAperto === k ? null : k; tutto(); }), ev = ch.flat().filter(e => !e.task && !e.mancata), messi = new Set(), w = el('span', 'gg');
    r.setAttribute('aria-expanded', settAperto === k); r.dataset.k = k; if (k === oggi) r.setAttribute('aria-current', 'date'); w.appendChild(el('b', null, corto(k).split(' ')[0])); w.appendChild(document.createTextNode(' ' + +k.slice(8)));
    /* solo se quel giorno ha dei cambi: lo rimette come nella Routine fissa */
    let rip = null; if (!pass && aMano(k)) { const q = rip = el('span', 'rip', '↺'), fa = ev => { ev.stopPropagation(); ev.preventDefault(); ripristina(k); }; q.setAttribute('role', 'button'); q.tabIndex = 0; q.setAttribute('aria-label', 'Rimetti ' + lungo(k) + ' come nella Routine fissa'); q.title = 'Rimetti il giorno come nella Routine fissa'; q.addEventListener('click', fa); q.addEventListener('keydown', ev => { if (ev.key === 'Enter' || ev.key === ' ') fa(ev); }); z.classList.add('conrip'); }
    r.appendChild(w);
    /* le sessioni, e gli impegni veri di quel giorno al loro posto: il video a Pavia si', la cena spostata no */
    const nuovi = new Set(((PV.date[k] || {}).agg || []).filter(t => (t.g == null || t.imp) && !t.linea && !notoB(t.t)).map(t => t.id)), mie = l.filter(t => vuoleRap(t) || nuovi.has(t.id)); r.style.setProperty('--col', 'minmax(0,1fr) '.repeat(Math.max(1, mie.length))); r.classList.toggle('fitta', mie.length > 4);
    const quante = (i, g) => { if (pass) return contoPassato(k, i, g); const n = ch[i].filter(e => e.task).length; return [n, n]; };      /* quante fatte e quante erano; oggi e dopo, quante sono */
    for (const T of mie) {
      if (!vuoleRap(T)) { const q = el('span', 'gq gimp'), i = l.indexOf(T), [f, n] = quante(i, T.gws); q.appendChild(el('small', 'gn', oreP(T.da, fineTappa(l, i)))); q.appendChild(el('small', 'gi', nomeTappa(T))); if (n) q.appendChild(el('span', 'gc', pass ? f + '/' + n : String(n))); r.appendChild(q); continue; }
      const g = T.gws;
      const i = l.findIndex(t => t.gws === g), [f, n] = i < 0 ? [0, 0] : quante(i, g), mio = i < 0 ? [] : ev.filter(e => dentroUna(l, i, ch[i], e)), q = el('span', 'gq' + (i < 0 ? ' manca' : f || n ? ' p1' : '')); q.appendChild(el('small', 'gn', breve(nomeTappa(l[i])))); if (k <= oggi) q.appendChild(el('small', 'gh', oreP(T.da, fineTappa(l, i))));      /* oggi e i giorni passati dicono anche l'ora vera di quella giornata */
      if (n || !mio.length) q.appendChild(el('span', 'gc', !n ? '·' : pass ? f + '/' + n : String(n)));
      for (const e of mio) { const s = el('small'); s.appendChild(el('b', null, txtB(e.txt.split('–')[0]))); s.appendChild(document.createTextNode(' ' + e.title)); q.appendChild(s); messi.add(e); } r.appendChild(q);
    }
    if (rip) r.appendChild(rip);      /* in fondo a destra, lontano dal giorno e dalle sessioni: non si tocca per sbaglio */
    z.appendChild(r);
    for (const e of ev) if (!messi.has(e)) { const p = el('p', 'gev'); p.appendChild(el('b', null, txtB(e.txt.split('–')[0]))); p.appendChild(document.createTextNode(' ' + e.title)); z.appendChild(p); }
    if (settAperto === k && pass) { const d = el('div', 'gap'), q = el('div', 'gio riq'); q.appendChild(corpoGiorno(k)); d.appendChild(q); z.appendChild(d); }
    else if (settAperto === k) { const d = el('div', 'gap'); if (PV.ver[wdDi(k)]) { const q = el('div', 'vgr'); q.appendChild(tastoWC(k)); d.appendChild(q); } d.appendChild(sessGiorno(k)); d.appendChild(bt('apri', 'Vai al giorno ›', () => { chiudiTutto(); goTo(new Date(k + 'T00:00:00')); window.scrollTo(0, 0); })); z.appendChild(d); }
  });
  c.appendChild(z); 
}
/* La review e' sempre quella dell'ultima domenica: i sei giorni prima, da lunedi' a sabato. La domenica in corso non c'e';
   quella di sette giorni prima si aggiunge con un tasto, e resta scritto in PV.revDom[lunedi'] */
const revD = () => kPiu(oggiK(), -wdDi(oggiK())), revLun = () => kPiu(revD(), -6), revPrima = () => kPiu(revD(), -7);
const conDom = () => { const d = PV.revDom[revLun()]; return d == null ? !!PV.pareri[revPrima()] : d; };
const giorniRev = () => (conDom() ? [revPrima()] : []).concat([0, 1, 2, 3, 4, 5].map(n => kPiu(revLun(), n)));
const gMese = k => +k.slice(8) + ' ' + MESI_IT[+k.slice(5, 7) - 1], tratto = (a, b) => (a.slice(0, 7) === b.slice(0, 7) ? +a.slice(8) : gMese(a)) + ' – ' + gMese(b);
/* quello che in un giorno non e' andato: i punti (se quel giorno ho spuntato qualcosa), le task e gli appuntamenti */
function mancatiDi(k) {
  const punti = [], cose = []; for (const p of puntiDel(k)) {
    if (!p.fatto && traccia(k)) punti.push(p);
    for (const x of p.task) if (!x.fatto && !x.tolta) cose.push(x.nome);
    for (const e of p.eventi) { const se = statoEv(e.evId); if (!se || se.s !== 'ok') cose.push(e.title + (se ? ' (saltato)' : '')); }
  }
  return { punti: punti, cose: cose };
}
/* com'e' andata: cosa penso della settimana, i suoi giorni uno per uno, e in fondo cosa e' saltato piu' spesso */
function revAndata(c) {
  const gg = giorniRev(), con = gg.filter(k => tally(k).total), M = new Map(gg.map(k => [k, mancatiDi(k)])), m = {}, t = [], prima = revPrima();
  c.appendChild(campoPar('parx sett', 'Il mio parere sulla settimana ' + tratto(revLun(), revD()), 'Il mio parere sulla settimana', 'pareriS', revLun()));
  const b = el('div', 'revn'); b.appendChild(el('b', null, con.filter(completo).length + '/' + (con.length || gg.length))); b.appendChild(el('span', null, 'giorni con tutta la checklist')); b.appendChild(el('em', null, tratto(gg[0], gg[gg.length - 1]))); c.appendChild(b);
  if (!conDom()) c.appendChild(bt('pb revpiu', 'Aggiungi ' + lungo(prima), () => { PV.revDom[revLun()] = true; salvaPV(); tutto(); }));
  for (const k of gg) c.appendChild(giornoRev(k, M.get(k), k === prima));
  for (const k of gg) { for (const p of M.get(k).punti) { const n = nomeTappa(p.t); m[n] = (m[n] || 0) + 1; } for (const n of M.get(k).cose) { const v = t.find(y => y[0] === n), q = corto(k).split(' ')[0]; if (v) v[1] += ', ' + q; else t.push([n, q]); } }
  const l = Object.entries(m).sort((x, y) => y[1] - x[1]);
  c.appendChild(el('h3', null, 'Punti mancati')); if (!l.length) c.appendChild(el('p', 'nt', 'Nessuno'));
  for (const [n, q] of l) { const r = el('div', 'manc'); r.appendChild(el('span', null, n)); const z = el('i'); z.style.width = q * 22 + 'px'; r.appendChild(z); r.appendChild(el('b', null, q === 1 ? '1 volta' : q + ' volte')); c.appendChild(r); }
  c.appendChild(el('h3', null, 'Task non fatte')); if (!t.length) c.appendChild(el('p', 'nt', 'Nessuna'));
  for (const [n, q] of t) { const r = el('div', 'manc'); r.appendChild(el('span', null, n)); r.appendChild(el('b', null, q)); c.appendChild(r); }
}
/* un giorno della review: il conto, quello che ho mancato e il mio parere. Un tocco sulla data e si apre, ora per ora */
function giornoRev(k, x, dom) {
  const ap = !!revAperti[k], apri = () => { revAperti[k] = !ap; tutto(); }, box = el('div', 'gio riq revg'), h = bt('giot', '', apri), r = el('div', 'revh'); box.dataset.k = k; h.setAttribute('aria-expanded', ap);
  h.appendChild(el('span', null, lungo(k))); h.appendChild(el('em', null, (completo(k) ? '✓' : contoT(k)) + (ap ? '  ▴' : '  ▾'))); r.appendChild(h);
  if (dom) r.appendChild(bt('tk', '×', () => { PV.revDom[revLun()] = false; salvaPV(); tutto(); }, null, 'Togli ' + lungo(k))); box.appendChild(r);
  const v = x.punti.map(p => p.nome).concat(x.cose);
  if (ap) box.appendChild(corpoGiorno(k)); else if (v.length) { const p = bt('revm', '', apri, null, 'Mancati: ' + v.join(', ')); for (const n of v.slice(0, v.length > 7 ? 6 : 7)) p.appendChild(el('span', null, '○ ' + n)); if (v.length > 7) p.appendChild(el('span', null, '+' + (v.length - 6))); box.appendChild(p); }
  /* il tasto della storia sta a destra del parere; quelle collegate, sotto */
  const pr = el('div', 'parr'), st = storieGiorno(k, true); pr.appendChild(campoPar('parx', 'Il mio parere di ' + lungo(k), 'Il mio parere', 'pareri', k)); pr.appendChild(st.querySelector('.stgp')); box.appendChild(pr); if (st.childNodes.length) box.appendChild(st); return box;
}
/* la procedura: i passi che faccio per la review. Con la matita si cambiano, uno per riga */
const PASSI = ['Guardo quello che ho fatto nella settimana', 'Scrivo il parere sui giorni e sulla settimana', CHECK_VIS ? 'Controllo i clienti: task, visibilità, problemi' : 'Controllo i clienti: task e problemi', 'Organizzo la settimana dopo'];
const passi = () => { const v = (PV.proc || '').split('\n').map(x => x.replace(/^\s*(?:\d+[.)]|[-•])\s*/, '').trim()).filter(Boolean); return v.length ? v : PASSI; };
function revProcedura(c) {
  const r = el('div', 'procr'), b = bt('tk', procMod ? '✓' : '', () => { procMod = !procMod; tutto(); if (procMod) { const x = $('pag').querySelector('textarea'); if (x) { x.focus(); x.setSelectionRange(x.value.length, x.value.length); } } }, procMod ? null : 'pe', procMod ? 'Fine' : 'Cambia i passi');
  if (procMod) r.appendChild(campoLibero('parx', 'I passi della review, uno per riga', 'Un passo per riga', 'proc', () => (PV.proc == null ? PASSI.join('\n') : PV.proc), v => { PV.proc = v; }));
  else { const l = el('ol', 'proc'); for (const x of passi()) l.appendChild(el('li', null, x)); r.appendChild(l); }
  r.appendChild(b); c.appendChild(r);
}
/* ---- tutte le sotto-task di un punto, in una bolla nella parte alta dello schermo, alta quanto serve:
   una riga a testa, e la riga toccata mostra i suoi comandi ---- */
/* le note di una sessione. Nella finestra stanno in fondo, sotto le task, e si scrivono li': valgono ogni volta che quella sessione torna,
   e nei giorni collegati, come nella finestra di prima della Routine fissa. Se la sessione c'e' solo quel giorno, o quel giorno ha gia' note
   sue, valgono solo li'. Quello che si sta scrivendo sta in stb.nota: se la finestra si ridisegna non si perde */
const conNote = t => lavoro(t) || allena(t), noteDi = (k, t) => righeN(t).filter(q => allena(t) || !inVista(k, t).includes(q)).join('\n');
function salvaNote(k, t, testo) {
  const f = foto(), d = PV.date[k] || {}, sue = ((d.cam || {})[t.id] || {}).nota != null || (d.agg || []).some(x => x.id === t.id), w = settimanaDaScrivere(), x = !sue && w.sess.concat(PV.gioWC).find(y => y.id === t.sid); let gg = 0;
  if (!x) cambiaUno(k, t.id, { nota: testo });
  else { const era = x.nota || '', B = PV.gioWC.includes(x), l = B ? [x] : w.sess.filter(y => y === x || (x.group && y.group === x.group)); gg = new Set(l.map(y => y.day)).size; if (!B) for (const y of PV.gioWC) if (idS(y) === idS(x) && (y.nota || '') === era && l.some(z => z.day === y.day)) y.nota = testo; for (const y of l) y.nota = testo; fineBase(); }
  salvaEd(true); const av = () => ($('undo') || {}).textContent, era = av(), n = 'Note salvate, ' + (!x ? 'solo ' + quandoP(k) : gg === 7 ? 'tutti i giorni' : gg === 1 ? 'ogni ' + lungo(k).split(' ')[0] : gg + ' giorni a settimana');
  /* se si esce dal campo toccando un tasto, l'avviso aspetta che il tocco sia finito: se no ci si mette sopra e il tocco si perde */
  if (giu) setTimeout(() => { if (av() === era) annullabile(n, f); }, 260); else annullabile(n, f);
}
function campoNote(k, t) {
  const a = stb, era = noteDi(k, t), z = el('div', 'snote'), q = el('textarea', 'estx'); z.appendChild(el('p', 'snotel', 'Note')); if (!puoEd(k)) { if (!era) return null; z.appendChild(el('p', 'dsct', era)); return z; }
  q.rows = 1; q.maxLength = 4000; q.value = a.nota == null ? era : a.nota; q.placeholder = 'Cosa fai qui, cosa ti serve'; q.setAttribute('aria-label', 'Note di ' + nomeTappa(t));
  q.addEventListener('input', () => { a.nota = q.value; postoSotto(); }); q.addEventListener('change', () => { a.nota = null; const v = q.value.split('\n').map(y => y.trim()).filter(Boolean).join('\n'); if (v !== noteDi(k, puntoDi(k, t.id) || t)) salvaNote(k, puntoDi(k, t.id) || t, v); }); z.appendChild(q); return z;
}
/* nella checklist e in «Modifica» le note stanno dietro un tasto, chiuso ogni volta che si apre */
const descAperte = new Set();
function rigaDescr(k, t, scrivi) {
  const b = el('div', 'dsc'), ap = descAperte.has(k + t.id), x = righeN(t).filter(q => !inVista(k, t).includes(q)).join('\n');
  const q = bt('dscb', 'Note', () => { if (ap) descAperte.delete(k + t.id); else descAperte.add(k + t.id); tutto(); }); q.setAttribute('aria-expanded', ap); b.appendChild(q); if (!ap) return b;
  if (!scrivi) { b.appendChild(el('p', 'dsct', x)); return b; }
  const a = el('textarea', 'estx'); a.value = x; a.rows = 1; a.setAttribute('aria-label', 'Note di ' + nomeTappa(t)); a.addEventListener('input', postoSotto); a.addEventListener('change', () => scrivi(a.value.split('\n').map(y => y.trim()).filter(Boolean))); b.appendChild(a); return b;
}
function apriSotto(k, id, mod) { chiudiSotto(); descAperte.clear(); stb = { k: k, id: id, mod: !!mod }; disSotto(); }
function chiudiSotto() { Object.assign(vale, { k: '', v: 'g', n: 2 }); const f = document.activeElement; if (f && f.closest && f.closest('#stbv')) f.blur(); stb = null; const v = $('stbv'); if (v) v.remove(); }
/* sul telefono un foglio appoggiato sopra il campo, sul PC in mezzo; sempre tutta dentro, anche con la tastiera aperta */
function postoSotto() {
  const b = document.querySelector('.stb'), q = window.visualViewport, pn = $('pnav'), nav = suPC.matches || !pn.offsetHeight ? 0 : innerHeight - pn.getBoundingClientRect().top + 6, h = (q ? q.height : innerHeight) - cmB.offsetHeight - nav, su = q ? q.offsetTop : 0; if (!b) return;
  b.style.maxHeight = h - 20 + 'px'; b.style.top = su + Math.max(10, suPC.matches ? Math.round((h - b.offsetHeight) / 2) : h - b.offsetHeight - 6) + 'px';
}
if (window.visualViewport) for (const n of ['resize', 'scroll']) visualViewport.addEventListener(n, postoSotto);
document.addEventListener('keydown', e => { if (e.key !== 'Escape' || document.querySelector('dialog[open]')) return; if (chiudiMenu()) return; if (wkPieno()) chiudiWkPieno(); else if (stb) chiudiSotto(); else if (pagina && $('pag').dataset.ed) chiudiPagina(); else if (modL && !pagina) apriPunto(null); });
/* i comandi di una sotto-task: importanza, cliente, sessione, descrizione, orario. Nell'editor (ed0) l'ordine e la × ci sono gia' */
function comandi(k, t, l, i, e, a, mie, salva, ed0) {
    const x = e.task, o = PV.orari[x.id];
    const g = el('div', 'srd'), sel = (lab, gruppi, val, fn) => { const s = el('select'); s.setAttribute('aria-label', lab); const met = (p, [v, n]) => { const q = el('option', null, n); q.value = v; q.selected = v === val; p.appendChild(q); }; for (const y of gruppi) if (y.g) { const q = el('optgroup'); q.label = y.g; y.v.forEach(z => met(q, z)); s.appendChild(q); } else met(s, y); s.addEventListener('change', () => fn(s.value)); return s; };
    g.appendChild(sel('Importanza', ['A', 'B', 'C'].map(y => [y, y]), x.rank, v => { x.rank = v; salva(); }));
    g.appendChild(sel('Cliente', [['', 'Nessun cliente']].concat(CLIENTI.filter(y => attivo(y) || y.mia || y.id === x.cliente).map(y => [y.id, y.nome])), x.cliente || '', v => { x.cliente = v || null; salva(); }));
    const gg = [k].concat(giorniAv().filter(y => y !== k)).filter(y => y === k || canSchedule(y));
    g.appendChild(sel('Sessione', [['', 'Pool, senza data']].concat(gg.map(y => ({ g: y === oggiK() ? 'Oggi' : lungo(y), v: sessioniDi(y).map(z => [y + '|' + z.g, z.nome]) }))), k + '|' + t.gws, v => {
      const f = foto(), [kk, gn] = v.split('|'); setCheck(k, e.id, false); delete PV.ordine[x.id];
      if (!v) { x.giorno = null; x.gws = null; } else if (kk === k) x.gws = gwsDi(x.gws).filter(y => y !== t.gws && y !== +gn).concat(+gn); else { x.giorno = kk; x.gws = [+gn]; }
      a.ap = null; salva(); annullabile(v ? 'Spostata' : 'Rimessa nella pool', f);
    }));
    const u = el('div', 'srd due'), h = m => m == null ? '' : String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'), mi = v => { const m = /^(\d+):(\d+)/.exec(v); return m ? +m[1] * 60 + +m[2] : null; };
    const ora = (lab, v) => { const q = el('input'); q.type = 'time'; q.step = 300; q.value = h(v); q.setAttribute('aria-label', lab); q.addEventListener('change', () => { const s = mi(da.value), f = mi(al.value); if (s == null) delete PV.orari[x.id]; else PV.orari[x.id] = f != null && f > s ? { da: s, a: f } : { da: s }; salva(true); }); return q; }, da = ora('Dalle', o && o.da), al = ora('Alle', o && o.a);
    u.appendChild(da); u.appendChild(el('span', null, '–')); u.appendChild(al); u.appendChild(el('span', 'sp'));
    const p = mie.indexOf(e), sposta = q => () => { const y = mie.map(z => z.task.id); y.splice(p, 1); y.splice(p + q, 0, x.id); y.forEach((z, n) => { PV.ordine[z] = n; }); salva(); };
    const su = bt('tk', '↑', sposta(-1), null, 'Più su'), giu = bt('tk', '↓', sposta(1), null, 'Più giù'), conOra = !!oraDi(x, l, i); su.disabled = conOra || p < 1; giu.disabled = conOra || p > mie.length - 2; if (!ed0) { u.appendChild(su); u.appendChild(giu); }
    u.appendChild(bt('pb', 'Altro', () => openEditor(x.id)));
    if (!ed0) u.appendChild(bt('tk', '×', () => { const f = foto(); if (!viaDaSess(x.id, l, i)) return; a.ap = null; salva(); annullabile('Tolta dalla sessione', f); }, null, 'Togli dalla sessione: ' + x.nome));
    /* la descrizione si salva mentre scrivi: chiudendo non si perde niente */
    const ds = el('textarea', 'estx'); ds.rows = 1; ds.value = x.desc || ''; ds.placeholder = 'Descrizione'; ds.setAttribute('aria-label', 'Descrizione di ' + x.nome);
    ds.addEventListener('input', () => { x.desc = ds.value.trim(); touch(); saveLocal(); if (stb) postoSotto(); }); ds.addEventListener('change', () => salva(true));
    const w = el('div', 'srb'); w.appendChild(g); w.appendChild(ds); w.appendChild(u); return w;
}
/* il resoconto si scrive anche qui: quando finisci, le cose dette si spuntano da sole. Annulla toglie le spunte, il testo resta */
const mettiRap = (k, id, v) => { const r = PV.rapporti[k] = PV.rapporti[k] || {}; if (v) r[id] = v; else delete r[id]; };
function resoconto(k, t) {
  const q = el('textarea', 'rap'), leggi = () => (PV.rapporti[k] || {})[t.id] || ''; q.rows = 1; q.value = leggi(); q.placeholder = 'Resoconto'; q.setAttribute('aria-label', 'Resoconto di ' + nomeTappa(t)); let era = leggi();
  q.addEventListener('focus', () => { era = leggi(); });
  q.addEventListener('input', () => { mettiRap(k, t.id, q.value.trim()); salvaPV(); postoSotto(); });
  q.addEventListener('change', () => {
    render(); const v = q.value.trim(), prima = era, nuovo = prima && v.startsWith(prima) ? v.slice(prima.length).trim() : v; era = v; if (!nuovo || v === prima || !conRap(t) || k > oggiK() || !isEditable(k)) return;
    const manda = () => (occupato() ? setTimeout(manda, 300) : (cm.coda.push({ t: nuovo, c: { tipo: 'rapporto', k: k, id: t.id }, scritto: v, era: prima }), gira())); setTimeout(manda, 260);
  }); return q;
}
function disSotto() {
  const a = stb, k = a.k, l = routineFor(k), i = l.findIndex(t => t.id === a.id); if (i < 0) return chiudiSotto();
  const t = l[i], c0 = dayChecks(k), puo = canSchedule(k) && lavoro(t), spunta = k <= oggiK() && isEditable(k), dx = el('span', 'tks');
  if (puo && !a.mod) dx.appendChild(bt('pb', 'Task pool', () => openPesca(t.gws, k)));
  if (puoEd(k)) { const m = bt('pb' + (a.mod ? ' si' : ''), a.mod ? 'Fatto' : 'Modifica', () => { a.mod = !a.mod; a.ap = null; tutto(); }); m.setAttribute('aria-pressed', !!a.mod); dx.appendChild(m); }
  let v = $('stbv'); if (!v) { v = el('div'); v.id = 'stbv'; v.addEventListener('click', ev => { if (ev.target === v && stb && !(performance.now() - stb.ore < 400)) chiudiSotto(); });   /* il tocco che l'ha aperta dall'editor non la richiude */ document.body.appendChild(v); }
  const vecchia = v.querySelector('.stc'), y0 = vecchia ? vecchia.scrollTop : 0, b0 = el('div', 'stb'), h0 = el('div', 'sth'), c = el('div', 'stc'), n0 = el('h2', null, visto(k, t)); b0.setAttribute('role', 'dialog'); b0.setAttribute('aria-label', visto(k, t));
  n0.appendChild(el('small', null, (k === oggiK() ? '' : lungo(k) + ' · ') + (norma(visto(k, t)) === norma(nomeTappa(t)) ? '' : nomeTappa(t) + ' · ') + orario(l, i))); dx.appendChild(bt('tk chiu', '×', chiudiSotto, null, 'Chiudi la bolla')); h0.appendChild(n0); h0.appendChild(dx); b0.appendChild(h0); b0.appendChild(c); v.textContent = ''; v.appendChild(b0);
  if (a.mod) { c.appendChild(valePer(k)); c.appendChild(blocco(k, i, a, c)); if (allena(t) && k <= oggiK()) c.appendChild(resoconto(k, t)); postoSotto(); c.scrollTop = y0; return; }
  const figli = inOrdine(childrenOf(k)[i], l, i), box = el('div', 'stv');
  const salva = (muto) => { touch(); saveLocal(); salvaPV(); if (muto) { render(); paintDrawer(); } else tutto(); };
  const cas = (key, nome) => { const on = !!c0[key], b = bt('scas' + (on ? ' si' : ''), '✓', () => { riconta(k, (ch, q) => q.id === t.id, () => setCheck(k, key, !on)); salva(); }, null, nome); b.setAttribute('role', 'checkbox'); b.setAttribute('aria-checked', on); b.disabled = !spunta; return b; };
  for (const r of allena(t) ? [] : inVista(k, t)) { const d = el('div', 'sr'); d.appendChild(cas(chiaveNota(t.id, r), r)); d.appendChild(el('span', 'sn', r)); box.appendChild(d); }
  const mie = figli.filter(e => e.task);
  for (const e of figli) {
    const d = el('div', 'sr'); box.appendChild(d);
    if (e.mancata) { d.appendChild(el('span', 'scas')); d.appendChild(el('span', 'sn', e.mancata.nome)); d.appendChild(el('span', 'sm', 'non fatta')); continue; }
    if (!e.task) { const se = statoEv(e.evId); d.appendChild(el('span', 'scas' + (se && se.s === 'ok' ? ' si' : ''), '✓')); const n = bt('sn', e.title, () => { if (k <= oggiK()) foglioEsito({ ev: e.evId, nome: e.title, k: k }); }); d.appendChild(n); if (se && se.s === 'no') d.classList.add('salt'); d.appendChild(el('span', 'sm', se && se.s === 'no' ? 'saltato' : txtB(e.txt)));
      if (k === viewKey && !PV.eventi.some(y => y.id === e.evId)) d.appendChild(bt('tk', '', () => openEvento(e.evId), 'al', 'Dai un cliente a ' + e.title)); continue; }      /* un evento di Google: qui gli si da' il cliente */
    const x = e.task, o = PV.orari[x.id], ap = a.ap === x.id; d.appendChild(cas(e.id, x.nome));
    const apri = () => { a.ap = ap ? null : x.id; tutto(); };
    if (!ap) {
      const n = bt('sn', x.nome, apri); n.setAttribute('aria-expanded', false); if (c0[e.id]) d.classList.add('fatta'); d.appendChild(n);
      const m = [clienteCorto(x.cliente), oraDi(x, l, i) && oraT(o)].filter(Boolean).join(' · '); if (m) d.appendChild(el('span', 'sm', m)); d.appendChild(rango(x.rank, x.id)); continue;
    }
    d.classList.add('ap'); const nm = el('input', 'sn'); nm.value = x.nome; nm.maxLength = 200; nm.setAttribute('aria-label', 'Nome'); nm.addEventListener('keydown', ev => { if (ev.key === 'Enter') nm.blur(); });
    nm.addEventListener('change', () => { const v = nm.value.trim(); if (!v) { nm.value = x.nome; return; } x.nome = v; salva(true); }); d.appendChild(nm); d.appendChild(bt('tk', '▴', apri, null, 'Chiudi'));
    box.appendChild(comandi(k, t, l, i, e, a, mie, salva, false));
  }
  if (puo) {
    const d = el('div', 'sr nuova'), n = el('input', 'sn'); n.placeholder = 'Nuova sotto-task'; n.maxLength = 200; n.setAttribute('aria-label', 'Nuova sotto-task');
    const ag = () => { const v = n.value.trim(); if (!v) return n.focus(); doppie = []; if (giaC(v, k, t)) return avvisa(doppie[0]); tstore.tasks.push({ id: newId(), nome: maiu(v), desc: '', rank: 'A', cliente: null, giorno: k, gws: [t.gws], creata: new Date().toISOString() }); salva(); const q = document.querySelector('.stv .nuova input'); if (q) q.focus(); };
    n.addEventListener('keydown', ev => { if (ev.key === 'Enter') { ev.preventDefault(); ag(); } }); d.appendChild(n); d.appendChild(bt('tk', '', ag, 'pi', 'Aggiungi')); box.appendChild(d);
  }
  if (box.childNodes.length) c.appendChild(box); const wn = workoutQui(k, t); if (wn) c.appendChild(bt('pb rapb', 'Apri il workout', () => { chiudiSotto(); apriWorkout(wn); }, 'wo'));
  if (conNote(t)) { const z = campoNote(k, t); if (z) c.appendChild(z); }
  if (lavoro(t) && (PV.rapporti[k] || {})[t.id]) c.appendChild(el('p', 'rapv', PV.rapporti[k][t.id])); const fin = el('div', 'stfin'); if (conRap(t) && k <= oggiK()) (lavoro(t) ? fin : c).appendChild(lavoro(t) ? bt('pb rapb', 'Rapporto' + ((PV.rapporti[k] || {})[t.id] ? ' ✓' : ''), () => { chiudiSotto(); apriRapporto(k, t); }, 're') : resoconto(k, t));
  if (spunta) { const on = !!c0[t.id], b = bt('btn btn-ok stfatta' + (on ? ' si' : ''), on ? '✓ Fatta' : 'Segna come fatta', () => { spuntaPunto(k, t, !on); tutto(); }); b.setAttribute('aria-pressed', on); fin.appendChild(b); }
  if (fin.childNodes.length) c.appendChild(fin);
  postoSotto(); c.scrollTop = y0;
}
/* ---- l'editor a mano ----
   Un punto si cambia nella sua bolla, con «Modifica»; tutta la giornata nell'editor sui giorni veri, piu' sotto.
   Si scrive sul nome, si trascina dalla maniglia, si toglie con la ×. Orari, nomi e righe della routine valgono
   solo per le date scelte: quel giorno, quella settimana, o quel giorno per N settimane. Da qui la base non si tocca
   mai: quella si cambia solo nell'editor. Le task sono sempre di quel giorno. */
const vale = { k: '', v: 'g', n: 2 };      /* riparte sempre da «solo quel giorno» */
const quale = k => vale.k === k ? vale.v : 'g';
/* le date che un cambio tocca: 'g' quel giorno, 'w' quella settimana (da oggi alla domenica), 'n' quel giorno per N settimane */
function quando(k, v) {
  if (v === 'n') return Array.from({ length: vale.n }, (_, i) => kPiu(k, 7 * i)); if (v !== 'w') return [k];
  const lun = kPiu(k, -((wdDi(k) + 6) % 7)); return [0, 1, 2, 3, 4, 5, 6].map(i => kPiu(lun, i)).filter(d => d === k || d >= oggiK());
}
const conPunto = (k, id, v) => quando(k, v).filter(d => d === k || puntoDi(d, id));
const idS = x => x.tid || x.id, wdDi = k => new Date(k + 'T00:00:00').getDay();
const cambiaV = (k, id, c, v) => cambiaPunto(k, id, c, v), togliV = (k, id, v) => togliPunto(k, id, v);
/* le righe: si cambia ogni giorno la sua lista, cosi' «Weekly Review» della domenica non sparisce */
function cambiaRighe(k, id, fn, v) { for (const d of conPunto(k, id, v)) cambiaUno(d, id, { nota: fn(righeP(d, id)).join('\n') }); }
function nuovoPunto(k, t, da, a, v) {
  if (BASE(v)) return nuovoBase(k, { t: t, da: da, a: a }, v);
  const id = newId(); for (const g of quando(k, v)) { const d = diData(g); (d.agg = d.agg || []).push({ id: id, da: da, a: a || da, t: t, g: null, linea: !(a > da), nota: '' }); }
}
/* un impegno detto a parole prende il suo posto. Solo in quel giorno: i
   punti che ci stanno sotto si tolgono, quelli coperti in parte si accorciano, quello che lo contiene tutto resta. PV.cop si ricorda
   com'erano: cancellando l'impegno tornano al loro posto */
function incastra(k, t, da, a) {
  const l = routineFor(k), d = diData(k), id = newId(), M = [], tk = [];
  l.forEach((x, i) => {
    const e = x.linea ? x.da : fineTappa(l, i); let c = null; if (x.linea ? x.da >= da && x.da < a : x.da >= da && e <= a) c = 'via'; else if (x.linea || e <= da || x.da >= a || (x.da < da && e > a)) return; else c = x.da < da ? { da: x.da, a: da, linea: false } : { da: a, a: e, linea: false };
    if (c !== 'via' && c.a - c.da < 10) c = 'via'; const ag = (d.agg || []).find(y => y.id === x.id), m = { id: x.id, agg: ag ? copiaDi(ag) : null, cam: copiaDi((d.cam || {})[x.id] || null), via: c === 'via' };
    if (c === 'via') { if (x.gws != null) for (const y of tstore.tasks) if (!y.evento && y.giorno === k && gwsDi(y.gws).includes(x.gws)) tk.push({ id: y.id, gws: copiaDi(y.gws) }); if (ag) d.agg = d.agg.filter(y => y !== ag); else (d.via = d.via || []).push(x.id); } else { cambiaUno(k, x.id, c); m.poi = c; } M.push(m);
  });
  (d.agg = d.agg || []).push({ id: id, da: da, a: a, t: t, g: null, linea: false, nota: '' }); if (M.length) (PV.cop = PV.cop || {})[id] = { k: k, l: M, tk: tk }; prCache = {};
}
/* un punto aggiunto col nome di una sessione e' una sessione vera, con le task. Il numero e' quello che ha negli
   altri giorni; se quel giorno e' gia' preso, il primo libero */
const NOMES = /(?<![a-zà-ú])(?:g\s*-?\s*work|golden\s*hours?)(?![a-zà-ú])/i;
/* un punto aggiunto che nella routine c'e' gia' (Cena, Wing Chun) non e' un impegno nuovo: se quel giorno ce l'ha
   si sposta il suo, se no prende colore e righe da quello degli altri giorni. Cosi' non finisce nella griglia della settimana */
const baseDi = k => (haWC(k) ? PV.gioWC : settimana().sess).filter(x => x.day === wdDi(k)), notoB = t => { const n = norma(t); return settimana().sess.concat(PV.gioWC).find(x => norma(x.t) === n); };
function puntiNoti() {
  let si = false;
  for (const k in PV.date) if (k >= oggiK()) {
    const d = PV.date[k];
    for (const x of (d.agg || []).slice()) {
      if (x.linea) continue; const v = baseDi(k).filter(y => !y.linea && norma(y.t) === norma(x.t)), id = v.length === 1 && idS(v[0]);
      if (id && !d.agg.some(y => y !== x && norma(y.t) === norma(x.t))) {
        d.agg = d.agg.filter(y => y !== x); if (!d.agg.length) delete d.agg; if (d.via) { d.via = d.via.filter(y => y !== id); if (!d.via.length) delete d.via; }
        const z = { da: x.da, a: x.a, linea: false }; if (v[0].da === x.da && v[0].a === x.a) { if (d.cam) { delete d.cam[id]; if (!Object.keys(d.cam).length) delete d.cam; } } else (d.cam = d.cam || {})[id] = z;
        if (PV.cop) { delete PV.cop[x.id]; for (const o of Object.values(PV.cop)) if (o.k === k) o.l = o.l.filter(m => m.id !== id); } if (x.g != null && v[0].g != null && x.g !== v[0].g) for (const t of tstore.tasks) if (t.giorno === k && gwsDi(t.gws).includes(x.g)) t.gws = gwsDi(t.gws).map(q => (q === x.g ? v[0].g : q));
        prCache = {}; si = true; continue;
      }
      const b = notoB(x.t); if (b && !x.cat && b.cat) { x.cat = b.cat; if (!x.nota && b.nota) x.nota = b.nota; prCache = {}; si = true; }
    }
    if (!Object.keys(d).length) delete PV.date[k];
  }
  return si;
}
function sessioniAgg() {
  let si = puntiNoti(); const base = settimana().sess.concat(PV.gioWC).filter(x => x.g != null), n0 = t => norma(t).replace(/^\d+\s+/, '');
  for (const k in PV.date) if (k >= oggiK()) for (const x of PV.date[k].agg || []) {
    if (x.linea) continue; const b = base.find(y => norma(y.t) === norma(x.t)); if (x.imp && (b || NOMES.test(x.t))) { delete x.imp; prCache = {}; si = true; } if (x.g != null) continue;
    if (!b && !NOMES.test(x.t)) {      /* un impegno: un numero suo, dall'alto, cosi' non si scontra con le sessioni */
      if (!(x.a > x.da) || notoB(x.t)) continue; const occ = new Set(routineFor(k).filter(lavoro).map(t => t.gws).concat(base.map(y => y.g))); let g = 23; while (g > 3 && occ.has(g)) g--; if (g < 4) continue; x.g = g; x.imp = true; prCache = {}; si = true; continue;
    }
    const usati = new Set(routineFor(k).filter(lavoro).map(t => t.gws)); let g = b ? b.g : null; if (g == null || usati.has(g)) for (g = 4; usati.has(g) || (!b && base.some(y => y.g === g)); g++) if (g > 22) break; if (g > 23) continue;
    x.g = g; if (b && !x.cat) x.cat = b.cat || ''; prCache = {}; si = true;
  }
  return si;
}
/* «mercoledì dalle 17:30 come lunedì»: da quell'ora in poi il giorno diventa uguale all'altro, con le stesse sessioni. `nomi` = quelli da
   cambiare. Vale solo per quella data */
const primoCambio = k => { const d = PV.date[k] || {}, ids = new Set(Object.keys(d.cam || {}).concat((d.agg || []).map(x => x.id))), v = routineFor(k).filter(t => ids.has(t.id)).map(t => t.da).concat(baseDi(k).filter(x => (d.via || []).includes(idS(x))).map(x => x.da), Object.keys(d.cam || {}).map(i => (baseDi(k).find(x => idS(x) === i) || { da: 1440 }).da)); return v.length ? Math.min(...v) : null; };
function comeGiorno(k, da, dal, nomi) {
  const src = routineFor(da), l = routineFor(k), wd = wdDi(k), nella = id => (haWC(k) ? PV.gioWC : settimana().sess).some(x => x.day === wd && idS(x) === id), d = diData(k), presi = src.map((t, i) => ({ t: t, fine: fineTappa(src, i) })).filter(o => o.t.da >= dal);
  l.forEach((t, i) => { const e = t.linea ? t.da : fineTappa(l, i); if (t.da >= dal) { if ((d.agg || []).some(x => x.id === t.id)) d.agg = d.agg.filter(x => x.id !== t.id); else if (!(d.via || []).includes(t.id)) (d.via = d.via || []).push(t.id); } else if (e > dal) cambiaUno(k, t.id, { da: t.da, a: dal, linea: false }); });
  prCache = {}; const ora = new Set(routineFor(k).map(t => t.id));
  for (const { t, fine } of presi) {
    const nu = Object.entries(nomi || {}).find(([v]) => norma(v) === norma(nomeTappa(t)) || norma(v) === norma(visto(da, t))), nome = nu ? nu[1] : nomeTappa(t), campi = { da: t.da, a: t.linea ? t.da : fine, linea: !!t.linea };
    if (nella(t.id) && !ora.has(t.id)) { d.via = (d.via || []).filter(x => x !== t.id); if (!d.via.length) delete d.via; const z = (d.cam = d.cam || {})[t.id] = campi, b = (haWC(k) ? PV.gioWC : settimana().sess).find(x => x.day === wd && idS(x) === t.id); if (nome !== b.t) z.t = nome; }
    else (d.agg = d.agg || []).push(Object.assign({ id: ora.has(t.id) ? newId() : t.id, t: nome, g: t.gws == null || t.imp ? null : t.gws, cat: t.cat || '', nota: righeP(da, t.id).join('\n') }, campi));
  }
  prCache = {};
}
/* tolto l'impegno, da qualunque parte, quello che aveva coperto torna com'era; non se intanto l'ho cambiato io */
function scopri() {
  sessioniAgg();
  for (const id in PV.cop || {}) {
    const o = PV.cop[id]; if (o.k < oggiK()) { delete PV.cop[id]; continue; } const d = diData(o.k); if ((d.agg || []).some(x => x.id === id)) continue; delete PV.cop[id];
    for (const m of o.l) {
      if (m.via) { if (m.agg) { if (!(d.agg || []).some(x => x.id === m.id)) (d.agg = d.agg || []).push(m.agg); } else { d.via = (d.via || []).filter(x => x !== m.id); if (!d.via.length) delete d.via; } continue; }
      const z = m.agg ? (d.agg || []).find(x => x.id === m.id) : (d.cam || {})[m.id]; if (!z || z.da !== m.poi.da || z.a !== m.poi.a) continue;
      if (m.agg) Object.assign(z, { da: m.agg.da, a: m.agg.a, linea: m.agg.linea }); else if (m.cam) d.cam[m.id] = m.cam; else { delete d.cam[m.id]; if (!Object.keys(d.cam).length) delete d.cam; }
    }
    prCache = {}; for (const y of o.tk) { const x = findTask(y.id); if (x && !x.giorno && !x.fatta) { x.giorno = o.k; x.gws = y.gws; } }
    if (!Object.keys(d).length) delete PV.date[o.k];
  }
}
/* le task di una sessione tolta tornano nella pool, non spariscono */
function inPool() { for (const x of tstore.tasks) if (!x.evento && x.giorno && x.giorno >= oggiK() && x.gws != null && !gwsDi(x.gws).some(g => routineFor(x.giorno).some(t => t.gws === g))) { togliSpunte(x); x.giorno = null; x.gws = null; } }
/* salva; con «zitto» non ridisegna l'editor, cosi' non si perde il tocco dopo una scritta */
function salvaEd(zitto) {
  scopri(); prCache = {}; settimanaCambiata(); inPool(); touch(); saveLocal(); salvaPV(); if (!zitto) return tutto(); if (modL) modL.zitto = true; render(); if (modL) modL.zitto = false; paintDrawer();
}
const piuGiorni = k => { const g = lungo(k).split(' ')[0]; return g === 'sabato' ? 'sabati' : g === 'domenica' ? 'domeniche' : g; };
/* un punto fatto a mano sta solo nel suo giorno: scelta «Questa settimana» o «Più mercoledì» si copia subito anche li' */
function estendi(k) {
  const id = stb && stb.k === k && stb.id, a = id && ((PV.date[k] || {}).agg || []).find(x => x.id === id), v = quale(k); if (!a || v === 'g' || tuttiB().some(x => idS(x) === id)) return false;
  const f = foto(), gg = quando(k, v), va = gg.filter(d => d !== k && !puntoDi(d, id) && !(a.g != null && !a.imp && routineFor(d).some(x => x.gws === a.g))), via = v === 'n' ? Object.keys(PV.date).filter(d => d > gg[gg.length - 1] && wdDi(d) === wdDi(k) && (PV.date[d].agg || []).some(x => x.id === id)) : []; if (!va.length && !via.length) return false;
  for (const d of va) (diData(d).agg = diData(d).agg || []).push(Object.assign({}, a, a.imp ? { g: null, imp: false } : {})); for (const d of via) PV.date[d].agg = PV.date[d].agg.filter(x => x.id !== id);
  salvaEd(); annullabile(nomeP(k, id) + ': ' + gg.filter(d => puntoDi(d, id)).length + ' giorni', f); return true;
}
function valePer(k) {
  const box = el('div'), z = el('div', 'vale'), io = quale(k), n = [['g', k === oggiK() ? 'Solo oggi' : 'Solo ' + corto(k)]]; z.setAttribute('role', 'group'); z.setAttribute('aria-label', 'Il cambio vale');
  if (quando(k, 'w').length > 1) n.push(['w', kPiu(k, -((wdDi(k) + 6) % 7)) <= oggiK() ? 'Questa settimana' : 'Quella settimana']); n.push(['n', 'Più ' + piuGiorni(k)]);
  for (const [v, t] of n) { const b = bt(io === v ? 'on' : '', t, () => { Object.assign(vale, { k: k, v: v }); if (!estendi(k)) tutto(); }); b.setAttribute('aria-pressed', io === v); z.appendChild(b); } box.appendChild(z);
  if (io === 'n') {
    const r = el('div', 'volte'), piu = q => () => { vale.n = Math.max(2, Math.min(26, vale.n + q)); if (!estendi(k)) tutto(); }; r.appendChild(bt('tk', '−', piu(-1), null, 'Una settimana in meno')); r.appendChild(el('b', null, vale.n + ' settimane')); r.appendChild(bt('tk', '+', piu(1), null, 'Una settimana in più'));
    r.appendChild(el('span', null, 'fino a ' + corto(kPiu(k, 7 * (vale.n - 1))))); box.appendChild(r);
  }
  return box;
}
/* trascinare: la riga segue il dito, una linea dice dove va a finire. «dove(y)» da' [contenitore, elemento dopo] */
function maniglia(riga, rad, dove, fine, prima) {
  const h = bt('man', '≡', null, null, 'Trascina'); h.addEventListener('touchstart', e => e.preventDefault(), { passive: false }); h.addEventListener('pointerdown', e => {
    if (e.button || tirando) return; e.preventDefault(); tirando = true; if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
    if (prima) prima(true); const qui = el('div', 'quii'), y0 = e.clientY, r0 = riga.getBoundingClientRect(); if (prima) rad.scrollTop += r0.top + 18 - y0;
    const s0 = rad.scrollTop, off = prima ? riga.getBoundingClientRect().top + 18 - y0 : 0; let y = y0, d = null, vivo = true; riga.classList.add('tira');
    const segui = () => { riga.style.transform = 'translateY(' + (y - y0 - off + rad.scrollTop - s0) + 'px)'; d = dove(y); if (d) d[0].insertBefore(qui, d[1]); else qui.remove(); };
    const giro = () => { if (!vivo) return; const q = rad.getBoundingClientRect(), v = y < q.top + 44 ? -7 : y > q.bottom - 44 ? 7 : 0; if (v) { const p = rad.scrollTop; rad.scrollTop += v; if (rad.scrollTop !== p) segui(); } requestAnimationFrame(giro); };
    const muovi = ev => { if (ev.pointerId !== e.pointerId) return; y = ev.clientY; segui(); };
    const via = ev => { if (ev.pointerId !== e.pointerId) return; vivo = false; for (const [n, f] of [['pointermove', muovi], ['pointerup', via], ['pointercancel', via]]) document.removeEventListener(n, f); tirando = false; riga.classList.remove('tira'); riga.style.transform = ''; if (prima) prima(false); const buono = ev.type === 'pointerup' && d && Math.abs(y - y0) > 4; if (buono) fine(d[0], qui); qui.remove(); if (rimandato) { rimandato = false; if (!buono) tutto(); } };
    for (const [n, f] of [['pointermove', muovi], ['pointerup', via], ['pointercancel', via]]) document.addEventListener(n, f); giro();
  }); return h;
}
const dopoY = (l, y, meno) => l.filter(x => x !== meno).find(x => { const q = x.getBoundingClientRect(); return y < q.top + q.height / 2; }) || null;
const oreV = m => m == null ? '' : pad(Math.floor(m / 60)) + ':' + pad(m % 60), minV = v => { const m = /^(\d+):(\d+)/.exec(v); return m ? +m[1] * 60 + +m[2] : null; };
/* l'orario si legge sempre in 24 ore, anche col telefono in inglese: il campo vero sta sopra, trasparente */
function oraE(lab, m) {
  const w = el('span', 'eo'), b = el('b'), q = el('input'), dis = () => { b.textContent = q.value || '–'; }; q.type = 'time'; q.step = 300; q.value = oreV(m); q.setAttribute('aria-label', lab);
  for (const n of ['input', 'change']) q.addEventListener(n, dis); q.addEventListener('click', () => { try { q.showPicker(); } catch (e) {} }); dis(); w.appendChild(b); w.appendChild(q); w.campo = q; w.dis = dis; return w;
}
function campoE(cls, val, lab, fn) {
  const i = el('input', cls); i.value = val; i.maxLength = 200; i.setAttribute('aria-label', lab); let era = val;
  i.addEventListener('keydown', e => { if (e.key === 'Enter') i.blur(); }); i.addEventListener('change', () => { const v = i.value.trim(); if (!v) { i.value = era; return; } fn(v, era); era = v; }); return i;
}
/* «Ripristina» nell'editor a mano di un giorno: un punto cambiato torna come nella Routine fissa, una task
   rinominata riprende il suo nome, un punto tolto torna al suo posto. Si vede solo se c'e' qualcosa da rimettere */
const baseP = (k, id) => baseDi(k).find(x => idS(x) === id);
const cambiato = (k, id) => { const c = ((PV.date[k] || {}).cam || {})[id], b = baseP(k, id); return !!c && !!b && Object.keys(c).some(q => String(c[q] == null ? '' : c[q]) !== String(b[q] == null ? '' : b[q])); };
/* un punto accorciato o tolto da un impegno: rimesso a mano, togliendo l'impegno non si tocca piu' */
const fuoriCop = (k, id) => { for (const o of Object.values(PV.cop || {})) if (o.k === k && o.l) o.l = o.l.filter(m => m.id !== id); };
const rimettiP = (k, id, v) => { for (const g of [...new Set([k].concat(conPunto(k, id, v)))]) { fuoriCop(g, id); const c = (PV.date[g] || {}).cam; if (c) delete c[id]; for (const q in PV.nomiO) if (q === 'p:' + g + '|' + id) delete PV.nomiO[q]; } prCache = {}; };
const dopoNome = () => setTimeout(() => { if ($('stbv') || modL) tutto(); }, 260);
const nomeVero = x => { const o = PV.nomiO['t' + x.id]; return o && o !== x.nome ? o : ''; };
const nomeNuovoT = (x, v) => { const o = PV.nomiO['t' + x.id] || x.nome; for (const y of serieDi(x.id)) { y.nome = v; if (o === v) delete PV.nomiO['t' + y.id]; else PV.nomiO['t' + y.id] = o; } };
function blocco(k, i, st, rad) {
  const l = routineFor(k), t = l[i], b = el('div', 'eb'), h = el('div', 'eh'), z = el('div', 'elis'), v = () => quale(k), n = nomeTappa(t); b._t = t;
  h.appendChild(campoE('en', n, 'Nome del punto', x => { cambiaV(k, t.id, { t: maiu(x) }, v()); salvaEd(true); dopoNome(); }));      /* si ridisegna: compare «Ripristina» */
  const ora = (lab, m) => { const w = oraE(lab + ' ' + n, m), q = w.campo; q.addEventListener('change', () => {
    const s = minV(da.value); let e = minV(al.value); if (s == null) { da.value = oreV(t.da); wa.dis(); return; } if (q === da && !t.linea && e != null && e <= s) e = Math.min(1439, s + fineTappa(l, i) - t.da); if (e != null && e <= s) e = null;
    cambiaV(k, t.id, { da: s, a: e || s, linea: !e }, v()); salvaEd(true); setTimeout(() => { if ($('stbv') || pagina || modL) tutto(); vediPunto(); }, 260); }); return w; };      /* cambiata l'ora il punto cambia posto: lo si segue */
  const wa = ora('Inizio', t.da), wb = ora('Fine', t.linea ? null : fineTappa(l, i)), da = wa.campo, al = wb.campo; h.appendChild(wa); h.appendChild(wb);
  const qui = st === modL, via = () => { const f = foto(), q = v(); togliV(k, t.id, q); if (stb) chiudiSotto(); salvaEd(); annullabile(n + ': tolto ' + dettoP(k, q), f); };
  h.appendChild(qui ? bt('tk', '▴', () => apriPunto(null), null, 'Chiudi ' + n) : bt('tk', '×', via, null, 'Togli il punto ' + n)); b.appendChild(h);      /* sul posto in alto si chiude: una × li' sembrerebbe «chiudi». Togliere sta in fondo, scritto */
  if (cambiato(k, t.id)) { const o = baseP(k, t.id), q = bt('ripb', '↺ Ripristina', () => { const f = foto(); rimettiP(k, t.id, v()); salvaEd(); annullabile(nomeTappa(o) + ': come nella Routine fissa', f); }, null, 'Ripristina ' + n); q.type = 'button'; q.appendChild(el('small', null, nomeTappa(o) + ', ' + oreP(o.da, o.linea ? o.da : o.a))); b.appendChild(q); }
  if (descr(k, t)) b.appendChild(rigaDescr(k, t, r => { cambiaRighe(k, t.id, () => r, v()); salvaEd(true); }));
  const voci = (lavoro(t) ? [] : righeP(k, t.id)).map(x => ({ r: x })).concat(inOrdine(childrenOf(k)[i], l, i).filter(e => !e.mancata).map(e => (e.task ? { x: e.task, key: e.id, e: e } : { ev: e })));
  for (const o of voci) {
    const d = el('div', 'er'); d._o = o; z.appendChild(d);
    if (o.ev && PV.eventi.some(y => y.id === o.ev.evId)) { rigaEv(d, o.ev.evId, k); continue; }
    if (o.ev) { d.appendChild(el('span', 'man')); d.appendChild(el('span', 'en', o.ev.title)); d.appendChild(el('span', 'sm', txtB(o.ev.txt))); continue; }
    d.appendChild(maniglia(d, rad, y => {
      /* una task sta solo in una sessione; una riga solo nelle routine */
      const bb = [...rad.querySelectorAll('.eb,.pt')].filter(q => o.x ? lavoro(q._t) : !allena(q._t) && !lavoro(q._t)), c = bb.find(q => { const g = q.getBoundingClientRect(); return y >= g.top && y <= g.bottom; }) || bb.map(q => { const g = q.getBoundingClientRect(); return [Math.min(Math.abs(y - g.top), Math.abs(y - g.bottom)), q]; }).sort((p, q) => p[0] - q[0]).map(q => q[1])[0]; if (!c) return null;
      if (!c.classList.contains('eb')) return [c, null];      /* un altro punto della checklist, chiuso: va in fondo alle sue */
      const e = c.querySelector('.elis'); return [e, dopoY([...e.querySelectorAll('.er')], y, d) || e.querySelector('.agg')];
    }, (c, qui) => {
      const chiuso = c.classList.contains('pt'), t2 = chiuso ? c._t : c.parentElement._t, f = foto(), prima = []; for (let p = c.firstChild; p && p !== qui; p = p.nextSibling) if (p !== d && p._o) prima.push(p._o); const vv = v();
      if (o.x) {
        const i2 = l.findIndex(q => q.id === t2.id), y = chiuso ? inOrdine(childrenOf(k)[i2], l, i2).filter(q => q.task && q.task !== o.x).map(q => q.task.id) : [...c.querySelectorAll('.er')].filter(q => q !== d && q._o && q._o.x).map(q => q._o.x.id); y.splice(chiuso ? y.length : prima.filter(q => q.x).length, 0, o.x.id);
        if (t2.id !== t.id) { setCheck(k, o.key, false); o.x.gws = gwsDi(o.x.gws).filter(g => g !== t.gws && g !== t2.gws).concat(t2.gws); } y.forEach((q, m) => { PV.ordine[q] = m; });
      } else {
        const pr = prima.filter(q => q.r).map(q => q.r).pop(), metti = r => { r = r.filter(q => q !== o.r); r.splice(chiuso ? r.length : pr == null ? 0 : (r.indexOf(pr) + 1 || r.length), 0, o.r); return r; };
        if (t2.id !== t.id) cambiaRighe(k, t.id, r => r.filter(q => q !== o.r), vv); cambiaRighe(k, t2.id, metti, vv);
      }
      salvaEd(); annullabile('Spostata', f);
    }));
    d.appendChild(campoE('en', o.x ? o.x.nome : o.r, 'Nome', (x, era) => {
      if (o.x) { nomeNuovoT(o.x, x); dopoNome(); } else { cambiaRighe(k, t.id, r => r.map(q => (q === era ? x : q)), v()); if (dayChecks(k)[chiaveNota(t.id, era)]) { setCheck(k, chiaveNota(t.id, era), false); setCheck(k, chiaveNota(t.id, x), true); } o.r = x; dopoNome(); } salvaEd(true); }));
    if (o.x && nomeVero(o.x)) { const v0 = nomeVero(o.x); d.appendChild(bt('ripn', 'Ripristina', () => { const f = foto(); nomeNuovoT(o.x, v0); salvaEd(); annullabile('Di nuovo «' + v0 + '»', f); }, null, 'Ripristina il nome: ' + v0)); }
    if (o.x && clienteCorto(o.x.cliente)) d.appendChild(el('span', 'sm', clienteCorto(o.x.cliente)));
    if (o.x) { const q = bt('rk', '', () => { st.ap = st.ap === o.x.id ? null : o.x.id; tutto(); }, null, 'Importanza, cliente, sessione e orario di ' + o.x.nome); q.setAttribute('aria-expanded', st.ap === o.x.id); q.appendChild(rango(o.x.rank, o.x.id)); d.appendChild(q); }
    d.appendChild(bt('tk', '×', () => { const f = foto(); if (o.x) { if (!viaDaSess(o.x.id, l, i)) return; } else cambiaRighe(k, t.id, r => r.filter(q => q !== o.r), v()); salvaEd(); annullabile(o.x ? 'Tolta dalla sessione' : 'Tolta', f); }, null, (o.x ? 'Togli dalla sessione: ' + o.x.nome : 'Togli ' + o.r)));
    if (o.x && st.ap === o.x.id) z.appendChild(comandi(k, t, l, i, o.e, st, [o.e], salvaEd, true));
  }
  if (!allena(t) && !(lavoro(t) && !canSchedule(k))) {
    /* in una sessione e' una task, una per ogni giorno scelto; altrove una riga della routine */
    const d = el('div', 'er agg'), q = el('input', 'en'); q.placeholder = 'Aggiungi'; q.maxLength = 200; q.setAttribute('aria-label', 'Aggiungi in ' + n);
    const ag = () => { const x = q.value.trim(); if (!x) return q.focus(); doppie = []; if (lavoro(t)) { for (const g of conPunto(k, t.id, v())) if (!giaC(x, g, puntoDi(g, t.id) || t)) tstore.tasks.push({ id: newId(), nome: maiu(x), desc: '', rank: 'A', cliente: null, giorno: g, gws: [t.gws], creata: new Date().toISOString() }); } else cambiaRighe(k, t.id, r => r.concat(maiu(x)), v()); if (doppie.length) avvisa(doppie[0]); q.blur(); salvaEd(); const m = [...document.querySelectorAll((stb ? '.stb' : '#list') + ' .eb')].find(y => y._t.id === t.id), m1 = m && m.querySelector('.agg input'); if (m1) m1.focus(); };
    q.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); ag(); } }); d.appendChild(el('span', 'man')); d.appendChild(q); d.appendChild(bt('tk', '', ag, 'pi', 'Aggiungi')); z.appendChild(d);
  }
  b.appendChild(z); if (qui) b.appendChild(bt('viap', 'Togli il punto', via, 'ce')); return b;
}
/* ---- la checklist si modifica sul posto (Gabriele, 29 dicembre 2026) ----
   La matita in fondo e la schermata «Modifica la checklist» non ci sono piu'. Un tocco sull'orario di un punto, o su una riga di una routine,
   e quel punto si apre li' dov'e': per quali giorni vale, nome, orari, note, righe, ordine, via. Gli altri punti restano la checklist di sempre.
   In fondo alla giornata «Nuovo punto», con dentro quelli tolti da rimettere. Ogni cambio si salva da solo; la Routine fissa non si tocca.
   modL = { k: il giorno, id: il punto aperto o NUOVO, ap: la task coi comandi aperti }. Se ne apre uno alla volta. */
const NUOVO = '+nuovo'; let modL = null;
const scriveIn = l => { const a = document.activeElement; return !!a && l.contains(a) && (a.tagName === 'TEXTAREA' || (a.tagName === 'INPUT' && a.type !== 'time')); };
/* chi scorre: sul telefono la pagina, sul PC la colonna. Il trascinamento ne ha bisogno per scorrere ai bordi */
const scorreL = () => { const l = $('list'); return /auto|scroll/.test(getComputedStyle(l).overflowY) && l.scrollHeight > l.clientHeight + 1 ? l : document.scrollingElement; };
const radL = { querySelectorAll: q => $('list').querySelectorAll(q), get scrollTop() { return scorreL().scrollTop; }, set scrollTop(v) { scorreL().scrollTop = v; }, getBoundingClientRect: () => ({ top: $('top').getBoundingClientRect().bottom, bottom: cmB.getBoundingClientRect().top }) };
/* apre quel punto, o lo chiude (null, o lo stesso). `riga` = la riga da scrivere subito. Quello che si e' toccato resta sotto il dito */
function apriPunto(id, riga) {
  const k = viewKey, l = $('list'), era = modL && modL.id, chi = id == null ? era : id, trova = () => l.querySelector('[data-tappa="' + CSS.escape(chi || '') + '"]'), p = trova(), y = p && p.getBoundingClientRect().top; if (id != null && !puoEd(k)) return;
  if (l.contains(document.activeElement)) document.activeElement.blur(); chiudiSotto(); descAperte.clear(); Object.assign(vale, { k: '', v: 'g', n: 2 });
  modL = id == null || id === era ? null : { k: k, id: id, ap: null }; render(); const q = trova(); if (q && p) radL.scrollTop += q.getBoundingClientRect().top - y; if (!modL) return;
  vediPunto(); const c = q && (riga ? [...q.querySelectorAll('.elis .en')].find(x => x.value === riga) : id === NUOVO && q.querySelector('.en')); if (c) c.focus({ preventScroll: true });
}
/* il punto aperto si vede intero, o almeno dall'inizio */
function vediPunto() { const q = modL && $('list').querySelector('.edp'); if (!q) return; const r = q.getBoundingClientRect(), v = radL.getBoundingClientRect(), su = v.top + 8, giu = v.bottom - 8; if (r.top < su) radL.scrollTop += r.top - su; else if (r.bottom > giu) radL.scrollTop += Math.min(r.bottom - giu, r.top - su); }
function schedaPunto(k, i, t) {
  const li = el('li', 'edp'), b = blocco(k, i, modL, radL), v = visto(k, t); li.dataset.tappa = t.id; if (norma(v) !== norma(nomeTappa(t))) b.querySelector('.eh').after(el('p', 'edn', v));
  b.querySelector('.eh').before(valePer(k)); li.appendChild(b); return li;
}
/* in fondo alla giornata: chiusa e' un tasto, aperta e' la scheda di un punto nuovo */
function rigaNuovo(k) {
  const ap = modL && modL.id === NUOVO, li = el('li', ap ? 'edp nuovo' : 'nuovop'), testa = bt('nuovob', 'Nuovo punto', () => apriPunto(NUOVO), 'pi'); li.dataset.tappa = NUOVO; testa.setAttribute('aria-expanded', !!ap); li.appendChild(testa); if (!ap) return li;
  testa.appendChild(el('i', null, '▴')); li.appendChild(valePer(k));
  /* nome e ora. Senza la fine e' una riga con la sola ora, come «Lavarsi i denti» */
  const n = modL.nuovo = modL.nuovo || { t: '', da: null, a: null }, d = el('div', 'eh'), q = el('input', 'en'), wa = oraE('Inizio del nuovo punto', n.da), wb = oraE('Fine del nuovo punto', n.a);
  q.placeholder = 'Nome'; q.maxLength = 200; q.value = n.t; q.setAttribute('aria-label', 'Nome del nuovo punto'); q.addEventListener('input', () => { n.t = q.value; }); wa.campo.addEventListener('change', () => { n.da = minV(wa.campo.value); }); wb.campo.addEventListener('change', () => { n.a = minV(wb.campo.value); });
  const ag = () => {
    const x = maiu(q.value.trim()); if (!x) return q.focus(); if (n.da == null) { avvisa('A che ora?'); q.blur(); try { wa.campo.showPicker(); } catch (e) { wa.campo.focus(); } return; }
    const f = foto(), v = quale(k), da = n.da, a = n.a > n.da ? n.a : null; q.blur(); nuovoPunto(k, x, da, a, v); modL = null; salvaEd(); annullabile(x + ', ' + (a ? oraDa(da) + '–' + oraDa(a) : oraDa(da)), f);
  };
  q.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); ag(); } }); for (const x of [q, wa, wb, bt('tk', '', ag, 'pi', 'Aggiungi il punto')]) d.appendChild(x); li.appendChild(d);
  /* i punti tolti da questo giorno: si rimettono da qui */
  for (const id of [...new Set((PV.date[k] || {}).via || [])]) { const b = baseP(k, id); if (!b) continue; const r = el('div', 'tolto'), n0 = nomeTappa(b); r.appendChild(el('span', 'en', n0)); r.appendChild(el('span', 'sm', oreP(b.da, b.linea ? b.da : b.a)));
    r.appendChild(bt('ripn', 'Ripristina', () => { const f = foto(), d = PV.date[k]; d.via = d.via.filter(q => q !== id); fuoriCop(k, id); prCache = {}; salvaEd(); annullabile(n0 + ': rimesso', f); }, null, 'Rimetti ' + n0)); li.appendChild(r); }
  return li;
}
/* ---- doppio tocco su un nome nella checklist: si cambia li'. Vale solo per quel giorno; Invio o un tocco
   fuori salva, Esc lascia com'era. Il primo tocco fa quello di sempre, il secondo lo disfa e apre il nome ---- */
{
  let ult = { q: '', ora: 0 }; const L = $('list');
  const cosa = n => {
    if (fissa || !puoEd(viewKey) || !n.closest) return null; const p = n.closest('.pt[data-tappa]'); if (!p) return null; const id = p.dataset.tappa, t = puntoDi(viewKey, id); if (!t) return null;
    const pn = n.closest('.pnome'); if (pn) return { q: 'p' + id, n: pn, val: nomeTappa(t), lab: 'Nome del punto', t: t, salva: v => cambiaV(viewKey, id, { t: v }, 'g') };
    return null;      /* solo i nomi delle sezioni e degli altri punti: una task si apre con un tocco */
  };
  /* il nome che c'era prima del primo cambio: PV.nomiO. «Ripristina» si vede solo col campo aperto, e solo se il nome e' stato cambiato */
  const chi = (o, v) => (o.q[0] === 'p' ? 'p:' + viewKey + '|' + o.q.slice(1) : o.q[0] === 'r' ? 'r:' + viewKey + '|' + o.riga + '|' + v : o.q);
  const primaDi = o => { const s = PV.nomiO[chi(o, o.val)]; if (s) return s; if (o.q[0] !== 'p') return ''; const b = baseDi(viewKey).find(x => idS(x) === o.q.slice(1)); return b ? nomeTappa(b) : ''; };
  const segnaPrima = (o, v, era) => {
    const S = PV.nomiO, o0 = primaDi(o) || o.val, via = kPiu(oggiK(), -9); delete S[chi(o, o.val)]; if (o.q[0] === 't') for (const z of serieDi(o.q.slice(1))) delete S['t' + z.id];
    if (!era && o0 !== v) { if (o.q[0] === 't') for (const z of serieDi(o.q.slice(1))) S['t' + z.id] = o0; else S[chi(o, v)] = o0; }
    for (const x in S) if (x[0] === 't' ? !findTask(x.slice(1)) : x[0] === 'e' ? !PV.eventi.some(z => 'e' + z.id === x) : x.slice(2, 12) < via) delete S[x];
  };
  const scrivi = o => {
    const i = el('input', 'rinomina'); i.value = o.val; i.maxLength = 200; i.setAttribute('aria-label', o.lab); let fatto = false;
    const orig = primaDi(o), chiudi = (si, era) => { if (fatto) return; fatto = true; const v = era ? orig : maiu(i.value.trim()); i.remove(); if (!si || !v || v === o.val) return render(); const f = foto(), k = viewKey; segnaPrima(o, v, era); o.salva(v); salvaTutto(); render(); annullabile('Ora si chiama «' + v + '»' + (o.t ? ', solo ' + quandoP(k) : ''), f); };
    i.addEventListener('keydown', ev => { ev.stopPropagation(); if (ev.key === 'Enter') { ev.preventDefault(); chiudi(true); } else if (ev.key === 'Escape') { ev.preventDefault(); chiudi(false); } }); i.addEventListener('blur', () => chiudi(true)); i.addEventListener('click', ev => ev.stopPropagation());
    o.n.textContent = ''; const w = el('span', 'rinw'); w.appendChild(i);
    if (orig && orig !== o.val) { const b = bt('ripn', 'Ripristina', ev => { ev.stopPropagation(); chiudi(true, true); }, null, 'Ripristina il nome: ' + orig); b.type = 'button'; b.addEventListener('pointerdown', ev => { ev.preventDefault(); ev.stopPropagation(); }); b.addEventListener('mousedown', ev => ev.preventDefault()); w.appendChild(b); }
    o.n.appendChild(w); i.focus(); i.select();
  };
  L.addEventListener('click', ev => {
    if (ev.target.closest && ev.target.closest('.rinw')) return; const o = cosa(ev.target), ora = performance.now(); if (!o) { ult.q = ''; return; }
    if (o.q !== ult.q || ora - ult.ora > 420) { ult = { q: o.q, ora: ora, aperti: JSON.stringify([aperti, PV.chiusi, [...lette]]) }; return; }
    ev.stopPropagation(); ev.preventDefault(); const q = ult; ult = { q: '', ora: 0 };
    if (o.t && infoDi(o.t, viewKey)) return avvisa('Qui si legge la dieta: si cambia da Workout, Dieta');
    /* quello che il primo tocco ha aperto o chiuso torna com'era */
    if (JSON.stringify([aperti, PV.chiusi, [...lette]]) !== q.aperti) { const [a, ch, le] = JSON.parse(q.aperti); aperti = a; PV.chiusi = ch; lette.clear(); for (const z of le) lette.add(z); salvaPV(); render(); }
    const sel = o.q[0] === 'p' ? L.querySelector('.pt[data-tappa="' + CSS.escape(o.q.slice(1)) + '"] .pnome') : [...L.querySelectorAll('li[data-cosa]')].find(z => z.dataset.cosa === (o.q[0] === 'r' ? o.val : o.q.slice(1))); o.n = o.q[0] === 'p' ? sel : sel && sel.querySelector('.x'); if (o.n) scrivi(o);
  }, true);
}
$('list').addEventListener('focusout', () => setTimeout(() => { if (modL && modL.dopo && !scriveIn($('list'))) tutto(); }, 300));
/* un appuntamento: nome, inizio, fine, via */
const inizioFine = (k, s, e) => ({ start: k + 'T' + oreV(s), end: k + 'T' + oreV(e > s ? e : Math.min(1439, s + 60)) });
function rigaEv(d, id, k) {
  const y = PV.eventi.find(q => q.id === id), wa = oraE('Inizio di ' + y.title, minV(y.start.slice(11))), wb = oraE('Fine di ' + y.title, minV(y.end.slice(11))); d.classList.add('app');
  const ora = q => () => { const s = minV(wa.campo.value); let e = minV(wb.campo.value); if (s == null) { wa.campo.value = y.start.slice(11, 16); wa.dis(); return; } if (q === wa && e != null && e <= s) e = s + minV(y.end.slice(11)) - minV(y.start.slice(11)); Object.assign(y, inizioFine(k, s, Math.min(1439, e))); caricaEventi(); salvaEd(true); setTimeout(() => { if ($('stbv') || pagina || modL) tutto(); }, 260); };
  wa.campo.addEventListener('change', ora(wa)); wb.campo.addEventListener('change', ora(wb));
  d.appendChild(el('span', 'man')); d.appendChild(campoE('en', y.title, 'Nome dell\'appuntamento', v => { y.title = v; caricaEventi(); salvaEd(true); })); d.appendChild(wa); d.appendChild(wb);
  d.appendChild(bt('tk', '×', () => { const f = foto(); PV.eventi = PV.eventi.filter(q => q !== y); caricaEventi(); salvaEd(); annullabile('Appuntamento tolto', f); }, null, 'Togli ' + y.title));
}
/* ---- l'editor sui giorni veri ----
   Si apre toccando l'orario di un punto. E' la stessa pagina dell'editor (routine-week.html), con le date al posto della
   settimana di base: quello che si sposta vale solo per quel giorno, e da li' si allarga ad altri giorni con un tocco.
   La Routine fissa resta l'editor blu, e ora e' una pagina come le altre: il campo in basso si vede e scrive nella base. */
let ED = { lun: lunediDi(oggiK()), k: oggiK(), id: null }, altriG = null;
const SETT_AV = 8, giornoEd = () => ED.k, giorniEd = () => [0, 1, 2, 3, 4, 5, 6].map(n => kPiu(ED.lun, n));
function apriGiorni(k, id) { chiudiSotto(); ED = { lun: lunediDi(k), k: k, id: id || null }; chiudiTutto(); vai('modifica'); }
/* la pagina con la cornice: si crea una volta, poi si ridisegna da sola quando cambia qualcosa */
function cornice(tipo, tit) {
  let p = $('pag'); if (p && p.dataset.ed === tipo) return; if (p) p.remove();
  p = el('section', 'pag edi'); p.id = 'pag'; p.dataset.ed = tipo; p.setAttribute('aria-label', tit); const f = el('iframe', 'rtframe'); f.title = tit;
  if (window.PROVA) f.srcdoc = tipo === 'date' ? PROVA_R.replace('<head>', '<head><script>window.DATE_ED=1<\/script>') : PROVA_R; else f.src = 'routine-week.html' + (tipo === 'date' ? '?date=1' : '');
  p.appendChild(f); document.body.appendChild(p);
}
PAGINE.modifica = () => { cornice('date', 'Modifica i giorni'); for (const fn of dateAscolta) { try { fn(); } catch (e) { dateAscolta.delete(fn); } } };
PAGINE.fissa = () => cornice('fissa', 'Routine fissa');
window.apriRoutine = fuoco => { rtFuoco = fuoco || { day: view.getDay(), sid: null }; const v = vedeDopo; if (pagina) chiudiPagina(); vedeDopo = v; vai('fissa'); };
window.RoutineWeek.chiudi = () => { if (pagina && pagina.n === 'fissa') { chiudiPagina(); rtFuoco = null; render(); } };
const dateAscolta = new Set(), spezzaId = q => { const i = q.indexOf('|'); return [q.slice(0, i), q.slice(i + 1)]; }, oreP = (da, a) => (a > da ? oraB(da) + '–' + oraB(a) : oraB(da));
const puoEd = k => k >= oggiK();
/* un punto passa a un altro giorno, con le sue task se e' una sessione */
function portaPunto(k, id, kk, da, a) {
  const l = routineFor(k), t = l.find(x => x.id === id), d = diData(kk), la = routineFor(kk), nu = la.some(x => x.id === id) ? newId() : id; let g = t.gws; if (g != null && la.some(x => x.gws === g)) { const giu = t.imp; g = giu ? 23 : 0; while (la.some(x => x.gws === g)) g += giu ? -1 : 1; }
  const mie = g == null ? [] : tstore.tasks.filter(x => x.giorno === k && !x.evento && gwsDi(x.gws).includes(t.gws)), base = settimana().sess.concat(PV.gioWC).find(x => idS(x) === id) || (diData(k).agg || []).find(x => x.id === id) || {};
  (d.agg = d.agg || []).push({ id: nu, da: da, a: a, t: nomeTappa(t), g: g, imp: !!t.imp, linea: !!t.linea, nota: righeP(k, id).join('\n'), cat: base.cat || '' }); prCache = {};
  if (t.pasto) d.agg[d.agg.length - 1].pasto = t.pasto; for (const x of mie) { togliSpunte(x); x.giorno = kk; x.gws = [g]; const o = PV.orari[x.id]; if (o) { o.da += da - t.da; if (o.a) o.a += da - t.da; } }
  togliPunto(k, id, 'g'); return nu;
}
/* dopo uno spostamento: dove vale, «Altri giorni» e Annulla */
function dopoEd(t, f, altri) {
  salvaEd(); annullabile(t, f); if (altri) $('undo').querySelector('.undob').before(bt('undob undoa', 'Altri giorni', () => { nascondiUndo(); apriAltri(altri, f); }));
}
{ const _m = mostraUndo; mostraUndo = (t, f) => { const x = document.querySelector('#undo .undoa'); if (x) x.remove(); _m(t, f); }; }
window.RoutineDate = {
  tema: window.RoutineWeek.tema, tinta: () => getComputedStyle(document.documentElement).getPropertyValue('--accent').trim(),
  get: () => ({ cats: settimana().cats, settings: settimana().settings, k: ED.k, id: ED.id, prima: ED.lun > lunediDi(oggiK()), dopo: ED.lun < kPiu(lunediDi(oggiK()), 7 * SETT_AV),
    giorni: giorniEd().map(k => { const l = routineFor(k), ch = childrenOf(k), c = dayChecks(k), v = window.RoutineWeek.versioneDi(k);
      return { k: k, num: +k.slice(8), mese: fGc.format(new Date(k + 'T00:00:00')).split(' ')[2], oggi: k === oggiK(), puo: puoEd(k), ver: v, mano: aMano(k) > 0, sess: l.map((t, i) => ({ id: t.id, da: t.da, a: t.linea ? t.da : fineTappa(l, i), t: visto(k, t), linea: !!t.linea, col: t.col || 0,
        cose: inOrdine(ch[i], l, i).filter(e => !e.mancata).map(e => (e.task ? { t: e.task.nome, fatta: !!c[e.id] } : { t: txtB(e.txt.split('–')[0]) + ' ' + e.title, ev: true })) })) }; }) }),
  giorno: k => { ED.k = k; ED.id = null; disCampo(); }, settimana: n => { ED.lun = kPiu(ED.lun, 7 * n); ED.k = kPiu(ED.k, 7 * n); if (ED.lun <= oggiK() && oggiK() < kPiu(ED.lun, 7) && ED.k < oggiK()) ED.k = oggiK(); disCampo(); },
  versione: (k, si) => { const f = foto(); window.RoutineWeek.scegli(k, si); annullabile(maiu(lungo(k)) + ': ' + (si ? PV.ver[wdDi(k)].nome : 'base'), f); },
  base: k => { const f = foto(); for (const n of ['cam', 'via', 'agg']) delete diData(k)[n]; dopoEd('Tornata alla base', f); },
  sposta: (q, kk, da, a) => { const [k, id] = spezzaId(q), t = puntoDi(k, id); if (!t || !puoEd(k) || !puoEd(kk)) return tutto(); const f = foto(), n = visto(k, t); if (kk === k) cambiaUno(k, id, { da: da, a: a, linea: !!t.linea }); else portaPunto(k, id, kk, da, a);
    ED.k = kk; dopoEd((kk === k ? '' : quandoP(kk) + ' ') + oreP(da, a) + ', ' + n, f, kk === k && { k: k, id: id, da: da, a: a, n: n }); },
  crea: (k, da, a) => { if (!puoEd(k)) return; const f = foto(), id = newId(); ED.k = k; diData(k).agg = (diData(k).agg || []).concat({ id: id, da: da, a: a, t: a > da ? 'Nuovo punto' : 'Nuova linea', g: null, linea: !(a > da), nota: '' }); dopoEd('Aggiunto, ' + oreP(da, a), f); scriviNome(k, id); },
  /* il + in alto: nel primo posto libero di quel giorno, poi si trascina dove serve */
  nuovo: (k, cosa) => { if (!puoEd(k)) k = oggiK(); const ora = new Date(), l = routineFor(k), dal = k === oggiK() ? Math.min(22, ora.getHours() + 1) * 60 : 480, pieno = m => l.some((t, i) => !t.linea && t.da < m + 60 && fineTappa(l, i) > m), liberi = Array.from({ length: 95 }, (_, i) => i * 15).filter(m => m >= dal && m <= 1380 && !pieno(m)), h = liberi.length ? liberi[0] : dal; if (cosa !== 'ev') return window.RoutineDate.crea(k, h, cosa === 'linea' ? h : h + 60);
    const f = foto(), id = newId(); ED.k = k; PV.eventi.push(Object.assign({ k: k, id: id, title: 'Nuovo appuntamento' }, inizioFine(k, h, h + 60))); caricaEventi(); dopoEd('Appuntamento, ' + oreP(h, h + 60), f); const i = childrenOf(k).findIndex(l => l.some(e => e.evId === id)); if (i >= 0) scriviNome(k, routineFor(k)[i].id, 'Nuovo appuntamento'); },
  togli: q => { const [k, id] = spezzaId(q), t = puntoDi(k, id); if (!t || !puoEd(k)) return; const f = foto(); togliPunto(k, id, 'g'); dopoEd(visto(k, t) + ': tolto ' + quandoP(k), f); },
  apri: q => { const [k, id] = spezzaId(q); apriSotto(k, id, puoEd(k)); if (stb) stb.ore = performance.now(); },
  chiudi: () => chiudiPagina(), ascolta: (fn, on) => { if (on === false) dateAscolta.delete(fn); else dateAscolta.add(fn); }
};
/* appena creato si scrive il nome: il testo e' gia' scelto, basta scrivere */
function scriviNome(k, id, nome) { apriSotto(k, id, true); if (stb) stb.ore = performance.now(); const v = [...document.querySelectorAll('#stbv input.en')].find(x => !nome || x.value === nome); if (v) { v.focus(); v.select(); } }
/* lo stesso cambio su altri giorni: si tocca e vale subito, Annulla riporta tutto com'era prima dello spostamento */
function apriAltri(o, f) {
  const lun = lunediDi(o.k), gg = [0, 1, 2, 3, 4, 5, 6].map(n => kPiu(lun, n)).filter(k => puoEd(k) && puntoDi(k, o.id)), su = new Set([o.k]), t0 = puntoDi(o.k, o.id), dopoF = foto(); let volte = 1;
  const applica_ = () => { statoDa(dopoF); const date = [...su].flatMap(k => Array.from({ length: volte }, (_, n) => kPiu(k, 7 * n))).filter(k => k !== o.k);
    for (const k of date) if (puntoDi(k, o.id)) cambiaUno(k, o.id, { da: o.da, a: o.a, linea: !!t0.linea }); salvaEd(); };
  const dis = () => {
    dlgV.textContent = ''; const b = el('div', 'chiusura-box altrig'), h = el('div', 'rie-t'); h.appendChild(el('h2', null, o.n)); h.appendChild(el('span', 'ptime', oreP(o.da, o.a))); b.appendChild(h);
    const z = el('div', 'altg'); for (const k of gg) { const c = bt('chip' + (su.has(k) ? ' on' : ''), corto(k).replace(/ \S+$/, ''), () => { if (k !== o.k) { if (su.has(k)) su.delete(k); else su.add(k); applica_(); dis(); } }); c.setAttribute('aria-pressed', su.has(k)); z.appendChild(c); } b.appendChild(z);
    const tutta = gg.every(k => su.has(k)), y = el('div', 'altg due'); if (gg.length > 1) y.appendChild(bt('chip' + (tutta ? ' on' : ''), 'Tutta la settimana', () => { if (tutta) { su.clear(); su.add(o.k); } else gg.forEach(k => su.add(k)); applica_(); dis(); }));
    const m = bt('chip' + (volte > 1 ? ' on' : ''), su.size > 1 ? 'Più settimane' : 'Più ' + piuGiorni(o.k), () => { volte = volte > 1 ? 1 : 2; applica_(); dis(); }); y.appendChild(m); b.appendChild(y);
    if (volte > 1) { const r = el('div', 'volte'), piu = q => () => { volte = Math.max(2, Math.min(26, volte + q)); applica_(); dis(); }; r.appendChild(bt('tk', '−', piu(-1), null, 'Una settimana in meno')); r.appendChild(el('b', null, volte + ' settimane')); r.appendChild(bt('tk', '+', piu(1), null, 'Una settimana in più')); r.appendChild(el('span', null, 'fino a ' + corto(kPiu([...su].sort().pop(), 7 * (volte - 1))))); b.appendChild(r); }
    const w = el('div', 'chiusura-btn'), chiudi = fn => () => { dlgV.oncancel = null; dlgV.close(); fn(); }, fatto = chiudi(() => annullabile(o.n + ', ' + oreP(o.da, o.a) + (su.size * volte > 1 ? ', ' + su.size * volte + ' giorni' : ''), f)); dlgV.oncancel = fatto;
    w.appendChild(bt('btn', 'Annulla', chiudi(() => rimetti(f)))); w.appendChild(bt('btn btn-ok', 'Fatto', fatto)); b.appendChild(w); dlgV.appendChild(b);
  };
  dis(); dlgV.showModal();
}
for (const n of ['editor', 'pesca']) $(n).addEventListener('close', () => { if (stb || revCli || pagina) tutto(); });
/* tre gruppi: i miei, quelli in stand-by (PV.fermi: vecchi, per ora non pagano) e quelli che segue Gabriele
   (PV.spenti: tolti dalla bolla «Miei»), che nell'app non si vedono. Un cliente nuovo e' mio da solo. Task e dati restano sempre */
const mioCl = x => !x.mia && !PV.spenti[x.id], attivo = x => mioCl(x) && !PV.fermi[x.id];
/* le mie attivita' (HS Agency e le altre di My bus.) che voglio nella Weekly Review come un cliente: PV.mieRev[id] = 1, si accendono in
   «Scegli i clienti» (Simone, 28 dicembre 2026). Il nome del campo e' lo stesso nelle due app: i dati passano dall'una all'altra */
const inRev = x => (x.mia ? !!PV.mieRev[x.id] : attivo(x));
const mettiFermo = (id, via) => { delete PV.spenti[id]; if (via) PV.fermi[id] = 1; else delete PV.fermi[id]; };
/* dove si sceglie un cliente ci sono i miei e le mie attivita'; quello gia' scelto resta scritto */
window.clienteVisto = c => c.mia || attivo(c) || !!(ed && ed.cliente === c.id);
{ const _gc = gruppiCliente; gruppiCliente = (l, mie) => _gc(l, mie).filter(o => mie || o.tasks.length || attivo(CLIENTI.find(x => x.id === o.g.k))); }      /* chi ha ancora task da fare si vede lo stesso, se no si perdono */
function standby(c, scrivi) {
  const v = CLIENTI.filter(mioCl), giu = v.filter(x => PV.fermi[x.id]), su = v.filter(attivo), sposta = (x, via) => { const f = foto(); mettiFermo(x.id, via); salvaPV(); scrivi(); annullabile(x.nome + (via ? ' in stand-by' : ' di nuovo attivo'), f); };
  const h = el('div', 'sbt'); h.appendChild(el('h3', null, 'In stand-by')); if (su.length) h.appendChild(bt('pb', 'Sposta qui un cliente', () => apriFoglio('Sposta in stand-by', su.map(x => ({ k: x.id, lab: x.nome })), id => { const x = CLIENTI.find(y => y.id === id); if (x) sposta(x, true); }))); c.appendChild(h);
  for (const x of giu) { const r = el('div', 'cli fermo'); r.dataset.cl = x.id; r.appendChild(el('span', 'nomes', x.nome)); if (x.tag) r.appendChild(el('span', 'sm', x.tag)); r.appendChild(bt('pb', 'Riattiva', () => sposta(x, false), null, 'Riattiva ' + x.nome)); c.appendChild(r); }
  const r = el('div', 'cli nuovo'), n = el('input'); n.placeholder = 'Nuovo in stand-by'; n.maxLength = 60; n.setAttribute('aria-label', 'Nuovo cliente in stand-by');
  const ag = () => { const t = n.value.trim(); if (!t) return n.focus(); nuovoCliente(t, false); mettiFermo(CLIENTI[CLIENTI.length - 1].id, true); salvaPV(); scrivi(); };
  n.addEventListener('keydown', e => { if (e.key === 'Enter') ag(); }); r.appendChild(n); r.appendChild(bt('tk', '', ag, 'pi', 'Aggiungi in stand-by')); c.appendChild(r);
}
const dlgA = (() => { const d = el('dialog', 'chiusura voce'); d.id = 'attivi'; document.body.appendChild(d); d.addEventListener('close', () => tutto()); return d; })();
function scegliAttivi(mie) {      /* mie === true: dalla Weekly Review, in fondo anche le mie attivita' */
  const box = el('div', 'chiusura-box'), h = el('div', 'rtit'), n = el('b'), ul = el('ul', 'vaz rvoci'), v = CLIENTI.filter(x => !x.mia && (PV.spenti[x.id] || !PV.fermi[x.id])); h.appendChild(el('h2', 'chiusura-tit', 'Clienti gestiti da me')); h.appendChild(n); box.appendChild(h);
  const conta = () => { n.textContent = v.filter(attivo).length + ' su ' + v.length; };
  for (const x of v) {
    const li = el('li'), b = bt('rv', '', () => { if (attivo(x)) PV.spenti[x.id] = 1; else delete PV.spenti[x.id]; salvaPV(); dis(); }); b.setAttribute('role', 'checkbox'); b.appendChild(el('i', null, '✓')); b.appendChild(el('span', null, x.nome));
    const dis = () => { li.className = attivo(x) ? 'si' : ''; b.setAttribute('aria-checked', attivo(x)); conta(); }; dis(); li.appendChild(b); ul.appendChild(li);
  }
  const m = mie === true ? CLIENTI.filter(x => x.mia) : []; if (m.length) ul.appendChild(el('li', 'clin')).appendChild(el('b', null, 'Le mie attività'));
  for (const x of m) {
    const li = el('li'), b = bt('rv', '', () => { if (inRev(x)) delete PV.mieRev[x.id]; else PV.mieRev[x.id] = 1; salvaPV(); dis(); }); b.setAttribute('role', 'checkbox'); b.appendChild(el('i', null, '✓')); b.appendChild(el('span', null, x.nome));
    const dis = () => { li.className = inRev(x) ? 'si' : ''; b.setAttribute('aria-checked', inRev(x)); }; dis(); li.appendChild(b); ul.appendChild(li);
  }
  box.appendChild(ul); const z = el('div', 'chiusura-btn'); z.appendChild(bt('btn btn-ok', 'Fine', () => dlgA.close())); box.appendChild(z); dlgA.textContent = ''; dlgA.appendChild(box); dlgA.showModal();
}
/* ---- il piano di due settimane di ogni cliente ----
   PV.piani[cliente] = [{ id, dal, ob, cose: [{ id, t, ok, task }], vis, visT, visQ, prob, probT }]. Un piano va fino al prossimo
   venerdi' del report ai clienti: da li' diventa «le scorse due settimane» e se ne apre uno nuovo. `vis` e `visT` sono il Check
   visibilita' e la situazione che ci ho scritto, `visQ` quando. L'obiettivo non si chiede piu': quelli gia' scritti restano. */
const giorniTra = (a, b) => Math.round((new Date(b + 'T12:00:00') - new Date(a + 'T12:00:00')) / 86400000);
const finePiano = dal => kPiu('2026-12-25', 14 * Math.max(1, Math.floor(giorniTra('2026-12-25', dal) / 14) + 1));
const pianiDi = id => PV.piani[id] || [];
const pianoOra = id => pianiDi(id).find(p => finePiano(p.dal) > oggiK()) || null;
const pianoPrima = id => pianiDi(id).filter(p => finePiano(p.dal) <= oggiK()).pop() || null;
function apriPiano(id) { let p = pianoOra(id); if (!p) { p = { id: 'p' + finePiano(oggiK()), dal: oggiK(), ob: '', cose: [] }; (PV.piani[id] = pianiDi(id)).push(p); } return p; }
/* il giorno in cui la task di una cosa e' andata in archivio: per id, o per nome in quelle archiviate prima della r127 */
const archiviata = x => Object.keys(archivio).find(k => archivio[k].some(y => (y.id ? y.id === x.task : y.nome === x.t)));
/* fatta: lo dico io; se non l'ho detto, vale la spunta della task che ne ho tirato fuori */
function cosaFatta(x) {
  if (x.ok != null) return x.ok; if (!x.task) return false; const t = findTask(x.task);
  return t ? fattaMenu(t) || !!(t.giorno && taskFatta(t, dayChecks(t.giorno))) : !!archiviata(x);
}
/* una cosa del piano la cui task e' stata cancellata non c'e' piu' */
const viva = x => !x.task || !!taskDi(x) || cosaFatta(x);
/* il nome e il giorno di adesso: la task si cambia anche dalla pagina Task */
const nomeCosa = x => { const t = taskDi(x); if (t) return t.nome; const k = x.task && archiviata(x), y = k && archivio[k].find(z => z.id === x.task); return (y && y.nome) || x.t; };
const quandoCosa = x => { const t = taskDi(x); return t ? (fattaMenu(t) ? dayKey(new Date(t.fatta)) : t.giorno || null) : (cosaFatta(x) && (archiviata(x) || x.f)) || null; };
/* passata a un altro cliente, o cancellata: non e' piu' fra le sue */
const coseVive = (p, cid) => (p ? p.cose : []).filter(x => viva(x) && (!taskDi(x) || taskDi(x).cliente === cid));
/* un problema e' anche una task del cliente, «Risolvere: …», importanza A. Spuntata la task, il problema e'
   risolto. probK = la task, probQ = quando l'ho scritto, probS = i problemi chiusi: [{ id, t, q, f }]. Si leggono in Storico › Clienti */
const RISOLVI = 'Risolvere: ', probTask = p => (p && p.probK ? { task: p.probK, t: RISOLVI + (p.probT || '') } : null);
const probOn = p => !!(p && p.prob) && !(p.probK && cosaFatta(probTask(p)));
function taskProb(cid) {
  const p = apriPiano(cid), t = (p.probT || '').trim(); if (!p.prob || !t) return false; if (!p.probQ) p.probQ = oggiK();
  const k = p.probK && taskDi(probTask(p)); if (k) { if (k.nome === RISOLVI + t) return false; k.nome = RISOLVI + t; } else { if (p.probK && cosaFatta(probTask(p))) return false; cosaCl(cid, RISOLVI + t, { rank: 'A' }); p.probK = p.cose[p.cose.length - 1].task; for (const x of p.cose) { const y = taskDi(x); if (y && y.nome === RISOLVI + t) p.probK = y.id; } }
  const x = p.cose.find(y => y.task === p.probK); if (x) x.t = RISOLVI + t; touch(); saveLocal(); return true;
}
/* il problema non c'e' piu': resta nello storico, e la sua task ancora da fare se ne va */
function chiudiProb(p) {
  const x = probTask(p), fatta = x && cosaFatta(x);
  if ((p.probT || '').trim()) (p.probS = p.probS || []).push({ id: newId(), t: p.probT.trim(), q: p.probQ || '', f: (fatta && quandoCosa(x)) || oggiK() });
  if (x && !fatta) { const y = findTask(p.probK); if (y) togliSpunte(y); tstore.tasks = tstore.tasks.filter(z => z.id !== p.probK); p.cose = p.cose.filter(z => z.task !== p.probK); touch(); saveLocal(); }
  p.prob = false; delete p.probT; delete p.probK; delete p.probQ;
}
function mettiProb(cid, t) { const p = apriPiano(cid); if (p.prob && !probOn(p)) chiudiProb(p); p.prob = true; if (t) p.probT = t; taskProb(cid); }
/* il giorno in cui una cosa e' stata scritta: sta nel suo id */
const natoIl = id => { const n = parseInt(String(id).slice(1, 9), 36); return n > 1.6e12 && n < 4e12 ? dayKey(new Date(n)) : ''; };
/* la scheda di un cliente nella Weekly Review (Simone, 27 dicembre 2026). Ci sono tutte le sue task, anche quelle nate altrove:
   fatte = dalla review di sette giorni prima a oggi, con piu = in piu', non scritte qui; canc = cancellate negli stessi giorni; fare = quelle con un giorno;
   prog = non ancora messe in un giorno, sotto il campo; prima = fatte prima, nello stesso periodo del report. Ogni task sta in un posto solo */
function schedaCl(cid) {
  const da = revPrima(), gr = id => PV.serie[id] || id, inP = new Map(), S = { fatte: [], canc: [], fare: [], prog: [], prima: [] }, ora = new Set((pianoOra(cid) || { cose: [] }).cose), dato = new Set(), metti = (n, x) => S[n].push(x);
  for (const p of pianiDi(cid)) for (const x of p.cose) if (x.task) inP.set(gr(x.task), x);
  for (const t of tstore.tasks) if (!t.evento && t.cliente === cid) {
    const x = inP.get(gr(t.id)), on = x && x.task === t.id && x.ok != null ? x.ok : fattaT(t), k = fattaMenu(t) ? dayKey(new Date(t.fatta)) : t.giorno || null, r = { id: t.id, nome: t.nome, k: k, on: on, cosa: x, piu: !x }; dato.add(t.id);
    if (on) { if (k >= da) metti('fatte', r); else if (ora.has(x)) metti('prima', r); } else metti(t.giorno ? 'fare' : 'prog', r);
  }
  /* quelle gia' in archivio. Prima della r127 l'archivio non diceva di chi erano: ci pensano le cose del programma, qui sotto */
  for (const k in archivio) if (k >= da) for (const y of archivio[k]) if (y.cliente === cid && y.id && !dato.has(y.id)) { const x = inP.get(gr(y.id)); dato.add(y.id); metti('fatte', { id: y.id, nome: y.nome, k: k, on: true, cosa: x, piu: !x }); }
  for (const p of [pianoPrima(cid), pianoOra(cid)]) for (const x of coseVive(p, cid)) if (!x.task || !dato.has(x.task)) {
    const on = cosaFatta(x), k = quandoCosa(x), r = { id: x.task || x.id, nome: nomeCosa(x), k: k, on: on, cosa: x }; if (on && k >= da) metti('fatte', r); else if (ora.has(x)) metti(on ? 'prima' : 'prog', r);
  }
  for (const id in PV.cancl) { const x = PV.cancl[id]; if (x.c === cid && x.q >= da && !dato.has(id) && !findTask(id)) metti('canc', { id: id, nome: x.n, k: x.q, canc: true }); }
  /* una riga sola per una task messa in piu' sessioni, e per quella rifatta con lo stesso nome */
  const una = (l, nomi, ultimo) => { const v = []; for (const x of l) { const y = v.find(z => gr(z.id) === gr(x.id) || (nomi && norma(z.nome) === norma(x.nome))); if (!y) { v.push(x); continue; } y.on = y.on && x.on; y.piu = y.piu && x.piu; if (x.k && (!y.k || (ultimo ? x.k > y.k : x.k < y.k))) { y.k = x.k; y.id = x.id; } } return v; };
  const perK = (a, b) => ((a.k || '9') < (b.k || '9') ? -1 : (a.k || '9') > (b.k || '9') ? 1 : 0);
  for (const n in S) S[n] = una(S[n], ['fatte', 'canc', 'prima'].includes(n), n === 'fatte').sort(n === 'fatte' ? (a, b) => !!a.piu - !!b.piu || perK(a, b) : perK);
  const resta = S.fatte.concat(S.fare, S.prog); S.canc = S.canc.filter(x => !resta.some(y => norma(y.nome) === norma(x.nome)));
  S.tot = S.fatte.length + S.fare.length + S.prog.length; return S;
}
/* il cliente nominato in una cosa nata dal rapporto di una sessione: nel nome, o nel pezzo di frase che ne parla */
function clNel(nome, testo) {
  const cerca = q => CLIENTI.filter(c => clienteVisto(c) && (' ' + norma(q) + ' ').includes(' ' + norma(c.nome) + ' ')), a = cerca(nome); if (a.length === 1) return a[0].id; if (a.length || !testo) return null;
  const v = new Set(testo.split(/[.;\n]+/).filter(x => norma(x).includes(norma(nome))).flatMap(cerca).map(c => c.id)); return v.size === 1 ? [...v][0] : null;
}
function testoReport(cl) {
  const p = pianoPrima(cl.id), o = pianoOra(cl.id) || { cose: [] }, r = [cl.nome], punti = l => l.map(x => '- ' + nomeCosa(x)), aPar = q => x => !q.probK || x.task !== q.probK;      /* il problema aperto si dice in fondo, non due volte */
  if (p) { const si = p.cose.filter(cosaFatta), no = p.cose.filter(x => !cosaFatta(x)).filter(aPar(p)); r.push('', 'Ultime due settimane' + (p.ob ? ': ' + p.ob : '')); if (si.length) r.push('Fatto:', ...punti(si)); if (no.length) r.push('Non fatto:', ...punti(no)); }
  const v = coseVive(o, cl.id).filter(x => !probOn(o) || aPar(o)(x)); if (o.ob || v.length) r.push('', 'Prossime due settimane' + (o.ob ? ': ' + o.ob : ''), ...punti(v));
  /* il giorno del report si apre un periodo nuovo: finche' non riscrivo visibilita' o problema valgono quelli del periodo appena chiuso */
  const V = o.vis || o.visT || !p ? o : p, B = probOn(o) ? o : probOn(p) ? p : null;
  if (CHECK_VIS) { r.push('', 'Check visibilità: ' + (V.vis || V.visT ? 'fatto' : 'da fare')); if (V.visT) r.push(V.visT.trim()); } else if (B) r.push(''); if (B) r.push('Problema' + (B.probT ? ': ' + B.probT : ''));
  return r.join('\n');
}
function copia(t) {
  const vecchio = () => { const a = el('textarea'); a.value = t; a.style.cssText = 'position:fixed;opacity:0'; document.body.appendChild(a); a.select(); try { document.execCommand('copy'); } finally { a.remove(); } };
  if (navigator.clipboard) navigator.clipboard.writeText(t).catch(vecchio); else vecchio();
}
/* le task di un cliente che sto scrivendo e non ho ancora mandato: restano su questo apparecchio */
const BOZZEK = window.PROVA ? 'prova-bozze-cl' : 'gwgab-bozze-cl-v1', bozzeCl = readStore(BOZZEK);
const mettiBz = (id, t) => { if (t.trim()) bozzeCl[id] = t; else delete bozzeCl[id]; writeStore(BOZZEK, bozzeCl); };
let revCli = null, visAp = null; const tclAp = {}, scAp = {};
const campoTask = () => document.querySelector('.rc.ap .cmr textarea');
/* una riga, una task: passa dal campo in basso, cosi' il giorno e la sessione si capiscono come nel resto dell'app */
function mandaCl(cl, q) {
  const t = q.q.value.trim(); if (!t) return q.q.focus(); q.q.blur(); q.metti(''); mettiBz(cl.id, '');
  cm.coda.push({ t: t, c: { tipo: 'piano', id: cl.id, nome: cl.nome, solo: true } }); salvaB(); gira();
  if (topo.matches && !dlgV.open && campoTask()) campoTask().focus();
}
/* un gruppo della scheda: titolo piccolo e una riga bassa a testa. Il nome apre la finestra della task; quelle da fare non hanno
   casella, si spuntano nella loro sessione (28 dicembre 2026) */
function elencoCl(d, cl, t, l) {
  if (!l.length) return; const u = el('ul', 'tcl'), id = cl.id + t, quante = l.length > 10 && !tclAp[id] ? 8 : l.length; if (t) d.appendChild(el('p', 'tclh', t));
  for (const x of l.slice(0, quante)) {
    const li = el('li', x.canc ? 'canc' : x.on ? 'si' : ''), tk = !x.canc && findTask(x.id), r = tk ? bt('tclr', '', () => openEditor(tk.id), null, 'Cambia: ' + x.nome) : el('div', 'tclr'), i = el('i', null, x.canc ? '×' : '✓'), n = el('span', null, x.nome); n.title = x.nome;
    if (x.canc) { i.setAttribute('role', 'img'); i.setAttribute('aria-label', 'Cancellata'); } if (x.on || x.canc) li.appendChild(i);
    if (x.piu && x.on) { const p = el('b', 'piu', '+ '); p.title = 'In più'; n.prepend(p); }
    r.appendChild(n); li.appendChild(r);
    /* scritta prima che ogni cosa da fare diventasse una task: si mette nella pool con un tocco */
    if (!x.canc && !x.on && !tk) li.appendChild(bt('pb', '+ task', () => { const f = foto(); x.cosa.task = newId(); tstore.tasks.push({ id: x.cosa.task, nome: x.nome, desc: '', rank: 'A', cliente: cl.id, giorno: null, gws: null, creata: new Date().toISOString() }); touch(); saveLocal(); salvaPV(); tutto(); annullabile('Task nella pool', f); }, null, 'Metti nella pool: ' + x.nome));
    else if (x.k || !x.on) r.appendChild(el('b', null, x.k ? corto(x.k).split(' ').slice(0, 2).join(' ') : 'pool'));
    /* A, B e C sempre li' accanto: si tocca quella giusta (Simone, 27 dicembre 2026) */
    if (tk && !x.on) { const g = el('span', 'abc'); g.setAttribute('role', 'group'); g.setAttribute('aria-label', 'Importanza di ' + x.nome); for (const q of RANKS) { const su = tk.rank === q, b = bt(su ? 'on' : '', '', () => { if (tk.rank === q) return; tk.rank = q; touch(); saveLocal(); tutto(); }, null, 'Importanza ' + q); b.setAttribute('aria-pressed', su); b.appendChild(su ? rango(q) : el('i', null, q)); g.appendChild(b); } li.appendChild(g); }
    u.appendChild(li);
  }
  d.appendChild(u); if (quante < l.length) d.appendChild(bt('pb tclp', 'Altre ' + (l.length - quante), () => { tclAp[id] = true; tutto(); }));
}
function revClienti(c) {
  const tc = CLIENTI.filter(x => (x.mia ? inRev(x) : PV.spenti[x.id] || !PV.fermi[x.id])), sc = bt('pb scegli', 'Scegli i clienti', () => scegliAttivi(true)); sc.appendChild(el('b', null, tc.filter(inRev).length + '/' + tc.length));
  const v = CLIENTI.filter(attivo).concat(CLIENTI.filter(x => x.mia && inRev(x))); if (!v.length) c.appendChild(el('p', 'nt', 'Nessun cliente attivo'));
  for (const cl of v) {
    const ap = revCli === cl.id, p = pianoPrima(cl.id), o = pianoOra(cl.id), T = schedaCl(cl.id), su = T.tot ? T.fatte.length + ' su ' + T.tot : '', box = el('div', 'rc' + (ap ? ' ap' : '')), h = bt('rcl', '', () => { revCli = ap ? null : cl.id; visAp = null; tutto(); }); box.dataset.cl = cl.id;
    h.setAttribute('aria-expanded', ap); h.appendChild(el('span', 'pnome', cl.nome));
    if (probOn(o) || probOn(p)) h.appendChild(el('span', 'rcp', 'problema'));
    if (CHECK_VIS && o && o.vis) h.appendChild(el('span', 'rcv', 'visibilità ✓'));
    if (su) h.appendChild(el('span', 'rcn', su)); h.appendChild(el('em', null, ap ? '▴' : '▾')); box.appendChild(h); c.appendChild(box);
    if (!ap) continue;
    const d = el('div', 'rcd'), salva = () => salvaPV(), q = o || { ob: '', cose: [], dal: oggiK() };
    /* prima guardo, poi programmo: un campo solo, le task fino al prossimo report */
    elencoCl(d, cl, 'Fatte', T.fatte.concat(T.canc)); elencoCl(d, cl, 'Da fare', T.fare);
    d.appendChild(el('p', 'tclh', 'Prossime due settimane, fino a ' + lungo(finePiano(q.dal)))); const z = quadro('Scrivi le task', 'Le task di ' + cl.nome, () => mandaCl(cl, z)); z.metti(bozzeCl[cl.id] || ''); z.q.dataset.scrive = 'bozza' + cl.id; z.q.leggi = () => bozzeCl[cl.id] || ''; z.q.addEventListener('input', () => mettiBz(cl.id, z.q.value)); d.appendChild(z.z);
    elencoCl(d, cl, '', T.prog);
    let due = el('div', 'rcs'); const sp = (t, k, cls, dopo) => { const su = k === 'prob' ? probOn(q) : !!q[k], b = bt('chk ' + cls + (su ? ' si' : ''), '', () => { const f = foto(), y = apriPiano(cl.id); if (k === 'prob') { const c = (y.probT || '').trim(); if (su) { chiudiProb(y); if (c) { salva(); tutto(); return annullabile('Problema risolto', f); } } else mettiProb(cl.id); salva(); tutto(); const n = document.querySelector('.rc.ap input.rcob'); if (n) n.focus(); return; } y[k] = !y[k]; if (dopo) dopo(y); salva(); tutto(); if (dopo && y[k]) fuocoVis(); }); b.setAttribute('role', 'checkbox'); b.setAttribute('aria-checked', su); b.appendChild(el('i', null, k === 'prob' ? '!' : '✓')); b.appendChild(el('span', null, t)); due.appendChild(b); };
    /* Check visibilita': si tocca e si scrive la situazione. Finito di scrivere e' testo della pagina, cosi' Claude lo legge aprendo l'app */
    const fuocoVis = () => { const x = document.querySelector('.rc.ap .visx'); if (x) { x.focus(); x.setSelectionRange(x.value.length, x.value.length); } };
    if (CHECK_VIS) sp('Check visibilità', 'vis', '', y => { visAp = y.vis ? cl.id : null; }); d.appendChild(due); due = el('div', 'rcs'); sp('C\'è un problema', 'prob', 'ros');
    if (!CHECK_VIS) { /* spento: niente campo e niente testo */ } else if (visAp === cl.id || (q.vis && !q.visT)) {
      const x = campoLibero('parx visx', 'La situazione della visibilità di ' + cl.nome, 'Com\'è la visibilità', 'visT' + cl.id, () => (pianoOra(cl.id) || {}).visT || '', v => { const y = apriPiano(cl.id); tieniVis(y); if (v) { y.visT = v; y.visQ = oggiK(); } else { delete y.visT; delete y.visQ; } }), s = el('p', 'solol', q.visT || '');
      x.addEventListener('input', () => { s.textContent = x.value; }); x.addEventListener('blur', () => { if (document.hasFocus()) { visAp = null; fermo = true; } }); d.appendChild(x); d.appendChild(s);
    } else if (q.visT) { const w = bt('vist', '', () => { visAp = cl.id; tutto(); fuocoVis(); }); w.appendChild(el('small', null, 'Visibilità' + (q.visQ ? ' · ' + lungo(q.visQ) : ''))); w.appendChild(el('p', null, q.visT)); d.appendChild(w); }
    d.appendChild(due);      /* il problema sta in fondo, da solo */
    if (probOn(q)) { const i = el('input', 'rcob'); i.value = q.probT || ''; i.placeholder = 'Quale problema'; i.maxLength = 160; i.setAttribute('aria-label', 'Quale problema'); i.dataset.scrive = 'probT' + cl.id; i.leggi = () => (pianoOra(cl.id) || {}).probT || ''; i.addEventListener('input', () => { const v = i.value; apriPiano(cl.id).probT = v; mano.set('probT' + cl.id, { n: ++manoN, fai: () => { apriPiano(cl.id).probT = v; } }); salva(); }); i.addEventListener('keydown', e => { if (e.key === 'Enter') i.blur(); });
      /* finito di scrivere entra fra le task; si ridisegna un attimo dopo, per non spostare quello che si sta toccando */
      i.addEventListener('change', () => { if (taskProb(cl.id)) { salva(); setTimeout(tutto, 260); } }); const w = el('div', 'rcpr'); w.appendChild(i); d.appendChild(w);
      if (!(q.probK && taskDi(probTask(q)))) w.appendChild(bt('pb rcpt', 'Metti fra le task', () => { if (!i.value.trim()) return i.focus(); taskProb(cl.id); salva(); tutto(); })); }
    if (probOn(p)) { const r = el('div', 'rcob'); r.appendChild(el('span', null, 'Problema' + (p.probT ? ': ' + p.probT : ''))); r.appendChild(bt('tk', '×', () => { const f = foto(); chiudiProb(p); salva(); tutto(); annullabile('Problema risolto', f); }, null, 'Togli il problema')); d.appendChild(r); }      /* scritto nel periodo gia' chiuso e ancora aperto. Risolto: non va piu' nel report */
    /* in fondo: il report da copiare, e chiuso il periodo di prima */
    if (p || q.ob || q.cose.length || q.prob || (CHECK_VIS && q.vis)) {
      const z = el('div', 'rcfo'), su = !!scAp[cl.id]; z.appendChild(bt('pb rcc', 'Copia il report', e => { copia(testoReport(cl)); e.currentTarget.textContent = 'Copiato ✓'; })); d.appendChild(z);
      if (p || q.ob || T.prima.length) { const x = bt('rcf', (p ? 'Scorse due settimane ' : T.prima.length ? 'Fatte prima ' : 'Obiettivo ') + (su ? '▴' : '▾'), () => { scAp[cl.id] = !su; tutto(); }); x.setAttribute('aria-expanded', su); z.appendChild(x);
      if (su) {
        const usati = new Set(T.fatte.concat(T.fare, T.prog).map(y => y.id)), l = coseVive(p, cl.id).filter(y => !usati.has(y.task || y.id)).concat(T.prima.map(y => y.cosa).filter(Boolean)), u = el('ul', 'rvoci piani');
        if (q.ob) { const r = el('div', 'rcob'); r.appendChild(el('span', null, 'Obiettivo: ' + q.ob)); r.appendChild(bt('tk', '×', () => { const f = foto(); q.ob = ''; salva(); tutto(); annullabile('Obiettivo tolto', f); }, null, 'Togli l\'obiettivo')); d.appendChild(r); }
        if (p) d.appendChild(el('p', 'tclh', dCorta(p.dal) + ' – ' + dCorta(finePiano(p.dal)))); if (p && p.ob) d.appendChild(el('p', 'rco', p.ob));
        for (const x of l) { const li = el('li', cosaFatta(x) ? 'si' : ''), b = bt('rv', '', () => { x.ok = !cosaFatta(x); salva(); tutto(); }); b.setAttribute('role', 'checkbox'); b.setAttribute('aria-checked', cosaFatta(x)); b.appendChild(el('i', null, '✓')); b.appendChild(el('span', null, nomeCosa(x))); if (cosaFatta(x) && quandoCosa(x)) b.appendChild(el('em', null, corto(quandoCosa(x)))); li.appendChild(b); u.appendChild(li); } if (l.length) d.appendChild(u);
        if (CHECK_VIS && p && p.visT) d.appendChild(el('p', 'rco', 'Visibilità: ' + p.visT));
      } }
    }
    box.appendChild(d);
  }
  c.appendChild(sc);   /* in basso a destra, sotto l'ultimo cliente */
}
/* il foglio dopo un appuntamento: fatto o saltato, quanto e' durato e com'e' andato */
function foglioEsito(ctx) {
  const e = childrenOf(ctx.k).flat().find(x => x.evId === ctx.ev), se = statoEv(ctx.ev), a = { s: se ? se.s : null, min: (se && se.min) || (e ? durataEv(e) : 0) || 30 };
  const box = el('div', 'chiusura-box'), h = el('div', 'rtit'), due = el('div', 'esdue'), du = el('div', 'esdur'), ok = bt('btn btn-ok', 'Conferma', () => {
    const f = foto(); ricontaEv(ctx.k, ctx.ev, () => { PV.evst[ctx.ev] = a.s === 'ok' ? { s: 'ok', min: a.min } : { s: 'no' }; }); const w = q.value.trim(); if (w) PV.esiti[ctx.ev] = w; else delete PV.esiti[ctx.ev]; salvaTutto(); dlgV.close(); annullabile(a.s === 'ok' ? 'Esito salvato' : 'Segnato saltato', f);
  });
  box.tabIndex = -1; box.autofocus = true; box.style.outline = 'none';
  h.appendChild(el('h2', 'chiusura-tit', e ? e.title : ctx.nome)); if (e) h.appendChild(el('b', null, txtB(e.txt))); box.appendChild(h);
  const q = el('textarea', 'estx'); q.rows = 1; q.placeholder = 'Com\'è andato'; q.setAttribute('aria-label', 'Com\'è andato'); q.value = PV.esiti[ctx.ev] || '';
  const n = el('b'), passo = q => () => { a.min = Math.max(5, Math.min(600, (Math.round(a.min / 5) + q) * 5)); dis(); };
  const f = bt('esb', 'Fatto', () => { a.s = 'ok'; dis(); }), s = bt('esb no', 'Saltato', () => { a.s = 'no'; dis(); }); due.appendChild(f); due.appendChild(s); due.appendChild(du); box.appendChild(due);
  du.appendChild(bt('tk', '−', passo(-1), null, 'Meno')); du.appendChild(n); du.appendChild(bt('tk', '+', passo(1), null, 'Più'));
  const dis = () => { f.classList.toggle('on', a.s === 'ok'); s.classList.toggle('on', a.s === 'no'); f.setAttribute('aria-pressed', a.s === 'ok'); s.setAttribute('aria-pressed', a.s === 'no'); du.style.visibility = a.s === 'ok' ? '' : 'hidden'; n.textContent = durataP(a.min); ok.disabled = !a.s; }; dis();
  box.appendChild(q); const z = el('div', 'chiusura-btn'); z.appendChild(bt('btn', 'Annulla', () => dlgV.close())); z.appendChild(ok); box.appendChild(z); dlgV.textContent = ''; dlgV.appendChild(box); if (!dlgV.open) dlgV.showModal();
}
/* Una cosa da fare di un cliente e' subito una task, col cliente gia' messo: con giorno e sessione se ci sono, se no nella pool.
   Se quella task c'e' gia', si collega a quella */
function cosaCl(cid, nome, o) {
  o = o || {}; const gia = tstore.tasks.find(y => !y.evento && y.cliente === cid && !fattaMenu(y) && norma(y.nome) === norma(nome)), id = gia ? gia.id : newId();
  if (gia && o.k && gia.giorno === o.k && gwsDi(gia.gws).includes(o.gws)) giaC(gia.nome, o.k, routineFor(o.k).find(t => t.gws === o.gws), cid);
  if (gia) { if (o.rank) gia.rank = o.rank; if (o.k) { togliSpunte(gia); gia.giorno = o.k; gia.gws = [o.gws]; } }
  else tstore.tasks.push({ id: id, nome: nome, desc: o.desc || '', rank: o.rank || 'A', cliente: cid, giorno: o.k || null, gws: o.k ? [o.gws] : null, creata: new Date().toISOString() });
  if (o.k && o.ore) PV.orari[id] = o.ore; const p = apriPiano(cid); if (!p.cose.some(x => x.task === id)) p.cose.push({ id: newId(), t: nome, task: id });
}
/* la situazione della visibilita', in fondo a quella che c'e' gia' */
/* riscritta un'altra settimana, quella di prima resta nello storico: visS = [{ id, t, q }] */
function tieniVis(p) { if (p.visT && p.visQ && lunediDi(p.visQ) !== lunediDi(oggiK())) { (p.visS = p.visS || []).push({ id: newId(), t: p.visT, q: p.visQ }); p.visQ = oggiK(); } }
function mettiVis(cid, t) { const p = apriPiano(cid); p.vis = true; if (!t) return; tieniVis(p); p.visT = [(p.visT || '').trim(), t].filter(Boolean).join('\n'); p.visQ = oggiK(); }
const taskDi = x => (x.task && findTask(x.task)) || null;
function togliCosa(q, x) { q.cose = q.cose.filter(y => y !== x); const t = taskDi(x); if (t && !cosaFatta(x)) { togliSpunte(t); tstore.tasks = tstore.tasks.filter(y => y !== t); delete PV.orari[t.id]; } }
/* «scrivere tre post, lunedì nella Golden Hour, importanza A» */
function azCosa(v, cid) {
  const c = CLIENTI.find(x => x.id === cid), a = { sel: null }; let k = null, id = null, ore = null, rank = null, desc = '', m;
  if ((m = /[,\s]*(?:con )?(?:importanza|priorit[aà]|rank)\s+([abc])\b/i.exec(v))) { rank = m[1].toUpperCase(); v = v.replace(m[0], ' '); }
  const g = giornoIn(v); if (g) { k = g.k; v = v.replace(g.m, ' '); } const P = puntiIn(v, k || oggiK()).filter(p => { const t = puntoDi(k || oggiK(), p.id); return t && lavoro(t); })[0]; if (P) { id = P.id; v = v.replace(P.m, ' '); k = k || oggiK(); }
  if (k && !canSchedule(k)) { desc = 'Per ' + lungo(k); k = id = null; } if (k && id && (ore = oreIn(v))) { v = v.replace(ore.m, ' '); ore = ore.a > ore.da ? { da: ore.da, a: ore.a } : { da: ore.da }; }
  const nome = pul(v.replace(/\s+/g, ' ').replace(/\s+(?:di|per|entro|il|la)\s*$/i, '')); if (!nome) return null;
  a.txt = c.nome + ': ' + nome + (rank ? ' · importanza ' + rank : '') + (k ? ' → ' + (id ? nomeP(k, id) + ', ' : '') + quandoP(k) + (id ? '' : ', in quale punto?') : ' → nella pool');
  if (k && !id) a.scelte = routineFor(k).filter(lavoro).map(t => [nomeTappa(t), t.id]);
  a.fai = () => { const t = k && puntoDi(k, a.scelte ? a.sel : id); cosaCl(cid, nome, { rank: rank, desc: desc, ore: ore, k: t ? k : null, gws: t ? t.gws : null }); }; return a;
}
/* «l'obiettivo e' X. Devo fare A, B e C» */
function azPianoCl(t, ctx) {
  /* dal campo delle task: se va a capo, ogni riga e' una task com'e' scritta. Una riga col solo giorno vale per quelle sotto */
  if (ctx.solo && /\n/.test(t)) {
    const out = []; let testa = ''; for (const r of t.split('\n')) {
      const x = r.replace(/^\s*(?:[-–•*]|\d+[.)])\s+/, '').trim(), g = giornoIn(x); if (!x) continue;
      if (g && soloQuando(x.replace(g.m, ' '))) { testa = ' ' + x.replace(/[\s:,.]+$/, ''); continue; }
      const a = azCosa(maiu(x) + (g ? '' : testa), ctx.id); if (a) out.push(a);
    }
    return out;
  }
  /* dentro un cliente, «programma per …» puo' nominarne un altro */
  const alt = /^(?:(?:ecco|fai|crea|segna|scrivi|nuovo)\s+)?(?:il\s+|un\s+)?(?:programma|piano)\s+(?:per|di|del|della|dello)\s+(?:il\s+)?(?:cliente\s+)?([^:,.;\n]{2,60})\s*:\s*/i.exec(t);
  if (alt && !giornoIn(alt[1])) { const c = trovaCl(alt[1]), r = t.slice(alt[0].length); if (c) return azPianoCl(r, { id: c.id, nome: c.nome }); const a = { txt: 'Non trovo il cliente «' + alt[1].trim() + '». Il programma di chi?', sel: null, frase: t, scelte: CLIENTI.filter(inRev).map(x => [x.nome, x.id]), fai: () => { for (const y of azPianoCl(r, { id: a.sel })) if (pronta(y)) y.fai(); } }; return [a]; }
  const m = /\b(?:l'|il\s+)?obiettivo(?:\s+(?:è|e'|sarà)(?:\s+(?:di|che))?)?[\s,:]+(.+?)(?=[.;\n]|,?\s+(?:e\s+)?(?:poi\s+)?(?:devo|dobbiamo|da fare|faccio|farò)\b|,\s*(?:e\s+)?(?:poi\s+)?(?:(?:entro|per)\s+)?(?:oggi|domani|dopodomani|luned[iì]|marted[iì]|mercoled[iì]|gioved[iì]|venerd[iì]|sabato|domenica|[a-zà-ú]{2,}(?:are|ere|ire|urre|orre|arre))(?![a-zà-ú])|$)/i.exec(t), out = [];
  if (m) { const o = maiu(m[1].trim()); out.push({ txt: 'Obiettivo: ' + o, fai: () => { apriPiano(ctx.id).ob = o; } }); t = t.slice(0, m.index) + ' ' + t.slice(m.index + m[0].length); }
  t = t.replace(/\b(?:devo|dobbiamo|bisogna)\s+(?:fare\s+)?|\bda fare\b[\s:]*|\bcose\s*:|\b(?:faccio|farò)\b/gi, ' ');
  /* il giorno, la sessione e l'importanza dopo una virgola restano con la loro cosa */
  const D = '(?:(?:per|di|entro)\\s+)?(?:oggi|domani|dopodomani|' + GG.join('|') + ')§?', S = '(?:(?:nell[ao]|nel|in)\\s+)?(?:' + ALIAS.slice(0, 4).map(a => a[1]).join('|') + ')', I = '(?:con\\s+)?(?:importanza|priorit[aà])\\s+[abc]';
  const cod = new RegExp('\\s*,\\s*(?=(?:' + D + '|' + S + '|' + I + ')(?:\\s*,?\\s*(?:' + D + '|' + S + '|' + I + '|all[ea]\\s+\\d[\\d:.]*))*\\s*(?:[,.;\\n]|\\s+e\\s|$))', 'gi');
  /* le parole di chi pensa ad alta voce non sono task */
  const VUOTA = /^\W*(?:e|ma|poi|allora|dunque|ok|ecco|e+h+m*|a+h+|o+h+|m+h*|be+h|s[iì]|no|anzi|niente|vediamo|cos'altro|(?:che\s+)?cosa\s+c'era|dicevo|basta)(?:[\s,]+(?:s[iì]|no|ecco|poi|allora))*\W*$/i;
  for (const x of voci(t.replace(cod, ' '))) { if (VUOTA.test(x)) continue; const a = azCosa(maiu(x.replace(/^(?:i|il|lo|gli|un|uno)\s+|^l'/i, '')), ctx.id); if (a) out.push(a); }
  return out;
}
function disegnaWidget(w, primo) {
  const y = w.scrollTop, k = oggiK(), l = routineFor(k), a = adesso(), c = dayChecks(k); w.textContent = '';
  l.forEach((t, i) => {
    const q = t.id === a, b = el('div', (q ? 'qui' : '') + (c[t.id] ? ' fatto' : '')), r = el('div', 'wr');
    r.appendChild(casella(k, t)); const wn = el('span', 'wn', visto(k, t)), wo = el('span', 'ptime', q ? orario(l, i) : oraB(t.da)); r.appendChild(wn); (q ? wn : r).appendChild(wo); b.appendChild(r);
    if (q) { const s = sotto(k, i, true); if (s.childNodes.length) b.appendChild(s); }
    w.appendChild(b);
  });
  if (primo) setTimeout(() => { const q = w.querySelector('.qui'); if (q) w.scrollTop = q.offsetTop - w.offsetTop - 60; }); else w.scrollTop = y;
}
function leggiFile(f, come, fn) { const r = new FileReader(); r.onload = () => fn(r.result); r[come](f); }
/* ---- una storia si collega a un giorno, dalla Weekly Review: s.gg = { giorno: 1 }. Si legge anche nello
   Storico di quel giorno. Aperta da li', «indietro» torna dov'ero ---- */
let stRit = null;
const storieDi = k => PV.storie.filter(s => s.gg && s.gg[k]), nomeSt = s => s.titolo || titoloDa(s.testo) || 'Senza titolo';
function apriStoriaDa(id) { const q = document.querySelector('#pag .pagc'); stRit = { id: id, n: pagina.n, y: q ? q.scrollTop : 0 }; vai('storia', id); }
function tornaDaStoria() { const r = stRit; stRit = null; if (!r) return vai('storie'); vai(r.n); setTimeout(() => { const q = document.querySelector('#pag .pagc'); if (q) q.scrollTop = r.y; }); }
function storieGiorno(k, cambia) {
  const l = storieDi(k); if (!l.length && !cambia) return null; const z = el('div', 'stg');
  for (const s of l) {
    const r = el('div', 'stgr'), b = bt('stgn', '', () => apriStoriaDa(s.id), null, 'Apri la storia: ' + nomeSt(s)); b.appendChild(el('small', null, 'Storia')); b.appendChild(el('span', null, nomeSt(s))); r.appendChild(b);
    if (cambia) r.appendChild(bt('tk', '×', () => { const f = foto(); delete s.gg[k]; if (!Object.keys(s.gg).length) delete s.gg; salvaPV(); tutto(); annullabile('Storia scollegata', f); }, null, 'Scollega la storia: ' + nomeSt(s))); z.appendChild(r);
  }
  if (cambia) z.appendChild(bt('stgp', '+ Storia', ev => {
    /* prima una nuova, poi quelle scritte piu' vicino a quel giorno */
    const lon = s => Math.abs(giorniTra(s.q || k, k)), v = PV.storie.filter(s => !(s.gg && s.gg[k])).sort((a, b) => lon(a) - lon(b)); if (!v.length) return nuovaStoria('', 'scritta', null, k);
    dlgTend.classList.add('lunga');      /* prima di aprirla: cosi' si mette accanto al tasto */
    apriFoglio('Collega una storia', [{ k: 'nuova', lab: 'Scrivi una storia nuova' }].concat(v.map(s => ({ k: s.id, lab: nomeSt(s) }))), id => {
      if (id === 'nuova') return nuovaStoria('', 'scritta', null, k); const s = PV.storie.find(x => x.id === id); if (!s) return; const f = foto(); (s.gg = s.gg || {})[k] = 1; salvaPV(); tutto(); annullabile('Storia collegata a ' + lungo(k), f); });
    dlgTend.addEventListener('close', () => dlgTend.classList.remove('lunga'), { once: true });
  }, null, 'Collega una storia a ' + lungo(k)));
  return z;
}
/* ---- leggere e scrivere una storia (27 dicembre 2026). stMod = quella che sto scrivendo; `letta`: ci sono arrivato con
   «Modifica», e «indietro» torna a leggerla. Le parole non si toccano mai: qui si decide solo come si vedono ---- */
let stMod = null;
function scriviStoria(id) { const q = document.querySelector('#pag .pagc'), y = q ? q.scrollTop / Math.max(1, q.scrollHeight - q.clientHeight) : 0; stMod = { id: id, letta: true }; vai('storia', id); const x = $('pag').querySelector('.commento'); x.scrollTop = y * (x.scrollHeight - x.clientHeight); }
function leggiStoria() { const id = stMod && stMod.id; if (!id) return; finitaStoria(id); vai('storia', id); $('pag').querySelector('.pagc').scrollTop = 0; controllaStoria(id); }
/* smesso di scrivere: se non ha un titolo lo prende dalle prime parole */
function finitaStoria(id) { stMod = null; const s = PV.storie.find(x => x.id === id); if (s && s.testo.trim() && !s.titolo.trim()) { s.titolo = titoloDa(s.testo); s.proposto = true; salvaPV(); } }
/* la storia prende tutto lo schermo; mentre scrivo spariscono anche il campo in basso e le schede */
function vestiSt() { const on = !!pagina && pagina.n === 'storia', p = $('pag'), b = document.body.classList; b.toggle('stsc', on && !!stMod); if (on) b.add('edi'); if (p && !p.dataset.ed) p.classList.toggle('edi', on); }
{ const _pn = paintNav; paintNav = () => { _pn(); vestiSt(); if (stMod && stMod.vista && !(pagina && pagina.n === 'storia' && pagina.a === stMod.id)) { const id = stMod.id; finitaStoria(id); controllaStoria(id); } }; }
/* una riga di un elenco: «- », «• », «* », «– »; «1. », «1) », «1 - », «a) ». Un orario, «15 - 20» e «— Ciao — disse» non lo sono */
const PUNTO_ST = /^([ \t]*)(?:[-–•*·▪◦‣][ \t]+|—[ \t]+(?!.*[ \t]—)|[-•–](?=\p{L}))(\S.*)$/u, NUM_ST = /^([ \t]*)(\d{1,3}|[a-zA-Z](?=\)))(?:[ \t]?([.)])(?:[ \t]+|(?=\p{L}))|[ \t]?[-–:][ \t]+(?!\d))(\S.*)$/u;
function rigaEl(r) {
  const n = NUM_ST.exec(r); if (n) return { in: n[1], n: n[2] + (n[3] || '.'), t: n[4] };
  const p = PUNTO_ST.exec(r); return p && !/^\s*([-*])(?:[ \t]*\1){2,}\s*$/.test(r) ? { in: p[1], n: '', t: p[2] } : null;
}
/* il testo in pezzi: titoli, elenchi, paragrafi. `v` = quante righe vuote c'erano prima, e tante se ne vedono */
function blocchiSt(testo) {
  const R = String(testo || '').replace(/\r\n?/g, '\n').replace(/^\s*\n|\s+$/g, '').split('\n'), voci = R.map(rigaEl), out = []; let v = 0, gradini = [], sotto = false;
  /* «1 pane», «2 latte»: senza punto e' un elenco solo se i numeri vanno in fila da 1 */
  const nudo = R.map(r => /^([ \t]*)(\d{1,2})[ \t]+(\p{L}.*)$/u.exec(r));
  for (let i = 0; i < R.length; i++) { let n = 0; while (nudo[i + n] && +nudo[i + n][2] === n + 1) n++; if (n > 1) { for (let j = i; j < i + n; j++) voci[j] = { in: nudo[j][1], n: nudo[j][2] + '.', t: nudo[j][3] }; i += n - 1; } }
  const titolo = i => {
    const r = R[i].trim(), m = /^#{1,6}[ \t]+(\S.*)$/.exec(r) || /^\*\*([^*]+)\*\*:?$/.exec(r); if (m) return { k: 'tit', t: m[1] };
    let j = i + 1; while (j < R.length && !R[j].trim()) j++; if (r.length > 60 || voci[i]) return null;
    if (r.endsWith(':')) return j < R.length && j - i < 3 && voci[j] ? { k: 'tit', t: r } : null;
    if ((i && R[i - 1].trim()) || j >= R.length || r.split(/\s+/).length > 8 || !/^["«]?[\p{Lu}\d]/u.test(r) || /[.,;!?…:]["»]?$/.test(r)) return null;
    return voci[j] || R[j].trim().length > 80 || (/\p{L}{3}/u.test(r) && r === r.toUpperCase()) ? { k: 'tit', t: r } : null;
  };
  for (let i = 0; i < R.length; i++) {
    const r = R[i], u = out[out.length - 1], e = voci[i]; if (!r.trim()) { v++; continue; }
    if (e) {
      const w = e.in.replace(/\t/g, '    ').length, el = u && u.k === 'el' && (!v || !u.voci[u.voci.length - 1].n === !e.n) ? u : null; if (!el) { gradini = [w]; sotto = false; }
      while (gradini.length > 1 && w < gradini[gradini.length - 1]) gradini.pop(); if (w > gradini[gradini.length - 1]) { gradini.push(w); sotto = false; }
      /* trattini attaccati sotto un numero: sono suoi */
      const pr = el && el.voci[el.voci.length - 1]; if (e.n) sotto = false; else if (pr && pr.n && !v && pr.g === gradini.length) sotto = true;
      const x = { n: e.n, t: e.t, v: el ? v : 0, g: gradini.length, l: Math.min(4, gradini.length - 1 + (sotto ? 1 : 0)) }; if (el) el.voci.push(x); else out.push({ k: 'el', v: v, voci: [x] });
    } else {
      const t = titolo(i), c = /^\s*>[ \t]?(\S.*)$/.exec(r);
      if (/^\s*([-*_])(?:[ \t]*\1){2,}\s*$/.test(r)) out.push({ k: 'riga', v: v }); else if (t) out.push(Object.assign(t, { v: v }));
      else if (!v && u && u.k === 'el' && /^[ \t]{2,}/.test(r)) u.voci[u.voci.length - 1].t += '\n' + r.trim();
      else { const k = c ? 'cit' : 'p', q = c ? c[1] : r; if (!v && u && u.k === k) u.t += '\n' + q; else out.push({ k: k, v: v, t: q }); }
    }
    v = 0;
  }
  return out;
}
/* **grassetto**, *corsivo* e _corsivo_ dentro una riga */
function scrittaSt(n, t) {
  for (const p of t.split(/(\*\*(?=\S)[^*\n]*[^*\s]\*\*|(?<![\p{L}\d*])\*(?=\S)[^*\n]*[^*\s]\*(?![\p{L}\d*])|(?<![\p{L}\d_])_(?=\S)[^_\n]*[^_\s]_(?![\p{L}\d_]))/u)) if (p) n.appendChild(/^\*\*.+\*\*$/s.test(p) ? el('b', null, p.slice(2, -2)) : p.length > 2 && /^([*_])[^*_\s].*\1$/s.test(p) ? el('i', null, p.slice(1, -1)) : document.createTextNode(p));
  return n;
}
function disegnaSt(box, testo, tit) {
  const B = blocchiSt(testo); if (B[0] && B[0].k === 'tit' && norma(B[0].t) === norma(tit)) B.shift();      /* il titolo c'e' gia' in cima */
  B.forEach((b, i) => {
    let n; const su = (x, v) => x.style.setProperty('--v', Math.min(v, 6));
    if (b.k === 'el') {
      n = el(b.voci[0].n ? 'ol' : 'ul', 'st-el');
      for (const x of b.voci) { const li = scrittaSt(el('li', x.n ? 'num' : ''), x.t); if (x.n) { li.dataset.n = x.n; if (n.tagName === 'OL' && parseInt(x.n)) li.value = parseInt(x.n); } if (x.l) li.style.setProperty('--l', x.l); su(li, x.v); n.appendChild(li); }
    } else n = b.k === 'riga' ? el('hr') : scrittaSt(el({ tit: 'h2', cit: 'blockquote' }[b.k] || 'p'), b.t);
    if (i) su(n, b.v); box.appendChild(n);
  });
}
/* A capo dentro un elenco: il trattino o il numero dopo ci sono gia'. A capo su una voce vuota: l'elenco finisce e resta la riga vuota */
function continuaEl(x, e) {
  if (e.isComposing || !(e.inputType === 'insertLineBreak' || e.inputType === 'insertParagraph' || (e.inputType === 'insertText' && e.data === '\n'))) return;
  const a = x.selectionStart, v = x.value; if (v[a - 1] !== '\n') return; const da = v.lastIndexOf('\n', a - 2) + 1, r = v.slice(da, a - 1), S = /^([ \t]*)(?:([-–•*·])|(\d{1,3})([ \t]?[.)]|[ \t]?[-–:](?![ \t]+\d)))([ \t]+)/, m = S.exec(r); if (!m) return;
  if (r.length === m[0].length) { x.setRangeText('', da, a - 1, 'end'); return x.setSelectionRange(da + 1, da + 1); }
  const segno = n => m[1] + (m[2] || n + m[4]) + m[5]; let n = +m[3] + 1, z = v.indexOf('\n', a), dopo = '', fine = a; if (m[2]) return x.setRangeText(segno(), a, a, 'end');
  const su = segno(n); if (z < 0) z = v.length; const testa = v.slice(a, z); fine = z;      /* le voci sotto scalano di uno */
  while (fine < v.length) { let q = v.indexOf('\n', fine + 1); if (q < 0) q = v.length; const w = v.slice(fine + 1, q), k = S.exec(w); if (!k || k[1] !== m[1] || k[4] !== m[4] || +k[3] !== n) break; dopo += '\n' + k[1] + ++n + k[4] + k[5] + w.slice(k[0].length); fine = q; }
  x.setRangeText(su + testa + dopo, a, fine, 'end'); x.setSelectionRange(a + su.length, a + su.length);
}
/* l'inizio della storia su una riga, per la lista: senza trattini e numeri, e senza ripetere il titolo */
const inizioSt = s => { const l = blocchiSt((s.testo || '').slice(0, 600)).flatMap(b => (b.voci ? b.voci.map(x => x.t) : b.t ? [b.t] : [])); if (l.length > 1 && norma(l[0]) === norma(nomeSt(s))) l.shift(); return l.join(' · ').replace(/\*\*/g, '').replace(/\n/g, ' ') || (s.img ? 'Foto' : 'Vuota'); };
function nuovaStoria(testo, da, img, k) {
  const s = { id: newId(), titolo: titoloDa(testo), testo: testo, da: da, q: oggiK(), proposto: !!testo }; if (img) s.img = img; if (k) s.gg = { [k]: 1 };
  PV.storie.unshift(s); salvaPV(); if (!testo) stMod = { id: s.id }; if (k) apriStoriaDa(s.id); else vai('storia', s.id); if (da === 'scritta') $('pag').querySelector('.commento').focus(); if (testo) controllaStoria(s.id);
}
/* Claude guarda solo parole, punteggiatura e senso, e propone il titolo se non l'hai scritto tu. Senza chiave non succede niente */
const storieIn = new Set();
async function controllaStoria(id) {
  const di = () => PV.storie.find(x => x.id === id), s = di(), V = window.VoceIA, qui = () => pagina && pagina.n === 'storia' && pagina.a === id; if (!s || storieIn.has(id) || !(V && V.pronta && V.pronta()) || s.testo.trim().length < 40 || s.testo.length > 40000 || s.visto === s.testo) return;
  const t0 = s.testo; storieIn.add(id); if (qui() && !occupato()) tutto(); const r = await V.storia(t0).catch(() => ({ ko: 'la risposta non è valida' }));
  while (occupato() || (stMod && stMod.id === id)) await new Promise(ok => setTimeout(ok, 300)); storieIn.delete(id); const z = di(); if (!z) return; if (z.testo !== t0) return controllaStoria(id);
  const voci = t => blocchiSt(t).reduce((n, b) => n + (b.voci ? b.voci.length : 0), 0); if (!r.ko && voci(r.testo) < voci(t0)) r.ko = 'la correzione toglieva gli elenchi';
  if (r.ko) { if (qui()) { tutto(); dire('Storia salvata, ma non controllata: ' + r.ko, { male: true, nome: 'Riprova', fa: () => { dire(''); controllaStoria(id); } }); } return; }
  z.visto = r.testo; if (r.testo !== t0) { z.orig = t0; z.testo = r.testo; delete z.com; } if (r.titolo && (z.proposto || !z.titolo)) { z.titolo = r.titolo; z.proposto = false; } salvaPV();   /* un titolo solo: se poi aggiungi qualcosa resta quello */ if (qui()) tutto();
}
/* spunti per il titolo, presi solo dalle parole della storia */
function spuntiTitolo(t) {
  const fr = (t || '').split(/[.\n!?]+/).map(x => x.trim()).filter(x => x.split(/\s+/).length > 2), out = [], taglia = f => maiu(f.split(/,/)[0].split(/\s+/).slice(0, 7).join(' ').replace(/(?:\s+(?:e|di|a|da|in|con|su|per|il|lo|la|i|gli|le|un|una|che|del|della|al|alla|era))+$/i, ''));
  if (!fr.length) return out;
  out.push(taglia(fr[0])); if (fr.length > 1) out.push(taglia(fr[fr.length - 1])); if (fr.length > 2) out.push(taglia(fr.slice(1, -1).sort((a, b) => b.length - a.length)[0]));
  const m = /\b((?:l'|(?:il|lo|la|i|gli|le|un|una)\s+)[a-zà-ú]{4,}(?:\s+(?:di|del|della|al|alla|dei|delle)\s+[a-zà-ú]{3,})?)/gi, n = [...new Set((t.match(m) || []).map(x => x.toLowerCase()))].sort((a, b) => b.length - a.length);
  for (const x of n.slice(0, 2)) out.push(maiu(x));
  const nomi = [...new Set((t.match(/[a-zà-ú,]\s+([A-ZÀ-Ú][a-zà-ú]{2,})/g) || []).map(x => x.replace(/^.\s+/, '')))].slice(0, 2); if (nomi.length) out.push(nomi.join(' e '));
  return [...new Set(out)].filter(x => x.length > 3).slice(0, 5);
}
const titoloDa = t => maiu((t || '').trim().replace(/^(?:#{1,6}\s+|\*\*|[-–—•*·]\s*|\d{1,3}\s?[.)]\s*(?=\p{L}))/u, '').split(/[.\n!?]/)[0].split(/\s+/).slice(0, 6).join(' ').replace(/(?:[\s,]+(?:e|di|a|da|in|con|su|per|il|lo|la|i|gli|le|un|una|che|del|della|al|alla|ma|non))+$/i, ''));

/* ------------------------------------------------------ capire una frase --- */
const norma = s => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[’']/g, ' ').replace(/[^a-z0-9:]+/g, ' ').trim();
const maiu = s => s ? s[0].toUpperCase() + s.slice(1) : s;
const GG = ['domenica', 'luned[iì]', 'marted[iì]', 'mercoled[iì]', 'gioved[iì]', 'venerd[iì]', 'sabato'];
const VUOTE = new Set('una uno gli per con del dei della delle nel nella dal dalla sul sulla che non poi questo questa quello cosa fare fatto ho task'.split(' '));
const parole = s => norma(s).split(' ').filter(x => x.length > 2 && !VUOTE.has(x) && !/^\d+$/.test(x)).map(x => x.length > 4 ? x.slice(0, -1) : x);
function simile(nome, frase) { const a = parole(nome), b = new Set(parole(frase)); return a.length ? a.filter(x => b.has(x)).length / a.length : 0; }
let settDopo = false;                    /* «la settimana prossima: lunedì…»: i giorni detti sono quelli di quella settimana */
const UNGIORNO = '(?:(?:il|per|di|la)\\s+)?(?:oggi|domani|dopodomani|' + GG.join('|') + ')(?![a-zà-ú])';
/* «lunedì …, martedì …»: ogni giorno detto comincia un pezzo nuovo. «lunedì, martedì e giovedì …» invece e' un elenco di giorni */
function aGiorni(s) {
  if (!new RegExp(UNGIORNO, 'i').test(s)) return s;
  const R = new RegExp('(?:\\s*[.,;:\\n]+\\s*(?:(?:e|poi|mentre|invece)\\s+)*|\\s+(?:e\\s+)?(?:poi|mentre)\\s+|\\s+e\\s+)(?=' + UNGIORNO + ')', 'gi'), fineG = new RegExp(UNGIORNO + '\\s*$', 'i'), G0 = new RegExp('^' + UNGIORNO, 'i'); let m, da = 0, out = '';
  while ((m = R.exec(s))) {
    const sx = s.slice(da, m.index).trim(), dx = s.slice(m.index + m[0].length); if (!sx || SOLO_GG.test(sx) || SOLO_GG.test(dx.trim())) continue;
    const pezzo = dx.split(/[,.;:\n]/)[0], verbo = new RegExp(UNGIORNO + PARTE + '?\\s+(?:aggiungi|inserisci|metti|togli|elimina|cancella|sposta|cambia|segna|salta|rimetti|niente|senza)(?![a-zà-ú])', 'i').exec(dx);
    /* «lunedì e giovedì nella golden hour» e' un elenco di giorni; «…, venerdì nella golden hour» dice quando fare la cosa di prima */
    if (!(verbo && !verbo.index)) { if (/^\s+e\s+$/i.test(m[0]) && fineG.test(sx)) continue; if (!new RegExp(UNGIORNO, 'i').test(sx) && (soloQuando(sx) || soloQuando(pezzo.replace(G0, '')))) continue; }
    out += s.slice(da, m.index) + '\n'; da = m.index + m[0].length;
  }
  return out + s.slice(da);
}
const PARTE = '(?:\\s+(?:(?:di|al|nel|la)\\s+)?(?:mattin[ao]|pomeriggio|sera))';
/* resta qualcosa oltre a punto, ora e importanza? */
const soloQuando = x => { RIP.lastIndex = 0; let y = ' ' + x.replace(RIP, ' '); const o = oreIn(y); if (o) y = y.replace(o.m, ' '); return !y.replace(/(?:con\s+)?(?:importanza|priorit[aà])\s+[abc]\b/gi, ' ').replace(new RegExp(PARTE, 'gi'), ' ').replace(/(?<![a-zà-ú])(?:e|poi|nell[ao]|nel|in|per|la|il|di)(?![a-zà-ú])/gi, ' ').replace(/[\s,:.;]+/g, ''); };
/* come si parla: «stasera», «domani mattina», «domani e venerdì», «nella seconda» */
const giornoN = n => new Intl.DateTimeFormat('it-IT', { weekday: 'long' }).format(new Date(kPiu(oggiK(), n) + 'T12:00:00'));
function comeParla(s) {
  s = s.replace(/(?<![a-zà-ú])(?:stamattina|stamani|questa mattina)(?![a-zà-ú])/gi, 'oggi mattina').replace(/(?<![a-zà-ú])(?:stasera|questa sera)(?![a-zà-ú])/gi, 'oggi sera').replace(/(?<![a-zà-ú])questo pomeriggio(?![a-zà-ú])/gi, 'oggi pomeriggio').replace(/(?<![a-zà-ú])domattina(?![a-zà-ú])/gi, 'domani mattina');
  const V = '(oggi|domani|dopodomani)', T = '(?:oggi|domani|dopodomani|' + GG.join('|') + ')(?![a-zà-ú])', nome = w => giornoN(['oggi', 'domani', 'dopodomani'].indexOf(w.toLowerCase()));
  if (!settDopo) s = s.replace(new RegExp('(?<![a-zà-ú])' + V + '(?=\\s*(?:,|e|,\\s*e)\\s*' + T + ')', 'gi'), nome).replace(new RegExp('(?<=(?:' + GG.join('|') + ')\\s*(?:,|e)\\s*)' + V + '(?![a-zà-ú])', 'gi'), nome);
  if (/\bsession/i.test(s)) s = s.replace(/\bnella\s+(prima|seconda|terza|quarta)(?=\s*(?:[,:.;]|$)|\s+(?!session|g[- ]?work|settimana|parte|volta|met[aà])[a-zà-ú])/gi, 'nella $1 sessione');
  return s;
}
/* i giorni detti in fila vanno avanti nel tempo: di mercoledi', «lunedì …, martedì …, mercoledì …» finisce al mercoledi' dopo. § = una settimana piu' avanti */
function inFila(s) {
  if (settDopo || /(?<![a-zà-ú])(?:ogni|tutt[ie]|sempre|da ora in poi|settiman[ae])(?![a-zà-ú])|\bper\s+(?:\d|due|tre|quattro)/i.test(s)) return s; let pk = '', po = -1;
  return s.replace(new RegExp('(?<![a-zà-ú])(?:oggi|domani|dopodomani|' + GG.join('|') + ')(?![a-zà-ú])', 'gi'), w => { const g = giornoIn(w), o = (new Date(g.k + 'T12:00:00').getDay() + 6) % 7; let k = g.k, z = w; if (g.wd != null && pk && k < pk && o >= po) { k = kPiu(k, 7); z += '§'; } pk = k; po = o; return z; });
}
/* ogni pezzo dopo i giorni: la parte del giorno diventa la sua sessione, se ce n'e' una sola; «… e venerdì alle 20» parla della cosa di prima */
function pezziGiorno(s) {
  const l = s.split('\n'), DP = new RegExp('(' + UNGIORNO + ')\\s+(?:(?:di|al|nel|la)\\s+)?(mattin[ao]|pomeriggio|sera)(?![a-zà-ú])', 'i');
  for (let i = 0; i < l.length; i++) {
    let x = l[i], m = DP.exec(x);
    if (m) {
      const q = /^m/i.test(m[2]) ? 0 : /^p/i.test(m[2]) ? 1 : 2, senza = x.slice(0, m.index) + m[1] + x.slice(m.index + m[0].length), g = giornoIn(m[1]); let y = senza;
      if (q) y = y.replace(/(\b(?:dall|all)[ea]\s+(?:ore\s+)?)(\d{1,2})(?!\d)/gi, (z, a, h) => (+h >= (q === 1 ? 1 : 5) && +h < 12 ? a + (+h + 12) : z));
      /* conta solo la cosa detta li': «martedì mattina la call, nella sessione 2 il sito» */
      const v = y.slice(m.index), a = v.split(/[,;]/), z = y.slice(0, m.index) + (a[1] && soloQuando(a[1]) ? v : a[0]);
      if (g && !oreIn(z) && !puntiIn(z, g.k).length && !/\b(?:workout|allenamento)\b/i.test(z)) { const c = routineFor(g.k).filter(t => vuoleRap(t) && (t.da < 780 ? 0 : t.da < 1140 ? 1 : 2) === q); if (c.length === 1) y = x.slice(0, m.index) + m[1] + ' nella ' + ({ golden: 'golden hour', s2: 'sessione 2', s3: 'sessione 3', s4: 'quarta sessione' }[c[0].id] || nomeTappa(c[0])) + x.slice(m.index + m[0].length); }
      x = y;
    }
    const g = i && giornoIn(x), r = g && x.replace(g.m, ' ').trim(), o = r && oreIn(r);
    if (o && !r.replace(o.m, '').replace(/[\s,.]+/g, '')) { const p = l[i - 1], h = giornoIn(p), P = puntiIn(p, h ? h.k : oggiK()).pop(), w = /\b(?:workout|allenamento)\b/i.exec(p), e = !P && !w && /\b(?:incontro|appuntamento|call|chiamata|riunione)\b/i.test(p) && [h && h.m, (oreIn(p) || {}).m].filter(Boolean).reduce((a, b) => a.replace(b, ' '), p).trim(); const cosa = P ? P.m : w ? w[0] : e; if (cosa) x = g.m.trim() + ' ' + cosa + ' ' + r; }
    l[i] = x;
  }
  return l.join('\n');
}
/* via l'intestazione: «il programma di domani:», «la settimana prossima:» */
function senzaTesta(s) {
  const g = new RegExp(UNGIORNO, 'i').test(s); let m;
  if (g && (m = /^(?:(?:allora|ecco|ok|guarda|senti)[\s,]+)*(?:(?:il\s+|un\s+)?(?:programma|piano)\s+)?(?:(?:di|del|della|per|la)\s+)*(settimana prossima|prossima settimana|questa settimana|settimana)\s*[:,.;\n]*\s*/i.exec(s)) && m[0].length < s.length) { settDopo = /prossima/i.test(m[1]); return s.slice(m[0].length); }
  if (g && (m = /\b(?:(?:del)?la\s+)?(?:settimana prossima|prossima settimana)\b/i.exec(s))) { settDopo = true; return s.replace(m[0], ' '); }
  return s.replace(new RegExp('^(?:(?:allora|ecco|ok|guarda|senti)[\\s,]+)*(?:il\\s+|un\\s+)?(?:programma|piano)\\s+(?:(?:di|del|della|per|dei)\\s+)?(?=' + UNGIORNO + ')', 'i'), '');
}
const MESI_ = ['gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno', 'luglio', 'agosto', 'settembre', 'ottobre', 'novembre', 'dicembre'];
function giornoIn(s) {
  let m;
  /* la data scritta, col nome del giorno o senza: «giovedì 31 dicembre». Vale la prima che viene, anche l'anno dopo */
  if ((m = new RegExp('(?<![a-zà-ú\\d])(?:(?:per|di|entro)\\s+)?(?:il\\s+)?(?:(?:' + GG.join('|') + ')§?\\s+)?(\\d{1,2}|primo)\\s+(' + MESI_.join('|') + ')(?![a-zà-ú])', 'i').exec(s))) {
    const g = /primo/i.test(m[1]) ? 1 : +m[1], me = MESI_.indexOf(m[2].toLowerCase()), t0 = today(), d = new Date(t0.getFullYear(), me, g); if (d.getMonth() === me && g) { if (giorniTra(dayKey(d), oggiK()) > 31) d.setFullYear(d.getFullYear() + 1); return { k: dayKey(d), m: m[0] }; }
  }
  if ((m = /\bdopodomani\b/i.exec(s))) return { k: kPiu(oggiK(), 2), m: m[0] };
  if ((m = /\b(per |di )?domani\b/i.exec(s))) return { k: kPiu(oggiK(), 1), m: m[0] };
  if ((m = /\b(per |di )?oggi\b/i.exec(s))) return { k: oggiK(), m: m[0] };
  if ((m = /\b(di )?ieri\b/i.exec(s))) return { k: kPiu(oggiK(), -1), m: m[0] };
  for (let i = 0; i < 7; i++) if ((m = new RegExp('(^|[\\s,])(per |di |al |ogni )?(' + GG[i] + ')(?![a-zà-ú])( prossim[ao])?(§)?', 'i').exec(s)))
    return { k: settDopo ? kPiu(lunediDi(oggiK()), 7 + (i + 6) % 7) : kPiu(oggiK(), (i - today().getDay() + 7) % 7 + (m[5] ? 7 : 0)), m: m[0], wd: i };
  return null;
}
const minu = (h, m, x, pom) => { let n = +h * 60 + (m ? +m : x && /mezz/i.test(x) ? 30 : x && /quarto/i.test(x) ? 15 : 0); return pom && n < 420 ? n + 720 : n; };
const ORA = '(\\d{1,2})(?:[:.](\\d{2}))?( e mezz[ao]| e un quarto)?';
function oreIn(s) {
  let m = new RegExp('\\bdall[ea]\\s+' + ORA + '\\s*(?:fino\\s+)?all[ea]\\s+' + ORA, 'i').exec(s);
  if (m) return { da: minu(m[1], m[2], m[3], true), a: minu(m[4], m[5], m[6], true), m: m[0] };
  m = new RegExp('\\b(?:all[ea]|ore)\\s+(?:ore\\s+)?' + ORA, 'i').exec(s);
  return m && +m[1] < 24 ? { da: minu(m[1], m[2], m[3], true), m: m[0] } : null;
}
const ALIAS = [['golden', 'golden\\s*hours?|prima\\s+session[ei](?![a-zà-ú])(?!\\s+del\\s+pomeriggio)|prima\\s+g[- ]?work\\s+session\\w*|g[- ]?work\\s+session\\w*\\s+(?:1|uno)\\b'], ['s2', 'seconda\\s+(?:g[- ]?(?:work\\s+)?)?session\\w*(?:\\s+work)?|(?:g[- ]?work\\s+)?session\\w*\\s+(?:2|due)\\b|prima (?:sessione )?del pomeriggio'],
  ['s3', 'terza\\s+(?:g[- ]?(?:work\\s+)?)?session\\w*(?:\\s+work)?|(?:g[- ]?work\\s+)?session\\w*\\s+(?:3|tre)\\b'], ['s4', 'easiest(?:\\s+g(?:[- ]?work)?)?(?:\\s+session\\w*)?(?:\\s+work)?|quarta sessione|sessione (?:pi[uù] )?facile'],
  ['mattina', 'routine (?:mattutina|del mattino)|morning routine'], ['sera', 'evening routine|routine (?:serale|della sera)'], ['wo1', 'primo workout'], ['wo2', 'secondo workout'],
  ['pranzo', 'pranzo'], ['merenda', 'merenda'], ['wc', 'wing\\s*ch[uo]n'], ['denti', 'lavar\\w* i denti|i denti'], ['immondizia', 'immondizia'], ['cena', 'cena']];
const RIP = new RegExp('(?:\\b(?:nell[ao]|nel|nell\'|in|all[ao]|al|dall[ao]|dal|per|l[ao]|il|i)\\s+)?\\b(' + ALIAS.map(a => a[1]).join('|') + ')', 'ig');
function puntiIn(s, k) {
  const out = []; let m; RIP.lastIndex = 0;
  while ((m = RIP.exec(s))) out.push({ id: ALIAS.find(a => new RegExp('^(?:' + a[1] + ')$', 'i').test(m[1]))[0], i: m.index, f: m.index + m[0].length, m: m[0] });
  for (const t of routineFor(k)) { const n = nomeTappa(t); if (!out.some(o => o.id === t.id) && !ALIAS.some(a => a[0] === t.id) && n.length > 3) { const j = s.toLowerCase().indexOf(n.toLowerCase()); if (j >= 0) out.push({ id: t.id, i: j, f: j + n.length, m: n }); } }
  return out.sort((a, b) => a.i - b.i);
}
const PRE = /^(?:[\s,:;.\-]|(?:e|poi|allora|guarda|ok|devo|voglio|metti(?:ci)?|mettimi|inserisci|aggiungi|segna|fare|faccio|ci|la|le|una|queste|questa|quest'altra|task|come task|che|di)(?=[\s,:]|$))+/i;
const pul = s => maiu(s.replace(/§/g, '').replace(PRE, '').replace(/[\s,;:.]+$/, '').replace(/\s+(e|poi|e poi|in|nel|nella|per)$/i, '').trim());
const gia = x => { const q = parole(x); return !!q.length && tstore.tasks.some(t => { const n = parole(t.nome); return n.length === q.length && n.every(y => q.includes(y)); }); };
function voci(s) {
  return s.split(/\s*[,;\n]\s*|\.\s+|\s+e poi\s+|\s+poi\s+|\s+e\s+(?=\d|[a-zà-ú]+(?:are|ere|ire|arci|armi)\b|(?:la|il|le|i|un|una)\s)/i)
    .reduce((a, x, i, l) => a.concat((i === l.length - 1 && l.length > 1) || x.split(/\s+e\s+/).some(gia) ? x.split(/\s+e\s+/) : [x]), []).map(pul).filter(x => x.length > 1);
}
const nomeP = (k, id) => { const t = puntoDi(k, id); return t ? nomeTappa(t) : ''; };
const dettoP = (k, v) => v === 'w' ? 'per la settimana' : v === 'n' ? 'per ' + vale.n + ' settimane' : quandoP(k);
const quandoP = k => k === oggiK() ? 'oggi' : k === kPiu(oggiK(), 1) ? 'domani' : lungo(k);
const ko = t => ({ ko: true, txt: t });
/* il giorno come lo capisce giornoIn: serve a rimettere nel campo una frase che vale ancora lo stesso giorno */
const giornoF = k => { const n = giorniTra(oggiK(), k), g = lungo(k).split(' ')[0]; return n === 0 ? 'oggi' : n === 1 ? 'domani' : n === -1 ? 'ieri' : n > 1 && n < 7 ? g : lungo(k); };
const fraseTask = (nome, k, rank, cl, ore) => (k ? giornoF(k) + ' ' : '') + nome + (ore ? (ore.a ? ' dalle ' + oraDa(ore.da) + ' alle ' + oraDa(ore.a) : ' alle ' + oraDa(ore.da)) : '') + (rank ? ' importanza ' + rank : '') + (cl ? ' cliente ' + cl.nome : '');
/* la sessione di lavoro in cui cade quell'ora */
const sessAlle = (k, o) => { const l = routineFor(k); return l.find((y, j) => lavoro(y) && y.da <= o.da && o.da < fineTappa(l, j) && (!o.a || o.a <= fineTappa(l, j))); };
/* la stessa task nella stessa sessione dello stesso giorno non si mette due volte. Lo stesso nome per due clienti diversi sono due task */
let doppie = [];
function giaC(nome, k, t, cl) {
  const x = k && t && tstore.tasks.find(y => !y.evento && y.giorno === k && gwsDi(y.gws).includes(t.gws) && norma(y.nome) === norma(nome) && !(cl && y.cliente && y.cliente !== cl)); if (!x) return null;
  doppie.push(x.nome + ': c\'è già in ' + nomeTappa(t) + (k === oggiK() ? '' : ', ' + quandoP(k))); return x;
}

/* una task: quello che non e' detto non si inventa. Se manca il punto, lo chiede. */
function azTask(nome, k, id, rank) {
  const m = /[,\s]*(?:con )?(?:importanza|priorit[aà]|rank)\s+([abc])\b/i.exec(nome);
  if (m) { rank = m[1].toUpperCase(); nome = nome.replace(m[0], ''); }
  /* «client work dalle 14 alle 15:30»: l'orario vale solo dentro una sessione */
  let ore = null, senzaS = ''; if (k && !id && canSchedule(k)) { const o = oreIn(nome), s = o && sessAlle(k, o); if (s) id = s.id; else if (o) senzaS = oraDa(o.da); }   /* detta solo l'ora: la sessione e' quella */
  const P0 = k && id && puntoDi(k, id);
  if (P0 && lavoro(P0) && (ore = oreIn(nome))) { const i = routineFor(k).indexOf(P0), f = fineTappa(routineFor(k), i); if (ore.da >= 720 && ore.da - 720 >= P0.da && ore.da >= f) { ore.da -= 720; if (ore.a > 720) ore.a -= 720; } nome = nome.replace(ore.m, ' ').replace(/\s+/g, ' ');
    if (ore.da < P0.da || ore.da >= f || (ore.a && ore.a > f)) return ko('«' + pul(nome) + '»: ' + oraT(ore) + ' è fuori da ' + nomeTappa(P0) + ' (' + orario(routineFor(k), i) + ')');
    const x = tstore.tasks.find(y => y.giorno === k && gwsDi(y.gws).indexOf(P0.gws) >= 0 && norma(y.nome) === norma(pul(nome))), o = ore.a > ore.da ? { da: ore.da, a: ore.a } : { da: ore.da };
    if (x) return { txt: 'Orario: ' + x.nome + ' · ' + oraT(o), fai: () => { PV.orari[x.id] = o; } }; ore = o; }
  const cl = /\bcliente\b/i.test(nome) && CLIENTI.filter(x => norma(nome).includes('cliente ' + norma(x.nome))).sort((x, y) => y.nome.length - x.nome.length)[0];
  if (cl) nome = nome.replace(new RegExp('[,\\s]*(?:per |del |di )?(?:il )?cliente\\s+' + cl.nome.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i'), ' ');
  nome = pul(nome); if (!nome) return null;
  if (k && !cl && eReport(nome)) { const r = azReport(k, id, ore); if (r) return r; }
  const a = { txt: 'Task: ' + nome + (rank ? ' · importanza ' + rank : '') + (cl ? ' · ' + cl.nome : '') + (ore ? ' · ' + oraT(ore) : ''), sel: null };
  if (k && !canSchedule(k)) return fuori(nome, k);
  if (k && id && puntoDi(k, id) && lavoro(puntoDi(k, id))) a.txt += ' → ' + nomeP(k, id) + ', ' + quandoP(k);
  else if (k) { a.txt += ' → ' + quandoP(k) + (senzaS ? ': alle ' + senzaS + ' non c\'è una sessione' : '') + ', in quale punto?'; a.torna = fraseTask(nome, k, rank, cl); a.kk = k; a.scelte = routineFor(k).filter(lavoro).map(t => [nomeTappa(t), t.id]); }
  else a.txt += ' → nella pool, senza data';
  a.fai = () => { const p = k && puntoDi(k, a.scelte ? a.sel : id); if (giaC(nome, k, p, cl && cl.id)) return;
    const nid = newId(); if (ore) PV.orari[nid] = ore;
    tstore.tasks.push({ id: nid, nome: nome, desc: '', rank: rank || 'A', cliente: cl ? cl.id : null, giorno: p ? k : null, gws: p ? [p.gws] : null, creata: new Date().toISOString() }); };
  return a;
}
const conOre = s => s.replace(/\b(\d{1,2}) e mezz[ao]\b/gi, '$1:30').replace(/\b(\d{1,2}) e un quarto\b/gi, '$1:15')
  .replace(/(all[ea]\s+\d{1,2}(?:[:.]\d{2})?)\s+e\s+(?=[a-zà-ú])/gi, '$1, ').replace(/\s+e\s+(?=dall[ea]\s+\d)/gi, ', ');
function elencoTask(s, k0, id0) {
  s = conOre(s);
  s = s.replace(/\s*,\s*(?=(?:con |per il |del )?(?:importanza|priorit[aà]|rank|cliente)\b)/gi, ' ');
  const g = giornoIn(s), k = g ? g.k : k0; if (g) s = s.replace(g.m, ' ');
  { const nc = CLIENTI.map(x => x.nome.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|') || '-', U = '(?:(?:con |di )?(?:importanza|priorit[aà]|rank)\\s+[abc]|(?:per (?:il )?|del )?cliente\\s+(?:' + nc + '))', cd = new RegExp('[\\s,]+' + U + '(?:[\\s,]+' + U + ')?[\\s.]*$', 'i').exec(s), q = cd && puntiIn(s.slice(0, cd.index), k).pop(); if (q && q.i > 0 && !pul(s.slice(q.f, cd.index)) && pul(s.slice(0, q.i))) s = s.slice(0, q.i).replace(/[\s,]+$/, '') + ' ' + cd[0].replace(/^[\s,]+/, '') + ' ' + s.slice(q.i, cd.index); }
  const p = puntiIn(s, k).filter(x => { const t = puntoDi(k, x.id); return t && lavoro(t); }), out = [];
  const met = (t, id) => { for (const v of voci(t)) { const a = azTask(v, k, id); if (a) out.push(a); } };
  if (!p.length) met(s, id0);
  /* «nella golden hour X» oppure «X nella golden hour» */
  else if (pul(s.slice(0, p[0].i)) && !pul(s.slice(p[p.length - 1].f))) { let da = 0; for (const x of p) { met(s.slice(da, x.i), x.id); da = x.f; } }
  else { met(s.slice(0, p[0].i), id0); p.forEach((x, i) => met(s.slice(x.f, i + 1 < p.length ? p[i + 1].i : s.length), x.id)); }
  return out;
}

/* cambi alla checklist: solo quel giorno, quella settimana, per N settimane, o sempre (la Routine fissa) */
const PERSEMPRE = /\b(sempre|da ora in poi|d'ora in poi|da l[iì] a seguire|da qui in poi|tutti i giorni|ogni giorno|ogni|(?:nella |alla )?(?:routine )?fiss[ao]|nella base)\b/i;
const NUMS = { due: 2, tre: 3, quattro: 4, cinque: 5, sei: 6, sette: 7, otto: 8 }, TEMPO = /\b(?:solo )?(?:per )?(?:tutta )?questa settimana\b|\bper (?:le prossime )?(\d{1,2}|due|tre|quattro|cinque|sei|sette|otto) settimane\b/i;
let inBase = false;                      /* si scrive dall'editor della Routine fissa: li' un cambio vale sempre, se non dice altro */
const CONGG = new RegExp('(?:^|[^a-zà-ú])(?:' + GG.join('|') + ')(?![a-zà-ú])', 'i');
let soloSett = false, baseNo = false;      /* baseNo: scritto fuori dall'editor: la Routine fissa non si tocca mai */
function azCambio(txt, k, detto, frase, fn, vv) {
  const a = { txt: txt, sel: null }, m = TEMPO.exec(frase); let n = 0; const sc = modL && !pagina && modL.k === k && !(detto && giornoIn(frase)) ? quale(k) : '', uno = lungo(k).split(' ')[0], blocca = baseNo && !inBase; n = m && m[1] ? Math.max(2, Math.min(26, NUMS[m[1].toLowerCase()] || +m[1])) : sc === 'n' ? vale.n : 0;
  let v = vv || (m ? (n ? 'n' : 'w') : PERSEMPRE.test(frase) ? (/\b(?:tutti i giorni|ogni giorno)\b/i.test(frase) ? 't' : CONGG.test(frase) ? 'o' : 's') : inBase ? (/\b(?:oggi|domani|dopodomani)\b/i.test(frase) ? 'g' : CONGG.test(frase) ? 'o' : 's') : sc || (detto || blocca ? 'g' : ''));   /* se non dice per quanto vale quel giorno solo, senza chiedere: la base non si tocca. Con un punto aperto da modificare vale quello scelto li' */
  /* «sempre» e «tutti i giorni» valgono questa settimana, «ogni martedì» quattro settimane: la base resta com'e' */
  if (blocca && BASE(v)) { n = v === 'o' ? 4 : 0; v = v === 'o' ? 'n' : 'w'; }
  if (v) a.txt += ' · ' + ({ g: 'solo ' + quandoP(k), n: 'per ' + n + ' settimane', w: 'questa settimana', s: 'sempre', t: 'tutti i giorni', o: 'ogni ' + uno })[v];
  else a.scelte = [['Solo ' + quandoP(k), 'g'], ['Questa settimana', 'w']].concat([2, 3, 4].map(q => [q + ' ' + piuGiorni(k), 'n' + q]), blocca ? [] : [['Ogni ' + uno, 'o'], ['Sempre', 's']]);
  a.fai = () => { const x = v || a.sel, era = vale.n; if (x[0] === 'n') vale.n = n || +x.slice(1); try { fn(x[0]); } finally { vale.n = era; } prCache = {}; };
  return a;
}
const diData = k => PV.date[k] = PV.date[k] || {};
function togliPunto(k, id, v) {
  if (BASE(v)) return togliBase(k, id, v);
  for (const g of conPunto(k, id, v)) { const d = diData(g); if ((d.agg || []).some(x => x.id === id)) d.agg = d.agg.filter(x => x.id !== id); else (d.via = d.via || []).push(id); }
}
function cambiaUno(k, id, c) {
  const d = diData(k), a = (d.agg || []).find(x => x.id === id); if (a) Object.assign(a, c); else { d.cam = d.cam || {}; d.cam[id] = Object.assign(d.cam[id] || {}, c); }
}
/* le righe cambiate in un giorno si riportano sugli altri senza perdere quelle che ha solo quel giorno */
function cambiaPunto(k, id, c, v) {
  if (BASE(v)) return cambiaBase(k, id, c, v);
  const era = c.nota != null ? righeP(k, id) : null, ora = era && c.nota.split('\n').filter(Boolean), via = era && era.filter(r => !ora.includes(r)), nuove = era && ora.filter(r => !era.includes(r));
  for (const d of conPunto(k, id, v)) {
    if (!era || d === k) { cambiaUno(d, id, c); continue; }
    const r = righeP(d, id); let i = 0; const q = r.map(x => via.includes(x) ? nuove[i++] : x).filter(x => x != null); cambiaUno(d, id, Object.assign({}, c, { nota: q.concat(nuove.slice(i).filter(x => !q.includes(x))).join('\n') }));
  }
}
/* ---- «sempre»: il cambio va nella Routine fissa. 's' dove il punto era uguale a quello di quel giorno, 't' tutti i giorni,
   'o' ogni quel giorno della settimana. Vale anche per la seconda versione; un cambio a mano di oggi o dei giorni dopo lascia
   il posto alla base ---- */
const BASE = v => v === 's' || v === 'o' || v === 't', righeB = x => (x.nota || '').split('\n').filter(Boolean);
const tuttiB = () => settimanaDaScrivere().sess.concat(PV.gioWC), dopoOggi = (id, gg, fn) => { for (const d in PV.date) if (d >= oggiK() && gg.has(wdDi(d))) fn(PV.date[d], d); };
function fineBase() { const w = settimanaDaScrivere(); tstore.routine.week = validWeek(w) || w; settimanaCambiata(); prCache = {}; }
function nuovoBase(k, o, v, id) {
  id = id || newId(); const gg = v === 'o' ? [wdDi(k)] : [0, 1, 2, 3, 4, 5, 6], a = o.a > o.da ? o.a : o.da; PV.dal[id] = PV.dal[id] || oggiK();
  const nu = d => ({ id: newId(), tid: id, day: d, da: o.da, a: a, t: o.t, cat: '', nota: o.nota || '', linea: a === o.da, group: gg.length > 1 ? 'g-' + id : '', g: null });
  for (const d of gg) { settimanaDaScrivere().sess.push(nu(d)); if (PV.ver[d]) PV.gioWC.push(nu(d)); } fineBase();
}
function cambiaBase(k, id, c, v) {
  const l0 = routineFor(k), i = l0.findIndex(x => x.id === id), t = l0[i], wd = wdDi(k); if (!t) return;
  const du = t.linea ? 0 : fineTappa(l0, i) - t.da, era = c.nota != null ? righeP(k, id) : null, ora = era && c.nota.split('\n').filter(Boolean), via = era && era.filter(r => !ora.includes(r)), nuove = era && ora.filter(r => !era.includes(r));
  const l = tuttiB().filter(x => idS(x) === id && (v !== 'o' || x.day === wd));
  if (!l.length) {                       /* un punto che stava solo in quel giorno entra nella base */
    const g = (diData(k).agg || []).find(x => x.id === id); if (!g) return; const o = Object.assign({}, g, c);
    for (const d in PV.date) if (d >= oggiK() && PV.date[d].agg) PV.date[d].agg = PV.date[d].agg.filter(x => x.id !== id); return nuovoBase(k, o, v, id);
  }
  const io = l.find(x => x.day === wd && PV.gioWC.includes(x) === haWC(k)) || l.find(x => x.day === wd) || l[0], da0 = io.da, a0 = io.a, tempo = c.da != null || c.a != null, sua = c.da != null && du > 0 && c.a - c.da === du, toccati = new Set();
  for (const x of l) {
    if (tempo && (v !== 's' || (x.da === da0 && (c.da != null || x.a === a0)))) {
      const d = x.a - x.da; toccati.add(x.day);
      if (c.da != null) { x.da = c.da; if (c.linea || !(c.a > c.da)) { x.linea = true; x.a = c.da; } else { x.a = sua && !x.linea ? Math.min(1439, c.da + d) : c.a; x.linea = false; } } else if (c.a > x.da) { x.a = c.a; x.linea = false; }
    }
    if (c.t) { x.t = c.t; toccati.add(x.day); }
    if (era) { let n = 0; const r = righeB(x).map(q => (via.includes(q) ? nuove[n++] : q)).filter(q => q != null); x.nota = r.concat(nuove.slice(n).filter(q => !r.includes(q))).join('\n'); toccati.add(x.day); }
  }
  dopoOggi(id, toccati, d => { const y = d.cam && d.cam[id]; if (!y) return; for (const n of ['t', 'nota']) if (c[n] != null) delete y[n]; if (tempo) for (const n of ['da', 'a', 'linea']) delete y[n]; if (!Object.keys(y).length) delete d.cam[id]; });
  fineBase();
}
function togliBase(k, id, v) {
  const wd = wdDi(k), via = x => !(idS(x) === id && (v !== 'o' || x.day === wd)), w = settimanaDaScrivere(); w.sess = w.sess.filter(via); PV.gioWC = PV.gioWC.filter(via);
  dopoOggi(id, new Set(v === 'o' ? [wd] : [0, 1, 2, 3, 4, 5, 6]), d => { if (d.cam) delete d.cam[id]; if (d.agg) d.agg = d.agg.filter(x => x.id !== id); }); fineBase();
}
/* la nota scritta nella routine, senza la riga del report che si aggiunge da sola */
const righeP = (k, id) => (puntoDi(k, id).nota || '').split('\n').filter(x => x && !(x === REPORT && repRiga(k)));

const SOLO_GG = new RegExp('^(?:(?:e|il|la|di|per|ogni|sempre|da ora in poi|d\'ora in poi|tutti i giorni|questa settimana|,|' + GG.join('|') + ')§?\\s*)+$', 'i');
/* «…, cena alle 21», «… e niente workout», «… e incontro con Mario alle 15»: parlano d'altro, sono un pezzo a parte */
const PUNTOORA = '(?:(?:la|il)\\s+)?(?:' + ALIAS.map(a => a[1]).join('|') + ')\\s+(?:dall|all)[ea]\\s+\\d', EVORA = '(?:un\\s+)?(?:incontro|appuntamento|call|riunione)(?![a-zà-ú])[^,;.\\n]*?\\sall[ea]\\s+\\d', NIENTE = '(?:niente|senza)\\s';
const ALTRO = new RegExp('(?:\\s*,\\s*(?:e\\s+)?|\\s+e\\s+)(?=' + PUNTOORA + '|' + EVORA + '|' + NIENTE + ')', 'gi');
function spezza(s) {
  s = s.replace(ALTRO, '\n');
  /* «nella golden hour metti X»: il punto e il verbo restano insieme */
  s = s.replace(new RegExp('(' + RIP.source + ')\\s+(?:metti(?:ci)?|aggiungi|inserisci)\\s+', 'ig'), '$1: ');
  return s.split(/[;\n]+|\.\s+|(?<!\b(?:la|una|le))[,\s]+(?:e\s+)?(?:poi\s+)?(?=(?:aggiungi|inserisci|metti|togli|elimina|cancella|sposta|cambia|modifica|sostituisci|segna(?:mi)?|rimuovi|salta|rinomina|spunta|rimetti|riporta)\s)/i).map(x => x.trim().replace(/[.,]$/, '')).filter(x => x && !/^(e|poi|ok|guarda)$/i.test(x))
    /* «lunedì e giovedì» da solo va col pezzo dopo */
    .reduce((a, x) => { if (a.length && (SOLO_GG.test(a[a.length - 1]) || /^(?:nell[ao]|per l[ao])\s+preparazione\b/i.test(a[a.length - 1]))) a[a.length - 1] += ' ' + x; else a.push(x); return a; }, []);
}
const VERBO = /^(?:e\s+|poi\s+|ok\s+|guarda\s+|allora\s+)*/i;
const NG = '((?:luned[iì]|marted[iì]|mercoled[iì]|gioved[iì]|venerd[iì]|sabat[oi]|domenic(?:a|he))(?![a-zà-ú])§?)';
const piani = s => s.replace(new RegExp('\\bper\\s+(?:i\\s+|le\\s+)?(?:prossim[ie]\\s+)?(\\d{1,2}|due|tre|quattro|cinque|sei|sette|otto)\\s+' + NG, 'gi'), '$2 per $1 settimane').replace(new RegExp('\\b(?:tutt[ie]\\s+)?(?:i|le)\\s+' + NG, 'gi'), 'ogni $1').replace(/(ogni\s+)?\bsabati\b/gi, 'ogni sabato').replace(/(ogni\s+)?\bdomeniche\b/gi, 'ogni domenica');
/* «lunedì e giovedì sposta il workout alle 13»: un cambio per ogni giorno detto */
const PIUGG = new RegExp('((?:(?:il|di|al|ogni|per|la)\\s+)*)' + NG + '(?:\\s*(?:,|e)\\s*(?:(?:il|di|al|ogni|la)\\s+)?' + NG + ')+', 'i');
const RESTO = /(?<![a-zà-ú])(?:l[aeo]|il|i|gli|l'|è|e'|va|a|da|e|si\s+fa|facci(?:o|amo)|fai|fammi|comincia|inizia|parte|metti(?:l[ao]|mi)?|sposta(?:l[ao])?|anticipa|posticipa|solo|per|poi|ora|invece|voglio|sarà)(?![a-zà-ú])/gi;
/* una cosa da fare: comincia con un verbo all'infinito */
const COSA = /^(?:devo |dobbiamo |bisogna |ricordami di |ricordarmi di |ricordati di )?[a-zà-ú]{2,}(?:[aei]re|[aei]r(?:si|mi|lo|la|li|le|gli|ci)|rre)(?![a-zà-ú?])/i, RICORDA = /^(?:bisogna|ricordami di|ricordarmi di|ricordati di)\s+/i;
function capisci(frase, ctx) { const era = inBase; inBase = !!ctx.base; try { return capisci_(piani(frase), ctx); } finally { inBase = era; } }
/* il primo giorno, da oggi, in cui c'e' quel punto */
const dovE = id => [0, 1, 2, 3, 4, 5, 6].map(n => kPiu(oggiK(), n)).find(d => puntoDi(d, id));
const nonCe = (k, p) => { const d = dovE(p.id), n = maiu(p.m.replace(/^(?:(?:nell[ao]|nel|in|all[ao]|al|dall[ao]|dal|per|l[ao]|il|i)\s+|(?:nell|all|dall|l)'\s*)/i, '')); return ko(n + (d ? ': ' + quandoP(k) + ' non c\'è. C\'è ' + quandoP(d) : ': non c\'è nella tua routine')); };
function capisci_(frase, ctx) {
  const out = []; let kD = ctx.k || null, detto = !!ctx.k && ctx.tipo !== 'punto', tolti = [], parole_ = '';
  out.push = (...v) => { for (const a of v) if ((a.ko || a.scelte) && !a.torna) a.torna = parole_; return Array.prototype.push.apply(out, v); };   /* le parole di un dubbio, col loro giorno */
  const pezzi = spezza(frase); for (let q = 0; q < pezzi.length; q++) {
    let s = pezzi[q]; parole_ = s.replace(/§/g, ''); { const z = togliTask(ctx, s.replace(/§/g, ''), { certo: true, k: kD && detto && !giornoIn(s) ? kD : null }); if (z) { out.push(...z); continue; } } if (!ctx.solo) { const p = azApp(s, ctx); if (p) { out.push(...[].concat(p)); continue; } }
    { const p = !(/wing\s*ch[uo]n/i.test(s) && ctx.tipo !== 'workout') && azPiano(s, ctx); if (p) { out.push(p); continue; } }
    { const m = PIUGG.exec(s); if (m) { pezzi.splice(q + 1, 0, ...m[0].match(new RegExp(NG, 'gi')).map(d => s.replace(m[0], (m[1] || '') + d))); continue; } }
    const s0 = s, g = giornoIn(s); if (g) { kD = g.k; detto = true; s = s.replace(g.m, ' ').replace(/^[\s,]+/, '').trim(); } else if (kD && detto && kD !== ctx.k) parole_ = giornoF(kD) + ' ' + parole_;
    /* «sempre» e «questa settimana» valgono per il pezzo in cui sono detti; se quel pezzo non dice quando, per tutta la frase */
    const cosa = TEMPO.test(s0) || PERSEMPRE.test(s0) || g ? s0 : frase, c = s.replace(VERBO, '').replace(/^(?:sempre|da ora in poi|d'ora in poi|da qui in poi|tutti i giorni|ogni giorno|(?:per )?(?:tutta )?questa settimana|ogni)(?=[\s,])[\s,:]*/i, ''), ore = oreIn(c); let k = kD || oggiK(), P = puntiIn(c, k), m;
    if (!c) continue;
    if (/\breport\b/i.test(c) && !ctx.solo && !inBase) { const r = P.filter(p => puntoDi(k, p.id)).reduce((a, p) => a.replace(p.m, ' '), ore ? c.replace(ore.m, ' ') : c).replace(/\s+(?:(?:lo|li)\s+(?:faccio|mando|preparo)|a|al|per)\s*$/i, ' ').replace(/[\s,.:]+/g, ' ').trim(), a = eReport(r) || ((g || ore || P.length) && REPDI.test(r)) ? azReport(g || (detto && kD) ? k : null, (P.find(p => puntoDi(k, p.id)) || {}).id, ore) : null; if (a) { out.push(a); continue; } }
    /* la Routine fissa: se il punto oggi non c'e' si guarda il primo giorno che ce l'ha */
    if (!g && (inBase || PERSEMPRE.test(cosa))) { if (!P.length) { const j = [1, 2, 3, 4, 5, 6].map(n => kPiu(oggiK(), n)).find(d => puntiIn(c, d).length); if (j) { k = j; P = puntiIn(c, k); } } if (P.length && !P.some(p => puntoDi(k, p.id))) k = dovE(P[0].id) || k; }
    if (!P.length && (m = /(?:\b(?:il|al|nel)\s+|\bl')?\b(?:workout|allenamento)\b/i.exec(c)) && (ore || /^(?:togli|elimina|cancella|rimuovi|salta|sposta|anticipa|posticipa|niente|senza|non)\b/i.test(c)) && !(ctx.tipo === 'workout' && ctx.solo)) { const w = routineFor(k).filter(t => t.slot != null && t.id !== 'wc');
      if (w.length === 1) P = [{ id: w[0].id, i: m.index, f: m.index + m[0].length, m: m[0] }]; else if (w.length) { const a = { txt: 'Quale workout?', sel: null, scelte: w.map(t => [nomeTappa(t), t.id]) }, z = ALIAS.find(x => x[0] === w[0].id) && c; a.fai = () => { for (const y of capisci_(z.replace(m[0], a.sel === w[0].id ? 'il primo workout' : 'il secondo workout'), Object.assign({}, ctx, { k: k, tipo: 'centrale' }))) if (pronta(y)) y.fai(); }; out.push(a); continue; } }
    /* giovedi': wing chun si' o no */
    if (/wing\s*ch[uo]n/i.test(c) && new Date(k + 'T00:00:00').getDay() === 4 && PV.ver[4] && !/^(sposta|aggiungi)/i.test(c)) {
      const si = !/\b(non|no|niente|senza|togli|elimina|salta)\b/i.test(c);
      out.push({ txt: lungo(k) + ': ' + (si ? 'con' : 'senza') + ' Wing Chun', fai: () => giovediWC(k, si) }); continue;
    }
    /* calendario */
    if (/\b(incontro|appuntamento|chiamata|call|riunione|visita)\b/i.test(c) && (/^(aggiungi|segna|metti|inserisci|ho|c'è)/i.test(c) || ore) && !/\btask\b/i.test(c)) {
      const t = pul((ore ? c.replace(ore.m, ' ') : c).replace(/\b(sul|nel|al) calendario\b/i, ' ').replace(/\s+/g, ' '));
      if (!detto) { out.push(ko('«' + t + '»: che giorno?')); continue; }
      if (!ore) { out.push(ko('«' + t + '»: a che ora?')); continue; }
      const f = ore.a || ore.da + 60, h = n => pad(Math.floor(n / 60)) + ':' + pad(n % 60);
      out.push({ txt: 'Calendario: ' + t + ', ' + quandoP(k) + ' alle ' + oraDa(ore.da) + (ore.a ? '' : ' (durata non detta: un\'ora)'), fai: () => { PV.eventi.push({ k: k, id: newId(), title: t, start: k + 'T' + h(ore.da), end: k + 'T' + h(Math.min(1439, f)) }); caricaEventi(); } }); continue;
    }
    /* sono a una cena per tutto questo tempo */
    if ((m = /\b(?:che )?(?:sono|sar[oò]|vado|sto)\s+(?:a|al|alla|in|ad|da|fuori)?\s*(.+)/i.exec(c)) && !/^(sposta|cambia)/i.test(c)) {
      const t = pul((ore ? m[1].replace(ore.m, '') : m[1]).replace(/\bper tutto (?:questo|quel) tempo\b.*/i, '').replace(/^un[ao]?\s+/i, ''));
      let da, a; if (ore) { da = ore.da; a = ore.a || da + 60; } else if (tolti.length) { const l = routineFor(k), x = tolti.map(i => l.findIndex(z => z.id === i)); da = Math.min(...x.map(i => l[i].da)); a = Math.max(...x.map(i => fineTappa(l, i))); }
      if (da == null) { out.push(ko('«' + t + '»: da che ora a che ora?')); continue; }
      out.push(azCambio('Nuovo punto: ' + t + ', ' + oraDa(da) + '–' + oraDa(a), k, true, '', () => { const d = diData(k); (d.agg = d.agg || []).push({ id: newId(), da: da, a: a, t: t, g: null, linea: false }); })); continue;
    }
    /* workout: riga di una scheda */
    const wk = azWorkout(c, ctx); if (wk) { out.push(wk); continue; }
    if (ctx.solo) { out.push(ko('Non ho trovato l\'esercizio o la scheda: «' + c + '»')); continue; }
    /* «domani alle 15 chiamare Mario»: prima l'ora, poi la cosa da fare */
    if (ore && !P.length && !/\?$/.test(s0)) {
      const v = conOre(c).split(/(?:,\s*(?:e\s+|poi\s+)*|\s+e\s+(?:poi\s+)?)(?=(?:all[ea]|dall[ea]|ore)\s+(?:ore\s+)?\d)/i).map(x => { const o = oreIn(x), r = o && x.trim().startsWith(o.m) ? x.replace(o.m, ' ').replace(/^[\s,:]+/, '').trim() : ''; return COSA.test(r) ? [r.replace(RICORDA, ''), o] : null; });
      if (v.every(Boolean)) { for (const [r, o] of v) { const a = detto ? azTask(r + ' ' + o.m.trim(), k, null) : ko('«' + maiu(r) + '» alle ' + oraDa(o.da) + ': che giorno?'); if (a) out.push(a); } continue; }
    }
    /* cambi al punto aperto (o nominato): ora, durata, nome, via */
    const qui = ctx.tipo === 'punto' && !P.length ? ctx.id : P.length === 1 && puntoDi(k, P[0].id) ? P[0].id : null;
    if (qui && puntoDi(k, qui)) {
      const l = routineFor(k), i = l.findIndex(x => x.id === qui), n = nomeP(k, qui), du = l[i].linea ? 0 : fineTappa(l, i) - l[i].da;
      /* «la cena alle 21», «golden hour dalle 8 alle 11» */
      if (P.length === 1 && ore && !/[a-zà-ú0-9]/i.test(c.replace(P[0].m, ' ').replace(ore.m, ' ').replace(TEMPO, ' ').replace(PERSEMPRE, ' ').replace(RESTO, ' '))) { out.push(azCambio(n + (ore.a ? ' ' + oraDa(ore.da) + '–' + oraDa(ore.a) : ' alle ' + oraDa(ore.da)), k, detto, cosa, f => cambiaPunto(k, qui, { da: ore.da, a: ore.a || ore.da + du }, f))); continue; }
      if ((m = new RegExp('^(?!dall)(?:.*?\\b)?(?:fino|finisc\\w*|allunga\\w*|accorcia\\w*)\\b.*?\\ball[ea]\\s+' + ORA, 'i').exec(c)) && !l[i].linea) {
        const a = minu(m[1], m[2], m[3], true); out.push(a > l[i].da ? azCambio(n + ' fino alle ' + oraDa(a), k, detto, cosa, f => cambiaPunto(k, qui, { a: a }, f)) : ko(n + ' comincia alle ' + oraDa(l[i].da) + ': non può finire alle ' + oraDa(a))); continue;
      }
      if (ctx.tipo === 'punto' && !P.length && ore && /^(?:sposta\w*|metti\w*|fall[oa]|dall|all|ore|inizia|comincia)/i.test(c)) { out.push(azCambio(n + (ore.a ? ' ' + oraDa(ore.da) + '–' + oraDa(ore.a) : ' alle ' + oraDa(ore.da)), k, detto, cosa, f => cambiaPunto(k, qui, { da: ore.da, a: ore.a || ore.da + du }, f))); continue; }
      if (ctx.tipo === 'punto' && !P.length && /^(?:(?:togli|elimina|salta)(?:l[oa])?(?: (?:questo|il) punto)?|non (?:si fa|l[oa] faccio|c'è))$/i.test(c)) { out.push(azCambio('Tolgo il punto ' + n, k, detto, cosa, f => togliPunto(k, qui, f))); continue; }
      if (ctx.tipo === 'punto' && (m = /^(?:chiamal[oa]|rinominal[oa](?: in)?|cambia (?:il )?nome in)\s+(.+)/i.exec(c))) { const nu = pul(m[1]); out.push(azCambio('«' + n + '» diventa «' + nu + '»', k, detto, cosa, f => cambiaPunto(k, qui, { t: nu }, f))); continue; }
    }
    /* togliere */
    if ((m = /^(?:togli|elimina|cancella|salta|rimuovi)\s+(.+)/i.exec(c)) || (m = /^(.+?)\s+non (?:si fa|c'è|lo faccio|la faccio)/i.exec(c)) || (m = /^(?:non (?:si fa|c'è|faccio|ho)|niente|senza)\s+(.+)/i.exec(c))) {
      const fr = P.find(p => /^(dall|dal|nell|nel)/i.test(p.m)) || (ctx.tipo === 'punto' && !P.length ? { id: ctx.id, i: c.length } : null);
      if (fr && puntoDi(k, fr.id)) {
        const q = pul(m[1].slice(0, Math.max(0, fr.i - (c.length - m[1].length)))) || pul(m[1]), r = righeP(k, fr.id).map(x => [simile(x, q), x]).sort((a, b) => b[0] - a[0])[0];
        if (r && r[0] >= .5) { out.push(azCambio('Tolgo «' + r[1] + '» da ' + nomeP(k, fr.id), k, detto, cosa, f => cambiaPunto(k, fr.id, { nota: righeP(k, fr.id).filter(x => x !== r[1]).join('\n') }, f))); continue; }
      }
      const T = oggettoTogli(s0) || { q: m[1], lv: true };
      /* «togli X dalla Golden Hour»: X, mai tutta la sessione */
      { const da = P.find(p => /^(?:dall?|nell?)/i.test(p.m) && puntoDi(k, p.id) && lavoro(puntoDi(k, p.id))); if (da && parole(m[1].replace(da.m, ' ')).length) { out.push(...(togliTask(ctx, s0, Object.assign({ k: detto && kD && !g ? kD : null }, T)) || [ko('Non trovo la task «' + pul(m[1].replace(da.m, ' ')) + '»')])); continue; } }
      const l = P.filter(p => puntoDi(k, p.id));
      if (l.length) { for (const p of l) { tolti.push(p.id); out.push(azCambio('Tolgo il punto ' + nomeP(k, p.id), k, detto, cosa, f => togliPunto(k, p.id, f))); } continue; }
      { const z = togliTask(ctx, s0, Object.assign({ k: detto && kD && !g ? kD : null }, T)); if (z && z.some(a => !a.ko || !/^Non trovo/.test(a.txt))) { out.push(...z); continue; } }
      out.push(P.length ? nonCe(k, P[0]) : ko('Non trovo cosa togliere: «' + m[1] + '»')); continue;
    }
    /* spostare: una task in un punto, o un punto a un'altra ora */
    if ((m = /^sposta\s+(.+)/i.exec(c))) {
      const dest = P.length ? P[P.length - 1] : null, t = trovaTask(dest && dest.i > 8 ? c.slice(6, dest.i) : m[1]);
      if (t && !(ore && dest)) {
        const kk = detto ? k : t.giorno || oggiK(), lk = routineFor(kk), suo = ore && !dest && lk.find((y, j) => lavoro(y) && y.da <= ore.da && ore.da < fineTappa(lk, j)), p = suo || (dest && puntoDi(kk, dest.id)), a = { txt: 'Sposto «' + t.nome + '» → ' + (p ? nomeTappa(p) + ', ' : '') + quandoP(kk) + (suo ? ' alle ' + oraDa(ore.da) : '') };
        if (!canSchedule(kk)) { out.push(fuori(t.nome, kk)); continue; }
        if (!p || !lavoro(p)) { a.kk = kk; a.txt += ', in quale punto?'; a.scelte = routineFor(kk).filter(lavoro).map(x => [nomeTappa(x), x.id]); }
        a.fai = () => { togliSpunte(t); const x = findTask(t.id); x.giorno = kk; x.gws = [puntoDi(kk, a.scelte ? a.sel : p.id).gws]; delete x.fatta; if (suo) PV.orari[x.id] = ore.a > ore.da ? { da: ore.da, a: ore.a } : { da: ore.da }; else if (kk !== t.giorno) delete PV.orari[x.id]; }; out.push(a); continue;
      }
      if (dest && ore && puntoDi(k, dest.id)) {
        const l = routineFor(k), i = l.findIndex(x => x.id === dest.id), du = l[i].linea ? 0 : fineTappa(l, i) - l[i].da;
        out.push(azCambio(nomeP(k, dest.id) + ' alle ' + oraDa(ore.da), k, detto, cosa, f => cambiaPunto(k, dest.id, { da: ore.da, a: ore.a || ore.da + du }, f))); continue;
      }
      out.push(dest && ore && !puntoDi(k, dest.id) ? nonCe(k, dest) : ko('Non trovo cosa spostare, o dove: «' + m[1] + '»')); continue;
    }
    /* cambiare un elemento o il nome di un punto */
    if ((m = /^(?:cambia|sostituisci|modifica|rinomina|chiama)\s+(.+?)\s+(?:con|in)\s+(.+)/i.exec(c))) {
      m[2] = m[2].replace(TEMPO, ' ').replace(PERSEMPRE, ' ').replace(/[\s,]+(?:solo|per)?\s*$/i, '');
      const dove = ctx.tipo === 'punto' ? [ctx.id] : routineFor(k).filter(t => !lavoro(t) && t.nota).map(t => t.id); let b = [0];
      for (const id of dove) for (const r of righeP(k, id)) { const v = simile(r, m[1]); if (v > b[0]) b = [v, id, r]; }
      if (b[0] >= .5) { const nu = pul(m[2]); out.push(azCambio(nomeP(k, b[1]) + ': «' + b[2] + '» diventa «' + nu + '»', k, detto, cosa, f => cambiaPunto(k, b[1], { nota: righeP(k, b[1]).map(x => x === b[2] ? nu : x).join('\n') }, f))); continue; }
      const tt = !(P.length && !parole(m[1].replace(P[0].m, ' ')).length) && trovaTask(m[1].replace(/^(?:la |il )?(?:nome (?:a|al|alla|di|della) )?(?:la )?task\s+/i, '')); if (tt) { const nu = pul(m[2]); out.push({ txt: '«' + tt.nome + '» diventa «' + nu + '»', fai: () => { const x = findTask(tt.id); if (x) x.nome = nu; } }); continue; }
      if (P.length && puntoDi(k, P[0].id)) { const nu = pul(m[2]); out.push(azCambio('«' + nomeP(k, P[0].id) + '» diventa «' + nu + '»', k, detto, cosa, f => cambiaPunto(k, P[0].id, { t: nu }, f))); continue; }
      out.push(ko('Non trovo «' + m[1] + '»')); continue;
    }
    /* aggiungere un elemento a una routine, o un punto nuovo */
    const rou = P.find(p => { const t = puntoDi(k, p.id); return t && !lavoro(t); }) || (ctx.tipo === 'punto' && !P.length ? { id: ctx.id, m: '' } : null);
    const nudo = x => pul(x.replace(TEMPO, ' ').replace(PERSEMPRE, ' ').replace(/\s+/g, ' ').replace(/^\s*(?:un[ao]?|nuov[oa])\s+/i, '')), nuovoP = (t, o, li, sì) => { if (o.da >= 720 && o.da < 1140 && /svegli|mattin|alba|colazion/i.test(c)) o = { da: o.da - 720, a: o.a ? (o.a >= 720 ? o.a - 720 : o.a) : 0 };
      return azCambio((li ? 'Nuova linea: ' : 'Nuovo punto: ') + t + ', ' + oraDa(o.da) + (!li && o.a > o.da ? '–' + oraDa(o.a) : ''), k, sì, cosa, f => nuovoPunto(k, t, o.da, li ? o.da : o.a > o.da ? o.a : o.da + 30, f)); };
    if ((m = /^(?:aggiungi|inserisci|metti|crea)\s+(?:un[ao]?\s+|il\s+|la\s+)?(?:nuov[oa]\s+)?(punto|linea)\s+(?:chiamat[oa]\s+|di nome\s+)?(.+)/i.exec(c))) {
      const li = /linea/i.test(m[1]), t = nudo(ore ? m[2].replace(ore.m, ' ') : m[2]); out.push(ore ? nuovoP(t, ore, li, detto) : ko((li ? 'La linea' : 'Il punto') + ' «' + t + '»: a che ora?')); continue;
    }
    /* «aggiungi una passeggiata dalle 15 alle 16»: dentro una sessione e' una task con l'orario; fuori, o nell'editor, un punto nuovo */
    if (ore && !P.length && !/\btask\b/i.test(c) && /^(?:aggiungi|inserisci|metti|crea|segna)/i.test(c)) {
      const v = voci(conOre(c)), l = routineFor(k); if (v.length && v.every(x => oreIn(x))) { for (const x of v) { const o = oreIn(x), i = ctx.base || ctx.ed ? -1 : l.findIndex((y, j) => lavoro(y) && y.da <= o.da && o.da < fineTappa(l, j) && (o.a || 0) <= fineTappa(l, j)); out.push(i >= 0 ? azTask(x, k, l[i].id) : nuovoP(nudo(x.replace(o.m, ' ')), o, false, detto || !ctx.base)); } continue; }
    }
    if (rou && (/^(aggiungi|inserisci|metti)/i.test(c) || (rou.i === 0 && c[rou.f] === ':'))) {
      const t = pul(c.replace(rou.m, ' ').replace(/^\s*(?::|aggiungi|inserisci|metti)\s*/i, '').replace(TEMPO, ' ').replace(PERSEMPRE, ' ')); out.push(azCambio('Aggiungo «' + t + '» a ' + nomeP(k, rou.id), k, detto, cosa, f => cambiaPunto(k, rou.id, { nota: righeP(k, rou.id).concat(t).join('\n') }, f))); continue;
    }
    if (/^(aggiungi|inserisci|metti|segna|crea)|\btask\b/i.test(c) || P.length) { const e = elencoTask(c, detto ? k : P.some(p => { const t = puntoDi(k, p.id); return t && lavoro(t); }) ? k : null); if (e.length) { out.push(...e); continue; } }
    /* una cosa da fare detta e basta: «chiamare Luca domani» */
    if (COSA.test(c) && !/\?$/.test(s0)) { const e = elencoTask(c.replace(RICORDA, ''), detto ? k : null); if (e.length) { out.push(...e); continue; } }
    out.push(ko('Non ho capito: «' + s + '»'));
  }
  return out;
}
/* ---- «togli X» detto a parole, ovunque: la stessa regola del rapporto (28 dicembre 2026) ----
   «Togli» la leva dalla sessione e non elimina mai; si elimina solo con «cancella», «elimina», «non serve più» o «togli dalla pool».
   Se sta in piu' posti vale quella di oggi, se no si sceglie. Con `certo` risponde solo se quella task c'e' davvero e la frase non parla
   d'altro (un punto, un cliente, una storia…): torna le azioni, o null */
const TOGLI_V = '(?:tog(?:li|lli|le|gli|i)|tolgi|tolgo|lev[ao]|rimuov[io])(?:mi)?', ELIMINA_V = '(?:canc?ell[ao]|elimm?in[ao])(?:mi)?', PRE_V = '^(?:(?:e|poi|ok|allora|guarda|senti|per\\s+favore|puoi|mi|ora|adesso|quindi|anche|no|anzi)[\\s,]+)*';
const ALTRO_T = /(?<![a-zà-ú])(?:red\s*-?\s*lines?|line[ae]\s+ross[ae]|weekly|(?:report|rapporto)\s+settimanale|spunta|storia|storie|cliente|clienti|pasto|dieta|scheda|schede|esercizi[oa]?|preparazione|workout|allenamento|titolo|importanza|priorit[aà]|orari[oa]|integrator[ei]|supplements?|colore|tema|med|appuntamento|impegno)(?![a-zà-ú])/i;
const oggettoTogli = s => { let m; const c = s.trim().replace(/[\s.!?]+$/, '').replace(/[\s,]+(?:per favore|grazie)$/i, '').replace(/^(?:mi\s+)?(?:puoi|potresti)\s+(?:mi\s+)?(?:(togliere|levare|rimuovere)|cancellare|eliminare)(?:mi)?\s+/i, (_, t) => (t ? 'togli ' : 'cancella ')).replace(/\s+dalla\s+(?:mia\s+)?giornata(?=\s+di\s|$)/i, ''), P = x => x.replace(/^\s*(?:pure\s+|anche\s+)?(?:(?:la|le|una|il|i|gli|lo|quella|questa)\s+)?task\s+(?:(?:chiamata|che\s+si\s+chiama|di|del|della)\s+)?/i, '');
  if (/(?<![a-zà-ú])non\s+(?:mi\s+|l[aoei]\s+)?(?:tog|tolg|lev|rimuov|cancell|elimin)/i.test(c)) return null;
  if ((m = new RegExp(PRE_V + '(?:(' + TOGLI_V + ')|' + ELIMINA_V + ')(?:\\s+via)?\\s+(.+)$', 'i').exec(c))) return { q: P(m[2]), lv: !!m[1], task: /(?<![a-zà-ú])task(?![a-zà-ú])/i.test(m[2]) };
  if ((m = /^(.+?)[\s,:]+(?:(tog(?:li|lli)l[aoei]|lev(?:a|o)l[aoei]|rimuovil[aoei])|cancellal[aoei]|eliminal[aoei])(?:\s+(.+))?$/i.exec(c))) return { q: P(m[1] + ' ' + (m[3] || '')), lv: !!m[2] };
  if ((m = /^(.+?)[\s,]+non\s+(?:mi\s+|ci\s+)?serv\w*\s+più(?:\s+(.+))?$/i.exec(c)) || (m = /^non\s+(?:mi\s+|ci\s+)?serv\w*\s+più\s+(.+)$/i.exec(c))) return { q: P(m[1]), lv: false };
  return null; };
/* i posti dove sta quella task da oggi in poi: { x, g } per sessione, prima quelli ancora da fare */
const postiT = l => { const v = l.filter(x => x.giorno && x.giorno >= oggiK()).flatMap(x => gwsDi(x.gws).map(g => ({ x: x, g: g, on: !!dayChecks(x.giorno)[chiaveTask(x, g)] }))), f = v.filter(p => !p.on); return (f.length ? f : v).sort((a, b) => (a.x.giorno < b.x.giorno ? -1 : a.x.giorno > b.x.giorno ? 1 : 0)); };
const daDove = p => doveB([{ k: p.x.giorno, g: p.g }]), restaT = p => gwsDi(p.x.gws).some(g => g !== p.g) || serieDi(p.x.id).some(q => q !== p.x && q.giorno && q.giorno >= oggiK());
const viaPosto = (id, g) => { const y = findTask(id); if (!y || !y.giorno) return; const l = routineFor(y.giorno), j = l.findIndex(t => t.gws === g); if (j >= 0) viaDaSess(id, l, j); else FAI.pool(id); };
const eliminaT = id => { const x = findTask(id); if (!x) return; if (serieDi(id).length < 2) segnaCanc(x); togliSpunte(x); tstore.tasks = tstore.tasks.filter(y => y !== x); delete PV.orari[id]; delete PV.ordine[id]; delete PV.serie[id]; };
/* quale posto: quello di oggi, o del giorno aperto; se restano piu' posti si sceglie */
function levaDa(l, ctx) {
  let v = postiT(l); const nome = l[0].nome; if (!v.length) return ko('«' + nome + '» è già nella pool. Per eliminarla: «cancella ' + nome + '»');
  if (v.length > 1 && ctx.k && ctx.id) { const t = puntoDi(ctx.k, ctx.id), q = t && v.filter(p => p.x.giorno === ctx.k && p.g === t.gws); if (q && q.length) v = q; } for (const k of [ctx.k, oggiK()]) if (v.length > 1 && k) { const q = v.filter(p => p.x.giorno === k); if (q.length) v = q; }
  if (v.length > 1) { const a = { txt: 'Da dove tolgo «' + nome + '»?', sel: null, scelte: v.map(p => [daDove(p), p.x.id + '|' + p.g]), torna: 'togli ' + nome }; a.fai = () => { const [id, g] = a.sel.split('|'); viaPosto(id, +g); }; return a; }
  const p = v[0]; return { txt: 'Tolgo «' + nome + '» da ' + daDove(p) + (restaT(p) ? '' : ' → pool'), fai: () => viaPosto(p.x.id, p.g) };
}
/* le task con quel nome, anche detto a meta' o con una lettera sbagliata */
function taskDette(l, q, certo) {
  const uguali_ = x => l.filter(y => norma(y.nome) === norma(x.nome)), una = x => { const v = uguali_(x), g = new Set(v.map(y => y.cliente || '')); return g.size > 1 && clNel(q) ? v.filter(y => y.cliente === clNel(q)) : v; }; if (!parole(q).length && !norma(q)) return [];
  const prova = z => { const a = l.find(x => norma(x.nome) === norma(z)); if (a) return una(a); const b = taskCome(l, z); if (b) return una(b); const c = l.filter(x => coperte(z, x.nome) === parole(z).length && parole(z).length); return c.length && new Set(c.map(x => norma(x.nome))).size === 1 ? una(c[0]) : []; };
  let r = prova(q); if (r.length) return r; { const corta = q.split(/\s+(?:che|perch[eé]|visto|tanto|cos[iì]|per\s+ora|per\s+oggi|adesso|ora)(?![a-zà-ú])/i)[0]; if (corta !== q) { r = taskDette(l, corta, true); if (r.length) return r; } } const w = [...new Set(l.flatMap(x => norma(x.nome).split(' ')))].filter(x => x.length > 3), z = norma(q).split(' ').map(x => (x.length < 4 || w.includes(x) ? x : w.find(y => dista1(x, y)) || x)).join(' ');
  if (z !== norma(q)) { r = prova(z); if (r.length) return r; } if (certo) return []; const b = l.map(x => [simile(x.nome, q), x]).sort((x, y) => y[0] - x[0])[0]; return b && b[0] >= .6 ? una(b[1]) : [];
}
function togliTask(ctx, s, o) {
  o = o || {}; if (ctx.base || ctx.solo || ['rapporto', 'storie'].includes(ctx.tipo)) return null; const O = o.q != null ? o : oggettoTogli(s); if (!O || !O.q.trim()) return null; const vive = tstore.tasks.filter(x => !x.evento && !fattaMenu(x) && (!x.giorno || x.giorno >= oggiK()));
  const det = dettato(O.q), pool = POOL_R.test(det), lv = O.lv && !pool, esatta = vive.some(x => norma(x.nome) === norma(O.q)), pul_ = det.replace(POOL_R, ' ').replace(DAQUI_R, ' ').trim(); if (/(?<![a-zà-ú])(?:in|nella|alla)\s+pool\s*$/i.test(det)) return null;
  /* «togli X e mettila domani»: si sposta */
  const mv = /^(.+?)[\s,]+(?:e\s+)?(?:poi\s+)?(?:ri)?(?:mett(?:i|er)|porta(?:r)?|sposta(?:r)?)l[aoei]\s+(.+)$/i.exec(pul_), sorg = mv ? mv[1] : pul_, qui = ctx.k && ctx.id ? { k: ctx.k, id: ctx.id } : { k: '', id: '' };
  const d = esatta && !mv ? { sp: { kk: [], ss: [] }, resto: O.q } : dettoDove(sorg, null), daSess = !esatta && (z => { SESS_R.lastIndex = 0; let m; while ((m = SESS_R.exec(z))) if (/^\s*(?:e\s+)?(?:d(?:all?[ao]?|a)|nell?[ao]?|in)(?![a-zà-ú])/i.test(m[0])) { SESS_R.lastIndex = 0; return true; } return false; })(' ' + sorg + ' '), resto = d.resto.replace(/^[\s,]*(?:task|di|del|della)\s+/i, '').replace(/(?<![a-zà-ú])d(?:a|al|alla|all')\s*$/i, '').trim();
  if (!parole(resto).length && !norma(resto)) return null; const k1 = d.sp.kk[0] || (d.sp.ss.length ? ctx.k || o.k || oggiK() : o.k || null), detto = !!(d.sp.kk.length || d.sp.ss.length || o.k), s1 = d.sp.ss[0], t1 = s1 && ['gold', 'easy', 'num', 'nome'].includes(s1.s) ? sessDetta(k1, s1) : null;
  if (certo_() && !esatta) return null;
  function certo_() { if (!o.certo) return false; if (!O.task && ALTRO_T.test(O.q)) return true; const w = parole(resto), g = k1 && k1 >= oggiK() ? k1 : oggiK(); return !O.task && !daSess && routineFor(g).some(t => !vuoleRap(t) && w.length && coperte(resto, nomeTappa(t)) === w.length); }
  const nomi = (l => (l.length > 1 && l.every(q => taskDette(vive, q, true).length) ? l : [resto]))(resto.split(/\s*,\s*(?:e\s+)?|\s+e\s+/i).filter(x => x.trim())), out = [];
  for (const q of nomi) {
    const dove = detto && lv ? vive.filter(x => x.giorno === k1 && (!s1 || (t1 && gwsDi(x.gws).includes(t1.gws)))) : pool ? vive.filter(x => !x.giorno) : detto ? vive.filter(x => x.giorno === k1 && (!t1 || gwsDi(x.gws).includes(t1.gws))) : vive; let l = taskDette(dove, q, o.certo);
    if (!l.length && pool) l = taskDette(vive, q, o.certo); if (!l.length && detto && !daSess && !d.sp.ss.length && o.k && !d.sp.kk.length) l = taskDette(vive, q, o.certo);
    if (!l.length) { const altrove = detto && taskDette(vive, q, true); if (altrove && altrove.length) { out.push(ko('«' + altrove[0].nome + '» non è ' + (s1 ? 'in ' + (t1 ? doveB([{ k: k1, g: t1.gws }]) : 'quella sessione') : quandoP(k1)))); continue; } if (o.certo) return null; if (daSess && t1) { const r = righeP(k1, t1.id).find(x => simile(x, q) >= .5); if (r) return null; } out.push(ko('Non trovo la task «' + q + '»')); continue; }
    if (mv) { const w = risolvi(dettoDove(mv[2], null).sp, qui), v = postiT(l), p = v.find(y => y.x.giorno === (ctx.k || oggiK())) || v[0], y = p ? p.x : l[0]; if (w.no || !w.dove.length && !w.pool) { out.push(ko('«' + y.nome + '»: ' + (w.no || 'dove la metto?'))); continue; } out.push({ txt: '«' + y.nome + '» → ' + doveB(w.dove), fai: () => { const z = findTask(y.id); if (!z) return; const g = p ? gwsDi(z.gws).filter(n => n !== p.g) : []; if (g.length) { setCheck(z.giorno, chiaveTask(z, p.g), false); z.gws = g; mettiDove(z, w.dove, true); } else mettiDove(z, w.dove, false); } }); continue; }
    if (lv) { if (t1 && detto) { const p = postiT(l).find(y => y.x.giorno === k1 && y.g === t1.gws) || { x: l[0], g: t1.gws }; out.push({ txt: 'Tolgo «' + p.x.nome + '» da ' + daDove(p) + (restaT(p) ? '' : ' → pool'), fai: () => viaPosto(p.x.id, p.g) }); } else out.push(levaDa(l, detto ? { k: k1 } : ctx)); continue; }
    /* eliminata: una sola; quella di oggi, o si sceglie fra due diverse con lo stesso nome */
    const v = postiT(l), oggi_ = v.filter(p => p.x.giorno === (ctx.k || oggiK())), c = pool ? l.filter(x => !x.giorno) : oggi_.length ? [...new Set(oggi_.map(p => p.x))] : l, u = (c.length ? c : l).slice().sort((a, b) => ((a.giorno || '9') < (b.giorno || '9') ? -1 : 1)).filter((x, i, w) => w.findIndex(y => (PV.serie[y.id] || y.id) === (PV.serie[x.id] || x.id)) === i);
    if (u.length > 1) { const a = { txt: 'Quale «' + u[0].nome + '» elimino?', sel: null, scelte: u.map(x => [[x.giorno ? daDove({ x: x, g: gwsDi(x.gws)[0] }) : 'pool', (CLIENTI.find(y => y.id === x.cliente) || {}).nome].filter(Boolean).join(' · '), x.id]), torna: s }; a.fai = () => eliminaT(a.sel); out.push(a); } else out.push({ txt: 'Elimino la task: ' + u[0].nome, fai: () => eliminaT(u[0].id) });
  }
  return out.length ? out : null;
}
/* tutta la frase e' un «togli» che si capisce da sola: non serve Claude */
const soloTogli = (ctx, t) => { if (!ctx || /\n/.test(t.trim()) || t.length > 200 || restaQui(ctx)) return null; const v = spezza(t); if (!v.length || !v.every(s => oggettoTogli(s))) return null; const r = v.map(s => togliTask(ctx, s, { certo: true })); return r.every(Boolean) ? r.flat() : null; };
/* Claude vuole togliere tutta una sessione, ma la frase dice «dalla…» e nomina una task che ci sta dentro: si toglie quella */
function daSessione(k, id, frase) {
  const t = puntoDi(k, id); if (!t || !lavoro(t) || !/(?<![a-zà-ú])d(?:all?[ao]?|a)\s+/i.test(frase)) return []; const l = tstore.tasks.filter(x => !x.evento && x.giorno === k && gwsDi(x.gws).includes(t.gws) && simile(x.nome, dettato(frase)) >= .6);
  return l.map(x => { const e = dettoPer(x.nome, frase) === 'e', p = { x: x, g: t.gws }; return e ? { txt: 'Elimino la task: ' + x.nome, fai: () => eliminaT(x.id) } : { txt: 'Tolgo «' + x.nome + '» da ' + daDove(p) + (restaT(p) ? '' : ' → pool'), fai: () => viaPosto(x.id, t.gws) }; });
}
/* cosa ha chiesto per quella task: 't' toglierla, 'e' eliminarla, 'n' non toccarla, '' non si capisce. Serve a ricontrollare Claude */
function dettoPer(nome, frase) {
  let st = '', r = '', nominata = false; const tutti = new Set(); for (const p of dettato(frase || '').split(/[.;,\n]+|\s+e\s+|\s+ma\s+|\s+poi\s+/i)) { if (!p.trim()) continue; const to = /(?<![a-zà-ú])(?:tog(?:li|lli|gli|i)|tolg|tolt|lev[aoi]|rimuov)/i.test(p); if (NONTOGLI_R.test(p)) st = 'n'; else if (POOL_R.test(p) || (ELIMINA_R.test(p) && !to)) st = 'e'; else if (to) st = 't'; if (st) tutti.add(st); if (coperte(nome, p)) { nominata = true; r = st; } else if (nominata && /l[aoei](?![a-zà-ú])/i.test(p) && !/\s\S+\s\S+\s\S+/.test(p.trim())) r = st; }
  return r || (tutti.size === 1 ? [...tutti][0] : '');
}
function trovaTask(q) { let b = [0]; for (const x of tstore.tasks) if (!x.evento) { const v = simile(x.nome, q); if (v > b[0] || (v && v === b[0] && x.giorno && b[1].giorno > x.giorno)) b = [v, x]; } return b[0] >= .6 ? b[1] : null; }
function azWorkout(c, ctx) {
  const F = fonteWk(c), sc = F.o.schede; if (F.via) c = c.replace(F.via, '').trim();
  const nomi = nomiSch(sc), giu = s => norma(s).replace(/\s+/g, ' ');
  const cercaEs = q => { const b = []; for (const n of nomi) sc[n].es.forEach((r, i) => { if (r[0] && giu(r[0]) === giu(q)) b.push([n, i, r]); }); return b; };
  let dove = nomi.filter(n => giu(c).includes(giu(n))).sort((a, b) => b.length - a.length)[0], cc = c;
  if (dove) cc = c.replace(new RegExp('\\s*(?:nell[ao]|nel|in|all[ao]|al|a|dall[ao]|dal|di)?\\s*(?:scheda\\s+)?' + dove.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i'), '').trim();
  let m, l;
  const conf = (v, f) => { let q = dove ? v.filter(x => x[0] === dove) : v; if (!q.length) return null; const a = { sel: null };
    const uno = q.filter((x, i) => q.findIndex(y => y[0] === x[0]) === i); if (uno.length > 1) a.scelte = uno.map(x => [x[0], x[0]]);
    a.txt = 'Workout' + (uno.length > 1 ? ', in quale scheda?' : ' ' + uno[0][0]) + F.eti + ': '; f(a, () => { const n = a.scelte ? a.sel : uno[0][0]; return [sc[n], q.find(x => x[0] === n)[1]]; }, q[0][2]); return a; };
  if ((m = /^(?:cambia|sostituisci|modifica)\s+(.+?)\s+(?:con|in|a|da|:)\s+(.+)/i.exec(cc)) && (l = cercaEs(m[1])).length) {
    const nu = m[2].trim(), qta = /^\d/.test(nu); return conf(l, (a, tr, r) => { a.txt += '«' + r[0] + '» ' + (qta ? 'da ' + (r[1] || '—') + ' a ' + nu : 'diventa «' + maiu(nu) + '»'); a.wk = true; a.fai = (() => { const [s, i] = tr(); s.es[i][qta ? 1 : 0] = qta ? nu : maiu(nu); }); });
  }
  if ((m = /^(?:togli|elimina|rimuovi)\s+(.+)/i.exec(cc)) && (l = cercaEs(m[1])).length) return conf(l, (a, tr, r) => { a.txt += 'tolgo «' + r[0] + '»'; a.wk = true; a.fai = (() => { const [s, i] = tr(); s.es.splice(i, 1); }); });
  if (dove && !/wing chun/i.test(dove) && (m = /^(?:aggiungi|inserisci|metti)\s+(.+)/i.exec(cc))) {
    const q = /\s+(\d.*)$/.exec(m[1]), n = maiu(q ? m[1].slice(0, q.index) : m[1]);
    return { txt: 'Workout ' + dove + ': aggiungo «' + n + '»' + (q ? ' ' + q[1] : ''), wk: true, fai: (() => sc[dove].es.push([n, q ? q[1] : '', [], '', ''])) };
  }
  return null;
}
/* il resoconto: solo le cose dette come fatte si barrano */
/* ---- il resoconto: cosa ho fatto, cosa no, cosa ho fatto al posto di altro ---- */
const QUOTA = .75;                     /* da qui in su il punto della checklist e' preso */
const soglia = tot => tot === 3 ? 2 / 3 : QUOTA;      /* eccezione: 2 su 3 va bene uguale */
const FATTO = 'fatt[oaie]|finit[oaie]|completat[oaie]|chius[oaie]|mandat[oaie]|inviat[oaie]|sistemat[oaie]|preparat[oaie]|chiamat[oaie]|scritt[oaie]|registrat[oaie]|montat[oaie]|creat[oaie]|pubblicat[oaie]|rispost[oaie]|contattat[oaie]|consegnat[oaie]|aggiornat[oaie]|corrett[oaie]|lavorato|incontrat[oaie]|vist[oaie]|andat[oaie]';
const HOFATTO = new RegExp('^(?:(?:e|poi|anche|pero|però|allora|oggi|stamattina|prima|dopo)\\s+)*(?:(?:ho|abbiamo|sono)\\s+)?(?:(?:anche|poi|invece|solo|già|gia)\\s+)*(' + FATTO + ')(?![a-zà-ú])\\s*(.*)$', 'i');
const VAGO = /^(?:tutt[oaie]\b.*|niente|nulla|bene|male|meglio|poco|molto|tanto|qualcosa|cos[iì]|il resto|un po.*|fatica.*|tardi|presto|prima|dopo|quasi.*|quell[oaie]\b.*|quest[oaie]\b.*|in tempo.*|solo)$/i;
/* il nome di una cosa fatta che non era prevista; niente se e' solo un commento */
function nomeNuovo(p, segue) {
  p = p.replace(/^[\s,;:.]+|[\s,;:.]+$/g, ''); const m = HOFATTO.exec(p); let n;
  if (m) n = /^(?:fatt|finit|completat)/i.test(m[1]) ? m[2] : m[1] + ' ' + m[2];
  else if (segue && /^(?:anche\s+)?(?:un[oa]?\s|un'|il |lo |la |l'|i |gli |le |\d+\s|[a-zà-ú]+(?:are|ere|ire)\b)/i.test(p) && !/\b(?:ha|hanno|era|erano|è|sono|mi|si|ci|c'era)\b/i.test(p)) n = p;
  if (!n) return '';
  n = n.replace(/^(?:anche|invece|solo|pure)\s+/i, '').replace(/^(?:un[oa]?\s+|un'|il\s+|lo\s+|la\s+|l'|i\s+|gli\s+|le\s+|del\s+|della\s+|dei\s+|degli\s+|delle\s+)/i, '').trim();
  return !n || VAGO.test(n) || n.length < 3 || n.split(/\s+/).length > 12 || !parole(n).length ? '' : maiu(n);
}
/* le cose previste in una sessione: task del giorno, task non fatte dei giorni chiusi, righe fisse */
function previste(k, i) {
  const t = routineFor(k)[i], c = dayChecks(k), out = [];
  for (const r of inVista(k, t)) out.push({ nome: r, on: !!c[chiaveNota(t.id, r)], fissa: true, scrivi: a => setCheck(k, chiaveNota(t.id, r), a.on) });
  for (const e of childrenOf(k)[i]) {
    if (e.task) { const x = e.task; out.push({ nome: x.nome, on: !!c[e.id], scrivi: a => {
      if (!a.via) return setCheck(k, e.id, a.on);
      setCheck(k, e.id, false); const g = gwsDi(x.gws).filter(y => y !== t.gws);
      if (g.length) x.gws = g; else if (x.cliente) { x.giorno = null; x.gws = null; } else tstore.tasks = tstore.tasks.filter(y => y !== x);
    } }); }
    else if (e.mancata) { const x = e.mancata; out.push({ nome: x.nome, on: false, scrivi: a => {
      if (!a.on && !a.via) return;
      mancate[k] = (mancate[k] || []).filter(y => y !== x); const q = tstore.tasks.find(y => !y.evento && !y.giorno && y.nome === x.nome);
      if (a.on) (archivio[k] = archivio[k] || []).push(Object.assign({ nome: x.nome, rank: x.rank, gws: [t.gws] }, q ? { id: q.id } : {}, q && q.cliente ? { cliente: q.cliente } : {}));
      if (q && (a.on || !q.cliente)) tstore.tasks = tstore.tasks.filter(y => y !== q);
    } }); }
  }
  for (const e of childrenOf(k)[i]) if (!e.task && !e.mancata) {
    const se = statoEv(e.evId); out.push({ nome: e.title, ev: e, on: !!se && se.s === 'ok', salt: !!se && se.s === 'no', min: se && se.min || durataEv(e), scrivi: a => {
      if (a.on) PV.evst[e.evId] = { s: 'ok', min: a.min }; else if (a.salt) PV.evst[e.evId] = { s: 'no' }; else { delete PV.evst[e.evId]; if (se && se.s === 'ok') delete PV.esiti[e.evId]; }
    } });
  }
  for (const x of archivio[k] || []) if (gwsDi(x.gws).indexOf(t.gws) >= 0) out.push({ nome: x.nome, on: true, fissa: true, ferma: true, scrivi: () => {} });
  return out;
}
/* «l'incontro» e' quello del calendario; «un incontro di persona» no, e' una cosa nuova */
function parlaDi(r, p) {
  const s = simile(r.nome, p); if (!r.ev || s < .5 || s >= .75) return s >= .5;
  /* «cliente» da solo non basta: «le modifiche al sito del cliente» non e' l'incontro col cliente */
  const w = parole(r.nome).find(x => !/^client/.test(x) && parole(p).indexOf(x) >= 0); if (!w) return false; return !new RegExp('\\bun[oa]?\\s+' + w).test(norma(p));
}
const SALTATO = /\b(?:saltat[oaie]|annullat[oaie]|disdett[oaie]|rimandat[oaie]|spostat[oaie]|no show|non\s+(?:si\s+è|è|sono|ha|hanno|c'è|si\s+sono)\s+(?:\S+\s+)?(?:presentat[oaie]|venut[oaie]|fatt[oaie]|rispost[oaie]|stat[oaie]))(?![a-zà-ú])/i;
/* «è durato un'ora e mezza», «45 minuti», «mezz'ora»: in minuti */
function durataDetta(t) {
  const N = '(\\d+|un|una|uno|due|tre|quattro|cinque|sei|dieci|quindici|venti|trenta|quaranta|cinquanta)', v = x => /^\d/.test(x) ? +x : ({ quindici: 15, venti: 20, trenta: 30, quaranta: 40, cinquanta: 50 })[x.toLowerCase()] || NUM[x.toLowerCase()] || 0; let m;
  if (/\btre quarti d'ora\b/i.test(t)) return 45; if (/\bun quarto d'ora\b/i.test(t)) return 15;
  if ((m = new RegExp("(?:\\b" + N + "\\s+or[ae]|\\bun'ora)\\b(?:\\s+e\\s+(?:(mezz[ao])|(un quarto)|" + N + "(?:\\s+minuti)?(?![a-zà-ú])))?", 'i').exec(t))) return (m[1] ? v(m[1]) : 1) * 60 + (m[2] ? 30 : m[3] ? 15 : m[4] ? v(m[4]) : 0);
  if (/\bmezz'?\s?ora\b/i.test(t)) return 30;
  return (m = new RegExp('\\b' + N + '\\s+minut[io]\\b', 'i').exec(t)) ? v(m[1]) : 0;
}
/* «tutto fatto», «le ho fatte tutte», «ho fatto tutte le sottotask», «tutto il resto». «Tutti gli outreach» no: e' una cosa sola */
const GENER = "(?!\\s+(?:gli|i|le|la|il|l')\\s*(?!(?:altr[oaie]|mi[eo]i?|su[eo]i?)?\\s*(?:sotto[ -]?task|sotto[ -]?attività|task|cose|attività|punti|resto|routine|sessione|lista|checklist|programma|previst\\w*)(?![a-zà-ú])))";
const TUTTO = new RegExp("\\b(?:fatt|finit|completat|spuntat|chius)[oaie]\\s+(?:proprio\\s+|praticamente\\s+)?tutt[oaie]\\b" + GENER + "|\\btutt[oaie]\\b" + GENER + "(?:\\s+[a-zà-ú'-]+){0,4}?\\s+(?:fatt|finit|completat|spuntat)[oaie]\\b|\\b(?:tutto\\s+)?il resto\\b|\\b(?:fatt|finit|completat)[oaie]\\s+ogni cosa\\b", 'i');
const dettoTutto = s => TUTTO.test(s) && !/\bquasi\b/i.test(s);
/* le righe di una routine si riconoscono da una parola che sta solo in quella riga, anche coniugata: «alzo» e «alzato» */
function righeDette(righe, p) {
  const w = s => parole(s).filter(x => !/^routin/.test(x)), u = (a, b) => { const n = Math.min(4, a.length > 4 ? 4 : a.length - 1); return b.length >= n && a.slice(0, n) === b.slice(0, n); }, d = w(p);
  return righe.filter(r => w(r.nome).some(x => d.some(y => u(x, y)) && !righe.some(z => z !== r && w(z.nome).some(q => u(x, q)))));
}
/* «follow up no», «il resto no», «no outreach»: il no vale solo per quella cosa. Torna i pezzi in ordine: una stringa si legge come prima,
   { neg } e' una cosa non fatta, { si } una fatta. dubbio = c'e' un no che non si capisce a cosa si riferisce */
const FATTA = new RegExp('(?<![a-zà-ú])(?:ho|abbiamo|' + FATTO + ')(?![a-zà-ú])', 'i'), RESTO_NO = /^(?:e\s+)?(?:(?:tutt[oaie]\s+)?(?:il resto|gli altri|le altre|l'altr[oa])|tutt[oaie]|niente|nulla|altro)$/i;
function conNo(s) {
  const pezzi = []; let dubbio = /\bnon\s+(?:proprio\s+)?tutt[oaie](?![a-zà-ú])/i.test(s); const met = x => { if (typeof x === 'string' && typeof pezzi[pezzi.length - 1] === 'string') pezzi[pezzi.length - 1] += x; else pezzi.push(x); };
  for (const c of s.split(/([.,;\n]|\bma\b|\bper[oò]\b|\binvece\b)/i)) {
    let m, r; if (!c) continue;
    if ((m = /^\s*(?:e\s+)?no\s+(?!show\b)(\S.*)$/i.exec(c)) && !FATTA.test(m[1]) && !/^(?:non|nient|nulla)/i.test(m[1])) { met({ neg: m[1] }); continue; }
    if ((m = /^(.*\S)\s+s[iì]\s*$/i.exec(c)) && !/\b(?:di|che|se|e)$/i.test(m[1])) { met({ si: m[1] }); continue; }
    if ((m = /^\s*(\S.*?)\s+no(?:\s+(?:perch[eéè]|per|causa|purtroppo)(?![a-zà-ú]).*)?\s*$/i.exec(c)) && !/\b(?:di|che|se|credo|penso)$/i.test(m[1])) {
      const y = m[1];
      if (!FATTA.test(y)) met({ neg: y });
      else if ((r = /^(.*?\S)\s+((?:e\s+)?(?:tutt[oaie]\s+)?(?:il resto|gli altri|le altre))$/i.exec(y)) || ((r = /^(.*\S)\s+e\s+(\S.*)$/i.exec(y)) && !FATTA.test(r[2]))) { met(' ' + r[1]); met({ neg: r[2] }); }
      else if ((r = new RegExp('^(.+(?<![a-zà-ú])(?:' + FATTO + '))\\s+(.+)$', 'i').exec(y)) && !FATTA.test(r[2]) && r[1].split(/\s+/).some(w => !FATTA.test(w))) { met(' ' + r[1]); met({ neg: r[2] }); }
      else { dubbio = true; met({ neg: y }); }
      continue;
    }
    if (/\S\s+no(?![a-zà-ú])(?!\s+show)/i.test(c) && !/\b(?:di|che|se|credo|penso)\s+no\b/i.test(c)) dubbio = true;
    met(c);
  }
  return { pezzi: pezzi, dubbio: dubbio };
}
/* il workout: si scrivono le sensazioni e si spunta, a meno che non dica che e' saltato */
function azSensazioni(testo, k, t) {
  const W = "(?:\\s+(?:il\\s+|l')?(?:workout|allenamento|wing chun|palestra))?\\s*(?:[.,;]|$|perch|oggi|\\bma\\b)", no = new RegExp("(?:\\b(?:è|e')\\s+saltat[oa]\\b|\\b(?:saltat[oa]|annullat[oa]|non\\s+(?:l'ho|ho)\\s+(?:proprio\\s+)?fatto)" + W + "|\\bnon\\s+(?:mi\\s+sono\\s+allenat|sono\\s+andat)[oa]\\b|^\\W*(?:oggi\\s+)?(?:(?:il\\s+|l')?(?:workout|allenamento|wing chun|palestra)\\s+)?(?:oggi\\s+)?no\\W*$)", 'i').test(testo);
  const az = [{ txt: 'Salvo il resoconto di ' + visto(k, t), fai: () => { const r = PV.rapporti[k] = PV.rapporti[k] || {}; r[t.id] = [r[t.id], testo.trim()].filter(Boolean).join('\n'); } },
    { txt: no ? 'Non fatto' : 'Fatto', fai: () => setCheck(k, t.id, !no) }]; az.diretto = true; return az;
}
/* ---- il rapporto di una sessione (Golden Hour, G Work): una pagina piccola, le parole restano quelle dette ---- */
const BOZZE_R = 'gwgab-bozze-rapporto', dlgRap = (() => { const d = el('dialog', 'chiusura rapp'); d.id = 'rapporto'; document.body.appendChild(d); d.addEventListener('click', e => { if (e.target === d) d.close(); }); return d; })();
const bozzeR = () => { try { return JSON.parse(localStorage.getItem(BOZZE_R)) || {}; } catch (e) { return {}; } }, bozzaR = (q, v) => { const b = bozzeR(); if (v == null) delete b[q]; else b[q] = v; localStorage.setItem(BOZZE_R, JSON.stringify(b)); };
/* ---- il rapporto esegue quello che gli dico ----
   Qui si leggono le frasi senza Claude, e si ricontrolla quello che Claude risponde. Sei significati, gli stessi scritti a Claude in voce.js:
   1 fatta: si spunta; se qui non c'era entra gia' fatta (lavoroDetto). 2 prosegue: spuntata qui, la stessa task anche la'. 3 rimandata: tolta da qui senza spunta, la stessa task va la'.
   4 non fatta: resta com'e'. 5 tolta («togli»): via da questa sessione, come la ×, e se non
   sta altrove torna nella pool; si elimina solo se lo dice («cancella», «elimina», «non serve più», «togli dalla pool»). 6 nuova: si crea. Se la stessa task riceve due ordini vale l'ultimo.
   Un ordine e' { modo: 'continua' | 'sposta' | 'nuova' | 'leva' (tolta) | 'via' (eliminata) | 'cambia' (importanza, cliente) | 'altro' (la giornata), nome, c, id, sp }:
   sp = dove, com'e' detto; risolvi() dice la sessione vera */
/* la Golden Hour e' quella che si chiama cosi'; se ha cambiato nome, la sua sessione di partenza (golden, o la numero 0). Le altre sono le
   G Work, in ordine: il numero conta solo se sta nel nome di una sessione, non in «Call 30 minuti» */
const eGold = t => /golden/i.test(nomeTappa(t)) || (!/g\s*-?\s*work|easiest/i.test(nomeTappa(t)) && (t.id === 'golden' || t.gws === 0)), eEasy = t => /easiest/i.test(nomeTappa(t)), numS = t => (/work|session/i.test(nomeTappa(t)) ? +(/\d+/.exec(nomeTappa(t)) || [0])[0] : 0), adessoM = () => { const d = new Date(); return d.getHours() * 60 + d.getMinutes(); };
const stessaP = (a, b) => a === b || (a.length > 4 && b.length > 4 && a.slice(0, 5) === b.slice(0, 5)) || (Math.min(a.length, b.length) > 3 && Math.abs(a.length - b.length) < 3 && (a.startsWith(b) || b.startsWith(a))) || (/^scri/.test(a) && /^scri/.test(b));
const coperte = (a, b) => { const q = parole(b); return parole(a).filter(x => q.some(y => stessaP(x, y))).length; };
/* «scrittura video» e' «Scrivere video per il sito»; «controllare il preventivo sito» non e' «Preventivo sito» */
const stessaT = (nome, q) => { const a = parole(nome).length, b = parole(q).length, n = coperte(q, nome), m = coperte(nome, q); return norma(nome) === norma(q) || (!!a && !!b && ((n === b && m / a >= .5) || (n / b >= .75 && m / a >= .75))); };
const taskCome = (l, q) => l.find(x => norma(x.nome) === norma(q)) || l.filter(x => stessaT(x.nome, q)).sort((x, y) => coperte(y.nome, q) / parole(y.nome).length - coperte(x.nome, q) / parole(x.nome).length)[0] || null;
/* quando finisce (e comincia) quello che dice dopo «dopo», in quel giorno: un punto, un impegno aggiunto, un appuntamento o un'ora.
   n = quante parole servono a dirlo, cosi' il resto della frase resta il nome della task */
function fineDi(k, txt) {
  const s = txt.trim(), o = /^(?:le|l'|alle|all')\s*(\d{1,2})(?:[:.](\d{2}))?(?!\d)/i.exec(s); if (o) { const m = minu(o[1], o[2], null, true); return { a: m, da: m, n: o[0].split(/\s+/).length }; }
  const w0 = s.split(/[,;:]/)[0].split(/\s+/).slice(0, 9), j0 = w0.findIndex((q, i) => i && /[a-z]{2}(?:are|ere|ire)$/i.test(q)), w = j0 > 0 ? w0.slice(0, j0) : w0, l = routineFor(k), v = l.map((t, i) => ({ nome: nomeTappa(t), da: t.da, a: t.linea ? t.da : fineTappa(l, i), imp: !!t.imp }));
  for (const e of childrenOf(k).flat()) if (!e.task && !e.mancata) { const [a, b] = String(e.txt || '').split('–'), da = minutesOf(a); if (da != null && !isNaN(da)) v.push({ nome: e.title, da: da, a: b ? minutesOf(b) : da + 30, imp: true }); }
  let best = null; for (let n = 1; n <= w.length; n++) { const q = w.slice(0, n).join(' '); for (const x of v) { const c = coperte(x.nome, q), r = c / (parole(x.nome).length || 1); if (c && (!best || c > best.c || (c === best.c && n === best.n && r > best.r))) best = { c: c, r: r, n: n, a: x.a, da: x.da, imp: x.imp }; } }
  return best;
}
/* «dopo il workout»: quello che viene dopo questa sessione, non quello della mattina gia' passato */
const WK_DETTO = /^(?:work\s?out|allenament[oi]|palestra|allenarmi|essermi\s+allenato|wing\s*chun)(?![a-zà-ú])/i;
function dopoWk(k, q, qui) {
  if (!WK_DETTO.test(q.trim()) || parole(q.replace(WK_DETTO, '')).length) return null;
  const l = routineFor(k), i = k === qui.k ? l.findIndex(t => t.id === qui.id) : -1, j = l.findIndex((t, n) => n > i && !lavoro(t) && !t.linea && (allena(t) || /work\s?out|allenament|palestra/i.test(nomeTappa(t)))); return j < 0 ? null : { a: fineTappa(l, j), da: l[j].da };
}
/* una sessione detta: { k, g } oppure { no } col perche'. La Golden Hour non e' una G Work. Senza giorno e' oggi; la prossima e la prima
   libera, se oggi non ce n'e' piu', sono nei giorni dopo */
function sessDest(q, qui) {
  const o = oggiK(), detta = ['gold', 'easy', 'id', 'nome'].includes(q.s) || (q.s === 'num' && !(q.n === 1 && (q.dopo || q.prima)));
  const prova = k => {
    const l = routineFor(k), ora = k === o ? adessoM() : -1, V = l.map((t, i) => ({ t: t, da: t.da, f: fineTappa(l, i) })).filter(x => vuoleRap(x.t)), G = V.filter(x => !eGold(x.t)), mio = k === qui.k ? V.find(x => x.t.id === qui.id) : null, si = x => ({ k: k, g: x.t.gws });
    if (q.s === 'id' || q.s === 'nome') { const c = V.find(x => (q.id ? x.t.id === q.id : norma(nomeTappa(x.t)) === norma(q.nome))); return !c ? { k: k, no: (q.nome ? q.nome.slice(0, 18) + ' ' : '') + 'non c\'è' } : c.f <= ora ? { k: k, no: corteS(nomeTappa(c.t)) + ' già passata' } : si(c); }
    if (detta) {
      const c = q.s === 'gold' ? V.find(x => eGold(x.t)) : q.s === 'easy' ? V.find(x => eEasy(x.t)) : G.find(x => numS(x.t) === q.n) || (q.n === 1 ? G[0] : G.some(x => numS(x.t)) ? null : G[q.n - 1]), n = q.s === 'gold' ? 'Golden' : q.s === 'easy' ? 'Easiest' : q.n + '° GW';
      return !c ? { k: k, no: n + ' non c\'è' } : c.f <= ora ? { k: k, no: corteS(nomeTappa(c.t)) + ' già passata' } : si(c);
    }
    if (q.ore && !q.s) { const s = sessAlle(k, q.ore); if (s && vuoleRap(s)) return fineTappa(l, l.indexOf(s)) <= ora ? { k: k, no: corteS(nomeTappa(s)) + ' già passata' } : si({ t: s }); }
    const p = q.prima ? fineDi(k, q.prima) : null; let d = q.dopo ? dopoWk(k, q.dopo, qui) || fineDi(k, q.dopo) : null; const ok = x => x.f > ora && x !== mio && (!d || x.da >= d.a) && (!p || x.f <= p.da) && (!q.parte || (x.da >= q.parte[0] && x.da < q.parte[1])) && (q.s !== 'pros' || !mio || x.da >= mio.f);
    if (d && !G.some(ok)) d = fineDi(k, q.dopo) || d;      /* dopo quel workout non ce n'e' piu': come prima */
    const v = G.filter(ok), c = q.s === 'ult' ? v[v.length - 1] : v[0] || (q.parte && !q.s ? V.find(ok) : null), av = (q.dopo && !d && q.dopo) || (q.prima && !p && q.prima) || '';
    return c ? Object.assign(si(c), av ? { av: 'non trovo «' + av.split(/\s+/).slice(0, 3).join(' ') + '»' } : {}) : { k: k, no: 'nessuna GW ' + (d ? 'dopo' : p ? 'prima' : 'libera') };
  };
  if (q.k) return canSchedule(q.k) ? prova(q.k) : { k: q.k, no: q.k < o ? 'giorno passato' : 'troppo avanti' };
  if (detta) return prova(o); const gg = [0, 1, 2, 3, 4, 5, 6, 7].map(n => kPiu(o, n)).filter(canSchedule), con = q.dopo ? gg.find((k, n) => { const f = fineDi(k, q.dopo); return f && (!n || f.imp); }) : null; if (con) return prova(con);
  const r = prova(o); if (!r.no || q.parte) return r; for (const k of gg.slice(1)) { const x = prova(k); if (!x.no) return x; } return r;
}
/* sp = { kk: giorni, ss: sessioni, dopo, prima, parte, ore, pool } → { dove: [{ k, g }], no, av } */
function risolvi(sp, qui) {
  if (!sp || sp.pool) return { dove: [], pool: true }; const kk = sp.kk.length ? sp.kk : [null], ss = sp.ss.length ? sp.ss : [{ s: '' }], cp = kk.length === ss.length ? kk.map((k, i) => [k, ss[i]]) : kk.flatMap(k => ss.map(s => [k, s])), out = { dove: [], no: '', av: '' };
  for (const [k, s] of cp) { const r = sessDest({ k: k, s: s.s, n: s.n, id: s.id, nome: s.nome, dopo: sp.dopo, prima: sp.prima, parte: sp.parte, ore: sp.ore }, qui); if (r.no) { out.no = out.no || r.no; continue; } if (r.av) out.av = r.av; if (!out.dove.some(d => d.k === r.k && d.g === r.g)) out.dove.push({ k: r.k, g: r.g }); } return out;
}
const PROSS = () => ({ kk: [], ss: [{ s: 'pros' }], dopo: '', prima: '', parte: null, ore: null, pool: false, def: true });      /* senza dire dove: la prossima sessione */
const vuotoSp = sp => !sp.kk.length && !sp.ss.length && !sp.dopo && !sp.prima && !sp.parte && !sp.pool && !sp.ore;
/* gli errori di dettatura che contano: i giorni («dpmani») e la G Work, che diventa sempre «gwork» */
const G_DET = ['domani', 'dopodomani', 'lunedì', 'martedì', 'mercoledì', 'giovedì', 'venerdì', 'domenica'];
function dista1(a, b) { if (a === b) return true; if (Math.abs(a.length - b.length) > 1) return false; let i = 0; while (i < a.length && a[i] === b[i]) i++; const x = a.slice(i), y = b.slice(i); return x.slice(1) === y || x === y.slice(1) || x.slice(1) === y.slice(1) || (x[0] === y[1] && x[1] === y[0] && x.slice(2) === y.slice(2)); }
function dettato(v) {
  v = v.replace(/[’`]/g, '\'').replace(/[a-zà-ú]{5,11}/gi, w => { const z = norma(w); if (/^(?:domini|domati|romani|domanda)$/.test(z)) return w; const g = G_DET.find(d => z !== norma(d) && dista1(z, norma(d))); return g || w; });
  v = v.replace(/(?<![a-zà-ú])(?:g|gi|ji|gì|jay)[\s.\-]{0,2}(?:wor[kdlc]?s?|uor[kc]s?|vorks?|w[ao]rk?s?|worck)(?=session|sess\b|[^a-zà-ú]|$)/gi, 'gwork ').replace(/((?:\d\s?[°ªº]?|prima|seconda|terza|quarta|prossima)\s+)works?(?=\s+(?:session|sess\b|di\b|e\b|disponibile|libera|dopo)|\s*(?:[.,;]|$))/gi, '$1gwork').replace(/(?<![a-zà-ú])works?\s+(?=sessio)/gi, 'gwork ').replace(/gwork[ ]{2,}/g, 'gwork ').replace(/gwork (?=[.,;:!?])/g, 'gwork');
  v = v.replace(new RegExp('(^|[.;\\n]\\s*)(' + UNGIORNO + ')\\s*:\\s*(?=[a-zà-ú]+(?:are|ere|ire)(?![a-zà-ú]))', 'gi'), '$1aggiungi $2 ');      /* «per domani: chiamare il tecnico, …» */
  v = v.replace(/(?<![a-zà-ú])g\s?w(?=\s*(?:[1-4](?![\d:.]*\d)|[^a-zà-ú\d\s]|$|\s[a-zà-ú]))/gi, 'gwork');
  const era = settDopo; settDopo = false; try { v = comeParla(v); } finally { settDopo = era; } return v;
}
const PZ = '(?:(?:all[aeo]?|nell[aeo]?|dell[aeo]?|dall[aeo]?|sull[aeo]|quell[ao]|per\\s+l[ao]|nel|al|la|il|le|in|a|di|per|e)\\s*\'?\\s*)*', ORDW = '[1-4]\\s?(?:[°ªº^]|[ao](?![a-zà-ú]))?|prim[ao]|second[ao]|terz[ao]|quart[ao]|ultim[ao]|prossim[ao]|successiv[ao]|due|tre|quattro', LIBW = '(?:disponibile|liber[ao]|utile|possibile)';
const SESS_R = new RegExp('(?<![a-zà-ú\\d:.])' + PZ + '(?<![a-zà-ú\\d:.])(?:(golden(?:\\s+(?:hours?|our|auer|ora|h))?(?:\\s+session\\w*)?)|((?:easiest|easyest|isiest|easy)(?:\\s+gwork)?(?:\\s+sess\\w*)?|quarta\\s+sess\\w*|(?:gwork|session\\w*)\\s+(?:pi[uù]\\s+)?facile)|(?:(' + ORDW + ')\\s+)?(?:(' + LIBW + ')\\s+)?(gwork(?:\\s+sess(?:ion\\w*)?)?|session\\w*(?:\\s+di\\s+lavoro)?)(?:\\s+(?:numero\\s+|n\\.?\\s*)?([1-4]|uno|due|tre|quattro)(?![\\d:.]*\\d|[a-zà-ú]|\\s+(?:ore|minuti|volte|giorni)))?(?:\\s+(' + LIBW + '|dopo|successiva|prossima)(?![a-zà-ú]))?)(?![a-zà-ú])', 'gi');
const ORDN = w => { w = (w || '').toLowerCase(); return /^\d/.test(w) ? +w[0] : /^(?:prim|uno)/.test(w) ? 1 : /^(?:second|due)/.test(w) ? 2 : /^(?:terz|tre)/.test(w) ? 3 : /^quat?tr|^quart/.test(w) ? 4 : 0; };
const RIEMPI = /^(?:che|torn\w+|rientr\w+|sono|avr[òo]|aver\w*|essere|ho|abbiamo|finit\w*|finisc\w*|finir\w*|fatt\w|fa(?:re|ccio)|il|lo|la|l'|i|gli|le(?!\s*\d)|di|da|dal|dall[aoe]?'?|del|dell[aoe]?'?|mio|mia|nostro|quello|quella)(?=[\s']|$)\s*/i;
/* «domani», «nella 2 G work», «dopo che torno dalla riunione», «alle 15», «nella pool»: torna il dove e la frase senza quelle parole */
function dettoDove(s, kPrima) {
  const sp = { kk: [], ss: [], dopo: '', prima: '', parte: null, ore: null, pool: false }; let m; s = ' ' + s + ' '; const taglia = x => { s = s.replace(x, ' '); }, NP = '(?<![a-zà-ú])', era = settDopo;
  if ((m = new RegExp(NP + '(?:(?:nell|all|per\\s+l|l)[ao]\\s+|in\\s+)pool(?![a-zà-ú])|' + NP + 'senza\\s+(?:giorno|data)(?![a-zà-ú])', 'i').exec(s))) { sp.pool = true; taglia(m[0]); }
  if ((m = new RegExp(NP + '(?:pi[uù]\\s+tardi|in\\s+seguito|alla\\s+prossima(?:\\s+volta)?|la\\s+prossima\\s+volta|dopo)[\\s,]*$', 'i').exec(s)) && !/gwork\s+$|sess\w*\s+$/i.test(s.slice(0, m.index))) { sp.ss.push({ s: 'pros' }); taglia(m[0]); }
  try {
    if ((m = new RegExp(NP + '(?:(?:del)?la\\s+)?(?:settimana prossima|prossima settimana)(?![a-zà-ú])', 'i').exec(s))) { settDopo = true; taglia(m[0]); if (!giornoIn(s)) sp.kk.push(kPiu(lunediDi(oggiK()), 7)); }
    if ((m = new RegExp(NP + '(?:tra|fra)\\s+(\\d+|un|una|due|tre|quattro|cinque|sei|sette)\\s+(giorn[oi]|settiman[ae])(?![a-zà-ú])', 'i').exec(s))) { sp.kk.push(kPiu(oggiK(), (/^\d/.test(m[1]) ? +m[1] : NUM[m[1].toLowerCase()] || 1) * (/^s/i.test(m[2]) ? 7 : 1))); taglia(m[0]); }
    s = s.replace(new RegExp(NP + '(?:nell|all|d)[ao\']?\\s*(?:ella\\s+)?giornata\\s+(?=di\\s|d\'|domani|oggi)', 'gi'), ' ');
    for (let g, n = 0; n < 4 && (g = giornoIn(s)); n++) { if (!sp.kk.includes(g.k)) sp.kk.push(g.k); const i = s.indexOf(g.m); let a = s.slice(0, i), b = s.slice(i + g.m.length), q; if ((q = /^\s+\d{1,2}(?![\d:.]*\d|\s*[°ªº]?\s*(?:gwork|session))/.exec(b)) && g.wd != null) b = b.slice(q[0].length); if (/(?<![a-zà-ú])(?:e|per|di|a|da)\s*$/i.test(a)) a = a.replace(/(?<![a-zà-ú])(?:e|per|di|a|da)\s*$/i, ''); if ((q = /^\s*(?:(?:di|al|nel|la)\s+)?(mattin[ao]|pomeriggio|sera)(?![a-zà-ú])/i.exec(b))) { sp.parte = /^m/i.test(q[1]) ? [0, 780] : /^p/i.test(q[1]) ? [780, 1140] : [1140, 1440]; b = b.slice(q[0].length); } s = a + ' ' + b; }
  } finally { settDopo = era; }
  if (!sp.parte && (m = new RegExp(NP + '(?:nel|di|al|questo)\\s+(pomeriggio)(?![a-zà-ú])|' + NP + '(?:in|di)\\s+(serata|sera)(?![a-zà-ú])', 'i').exec(s))) { sp.parte = m[1] ? [780, 1140] : [1140, 1440]; taglia(m[0]); }
  const kD = sp.kk[0] || kPrima || null, gg = kD ? [kD] : [0, 1, 2, 3, 4, 5, 6, 7].map(n => kPiu(oggiK(), n));
  for (const [R, campo] of [[/(?<![a-zà-ú])(?:e\s+)?(?:subito\s+)?(dopo|appena|quando|una\s+volta)(?![a-zà-ú])\s*/gi, 'dopo'], [/(?<![a-zà-ú])(prima)\s+(?=d(?:i|el|ell[ao']|'))/gi, 'prima']]) {
    let x; while (!sp[campo] && (x = R.exec(s))) {
      let r = s.slice(x.index + x[0].length), n = 0, y; const r0 = r; while ((y = RIEMPI.exec(r))) { r = r.slice(y[0].length); n++; } if ((!n || !/^(?:che\s+)?(?:torn|rientr|sono|ho|finisc|finit)/i.test(r0)) && !/^(?:dopo|prima)$/i.test(x[1])) continue;
      SESS_R.lastIndex = 0; const z = SESS_R.exec(r); SESS_R.lastIndex = 0; let f = null, det = '';
      if (z && !z.index && !(z[5] && !z[3] && !z[6])) { const k = kD || oggiK(), d = z[1] ? { s: 'gold' } : z[2] ? { s: 'easy' } : { s: 'num', n: ORDN(z[3] || z[6]) }, l = routineFor(k).filter(vuoleRap), t = d.s === 'gold' ? l.find(eGold) : d.s === 'easy' ? l.find(eEasy) : l.filter(q => !eGold(q)).find((q, i) => numS(q) === d.n || (!i && d.n === 1)); if (t) { det = nomeTappa(t); f = { n: z[0].trim().split(/\s+/).length }; } }
      if (!f) { r = r.replace(/^\s+/, ''); for (const k of gg) if ((f = fineDi(k, r))) break; if (f) det = r.split(/\s+/).slice(0, f.n).join(' '); }
      if (!f && WK_DETTO.test(r)) { det = WK_DETTO.exec(r)[0]; f = { n: det.split(/\s+/).length }; }
      if (!f) { if (!/^che\s+(?:torn|rientr|sono|ho|finisc)/i.test(r0) && campo !== 'prima') continue; const w = r.split(/[,;:]/)[0].trim(); det = (/^\S+(?:\s+(?:di|del|dell[aoe]?'?|dal|a)\s+\S+)?/i.exec(w) || [''])[0]; if (!det) continue; f = { n: det.split(/\s+/).length }; }
      sp[campo] = det; r = r.replace(/^\s+/, ''); s = s.slice(0, x.index) + ' ' + r.replace(new RegExp('^(?:\\S+\\s*){' + f.n + '}'), ' '); break;
    }
  }
  s = s.replace(new RegExp(NP + '(' + ORDW + ')\\s+e\\s+(?:(?:all|nell)[ao]\\s+)?(?=(?:' + ORDW + ')\\s+(?:gwork|session))', 'gi'), '$1 gwork e ');
  /* una sessione col suo nome: «nella Client Work» */
  for (const n of new Set((kD ? [kD] : gg).filter(canSchedule).flatMap(k => routineFor(k).filter(vuoleRap).map(nomeTappa)))) { if (/golden|g\s*-?\s*work/i.test(n) || norma(n).length < 4) continue; const x = new RegExp(NP + '(?:(?:nell|all|dell)[aeo]?|ne[il]|a[il]|in|a|per(?:\\s+l[ao])?)\\s*' + n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s+') + '(?![a-zà-ú])', 'i').exec(s); if (x) { sp.ss.push({ s: 'nome', nome: n }); taglia(x[0]); } }
  s = s.replace(SESS_R, (t, gold, easy, ord, lib, nome, num, suf) => {
    if (!gold && !easy && !/^gwork/i.test(nome) && !ord && !lib && !num && !suf) return t; const o = (ord || '').toLowerCase(), n = ORDN(ord) || ORDN(num);
    sp.ss.push(gold ? { s: 'gold' } : easy ? { s: 'easy' } : /^ultim/.test(o) ? { s: 'ult' } : /^(?:prossim|successiv)/.test(o) || /^(?:dopo|succ|pross)/i.test(suf || '') ? { s: 'pros' } : lib || (suf && !(n > 1)) || !n ? { s: 'lib' } : { s: 'num', n: n }); return ' ';
  });
  if (!sp.ss.length && (m = new RegExp(NP + '(?:all|nell)a\\s+(' + ORDW + ')(?=\\s*(?:$|[,;:]))', 'i').exec(s))) { const n = ORDN(m[1]), o = /^(?:pross|succ)/i.test(m[1]); if (n || o) { sp.ss.push(o ? { s: 'pros' } : { s: 'num', n: n }); taglia(m[0]); } }
  if (sp.kk.length || sp.ss.length || kPrima) { const o = oreIn(s); if (o) { sp.ore = o.a > o.da ? { da: o.da, a: o.a } : { da: o.da }; taglia(o.m); } }
  return { sp: sp, resto: s.replace(/\s+/g, ' ').trim() };
}
/* i verbi dei sei significati (fatta e non fatta le legge leggiRap): presente, futuro, imperativo e infinito. Il passato racconta, non ordina.
   Il pronome («aggiungila», «la rimando») parla dell'ultima cosa nominata. `metti` e' nuova se dice una cosa che qui non c'e' */
const VERBI_RAP = { metti: 'aggiung(?:i|o|iamo|ere|er)|mett(?:i|o|iamo|ere|er|er[òo])|inseri(?:sci|sco|amo|re|r)|segn(?:a|o|are|ar)|cre(?:a|o|are|ar)|programm(?:a|o|are|ar)|pianific(?:a|o)|ripet(?:i|o)|rimett(?:i|o|ere|er)|riport(?:a|o)|ricorda',
  sposta: 'spost(?:a|o|iamo|are|ar|er[òo])|rimand(?:a|o|iamo|are|ar|er[òo])|rinvi(?:a|o|are|ar)|posticip(?:a|o|are|ar)|anticip(?:a|o)|port(?:a|o|ar)|pass(?:a|o|ar)|tengo|tieni|slitt(?:a|ano|are|er[àa])|salta(?=\\s+a\\s+(?:dom|dopo|lun|mar|mer|gio|ven|sab))', togli: 'cancell(?:a|o|iamo|are|ar)|elimin(?:a|o|iamo|are|ar)|togli(?:amo|ere|er)?|tolgo|rimuov(?:i|o|iamo|ere|er)|lev(?:a|o|ar)|annull(?:a|o|are|ar)|scart(?:a|o|ar)|lasci(?:a|o|amo)\\s+(?:perdere|stare)',
  spunta: 'spunt(?:a|o|iamo|are|ar)', altro: 'cambia|modifica|rinomina|salta|allunga|accorcia',
  cont: 'fini(?:r[òo]|sco|amo|re|r)|complet(?:o|er[òo]|are|ar)|conclud(?:o|er[òo]|ere|er)|termin(?:o|er[òo]|are|ar)|continu(?:o|a|er[òo]|are|ar)|riprend(?:o|er[òo]|ere|er)|prosegu(?:o|i|ir[òo]|ire|ir)|prolung(?:o|a|are|ar)|(?:va|vado|andr[òo]|andare)\\s+avanti|far[òo]|faccio|fare|far' };
const VERBO_R = new RegExp('(?<![a-zà-ú\'])(?:(l[aoie])\\s+|(l\')\\s*)?(?:(devo|dovr[òo]|voglio|posso|vorrei)\\s+(?:(?:ancora|solo|poi)\\s+)?)?(?:' + Object.keys(VERBI_RAP).map(c => '(?<' + c + '>' + VERBI_RAP[c] + ')').join('|') + ')(?<en>m[ei]l[aoie]|cel[aoie]|mi|ci|gli|l[aoie]|ne)?(?![a-zà-ú])', 'gi');
const STACCO = '(?:^|[,:]\\s*|(?<![a-zà-ú])(?:e|poi|quindi|allora|ok|per[òo]|ma|anche|inoltre|ora|adesso|infine|cos[iì]|per favore|puoi|anzi|no|invece)\\s+)$';
const DEVO_R = new RegExp('(?<![a-zà-ú])(?<!(?<![a-zà-ú])(?:che|non|cosa|cui|se|quanto|l[aoie]|mi|ci)\\s+)(?:' + UNGIORNO + '(?:\\s+(?:mattina|pomeriggio|sera))?\\s+)?(?:(?:poi|anche)\\s+)?(?:devo|dobbiamo|dovr[òo]|dovrei|bisogna|c\'è\\s+da)\\s+(?!dire|ammettere|capire)', 'gi');
const RACCONTO_R = /(?:(?:,\s*|\s+)(?:e|poi|mentre|invece|per[òo]|ma)\s+(?:(?:poi|invece|anche)\s+)?|,\s*|(?<!(?<![a-zà-ú])(?:che|quando|se|non|ce|gi[àa]|dopo|appena|l[aeio]|cosa|quello|quanto|e|poi|ma|anche|invece))\s+)(?=(?:non\s+)?(?:l'|l[aei]\s+)?(?:ho|abbiamo)(?![a-zà-ú])|(?:il resto|il|lo|la|le|gli|i)\s+(?:\S+\s+){0,3}?non\s+(?:ce\s+)?(?:l'|l[aei]\s+)?ho(?![a-zà-ú]))/gi;
const RIPENSO_R = /(?<![a-zà-ú])(?:no[\s,]+)?(?:anzi|scusa|mi correggo|meglio(?=\s+(?:domani|oggi|dopodomani|nella|alla)))(?:[\s,]+no(?![a-zà-ú]))?[\s,]*/gi;
const NUOVA_R = /(?<![a-zà-ú])(?:nuov[ao]|un'altra|crea|creami|una\s+task)(?![a-zà-ú])/i;
/* non ho fatto niente di quella cosa: «la finisco domani» allora la rimanda. «Non sono riuscito a finirla» invece e' a meta' */
const NIENTE_R = /(?<![a-zà-ú])è\s+(?:\S+\s+)?ferm[oa](?![a-zà-ú])|(?<![a-zà-ú])niente(?=\s+[a-zà-ú])|(?<![a-zà-ú])(?:ancora|devo)\s+(?:da\s+)?(?:iniziar|cominciar)|(?<![a-zà-ú])non\s+(?:ce\s+)?(?:l'|l[aei]\s+)?(?:ho|sono|abbiamo)\s+(?:(?:ancora|proprio|neanche|nemmeno|neppure|mai|più)\s+)?(?:fatt|iniziat|cominciat|toccat|guardat|avut|trovat|mandat|chiamat|riuscit[oa]\s+(?:a|ad)\s+(?!fin|complet|termin|conclud))/i;
/* una frase, divisa in racconto e ordini: [{ tipo, pron, t, grezzo }] */
function pezziRap(s) {
  const ev = []; let m;
  VERBO_R.lastIndex = 0; while ((m = VERBO_R.exec(s))) {
    const G = m.groups, tipo = Object.keys(VERBI_RAP).find(c => G[c]), v = G[tipo].toLowerCase(), pre = s.slice(0, m.index), en = (G.en || '').toLowerCase(), inf = /(?:are|ere|ire|ar|er|ir)$/.test(v), stacco = new RegExp(STACCO, 'i').test(pre); let pron = m[1] || m[2] || (/l[aoie]$/.test(en) || en === 'gli' ? en.slice(-2) : '');
    if (!pron && /^(?:sposta|cont)$/.test(tipo) && /[oò]$/.test(v) && /(?<![a-zà-ú])che\s+$/i.test(pre) && !/^fa/.test(v)) pron = 'che';      /* «tranne il video che sposto a domani» */
    if (tipo === 'spunta' && m[1] && v === 'spunta') continue;      /* «togli la spunta» */
    if (/(?:ar|er|ir)$/.test(v) && !en) continue; if (/(?<![a-zà-ú])(?:non|che|si|ha|se|cui|come|riuscit[oa]\s+ad?)\s+$/i.test(pre) && !(/che\s+$/i.test(pre) && pron)) continue;
    if (tipo === 'metti' && /^\s+a\s+posto/i.test(s.slice(m.index + m[0].length))) continue;
    if (tipo === 'cont') { const fare = /^fa/.test(v); if (fare && !pron) continue; if (inf && !m[3] && !stacco && !/(?<![a-zà-ú])(?:da|per|a|devo)\s+$/i.test(pre)) continue; const u = ev[ev.length - 1]; if (inf && u && u.tipo === 'metti' && !u.pron) continue; }
    else if (m[3] ? tipo === 'metti' && !pron : inf && !stacco && !/^(?:slitt|rimand|spost)/.test(v)) continue;
    else if (/^(?:pass|ten|tie)/.test(v) && !pron) continue; else if (!(tipo === 'sposta' && /^salt/.test(v)) && /^(?:segn|cre|programm|pianific|ripet|ricord|lev|salt|cambi|modific|port|allung|accorc|scart)/.test(v) && !stacco && !pron && pre.trim()) { const d = dettoDove(pre.split(/[,;]/).pop()); if (vuotoSp(d.sp) || d.resto.replace(/(?<![a-zà-ú])(?:e|poi|quindi)(?![a-zà-ú])/gi, '').trim()) continue; }
    ev.push({ i: m.index, f: m.index + m[0].length, tipo: tipo, v: v, pron: pron, inf: inf, ric: /^ricord/.test(v) });
  }
  DEVO_R.lastIndex = 0; while ((m = DEVO_R.exec(s))) { const i = m.index, f = i + m[0].length; if (!ev.some(e => e.f > i && e.i <= f && /devo|dovr/i.test(s.slice(e.i, e.f)))) ev.push({ i: i, f: f, tipo: 'devo', pron: '', davanti: m[0] }); if (!m[0].length) DEVO_R.lastIndex++; }
  RACCONTO_R.lastIndex = 0; while ((m = RACCONTO_R.exec(s))) { if (m.index) ev.push({ i: m.index, f: m.index + m[0].length, tipo: 'dico' }); if (!m[0].length) RACCONTO_R.lastIndex++; }
  RIPENSO_R.lastIndex = 0; while ((m = RIPENSO_R.exec(s))) ev.push({ i: m.index, f: m.index + m[0].length, tipo: 'ripenso' });
  ev.sort((a, b) => a.i - b.i); const out = [], testa = s.slice(0, ev.length ? ev[0].i : s.length); if (testa || !ev.length) out.push({ tipo: 'dico', t: testa, grezzo: testa });
  ev.forEach((e, n) => { const f = n + 1 < ev.length ? ev[n + 1].i : s.length; out.push(Object.assign(e, { t: (e.davanti || '') .replace(/(?:devo|dobbiamo|dovr[òo]|dovrei|bisogna|c'è\s+da|poi|anche)\s+/gi, ' ') + s.slice(e.f, f), grezzo: s.slice(e.i, f) })); });
  /* «…alla 2 G work e il preventivo lo faccio dopo»: la cosa nominata in fondo e' del verbo dopo */
  for (let n = 0; n + 1 < out.length; n++) { const a = out[n], b = out[n + 1]; if (['dico', 'ripenso'].includes(a.tipo) || !(b.pron || /^(?:slitt|salt)/.test(b.v || ''))) continue; const q = /(?:,|\s(?:e|poi|ma|mentre))\s+((?:(?:poi|invece|anche)\s+)?(?:il|lo|la|l'|i|gli|le)[\s']\s*[^,]{2,60})$/i.exec(a.t); if (!q) continue; a.t = a.t.slice(0, q.index); a.grezzo = a.grezzo.slice(0, a.grezzo.length - q[0].length); out.splice(n + 1, 0, { tipo: 'dico', t: q[0], grezzo: q[0] }); n++; }
  /* «domani nella 2 G work aggiungi X»: il giorno detto prima del verbo e' suo. Dopo «anzi» si corregge l'ordine di prima */
  for (let n = 0; n < out.length; n++) {
    const a = out[n], b = out[n + 1]; if (a.tipo === 'ripenso') { if (a.t.trim() || !b) a.tipo = 'solo'; else { a.muto = true; b.ripenso = true; } continue; } if (!b || a.tipo !== 'dico' || ['dico', 'ripenso'].includes(b.tipo)) continue;
    const soloQ = x => { const d = dettoDove(x); return !vuotoSp(d.sp) && !d.resto.replace(SOLO_R, '').trim(); }; const ma = a.t.search(/(?<![a-zà-ú])ma\s/i); if (soloQ(a.t) && !(ma > 0 && soloQ(a.t.slice(ma)))) { b.testa = a.t; b.t = a.t + ' ' + b.t; a.muto = true; continue; }
    const j = Math.max(a.t.lastIndexOf(','), a.t.search(/\sma\s(?!.*\sma\s)/i)); if (j > 0 && soloQ(a.t.slice(j + 1))) { b.testa = a.t.slice(j + 1); b.t = b.testa + ' ' + b.t; const g = a.grezzo.length - a.t.length; a.t = a.t.slice(0, j); a.grezzo = a.grezzo.slice(0, g + j); }
  }
  return out;
}
const PULITO = x => { let s = x.replace(/^[\s,:;.]+|[\s,:;.]+$/g, ''), era; do { era = s; s = s.replace(/^(?:(?:e|ma|poi|quindi|anche|pure|per favore|mi|ti|altr[ae]|nuov[aoe]|task|chiamat[ao]|che|si chiama|devo|di|da|per|ricordar\w*|alla|nella|in|a|invece|al\s+suo\s+posto)(?=[\s,:]|$)|(?:una?|un'|la|le|delle|due|tre|quattro|quest[aeo])\s*(?=(?:altr[ae]|nuov[ae]|task)(?![a-zà-ú]))|(?:una?|il|lo|la|le|i|gli|un|l'|un')(?=[\s']|$|(?<=')))[\s,:]*/i, '').replace(/\s+(?:e|poi|in|nel|nella|alla|a|per|di|cos[iì]|per favore|che|no|anche|quindi|invece|ma)$/i, '').replace(/[\s,:;.]+$/, ''); } while (s !== era); return maiu(s.trim()); };
const nomiDi = s => s.split(/\s*[,;]\s*(?:e\s+)?(?!(?:che|perch[eé]|cos[iì]|se|quando|ma|con|per|dove|visto|e)(?![a-zà-ú]))|\s+e\s+(?:poi\s+)?(?=(?:[a-zà-ú]+(?:are|ere|ire|arl[aoie]|erl[aoie]|irl[aoie]))(?![a-zà-ú]))/i).map(PULITO).filter(x => parole(x).length || norma(x).length > 2);
const attributi = s => { const r = { rank: '', cl: null, resto: s }; let m; if ((m = /[\s,]*(?:(?:con|di|a|ad)\s+)?(?:l')?(?:importanza|priorit[aà]|rank)\s+(?:a\s+)?([abc])(?![a-zà-ú])/i.exec(r.resto))) { r.rank = m[1].toUpperCase(); r.resto = r.resto.replace(m[0], ' '); }
  for (const c of CLIENTI.slice().sort((a, b) => b.nome.length - a.nome.length)) { const q = new RegExp('[\\s,]*(?:(?:per|del|al|di|a|come)\\s+)*(?:il\\s+)?cliente\\s+' + c.nome.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(?![a-zà-ú])', 'i').exec(r.resto); if (q) { r.cl = c.id; r.resto = r.resto.replace(q[0], ' '); break; } } return r; };
const QUESTA_R = /^(?:(?:anche|pure|invece)\s+)?(?:quest[ao]|quell[ao]|la stessa|lo stesso|stessa)(?:\s+(?:task|cosa|qui|attivit[aà]))?$/i, SEGUITO_R = /^(?:anche\s+)?(?:la\s+|il\s+|l')?(?:continuazione|seguito|resto|fine|(?:altra|seconda)\s+(?:met[aà]|parte)|met[aà]|parte\s+che\s+manca)(?:\s+(?:d(?:i|el|ell[ao']|ei|elle)\s*)(.+))?$/i, ILRESTO_R = /^(?:tutt[oaie]|(?:tutto\s+)?il resto|(?:tutte\s+)?le altre(?:\s+task)?|gli\s+altri(?:\s+(?:\d+|due|tre|quattro|cinque))?|quelle non fatte|tutto quello che (?:manca|resta))$/i;
const SOLO_R = /(?<![a-zà-ú])(?:e|poi|quindi|allora|per|invece|ma|ok|no|magari|la|a)(?![a-zà-ú])|[,:]/gi;
/* «togli» non elimina mai, a meno che non dica dalla pool: nel dubbio vince il togliere, che non perde niente (28 dicembre 2026) */
const LEVA_V = /^(?:togli|tolg|lev|rimuov)/i, POOL_R = /(?<![a-zà-ú])d(?:alla|al|ella)\s+pool(?![a-zà-ú])/i, DAQUI_R = /(?<![a-zà-ú])(?:da\s+(?:qui|qua|quest[ao](?:\s+(?:sessione|gwork|golden(?:\s+hour)?|lista))?)|dal(?:la|l')?\s*(?:sessione|lista|elenco|rapporto))(?![a-zà-ú])(?!\s*(?:numero\s*)?(?:\d|uno|due|tre|quattro|dopo))/gi;
const ELIMINA_R = /(?<![a-zà-ú])(?:cancell|elimin|annull|scart|butt|lasci\w*\s+(?:perdere|stare)|non\s+(?:mi\s+|ci\s+)?(?:serv|interess)|non\s+(?:\S+\s+){1,3}più(?![a-zà-ú])|dalla\s+pool)/i, NONTOGLI_R = /(?<![a-zà-ú])non\s+(?:l[aoei]\s+|l')?(?:devi\s+|voglio\s+)?(?:togli|tolg|lev|rimuov|cancell|elimin)/i;
/* la sessione nominata in «togli X dalla 2 G work di domani», anche se e' gia' passata */
const sessDetta = (k, s) => { const V = routineFor(k).filter(vuoleRap), G = V.filter(t => !eGold(t)); return s.s === 'gold' ? V.find(eGold) : s.s === 'easy' ? V.find(eEasy) : s.s === 'num' ? G.find(t => numS(t) === s.n) || (s.n === 1 ? G[0] : null) : s.s === 'nome' ? V.find(t => norma(nomeTappa(t)) === norma(s.nome)) : null; };
/* 1 bis, il lavoro fatto che qui non era previsto: «ho lavorato a X», «ho fatto X», «ho (pro)seguito / portato avanti / finito X». Se la task c'e'
   (ieri, pool, altri giorni) entra lei, se no nasce, sempre gia' fatta. I racconti («ho lavorato bene», «tre ore») no (Simone, 29 dicembre 2026) */
const LAV_V = '(?:lavorato|(?:pro)?seguito|continuato|(?:portato|mandato|andat[oa])\\s+avanti|fatto|finito|terminato|completato|concluso|scritto|mandato|preparato|registrato|montato)(?![a-zà-ú])', LAV_AVV = '(?:(?:poi|anche|già|invece|ancora|pure|finalmente|inoltre|oggi|stamattina)\\s+)*';
const LAV_R = new RegExp('^(.*?)(?<![a-zà-ú\'])(?:ho|abbiamo|sono(?=\\s+(?:\\S+\\s+)?andat))\\s+' + LAV_AVV + '(' + LAV_V + ')\\s*(.*)$', 'i'), LAV_NUDO = new RegExp('^\\s*(?:e\\s+|ho\\s+)?' + LAV_AVV + '(' + LAV_V + ')\\s*(.*)$', 'i'), LAV_ART = '(?:il|lo|la|i|gli|le|una?|uno)\\s+|(?:l|un)\'\\s*', LAV_PREP = '(?:ad?|al|allo|alla|ai|agli|alle|su|sul|sullo|sulla|sui|sugli|sulle)\\s+|(?:all|sull)\'\\s*';
const LAV_DURA = '(?:per\\s+)?(?:circa\\s+)?(?:(?:un|mezz)\'?\\s*ora|\\S+\\s+or[ae]|\\S+\\s+minuti)(?:\\s+e\\s+(?:mezz[ao]|un\\s+quarto))?|tutt[ao]\\s+(?:l[ao]\\s+|il\\s+)?(?:tempo|mattin[ao]|mattinata|pomeriggio|giorno|giornata|sera|sessione)', LAV_TESTA = new RegExp('^(?:(?:' + LAV_DURA + '|bene|male|molto|tanto|poco|parecchio|solo|soltanto|ancora|anche|poi|oggi|stamattina|un\\s+(?:po\'?|pochino|sacco))(?=\\s|$)|a\\s+lavorare(?=\\s))\\s*', 'i'), LAV_CODA = new RegExp('\\s+(?:' + LAV_DURA + '|bene|male|molto|tanto|oggi|stamattina|stamani|adesso|insieme|un\\s+po\'?|e\\s+basta|e|poi|anche|in\\s+questa\\s+sessione|nella\\s+golden(?:\\s+hour)?)\\s*$', 'i');
const LAV_NO = /^(?:(?:buon|ottim|gran|bel|piccol|brev|altr|tant|molt|divers|poc|mi|tutt|sol|po'?|un)[a-z]*\s+)*(?:casa|lungo|fondo|massimo|meglio|computer|pc|ritmo|rilento|distanza|mano|sacco|po'?|or[ae]|minut[oi]|mattin[ao]|mattinata|pomeriggio|sera|serata|notte|giorn[oi]|giornata|tempo|tard[io]|presto|prima|bene|male|pausa|colazione|pranzo|cena|merenda|doccia|fatica|schifo|casino|finta|error[ei]|sbaglio|possibile|passi?|progressi|sforz[oi]|giro|confusione|così|niente|nulla|metà|quasi|cos[ae]|task|attività|lavor[oi]|lavorare|resto|tutt[oaie]|quell[oaie]|quest[oaie]|sessione|golden|gwork|consigli[oi]?|istruzioni)(?![a-zà-ú])/i;
const LAV_IERI = /\s*(?<![a-zà-ú])(?:(?:che\s+)?(?:avevo\s+)?(?:iniziat|cominciat|lasciat|rimast)[oa]\s+)?(?:(?:di|da)\s+)?ieri(?![a-zà-ú])/i, LAV_TASK = /^(?:(?:stess[ao]|mi[ao]|altr[ao])\s+)?(?:task|attivit[aà]|lavoro|cosa)(?:\s+(?:(?:che\s+si\s+chiama|d(?:i|el|ella|ello|ei|elle|egli)|sul?|sulla|sulle|per)\s+|(?:dell|sull)')|\s*$)/i;
/* scritto, mandato…: il verbo resta nel nome («Scritto il copione»). Un messaggio a qualcuno, il caffe' o la borsa non sono task */
const LAV_AZ = /^(?:scri|mand|invi|prepar|registr|mont)/i, LAV_AZNO = /^(?:(?:messagg\w*|vocal[ei]|whatsapp|sms|e-?mail|mail)(?:\s+(?:ad?|al|allo|alla|ai|agli|alle)\s.*|\s+all'.*)?|(?:via|giù|fuori|caffè|borsa|zaino|valigi[ae]|letto|tavola|mangiare)(?![a-zà-ú]).*)$/i, azLav = w => w.slice(0, 3).toLowerCase().replace('inv', 'man');
/* «il preventivo l'ho fatto»: la cosa detta prima del verbo */
const LAV_PRON = /^\s*(?:poi\s+|invece\s+)?(?:l'|l[aeio]\s+)\s*(?:ho|abbiamo)\s+(?:(?:poi|già|anche|invece|finalmente)\s+)*(fatt|finit|terminat|completat|conclus|scritt|mandat|preparat|registrat|montat|portat)[oaie](\s+avanti)?(?![a-zà-ú])/i, LAV_ART0 = /^(?:il|lo|la|i|gli|le|un[ao]?)\s|^(?:l|un)'/i;
function lavoroPrima(p0, p) {
  const m = p0 && p0.tipo === 'dico' && LAV_PRON.exec(p.grezzo); if (!m) return []; let c = p0.grezzo; const nega = /(?<![a-zà-ú])(?:non|è|sono|parte|metà)(?![a-zà-ú])/i;
  if (FATTA.test(c) || !/^\s*l[ei]\s/i.test(p.grezzo)) c = c.split(/[,:]|\s+(?:e|poi|ma|mentre)\s+/i).pop(); c = c.replace(/^[\s,]*(?:(?:e|poi|ma|anche|invece)\s+)*/i, '').trim(); return !LAV_ART0.test(c) || FATTA.test(c) || nega.test(c) ? [] : lavoroDetto('ho ' + m[1] + 'o' + (m[2] || '') + ' ' + c);
}
/* torna [{ q: la cosa, v: scritto/mandato…, n: il nome, ieri, fin }] */
function lavoroDetto(s) {
  s = s.replace(/(?<![a-zà-ú'])([a-zà-ú]+)(?:\s+\1)+(?![a-zà-ú'])/gi, '$1').trim(); const m = LAV_R.exec(s), n = m || LAV_NUDO.exec(s); if (!n) return [];
  if (m && /(?<![a-zà-ú])(?:non|né|mai|neanche|nemmeno|ieri)(?![a-zà-ú])|(?:(?<![a-zà-ú])(?:che|quando|se|dopo|appena|cosa|quello|quanto|come|dove|cui|l[aoei]|ci|ne|mi|ce)|')\s*$/i.test(m[1])) return [];
  let v = m ? m[2] : n[1], o = (m ? m[3] : n[2]).split(/\s+(?:ma|per[òo]|perch[eé]|quindi|cos[iì]|mentre|anche\s+se|al\s+posto|invece|tranne|(?:e\s+)?(?:(?:mi|ci|si)\s+)?(?:sono|è|era|va|devo|manca))(?![a-zà-ú])/i)[0]; const lista = /^\s*:/.test(o), out = []; o = o.replace(/^\s*:?\s*(?:e\s+)?/i, '');
  if (/(?<![a-zà-ú])ieri\s*$/i.test(o) && !/(?:di|da|iniziat\w|cominciat\w|lasciat\w)\s+ieri\s*$/i.test(o)) return [];
  for (const [j, p] of o.split(new RegExp('\\s*,\\s*(?:e\\s+)?|\\s+(?:e|poi)\\s+(?=' + LAV_AVV + '(?:' + LAV_V + '|' + LAV_ART + '|' + LAV_PREP + '))', 'i')).entries()) {
    let q = p.trim(), era; const w = new RegExp('^' + LAV_AVV + '(' + LAV_V + ')\\s*', 'i').exec(q); if (w) { v = w[1]; q = q.slice(w[0].length); } const lav = /^(?:lavor|continu|andat)/i.test(v), vero = new RegExp('^(?:' + LAV_ART + '|' + LAV_PREP + ')', 'i');
    if (lav) do { era = q; q = q.replace(LAV_TESTA, ''); } while (q !== era); if (j && !w && !lista && !vero.test(q)) break;
    const pr = new RegExp('^(?:' + LAV_PREP + (/^andat/i.test(v) ? '|(?:con|col)\\s+' : '') + ')', 'i').exec(q), nudaA = pr && /^(?:a|su)\s/i.test(pr[0]); if (lav && !lista && !pr && !vero.test(q)) break; if (pr && !lav && !w && !j) break;
    if (pr) { q = q.slice(pr[0].length); if (/^(?:mi[aeo]|miei|nostr\w)\s/i.test(q)) q = ({ a: 'la ', e: 'le ', i: 'i ' }[/^\S*?(a|e|i)?\s/.exec(pr[0])[1]] || 'il ') + q; }
    q = q.replace(/^di\s+(?=[a-zà-ú]+(?:are|ere|ire|rre)(?![a-zà-ú]))/i, ''); const ieri = LAV_IERI.test(q); q = q.replace(LAV_IERI, ' ').trim(); do { era = q; q = q.replace(LAV_CODA, ''); } while (q !== era); const piena = q, az = LAV_AZ.test(v) && !/avanti/i.test(v);
    const nuda = q.replace(new RegExp('^(?:' + LAV_ART + ')', 'i'), ''), senza = nuda.replace(LAV_TASK, '').replace(new RegExp('^(?:' + LAV_ART + ')', 'i'), ''); if (senza !== nuda) q = senza; else if (!/^(?:mi[aeo]|miei|nostr\w)\s/i.test(nuda)) q = nuda; q = q.replace(/[\s.,;:!?]+$/, '');
    if (!q && !ieri) continue; if (q && ((az && LAV_AZNO.test(q)) || (LAV_NO.test(senza) && !(nudaA && /^gwork/i.test(senza))) || VAGO.test(q) || !parole(q).length || /^(?:di|da|in|con|per|a|che)\s/i.test(q))) { if (lista) continue; break; } out.push({ q: q, v: az ? v : '', n: az && q ? v + ' ' + (senza === nuda ? piena : q) : q, ieri: ieri, fin: az || /^(?:fatto|finito|term|compl|concl)/i.test(v) });
  }
  return out;
}
/* la task gia' scritta di cui parla: ieri, la pool, oggi in un'altra sessione, gli altri giorni. `q` vuoto = «la task di ieri» */
function cercaLavoro(d, qui) {
  const k1 = kPiu(qui.k, -1), g0 = (puntoDi(qui.k, qui.id) || {}).gws, altro = x => !!d.v && LAV_AZ.test(x.nome) && /^\S+(?:are|ere|ire)(?![a-zà-ú])/i.test(x.nome) && azLav(x.nome) !== azLav(d.v), T = tstore.tasks.filter(x => !x.evento && !altro(x) && !(x.giorno === qui.k && gwsDi(x.gws).includes(g0))), nn = new Set((mancate[k1] || []).map(x => norma(x.nome))), di = x => x.giorno === k1 || (!x.giorno && nn.has(norma(x.nome))), ap = T.filter(x => !fattaT(x)), I = [ap.filter(di), T.filter(x => di(x) && fattaT(x))];
  if (d.ieri) for (const l of I) { if (!d.q) { if (l.length === 1) return l[0]; continue; } const n = parole(d.q).length, c = l.map(x => [coperte(d.q, x.nome), x]).sort((a, b) => b[0] - a[0]), y = taskCome(l, d.q); if (y) return y; if (c.length && c[0][0] / n >= .6 && (!c[1] || c[1][0] < c[0][0])) return c[0][1]; }
  if (!d.q) return null; for (const l of [I[0], ap.filter(x => !x.giorno), T.filter(x => x.giorno === qui.k), ap.filter(x => x.giorno > qui.k).sort((a, b) => (a.giorno < b.giorno ? -1 : 1)), ap]) { const y = taskCome(l, d.q) || (d.v && taskCome(l, d.n)); if (y) return y; } return null;
}
/* l'ordine che la porta qui, fatta. Se e' in programma piu' avanti e non dice di averla finita, resta anche la' */
function ordLavoro(d, y, v, qui) {
  const l = routineFor(qui.k), i = l.findIndex(t => t.id === qui.id), g = /(?<![a-zà-ú])(?:g|gi|ji|gì|jay)[\s.\-]{0,2}w[a-z]*(?![a-zà-ú])/i.exec(v), nome = y ? y.nome : maiu((d.n || d.q).replace(/gwork/g, g ? g[0] : 'G Work')), poi = !!y && !fattaT(y) && (y.giorno > qui.k || (y.giorno === qui.k && gwsDi(y.gws).some(w => l.findIndex(t => t.gws === w) > i)));
  return { modo: 'nuova', fatta: true, detta: true, nome: nome.slice(0, 200), c: '+' + norma(nome), sua: y ? y.id : null, anche: !!y && (fattaT(y) || (poi && !d.fin)), sp: null, frase: nome };
}
/* ---- la riserva, quando Claude non c'e': «non l'ho fatta» e «non ho fatto nulla» (Simone, 29 dicembre 2026) ----
   Il rapporto come lo leggono le regole: gli stessi fatti, con la dettatura rimessa a posto («non lo fatta», «non l ho finita») e un punto
   dove una cosa finisce e ne comincia un'altra. Serve solo a leggere: le parole scritte da me non cambiano */
const PART_R = '(?:' + FATTO + '|terminat[oaie]|conclus[oaie]|iniziat[oaie]|cominciat[oaie]|toccat[oaie])(?![a-zà-ú])', AVV_R = '(?:(?:ancora|proprio|più|mai|neanche|nemmeno|neppure|poi|purtroppo|oggi|già|anche|invece|manco|tutt[oaie])\\s+)*';
const NIENTE_W = '(?:niente|nulla|un\\s+(?:cazzo|tubo|accidente)|una\\s+mazza|nessun[ao]?\\s+(?:task|cosa|attività)|nessun[ao]?(?=\\s*(?:[.,;\\n]|$))|zero)(?![a-zà-ú])', NULLA_R = new RegExp('(?<![a-zà-ú])non\\s+(?:ci\\s+)?(?:ho|abbiamo|sono|siamo)\\s+(?:(?:fatt[oa]|fare|finit[oa]|finire|conclus[oa]|concludere|combinat[oa]|combinare|completat[oa]|completare|terminat[oa]|portat[oa]|portare|a\\s+termine|avanti|lavorat[oa]|lavorare|spuntat[oa]|proprio|ancora|praticamente|assolutamente|quasi|poi|oggi|davvero|più|avuto|il|tempo|modo|di|per|riuscit[oaie]|in|mai|potuto|purtroppo|su|a|qui)\\s+)*' + NIENTE_W, 'gi');
function piana(v) {
  let s = v.replace(/[’`]/g, '\'').replace(/(?<![a-zà-ú])nn(?![a-zà-ú])/gi, 'non').replace(new RegExp('(?<![a-zà-ú])non\\s+(?:l\\s*\'?\\s*h?o|la)\\s+(?=' + AVV_R + PART_R + ')', 'gi'), 'non l\'ho ').replace(new RegExp('(?<![a-zà-ú])non\\s+o\\s+(?=' + AVV_R + PART_R + ')', 'gi'), 'non ho ');
  s = s.replace(/(?<![a-zà-ú])non\s+(ho|abbiamo)\s+fatto\s+(?:altro|niente|nulla)\s+(?:altro\s+)?(?:che|oltre\s+a)\s+/gi, '$1 fatto ').replace(new RegExp('(' + NULLA_R.source + ')\\s*,?\\s*(?:tranne|eccetto|a\\s+parte|salvo|se\\s+non|solo|soltanto)\\s+(?!ho\\s)', 'gi'), '$1. Ho fatto ').replace(new RegExp('(?<![a-zà-ú])(?:a\\s+parte|tranne|eccetto|oltre\\s+a)\\s+([^.,;\\n]{3,60}?)\\s*,?\\s+(?=' + NULLA_R.source + ')', 'gi'), 'Ho fatto $1. ');
  s = s.replace(/\s*\n\s*(?=(?:d(?:i|el|ello|ella|ei|egli|elle)|per|con|ad?|su)\s|(?:dell|all|sull)')/g, ' ').replace(/(\s(?:no|sì|si))\s+(?=(?:il|lo|la|i|gli|le)\s|l')/gi, '$1, ');
  return s.split(/([.,;!?\n]+)/).map((x, n) => {
    if (n % 2) return x; let out = '', m; const R = /(?<![a-zà-ú'])(?:non\s+)?(?:ce\s+)?(?:l'|(l[ei])\s+)\s*(?:ho|abbiamo)(?![a-zà-ú])/gi;
    while ((m = R.exec(x))) {
      const testa = x.slice(0, m.index), f = FATTA.exec(testa); if (f) { let j = -1, q; const N = /\s+(?:(?:e|poi|ma)\s+)*(?=(?:il|lo|la|i|gli|le)\s+[a-zà-ú]|l'(?!ho))/gi; while ((q = N.exec(testa))) { if (!/(?<![a-zà-ú])(?:di|a|da|in|con|su|per|tra|fra|ad|tutt[oaie])$/i.test(testa.slice(0, q.index)) && parole(testa.slice(f.index + f[0].length, q.index).replace(new RegExp(PART_R + '|(?<![a-zà-ú])(?:pro)?seguit[oaie]|continuato|ho(?![a-zà-ú])', 'gi'), ' ')).length && !(m[1] && j >= 0 && /\se\s/i.test(q[0]))) j = q.index; } if (j > 0) { out += testa.slice(0, j) + '. '; x = x.slice(j).replace(/^\s+(?:(?:e|poi|ma)\s+)*/i, ''); R.lastIndex = 0; continue; } }
      const c = new RegExp('^' + AVV_R + PART_R + '(?=\\s+(?:il|lo|la|i|gli|le|ho|poi|e\\s+(?:ho|poi)|' + FATTO + ')(?![a-zà-ú])|\\s+l\')', 'i').exec(x.slice(m.index + m[0].length).trimStart());
      if (c && parole(testa).length) { const z = m.index + m[0].length + /^\s*/.exec(x.slice(m.index + m[0].length))[0].length + c[0].length; out += x.slice(0, z) + '. '; x = x.slice(z).trimStart(); R.lastIndex = 0; }
    } return out + x;
  }).join('');
}
/* «non ho fatto nulla»: 2 lo dice chiaro, 1 una parola sola («niente», «zero», «saltata»), che da sola vale tutto e in mezzo a una frase no.
   «Nulla di X» vale solo per X, «nient'altro» non vale niente */
function nullaDetto(v) {
  const s = piana(v), GEN = /^\s+di\s+(?:che|buono|utile|concreto|nuovo|speciale|importante|quell[oaie]|quest[oaie]|ciò|quanto|niente|previsto|tutto)(?![a-zà-ú])/i; let m; NULLA_R.lastIndex = 0;
  while ((m = NULLA_R.exec(s))) { const d = s.slice(m.index + m[0].length); if (/quasi/i.test(m[0])) return 0; if (!/^\s*(?:'\s*)?altr[oa]/i.test(d) && (!/^\s+(?:d(?:i|el|ello|ella|ei|egli|elle)\s|dell'|sul|sull[ao']|per\s+(?:il|la|lo|l'|i|gli|le)\s*(?!momento|resto))/i.test(d) || GEN.test(d))) { NULLA_R.lastIndex = 0; return 2; } }
  if (/(?<![a-zà-ú])(?:il\s+resto|le\s+altre(?:\s+task)?|gli\s+altri)\s+(?:no|niente|nulla|non\s+(?:l'|l[ei]\s+)\s*ho\s+(?:fatt|toccat|iniziat))/i.test(s) || /(?<![a-zà-ú])non\s+ho\s+(?:fatto\s+(?:la|questa)\s+sessione|(?:proprio\s+)?lavorato\s*(?:[.,;\n]|$))|(?<![a-zà-ú])(?:ho\s+)?saltat[oa]\s+(?:tutt[oa]|(?:tutta\s+)?(?:la|questa)\s+(?:sessione|gwork|g\s*-?\s*work))|(?<![a-zà-ú])sessione\s+(?:è\s+|l'ho\s+)?saltata|(?<![a-zà-ú])(?:la|questa)\s+sessione\s+non\s+l'ho\s+fatta/i.test(s)) return 2;
  return s.split(/[.,;!?\n]+/).some(x => /^\s*(?:(?:oggi|allora|e|beh|purtroppo|è|stavolta|tutt[oa]|fatt[oa])\s+)*(?:niente|nulla|zero|nada|saltat[oa]|nessuna|nulla\s+di\s+fatto|niente\s+di\s+niente)(?:\s+(?:oggi|tutt[oa]|task|fatt[oa]|purtroppo|di\s+(?:fatto|niente|nulla)))*\s*$/i.test(x)) ? 1 : 0;
}
/* ne ha fatta una parte: «metà», «iniziata», «quasi». Allora «non l'ho finita, continuo dopo» prosegue, se no e' rimandata */
const PARTE_R = /(?<![a-zà-ú])(?:met[aà](?!\s+ads)|quasi|iniziat\w|cominciat\w|una\s+parte|un\s+po'?|avanti|in\s+parte|\S+\s+su\s+(?:\d+|due|tre|quattro|cinque|sei|sette|otto|nove|dieci))(?![a-zà-ú])/i, aMeta = (v, nome) => v.split(/[.;!?\n]+/).some(f => coperte(nome, f) && PARTE_R.test(f.replace(/(?<![a-zà-ú])non\s+(?:\S+\s+){0,3}?(?:iniziat|cominciat)\w*/gi, ' ')));
/* il cliente detto nella frase non e' quello dell'appuntamento: «ho fatto la call e mandato il contratto a Rossi» non e' la call con un altro */
const altroNome = (fr, nome) => { const l = [...fr.matchAll(/(?<![a-zà-ú])(?:a|ad|con|di|del|per|da)\s+([A-ZÀ-Ú][a-zà-ú]{2,})/g)].map(m => m[1]).concat(CLIENTI.map(c => c.nome).filter(n => (' ' + norma(fr) + ' ').includes(' ' + norma(n) + ' '))).filter(n => parole(n).length && !(typeof GW_IO === 'object' && norma(GW_IO.nome) === norma(n))); return l.length > 0 && !l.some(n => coperte(n, nome)); };
/* legge il rapporto: { resto: la parte che racconta, su: spuntate, togli, ord, no: non capite, tutte: le non fatte vanno la' } */
function leggiOrdini(v, qui, salvato) {
  const R = { resto: v, su: new Set(), giu: new Set(), togli: [], ord: [], no: [], tutte: null }, i = routineFor(qui.k).findIndex(x => x.id === qui.id); if (i < 0) return R;
  const righe = previste(qui.k, i).filter(r => !r.ferma), frasi_ = x => dettato(x).split(/([.;!?\n]+(?!\d)\s*)/), vecchie = new Set(salvato ? frasi_(salvato).map(norma).filter(Boolean) : []), niente = new Set(), avviate = new Set(), AVVIATA_R = /(?<![a-zà-ú])(?:met[aà](?!\s+ads)|quasi|iniziat\w|cominciat\w|una\s+parte|un\s+po'?|\S+\s+su\s+(?:\d+|due|tre|quattro|cinque|sei|sette|otto|nove|dieci)|non\s+(?:ho|sono)\s+(?:\S+\s+){0,3}?(?:fini|complet|termin)\w*)(?![a-zà-ú])/i; let ultimoP = null, restoP = false, ultimoG = null, tema = null, resto = '', toccato = false, ultimo = null;
  const quale_ = s => { const l = righe.map(r => [coperte(r.nome, s), coperte(r.nome, s) / (parole(r.nome).length || 1), r]).filter(x => x[0]).sort((a, b) => b[0] - a[0] || b[1] - a[1]); return l.length && (!l[1] || l[1][0] < l[0][0] || l[1][1] < l[0][1]) ? l[0][2] : null; };
  const riga = r => ({ nome: r.nome, c: norma(r.nome), r: r, non: niente.has(norma(r.nome)) }), metti = o => { R.ord.push(o); tema = o; ultimo = () => { R.ord = R.ord.filter(y => y !== o); }; return o; }, ordDi = c => R.ord.find(y => y.c === c && y.qui), senzaOrd = c => { R.ord = R.ord.filter(y => y.c !== c || !y.qui); };
  /* «no anzi, domani»: resta quello che non ha ridetto */
  const unisci = (a, b, piu) => { if (!a || a.def || b.pool || a.pool) return b; if (piu) return { kk: b.kk.length && b.kk[0] !== a.kk[0] ? a.kk.concat(b.kk) : a.kk, ss: a.ss.concat(b.ss), dopo: b.dopo || a.dopo, prima: b.prima || a.prima, parte: b.parte || a.parte, ore: b.ore || a.ore, pool: false }; return { kk: b.kk.length ? b.kk : a.kk, ss: b.ss.length ? b.ss : b.dopo || b.parte ? [] : a.ss, dopo: b.dopo || (b.kk.length || b.ss.length ? '' : a.dopo), prima: b.prima, parte: b.parte, ore: b.ore || null, pool: false }; };
  /* due ordini sulla stessa task: vale l'ultimo. L'importanza e il cliente si aggiungono a quello che c'e' */
  const diRiga = (r, o) => {
    const c = norma(r.nome), g = ordDi(c); R.togli = R.togli.filter(n => norma(n) !== c); const prima = g && Object.assign({}, g); if (!g) return metti(Object.assign({ nome: r.nome, c: c, qui: true }, o));
    if (o.modo !== 'cambia') { g.sp = o.modo === g.modo && !o.ripenso ? unisci(g.sp, o.sp, o.piu && !stessoSp(g.sp, o.sp, qui)) : unisci(g.modo === 'cambia' ? null : g.sp, o.sp); g.modo = o.modo; g.spunta = o.spunta; } if (o.rank) g.rank = o.rank; if (o.cl) g.cl = o.cl; tema = g; ultimo = () => { Object.assign(g, prima); }; return g;
  };
  const leva_ = r => { const c = norma(r.nome); R.togli = R.togli.filter(n => norma(n) !== c); senzaOrd(c); metti({ modo: 'leva', nome: r.nome, c: c, qui: true, sp: null }); };
  const cancella = r => { const c = norma(r.nome); senzaOrd(c); R.togli = R.togli.filter(n => norma(n) !== c); R.togli.push(r.nome); tema = Object.assign(riga(r), { tolta: true }); ultimo = () => { R.togli = R.togli.filter(n => norma(n) !== c); }; };
  /* «il video e il follow up»: due cose, se sono tutte e due qui */
  const nomiQui = s => { const l = s.split(/\s*,\s*(?:e\s+)?|\s+e\s+/i).map(PULITO).filter(Boolean); return l.length > 1 && l.every(q => { const r = quale_(q); return r && coperte(q, r.nome) === parole(q).length; }) ? l : nomiDi(s); };
  const l0 = frasi_(v); for (let n = 0; n < l0.length; n += 2) {
    const fr = l0[n], sep = l0[n + 1] || ''; if (!fr.trim()) { resto += fr + sep; continue; } const vecchia = vecchie.has(norma(fr)); let kFr = null, dico = ''; const via = () => { toccato = true; }, prima = vecchia && { ord: R.ord.map(o => [o, Object.assign({}, o)]), no: R.no.slice(), togli: R.togli.slice(), tutte: R.tutte };
    const pezzi_ = pezziRap(fr); for (const p of pezzi_) {
      if (p.muto) { via(); continue; }
      if (p.tipo === 'dico') {
        /* porta qui il lavoro detto, se non e' gia' una riga */
        const porta = l => { for (const d of l) {
          const q1 = d.q.replace(/(?<![a-zà-ú\d])(?:\d+|due|tre|quattro|cinque|sei|sette|otto|nove|dieci)(?![a-zà-ú\d])/gi, ' '); if (d.q && (righe.some(r => parlaDi(r, d.q) || (parole(q1).length && coperte(q1, r.nome) === parole(q1).length)) || taskCome(righe, d.q) || (d.v && taskCome(righe, d.n)) || routineFor(qui.k).some(t => !vuoleRap(t) && coperte(d.q, nomeTappa(t)) === parole(d.q).length))) continue;
          const y = cercaLavoro(d, qui); if (!d.q && !y) { if (!vecchia) R.no.push(p.grezzo); continue; } const o = ordLavoro(d, y, v, qui); if (!R.ord.some(e => e.c === o.c)) metti(o);
        } };
        const n1 = pezzi_[pezzi_.indexOf(p) + 1], p0 = pezzi_[pezzi_.indexOf(p) - 1]; if (ultimoP && !ultimoP.g) porta(lavoroPrima(p0, p));
        const tieni = []; ultimoP = null; restoP = false; if (tema && tema.fatta && /(?<!non\s+)(?<![a-zà-ú])(?:l'|l[aeio]\s+)\s*ho\s+(?:\S+\s+)?(?:finit|terminat|completat|conclus|chius)/i.test(p.grezzo) && !fattaT(findTask(tema.sua) || {})) tema.anche = false;
        for (const y of p.grezzo.split(/([,]|(?<![a-zà-ú])(?:e|poi|ma|per[òo]|mentre)(?![a-zà-ú]))/i)) {
          if (!y.trim() || /^(?:,|e|poi|ma|per[òo]|mentre)$/i.test(y.trim())) { tieni.push(y); continue; }
          const g = quale_(y), nega = /(?<![a-zà-ú])non(?![a-zà-ú])/i.test(y), quasi = AVVIATA_R.test(y), daF = /(?<![a-zà-ú])(?:va|vanno|andr[àa]|deve\s+essere)\s+[a-zà-ú]+(?:at|it|ut|tt|us)[oaie](?![a-zà-ú])/i.test(y), fatto = FATTA.test(y) && !nega && !daF, lho = !g && fatto && !quasi && /^\s*(?:invece\s+)?(?:l'|l[aei]\s+)\s*(?:ho|abbiamo)(?![a-zà-ú])/i.test(y); if (g) tema = riga(g); const c = tema && tema.c;
          ultimoP = { t: y, g: g }; restoP = ILRESTO_R.test(y.trim().replace(/^(?:invece|allora)\s+/i, ''));
          if (tema && quasi && !NIENTE_R.test(y)) avviate.add(c); if (tema && NIENTE_R.test(y)) { tema.non = true; niente.add(c); avviate.delete(c); } else if (g && fatto) { tema.non = false; niente.delete(c); }
          if (g && fatto && !quasi && !(g.ev && altroNome(fr, g.nome))) { const w = parole(y).filter(q => !/^(?:complet|finit|fatt|termin|ogg|anch)/.test(q)); if (w.length && coperte(w.join(' '), g.nome) / w.length >= .5) R.su.add(c); }
          if (lho && tema && tema.r) { R.su.add(c); tema.non = false; niente.delete(c); via(); } if (tema && (p.ripenso || g || lho) && fatto && !quasi) { const o = ordDi(c); if (o && (p.ripenso || o.modo === 'sposta')) { senzaOrd(c); R.su.add(c); via(); } R.togli = R.togli.filter(q => norma(q) !== c); }
          const D = dettoDove(y), sD = D.sp, futuro = sD.kk.some(k => k > oggiK()) || sD.ss.length || !!sD.parte; if (sD.kk.length && sD.kk[0] > oggiK()) kFr = sD.kk[0];
          if (!g && !fatto && sD.kk.some(k => k >= oggiK()) && /(?<![a-zà-ú])(?!(?:dopo|sono|solo|questo|tardi|mercoled|sabato|primo|secondo|pomeriggio|tempo|giorno|lavoro)(?![a-zà-ú]))[a-zà-ú]{3,}o(?![a-zà-ú])/i.test(D.resto) && !nega) { R.no.push(y); continue; } if (!tema || !tema.r) { tieni.push(y); continue; }
          /* «X non serve piu'» e' tolta; «X rimandato a domani», «X domani» e «non ce l'ho fatta, domani» e' rimandata */
          if (/(?<![a-zà-ú])non\s+(?:mi\s+|ci\s+)?(?:serv\w+|interessa)(?:\s+più(?![a-zà-ú])|\s*$)|(?<![a-zà-ú])non\s+(?:l[aoei]\s+)?(?:faccio|facciamo|devo\s+fare?|si\s+fa)\w*\s+più(?![a-zà-ú])/i.test(y)) { via(); cancella(tema.r); continue; }
          if (g && /(?<![a-zà-ú])(?:tolt|cancellat|eliminat)[oa](?![a-zà-ú])/i.test(y) && !nega) { via(); if (/(?<![a-zà-ú])tolt/i.test(y) && !POOL_R.test(y)) leva_(tema.r); else cancella(tema.r); continue; } if (g && daF && futuro) { via(); const m = /(?:finit|complet|termin|conclus)/i.test(y) ? 'continua' : 'sposta'; diRiga(tema.r, { modo: m, sp: sD, spunta: m === 'continua' }); continue; }
          const r = D.resto.replace(SOLO_R, ' ').trim(), solaCoda = !g && tema.non && futuro && !r, nudo = g && futuro && !nega && !fatto && parole(r).length && coperte(r, g.nome) === parole(r).length;
          if (solaCoda || nudo || (g && futuro && /(?<![a-zà-ú])(?:rimandat|spostat|rinviat|slittat|posticipat)[oaie](?![a-zà-ú])/i.test(y) && !/(?<![a-zà-ú])non\s+(?:l'|l[aei]\s+)?(?:ho|è|sono)\s+(?:stat\w\s+)?(?:rimandat|spostat|rinviat)/i.test(y))) { via(); diRiga(tema.r, { modo: 'sposta', sp: sD }); continue; }
          if (g && futuro && !fatto && !nega) { via(); R.no.push(y); continue; } tieni.push(y);
        }
        /* «…e il preventivo lo rimando»: quel nome e' del verbo dopo. «Ieri ho lavorato a» non e' di questa sessione */
        const suoT = ultimoP && ultimoP.g ? tema : null, lav = p0 && /(?<!(?<![a-zà-ú])d[ia]\s)(?<![a-zà-ú])ieri(?:\s+[a-zà-ú]+)?\W*$/i.test(p0.grezzo) ? '' : n1 && (n1.pron || /^\s*(?:non\s+)?(?:l'|l[aeio]\s+)\s*ho(?![a-zà-ú])/i.test(n1.grezzo)) ? p.grezzo.replace(/(?:,|\s(?:e|poi|ma|mentre))\s+(?:(?:poi|invece|anche)\s+)?(?:il|lo|la|l'|i|gli|le)[\s']\s*[^,]{2,60}$/i, '') : p.grezzo;
        porta(lavoroDetto(lav));
        if (suoT) tema = suoT;
        ultimoG = tieni; dico += tieni.join(''); continue;
      }
      const d = dettoDove(p.t, kFr), at = attributi(d.resto); let sp = d.sp; if (!sp.ore && ['metti', 'sposta', 'cont', 'devo'].includes(p.tipo) && !routineFor(sp.kk[0] || oggiK()).some(t => !vuoleRap(t) && parole(at.resto).length && coperte(nomeTappa(t), at.resto) && !taskCome(righe, PULITO(at.resto.replace((oreIn(at.resto) || { m: '' }).m, ' '))))) { const o = oreIn(at.resto); if (o) { sp.ore = o.a > o.da ? { da: o.da, a: o.a } : { da: o.da }; at.resto = at.resto.replace(o.m, ' '); } } if (sp.kk.length) kFr = p.tipo === 'devo' ? sp.kk[0] : null; else if (kFr && !sp.pool && (p.tipo === 'metti' || p.tipo === 'devo' || !vuotoSp(sp)) && !(p.pron && vuotoSp(sp))) sp.kk = [kFr];
      const ogg = PULITO(at.resto), grezza = at.resto.replace(/^[\s,:;.]+|[\s,:;.]+$/g, '').replace(/^(?:e|poi)\s+/i, '').replace(/\s+(?:e|poi|invece|quindi|ma)$/i, ''), detto = !vuotoSp(sp), pr = p.pron || QUESTA_R.test(grezza) || (!parole(ogg).length && norma(ogg).length < 3), anche = /(?<![a-zà-ú])anche(?![a-zà-ú])/i.test(p.grezzo), invece = /(?<![a-zà-ú])invece(?![a-zà-ú])/i.test(p.grezzo), seg = SEGUITO_R.exec(grezza), nuovaD = NUOVA_R.test(p.grezzo);
      if (p.tipo === 'solo') {
        via(); if (/(?<![a-zà-ú])(?:lascia\w*|niente|fa\s+niente|non)(?![a-zà-ú])|no[\s,]*$/i.test(p.grezzo) && !detto) { if (/(?<![a-zà-ú])ho(?![a-zà-ú])/.test(p.t)) dico += ' ' + p.t; else if (ultimo) { ultimo(); ultimo = null; } }
        else if (detto && R.ord.length) { const u = R.ord.includes(tema) ? tema : R.ord[R.ord.length - 1]; u.sp = unisci(u.sp, sp); } else if (p.t.trim()) dico += ' ' + p.t; continue;
      }
      if (p.tipo === 'metti' && !p.pron && /(?<![a-zà-ú])come\s+(?:fatt|finit|complet)[a-z]*\s*$/i.test(at.resto)) { const r = quale_(at.resto); if (r) { via(); R.su.add(norma(r.nome)); tema = riga(r); continue; } }
      if (p.tipo === 'spunta') { via(); const r = pr ? tema && tema.r : taskCome(righe, ogg) || quale_(ogg); if (r) { R.su.add(norma(r.nome)); R.giu.delete(norma(r.nome)); tema = riga(r); tema.non = false; } else if (tema && tema.qui) R.su.add(tema.c); else R.no.push(p.grezzo); continue; }
      /* «togli la spunta al follow up»: resta qui, da fare */
      if (p.tipo === 'togli' && /(?<![a-zà-ú])la\s+spunta(?![a-zà-ú])/i.test(at.resto)) { via(); const q = PULITO(at.resto.replace(/(?<![a-zà-ú])la\s+spunta(?:\s+(?:a|da|di|al|dal|del|all[aoe']?|dall[aoe']?|dell[aoe']?)(?![a-zà-ú]))?/i, ' ')), r = parole(q).length ? taskCome(righe, q) || quale_(q) : tema && tema.r; if (r) { R.giu.add(norma(r.nome)); R.su.delete(norma(r.nome)); tema = riga(r); } else R.no.push(p.grezzo); continue; }
      if (p.tipo === 'togli' && /(?<![a-zà-ú])(?:dal|nel)\s+(?:weekly|report|rapporto\s+settimanale)/i.test(at.resto)) { via(); const f = p.grezzo.replace(/^[\s,]*(?:(?:e|poi)\s+)*/i, '').replace(/[\s,]+$/, ''); R.ord.push({ modo: 'altro', frase: f, c: 'altro ' + norma(f) }); continue; }
      /* un cambio della giornata, non una task: «sposta la cena alle 21», «metti domani dalle 10 alle 12 riunione» */
      const kG = sp.kk[0] || oggiK(), punti = kG < oggiK() ? [] : routineFor(kG).filter(t => !vuoleRap(t)).map(nomeTappa), qT = !p.pron && parole(ogg).length ? taskCome(righe, ogg) || (z => (z && coperte(ogg, z.nome) === parole(ogg).length ? z : null))(quale_(ogg)) : null, ogS = (o => PULITO(o ? at.resto.replace(o.m, ' ') : at.resto))(oreIn(at.resto)), suPunto = !p.pron && !qT && parole(ogS).length && punti.some(x => coperte(ogS, x) / parole(ogS).length >= .75);
      if ((p.tipo === 'altro' && !at.rank && !at.cl) || (!p.pron && ((['sposta', 'togli', 'metti'].includes(p.tipo) && suPunto && !/(?<![a-zà-ú])task(?![a-zà-ú])/i.test(p.grezzo) && (p.tipo !== 'metti' || !!oreIn(p.t))) || (p.tipo === 'metti' && sp.ore && sp.ore.a && !sp.ss.length)))) {
        via(); SESS_R.lastIndex = 0; const G = routineFor(kG).filter(q => vuoleRap(q) && !eGold(q)), f = p.grezzo.replace(/^[\s,]*(?:(?:e|poi|quindi)\s+)*/i, '').replace(SESS_R, (t, a, b, c, l, nm, num) => { const z = !a && !b && (c || num) && (G.find(q => numS(q) === ORDN(c || num)) || (ORDN(c || num) === 1 && G[0])); return z ? ' ' + ({ s2: 'sessione 2', s3: 'sessione 3', s4: 'quarta sessione' }[z.id] || nomeTappa(z)) : t; }).replace(/[\s,.;]+$/, '').trim();
        const o = { modo: 'altro', frase: f.replace(/^(\S+)\s*/, (_, w) => w + ' ' + (p.testa ? p.testa.trim() + ' ' : sp.kk.length && !giornoIn(f) ? giornoF(sp.kk[0]) + ' ' : '')), c: 'altro ' + norma(p.grezzo) }; R.ord.push(o); ultimo = () => { R.ord = R.ord.filter(y => y !== o); }; continue;
      }
      if (p.tipo === 'togli') {
        via(); const pool = POOL_R.test(p.t), lv = LEVA_V.test(p.v) && !pool, fuori_ = lv ? leva_ : cancella, testo = at.resto.replace(POOL_R, ' ').replace(DAQUI_R, ' ').replace(/(?<![a-zà-ú])d(?:a|al|alla|all')\s*$/i, ' '), og2 = PULITO(testo), pr2 = p.pron || QUESTA_R.test(testo.trim()) || (!parole(og2).length && norma(og2).length < 3);
        if (lv && ILRESTO_R.test(testo.trim())) { R.tutte = { leva: true }; continue; }
        if (pr2) { if (tema && tema.r) fuori_(tema.r); else if (tema && tema.qui) { const r = righe.find(y => norma(y.nome) === tema.c); if (r) fuori_(r); } else if (tema && R.ord.includes(tema)) R.ord = R.ord.filter(y => y !== tema); else R.no.push(p.grezzo); continue; }
        if (lv) {
          /* dove la tolgo: qui, o nella sessione o nel giorno che ha detto */
          const k1 = sp.kk[0] || (sp.ss.length ? oggiK() : null), t1 = k1 && sp.ss.length ? sessDetta(k1, sp.ss[0]) : null, li = k1 && (k1 !== qui.k || (sp.ss.length && (!t1 || t1.id !== qui.id)));
          for (const q of nomiQui(testo)) {
            const r = !li && (taskCome(righe, q) || migliore(righe, y => y.nome, q) || (z => (z && coperte(q, z.nome) === parole(q).length ? z : null))(quale_(q))); if (r) { leva_(r); continue; }
            const x = li && sp.ss.length && !t1 ? null : taskCome(tstore.tasks.filter(y => !y.evento && y.giorno && y.giorno >= oggiK() && !fattaT(y) && (!li || (y.giorno === k1 && (!t1 || gwsDi(y.gws).includes(t1.gws))))), q);
            if (x) metti({ modo: 'leva', nome: x.nome, id: x.id, c: '#' + x.id, g: t1 && li ? t1.gws : null, sp: null }); else { const y = taskCome(tstore.tasks.filter(e => !e.evento && !e.giorno && !fattaMenu(e)), q); R.no.push(y ? '=' + y.nome + ': è già nella pool' : p.grezzo); }
          } continue;
        }
        for (const q of nomiQui(testo)) {
          if (pool) { const x = taskCome(tstore.tasks.filter(y => !y.evento && !y.giorno && !fattaMenu(y)), q); if (x) { metti({ modo: 'via', nome: x.nome, id: x.id, c: '#' + x.id, sp: null }); continue; } }
          const r = !detto && (taskCome(righe, q) || migliore(righe, y => y.nome, q) || (z => (z && coperte(q, z.nome) === parole(q).length ? z : null))(quale_(q))); if (r) { cancella(r); continue; }
          const dv = detto ? risolvi(sp, qui).dove : [], x = taskCome(tstore.tasks.filter(y => !y.evento && !fattaT(y) && (!dv.length || dv.some(z => z.k === y.giorno && (!sp.ss.length || gwsDi(y.gws).includes(z.g))))), q); if (x) metti({ modo: 'via', nome: x.nome, id: x.id, c: '#' + x.id, sp: null }); else R.no.push(q);
        } continue;
      }
      const cont = p.tipo === 'cont', sposta = p.tipo === 'sposta', solo = !detto && (at.rank || at.cl), farla = cont && /^fa/.test(p.v), agg = { sp: detto ? sp : null, rank: at.rank, cl: at.cl, piu: anche, ripenso: p.ripenso };
      /* prosegue o rimandata: conta quello che ha detto di averci fatto. «Anche» prosegue, «invece» rimanda */
      const senso = T => (T && (T.modo === 'leva' || T.tolta) ? (cont && !farla && avviate.has(T.c) ? 'continua' : 'sposta') : sposta || (invece && !cont) ? 'sposta' : anche ? 'continua' : T && T.modo && T.modo !== 'cambia' ? (cont && !farla ? 'continua' : T.modo) : cont ? (farla || (T && T.non) ? (T && avviate.has(T.c) ? 'continua' : 'sposta') : 'continua') : T && T.non ? 'sposta' : 'continua');
      const ordina = (T, r) => { const m = solo ? 'cambia' : senso(T), q = detto || solo ? agg : Object.assign(agg, { sp: PROSS() }); diRiga(r, Object.assign({}, q, { modo: m, spunta: m === 'continua' && !(anche && T && T.non) })); };
      if (p.tipo !== 'devo' && !p.ric && !nuovaD && (pr || seg)) {
        const r = seg && seg[1] ? taskCome(righe, seg[1]) || quale_(seg[1]) : null; if (r) tema = riga(r); else if (p.pron && !seg && parole(ogg).length) { const y = quale_(ogg); if (y && coperte(ogg, y.nome) === parole(ogg).length) tema = riga(y); } via();
        const pz = p.pron && !parole(ogg).length ? ultimoP : null; ultimoP = null;
        if (pz && restoP && !(tema && avviate.has(tema.c)) && (cont || sposta)) { restoP = false; dico = dico.slice(0, dico.length - ultimoG.join('').length) + ultimoG.slice(0, ultimoG.lastIndexOf(pz.t)).join(''); R.tutte = detto ? sp : PROSS(); continue; }
        if (pz && restoP && ultimoG.includes(pz.t)) dico = dico.slice(0, dico.length - ultimoG.join('').length) + ultimoG.slice(0, ultimoG.lastIndexOf(pz.t)).join('');
        if (pz && !pz.g && !restoP && (detto || sposta) && /^\s*(?:invece\s+)?(?:il|lo|la|l'|i|gli|le|un[ao]?)[\s']/i.test(pz.t) && !FATTA.test(pz.t) && !AVVIATA_R.test(pz.t) && !/(?<![a-zà-ú])(?:non|è|parte)(?![a-zà-ú])/i.test(pz.t) && parole(pz.t).length && parole(pz.t).length < 6) {
          const q = PULITO(pz.t), y = taskCome(tstore.tasks.filter(e => !e.evento && !fattaT(e)), q); metti(Object.assign({}, agg, y ? { modo: 'sposta', nome: y.nome, id: y.id, c: '#' + y.id } : { modo: 'nuova', nome: q, c: '+' + norma(q), frase: fr }, { sp: detto ? sp : PROSS() })); continue;
        }
        if (ILRESTO_R.test(grezza) && (sposta || !tema)) { R.tutte = detto ? sp : PROSS(); continue; }
        if (!tema) { if (!cont) R.no.push(p.grezzo); continue; }
        if (!detto && !solo && !sposta && !(cont && !p.inf)) { if (!cont && !tema.modo) R.no.push(p.grezzo); continue; }
        if (tema.fatta) { tema.poi = unisci(tema.poi, detto ? sp : PROSS()); if (at.rank) tema.rank = at.rank; if (at.cl) tema.cl = at.cl; continue; }
        if (tema.modo && !tema.qui) { const o = tema, era = Object.assign({}, o); ultimo = () => Object.assign(o, era); if (detto || sposta) o.sp = unisci(o.sp, detto ? sp : PROSS(), anche && detto && !stessoSp(o.sp, sp, qui)); if (at.rank) o.rank = at.rank; if (at.cl) o.cl = at.cl; continue; }
        const rr = tema.r || righe.find(y => norma(y.nome) === tema.c); if (rr) ordina(tema, rr); else R.no.push(p.grezzo); continue;
      }
      if (sposta && ILRESTO_R.test(grezza)) { via(); R.tutte = detto ? sp : PROSS(); continue; }
      const nomi = nomiQui(at.resto); if (!nomi.length) { if (p.tipo !== 'devo') { via(); R.no.push(p.grezzo); } continue; }
      for (let q of nomi) {
        const suo = p.tipo === 'devo' ? righe.find(y => norma(y.nome) === norma(q) && niente.has(norma(q))) : !nuovaD && !p.ric && (taskCome(righe, q) || (r => (r && coperte(q, r.nome) === parole(q).length ? r : null))(quale_(q))); if (suo) { via(); const g = ordDi(norma(suo.nome)), T = g || riga(suo); tema = T; if (detto || solo || sposta || (cont && !p.inf)) ordina(p.tipo === 'devo' ? { non: true } : T, suo); else if (!cont) R.ord.push({ modo: 'nuova', nome: suo.nome, c: '+' + norma(suo.nome), sp: null }), R.ord.pop(); continue; }
        if (sposta || (solo && p.tipo !== 'devo')) { const x = taskCome(tstore.tasks.filter(y => !y.evento && !fattaT(y)), q); if (x) { via(); metti(Object.assign({}, agg, { modo: solo ? 'cambia' : 'sposta', nome: x.nome, id: x.id, c: '#' + x.id, sp: detto ? sp : solo ? null : PROSS() })); } else if (/^port/.test(p.v)) dico += p.grezzo; else { via(); R.no.push(p.grezzo); } continue; }
        if (cont) { if (!detto && !/devo|dovr/i.test(p.grezzo.slice(0, 8))) { dico += p.grezzo; continue; } const gr = at.resto.replace(/^[\s,]*(?:(?:e|poi|a|di)\s+)*|[\s,.]+$/gi, ''); if (nomi.length === 1 && gr) q = gr; q = maiu((/^(?:continu|riprend|prosegu)/.test(p.v) ? 'continuare ' : /^(?:complet)/.test(p.v) ? 'completare ' : 'finire ') + q[0].toLowerCase() + q.slice(1)); }
        /* «domani devo controllare» da solo parla dell'ultima cosa nominata */
        if (p.tipo === 'devo' && parole(q).length === 1 && /(?:are|ere|ire)$/i.test(q) && tema) q += ' ' + tema.nome[0].toLowerCase() + tema.nome.slice(1);
        via(); metti(Object.assign({}, agg, { modo: 'nuova', nome: q.slice(0, 200), c: '+' + norma(q), devo: p.tipo === 'devo', detta: nuovaD || p.tipo === 'devo', nuovaD: /(?<![a-zà-ú])(?:nuov[ao]|un'altra)(?![a-zà-ú])/i.test(p.grezzo), frase: fr, sp: detto || p.tipo !== 'devo' ? agg.sp : { kk: [], ss: [], pool: true } }));
      }
    }
    if (vecchia) { R.ord = prima.ord.map(([o, e]) => Object.assign(o, e)); R.no = prima.no; R.togli = prima.togli; R.tutte = prima.tutte; } resto += dico + sep;
  }
  /* «domani devo controllare, aggiungi … controllare che sia arrivato»: e' una cosa sola */
  R.ord = R.ord.filter(o => !(o.devo && R.ord.some(y => y !== o && y.modo === 'nuova' && !y.devo && y.frase === o.frase && parole(o.nome).length && stessaP(parole(o.nome)[0], parole(y.nome)[0] || ''))));
  if (toccato) R.resto = resto; return R;
}
const stessoSp = (a, b, qui) => { if (!a || !b) return false; const x = risolvi(a, qui).dove, y = risolvi(b, qui).dove; return y.every(d => x.some(z => z.k === d.k && z.g === d.g)); };
/* dove va, corto: «oggi · 1° GW» */
const giornoB = k => (k === oggiK() ? 'oggi' : k === kPiu(oggiK(), 1) ? 'domani' : k === kPiu(oggiK(), -1) ? 'ieri' : corto(k).split(' ').slice(0, 2).join(' '));
const doveB = l => { if (!l.length) return 'pool'; const d = l[0], t = routineFor(d.k).find(x => x.gws === d.g); return giornoB(d.k) + ' · ' + (t ? (n => (n.length > 16 ? n.slice(0, 15).trim() + '…' : n))(corteS(nomeTappa(t))) : '?') + (l.length > 1 ? ' +' + (l.length - 1) : ''); };
/* mette una task dove ho detto. `anche` = resta pure dov'e': nello stesso giorno e' la stessa task con una sessione in piu', in un altro
   giorno una sua copia legata da PV.serie, come fa mettiSessioni */
function mettiDove(y, dove, anche) {
  const per = new Map(); for (const d of dove) per.set(d.k, [...new Set((per.get(d.k) || []).concat(d.g))]);
  const nata = k => { const z = { id: newId(), nome: y.nome, desc: y.desc || '', rank: y.rank, cliente: y.cliente || null, giorno: k, gws: null, creata: new Date().toISOString() }; tstore.tasks.push(z); PV.serie[z.id] = PV.serie[y.id] = PV.serie[y.id] || 's' + newId(); return z; };
  let mia = !anche; if (mia) { togliSpunte(y); delete PV.orari[y.id]; delete PV.ordine[y.id]; y.giorno = null; y.gws = null; delete y.fatta; } if (!per.size) { if (anche && !serieDi(y.id).some(z => !z.giorno && !z.fatta)) nata(null); return; }
  for (const [k, g] of per) { let z = serieDi(y.id).find(q => q.giorno === k); if (!z) { z = mia ? y : nata(k); mia = false; z.giorno = k; z.gws = null; } z.gws = [...new Set(gwsDi(z.gws).concat(g))].sort((a, b) => a - b); delete z.fatta; }
  if (mia) { tstore.tasks = tstore.tasks.filter(z => z !== y); delete PV.serie[y.id]; }
}
/* i cambi della giornata detti nel rapporto passano dalle regole del campo. La Routine fissa non si tocca */
function altroRap(o, az) {
  baseNo = true; try { az = az || regole({ tipo: 'centrale' }, o.frase); } catch (e) { az = [ko('')]; } finally { baseNo = false; }
  return az.filter(a => !a.muta).map((a, n) => { if (SENZA_S(a)) mettiSubito(a, o.frase || ''); if (!pronta(a)) return { ko: true, txt: a.ko && a.txt ? a.txt : 'Non ho capito: «' + (o.frase || a.txt || '') + '»' }; const m = / · (?:solo )?([^·]+)$|, (oggi|domani|[a-zì]+ \d+ [a-z]+)$/.exec(a.txt); return { nome: m ? a.txt.slice(0, m.index) : a.txt, dove: m ? (m[1] || m[2]).replace(/^([a-zì]{3})[a-zì]* (\d+) [a-z]+$/, '$1 $2') : '', c: o.c + ' ' + n, az: a }; });
}
/* la task con quel nome che sta nella pool, se c'e' */
const poolCon = n => tstore.tasks.find(x => !x.evento && !x.giorno && !fattaMenu(x) && norma(x.nome) === norma(n));
/* quello che risponde Claude diventa gli stessi ordini. Vale la sua lettura, non si somma a quella delle regole (Simone, 29 dicembre 2026):
   qui si controlla solo che stia nei limiti. Gli id devono esistere, la sessione libera la trova il codice, si elimina solo se l'ho detto
   chiaro, una «nuova» con lo stesso nome di una task di qui e' quella, e la sessione si chiude solo con la sua quota */
function ordiniClaude(D, L, qui, v) {
  const righe = previste(qui.k, routineFor(qui.k).findIndex(x => x.id === qui.id)).filter(r => !r.ferma), out = { stati: new Map(Object.entries(D.stati || {}).map(([n, s]) => [norma(n), s])), togli: [], ord: [], no: [], tutte: null, resto: v }, su = c => out.ord.find(o => o.c === c && o.qui);
  const frasiDi = n => v.split(/[.;!?\n]+/).filter(f => coperte(n, f)), nonDetto = n => frasiDi(n).some(f => NONTOGLI_R.test(f)), elimina = (n, c, id) => { const l = L.ord.find(o => (id ? o.id === id : o.qui && o.c === c)); if (l) return l.modo === 'via'; return L.togli.some(y => norma(y) === c) || frasiDi(n).some(f => ELIMINA_R.test(f) && !/(?<![a-zà-ú])(?:togli|tolg|lev[ao]|rimuov)/i.test(f)); };
  const levaQui = r => { const c = norma(r.nome); if (!su(c)) out.ord.push({ modo: 'leva', nome: r.nome, c: c, qui: true, sp: null }); };
  for (const n of D.togli || []) { if (nonDetto(n)) continue; if (elimina(n, norma(n))) out.togli.push(n); else { const r = righe.find(y => norma(y.nome) === norma(n)); if (r) levaQui(r); } }
  const dove = x => { const t = x.punto && (puntoDi(x.giorno || oggiK(), x.punto) || {}), s = x.dopo || x.libera || !x.punto ? [] : [{ s: 'id', id: x.punto }]; if (x.punto && !x.dopo && !x.libera && !(t && lavoro(t))) return x.giorno ? { kk: [x.giorno], ss: [], dopo: '', prima: '', parte: null, ore: null } : null; if (!x.giorno && !s.length && !x.dopo && !x.libera && !x.da) return null; const da = minutiR(x.da), a = minutiR(x.a); return { kk: /^\d{4}-\d\d-\d\d$/.test(x.giorno) ? [x.giorno] : [], ss: x.libera && !x.dopo ? [{ s: 'lib' }] : s, dopo: x.dopo || '', prima: '', parte: null, ore: da == null ? null : a > da ? { da: da, a: a } : { da: da }, pool: false }; };
  for (const x of D.azioni || []) {
    const T = /^task_/.test(x.tipo), y = T && x.id ? tstore.tasks.find(z => z.id === x.id && !z.evento) : null, r = T && (y ? righe.find(z => norma(z.nome) === norma(y.nome) && y.giorno === qui.k) : x.nome && x.tipo !== 'task_nuova' ? taskCome(righe, x.nome) : null), at = { rank: /^[ABC]$/.test(x.importanza) ? x.importanza : '', cl: CLIENTI.some(c => c.id === x.cliente) ? x.cliente : null };
    if (x.tipo === 'domanda') { out.no.push(x.nome || x.testo); continue; } if (x.tipo === 'resoconto' || (/^spunta/.test(x.tipo) && x.punto === qui.id)) continue;
    /* una riga di qui, detta anche fra le azioni: vale lo stato che le ha dato */
    if (r && (x.tipo === 'task_fatta' || x.tipo === 'task_riapri')) { const c = norma(r.nome); if (!/^(?:non_)?fatta$/.test(out.stati.get(c))) out.stati.set(c, x.tipo === 'task_fatta' ? 'fatta' : 'non_fatta'); continue; }
    /* lavoro fatto qui che non era in elenco: la task sua, o una nuova gia' fatta. «Prosegue» detto di una task di altrove: fatta qui, e anche la' */
    if (!r && ((x.tipo === 'task_fatta' && (y || x.nome)) || (x.tipo === 'task_continua' && y))) {
      const o = ordLavoro({ q: x.nome, fin: x.tipo === 'task_fatta' }, y || cercaLavoro({ q: x.nome }, qui), v, qui), p = x.tipo === 'task_continua' && !(x.giorno === qui.k && x.punto === qui.id) ? dove(x) : null; if (p) o.poi = p; if (!out.ord.some(e => e.c === o.c)) out.ord.push(Object.assign(o, at.rank && { rank: at.rank }, at.cl && { cl: at.cl })); continue;
    }
    if (x.tipo === 'task_nuova') {
      const nome = maiu(String(x.nome || '').trim().slice(0, 200)); if (!nome) continue; const ris = righe.find(q => norma(q.nome) === norma(nome)), frase = v.split(/[.;\n]+/).filter(f => coperte(nome, f)).join(' ');
      if (ris && !NUOVA_R.test(frase)) { const c = norma(ris.nome); if (!su(c)) out.ord.push(Object.assign({ modo: 'continua', nome: ris.nome, c: c, qui: true, sp: dove(x) || PROSS() }, at)); continue; }
      out.ord.push(Object.assign({ modo: 'nuova', nome: nome, c: '+' + norma(nome), sp: x.punto === qui.id && (!x.giorno || x.giorno === qui.k) && !x.dopo && !x.libera ? null : dove(x) || { pool: true }, nuovaD: /(?<![a-zà-ú])(?:nuov[ao]|un'altra)(?![a-zà-ú])/i.test(frase), desc: String(x.testo || '').slice(0, 2000), frase: frase }, at)); continue;
    }
    const modo = { task_continua: 'continua', task_sposta: 'sposta', task_pool: 'sposta', task_togli: 'via', task_via: 'leva' }[x.tipo];
    if ((modo === 'via' || modo === 'leva') && nonDetto(r ? r.nome : y ? y.nome : '')) continue;
    if (modo) {
      const sp = x.tipo === 'task_pool' ? { pool: true } : dove(x) || PROSS();
      if (r) { const c = norma(r.nome); out.ord = out.ord.filter(o => o.c !== c || !o.qui); out.togli = out.togli.filter(n => norma(n) !== c); if (modo === 'leva' || (modo === 'via' && !elimina(r.nome, c))) levaQui(r); else if (modo === 'via') out.togli.push(r.nome); else out.ord.push(Object.assign({ modo: modo, nome: r.nome, c: c, qui: true, spunta: modo === 'continua', sp: sp }, at)); continue; }
      if (!y) { out.no.push(x.nome || 'task'); continue; } if (modo === 'leva' || (modo === 'via' && !elimina(y.nome, norma(y.nome), y.id))) { const t1 = x.punto && y.giorno && puntoDi(y.giorno, x.punto); if (!y.giorno) out.no.push('=' + y.nome + ': è già nella pool'); else if (!out.ord.some(o => o.id === y.id)) out.ord.push({ modo: 'leva', nome: y.nome, id: y.id, c: '#' + y.id, g: t1 && gwsDi(y.gws).includes(t1.gws) ? t1.gws : null, sp: null }); continue; } out.ord.push(Object.assign({ modo: modo, nome: y.nome, id: y.id, c: '#' + y.id, sp: modo === 'via' ? null : sp }, at)); continue;
    }
    let az = []; baseNo = true; try { az = [].concat(VoceIA.una(x, { tipo: 'centrale' })).filter(Boolean); } catch (e) { az = []; } finally { baseNo = false; } if (az.length) out.ord.push({ modo: 'altro', c: 'altro ' + x.tipo + norma([x.id, x.nome, x.punto, x.giorno, x.testo].join(' ')), az: az, frase: x.nome || '' });
  }
  return out;
}
const minutiR = s => { const m = /^(\d{1,2}):(\d{2})$/.exec(s || ''); return m && +m[1] < 24 && +m[2] < 60 ? +m[1] * 60 + +m[2] : null; };
function apriRapporto(k, t, detto) {
  const id = t.id, qui = { k: k, id: id }, i = routineFor(k).findIndex(x => x.id === id), q = k + '|' + id; if (i < 0 || k > oggiK() || !isEditable(k)) return;
  const salvato = (PV.rapporti[k] || {})[id] || '', boz = bozzeR()[q], mano = new Map(), ferme = new Set(), leva = new Set(), scelte = new Map(), gira = new Map(), box = el('div', 'chiusura-box'), x = el('textarea', 'rapx'), ul = el('ul', 'vaz rvoci rapl'), st = el('p', 'rapst'), z = el('div', 'chiusura-btn'); let det = null, giro = 0, timer = null, attesa = null, letto = null, t0 = null;
  x.value = [boz != null ? boz : salvato, detto].filter(Boolean).join('\n'); x.placeholder = 'Detta o scrivi cosa hai fatto'; x.setAttribute('aria-label', 'Rapporto di ' + nomeTappa(t));
  const prime = previste(k, i).map(y => norma(y.nome)), posto = r => { const n = prime.indexOf(r.c); return n < 0 ? 999 : n; }, mia = [{ k: k, g: t.gws }];      /* l'elenco non si muove mentre parlo */
  /* gli ordini detti: si leggono una volta per testo, non a ogni tocco */
  const leggi = (v, D) => { if (letto && letto.v === v && letto.D === D) return letto.R; const L = leggiOrdini(piana(v), qui, piana(salvato)), R = D ? ordiniClaude(D, L, qui, v) : L; for (const o of R.ord) if (o.modo === 'altro') o.righe = altroRap(o, o.az); letto = { v: v, D: D, R: R }; return R; };
  const doveO = o => { const p = scelte.get(o.c); if (p) return { dove: p }; if (o.poi) { const w = risolvi(o.poi, qui); return Object.assign({}, w, { pool: false, dove: mia.concat(w.dove) }); } return o.sp ? risolvi(o.sp, qui) : { dove: mia }; };
  /* le spunte seguono il testo: quelle messe dal rapporto si tolgono se non lo dice piu', quelle messe a mano restano. Quali vengono dal testo
     e' scritto in PV.rapS; per un rapporto salvato prima si guarda se ne parla (Simone, 29 dicembre 2026) */
  const delTesto = r => { const s = ((PV.rapS || {})[k] || {})[id]; if (s) return s.includes(norma(r.nome)); if (!salvato) return false; t0 = t0 || new Set(leggiRap(piana(salvato), { k: k, id: id, da0: true }).filter(y => y.tg && y.on).map(y => norma(y.nome))); return t0.has(norma(r.nome)) || simile(r.nome, salvato) >= .5; };
  const frasiN = s => s.split(/[.;!?\n]+/).map(norma).filter(Boolean), resta = (r, v) => { const f = frasiN(salvato), g = f.filter(y => coperte(r.nome, y)), n = new Set(frasiN(v)); return (g.length ? g : f).every(y => n.has(y)); };
  const statoR = r => (r.ferma ? 'fatta, non si cambia' : !r.on ? 'da fare' : delTesto(r) ? 'spuntata dal rapporto di prima' : 'spuntata a mano');
  /* come sara' la sessione dopo «Salva»: com'era, piu' quello che ho detto, e per ultimo quello che ho toccato a mano */
  const righe = () => {
    const v = x.value.trim(), nuovo = v !== salvato.trim(), D = det && det.t === v ? det : null, zero = v && nuovo && !D ? nullaDetto(v) : 0, era = new Map(previste(k, i).map(r => [norma(r.nome), !!r.on])); let o = v && nuovo ? leggi(v, D) : { togli: [], ord: [], no: [], resto: v };
    const l = !v || !nuovo || D ? previste(k, i) : leggiRap(o.resto.trim() || ' ', { k: k, id: id, da0: true }).filter(r => r.tg);
    /* quello che dice il testo di ogni riga: st = vera fatta, falsa non fatta, niente se non ne parla. Se Claude ha risposto lo dice lui */
    /* una frase finita fra gli ordini («non ce l'ho fatta a finire X») si rilegge nel testo intero */
    if (v && nuovo && !D && o.resto !== v) for (const y of leggiRap(piana(v), { k: k, id: id, da0: true })) { const r = y.tg && y.nega && l.find(e => e.nome === y.nome); if (r && r.nega === undefined && !r.on) r.nega = true; }
    const letta = l.some(r => r.on) || (o.su && o.su.size);
    for (const r of l) {
      r.c = norma(r.nome); if (r.ferma) continue; const c0 = !!era.get(r.c);
      if (!nuovo) { r.daT = c0 && delTesto(r); continue; }
      if (D) r.st = { fatta: true, non_fatta: false }[o.stati.get(r.c)]; else if (v) r.st = o.giu && o.giu.has(r.c) ? false : r.nega ? false : r.on || (o.su && o.su.has(r.c)) ? true : zero === 2 || (zero && !letta) ? false : undefined;
      const suo = c0 && delTesto(r); r.on = r.st != null ? r.st : c0 && (!suo || (!D && !!v && resta(r, v))); r.daT = r.on && (suo || !c0);
    }
    for (const n of o.togli) { const a = norma(n), r = l.find(y => y.c === a) || migliore(l, y => y.nome, n); if (r && !r.ferma && !r.fissa && !r.ev) r.togli = true; }
    const ord = o.ord.flatMap(y => { const g = gira.get(y.c); if (!g) return [y]; const n = Object.assign({}, y); if (g === 'nuova') { return [Object.assign(n, { modo: 'nuova', c: '+' + y.c, qui: false, detta: true, nuovaD: true, era: y.c })]; } const w = l.find(e => e.c === g); return [Object.assign(n, { modo: 'continua', spunta: true, nome: w ? w.nome : y.nome, c: g, qui: true, era: y.c, id: null })]; });
    if (o.tutte) for (const r of l) if (!r.on && !r.togli && !r.ferma && !r.fissa && !r.ev && !ord.some(y => y.c === r.c)) ord.push(o.tutte.leva ? { modo: 'leva', nome: r.nome, c: r.c, qui: true, sp: null } : { modo: 'sposta', nome: r.nome, c: r.c, qui: true, sp: o.tutte });
    for (const y of ord) {
      if (y.modo === 'altro') { for (const a of y.righe) if (a.ko) l.push({ nome: a.txt, c: 'no ' + a.txt, muta: true }); else if (!ferme.has(a.c)) l.push({ nome: a.nome, c: a.c, altro: a.az, lab: a.dove }); continue; }
      if (ferme.has(y.c)) continue; const w = ['via', 'cambia', 'leva'].includes(y.modo) ? { dove: [] } : doveO(y);
      if (y.qui) { const r = l.find(e => e.c === y.c); if (!r || r.ferma || (y.modo === 'leva' && (r.fissa || r.ev))) continue; r.ord = y; r.w = w; r.togli = false; if (y.modo === 'leva') { r.leva = true; r.on = false; } else if (y.modo === 'sposta') r.on = false; else if (r.st === false && (D || (y.spunta && !aMeta(v, r.nome)))) { r.ord = Object.assign({}, y, { modo: 'sposta', spunta: false }); r.on = false; } else if (y.spunta) r.on = r.daT = true; continue; }
      if (y.id) { const e = findTask(y.id); if (e) l.push({ nome: e.nome, c: y.c, id: y.id, ord: y, w: w, togli: y.modo === 'via' }); continue; }
      const quiS = y.fatta ? w.dove.some(d => d.k === k && d.g === t.gws) : !w.no && !w.pool && w.dove.length === 1 && w.dove[0].k === k && w.dove[0].g === t.gws, gia = quiS && !y.nuovaD && l.find(e => e.c === norma(y.nome)); if (gia) { gia.togli = false; if (y.fatta && gia.st !== false) gia.on = gia.daT = true; continue; }
      const p = y.nuovaD ? null : 'sua' in y ? (y.sua ? findTask(y.sua) : null) : poolCon(y.nome) || (/^\S+(?:are|ere|ire)(?![a-zà-ú])/i.test(y.nome) ? null : taskCome(tstore.tasks.filter(e => !e.evento && !e.giorno && !fattaMenu(e)), y.nome)), c2 = w.dove.length && !y.nuovaD ? tstore.tasks.find(e => !e.evento && norma(e.nome) === norma(y.nome) && w.dove.every(d => e.giorno === d.k && gwsDi(e.gws).includes(d.g))) : null; if (c2 && salvato) continue;
      l.push({ nome: p ? p.nome : y.nome, c: y.c, on: !!y.fatta && quiS, daT: true, nuova: true, quiS: quiS, pool: p ? p.id : null, gia: !!c2, ord: y, w: w });
    }
    for (const n of o.no) l.push({ nome: n[0] === '=' ? n.slice(1) : 'Non ho capito: «' + maiu(n.replace(/^[\s,]*(?:(?:e|poi|quindi)\s+)*/i, '').replace(/[\s,.;]+$/, '')) + '»', c: 'no ' + n, muta: true });
    for (const r of l) { if (r.muta || r.altro) continue; if (leva.has(r.c)) { r.togli = true; r.ord = null; } const m = mano.get(r.c); if (m && !(m.on && m.v !== v && r.st === false)) { r.on = m.on; r.daT = false; if (r.on) { r.togli = false; if (r.leva) { r.leva = false; r.ord = null; } } } if (ferme.has(r.c)) { r.togli = false; if (r.nuova || r.id) r.salta = true; } if (r.on) r.salt = false; if (r.togli) r.on = false; }
    return l.filter(r => !r.salta).sort((a, b) => posto(a) - posto(b));
  };
  /* accanto al nome: «→» la stessa task va anche la', «+» una nuova; se il posto detto non c'e' lo dice */
  /* tolta da qui: sta anche in un'altra sessione, o torna nella pool? */
  const suaT = r => childrenOf(k)[i].find(y => y.task && norma(y.task.nome) === r.c), restaIn = r => { const e = suaT(r), y = e && e.task; return !y || gwsDi(y.gws).some(g => g !== t.gws) || serieDi(y.id).some(q => q !== y && q.giorno && q.giorno >= oggiK()); };
  const viaId = r => { const y = findTask(r.id), g = gwsDi(y.gws), resta = (r.ord.g != null && g.some(q => q !== r.ord.g)) || serieDi(y.id).some(q => q !== y && q.giorno && q.giorno >= oggiK()); return resta ? 'via da ' + doveB((r.ord.g != null ? [r.ord.g] : g).map(q => ({ k: y.giorno, g: q }))) : '→ pool'; };
  const scritta = r => { if (r.altro) return r.lab; if (r.togli) return 'si cancella'; if (r.ord && r.ord.modo === 'leva' && r.id) return viaId(r); if (r.leva) return restaIn(r) ? '' : '→ pool'; const o = r.ord, w = r.w; if (!o) return ''; const piu = [w.dove.length && !w.no && o.sp && o.sp.ore && dentroOre(o.sp.ore, w.dove[0]) ? oraT(o.sp.ore) : '', o.rank, o.cl && (CLIENTI.find(c => c.id === o.cl) || {}).nome].filter(Boolean).join(' · '); if (o.modo === 'cambia') return piu; return (r.nuova && !(o.fatta && (o.sua || o.poi)) ? '+ ' : '→ ') + [doveB(o.poi && w.dove.length > 1 && !scelte.has(o.c) ? w.dove.slice(1) : w.dove), w.no || w.av || (r.gia ? 'c\'è già' : ''), piu].filter(Boolean).join(' · '); };
  const dentroOre = (ore, d) => { const l = routineFor(d.k), j = l.findIndex(y => y.gws === d.g); return j >= 0 && ore.da >= l[j].da && ore.da < fineTappa(l, j); };
  /* un tocco su dove va: la griglia delle sessioni che c'e' gia', e se somiglia a una di qui si sceglie se e' la stessa o una nuova */
  const scegli = r => {
    const o = r.ord, sel = selDi(null), c0 = el('div', 'chiusura-box'), z0 = el('div', 'chiusura-btn'), si = bt('btn btn-ok', '', () => { dlgPS.close(); const p = [...sel].flatMap(([d, g]) => [...g].sort((a, b) => a - b).map(n => ({ k: d, g: n }))); if (nu !== !!r.nuova) { const c1 = o.era || o.c; if (o.era) gira.delete(c1); else gira.set(c1, nu ? 'nuova' : sua.c); scelte.set(c1, p); scelte.set((nu ? '+' : '') + (nu ? c1.replace(/^\+/, '') : sua ? sua.c : c1), p); } else scelte.set(o.c, p); dis(); });
    let nu = !!r.nuova; const sua = r.nuova ? previste(k, i).filter(y => !y.ferma && !y.fissa && !y.ev && coperte(y.nome, r.nome)).map(y => ({ nome: y.nome, c: norma(y.nome) })).sort((a, b) => coperte(b.nome, r.nome) - coperte(a.nome, r.nome))[0] : r.ord.qui ? { nome: r.nome, c: r.c } : null;
    for (const d of r.w.dove) { if (!sel.has(d.k)) sel.set(d.k, new Set()); sel.get(d.k).add(d.g); }
    const conta = () => { const n = [...sel.values()].reduce((a, v) => a + v.size, 0); si.textContent = n ? 'Metti in ' + n + (n === 1 ? ' sessione' : ' sessioni') : 'Nella pool'; };
    c0.appendChild(el('h2', 'chiusura-tit', r.nome)); c0.appendChild(el('p', 'chiusura-day', 'Tocca tutte le sessioni che vuoi'));
    if (sua) { const w = el('div', 'psc rapsn'), b = [['Stessa task', false], ['Task nuova', true]].map(([n, val]) => { const e = bt('chip', n, () => { nu = val; pinta(); }, null, val ? n : 'Stessa task: ' + sua.nome); e.type = 'button'; w.appendChild(e); return [e, val]; }), pinta = () => { for (const [e, val] of b) { e.classList.toggle('sel', nu === val); e.setAttribute('aria-pressed', nu === val); } }; pinta(); c0.appendChild(w); }
    c0.appendChild(grigliaSess(sel, conta)); z0.appendChild(bt('btn', 'Annulla', () => dlgPS.close())); z0.appendChild(si); c0.appendChild(z0); conta(); dlgPS.textContent = ''; dlgPS.appendChild(c0); dlgPS.showModal();
  };
  const dis = () => {
    ul.textContent = ''; for (const r of righe()) {
      if (r.muta) { ul.appendChild(el('li', 'nt', r.nome)); continue; }
      const va = r.leva || (r.ord && r.ord.modo === 'leva') || r.ord && r.ord.modo === 'sposta' && !r.on, altrove = r.altro || r.id || (r.nuova && !r.quiS), ap = r.ord && r.w && !['cambia', 'via', 'leva'].includes(r.ord.modo) ? () => scegli(r) : null, li = el('li', (r.on ? 'si' : '') + (r.togli ? ' via' : '') + (va ? ' va' : ''));
      const b = bt('rv', '', () => { if (altrove) return ap && ap(); mano.set(r.c, { on: !r.on, v: x.value.trim() }); leva.delete(r.c); dis(); }); b.type = 'button'; if (!altrove) { b.setAttribute('role', 'checkbox'); b.setAttribute('aria-checked', !!r.on); } b.disabled = !!r.ferma; b.appendChild(el('i', null, '✓')); const s = el('span'); s.appendChild(el('u', null, r.nome)); b.appendChild(s);
      const d = scritta(r); if (d) { const e = el('small', ap && (r.w.no || r.w.av) ? 'no' : '', d); s.appendChild(document.createTextNode('\u2002 ')); s.appendChild(e); if (ap) { e.setAttribute('role', 'button'); e.tabIndex = 0; e.setAttribute('aria-label', r.nome + ' va in: ' + d.slice(2) + '. Cambia'); e.addEventListener('click', ev => { ev.stopPropagation(); ap(); }); e.addEventListener('keydown', ev => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); ev.stopPropagation(); ap(); } }); } }
      li.appendChild(b);
      if (r.togli || r.nuova || r.ord || r.altro) li.appendChild(bt('tk', r.nuova || r.altro ? '×' : '↺', () => { ferme.add(r.c); if (r.ord && r.ord.era) ferme.add(r.ord.era); leva.delete(r.c); dis(); }, null, (r.togli ? 'Non cancellare ' : r.nuova || r.altro ? 'Non aggiungere ' : 'Lascia com\'era ') + r.nome));
      ul.appendChild(li);
    }
    if (!ul.childNodes.length) ul.appendChild(el('li', 'nt', 'Nessuna task in questa sessione')); ok.disabled = !!attesa || (!x.value.trim() && !salvato && !dayChecks(k)[id] && !leva.size);
  };
  /* Claude dice cosa ho fatto e quali ordini ho dato: il testo non lo tocca, e non cambia niente finche' non salvo */
  let chiede = null; const claudeSi = () => window.VoceIA && VoceIA.capisce() && VoceIA.nominate;
  const chiedi = () => { const v = x.value.trim(), g = giro; clearTimeout(timer); timer = null; st.textContent = 'Leggo quali task hai nominato…'; return (chiede = VoceIA.nominate(v, previste(k, i).map(y => Object.assign({ nome: y.nome, adesso: statoR(y) }, y.ev ? { appuntamento: true } : {})), tstore.tasks.filter(y => !y.evento && !y.giorno && !fattaMenu(y)).slice(0, 120).map(y => y.nome), { tipo: 'rapporto', k: k, id: id, salvato: salvato }).catch(() => null).then(r => { if (g !== giro) return; chiede = null; st.textContent = r && !r.ko ? '' : 'Claude non risponde: controlla le righe'; if (r && !r.ko) det = Object.assign({ t: v }, r); dis(); })); };
  const ascolta = () => { giro++; chiede = null; clearTimeout(timer); timer = null; st.textContent = ''; if (x.value.trim() && x.value.trim() !== salvato.trim() && claudeSi()) timer = setTimeout(chiedi, 900); };
  const scrivi = () => { let wk = false; const tutte = righe(); for (const r of tutte.filter(y => !y.altro).concat(tutte.filter(y => y.altro))) {
    if (r.ferma || r.muta) continue; if (r.altro) { r.altro.fai(); prCache = {}; if (r.altro.wk) wk = true; continue; }
    const o = r.ord, attr = y => { if (o.rank) y.rank = o.rank; if (o.cl) y.cliente = o.cl; if (o.desc) y.desc = [y.desc, o.desc].filter(Boolean).join('\n'); const w = r.w.dove[0], ore = o.sp && o.sp.ore; if (ore && w && y.giorno === w.k && !gwsDi(y.gws).some(g => g !== w.g)) { if (dentroOre(ore, w)) PV.orari[y.id] = ore; else if (r.nuova && !r.pool) y.nome += ' ' + oraT(ore); } };
    if (r.nuova) { if (r.gia) continue; let y = r.pool && findTask(r.pool); if (!y) { y = { id: newId(), nome: r.nome, desc: '', rank: 'A', cliente: clNel(r.nome, o.frase || x.value), creata: new Date().toISOString(), giorno: null, gws: null }; tstore.tasks.push(y); } mettiDove(y, r.w.dove, !!(o.anche && r.pool)); if (o.anche) y = serieDi(y.id).find(e => e.giorno === k) || y; prCache = {}; attr(y); if (r.on && r.quiS) setCheck(k, chiaveTask(y, t.gws), true); continue; }
    if (r.id) { const y = findTask(r.id); if (!y) continue; if (r.togli) { if (serieDi(y.id).length < 2) segnaCanc(y); togliSpunte(y); tstore.tasks = tstore.tasks.filter(w => w !== y); delete PV.orari[y.id]; delete PV.ordine[y.id]; delete PV.serie[y.id]; } else if (o.modo === 'leva') { const l1 = routineFor(y.giorno); for (const g of o.g != null ? [o.g] : gwsDi(y.gws).slice()) { const j = l1.findIndex(q => q.gws === g); if (j >= 0) viaDaSess(y.id, l1, j); } } else { if (o.modo !== 'cambia') mettiDove(y, r.w.dove, false); attr(y); } prCache = {}; continue; }
    const e = suaT(r); if (r.leva && e) { const y = e.task; viaDaSess(y.id, routineFor(k), i); if (o && findTask(y.id)) attr(y); prCache = {}; continue; } if (r.leva) continue; if (r.togli && e) { const y = e.task, g = gwsDi(y.gws).filter(w => w !== t.gws); if (!g.length) segnaCanc(y); setCheck(k, e.id, false); if (g.length) y.gws = g; else { tstore.tasks = tstore.tasks.filter(w => w !== y); delete PV.orari[y.id]; delete PV.ordine[y.id]; delete PV.serie[y.id]; } prCache = {}; continue; }
    const era = previste(k, i).find(y => norma(y.nome) === r.c); if (era && !!era.on !== !!r.on) { r.scrivi(r); prCache = {}; }
    if (!o) continue; let y = e ? e.task : tstore.tasks.find(w => !w.evento && !w.giorno && norma(w.nome) === r.c); const anche = o.modo === 'continua' || r.on;
    if (o.modo !== 'cambia') {
      if (!y) { y = { id: newId(), nome: r.nome, desc: '', rank: 'A', cliente: clNel(r.nome, ''), creata: new Date().toISOString(), giorno: null, gws: null }; tstore.tasks.push(y); mettiDove(y, r.w.dove, false); }
      else if (anche) mettiDove(y, r.w.dove, !!y.giorno); else { const g = gwsDi(y.gws).filter(w => w !== t.gws); setCheck(k, chiaveTask(y, t.gws), false); if (g.length) { y.gws = g; mettiDove(y, r.w.dove, true); } else mettiDove(y, r.w.dove, false); }
    } if (y) attr(y); prCache = {};
  } return wk; };
  const ok = bt('btn btn-ok', 'Salva', async () => {
    /* se Claude sta ancora leggendo lo aspetto: vale la sua lettura, non quella provvisoria. Le regole solo se non risponde (il limite e' suo, in nominate) */
    if (timer && claudeSi()) chiedi(); if (chiede) { attesa = true; ok.textContent = 'Salvo…'; x.readOnly = true; dis(); await chiede; x.readOnly = false; giro++; attesa = null; ok.textContent = 'Salva'; if (!dlgRap.open) return; }
    const erano = previste(k, i).some(r => r.on), f = foto(), v = x.value, dalT = [...new Set(righe().filter(r => r.on && r.daT && !r.muta).map(r => norma(r.nome)))]; let wk = false; try { wk = scrivi(); } catch (e) { console.error(e); rimetti(f); st.textContent = 'Qualcosa non ha funzionato: non ho cambiato niente'; return; } mettiRap(k, id, v.trim() ? v : ''); { const s = PV.rapS = PV.rapS || {}; for (const g in s) if (g < kPiu(oggiK(), -1)) delete s[g]; (s[k] = s[k] || {})[id] = dalT; if (!v.trim()) delete s[k][id]; } { const c = contoRap(previste(k, i).map(r => Object.assign(r, { tg: true }))); if (v.trim() && c.preso) setCheck(k, id, true); else if (!c.fatte && (v.trim() && nullaDetto(v) || erano)) setCheck(k, id, false); }      /* la spunta della sessione resta quella di sempre: a mano, o quando e' fatto quasi tutto. Se il testo dice che non ho fatto nulla, o ha tolto tutte le spunte, si toglie */ if (PV.auto[k]) delete PV.auto[k][id];
    bozzaR(q, null); salvaTutto(wk); dlgRap.close(); tutto(); annullabile(v.trim() ? 'Rapporto salvato' : 'Rapporto tolto', f);
  });
  x.addEventListener('input', () => { bozzaR(q, x.value); ascolta(); dis(); });
  box.appendChild(el('h2', 'chiusura-tit', visto(k, t))); box.appendChild(el('p', 'chiusura-day', 'Rapporto' + (k === oggiK() ? '' : ' · ' + lungo(k)))); box.appendChild(x); box.appendChild(st); box.appendChild(ul); z.appendChild(bt('btn', 'Chiudi', () => dlgRap.close())); z.appendChild(ok); box.appendChild(z);
  dlgRap.textContent = ''; dlgRap.appendChild(box); if (detto) bozzaR(q, x.value); dis(); if (!dlgRap.open) dlgRap.showModal(); x.focus(); x.setSelectionRange(x.value.length, x.value.length); ascolta();
}
/* un rapporto detto dal campo: si apre la sua pagina con quelle parole, e si salva da li' */
function azRapporto(testo, ctx, det) {
  const t = puntoDi(ctx.k, ctx.id); if (!t || !vuoleRap(t)) return leggiRap(testo, ctx, det);
  return [{ txt: 'Rapporto di ' + nomeTappa(t) + ': controlla e premi Salva', fai: () => setTimeout(() => apriRapporto(ctx.k, t, testo)) }];
}
function leggiRap(testo, ctx, det) {
  const k = ctx.k, l = routineFor(k), i = l.findIndex(t => t.id === ctx.id), t = l[i], righe = previste(k, i), nuove = []; if (allena(t)) return azSensazioni(testo, k, t); if (ctx.da0) for (const r of righe) if (!r.ferma) r.on = false;      /* solo quello che dice il testo, non le spunte di prima */
  /* «landing page di Aurora» non e' «Landing page di Bramante»: se un'altra riga ha le stesse parole dette e una in piu', e' quella */
  const dette = (r, p) => { const w = parole(p); return [...new Set(parole(r.nome))].filter(x => w.includes(x)); }, vince = (r, p) => { const a = dette(r, p), w = parole(p); return !a.length || (simile(r.nome, p) === 1 && a.some(x => w.filter(y => y === x).length > 1)) || !righe.some(z => { if (z === r) return false; const b = dette(z, p); return b.length > a.length && a.every(x => b.includes(x)); }); };
  const parla = (r, p) => lavoro(t) ? parlaDi(r, p) && vince(r, p) : righeDette(righe, p).indexOf(r) >= 0;
  /* «al posto di X», «invece di X»: X non l'ho fatta, e' stata sostituita */
  const s = det ? '' : testo.replace(/\b(?:al posto|invece)\s+(?:d(?:i|el|ello|ella|ei|egli|elle)\s+|dell')/gi, '; sostituendo ').replace(/\b(?:tranne|eccetto|a parte|salvo)\b/gi, '; niente ');
  const nuovaFatta = (n, sc) => ({ nome: n, on: true, nuova: true, scambio: sc, scrivi: a => {
    if (a.via || !a.on) return; const x = { id: newId(), nome: n, desc: '', rank: 'A', cliente: clNel(n, testo), giorno: k, gws: [t.gws], creata: new Date().toISOString() };
    tstore.tasks.push(x); setCheck(k, chiaveTask(x, t.gws), true);
  } });
  const pezzi = [], letti = conNo(s); let no = false, ma = false, segue = false, tutte = false, prec = '', dubbio = letti.dubbio;
  for (const z of letti.pezzi) {
    if (z.neg || z.si) { if (z.si && RESTO_NO.test(z.si.trim())) tutte = true; const c = righe.some(r => parla(r, z.neg || z.si)); if (z.neg && !c && !RESTO_NO.test(z.neg.trim())) dubbio = true; pezzi.push({ p: z.neg || z.si, no: !!z.neg, chiaro: true, sost: false, ma: false }); no = false; ma = false; segue = true; continue; }
  for (const p of z.split(/([.,;\n]|\bma\b|\bper[oò]\b|\binvece\b|\be\s+(?=non\b)|\bmentre\b|(?=\bnon\s+(?:ho|sono|abbiamo)\b)|(?<!\bnon\s+)(?=\bho\b))/i)) {
    if (!p || !p.trim()) continue;
    if (/^\s*(\.|\n|ma|però|pero|invece|mentre)\s*$/i.test(p)) { no = false; if (/[a-z]/i.test(p)) ma = true; else { ma = false; segue = false; } continue; }
    if (/^[\s,;]*$/.test(p)) continue;
    const sost = /\bsostituendo\b/i.test(p); if (/^\s*(?:solo|soltanto|solamente)\b/i.test(p)) no = false;      /* «niente outreach, solo i loom» */
    if (sost || SALTATO.test(p) || /\b(non|niente|manca\w*)\b/i.test(p)) no = true; else if (/\b(ho|fatt[oaie]|finit[oaie]|completat[oaie]|mandat[oaie])\b/i.test(p)) no = false;
    pezzi.push({ p: p, no: no, sost: sost, ma: ma });
    if (no) { segue = true; ma = false; continue; }
    if (dettoTutto(p) || (/^\s*ho\b/i.test(p) && dettoTutto(prec + p))) tutte = true; prec = p; if (!lavoro(t)) continue;
    /* quello che non somiglia a niente di previsto e' una cosa nuova */
    const note = righe.filter(r => parla(r, p)).map(r => r.nome);
    for (const q of p.split(/\s+e\s+(?:poi\s+)?|\s+poi\s+/i)) {
      if (note.some(n => simile(n, q) >= .5 || simile(q, n) >= .5)) { segue = true; continue; }
      const n = nomeNuovo(q, segue || ma); if (HOFATTO.test(q.trim())) segue = true;
      if (n && !lavoro(t) && !nuove.some(x => simile(x.nome, n) >= .8)) nuove.push(nuovaFatta(n, ma));      /* in una sessione il rapporto non crea task */
    }
    ma = false;
  } }
  const scambio = nuove.some(x => x.scambio);
  /* «…, non l'ho fatta»: senza nome parla dell'ultima cosa detta. Per ogni riga vale l'ultima parola: `nega` = detta non fatta */
  if (ctx.da0) { let ult = null; const Q = []; for (const p of pezzi) { const u = Q[Q.length - 1]; if (u && /(?:l'|(?<![a-zà-ú])l[aei])\s*$/i.test(u.p) && /^\s*(?:ho|abbiamo)(?![a-zà-ú])/i.test(p.p)) Q[Q.length - 1] = { p: u.p + p.p, no: /(?<![a-zà-ú])non(?![a-zà-ú])/i.test(u.p) || p.no }; else Q.push(p); }
    for (const p of Q) { let d = righe.filter(r => !r.ferma && parla(r, p.p)); if (!d.length) { const w = parole(p.p).filter(x => !/^(?:quell|fatt|finit|scritt|mandat|riuscit|avut|temp|ancor|finir|compl|termin|conclu|inizi|cominc|lavor|sono$|abbiam|stat)/.test(x)), y = w.length ? righe.filter(r => !r.ferma && coperte(w.join(' '), r.nome) === w.length) : []; if (y.length === 1) d = y; } if (d.length) ult = d; const q = d.length ? d : /^\s*(?:(?:e|ma|però|invece|poi)\s+)*(?:non\s+)?(?:ce\s+)?(?:l'|l[aei]\s+)\s*(?:ho|abbiamo)(?![a-zà-ú])/i.test(p.p) && ult || []; if (!/(?:rimandat|spostat|rinviat|cancellat|eliminat|tolt)[oaie](?![a-zà-ú])|(?<![a-zà-ú])non\s+(?:l[aoei]\s+|l'|mi\s+|ci\s+)?(?:devi\s+|voglio\s+)?(?:togli|tolg|lev|rimuov|cancell|elimin|aggiung|mett|spost|rimand|serv)/i.test(p.p)) for (const r of q) r.nega = p.no; } }
  for (const r of righe) {
    if (r.ferma) continue;
    const v = pezzi.filter(p => parla(r, p.p)); if (v.some(p => p.no && p.chiaro) && v.some(p => !p.no)) dubbio = true;      /* detta fatta e non fatta */
    if (r.ev) {
      if (v.some(p => p.no)) { r.on = false; r.salt = true; } else if (v.length || (tutte && !r.salt)) { r.on = true; r.salt = false; const j = pezzi.indexOf(v[0]), d = v.length && (durataDetta(v[0].p) || (pezzi[j + 1] && /\bdurat/i.test(pezzi[j + 1].p) && durataDetta(pezzi[j + 1].p))); if (d) r.min = d; }
      continue;
    }
    if (!r.on) r.on = v.length ? !v.some(p => p.no) : tutte;
    /* tolta solo se al suo posto c'e' una cosa nuova */
    if (!r.on && !r.fissa && nuove.length && v.some(p => p.sost || (p.no && scambio))) r.via = true;
  }
  if (det) {
    const c = (l, r) => l.some(n => norma(n) === norma(r.nome));
    for (const r of righe) { if (r.ferma) continue; if (c(det.fatte, r)) { r.on = true; r.salt = false; if (r.ev) r.min = durataDetta(testo) || r.min; } else if (c(det.tolte, r)) { if (r.ev) { r.on = false; r.salt = true; } else if (!r.fissa && !r.on) r.via = true; } }
    if (lavoro(t)) for (const n of det.nuove) { const m = maiu(String(n).trim().slice(0, 200)); if (m && !righe.concat(nuove).some(r => norma(r.nome) === norma(m))) nuove.push(nuovaFatta(m, false)); }
  }
  const tg = righe.concat(nuove).sort((a, b) => (a.via ? 2 : a.on ? 0 : 1) - (b.via ? 2 : b.on ? 0 : 1)).map(r => Object.assign(r, { txt: r.nome, tg: true, fai: () => {
    if (r.via && !r.nuova) { const z = PV.tolte[k] = PV.tolte[k] || {}; (z[ctx.id] = z[ctx.id] || []).push(r.nome); } r.scrivi(r); } }));
  const out = [{ txt: 'Salvo il resoconto di ' + nomeTappa(t), fai: () => { const r = PV.rapporti[k] = PV.rapporti[k] || {}; r[ctx.id] = [r[ctx.id], testo.trim()].filter(Boolean).join('\n'); } }].concat(tg);
  if (tg.length) { out.rap = { k: k, id: ctx.id }; if (dubbio && !det) out.attesa = true; out.push({ muta: true, fai: () => { if (contoRap(tg).preso) setCheck(k, ctx.id, true); } }); }
  return out;
}
/* quante ne ho fatte: quelle tolte non contano, quelle nuove si' */
function contoRap(l) { const v = l.filter(r => r.tg && !r.via), f = v.filter(r => r.on).length; return { fatte: f, tot: v.length, q: v.length ? f / v.length : 0, preso: v.length > 0 && f / v.length >= soglia(v.length) - 1e-9 }; }
/* dopo l'esito di un appuntamento si rifa' il conto della sua sessione */
function ricontaEv(k, ev, cambia) { riconta(k, (ch, t) => lavoro(t) && ch.some(e => e.evId === ev), cambia); }
function riconta(k, quale, cambia) {
  const l = routineFor(k), pr = () => childrenOf(k).map((ch, i) => quale(ch, l[i]) && contoRap(previste(k, i).map(r => Object.assign(r, { tg: true }))).preso);
  prCache = {}; const prima = pr(); cambia(); prCache = {};
  /* si toglie solo la spunta che dipendeva da questo cambio */
  pr().forEach((si, i) => { if (si) setCheck(k, l[i].id, true); else if (prima[i]) setCheck(k, l[i].id, false); });
}
/* il resoconto capito, gia' applicato: solo scritte, senza caselle, barra o colori.
   Un tocco cambia la riga: si riparte da com'era e si rifa' tutto con le scelte nuove */
function foglioRapporto(g, box) {
  const az = g.rap.az, { k, id } = az.rap, h = el('div', 'rie-p'), ul = el('ul', 'vaz rsem'), y = contoRap(az), rifai = () => { if (g.attesa) return apriGiro(g);
    const sc = az.filter(a => a.tg).map(a => [a.on, a.via, a.salt, a.min]); statoDa(g.f); const nu = g.rap.crea(); nu.filter(a => a.tg).forEach((a, i) => { [a.on, a.via, a.salt, a.min] = sc[i]; }); for (const a of nu) { a.fai(); prCache = {}; } g.rap.az = nu; salvaTutto(); apriGiro(g); };
  h.appendChild(el('b', null, 'Resoconto di ' + nomeP(k, id))); box.appendChild(h); box.appendChild(ul); ul.dataset.conto = y.fatte + ' su ' + y.tot; ul.classList.toggle('preso', y.preso);
  for (const a of az) if (a.tg) {
    const li = el('li', a.via ? 'via' : a.on ? 'si' : a.salt ? 'salt' : ''), o = a.ev ? 'o' : 'a', b = bt('tg', (a.via ? '– tolta: ' : a.salt ? '– saltato: ' : a.on ? (a.nuova ? '✓ nuova: ' : '✓ fatt' + o + ': ') : '○ non fatt' + o + ': ') + a.txt + (a.ev && a.on && !a.via ? ' · ' + durataP(a.min) : ''), () => { if (a.via) a.via = false; else a.on = !a.on; if (a.on) a.salt = false; rifai(); });
    b.setAttribute('role', 'checkbox'); b.setAttribute('aria-checked', !a.via && !!a.on); b.disabled = !!a.ferma; li.appendChild(b); ul.appendChild(li);
    if (!a.fissa) li.appendChild(bt('tk', a.via || a.salt ? '↺' : '×', () => { if (a.ev) { a.salt = !a.salt; if (a.salt) a.on = false; } else a.via = !a.via; rifai(); }, null, (a.via || a.salt ? 'Rimetti ' : a.ev ? 'Saltato: ' : 'Togli ') + a.txt));
  }
}

/* ---- date, durate e numeri detti a parole ---- */
const MESI_IT = ['gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno', 'luglio', 'agosto', 'settembre', 'ottobre', 'novembre', 'dicembre'];
const NUM = { un: 1, uno: 1, una: 1, due: 2, tre: 3, quattro: 4, cinque: 5, sei: 6, sette: 7, otto: 8, nove: 9, dieci: 10, undici: 11, dodici: 12 };
const DATA = '(?:(primo|\\d{1,2})[°º]?\\s+(?:di\\s+)?(' + MESI_IT.join('|') + ')(?:\\s+(20\\d{2}))?|(\\d{1,2})[/.](\\d{1,2})(?:[/.](20\\d{2}))?|(oggi|domani|dopodomani|' + GG.join('|') + ')(?:\\s+prossim[ao])?)';
/* una data detta: senza anno e' la prossima che viene, dopo «min» */
function dataDa(m, min) {
  if (m[7]) return giornoIn(m[7]).k;
  const g = m[1] ? (/primo/i.test(m[1]) ? 1 : +m[1]) : +m[4], me = m[2] ? MESI_IT.indexOf(m[2].toLowerCase()) : +m[5] - 1; let a = +(m[3] || m[6]) || +(min || oggiK()).slice(0, 4);
  const k = () => { const d = new Date(a, me, g); return d.getMonth() === me && d.getDate() === g ? dayKey(d) : null; };
  if (!k()) return null; if (!(m[3] || m[6]) && k() < (min || oggiK())) a++; return k();
}
function periodo(s) {
  let m = new RegExp('\\b(?:dal(?:l\')?|da|a partire da(?:l)?|inizia(?:ndo)?(?: il)?)\\s*' + DATA, 'i').exec(s), dal = null, al = null, r = s;
  if (m) { dal = dataDa(m); r = r.replace(m[0], ' '); }
  m = new RegExp('\\b(?:fino a(?:l)?(?:l\')?|al(?:l\')?|a)\\s*' + DATA, 'i').exec(r); if (m) { al = dataDa(m, dal); r = r.replace(m[0], ' '); }
  m = new RegExp('\\b(?:per|di|lunga|dura)\\s+(\\d+|' + Object.keys(NUM).join('|') + ')\\s+(giorn[io]|settiman[ae]|mes[ei])', 'i').exec(r); let dur = null;
  if (m) { const n = +m[1] || NUM[m[1].toLowerCase()]; dur = [n, m[2][0].toLowerCase()]; r = r.replace(m[0], ' '); }
  const fine = d => { if (!dur) return null; if (dur[1] === 'm') { const x = new Date(d + 'T00:00:00'); x.setMonth(x.getMonth() + dur[0]); return kPiu(dayKey(x), -1); } return kPiu(d, dur[0] * (dur[1] === 's' ? 7 : 1) - 1); };
  if (dal && !al) al = fine(dal);
  return { dal: dal, al: al, fine: fine, dur: dur, resto: r.replace(/\s+/g, ' ').trim() };
}
/* ---- i pareri detti dal campo in basso ----
   «parere di oggi: …», «parere di giovedì: …», «parere del 23 dicembre: …», «parere della settimana: …». Vanno nella Weekly Review
   com'e' scritto, in fondo a quello che c'e' gia', e non passano mai da Claude. Senza un giorno, una settimana o i due punti dopo
   «parere» e' una frase come le altre */
const PARERE = '(?:(?:segna|scrivi|aggiungi|metti|salva)(?:mi)?\\s+)?(?:(?:il|un|la|mio|nuovo)\\s+)*parer[ei](?![a-zà-ú])';
const PQUANDO = new RegExp('^\\s*(?:(?:di|del|della|dell[\'’]|su|sul|sulla|sull[\'’])\\s*)?(?:(?:la\\s+)?giornata\\s+(?:di\\s+|del\\s+)?)?(?:(oggi|ieri|domani|dopodomani|l[\'’]altro\\s+ieri|altro\\s?ieri|avantieri)|((?:questa|scorsa|passata|ultima|prossima)\\s+settimana|settimana(?:\\s+(?:scorsa|passata|prossima|in corso))?)' +
  '|(' + GG.join('|') + ')(?:\\s+(?:scors|passat)[oa])?(?:\\s+(\\d{1,2})(?![\\d:.,]*\\d))?(?:\\s+(' + MESI_IT.join('|') + '))?|(\\d{1,2})[°º]?(?:\\s+(' + MESI_IT.join('|') + ')|[/.](\\d{1,2}))(?:\\s+(20\\d{2}))?)(?![a-zà-ú\\d])\\s*([:,.\\-–]?)\\s*', 'i');
/* una data passata: { k }, { due: [oggi o sette giorni fa] }, { sett }, { dopo: deve ancora arrivare } */
function quandoPar(s) {
  const m = PQUANDO.exec(s); if (!m) return null; const o = oggiK(), a = +o.slice(0, 4), r = { f: m[0].length, segno: m[10] }, data = (g, me, y) => { const d = new Date(y, me, g); return d.getMonth() === me && d.getDate() === +g ? dayKey(d) : null; };
  if (m[1]) { const w = m[1].toLowerCase(); return Object.assign(r, /^d/.test(w) ? { dopo: true } : { k: kPiu(o, w === 'oggi' ? 0 : w === 'ieri' ? -1 : -2) }); }
  if (m[2]) return Object.assign(r, /prossima/i.test(m[2]) ? { dopo: true } : { sett: /questa|corso/i.test(m[2]) ? 'q' : /scorsa|passata/i.test(m[2]) ? 's' : '?' });
  if (m[3]) {
    const wd = GG.findIndex(g => new RegExp('^' + g + '$', 'i').test(m[3])), k = kPiu(o, -((wdDi(o) - wd + 7) % 7));
    if (m[4]) { for (let n = 0; n < 400; n += 7) { const q = kPiu(k, -n); if (+q.slice(8) === +m[4] && (m[5] ? +q.slice(5, 7) - 1 === MESI_IT.indexOf(m[5].toLowerCase()) : !n || m[10])) return Object.assign(r, { k: q }); if (!m[5] && n > 35) break; } return Object.assign(r, k === o ? { due: [k, kPiu(k, -7)] } : { k: k }, { f: s.indexOf(m[3]) + m[3].length, segno: '' }); }
    return Object.assign(r, k === o ? { due: [k, kPiu(k, -7)] } : { k: k });
  }
  const me = m[7] ? MESI_IT.indexOf(m[7].toLowerCase()) : +m[8] - 1; let k = data(m[6], me, +m[9] || a); if (!k) return null;
  if (k > o && !m[9] && giorniTra(o, k) > 60) k = data(m[6], me, a - 1) || k; return Object.assign(r, k > o || (!m[9] && giorniTra(k, o) > 300) ? { dopo: true } : { k: k });
}
/* i pareri dentro un testo: ognuno finisce dove comincia il prossimo. null = il testo non comincia con un parere */
function pezziPar(t) {
  const rx = new RegExp('(^|\\n|[.;!?…]\\s*|\\s)\\s*(?:(?:e|poi|ok|allora|ecco|senti|guarda)[\\s,]+)*' + PARERE, 'gi'), v = []; let m;
  while ((m = rx.exec(t))) {
    const r = t.slice(rx.lastIndex), q = quandoPar(r) || (/^\s*:/.test(r) ? { f: /^\s*:\s*/.exec(r)[0].length, chi: true } : null);
    if (q && (m.index === 0 || /\n/.test(m[1]) || q.segno === ':')) { if (v.length) v[v.length - 1].fine = m.index + (/[.!?…]/.test(m[1]) ? 1 : 0); else if (m.index) { if (/\S|\n/.test(m[1])) return { prima: m.index }; continue; } v.push(Object.assign(q, { da: m.index, i: rx.lastIndex + q.f, fine: t.length })); }
    else if (!v.length && m.index === 0) rx.lastIndex = Math.max(rx.lastIndex, 1);
  }
  return v.length ? v.map(x => Object.assign(x, { t: t.slice(x.i, x.fine).trim(), tutto: t.slice(x.da, x.fine).trim() })) : null;
}
/* ---- nella linguetta «Com'è andata» basta il nome del giorno: «Lunedì bene. Martedì male» ----
   Un giorno comincia un pezzo nuovo in cima, dopo un punto o una virgola, dopo «e», «ma», «poi», o quando subito dopo dico com'e' andato.
   «Lunedì e martedì bene» vale per tutti e due. Gli ordini restano ordini: { par, ordini }. null = non e' un testo di pareri */
const LEGA = '(?:e|ma|poi|mentre|invece|però|allora|ok|ecco)', ANDATO = '(?:bene|male|benino|benissimo|malissimo|così così|ok|ottim[oa]|pessim[oa]|buon[oa]|brutt[oa]|perfett[oa]|discret[oa]|stanc[oa]|andat[oaie])(?![a-zà-ú])';
const SUBITO = new RegExp('^[\\s,:]*(?:(?:è|molto|abbastanza|tutto|troppo|un po\'|stat[oa]|andat[oa]|giornata)\\s+)*' + ANDATO, 'i'), GIUDIZIO = new RegExp('(?<![a-zà-ú])' + ANDATO, 'i'), LEGAF = new RegExp('(?:(?<![a-zà-ú])' + LEGA + '[\\s,]+)*(?:(?<![a-zà-ú])il\\s+)?$', 'i'), RETTO = /(?<![a-zà-ú])(?:a|ad|al|d[ia]|del|dal|per|entro|fino|tra|fra|come|anche|ogni|su|in|con|verso)$/i;
/* «lunedì nella golden hour outreach», «lunedì alle 15 chiamare Mario»: e' un programma, a meno che non racconti com'e' andata */
const PASSATO = /(?<![a-zà-ú])(?:ho|abbiamo|sono|siamo|ero|era|non|mi|è)(?![a-zà-ú])/i, PIANOG = new RegExp('^\\S+\\s+(?:' + '(?:nella|nell\'|in|alla|per la)\\s*(?:' + RIP.source + ')|(?:alle|dalle|all\')\\s*[\\d:.]+\\s+(?:alle\\s+[\\d:.]+\\s+)?[a-zà-ú]+[aei]re(?![a-zà-ú]))', 'i');
const ordineRev = p => (PIANOG.test(p) && !PASSATO.test(p) && !GIUDIZIO.test(p)) || ORDINE.test(p) || DENTRO.test(p) || CHIARO.test(p) || (eOrdine(p) && !GIUDIZIO.test(p));
function pareriRev(t, dentro) {
  const rx = new RegExp('(?<![a-zà-ú])(' + GG.join('|') + ')(?![a-zà-ú])', 'gi'), P = []; let m;
  while ((m = rx.exec(t))) {
    const sx = t.slice(0, m.index), da = LEGAF.exec(sx).index, prima = t.slice(0, da).replace(/\s+$/, ''), dopo = t.slice(rx.lastIndex), u = P[P.length - 1];
    const frase = !prima || /[.;!?…]$/.test(prima) || /\n/.test(t.slice(prima.length, da)), pausa = /[,:]$/.test(prima) || LEGAF.exec(sx)[0].trim();
    if (!P.length && !dentro && prima) return null; if (dentro && (!prima || !frase)) continue;
    if (!frase && u) { if (/^\s*(?:[.;!?…]|$)/.test(dopo) || ordineRev(t.slice(u.da, da))) continue; if (pausa ? prima.length > u.nome && new RegExp('(?:' + GG.join('|') + ')$', 'i').test(prima) : RETTO.test(prima) || !SUBITO.test(dopo)) continue; }
    P.push({ da: da, i: m.index, nome: rx.lastIndex, wd: GG.findIndex(g => new RegExp('^' + g + '$', 'i').test(m[1])) });
  }
  if (!P.length) return null; const testa = t.slice(0, P[0].da).trim(), par = [], ordini = []; let ult = null, era = false;
  P.forEach((x, n) => {
    x.fine = n + 1 < P.length ? P[n + 1].da : t.length; const s = t.slice(x.i, x.fine), q = quandoPar(s), data = q && q.k && /\d/.test(s.slice(0, q.f));
    x.t = s.slice(q ? q.f : x.nome - x.i).replace(new RegExp('[\\s,]+(?:' + LEGA + '[\\s,]*)?$', 'i'), '').trim(); if (new RegExp('^' + LEGA + '$', 'i').test(x.t)) x.t = '';
    Object.assign(x, data ? { k: q.k } : x.wd ? { k: kPiu(revLun(), x.wd - 1) } : conDom() ? { k: revPrima() } : { due: [revD(), revPrima()] });
  });
  for (let n = 0; n < P.length; n++) {
    const g = [P[n]]; while (!P[n].t && P[n + 1]) g.push(P[++n]);      /* «lunedì, martedì e giovedì …»: il testo e' di tutti */
    const x = P[n], tutto = t.slice(g[0].da, x.fine).trim(), corpo = x.t;
    era = ordineRev(tutto.replace(LEGAF, '')) || (era && !GIUDIZIO.test(corpo) && !RACCONTA.test(corpo)); if (era) { ordini.push(tutto); continue; }
    /* un ordine detto dopo il parere, in una frase sua, si stacca */
    let k = -1; const fr = /[.;!?…]\s+|\n+/g; for (let f; k < 0 && (f = fr.exec(corpo));) if (ORDINE.test(corpo.slice(fr.lastIndex))) k = fr.lastIndex;
    if (k >= 0) { ordini.push(corpo.slice(k).trim()); era = true; }
    const mio = maiu((k < 0 ? corpo : corpo.slice(0, k)).trim()); for (const y of g) par.push({ k: y.k, due: y.due, t: mio, tutto: g.length > 1 ? lungoG(y) + ' ' + mio : k < 0 ? tutto : tutto.slice(0, tutto.length - corpo.length + k).trim() });
  }
  return par.length ? { testa: testa, par: par, ordini: ordini } : null;
}
const lungoG = y => ['Domenica', 'Lunedì', 'Martedì', 'Mercoledì', 'Giovedì', 'Venerdì', 'Sabato'][y.wd];
/* anche dopo «Parere di lunedì: …» un giorno nuovo, in una frase sua, comincia il suo parere */
const pareriDi = (t, c) => { const v = pezziPar(t); if (!c || !c.rev) return v; if (!v) return (pareriRev(t) || { par: null }).par; return Array.isArray(v) ? v.flatMap(x => { const r = x.dopo ? null : pareriRev(x.t, true); return r && !r.ordini.length ? [Object.assign(x, { t: r.testa })].concat(r.par) : [x]; }) : v; };
const eParere = (c, t) => { if (c.tipo === 'rapporto' || c.solo) return false; const v = pezziPar(t); if (v || !c.rev) return Array.isArray(v); const r = pareriRev(t); return !!r && !r.ordini.length; };
/* un parere scritto dopo altre cose, a capo o in una frase nuova, si stacca: il resto puo' andare a Claude, lui no */
function staccaPar(c, t) { if (c.tipo === 'rapporto' || c.solo || eStorie(c)) return [t]; const q = pezziPar(t), r = !q && c.rev && pareriRev(t); if (r && r.ordini.length) return [r.ordini.join('\n'), r.par.map(x => x.tutto).join('\n')]; return q && q.prima ? [t.slice(0, q.prima).trim(), t.slice(q.prima).replace(/^[\s.;!?…]+/, '')].filter(Boolean) : [t]; }
const nomePar = (g, k) => (g === 'pareriS' ? 'Parere della settimana' : 'Parere di ' + (k === oggiK() ? 'oggi' : k === kPiu(oggiK(), -1) ? 'ieri' : lungo(k) + (k.slice(0, 4) === oggiK().slice(0, 4) ? '' : ' ' + k.slice(0, 4))));
function azParere(t, c) {
  const o = oggiK(), qui = lunediDi(o), suR = !!pagina && pagina.n === 'review', nS = l => tratto(l, kPiu(l, 6)) + (l === qui ? ' · questa' : '');
  return pareriDi(t, c).map(x => {
    const metti = (g, k) => { if (g === 'pareri' && k === revPrima() && PV.revDom[revLun()] === false) delete PV.revDom[revLun()];      /* scritto su una domenica nascosta: torna a vedersi */
      const y = (PV[g][k] || '').replace(/\s+$/, ''); mettiPar(g, k, y ? y + '\n' + x.t : x.t); }, uno = (g, k) => ({ txt: nomePar(g, k) + ': ' + x.t, fai: () => metti(g, k) });
    if (x.dopo) return Object.assign(ko('Il parere si scrive su un giorno passato o su oggi'), { frase: x.tutto }); if (!x.t) return Object.assign(ko('Il parere è vuoto'), { frase: x.tutto });
    if (x.k) return uno('pareri', x.k); if (x.sett === 'q') return uno('pareriS', qui); if (x.sett === 's') return uno('pareriS', kPiu(qui, -7)); if (x.sett && (suR || revLun() === qui)) return uno('pareriS', revLun());
    const sc = x.due ? x.due.map(k => [lungo(k) + (k === o ? ' · oggi' : ''), ['pareri', k]]) : x.sett ? [revLun(), qui].map(l => [nS(l), ['pareriS', l]]) : [['Oggi', ['pareri', o]], ['Ieri', ['pareri', kPiu(o, -1)]], ['La settimana ' + nS(revLun()), ['pareriS', revLun()]]];
    const a = { txt: x.due || !x.sett ? 'Di quale giorno è il parere?' : 'Di quale settimana è il parere?', sel: null, frase: x.tutto, scelte: sc, fai: () => metti(...a.sel) }; return a;
  });
}
const dCorta = k => +k.slice(8) + ' ' + MESI_IT[+k.slice(5, 7) - 1] + (k.slice(0, 4) !== oggiK().slice(0, 4) ? ' ' + k.slice(0, 4) : '');

/* ---- il piano dei workout: quello che fa l'editor, detto a voce ---- */
const nomiSch = sc => Object.keys(sc).filter(n => n.indexOf('__') !== 0);
/* dove si scrive: la preparazione nominata, quella in corso, o il piano di sempre */
function fonteWk(c) {
  const w = tstore.wk, o = oggiK(), n = norma(c), p = w.prep.filter(x => x.nome && n.includes(norma(x.nome))).sort((a, b) => b.nome.length - a.nome.length)[0], q = p || w.prep.find(x => x.dal <= o && o <= x.al);
  return q ? { o: q, sett: q.settimane, eti: ' · preparazione ' + (q.nome || dCorta(q.dal)), via: p ? new RegExp('\\s*(?:nell[ao]|dell[ao]|per l[ao]|all[ao])?\\s*preparazione\\s+' + p.nome.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i') : null } : { o: w, sett: [w], eti: '' };
}
const esercizi = s => s.replace(/(\d+)\s+(?:per|x)\s+(\d+)/gi, '$1x$2').split(/\s*[,;]\s*|\s+e\s+(?:poi\s+)?/i).map(x => pul(x)).filter(Boolean).map(x => { const q = /\s+(\d.*)$/.exec(x); return [q ? x.slice(0, q.index) : x, q ? q[1] : '', [], '', '']; });
const wkAz = (txt, f) => ({ txt: txt, wk: true, fai: f });
const VCREA = '^(?:crea(?:mi)?|aggiungi|nuov[ao]|fa(?:i|mmi)|inserisci|metti|prepara(?:mi)?|voglio)\\s+(?:(?:un[ao]?|la|il)\\s+)?(?:nuov[ao]\\s+)?';
function azPiano(c, ctx) {
  const w = tstore.wk; let m;
  c = c.replace(VERBO, '').trim();
  /* --- preparazioni --- */
  if (/\bpreparazion[ei]\b/i.test(c)) {
    const trova = () => w.prep.filter(p => p.nome && norma(c).includes(norma(p.nome))).sort((a, b) => b.nome.length - a.nome.length)[0] || (w.prep.length === 1 ? w.prep[0] : null);
    if (/^(?:togli|elimina|cancella|rimuovi)\s+(?:la |una )?preparazione/i.test(c)) { const p = trova(); return p ? wkAz('Elimino la preparazione ' + p.nome + ' (' + dCorta(p.dal) + ' – ' + dCorta(p.al) + ')', () => { w.prep = w.prep.filter(x => x.id !== p.id); }) : ko('Quale preparazione elimino?'); }
    if ((m = /^(?:rinomina|cambia (?:il )?nome (?:a|al)?l?la)\s+(?:la )?preparazione\s+.+?\s+(?:in|con)\s+(.+)/i.exec(c))) { const p = trova(), n = pul(m[1]); return p ? wkAz('Preparazione ' + p.nome + ' → «' + n + '»', () => { w.prep.find(x => x.id === p.id).nome = n; }) : ko('Quale preparazione?'); }
    if (/^(?:allunga|accorcia|sposta|cambia)\s+(?:le date (?:del)?la |la )?preparazione/i.test(c)) {
      const p = trova(), q = periodo(c); if (!p) return ko('Quale preparazione?'); const dal = q.dal || p.dal, al = q.al || (q.dur ? kPiu(q.fine(kPiu(p.al, 1)), 0) : null) || p.al;
      const e = dateNo(dal, al, p.id); return e ? ko(e) : wkAz('Preparazione ' + p.nome + ': dal ' + dCorta(dal) + ' al ' + dCorta(al), () => { const x = w.prep.find(y => y.id === p.id); x.dal = dal; x.al = al; });
    }
    if (new RegExp(VCREA + 'preparazione', 'i').test(c) || /^preparazione\b/i.test(c)) {
      const q = periodo(c), n = maiu(pul(q.resto.replace(new RegExp(VCREA, 'i'), '').replace(/^preparazione\b/i, '').replace(/^\s*(?:che si chiama|chiamata|per|di|:)\s+/i, '').replace(/^(?:la|il|lo|l'|una?)\s+/i, '')));
      if (!q.dal && !q.dur) return ko('Preparazione ' + n + ': da che giorno a che giorno?');
      if (q.dal && !q.al) return ko('Preparazione ' + n + ': fino a quando?');
      const a = wkAz('Nuova preparazione' + (n ? ' «' + n + '»' : ''), null), dal = () => (a.scelte ? a.sel : q.dal), al = d => q.al || q.fine(d);
      if (q.dal) { const e = dateNo(q.dal, q.al); if (e) return ko(e); a.txt += ': dal ' + dCorta(q.dal) + ' al ' + dCorta(q.al); }
      else { const lun = kPiu(lunediDi(oggiK()), 7), v = [['Da oggi', oggiK()], ['Da lunedì ' + dCorta(lun), lun]].filter(x => !dateNo(x[1], al(x[1]))); if (!v.length) return ko('In quelle date c\'è già un\'altra preparazione'); a.sel = null; a.scelte = v; a.txt += ', ' + q.dur[0] + ' ' + ({ g: ['giorno', 'giorni'], s: ['settimana', 'settimane'], m: ['mese', 'mesi'] })[q.dur[1]][q.dur[0] === 1 ? 0 : 1] + '. Da quando?'; }
      a.nota = 'Parte come copia del piano di sempre: poi la cambi a voce o dall\'editor.';
      a.fai = () => { const d = dal(), C = x => JSON.parse(JSON.stringify(x));
        w.prep.push({ id: 'p' + newId(), nome: n.slice(0, 50), dal: d, al: al(d), settimane: [{ workout: C(w.workout), conti: C(w.conti) }], schede: C(w.schede), mattina: w.mattina, mattinaVia: w.mattinaVia, mattinaQuando: C(w.mattinaQuando), altre: C(w.altre) });
        w.prep.sort((x, y) => x.dal < y.dal ? -1 : 1); };
      return a;
    }
  }
  const F = fonteWk(c), sc = F.o.schede; if (F.via) c = c.replace(F.via, ' ').replace(/\s+/g, ' ').trim();
  const esiste = n => nomiSch(sc).find(x => norma(x) === norma(n));
  /* --- una lista di tutti i giorni --- */
  if ((m = new RegExp(VCREA + '(?:lista|routine)\\s+(?:di |per )?(?:tutti i giorni|ogni giorno|quotidiana|giornaliera)\\s*(?:chiamata|che si chiama|:)?\\s*(.*)', 'i').exec(c))) {
    const [n, r] = m[1].split(/\s+con\s+(.+)/i), nome = pul(n || '') || 'Lista'; if (F.o.altre.length >= 10) return ko('Ci sono già 10 liste');
    const es = r ? esercizi(r) : []; return wkAz('Nuova lista di tutti i giorni «' + nome + '»' + (es.length ? ': ' + es.map(x => (x[0] + ' ' + x[1]).trim()).join(', ') : '') + F.eti, () => { const id = newId().slice(-9); F.o.altre.push({ id: id, nome: nome.slice(0, 40), via: false, quando: { modo: 'sempre' } }); sc[WK.EV(id)] = { es: es, rec: '' }; });
  }
  /* --- un workout nuovo, con i suoi esercizi --- */
  if ((m = new RegExp(VCREA + '(?:workout|scheda|allenamento)\\s+(?:chiamat[oa]\\s+|che si chiama\\s+)?(.+)', 'i').exec(c)) && !/^(?:primo|secondo)\b/i.test(m[1])) {
    const [n, r] = m[1].split(/\s+con\s+(.+)/i), nome = pul(n); if (esiste(nome)) return ko('C\'è già un workout che si chiama «' + esiste(nome) + '»');
    const es = r ? esercizi(r) : []; return wkAz('Nuovo workout «' + nome + '»' + (es.length ? ': ' + es.map(x => (x[0] + ' ' + x[1]).trim()).join(', ') : ', ancora senza esercizi') + F.eti, () => { sc[nome.slice(0, 60)] = { es: es.length ? es : [['', '', [], '', '']], rec: '' }; });
  }
  if ((m = /^(?:togli|elimina|cancella|rimuovi)\s+(?:il |la )?(?:workout|scheda|allenamento)\s+(.+)/i.exec(c))) {
    const n = esiste(m[1]); return n ? wkAz('Elimino il workout ' + n + F.eti, () => { delete sc[n]; for (const s of F.sett) for (const g in s.workout) s.workout[g] = s.workout[g].map(x => (x === n ? '' : x)); }) : ko('Non trovo il workout «' + m[1] + '»');
  }
  if ((m = /^(?:rinomina|chiama)\s+(?:il |la )?(?:workout |scheda )?(.+?)\s+in\s+(.+)/i.exec(c)) && esiste(m[1])) {
    const n = esiste(m[1]), nu = pul(m[2]); return esiste(nu) ? ko('C\'è già «' + nu + '»') : wkAz('Workout ' + n + ' → «' + nu + '»' + F.eti, () => { sc[nu] = sc[n]; delete sc[n]; for (const s of F.sett) for (const g in s.workout) s.workout[g] = s.workout[g].map(x => (x === n ? nu : x)); });
  }
  if (/\brecupero\b/i.test(c)) { const n = nomiSch(sc).filter(x => norma(c).includes(norma(x))).sort((a, b) => b.length - a.length)[0], q = n && /(\d[\d:.,]*\s*(?:'|"|minut\w*|second\w*|min|sec)?)\s*$/i.exec(c.replace(new RegExp(n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i'), ' ')); if (q) return wkAz('Workout ' + n + ': recupero ' + q[1].trim() + F.eti, () => { sc[n].rec = q[1].trim(); }); }
  /* --- che workout in che giorno, o riposo --- */
  const gg = []; let r = c; for (let i = 0; i < 7; i++) { const x = new RegExp('(^|[\\s,])(?:e\\s+)?(?:il |la |di |al |ogni )?' + GG[i] + '(?![a-zà-ú])', 'i'); if (x.test(r)) { gg.push(i); r = r.replace(x, ' '); } }
  if (gg.length && !/\bnon\b/i.test(r)) {
    const dd = gg.sort((a, b) => (a + 6) % 7 - (b + 6) % 7).map(i => GG[i].replace('[iì]', 'ì')).join(' e ');
    if (ctx.tipo === 'workout' && /^\W*(?:faccio |metti |c'è )?(?:giorno di )?riposo\W*$/i.test(r)) return wkAz(maiu(dd) + ': riposo' + F.eti, () => { for (const s of F.sett) for (const g of gg) s.conti[g] = 0; });
    const n = nomiSch(sc).concat(ctx.tipo === 'workout' ? ['Wing chun'] : []).filter(x => (' ' + norma(r) + ' ').includes(' ' + norma(x) + ' ')).sort((a, b) => b.length - a.length)[0];
    if (n) {
      const po = /\bprim[oa]\b/i.test(r) ? 0 : /\bsecond[oa]\b/i.test(r) ? 1 : /\bterz[oa]\b/i.test(r) ? 2 : null;
      const resto = (' ' + norma(r) + ' ').replace(' ' + norma(n) + ' ', ' ').split(' ').filter(x => x && !/^(?:prim[oa]|second[oa]|terz[oa]|come|workout|allenamento|metti|metto|fai|faccio|assegna|inserisci|aggiungi|il|la|al|a|e|c|al posto|di|del|sessione|ogni|sempre)$/.test(x));
      if (!resto.length) {
        const a = wkAz(maiu(dd) + ': ' + n + (po == null ? '' : ' come ' + ['primo', 'secondo', 'terzo'][po] + ' workout') + F.eti, null); if (po == null) { a.sel = null; a.scelte = [['Primo workout', 0], ['Secondo workout', 1]]; }
        a.fai = () => { const p = po == null ? a.sel : po; for (const s of F.sett) for (const g of gg) { const l = (s.workout[g] || []).slice(); while (l.length <= p) l.push(''); l[p] = n; s.workout[g] = l; s.conti[g] = Math.max(s.conti[g] || 0, p + 1); } }; return a;
      }
    }
  }
  return null;
}
function dateNo(dal, al, id) {
  if (!dal || !al) return 'Mancano le date'; if (al < dal) return 'La fine viene prima dell\'inizio';
  const p = tstore.wk.prep.find(x => x.id !== id && x.dal <= al && dal <= x.al); return p ? 'In quelle date c\'è già la preparazione ' + (p.nome || '') + ' (' + dCorta(p.dal) + ' – ' + dCorta(p.al) + ')' : '';
}

/* ---- gli ordini che valgono da qualunque pagina: le parti dell'app che non sono giornata, task o workout.
   Ogni pezzo di frase passa prima di qui; se non e' roba sua torna null ---- */
const APRE = '^(?:(?:e|poi|ok|allora|ora|adesso|dai|senti|guarda|per favore|oggi|ieri|domani|dopodomani|sempre|da ora in poi|d\'ora in poi|' + GG.join('|') + ')[\\s,:]+)*';
const VERBI = '(?:sposta|togli|elimina|cancella|rimuovi|cambia|modifica|rinomina|sostituisci|salta|allunga|accorcia|spunta|rimetti|riporta|riapri|attiva|disattiva|assegna)(?:mi|l[oaie])?(?![a-zà-ú])';
const FORTE = new RegExp(APRE + VERBI, 'i'), ORDINE = new RegExp(APRE + '(?:' + VERBI + '|(?:aggiungi|inserisci|metti|crea|segna|fammi|imposta)(?:mi|ci|l[oaie])?(?![a-zà-ú]))', 'i');
const CHIARO = /^(?:allora|ok|ecco|guarda|senti)?[\s,]*(?:il |un |una |l'|la |nella |nuov[oa] )?(?:resoconto|rapporto|report|esito|storia|dieta|task|programma|piano|obiettivo|appuntamento|titolo|tema|red\s*lines?)(?![a-zà-ú])/i;
/* nelle Storie quello che scrivi e' un racconto, a meno che non sia un ordine */
const DENTRO = new RegExp('(?:' + RIP.source + ')[\\s,:]+(?:metti|aggiungi|inserisci|togli|segna)(?:mi|ci)?(?![a-zà-ú])', 'i');
const eOrdine = t => ORDINE.test(t) || DENTRO.test(t) || CHIARO.test(t) || (t.length < 160 && !!oreIn(t) && /\b(?:incontro|appuntamento|chiamata|call|riunione|visita|cena|pranzo|workout|sessione)\b/i.test(t) && !/\b(?:ho|abbiamo|ero|era|eravamo|erano|sono|siamo|mi)\b/i.test(t));
const eStorie = c => c.tipo === 'storie' || c.tipo === 'storia', eRacconto = (c, t) => eStorie(c) && !eOrdine(t);
const LROSSE = 'red\\s*-?\\s*lines?|line[ae] ross[ae]', TINTE = [['Oro', '#ecc978'], ['Verde', '#6fae8e'], ['Smeraldo', '#35c98a'], ['Acqua', '#45c1c9'], ['Azzurro', '#7fb2e6'], ['Blu', '#5b8def'], ['Viola', '#a78bfa'], ['Rosa', '#f08fb8'],
  ['Rosso', '#f0716a'], ['Arancio', '#f0954a'], ['Giallo', '#e6c04a'], ['Lime', '#a9c75a'], ['Sabbia', '#cdb08a'], ['Grigio', '#98a1ae']].concat(PREGIATI);
const migliore = (l, nome, q, m) => { const b = l.map(x => [norma(nome(x)) === norma(q) ? 2 : Math.max(simile(nome(x), q), simile(q, nome(x)) * .99), x]).sort((x, y) => y[0] - x[0])[0]; return b && b[0] >= (m || .6) ? b[1] : null; };
const trovaCl = q => CLIENTI.filter(c => (' ' + norma(q) + ' ').includes(' ' + norma(c.nome) + ' ')).sort((a, b) => b.nome.length - a.nome.length)[0] || migliore(CLIENTI, c => c.nome, q);
const trovaSt = q => migliore(PV.storie, s => s.titolo || '', q);
/* le azioni, uguali per le regole e per Claude */
const FAI = {
  rossa: (x, y) => { const l = rosse().slice(), i = x == null ? -1 : l.indexOf(x); if (x == null) l.push(maiu(y)); else if (i >= 0) { if (y) l[i] = maiu(y); else l.splice(i, 1); } scriviRosse(l); paintRosse(true); },
  pool: id => { const x = findTask(id); if (!x) return; togliSpunte(x); x.giorno = null; x.gws = null; delete x.fatta; delete PV.orari[id]; delete PV.ordine[id]; },
  /* la spunta di una task: con la data nella sua sessione, nella pool sulla task */
  task: (id, on) => { const y = findTask(id); if (!y) return; if (!y.giorno) { if (on) y.fatta = new Date().toISOString(); else delete y.fatta; return; } riconta(y.giorno, (ch, q) => lavoro(q) && gwsDi(y.gws).includes(q.gws), () => { for (const g of gwsDi(y.gws)) setCheck(y.giorno, chiaveTask(y, g), on); }); },
  punto: (k, id, on) => { const t = puntoDi(k, id); if (t) spuntaPunto(k, t, on); },
  riga: (k, id, r, on) => riconta(k, (ch, q) => q.id === id, () => setCheck(k, chiaveNota(id, r), on)),
  cliente: (id, o) => { const c = CLIENTI.find(y => y.id === id); if (!c) return; if (o.nome) c.nome = maiu(o.nome); if (o.attivo != null) mettiFermo(id, !o.attivo); tstore.clienti = CLIENTI.map(y => Object.assign({}, y)); },
  scheda: (n, nome, v) => { const q = tstore.schede[n] = tstore.schede[n] || { es: [], rec: '' }, i = q.es.findIndex(r => norma(r[0]) === norma(nome)); if (v == null) { if (i >= 0) q.es.splice(i, 1); } else if (i >= 0) q.es[i][1] = v; else q.es.push([maiu(nome), v, [], '']); },
  pasto: (nome, da, v) => { const x = { id: 'p-' + newId(), nome: maiu(nome).slice(0, 40), da: da == null ? null : da }; (tstore.dieta.altri = tstore.dieta.altri || []).push(x); if (v) tstore.dieta[x.id] = v; },
  pastoVia: id => { tstore.dieta.altri = (tstore.dieta.altri || []).filter(y => y.id !== id); delete tstore.dieta[id]; for (const y of settimanaDaScrivere().sess.concat(PV.gioWC)) if (y.pasto === id) delete y.pasto; },
  tema: chiaro => { if (chiaroOra() !== chiaro) document.querySelector('#temaScelta [data-tema=' + (chiaro ? 'light' : 'dark') + ']').click(); },
  tinta: x => { PV.mod.tinta = x === ORO ? '' : x; paintMod(); }
};
const nomeSch = n => (n === 'Supplements' ? 'Integratori' : n);      /* nei dati resta il nome vecchio */
const SCHEDE_D = ['Supplements', 'Info'], rigaSch = q => { for (const n of SCHEDE_D) { const r = ((tstore.schede[n] || {}).es || []).find(y => y[0] && norma(y[0]) === norma(q)); if (r) return [n, r]; } return null; };
/* cosa vuol dire spuntare «q»: un punto, una task, o una riga di una routine */
function azSpunta(q, on, ctx) {
  const g = giornoIn(q); if (g) q = q.replace(g.m, ' ').trim(); const o = oggiK(), k = g ? (g.k > o ? kPiu(g.k, -7) : g.k) : ctx.k && ctx.k <= o ? ctx.k : o, l = routineFor(k), c = dayChecks(k), coda = k === o ? '' : ', ' + quandoP(k); if (!isEditable(k)) return ko('Quel giorno è troppo lontano per cambiarlo');
  { const z = /^(?:la\s+)?(mattina|sera)$/i.exec(q.trim()); if (z && puntoDi(k, z[1].toLowerCase())) { const id = z[1].toLowerCase(); return { txt: (on ? 'Fatto: ' : 'Da rifare: ') + nomeP(k, id) + coda, fai: () => FAI.punto(k, id, on) }; } }
  const P = puntiIn(q, k).filter(p => puntoDi(k, p.id)), solo = P.length === 1 && !parole(q.slice(0, P[0].i) + ' ' + q.slice(P[0].f)).length, fr = t => (on ? 'Fatto: ' : 'Da rifare: ') + t + coda;
  if (solo) { const id = P[0].id; return { txt: fr(nomeP(k, id)), fai: () => FAI.punto(k, id, on) }; }
  const T = tstore.tasks.filter(x => !x.evento && (x.giorno === k || !x.giorno)), x = migliore(T.filter(y => y.giorno), y => y.nome, q) || migliore(T, y => y.nome, q); if (x) return { txt: fr(x.nome), fai: () => FAI.task(x.id, on) };
  const R = l.flatMap(t => inVista(k, t).map(r => [t.id, r])), r = migliore(R, y => y[1], q); if (r) return { txt: fr(r[1]), fai: () => FAI.riga(k, r[0], r[1], on) };
  const u = migliore(l, t => nomeTappa(t), q); return u ? { txt: fr(nomeTappa(u)), fai: () => FAI.punto(k, u.id, on) } : ko('Non trovo cosa ' + (on ? 'spuntare' : 'riaprire') + ': «' + q + '»');
}
function azApp(s, ctx) {
  const c = s.replace(VERBO, '').replace(/[.\s]+$/, ''), az = (txt, fai, o) => Object.assign({ txt: txt, fai: fai }, o); let m, x;
  /* le storie: titolo, e via */
  const qui = ctx.tipo === 'storia' ? PV.storie.find(y => y.id === ctx.id) : null, inS = id => PV.storie.find(y => y.id === id);
  const titola = (y, n) => az('Storia «' + (y.titolo || 'Senza titolo') + '»: ora si chiama «' + maiu(n) + '»', () => { const z = inS(y.id); if (z) { z.titolo = maiu(n); z.proposto = false; } });
  if (qui && (m = /^(?:(?:cambia|metti|modifica|scrivi)\s+)?(?:come\s+|il\s+)?titolo\s*(?:in|:|è|con|di)?\s+(.+)/i.exec(c))) return titola(qui, pul(m[1]));
  if (qui && (m = /^(?:chiamala|rinominala(?:\s+in)?|rinomina\s+(?:questa\s+|la\s+)?storia\s+in)\s+(.+)/i.exec(c))) return titola(qui, pul(m[1]));
  if ((m = /^(?:rinomina|cambia\s+(?:il\s+)?(?:titolo|nome)\s+(?:a|al|alla|di|del|della))\s+(?:la\s+)?storia\s+(.+?)\s+in\s+(.+)/i.exec(c))) { x = trovaSt(m[1]); return x ? titola(x, pul(m[2])) : ko('Non trovo la storia «' + m[1] + '»'); }
  if ((m = /^(?:elimina|cancella|togli|rimuovi)\s+(?:questa\s+|la\s+)?storia\b\s*(.*)/i.exec(c)) || (qui && (m = /^(?:elimina|cancella)(?:la)?()$/i.exec(c)))) { x = m[1] ? trovaSt(m[1]) : qui; return x ? az('Elimino la storia «' + (x.titolo || 'Senza titolo') + '»', () => { PV.storie = PV.storie.filter(y => y.id !== x.id); }) : ko('Quale storia elimino?'); }
  /* Red Lines */
  if (new RegExp('\\b(?:' + LROSSE + ')\\b', 'i').test(c)) {
    const cerca = q => migliore(rosse(), y => y, q, .5);
    if ((m = new RegExp('^(?:aggiungi|metti|inserisci|segna|crea)\\s+(?:(?:una|alle|nelle|fra le|tra le|come|la)\\s+)?(?:nuova\\s+)?(?:' + LROSSE + ')\\s*[:,]?\\s*(.+)', 'i').exec(c)) || (m = new RegExp('^(?:aggiungi|metti|inserisci|segna)\\s+(.+?)\\s+(?:alle|nelle|fra le|tra le|come)\\s+(?:' + LROSSE + ')$', 'i').exec(c)) || (m = new RegExp('^(?:nuova\\s+)?(?:' + LROSSE + ')\\s*:\\s*(.+)', 'i').exec(c)) || (!new RegExp('^' + VERBI, 'i').test(c) && (m = new RegExp('^(.+?)\\s+(?:alle|nelle|fra le|tra le)\\s+(?:' + LROSSE + ')$', 'i').exec(c)))) { const n = pul(m[1]); return az('Red Lines: ' + n, () => FAI.rossa(null, n)); }
    if ((m = new RegExp('^(?:cambia|modifica|sostituisci)\\s+(?:nelle\\s+|la\\s+)?(?:' + LROSSE + ')\\s*:?\\s*(.+?)\\s+(?:in|con)\\s+(.+)', 'i').exec(c)) || (m = new RegExp('^(?:cambia|modifica|sostituisci)\\s+(.+?)\\s+(?:in|con)\\s+(.+?)\\s+nelle\\s+(?:' + LROSSE + ')$', 'i').exec(c))) { x = cerca(m[1]); const n = pul(m[2]); return x ? az('Red Lines: «' + x + '» diventa «' + n + '»', () => FAI.rossa(x, n)) : ko('Nelle Red Lines non trovo «' + m[1] + '»'); }
    if ((m = new RegExp('^(?:togli|elimina|cancella|rimuovi)\\s+(?:dalle\\s+|la\\s+)?(?:' + LROSSE + ')\\s*:?\\s*(.+)', 'i').exec(c)) || (m = new RegExp('^(?:togli|elimina|cancella|rimuovi)\\s+(.+?)\\s+dalle\\s+(?:' + LROSSE + ')$', 'i').exec(c))) { x = cerca(m[1]); return x ? az('Red Lines: tolgo «' + x + '»', () => FAI.rossa(x)) : ko('Nelle Red Lines non trovo «' + m[1] + '»'); }
  }
  /* la pool */
  if ((m = /^(?:rimetti|riporta|rimanda|sposta|metti|manda|aggiungi|togli)\s+(.+?)\s+(?:e\s+)?(?:(?:ri)?mettil[oa]\s+)?(?:nella|in|alla)\s+pool$/i.exec(c))) { x = trovaTask(m[1].replace(/\s+(?:da|dalla|dal)\s+.+$/i, '')); if (x && x.giorno) return az('«' + x.nome + '» torna nella pool', () => FAI.pool(x.id)); if (/^(?:metti|aggiungi)/i.test(c)) return azTask(m[1], null); return ko(x ? '«' + x.nome + '» è già nella pool' : 'Non trovo la task «' + m[1] + '»'); }
  if ((m = /^(.+?)\s+(?:torna|ritorna|va)\s+(?:nella|in)\s+pool$/i.exec(c)) && (x = trovaTask(m[1]))) return x.giorno ? az('«' + x.nome + '» torna nella pool', () => FAI.pool(x.id)) : ko('«' + x.nome + '» è già nella pool');
  if ((m = /^(?:aggiungi|metti|inserisci|crea|segna)\s+(?:una\s+)?(?:nuova\s+)?(?:task\s+)?(?:alla|nella|in)\s+pool\s*[:,]?\s*(.+)/i.exec(c)) || (m = /^(?:nella\s+)?pool\s*:\s*(.+)/i.exec(c))) return elencoTask(m[1], null);
  /* le spunte */
  if ((m = /^(?:togli|leva)\s+la\s+spunta\s+(?:d?all?[aeo']?|d?ai|dal|dai|a|da|di|del|della)\s*(.+)/i.exec(c)) || (m = /^(?:segna|metti)\s+(.+?)\s+(?:come\s+)?(?:non\s+fatt[oaie]|da\s+(?:ri)?fare)$/i.exec(c)) || (m = /^riapri\s+(.+)/i.exec(c))) return azSpunta(m[1], false, ctx);
  if ((m = /^spunta\s+(.+)/i.exec(c)) || (m = /^segna(?:mi)?\s+(?:come\s+)?fatt[oaie]\s+(.+)/i.exec(c)) || (m = /^(?:segna(?:mi)?|metti)\s+(.+?)\s+(?:come\s+)?fatt[oaie]$/i.exec(c))) return azSpunta(m[1], true, ctx);
  /* MED: prende il posto del workout, solo quel giorno */
  { const v = MED.flatMap((l, i) => l.flatMap(y => y[1].map(n => [i, n]))), giu = '\\b(?:togli|elimina|niente|senza|rimuovi|cancella)\\s+(?:(?:il|i|primo|secondo|di|oggi|domani)\\s+)*', n = v.filter(y => norma(c).includes(norma(y[1]))).sort((a, b) => b[1].length - a[1].length)[0];
    const via = new RegExp(giu + 'med\\b', 'i').test(c) || (n && !/\b(?:workout|allenamento)\b/i.test(c) && new RegExp('^' + giu, 'i').test(c)); if (via || /\bmed\b/i.test(c) || (n && /\b(?:al posto del|invece del|niente|senza|no)\b.*\b(?:workout|allenamento)\b/i.test(c))) {
      const g = giornoIn(c), k = g ? g.k : ctx.k && ctx.k >= oggiK() ? ctx.k : oggiK(), sl = /\bsecond[oa]\b|\bmed 2\b/i.test(c) ? 1 : /\bprim[oa]\b|\bmed 1\b/i.test(c) ? 0 : null;
      if (via) return az('Torna il workout, ' + quandoP(k), () => { for (const i of sl == null ? [0, 1] : [sl]) mettiMed(k, i, ''); });
      if (n) return az('MED ' + (n[0] + 1) + ': ' + n[1] + ', ' + quandoP(k), () => mettiMed(k, n[0], n[1]));
      const soli = v.filter(y => y[0] === sl); if (soli.length === 1) return az('MED ' + (sl + 1) + ': ' + soli[0][1] + ', ' + quandoP(k), () => mettiMed(k, sl, soli[0][1]));
      const a = az('MED di ' + quandoP(k) + ': quale?', () => mettiMed(k, a.sel[0], a.sel[1]), { sel: null, scelte: v.filter(y => sl == null || y[0] === sl).map(y => [y[1], y]) }); return a;
    } }
  /* i clienti */
  if ((m = /^rinomina\s+(?:il\s+)?cliente\s+(.+?)\s+in\s+(.+)/i.exec(c))) { x = trovaCl(m[1]); const n = pul(m[2]); return x ? az('Cliente ' + x.nome + ' → ' + n, () => FAI.cliente(x.id, { nome: n })) : ko('Non trovo il cliente «' + m[1] + '»'); }
  if ((m = /^(attiva|disattiva|riattiva)\s+(?:il\s+)?cliente\s+(.+)/i.exec(c))) { x = trovaCl(m[2]); const si = !/^dis/i.test(m[1]); return x ? az(x.nome + (si ? ': attivo' : ': in stand-by'), () => FAI.cliente(x.id, { attivo: si })) : ko('Non trovo il cliente «' + m[2] + '»'); }
  if ((m = /^(?:segna\s+)?(?:il\s+)?(?:report|check)\s+(?:(?:di|della)\s+)?(?:visibilità|visibilita)\s+(?:di|del|della|per)\s+(?:cliente\s+)?(.+?)\s+(?:come\s+)?fatto$/i.exec(c)) && (x = trovaCl(m[1]))) return az(x.nome + ': check visibilità fatto', () => { apriPiano(x.id).vis = true; });
  if ((m = /^(?:segna\s+)?(?:c'è\s+)?(?:un\s+)?problema\s+(?:con|di|del|per)\s+(?:il\s+)?(?:cliente\s+)?(.+)/i.exec(c)) && (x = trovaCl(m[1].split(/[:,]/)[0]))) { const v = pul((/[:,]\s*(.+)/.exec(m[1]) || [])[1] || ''); return az(x.nome + ': problema' + (v ? ', ' + v : ''), () => mettiProb(x.id, v)); }
  /* dieta: pasti in piu', integratori e le altre righe */
  if ((m = /^(?:aggiungi|crea|inserisci|metti)\s+(?:un\s+|il\s+)?(?:nuovo\s+)?pasto\s+(.+)/i.exec(c))) { const o = oreIn(m[1]), [n, v] = (o ? m[1].replace(o.m, ' ') : m[1]).split(/\s*:\s*/); return az('Dieta, nuovo pasto: ' + pul(n) + (o ? ' alle ' + oraDa(o.da) : ''), () => FAI.pasto(pul(n), o ? (o.da >= 720 && +(/\d+/.exec(o.m) || [0])[0] < 12 && /colaz|matt/i.test(n) ? o.da - 720 : o.da) : null, v && pul(v)), { dieta: true }); }
  if ((m = /^(?:togli|elimina|cancella|rimuovi)\s+(?:il\s+)?pasto\s+(.+)/i.exec(c))) { x = migliore(tstore.dieta.altri || [], y => y.nome, m[1]); return x ? az('Dieta: tolgo ' + x.nome, () => FAI.pastoVia(x.id), { dieta: true }) : ko('Fra i pasti aggiunti non trovo «' + m[1] + '»'); }
  if ((m = /^(?:integrator[ei]|supplements?|info)\s*:\s*(.+?)(?:\s+(?:alle\s+)?(\d.*))?$/i.exec(c))) { const n = /^info/i.test(c) ? 'Info' : 'Supplements'; return az(nomeSch(n) + ': ' + pul(m[1]) + (m[2] ? ' · ' + m[2] : ''), () => FAI.scheda(n, pul(m[1]), (m[2] || '').trim()), { scheda: true }); }
  if ((m = /^(?:aggiungi|metti|inserisci)\s+(.+?)\s+(?:agli|negli|fra gli|tra gli|ai|nei|come)\s+(?:integrator[ei]|supplements?)\b\s*(.*)/i.exec(c))) { const v = pul(m[2].replace(/^\s*alle\s+/i, '')); return az('Integratori: ' + pul(m[1]) + (v ? ' · ' + v : ''), () => FAI.scheda('Supplements', pul(m[1]), v), { scheda: true }); }
  if ((m = /^(?:cambia|metti|sposta|modifica)\s+(?:il\s+|la\s+|l'|lo\s+|i\s+|gli\s+|le\s+)?(.+?)\s+(?:in|a|alle|con|da)\s+(.+)/i.exec(c)) && (x = rigaSch(m[1]))) return az(nomeSch(x[0]) + ', ' + x[1][0] + ': ' + m[2], () => FAI.scheda(x[0], x[1][0], m[2].trim()), { scheda: true });
  if ((m = /^(?:togli|elimina|cancella|rimuovi)\s+(?:il\s+|la\s+|l'|lo\s+|i\s+|gli\s+|le\s+)?(.+?)(?:\s+(?:dagli|dai)\s+(?:integratori|supplements?))?$/i.exec(c)) && (x = rigaSch(m[1])) && !trovaTask(m[1])) return az(nomeSch(x[0]) + ': tolgo ' + x[1][0], () => FAI.scheda(x[0], x[1][0], null), { scheda: true });
  /* una task: importanza e cliente */
  if ((m = /^(?:(?:metti|cambia|porta|segna|dai|alza|abbassa)\s+)?(?:l')?(?:importanza|priorit[aà])\s+([abc])\s+(?:a|alla|per|su|di)\s+(?:la\s+)?(?:task\s+)?(.+)/i.exec(c)) && (x = trovaTask(m[2]))) { const r = m[1].toUpperCase(); return az('«' + x.nome + '» → importanza ' + r, () => { const y = findTask(x.id); if (y) y.rank = r; }); }
  if ((m = /^(?:metti|cambia|porta|segna|alza|abbassa)\s+(?:l'importanza\s+(?:di|della\s+task)\s+|la\s+task\s+)?(.+?)\s+(?:a|ad|in|con|come)\s+(?:importanza\s+|priorit[aà]\s+|rank\s+)?([abc])$/i.exec(c)) && (x = trovaTask(m[1]))) { const r = m[2].toUpperCase(); return az('«' + x.nome + '» → importanza ' + r, () => { const y = findTask(x.id); if (y) y.rank = r; }); }
  if ((m = /^(?:assegna|collega|metti)\s+(.+?)\s+(?:al|a|per il|sul)\s+cliente\s+(.+)/i.exec(c)) && (x = trovaTask(m[1]))) { const q = trovaCl(m[2]); return q ? az('«' + x.nome + '» → ' + q.nome, () => { const y = findTask(x.id); if (y) y.cliente = q.id; }) : ko('Non trovo il cliente «' + m[2] + '»'); }
  /* aspetto */
  if ((m = /^(?:(?:metti|cambia|passa|imposta|attiva|voglio)\s+)?(?:(?:il|al|in|la)\s+)*(?:tema|modalità)\s+(?:in\s+|a\s+)?(chiar[oa]|scur[oa]|light|dark)$/i.exec(c))) { const si = /^(?:chiar|light)/i.test(m[1]); return az('Tema ' + (si ? 'chiaro' : 'scuro'), () => FAI.tema(si)); }
  if (/^(?:(?:metti|cambia|imposta|voglio)\s+)?(?:il\s+|un\s+)?colore\b/i.test(c) && (x = TINTE.slice().sort((a, b) => b[0].length - a[0].length).find(y => new RegExp('\\b' + y[0] + (y[0] === 'Arancio' ? '(?:ne)?' : '') + '\\b', 'i').test(c)))) return az('Colore dei dettagli: ' + x[0].toLowerCase(), () => FAI.tinta(x[1]));
  return null;
}
/* «programma per X: l'obiettivo e'..., devo fare...»: da qualunque pagina */
function azProgCl(t) {
  const m = /^(?:(?:ecco|fai|crea|segna|scrivi|aggiungi|nuovo)\s+)?(?:il\s+|un\s+|l')?(programma|piano|obiettivo)(?:\s+(?:delle|per\s+le|di)\s+(?:prossime\s+)?(?:due|2)\s+settimane)?\s+(?:per|di|del|della|con|dello)\s+(?:il\s+)?(?:cliente\s+)?(.+)/is.exec(t) || /^(?:per\s+)?(?:il\s+)?(cliente)\s+(.+)/is.exec(t) || (CLIENTI.some(c => new RegExp('^(?:per|con)\\s+' + c.nome.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '[\\s,:]+(?:l.obiettivo|obiettivo|devo|dobbiamo|da fare|bisogna)(?![a-zà-ú])', 'i').test(t)) ? ['', 'programma', t.replace(/^(?:per|con)\s+/i, '')] : null); if (!m) return null;
  if (m[1].toLowerCase() === 'cliente' && !/:|\b(?:obiettivo|devo|dobbiamo|da fare)\b/i.test(m[2])) return null; const r = m[2], testa = r.split(/[:,.;\n]|\s(?:è|e'|l'obiettivo|obiettivo|devo|dobbiamo|bisogna|da fare)\s/i)[0], cl = trovaCl(testa); let resto = '';
  if (cl) { const i = r.toLowerCase().indexOf(cl.nome.toLowerCase()); resto = i >= 0 && i < 40 ? r.slice(i + cl.nome.length) : r.slice(testa.length); } else { if (!/\bcliente\b/i.test(t.slice(0, 90)) || m[1].toLowerCase() === 'cliente' || oreIn(testa) || giornoIn(testa)) return null; resto = r.slice(testa.length); }
  resto = resto.replace(/^[\s:,.;-]+/, ''); if (!resto) return cl ? [ko('Il programma di ' + cl.nome + ': cosa ci metto?')] : null; if (/^obiettivo$/i.test(m[1]) && !/\bobiettivo\b/i.test(resto)) resto = 'L\'obiettivo è ' + resto.replace(/^(?:è|e')\s+/i, '');
  if (cl) return azPianoCl(resto, { id: cl.id, nome: cl.nome });
  const a = { txt: 'Il programma di quale cliente?', sel: null, frase: t, scelte: CLIENTI.filter(inRev).map(x => [x.nome, x.id]), fai: () => { for (const y of azPianoCl(resto, { id: a.sel })) if (pronta(y)) y.fai(); } }; return [a];
}

/* ---- le frasi intere: resoconto, esito, storia, dieta, clienti ---- */
const dettaCibo = (id, v, wd) => { if (id === 'p-colazione') { const c = tuttiPasti().find(x => x.mio && /colaz|breakf/i.test(x.nome)); if (!c) return ko('Nella dieta non c\'è la colazione'); id = c.id; } const d = dietaG(wd), suo = d && id in d; return { txt: 'Dieta, ' + (suo ? new Intl.DateTimeFormat('it-IT', { weekday: 'long' }).format(new Date(2026, 10, 1 + wd)) + ', ' : '') + (/^p-/.test(id) ? (tuttiPasti().find(x => x.id === id) || { nome: 'colazione' }).nome.toLowerCase() : id.replace('-', ' ')) + ': ' + (v || 'niente'), dieta: true, fai: () => mettiCibo(id, v, wd) }; };
function azDieta(t) {
  const P = [['pranzo', 'pranzo'], ['cena', 'cena'], ['p-colazione', 'colazione'], ['snack-mattina', '(?:merenda|snack|spuntino) (?:di |del(?:la)? )?mattin\\w*'], ['snack-pomeriggio', '(?:merenda|snack|spuntino)(?: del pomeriggio)?']], p = P.find(x => new RegExp(x[1], 'i').test(t));
  const gg = t.match(/\b(domenica|luned|marted|mercoled|gioved|venerd|sabato)/i), wd = gg ? ['domenica', 'luned', 'marted', 'mercoled', 'gioved', 'venerd', 'sabato'].indexOf(gg[1].toLowerCase()) : wdDi(oggiK()); let m;
  /* «cambia il riso in pasta», «togli la merenda» */
  if ((m = /^(?:nella\s+dieta[\s,:]+)?(?:cambia|sostituisci|modifica)\s+(.+?)\s+(?:con|in)\s+(.+)/i.exec(t))) {
    const taglia = q => q.replace(/\s+(?:a|per|di|del|della|nel|nella)\s+(?:il\s+|la\s+)?(?:pranzo|cena|colazione|merenda|snack|spuntino|dieta)\b.*$/i, '').trim(), x = taglia(m[1]).replace(/^(?:il|lo|la|i|gli|le|l')\s*/i, ''), y = taglia(m[2]).replace(/^(?:il|lo|la|i|gli|le)\s+/i, ''), re = new RegExp(x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    const v = x.length > 2 ? tuttiPasti().filter(q => (!p || q.id === p[0]) && re.test(cibo(q.id, wd))) : []; if (v.length) return v.map(q => dettaCibo(q.id, cibo(q.id, wd).replace(re, y), wd));
  }
  if (p && new RegExp('^(?:nella\\s+dieta[\\s,:]+)?(?:togli|elimina|cancella|svuota|niente|salta)\\s+(?:il\\s+|la\\s+)?' + p[1] + '\\s*$', 'i').test(t)) return [dettaCibo(p[0], '', wd)];
  const v = p && !/^(?:togli|elimina|cancella|sposta|cambia)/i.test(t) && pul(t.replace(new RegExp('.*?\\b' + p[1] + '\\s*', 'i'), ''));
  return [p && v ? dettaCibo(p[0], v, wd) : ko('Di quale pasto? Dì «a pranzo…», «a cena…» o «a merenda…»')];
}
function fraseIntera(t) {
  const s = t.replace(/^(?:allora|ok|ecco|guarda|senti)[\s,]+/i, '').trim(); let m;
  /* «visibilità di Rossi: terzo su Maps…»: la situazione, tutta intera */
  if ((m = /^(?:segna\s+)?(?:la\s+|il\s+)?(?:(?:report|check)\s+)?(?:(?:di|della)\s+)?visibilit[àa]\s+(?:di|del|della|per|con)\s+(?:il\s+)?(?:cliente\s+)?([^:\n]{2,60}?)\s*:\s*(\S.*)$/is.exec(s))) { const x = trovaCl(m[1]), v = m[2].trim(); if (x) return [{ txt: x.nome + ', visibilità: ' + v, fai: () => mettiVis(x.id, v) }]; }
  const pc = azProgCl(s); if (pc) return pc;
  if ((m = /^(?:(?:fai|fammi|segna|scrivi|aggiungi|metti|ti faccio|faccio)\s+)?(?:il |un )?(?:resoconto|rapporto|report)\s+(?!(?:per\s+i|per|ai|a|dei|di)\s+(?:miei\s+|nostri\s+)?clienti(?![a-zà-ú]))(.+)/is.exec(s))) {
    let r = m[1], g = new RegExp('^.{0,60}').exec(r)[0], k = oggiK(); const y = giornoIn(g); if (y) { k = y.k > oggiK() ? kPiu(y.k, -7) : y.k; r = r.replace(y.m, ' '); }
    const P = puntiIn(r, k).filter(p => p.i < 45 && puntoDi(k, p.id) && conRap(puntoDi(k, p.id)))[0];
    if (!P) return [ko('Il resoconto di quale sessione? Dì per esempio «resoconto della Golden Hour»')];
    r = (r.slice(0, P.i) + ' ' + r.slice(P.f)).replace(/^\s*(?:dell[ao]|del|di|sull[ao])?[\s,:.]+/i, '').trim(); if (!isEditable(k)) return [ko('Quel giorno è troppo lontano per cambiarlo')];
    if (!r && /^(?:\S+\s+)?(?:il |un )?report\b/i.test(s)) return null;   /* «report nella sessione 2» e' quello ai clienti */
    if (!r) return [ko('Il resoconto è vuoto')]; const az = azRapporto(maiu(r), { k: k, id: P.id }); az[0].txt += ', ' + quandoP(k); return az;
  }
  if (/\bdurat[oa]\b/i.test(s) || SALTATO.test(s)) {
    const y = giornoIn(s), k = y && y.k <= oggiK() ? y.k : oggiK(), e = childrenOf(k).flat().filter(x => x.evId && simile(x.title, s) >= .5).sort((a, b) => simile(b.title, s) - simile(a.title, s))[0];
    if (e) { const az = [{ txt: e.title }]; az.esi = { ctx: { tipo: 'esito', ev: e.evId, k: k, nome: e.title }, t: s }; return az; }
  }
  if ((m = /^(?:(?:segna|scrivi|metti|aggiungi)\s+)?(?:l')?esito\s+(?:(?:dell[ao']?|del|di)\s*)?(.+)/is.exec(s))) {
    const l = PV.eventi.filter(e => e.k <= oggiK() && e.k >= kPiu(oggiK(), -14)).map(e => [simile(e.title, m[1].slice(0, 80)), e]).sort((a, b) => b[0] - a[0] || (a[1].start < b[1].start ? 1 : -1))[0];
    if (!l || l[0] < .5) return [ko('L\'esito di quale incontro? Non lo trovo nel calendario degli ultimi giorni')];
    const e = l[1], ti = new Set(norma(e.title).split(' ').concat(['di', 'oggi', 'ieri', 'delle', 'con', 'il', 'la'])), w = m[1].split(/\s+/); while (w.length && ti.has(norma(w[0]))) { const f = /[:.,]$/.test(w[0]); w.shift(); if (f) break; }
    const v = maiu(w.join(' ')), az = [{ txt: e.title }]; if (!v) return [ko('L\'esito è vuoto')]; az.esi = { ctx: { tipo: 'esito', ev: e.id, k: e.k, nome: e.title }, t: v }; return az;
  }
  if ((m = /^(?:(?:scrivi|segna|aggiungi|salva|racconto|ti racconto|crea)\s+)?(?:una |la |nuova )*storia\s*[:,.]?\s+(.+)/is.exec(s))) { const v = frasiSt(m[1]); return [{ txt: 'Nuova storia «' + titoloDa(v) + '»', fai: () => { PV.storie.unshift({ id: newId(), titolo: titoloDa(v), testo: v, da: 'scritta', q: oggiK(), proposto: true }); } }]; }
  if (/^(?:nella )?dieta\b/i.test(s) || (/^(?:a|per)\s+(?:colazione|pranzo|cena|merenda|spuntino)\b/i.test(s) && !oreIn(s) && !/\b(?:sono|vado|task)\b/i.test(s))) return azDieta(s);
  if ((m = /^(?:aggiungi|crea|nuovo|inserisci)\s+(?:il |un )?(?:nuovo )?cliente\s+(.+)/i.exec(s))) { const n = pul(m[1]); return [{ txt: 'Nuovo cliente: ' + n, fai: () => nuovoCliente(n) }]; }
  if ((m = /^(?:togli|elimina|rimuovi)\s+(?:il )?cliente\s+(.+)/i.exec(s))) { const x = trovaCl(m[1]); return [x ? { txt: 'Tolgo il cliente ' + x.nome + ' (le sue task restano)', fai: () => togliCliente(x.id) } : ko('Non trovo il cliente «' + m[1] + '»')]; }
  return null;
}
const frasi = t => t.trim().split(/(?<=[.!?])\s+/).map(maiu).join(' ').replace(/([^.!?…])$/, '$1.');

/* ------------------------------------------------------------- il campo ---
   Un posto solo dove scrivere, a mano o dettando con un'altra app, in ogni pagina e per ogni parte dell'app. Non suggerisce
   niente; applica subito e si annulla. L'app non ha microfoni: non ascolta e non registra. */
const dlgV = (() => { const d = el('dialog', 'chiusura voce'); d.id = 'voce'; document.body.appendChild(d); return d; })();
const topo = matchMedia('(hover:hover) and (pointer:fine)');     /* col mouse Invio manda; sul telefono va a capo */
const cm = { fisso: null, ctx: null, coda: [], va: null, sospesi: [] };
/* il campo che cresce con quello che scrivi, e la freccia per mandare */
function quadro(segna, lab, fa) {
  const z = el('div', 'cmr'), q = el('textarea'), b = bt('cmi', '', fa, 'su', 'Manda'); q.rows = 1; q.placeholder = segna; q.setAttribute('aria-label', lab);
  const dis = () => z.classList.toggle('pieno', !!q.value.trim()); q.addEventListener('input', dis);
  q.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && topo.matches) { e.preventDefault(); fa(); } });
  z.appendChild(q); z.appendChild(b); return { z: z, q: q, manda: fa, metti: t => { q.value = t; dis(); q.scrollTop = q.scrollHeight; } };
}
const cmB = el('div', 'cmp'), cmS = el('div', 'cms'), cmT = el('div', 'cmt'), cmC = el('div', 'cmc'), cmQ = quadro('', 'Scrivi a G Work', () => manda());
cmB.id = 'cmp'; cmT.setAttribute('role', 'status'); for (const x of [cmS, cmT, cmC, cmQ.z, bt('cmpiu', '', () => openEditor(null), 'pi', 'Nuova task'), piuStorie('incmp')]) cmB.appendChild(x); document.body.appendChild(cmB);
cmB.addEventListener('click', e => { if (e.target === cmB || e.target === cmQ.z) cmQ.q.focus(); });   /* la barra e' sottile: anche il bordo intorno fa scrivere */

/* da dove scrivi: serve solo se la frase da sola non basta */
function postoCampo() {
  const P = pagina && pagina.n; if (stb) return { tipo: 'punto', k: stb.k, id: stb.id };
  if (P === 'storia') return { tipo: 'storia', id: pagina.a }; if (P === 'storie' || P === 'domani') return { tipo: P };
  if (P === 'review' && !revPasso) return { tipo: 'centrale', rev: true };      /* «Com'è andata»: basta il nome del giorno */
  if (P === 'review' && revPasso === 1 && revCli) { const c = CLIENTI.find(x => x.id === revCli); if (c) return { tipo: 'piano', id: c.id, nome: c.nome }; }
  if (P === 'fissa') return { tipo: 'centrale', base: true }; if (P === 'modifica') { const k = giornoEd(); return Object.assign({ tipo: 'centrale', ed: true }, k && k !== oggiK() ? { k: k } : {}); }
  if ($('wdrawer').classList.contains('open')) return { tipo: wTab === 'w' ? 'workout' : 'dieta' };
  if (!suPC.matches && $('drawer').classList.contains('open')) return { tipo: 'task' };
  return viewKey !== oggiK() && (!P || suPC.matches) ? { tipo: 'centrale', k: viewKey } : { tipo: 'centrale' };
}
/* una riga di stato sopra il campo: cosa sta facendo, o cosa non ha funzionato */
function dire(t, o) {
  o = o || {}; cmT.textContent = ''; cmT.className = 'cmt' + (o.va ? ' va' : '') + (o.male ? ' male' : ''); cm.detto = t ? o.tipo || 'altro' : ''; if (!t) return;
  cmT.appendChild(el('span', null, t)); if (o.fa) cmT.appendChild(bt('', o.nome, o.fa));
}
const salvaB = () => { const t = cmQ.q.value.trim(), coda = cm.coda.filter(v => v.scritto == null); writeStore(BOZZAK, t || coda.length ? { t: t, x: cm.ctx, coda: coda.map(v => ({ t: v.t, par: v.par, c: v.c })) } : {}); };
/* il campo e' vuoto e uguale dappertutto. Una scritta sopra c'e' solo col + o col resoconto di una sessione, che l'hai scelto tu */
function disCampo() {
  const q = cmQ.q, pieno = !!q.value.trim(), c = [cm.ctx, cm.fisso].find(x => x && (x.tipo === 'programma' || x.tipo === 'rapporto') && puntoDi(x.k, x.id)); cmC.textContent = '';
  if (c) { const n = (c.tipo === 'rapporto' ? 'Resoconto · ' : '') + nomeP(c.k, c.id) + (c.k === oggiK() ? '' : ' · ' + corto(c.k)), b = bt('', n, () => { cm.fisso = null; cm.ctx = q.value.trim() ? { tipo: 'centrale' } : null; salvaB(); disCampo(); if (topo.matches || q.value.trim()) q.focus(); }, null, 'Togli ' + n); b.appendChild(el('i', null, '×')); cmC.appendChild(b); }
  cmQ.z.classList.toggle('scelto', !!cm.fisso); disPool(!pieno && piuAperto() ? cm.fisso : null);
}
/* col + di una sessione si apre subito la pool intera, sopra il campo e senza tastiera: un tocco e la task e' dentro (28 dicembre 2026). Sta fuori dalla misura del campo, cosi' la pagina sotto non si muove; mentre scrivi si toglie */
const piuAperto = () => !!cm.fisso && cm.fisso.tipo === 'programma' && !!puntoDi(cm.fisso.k, cm.fisso.id);
{
  const h = el('div', 'cmsh'); h.appendChild(el('span', null, 'Task pool')); cmS.appendChild(h); cmS.appendChild(poolC); cmS.appendChild(poolB); cmS.hidden = true;      /* Clients e My bus. in basso a destra, come nella pagina Task */
  cmS.addEventListener('mousedown', e => { if (e.target !== poolC) e.preventDefault(); });      /* toccare l'elenco non toglie e non mette la tastiera */
  cmS.addEventListener('touchstart', e => e.stopPropagation(), { passive: true });      /* qui il dito di lato non cambia pagina */
  poolC.addEventListener('click', ev => {
    const li = ev.target.closest('.trow'), c = cm.fisso, t = piuAperto() && puntoDi(c.k, c.id); if (!li || !t) return; if (li.dataset.gia) return ancheQui(li.dataset.gia, c.k, t.gws);
    const y = findTask(li.dataset.task), g = nuovoGiro(c, ''); if (!y || y.evento) return; y.giorno = c.k; y.gws = [t.gws]; delete y.fatta; riapriSessione(y); salvaTutto(); mostraGiro(g);
  });
}
function disPool(c) {
  const t = c && puntoDi(c.k, c.id); cmS.hidden = !t; if (!t) return;
  /* si ridisegna solo se e' cambiato qualcosa: ne' lo scorrimento ne' il tocco si perdono */
  const b = el('div'); soloC = vistaPool(b, soloC, scegliC, bolleC, () => pescaIn(b), true); righeGia(b, giaMesse(c.k, t.gws, soloC));
  if (b.innerHTML !== poolC.innerHTML) { const y = poolC.scrollTop; poolC.replaceChildren(...b.childNodes); poolC.scrollTop = y; } misPool();
}
/* alto fin sotto la testata, con una riga di pagina in vista; con la tastiera aperta resta quello che c'e' */
function misPool() {
  if (cmS.hidden) return; const p = (!suPC.matches || document.body.classList.contains('edi')) && document.querySelector('#pag .pagt'), ct = !p && document.querySelector('.conto'), sotto = n => (n ? n.getBoundingClientRect().bottom : 0), h = cmB.getBoundingClientRect().top - Math.max(sotto(p || $('top')), sotto(ct)) - 44;
  cmS.style.maxHeight = Math.min(h, suPC.matches ? 620 : h) + 'px'; cmS.style.visibility = h < 110 ? 'hidden' : '';
}
function chiudiPiu() { cm.fisso = null; if (document.activeElement === cmQ.q) cmQ.q.blur(); disCampo(); }
function apriCampo(ctx) { cm.fisso = ctx; if (cmQ.q.value.trim()) cm.ctx = ctx; dire(''); soloC = ''; disCampo(); poolC.scrollTop = 0; if (topo.matches || ctx.tipo !== 'programma') cmQ.q.focus(); }
function manda() {
  const q = cmQ.q, t = q.value.trim(); if (!t) return q.focus();
  /* dopo il + la sessione resta scelta: si scrive una task dopo l'altra, finche' non si tocca × o altrove */
  const c = cm.ctx || cm.fisso || postoCampo(), resta = cm.fisso && cm.fisso.tipo === 'programma' && c.tipo === 'programma' ? cm.fisso : null; cmQ.metti(''); cm.ctx = null; cm.fisso = resta; if (!cm.va) dire(''); if (resta) q.focus(); else if (!topo.matches) q.blur();
  const [a, par] = staccaPar(c, t); cm.coda.push({ t: a, par: par, c: c }); salvaB(); disCampo(); gira(); setTimeout(riportaFrasi, 80);
}
/* una cosa alla volta, nell'ordine in cui le hai mandate. Senza la chiave di Claude capiscono le regole dell'app */
/* «routine temporanea», «modifica temporanea», «temporaneamente»: dice come vale il cambio, non e' una cosa da fare. Fuori dalla Routine
   fissa ogni cambio e' gia' temporaneo, quindi si toglie dalla frase */
const TEMPO_P = /(?<![a-zà-ú])(?:(?:è|e'|fai|fammi|metti|fare|crea|aggiungi|come|una|la|un|il|questa|questo)\s+)*(?:(?:routine|modifica|cambio|checklist|variazione)\s+temporane[aoie]|in\s+modo\s+temporaneo|temporaneamente)(?![a-zà-ú])\s*[:,.;\-–]?\s*/gi;
function senzaTemp(c, t) { if (!t || !c || c.base || c.tipo === 'programma' || c.tipo === 'rapporto' || eStorie(c)) return t; const r = t.replace(TEMPO_P, ' ').replace(/\s+([,.;])/g, '$1').replace(/^[\s,.;:]+/, '').replace(/[ \t]{2,}/g, ' ').trim(); return r || t; }
/* senza la chiave di Anthropic il campo capisce solo le frasi semplici: lo dice, e porta dove si mette */
function senzaChiave(v) {
  if (window.PROVA || !window.VoceIA || VoceIA.pronta() || v.scritto != null || restaQui(v.c)) return;
  dire('Manca la chiave Anthropic: capisco solo frasi semplici', { male: true, nome: 'Mettila', fa: () => { dire(''); apriChiavi(); } });
}
function gira() {
  if (cm.va || !cm.coda.length) return; const v = cm.coda[0]; v.t = senzaTemp(v.c, v.t); const avanti = () => { cm.coda.shift(); salvaB(); };
  if (eParere(v.c, v.t) || eRacconto(v.c, v.t) || restaQui(v.c) || togliMio(v.c, v.t) || soloTogli(v.c, v.t) || incastro(v.c, v.t) || !(window.VoceIA && VoceIA.capisce(v.c))) { avanti(); applica(v, () => regole(v.c, v.t)); senzaChiave(v); return gira(); }
  cm.va = v; const fine = f => { if (cm.va !== v) return; cm.va = null; if (cm.detto === 'va') dire(''); avanti(); f(); disCampo(); gira(); setTimeout(riportaFrasi, 80); };
  const va = t => { if (cm.va === v) dire(t, { va: true, tipo: 'va', nome: 'Ferma', fa: () => fine(() => ritorna(v, '')) }); }; va('Capisco…');
  VoceIA.chiedi(v.c, v.t, { passo: (n, tot) => va(tot > 1 ? 'Capisco… ' + n + ' di ' + tot : 'Capisco…') }).catch(e => { console.error(e); return { ko: 'la risposta non è valida' }; }).then(async r => {
    if (cm.va !== v) return; if (r.ko && v.scritto != null) return fine(() => applica(v, () => regole(v.c, v.t))); if (r.ko) return fine(() => ritorna(v, 'Non è andata: ' + r.ko + '. Il testo è qui.', true));
    /* se stai scrivendo da un'altra parte non ti ridisegno la pagina sotto le mani */
    if (occupato()) va('Pronto. Applico appena finisci di scrivere'); while (cm.va === v && occupato()) await new Promise(ok => setTimeout(ok, 300));
    fine(() => { applica(v, r.crea); if (r.resto && v.scritto == null) ritorna({ t: r.resto, c: v.c }, 'Un pezzo non è andato: ' + r.perche + '. È qui.', true); });
  });
}
const occupato = () => { const a = document.activeElement; return tirando || (!!a && a !== cmQ.q && !dlgV.contains(a) && /^(?:INPUT|TEXTAREA|SELECT)$/.test(a.tagName) && a.type !== 'checkbox' && a.type !== 'radio'); };
/* il testo torna nel campo: non si perde mai */
function ritorna(v, perche, male) {
  if (!v.t) return; const era = cmQ.q.value.trim(); if (!era) cm.ctx = v.c; cmQ.metti([v.t, v.par, era].filter(Boolean).join('\n')); salvaB(); disCampo();
  dire(perche || 'Il testo è tornato qui', { male: male, nome: 'Svuota', fa: () => { cmQ.metti(''); cm.ctx = null; salvaB(); dire(''); disCampo(); } });
}
/* l'app tiene le task fino a due settimane avanti: lo dice, col giorno */
const fuori = (n, k) => ko('«' + n + '»: ' + (k > oggiK() ? lungo(k) + ' è troppo avanti, le task si mettono fino a ' + lungo(kPiu(oggiK(), AVANTI)) : lungo(k) + ' è passato'));
const RACCONTA = /^\W*(?:(?:e|poi|oggi|ieri|stamattina|stasera|allora|sì|si|no|tutto|quasi)\W+)*(?:ho|abbiamo|non\s+(?:ho|sono)|sono\s+(?:andat|riuscit|stat)[oa]|fatt[oaie]|finit[oaie]|saltat[oaie]|completat[oaie]|niente|bene|male|benissimo|malissimo)(?![a-zà-ú])/i;
/* un dubbio si porta dietro le parole: se la frase e' tutta li', torna intera nel campo */
const conFrase = (az, t) => { for (const a of az) { if (a.txt) a.txt = a.txt.replace(/§/g, ''); if (a.frase) a.frase = a.frase.replace(/§/g, ''); } for (const a of az) if (a.ko) a.frase = az.length === 1 ? t : a.frase || (/«([^»]+)»/.exec(a.txt) || [])[1] || ''; return az; };
/* «ho fatto gli outreach»: di quale punto parla. Prima quello che nomina, poi quello che contiene le cose nominate */
function puntoDetto(t, k, ctx) {
  k = k || oggiK(); const l = routineFor(k), di = q => previste(k, l.indexOf(q)).filter(r => parlaDi(r, t)).length, nom = puntiIn(t, k).map(p => puntoDi(k, p.id)).filter(q => q && conRap(q));
  if (nom.length) return nom.map((q, i) => [lavoro(q) ? di(q) : 0, -i, q.id]).sort((a, b) => b[0] - a[0] || b[1] - a[1])[0][2];
  const v = l.filter(lavoro).map(q => [di(q), q.id]).sort((a, b) => b[0] - a[0]); if (v.length && v[0][0]) return v[0][1];
  if ((ctx && ctx.tipo === 'workout') || /\b(?:workout|allenamento|allenat[oa]|palestra)\b/i.test(t)) { const w = iniziati(k).filter(allena).pop() || l.find(allena); if (w) return w.id; }
  return null;
}
/* i punti gia' cominciati di quel giorno di cui si puo' fare il resoconto */
function iniziati(k) { const d = new Date(), ora = k < oggiK() ? 1440 : d.getHours() * 60 + d.getMinutes(); return routineFor(k).filter(t => conRap(t) && !t.linea && t.da <= ora); }
const eResoconto = t => RACCONTA.test(t) && !(new RegExp('^\\W*(?:(?:oggi|domani|' + GG.join('|') + ')[\\s,:]+)?(?:no|niente)\\b', 'i').test(t) && !/\b(?:ho|abbiamo|sono|fatt[oaie]|finit[oaie]|saltat[oaie])\b/i.test(t));
/* un resoconto detto senza essere dentro un punto: se non si capisce di quale, lo si tocca */
function azRacconto(t, ctx, centro) {
  const ieri = /^\W*(?:\S+\s+){0,2}ieri\b/i.test(t), k = ieri ? kPiu(oggiK(), -1) : ctx.k && ctx.k < oggiK() && isEditable(ctx.k) ? ctx.k : oggiK(), id = puntoDetto(t, k, ctx); if (id) return azRapporto(t, { k: k, id: id });
  const v = centro(); if (v.some(a => !a.ko)) return v; const c = iniziati(k).slice(-5).reverse(); if (!c.length) return v;
  const a = { txt: 'Di cosa è il resoconto?', sel: null, frase: t, scelte: c.map(q => [nomeTappa(q), q.id]), rapporto: x => ({ t: t, c: { tipo: 'rapporto', k: k, id: x }, crea: () => azRapporto(t, { k: k, id: x }) }), fai: () => { for (const r of azRapporto(t, { k: k, id: a.sel })) if (r.fai) r.fai(); } }; return [a];
}
/* scritta su piu' righe, una storia resta tale e quale: elenchi, a capo e righe vuote */
const frasiSt = t => (/\n/.test(t.trim()) ? t.trim() : frasi(t));
/* un racconto: dalle Storie nasce una storia, da una storia aperta va in fondo a quella. Le parole restano le sue */
function azStoria(ctx, t) {
  const v = frasiSt(t), s = ctx.tipo === 'storia' && PV.storie.find(x => x.id === ctx.id), id = s ? s.id : newId();
  const az = [s ? { txt: 'Aggiungo alla storia', fai: () => { const x = PV.storie.find(y => y.id === id); x.testo = [x.testo.trim(), v].filter(Boolean).join('\n\n'); if (!x.titolo) { x.titolo = titoloDa(x.testo); x.proposto = true; } } }
    : { txt: 'Storia', fai: () => { PV.storie.unshift({ id: id, titolo: titoloDa(v), testo: v, da: 'scritta', q: oggiK(), proposto: true }); } }];
  az.dopo = () => { if (!s) vai('storia', id); controllaStoria(id); }; return az;
}
const inTask = t => t.split(/\s*[;\n]+\s*/).filter(Boolean).flatMap(x => { const g = giornoIn(x); return puntiIn(x, g ? g.k : oggiK()).some(p => { const q = puntoDi(g ? g.k : oggiK(), p.id); return q && lavoro(q); }) ? elencoTask(x, null) : [azTask(g ? x.replace(g.m, ' ') : x, g ? g.k : null)]; }).filter(Boolean);
const tuttiKo = az => !az.some(a => !a.ko);
/* La stessa frase vale da qualunque pagina: il posto conta solo se la frase da sola non basta a capire. */
function regole(ctx, t) {
  settDopo = false; try {
    const R = restaQui(ctx); if (R) { const v = azQui(R, t); if (v.length) return conFrase(v, t); }
    if (!eRacconto(ctx, t)) { const z = !togliMio(ctx, t) && soloTogli(ctx, t); if (z) return conFrase(z, t); }
    const w_ = giornoCome(ctx, t); if (w_) return conFrase(w_, t);
    const u = togliMio(ctx, t); if (u) return conFrase(u, t); const i = incastro(ctx, t); if (i) return conFrase(i, t); const az = regole_(ctx, t);
    /* una cosa con inizio e fine che non trova posto: si incastra li', senza chiedere dove */
    if (az.length && !az.esi && !az.attesa && az.every(a => a.ko || /in quale punto\?$/.test(a.txt || ''))) { const j = incastro(ctx, t, true); if (j) return conFrase(j, t); }
    return az;
  } finally { settDopo = false; }
}
/* «domani dalle 15 alle 17 sono via»: un punto nuovo in mezzo alla giornata. Quello che c'e' intorno resta com'e' e non si chiede
   niente: se c'e' da cambiare altro lo dice lui. Con `largo` va bene qualsiasi cosa, non solo «via» */
const ASSENTE = /^(?:(?:io|e|ma|che|poi)\s+)*(?:non\s+(?:ci\s+)?(?:sono|sar[òo])(?:\s+disponibile)?|(?:(?:sono|sar[òo]|sto|star[òo]|resto|devo\s+essere)\s+)?(?:via|fuori|assente|impegnat[oa]|occupat[oa]|in\s+viaggio))(?![a-zà-ú])/i;
/* senza Claude: «mercoledì dalle 17:30 come lunedì» si fa; se manca il giorno da copiare o l'ora si chiede, e non diventa una task */
function giornoCome(ctx, t) {
  if (ctx.base || ctx.solo || ['rapporto', 'storia', 'storie', 'dieta', 'workout'].includes(ctx.tipo)) return null; const G = '(?:' + GG.join('|') + ')(?:\\s+\\d{1,2})?', m = new RegExp('(?:\\bcome\\s+(?:il\\s+|di\\s+)?|\\b(?:uguale|identic[oa])\\s+a(?:l)?\\s+|\\b(?:riprend\\w*|copia\\w*|rifa\\w*)\\s+(?:la\\s+)?(?:routine|giornata|checklist)\\s+di\\s+|\\b(?:la\\s+)?stess[ao]\\s+(?:cosa|modifica|routine|giornata|programma)\\s+(?:di|del|che\\s+(?:c\'è|ho\\s+fatto|hai\\s+fatto))\\s+)(' + G + ')(?![a-zà-ú])', 'i').exec(t);
  if (!m) return /(?<![a-zà-ú])(?:riprend\w*|copia|rifa\w*)\s+(?:la\s+)?(?:routine|giornata|checklist)(?![a-zà-ú])/i.test(t) ? [ko('Quale giorno copio, e da che ora?')] : null;
  const r = t.replace(m[0], ' '), q = giornoIn(r), da = giornoIn(m[1]), o = oreIn(r) || (x => x && { da: minu(x[1], x[2], x[3], true) })(new RegExp('\\bdall[ea]\\s+' + ORA, 'i').exec(r)), k = q ? q.k : ctx.k; if (!k || k < oggiK() || !da || da.k === k) return null;
  const pc = o ? null : primoCambio(da.k); if (!o && pc != null) return [{ txt: maiu(lungo(k)) + ' dalle ' + oraDa(pc) + ' come ' + lungo(da.k), inc: true, fai: () => comeGiorno(k, da.k, pc) }];
  if (!o) return [ko(maiu(lungo(k)) + ' come ' + lungo(da.k).split(' ')[0] + ': da che ora?')]; return [{ txt: maiu(lungo(k)) + ' dalle ' + oraDa(o.da) + ' come ' + lungo(da.k).split(' ')[0], inc: true, fai: () => comeGiorno(k, da.k, o.da) }];
}
/* «togli Pavia martedì»: una cosa aggiunta a mano o un appuntamento scritto qui, anche dicendo solo una parte del nome */
function togliMio(ctx, t) {
  const m = /^\s*(?:togli|cancella|elimina|rimuovi)(?:mi)?\s+(.+)$/is.exec(t); if (!m || /\n/.test(t.trim())) return null; const g = giornoIn(m[1]), via = /^(?:il|la|lo|di|del|della|e|da|a|al|per|un|una|punto|impegno|appuntamento|che|ho|aggiunto|aggiunta|\d+)$/;
  const w = norma(g ? m[1].replace(g.m, ' ') : m[1]).split(' ').filter(x => x && !via.test(x)); if (!w.length) return null; const o = oggiK(), v = [], si = n => { const q = norma(n).split(' '); return w.every(x => q.includes(x)); };
  for (const k in PV.date) if (k >= o && (!g || g.k === k)) for (const x of PV.date[k].agg || []) if (si(x.t)) v.push({ k: k, n: x.t, fai: () => togliPunto(k, x.id, 'g') });
  for (const e of PV.eventi) if (e.k >= o && (!g || g.k === e.k) && si(e.title)) v.push({ k: e.k, n: e.title, fai: () => { PV.eventi = PV.eventi.filter(y => y.id !== e.id); caricaEventi(); } });
  if (!v.length || new Set(v.map(x => norma(x.n))).size > 1) return null; return v.map(x => ({ txt: 'Tolgo ' + x.n + ', ' + quandoP(x.k), fai: x.fai }));
}
function incastro(ctx, t, largo) {
  if (['rapporto', 'storia', 'storie', 'dieta', 'workout'].includes(ctx.tipo) || ctx.solo || ctx.base || t.length > 400 || (largo && ['programma', 'piano', 'punto'].includes(ctx.tipo))) return null; const out = [];
  const D = '(?:oggi|domani|dopodomani|(?:' + GG.join('|') + ')(?:\\s+\\d{1,2}(?:\\s+(?:gennaio|febbraio|marzo|aprile|maggio|giugno|luglio|agosto|settembre|ottobre|novembre|dicembre))?)?)(?![a-zà-ú])';
  for (const f of t.split(/\n+|[.;]\s+|[.;]$/).map(x => x.trim()).filter(Boolean)) {
    const o = oreIn(f); if (!o || !o.a || o.a <= o.da) return null; let r = f.replace(o.m, ' '), v = 'g', kk = [], m; if (oreIn(r) || DOPO_.test(r)) return null;
    const g = x => { const y = giornoIn(x); return y && (y.k || y); };
    if ((m = new RegExp('\\bd(?:a|al)\\s+(' + D + ')\\s+(?:a|al|fino\\s+a)\\s+(' + D + ')', 'i').exec(r))) { const a = g(m[1]); let z = g(m[2]); if (!a || !z) return null; if (z < a) z = kPiu(z, 7); for (let k = a; k <= z && kk.length < 15; k = kPiu(k, 1)) kk.push(k); r = r.replace(m[0], ' '); }
    else if ((m = /\b(?:tutti\s+i\s+giorni|ogni\s+giorno)\b/i.exec(r))) { v = 't'; r = r.replace(m[0], ' '); }
    else { if ((m = new RegExp('\\bogni\\s+(?=' + D + ')', 'i').exec(r))) { v = 'o'; r = r.replace(m[0], ' '); } r = r.replace(new RegExp('(?<![a-zà-ú])(?:(?:il|di|e|,)\\s*)*' + D, 'gi'), x => { const k = g(x); if (k) kk.push(k); return ' '; }); }
    if (v === 't' && baseNo) { v = 'g'; kk = [ctx.lista ? 1 : 0, 1, 2, 3, 4, 5, 6].map((n, i) => kPiu(oggiK(), ctx.lista ? i + 1 : i)); }
    if (v === 'o' && baseNo) { v = 'g'; kk = kk.flatMap(k => [0, 7, 14, 21].map(n => kPiu(k, n))); }
    if (PERSEMPRE.test(r) || /\bsettiman/i.test(r)) return null; if (!kk.length) kk = [ctx.k && ctx.k >= oggiK() ? ctx.k : oggiK()];
    r = r.replace(/\s+/g, ' ').replace(/^[\s,:]+|[\s,:]+$/g, ''); const via = ASSENTE.exec(r); if (!via && (!largo || !r || ORDINE.test(r) || /\b(?:ho|abbiamo|sono|siamo|è)\s+\S+(?:at|ut|it|tt|st)[oaie](?![a-zà-ú])/i.test(r) || /\?$/.test(r) || /\btask\b/i.test(r))) return null; if (kk.some(k => k < oggiK() || !puoEd(k))) return null;
    const nome = maiu(taglio_(via ? r.replace(via[0], x => (/^\W*(?:\S+\s+)*?non\b/i.test(x) ? 'via' : (/(via|fuori|assente|impegnat[oa]|occupat[oa]|in\s+viaggio)$/i.exec(x) || ['via'])[0])) : r.replace(/^(?:(?:e|poi|io)\s+)*(?:(?:ho|avr[òo]|c'è|ci\s+sar[àa]|devo|vado\s+(?:a|al|dal|dalla))\s+)?(?:(?:il|lo|la|l'|un|una|uno)\s*(?=[a-zà-ú]))?/i, ''))); if (!nome) return null;
    for (const k of v === 't' ? kk.slice(0, 1) : kk) out.push({ txt: nome + ' ' + oreP(o.da, o.a) + ', ' + (v === 't' ? 'tutti i giorni' : v === 'o' ? 'ogni ' + lungo(k).split(' ')[0] : quandoP(k)), fai: () => { if (routineFor(k).some(x => x.t === nome && x.da === o.da && x.a === o.a)) return; if (v === 'g') return incastra(k, nome, o.da, o.a); nuovoPunto(k, nome, o.da, o.a, v); settimanaCambiata(); prCache = {}; }, inc: true });
  }
  return out.length ? out : null;
}
const taglio_ = x => x.replace(/\s+/g, ' ').trim().replace(/[.,;:]+$/, '').slice(0, 60), DOPO_ = /\b(?:togli|cancella|elimina|rimuovi|sposta|salta|al\s+posto|invece|anticipa|posticipa|accorcia|allunga)\b/i;
const RACC = /^\W*(?:\S+\s+){0,3}?(?:storia|racconto|resoconto|rapporto|esito|diario)(?![a-zà-ú])/i;   /* un racconto o un resoconto resta com'e' scritto */
/* «domani come workout fai Fascia 1», «cambia il secondo workout di oggi con Cali 2»: solo quel giorno, la settimana dei workout resta */
function workoutGiorno(ctx, t) {
  if (!/\b(?:workout|allenamento)\b/i.test(t) || !/\b(?:oggi|stasera|domani|dopodomani)\b/i.test(t) || !/\b(?:come|fai|faccio|fare|metti\w*|cambia\w*|sostituisci|al\s+posto|invece)\b/i.test(t) || /\b(?:crea|elimina|rinomina|aggiungi|sempre|ogni)\b/i.test(t)) return null;
  const g = giornoIn(t), k = g ? g.k : oggiK(), n = nomiSch(tstore.wk.schede), c = norma(t), resto = t.replace(g ? g.m : /$^/, ' ').replace(/\b(?:cambia|sostituisci|metti|fai|faccio|fare|come|con|il|di|del|primo|secondo|workout|allenamento|al\s+posto|invece|oggi)\b/gi, ' ').replace(/\s+/g, ' ').trim(), pz = norma(resto).split(' ').filter(Boolean), nome = n.filter(x => c.includes(norma(x))).sort((a, b) => b.length - a.length)[0] || (pz.length && n.filter(x => { const w = norma(x).split(' '); return pz.every(q => w.includes(q)); }).sort((a, b) => a.length - b.length)[0]) || migliore(n, x => x, resto); if (!nome) return null;
  const l = routineFor(k).filter(allena), s = /\bsecond[oa]\b/i.test(t) ? 1 : 0; if (!l.some(x => (x.slot ? 1 : 0) === s)) return null;
  return [{ txt: 'Workout ' + (s + 1) + ' di ' + quandoP(k) + ': ' + nome, fai: () => mettiMed(k, s, nome) }];
}
function regole_(ctx, t) {
  const tutta = t; { const w = !ctx.solo && !ctx.base && workoutGiorno(ctx, t); if (w) return w; }
  const p = ctx.k && ctx.id ? puntoDi(ctx.k, ctx.id) : null, T = ctx.tipo, fine = az => { if (az.esi) az = [azEsito(az.esi.ctx, az.esi.t)]; return conFrase(az.length ? az : [ko('Non ho capito')], tutta); };
  if (eParere(ctx, t)) return fine(azParere(t, ctx)); if (T === 'piano' && ctx.solo) return fine(azPianoCl(inFila(t), ctx));
  if (eRacconto(ctx, t)) return azStoria(ctx, t); if (T === 'rapporto') return azRapporto(t, ctx);
  const cen = T === 'storia' ? { tipo: T, id: ctx.id } : Object.assign({ tipo: 'centrale' }, ctx.k && T !== 'punto' ? { k: ctx.k } : {}, T === 'domani' ? { k: kPiu(oggiK(), 1) } : {}, ctx.base ? { base: true } : {}, ctx.ed ? { ed: true } : {});
  /* i giorni si separano; l'allenamento e il programma di un cliente leggono la frase com'e' */
  const aPezzi = () => (RACC.test(t) || eResoconto(t) ? t : pezziGiorno(inFila(aGiorni(comeParla(senzaTesta(t))))));
  const centro = () => capisci(T === 'piano' || T === 'workout' ? aPezzi() : t, T === 'punto' ? ctx : cen), pasto = /^(?:a|per)\s+(?:colazione|pranzo|cena|merenda|spuntino)\b/i.test(t) && ['programma', 'task', 'piano', 'domani'].includes(T);
  const mio = T === 'piano' ? () => azPianoCl(t, ctx) : T === 'programma' ? () => elencoTask(t, ctx.k, ctx.id) : T === 'domani' ? () => elencoTask(t, kPiu(oggiK(), 1)) : T === 'task' ? () => inTask(t) : T === 'dieta' ? () => azDieta(t)
    : T === 'workout' ? () => capisci(t, { tipo: 'workout', solo: true }) : T === 'punto' && p && lavoro(p) && !/^\s*(?:alle|dalle|fino|finisc|chiamala|non|oggi non|domani non)/i.test(t) ? () => elencoTask(t, ctx.k, ctx.id) : null;
  let piu = false; if (T !== 'piano' && T !== 'workout' && !eResoconto(t)) { t = aPezzi(); piu = t.includes('\n') && t.split('\n').filter(x => giornoIn(x)).length > 1; }
  const f = pasto ? null : fraseIntera(t); if (f && !(mio && tuttiKo(f) && !f.esi)) return fine(f);
  if (eResoconto(t) && T !== 'programma' && T !== 'piano') return fine(T === 'punto' && p && conRap(p) && ctx.k <= oggiK() ? azRapporto(t, ctx) : azRacconto(t, ctx, centro));
  /* prima il posto, se la frase non parla chiaramente d'altro */
  const altrove = !mio || piu || (T !== 'workout' && FORTE.test(t)) || (T === 'dieta' && FORTE.test(t) && !!oreIn(t)) || spezza(t).some(x => { const c = x.replace(VERBO, ''); return azApp(x, cen) || (T !== 'workout' && (azWorkout(c, cen) || azPiano(x, cen))); }) || (T !== 'workout' && T !== 'dieta' && T !== 'piano' && new RegExp('^' + PUNTOORA, 'i').test(t.trim())) || (T !== 'workout' && T !== 'piano' && t.search(ALTRO) >= 0 && spezza(t).some(x => new RegExp('^(?:' + PUNTOORA + '|' + NIENTE + ')', 'i').test(x))) || ((T === 'domani' || (T === 'task' && !!giornoIn(t))) && !!oreIn(t) && /\b(?:incontro|appuntamento|chiamata|call|riunione|visita)\b/i.test(t) && !/\btask\b/i.test(t));
  if (T === 'piano') t = inFila(t);
  const giri = !mio ? [centro] : altrove && !(T === 'dieta' && !oreIn(t) && !tuttiKo(azDieta(t))) ? [centro, mio] : [mio, centro], esiti = []; for (const g of giri) { const az = g(); if (!tuttiKo(az)) return fine(az); esiti.push(az); }
  return fine(esiti[T === 'workout' && !/\d+\s*x\s*\d+|\bserie\b|\brecupero\b|\bscheda\b|\beserciz|\bworkout\b/i.test(t) ? giri.indexOf(centro) : 0]);
}
/* com'e' andato un appuntamento, detto a parole: fatto o saltato, e quanto e' durato */
const azEsito = (c, t) => ({ txt: 'Esito di ' + c.nome + ': ' + (t || 'fatto'), fai: () => {
  const e = childrenOf(c.k).flat().find(y => y.evId === c.ev), no = SALTATO.test(t); ricontaEv(c.k, c.ev, () => { PV.evst[c.ev] = no ? { s: 'no' } : { s: 'ok', min: durataDetta(t) || (e ? durataEv(e) : 0) || 30 }; }); if (t) PV.esiti[c.ev] = [PV.esiti[c.ev], maiu(t)].filter(Boolean).join(' ');
} });

/* ---- si applica subito: poche cose si illuminano, tante si vedono nel riepilogo. Tutto si annulla ---- */
const nuovoGiro = (c, t) => ({ f: foto(), cl: JSON.stringify(CLIENTI), c: c, t: t, dubbi: [], az: [] });
function salvaTutto(wk) { scopri(); prCache = {}; settimanaCambiata(); if (wk) { tstore.wk = WK.valida(tstore.wk); wkRicarica(); } inPool(); salvaT(); salvaArch(); salvaPV(); tutto(); }
const pronta = a => !a.ko && !(a.scelte && a.sel == null);
/* una task col giorno ma senza la sessione si mette subito, senza chiedere. Se nella frase una sessione e'
   detta, anche una volta sola o al plurale, vale per tutte; con piu' sessioni, quella detta prima della task. Se no la prima di quel
   giorno ancora vuota, o quella con meno task; oggi solo fra quelle non finite */
const SENZA_S = a => a.sel == null && a.scelte && a.kk && /, in quale punto\?$/.test(a.txt || '') && !/non c'è una sessione, in quale punto\?$/.test(a.txt);
/* scritta col + di una sessione: tutto il dettato resta li', con le sue parole, senza Claude e senza eccezioni (l’autore, 27 dicembre
   2026: «se premo + in una sezione deve mettere tutto il dettato lì») */
function restaQui(ctx) { const p = ctx && ctx.tipo === 'programma' && puntoDi(ctx.k, ctx.id); return p && lavoro(p) ? { k: ctx.k, id: ctx.id } : null; }
function azQui(R, t) {
  return t.replace(/,\s*(?=(?:con |di )?(?:importanza|priorit[aà])\s+[abc](?![a-zà-ú]))/gi, ' ').split(/\n+|;\s*|,\s+|[.!]\s+(?=[A-ZÀ-Ú])|\s+e poi\s+/).map(x => x.trim().replace(/[.,;]+$/, '').trim()).filter(Boolean).map(x => {
    let rank = 'A', o = oreIn(x); x = x.replace(/[\s,]*(?:con |di )?(?:importanza|priorit[aà])\s+([abc])(?![a-zà-ú])/i, (_, q) => { rank = q.toUpperCase(); return ''; }).trim(); if (!x) return null;
    const l = routineFor(R.k), i = l.findIndex(y => y.id === R.id), dentro = o && o.da >= l[i].da && o.da < fineTappa(l, i), nome = maiu((dentro ? x.replace(o.m, ' ') : x).replace(/\s+/g, ' ').trim() || x).slice(0, 200);
    return { txt: 'Task: ' + nome + ' → ' + nomeP(R.k, R.id), fai: () => { const p = puntoDi(R.k, R.id), id = newId(); if (giaC(nome, R.k, p)) return; if (dentro) PV.orari[id] = o.a > o.da ? { da: o.da, a: o.a } : { da: o.da }; tstore.tasks.push({ id: id, nome: nome, desc: '', rank: rank, cliente: null, giorno: R.k, gws: [p.gws], creata: new Date().toISOString() }); riapriSessione({ giorno: R.k, gws: [p.gws] }); } };
  }).filter(Boolean);
}
/* un'ora che cade fuori da quella sessione resta scritta nel nome */
function oraNome(nome, k, id, da, a) { const l = routineFor(k), i = l.findIndex(x => x.id === id); return i >= 0 && da != null && (da < l[i].da || da >= fineTappa(l, i)) ? nome + (a > da ? ' ' + oreP(da, a) : ' alle ' + oraB(da)) : ''; }
function mettiSubito(a, t) {
  const k = a.kk, l = routineFor(k), q = norma(t), si = a.scelte.map(x => x[1]), dette = []; if (!si.length) return;
  for (const [n, id] of a.scelte) { let i = q.indexOf(norma(n)); if (i < 0) { const p = puntiIn(t, k).find(x => x.id === id); if (p) i = norma(t.slice(0, p.i)).length; } if (i >= 0) dette.push([i, id]); }
  const nome = norma((/^(?:.*?: )(.+?)(?: · importanza [ABC])? → /.exec(a.txt) || [])[1] || ''), gia_ = nome && tstore.tasks.find(x => !x.evento && x.giorno === k && norma(x.nome) === nome && a.scelte.some(y => y[1] === puntoTask(x)));
  if (dette.length) {
    dette.sort((x, y) => x[0] - y[0]); const i = nome ? q.indexOf(nome) : -1; a.sel = (dette.filter(x => i < 0 || x[0] <= i).pop() || dette[0])[1];
  } else if (gia_) a.sel = puntoTask(gia_);      /* quel giorno c'e' gia': non se ne fa un'altra */
  else {
    const d = new Date(), m = d.getHours() * 60 + d.getMinutes(), vere = si.filter(id => { const y = l.find(x => x.id === id); return y && !y.imp; }), v = (vere.length ? vere : si).map(id => { const i = l.findIndex(x => x.id === id); return { id: id, fine: i < 0 ? 0 : fineTappa(l, i), n: i < 0 ? 99 : tstore.tasks.filter(x => !x.evento && x.giorno === k && gwsDi(x.gws).includes(l[i].gws)).length }; }), vive = k === oggiK() ? v.filter(x => x.fine > m) : v;
    a.sel = (vive.length ? vive : v.slice(-1)).reduce((x, y) => (y.n < x.n ? y : x)).id;
  }
  a.txt = a.txt.replace(/, in quale punto\?$/, ', ' + nomeP(k, a.sel));
}
/* Claude a volte chiede invece di fare: quello che ha detto e' una task, con le sue parole, nel giorno detto prima */
/* parla della giornata, non di una cosa da fare: se non si capisce si chiede, non diventa una task */
const DI_ROUT = /(?<![a-zà-ú])(?:routine|session[ei]|g\s*-?\s*work|golden|checklist|punto|giornata|orari[oa]?|cena|pranzo|workout|allenament[oi]|wing\s*chun|come\s+(?:luned|marted|mercoled|gioved|venerd|sabato|domenica)|modific\w*|riprend\w*|(?:dalle|alle)\s+\d)(?![a-zà-ú])/i;
function altraTask(a, t, lista) {
  if (!a.ko || !a.frase || DI_ROUT.test(a.frase)) return a;
  /* scritta in La settimana: se non e' un cambio della checklist e' una task, con le sue parole */
  if (lista && /^Non ho capito/.test(a.txt) && !DOPO_.test(a.frase) && !/\?$/.test(a.frase.trim())) a = Object.assign({}, a, { risposte: ['x'], txt: 'altra' });
  /* le altre domande di Claude restano domande, tranne «e' la stessa?» e «in quale sessione?», che non servono */
  if (!a.risposte || !a.risposte.length || !/^altra$|(?<![a-zà-ú])(?:stess[oaie]|un altr[oa]|oltre|doppi[oae]|in\s+(?:quale|che)\s+(?:sessione|punto))(?![a-zà-ú])/i.test(a.txt) || (!lista && !/\S+\s+\S+/.test(a.frase.trim())) || /\?$|(?<![a-zà-ú])(?:togli|sposta|cancella)/i.test(a.frase)) return a;
  const i = t.toLowerCase().indexOf(a.frase.toLowerCase()), prima = i < 0 ? t : t.slice(0, i + a.frase.length); let k = lista && settAperto || null; for (const x of prima.split(/[\n.;,]|\s+e\s+/)) { const g = giornoIn(x); if (g) k = g.k; } if (k && !canSchedule(k)) k = null;
  const g = giornoIn(a.frase); return azTask(pul(g ? a.frase.replace(g.m, ' ') : a.frase), k, null, null);
}
function applica(v, crea, giro) {
  if (v.par) { const _c = crea; crea = () => { const az = _c(); az.push(...conFrase(azParere(v.par, v.c), v.par)); return az; }; }   /* il parere va insieme al resto: un avviso solo, un Annulla solo */
  if (v.scritto != null) mettiRap(v.c.k, v.c.id, v.era);
  const g = giro || nuovoGiro(v.c, [v.t, v.par].filter(Boolean).join('\n')), qui = foto(); let az; if (v.scritto != null) g.scrittoLi = v.scritto;
  const soloL = !!(v.c && v.c.lista); soloSett = soloL; baseNo = !(v.c && v.c.base);      /* solo dalla pagina dell'editor */ try { doppie = []; try { az = crea(); } finally { soloSett = baseNo = false; }
    /* un «no» non chiaro: prima la lista, e si spunta solo dopo «È giusto» */
    if (az.attesa && giro) az = [Object.assign(ko('Non è chiaro cosa non hai fatto'), { frase: v.t })];
    if (az.attesa) { if (v.scritto != null) { mettiRap(v.c.k, v.c.id, v.scritto); salvaPV(); } Object.assign(g, { attesa: v, rap: { crea: crea, az: az } }); mostraGiro(g); return true; }
    const vive = az.filter(a => !a.muta); if (!giro && vive.length === 1 && vive[0].scelte) vive[0].torna = v.t;      /* da sola: torna la frase com'era */
    if (v.scritto != null) az.push({ muta: true, fai: () => mettiRap(v.c.k, v.c.id, v.scritto) }); for (let i = 0; i < az.length; i++) { const a = az[i] = altraTask(az[i], v.t || '', soloL); if (SENZA_S(a)) mettiSubito(a, v.t || ''); if (pronta(a)) { a.fai(); prCache = {}; g.az.push(a); } } if (az.some(pronta)) salvaTutto(az.some(a => a.wk && pronta(a))); }
  catch (e) { console.error(e); rimetti(qui); if (!giro) ritorna(v, 'Qualcosa non ha funzionato: non ho cambiato niente. Il testo è qui.', true); return false; }
  g.doppie = (g.doppie || []).concat(doppie); g.dubbi.push(...az.filter(a => !pronta(a))); g.rap = !giro && az.rap ? { crea: crea, az: az } : null; if (az.dopo) az.dopo(); if (!giro) mostraGiro(g); return true;
}
/* le cose da chiarire che hanno aspettato mentre scrivevi: tornano da sole appena il campo e' vuoto. Quello che era gia' fatto non c'entra
   piu', se no «Annulla tutto» toglierebbe anche quello che hai fatto dopo */
function riportaFrasi() {
  if (!cm.sospesi.length || cm.va || cm.coda.length || cmQ.q.value.trim() || occupato() || document.querySelector('dialog[open]')) return;
  const g = cm.sospesi.shift(), n = g.attesa ? g : Object.assign(nuovoGiro(g.c, g.t), { dubbi: g.dubbi }); if (cm.detto === 'vedi') dire(''); apriGiro(n);
}
function mostraGiro(g) {
  if (g.attesa) { if (!cmQ.q.value.trim() && !document.querySelector('dialog[open]')) return apriGiro(g); cm.sospesi.push(g); return dire('Resoconto da confermare', { tipo: 'vedi', nome: 'Vedi', fa: () => { cm.sospesi = cm.sospesi.filter(x => x !== g); dire(''); apriGiro(g); } }); }
  const r = differenze(g), n = r.filter(x => x.tipo !== 'rap').length; if (g.scrittoLi != null && !n) return; if (!r.length && !g.dubbi.length) return avvisa(g.doppie && g.doppie.length ? g.doppie.join(' · ') : 'Era già così');
  if (!g.dubbi.length && (n <= 3 || g.c.lista || (r.length <= 12 && r.every(x => x.tipo === 'task' && x.segno === '+')) || (g.az.length && g.az.every(a => a.inc)) || (g.c.rev && r.every(x => x.tipo === 'parere')) || (g.rap && contoRap(g.rap.az).preso))) return avvisoGiro(g, r);
  /* se intanto stai scrivendo o hai una finestra aperta, aspetta te */
  if (cmQ.q.value.trim() || document.querySelector('dialog[open]')) { if (g.dubbi.length) cm.sospesi.push(g); return dire(contaCose(r.length, g), { tipo: 'vedi', nome: 'Vedi', fa: () => { cm.sospesi = cm.sospesi.filter(x => x !== g); dire(''); apriGiro(g); } }); }
  apriGiro(g);
}
const contaCose = (n, g) => (n === 1 ? '1 cambio' : n + ' cambi') + (g.dubbi.length ? ', ' + (g.dubbi.length === 1 ? '1 cosa da chiarire' : g.dubbi.length + ' cose da chiarire') : '');
function avvisoGiro(g, r) {
  mostraUndo([riassunto(g, r)].concat(g.doppie || []).join(' · '), () => annullaGiro(g)); const u = $('undo'), t = u.querySelector('.undot'); u.querySelector('.undob').textContent = 'Annulla'; t.classList.add('tocca'); t.onclick = () => { nascondiUndo(); apriGiro(g); };
  clearTimeout(undoTimer); undoTimer = setTimeout(nascondiUndo, 10000); accendi(r);
}
{ const _mu = mostraUndo; mostraUndo = (t, f) => { _mu(t, f); const x = $('undo').querySelector('.undot'); x.onclick = null; x.classList.remove('tocca'); }; }
function annullaGiro(g) { rimetti(g.f); if (g.scrittoLi != null) { mettiRap(g.c.k, g.c.id, g.scrittoLi); salvaPV(); return tutto(); } if (!cmQ.q.value.trim()) ritorna(g, 'Annullato. Il testo è qui.'); }
/* le righe cambiate si illuminano nella giornata aperta */
function accendi(r) {
  let primo = null; for (const x of r) for (const k of [x.k].concat(x.giorni || [])) {
    const l = document.querySelector('#list li[data-tappa="' + x.p + '"]'), n = x.tipo === 'base' ? l && l.querySelector('.pr') : x.k == null ? document.querySelector('#drawer .trow[data-task="' + x.id + '"]') : k === viewKey && l ? [...l.querySelectorAll('[data-cosa]')].find(y => y.dataset.cosa === (x.tipo === 'riga' || x.riga ? x.riga || x.nome : x.id)) || l.querySelector('.pr') : null;
    if (n) { n.classList.add('nuova-luce'); primo = primo || n; setTimeout(() => n.classList.remove('nuova-luce'), 2600); }
  }
  if (primo && primo.closest('#list') && !stb) { const b = primo.getBoundingClientRect(); if (b.top < 60 || b.bottom > innerHeight - 150) primo.scrollIntoView({ block: 'center', behavior: 'smooth' }); }
}

/* ---- cosa e' cambiato: si confronta com'era con com'e'. Cosi' il riepilogo dice quello che l'app ha fatto davvero,
   e ogni riga si toglie da sola ---- */
const uguali = (a, b) => JSON.stringify(a == null ? null : a) === JSON.stringify(b == null ? null : b), chiaviDi = (...o) => [...new Set(o.flatMap(x => Object.keys(x || {})))], copiaDi = x => (x === undefined ? undefined : JSON.parse(JSON.stringify(x)));
function conStato(v, fn) {
  const o = [tstore, checks, PV, archivio, mancate]; tstore = v.t; checks = v.c; PV = v.p; archivio = v.a; mancate = v.m; prCache = {}; settimanaCambiata();
  try { return fn(); } finally { [tstore, checks, PV, archivio, mancate] = o; prCache = {}; settimanaCambiata(); }
}
const luogo = (k, id) => (k ? (id ? nomeP(k, id) + (k === oggiK() ? '' : ', ' + (k === kPiu(oggiK(), 1) ? 'domani' : corto(k))) : quandoP(k)) : 'pool');
const puntoTask = x => { const t = x.giorno && routineFor(x.giorno).find(y => gwsDi(x.gws).includes(y.gws)); return t ? t.id : null; };
const mettiO = (o, k, v) => { if (v === undefined) delete o[k]; else o[k] = copiaDi(v); };
function differenze(g) {
  const v = JSON.parse(g.f), out = []; v.p = normaPV(v.p); const di = o => { out.push(o); return o; }, aMano = chi => mano.has(chi) && mano.get(chi).n > (v.n || 0);   /* scritto a mano dopo: non e' di questo giro */
  const T0 = new Map(v.t.tasks.filter(x => !x.evento).map(x => [x.id, x])), T1 = new Map(tstore.tasks.filter(x => !x.evento).map(x => [x.id, x])), viste = new Set(), cl0 = JSON.parse(g.cl);
  const ver = chiaviDi(v.p.giovedi, PV.giovedi).filter(k => !!v.p.giovedi[k] !== !!PV.giovedi[k]), viaCl = cl0.filter(c => !CLIENTI.some(x => x.id === c.id));
  const era = conStato(v, () => new Map([...T0.values()].map(x => [x.id, { luogo: x.giorno ? luogo(x.giorno, puntoTask(x)) : 'pool', p: puntoTask(x) }])));
  const spunteDi = x => (x.giorno ? gwsDi(x.gws).map(q => chiaveTask(x, q)).filter(q => (v.c[x.giorno] || {})[q]) : []);
  const torna = x => { const y = findTask(x.id); if (y) { togliSpunte(y); tstore.tasks = tstore.tasks.map(z => (z.id === x.id ? copiaDi(x) : z)); } else tstore.tasks.push(copiaDi(x)); mettiO(PV.orari, x.id, v.p.orari[x.id]); mettiO(PV.ordine, x.id, v.p.ordine[x.id]); for (const q of spunteDi(x)) setCheck(x.giorno, q, true); const pt = x.giorno && era.get(x.id).p, z = pt && (PV.tolte[x.giorno] || {})[pt], n0 = pt ? ((v.p.tolte[x.giorno] || {})[pt] || []).length : 0;
    if (z && z.length > n0 && z.lastIndexOf(x.nome) >= n0) { z.splice(z.lastIndexOf(x.nome), 1); if (!z.length) delete PV.tolte[x.giorno][pt]; if (!Object.keys(PV.tolte[x.giorno]).length) delete PV.tolte[x.giorno]; } };
  /* le cose da fare di un cliente nate insieme alla loro task sono una riga sola, quella della task */
  const nuoveCose = new Map(), pulPiano = id => { const l = PV.piani[id], u = l && l[l.length - 1]; if (u && l.length > (v.p.piani[id] || []).length && !u.ob && !u.cose.length && !u.vis && !u.visT && !u.prob) { l.pop(); if (!v.p.piani[id]) delete PV.piani[id]; } };
  for (const id in PV.piani) for (const p of PV.piani[id]) for (const y of p.cose) if (y.task && T1.has(y.task) && !T0.has(y.task) && !(v.p.piani[id] || []).some(q => q.cose.some(z => z.id === y.id))) nuoveCose.set(y.task, () => { for (const q of PV.piani[id] || []) q.cose = q.cose.filter(z => z.id !== y.id); pulPiano(id); });
  /* task */
  for (const x of T1.values()) {
    const y = T0.get(x.id), o = PV.orari[x.id], base = { tipo: 'task', id: x.id, k: x.giorno || null, p: puntoTask(x), nome: x.nome, rank: x.rank, ora: x.giorno && o ? oraT(o) : '', cli: clienteCorto(x.cliente), on: fattaMenu(x) || (!!x.giorno && gwsDi(x.gws).some(q => dayChecks(x.giorno)[chiaveTask(x, q)])) }, pg = nuoveCose.get(x.id);
    if (!y) { viste.add(x.id); di(Object.assign(base, { segno: '+', nota: pg ? 'programma' : '', via: () => { if (pg) pg(); const z = findTask(x.id); if (!z) return; togliSpunte(z); tstore.tasks = tstore.tasks.filter(q => q !== z); delete PV.orari[x.id]; delete PV.ordine[x.id]; } })); continue; }
    const mossa = (x.giorno || '') !== (y.giorno || '') || (!uguali(gwsDi(x.gws), gwsDi(y.gws)) && !ver.includes(x.giorno)), cl = (x.cliente || '') !== (y.cliente || '') && !viaCl.some(c => c.id === y.cliente);
    const c = [x.nome !== y.nome && 'era «' + y.nome + '»', x.rank !== y.rank && 'era ' + y.rank, cl && (y.cliente ? 'era di ' + (cl0.find(q => q.id === y.cliente) || { nome: '' }).nome : ''), (x.desc || '') !== (y.desc || '') && 'descrizione cambiata', mossa && (y.giorno ? 'era in ' + era.get(y.id).luogo : 'dalla pool'), !uguali(o, v.p.orari[x.id]) && v.p.orari[x.id] && !mossa && 'era alle ' + oraT(v.p.orari[x.id]), !x.giorno && !y.giorno && !!x.fatta !== !!y.fatta && (x.fatta ? 'fatta' : 'da rifare')].filter(q => typeof q === 'string');
    if (!c.length && uguali(o, v.p.orari[x.id]) && !cl) continue; viste.add(x.id); di(Object.assign(base, { segno: '~', mossa: mossa, meno: mossa && x.giorno === y.giorno && gwsDi(x.gws).every(q => gwsDi(y.gws).includes(q)), nota: c.filter(Boolean).join(' · '), via: () => torna(y) }));
  }
  for (const y of T0.values()) if (!T1.has(y.id)) {
    viste.add(y.id); const fatta = Object.keys(archivio).find(k => archivio[k].some(q => q.nome === y.nome) && !(v.a[k] || []).some(q => q.nome === y.nome));
    di({ tipo: 'task', segno: fatta ? 'ok' : '-', resta: !!v.p.serie[y.id] && [...T1.values()].some(q => v.p.serie[q.id] === v.p.serie[y.id]), id: y.id, k: fatta || y.giorno || null, p: fatta ? null : era.get(y.id).p, nome: y.nome, rank: y.rank, via: () => { if (fatta) { mettiO(archivio, fatta, v.a[fatta]); mettiO(mancate, fatta, v.m[fatta]); } torna(y); } });
  }
  /* i punti della giornata, con la versione di adesso: un cambio di versione e' una riga sola */
  for (const k of ver) { const si = !!PV.giovedi[k]; di({ tipo: 'ver', segno: '~', k: k, nome: si ? PV.ver[wdDi(k)].nome : 'Senza ' + PV.ver[wdDi(k)].nome, via: () => { giovediWC(k, !si); mettiO(PV.giovedi, k, v.p.giovedi[k]); for (const y of T0.values()) { const z = findTask(y.id); if (z && y.giorno === k && z.giorno === k) z.gws = copiaDi(y.gws); } } }); }
  const gg = chiaviDi(v.p.date, PV.date).filter(k => !uguali(v.p.date[k], PV.date[k])), leggi = k => routineFor(k).map((t, i, l) => ({ id: t.id, nome: nomeTappa(t), ora: orario(l, i), o: [t.da, t.a == null ? null : t.a, !!t.linea], righe: righeP(k, t.id), nota: t.nota || '' })), g0 = v.p.giovedi;
  v.p.giovedi = copiaDi(PV.giovedi); const P0 = conStato(v, () => new Map(gg.map(k => [k, leggi(k)]))); v.p.giovedi = g0;
  const pulisci = k => { const d = PV.date[k]; if (!d) return; for (const i of Object.keys(d.cam || {})) if (!Object.keys(d.cam[i]).length) delete d.cam[i]; for (const n of ['cam', 'via', 'agg']) if (d[n] && !Object.keys(d[n]).length && !(v.p.date[k] || {})[n]) delete d[n]; if (!Object.keys(d).length && !v.p.date[k]) delete PV.date[k]; };
  /* la Routine fissa: lo stesso cambio su piu' giorni e' una riga sola */
  const basi = () => new Map(settimana().sess.map(x => ['b' + x.id, x]).concat(PV.gioWC.map(x => ['v' + x.id, x]))), B0 = new Map(JSON.parse(conStato(v, () => JSON.stringify([...basi()])))), B1 = basi(), perB = new Map(), dBase = new Set(), oraX = x => (x.linea ? oraB(x.da) : oraB(x.da) + '–' + oraB(x.a)), GB = ['dom', 'lun', 'mar', 'mer', 'gio', 'ven', 'sab'];
  for (const q of new Set([...B0.keys(), ...B1.keys()])) {
    const a = B0.get(q), b = B1.get(q); if (uguali(a, b)) continue; const x = b || a, id = idS(x), segno = !a ? '+' : !b ? '-' : '~', r0 = a && b ? righeB(a) : [], r1 = a && b ? righeB(b) : [];
    const nota = [a && b && a.t !== b.t && 'era «' + a.t + '»', r1.filter(r => !r0.includes(r)).map(r => '+ ' + r).join(', '), r0.filter(r => !r1.includes(r)).map(r => '– ' + r).join(', ')].filter(Boolean).join(' · '), ora = segno === '-' ? '' : oraX(b), prima = segno === '-' ? oraX(a) : a && oraX(a) !== ora ? oraX(a) : '', ch = [id, segno, x.t, segno === '~' && !prima ? '' : ora, prima, nota].join('|');
    if (segno === '~' && !nota && !prima && ['cat', 'pasto', 'linea', 'da', 'a', 'day'].every(n => (a[n] || '') === (b[n] || ''))) continue;
    if (!perB.has(ch)) perB.set(ch, { id: id, segno: segno, x: x, nota: nota, ora: ora, prima: prima, l: [] }); perB.get(ch).l.push([q, a, x.day]); dBase.add(id);
  }
  for (const y of perB.values()) {
    const gn = [...new Set(y.l.map(q => q[2]))].sort((a, b) => (a + 6) % 7 - (b + 6) % 7), dove = gn.length === 7 ? 'tutti i giorni' : gn.length === 1 ? 'ogni ' + GG[gn[0]].replace('[iì]', 'ì') : gn.map(q => GB[q]).join(', ');
    di({ tipo: 'base', segno: y.segno, g: 'Routine fissa', p: y.id, nome: y.x.t, prima: y.prima, ora: y.ora, dove: dove, nota: [y.nota, dove].filter(Boolean).join(' · '), via: () => {
      const w = settimanaDaScrivere(); for (const [q, a] of y.l) { const l = q[0] === 'b' ? w.sess : PV.gioWC, i = l.findIndex(z => z.id === q.slice(1)); if (!a) { if (i >= 0) l.splice(i, 1); } else if (i >= 0) l[i] = copiaDi(a); else { const o = [...B0.keys()].filter(z => z[0] === q[0]), n = o.slice(0, o.indexOf(q)).filter(z => l.some(e => e.id === z.slice(1))).length; l.splice(n, 0, copiaDi(a)); } }
      if (!w.sess.concat(PV.gioWC).some(z => idS(z) === y.id)) mettiO(PV.dal, y.id, v.p.dal[y.id]);
      for (const k in v.p.date) for (const n of ['cam', 'agg']) { const z = v.p.date[k][n], e = n === 'cam' ? z && z[y.id] : (z || []).find(q => q.id === y.id); if (!e) continue; const d = diData(k); if (n === 'cam') (d.cam = d.cam || {})[y.id] = copiaDi(e); else if (!(d.agg || []).some(q => q.id === y.id)) (d.agg = d.agg || []).push(copiaDi(e)); }
      settimanaCambiata(); prCache = {}; if (y.segno === '-') for (const t of T0.values()) { const z = findTask(t.id); if (z && !z.giorno && t.giorno && era.get(t.id).p === y.id) torna(t); }
    } });
  }
  for (const k of gg) {
    const a = P0.get(k), b = leggi(k), d0 = v.p.date[k] || {}, rimettiP = (id, campi) => { const d = diData(k), x0 = (d0.agg || []).find(x => x.id === id), x1 = (d.agg || []).find(x => x.id === id); if (x0 && !x1) (d.agg = d.agg || []).push(copiaDi(x0)); else if (x1) for (const n of campi) mettiO(x1, n, x0 && x0[n]); else { d.cam = d.cam || {}; const c = d.cam[id] = d.cam[id] || {}; for (const n of campi) mettiO(c, n, ((d0.cam || {})[id] || {})[n]); } };
    for (const x of a) if (!dBase.has(x.id) && !b.some(y => y.id === x.id)) di({ tipo: 'punto', segno: '-', k: k, p: x.id, nome: x.nome, prima: x.ora, da: x.o[0], via: () => { const d = diData(k); if ((d0.agg || []).some(y => y.id === x.id)) rimettiP(x.id, []); else d.via = (d.via || []).filter(y => y !== x.id); prCache = {}; for (const y of T0.values()) { const z = findTask(y.id); if (z && !z.giorno && y.giorno === k && era.get(y.id).p === x.id) torna(y); } pulisci(k); } });
    for (const y of b) {
      if (dBase.has(y.id)) continue; const x = a.find(q => q.id === y.id); if (!x) { di({ tipo: 'punto', segno: '+', k: k, p: y.id, nome: y.nome, ora: y.ora, via: () => { const d = diData(k); d.agg = (d.agg || []).filter(q => q.id !== y.id); pulisci(k); } }); continue; }
      if (x.nome !== y.nome || !uguali(x.o, y.o)) di({ tipo: 'punto', segno: '~', k: k, p: y.id, nome: y.nome, nota: x.nome !== y.nome ? 'era «' + x.nome + '»' : '', prima: uguali(x.o, y.o) ? '' : x.ora, ora: y.ora, via: () => { rimettiP(y.id, ['t', 'da', 'a', 'linea']); pulisci(k); } });
      const via = x.righe.filter(r => !y.righe.includes(r)), nu = y.righe.filter(r => !x.righe.includes(r)), sc = via.length === nu.length, scrivi = fn => { cambiaUno(k, y.id, { nota: fn(righeP(k, y.id)).join('\n') }); prCache = {}; if (uguali(righeP(k, y.id), x.righe)) rimettiP(y.id, ['nota']); pulisci(k); };
      nu.forEach((r, i) => di({ tipo: 'riga', segno: sc ? '~' : '+', k: k, p: y.id, nome: r, nota: sc ? 'era «' + via[i] + '»' : '', via: () => scrivi(l => (sc ? l.map(q => (q === r ? via[i] : q)) : l.filter(q => q !== r))) }));
      if (!sc) for (const r of via) di({ tipo: 'riga', segno: '-', k: k, p: y.id, nome: r, via: () => scrivi(l => { const q = l.slice(); q.splice(Math.min(x.righe.indexOf(r), q.length), 0, r); return q; }) });
    }
  }
  /* appuntamenti */
  const E0 = new Map(v.p.eventi.map(e => [e.id, e])), E1 = new Map(PV.eventi.map(e => [e.id, e])), oe = e => oraT({ da: minV(e.start.slice(11)), a: minV(e.end.slice(11)) }), pe = (k, id) => { const i = childrenOf(k).findIndex(l => l.some(e => e.evId === id)); return i < 0 ? null : routineFor(k)[i].id; };
  const evento = (e, fn) => () => { fn(); caricaEventi(); };
  for (const e of E1.values()) {
    const x = E0.get(e.id); if (x && uguali(x, e)) continue;
    if (!x) di({ tipo: 'ev', segno: '+', id: e.id, k: e.k, p: pe(e.k, e.id), nome: e.title, ora: oe(e), via: evento(e, () => { PV.eventi = PV.eventi.filter(q => q.id !== e.id); }) });
    else di({ tipo: 'ev', segno: '~', id: e.id, k: e.k, p: pe(e.k, e.id), nome: e.title, prima: oe(x) === oe(e) ? '' : oe(x), ora: oe(e), nota: [x.title !== e.title && 'era «' + x.title + '»', x.k !== e.k && 'era ' + lungo(x.k)].filter(Boolean).join(' · '), via: evento(e, () => { PV.eventi = PV.eventi.map(q => (q.id === e.id ? copiaDi(x) : q)); }) });
  }
  for (const e of E0.values()) if (!E1.has(e.id)) di({ tipo: 'ev', segno: '-', id: e.id, k: e.k, p: null, nome: e.title, prima: oe(e), via: evento(e, () => { PV.eventi.push(copiaDi(e)); }) });
  /* spunte, resoconti, esiti */
  for (const k of chiaviDi(v.c, checks)) for (const q of chiaviDi(v.c[k], checks[k])) {
    const on = !!(checks[k] || {})[q]; if (!!(v.c[k] || {})[q] === on || viste.has(q.split('@')[0])) continue; const l = routineFor(k), ch = childrenOf(k); let p = null, nome = '', riga = '', id = '', suo = false;
    const t = l.find(x => x.id === q); if (t) { p = t.id; nome = nomeTappa(t); suo = true; } else l.forEach((x, i) => { const r = righeN(x).find(y => chiaveNota(x.id, y) === q), e = ch[i].find(y => y.id === q); if (r) { p = x.id; nome = riga = r; } else if (e && e.task) { p = x.id; nome = e.task.nome; id = e.task.id; } });
    if (nome) di({ tipo: 'spunta', segno: on ? 'ok' : 'no', suo: suo, k: k, p: p, id: id, riga: riga, nome: nome, via: () => (suo ? setCheck(k, q, !on) : riconta(k, (c, x) => x.id === p, () => setCheck(k, q, !on))) });
  }
  for (const k of chiaviDi(v.p.rapporti, PV.rapporti)) for (const p of chiaviDi(v.p.rapporti[k], PV.rapporti[k])) if (!uguali((v.p.rapporti[k] || {})[p], (PV.rapporti[k] || {})[p]))
    di({ tipo: 'rap', segno: '+', k: k, p: p, nome: 'Resoconto', nota: (PV.rapporti[k] || {})[p] || '', via: () => { mettiO(PV.rapporti[k] = PV.rapporti[k] || {}, p, (v.p.rapporti[k] || {})[p]); if (!v.p.rapporti[k] && !Object.keys(PV.rapporti[k]).length) delete PV.rapporti[k]; } });
  for (const ev of chiaviDi(v.p.evst, PV.evst, v.p.esiti, PV.esiti)) {
    if (uguali(v.p.evst[ev], PV.evst[ev]) && uguali(v.p.esiti[ev], PV.esiti[ev])) continue; const s = PV.evst[ev]; let k = null, e = null; for (let n = 1; n > -16 && !e; n--) { k = kPiu(oggiK(), n); e = childrenOf(k).flat().find(y => y.evId === ev); } if (!e) continue;
    di({ tipo: 'esito', segno: s && s.s === 'no' ? 'no' : 'ok', id: ev, k: k, p: pe(k, ev), nome: e.title, ora: !s ? '' : s.s === 'no' ? 'saltato' : 'fatto · ' + durataP(s.min), nota: PV.esiti[ev] || '', via: () => ricontaEv(k, ev, () => { mettiO(PV.evst, ev, v.p.evst[ev]); mettiO(PV.esiti, ev, v.p.esiti[ev]); }) });
  }
  for (const k of chiaviDi(v.p.med, PV.med)) for (const i of [0, 1]) { const a = ((v.p.med || {})[k] || {})[i], b = ((PV.med || {})[k] || {})[i]; if (a !== b) { const t = routineFor(k).find(q => q.slot != null && (q.slot ? 1 : 0) === i); di({ tipo: 'med', segno: '~', k: k, p: t ? t.id : null, nome: b ? (MED[i].some(y => y[1].includes(b)) ? 'MED: ' : 'Workout: ') + b : 'Torna il workout', nota: a ? 'era ' + a : '', via: () => mettiMed(k, i, a || '') }); } }
  /* Red Lines, impostazioni, integratori */
  const R0 = Array.isArray(v.p.rosse) ? v.p.rosse : ROSSE, R1 = rosse(), rV = R0.filter(r => !R1.includes(r)), rN = R1.filter(r => !R0.includes(r)), rS = rV.length === rN.length, scriviR = l => { scriviRosse(l); if (uguali(l, R0)) mettiO(PV, 'rosse', v.p.rosse); paintRosse(true); };
  rN.forEach((r, i) => di({ tipo: 'rossa', segno: rS ? '~' : '+', g: 'Red Lines', nome: r, nota: rS ? 'era «' + rV[i] + '»' : '', via: () => scriviR(rS ? rosse().map(q => (q === r ? rV[i] : q)) : rosse().filter(q => q !== r)) }));
  if (!rS) for (const r of rV) di({ tipo: 'rossa', segno: '-', g: 'Red Lines', nome: r, via: () => { const l = rosse().slice(); l.splice(Math.min(R0.indexOf(r), l.length), 0, r); scriviR(l); } });
  if (v.h && (v.h === 'light') !== chiaroOra()) di({ tipo: 'imp', segno: '~', g: 'Impostazioni', nome: 'Tema ' + (chiaroOra() ? 'chiaro' : 'scuro'), via: () => FAI.tema(v.h === 'light') });
  if ((v.p.mod.tinta || '') !== (PV.mod.tinta || '')) { const x = PV.mod.tinta || ORO; di({ tipo: 'imp', segno: '~', g: 'Impostazioni', nome: 'Colore: ' + (TINTE.find(q => q[1] === x) || ['nuovo'])[0].toLowerCase(), via: () => { mettiO(PV.mod, 'tinta', v.p.mod.tinta); paintMod(); } }); }
  for (const n of SCHEDE_D) { const a = ((v.t.schede || {})[n] || {}).es || [], b = ((tstore.schede || {})[n] || {}).es || [], rimS = () => { mettiO(tstore.schede, n, (v.t.schede || {})[n]); }; if (uguali(a, b)) continue;
    const l = b.filter(r => !a.some(q => uguali(q, r))).map(r => r[0] + (r[1] ? ' · ' + r[1] : '')), z = a.filter(r => !b.some(q => q[0] === r[0])).map(r => r[0]); di({ tipo: 'scheda', segno: l.length ? '~' : '-', g: 'Dieta', nome: nomeSch(n) + ': ' + (l.length ? l : z).join(', '), via: rimS }); }
  /* i pareri */
  for (const n of ['pareri', 'pareriS']) for (const k of chiaviDi(v.p[n], PV[n])) if (v.p[n][k] !== PV[n][k] && !aMano(n + k)) di(Object.assign({ tipo: 'parere', segno: '+', nome: 'Il mio parere', nota: PV[n][k] || '', detto: nomePar(n, k), via: () => mettiO(PV[n], k, v.p[n][k]) }, n === 'pareri' ? { k: k, p: null } : { g: 'Settimana ' + tratto(k, kPiu(k, 6)) }));
  /* storie, clienti, dieta, workout */
  for (const a of v.p.storie) { const i = PV.storie.findIndex(x => x.id === a.id), b = PV.storie[i]; if (!b) di({ tipo: 'storia', segno: '-', g: 'Storie', id: a.id, nome: a.titolo || 'Senza titolo', via: () => { PV.storie.splice(Math.min(v.p.storie.indexOf(a), PV.storie.length), 0, copiaDi(a)); } });
    else if (a.titolo !== b.titolo || a.testo !== b.testo) di({ tipo: 'storia', segno: '~', g: 'Storie', id: a.id, nome: b.titolo || 'Senza titolo', nota: a.titolo !== b.titolo ? 'era «' + (a.titolo || 'Senza titolo') + '»' : 'testo aggiunto', via: () => { PV.storie[PV.storie.findIndex(x => x.id === a.id)] = copiaDi(a); } }); }
  for (const s of PV.storie) if (!v.p.storie.some(x => x.id === s.id)) di({ tipo: 'storia', segno: '+', g: 'Storie', id: s.id, nome: s.titolo, via: () => { PV.storie = PV.storie.filter(x => x.id !== s.id); } });
  const clienti = () => { tstore.clienti = CLIENTI.map(y => Object.assign({}, y)); if (uguali(tstore.clienti, cl0)) mettiO(tstore, 'clienti', v.t.clienti); };
  for (const c of CLIENTI) if (!cl0.some(x => x.id === c.id)) di({ tipo: 'cl', segno: '+', g: 'Clienti', id: c.id, nome: c.nome, via: () => { togliCliente(c.id); clienti(); } });
  for (const c of CLIENTI) { const a = cl0.find(x => x.id === c.id); if (!a) continue; const dov = p => (p.spenti[c.id] ? 'non gestito da me' : (p.fermi || {})[c.id] ? 'in stand-by' : 'attivo'), no = dov(v.p), ora = dov(PV); if (a.nome === c.nome && no === ora) continue; di({ tipo: 'cl', segno: '~', g: 'Clienti', id: c.id, nome: c.nome, nota: [a.nome !== c.nome && 'era «' + a.nome + '»', no !== ora && ora].filter(Boolean).join(' · '), via: () => { const x = CLIENTI.find(y => y.id === c.id); if (x) x.nome = a.nome; mettiO(PV.spenti, c.id, v.p.spenti[c.id]); mettiO(PV.fermi, c.id, (v.p.fermi || {})[c.id]); clienti(); } }); }
  for (const c of viaCl) di({ tipo: 'cl', segno: '-', g: 'Clienti', id: c.id, nome: c.nome, via: () => { CLIENTI.splice(cl0.findIndex(x => x.id === c.id), 0, copiaDi(c)); for (const y of v.t.tasks) if (y.cliente === c.id) { const z = findTask(y.id); if (z) z.cliente = c.id; else if (y.evento) tstore.tasks.push(copiaDi(y)); } clienti(); } });
  for (const id of chiaviDi(v.p.piani, PV.piani)) { const a = (v.p.piani[id] || []).slice(-1)[0], l = PV.piani[id] || [], b = l[l.length - 1], n = l.length > (v.p.piani[id] || []).length, x = n ? { ob: '', cose: [] } : a, nome = 'Cliente: ' + (CLIENTI.find(c => c.id === id) || { nome: '' }).nome; if (!b) continue;
    const pul_ = () => pulPiano(id), ora = () => PV.piani[id][PV.piani[id].length - 1];
    if ((x.ob || '') !== (b.ob || '')) di({ tipo: 'piano', segno: '~', g: nome, nome: 'Obiettivo: ' + b.ob, nota: x.ob ? 'era «' + x.ob + '»' : '', via: () => { ora().ob = x.ob || ''; pul_(); } });
    if (!!x.prob !== !!b.prob || (b.prob && (x.probT || '') !== (b.probT || '') && !aMano('probT' + id))) di({ tipo: 'piano', segno: '~', g: nome, nome: 'Problema' + (b.prob ? (b.probT ? ': ' + b.probT : '') : ' risolto'), via: () => { const o = ora(); mettiO(o, 'prob', x.prob); mettiO(o, 'probT', x.probT); mettiO(o, 'probK', x.probK); mettiO(o, 'probQ', x.probQ); pul_(); } });
    { const dt = (x.visT || '') !== (b.visT || '') && !aMano('visT' + id); if (!!x.vis !== !!b.vis || dt) di({ tipo: 'piano', segno: '~', g: nome, nome: dt && b.visT ? 'Visibilità: ' + b.visT : 'Check visibilità: ' + (b.vis ? 'fatto' : 'da fare'), via: () => { const o = ora(); mettiO(o, 'vis', x.vis); if (dt) { mettiO(o, 'visT', x.visT); mettiO(o, 'visQ', x.visQ); } pul_(); } }); }
    for (const y of x.cose) if (!b.cose.some(q => q.id === y.id)) di({ tipo: 'piano', segno: '-', g: nome, nome: y.t, via: () => { const o = ora(); o.cose.splice(Math.min(x.cose.indexOf(y), o.cose.length), 0, copiaDi(y)); } });
    for (const y of b.cose) if (!x.cose.some(q => q.id === y.id) && !nuoveCose.has(y.task)) di({ tipo: 'piano', segno: '+', g: nome, nome: y.t, via: () => { const o = ora(); o.cose = o.cose.filter(q => q.id !== y.id); pul_(); } }); }
  const testi = n => [...new Set(g.az.filter(a => a[n]).map(a => a.txt))];
  if (!uguali(v.t.dieta, tstore.dieta) || !uguali(v.p.dietaG, PV.dietaG)) di({ tipo: 'dieta', segno: '~', g: 'Dieta', nome: testi('dieta').map(x => maiu(x.replace(/^Dieta,?\s*/i, ''))).join('\n') || 'Dieta', via: () => { mettiO(tstore, 'dieta', v.t.dieta); mettiO(PV, 'dietaG', v.p.dietaG); } });
  if (!uguali(v.t.wk, tstore.wk) && testi('wk').length) di({ tipo: 'wk', segno: '~', g: 'Workout', nome: testi('wk').map(x => maiu(x.replace(/^Workout:?\s*/i, ''))).join('\n'), wk: true, via: () => { tstore.wk = copiaDi(v.t.wk); } });
  /* lo stesso cambio su piu' giorni e' una riga sola */
  const fuse = []; for (const x of out) {
    const y = ['punto', 'riga'].includes(x.tipo) && !(g.vicini && x.k <= g.vicini) && fuse.find(q => !(g.vicini && q.k <= g.vicini) && q.tipo === x.tipo && q.k !== x.k && ['segno', 'nome', 'prima', 'ora', 'nota'].every(n => (q[n] || '') === (x[n] || '')) && nomeP0(q) === nomeP0(x));
    if (!y) { fuse.push(x); continue; } const a = y.via, b = x.via; y.via = () => { a(); b(); }; (y.giorni = y.giorni || []).push(x.k); y.giorni.sort(); if (x.k < y.k) { y.giorni.push(y.k); y.giorni = y.giorni.filter(q => q !== x.k).sort(); y.k = x.k; y.p = x.p; }
  }
  return fuse;
}
const nomeP0 = r => (r.tipo === 'punto' ? '' : r.k && r.p ? nomeP(r.k, r.p) : '');
/* «fino a domenica 3», «e altri 3 giovedì» */
function altriGiorni(r) {
  const l = [r.k].concat(r.giorni), u = l[l.length - 1], tutti = l.every((k, i) => !i || giorniTra(l[i - 1], k) === 1), sett = l.every(k => wdDi(k) === wdDi(l[0]));
  return tutti ? 'fino a ' + lungo(u) : sett ? 'per ' + l.length + ' ' + piuGiorni(r.k) : 'in ' + l.length + ' giorni';
}
/* in una riga: cosa e' cambiato */
function riassunto(g, r) {
  if (g.rap && g.rap.az.rap) { const y = contoRap(g.rap.az), a = y.tot - y.fatte; return nomeP(g.rap.az.rap.k, g.rap.az.rap.id) + ': ' + (y.tot ? y.fatte + (y.fatte === 1 ? ' fatta' : ' fatte') + (a ? ', ' + a + (a === 1 ? ' aperta' : ' aperte') : '') : 'resoconto salvato'); }
  const v = r.filter(x => x.tipo !== 'rap' && !x.suo), x = v[0] || r[0], ne = r.filter(y => y.tipo === 'task'); if (ne.length === r.length && r.length > 1 && ne.every(y => y.segno === '+' && y.k === x.k && y.p === x.p)) return r.length + ' task ' + (x.k ? 'in ' + luogo(x.k, x.p) : 'nella pool');
  { const i = g.az.filter(a => a.inc); if (i.length && i.length === g.az.length) { const z = r.filter(y => y.tipo === 'punto' && y.segno === '-').map(y => y.nome); return i.map(a => a.txt).join(' · ') + (z.length ? '. Tolti quel giorno: ' + (z.length > 3 ? z.slice(0, 2).join(', ') + ' e altri ' + (z.length - 2) : z.join(', ')) : ''); } }
  /* task in posti diversi: dove e' finita ognuna */
  if (r.length > 1 && ne.length === r.length && ne.every(y => y.segno === '+')) { const m = new Map(); for (const y of ne) { const l = y.k ? luogo(y.k, y.p) : 'pool'; m.set(l, (m.get(l) || []).concat(y.nome)); } return ne.length + ' task aggiunte. ' + [...m].slice(0, 4).map(([l, n]) => maiu(l) + ': ' + (ne.length > 4 ? n.length : n.join(', '))).join('. ') + (m.size > 4 ? '…' : ''); }
  if (v.length > 1) return v.length + ' cambi'; const q = x.k && x.k !== oggiK() ? ', ' + quandoP(x.k) : '';
  switch (x.tipo) {
    case 'task': return x.segno === '+' ? (x.k ? 'Aggiunta a ' + luogo(x.k, x.p) : 'Aggiunta alla pool') : x.segno === '-' ? (x.resta ? 'Tolta: ' : 'Eliminata: ') + x.nome : x.segno === 'ok' ? 'Fatta: ' + x.nome : x.meno ? 'Tolta dalla sessione' : x.mossa ? (x.k ? 'Messa in ' + luogo(x.k, x.p) : 'Rimessa nella pool') : 'Cambiata: ' + x.nome;
    case 'punto': return x.nome + (x.segno === '-' ? ' tolto' : ' ' + (x.ora || '')) + (x.giorni ? ', ' + altriGiorni(x) : q);
    case 'riga': return (x.segno === '-' ? 'Tolto: ' : '') + x.nome + ' · ' + nomeP(x.k, x.p) + (x.giorni ? ', ' + altriGiorni(x) : q);
    case 'ev': return x.nome + (x.segno === '-' ? ' tolto' : q + ' ' + x.ora);
    case 'esito': return x.nome + ': ' + x.ora; case 'spunta': return (x.segno === 'ok' ? 'Fatta: ' : 'Non fatta: ') + x.nome;
    case 'base': return x.nome + (x.segno === '-' ? ' tolto' : x.prima || x.segno === '+' ? ' ' + x.ora : '') + ', ' + x.dove; case 'med': return x.nome; case 'rossa': return (x.segno === '-' ? 'Tolta: ' : 'Red Lines: ') + x.nome;
    case 'parere': return x.detto; case 'rap': return 'Resoconto salvato'; case 'storia': return x.segno === '-' ? 'Storia eliminata' : x.segno === '~' ? 'Storia: ' + x.nome : 'Storia salvata'; case 'cl': return x.segno === '~' ? x.nome + ': ' + x.nota : x.nome + (x.segno === '+' ? ' aggiunto ai clienti' : ' tolto dai clienti');
    case 'ver': return maiu(quandoP(x.k)) + ': ' + x.nome; case 'piano': return x.g.replace('Cliente: ', '') + ': ' + x.nome; default: return x.nome.split('\n')[0];
  }
}

/* ---- il riepilogo: gia' applicato, giorno per giorno. Una × toglie quella riga, un tocco apre la task ---- */
function listaPrima(g) {
  cm.aperto = g; const box = el('div', 'chiusura-box rie'), h = el('div', 'rie-t'), l = el('div', 'rie-l'), z = el('div', 'chiusura-btn'); box.tabIndex = -1; box.autofocus = true;
  h.appendChild(el('h2', 'chiusura-tit', 'È giusto?')); box.appendChild(h); l.appendChild(el('p', 'nt', '«' + g.attesa.t + '»')); foglioRapporto(g, l); box.appendChild(l);
  z.appendChild(bt('btn', 'Annulla', () => dlgV.close())); z.appendChild(bt('btn btn-ok', 'È giusto', () => {
    const v = g.attesa, crea = g.rap.crea, sc = g.rap.az.filter(a => a.tg).map(a => [a.on, a.via, a.salt, a.min]); cm.aperto = null; dlgV.close();
    applica(v, () => { const nu = crea(), t = nu.filter(a => a.tg); delete nu.attesa; if (t.length === sc.length) t.forEach((a, i) => { [a.on, a.via, a.salt, a.min] = sc[i]; }); return nu; });
  })); box.appendChild(z); dlgV.textContent = ''; dlgV.appendChild(box); if (!dlgV.open) dlgV.showModal();
}
function apriGiro(g) {
  if (g.attesa) return listaPrima(g);
  const r = differenze(g); if (!r.length && !g.dubbi.length) { cm.aperto = null; if (dlgV.open) dlgV.close(); return; }
  const y0 = dlgV.querySelector('.rie-l'), su = y0 && cm.aperto === g ? y0.scrollTop : 0; cm.aperto = g;
  const box = el('div', 'chiusura-box rie'), h = el('div', 'rie-t'), gg = [...new Set(r.filter(x => x.k).flatMap(x => [x.k].concat(x.giorni || [])))].sort(), solo = gg.length === 1 && r.every(x => x.k), l = el('div', 'rie-l'); box.tabIndex = -1; box.autofocus = true;
  h.appendChild(el('h2', 'chiusura-tit', !r.length ? 'Da chiarire' : solo ? maiu(quandoP(gg[0])) : gg.length > 1 ? maiu(corto(gg[0])) + ' – ' + corto(gg[gg.length - 1]) : r.every(x => x.tipo === 'task') ? 'Task' : 'Fatto')); if (r.length && !g.rap) h.appendChild(el('span', null, r.length === 1 ? '1 cambio' : r.length + ' cambi')); box.appendChild(h); box.appendChild(l);
  const rifai = wk => { salvaTutto(wk); apriGiro(g); };
  if (g.rap) foglioRapporto(g, l); else {
    for (const k of [...new Set(r.filter(x => x.k).map(x => x.k))].sort()) {
      if (!solo) l.appendChild(el('h3', null, lungo(k))); const v = r.filter(x => x.k === k), ord = routineFor(k), pp = [...new Set(v.map(x => x.p))].sort((a, b) => dovePunto(a) - dovePunto(b));
      function dovePunto(p) { const i = ord.findIndex(t => t.id === p), x = v.find(q => q.p === p && q.segno === '-' && q.tipo === 'punto'); return p == null ? -1 : i >= 0 ? ord[i].da : x ? x.da : 9999; }
      for (const p of pp) {
        const t = v.find(x => x.p === p && x.tipo === 'punto'), ok = v.find(x => x.p === p && x.suo), i = ord.findIndex(q => q.id === p);
        if (t) l.appendChild(rigaGiro(t, g, rifai, true)); else if (p != null) { const d = el('div', 'rie-p'); d.appendChild(el('b', null, (ok && ok.segno === 'ok' ? '✓ ' : '') + (i >= 0 ? nomeTappa(ord[i]) : ''))); if (i >= 0) d.appendChild(el('span', 'ptime', orario(ord, i))); l.appendChild(d); }
        for (const x of v) if (x.p === p && x !== t && !x.suo) l.appendChild(rigaGiro(x, g, rifai));
      }
    }
    const altri = r.filter(x => !x.k), nomi = [...new Set(altri.map(x => x.g || 'Pool'))]; for (const n of nomi) { if (gg.length || nomi.length > 1 || n !== 'Pool') l.appendChild(el('h3', null, n)); for (const x of altri) if ((x.g || 'Pool') === n) l.appendChild(rigaGiro(x, g, rifai)); }
  }
  for (const n of g.doppie || []) l.appendChild(el('p', 'cmt', n));
  for (const a of g.dubbi) l.appendChild(rigaDubbio(a, g));
  const st = el('p', 'cmt'), c = quadro('Correggi o aggiungi', 'Correggi o aggiungi', () => correggi(g, c, st)); c.metti(g.scritto || ''); c.q.addEventListener('input', () => { g.scritto = c.q.value; st.textContent = ''; }); g.campo = c; box.appendChild(st); box.appendChild(c.z);
  const z = el('div', 'chiusura-btn'); z.appendChild(bt('btn', 'Annulla tutto', () => { cm.aperto = null; dlgV.close(); annullaGiro(g); })); z.appendChild(bt('btn btn-ok', 'Va bene', () => dlgV.close())); box.appendChild(z);
  dlgV.textContent = ''; dlgV.appendChild(box); if (!dlgV.open) dlgV.showModal(); l.scrollTop = su;
}
/* chiuso, in qualunque modo: quello fatto resta, quello non capito torna nel campo */
dlgV.addEventListener('close', () => {
  const g = cm.aperto; cm.aperto = null; setTimeout(riportaFrasi, 80); if (!g) return;
  if (g.attesa) { if (g.attesa.scritto == null) ritorna(g.attesa, 'Non salvato: non hai confermato la lista'); return; }
  const r = differenze(g), t = g.dubbi.map(a => a.torna || a.frase || '').filter(Boolean), punto = t.length && g.dubbi.every(a => a.scelte && /in quale punto\?$/.test(a.txt)); if (r.length) avvisoGiro(g, r); if (g.scritto && g.scritto.trim()) t.push(g.scritto.trim());
  if (t.length) ritorna({ t: t.join('\n'), c: g.c }, punto ? (t.length > 1 ? 'Non salvate: manca il punto' : 'Non salvata: manca il punto') : g.dubbi.length ? 'Questo non l\'ho applicato' : ''); g.dubbi = []; g.scritto = '';
});
dlgV.addEventListener('click', e => { if (e.target === dlgV && cm.aperto) dlgV.close(); });
$('editor').addEventListener('close', () => { if (cm.aperto) apriGiro(cm.aperto); });
function rigaGiro(x, g, rifai, testa) {
  const task = x.tipo === 'task' && x.segno !== '-' && x.segno !== 'ok' && findTask(x.id), ap = task && g.apre === x.id, d = el('div', (testa ? 'rie-p' : 'rie-r') + (x.segno === '-' ? ' tolta' : '') + (ap ? ' ap' : '')), s = el('div', 'rie-s');
  const seg = (x.tipo === 'spunta' || x.tipo === 'esito' || x.segno === 'ok' ? (x.segno === 'no' ? '○ ' : '✓ ') : x.on ? '✓ ' : ''), n = task ? bt('rie-n', '', () => { g.apre = ap ? null : x.id; apriGiro(g); }) : x.tipo === 'storia' && x.segno !== '-' ? bt('rie-n', '', () => { dlgV.close(); vai('storia', x.id); }) : el('div', 'rie-n');
  n.appendChild(el(testa ? 'b' : 'span', null, seg + x.nome)); const no = [x.nota, x.cli, x.giorni && altriGiorni(x)].filter(Boolean).join(' · '); if (no) n.appendChild(el('small', null, no)); if (task) n.setAttribute('aria-expanded', !!ap); s.appendChild(n);
  if (x.segno === '-') s.appendChild(el('span', 'ptime', ['task', 'storia', 'rossa'].includes(x.tipo) ? 'tolta' : 'tolto')); else { if (x.prima) s.appendChild(el('s', null, x.prima)); if (x.ora) s.appendChild(el('span', 'ptime', x.ora)); } if (x.rank && x.segno !== '-') s.appendChild(rango(x.rank, x.tipo === 'task' ? x.id : ''));
  s.appendChild(bt('tk', '×', () => { x.via(); rifai(x.wk); }, null, (x.segno === '-' ? 'Rimetti ' : 'Togli ') + x.nome.split('\n')[0])); d.appendChild(s); if (ap) d.appendChild(schedaTask(task, rifai, g)); return d;
}
/* la task aperta: nome, importanza, cliente, quando e a che ora. «Altro» apre la finestra con la descrizione */
function schedaTask(x, rifai, g) {
  const z = el('div', 'rie-c'), riga = (n, ...v) => { const r = el('div'); r.appendChild(el('span', null, n)); const q = el('div'); for (const y of v) q.appendChild(y); r.appendChild(q); z.appendChild(r); };
  const nm = el('input'); nm.value = x.nome; nm.maxLength = 200; nm.setAttribute('aria-label', 'Nome'); nm.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); nm.blur(); } }); nm.addEventListener('change', () => { const v = nm.value.trim(); if (v && v !== x.nome) { x.nome = v; rifai(); } }); riga('Nome', nm);
  riga('Importanza', ...['A', 'B', 'C'].map(v => { const b = bt('chip' + (x.rank === v ? ' sel' : ''), v, () => { x.rank = v; rifai(); }); b.setAttribute('aria-pressed', x.rank === v); return b; }));
  const sel = (lab, gruppi, val, fn) => { const s = el('select'); s.setAttribute('aria-label', lab); const met = (p, [v, n]) => { const q = el('option', null, n); q.value = v; q.selected = v === val; p.appendChild(q); }; for (const y of gruppi) if (y.g) { const q = el('optgroup'); q.label = y.g; y.v.forEach(w => met(q, w)); s.appendChild(q); } else met(s, y); s.addEventListener('change', () => fn(s.value)); return s; };
  riga('Cliente', sel('Cliente', [['', 'Nessuno']].concat(CLIENTI.filter(y => attivo(y) || y.mia || y.id === x.cliente).map(y => [y.id, y.nome])), x.cliente || '', v => { x.cliente = v || null; rifai(); }));
  const gg = giorniAv(); riga('Quando', sel('Quando', [['', 'Pool, senza data']].concat(gg.map(k => ({ g: k === oggiK() ? 'Oggi' : maiu(lungo(k)), v: sessioniDi(k).map(s => [k + '|' + s.g, s.nome + (k === oggiK() ? '' : ' · ' + corto(k))]) }))), x.giorno ? x.giorno + '|' + gwsDi(x.gws)[0] : '', v => { togliSpunte(x); const [k, s] = v.split('|'); x.giorno = v ? k : null; x.gws = v ? [+s] : null; if (!v) delete PV.orari[x.id]; rifai(); }));
  if (x.giorno) { const o = PV.orari[x.id] || {}, h = m => (m == null ? '' : pad(Math.floor(m / 60)) + ':' + pad(m % 60)), mk = (lab, v) => { const i = el('input'); i.type = 'time'; i.step = 300; i.value = h(v); i.setAttribute('aria-label', lab); i.addEventListener('change', () => { const s = minV(da.value), f = minV(al.value); if (s == null) delete PV.orari[x.id]; else PV.orari[x.id] = f != null && f > s ? { da: s, a: f } : { da: s }; if (s != null || !al.value) rifai(); }); return i; }, da = mk('Dalle', o.da), al = mk('Alle', o.a); riga('Orario', da, el('i', null, '–'), al); }
  riga('', bt('pb', 'Altro', () => openEditor(x.id))); return z;
}
/* quello che non e' chiaro: in rosso, con le risposte da toccare. Non e' applicato */
function rigaDubbio(a, g) {
  const d = el('div', 'rie-d'), v = el('div', 'chips'), via = () => { g.dubbi = g.dubbi.filter(y => y !== a); }, chiudi = () => { const r = differenze(g); if (!g.dubbi.length && r.length <= 3 && !(g.scritto || '').trim()) dlgV.close(); else apriGiro(g); };
  d.appendChild(el('p', null, (a.ko && a.frase && a.frase.length < 90 && !a.txt.includes(a.frase) ? '«' + a.frase + '» ' : '') + a.txt));
  if (a.scelte) for (const [n, x] of a.scelte) v.appendChild(bt('chip', n, () => {
    a.sel = x; via(); const z = a.rapporto && a.rapporto(x); if (z && z.crea().attesa) { if (!g.dubbi.length && !differenze(g).length) { cm.aperto = null; dlgV.close(); } else apriGiro(g); return applica(z, z.crea); }
    doppie = []; a.fai(); prCache = {}; g.az.push(a); salvaTutto(a.wk); chiudi(); if (doppie.length) avvisa(doppie.join(' · ')); }));
  else for (const n of a.risposte || []) v.appendChild(bt('chip', n, () => { g.campo.metti('«' + (a.frase || a.txt) + '»: ' + n); g.scritto = g.campo.q.value; g.risponde = a; g.campo.manda(); }));
  /* non capita: va nella pool con le sue parole, ma solo se lo tocco */
  const dette = (a.torna || a.frase || '').trim(); if (a.ko && dette && !(a.risposte || []).length && (/^Non ho capito|: (?:che giorno|a che ora)\?$/.test(a.txt))) v.appendChild(bt('chip', 'Salva com\'è', () => {
    via(); tstore.tasks.push({ id: newId(), nome: maiu(dette.replace(/\s*\n\s*/g, ' ')).slice(0, 200), desc: dette.length > 200 ? dette : '', rank: 'A', cliente: null, giorno: null, gws: null, creata: new Date().toISOString() }); salvaTutto(); chiudi(); }));
  if (a.ko && !(a.risposte || []).length) v.appendChild(bt('chip', 'Rispondi', () => { g.risponde = a; g.campo.metti(a.frase ? a.frase + ' ' : ''); g.scritto = g.campo.q.value; g.campo.q.focus(); }));
  v.appendChild(bt('chip', 'Lascia', () => { via(); chiudi(); })); d.appendChild(v); return d;
}
async function correggi(g, c, st) {
  const t = c.q.value.trim(); if (!t || g.va) return t || c.q.focus(); const v = { c: eStorie(g.c) ? { tipo: 'centrale' } : g.c, t: t }, ri = g.risponde; [v.t, v.par] = staccaPar(v.c, t); let crea = () => regole(v.c, v.t);
  if (window.VoceIA && VoceIA.capisce(v.c) && !eParere(v.c, v.t)) {
    g.va = true; c.z.classList.add('va'); st.className = 'cmt va'; st.textContent = 'Capisco…'; const r = await VoceIA.chiedi(v.c, v.t, { prima: { frase: g.t, fatto: differenze(g).map(x => (x.k ? quandoP(x.k) + (x.p ? ', ' + nomeP(x.k, x.p) : '') + ': ' : '') + (x.segno === '-' ? 'tolto ' : '') + x.nome + (x.ora ? ' ' + x.ora : '')), dubbi: g.dubbi.map(a => a.txt + (a.frase ? ' («' + a.frase + '»)' : '')) } }).catch(e => { console.error(e); return { ko: 'la risposta non è valida' }; });
    g.va = false; if (cm.aperto !== g) return; c.z.classList.remove('va'); if (r.ko || r.resto) { st.className = 'cmt male'; st.textContent = 'Non è andata: ' + (r.ko || r.perche) + '. Riprova.'; return; } crea = r.crea;
  }
  /* il dubbio a cui rispondi se ne va: se resta, torna con la risposta nuova */
  g.dubbi = g.dubbi.filter(a => a !== ri && !(a.ko && a.frase && simile(a.frase, t) >= .5)); g.risponde = null; g.rap = null; if (!applica(v, crea, g)) { st.className = 'cmt male'; st.textContent = 'Non ha funzionato: non ho cambiato niente.'; return; } g.t += '\n' + t; g.scritto = ''; apriGiro(g);
}

/* ---- il campo resta dov'e' la mano: segue la tastiera, il posto in cui sei e l'ora ---- */
{
  const q = cmQ.q, VV = window.visualViewport, mv = document.querySelector('meta[name=viewport]'); let alto = 0, largo = 0; if (mv && !/interactive-widget/.test(mv.content)) mv.content += ', interactive-widget=resizes-content';
  q.addEventListener('input', () => { cm.ctx = q.value.trim() ? cm.ctx || cm.fisso || postoCampo() : null; if (!cm.va && cm.detto && cm.detto !== 'vedi') dire(''); salvaB(); disCampo(); });
  q.addEventListener('focus', disCampo); q.addEventListener('blur', () => setTimeout(disCampo, 120)); q.addEventListener('keydown', e => { if (e.key === 'Escape') { e.stopPropagation(); chiudiPiu(); } });
  /* un tocco fuori chiude. Con l'elenco aperto, sulla pagina chiude soltanto: niente spunte per sbaglio; un altro + passa a quella sessione */
  let soloChiude = false; const fuoriDa = n => !!(n && n.closest) && !cmB.contains(n) && !n.closest('dialog,.undo');
  document.addEventListener('pointerdown', e => { soloChiude = false; if (!cm.fisso || q.value.trim() || !fuoriDa(e.target)) return; soloChiude = !cmS.hidden && !!e.target.closest('#list,.pagc') && !e.target.closest('.tk'); chiudiPiu(); }, true);
  document.addEventListener('click', e => { if (!soloChiude || !e.detail) return; soloChiude = false; e.stopPropagation(); e.preventDefault(); }, true);
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && !cmS.hidden && !document.querySelector('dialog[open]')) { e.stopPropagation(); chiudiPiu(); } }, true);
  /* la tastiera aperta: via le schede in basso, il campo le sta attaccato */
  const misura = () => { if (largo !== innerWidth) { largo = innerWidth; alto = 0; } alto = Math.max(alto, innerHeight); const h = VV ? VV.height : innerHeight, z = VV && VV.scale > 1.01; document.body.classList.toggle('tasti', !topo.matches && !z && alto - h > 120); cmB.style.setProperty('--su', (VV && !z ? Math.max(0, Math.round(innerHeight - VV.offsetTop - VV.height)) : 0) + 'px'); };
  window.addEventListener('resize', () => { misura(); misPool(); }); if (VV) for (const n of ['resize', 'scroll']) VV.addEventListener(n, misura); misura();
  { const ro = new ResizeObserver(() => { document.body.style.setProperty('--cmh', cmB.offsetHeight + 'px'); misPool(); }); ro.observe(cmB); ro.observe(cmQ.z); }
  new ResizeObserver(() => document.body.style.setProperty('--sopra', $('top').offsetHeight - 6 + 'px')).observe($('top'));   /* dove si ferma il selettore della checklist in modifica */
  /* sul PC si incolla senza cliccare: se non c'e' un altro campo attivo, il testo arriva qui */
  document.addEventListener('paste', e => {
    const a = document.activeElement; if (a && (/^(?:INPUT|TEXTAREA|SELECT)$/.test(a.tagName) || a.isContentEditable)) return; const t = e.clipboardData && e.clipboardData.getData('text'); if (!t || !t.trim()) return;
    const w = cm.aperto ? cm.aperto.campo.q : document.querySelector('dialog[open]') ? null : (pagina && pagina.n === 'storia' && document.querySelector('.pagc textarea.commento')) || q; if (!w) return;
    e.preventDefault(); w.focus(); w.setSelectionRange(w.value.length, w.value.length); w.setRangeText((w.value && !/\s$/.test(w.value) ? ' ' : '') + t.trim(), w.value.length, w.value.length, 'end'); w.dispatchEvent(new Event('input', { bubbles: true }));
  });
  const _pn = paintNav; paintNav = () => { _pn(); disCampo(); }; const _as = apriSotto, _cs = chiudiSotto; apriSotto = (k, id, m) => { _as(k, id, m); disCampo(); }; chiudiSotto = () => { _cs(); disCampo(); };
  setInterval(() => { if (!cmQ.q.value.trim()) disCampo(); }, 60000);
  /* quello che era rimasto a meta' l'ultima volta */
  const b = readStore(BOZZAK), coda = Array.isArray(b.coda) ? b.coda.flatMap(x => (x ? [x.t, x.par] : [])).filter(x => typeof x === 'string') : [], testo = coda.concat(typeof b.t === 'string' ? b.t : '').filter(Boolean).join('\n');
  if (testo) { const c = coda.length ? (b.coda[0] || {}).c : b.x; cm.ctx = c && c.tipo && !(c.k && c.k < kPiu(oggiK(), -1)) ? c : { tipo: 'centrale' }; cmQ.metti(testo); if (coda.length) dire('L\'app si è chiusa prima di finire. Il testo è qui.', { male: true }); }
}

/* ------------------------------------------------------------------ MED --- */
/* la scelta di un giorno, senza domande: la usa anche il widget (collega.js). v vuoto = torna il workout */
const mettiMed = (k, slot, v) => {
  const s = slot ? 1 : 0, m = PV.med = PV.med || {}, g = m[k] = m[k] || {}; if (v && !MED[s].some(x => x[1].includes(v)) && !(tstore.wk.schede || {})[v]) return false;      /* un MED, o un altro workout per quel giorno solo */
  if (v) g[s] = v; else delete g[s]; if (!Object.keys(g).length) delete m[k]; prCache = {};
  (PV.sts = PV.sts || {})[k + '|med:' + s] = Date.now(); salvaPV(); return true;   /* l'ora: fra app e widget vince la scelta piu' nuova */
};
window.medOggi = slot => medDi(oggiK(), slot);
/* si sceglie dentro la tabella del workout (workout/giornata.js). Con una scelta sola MED la mette subito; ripremuto rimette il workout */
window.medScelte = slot => MED[slot ? 1 : 0];
window.scegliMed = (slot, v) => { const f = foto(); if (!mettiMed(oggiK(), slot, v)) return; tutto(); paintW(); annullabile(v ? 'Oggi: ' + v : 'Torna il workout di oggi', f); };

/* ------------------------------------------------------------ si parte --- */
vista = 'day'; paintVista(); paintMod();
/* i nomi nuovi delle sessioni. Una volta sola, e solo dove il nome era ancora quello di prima */
if (window.PROVA && !PV.mod.nomiGW) {
  const N = { 'Seconda G Session Work': 'G-Work Session 2', 'Terza G Session Work': 'G-Work Session 3', 'Easiest G Session Work': 'Easiest G-Work Session' }, cambia = x => { if (x && N[x.t]) x.t = N[x.t]; }, w = settimanaDaScrivere();
  w.sess.forEach(cambia); PV.gioWC.forEach(cambia);
  for (const k in PV.date) { const d = PV.date[k]; Object.values(d.cam || {}).forEach(cambia); (d.agg || []).forEach(cambia); }
  PV.mod.nomiGW = 1; settimanaCambiata(); saveLocal(); salvaPV();
}
/* via anche la merenda delle 17. Una volta sola: se la rimette lui, resta */
if (window.PROVA && !PV.mod.noMer) {
  const via = x => idS(x) !== 'merenda', w = settimanaDaScrivere(); w.sess = w.sess.filter(via); PV.gioWC = PV.gioWC.filter(via);
  for (const k in PV.date) if (PV.date[k].cam) delete PV.date[k].cam.merenda;
  PV.mod.noMer = 1; settimanaCambiata(); saveLocal(); salvaPV();
}
/* la merenda delle 10 non c'e' piu': si toglie da dove era gia' stata messa */
if (PV.mod.sp10) {
  const via = x => idS(x) !== 'spuntino', w = settimanaDaScrivere(); w.sess = w.sess.filter(via); PV.gioWC = PV.gioWC.filter(via);
  for (const k in PV.date) if (PV.date[k].cam) delete PV.date[k].cam.spuntino;
  delete PV.dal.spuntino; delete PV.mod.sp10; settimanaCambiata(); saveLocal(); salvaPV();
}
caricaEventi(); aperti = {}; ultimoAdesso = adesso(); if (!PV.mod.visto) { mostra.w = true; PV.mod.visto = 1; salvaPV(); }
render(); paintDrawer(); vaiAdesso();

/* ---- il tasto indietro del telefono ----
   Chiude quello che sta piu' in alto: prima la finestra, poi la pagina, poi si e' alla checklist, e da li' si esce. Ogni cosa aperta e' un
   passo della cronologia, messo quando si apre: messo mentre si torna indietro, Chrome lo salterebbe e uscirebbe dall'app. Chiuse da un
   tasto, i passi in piu' si tolgono da soli. L'editor dei workout mette i suoi, che stanno sopra a questi e tornano per primi. */
{
  history.scrollRestoration = 'manual';      /* togliere un passo non deve spostare la pagina sotto il dito */
  let ordine = [], viaggio = 0, tra = 0; const prof = () => (history.state && history.state.gw) || 0, SOPRA = { storia: 'storie', widget: 'impostazioni' };
  const strati = () => {
    const v = []; if (fissa) v.push(() => modoFissa(false)); if (modL && !fissa) v.push(() => apriPunto(null));
    if (pagina) { const n = pagina.n; v.push(chiudiTutto); if (n === 'storia') { v.push(tornaDaStoria); if (stMod && stMod.letta) v.push(leggiStoria); } else if (SOPRA[n]) v.push(() => vai(SOPRA[n])); } else if ($('wdrawer').classList.contains('open') || (!suPC.matches && $('drawer').classList.contains('open'))) v.push(chiudiTutto);
    if (wkPieno()) v.push(chiudiWkPieno); if (stb) v.push(chiudiSotto); if ($('pmenu')) v.push(chiudiMenu); if (piuAperto()) v.push(chiudiPiu);
    const d = [...document.querySelectorAll('dialog[open]')]; ordine = ordine.filter(x => d.includes(x)); ordine.push(...d.filter(x => !ordine.includes(x)));
    for (const x of ordine) v.push(() => { if (x.dispatchEvent(new Event('cancel', { cancelable: true })) && x.open) x.close(); }); return v;
  };
  const arriva = () => { clearTimeout(viaggio); viaggio = 0; controlla(); };
  function controlla() {
    if (viaggio) return; const n = strati().length, d = prof();
    if (n > d) for (let i = d + 1; i <= n; i++) history.pushState({ gw: i }, '');
    else if (n < d && !tra) tra = setTimeout(() => { tra = 0; const n1 = strati().length, d1 = prof(); if (viaggio || n1 >= d1) return controlla(); viaggio = setTimeout(arriva, 300); history.go(n1 - d1); }, 60);
  }
  window.addEventListener('popstate', () => {
    if (viaggio) return arriva(); const d = prof(); let l = strati(); for (let n = 0; l.length > d && n < 9; n++) { l[l.length - 1](); l = strati(); } controlla();
  });
  const oss = new MutationObserver(m => { for (const x of m) for (const n of x.addedNodes) if (n.tagName === 'DIALOG') guarda(n); controlla(); }), guarda = n => oss.observe(n, { attributes: true, attributeFilter: ['open'] });
  oss.observe(document.body, { childList: true }); document.querySelectorAll('dialog').forEach(guarda); for (const n of [$('drawer'), $('wdrawer')]) oss.observe(n, { attributes: true, attributeFilter: ['class'] });
  const _pn = paintNav, _dc = disCampo; disCampo = () => { _dc(); controlla(); }; paintNav = () => { _pn(); controlla(); }; controlla();
}
