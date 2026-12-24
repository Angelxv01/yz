# Backup unico

Dalla Home si esportano i dati di tutti i plugin con archivio locale in un solo JSON versione 3. Ogni sezione identifica il plugin e contiene tutti i suoi record. Il controllo SHA-256 copre il file di dati nel suo insieme. Il file è in chiaro e va custodito in un luogo sicuro. Gli EPUB originali restano esclusi.

L’importazione accetta anche i JSON versione 1 e 2 dei singoli plugin. Mostra un’anteprima per ciascun archivio incluso e richiede una sola conferma. Per [Ricordi](backup.md) Importa crea copie dei conflitti e [Unisci](merge-backup.md) conserva la modifica più recente. Per [EPUB](merge-backup-epub.md), [Tracker](merge-backup-tracker.md) e [Fitness](merge-backup-fitness.md) valgono le rispettive regole di unione. I comandi sono disponibili solo nella Home con [ripristino selettivo](ripristino-selettivo.md). Un plugin sconosciuto o ripetuto invalida il file.

Il Core ricontrolla gli archivi selezionati prima di scrivere. Ogni database IndexedDB ha una propria transazione. Se una scrittura fallisce dopo il completamento di un altro archivio, l’interfaccia segnala il ripristino parziale. Per completarlo, risolvi il problema e importa di nuovo lo stesso file. Le voci già ripristinate vengono riconosciute.
