<template>
    <div class="tr-lanes">
        <div v-if="trackingMismatch" class="tr-lanes__warning px-4 py-2 text-caption">
            <v-icon small color="warning" class="mr-1">{{ mdiAlertOutline }}</v-icon>
            {{ trackingMismatch }}
        </div>
        <v-list dense class="py-0">
            <template v-for="(lane, index) in lanes">
                <v-divider v-if="index > 0" :key="'d' + lane.lane" />
                <v-list-item
                    :key="'l' + lane.lane"
                    class="tr-lane px-3"
                    :class="{ 'tr-lane--active': lane.active, 'tr-lane--empty': lane.spoolId === null }">
                    <div class="tr-lane__tool mr-2">
                        <span>T{{ lane.lane }}</span>
                    </div>
                    <div class="tr-lane__icon mr-3">
                        <spool-icon
                            v-if="lane.spoolId !== null"
                            :color="lane.color"
                            :multi-color-hexes="lane.multiColorHexes"
                            :multi-color-direction="lane.multiColorDirection"
                            @click-spool="openPicker(lane.lane)" />
                    </div>
                    <v-list-item-content class="py-1 tr-lane__text">
                        <template v-if="lane.spoolId !== null">
                            <v-list-item-title class="text-body-2">
                                {{ lane.title }}
                                <v-chip
                                    v-if="lane.active"
                                    x-small
                                    label
                                    color="primary"
                                    class="ml-1 px-1 tr-lane__chip">
                                    {{ $t('Panels.SpoolmanPanel.Loaded') }}
                                </v-chip>
                            </v-list-item-title>
                            <v-list-item-subtitle class="text-caption">{{ lane.subtitle }}</v-list-item-subtitle>
                        </template>
                        <v-list-item-title v-else class="text-body-2 text--disabled font-italic">
                            {{ $t('Panels.SpoolmanPanel.EmptyLane') }}
                            <v-chip v-if="lane.active" x-small label color="warning" class="ml-1 px-1 tr-lane__chip">
                                {{ $t('Panels.SpoolmanPanel.Loaded') }}
                            </v-chip>
                        </v-list-item-title>
                    </v-list-item-content>
                    <v-list-item-action class="my-0 ml-1 flex-row align-center">
                        <v-btn
                            icon
                            small
                            :disabled="saving"
                            :title="$t('Panels.SpoolmanPanel.ChangeSpool')"
                            @click="openPicker(lane.lane)">
                            <v-icon small>{{ mdiSwapVertical }}</v-icon>
                        </v-btn>
                        <v-menu offset-y left>
                            <template #activator="{ on, attrs }">
                                <v-btn icon small :disabled="saving" v-bind="attrs" v-on="on">
                                    <v-icon small>{{ mdiDotsVertical }}</v-icon>
                                </v-btn>
                            </template>
                            <v-list dense>
                                <v-subheader>{{ $t('Panels.SpoolmanPanel.SwapWith') }}</v-subheader>
                                <v-list-item
                                    v-for="other in lanes.filter((l) => l.lane !== lane.lane)"
                                    :key="other.lane"
                                    :disabled="other.spoolId === lane.spoolId"
                                    @click="swap(lane.lane, other.lane)">
                                    <v-list-item-title>
                                        T{{ other.lane }} ·
                                        {{
                                            other.spoolId !== null ? other.title : $t('Panels.SpoolmanPanel.EmptyLane')
                                        }}
                                    </v-list-item-title>
                                </v-list-item>
                                <v-divider />
                                <v-list-item :disabled="lane.spoolId === null" @click="clear(lane.lane)">
                                    <v-list-item-title>
                                        <v-icon small left>{{ mdiTrayRemove }}</v-icon>
                                        {{ $t('Panels.SpoolmanPanel.ClearLane') }}
                                    </v-list-item-title>
                                </v-list-item>
                            </v-list>
                        </v-menu>
                    </v-list-item-action>
                </v-list-item>
            </template>
        </v-list>
        <spoolman-change-spool-dialog v-model="showPicker" :set-active-spool="false" @select-spool="onPicked" />
    </div>
</template>

<script lang="ts">
import { Component, Mixins, Watch } from 'vue-property-decorator'
import BaseMixin from '@/components/mixins/base'
import SpoolmanChangeSpoolDialog from '@/components/dialogs/SpoolmanChangeSpoolDialog.vue'
import { ServerSpoolmanStateFilament, ServerSpoolmanStateSpool } from '@/store/server/spoolman/types'
import {
    formatGrams,
    LaneChange,
    laneChangeGcode,
    LaneDataEntry,
    laneSpoolId,
    planLaneAssignment,
    planLaneSwap,
    spoolShortName,
} from '@/plugins/toolSpool'
import { mdiAlertOutline, mdiDotsVertical, mdiSwapVertical, mdiTrayRemove } from '@mdi/js'

