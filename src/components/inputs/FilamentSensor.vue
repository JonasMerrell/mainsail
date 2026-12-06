<template>
    <v-container class="px-0 py-2">
        <v-row>
            <v-col class="pb-3">
                <v-subheader class="_filamentRunout-subheader">
                    <v-icon small class="mr-2">{{ mdiPrinter3dNozzleAlert }}</v-icon>
                    <span>{{ convertName(name) }}</span>
                    <v-spacer />
                    <small
                        v-if="showFlow"
                        class="mr-3 text--secondary text-no-wrap"
                        :title="$t('Panels.MiscellaneousPanel.RunoutSensor.FlowFromEncoder')">
                        {{ flowText }}
                    </small>
                    <small :class="'mr-3 ' + statusColor + '--text'">{{ statusText }}</small>
                    <v-icon @click="changeSensor">
                        {{ enabled ? mdiToggleSwitch : mdiToggleSwitchOffOutline }}
                    </v-icon>
                </v-subheader>
            </v-col>
        </v-row>
    </v-container>
</template>

<script lang="ts">
import { convertName } from '@/plugins/helpers'
import { Component, Mixins, Prop, Watch } from 'vue-property-decorator'
import BaseMixin from '@/components/mixins/base'
import { mdiPrinter3dNozzleAlert, mdiToggleSwitch, mdiToggleSwitchOffOutline } from '@mdi/js'
import { bowdenEncoder, formatFlow } from '@/plugins/encoderRate'

const FLOW_TICK_MS = 250

@Component
export default class FilamentSensor extends Mixins(BaseMixin) {
    /**
     * Icons
     */

    mdiToggleSwitch = mdiToggleSwitch
    mdiToggleSwitchOffOutline = mdiToggleSwitchOffOutline
    mdiPrinter3dNozzleAlert = mdiPrinter3dNozzleAlert

    convertName = convertName

    @Prop({ type: String, required: true }) declare readonly type: string
    @Prop({ type: String, required: true }) declare readonly name: string
    @Prop({ type: Boolean, required: true }) declare readonly enabled: boolean
    @Prop({ type: Boolean, required: true }) declare readonly filament_detected: boolean
    @Prop({ type: Number }) declare readonly filament_diameter: number

    flowRate: number | null = null
    flowTimer: number | null = null

    /**
     * Trad Rack's bowden encoder is the SFS V2 motion encoder, so its cumulative distance gives the
     * filament speed for the motion sensor row. Only shown when trad_rack exposes the counter.
     */
    get encoderDistance(): number | null {
        const distance = this.$store.state.printer.trad_rack?.bowden_encoder_distance
        return typeof distance === 'number' ? distance : null
    }

    get showFlow(): boolean {
        return this.type === 'filament_motion_sensor' && this.encoderDistance !== null
    }

    get extruderFilamentDiameter(): number {
        const settings = this.$store.state.printer.configfile?.settings ?? {}
        const diameter = parseFloat(settings.extruder?.filament_diameter ?? '1.75')
        return isNaN(diameter) || diameter <= 0 ? 1.75 : diameter
    }

    get flowText(): string {
        return formatFlow(this.flowRate, this.extruderFilamentDiameter)
    }

    mounted() {
        this.onShowFlowChanged(this.showFlow)
    }

    beforeDestroy() {
        this.stopFlowTimer()
    }

    @Watch('showFlow')
    onShowFlowChanged(show: boolean) {
        if (!show) {
            this.stopFlowTimer()
            return
        }
        if (this.flowTimer !== null) return
        this.flowTimer = window.setInterval(() => {
            this.flowRate = bowdenEncoder.rate()
        }, FLOW_TICK_MS)
    }

    stopFlowTimer() {
        if (this.flowTimer !== null) window.clearInterval(this.flowTimer)
        this.flowTimer = null
        this.flowRate = null
    }

    get statusColor() {
        if (!this.enabled) return 'gray'
        else if (this.filament_detected) return 'success'

        return 'warning'
    }

    get statusText() {
        if (this.filament_diameter !== undefined && this.filament_detected) {
            return this.filament_diameter.toPrecision(3) + 'mm'
        }
        if (this.filament_detected) return this.$t('Panels.MiscellaneousPanel.RunoutSensor.Detected')

        return this.$t('Panels.MiscellaneousPanel.RunoutSensor.Empty')
    }

    changeSensor() {
        const gcodes = ['SET_FILAMENT_SENSOR SENSOR=' + this.name + ' ENABLE=' + (this.enabled ? 0 : 1)]
        if (this.type == 'hall_filament_width_sensor') {
            gcodes.push((this.enabled ? 'DIS' : 'EN') + 'ABLE_FILAMENT_WIDTH_SENSOR')
        }
        for (const gcode of gcodes) {
            this.$store.dispatch('server/addEvent', { message: gcode, type: 'command' })
            this.$socket.emit('printer.gcode.script', { script: gcode })
        }
    }
}
</script>

<style scoped>
._filamentRunout-subheader {
    height: auto;
}
</style>
