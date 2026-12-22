<template>
    <panel
        :icon="mdiAccessPoint"
        :title="$t('Panels.TradRackSensorsPanel.Headline')"
        card-class="trad-rack-sensors-panel">
        <v-card-text class="py-1">
            <v-alert v-if="needsUpdate" type="info" text dense class="mt-3 mb-1">
                {{ $t('Panels.TradRackSensorsPanel.NeedsUpdate') }}
            </v-alert>
            <trad-rack-sensor
                :title="$t('Panels.TradRackSensorsPanel.Selector')"
                :hint="$t('Panels.TradRackSensorsPanel.SelectorHint')"
                :state="selectorSensor"
                :on-text="$t('Panels.TradRackSensorsPanel.Filament')"
                :off-text="$t('Panels.TradRackSensorsPanel.Empty')" />
            <v-divider />
            <trad-rack-sensor
                v-for="belay in belays"
                :key="belay.name"
                :title="$t('Panels.TradRackSensorsPanel.Belay')"
                :hint="
                    belay.enabled
                        ? $t('Panels.TradRackSensorsPanel.BelayOn')
                        : $t('Panels.TradRackSensorsPanel.BelayOff')
                "
                :state="belay.state"
                :on-text="$t('Panels.TradRackSensorsPanel.Compressed')"
                :off-text="$t('Panels.TradRackSensorsPanel.Expanded')" />
            <v-divider />
            <trad-rack-sensor
                :title="$t('Panels.TradRackSensorsPanel.Toolhead')"
                :hint="$t('Panels.TradRackSensorsPanel.ToolheadHint')"
                :state="toolheadSensor"
                :on-text="$t('Panels.TradRackSensorsPanel.Filament')"
                :off-text="$t('Panels.TradRackSensorsPanel.Empty')" />
        </v-card-text>
    </panel>
</template>

<script lang="ts">
import { Component, Mixins } from 'vue-property-decorator'
import BaseMixin from '@/components/mixins/base'
import Panel from '@/components/ui/Panel.vue'
import TradRackSensor from '@/components/panels/TradRack/TradRackSensor.vue'
import { mdiAccessPoint } from '@mdi/js'

@Component({ components: { Panel, TradRackSensor } })
export default class TradRackSensorsPanel extends Mixins(BaseMixin) {
    mdiAccessPoint = mdiAccessPoint

    get tradRack() {
        return this.$store.state.printer.trad_rack ?? {}
    }

    get selectorSensor(): boolean | null {
        return this.tradRack.selector_sensor ?? null
    }

    get toolheadSensor(): boolean | null {
        return this.tradRack.toolhead_sensor ?? null
    }

    /** Kalico without the live sensor fields in trad_rack's status. */
    get needsUpdate(): boolean {
        return this.klipperReadyForGui && !('selector_sensor' in this.tradRack)
    }

    get belays() {
        const printer = this.$store.state.printer
        return Object.keys(printer)
            .filter((key) => key.startsWith('belay '))
            .map((key) => ({
                name: key.slice(6),
                state: (printer[key]?.last_state ?? null) as boolean | null,
                enabled: printer[key]?.enabled === true,
            }))
    }
}
</script>
