# YZ Playground

[Decisioni approvate e obiettivi prestazionali](docs/overview.md)

## Sviluppo

Con Node.js 24 e pnpm 11 eseguire dalla radice del progetto

```sh
pnpm install --frozen-lockfile
pnpm check
pnpm test
```

## Esempio di integrazione web

```ts
import { createCore } from './packages/core/index.ts'
import { openStorage } from './packages/storage/index.ts'
import ricordi from './plugins/ricordi/index.ts'

const core = createCore(openStorage)
const openDiary = core.register(ricordi)
const session = await openDiary()
try {
  await session.api.create({ text: 'Prima pagina' })
  const results = await session.api.list('pagina')
} finally {
  session.close()
}
```

Avviare la Sandbox con `pnpm dev` o generare `dist/YZ-Sandbox.html` con `pnpm build`. Il file autonomo include tutto il codice del plugin. La Sandbox usa il salvataggio manuale. Ogni creazione o sostituzione salva subito su IndexedDB. La futura interfaccia gestirà il salvataggio durante la digitazione. Le date sono memorizzate in UTC. La ricerca scorre titolo e testo in ordine di data, con pagine da 50 risultati per impostazione predefinita.

I test usano IndexedDB simulato. Il test manuale in Chromium via HTTP copre le funzioni del diario. Restano da misurare le prestazioni. Il contratto iniziale di archiviazione copre record testuali datati. I permessi verificano l'accesso al servizio del Core e non costituiscono isolamento di sicurezza per codice esterno. PWA e applicazioni native sono previste nelle fasi successive.

## Backup di Ricordi

Nella Home, in **Backup unico di YZ**, scegli **Importa backup** per tenere copie dei conflitti oppure **Unisci backup** per conservare la versione più recente di ogni ricordo. Controlla l’anteprima e conferma. L’unione aggiunge anche i ricordi presenti solo nel file, compresi quelli eliminati dal dispositivo.

Puoi importare i vecchi file versione 1 e 2. Se le date di modifica coincidono o ne manca una, l’unione mantiene la versione locale.

## Lettore EPUB

Scegli **Apri EPUB** e seleziona o trascina un libro senza DRM. Il lettore mostra una sezione alla volta con testo ridimensionabile, immagini e collegamenti interni. Identifica il file tramite SHA-256 e salva automaticamente i progressi in IndexedDB. Il libro resta sul dispositivo. Per trasferire le posizioni, esporta il JSON dalla Home e scegli **Unisci backup** nella Home del dispositivo di destinazione. Seleziona EPUB. Controlla l’anteprima e conferma l’unione. Per ogni libro prevale la posizione salvata più di recente. A parità di data resta la versione locale. Riapri una copia identica del file, anche rinominata.

Seleziona del testo e scegli **Sottolinea** oppure **+ Nota**. Tocca una sottolineatura per leggere le note, aggiungerne altre o eliminare la sottolineatura con tutte le sue note. Il backup JSON include anche le note e le citazioni in chiaro. In caso di conflitto, per ciascuna sezione prevale l’intero gruppo di annotazioni più recente.

## Backup di Tracker

Nella Home, in **Backup unico di YZ**, scegli **Unisci backup** e controlla l’anteprima. Per ogni fiore conta l’ultima modifica, anche quando togli una spunta. Gli aggiornamenti del catalogo vengono confrontati separatamente. A parità di data resta la versione locale.

## Fitness

Apri **Fitness → Gestisci sessioni** e scegli se cambiare il [programma](docs/decisioni/fitness-sessioni.md) da un lunedì in poi o personalizzare [una sola settimana](docs/decisioni/fitness-storico.md). Per le modifiche alla singola scheda usa **Salva settimana**. Il [backup di Fitness](docs/decisioni/merge-backup-fitness.md) contiene programmi, sessioni e misure in chiaro.

## Backup unico di YZ

Dalla Home scegli **Backup unico di YZ → Esporta backup**. Il JSON in chiaro include Ricordi, progressi e annotazioni EPUB, spunte e aggiornamenti del catalogo Tracker, schede e programmi Fitness di tutte le settimane. Conservalo al sicuro insieme a una copia separata dei libri.

Scegli **Importa backup** o **Unisci backup** e controlla l’anteprima. Tutti i plugin nel file sono preselezionati. Deseleziona quelli da lasciare invariati e conferma. Per Ricordi, Importa crea copie dei conflitti e Unisci conserva la modifica più recente. Gli altri plugin applicano le proprie regole di unione. Puoi importare anche i JSON dei singoli plugin. Se il ripristino si interrompe dopo aver aggiornato un archivio, puoi [ripetere l’importazione](docs/decisioni/backup-unico.md).