interface LaneDataFull extends LaneDataEntry {
    lane: string
    bed_temp?: number
    nozzle_temp?: number
    filament_id?: string
    spoolman_filament_id?: number
    orca_preset?: string | null
}

interface LaneRow {
    lane: number
    spoolId: number | null
    spool: ServerSpoolmanStateSpool | null
    active: boolean
    title: string
    subtitle: string
    color: string
    multiColorHexes?: string
    multiColorDirection?: ServerSpoolmanStateFilament['multi_color_direction']
}

const LANE_NAMESPACE = 'lane_data'
// Moonraker reports usage to Spoolman while printing; re-read the spools so the grams stay current
const REFRESH_WHILE_PRINTING_MS = 30000

@Component({ components: { SpoolmanChangeSpoolDialog } })
export default class SpoolmanPanelTradRackLanes extends Mixins(BaseMixin) {
    mdiAlertOutline = mdiAlertOutline
    mdiDotsVertical = mdiDotsVertical
    mdiSwapVertical = mdiSwapVertical
    mdiTrayRemove = mdiTrayRemove

    laneData: Record<string, LaneDataFull> = {}
    showPicker = false
    pickerLane: number | null = null
    saving = false
    refreshTimer: number | null = null

    mounted() {
        this.loadLaneData()
        this.refreshTimer = window.setInterval(() => {
            if (this.printer_state === 'printing') this.$store.dispatch('server/spoolman/refreshSpools')
        }, REFRESH_WHILE_PRINTING_MS)
    }

    beforeDestroy() {
        if (this.refreshTimer !== null) window.clearInterval(this.refreshTimer)
    }

    get tradRack() {
        return this.$store.state.printer.trad_rack ?? {}
    }

    get laneCount(): number {
        const settings = this.$store.state.printer.configfile?.settings ?? {}
        const count = parseInt(settings.trad_rack?.lane_count ?? '0')
        if (!isNaN(count) && count > 0) return count
        return Array.isArray(this.tradRack.tool_map) ? this.tradRack.tool_map.length : 0
    }

    get activeLane(): number | null {
        const lane = this.tradRack.active_lane
        return typeof lane === 'number' && lane >= 0 ? lane : null
    }

    get saveVariables(): Record<string, unknown> | null {
        return this.$store.state.printer.save_variables?.variables ?? null
    }

    get spools(): ServerSpoolmanStateSpool[] {
        return this.$store.state.server.spoolman.spools ?? []
    }

    get activeSpoolId(): number | null {
        const id = this.$store.state.server.spoolman.active_spool_id
        return typeof id === 'number' && id > 0 ? id : null
    }

    get laneMap(): Record<number, number | null> {
        const map: Record<number, number | null> = {}
        for (let i = 0; i < this.laneCount; i++) map[i] = laneSpoolId(i, this.saveVariables, this.laneData)
        return map
    }

    get lanes(): LaneRow[] {
        return Object.entries(this.laneMap).map(([key, spoolId]) => {
            const lane = Number(key)
            const spool = spoolId !== null ? (this.spools.find((s) => s.id === spoolId) ?? null) : null
            const entry = this.laneData[`T${lane}`]
            const filament = spool?.filament
            const material = filament?.material ?? entry?.material ?? ''
            const shortName = spoolShortName(filament?.name ?? entry?.name, material, filament?.vendor?.name)
            const title = [material, shortName].filter((p) => p).join(' · ') || `#${spoolId}`
            const grams = formatGrams(spool?.remaining_weight)
            const initial = formatGrams(spool?.initial_weight ?? filament?.weight)
            const subtitle = [
                `#${spoolId}`,
                filament?.vendor?.name,
                grams ? (initial ? `${grams} / ${initial}` : grams) : null,
            ]
                .filter((p) => p)
                .join(' · ')
            const hex = filament?.color_hex || entry?.color || null

            return {
                lane,
                spoolId,
                spool,
                active: lane === this.activeLane,
                title,
                subtitle,
                color: hex ? `#${hex.replace(/^#/, '')}` : '#888',
                multiColorHexes: filament?.multi_color_hexes,
                multiColorDirection: filament?.multi_color_direction,
            }
        })
    }

    /** Warn when Spoolman isn't counting against the spool in the loaded lane. */
    get trackingMismatch(): string | null {
        if (this.activeLane === null) return null
        const expected = this.laneMap[this.activeLane] ?? null
        if (expected === this.activeSpoolId) return null
        if (this.activeSpoolId === null && expected !== null)
            return this.$t('Panels.SpoolmanPanel.TrackingNone', {
                lane: `T${this.activeLane}`,
                expected: `#${expected}`,
            }) as string
        return this.$t('Panels.SpoolmanPanel.TrackingMismatch', {
            lane: `T${this.activeLane}`,
            expected: expected !== null ? `#${expected}` : '-',
            actual: this.activeSpoolId !== null ? `#${this.activeSpoolId}` : '-',
        }) as string
    }

