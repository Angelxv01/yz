<script lang="ts">
  import type { createUnifiedBackup } from '../packages/core/backup.ts'
  type Backup = ReturnType<typeof createUnifiedBackup>
  let { backup, busy = $bindable(false) }: { backup: Backup, busy: boolean } = $props()
  let plan = $state.raw<Awaited<ReturnType<Backup['preview']>>>()
  let message = $state('')
  let selected = $state<string[]>([])
  let action: 'import' | 'merge' = 'import'
  let input: HTMLInputElement

  async function perform(task: () => Promise<void>) {
    busy = true
    message = ''
    try { await task() }
    catch (error) {
      plan = undefined
      message = error instanceof Error ? error.message : 'Operazione non riuscita.'
    } finally { busy = false }
  }
  function download() {
    perform(async () => {
      const blob = new Blob([await backup.exportJSON()], {type:'application/json'})
      const link = document.createElement('a')
      link.href = URL.createObjectURL(blob)
      link.download = 'YZ-' + new Date().toISOString().replaceAll(':','-') + '.json'
      link.click()
      setTimeout(() => URL.revokeObjectURL(link.href), 60000)
      message = 'Backup preparato. Verifica il file nei download.'
    })
  }
  function choose(mode: typeof action) {
    action = mode
    input.click()
  }
  function read() {
    const file = input.files?.[0]
    input.value = ''
    if (!file) return
    plan = undefined
    perform(async () => {
      plan = await backup.preview(await file.text(), action)
      selected = plan.summaries.map(entry => entry.plugin)
    })
  }
  function restore() {
    const preview = plan
    if (!preview || !selected.length) return
    perform(async () => {
      await preview.confirm(selected)
      plan = undefined
      message = preview.mode === 'merge' ? 'Unione completata.' : 'Ripristino completato.'
    })
  }
</script>

<details>
  <summary>Backup unico di YZ</summary>
  <p>Un solo JSON per tutti i ricordi, i progressi EPUB, le sottolineature, le note e le citazioni. Include titoli, autori, impronte dei file, spunte e aggiornamenti del catalogo Tracker, schede, misure e programmi Fitness. I libri restano esclusi.</p>
  <p>Il file è in chiaro. Conservalo in un luogo sicuro. Puoi importare anche i vecchi backup dei singoli plugin.</p>
  <p>Per Ricordi, <strong>Importa</strong> crea copie in caso di conflitto e <strong>Unisci</strong> conserva la modifica più recente. Gli altri plugin applicano sempre le proprie regole di unione.</p>
  <fieldset disabled={busy}>
    <button onclick={download}>Esporta backup</button>
    <button class="light" onclick={() => choose('import')}>Importa backup</button>
    <button class="light" onclick={() => choose('merge')}>Unisci backup</button>
    <input hidden type="file" accept=".json,application/json" bind:this={input} onchange={read}>
    {#if plan}
      <h3>{plan.mode === 'merge' ? 'Anteprima unione' : 'Anteprima importazione'}</h3>
      <p>Seleziona i plugin da includere. Gli altri archivi rimarranno invariati.</p>
      {#each plan.summaries as entry (entry.plugin)}
        <label><input type="checkbox" value={entry.plugin} bind:group={selected}> {entry.name}</label>
        <p>Da aggiungere: {entry.added} · Da aggiornare: {entry.updated} · Invariati: {entry.skipped}</p>
        {#if entry.conflicts}
          {#if entry.mode === 'import'}
            <p>Le aggiunte includono {entry.conflicts} copie per conflitti. Le voci locali restano intatte.</p>
          {:else}
            <p>Conflitti con data identica o mancante: {entry.conflicts}. Restano le versioni locali.</p>
          {/if}
        {/if}
        {#if entry.plugin === 'epub'}
          <p>Per ogni libro prevale la posizione più recente. Per ogni sezione prevale il gruppo di annotazioni più recente. Riapri lo stesso EPUB dopo il ripristino.</p>
        {:else if entry.plugin === 'yz.tracker'}
          <p>Prevale la modifica più recente per ogni fiore, comprese le spunte rimosse. Il catalogo è confrontato separatamente.</p>
        {:else if entry.plugin === 'yz.fitness'}
          <p>Per ciascun lunedì prevalgono la scheda e il programma più recenti, confrontati separatamente.</p>
        {/if}
      {/each}
      {#if !selected.length}
        <p>Seleziona almeno un plugin.</p>
      {:else if plan.summaries.some(entry => selected.includes(entry.plugin) && (entry.added || entry.updated))}
        <button onclick={restore}>{plan.mode === 'merge' ? 'Conferma unione' : 'Conferma ripristino'}</button>
      {:else}
        <p>Nessuna modifica da applicare.</p>
      {/if}
      <button class="light" onclick={() => plan = undefined}>Annulla</button>
    {/if}
  </fieldset>
  <div role="status">{busy ? 'Operazione in corso…' : message}</div>
</details>
<style>
  details{margin-top:20px;padding:14px 18px;background:#ebf1eb;border-radius:12px}
  label{display:flex;align-items:center;gap:10px;font-weight:600;cursor:pointer;padding:12px 0 4px;border-top:1px solid #cbd9ce}
  input[type=checkbox]{width:19px;height:19px;margin:0;padding:0;accent-color:#164d40}
  summary{cursor:pointer;font-weight:600}
  p{max-width:65ch;margin-bottom:12px}
  button{margin:4px 0}
  .light{background:white}
</style>
