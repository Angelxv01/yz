<script lang="ts">
  import { onDestroy, tick } from 'svelte'
  import type { Book } from '../plugins/epub/epub.js'
  import { drawLandscape } from './landscape.ts'

  import Annotations from './Annotations.svelte'
  import { paint } from './underlines.ts'
  import type { Highlight } from '../plugins/epub/annotations.ts'
  import Backup from './Backup.svelte'
  import type { createBackup } from '../packages/core/backup.ts'
  import { percentage, type activate } from '../plugins/epub/progress.ts'
  import { textPosition } from './textPosition.ts'

  let { api, backup, close }: {
    api: ReturnType<typeof activate>, backup: ReturnType<typeof createBackup>, close: () => void
  } = $props()
  let chapter = $state.raw<HTMLElement>()
  let items = $state.raw<Highlight[]>([])

  async function persist(next: Highlight[]) {
    const element = chapter
    if (!book || !element) return
    await api.saveHighlights(book,index,next)
    if (chapter !== element) return
    items = next
    paint(element,items)
    position = textPosition(element,host)
  }

  let position: ReturnType<typeof textPosition> | undefined
  let percent = $state(0), warning = $state('')
  let timer: ReturnType<typeof setTimeout> | undefined

  // A restored line can wrap differently or be clamped by the viewport.
  // Keep the original text anchor until the reader actually scrolls.
  let restoredTop: number | undefined

  function save() {
    clearTimeout(timer)
    timer = undefined
    if (!book || !position || host.scrollTop === restoredTop) return
    restoredTop = undefined
    const end = host.scrollHeight - host.clientHeight - host.scrollTop <= 2
    const point = { section:index, offset:position.read(), end }
    percent = percentage(book.lengths, point)
    api.save(book, point).then(() => { warning = '' }).catch(() => {
      warning = 'Impossibile salvare la posizione su questo dispositivo.'
    })
  }
  function scheduleSave() {
    if (position && !timer) timer = setTimeout(save, 180)
  }
  let book = $state.raw<Book>()
  let index = $state(0), size = $state(21), dark = $state(false)
  let message = $state(''), dragging = $state(false)
  let input: HTMLInputElement, host: HTMLDivElement
  let select = $state<HTMLSelectElement>()
  let request = 0
  let panel: HTMLDivElement
  let expanded = $state(false)

  async function toggleScreen() {
    if (expanded) {
      if (document.fullscreenElement === panel) await document.exitFullscreen()
      expanded = false
    } else {
      // Keep a viewport-sized reader if native fullscreen is unavailable.
      expanded = true
      if (document.fullscreenEnabled) {
        try { await panel.requestFullscreen() }
        catch { /* Embedded browsers can deny fullscreen. */ }
      }
    }
    host.focus({preventScroll:true})
  }

  function clearBook() {
    save()
    position = undefined
    if (expanded) void toggleScreen()
    request++
    chapter = undefined
    items = []
    book = undefined
    message = ''
    host.shadowRoot?.replaceChildren()
    window.scrollTo(0,0)
  }
  onDestroy(() => { clearTimeout(timer); request++ })

  async function display(i: number, file?: File, anchor = '') {
    const id = ++request
    message = 'Apertura…'
    try {
      const current = file ? await api.readBook(file) : book
      if (!current) return
      const previous = file ? await api.resume(current.id) : undefined
      const saved = previous && previous.section < current.names.length ? previous : undefined
      if (saved) i = saved.section
      const [fragment, marks] = await Promise.all([current.section(i), api.highlights(current,i)])
      if (id !== request) return
      const root = host.shadowRoot ?? host.attachShadow({mode:'open'})
      const style = document.createElement('style')
      style.textContent = `
        :host { overflow-wrap:anywhere }
        h1,h2,h3 { line-height:1.25 }
        h1 { font-size:1.65em }
        a { color:inherit }
        mark[data-yz] { color:inherit; background:#ebba4826; text-decoration:underline 2px #d49b26; text-underline-offset:.18em; cursor:pointer }
        mark[data-yz]:hover { background:#ebba4850 }
        img { display:block; max-width:100%; max-height:68vh; margin:auto }
        figure { margin:1em 0 }
        pre { white-space:pre-wrap }
      `
      for (const link of fragment.querySelectorAll<HTMLAnchorElement>('a[data-index]')) {
        link.onclick = e => {
          e.preventDefault()
          display(Number(link.dataset.index), undefined, link.dataset.anchor)
        }
      }
      if (file && book && current.id !== book.id) save()
      clearTimeout(timer)
      timer = undefined
      position = undefined
      const element = document.createElement('div')
      element.append(fragment)
      items = marks
      paint(element,items)
      const locator = textPosition(element,host)
      root.replaceChildren(style,element)
      chapter = element
      book = current
      index = i
      message = ''
      await tick()
      if (id !== request) return
      if (saved || anchor) {
        await Promise.allSettled([...root.querySelectorAll('img')].map(img => img.decode()))
        if (id !== request) return
      }
      host.focus({preventScroll:true})
      host.scrollTo(0,0)
      if (saved) locator.restore(saved.offset)
      const target = anchor && root.getElementById(anchor)
      if (target) host.scrollTop = target.getBoundingClientRect().top - host.getBoundingClientRect().top
      position = locator
      restoredTop = saved ? host.scrollTop : undefined
      if (saved) percent = percentage(current.lengths, saved)
      else save()
    } catch {
      if (id !== request) return
      if (select) select.selectedIndex = index
      message = file ? 'Scegli un file EPUB valido senza DRM.' : 'Impossibile leggere questa sezione.'
    }
  }
