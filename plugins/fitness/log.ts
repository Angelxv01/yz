import type { Storage, BackupPolicy, RecordData } from '../../packages/plugin-sdk/index.ts'

import {
  applySessions, definitions, label, legacyWorkouts, modes, sessionsAt, validateSessions,
  type Plan, type Session, type Workout
} from './schedule.ts'

export const ratings = ['Energia', 'Fame', 'Stress']
export type Week = {
  weights: (number | undefined | null)[]
  waist?: number | null
  steps?: number | null
  workouts: Workout[]
  custom?: boolean
  scores: (number | undefined | null)[]
  notes: string
}
export function blank(sessions?: Session[]): Week {
  return { weights: [null,null,null], workouts: applySessions(sessions), scores: [null,null,null], notes: '' }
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
    || (w.waist != null && !positive(w.waist))
    || (w.steps != null && (!Number.isSafeInteger(w.steps) || w.steps < 0))
    || !Array.isArray(w.workouts) || !w.workouts.every(x => modes.includes(x.status))
    || (w.custom !== undefined && typeof w.custom !== 'boolean')
    || !triple(w.scores) || !w.scores.every(x => x == null || (Number.isInteger(x) && x >= 1 && x <= 10))
    || typeof w.notes !== 'string' || w.notes.length > 600) throw Error('Controlla i valori della settimana.')
  validateSessions(w.workouts)
}

const prefix = 'plan:'
function dateOf(id: string) {
  const date = id + 'T00:00:00.000Z'
  if (shift(id,0) !== id || new Date(date).getUTCDay() !== 1) throw Error('Settimana non valida')
  return date
}

function decodeWeek(row: RecordData): Week {
  if (row.date !== dateOf(row.id)) throw Error('Settimana non valida')
  const week = JSON.parse(row.text)
  if (typeof week.workouts?.[0] === 'string') week.workouts = legacyWorkouts(week.workouts)
  validate(week)
  return week
}

function decodePlan(row: RecordData): Plan {
  const from = row.id.slice(prefix.length)
  if (row.date !== dateOf(from)) throw Error('Data del programma non valida')
  const sessions = JSON.parse(row.text)
  validateSessions(sessions)
  if (sessions.some((s: Session) => 'status' in s)) throw Error('Programma non valido')
  return {from, sessions}
}

function plansFrom(rows: RecordData[]) {
  return rows.filter(r => r.id.startsWith(prefix)).map(decodePlan)
    .sort((a,b) => a.from.localeCompare(b.from))
}

export const backupPolicy: BackupPolicy = {
  validate: row => row.id.startsWith(prefix) ? decodePlan(row) : decodeWeek(row),
  replace: (a,b) => !!a.updatedAt && !!b.updatedAt && a.updatedAt > b.updatedAt
}

function weekRow(id: string, week: Week, updatedAt: string) {
  validate(week)
  return { id, date: dateOf(id), title: 'Fitness', updatedAt, text: JSON.stringify(week) }
}

export function activate(storage: Storage) {
  async function plans() {
    return plansFrom(await storage.snapshot({from: prefix, to: prefix + '9999-12-31'}))
  }
  return {
    plans,
    async read(id: string, schedule?: Plan[]) {
      const row = await storage.get(id)
      return row ? decodeWeek(row) : blank(sessionsAt(schedule ?? await plans(),id))
    },
    async save(id: string, week: Week) {
      await storage.put(weekRow(id,week,new Date().toISOString()))
    },
    async schedule(from: string, sessions: Session[]) {
      if (from < monday()) throw Error('Scegli un lunedì corrente o futuro.')
      validateSessions(sessions)
      const updatedAt = new Date().toISOString()
      const plan = {id: prefix + from, date: dateOf(from), title: 'Programma Fitness',
        updatedAt, text: JSON.stringify(definitions(sessions))}
      const before = await storage.snapshot()
      const next = plansFrom(before).find(p => p.from > from)
      const updates: RecordData[] = [plan]
      for (const row of before) {
        if (row.id.startsWith(prefix) || row.id < from || (next && row.id >= next.from)) continue
        const week = decodeWeek(row)
        if (week.custom) continue
        const workouts = applySessions(sessions,week.workouts)
        if (JSON.stringify(workouts) !== JSON.stringify(week.workouts)) {
          updates.push(weekRow(row.id,{...week,workouts},updatedAt))
        }
      }
      await storage.appendIfUnchanged(before,[],updates)
    },
    async remove(id: string) {
      dateOf(id)
      await storage.remove(id)
    },
    report
  }
}
function mean(w: Week) {
  const values = w.weights.filter((n): n is number => n != null)
  return values.length ? values.reduce((a,b) => a+b,0)/values.length : undefined
}
function fmt(n: number) { return n.toLocaleString('it-IT',{minimumFractionDigits:1, maximumFractionDigits:1}) }
function measure(n: number | null | undefined, previous: number | null | undefined, unit: string) {
  if (n == null) return 'ND'
  const delta = previous == null ? '' : ' (Δ ' + (n > previous ? '+' : '') + fmt(n-previous) + ' ' + unit + ')'
  return fmt(n) + ' ' + unit + delta
}
export function report(id: string, w: Week, prev: Week) {
  const date = (d: string) => d.split('-').reverse().join('/')
  const done = w.workouts.filter(x => modes.slice(1,4).includes(x.status)).length
  const count = w.weights.filter(x => x != null).length
  return [
    'YZ Fitness  ·  ' + date(id) + ' – ' + date(shift(id,6)),
    '', 'Peso medio  ' + measure(mean(w),mean(prev),'kg') + '  ·  ' + count + ' pesate',
    'Vita all’ombelico  ' + measure(w.waist,prev.waist,'cm'),
    'Passi al giorno  ' + (w.steps?.toLocaleString('it-IT') ?? 'ND'),
    'Δ rispetto alla settimana precedente, se disponibile',
    '', w.workouts.length ? 'Sedute svolte  ' + done + '/' + w.workouts.length : 'Nessuna seduta prevista',
    ...w.workouts.map(w => label(w) + '  ·  ' + w.status),
    '', ...ratings.map((label,i) => label + '  ' + (w.scores[i] == null ? 'ND' : w.scores[i] + '/10')),
    '', 'Difficoltà e osservazioni', w.notes.trim() || '—'
  ].join('\n')
}
