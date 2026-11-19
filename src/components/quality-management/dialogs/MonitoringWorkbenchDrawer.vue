<script setup>
import PageFrame from '../../common/PageFrame.vue'
import PageHeader from '../../common/PageHeader.vue'
import TableScrollRegion from '../../common/TableScrollRegion.vue'
/**
 * 监查工作台
 *
 * 一次监查 = 一次来访，全部工作在这一个抽屉里完成：
 *   ① 计划信息（谁来、什么时候、什么方式、查什么）
 *   ② **SDV 源数据核查** —— 逐例核对 CRF/EDC 与源文件（这是监查的核心动作）
 *   ③ 监查访视记录
 *   ④ 发现项 —— 由 SDV「有差异」自动生成，写入同一张 `issueItems`
 *      ⇒ 问题台账 / 整改回复 / 复核关闭 / 报告 / 留痕**全部复用质控那套**，不需要第二套
 *
 * ⚠️ 与质控任务的差别只在上游形态：质控是「按 SOP Checklist 逐项自查」，
 *    监查是「按 SDV 逐例核对 + 访视」。下游闭环完全一样。
 */
import { computed, reactive, ref, watch } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { CircleCheck, Document, Plus, Refresh, Warning } from '@element-plus/icons-vue'
import { useQualityManagement } from '../../../composables/useQualityManagement.js'
import { currentAccount, userRows } from '../../../data/platformManagement.js'
import { useRoleManagement } from '../../../composables/useRoleManagement.js'
import { useFormLeaveGuard } from '../../../composables/useFormLeaveGuard.js'

const props = defineProps({ modelValue: Boolean, available: Boolean, editable: Boolean, task: { type: Object, default: null } })
const emit = defineEmits(['update:modelValue'])

const { advanceMonitoring, saveSdv, saveVisit, issuesFromSdv, MONITORING_ACTIONS, focusTrack } = useQualityManagement()
const { role } = useRoleManagement()
const OPERATOR = userRows.find(u => u.account === currentAccount)?.name || currentAccount || '当前用户'

const activeTab = ref('overview')
const sdvDraft = ref([])
/** 批量核对：把选定结果一次性套到「未核对」或「全部」行（快捷勾选） */
const bulkResult = ref('一致')
/** CRF / EDC 值列暂时隐去（数据字段仍保留，改回 true 即恢复该列） */
const SHOW_CRF_COLUMN = false
const visitVisible = ref(false)
let visitTask = null
const visitForm = reactive({ date: '', mode: '现场', duration: '', participants: '', conclusion: '' })
const sourceSdvSnapshot = ref('')
const openedRole = ref('')
const canMutate = computed(() => props.available && props.editable && !!openedRole.value && openedRole.value === role.value)
const { markBaseline: markSdvBaseline, close: confirmSdvLeave } = useFormLeaveGuard(() => sdvDraft.value, () => props.modelValue, () => {})
const { markBaseline: markVisitBaseline, close: closeVisit } = useFormLeaveGuard(visitForm, () => visitVisible.value, () => { visitVisible.value = false })
function usable() { if (!props.available || !props.task) { ElMessage.warning('项目、权限或监查记录已变化'); return false } return true }
function currentSdv() { if (!usable() || !canEditSdv.value || JSON.stringify(sdvRows.value) !== sourceSdvSnapshot.value) { ElMessage.warning('SDV 状态或记录已变化，请重新打开工作台'); return false } return true }
function resetSdv() { sdvDraft.value = sdvRows.value.map(x => ({ ...x })); sourceSdvSnapshot.value = JSON.stringify(sdvRows.value); markSdvBaseline() }


const task = computed(() => props.task)
const mon = computed(() => task.value?.monitoring || {})
const sdvRows = computed(() => task.value?.sdvRows || [])

