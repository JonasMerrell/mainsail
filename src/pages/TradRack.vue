<template>
    <v-row>
        <v-col cols="12" md="7" order="2" order-md="1">
            <trad-rack-control-panel />
            <spoolman-panel v-if="hasSpoolman && $vuetify.breakpoint.smAndDown" />
        </v-col>
        <v-col cols="12" md="5" order="1" order-md="2">
            <trad-rack-sensors-panel />
            <spoolman-panel v-if="hasSpoolman && $vuetify.breakpoint.mdAndUp" />
        </v-col>
    </v-row>
</template>

<script lang="ts">
import { Component, Mixins } from 'vue-property-decorator'
import BaseMixin from '@/components/mixins/base'
import SpoolmanPanel from '@/components/panels/SpoolmanPanel.vue'
import TradRackControlPanel from '@/components/panels/TradRack/TradRackControlPanel.vue'
import TradRackSensorsPanel from '@/components/panels/TradRack/TradRackSensorsPanel.vue'

@Component({ components: { SpoolmanPanel, TradRackControlPanel, TradRackSensorsPanel } })
export default class PageTradRack extends Mixins(BaseMixin) {
    get hasSpoolman(): boolean {
        return this.moonrakerComponents.includes('spoolman')
    }
}
</script>
