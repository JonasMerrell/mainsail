<template>
    <div class="mb-3">
        <v-row v-for="(row, index) in rows" :key="'row_' + index" class="mt-0">
            <v-col>
                <v-item-group class="_btn-group py-0 px-3">
                    <extruder-control-panel-tools-item
                        v-for="macro in row"
                        :key="macro"
                        :name="macro"
                        :lane-data="laneData" />
                </v-item-group>
            </v-col>
        </v-row>
    </div>
</template>

<script lang="ts">
import { mdiPrinter3dNozzle } from '@mdi/js'
import { Component, Mixins, Watch } from 'vue-property-decorator'
import BaseMixin from '@/components/mixins/base'
import ControlMixin from '@/components/mixins/control'
import { LaneDataEntry } from '@/plugins/toolSpool'

@Component({})
export default class ExtruderControlPanel extends Mixins(BaseMixin, ControlMixin) {
    mdiPrinter3dNozzle = mdiPrinter3dNozzle

    /** Moonraker `lane_data` namespace (T<lane> → spool), read-only here. */
    laneData: Record<string, LaneDataEntry> = {}

    mounted() {
        this.loadLaneData()
    }

    get saveVariables() {
        return this.$store.state.printer.save_variables?.variables ?? null
    }

    // the Filaments page writes lane_data and tr_lane<i>_spool_id together, so re-read on change
    @Watch('saveVariables')
    onSaveVariablesChanged() {
        this.loadLaneData()
    }

    async loadLaneData() {
        if (!this.$store.state.printer.trad_rack) return
        try {
            const res = await this.$socket.emitAndWait('server.database.get_item', { namespace: 'lane_data' })
            this.laneData = (res?.value as Record<string, LaneDataEntry>) ?? {}
        } catch {
            // namespace missing until the first lane is assigned
            this.laneData = {}
        }
    }

    get rows() {
        const len = this.toolchangeMacros.length
        const cols = Math.ceil(len / Math.ceil(len / 6))
        const rows = []

        for (let i = 0; i < this.toolchangeMacros.length; i += cols) {
            rows.push(this.toolchangeMacros.slice(i, i + cols))
        }

        return rows
    }
}
</script>

<style scoped>
._btn-group {
    border-radius: 4px;
    display: inline-flex;
    flex-wrap: nowrap;
    max-width: 100%;
    min-width: 100%;

    .v-btn {
        border-radius: 0;
        border-color: rgba(255, 255, 255, 0.12);
        border-style: solid;
        border-width: thin;
        box-shadow: none;
        height: 28px;
        opacity: 0.8;
        min-width: auto !important;
    }

    .v-btn:first-child {
        border-top-left-radius: inherit;
        border-bottom-left-radius: inherit;
    }

    .v-btn:last-child {
        border-top-right-radius: inherit;
        border-bottom-right-radius: inherit;
    }

    .v-btn:not(:first-child) {
        border-left-width: 0;
    }
}

html.theme--light ._btn-group .v-btn {
    border-color: rgba(0, 0, 0, 0.12);
}
</style>
