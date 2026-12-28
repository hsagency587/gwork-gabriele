/* Di chi e' questa G Work. Quando l'altro apre la mia app dalle sue Impostazioni, qui dentro ci sono i suoi valori (scambio.js).
   repo: il deposito GitHub della persona, dove stanno i suoi dati (cifrati).
   prefisso: l'inizio dei nomi nella memoria del telefono. I due siti hanno la stessa memoria: e' quello che tiene divisi i dati.
   altra: l'app che si apre dalle Impostazioni, dove sta rispetto a questa, il prefisso dei suoi nomi e il suo deposito (che da qui non si tocca).
   comune: il deposito da cui arrivano i clienti e la libreria degli esercizi. Si legge soltanto.
   apk: come si chiama il widget scaricato. rosse: le Red Lines di partenza, finche' non si cambiano con la matita.
   med: le scelte per quando manca il tempo o si e' stanchi, per il primo e per il secondo workout. */
self.GW_IO = {
  nome: 'Gabriele', repo: 'hsagency587/gwork-gabriele', prefisso: 'gwgab-', altra: { nome: 'Simone', dove: '../simorountine/', prefisso: 'gwork-', repo: 'hsagency587/simorountine' },
  comune: 'hsagency587/simorountine', comuneDi: 'Simone', apk: 'G Work Widget Gabriele.apk', rosse: [],
  med: [[['No time', ['Fast walk']]], [['No time', ['Fast walk']], ['Tired', ['Stretch']]]]
};
