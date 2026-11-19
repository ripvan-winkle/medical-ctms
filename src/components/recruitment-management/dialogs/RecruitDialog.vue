<script setup>
/**
 * 执行招募（2026-10-27）
 *
 * 方案信息页和患者筛选工作台都要能「执行招募」，抽成共享组件避免两处各写一套。
 * 流程：读取纳排标准 → 匹配院内患者库 → 计算符合度 → 生成候选列表。
 */
import { computed, onBeforeUnmount, ref, shallowRef, watch } from 'vue'
import { useRoute } from 'vue-router'
import { hisPatients } from '../../../data/recruitmentManagement.js'
import { aiVerdict } from '../../../data/recruitmentAi.js'
import { useRecruitmentAudit } from '../../../composables/useRecruitmentAudit.js'
import { useRoleManagement } from '../../../composables/useRoleManagement.js'
import { createRecruitmentPreviewRunner } from '../../../utils/recruitmentPreviewRunner.js'
import TableScrollRegion from '../../common/TableScrollRegion.vue'
import { maskNo } from '../../../utils/mask.js'

const props = defineProps({
  modelValue: { type: Boolean, default: false },
  available: { type: Boolean, default: true },
  showScreening: { type: Boolean, default: false },
  /** 当前方案 { protocolNo, title } */
  protocol: { type: Object, default: null },
  /** 该方案当前启用的纳排标准 */
  criteria: { type: Object, default: null }
})
const emit = defineEmits(['update:modelValue', 'done', 'go-screening'])

const logAudit = useRecruitmentAudit()
const { role } = useRoleManagement()
const route = useRoute()

const visible = computed({
  get: () => props.modelValue,
  set: v => emit('update:modelValue', v)
})

const progress = ref(0)
const stage = ref('')
const done = ref(false)
const result = ref([])
const disq = ref(0)
const invalid = ref('')
const context = shallowRef(null)
const STAGES = ['正在读取方案纳排标准…', '正在匹配模拟患者数据…', '正在计算示例符合度…', '正在生成预览列表…']
const contextValid = () => !!context.value && props.modelValue && props.available && route.fullPath === context.value.path && role.value === context.value.role && JSON.stringify(props.protocol) === context.value.protocol && JSON.stringify(props.criteria) === context.value.criteria
function invalidate() { runner.stop(); result.value = []; done.value = false; invalid.value = '方案、标准或当前角色已变化，请关闭后重新执行。' }
const runner = createRecruitmentPreviewRunner({
  schedule: (fn, ms) => window.setInterval(fn, ms),
  cancel: id => window.clearInterval(id),
  isValid: contextValid,
  onProgress: value => { progress.value = value; stage.value = STAGES[Math.min(STAGES.length - 1, Math.floor(value / 26))] },
  onInvalid: invalidate,
  onComplete: () => {
    if (!contextValid()) return invalidate()
    const pass = []
    let d = 0
    hisPatients.forEach(pt => {
      const v = aiVerdict(pt, props.criteria)
      if (v.conclusion === 'disq' && v.pendingCount === 0) { d += 1; return }
      pass.push({ ...pt, score: v.score, conclusion: v.conclusion })
    })
    pass.sort((a, b) => b.score - a.score)
    result.value = pass; disq.value = d; done.value = true
    logAudit({ operator: '钱某', role: role.value || '医学部', action: '执行招募', target: props.protocol.protocolNo, detail: `按方案标准预览 ${pass.length} 位候选患者（${d} 位不符合）` })
    emit('done', { total: pass.length, disq: d })
  }
})

function start() {
  runner.stop(); context.value = null
  if (!props.available || !props.protocol || !props.criteria) { invalid.value = !props.available ? '项目范围不可用' : !props.protocol ? '请先选择方案' : '该方案尚未启用纳排标准，请先维护标准'; return }
  invalid.value = ''
  context.value = { path: route.fullPath, role: role.value, protocol: JSON.stringify(props.protocol), criteria: JSON.stringify(props.criteria) }
  progress.value = 0
  stage.value = STAGES[0]
  done.value = false
  result.value = []
  disq.value = 0
  runner.start()
}

