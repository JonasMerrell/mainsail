<template>
    <panel :icon="mdiTrayFull" :title="$t('Panels.TradRackControlPanel.Headline')" card-class="trad-rack-control-panel">
        <v-card-text>
            <div class="tr-status mb-4">
                <div v-for="item in status" :key="item.label">
                    <div class="text-caption text--secondary">{{ item.label }}</div>
                    <div class="text-body-1">{{ item.value }}</div>
                </div>
            </div>

            <div class="text-subtitle-2 mb-2">{{ $t('Panels.TradRackControlPanel.LoadTool') }}</div>
            <extruder-control-panel-tools class="mx-n3" />
            <div class="tr-buttons mb-5">
                <v-btn v-for="b in visible(toolheadButtons)" :key="b.gcode" v-bind="btnProps(b)" @click="run(b)">
                    {{ b.label }}
                </v-btn>
            </div>

            <div class="text-subtitle-2 mb-2">{{ $t('Panels.TradRackControlPanel.Lane') }}</div>
            <v-btn-toggle v-model="lane" mandatory dense class="tr-lanes mb-3">
                <v-btn v-for="n in laneCount" :key="n" :value="n - 1" small>{{ n - 1 }}</v-btn>
            </v-btn-toggle>
            <div class="tr-buttons mb-5">
                <v-btn v-for="b in visible(laneButtons)" :key="b.gcode" v-bind="btnProps(b)" @click="run(b)">
                    {{ b.label }}
                </v-btn>
            </div>

            <div class="text-subtitle-2 mb-2">{{ $t('Panels.TradRackControlPanel.Drive') }}</div>
            <div class="tr-buttons mb-5">
                <v-btn v-for="b in visible(driveButtons)" :key="b.gcode" v-bind="btnProps(b)" @click="run(b)">
                    {{ b.label }}
                </v-btn>
            </div>

            <div class="text-subtitle-2 mb-2">{{ $t('Panels.TradRackControlPanel.Selector') }}</div>
            <div class="tr-buttons mb-3">
                <v-btn v-for="b in visible(selectorButtons)" :key="b.gcode" v-bind="btnProps(b)" @click="run(b)">
                    {{ b.label }}
                </v-btn>
            </div>

            <v-expansion-panels flat>
                <v-expansion-panel>
                    <v-expansion-panel-header class="px-0">
                        {{ $t('Panels.TradRackControlPanel.Setup') }}
                    </v-expansion-panel-header>
                    <v-expansion-panel-content class="tr-setup">
                        <div class="text-subtitle-2 mb-2">{{ $t('Panels.TradRackControlPanel.ToolMap') }}</div>
                        <div class="d-flex align-center flex-wrap mb-3">
                            <v-select
                                v-model="tool"
                                :items="toolItems"
                                :label="$t('Panels.TradRackControlPanel.ToolForLane', { lane })"
                                outlined
                                dense
                                hide-details
                                class="tr-input mr-2" />
                            <v-btn v-bind="btnProps(assignButton)" @click="run(assignButton)">
                                {{ assignButton.label }}
                            </v-btn>
                        </div>
                        <div class="tr-buttons mb-5">
                            <v-btn
                                v-for="b in visible(toolMapButtons)"
                                :key="b.gcode"
                                v-bind="btnProps(b)"
                                @click="run(b)">
                                {{ b.label }}
                            </v-btn>
                        </div>

                        <div class="text-subtitle-2 mb-2">{{ $t('Panels.TradRackControlPanel.Calibration') }}</div>
                        <div class="d-flex align-center flex-wrap mb-3">
                            <v-text-field
                                v-model.number="servoAngle"
                                type="number"
                                min="0"
                                suffix="°"
                                :label="$t('Panels.TradRackControlPanel.ServoAngle')"
                                outlined
                                dense
                                hide-details
                                class="tr-input mr-2" />
                            <v-btn
                                v-bind="btnProps(servoTestButton)"
                                :disabled="!isNumber(servoAngle) || !allowed(servoTestButton)"
                                @click="run(servoTestButton)">
                                {{ servoTestButton.label }}
                            </v-btn>
                        </div>
                        <div class="d-flex align-center flex-wrap mb-1">
                            <v-text-field
                                v-model.number="hotendLength"
                                type="number"
                                min="0"
                                suffix="mm"
                                :label="$t('Panels.TradRackControlPanel.HotendLength')"
                                outlined
                                dense
                                hide-details
                                class="tr-input mr-2" />
                            <v-btn
                                v-bind="btnProps(hotendLengthButton)"
                                :disabled="!isNumber(hotendLength) || !allowed(hotendLengthButton)"
                                @click="run(hotendLengthButton)">
                                {{ hotendLengthButton.label }}
                            </v-btn>
                        </div>
                        <div class="text-caption text--secondary mb-3">
                            {{ $t('Panels.TradRackControlPanel.HotendLengthHint') }}
                        </div>
                        <div class="tr-buttons">
                            <v-btn
                                v-for="b in visible(calibrationButtons)"
                                :key="b.gcode"
                                v-bind="btnProps(b)"
                                @click="run(b)">
                                {{ b.label }}
                            </v-btn>
                        </div>
                    </v-expansion-panel-content>
                </v-expansion-panel>
            </v-expansion-panels>
        </v-card-text>
        <confirmation-dialog
            v-model="showConfirm"
            :title="pending ? pending.label : ''"
            :text="pending && pending.confirm ? pending.confirm : ''"
            :action-button-text="pending ? pending.label : ''"
            action-button-color="primary"
            @action="send(pending)" />
    </panel>
