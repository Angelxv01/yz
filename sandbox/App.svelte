<script lang="ts">
  import fitness from '../plugins/fitness/index.ts'
  import Fitness from './Fitness.svelte'
  import tracker from '../plugins/tracker/index.ts'
  import Tracker from './Tracker.svelte'
  import Flower from './Flower.svelte'
  import epub from '../plugins/epub/index.ts'
  import Reader from './Reader.svelte'
  import { drawLandscape } from './landscape.ts'
  import Backup from './Backup.svelte'
  import { createCore } from '../packages/core/index.ts'
  import { openStorage } from '../packages/storage/index.ts'
  import ricordi from '../plugins/ricordi/index.ts'
  import type { RecordData } from '../packages/plugin-sdk/index.ts'

  const core = createCore(openStorage)
  const open = core.register(ricordi)
  const openReader = core.register(epub)
  let reader = $state.raw<Awaited<ReturnType<typeof openReader>>>()
  const openTracker = core.register(tracker)
  let album = $state.raw<Awaited<ReturnType<typeof openTracker>>>()
  const openFitness = core.register(fitness)
  let journal = $state.raw<Awaited<ReturnType<typeof openFitness>>>()
  const [plugin, readerPlugin, trackerPlugin] = core.list()
  let session = $state.raw<Awaited<ReturnType<typeof open>>>()
  let rows = $state<RecordData[]>([])
  let query = $state(''), limit = $state(20)
  let editing = $state(''), title = $state(''), body = $state(''), date = $state('')
  let status = $state('Nessuna operazione'), error = $state(''), busy = $state(false)
  let revision = 0

  function local(d: Date) {
    return new Date(+d - d.getTimezoneOffset()*60000).toISOString().slice(0,16)
  }
  function select(row?: RecordData) {
    editing = row?.id ?? ''
    title = row?.title ?? ''
    body = row?.text ?? ''
    date = local(row ? new Date(row.date) : new Date())
    error = ''
  }
  function report(action: string, start: number) {
    status = action + ' · ' + (performance.now()-start).toFixed(1) + ' ms'
  }
  async function refresh(measure = false) {
    if (!session) return
    const id = ++revision, start = performance.now()
    try {
      const result = await session.api.list(query,limit+1)
      if (id !== revision) return
      rows = result
      if (measure) report('Ricerca',start)
    } catch {
      if (id === revision) error = 'Lettura non riuscita. Riprova.'
    }
  }
  async function run(action: string, task: () => Promise<void>) {
    if (busy) return
    busy = true
    error = ''
    const start = performance.now()
    try {
      await task()
      report(action,start)
      await refresh()
    } catch {
      error = action + ' non riuscita. Verifica che il browser consenta il salvataggio locale.'
    } finally { busy = false }
  }
  function save() {
    run(editing ? 'Modifica' : 'Creazione', async () => {
      const draft = {title,text:body,date:new Date(date)}
      if (editing) await session!.api.replace(editing,draft)
      else await session!.api.create(draft)
      query = ''
      limit = 20
      select()
    })
  }
</script>

