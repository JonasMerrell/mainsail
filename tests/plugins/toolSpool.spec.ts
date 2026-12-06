import { describe, expect, it } from 'vitest'
import {
    formatGrams,
    laneChangeGcode,
    laneForTool,
    laneSpoolId,
    planLaneAssignment,
    planLaneSwap,
    spoolShortName,
} from '@/plugins/toolSpool'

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

describe('planLaneAssignment', () => {
    const map = { 0: 21, 1: 22, 4: null, 5: 25 }
    it('assigns a spool to an empty lane', () => {
        expect(planLaneAssignment(map, 4, 30)).toEqual([{ lane: 4, spoolId: 30 }])
    })
    it('swaps when the spool is already in another lane', () => {
        expect(planLaneAssignment(map, 0, 25)).toEqual([
            { lane: 0, spoolId: 25 },
            { lane: 5, spoolId: 21 },
        ])
    })
    it('moves a spool into an empty lane, emptying the old one', () => {
        expect(planLaneAssignment(map, 4, 22)).toEqual([
            { lane: 4, spoolId: 22 },
            { lane: 1, spoolId: null },
        ])
    })
    it('clears a lane and does nothing for no change', () => {
        expect(planLaneAssignment(map, 1, null)).toEqual([{ lane: 1, spoolId: null }])
        expect(planLaneAssignment(map, 1, 22)).toEqual([])
    })
})

describe('planLaneSwap', () => {
    it('swaps two lanes', () => {
        expect(planLaneSwap({ 0: 21, 4: null }, 0, 4)).toEqual([
            { lane: 0, spoolId: null },
            { lane: 4, spoolId: 21 },
        ])
        expect(planLaneSwap({ 0: 21 }, 0, 0)).toEqual([])
    })
})

describe('laneChangeGcode', () => {
    it('writes save_variables and follows the loaded lane', () => {
        expect(
            laneChangeGcode(
                [
                    { lane: 0, spoolId: 25 },
                    { lane: 5, spoolId: 21 },
                ],
                5
            )
        ).toEqual([
            'SAVE_VARIABLE VARIABLE=tr_lane0_spool_id VALUE=25',
            'SAVE_VARIABLE VARIABLE=tr_lane5_spool_id VALUE=21',
            'SET_ACTIVE_SPOOL ID=21',
        ])
    })
    it('clears the active spool when the loaded lane is emptied', () => {
        expect(laneChangeGcode([{ lane: 2, spoolId: null }], 2)).toEqual([
            'SAVE_VARIABLE VARIABLE=tr_lane2_spool_id VALUE=0',
            'CLEAR_ACTIVE_SPOOL',
        ])
        expect(laneChangeGcode([{ lane: 2, spoolId: null }], null)).toEqual([
            'SAVE_VARIABLE VARIABLE=tr_lane2_spool_id VALUE=0',
        ])
    })
})
