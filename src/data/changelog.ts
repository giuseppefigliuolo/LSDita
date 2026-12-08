/**
 * What changed in each version, in the words a climber uses. Shown in the
 * "Novità" sheet after an update and from Impostazioni, and published at build
 * time as changelog.json for the "Nuova versione pronta" banner.
 *
 * Every version bump adds an entry here, newest first (a unit test checks
 * that package.json's version has one). Short and concrete: what you see or
 * can do now, no technical words. A title and 1-4 points.
 */
export interface ChangelogEntry {
  /** package.json version, e.g. "1.12.0" */
  version: string
  /** Release day, YYYY-MM-DD */
  date: string
  /** One line: the headline, also shown before the update loads */
  title: string
  /** 1-4 short points */
  items: string[]
}

export const CHANGELOG: ChangelogEntry[] = [
  {
    version: '1.16.0',
    date: '2026-12-08',
    title: 'Modalità Giovanni Chiurazzi PT: la sala pesi con il log dei carichi',
    items: [
      'In Impostazioni accendi "Giovanni Chiurazzi PT": l\'app diventa quella del personal trainer, con la Scheda Ottobre (A, B e C quando vuoi) e senza le pagine d\'arrampicata. La spegni e torna tutto com\'era.',
      'Dopo ogni serie segni kg e ripetizioni, già compilati con il carico della scheda: prima di ogni esercizio vedi com\'è andata la volta scorsa.',
      'I jumpset si alternano da soli: una serie di trazioni, recupero, una di spinte, e così via. Dove la scheda dà due scelte (stacchi oppure hyperextension) scegli nell\'anteprima.',
      'In Progressi la sezione Carichi mostra per ogni esercizio l\'ultima sessione, la serie migliore e l\'andamento.',
    ],
  },
  {
    version: '1.15.0',
    date: '2026-12-04',
    title: 'Lo storico settimana per settimana, e un timer che non sbaglia un secondo',
    items: [
      'Hai saltato il riposo a mano? C\'è sempre il "Preparati" di 3 secondi per staccare il dito e metterti in posizione. Se il recupero finisce da solo, si parte dritti col "Vai!", anche se prima avevi saltato la preparazione o la sospensione.',
      'In Progressi lo storico è diviso per settimana del piano, con il nome della fase e quante sessioni hai chiuso: le ultime due sono aperte, le altre con "Mostra tutto".',
      'Tempo totale ed esercizi contano solo le sessioni concluse, come gli allenamenti.',
      'Il righello dei secondi, nel timer e prima di ogni esercizio, arriva sempre al numero giusto anche se tocchi − e + velocissimo.',
    ],
  },
  {
    version: '1.14.0',
    date: '2026-12-04',
    title: 'Segui i tuoi progetti dal logbook',
    items: [
      'Apri un progetto e attiva "Segui in Progetti in corso": lo trovi in cima al logbook.',
      'Tocca "+1 tentativo" a ogni giro, e "Chiusa!" quando la passi: diventa lavorata con oggi come data, e se è il tuo nuovo massimo si festeggia.',
      'Timer libero: lo schermo resta acceso mentre conta, e i beep seguono Muto e il volume come in allenamento.',
    ],
  },
  {
    version: '1.13.0',
    date: '2026-12-04',
    title: 'Recupero più lungo con un tocco, e i test ti dicono se migliori',
    items: [
      'Durante il recupero tocca "+30″" accanto ai secondi: trenta secondi in più, anche in pausa, quante volte vuoi.',
      'Il beep e il "Vai!" arrivano alla fine del recupero allungato.',
      "Nella pagina Test ogni prova mostra i valori di tutte le fasi, dalla settimana 0 all'ultima.",
      "Sull'ultimo risultato vedi se sei migliorato (▲ verde) o peggiorato (▼ rosso) rispetto al precedente.",
    ],
  },
  {
    version: '1.12.0',
    date: '2026-12-04',
    title: "Dopo ogni aggiornamento ti diciamo cosa c'è di nuovo",
    items: [
      "Quando l'app si aggiorna, sulla Home trovi la lista delle novità.",
      'Mai durante un allenamento: aspetta che tu abbia finito.',
      "Le rileggi quando vuoi da Impostazioni, toccando la versione in fondo.",
    ],
  },
  {
    version: '1.11.0',
    date: '2026-12-04',
    title: 'Il carico della trave sempre sotto gli occhi',
    items: [
      'Sul timer della trave vedi quanto togliere (o quanta zavorra mettere) in kg, il totale e la % del tuo CR.',
      'Il carico resta al suo posto in ogni fase: la clessidra non si sposta più.',
      '"Come ti senti?" si salva anche senza scrivere una nota.',
      'Una sessione conta come fatta allo stesso modo su Home, calendario e progressi.',
    ],
  },
  {
    version: '1.10.1',
    date: '2026-12-03',
    title: 'Gli aggiornamenti arrivano anche col segnale ballerino',
    items: [
      "Se lo scaricamento si interrompe, l'app riprova e si aggiorna appena torni sulla Home.",
      'Se non ci riesce da sola, compare il pulsante "Aggiorna".',
    ],
  },
  {
    version: '1.10.0',
    date: '2026-12-03',
    title: 'Il calendario degli allenamenti in Progressi',
    items: [
      'Ogni giorno colorato per tipo di sessione, le sessioni interrotte a righe.',
      'Nei giorni di falesia o sala vedi il grado più duro chiuso.',
      'Tocca un giorno per rivedere sessioni, durata, sensazioni, note e vie.',
      'Cambi mese con le frecce o scorrendo col dito.',
    ],
  },
  {
    version: '1.9.5',
    date: '2026-12-03',
    title: "Colori uguali in tutta l'app",
    items: [
      'Una sola tavolozza da poster su ogni schermata.',
      'Testi colorati e numeri dorati più facili da leggere.',
    ],
  },
  {
    version: '1.9.4',
    date: '2026-12-03',
    title: "Nessun aggiornamento a metà allenamento",
    items: [
      "Durante un allenamento, il timer, il riscaldamento o i test l'app non si ricarica più.",
      "Se l'app si ricarica comunque, riprendi la sessione dall'ultimo esercizio fatto.",
    ],
  },
  {
    version: '1.9.3',
    date: '2026-12-03',
    title: 'Un solo MAX per vie e blocchi',
    items: [
      'Anche i blocchi usano i gradi francesi.',
      'Il MAX conta solo le salite chiuse: a vista, flash e lavorate.',
    ],
  },
  {
    version: '1.9.2',
    date: '2026-12-03',
    title: 'Diario più ordinato',
    items: [
      'La scheda delle statistiche non cambia più altezza tra i filtri.',
      'La festa per il nuovo MAX mostra il salto di grado, per esempio 6c → 7a.',
    ],
  },
  {
    version: '1.9.0',
    date: '2026-12-03',
    title: 'Allez! Nuovo MAX',
    items: [
      'Quando chiudi una via più dura del tuo MAX parte la festa: coriandoli, voce e vibrazione.',
      'I progetti non contano per il MAX.',
    ],
  },
]
