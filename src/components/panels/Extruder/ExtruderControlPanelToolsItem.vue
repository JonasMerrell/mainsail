<template>
    <v-btn
        :disabled="printerIsPrintingOnly"
        dense
        class="flex-grow-1 px-0"
        :class="{ '_tool-spool': showSpoolInfo }"
        :style="buttonStyle"
        :title="spoolTitle"
        @click="changeTool">
        <span v-if="!showSpoolInfo" class="d-inline-flex align-center">
            <span v-if="color != null" class="_extruderColorState mr-1" :style="dotStyle" />
            {{ name.toUpperCase() }}
        </span>
        <span v-else class="_tool-spool__content">
            <span class="_tool-spool__name">{{ name.toUpperCase() }}</span>
            <template v-if="laneSpoolId !== null">
                <span class="_tool-spool__line">
                    <span class="_tool-spool__swatch" :style="dotStyle" />
                    <span class="_tool-spool__text">{{ spoolMaterial }}</span>
                </span>
                <span v-if="spoolShortName" class="_tool-spool__line _tool-spool__dim">
                    <span class="_tool-spool__text">{{ spoolShortName }}</span>
                </span>
                <span v-if="remainingLabel" class="_tool-spool__line _tool-spool__dim">
                    <span class="_tool-spool__text">{{ remainingLabel }}</span>
                </span>
            </template>
            <span v-else class="_tool-spool__line _tool-spool__dim _tool-spool__empty">empty</span>
        </span>
    </v-btn>
</template>

<script lang="ts">
import { Component, Mixins, Prop } from 'vue-property-decorator'
import BaseMixin from '@/components/mixins/base'
import ControlMixin from '@/components/mixins/control'
import { ServerSpoolmanStateSpool } from '@/store/server/spoolman/types'
import { formatGrams, LaneDataEntry, laneForTool, laneSpoolId, spoolShortName } from '@/plugins/toolSpool'

@Component({
    components: {},
})
export default class ExtruderControlPanel extends Mixins(BaseMixin, ControlMixin) {
    @Prop({ type: String }) name!: string
    @Prop({ type: Object, default: () => ({}) }) laneData!: Record<string, LaneDataEntry>

    get macro() {
        const objectName = Object.keys(this.$store.state.printer).find(
            (key) => key.toLowerCase() === `gcode_macro ${this.name?.toLowerCase()}`
        )
        if (!objectName) return undefined

        return this.$store.state.printer[objectName] ?? {}
    }

    get tradRack() {
        return this.$store.state.printer.trad_rack ?? null
    }

    get toolNumber(): number {
        return parseInt(this.name.slice(1))
    }

    /** Trad Rack lane behind this tool button, or null without a Trad Rack. */
    get lane(): number | null {
        if (!this.tradRack) return null
        return laneForTool(this.toolNumber, this.tradRack.tool_map)
    }

    get laneSpoolId(): number | null {
        if (this.lane === null) return null
        const saveVariables = this.$store.state.printer.save_variables?.variables ?? null
        return laneSpoolId(this.lane, saveVariables, this.laneData)
    }

    get laneEntry(): LaneDataEntry | null {
        if (this.lane === null) return null
        const entry = this.laneData[`T${this.lane}`] ?? null
        return entry && entry.spool_id === this.laneSpoolId ? entry : null
    }

    /** Show the lane's spool under the button: only with a Trad Rack, where buttons are lanes. */
    get showSpoolInfo() {
        return this.lane !== null
    }

    get spoolMaterial(): string {
        return this.spool?.filament?.material ?? this.laneEntry?.material ?? `#${this.laneSpoolId}`
    }

    get spoolShortName(): string {
        const filament = this.spool?.filament
        return spoolShortName(filament?.name ?? this.laneEntry?.name, this.spoolMaterial, filament?.vendor?.name)
    }

    get remainingLabel(): string | null {
        return formatGrams(this.spool?.remaining_weight)
    }

    get spoolTitle(): string | undefined {
        if (!this.showSpoolInfo) return undefined
        if (this.laneSpoolId === null) return `${this.name.toUpperCase()}: lane ${this.lane} empty`
        const filament = this.spool?.filament
        const parts = [
            `${this.name.toUpperCase()}: spool #${this.laneSpoolId}`,
            filament?.vendor?.name,
            filament?.name ?? this.laneEntry?.name,
            this.remainingLabel ? `${this.remainingLabel} left` : null,
        ]
        return parts.filter((p) => p).join(' · ')
    }

