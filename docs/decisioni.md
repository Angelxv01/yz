# YZ Playground — Decisioni approvate

- La prima Home sarà un contenitore minimale che apre un'applicazione a schermo intero (opzione D). Il layout potrà evolvere senza cambiare i plugin. Grafica e progettazione dello Store sono rinviate.
- Il Core espone servizi condivisi attraverso un SDK. Logica e dati dei plugin restano indipendenti da Svelte e dalla piattaforma. Ogni plugin dichiara identità, versione e permessi in un manifesto. Inizialmente distribuiamo solo plugin inclusi e fidati.
- All'avvio si leggono i manifesti. Il codice viene caricato su richiesta. Alla chiusura si rilasciano connessioni e risorse. Nessuna attività in background predefinita. Il runtime può mantenere i moduli in cache.
- Architettura local-first. Avvio e funzioni locali devono funzionare offline. Ogni plugin dispone di uno spazio dati separato.
- Monorepo pnpm, TypeScript, Vite, Svelte 5 e CSS nativo con variabili. Web PWA con IndexedDB. Desktop e mobile con Tauri 2, Rust e SQLite.
- Prestazioni e leggerezza guidano la scelta delle dipendenze. Caricamento progressivo, indici e operazioni intensive fuori dal thread grafico.
- Ricordi è il primo plugin. Il diario prevede titolo facoltativo, testo, data e ora, modifica, cancellazione, ordine dal più recente, ricerca e salvataggio automatico locale.

## Obiettivi da misurare

| Misura | Obiettivo |
| --- | --- |
| Avvio desktop a freddo | < 1 s |
| Apertura plugin leggero | < 100 ms |
| Salvataggio locale | < 50 ms |
| Ricerca su 10.000 ricordi | < 100 ms |
| Fluidità | 60 fps |
| RAM desktop a riposo | < 100 MB |

Prima di dichiarare raggiunti gli obiettivi occorre fissare dispositivi di riferimento, sistema operativo, versione WebView e dataset, quindi misurare build di produzione.
