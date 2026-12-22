import { describe, expect, it } from 'vitest'
import { commandAllowed, formatAge, pushChange, SensorChange, sensorSegments } from '@/plugins/tradRack'

describe('commandAllowed', () => {
    it('locks filament moves during a print, but not while paused', () => {
        expect(commandAllowed('idle', 'printing')).toBe(false)
        expect(commandAllowed('idle', 'paused')).toBe(true)
        expect(commandAllowed('idle', 'idle')).toBe(true)
    })

    it('allows resume only while paused', () => {
        expect(commandAllowed('paused', 'printing')).toBe(false)
        expect(commandAllowed('paused', 'idle')).toBe(false)
        expect(commandAllowed('paused', 'paused')).toBe(true)
    })
})

describe('sensor history', () => {
    it('ignores repeats and drops changes that ended before the window', () => {
        let h: SensorChange[] = []
        h = pushChange(h, 0, false, 1000)
        expect(pushChange(h, 10, false, 1000)).toBe(h)
        h = pushChange(h, 100, true, 1000)
        h = pushChange(h, 5000, false, 1000)
        expect(h).toEqual([
            { t: 100, on: true },
            { t: 5000, on: false },
        ])
    })

    it('splits the window into segments ending at now', () => {
        const h: SensorChange[] = [
            { t: 0, on: true },
            { t: 1500, on: false },
        ]
        expect(sensorSegments(h, 2000, 1000)).toEqual([
            { left: 0, width: 50, on: true },
            { left: 50, width: 50, on: false },
        ])
    })

    it('leaves time before the first sample blank', () => {
        expect(sensorSegments([{ t: 1500, on: true }], 2000, 1000)).toEqual([{ left: 50, width: 50, on: true }])
    })
})

describe('formatAge', () => {
    it('picks a unit', () => {
        expect(formatAge(5400)).toBe('5 s')
        expect(formatAge(185000)).toBe('3 min')
        expect(formatAge(7300000)).toBe('2 h')
    })
})
