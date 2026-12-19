# Core e plugin

Il Core registra i plugin e offre servizi condivisi attraverso il Plugin SDK. Logica e dati restano indipendenti da Svelte e dalla piattaforma. Ogni manifesto dichiara identità, versione e permessi. La prima versione include solo plugin fidati. Il controllo dei permessi non isola codice esterno.

La Home legge i manifesti e attiva il plugin su richiesta. Alla chiusura si rilasciano connessioni e risorse. Nessuna attività in background per impostazione predefinita. Il runtime può mantenere moduli in cache. Il file HTML autonomo include il codice in un unico pacchetto.