</template>

<script lang="ts">
import { Component, Mixins, Watch } from 'vue-property-decorator'
import BaseMixin from '@/components/mixins/base'
import ControlMixin from '@/components/mixins/control'
import Panel from '@/components/ui/Panel.vue'
import ConfirmationDialog from '@/components/dialogs/ConfirmationDialog.vue'
import ExtruderControlPanelTools from '@/components/panels/Extruder/ExtruderControlPanelTools.vue'
import { CommandAvailability, commandAllowed, PrintState } from '@/plugins/tradRack'
import { mdiTrayFull } from '@mdi/js'

interface TradRackButton {
    label: string
    gcode: string
    when: CommandAvailability
    title?: string
    primary?: boolean
    /** ask first, with this text */
    confirm?: string
}

@Component({ components: { Panel, ConfirmationDialog, ExtruderControlPanelTools } })
export default class TradRackControlPanel extends Mixins(BaseMixin, ControlMixin) {
    mdiTrayFull = mdiTrayFull

    lane = 0
    tool = 0
    servoAngle: number | '' = ''
    hotendLength: number | '' = ''
    showConfirm = false
    pending: TradRackButton | null = null

    get tradRack() {
        return this.$store.state.printer.trad_rack ?? {}
    }

    get settings() {
        return this.$store.state.printer.configfile?.settings?.trad_rack ?? {}
    }

    get laneCount(): number {
        const count = parseInt(this.settings.lane_count ?? '0')
        if (count > 0) return count
        return Array.isArray(this.tradRack.tool_map) ? this.tradRack.tool_map.length : 0
    }

    get toolItems() {
        return Array.from({ length: this.laneCount }, (_, i) => ({ text: `T${i}`, value: i }))
    }

    get printState(): PrintState {
        if (this.printer_state === 'printing') return 'printing'
        return this.printer_state === 'paused' ? 'paused' : 'idle'
    }

    get belayKey(): string | null {
        return Object.keys(this.$store.state.printer).find((key) => key.startsWith('belay ')) ?? null
    }

    get synced(): boolean | null {
        return this.tradRack.synced_to_extruder ?? null
    }

    // the lane picker starts on the loaded lane (or where the selector is) and follows it
    @Watch('tradRack.active_lane', { immediate: true })
    onActiveLaneChanged() {
        const lane = this.tradRack.active_lane ?? this.tradRack.curr_lane
        if (typeof lane === 'number' && lane >= 0) this.lane = lane
    }

    @Watch('lane', { immediate: true })
    onLaneChanged() {
        this.tool = this.tradRack.tool_map?.[this.lane] ?? this.lane
    }

    text(key: string, values?: Record<string, unknown>): string {
        return this.$t(`Panels.TradRackControlPanel.${key}`, values).toString()
    }

    get status() {
        const laneName = (lane: unknown) => (typeof lane === 'number' ? `${lane}` : this.text('None'))
        const out = [
            { label: this.text('LoadedLane'), value: laneName(this.tradRack.active_lane) },
            { label: this.text('SelectorAt'), value: laneName(this.tradRack.curr_lane) },
            { label: this.text('SelectorHomed'), value: this.yesNo(this.tradRack.selector_homed) },
        ]
        if (this.synced !== null) out.push({ label: this.text('Synced'), value: this.yesNo(this.synced) })
        if (typeof this.tradRack.next_lane === 'number') {
            out.push({ label: this.text('NextLane'), value: `${this.tradRack.next_lane}` })
        }
        return out
    }

    yesNo(value: unknown): string {
        return this.text(value ? 'Yes' : 'No')
    }

    get toolheadButtons(): TradRackButton[] {
        return [
            { label: this.text('Unload'), gcode: 'TR_UNLOAD_TOOLHEAD', when: 'idle' },
            {
                label: this.text('Resume'),
                gcode: 'TR_RESUME',
                when: 'paused',
                primary: true,
                title: this.text('ResumeHint'),
            },
            { label: this.text('Next'), gcode: 'TR_NEXT', when: 'always', title: this.text('NextHint') },
        ]
    }

    get laneButtons(): TradRackButton[] {
        const lane = this.lane
        return [
            {
                label: this.text('LoadLane', { lane }),
                gcode: `TR_LOAD_LANE LANE=${lane}`,
                when: 'idle',
                title: this.text('LoadLaneHint'),
            },
            { label: this.text('GoToLane', { lane }), gcode: `TR_GO_TO_LANE LANE=${lane}`, when: 'idle' },
            {
                label: this.text('SetActiveLane', { lane }),
                gcode: `TR_SET_ACTIVE_LANE LANE=${lane}`,
                when: 'idle',
                title: this.text('SetActiveLaneHint'),
            },
            {
                label: this.text('ResetActiveLane'),
                gcode: 'TR_RESET_ACTIVE_LANE',
                when: 'idle',
                title: this.text('ResetActiveLaneHint'),
            },
        ]
    }