/** SDV 是否处于可编辑窗口（未开始前、已关闭后不给改） */
const canEditSdv = computed(() => canMutate.value && ['已确认', '进行中'].includes(task.value?.status))
const sdvStat = computed(() => {
  const rows = sdvRows.value
  const done = rows.filter(x => x.result && x.result !== '未核对').length
  return {
    total: rows.length,
    done,
    diff: rows.filter(x => x.result === '有差异').length,
    pass: rows.filter(x => x.result === '一致').length,
    rate: rows.length ? Math.round(done / rows.length * 100) : 0
  }
})
/** 已转成发现项的差异条数（幂等判据：issueItems 上的 sdvId） */
const convertedIds = computed(() => new Set((task.value?.issueItems || []).map(x => x.sdvId).filter(Boolean)))
const pendingDiffs = computed(() => sdvRows.value.filter(x => x.result === '有差异' && !convertedIds.value.has(x.id)))

const nextAction = computed(() => MONITORING_ACTIONS[task.value?.status] || '')
const issues = computed(() => task.value?.issueItems || [])
const visits = computed(() => task.value?.visitRecords || [])

let initialized = false
watch(() => props.task, value => { if (value && !initialized) { initialized = true; openedRole.value = role.value; resetSdv() } }, { immediate: true })

function statusType(v) {
  if (v === '已关闭') return 'success'
  if (v === '进行中') return 'primary'
  if (v === '待回复') return 'warning'
  return 'info'
}
function resultType(v) {
  if (v === '一致') return 'success'
  if (v === '有差异') return 'danger'
  if (v === '不适用') return 'info'
  return 'warning'
}
function issueLevelType(v) {
  if (v === '重大') return 'danger'
  if (v === '一般') return 'warning'
  return 'info'
}

/** 批量把未核对的标为「一致」（真实 SDV 里大部分是相符的，减少逐条点选） */
function markRestPass() {
  if (!currentSdv()) return
  sdvDraft.value = sdvDraft.value.map(x => (x.result && x.result !== '未核对' ? x : { ...x, result: '一致' }))
  ElMessage.success('已把未核对的条目标记为「一致」，请按实际核对结果修正')
}

/**
 * 快捷批量勾选核查结果
 *   scope='unchecked' → 只套「未核对」的行；scope='all' → 覆盖全部行
 */
function applyBulk(scope) {
  if (!currentSdv()) return
  const isTarget = x => (scope === 'all' ? true : (!x.result || x.result === '未核对'))
  const n = sdvDraft.value.filter(isTarget).length
  if (!n) return ElMessage.info(scope === 'all' ? '没有可应用的条目' : '没有未核对的条目')
  sdvDraft.value = sdvDraft.value.map(x => (isTarget(x) ? { ...x, result: bulkResult.value } : x))
  ElMessage.success(`已把 ${n} 条${scope === 'all' ? '' : '未核对的'}记录批量设为「${bulkResult.value}」`)
}

function saveSdvDraft() {
  if (!currentSdv()) return false
  saveSdv(task.value, sdvDraft.value, OPERATOR)
  resetSdv()
  return true
}
function toIssues() {
  // 先把草稿落库，避免"填了差异但没保存就生成"丢数据
  if (!usable() || !canMutate.value) return
  if (canEditSdv.value && !saveSdvDraft()) return
  const n = issuesFromSdv(task.value, OPERATOR)
  if (n) activeTab.value = 'issues'
}

function openVisit() {
  if (!usable() || !canMutate.value || task.value.status === '已关闭') return
  visitTask = task.value
  Object.assign(visitForm, {
    date: new Date().toISOString().slice(0, 10),
    mode: mon.value.mode || '现场',
    duration: '',
    participants: '',
    conclusion: ''
  })
  visitVisible.value = true
  markVisitBaseline()
}
function saveVisitForm() {
  if (!usable() || !canMutate.value || task.value !== visitTask || task.value.status === '已关闭') return ElMessage.warning('权限或监查状态已变化')
  if (!visitForm.date) return ElMessage.warning('请填写访视日期')
  if (!visitForm.conclusion.trim()) return ElMessage.warning('请填写访视结论')
  saveVisit(task.value, { ...visitForm }, OPERATOR)
  markVisitBaseline()
  visitVisible.value = false
}

