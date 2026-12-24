<script lang="ts">
  import { onMount } from 'svelte'
  import { blank, monday, shift, modes, sessions, ratings, type activate } from '../plugins/fitness/log.ts'
  import type { createBackup } from '../packages/core/backup.ts'
  import Backup from './Backup.svelte'

  type Session = {api: ReturnType<typeof activate>, backup: ReturnType<typeof createBackup>}
  let {session,close}: {session: Session, close: () => void} = $props()
  let id = $state(monday()), week = $state(blank()), prev = $state(blank())
  let saved = $state(JSON.stringify(blank())), busy = $state(false), ready = $state(false)
  let message = $state(''), error = $state('')
  let dirty = $derived(JSON.stringify(week) !== saved)
  let report = $derived(session.api.report(id,week,prev))
  let form = $state<HTMLFormElement>()
  let preview = $state<HTMLPreElement>()
  const canLeave = () => !dirty || confirm('Scartare le modifiche non salvate?')

  async function load(day: string) {
    if (busy || !canLeave()) return
    busy = true
    message = error = ''
    try {
      const pair = await Promise.all([session.api.read(day),session.api.read(shift(day,-7))])
      id = day
      week = pair[0]
      prev = pair[1]
      saved = JSON.stringify(week)
      ready = true
    } catch { error = 'Lettura non riuscita. Riprova.' }
    finally { busy = false }
  }
  onMount(() => { void load(id) })
  async function save(remove = false) {
    if (busy || (remove && !confirm('Eliminare la scheda di questa settimana?'))) return
    busy = true
    message = error = ''
    try {
      if (remove) {
        await session.api.remove(id)
        week = blank()
      } else await session.api.save(id,week)
      saved = JSON.stringify(week)
      message = remove ? 'Scheda eliminata' : 'Salvato su questo dispositivo'
    } catch { error = 'Operazione non riuscita. Controlla i valori e riprova.' }
    finally { busy = false }
  }
  async function copy() {
    if (!form?.reportValidity()) return
    try { await navigator.clipboard.writeText(report); message = 'Report copiato' }
    catch {
      const selection = window.getSelection()
      if (preview && selection) selection.selectAllChildren(preview)
      message = 'Copia manualmente il testo selezionato.'
    }
  }
</script>

<div class="controls">
  <div class="line">
    <h1>Fitness</h1>
    <button class="light" disabled={busy} onclick={() => { if (canLeave()) close() }}>Chiudi ×</button>
  </div>
  <div class="line nav">
    <button class="light" disabled={busy} onclick={() => load(shift(id,-7))}>← Precedente</button>
    <button class="light" disabled={busy} onclick={() => load(monday())}>Questa settimana</button>
    <button class="light" disabled={busy} onclick={() => load(shift(id,7))}>Successiva →</button>
  </div>
  {#if error}<p role="alert">{error}</p>{/if}
</div>
{#if ready}
  <section>
    <form bind:this={form} oninput={() => message = ''} onsubmit={e => { e.preventDefault(); save() }}>
      <fieldset disabled={busy}>
        <small>Settimana dal {id.split('-').reverse().join('/')}</small>
        <h3>Peso mattutino · kg</h3>
        <div class="grid">
          {#each week.weights as _, i}
            <input aria-label={'Pesata '+(i+1)} type="number" step="0.1" min="0.1" placeholder="—" bind:value={week.weights[i]}/>
          {/each}
        </div>
        <div class="grid">
          <label>Vita · cm<input type="number" min="0.1" step="0.1" bind:value={week.waist}/></label>
          <label>Passi medi / giorno<input type="number" min="0" bind:value={week.steps}/></label>
        </div>
        <h3>Allenamenti</h3>
        {#each sessions as label, i}
          <label class="line">{label}
            <select bind:value={week.workouts[i]}>
              {#each modes as mode}<option>{mode}</option>{/each}
            </select>
          </label>
        {/each}
        <h3>Come è andata? · 1–10</h3>
        <div class="grid">
          {#each ratings as label,i}
            <label>{label}<input type="number" min="1" max="10" bind:value={week.scores[i]}/></label>
          {/each}
        </div>
        <label>Difficoltà e osservazioni<textarea maxlength="600" bind:value={week.notes}></textarea></label>
        <div class="line"><button disabled={!dirty}>Salva settimana</button>
          <button type="button" class="light danger" onclick={() => save(true)}>Elimina</button>
        </div>
      </fieldset>
    </form>
    <div class="entry">
      <small>Report settimanale</small>
      <pre bind:this={preview}>{report}</pre>
      <div class="controls">
        <div class="line">
          <button disabled={busy} onclick={copy}>Copia report</button>
          <button class="light" disabled={busy} onclick={() => { if (form?.reportValidity()) window.print() }}>Stampa / PDF</button>
        </div>
        <p role="status">{message}</p>
        {#if dirty}<p>Anteprima con modifiche non salvate.</p>{/if}
        <Backup plugin="Fitness" backup={session.backup} disabled={busy || dirty} restored={() => load(id)}/>
      </div>
    </div>
  </section>
{/if}
<style>
  .nav{margin-top:24px;gap:6px}
  .grid{display:grid;grid-auto-flow:column;grid-auto-columns:minmax(0,1fr);gap:10px}
  h3{margin:18px 0 10px}
  label{font-size:14px;font-weight:600}
  input,select,textarea{font:400 16px system-ui;padding:9px;margin-top:5px}
  select{background:white;color:inherit;border:1px solid #d6ddd4;border-radius:9px}
  textarea{height:85px}
  pre{white-space:pre-wrap;overflow-wrap:anywhere;font:15px/1.65 system-ui}
  pre::first-line{font:bold 17px Georgia}
  .entry{border-top:4px solid #164d40}
  @media print{
    :global(body > header),.controls,form{display:none}
    :global(body > main){padding:0}
    section{display:block;margin:0}
    .entry{border:0;padding:0}
    pre{font:11pt/1.4 system-ui}
  }
</style>
