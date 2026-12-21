<script lang="ts">
  import { onMount } from 'svelte'
  import type { activate } from '../plugins/tracker/tracker.ts'
  import type { createBackup } from '../packages/core/backup.ts'
  import Backup from './Backup.svelte'
  import Flower from './Flower.svelte'
  type API = ReturnType<typeof activate>
  let {session,close}:{session:{api:API,backup:ReturnType<typeof createBackup>},close:()=>void}=$props()
  let album=$state.raw<Awaited<ReturnType<API['read']>>>()
  let family=$state(''), missing=$state(false), hybrids=$state(false), busy=$state(false), message=$state('')
  const flowers=$derived(album?.data.flowers ?? [])
  const recipes=$derived(new Map(album?.data.crossbreed.map(p=>[p.result,p.parents])))
  const families=$derived([...new Set(flowers.map(f=>f.family))])
  const list=$derived(flowers.filter(f=>(!family||family===f.family)&&(!hybrids||recipes.has(f.name))))
  const count=$derived(list.filter(f=>album?.owned.has(f.name)).length)
  async function run(action?:()=>Promise<string>){
    busy=true
    try {
      message=action ? await action() : ''
      album=await session.api.read()
    } catch { message='Operazione non riuscita. Controlla i dati locali.' }
    finally { busy=false }
  }
  onMount(()=>{void run()})
  function refresh(){
    return run(async()=>{
      try { return await session.api.update()?'Catalogo aggiornato.':'Catalogo già aggiornato.' }
      catch { return 'Aggiornamento non disponibile. Resta attivo il catalogo locale.' }
    })
  }
</script>

<div class="line">
  <button class="light" disabled={busy} onclick={close}>← Plugin</button>
  <b>Tracker · Petit Planet</b>
  <button class="light" disabled={busy} onclick={refresh}>↻ Aggiorna</button>
</div>
<div class="hero">
  <div><span lang="zh-Hans">星布谷地　/　花卉图鉴</span><h1>Album dei fiori</h1>
    <progress aria-label="Fiori ottenuti" max={list.length||1} value={count}></progress>
  </div>
  <div><strong>{count} / {list.length}</strong><br/>{list.length-count} mancanti</div>
</div>
<nav>
  <button class:light={missing} aria-pressed={!missing} onclick={()=>missing=false}>Tutti</button>
  <button class:light={!missing} aria-pressed={missing} onclick={()=>missing=true}>Mancanti</button>
  <button class:light={!hybrids} aria-pressed={hybrids} onclick={()=>hybrids=!hybrids}>Solo incroci</button>
  <select aria-label="Specie" bind:value={family}>
    <option value="">Tutte le specie</option>
    {#each families as name}<option value={name}>{name}</option>{/each}
  </select>
</nav>
<div role="status">{message}</div>
{#if album && missing && count===list.length}<p>Hai completato questa selezione.</p>{/if}
<div lang="zh-Hans">
  {#each families as species}
    {@const group=list.filter(f=>f.family===species)}
    {@const visible=group.filter(f=>!missing||!album?.owned.has(f.name))}
    {#if visible.length}
      <h2>{species} <span>{group.filter(f=>album?.owned.has(f.name)).length} / {group.length}</span></h2>
      <div class="grid">
        {#each visible as f (f.name)}
          <label>
            <Flower name={f.name} color={f.colors[0]}/>
            <div><b>{f.name}</b><br/>{recipes.get(f.name)?.join(' × ') ?? f.colors.join(' · ')}</div>
            <input type="checkbox" disabled={busy} checked={album?.owned.has(f.name)}
              onchange={e=>{
                const checked=e.currentTarget.checked
                e.currentTarget.checked=!checked
                run(async()=>{ await session.api.mark(f.name,checked); return '' })
              }}/>
          </label>
        {/each}
      </div>
    {/if}
  {/each}
</div>
<p>Spunte salvate su questo browser. Catalogo cinese di <a href="https://github.com/Petitopia/Planet-Plugin/tree/HEAD/resources/data-full">Petitopia</a>. Icone di gioco © HoYoverse.</p>
<Backup plugin="Tracker" backup={session.backup} disabled={busy} restored={()=>run()}/>
<style>
 .line,nav,.hero{display:flex;align-items:center;gap:10px;flex-wrap:wrap}
 .line,.hero{justify-content:space-between}
 .hero{margin:24px 0;background:radial-gradient(circle at 95% 165%,#387960 33%,transparent 33.2%),#215949;color:#fff9dd;border-radius:22px;padding:24px 5%}
 h1{font-size:clamp(30px,5vw,44px);margin:7px 0}
 strong{font-size:26px}
 progress{width:100%;accent-color:#ffd582}
 select{font:inherit;padding:9px;border-radius:10px;background:white;color:inherit;border:1px solid #cad7cc}
 h2{font:600 19px system-ui;letter-spacing:0;margin:28px 0 12px}
 h2 span{font:14px system-ui;margin-left:10px}
 .grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,276px),1fr));gap:10px}
 label{cursor:pointer;display:flex;align-items:center;gap:10px;background:white;border:1px solid #dce1da;border-radius:16px;padding:14px;font:13px/1.6 system-ui}
 label:has(:checked){background:#e5efda;border-color:#acc796}
 label :global(img),label :global(svg){width:58px;flex-shrink:0}
 label b{font-size:17px}
 input{width:21px;height:21px;margin:0 0 0 auto;accent-color:#215949;flex-shrink:0}
 p{max-width:none;margin-top:32px}
 a{color:inherit}
</style>
