/**
 * Helpers for showing the spool that sits in each Trad Rack lane under the T0..Tn buttons.
 *
 * Lane → spool comes from Klipper's save_variables (`tr_lane<i>_spool_id`, written by the
 * Filaments page and the lane-change macros) and falls back to Moonraker's `lane_data`
 * namespace (keys `T<i>`). Spool details come from the Spoolman store.
 */

export interface LaneDataEntry {
    spool_id?: number
    color?: string
    material?: string
    name?: string
}

/** Trad Rack lane a tool number maps to (tool_map), or the tool number itself without a Trad Rack. */
export function laneForTool(tool: number, toolMap: unknown): number {
    if (Array.isArray(toolMap)) {
        const lane = toolMap[tool]
        if (typeof lane === 'number' && lane >= 0) return lane
    }
    return tool
}

/** Spool id in a lane, or null for an empty lane. save_variables win over lane_data. */
export function laneSpoolId(
    lane: number,
    saveVariables: Record<string, unknown> | null | undefined,
    laneData: Record<string, LaneDataEntry> | null | undefined
): number | null {
    const key = `tr_lane${lane}_spool_id`
    if (saveVariables && key in saveVariables) {
        const id = Number(saveVariables[key])
        // 0 means the lane was emptied
        return Number.isFinite(id) && id > 0 ? id : null
    }
    const id = Number(laneData?.[`T${lane}`]?.spool_id ?? 0)
    return Number.isFinite(id) && id > 0 ? id : null
}

const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/**
 * Short label for a spool: the filament name without the "SimpleCore" profile prefix and the
 * material, e.g. "SimpleCore ABS Sunlu grey" → "Sunlu grey". Falls back to the vendor name
 * (skipping "Generic").
 */
export function spoolShortName(
    filamentName: string | null | undefined,
    material: string | null | undefined,
    vendor: string | null | undefined
): string {
    let name = (filamentName ?? '').replace(/^\s*simplecore\b/i, '')
    if (material) name = name.replace(new RegExp(`(^|\\s)${escapeRe(material)}(?=\\s|$)`, 'i'), ' ')
    name = name.replace(/\s+/g, ' ').trim()
    if (name !== '') return name
    if (vendor && vendor.toLowerCase() !== 'generic') return vendor
    return ''
}

/** Remaining grams as a compact label, or null if Spoolman doesn't know it. */
export function formatGrams(grams: number | null | undefined): string | null {
    if (grams === null || grams === undefined || !Number.isFinite(grams)) return null
    const g = Math.max(0, grams)
    if (g >= 1000) return `${(g / 1000).toFixed(g >= 10000 ? 0 : 1)}kg`
    return `${Math.round(g)}g`
}
