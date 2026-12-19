<script lang="ts">
  import type { createBackup } from '../packages/core/backup.ts'
  type Backup = ReturnType<typeof createBackup>
  let { backup, disabled, restored = () => {}, progress = false }: {
    backup: Backup, disabled: boolean, restored?: () => void, progress?: boolean
  } = $props()
  let plan = $state.raw<Awaited<ReturnType<Backup['preview']>>>()
  let busy = $state(false), message = $state('')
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
      link.download = (progress ? 'EPUB-' : 'Ricordi-') + new Date().toISOString().replaceAll(':','-') + '.json'
      link.click()
      setTimeout(() => URL.revokeObjectURL(link.href), 60000)
      message = 'Backup preparato. Verifica il file nei download.'
    })
  }
  function read() {
    const file = input.files?.[0]
    input.value = ''
    if (!file) return
    plan = undefined
    perform(async () => {
      plan = await backup.preview(await file.text())
    })
  }
  function restore() {
    const selected = plan
    if (!selected) return
    perform(async () => {
      await selected.confirm()
      plan = undefined
      message = progress ? 'Progressi ripristinati e sezioni annotate: ' + (selected.added + selected.updated) : 'Ripristino completato. Ricordi aggiunti: ' + selected.added
      restored()
    })
  }
</script>

<details>
  <summary>Backup e ripristino</summary>
  {#if progress}
    <p>Il JSON contiene titoli, autori, impronte dei file, progressi, sottolineature, note e citazioni in chiaro. I libri restano esclusi. Dopo il ripristino riapri lo stesso EPUB.</p>
  {:else}
  <p>Il file JSON contiene tutti i ricordi salvati, anche quelli esclusi dalla ricerca. È in chiaro. Conservalo in un luogo sicuro.</p>
  {/if}
  <fieldset disabled={disabled || busy}>
    <button onclick={download}>Esporta backup</button>
    <button class="light" onclick={() => input.click()}>Importa backup</button>
    <input hidden type="file" accept=".json,application/json" bind:this={input} onchange={read}>
    {#if plan}
      {#if progress}
        <p>Nuovi: {plan.added} · Da aggiornare: {plan.updated} · Invariati: {plan.skipped}</p>
        <p>Vince la posizione più recente per libro. Per ogni sezione, la versione più recente delle annotazioni sostituisce quella precedente.</p>
      {:else}
      <p>Da aggiungere: {plan.added} · Già presenti: {plan.skipped} · Conflitti: {plan.conflicts}</p>
      <p>Le voci attuali restano intatte. Le versioni in conflitto vengono aggiunte come copie.</p>
      {/if}
      {#if plan.added || plan.updated}<button onclick={restore}>Conferma ripristino</button>{/if}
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