function doAdvance() {
  if (!usable() || !canMutate.value) return
  const current = task.value, status = current.status
  confirmSdvLeave(() => { if (!usable() || !canMutate.value || task.value !== current || current.status !== status) return ElMessage.warning('权限或监查状态已变化'); resetSdv(); advanceMonitoring(current) })
}

/**
 * 去「整改跟踪」处理这些发现项
 * 监查工作台只做只读展示 —— 整改回复/复核关闭是**质控与监查共用的动作**，
 * 统一收口在「整改跟踪」，不在三处各做一份（否则口径迟早不一致）。
 */
function goTrack() {
  if (!usable()) return
  confirmSdvLeave(() => { if (!usable()) return; resetSdv(); focusTrack(task.value.taskNo) })
}

async function copyReport() {
  const t = task.value
  const lines = [
    `监查报告（${mon.value.type || '监查'}）`,
    `编号：${t.taskNo}    项目：${t.projectName || t.projectNo}`,
    `执行方：${mon.value.executor || '-'}    方式：${mon.value.mode || '-'}`,
    `计划/实际：${mon.value.plannedDate || '-'} / ${mon.value.actualDate || '-'}`,
    `范围：${t.scope || '-'}`,
    `SDV：已核对 ${sdvStat.value.done}/${sdvStat.value.total} 条，差异 ${sdvStat.value.diff} 条`,
    `访视：${visits.value.map(v => `${v.date} ${v.mode}`).join('；') || '-'}`,
    '',
    '发现项：',
    ...(issues.value.length
      ? issues.value.map((x, i) => `${i + 1}. [${x.level}] ${x.item}（${x.status}）`)
      : ['未发现问题']),
    '',
    `状态：${t.status}`
  ].join('\n')
  try {
    await navigator.clipboard.writeText(lines)
    ElMessage.success('监查报告摘要已复制到剪贴板')
  } catch {
    ElMessage.warning('浏览器不允许访问剪贴板，请在「质控任务」里下载报告文件')
  }
}
</script>

