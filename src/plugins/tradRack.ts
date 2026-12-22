/** Helpers for the Trad Rack page: which commands may run now, and the sensor history strip. */

export type PrintState = 'idle' | 'printing' | 'paused'

/**
 * When a button may be used:
 * - idle: not while a print is running (paused is fine); it moves filament or the selector
 * - paused: only while a print is paused
 * - always: also during a print
 */
export type CommandAvailability = 'idle' | 'paused' | 'always'

export function commandAllowed(when: CommandAvailability, state: PrintState): boolean {
    if (when === 'always') return true
    if (when === 'paused') return state === 'paused'
    return state !== 'printing'
}

export interface SensorChange {
    /** ms */
    t: number
    /** null = not reported */
    on: boolean | null
}

export interface SensorSegment {
    /** percent of the window */
    left: number
    width: number
    on: boolean | null
}

/** Add a state to the history, dropping changes that ended before the window. Returns a new list. */
export function pushChange(history: SensorChange[], t: number, on: boolean | null, windowMs: number): SensorChange[] {
    const last = history[history.length - 1]
    if (last && last.on === on) return history
    const next = [...history, { t, on }]
    const start = t - windowMs
    // the newest change at or before the window start still covers the start of the window
    let first = 0
    for (let i = 0; i < next.length; i++) if (next[i].t <= start) first = i
    return next.slice(first)
}

/** The last `windowMs` as coloured segments, oldest on the left, `now` at the right edge. */
export function sensorSegments(history: SensorChange[], now: number, windowMs: number): SensorSegment[] {
    const start = now - windowMs
    const out: SensorSegment[] = []
    history.forEach((change, i) => {
        const from = Math.max(change.t, start)
        const to = Math.min(history[i + 1]?.t ?? now, now)
        if (to <= from) return
        out.push({
            left: ((from - start) / windowMs) * 100,
            width: ((to - from) / windowMs) * 100,
            on: change.on,
        })
    })
    return out
}

/** "5 s", "3 min", "2 h" */
export function formatAge(ms: number): string {
    const s = Math.max(0, Math.floor(ms / 1000))
    if (s < 60) return `${s} s`
    if (s < 3600) return `${Math.floor(s / 60)} min`
    return `${Math.floor(s / 3600)} h`
}
