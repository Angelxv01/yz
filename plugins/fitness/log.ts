import type { Storage, BackupPolicy, RecordData } from '../../packages/plugin-sdk/index.ts'

export const modes = ['Da registrare', 'Completa', 'Compatta', 'Minima', 'Saltata']
export const sessions = ['Mar · Forza A', 'Gio · Forza B', 'Ven · Cardio']
export const ratings = ['Energia', 'Fame', 'Stress']
export type Week = {
  weights: (number | undefined | null)[]
  waist?: number
  steps?: number
  workouts: string[]
  scores: (number | undefined | null)[]
  notes: string
}
export function blank(): Week {
  return { weights: [null,null,null], workouts: sessions.map(() => modes[0]), scores: [null,null,null], notes: '' }
}

// Calendar keys use local dates. UTC arithmetic avoids daylight-saving shifts.
export function shift(day: string, days: number) {
  const d = new Date(day + 'T00:00:00Z')
  d.setUTCDate(d.getUTCDate() + days)
  return d.toISOString().slice(0,10)
}
export function monday(now = new Date()) {
  const local = new Date(+now - now.getTimezoneOffset()*60000).toISOString().slice(0,10)
  return shift(local, -(now.getDay()+6)%7)
}
function validate(w: Week) {
  const triple = (v: unknown) => Array.isArray(v) && v.length === 3
  const positive = (v: unknown) => typeof v === 'number' && Number.isFinite(v) && v > 0
  if (!w || !triple(w.weights) || !w.weights.every(x => x == null || positive(x))
    || (w.waist !== undefined && !positive(w.waist))
    || (w.steps !== undefined && (!Number.isSafeInteger(w.steps) || w.steps < 0))
    || !triple(w.workouts) || !w.workouts.every(x => modes.includes(x))
    || !triple(w.scores) || !w.scores.every(x => x == null || (Number.isInteger(x) && x >= 1 && x <= 10))
    || typeof w.notes !== 'string' || w.notes.length > 600) throw Error('Controlla i valori della settimana.')
}
function decode(row: RecordData): Week {
  if (row.date !== row.id + 'T00:00:00.000Z' || shift(row.id,0) !== row.id ||
      new Date(row.date).getUTCDay() !== 1) throw Error('Settimana non valida')
  const week = JSON.parse(row.text)
  validate(week)
  return week
}
export const backupPolicy: BackupPolicy = {
  validate: decode,
  replace: (a,b) => !!a.updatedAt && !!b.updatedAt && a.updatedAt > b.updatedAt
}
export function activate(storage: Storage) {
  return {
    async read(id: string) {
      const row = await storage.get(id)
      return row ? decode(row) : blank()
    },
    async save(id: string, week: Week) {
      validate(week)
      const row = { id, date: id + 'T00:00:00.000Z', title:'Fitness', updatedAt:new Date().toISOString(), text:JSON.stringify(week) }
      decode(row)
      await storage.put(row)
    },
    remove: storage.remove,
    report
  }
}
function mean(w: Week) {
  const values = w.weights.filter((n): n is number => n != null)
  return values.length ? values.reduce((a,b) => a+b,0)/values.length : undefined
}
function fmt(n: number) { return n.toLocaleString('it-IT',{minimumFractionDigits:1, maximumFractionDigits:1}) }
function measure(n: number | undefined, previous: number | undefined, unit: string) {
  if (n == null) return 'ND'
  const delta = previous == null ? '' : ' (Δ ' + (n > previous ? '+' : '') + fmt(n-previous) + ' ' + unit + ')'
  return fmt(n) + ' ' + unit + delta
}
export function report(id: string, w: Week, prev: Week) {
  const date = (d: string) => d.split('-').reverse().join('/')
  const done = w.workouts.filter(x => modes.slice(1,4).includes(x)).length
  const count = w.weights.filter(x => x != null).length
  return [
    'YZ Fitness  ·  ' + date(id) + ' – ' + date(shift(id,6)),
    '', 'Peso medio  ' + measure(mean(w),mean(prev),'kg') + '  ·  ' + count + ' pesate',
    'Vita all’ombelico  ' + measure(w.waist,prev.waist,'cm'),
    'Passi al giorno  ' + (w.steps?.toLocaleString('it-IT') ?? 'ND'),
    'Δ rispetto alla settimana precedente, se disponibile',
    '', 'Sedute svolte  ' + done + '/3',
    ...sessions.map((label,i) => label + '  ·  ' + w.workouts[i]),
    '', ...ratings.map((label,i) => label + '  ' + (w.scores[i] == null ? 'ND' : w.scores[i] + '/10')),
    '', 'Difficoltà e osservazioni', w.notes.trim() || '—'
  ].join('\n')
}
