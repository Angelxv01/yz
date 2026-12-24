# Backup e ripristino

Il Core esporta nel [backup unico](backup-unico.md) tutti i record salvati, anche fuori dai risultati visibili. Il JSON è in chiaro e va custodito in un luogo sicuro. Il controllo SHA-256 rileva alterazioni accidentali e non autentica il mittente.

Prima di scrivere, il Core verifica formato, plugin, versione, integrità e record. L’anteprima conta aggiunte, voci già presenti e conflitti. In Ricordi, **Importa backup** controlla il contenuto delle voci con ID già occupato. Se il contenuto è già presente lo salta, altrimenti crea una copia con nuovo ID. A parità di contenuto, ID nuovi restano voci distinte.

La conferma applica il piano in una transazione per archivio. Ricordi permette anche di [unire i backup](merge-backup.md). EPUB usa le [regole per i progressi](epub-progressi.md). Se nel frattempo cambia l’archivio, occorre ripetere l’anteprima.
