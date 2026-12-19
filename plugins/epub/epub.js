import JSZip from 'jszip'
import DOMPurify from 'dompurify'

const elements = (doc, name) => [...doc.getElementsByTagNameNS('*', name)]
const imageTypes = {
  jpg: 'jpeg', jpeg: 'jpeg', png: 'png', gif: 'gif', svg: 'svg+xml', webp: 'webp', avif: 'avif'
}

function resolve(path, relativeTo = '') {
  if (!path) return null
  const base = relativeTo.split('/').map(encodeURIComponent).join('/')
  const url = new URL(path, 'https://epub.invalid/' + base)
  if (url.origin !== 'https://epub.invalid') return null
  return decodeURIComponent(url.pathname.slice(1))
}

export async function readBook(file) {
  const parser = new DOMParser()
  const bytes = await file.arrayBuffer()
  const [zip, digest] = await Promise.all([JSZip.loadAsync(bytes), crypto.subtle.digest('SHA-256',bytes)])
  const id = Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2,'0')).join('')
  async function xml(path) {
    const entry = zip.file(path)
    if (!entry) throw Error('Missing document')
    const doc = parser.parseFromString(await entry.async('string'), 'application/xml')
    if (elements(doc, 'parsererror').length) throw Error('Invalid XML')
    return doc
  }

  const container = await xml('META-INF/container.xml')
  const path = elements(container,'rootfile')[0].getAttribute('full-path')
  const opf = await xml(path)
  const manifest = new Map(elements(opf,'item').map(item =>
    [item.id, resolve(item.getAttribute('href'),path)]))
  const paths = elements(opf,'itemref').map(ref => manifest.get(ref.getAttribute('idref')))
    .filter(p => p && zip.file(p))
  if (!paths.length) throw Error('Empty book')
  const title = elements(opf,'title')[0]?.textContent.trim() || file.name
  const labels = new Map()
  const nav = elements(opf,'item').find(item => item.getAttribute('properties')?.split(/\s+/).includes('nav'))
  const toc = manifest.get(nav?.id || elements(opf,'spine')[0]?.getAttribute('toc'))
  if (toc) {
    try {
      const index = await xml(toc)
      for (const link of elements(index,nav ? 'a' : 'content')) {
        const target = resolve(link.getAttribute(nav ? 'href' : 'src'),toc)
        const label = nav ? link : elements(link.parentElement,'text')[0]
        if (label && !labels.has(target)) labels.set(target,label.textContent.trim())
      }
    } catch { /* The spine works even if the table of contents is damaged. */ }
  }

  async function section(i) {
    const doc = await xml(paths[i])
    const body = elements(doc,'body')[0]
    if (!body) throw Error('Missing body')
    for (const image of elements(body,'image')) {
      const img = doc.createElementNS('http://www.w3.org/1999/xhtml','img')
      img.setAttribute('src',image.getAttribute('xlink:href') || image.getAttribute('href') || '')
      ;(image.closest('svg') || image).replaceWith(img)
    }
    // Strip active content and resource URLs before importing any markup.
    for (const el of body.querySelectorAll('*')) {
      const source = el.localName === 'img' ? el.getAttribute('src') :
        el.localName === 'a' ? el.getAttribute('href') : null
      for (const attr of [...el.attributes]) {
        if (!['id','alt','lang','colspan','rowspan'].includes(attr.name)) el.removeAttributeNode(attr)
      }
      if (source) el.setAttribute('data-ref',source)
    }
    const fragment = DOMPurify.sanitize(body.innerHTML, {
      RETURN_DOM_FRAGMENT:true,
      ALLOWED_TAGS:'section article aside div p span h1 h2 h3 h4 h5 h6 em i strong b u s small sub sup br hr blockquote cite q ol ul li dl dt dd figure figcaption img a pre code table thead tbody tr th td ruby rt'.split(' '),
      ALLOWED_ATTR:['id','alt','lang','colspan','rowspan']
    })
    for (const el of fragment.querySelectorAll('[data-ref]')) {
      const ref = el.dataset.ref
      delete el.dataset.ref
      const target = resolve(ref, paths[i])
      if (!target) continue
      if (el.localName === 'img') {
        const image = zip.file(target)
        const type = imageTypes[target.split('.').pop().toLowerCase()]
        if (image && type) el.src = 'data:image/' + type + ';base64,' + await image.async('base64')
      } else {
        const index = paths.indexOf(target)
        if (index >= 0) {
          el.href = '#'
          el.dataset.index = index
          el.dataset.anchor = decodeURIComponent(ref.split('#')[1] || '')
        }
      }
    }
    return fragment
  }
  const author = elements(opf,'creator').map(el => el.textContent.trim()).join(', ')
  // Count text only, without decoding images or retaining chapter DOMs.
  const lengths = []
  for (const path of paths) {
    try {
      const body = elements(await xml(path), 'body')[0]
      body.querySelectorAll('style,script,svg').forEach(el => el.remove())
      lengths.push(Math.max(1,body.textContent.length))
    } catch { lengths.push(1) }
  }
  return { id, author, lengths, title, section, names: paths.map((p,i) => labels.get(p) || 'Sezione ' + (i+1)) }
}
