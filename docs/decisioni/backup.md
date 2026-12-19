# Backup e ripristino

Il Core esporta per plugin tutti i record salvati, anche fuori dai risultati visibili. Il JSON versione 1 è in chiaro e va custodito in un luogo sicuro. Il controllo SHA-256 rileva alterazioni accidentali e non autentica il mittente.

Prima di scrivere, il Core verifica formato, plugin, versione, integrità e record. L’anteprima conta aggiunte, voci già presenti e conflitti. Per ID già occupati, se il contenuto è già presente lo salta, altrimenti crea una copia con nuovo ID. A parità di contenuto, ID nuovi restano voci distinte.

La conferma aggiunge le voci in una sola transazione senza sovrascrivere quelle locali. Se nel frattempo cambia l’archivio, occorre ripetere l’anteprima.
