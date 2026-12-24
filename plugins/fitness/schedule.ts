export const days = ['Lunedì', 'Martedì', 'Mercoledì', 'Giovedì', 'Venerdì', 'Sabato', 'Domenica']
export const modes = ['Da registrare', 'Completa', 'Compatta', 'Minima', 'Saltata']
export type Session = { id: string, day: number, name: string }
export type Workout = Session & { status: string }
export type Plan = { from: string, sessions: Session[] }

// These identities and their order also decode the original three positional statuses.
const original: Session[] = [
  { id: 'strength-a', day: 1, name: 'Forza A' },
  { id: 'strength-b', day: 3, name: 'Forza B' },
  { id: 'cardio', day: 4, name: 'Cardio' }
]

export function label(s: Session) {
  return days[s.day].slice(0,3) + ' · ' + s.name
}

export function definitions(sessions: Session[]) {
  return sessions.map(({id,day,name}) => ({id,day,name}))
}

export function sessionsAt(plans: Plan[], monday: string) {
  const active = plans.findLast(plan => plan.from <= monday)
  return definitions(active?.sessions ?? original)
}

export function validateSessions(sessions: Session[]) {
  const seen = new Set<string>()
  if (!Array.isArray(sessions)) throw Error('Programma non valido')
  for (const s of sessions) {
    if (!s || typeof s.id !== 'string' || !s.id.trim() || seen.has(s.id)
      || !Number.isInteger(s.day) || s.day < 0 || s.day >= days.length
      || typeof s.name !== 'string' || !s.name.trim() || /[\r\n]/.test(s.name)) {
      throw Error('Sessione non valida')
    }
    seen.add(s.id)
  }
}

export function legacyWorkouts(statuses: string[]): Workout[] {
  if (statuses.length !== original.length) throw Error('Scheda incompleta')
  return original.map((s,i) => ({...s, status: statuses[i]}))
}

export function applySessions(sessions: Session[] = original, previous: Workout[] = [], keepLogged = true): Workout[] {
  validateSessions(sessions)
  const byId = new Map(previous.map(w => [w.id, w]))
  const result = definitions(sessions).map(s => {
    const status = byId.get(s.id)?.status ?? modes[0]
    byId.delete(s.id)
    return {...s, status}
  })
  // Removing a recurring session must not erase a logged outcome.
  if (keepLogged) {
    for (const w of byId.values()) if (w.status !== modes[0]) result.push({...w})
  }
  return result
}