<template>
  <PageFrame kind="workspace" class="monitoring-workbench">
    <PageHeader title="监查工作台" />
    <el-button link type="primary" @click="emit('update:modelValue', false)">← 返回监查记录</el-button>
    <el-alert v-if="visitVisible && !canMutate" title="角色或权限已变化，访视草稿已保留；恢复原角色后可继续。" type="warning" :closable="false" show-icon><el-button link type="primary" @click="closeVisit()">放弃草稿</el-button></el-alert>
    <el-alert v-else-if="editable && openedRole && openedRole !== role" title="角色已变化；恢复原角色或返回列表重新打开工作台后可编辑。" type="warning" :closable="false" show-icon />
    <header>
      <div v-if="task" class="mw-head">
        <div>
          <b>{{ task.taskNo }} · {{ mon.type || '监查' }}</b>
          <span>{{ task.projectName || task.projectNo }} · {{ mon.executor || '-' }} · {{ mon.mode || '-' }}</span>
        </div>
        <el-tag :type="statusType(task.status)" effect="plain" size="small">{{ task.status }}</el-tag>
      </div>
    </header>

    <template v-if="available && task">
      <el-tabs v-model="activeTab">
        <!-- ① 概览 -->
        <el-tab-pane label="计划与概览" name="overview">
          <div class="mw-grid">
            <div><span>监查类型</span><b>{{ mon.type || '-' }}</b></div>
            <div><span>申办方 / 发起方</span><b>{{ mon.sponsor || '-' }}</b></div>
            <div><span>执行方</span><b>{{ mon.executor || '-' }}</b></div>
            <div><span>监查方式</span><b>{{ mon.mode || '-' }}</b></div>
            <div><span>计划日期</span><b>{{ mon.plannedDate || '-' }}</b></div>
            <div><span>实际日期</span><b>{{ mon.actualDate || '-' }}</b></div>
            <div><span>时长</span><b>{{ mon.duration || '-' }}</b></div>
            <div><span>中心对接人</span><b>{{ mon.contact || task.owner || '-' }}</b></div>
            <div class="mw-span2"><span>监查范围</span><b>{{ task.scope || '-' }}</b></div>
            <div class="mw-span2"><span>备注</span><b>{{ mon.remark || '-' }}</b></div>
          </div>

          <div class="mw-kpis">
            <div><span>SDV 完成率</span><b>{{ sdvStat.rate }}%</b><em>{{ sdvStat.done }}/{{ sdvStat.total }} 条</em></div>
            <div><span>SDV 差异</span><b>{{ sdvStat.diff }}</b><em>条</em></div>
            <div><span>发现项</span><b>{{ issues.length }}</b><em>未关闭 {{ issues.filter(x => x.status !== '已关闭').length }}</em></div>
            <div><span>监查访视</span><b>{{ visits.length }}</b><em>次</em></div>
          </div>

          <div class="mw-section-title">操作历史</div>
          <el-timeline>
            <el-timeline-item v-for="(h, i) in [...(task.history || [])].reverse()" :key="i" :timestamp="h.time" :type="i === 0 ? 'primary' : ''">
              {{ h.user }} · {{ h.action }}
            </el-timeline-item>
          </el-timeline>
        </el-tab-pane>

        <!-- ② SDV -->
        <el-tab-pane :label="`SDV 源数据核查（${sdvStat.done}/${sdvStat.total}）`" name="sdv">
          <div class="mw-sdv-bar">
            <span class="mw-sdv-plan">
              <b>SDV 计划</b>
              <template v-if="task.sdvPlan">
                {{ task.sdvPlan.subjects.join('、') }} × {{ task.sdvPlan.visits.join('、') }}（比例 {{ task.sdvPlan.ratio }}%）
              </template>
              <template v-else>本次监查不做 SDV（监管检查 / 稽查按检查表执行）</template>
            </span>
            <span>已核对 <b>{{ sdvStat.done }}</b>/{{ sdvStat.total }} · 一致 {{ sdvStat.pass }} · <em class="mw-diff">差异 {{ sdvStat.diff }}</em> · 完成率 {{ sdvStat.rate }}%</span>
          </div>

          <div v-if="!sdvRows.length" class="mw-empty">
            <el-icon><Warning /></el-icon>
            本次监查没有 SDV 范围。SDV 只适用于申办方监查；监管检查与独立稽查按各自的检查表执行。
          </div>

          <template v-else>
            <div v-if="canEditSdv" class="mw-sdv-actions">
              <el-button size="small" :icon="CircleCheck" @click="markRestPass">未核对项标为一致</el-button>
              <span class="mw-bulk">
                <span>批量设为</span>
                <el-select v-model="bulkResult" size="small" style="width:88px">
                  <el-option v-for="r in ['一致', '有差异', '不适用']" :key="r" :label="r" :value="r" />
                </el-select>
                <el-button size="small" @click="applyBulk('unchecked')">套到未核对</el-button>
                <el-button size="small" @click="applyBulk('all')">套到全部</el-button>
              </span>
              <el-button size="small" type="primary" @click="saveSdvDraft">保存 SDV</el-button>
              <el-button size="small" type="warning" plain :disabled="!pendingDiffs.length" @click="toIssues">
                生成发现项（{{ pendingDiffs.length }}）
              </el-button>
              <span class="mw-sdv-tip">
                「有差异」项生成后进入<b>问题台账</b>，与质控问题同一套整改 / 复核关闭流程
              </span>
            </div>
            <div v-else class="mw-sdv-tip mw-readonly">
              <el-icon><Warning /></el-icon>
              {{ !canMutate ? '当前角色或工作台上下文不可编辑，SDV 为只读。' : `当前状态「${task.status}」下 SDV 只读；需要修改请先推进状态到「已确认 / 进行中」。` }}
            </div>

            <TableScrollRegion label="SDV 源数据核查">
            <el-table data-ctms-table-id="8bed222d-1" :data="canEditSdv ? sdvDraft : sdvRows" size="small" border class="mw-sdv-table">
              <el-table-column prop="subject" label="试验参与者" width="92" fixed="left" />
              <el-table-column prop="visit" label="访视" width="72" fixed="left" />
              <el-table-column prop="item" label="核查项" width="112" fixed="left" />
              <!-- CRF / EDC 值列暂时隐去（改 SHOW_CRF_COLUMN 为 true 即恢复） -->
              <el-table-column v-if="SHOW_CRF_COLUMN" label="CRF / EDC 值" width="150">
                <template #default="s">
                  <el-input v-if="canEditSdv" v-model="s.row.crfValue" size="small" placeholder="CRF 值" />
                  <span v-else>{{ s.row.crfValue || '-' }}</span>
                </template>
              </el-table-column>
              <el-table-column label="源文件值" width="150">
                <template #default="s">
                  <el-input v-if="canEditSdv" v-model="s.row.sourceValue" size="small" placeholder="源文件值" />
                  <span v-else>{{ s.row.sourceValue || '-' }}</span>
                </template>
              </el-table-column>
              <el-table-column label="备注 / 差异说明" min-width="200">
                <template #default="s">
                  <el-input v-if="canEditSdv" v-model="s.row.remark" size="small" placeholder="差异说明或证据" />
                  <span v-else>{{ s.row.remark || '-' }}</span>
                </template>
              </el-table-column>
              <el-table-column label="核查结果" width="264" fixed="right">
                <template #default="s">
                  <!-- 单选项横向铺开（比下拉少一次点击）；批量勾选见上方「批量设为」 -->
                  <el-radio-group v-if="canEditSdv" v-model="s.row.result" size="small" class="mw-result-radio">
                    <el-radio-button v-for="r in ['未核对', '一致', '有差异', '不适用']" :key="r" :label="r" />
                  </el-radio-group>
                  <el-tag v-else :type="resultType(s.row.result)" effect="plain" size="small">{{ s.row.result || '未核对' }}</el-tag>
                </template>
              </el-table-column>
            </el-table>
            </TableScrollRegion>
          </template>
        </el-tab-pane>

        <!-- ③ 访视 -->
        <el-tab-pane :label="`监查访视（${visits.length}）`" name="visits">
          <div class="mw-visit-bar">
            <el-button v-if="canMutate" size="small" type="primary" :icon="Plus" :disabled="task.status === '已关闭'" @click="openVisit">登记监查访视</el-button>
            <span class="mw-sdv-tip">记录现场 / 远程访视的日期、方式、参与人与结论（监查报告的依据）</span>
          </div>
          <TableScrollRegion label="监查访视记录">
          <el-table data-ctms-table-id="8bed222d-2" :data="visits" size="small" border empty-text="暂无监查访视记录">
            <el-table-column prop="date" label="日期" width="105" />
            <el-table-column prop="mode" label="方式" width="70" />
            <el-table-column prop="duration" label="时长" width="85" />
            <el-table-column prop="participants" label="参与人" min-width="180" />
            <el-table-column prop="conclusion" label="访视结论" min-width="260" />
          </el-table>
          </TableScrollRegion>
        </el-tab-pane>

        <!-- ④ 发现项 -->
        <el-tab-pane :label="`发现项（${issues.length}）`" name="issues">
          <div class="mw-issues-note">
            发现项写入的是<b>质控问题台账的同一份数据</b>（`issueItems`）——
            整改回复、复核关闭、逾期判定、报告与留痕全部复用，不需要在监查里再做一套。
            <el-button v-if="issues.length" link type="primary" @click="goTrack">去整改跟踪处理 →</el-button>
          </div>
          <TableScrollRegion label="监查发现项">
          <el-table data-ctms-table-id="8bed222d-3" :data="issues" size="small" border empty-text="本次监查未发现需整改的问题">
            <el-table-column label="等级" width="72">
              <template #default="s"><el-tag :type="issueLevelType(s.row.level)" effect="plain" size="small">{{ s.row.level }}</el-tag></template>
            </el-table-column>
            <el-table-column label="来源" width="88">
              <template #default="s">{{ s.row.label || (s.row.source === 'sdv' ? 'SDV 差异' : '手工登记') }}</template>
            </el-table-column>
            <el-table-column prop="category" label="分类" width="88" />
            <el-table-column prop="item" label="发现项" min-width="280" />
            <el-table-column prop="status" label="整改状态" width="88" />
            <el-table-column prop="response" label="整改回复" min-width="180">
              <template #default="s">{{ s.row.response || '-' }}</template>
            </el-table-column>
          </el-table>
          </TableScrollRegion>
        </el-tab-pane>
      </el-tabs>
    </template>

    <div v-if="available && task" class="mw-footer">
        <span class="mw-footer-tip">
          <el-icon><Document /></el-icon>
          {{ mon.type === '监管检查' || mon.type === '独立稽查' ? '监管检查 / 稽查按检查表出具意见，不适用 SDV' : 'SDV 完成后请生成发现项并推进状态' }}
        </span>
        <el-button :icon="Refresh" @click="copyReport">复制报告摘要</el-button>
        <el-button v-if="canMutate && nextAction" type="primary" @click="doAdvance">{{ nextAction }}</el-button>
        <el-button v-else-if="canMutate" disabled>已关闭</el-button>
    </div>
    <el-empty v-if="!available || !task" description="监查记录不存在、项目无法确认或无权访问" />
  </PageFrame>

  <el-dialog :model-value="visitVisible && canMutate" :before-close="closeVisit" @update:model-value="visitVisible = $event" title="登记监查访视" width="620px" append-to-body>
    <el-form label-width="90px">
      <div class="mw-form-grid">
        <el-form-item label="访视日期" required><el-date-picker v-model="visitForm.date" value-format="YYYY-MM-DD" type="date" style="width:100%" /></el-form-item>
        <el-form-item label="方式"><el-select v-model="visitForm.mode" style="width:100%"><el-option v-for="m in ['现场', '远程', '混合']" :key="m" :label="m" :value="m" /></el-select></el-form-item>
        <el-form-item label="时长"><el-input v-model="visitForm.duration" placeholder="如 4 小时 / 1 天" /></el-form-item>
        <el-form-item label="参与人"><el-input v-model="visitForm.participants" placeholder="如 王某（CRA）、赵某（CRC）" /></el-form-item>
      </div>
      <el-form-item label="访视结论" required><el-input v-model="visitForm.conclusion" type="textarea" :rows="3" placeholder="如 SDV 完成 24 条、2 条差异已确认、出具跟进函 1 份" /></el-form-item>
    </el-form>
    <template #footer><el-button @click="closeVisit()">取消</el-button><el-button type="primary" @click="saveVisitForm">保存</el-button></template>
  </el-dialog>
