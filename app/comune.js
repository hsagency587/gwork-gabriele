'use strict';
/* Le cose in comune: i clienti e la libreria degli esercizi, coi video. Si prendono dal deposito `comune` quando si preme il
   tasto nelle Impostazioni. Il file di la' e' uno solo e cifrato: si apre qui, si tengono clienti ed esercizi, e il resto
   (task, routine, dieta, workout) si butta senza guardarlo. La parola chiave di la' non si salva. Di la' non si scrive mai. */
(() => {
  const BASE = 'https://raw.githubusercontent.com/' + GW_IO.comune + '/', FIRMA = 'WKENC1', C = x => JSON.parse(JSON.stringify(x));
  const segno = r => { let h = 5381; for (const c of JSON.stringify([r[0], r[3] || '', r[4] || ''])) h = (h * 33 + c.charCodeAt(0)) >>> 0; return h.toString(36); };
  async function apri(testo, parola) {
    const p = JSON.parse(testo); if (!p || p.enc !== 1) return p;
    if (!parola) throw new Error('parola');
    const k = await derivaChiave(parola, b64Bytes(p.salt));
    try { return JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b64Bytes(p.iv) }, k, b64Bytes(p.ct)))); }
    catch (e) { throw new Error('parola'); }
  }

  /* un esercizio che qui non c'e' entra; uno preso da la' e mai cambiato qui si aggiorna; uno cambiato qui resta com'e' */
  function unisciLibreria(w, nuova, visti) {
    const l = w.libreria = w.libreria || [], n = { nuovi: 0, agg: 0 };
    for (const r of nuova) {
      const i = l.findIndex(x => WK.normEs(x[0]) === WK.normEs(r[0]));
      if (i < 0) { l.push(C(r)); n.nuovi++; }
      else if (segno(l[i]) !== segno(r) && visti[WK.normEs(r[0])] === segno(l[i])) { l[i] = C(r); n.agg++; }
    }
    w.importati = true; return n;
  }

  /* i video che di la' sono cifrati: si aprono con la sua parola e si mettono in coda, partono per il deposito di qui */
  const deposito = () => new Promise((ok, ko) => { const q = indexedDB.open('gwgab-wk-video', 1); q.onupgradeneeded = () => q.result.createObjectStore('v'); q.onsuccess = () => ok(q.result); q.onerror = () => ko(q.error); });
  async function prendiVideo(libreria, parola, dice) {
    const nomi = [...new Set(libreria.flatMap(r => WK.videiDi(r)))], db = await deposito(); let presi = 0, persi = 0;
    try {
      for (let i = 0; i < nomi.length; i++) {
        const n = nomi[i]; dice('Video ' + (i + 1) + ' di ' + nomi.length);
        const ce = await new Promise(ok => { const q = db.transaction('v').objectStore('v').getKey(n); q.onsuccess = () => ok(q.result !== undefined); q.onerror = () => ok(false); }); if (ce) continue;
        try {
          const r = await fetch(BASE + 'video/video/' + n); if (!r.ok) throw new Error('http');
          let u = new Uint8Array(await r.arrayBuffer()); const chiuso = new TextDecoder().decode(u.slice(0, 6)) === FIRMA;
          if (chiuso) { const k = await derivaChiave(parola, u.slice(6, 22)); u = new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: u.slice(22, 34) }, k, u.slice(34))); }
          const tipo = /\.webm$/.test(n) ? 'video/webm' : /\.jpg$/.test(n) ? 'image/jpeg' : /\.(mp3|m4a|aac|ogg|wav)$/.test(n) ? 'audio/mpeg' : 'video/mp4';
          await new Promise((ok, ko) => { const t = db.transaction('v', 'readwrite'); t.objectStore('v').put(new Blob([u], { type: tipo }), n); t.oncomplete = ok; t.onerror = () => ko(t.error); });
          /* quelli in chiaro si leggono sempre da la'; quelli chiusi servono anche agli altri apparecchi di qui */
          if (chiuso) { const q = JSON.parse(localStorage.getItem('gwgab-wk-coda-v1') || '[]'); if (!q.includes(n)) q.push(n); localStorage.setItem('gwgab-wk-coda-v1', JSON.stringify(q)); }
          presi++;
        } catch (e) { persi++; }
      }
    } finally { db.close(); }
    return { presi: presi, persi: persi };
  }

  window.prendiComune = async (parola, dice) => {
    if (!token || !chiave) throw new Error('chiavi');
    dice('Leggo…');
    const r = await fetch(BASE + 'task/tasks.json', { cache: 'no-store' }); if (!r.ok) throw new Error('http');
    const d = await apri(await r.text(), parola), clienti = validClienti(d.clienti), libreria = WK.valida(wkDi(d)).libreria || [];
    /* i clienti: stessi id di la', cosi' restano gli stessi. Quelli aggiunti solo qui restano */
    let nc = 0;
    if (clienti) {
      const mio = CLIENTI.map(c => Object.assign({}, c));
      for (const c of clienti) { const i = mio.findIndex(x => x.id === c.id || norma(x.nome) === norma(c.nome)); if (i < 0) { mio.push(c); nc++; } else mio[i] = Object.assign({}, c, { id: mio[i].id }); }
      applicaClienti(mio); tstore.clienti = mio;
    }
    const visti = Object.assign({}, PV.mod.comune);
    try { for (const x of await (await fetch('workout/esercizi.json')).json()) if (!(WK.normEs(x[0]) in visti)) visti[WK.normEs(x[0])] = segno(x); } catch (e) { /* si resta con quelli gia' segnati */ }
    const n = unisciLibreria(tstore.wk, libreria, visti); unisciLibreria(tstore.wkPub, libreria, visti);
    PV.mod.comune = {}; for (const x of libreria) PV.mod.comune[WK.normEs(x[0])] = segno(x);
    salvaPV(); touch(); render(); paintDrawer(); wkRicarica();
    const v = await prendiVideo(tstore.wk.libreria, parola, dice);
    if (v.presi) $('wframe').contentWindow.location.reload();       /* la cornice riparte e manda i video in coda */
    return { clienti: nc, nuovi: n.nuovi, agg: n.agg, video: v.presi, persi: v.persi };
  };

  /* il pezzo nelle Impostazioni, sotto le chiavi */
  window.comuneImp = c => {
    const s = el('em'), tit = el('p', 'grp chvt', 'In comune con ' + GW_IO.comuneDi), r = el('div', 'imp chv lunga'), q = el('input', 'campo'); tit.appendChild(s); c.appendChild(tit);
    q.type = 'password'; q.autocomplete = 'off'; q.spellcheck = false; q.placeholder = 'Crittografia di ' + GW_IO.comuneDi; q.setAttribute('aria-label', 'Chiave Crittografia di ' + GW_IO.comuneDi);
    const b = bt('pb', 'Prendi', async () => {
      const p = q.value.trim(); q.value = ''; b.disabled = true;
      try {
        const n = await prendiComune(p, t => { s.textContent = t; });
        s.textContent = (n.clienti ? n.clienti + ' clienti nuovi, ' : '') + (n.nuovi + n.agg) + ' esercizi, ' + n.video + ' video' + (n.persi ? ', ' + n.persi + ' video non presi' : '');
      } catch (e) { s.textContent = e.message === 'chiavi' ? 'Prima metti le tue chiavi' : e.message === 'parola' ? 'Chiave sbagliata' : 'Non riesco a leggere'; }
      b.disabled = false;
    });
    r.appendChild(el('span', null, 'Clienti ed esercizi')); r.appendChild(q); r.appendChild(b); c.appendChild(r);
  };
})();
