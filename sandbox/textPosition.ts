// Index only chapter text, excluding the reader stylesheet in the shadow root.
export function textPosition(fragment: DocumentFragment, host: HTMLElement) {
  const walker = document.createTreeWalker(fragment, NodeFilter.SHOW_TEXT)
  const nodes: { text: Text, start: number }[] = []
  let length = 0
  while (walker.nextNode()) {
    const text = walker.currentNode as Text
    if (text.data.trim()) nodes.push({text, start:length})
    length += text.length
  }

  const range = document.createRange()
  function rect(text: Text, offset: number) {
    range.setStart(text,offset)
    range.setEnd(text,offset+1)
    return range.getBoundingClientRect()
  }
  // Find the first text node, then character, on the first visible line.
  function first(count: number, visible: (i: number) => boolean) {
    let low = 0, high = count
    while (low < high) {
      const mid = Math.floor((low+high)/2)
      if (visible(mid)) high = mid
      else low = mid+1
    }
    return low
  }
  return {
    read() {
      if (host.scrollTop <= 1) return 0
      const top = host.getBoundingClientRect().top + host.clientTop
      const node = nodes[first(nodes.length, i => {
        range.selectNodeContents(nodes[i].text)
        return range.getBoundingClientRect().bottom > top
      })]
      if (!node) return length
      return node.start + first(node.text.length, i => rect(node.text,i).bottom > top)
    },
    restore(offset: number) {
      if (!offset) return
      const node = nodes[first(nodes.length, i => nodes[i].start + nodes[i].text.length > offset)]
      if (!node) {
        // The text index ends before a trailing image or other non-text content.
        if (offset >= length) host.scrollTop = host.scrollHeight
        return
      }
      const line = rect(node.text,Math.max(0,offset-node.start))
      host.scrollTop += line.top - host.getBoundingClientRect().top - host.clientTop
    }
  }
}
