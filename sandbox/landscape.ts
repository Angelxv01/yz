// A small, deterministic landscape for the empty reader.
export function drawLandscape(canvas: HTMLCanvasElement) {
  const c = canvas.getContext('2d')!
  let seed = 41
  const rand = () => (seed = seed * 16807 % 2147483647) / 2147483647
  c.fillStyle = '#e6ab68'
  c.beginPath()
  c.arc(705, 143, 91, 0, Math.PI * 2)
  c.fill()

  function pine(x: number, y: number, h: number) {
    c.fillRect(x-h*.008, y-h, h*.016, h)
    for (let i=1; i<=25; i++) {
      const t=i/28
      for (const sign of [-1,1]) {
        const w = sign*h*(.012+t*.16)*(.4+rand()*.65)
        const top = y-h+t*h
        c.beginPath()
        c.moveTo(x,top-h*.09)
        c.lineTo(x+w,top+h*rand()*.05)
        c.lineTo(x+w*.45,top)
        c.lineTo(x,top+h*.035)
        c.fill()
      }
    }
  }

  function ridge(points: number[][], color: string, trees: number) {
    c.fillStyle=color
    let noise=0
    for (let i=1; i<points.length; i++) {
      const [a,b]=points[i-1], [x,y]=points[i]
      for(let j=a; j<x; j++) {
        noise=noise*.91+rand()*5-2.5
        const height=b+(y-b)*(j-a)/(x-a)+noise
        c.fillRect(j,height,1,350-height)
        if (trees && rand()<.35) pine(j,height+6,10+rand()*trees)
      }
    }
  }
  ridge([[50,340],[330,180],[380,190],[485,96],[518,125],[544,116],[698,233],[828,150],[860,162],[934,115],[1190,340]],'#cbd4c4',0)
  ridge([[60,340],[277,211],[350,236],[430,186],[650,270],[831,196],[880,219],[1000,164],[1190,332]],'#96afa1',0)
  ridge([[75,350],[295,237],[560,306],[700,315],[901,241],[1070,220],[1180,348]],'#668f80',18)
  ridge([[30,345],[230,278],[450,327],[555,350],[710,350],[980,279],[1100,260],[1230,349]],'#386759',36)
  c.fillStyle='#214d41'
  for (const [x,h] of [[121,120],[165,180],[206,277],[253,160],[291,205],[350,110],[951,128],[1002,190],[1057,260],[1110,174]]) pine(x,350,h)
  for(let i=0;i<210;i++){
    const x=rand()*340
    pine(rand()<.5?x+62:1198-x,350,18+(340-x)*rand()*.34)
  }
  // Broken reflections across the lake.
  for(let y=0;y<130;y++){
    c.globalAlpha=.6*(1-y/130)
    c.drawImage(canvas,0,349-y,1260,1,rand()*36-18,350+y,1260,1)
  }
  c.globalAlpha=1
  c.fillStyle='#e6ab68'
  for(let i=0;i<32;i++) c.fillRect(630+rand()*110,351+rand()*65,rand()*55,2)
  const fade=c.createRadialGradient(630,250,375,630,250,614)
  fade.addColorStop(0,'white')
  fade.addColorStop(1,'transparent')
  c.globalCompositeOperation='destination-in'
  c.fillStyle=fade
  c.fillRect(0,0,1260,492)
  c.globalCompositeOperation='source-over'
  c.strokeStyle='#234d42'
  c.lineWidth=4
  for(const [x,y,w] of [[338,94,24],[392,48,31],[448,65,16]]) {
    c.beginPath()
    c.moveTo(x-w,y-9)
    c.quadraticCurveTo(x-6,y-9,x,y+5)
    c.quadraticCurveTo(x+7,y-12,x+w,y-14)
    c.stroke()
  }
}