    get existsSetActiveSpoolMacro(): boolean {
        const commands = this.$store.state.printer.gcode?.commands ?? {}
        return 'SET_ACTIVE_SPOOL' in commands && 'CLEAR_ACTIVE_SPOOL' in commands
    }

    // the Filaments page and the T buttons write the same data, so re-read lane_data on change
    @Watch('saveVariables')
    onSaveVariablesChanged() {
        this.loadLaneData()
    }

    async loadLaneData() {
        try {
            const res = await this.$socket.emitAndWait('server.database.get_item', { namespace: LANE_NAMESPACE })
            this.laneData = (res?.value as Record<string, LaneDataFull>) ?? {}
        } catch {
            this.laneData = {}
        }
    }

    openPicker(lane: number) {
        this.pickerLane = lane
        this.showPicker = true
    }

    onPicked(spool: ServerSpoolmanStateSpool) {
        if (this.pickerLane === null) return Promise.resolve()
        return this.apply(planLaneAssignment(this.laneMap, this.pickerLane, spool.id))
    }

    swap(a: number, b: number) {
        return this.apply(planLaneSwap(this.laneMap, a, b))
    }

    clear(lane: number) {
        return this.apply(planLaneAssignment(this.laneMap, lane, null))
    }

    async apply(changes: LaneChange[]) {
        // one change at a time: each plan is based on the current lane map
        if (changes.length === 0 || this.saving) return
        this.saving = true
        try {
            for (const change of changes) await this.writeLaneData(change)

            let gcode = laneChangeGcode(changes, this.activeLane)
            if (!this.existsSetActiveSpoolMacro) {
                // no macros: point Moonraker at the spool directly
                const active = changes.find((c) => c.lane === this.activeLane)
                if (active) this.$store.dispatch('server/spoolman/setActiveSpool', active.spoolId)
                gcode = gcode.filter((line) => !line.includes('ACTIVE_SPOOL'))
            }
            const script = gcode.join('\n')
            this.$store.dispatch('server/addEvent', { message: script, type: 'command' })
            this.$socket.emit('printer.gcode.script', { script })
        } catch (e) {
            this.$toast.error(`Couldn't change lanes: ${(e as Error).message}`)
        } finally {
            this.saving = false
        }
    }

    /** Keep Moonraker's lane_data (read by OrcaSlicer) in step with save_variables. */
    async writeLaneData(change: LaneChange) {
        const key = `T${change.lane}`
        if (change.spoolId === null) {
            if (key in this.laneData) {
                await this.$socket.emitAndWait('server.database.delete_item', { namespace: LANE_NAMESPACE, key })
                this.$delete(this.laneData, key)
            }
            return
        }

        const spool = this.spools.find((s) => s.id === change.spoolId)
        if (!spool) throw new Error(`spool #${change.spoolId} not found in Spoolman`)
        const filament = spool.filament
        // reuse what the Filaments page stored for this filament (Orca filament_id, preset)
        const known = Object.values(this.laneData).find((e) => e.spoolman_filament_id === filament.id)
        const extra = (filament as unknown as { extra?: Record<string, string> }).extra ?? {}
        const value: LaneDataFull = {
            lane: String(change.lane),
            color: filament.color_hex || undefined,
            material: filament.material || undefined,
            bed_temp: filament.settings_bed_temp ?? undefined,
            nozzle_temp: filament.settings_extruder_temp ?? undefined,
            filament_id: known?.filament_id,
            spool_id: spool.id,
            spoolman_filament_id: filament.id,
            name: filament.name,
            orca_preset: known?.orca_preset ?? parseExtra(extra.orca_preset),
        }
        await this.$socket.emitAndWait('server.database.post_item', { namespace: LANE_NAMESPACE, key, value })
        this.$set(this.laneData, key, value)
    }
}

/** Spoolman stores extra fields JSON-encoded. */
function parseExtra(raw: string | undefined): string | null {
    if (!raw) return null
    try {
        const value = JSON.parse(raw)
        return typeof value === 'string' ? value : null
    } catch {
        return raw
    }
}
</script>

<style scoped>
.tr-lane {
    min-height: 52px;
    border-left: 3px solid transparent;
}

.tr-lane--active {
    border-left-color: var(--v-primary-base);
    background: rgba(33, 150, 243, 0.08);
}

.tr-lane__tool {
    width: 26px;
    font-weight: 600;
    text-align: center;
}

.tr-lane__icon {
    width: 32px;
    height: 32px;
    flex: 0 0 32px;
}

.tr-lane__icon ::v-deep svg {
    width: 32px;
    height: 32px;
}

.tr-lane__text {
    min-width: 0;
}

.tr-lane__chip {
    height: 16px !important;
    font-size: 10px !important;
    vertical-align: middle;
}

.tr-lanes__warning {
    background: rgba(255, 152, 0, 0.12);
}
</style>
