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
    version: '1.55.0',
    date: '2026-12-26',
    title: 'Schede personali, solo per chi le ha',
    items: [
      'Una scheda scritta per una persona compare solo entrando con il suo account, con il suo nome e il suo logo. Tutti gli altri non la vedono.',
      'In sala pesi una scheda può avere i giorni fissi: Home ti dice qual è quella di oggi, la prossima o quella da recuperare. Una seduta facoltativa non blocca la settimana.',
      'Arrivano i disegni di altre macchine ed esercizi: pressa, hack squat, leg curl, pectoral, chest press, plank…',
      'I recuperi brevi partono dal numero giusto (1:00, non 1:01) e la mini-serie del rest-pause non chiede più le ripetizioni della serie intera.',
    ],
  },
  {
    version: '1.54.0',
    date: '2026-12-26',
    title: 'I consigli sui carichi si possono spegnere',
    items: [
      'Se non vuoi leggere "Pronto a salire" e "Fermo da 3 volte" prima di un esercizio, spegni "Consigli sui carichi" in Impostazioni, alla voce Carichi.',
      'Di base restano accesi, e sono solo consigli: i chili li cambi sempre tu.',
    ],
  },
  {
    version: '1.52.2',
    date: '2026-12-23',
    title: 'Il riscaldamento ci sta tutto anche sui telefoni piccoli',
    items: [
      'Sui telefoni piccoli, nelle serie di riscaldamento i chili, "Poi:", "Dischi" e "Salta riscaldamento" non si coprono più: si leggono e si toccano tutti.',
      'Registrando a mano, la stima della sessione tiene conto dei riscaldamenti che hai spento o cambiato, come nella pagina del giorno.',
      'Se hai spento il riscaldamento di un esercizio e lo riaccendi quando i muscoli sono già caldi, vale solo per quella sessione: la volta dopo resta spento.',
      'Gli esercizi senza peso si leggono in ripetizioni anche nello storico e nel grafico: "20 ripetizioni", mai più "0 kg × 20" o "Massimale stimato 0 kg".',
    ],
  },
  {
    version: '1.52.1',
    date: '2026-12-20',
    title: 'L\'ultima volta conta solo le sessioni col timer',
    items: [
      'Accanto alla durata stimata, "l\'ultima volta" guarda solo le sessioni fatte col timer: una registrata a mano ha un tempo stimato, non vero.',
      'Registrando a mano, la stima della sessione si calcola come nella pagina del giorno (riscaldamento e pause comprese) e si scrive allo stesso modo: "~55′".',
    ],
  },
  {
    version: '1.52.0',
    date: '2026-12-20',
    title: 'Quanto ci metti davvero, e quando un esercizio si è fermato',
    items: [
      'Nella pagina del giorno, accanto alla durata stimata, vedi quanto ci hai messo l\'ultima volta che l\'hai finita tutta: "~55′ · l\'ultima volta 48′".',
      'La stima parte dai chili che usi tu: il riscaldamento si calcola anche sugli esercizi senza chili sulla scheda, e non conta quelli che hai spento.',
      'Se un esercizio resta agli stessi chili per 3 volte e le ripetizioni non salgono, l\'anteprima te lo dice e ti propone come ripartire: scendere del 10% e risalire, o una serie in più. Non nelle settimane di scarico, né quando la scheda sta cambiando il carico.',
    ],
  },
  {
    version: '1.51.0',
    date: '2026-12-20',
    title: 'Durata vera delle sessioni, e il peso di partenza',
    items: [
      'La durata di una sessione la calcola l\'app dagli esercizi: serie, recuperi, il minuto del jumpset, il riscaldamento e la pausa prima di ogni esercizio. La scheda di Giovanni dice "~55′" dove prima c\'era "60–75′", la Casa A di Lead "~35′" invece di 25′.',
      'I recuperi del jumpset, nella pagina del giorno e nell\'anteprima, li scrive l\'app da quelli che tiene davvero: 1′ tra i due esercizi e 2′ dopo la coppia.',
      'Un esercizio con i manubri mai fatto e senza chili sulla scheda (le alzate laterali di Lead) chiede nell\'anteprima "Con che peso parti?": scegli i chili e vedi subito il riscaldamento e la prima serie.',
    ],
  },
  {
    version: '1.50.1',
    date: '2026-12-19',
    title: 'Numeri al centro, e ogni esercizio col suo colore',
    items: [
      'Ripetizioni e chili tornano al centro, con − e + subito accanto: su alcuni telefoni finivano spostati di lato e "zavorra" si tagliava.',
      'Il tempo del recupero ha le cifre dei timer, che non ballano mentre scendono.',
      'Ogni esercizio ha di nuovo il suo colore (pesca, menta, salvia, burro, lavanda): passando al successivo lo vedi subito.',
    ],
  },
  {
    version: '1.50.0',
    date: '2026-12-18',
    title: 'Esercizio in corso più chiaro',
    items: [
      'Durante la serie vedi in grande quello che conta: le ripetizioni e i chili, ognuno con il suo − e +. Il colore dice dove sei: giallo il riscaldamento, arancione la serie, verde il recupero.',
      'Le serie fatte e quelle che mancano sono una barra in alto, con i riscaldamenti più corti.',
      'Nel recupero c\'è il tempo in grande, la serie appena salvata (tocca la matita per correggerla) e una scheda "Dopo" con l\'esercizio, i chili e le ripetizioni che ti aspettano, anche nel jumpset.',
      'Anche il riscaldamento ha − e +: se cambi chili o ripetizioni, l\'app se lo ricorda e la prossima volta te lo ripropone così.',
    ],
  },
  {
    version: '1.49.0',
    date: '2026-12-18',
    title: 'Riscaldamento giusto sulle alzate e testi più chiari',
    items: [
      'Le alzate laterali tornano a proporre il riscaldamento dopo i piegamenti con i piedi rialzati: quelli lavorano il petto, non le spalle, e l\'app li scambiava per un esercizio di spalle.',
      'Un esercizio fatto senza chili ora dice "Volta scorsa: 12 · 12 · 10 ripetizioni", non più "0 kg × 12".',
      'Nella pagina del giorno la settimana e il blocco si leggono per intero anche sui telefoni piccoli: "Blocco 3 · Taper e test finale" non si taglia più.',
      'Con l\'account il salvataggio nel cloud pesa meno: la copia di sicurezza dei tuoi dati si fa una volta per allenamento, non a ogni serie.',
    ],
  },
  {
    version: '1.48.0',
    date: '2026-12-18',
    title: 'Aggiornamenti più leggeri, e una festa in arrivo',
    items: [
      'Quando arriva una nuova versione il telefono non riscarica più tutto: le librerie su cui è costruita l\'app restano, arriva solo il codice nuovo. Aggiornare è più veloce e consuma meno rete, e l\'app funziona sempre anche senza campo in falesia.',
      'Il giorno in cui compi un anno di allenamenti con l\'app (e poi due, tre…) ti aspetta una festa, con i numeri del tuo anno. Mai mentre ti alleni. 🎂',
    ],
  },
  {
    version: '1.47.0',
    date: '2026-12-17',
    title: 'Un minuto nel jumpset, niente riscaldamento a muscoli caldi',
    items: [
      'Nel jumpset ora c\'è un minuto di recupero anche tra il primo e il secondo esercizio: se non ti serve, tocca "Salta".',
      'Dopo le trazioni la lat machine o il rematore partono senza riscaldamento: gli stessi muscoli sono già caldi.',
      'Lo vedi nell\'anteprima, "Già caldo dopo…": se vuoi farlo lo stesso, riaccendi l\'interruttore.',
    ],
  },
  {
    version: '1.46.0',
    date: '2026-12-17',
    title: 'Dietro le quinte della beta',
    items: [
      'Le schede di ogni account e gli inviti alla beta ora si gestiscono dall\'app: le tue schede arrivano più in fretta.',
      'Per te non cambia nulla: continui ad allenarti come sempre.',
    ],
  },
  {
    version: '1.45.0',
    date: '2026-12-17',
    title: 'Le tue schede, appena entri',
    items: [
      'Con l\'account ritrovi le schede pensate per te: se il tuo PT ti ha dato la sua, l\'app si apre già in modalità PT con la tua scheda.',
      'In Impostazioni vedi solo le schede del tuo account; il programma caricato da file resta sempre disponibile.',
      'Senza account non cambia nulla: tutte le schede, come prima.',
    ],
  },
  {
    version: '1.44.0',
    date: '2026-12-17',
    title: 'I tuoi progressi al sicuro nel cloud (beta)',
    items: [
      'Con l\'invito alla beta entri con la tua email: ti arriva un codice di 6 cifre, niente password.',
      'Da lì sessioni, carichi, logbook e impostazioni si salvano da soli e li ritrovi su un altro telefono. Le foto delle misure restano sul telefono.',
      'Non ti serve? "Salta" e l\'app resta com\'è: puoi accedere quando vuoi da Impostazioni › Account.',
    ],
  },
  {
    version: '1.42.1',
    date: '2026-12-17',
    title: 'Tema notte: tutto leggibile',
    items: [
      'Di notte i gradi (Logbook, piramide, calendario, falesie), "+ Aggiungi", i numeri del riscaldamento e le celebrazioni dei record tornano chiari dentro il contorno scuro: niente più nero su nero.',
      'Di notte i bottoni arancio, verde acqua e giallo hanno di nuovo un bordo scuro ben visibile.',
      'Di notte, nel calendario di Progressi, i giorni con un allenamento hanno il numero scuro, e in Test la settimana scelta si legge sul giallo.',
    ],
  },
  {
    version: '1.42.0',
    date: '2026-12-17',
    title: 'Tutte le pagine con lo stile della Home',
    items: [
      'Timer, Progressi, Logbook e Impostazioni hanno il titolo grande come la Home, con l\'etichetta sopra.',
      'Riscaldamento, Test e Bilancio hanno in alto lo stesso tasto indietro e titolo centrato della pagina sessione.',
      'Anche i titoli di sezioni e finestre usano il font della Home.',
    ],
  },
  {
    version: '1.41.1',
    date: '2026-12-17',
    title: 'Il tema notte prende colore',
    items: [
      'Di notte le card del bilancio e "Pronto per iniziare?" hanno un bordo e un\'ombra colorati, lilla o giallo, al posto della fascia in alto.',
      'Durante l\'esercizio, di notte, dietro numero e clessidra si accendono raggi e un alone del colore dell\'esercizio, con i bordi dello schermo più scuri.',
      'La clessidra di notte ha un contorno scuro e netto.',
    ],
  },
  {
    version: '1.41.0',
    date: '2026-12-17',
    title: 'Arriva il tema notte',
    items: [
      'Nuovo tema notte: sfondi viola scuri e testo crema, per allenarti la sera o in sala senza lo schermo che abbaglia. Lo scegli in Impostazioni › Aspetto: Sistema (segue il telefono), Chiaro o Notte.',
      'Di notte, durante l\'esercizio, lo sfondo prende il colore dell\'esercizio solo in parte: numero, clessidra e pillole restano accesi.',
      'Tema chiaro: le scritte gialle su fondo chiaro diventano color oro scuro, finalmente leggibili.',
      'I poster da condividere restano quelli chiari, anche se li crei di notte.',
    ],
  },
  {
    version: '1.40.0',
    date: '2026-12-17',
    title: 'Ogni pagina parte dall\'inizio, e l\'app si apre più in fretta',
    items: [
      'Cambiando scheda dalla barra in basso la pagina nuova parte dall\'inizio, non più all\'altezza di quella di prima. Con "Indietro" la ritrovi dove l\'avevi lasciata.',
      'Esercizi senza chili segnati (manubri mai pesati, piegamenti senza zaino): a fine allenamento, nel bilancio, nei record di Progressi e nello storico leggi "12 ripetizioni", non più "0 kg × 12".',
      'L\'app si apre più in fretta: all\'avvio carica solo la Home, le altre pagine arrivano quando le apri. Restano tutte sul telefono, quindi funzionano anche senza rete.',
    ],
  },
  {
    version: '1.39.3',
    date: '2026-12-16',
    title: 'Il range delle ripetizioni riempie lo schermo',
    items: [
      'Il range delle ripetizioni ("10–12") ha le misure giuste per il nuovo carattere: in palestra è più grande e riempie lo schermo, ma resta dentro i margini anche sui telefoni più stretti.',
      'In pausa il timer si ferma sul secondo giusto, così "+30″" aggiunge esattamente 30 secondi a quelli che vedi.',
      'Dietro le quinte: aggiornati i pezzi su cui è costruita l\'app, con le ultime correzioni di sicurezza.',
    ],
  },
  {
    version: '1.39.2',
    date: '2026-12-16',
    title: 'La serie corretta resta, anche a fine recupero',
    items: [
      'Se il recupero finisce mentre correggi la serie, i numeri cambiati restano: la serie dopo parte da quelli, e il foglio non si riapre più da solo al recupero successivo.',
      'Jumpset: se durante il riscaldamento in coppia salti tutto il primo esercizio, il secondo fa il suo riscaldamento prima della serie 1.',
      'Manubri senza chili segnati: nel recupero leggi "Serie 1: 12 ripetizioni" e "Poi: serie 2 · 12 ripetizioni", non più "0 kg × 12".',
      'Con il lettore di schermo, il recupero dopo l\'ultimo riscaldamento dice "Riscaldamento fatto" invece di "Riscaldamento 4 di 3".',
    ],
  },
  {
    version: '1.39.1',
    date: '2026-12-15',
    title: 'Nuovo carattere per il timer',
    items: ['I secondi del timer e del riscaldamento sono in un carattere monospaziato corsivo: le cifre non ballano più mentre scorrono.'],
  },
  {
    version: '1.39.0',
    date: '2026-12-15',
    title: 'Correggi la serie mentre recuperi',
    items: [
      'Nel recupero tra le serie vedi quella appena fatta, "Serie 2: 80 kg × 8 ✎": toccala per correggere chili e ripetizioni. La serie dopo parte dai numeri giusti.',
      'Il recupero dice anche i chili della prossima serie, "Poi: serie 3 · 80 kg × 8", così carichi il bilanciere mentre aspetti.',
      'Se la volta scorsa hai chiuso tutte le serie in cima al range (12 · 12 · 12 su 10–12), l\'anteprima ti dice "Pronto a salire" e quanti chili provare.',
      'Una sessione cancellata non torna più da riprendere, e la scala del volo di una settimana passata segna i voli nel giorno di quella sessione.',
    ],
  },
  {
    version: '1.38.3',
    date: '2026-12-15',
    title: 'Nel jumpset ci si scalda in coppia',
    items: [
      'In un jumpset il riscaldamento segue il jumpset: una serie di riscaldamento delle trazioni, subito una delle spinte, poi il recupero, e così via. Finito, parti con la serie 1 di tutti e due.',
      'Ogni serie di riscaldamento mostra e dice il nome del suo esercizio, con i suoi chili.',
    ],
  },
  {
    version: '1.38.2',
    date: '2026-12-15',
    title: 'Note a sinistra, salta a destra',
    items: [
      'Nella barra in basso le note ora stanno a sinistra e il tasto ▶| per saltare a destra.',
      'Negli esercizi a tempo "Salta timer" ha la sua icona, ⏩, per non confondersi con ▶| che salta la serie.',
    ],
  },
  {
    version: '1.38.1',
    date: '2026-12-15',
    title: 'Niente più allenamenti chiusi per sbaglio',
    items: [
      'La × in alto, che esce dall\'allenamento, ora chiede conferma: le serie fatte restano salvate e dalla sessione riprendi con "Riprendi".',
      'Il tasto per saltare una serie o un esercizio, nella barra in basso, ora è ▶| e non più una seconda ×.',
      'Gli interruttori hanno il bordo e l\'ombra come il resto dell\'app.',
    ],
  },
  {
    version: '1.38.0',
    date: '2026-12-15',
    title: 'Il riscaldamento di ogni esercizio, già pronto',
    items: [
      'Quando inizi un esercizio con i pesi, prima della prima serie l\'app ti fa fare le serie di riscaldamento, calcolate sui chili della prima serie: per la lat machine a 90 kg, 50 kg × 6 e 70 kg × 3, poi parti con i 90. Ognuna con il suo recupero breve.',
      'Il riscaldamento dipende dall\'esercizio: tre serie su panca e stacchi, due sugli altri multiarticolari, una sola su alzate, curl e push down. Nelle trazioni zavorrate si parte a corpo libero.',
      'Se sei già caldo lo salti: con "Salta riscaldamento" per questa volta (il tasto ▶| salta anche solo la serie di riscaldamento che hai davanti), o con l\'interruttore nell\'anteprima dell\'esercizio, che resta spento anche le volte dopo.',
      'Le serie di riscaldamento non finiscono nel log: serie, volume e record contano solo quelle vere.',
    ],
  },
  {
    version: '1.37.0',
    date: '2026-12-15',
    title: 'Recuperi in minuti',
    items: [
      'I recuperi da un minuto in su ora contano in minuti: 2:30 invece di 150. Vale anche per "Inizia tra" prima dell\'esercizio dopo.',
      'Preferisci i secondi? In Impostazioni › Timer, "Recuperi in": Secondi.',
    ],
  },
  {
    version: '1.36.0',
    date: '2026-12-15',
    title: 'Salta una serie sola',
    items: [
      'Con la × durante una serie a ripetizioni ora scegli: "Solo questa serie" o "Tutto l\'esercizio". La serie saltata non viene registrata e non conta tra quelle fatte: 2 serie su 3 restano 2.',
    ],
  },
  {
    version: '1.35.0',
    date: '2026-12-14',
    title: 'La scala del volo e la piramide dei gradi',
    items: [
      'Nella sessione Lead, sotto "Voli", c\'è la scala del volo: ti dice da che livello volare oggi e perché. Con "Segna i voli" scrivi livello, quanti voli e l\'ansia più alta, e l\'app segue le regole del programma: sali dopo due sedute di fila con ansia fino a 3, torni indietro di un livello se supera 7.',
      'Nelle settimane di test i voli vanno anche nel test "Scala del volo". In Progressi trovi tutte le sedute, il livello della prossima e i gradini già fatti.',
      'Nel Logbook c\'è la piramide dei gradi: falesia, boulder e palestra separate, tutte le chiuse o solo a vista e flash. Sotto l\'obiettivo vedi quante vie ti servono per ogni grado e quante ne mancano; con ‹ › scegli un altro obiettivo.',
      'La piramide si condivide come immagine, come il bilancio.',
    ],
  },
  {
    version: '1.34.2',
    date: '2026-12-14',
    title: 'Più respiro in fondo alla sessione',
    items: [
      'Scorrendo fino in fondo a una sessione, "Fatta senza telefono?" e "Segna la sessione come completata" non stanno più attaccati alla barra con "Inizia allenamento": ora c\'è spazio sotto.',
    ],
  },
  {
    version: '1.34.1',
    date: '2026-12-14',
    title: 'Il bilancio conta solo le tue sessioni del programma',
    items: [
      'Le "Sessioni" del bilancio contano solo gli allenamenti del programma: le giornate in palestra col PT e quelle di un altro programma (come quello in viaggio) fatte nelle stesse settimane non si sommano più, nemmeno le più vecchie.',
      'Con il foglio "Condividi il bilancio" aperto il poster non si rifà più da capo: resta pronto da condividere o scaricare.',
    ],
  },
  {
    version: '1.34.0',
    date: '2026-12-14',
    title: 'La trave in % del peso corporeo, e il record festeggiato',
    items: [
      'In Progressi → "Trave" accanto ai chili c\'è la % del peso corporeo (PC) di quel giorno, e la linea segue la %: se perdi o prendi un paio di chili vedi lo stesso se sei più forte davvero.',
      'Quando a fine sessione hai appeso su una presa più di quanto avessi mai fatto, parte la festa del nuovo record, con un "Allez!". Anche se la sessione la registri a mano.',
      'Il ripristino del backup tiene anche i passi dei chili insoliti, come 1,5 o 3 kg.',
    ],
  },
  {
    version: '1.33.1',
    date: '2026-12-14',
    title: 'Registra a mano con il passo della tua presa',
    items: [
      'In "Registra a mano" il carico della trave si muove con il passo che hai scelto per quella presa (0,5, 1, 1,25 o 2,5 kg), non più sempre di un chilo.',
    ],
  },
  {
    version: '1.33.0',
    date: '2026-12-14',
    title: 'Il passo dei dischi che hai alla trave',
    items: [
      'In "Il carico di oggi" scegli il passo: 0,5, 1, 1,25 o 2,5 kg, come i dischi che metti sulla cintura. Ogni presa ricorda il suo.',
      'I carichi della trave ora mostrano anche i quarti di chilo: +3,75 kg resta +3,75, non diventa 3,8.',
    ],
  },
  {
    version: '1.32.0',
    date: '2026-12-14',
    title: 'Allenamento fatto senza telefono? Registralo dopo',
    items: [
      'In fondo a ogni sessione c\'è "Fatta senza telefono?": scegli il giorno (oggi, ieri, quello previsto o un altro) e segna com\'è andata. Parte dal programma e cambi solo quello che è andato diversamente: chili e ripetizioni serie per serie (la prima serie riempie le altre), carico e serie sulla trave, esercizi saltati.',
      'Conta come una sessione fatta col timer: la Home la spunta, i carichi vanno in Progressi e un nuovo record si festeggia. Tempo e minuti appesi sono stimati dalle serie.',
      'Una sessione già salvata si corregge allo stesso modo da "Modifica la sessione", anche spostandola a un altro giorno, oppure si elimina.',
      'In Home le frecce accanto alla settimana aprono quelle passate: le sessioni non fatte dicono "Da registrare?".',
    ],
  },
  {
    version: '1.31.0',
    date: '2026-12-11',
    title: 'Il carico vero sulla trave e il bilancio del programma',
    items: [
      'Sulla trave tocca il carico (quello con la matita), mentre ti posizioni o nel recupero: con "−1 / +1" segni i chili che appendi davvero quando non sono quelli della scheda. Il timer aspetta, la sessione li salva e "L\'ultima volta" li mostra.',
      'In Progressi c\'è "Trave": l\'ultimo carico di ogni presa, come è cambiato e la linea dei chili totali.',
      'Il bilancio del programma: test dal primo risultato all\'ultimo, carichi e trave dalla prima sessione alla migliore, sessioni, minuti appesi e grado massimo, più cosa riprendere a gennaio. Lo apri dalla Home nelle ultime due settimane o da Progressi, con il poster da condividere.',
      'Sui telefoni piccoli (come 320×568) la clessidra lascia il posto ai secondi, grandi.',
    ],
  },
  {
    version: '1.30.0',
    date: '2026-12-11',
    title: 'Chili e ripetizioni anche negli allenamenti di arrampicata',
    items: [
      'Trazioni zavorrate, curl, piegamenti, alzate e gli altri esercizi di forza dei programmi di arrampicata ora si segnano serie per serie: chili (la zavorra, sui piegamenti e le trazioni) e ripetizioni, come in palestra.',
      'La serie dopo e la volta dopo ripartono da quello che hai fatto. Dove il programma dice i chili (le trazioni a +8 kg) si parte da lì.',
      'In Progressi compare "Carichi": ultima sessione, grafico e record di ogni esercizio. Quelli della palestra restano nella modalità PT.',
    ],
  },
  {
    version: '1.29.0',
    date: '2026-12-10',
    title: 'La Home del PT diventa una scaletta',
    items: [
      'In alto il logo e il nome del tuo PT, con la settimana della scheda accanto.',
      '"Oggi tocca a" mostra la sessione come una scaletta: prima il riscaldamento, poi una riga per ogni jumpset (J1, J2…) con i due esercizi, poi gli esercizi singoli. Sotto, il bottone "Allenati".',
      'In "La settimana" la sessione di oggi ha l\'etichetta "Oggi". In fondo, in un solo riquadro, completati, streak e serie della settimana.',
    ],
  },
  {
    version: '1.28.0',
    date: '2026-12-10',
    title: 'Il logo di Giovanni, i carichi dall\'ultima volta e tante correzioni in palestra',
    items: [
      'I chili partono da quelli dell\'ultima volta (24 kg la settimana scorsa? 24 kg oggi). Se il PT ha alzato il carico nella scheda si parte dal nuovo, a meno che tu non fossi già oltre. Il passo da 2 kg dei manubri torna nel giro dei passi.',
      'Le barre in basso non vanno più a capo: "Riprendi · 2/7" perde il "2/7" se non c\'è spazio. Sistemati anche il correttore delle serie, il record che usciva dal riquadro, le ripetizioni "6–8" che andavano a capo e altri testi sui telefoni piccoli.',
      'Durante la serie aprire Info non cancella più chili e ripetizioni, saltare un esercizio durante il recupero non fa più partire un "Vai!" nel successivo, e un doppio tocco su "Fatto" non segna anche la serie dopo.',
      'In modalità PT contano solo le sessioni in palestra, non quelle di arrampicata, e la Home passa alla settimana nuova anche se resta aperta di notte. La scheda finita per errore alla settimana 38 (aveva preso la data dell\'arrampicata) riparte dalla tua prima sessione; con tante settimane il riquadro in Impostazioni si chiude.',
    ],
  },
  {
    version: '1.27.0',
    date: '2026-12-10',
    title: 'Range di ripetizioni, la scheda che continua e i progressi da palestra',
    items: [
      'Durante la serie il numero grande mostra il range della scheda, come lo scrive il PT (10–12): va bene qualsiasi numero di ripetizioni nel range. Anche la voce lo dice, "da dieci a dodici".',
      'Dopo la sesta settimana la scheda non si ferma più: le settimane continuano (7, 8…) e ripetono l\'ultima, finché non arriva quella nuova. Chiusa la sesta arriva "Progressione completata!".',
      'A fine allenamento, "Com\'è andata": per ogni esercizio la serie migliore di oggi, quella dell\'ultima volta, quanto è cambiata e i record.',
      'In Progressi: sessioni, serie, volume e record; i Carichi nell\'ordine della scheda, con A, B e C da scegliere. Tocca un esercizio per il grafico "Andamento": carico e massimale stimato, spiegati.',
    ],
  },
  {
    version: '1.26.0',
    date: '2026-12-09',
    title: 'Serie da correggere, settimane giuste, scheda che finisce',
    items: [
      'Una serie segnata male si corregge: in Progressi tocca un esercizio in "Carichi", poi la serie. Un errore (88 ripetizioni invece di 8) non resta più un record imbattibile.',
      '"Condividi settimana" e "Serie" contano la settimana della scheda, la stessa di "Settimana completata!": se hai iniziato di mercoledì, il riepilogo non perde più le sessioni del weekend.',
      'Scegliere la settimana in Impostazioni ora fa ripartire la scheda da lì, e la settimana dopo avanza da sola. Ogni programma ha la sua data di inizio, e dopo l\'ultima settimana arriva "Scheda finita!".',
      '"Nuovo record!" parte dal quarto giorno di un esercizio, non dopo 3 settimane: una prova di tanto tempo fa non basta più. E poi: la streak sopravvive a un giorno di riposo, i jumpset si spostano in coppia, "Fai questo" non fa più partire l\'esercizio da solo.',
    ],
  },
  {
    version: '1.25.3',
    date: '2026-12-09',
    title: 'Bottoni al loro posto su Android e nitidi su iPhone',
    items: [
      'Su Android i bottoni in basso tornano sopra la barra dei gesti: l\'aggiornamento per iPhone li aveva abbassati anche lì.',
      'Su iPhone, nelle pagine che scorrono, iOS sfuma quello che sta subito sotto l\'orologio: i bottoni in alto (indietro, modifica, audio) ora scendono un po\' e restano nitidi.',
    ],
  },
  {
    version: '1.25.2',
    date: '2026-12-09',
    title: 'Bottoni in basso al loro posto su iPhone, record più chiari',
    items: [
      'Su iPhone i bottoni in fondo all\'allenamento ("Serie fatta", "Inizia", la fine della sessione e i test) non restano più sospesi a metà: stanno appena sopra la barra della Home, come su Android.',
      'Lo stesso per i fogli che salgono dal basso, come il calendario, le misure e i dischi. E in alto, durante l\'allenamento, i bottoni salgono sotto l\'orologio senza la fascia vuota.',
      '"Nuovo record!" scrive i chili con l\'unità (44kg×14) e arriva dopo 3 settimane che fai quell\'esercizio: all\'inizio i carichi si stanno ancora trovando e ogni serie sarebbe un record.',
    ],
  },
  {
    version: '1.25.1',
    date: '2026-12-09',
    title: 'Su iPhone la barra in basso e l\'intestazione tornano al loro posto',
    items: [
      'Su iPhone, con l\'app aggiunta alla schermata Home, la barra in basso scende vicino al bordo come su Android e non resta più sospesa a metà.',
      'Il sole dell\'intestazione sfuma sotto l\'orologio e la batteria invece di sembrare tagliato.',
      'Su iPhone, nel Riscaldamento e nei Test il titolo in alto non finisce più sotto l\'orologio mentre scorri.',
    ],
  },
  {
    version: '1.25.0',
    date: '2026-12-09',
    title: 'Jumpset veri, chili al grammo e una home da palestra',
    items: [
      'Jumpset come in sala: finita la serie di trazioni parte subito quella di spinte, senza pausa, e il recupero arriva dopo la coppia.',
      'Il passo dei chili si cambia toccandolo sotto il numero (0,5 · 1 · 1,25 · 2,5 · 5) e l\'app lo ricorda per ogni esercizio. Tieni premuto − o + per salire veloce.',
      'Riscaldamento veloce da 5–7 minuti: scaldati, un giro di mobilità e due serie di avvicinamento.',
      'Nuova home in modalità PT: la scheda che tocca oggi in grande, con i suoi esercizi, e la settimana A, B, C in una riga, ognuna col suo colore.',
    ],
  },
  {
    version: '1.24.0',
    date: '2026-12-09',
    title: 'Record, misure, dischi e la settimana da mandare al PT',
    items: [
      'Quando una serie batte il tuo meglio (massimale stimato o più chili a quelle ripetizioni) parte "Nuovo record!". In Progressi › Carichi trovi tutti i tuoi record.',
      'In Progressi c\'è "Corpo": segna peso, braccio, petto, vita, fianchi e coscia, con una foto se vuoi, e vedi come cambiano. "Condividi settimana" crea un\'immagine con sessioni, miglior serie, record e peso da mandare a Giovanni.',
      'Su panca e stacchi il tasto "Dischi" ti dice quali dischi mettere per lato. Bilanciere e dischi della tua palestra si scelgono in Impostazioni.',
      'Dropset e rest-pause: dopo la serie l\'app ti guida con un timer breve e segni chili e ripetizioni di ogni drop o mini-serie.',
    ],
  },
  {
    version: '1.23.0',
    date: '2026-12-09',
    title: 'Modalità Giovanni Chiurazzi PT: la sala pesi con il log dei carichi',
    items: [
      'In Impostazioni accendi "Giovanni Chiurazzi PT": l\'app diventa quella del personal trainer, con la Scheda Ottobre (A, B e C quando vuoi) e senza le pagine d\'arrampicata. La spegni e torna tutto com\'era.',
      'Dopo ogni serie segni kg e ripetizioni, già compilati con il carico della scheda: prima di ogni esercizio vedi com\'è andata la volta scorsa.',
      'I jumpset si alternano da soli: una serie di trazioni, recupero, una di spinte, e così via. Dove la scheda dà due scelte (stacchi oppure hyperextension) scegli nell\'anteprima.',
      'In Progressi la sezione Carichi mostra per ogni esercizio l\'ultima sessione, la serie migliore e l\'andamento. Il backup salva anche i carichi e la modalità PT.',
    ],
  },
  {
    version: '1.22.1',
    date: '2026-12-08',
    title: 'Il conto alla rovescia tra un esercizio e l\'altro non si ferma più',
    items: [
      'Il conto alla rovescia "Inizia tra" prima dell\'esercizio successivo continua a scorrere anche se blocchi il telefono o cambi app: quando torni segna il tempo giusto, e se è già finito l\'esercizio parte subito.',
    ],
  },
  {
    version: '1.22.0',
    date: '2026-12-08',
    title: 'Com\'è andata l\'ultima volta, e i test con il timer',
    items: [
      'Prima di ogni esercizio una riga ti dice com\'è andata l\'ultima volta: il carico (quanto hai tolto o aggiunto), le serie fatte su quelle previste, come ti sentivi a fine sessione e quanti giorni fa. Vale dalle sessioni che fai da oggi.',
      'Nei Test, sotto i test con il carico (il CR), c\'è "Fai il test guidato": scegli il carico totale, la voce ti dà "Preparati!" per 3 secondi, poi "Vai!" e il timer della sospensione.',
      'A fine sospensione l\'app ti chiede "Tenuto?". Con Sì il carico diventa il risultato e i carichi del programma si aggiornano come quando lo scrivi a mano. Con No ti propone di riprovare con meno carico. Puoi sempre scrivere il risultato a mano.',
    ],
  },
  {
    version: '1.21.1',
    date: '2026-12-08',
    title: 'Aggiornamento tecnico',
    items: ['Controlli interni più solidi, nessun cambiamento nell\'allenamento.'],
  },
  {
    version: '1.21.0',
    date: '2026-12-08',
    title: 'Falesie a portata di dito e i tuoi preset nel timer',
    items: [
      'Quando aggiungi una via, sotto "Luogo" trovi le ultime falesie dove hai scalato: toccane una e il campo si riempie. Se oggi hai già segnato una via, la falesia è già scritta.',
      'Il timer ricorda le ultime ripetizioni e i secondi che hai usato, anche dopo aver chiuso l\'app.',
      'Con "Salva preset" il tuo timer (per esempio "6×10/50") finisce accanto ai preset fissi. La × nell\'angolo lo toglie. Timer e preset sono anche nel backup.',
      'In Home la scheda "Pronto per iniziare?" ha lo stesso stile poster del resto della pagina.',
    ],
  },
  {
    version: '1.20.0',
    date: '2026-12-08',
    title: 'Quanto hai appeso questa settimana, e un backup che non dimentica niente',
    items: [
      'In Home, accanto a Completati, Streak e Settimana, c\'è "Appeso": il tempo passato appeso alle prese nelle sessioni finite questa settimana. Riparte da zero ogni lunedì.',
      'Il backup ora salva anche le impostazioni: programma attivo, settimana, countdown, suoni, voce, vibrazione e volume. Se ripristini un backup vecchio, le tue impostazioni restano come sono.',
      'Chi si allena a Natale, invece di restare a tavola, a fine sessione troverà una piccola sorpresa. 🎁',
    ],
  },
  {
    version: '1.19.0',
    date: '2026-12-08',
    title: 'Quanto sei stato appeso, e un\'app più leggera',
    items: [
      'A fine allenamento c\'è "Appeso": il tempo passato davvero appeso alle prese (o in tenuta). Recuperi, "Preparati", pause e serie a ripetizioni non contano; se salti un timer conta solo quello che hai fatto.',
      'I riquadri di fine allenamento ora sono due per due: anche una sessione lunga ("45:20") si legge intera sui telefoni piccoli.',
      'L\'app si apre più in fretta: scarica solo il programma che stai seguendo. Gli altri sono già sul telefono, quindi puoi cambiare programma anche senza rete.',
    ],
  },
  {
    version: '1.18.2',
    date: '2026-12-08',
    title: 'Note al posto giusto, telefoni piccoli e falesie con i settori: ora arrivano davvero',
    items: [
      'Sistemato un intoppo che bloccava l\'aggiornamento: le novità della 1.18.1 qui sotto arrivano adesso sul tuo telefono.',
    ],
  },
  {
    version: '1.18.1',
    date: '2026-12-08',
    title: 'Note al posto giusto, telefoni piccoli e falesie con i settori',
    items: [
      'Se un esercizio finisce mentre scrivi una nota, la scheda resta aperta e la nota va a quell\'esercizio. Quello dopo parte con le note vuote, e Esc chiude solo le note.',
      'Sui telefoni da 320 punti (iPhone SE prima serie) la clessidra si vede, "Salta timer" risponde al tocco e i bottoni in basso stanno tutti interi.',
      'Nel logbook i settori non dividono più una falesia: "cerchiara - settore 1", "Cerchiara settore 2" e "CERCHIARA – Sett. 3" sono tutte "Cerchiara". Sulla via resta scritto il settore.',
      'Le date del logbook e il conto delle vie del mese sono giusti anche se sei dall\'altra parte dell\'oceano.',
    ],
  },
  {
    version: '1.18.0',
    date: '2026-12-04',
    title: 'L\'ultima nota sempre in vista, e le tue falesie nel logbook',
    items: [
      'Prima di ogni esercizio, sotto il nome, trovi l\'ultima nota che hai scritto con la sua data: "12 nov · presa scivolosa, più magnesite". Toccala per leggerle tutte.',
      'La stessa nota la vedi anche nella scheda info durante l\'allenamento, a timer in pausa.',
      'Nel logbook c\'è "Le mie falesie": tocca una falesia per vedere solo le vie fatte lì, insieme a stile e tipo di salita.',
      'Ogni falesia ha la sua scheda: quante vie hai chiuso e quanti progetti hai aperti, il grado più duro passato, l\'ultima visita e come le hai salite.',
    ],
  },
  {
    version: '1.17.0',
    date: '2026-12-04',
    title: 'Trenta secondi in più tra un esercizio e l\'altro, e i tuoi dati al sicuro',
    items: [
      'Tra un esercizio e l\'altro, accanto a "Inizia tra", c\'è il "+30″": ogni tocco ti dà trenta secondi in più per sistemare la trave o bere un sorso, e la voce te lo conferma.',
      'La barra in basso si legge tutta: "Impostazioni" non è più tagliata, anche sui telefoni piccoli.',
      'L\'app chiede al browser di non cancellare mai allenamenti e logbook. In Impostazioni › Dati vedi "Dati protetti ✓", oppure il consiglio di fare un backup ogni tanto.',
    ],
  },
  {
    version: '1.16.0',
    date: '2026-12-04',
    title: 'Una voce che ti allena davvero',
    items: [
      'A fine esercizio la voce ti dice cosa viene dopo: "Prossimo: trave semi-arcuata 20 millimetri. Togli un chilo e mezzo. Cinque serie da dieci secondi."',
      'Senti quando stringere i denti: "Ultima serie, vai!", "Ultima ripetizione, vai!", e "Ultima, vai!" sull\'ultimissima.',
      'Il riposo dice quanto dura: "Riposo, un minuto e mezzo", "Riposo, due minuti".',
      'Voce più naturale e meno di fretta: si sceglie da sola la migliore in italiano, e la vedi in Impostazioni sotto "Voce". "Allez" ora si dice "Alé", e chili e gradi si leggono come li diresti tu.',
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
