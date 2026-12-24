<script lang="ts">
  import { onMount } from 'svelte'
  import { monday, shift } from '../plugins/fitness/log.ts'
  import { days, definitions, modes, sessionsAt, type Plan, type Session, type Workout } from '../plugins/fitness/schedule.ts'

  let { id, workouts, plans, custom, apply, close }: {
    id: string, workouts: Workout[], plans: Plan[], custom: boolean,
    apply: (rows: Session[], from?: string) => Promise<void>, close: () => void
  } = $props()

  const today = monday()
  let dialog: HTMLDialogElement
  let single = $state(false), from = $state(''), rows = $state<Session[]>([])
  let original = $state(''), busy = $state(false), error = $state('')
  let changed = $derived(JSON.stringify(rows) !== original)
  let next = $derived(plans.find(p => p.from > from)?.from)
  const date = (d: string) => d.split('-').reverse().join('/')
  const discard = () => !changed || confirm('Scartare le modifiche alle sessioni?')

  function start(only: boolean, day: string) {
    single = only
    from = day
    rows = only ? definitions(workouts) : sessionsAt(plans,day)
    original = JSON.stringify(rows)
    error = ''
  }
  onMount(() => {
    start(id < today || custom, id)
    dialog.showModal()
  })

  function changeDate(input: HTMLInputElement) {
    const day = input.value
    if (!input.reportValidity() || !day) {
      input.value = from
      return
    }
    const base = JSON.stringify(sessionsAt(plans,day))
    if (base === original) from = day
    else if (discard()) start(false,day)
    else input.value = from
  }
  function move(i: number, offset: number) {
    const [item] = rows.splice(i,1)
    rows.splice(i + offset,0,item)
  }
  async function submit() {
    if (busy) return
    const sessions = rows.map(r => ({...r,name:r.name.trim()}))
    if (sessions.some(r => !r.name)) {
      error = 'Inserisci un nome per ogni sessione.'
      return
    }
    if (single && workouts.some(w => w.status !== modes[0] && !sessions.some(s => s.id === w.id))
      && !confirm('Rimuovere dalla scheda anche gli stati delle sessioni eliminate?')) return
    busy = true
    try {
      await apply(sessions,single ? undefined : from)
      close()
    } catch {
      error = 'Salvataggio non riuscito. Riprova o riapri la scheda.'
    } finally { busy = false }
  }
</script>

<dialog bind:this={dialog} aria-labelledby="sessions-title"
  oncancel={e => { e.preventDefault(); if (!busy && discard()) close() }}>
  <form onsubmit={e => { e.preventDefault(); submit() }}>
    <fieldset disabled={busy}>
      <h2 id="sessions-title">Gestisci sessioni</h2>
      {#if id >= today}
        <div class="scope">
          <button type="button" class:light={single} aria-pressed={!single}
            onclick={() => { if (single && discard()) start(false,id) }}>Programma</button>
          <button type="button" class:light={!single} aria-pressed={single}
            onclick={() => { if (!single && discard()) start(true,id) }}>Solo questa settimana</button>
        </div>
      {/if}
      {#if single}
        <p>Modifichi solo la scheda del {date(id)}. Per confermare usa “Salva settimana” nel diario.</p>
      {:else}
        <div class="date">
          <label>Da lunedì
            <input type="date" min={today} step="7" required value={from} onchange={e => changeDate(e.currentTarget)}/>
          </label>
          <button class="light" type="button" onclick={() => {
            const day = shift(today,7)
            if (JSON.stringify(sessionsAt(plans,day)) === original) from = day
            else if (discard()) start(false,day)
          }}>Dalla prossima settimana</button>
        </div>
        <p>Vale {next ? 'fino al ' + date(shift(next,-1)) : 'anche per le settimane successive'}.
          Le schede personalizzate restano invariate. Se togli una sessione già registrata, la ritrovi nella sua scheda.</p>
      {/if}
      {#each rows as row, i (row.id)}
        <div class="session">
          <select aria-label={'Giorno della sessione ' + (i+1)} bind:value={row.day}>
            {#each days as day, index}<option value={index}>{day}</option>{/each}
          </select>
          <input required placeholder="Nome sessione" aria-label={'Nome della sessione ' + (i+1)} bind:value={row.name}/>
          <div class="tools">
            <button type="button" aria-label={'Sposta su ' + row.name} disabled={i === 0} onclick={() => move(i,-1)}>↑</button>
            <button type="button" aria-label={'Sposta giù ' + row.name} disabled={i === rows.length-1} onclick={() => move(i,1)}>↓</button>
            <button type="button" class="danger" aria-label={'Elimina ' + row.name} onclick={() => rows.splice(i,1)}>Elimina</button>
          </div>
        </div>
      {:else}
        <p>Nessun allenamento previsto.</p>
      {/each}
      <button type="button" class="light add" onclick={() => rows.push({id:crypto.randomUUID(),day:0,name:''})}>+ Aggiungi sessione</button>
      {#if error}<p role="alert">{error}</p>{/if}
      <div class="actions">
        <button type="button" class="light" onclick={() => { if (discard()) close() }}>Annulla</button>
        <button disabled={!changed}>{single ? 'Applica alla scheda' : 'Salva programma'}</button>
      </div>
    </fieldset>
  </form>
</dialog>

<style>
  dialog{width:min(640px,95vw);max-width:95vw;max-height:92dvh;border:0;border-radius:20px;padding:0;color:inherit}
  dialog::backdrop{background:#102e28a8}
  form{margin:0;border:0;padding:clamp(16px,4vw,30px)}
  h2{font-size:clamp(28px,5vw,36px);letter-spacing:-1px;margin:0 0 20px}
  .scope,.tools,.date,.actions{display:flex;align-items:center;gap:6px;flex-wrap:wrap}
  .scope button{flex:1;padding:10px 6px;min-height:44px}
  .date{margin-top:18px;gap:12px;align-items:end}
  label{font-size:14px;font-weight:600}
  p{font-size:15px;max-width:none;margin:14px 0}
  .session{display:grid;grid-template-columns:8rem 1fr auto;align-items:center;gap:8px;padding:10px 0;border-top:1px solid #d6ddd4}
  input,select{margin:0;min-width:0;width:100%;padding:10px 8px;font:400 16px system-ui;border:1px solid #d6ddd4;border-radius:9px;color:inherit;background:white}
  input[type=date]{display:block;margin-top:4px}
  .tools button{background:#f2f6f2;color:inherit;font-size:17px;padding:8px 11px}
  .tools .danger{color:#a03925;font-size:14px;background:none}
  .add{margin:8px 0 22px}
  .actions{justify-content:space-between;border-top:1px solid #d6ddd4;padding-top:16px}
  @media(max-width:600px){
    .session{grid-template-columns:minmax(0,42%) 1fr}
    .tools{grid-column:1/-1}
    .danger{margin-left:auto}
  }
</style>