<header><b>YZ</b> Playground <small>Sandbox</small></header>
<main>
{#if journal}
  <Fitness session={journal} close={() => { journal?.close(); journal = undefined; status = 'Fitness chiuso' }} />
{:else if album}
  <Tracker session={album} close={() => { album?.close(); album = undefined; status = 'Tracker chiuso' }} />
{:else if reader}
  <Reader api={reader.api} backup={reader.backup} close={() => { reader?.close(); reader = undefined; status = 'Lettore chiuso' }} />
{:else if !session}
  <h1>Plugin disponibili</h1>
  <div class="plugins">
  <article>
    <div class="art" aria-hidden="true"><div class="book"><i></i>✳</div></div>
    <div><small>Diario personale</small>
      <h2>{plugin.name}</h2>
      <p>Scrivi un pensiero e ritrovalo per data o parola chiave.</p>
      <button disabled={busy} onclick={() => run('Apertura', async () => {session = await open(); select()})}>Apri Ricordi　↗</button>
    </div>
  </article>
  <article>
    <div class="art scenery" aria-hidden="true"><canvas width="1260" height="492" use:drawLandscape></canvas></div>
    <div><small>Lettore di libri</small>
      <h2>{readerPlugin.name}</h2>
      <p>Apri un libro dal dispositivo e leggilo capitolo per capitolo.</p>
      <button disabled={busy} onclick={() => run('Apertura', async () => { reader = await openReader() })}>Apri EPUB　↗</button>
    </div>
  </article>
  <article>
    <div class="art garden" aria-hidden="true">
      <Flower name="粉月季" color="粉色"/><Flower name="黄向日葵" color="黄色"/><Flower name="白冰凌花" color="白色"/>
    </div>
    <div><small>Petit Planet · 星布谷地</small>
      <h2>{trackerPlugin.name}</h2>
      <p>Spunta i fiori che hai e scopri gli incroci che ti mancano.</p>
      <button disabled={busy} onclick={() => run('Apertura', async () => { album = await openTracker() })}>Apri Tracker　↗</button>
    </div>
  </article>
  <article>
    <div class="art" aria-hidden="true">
      <svg viewBox="0 0 180 140" width="180" fill="none" stroke="#164d40" stroke-width="14" stroke-linecap="round">
        <path d="M32 114V86M71 114V61M110 114V73M149 114V28"/>
        <path d="M32 59L71 34L110 46L135 18" stroke="#d67b48" stroke-width="5"/>
      </svg>
    </div>
    <div><small>Diario settimanale</small>
      <h2>{fitness.manifest.name}</h2>
      <p>Registra misure e allenamenti. Copia o stampa il report della settimana.</p>
      <button disabled={busy} onclick={() => run('Apertura', async () => { journal = await openFitness() })}>Apri Fitness　↗</button>
    </div>
  </article>
  </div>
{:else}
  <div class="line"><h1>Ricordi</h1>
    <button class="light" disabled={busy} onclick={() => {
      if (body || title) if (!confirm('Chiudere e scartare le modifiche non salvate?')) return
      const start = performance.now()
      revision++
      session?.close()
      session = undefined
      rows = []
      query = ''
      limit = 20
      select()
      report('Chiusura',start)
    }}>Chiudi plugin ×</button>
  </div>
  <Backup plugin="Ricordi" backup={session.backup} {editing} disabled={busy} restored={() => {query = ""; limit = 20; refresh()}} />
  <section>
    <form onsubmit={e => {e.preventDefault(); save()}}>
      <fieldset disabled={busy}>
        <h3>{editing ? 'Modifica ricordo' : 'Nuovo ricordo'}</h3>
        <input aria-label="Titolo" placeholder="Titolo (facoltativo)" bind:value={title}>
        <input aria-label="Data e ora" type="datetime-local" required bind:value={date}>
        <textarea aria-label="Testo" placeholder="Cosa vuoi ricordare?" required bind:value={body}></textarea>
        <div class="line">
          <button disabled={!body.trim()}>{editing ? 'Salva modifiche' : 'Salva ricordo'}</button>
          {#if editing}<button type="button" class="light" onclick={() => select()}>Annulla</button>{/if}
        </div>
      </fieldset>
    </form>
    <div>
      <h3>Archivio</h3>
      <input type="search" placeholder="Cerca nei ricordi" disabled={busy} value={query} oninput={e => {query=e.currentTarget.value; limit=20; refresh(true)}}>
      {#each rows.slice(0,limit) as row (row.id)}
        <div class="entry">
          <time>{new Date(row.date).toLocaleString('it-IT',{dateStyle:'medium',timeStyle:'short'})}</time>
          <strong>{row.title}</strong><p>{row.text}</p>
          <button class="light" disabled={busy} onclick={() => {
            if ((body || title) && !confirm('Scartare le modifiche non salvate?')) return
            select(row)
            document.querySelector('textarea')?.focus()
          }}>Modifica</button>
          <button class="light danger" disabled={busy} onclick={() => {
            if (confirm('Eliminare definitivamente questo ricordo?')) run('Eliminazione',async () => {
              await session!.api.remove(row.id)
              if (editing === row.id) select()
            })
          }}>Elimina</button>
        </div>
      {:else}<p>{query ? 'Nessun risultato.' : 'Qui troverai i ricordi salvati.'}</p>{/each}
      {#if rows.length > limit}<button onclick={() => {limit+=20; refresh(true)}}>Mostra altri</button>{/if}
    </div>
  </section>
{/if}
{#if error}<p role="alert">{error}</p>{/if}
{#if !reader && !album && !journal}<footer><span>●　Dati locali su questo browser</span><output>{status}</output></footer>{/if}
</main>
