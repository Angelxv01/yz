import { svelte } from '@sveltejs/vite-plugin-svelte'
export default {
  plugins: [svelte()],
  build: { rollupOptions: { output: { inlineDynamicImports: true } } }
}
