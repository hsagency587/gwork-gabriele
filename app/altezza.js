/* L'altezza delle schede: una regolazione sola (Impostazioni > Altezza schede) per la checklist e per le ore di Giorno,
   Settimana ed Editor. Va da 0 a 100: 100 e' l'altezza di prima, 50 quella di partenza, 0 fa stare la giornata intera
   in una schermata, quindi dipende dallo schermo. Lo carica anche routine-week.html, che chiede il valore all'app. */
window.altezzaSchede = () => 50;      /* giornata.js la sostituisce: il valore sta fra le scelte di chi usa l'app (PV.mod.alt) */
window.ALTEZZA = {
  ORA: 46,                            /* quanti px e' alta un'ora a 50 */
  su: q => Math.max(0, (q - 50) / 50),
  /* quanto bisogna stringere (0-1) perche' `alto(g)` stia in `posto`; poi conta quanto si e' vicini a 0 */
  giu(q, posto, alto) {
    if (q >= 50 || alto(0) <= posto) return 0;
    let a = 0, b = 1; for (let i = 0; i < 9; i++) { const g = (a + b) / 2; if (alto(g) <= posto) b = g; else a = g; }
    return b * (1 - q / 50);
  },
  /* La scala delle ore. `blocchi` e' un elenco di [da, a] in minuti, `da` e `a` i confini della griglia.
     `prima`: quanti px era alta un'ora; `min`: lo spazio di un blocco corto, `minimo` quando si stringe tutto; `posto`: i px liberi.
     Un blocco troppo corto per il suo nome allunga solo il suo pezzo di giornata, non tutte le ore.
     Torna y(minuti), m(pixel), px (un'ora), alto (px in tutto) e giu. */
  ore({ q, blocchi, da, a, prima, min, minimo, posto }) {
    const corti = blocchi.filter(b => b[1] > b[0]).sort((x, y) => x[1] - x[0] - y[1] + y[0]);
    const fai = g => {
      const px = (this.ORA + (prima - this.ORA) * this.su(q)) * (1 - .75 * g), mn = min - (min - minimo) * g, tratti = [];
      const y = m => tratti.reduce((s, t) => s + t.px * Math.max(0, Math.min(1, (m - t.da) / (t.a - t.da))), (m - da) / 60 * px);
      for (const b of corti) { const p = mn - (y(b[1]) - y(b[0])); if (p > .001) tratti.push({ da: b[0], a: b[1], px: p }); }
      return { px: px, y: y, tratti: tratti, alto: y(a), giu: g };
    };
    const s = fai(this.giu(q, posto, g => fai(g).alto));
    const punti = [...new Set([da, a].concat(...s.tratti.map(t => [t.da, t.a])))].sort((x, y) => x - y).map(m => [m, s.y(m)]);
    s.m = v => { let i = 1; while (i < punti.length - 1 && v > punti[i][1]) i++; const p = punti[i - 1], z = punti[i]; return p[0] + (v - p[1]) / (z[1] - p[1]) * (z[0] - p[0]); };
    return s;
  }
};
