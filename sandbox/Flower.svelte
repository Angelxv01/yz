<script lang="ts">
  import { flowerIcon } from './flowerIcons.ts'
  let { color, name }: {color:string, name:string} = $props()
  const palette:Record<string,string>={'红色':'#ee7060','紫色':'#af8ddd','青色':'#83d6cc','蓝色':'#78a9e3','橙色':'#ff993d','黑色':'#504661','黄色':'#ffdc50','绿色':'#96cb66','白色':'#fff','粉色':'#f6a0bc'}
</script>
{#if flowerIcon(name)}
  <img src={flowerIcon(name)} alt="" width="160" height="160" />
{:else}
<svg viewBox="-25 -25 50 50" aria-hidden="true">
  {#each Array(8) as _,i}
    <ellipse transform={'rotate('+45*i+')'} cy="-11" ry="11" rx="6" stroke="#48301e33" fill={palette[color] ?? '#ddd'}/>
  {/each}
  <circle r="7" fill="#ffbf48" stroke="#895c3855"/>
  <circle cx="-2" cy="-2" r="2" fill="#ffe59e"/>
</svg>
{/if}
<style>img{height:auto;object-fit:contain}</style>
