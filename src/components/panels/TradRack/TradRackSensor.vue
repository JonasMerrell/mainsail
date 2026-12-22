<template>
    <div class="tr-sensor py-3">
        <div class="d-flex align-center">
            <span class="tr-sensor__dot mr-3" :class="'tr-sensor__dot--' + tone" />
            <div class="flex-grow-1">
                <div class="text-body-1">{{ title }}</div>
                <div class="text-caption text--secondary">{{ hint }}</div>
            </div>
            <div class="text-right">
                <div class="text-body-1 font-weight-medium text-no-wrap">{{ stateText }}</div>
                <div class="text-caption text--secondary text-no-wrap">{{ ageText }}</div>
            </div>
        </div>
        <div class="tr-sensor__strip mt-2" :title="$t('Panels.TradRackSensorsPanel.LastMinute')">
            <span
                v-for="(segment, index) in segments"
                :key="index"
                class="tr-sensor__segment"
                :class="{ 'tr-sensor__segment--on': segment.on === true }"
                :style="{ left: segment.left + '%', width: segment.width + '%' }" />
        </div>
    </div>
</template>

<script lang="ts">
import { Component, Mixins, Prop, Watch } from 'vue-property-decorator'
import BaseMixin from '@/components/mixins/base'
import { formatAge, pushChange, SensorChange, sensorSegments } from '@/plugins/tradRack'

const WINDOW_MS = 60000
const TICK_MS = 500

@Component
export default class TradRackSensor extends Mixins(BaseMixin) {
    @Prop({ type: String, required: true }) declare readonly title: string
    @Prop({ type: String, default: '' }) declare readonly hint: string
    /** null: the printer doesn't report this sensor */
    @Prop({ default: null }) declare readonly state: boolean | null
    @Prop({ type: String, required: true }) declare readonly onText: string
    @Prop({ type: String, required: true }) declare readonly offText: string

    history: SensorChange[] = []
    now = Date.now()
    timer: number | null = null

    mounted() {
        this.timer = window.setInterval(() => (this.now = Date.now()), TICK_MS)
    }

    beforeDestroy() {
        if (this.timer !== null) window.clearInterval(this.timer)
    }

    @Watch('state', { immediate: true })
    onStateChanged(state: boolean | null) {
        this.now = Date.now()
        this.history = pushChange(this.history, this.now, state, WINDOW_MS)
    }

    get tone(): string {
        if (this.state === null) return 'unknown'
        return this.state ? 'on' : 'off'
    }

    get stateText(): string {
        if (this.state === null) return this.$t('Panels.TradRackSensorsPanel.Unknown').toString()
        return this.state ? this.onText : this.offText
    }

    /** Only known once a change was seen while this page was open. */
    get ageText(): string {
        if (this.state === null || this.history.length < 2) return ''
        const age = formatAge(this.now - this.history[this.history.length - 1].t)
        return this.$t('Panels.TradRackSensorsPanel.ForTime', { time: age }).toString()
    }

    get segments() {
        return sensorSegments(this.history, this.now, WINDOW_MS)
    }
}
</script>

<style scoped>
.tr-sensor__dot {
    flex: 0 0 auto;
    width: 18px;
    height: 18px;
    border-radius: 50%;
    border: 2px solid currentColor;
}

.tr-sensor__dot--on {
    background: var(--v-success-base);
    border-color: var(--v-success-base);
}

.tr-sensor__dot--off {
    opacity: 0.5;
}

.tr-sensor__dot--unknown {
    border-style: dashed;
    opacity: 0.4;
}

.tr-sensor__strip {
    position: relative;
    height: 8px;
    border-radius: 4px;
    overflow: hidden;
    background: rgba(127, 127, 127, 0.2);
}

.tr-sensor__segment {
    position: absolute;
    top: 0;
    bottom: 0;
}

.tr-sensor__segment--on {
    background: var(--v-success-base);
}
</style>