watch(() => props.modelValue, v => { if (v) start(); else { runner.stop(); context.value = null; result.value = [] } }, { immediate: true })
watch([() => route.fullPath, role, () => props.available, () => JSON.stringify(props.protocol), () => JSON.stringify(props.criteria)], () => { if (props.modelValue && context.value && !contextValid()) invalidate() }, { flush: 'sync' })
onBeforeUnmount(() => runner.stop())
</script>

<template>
  <el-dialog v-model="visible" title="执行招募" width="840px" destroy-on-close append-to-body :close-on-click-modal="done">
    <el-alert title="本次结果基于前端模拟患者数据，仅供预览和人工核对；不会创建或推荐候选患者。" type="info" :closable="false" show-icon style="margin-bottom: 12px" />
    <el-alert v-if="invalid" :title="invalid" type="warning" :closable="false" />
    <div v-else-if="!done">
      <div class="rc-stage">{{ stage }}（{{ progress }}%）</div>
      <el-progress :percentage="progress" :stroke-width="6" :show-text="false" />
      <div class="rc-tip">
        按方案 <b>{{ protocol?.protocolNo }}</b> 当前启用的纳排标准（{{ criteria?.name || '—' }}）匹配模拟患者数据
      </div>
    </div>
    <template v-else>
      <div class="rc-summary">
        按方案 <b>{{ protocol?.protocolNo }}</b> 的标准预览 <b>{{ result.length }}</b> 位患者
        <span v-if="disq" class="rc-disq">（另有 {{ disq }} 位不符合，未列入预览）</span>
      </div>
      <TableScrollRegion label="招募预览结果">
      <div class="rc-table-tools" data-ctms-tools-slot></div>
      <el-table data-ctms-table-id="ce423544-1" :data="result" border stripe size="small" max-height="360">
        <el-table-column label="患者编号" width="140"><template #default="s">{{ maskNo(s.row.patientId) }}</template></el-table-column>
        <el-table-column prop="maskedName" label="患者" width="90" />
        <el-table-column label="性别/年龄" width="110">
          <template #default="s">{{ s.row.sex }} · {{ s.row.age }} 岁</template>
        </el-table-column>
        <el-table-column prop="source" label="来源" width="80" align="center" />
        <el-table-column prop="diagnosis" label="诊断" min-width="170" show-overflow-tooltip />
        <el-table-column label="符合度" width="100" align="center">
          <template #default="s"><b :class="s.row.score >= 80 ? 'rc-ok' : ''">{{ s.row.score }}%</b></template>
        </el-table-column>
        <el-table-column label="结论" width="90" align="center">
          <template #default="s">
            <el-tag size="small" effect="plain" :type="s.row.conclusion === 'pass' ? 'success' : 'warning'">
              {{ s.row.conclusion === 'pass' ? '未发现冲突' : '待复核' }}
            </el-tag>
          </template>
        </el-table-column>
      </el-table>
      </TableScrollRegion>
    </template>

    <template #footer>
      <el-button @click="visible = false">关闭</el-button>
      <el-button v-if="done && showScreening" type="primary" @click="$emit('go-screening')">去筛选工作台处理</el-button>
    </template>
  </el-dialog>
</template>

<style scoped>
.rc-table-tools { display: flex; justify-content: flex-end; }
.rc-stage { font-size: 13px; color: #24242d; margin-bottom: 10px; }
.rc-tip { margin-top: 12px; font-size: 12px; color: var(--ctms-text-2); line-height: 1.7; }
.rc-summary { font-size: 13px; color: #24242d; margin-bottom: 12px; }
.rc-summary b { color: #0065f2; }
.rc-disq { color: var(--ctms-text-2); font-size: 12px; }
.rc-ok { color: #2e7d32; }
</style>