    get active() {
        if (this.macro?.active) return true
        const activeLane = this.tradRack?.active_lane
        return typeof activeLane === 'number' && activeLane === this.lane
    }

    get color() {
        if (this.spool) {
            return this.spool.filament?.color_hex || this.laneEntry?.color || (this.lane === null ? '000000' : null)
        }
        if (this.laneEntry?.color) return this.laneEntry.color

        const color = this.macro?.color ?? this.macro?.colour ?? null
        if (color === '' || color === 'undefined') return null

        return color
    }

    get spoolId() {
        return this.macro?.spool_id ?? this.laneSpoolId
    }

    get spool() {
        const spools = this.$store.state.server.spoolman.spools ?? []

        return spools.find((spool: ServerSpoolmanStateSpool) => spool.id === this.spoolId) ?? null
    }

    get primaryColor(): string {
        return this.$store.state.gui.uiSettings.primary
    }

    get primaryTextColor(): string {
        const splits = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(this.primaryColor)
        if (splits) {
            const r = parseInt(splits[1], 16) * 0.2126
            const g = parseInt(splits[2], 16) * 0.7152
            const b = parseInt(splits[3], 16) * 0.0722
            const perceivedLightness = (r + g + b) / 255

            return perceivedLightness > 0.7 ? '#222' : '#fff'
        }

        return '#ffffff'
    }

    get warningColor(): string {
        return this.$vuetify?.theme?.currentTheme?.warning?.toString() ?? '#ff8300'
    }

    get buttonStyle() {
        let backgroundColor = ''
        if (this.active) {
            backgroundColor = this.homedAxes.includes('xyz') ? this.primaryColor : this.warningColor
        }

        const textColor = this.active ? this.primaryTextColor : ''
        const style: Record<string, string> = {
            color: textColor,
            'background-color': backgroundColor,
        }

        // buttons are disabled while printing, which hides the background: outline the loaded lane too
        if (this.active && this.showSpoolInfo) {
            style.outline = `2px solid ${backgroundColor}`
            style['outline-offset'] = '-2px'
            style['z-index'] = '1'
        }

        return style
    }

    get dotStyle() {
        const multi = (this.spool?.filament?.multi_color_hexes ?? '')
            .split(',')
            .map((c) => c.trim())
            .filter((c) => c !== '')
        let background = this.color ? '#' + this.color.replace(/^#/, '') : 'transparent'
        if (multi.length > 1) {
            const step = 100 / multi.length
            const stops = multi.map((c, i) => `#${c.replace(/^#/, '')} ${i * step}% ${(i + 1) * step}%`)
            background = `linear-gradient(135deg, ${stops.join(', ')})`
        }

        return {
            'border-color': this.active ? this.primaryTextColor : '',
            background,
        }
    }

    changeTool() {
        this.doSend(this.name.toUpperCase())
    }
}
</script>

<style lang="scss" scoped>
._extruderColorState {
    width: 15px;
    height: 15px;
    border-radius: 50%;
    border: 1px solid lightgray;
}

.v-btn._tool-spool {
    height: auto !important;
    min-height: 28px;
    padding-top: 3px !important;
    padding-bottom: 3px !important;
    align-items: flex-start;
}

.v-btn._tool-spool ::v-deep .v-btn__content {
    min-width: 0;
    max-width: 100%;
    align-self: stretch;
}

._tool-spool__content {
    display: flex;
    flex-direction: column;
    align-items: center;
    width: 100%;
    min-width: 0;
    line-height: 1.2;
}

._tool-spool__name {
    font-weight: 500;
}

._tool-spool__line {
    display: flex;
    align-items: center;
    justify-content: center;
    max-width: 100%;
    min-width: 0;
    padding: 0 2px;
    font-size: 10px;
    letter-spacing: 0;
    text-transform: none;
}

._tool-spool__text {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    min-width: 0;
}

._tool-spool__swatch {
    flex: 0 0 auto;
    width: 9px;
    height: 9px;
    margin-right: 3px;
    border-radius: 50%;
    border: 1px solid lightgray;
}

._tool-spool__dim {
    opacity: 0.75;
}

._tool-spool__empty {
    font-style: italic;
}
</style>
