import { describe, expect, it } from 'vitest'
import { formatGrams, laneForTool, laneSpoolId, spoolShortName } from '@/plugins/toolSpool'

describe('laneForTool', () => {
    it('uses the trad rack tool map', () => {
        expect(laneForTool(2, [0, 1, 5])).toBe(5)
    })
    it('falls back to the tool number', () => {
        expect(laneForTool(3, undefined)).toBe(3)
        expect(laneForTool(3, [0, 1])).toBe(3)
    })
})

describe('laneSpoolId', () => {
    const laneData = { T4: { spool_id: 7 }, T1: { spool_id: 9 } }
    it('prefers save_variables', () => {
        expect(laneSpoolId(1, { tr_lane1_spool_id: 22 }, laneData)).toBe(22)
    })
    it('treats 0 in save_variables as empty', () => {
        expect(laneSpoolId(1, { tr_lane1_spool_id: 0 }, laneData)).toBeNull()
    })
    it('falls back to lane_data', () => {
        expect(laneSpoolId(4, { tr_lane1_spool_id: 22 }, laneData)).toBe(7)
    })
    it('returns null for an unknown lane', () => {
        expect(laneSpoolId(8, {}, laneData)).toBeNull()
        expect(laneSpoolId(8, null, null)).toBeNull()
    })
})

describe('spoolShortName', () => {
    it('drops the profile prefix and material', () => {
        expect(spoolShortName('SimpleCore ABS Sunlu grey', 'ABS', 'Sunlu')).toBe('Sunlu grey')
        expect(spoolShortName('Simplecore Gizmo Dorks PC', 'PC', 'Gizmo Dorks')).toBe('Gizmo Dorks')
        expect(spoolShortName('Fiberon PPS-CF', 'PPS-CF', 'Fiberon')).toBe('Fiberon')
    })
    it('does not strip the material from inside a word', () => {
        expect(spoolShortName('SimpleCore PLA PLAtinum', 'PLA', null)).toBe('PLAtinum')
    })
    it('falls back to the vendor, skipping Generic', () => {
        expect(spoolShortName('SimpleCore ASA', 'ASA', 'Polymaker')).toBe('Polymaker')
        expect(spoolShortName('SimpleCore ASA', 'ASA', 'Generic')).toBe('')
    })
})

describe('formatGrams', () => {
    it('formats grams', () => {
        expect(formatGrams(812.4)).toBe('812g')
        expect(formatGrams(1000)).toBe('1.0kg')
        expect(formatGrams(-3)).toBe('0g')
        expect(formatGrams(null)).toBeNull()
    })
})
