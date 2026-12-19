<script lang="ts">
  import { underline, type Highlight, type Span } from '../plugins/epub/annotations.ts'
  import { selectedText } from './underlines.ts'

  let { chapter, items, persist }: {
    chapter: HTMLElement, items: Highlight[], persist: (items: Highlight[]) => Promise<void>
  } = $props()
  let selection = $state<Span>()
  let target = $state<Span>()
  let active = $state.raw<Highlight>()
  let dialog: HTMLDialogElement
  let draft = $state(''), error = $state(''), busy = $state(false)

  function updateSelection() {
    if (!dialog.open && !busy) selection = selectedText(chapter)
  }

  function open(span: Span, item?: Highlight) {
    target = span
    active = item
    draft = error = ''
    selection = undefined
    document.getSelection()?.removeAllRanges()
    dialog.showModal()
  }

  $effect(() => {
    const element = chapter
    function inspect(event: MouseEvent) {
      const mark = (event.target as Element).closest('mark[data-yz]')
      if (!mark || selectedText(element)) return
      const item = items.find(h => h.id === mark.getAttribute('data-yz'))
      if (item) {
        event.preventDefault()
        event.stopPropagation()
        open(item,item)
      }
    }
    element.addEventListener('click',inspect,true)
    return () => element.removeEventListener('click',inspect,true)
  })

  async function commit(next: Highlight[]) {
    busy = true
    try {
      await persist(next)
      selection = undefined
      error = ''
      dialog.close()
      document.getSelection()?.removeAllRanges()
    } catch { error = 'Salvataggio non riuscito. Riprova.' }
    finally { busy = false }
  }
  function apply(span: Span, content = '') {
    return commit(underline(items,span,chapter.textContent ?? '',content))
  }
  function remove() {
    if (!active || !confirm('Eliminare la sottolineatura e le sue eventuali note?')) return
    commit(items.filter(h => h.id !== active?.id))
  }
</script>

<svelte:document onselectionchange={updateSelection} />
{#if selection}
  <div class="tools" role="toolbar" tabindex="-1" aria-label="Annotazioni" onmousedown={e => e.preventDefault()}>
    <button disabled={busy} onclick={() => selection && apply(selection)}>Sottolinea</button>
    <button disabled={busy} onclick={() => selection && open(selection)}>+ Nota</button>
    <button aria-label="Annulla selezione" onclick={() => document.getSelection()?.removeAllRanges()}>×</button>
    {#if error}<span role="alert">{error}</span>{/if}
  </div>
{/if}
<dialog bind:this={dialog} aria-label="Annotazione" oncancel={e => { if (busy) e.preventDefault() }}>
  <div class="line">
    <h3>{active ? 'Sottolineatura' : 'Nuova nota'}</h3>
    <button class="light" disabled={busy} aria-label="Chiudi note" onclick={() => dialog.close()}>×</button>
  </div>
  {#each active?.notes ?? [] as note (note.id)}
    <blockquote>{note.context}</blockquote>
    <div class="note">{note.content}</div>
  {/each}
  {#if target}
    <label for="draft">Aggiungi una nota a questo passaggio</label>
    <blockquote>{chapter.textContent?.slice(target.start,target.end)}</blockquote>
    <textarea id="draft" placeholder="Scrivi una nota…" bind:value={draft}></textarea>
    {#if error}<div role="alert">{error}</div>{/if}
    <div class="line">
      <button disabled={busy || !draft.trim()} onclick={() => target && apply(target,draft)}>Salva nota</button>
      {#if active}<button class="light danger" disabled={busy} onclick={remove}>Elimina sottolineatura</button>{/if}
    </div>
  {/if}
</dialog>

<style>
  .tools { position:absolute; bottom:max(10px,env(safe-area-inset-bottom)); left:50%; transform:translateX(-50%); display:flex; gap:4px; background:#154c40; padding:3px; border-radius:12px; box-shadow:0 3px 14px #0002; white-space:nowrap; z-index:2 }
  .tools button { padding:9px 14px }
  .tools button:hover { background:#32715e }
  .tools span { position:absolute; bottom:100%; background:white; padding:6px }
  dialog { width:min(440px,94vw); max-height:85dvh; padding:20px; border:1px solid #879e9180; border-radius:14px; color:inherit; background:#faf9f5; overflow-wrap:anywhere }
  :global(.dark) dialog { background:#182521 }
  :global(.dark) textarea { background:#243830 }
  :global(.dark) .light { color:#193e35 }
  dialog::backdrop { background:#13231d66 }
  h3 { margin:0 }
  label { display:block; font-size:14px; margin-top:18px }
  blockquote { margin:10px 0; border-left:3px solid #d5a042; padding-left:12px; font:17px/1.5 Georgia; max-height:18dvh; overflow:auto }
  .note { white-space:pre-wrap; padding-bottom:12px; border-bottom:1px solid #879e9180 }
  textarea { height:96px; margin-top:6px }
</style>
