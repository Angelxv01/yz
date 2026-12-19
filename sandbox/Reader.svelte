<script lang="ts">
  import { onDestroy, tick } from 'svelte'
  import type { Book, readBook as read } from '../plugins/epub/epub.js'
  import { drawLandscape } from './landscape.ts'

  let { readBook, close }: { readBook: typeof read, close: () => void } = $props()
  let book = $state.raw<Book>()
  let index = $state(0), size = $state(21), dark = $state(false)
  let message = $state(''), dragging = $state(false)
  let input: HTMLInputElement, host: HTMLDivElement
  let select = $state<HTMLSelectElement>()
  let request = 0

  function clearBook() {
    request++
    book = undefined
    message = ''
    host.shadowRoot?.replaceChildren()
    window.scrollTo(0,0)
  }
  onDestroy(() => { request++ })

  async function display(i: number, file?: File, anchor = '') {
    const id = ++request
    message = 'Apertura…'
    try {
      const current = file ? await readBook(file) : book
      if (!current) return
      const fragment = await current.section(i)
      if (id !== request) return
      const root = host.shadowRoot ?? host.attachShadow({mode:'open'})
      const style = document.createElement('style')
      style.textContent = `
        :host { overflow-wrap:anywhere }
        h1,h2,h3 { line-height:1.25 }
        h1 { font-size:1.65em }
        a { color:inherit }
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
      root.replaceChildren(style,fragment)
      book = current
      index = i
      message = ''
      await tick()
      if (id !== request) return
      host.focus({preventScroll:true})
      window.scrollTo(0,0)
      if (anchor) root.getElementById(anchor)?.scrollIntoView()
    } catch {
      if (id !== request) return
      if (select) select.selectedIndex = index
      message = file ? 'Scegli un file EPUB valido senza DRM.' : 'Impossibile leggere questa sezione.'
    }
  }
</script>

<svelte:window ondragover={e => {e.preventDefault(); dragging = true}}
  ondragleave={e => {if (!e.relatedTarget) dragging = false}}
  ondrop={e => {
    e.preventDefault()
    dragging = false
    const file = e.dataTransfer?.files[0]
    if (file) display(0,file)
  }} />

<div class="line">
  <h1>EPUB</h1>
  <button class="light" onclick={close}>Chiudi plugin ×</button>
</div>
<input hidden type="file" accept=".epub,application/epub+zip" bind:this={input}
  onchange={() => {
    const file = input.files?.[0]
    if (file) display(0,file)
    input.value = ''
  }} />
<div class="reader" class:dragging class:dark={dark && !!book}>
  {#if book}
    <div class="line">
      <b>{book.title}</b>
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
  <div role="status">{message}</div>
  <div class="page" hidden={!book} bind:this={host} tabindex="-1" style:font-size={size+'px'}></div>
  {#if book}
    <nav>
      <button disabled={index === 0} onclick={() => display(index-1)}>← Indietro</button>
      {index+1} / {book.names.length}
      <button disabled={index === book.names.length-1} onclick={() => display(index+1)}>Avanti →</button>
    </nav>
  {/if}
</div>

<style>
  .reader { margin-top:24px; padding:clamp(12px,3vw,32px); border-radius:16px; overflow-wrap:anywhere }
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
  .page { max-width:700px; margin:2em auto; font:normal 21px/1.7 Georgia,serif; overflow:auto; outline:none }
  [role=status]:not(:empty) { text-align:center; padding:12px }
</style>
