# Progressi di lettura EPUB

Il lettore riconosce i file dal contenuto tramite SHA-256. Salva in IndexedDB titolo, autore, sezione, posizione nel testo, fine sezione, percentuale stimata e data dell’ultima lettura. Alla riapertura dello stesso file riprende la lettura anche se il nome è cambiato.

La stima pesa le sezioni in base alla lunghezza del testo. Quando il fondo della sezione è visibile, la sezione conta come completata. La stima è meno precisa per libri illustrati.

Il Core esporta i progressi in un JSON separato da Ricordi. Il backup esclude i libri. Il plugin verifica i dati e mantiene la posizione più recente per ciascuna impronta dopo la conferma del ripristino.