</script>

<svelte:document onvisibilitychange={() => { if (document.hidden) save() }} onfullscreenchange={() => { expanded = document.fullscreenElement === panel }} />
<svelte:window onpagehide={save} onkeydown={e => {
    if (e.key === 'Escape' && expanded && !document.fullscreenElement) void toggleScreen()
  }}
  ondragover={e => {e.preventDefault(); dragging = true}}
  ondragleave={e => {if (!e.relatedTarget) dragging = false}}
  ondrop={e => {
    e.preventDefault()
    dragging = false
    const file = e.dataTransfer?.files[0]
    if (file) display(0,file)
  }} />

{#if !book}
<div class="line">
  <h1>EPUB</h1>
  <button class="light" onclick={close}>Chiudi plugin ×</button>
</div>
{/if}
<input hidden type="file" accept=".epub,application/epub+zip" bind:this={input}
  onchange={() => {
    const file = input.files?.[0]
    if (file) display(0,file)
    input.value = ''
  }} />
<div bind:this={panel} class="reader" class:reading={!!book} class:expanded class:dragging class:dark={dark && !!book}>
  {#if book}
    <div class="line">
      <b title={book.title}>{book.title}</b>
      <button class="light screen" onclick={toggleScreen}
        aria-label={expanded ? 'Esci da schermo intero' : 'Schermo intero'}
        title={expanded ? 'Esci da schermo intero' : 'Schermo intero'}>
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
          <path d={expanded ? 'M9 3v6H3m12-6v6h6M3 15h6v6m6 0v-6h6' : 'M3 9V3h6m6 0h6v6M3 15v6h6m6 0h6v-6'}/>
        </svg>
        <span>{expanded ? 'Esci' : 'Schermo intero'}</span>
      </button>
      <button class="light" onclick={clearBook}>Chiudi libro</button>
    </div>
    <nav>
      <select aria-label="Sezione" bind:this={select} value={index} onchange={e => display(e.currentTarget.selectedIndex)}>
        {#each book.names as name,i}<option value={i}>{name}</option>{/each}
      </select>
      <button disabled={size <= 15} aria-label="Riduci testo" onclick={() => size -= 2}>A−</button>
      <button disabled={size >= 33} aria-label="Ingrandisci testo" onclick={() => size += 2}>A+</button>
      <button onclick={() => dark = !dark}>{dark ? 'Chiaro' : 'Scuro'}</button>
    </nav>
  {:else}
    <div class="intro">
      <canvas width="1260" height="492" use:drawLandscape aria-hidden="true"></canvas>
      <h2>Apri un libro</h2>
      <button onclick={() => input.click()}>Scegli file EPUB</button>
      <p>oppure trascinalo qui</p>
      Il file resta sul tuo dispositivo
    </div>
  {/if}
  <div role="status">{message || warning}</div>
  <!-- svelte-ignore a11y_no_noninteractive_tabindex (keyboard scrolling requires a focusable reading area) -->
  <div class="page" onscroll={scheduleSave} hidden={!book} bind:this={host} tabindex="0" role="region" aria-label="Testo del libro" style:font-size={size+'px'}></div>
  {#if book}
    {#if chapter}
      {#key chapter}
        <Annotations {chapter} {items} {persist} />
      {/key}
    {/if}
    <nav>
      <button disabled={index === 0} onclick={() => display(index-1)}>← Indietro</button>
      <div class="progress">{index+1} / {book.names.length} · <b>{percent}%</b></div>
      <button disabled={index === book.names.length-1} onclick={() => display(index+1)}>Avanti →</button>
    </nav>
  {/if}
</div>

{#if !book}
  <Backup plugin="EPUB" {backup} disabled={message === 'Apertura…'} />
{/if}

<style>
  .progress { font-size:14px; text-align:center; font-variant-numeric:tabular-nums }
  .reader { margin-top:24px; padding:clamp(12px,3vw,32px); border-radius:16px; overflow-wrap:anywhere }
  :global(html:has(.reader.reading)) { overflow:hidden; overscroll-behavior:none }
  :global(body:has(.reader.reading) header) { height:64px }
  :global(main:has(.reader.reading)) { padding:0 }
  .reading {
    position:fixed; inset:64px 0 0; width:min(920px,100%); margin:0 auto;
    display:flex; flex-direction:column; background:#faf9f5;
    padding:12px clamp(12px,3vw,32px) max(10px,env(safe-area-inset-bottom));
  }
  .reading.expanded {
    inset:0; width:100%; border-radius:0; padding-top:max(12px,env(safe-area-inset-top));
  }
  .reading .line { flex-wrap:nowrap; gap:8px }
  .line b { flex:1; white-space:nowrap; text-overflow:ellipsis; overflow:hidden }
  .screen { display:flex; align-items:center; gap:7px }
  .reading nav { margin:10px 0 0 }
  .reading .page {
    flex:1; min-height:0; width:100%; margin:10px auto 0; padding:0 10px;
    overscroll-behavior:contain; scrollbar-gutter:stable;
    border-block:1px solid #80968b55;
  }
  @media(max-width:600px) {
    .screen span { display:none }
    .reading nav { flex-wrap:nowrap }
    select,nav button { padding:8px 7px }
  }
  @media(max-height:500px) {
    :global(body:has(.reader.reading) header) { display:none }
    .reading { top:0; padding-block:4px }
    .reading nav, .reading .page { margin-top:4px }
  }
  .dragging { outline:2px dashed currentColor }
  .dark { background:#182521; color:#f6f1e5; color-scheme:dark }
  .dark .light { color:#193e35 }
  .intro { text-align:center; font-size:14px }
  canvas { width:min(100%,440px); display:block; margin:auto }
  h2 { margin:18px 0 30px }
  p { margin:12px auto 36px }
  nav { display:flex; align-items:center; justify-content:space-between; gap:6px; margin:18px 0; flex-wrap:wrap }
  select,nav button { padding:10px; font-size:14px; border-radius:8px }
  select { min-width:0; flex:1 1 130px; max-width:100% }
  .page { max-width:700px; font:normal 21px/1.7 Georgia,serif; overflow:auto; outline:none }
  [role=status]:not(:empty) { text-align:center; padding:12px }
</style>
