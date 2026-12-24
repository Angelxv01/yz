# Progressi di lettura EPUB

Il lettore riconosce i file dal contenuto tramite SHA-256. Salva in IndexedDB titolo, autore, sezione, posizione nel testo, fine sezione, percentuale stimata e data dell’ultima lettura. Alla riapertura dello stesso file riprende la lettura anche se il nome è cambiato.

La stima pesa le sezioni in base alla lunghezza del testo. Quando il fondo della sezione è visibile, la sezione conta come completata. La stima è meno precisa per libri illustrati.

I progressi si esportano nel [backup unico](backup-unico.md). Il backup esclude i libri. Il plugin verifica i dati e mantiene la posizione più recente per ciascuna impronta dopo la conferma del ripristino.

Il ripristino usa il primo carattere visibile salvato anche a fine sezione. L’indicatore di fine sezione serve alla stima della percentuale. Se la nuova finestra mostra più righe di quelle rimaste, il punto può comparire più in basso nella vista. La sola riapertura e chiusura conserva la posizione e la data precedenti.