</template>

<style scoped>
.monitoring-workbench { height: 100%; min-height: 0; overflow: auto; background: var(--ctms-page-bg); }
.monitoring-workbench > header { margin: 10px 0 18px; }
@media (max-width: 767px) { .mw-grid { grid-template-columns: 1fr !important; } .mw-grid > .mw-span2 { grid-column: auto; } .mw-kpis { grid-template-columns: repeat(2, minmax(0, 1fr)) !important; } .mw-footer, .mw-visit-bar { flex-wrap: wrap; } .mw-form-grid { grid-template-columns: 1fr !important; } }

.mw-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 12px; }
.mw-head b { display: block; font-size: var(--ctms-fs-section-title); line-height: 24px; color: #24242d; }
.mw-head span { display: block; margin-top: 4px; font-size: 12px; color: var(--ctms-text-2); }

.mw-grid { display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 0; border: 1px solid #e6e6e7; }
.mw-grid > div { padding: 9px 12px; border-right: 1px solid #f1f1f2; border-bottom: 1px solid #f1f1f2; min-width: 0; }
.mw-grid > div:nth-child(3n) { border-right: 0; }
.mw-grid > div span { display: block; color: var(--ctms-text-2); font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); }
.mw-grid > div b { display: block; margin-top: 3px; color: #323a42; font-size: var(--ctms-fs-body); line-height: var(--ctms-lh-body); font-weight: 500; overflow: hidden; text-overflow: ellipsis; }
.mw-grid > .mw-span2 { grid-column: span 2; }
@media (max-width: 767px) { .mw-grid > .mw-span2 { grid-column: auto; } }

.mw-kpis { display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; margin-top: 12px; }
.mw-kpis > div { padding: 10px 12px; border: 1px solid #e6e6e7; background: #f7f7f8; }
.mw-kpis span { display: block; color: var(--ctms-text-2); font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); }
.mw-kpis b { display: inline-block; margin-top: 4px; color: #24242d; font-size: 19px; font-weight: 500; }
.mw-kpis em { margin-left: 6px; font-style: normal; color: var(--ctms-text-2); font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); }

.mw-section-title { margin: 16px 0 10px; color: #323a42; font-size: 13px; font-weight: 500; }

.mw-sdv-bar { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 9px 12px; border: 1px solid #d9e6f5; background: #f0f6ff; font-size: 12px; color: #50505b; flex-wrap: wrap; }
.mw-sdv-plan b { margin-right: 6px; color: #1a5fb4; font-weight: 500; }
.mw-diff { font-style: normal; color: #a01838; }
.mw-sdv-actions { display: flex; align-items: center; gap: 10px; margin: 10px 0; flex-wrap: wrap; }
.mw-bulk { display: inline-flex; align-items: center; gap: 6px; color: #7d8894; font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); }
.mw-result-radio { flex-wrap: nowrap; }
.mw-result-radio :deep(.el-radio-button__inner) { padding: 4px 9px; }
.mw-sdv-tip { color: #7d8894; font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); }
.mw-sdv-tip b { color: #50505b; }
.mw-readonly { display: flex; align-items: center; gap: 6px; margin: 10px 0; padding: 8px 10px; border: 1px solid #e6d5a8; background: #fdf8ec; color: #8a6d1f; }
.mw-sdv-table :deep(.el-table__cell) { padding: 6px 0; }
.mw-empty { display: flex; align-items: center; gap: 8px; margin-top: 12px; padding: 14px; border: 1px dashed #d3d9e0; color: #7d8894; font-size: 12px; }

.mw-visit-bar { display: flex; align-items: center; gap: 10px; margin-bottom: 10px; }
.mw-issues-note { margin-bottom: 10px; padding: 8px 10px; border: 1px solid #d9e6f5; background: #f0f6ff; color: #50505b; font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); }
.mw-issues-note b { color: #1a5fb4; }

.mw-footer { display: flex; align-items: center; justify-content: flex-end; gap: 10px; }
.mw-footer-tip { margin-right: auto; display: inline-flex; align-items: center; gap: 6px; color: var(--ctms-text-2); font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); }
.mw-form-grid { display: grid; grid-template-columns: 1fr 1fr; column-gap: 12px; }
</style>