    get driveButtons(): TradRackButton[] {
        const out: TradRackButton[] = [
            {
                label: this.text('Sync'),
                gcode: 'TR_SYNC_TO_EXTRUDER',
                when: 'idle',
                title: this.text('SyncHint'),
            },
            { label: this.text('Unsync'), gcode: 'TR_UNSYNC_FROM_EXTRUDER', when: 'idle' },
            { label: this.text('ServoDown'), gcode: 'TR_SERVO_DOWN', when: 'idle' },
            { label: this.text('ServoUp'), gcode: 'TR_SERVO_UP', when: 'idle' },
        ]
        if (this.belayKey) {
            const name = this.belayKey.slice(6)
            out.push(
                { label: this.text('BelayEnable'), gcode: `BELAY_ENABLE BELAY=${name}`, when: 'idle' },
                { label: this.text('BelayDisable'), gcode: `BELAY_DISABLE BELAY=${name}`, when: 'idle' }
            )
        }
        out.push({ label: this.text('SfsStatus'), gcode: 'SFS_STATUS', when: 'always' })
        return out
    }

    get selectorButtons(): TradRackButton[] {
        return [
            { label: this.text('Home'), gcode: 'TR_HOME', when: 'idle' },
            {
                label: this.text('Locate'),
                gcode: 'TR_LOCATE_SELECTOR',
                when: 'idle',
                title: this.text('LocateHint'),
            },
        ]
    }

    get assignButton(): TradRackButton {
        return {
            label: this.text('Assign', { lane: this.lane, tool: this.tool }),
            gcode: `TR_ASSIGN_LANE LANE=${this.lane} TOOL=${this.tool}`,
            when: 'idle',
        }
    }

    get toolMapButtons(): TradRackButton[] {
        return [
            {
                label: this.text('SetDefaultLane', { lane: this.lane }),
                gcode: `TR_SET_DEFAULT_LANE LANE=${this.lane}`,
                when: 'idle',
                title: this.text('SetDefaultLaneHint'),
            },
            { label: this.text('PrintToolMap'), gcode: 'TR_PRINT_TOOL_MAP', when: 'always' },
            { label: this.text('PrintToolGroups'), gcode: 'TR_PRINT_TOOL_GROUPS', when: 'always' },
            {
                label: this.text('ResetToolMap'),
                gcode: 'TR_RESET_TOOL_MAP',
                when: 'idle',
                confirm: this.text('ResetToolMapConfirm'),
            },
        ]
    }

    get servoTestButton(): TradRackButton {
        return { label: this.text('ServoTest'), gcode: `TR_SERVO_TEST ANGLE=${this.servoAngle}`, when: 'idle' }
    }

    get hotendLengthButton(): TradRackButton {
        return {
            label: this.text('SetHotendLength'),
            gcode: `TR_SET_HOTEND_LOAD_LENGTH VALUE=${this.hotendLength}`,
            when: 'idle',
        }
    }

    get calibrationButtons(): TradRackButton[] {
        return [
            {
                label: this.text('Calibrate'),
                gcode: 'TR_CALIBRATE_SELECTOR',
                when: 'idle',
                confirm: this.text('CalibrateConfirm'),
            },
            {
                label: this.text('DiscardBowden'),
                gcode: 'TR_DISCARD_BOWDEN_LENGTHS',
                when: 'idle',
                confirm: this.text('DiscardBowdenConfirm'),
            },
        ]
    }

    /** Leave out commands this printer doesn't have (e.g. SFS_STATUS without an SFS). */
    visible(buttons: TradRackButton[]): TradRackButton[] {
        const commands = this.$store.state.printer.gcode?.commands ?? null
        if (!commands) return buttons
        return buttons.filter((b) => b.gcode.split(' ')[0] in commands)
    }

    allowed(button: TradRackButton): boolean {
        return this.klipperReadyForGui && commandAllowed(button.when, this.printState)
    }

    btnProps(button: TradRackButton) {
        return {
            small: true,
            color: button.primary ? 'primary' : undefined,
            disabled: !this.allowed(button),
            title: button.title ?? button.gcode,
        }
    }

    isNumber(value: unknown): boolean {
        return typeof value === 'number' && Number.isFinite(value) && value >= 0
    }

    run(button: TradRackButton) {
        if (!button.confirm) {
            this.send(button)
            return
        }
        this.pending = button
        this.showConfirm = true
    }

    send(button: TradRackButton | null) {
        // the print may have started while the confirmation was open
        if (button && this.allowed(button)) this.doSend(button.gcode)
    }
}
</script>

<style scoped>
.tr-status {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(120px, 1fr));
    gap: 12px;
}

.tr-buttons {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
}

.tr-lanes {
    flex-wrap: wrap;
}

.tr-input {
    flex: 0 1 190px;
}

.tr-setup ::v-deep .v-expansion-panel-content__wrap {
    padding: 0;
}
</style>
