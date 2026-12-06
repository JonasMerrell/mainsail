/**
 * Flow rate from a cumulative distance counter (Trad Rack's `bowden_encoder_distance`, in mm).
 *
 * The encoder moves in whole edges (2.88 mm on the BTT SFS V2), so the rate between two status
 * updates jumps around. This averages over a sliding window: rate = (D(now) - D(now - window)) / window,
 * where D(t) is the last counter value known at time t. With no new counts the rate falls to 0 once the
 * window has passed.
 */
export class EncoderRateWindow {
    private samples: { t: number; d: number }[] = []

    constructor(private readonly windowMs = 2500) {}

    /** Record a counter value seen at time `t` (ms). */
    push(t: number, distance: number) {
        const last = this.samples[this.samples.length - 1]
        // a counter that jumps back or a clock that goes back (Klipper/host restart) starts over
        if (last && (t < last.t || last.d - distance > 1000)) this.samples = []
        else if (last && last.d === distance) return
        this.samples.push({ t, d: distance })
    }

    /** Average mm/s over the window ending at `now` (ms), or null before there's a full window of data. */
    rate(now: number): number | null {
        const start = now - this.windowMs
        // keep the newest sample at or before the window start as the baseline
        let base = -1
        for (let i = 0; i < this.samples.length; i++) if (this.samples[i].t <= start) base = i
        if (base > 0) this.samples.splice(0, base)
        if (base < 0) return null
        const atStart = this.samples[0].d
        const atNow = this.samples[this.samples.length - 1].d
        return ((atNow - atStart) * 1000) / this.windowMs
    }

    reset() {
        this.samples = []
    }
}

/** Filament cross-section in mm² (1.75 mm → 2.405 mm²). */
export function filamentArea(diameter: number): number {
    return Math.PI * (diameter / 2) ** 2
}

/** "9.7 mm/s · 23.4 mm³/s", or "—" while (almost) still or without data. */
export function formatFlow(rate: number | null, diameter: number): string {
    if (rate === null || Math.abs(rate) < 0.05) return '—'
    const volume = rate * filamentArea(diameter)
    return `${rate.toFixed(1)} mm/s · ${volume.toFixed(1)} mm³/s`
}

/**
 * Trad Rack bowden encoder samples, timed by Klipper's eventtime from notify_status_update rather than
 * the browser clock: a busy page (e.g. while loading) handles a backlog of updates at once, and
 * wall-clock timestamps would squeeze them together and inflate the rate.
 */
export const bowdenEncoder = {
    window: new EncoderRateWindow(),
    lastEventMs: null as number | null,
    lastWallMs: 0,

    /** Called for every notify_status_update. */
    record(status: { trad_rack?: { bowden_encoder_distance?: unknown } } | undefined, eventtime: unknown) {
        const distance = status?.trad_rack?.bowden_encoder_distance
        if (typeof distance !== 'number' || typeof eventtime !== 'number') return
        this.lastEventMs = eventtime * 1000
        this.lastWallMs = Date.now()
        this.window.push(this.lastEventMs, distance)
    },

    /** Smoothed mm/s now, on the printer's clock (extrapolated from the last update). */
    rate(): number | null {
        if (this.lastEventMs === null) return null
        return this.window.rate(this.lastEventMs + (Date.now() - this.lastWallMs))
    },

    reset() {
        this.window.reset()
        this.lastEventMs = null
    },
}
