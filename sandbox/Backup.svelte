<script lang="ts">
  import type { createBackup } from '../packages/core/backup.ts'
  type Backup = ReturnType<typeof createBackup>
  let { backup, disabled, restored = () => {}, plugin, editing = '' }: {
    backup: Backup, disabled: boolean, restored?: () => void, plugin: 'Ricordi' | 'EPUB' | 'Tracker' | 'Fitness', editing?: string
  } = $props()
  let plan = $state.raw<Awaited<ReturnType<Backup['preview']>>>()
  let busy = $state(false), message = $state('')
  let input: HTMLInputElement
  let mode: 'import' | 'merge' = 'import'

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
      link.download = plugin + '-' + new Date().toISOString().replaceAll(':','-') + '.json'
      link.click()
      setTimeout(() => URL.revokeObjectURL(link.href), 60000)
      message = 'Backup preparato. Verifica il file nei download.'
    })
  }
  function choose(action: typeof mode) {
    mode = action
    input.click()
  }
  function read() {
    const file = input.files?.[0]
    input.value = ''
    if (!file) return
    plan = undefined
    perform(async () => {
      plan = await backup.preview(await file.text(), mode)
    })
  }
  function restore() {
    const selected = plan
    if (!selected) return
    perform(async () => {
      await selected.confirm()
      plan = undefined
      if (selected.mode === 'merge') message = `Backup unito. Aggiunti: ${selected.added} · Aggiornati: ${selected.updated}`
      else message = 'Ripristino completato. Ricordi aggiunti: ' + selected.added
      restored()
    })
  }
</script>

<details>
  <summary>Backup e ripristino</summary>
  {#if plugin === 'Fitness'}
    <p>Il backup contiene programmi, sessioni, misure e note di tutte le settimane in chiaro. Conservalo in un luogo sicuro.</p>
  {:else if plugin === 'EPUB'}
    <p>Il JSON contiene titoli, autori, impronte dei file, progressi, sottolineature, note e citazioni in chiaro. I libri restano esclusi. Dopo il ripristino riapri lo stesso EPUB.</p>
  {:else if plugin === 'Tracker'}
    <p>Il JSON contiene in chiaro le spunte salvate e gli eventuali aggiornamenti del catalogo.</p>
  {:else}
    <p>Il file JSON contiene tutti i ricordi salvati, anche quelli esclusi dalla ricerca. È in chiaro. Conservalo in un luogo sicuro.</p>
  {/if}
  <fieldset disabled={disabled || busy}>
    <button onclick={download}>Esporta backup</button>
    {#if plugin === 'Ricordi'}
      <button class="light" onclick={() => choose('import')}>Importa backup</button>
    {/if}
    <button class="light" onclick={() => choose('merge')}>Unisci backup</button>
    {#if plugin === 'Fitness'}
      <p>Schede e programmi si uniscono separatamente. Per ogni lunedì prevale la versione più recente di ciascuno.</p>
    {:else if plugin === 'EPUB'}
      <p>Per ogni libro resta la posizione salvata più di recente. Per ogni sezione prevale l’intero gruppo di note e sottolineature più recente.</p>
    {:else if plugin === 'Tracker'}
      <p>Per ogni fiore prevale l’ultima modifica, anche se hai tolto la spunta. Il catalogo viene confrontato separatamente.</p>
    {:else}
      <p>Con <strong>Importa</strong> i conflitti generano copie. Con <strong>Unisci</strong> prevale la modifica più recente per ogni ricordo.</p>
    {/if}
    <input hidden type="file" accept=".json,application/json" bind:this={input} onchange={read}>
    {#if plan}
      {#if plan.mode === 'merge'}
        <p>Da aggiungere: {plan.added} · Da aggiornare: {plan.updated} · Invariati: {plan.skipped}</p>
        {#if plan.conflicts}
          <p>Conflitti con data di modifica mancante o identica: {plan.conflicts}. Restano le versioni locali.</p>
        {/if}
      {:else}
      <p>Da aggiungere: {plan.added} · Già presenti: {plan.skipped} · Conflitti: {plan.conflicts}</p>
      <p>Le voci attuali restano intatte. Le versioni in conflitto vengono aggiunte come copie.</p>
      {/if}
      {#if editing && plan.replaces(editing)}
        <p>Stai modificando un ricordo da aggiornare. Salva e ripeti l’anteprima oppure annulla la modifica prima di unire.</p>
      {:else if plan.added || plan.updated}
        <button onclick={restore}>{plan.mode === 'merge' ? 'Conferma unione' : 'Conferma ripristino'}</button>
      {/if}
      <button class="light" onclick={() => plan = undefined}>Annulla</button>
    {/if}
  </fieldset>
  <div role="status">{busy ? 'Operazione in corso…' : message}</div>
</details>
<style>
  details{margin-top:20px;padding:14px 18px;background:#ebf1eb;border-radius:12px}
  summary{cursor:pointer;font-weight:600}
  p{max-width:65ch;margin-bottom:12px}
  button{margin:4px 0}
  .light{background:white}
</style>
