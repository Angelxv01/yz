import { readFileSync, writeFileSync } from 'node:fs'
const read = path => readFileSync('dist/' + path, 'utf8')
const html = read('index.html')
  .replace(/<script[^>]+src="\/([^"]+)"><\/script>/, (_, path) =>
    '<script type="module">' + read(path).replaceAll('</script', '<\\/script') + '</script>')
  .replace(/<link[^>]+href="\/([^"]+)">/, (_, path) => '<style>' + read(path) + '</style>')
writeFileSync('dist/YZ-Sandbox.html', html)
