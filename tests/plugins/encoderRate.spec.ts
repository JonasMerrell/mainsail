import { describe, expect, it } from 'vitest'
import { EncoderRateWindow, filamentArea, formatFlow } from '@/plugins/encoderRate'

describe('EncoderRateWindow', () => {
    it('needs a full window before it reports', () => {
        const w = new EncoderRateWindow(2500)
        w.push(0, 100)
        expect(w.rate(1000)).toBeNull()
        expect(w.rate(2500)).toBe(0)
    })

    it('averages whole encoder edges into a steady rate', () => {
        const w = new EncoderRateWindow(2500)
        // 2.88 mm edges at ~10 mm/s, status updates every 250 ms
        let d = 0
        for (let t = 0; t <= 10000; t += 250) {
            const edges = Math.floor((t / 1000) * (10 / 2.88))
            d = edges * 2.88
            w.push(t, d)
        }
        expect(w.rate(10000)).toBeGreaterThan(8.5)
        expect(w.rate(10000)).toBeLessThan(11.5)
    })

    it('falls to zero once the filament stops', () => {
        const w = new EncoderRateWindow(2500)
        w.push(0, 0)
        w.push(1000, 10)
        w.push(2000, 20)
        expect(w.rate(3000)).toBeCloseTo(8)
        expect(w.rate(4600)).toBe(0)
    })

    it('starts over when the counter resets', () => {
        const w = new EncoderRateWindow(2500)
        w.push(0, 150000)
        w.push(1000, 150010)
        w.push(2000, 0)
        expect(w.rate(3000)).toBeNull()
    })
})

describe('EncoderRateWindow clock', () => {
    it('starts over when the clock goes back', () => {
        const w = new EncoderRateWindow(2500)
        w.push(10000, 100)
        w.push(11000, 110)
        w.push(500, 120)
        expect(w.rate(2000)).toBeNull()
    })
})

describe('formatFlow', () => {
    it('shows mm/s and mm³/s for 1.75 mm filament', () => {
        expect(filamentArea(1.75)).toBeCloseTo(2.405, 3)
        expect(formatFlow(10, 1.75)).toBe('10.0 mm/s · 24.1 mm³/s')
    })
    it('shows a dash when still', () => {
        expect(formatFlow(0, 1.75)).toBe('—')
        expect(formatFlow(null, 1.75)).toBe('—')
    })
})
