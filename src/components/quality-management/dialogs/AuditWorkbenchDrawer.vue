<script setup>
import PageBackButton from '../../common/PageBackButton.vue'
import PageFrame from '../../common/PageFrame.vue'
import PageHeader from '../../common/PageHeader.vue'
import TableScrollRegion from '../../common/TableScrollRegion.vue'
/**
 * 稽查工作台
 *
 * 一次稽查 = 一次体系级检查，全部工作在这一个抽屉里完成：
 *   ① 计划信息（谁来查、依据什么查、查什么范围、是否独立）
 *   ② **稽查检查表** —— 按**主题**逐项评估，每项带**依据**（法规条款 / SOP 编号）
 *   ③ **发现项与 CAPA** —— 发现项必须分级 Critical/Major/Minor；
 *      整改不是"回复一段话"，而是 **CAPA：根因分析 → 纠正措施 → 预防措施 → 有效性验证**
 *
 * ⚠️ 与监查/质控同源（都进 `records`）：下游（问题台账 / 整改跟踪 / 关闭 / 报告 / 留痕）完全复用，
 *    差别只在上游形态（稽查检查表 + 分级 + CAPA vs SDV vs SOP Checklist）。
 */
import { computed, reactive, ref, shallowRef, watch } from 'vue'
import { ElMessage } from 'element-plus'
import { CircleCheck, Document, Warning } from '@element-plus/icons-vue'
import { useQualityManagement } from '../../../composables/useQualityManagement.js'
import { auditLevelOptions, AUDIT_LEVEL_DEFS } from '../../../data/qualityManagement.js'
import { currentAccount, userRows } from '../../../data/platformManagement.js'
import { useRoleManagement } from '../../../composables/useRoleManagement.js'
import { useFormLeaveGuard } from '../../../composables/useFormLeaveGuard.js'
import { useRoute, useRouter } from 'vue-router'

const props = defineProps({ modelValue: Boolean, available: Boolean, editable: Boolean, task: { type: Object, default: null } })
const emit = defineEmits(['update:modelValue'])

const {
  advanceAudit, saveAuditChecklist, findingsFromAudit, setAuditLevel, saveCapa, verifyCapa, AUDIT_ACTIONS, focusTrack
} = useQualityManagement()
const { role } = useRoleManagement()
const route = useRoute(), router = useRouter()
const OPERATOR = userRows.find(u => u.account === currentAccount)?.name || currentAccount || '当前用户'

const activeTab = ref('overview')
const draft = ref([])
const editorMode = computed(() => ['capa', 'capa-verify'].includes(route.query.mode) ? route.query.mode : '')
const capaVisible = computed(() => editorMode.value === 'capa')
const verifyVisible = computed(() => editorMode.value === 'capa-verify')
const capaUid = computed(() => typeof route.query.finding === 'string' ? route.query.finding : '')
const capaForm = reactive({ rootCause: '', corrective: '', preventive: '', owner: '', dueDate: '' })
const verifyForm = reactive({ verifiedBy: '', verifyNote: '' })
const checklistSnapshot = ref('')
const dialogContext = shallowRef(null)
const openedRole = ref('')
const canMutate = computed(() => props.available && props.editable && !!openedRole.value && openedRole.value === role.value)
const { markBaseline: markChecklist, close: confirmChecklistLeave } = useFormLeaveGuard(() => draft.value, () => props.modelValue, () => {})
const { markBaseline: markCapa } = useFormLeaveGuard(capaForm, () => capaVisible.value, () => {})
const { markBaseline: markVerify } = useFormLeaveGuard(verifyForm, () => verifyVisible.value, () => {})
function usable() { if (!props.available || !props.task) { ElMessage.warning('项目、权限或稽查记录已变化'); return false } return true }
function resetChecklist() { draft.value = items.value.map(x => ({ ...x })); checklistSnapshot.value = JSON.stringify(items.value); markChecklist() }
function checklistCurrent() { if (!usable() || !canEdit.value || JSON.stringify(items.value) !== checklistSnapshot.value) { ElMessage.warning('检查表或稽查状态已变化，请重新打开工作台'); return false } return true }
function findingCurrent() { if (!findingAllowed.value) { ElMessage.warning('发现项、角色或项目已变化，请重新打开'); return false } return true }


const task = computed(() => props.task)
const audit = computed(() => task.value?.audit || {})
const items = computed(() => task.value?.auditItems || [])
const findings = computed(() => task.value?.issueItems || [])

const canEdit = computed(() => canMutate.value && ['已确认', '进行中'].includes(task.value?.status))
const progress = computed(() => {
  const list = items.value
  const done = list.filter(x => x.result && x.result !== '未评估').length
  const bad = list.filter(x => ['不符合', '部分符合'].includes(x.result)).length
  return { total: list.length, done, bad, rate: list.length ? Math.round(done / list.length * 100) : 0 }
})
const levelStat = computed(() => auditLevelOptions.map(l => ({ level: l, count: findings.value.filter(x => x.auditLevel === l).length })))
const capaStat = computed(() => ({
  pending: findings.value.filter(x => !x.capa?.submittedAt).length,
  submitted: findings.value.filter(x => x.capa?.submittedAt && !x.capa?.verified).length,
  verified: findings.value.filter(x => x.capa?.verified).length
}))
/** 已转成发现项的检查表项（幂等判据：issueItems 上的 auditItemId） */
const convertedIds = computed(() => new Set(findings.value.map(x => x.auditItemId).filter(Boolean)))
const pendingBad = computed(() => items.value.filter(x => ['不符合', '部分符合'].includes(x.result) && !convertedIds.value.has(x.id)))

const nextAction = computed(() => AUDIT_ACTIONS[task.value?.status] || '')
const current = computed(() => {
  if (!capaUid.value) return null
  const matches = findings.value.filter(x => String(x.uid) === capaUid.value)
  return matches.length === 1 ? matches[0] : null
})
const findingAllowed = computed(() => !!dialogContext.value && canMutate.value && task.value === dialogContext.value.task && role.value === dialogContext.value.role && !!current.value && JSON.stringify(current.value) === dialogContext.value.snapshot && (capaVisible.value ? current.value.status !== '已关闭' : !!current.value.capa?.submittedAt && !current.value.capa?.verified))

let initializedEditor = ''
watch([editorMode, capaUid, () => props.task, canMutate], ([mode, uid]) => {
  if (!mode) { initializedEditor = ''; dialogContext.value = null; return }
  const key = `${mode}:${uid}`
  if (initializedEditor === key || !canMutate.value || !current.value) return
  initializedEditor = key
  const row = current.value
  dialogContext.value = { task: task.value, role: role.value, snapshot: JSON.stringify(row) }
  if (mode === 'capa') {
    Object.assign(capaForm, { rootCause: row.capa?.rootCause || '', corrective: row.capa?.corrective || '', preventive: row.capa?.preventive || '', owner: row.capa?.owner || row.owner || '', dueDate: row.capa?.dueDate || row.dueDate || '' })
    markCapa()
  } else {
    Object.assign(verifyForm, { verifiedBy: '', verifyNote: '' })
    markVerify()
  }
}, { immediate: true, flush: 'sync' })

function closeEditor() { const { mode, finding, ...query } = route.query; router.replace({ query }) }

let initialized = false
watch(() => props.task, value => { if (value && !initialized) { initialized = true; openedRole.value = role.value; resetChecklist() } }, { immediate: true })

function statusType(v) {
  if (v === '已关闭') return 'success'
  if (v === '进行中') return 'primary'
  if (v === 'CAPA中') return 'warning'
  return 'info'
}
function resultType(v) {
  if (v === '符合') return 'success'
  if (v === '不符合') return 'danger'
  if (v === '部分符合') return 'warning'
  if (v === '不适用') return 'info'
  return 'info'
}
function levelType(l) {
  if (l === 'Critical') return 'danger'
  if (l === 'Major') return 'warning'
  return 'info'
}

function saveChecklist() {
  if (!checklistCurrent()) return false
  saveAuditChecklist(task.value, draft.value, OPERATOR)
  resetChecklist()
  return true
}
function toFindings() {
  if (!usable() || !canMutate.value) return
  if (canEdit.value && !saveChecklist()) return
  const n = findingsFromAudit(task.value, draft.value, OPERATOR)
  if (n) activeTab.value = 'findings'
}
function changeLevel(row, level) {
  if (!usable() || !canMutate.value || !findings.value.includes(row)) return
  setAuditLevel(task.value, row.uid, level, OPERATOR)
  ElMessage.success(`已分级为 ${level}`)
}
function openCapa(row) {
  if (!usable() || !canMutate.value || !row.uid || findings.value.filter(item => String(item.uid) === String(row.uid)).length !== 1) return
  router.push({ query: { ...route.query, mode: 'capa', finding: row.uid } })
}
function submitCapa() {
  // 校验不过就不关弹窗（否则用户填的根因/纠正/预防会丢）
  if (!findingCurrent()) return
  if (saveCapa(task.value, capaUid.value, { ...capaForm }, OPERATOR) === true) { markCapa(); closeEditor() }
}
function openVerify(row) {
  if (!usable() || !canMutate.value || !row.uid || findings.value.filter(item => String(item.uid) === String(row.uid)).length !== 1) return
  router.push({ query: { ...route.query, mode: 'capa-verify', finding: row.uid } })
}
function submitVerify() {
  if (!findingCurrent()) return
  if (verifyCapa(task.value, capaUid.value, { ...verifyForm }, OPERATOR) === true) { markVerify(); closeEditor() }
}
function capaState(row) {
  const c = row.capa || {}
  if (c.verified) return { text: '已验证通过', type: 'success' }
  if (c.submittedAt) return { text: '待验证', type: 'warning' }
  return { text: '未提交', type: 'info' }
}
function doAdvance() {
  if (!usable() || !canMutate.value) return
  const currentTask = task.value, status = currentTask.status
  confirmChecklistLeave(() => { if (!usable() || !canMutate.value || task.value !== currentTask || currentTask.status !== status) return ElMessage.warning('权限或稽查状态已变化'); resetChecklist(); advanceAudit(currentTask) })
}

/** 去「整改跟踪」看这些发现项在全局台账里的位置（CAPA 仍在本工作台做） */
function goTrack() {
  if (!usable()) return
  confirmChecklistLeave(() => { if (!usable()) return; resetChecklist(); focusTrack(task.value.taskNo) })
}

async function copyReport() {
  const t = task.value
  const lines = [
    `稽查报告（${audit.value.type || '稽查'}）`,
    `编号：${t.taskNo}    项目：${t.projectName || t.projectNo}`,
    `稽查方：${audit.value.auditor || '-'}    独立性：${audit.value.independent ? '独立于项目组' : '未声明'}`,
    `依据：${audit.value.basis || '-'}`,
    `方式 / 计划 / 实际：${audit.value.mode || '-'} / ${audit.value.plannedDate || '-'} / ${audit.value.actualDate || '-'}`,
    `范围：${t.scope || '-'}`,
    `检查表：已评估 ${progress.value.done}/${progress.value.total} 项，不符合/部分符合 ${progress.value.bad} 项`,
    `发现项：${findings.value.length} 条（` + levelStat.value.filter(x => x.count).map(x => `${x.level} ${x.count}`).join(' / ') + '）',
    `CAPA：未提交 ${capaStat.value.pending} / 待验证 ${capaStat.value.submitted} / 已验证 ${capaStat.value.verified}`,
    '',
    '发现项与 CAPA：',
    ...(findings.value.length
      ? findings.value.map((x, i) => `${i + 1}. [${x.auditLevel || '未定级'}] ${x.item}（${x.status}）\n   根因：${x.capa?.rootCause || '-'}\n   纠正：${x.capa?.corrective || '-'}\n   预防：${x.capa?.preventive || '-'}\n   验证：${x.capa?.verified ? `${x.capa.verifiedBy} · ${x.capa.verifyNote}` : '未验证'}`)
      : ['未发现需整改的问题']),
    '',
    `状态：${t.status}`
  ].join('\n')
  try {
    await navigator.clipboard.writeText(lines)
    ElMessage.success('稽查报告摘要已复制到剪贴板')
  } catch {
    ElMessage.warning('浏览器不允许访问剪贴板，请在「质控任务」里下载报告文件')
  }
}
</script>

<template>
  <PageFrame kind="workspace" v-show="!editorMode" class="audit-workbench">
    <PageHeader title="稽查工作台" />
    <el-button link type="primary" @click="emit('update:modelValue', false)">← 返回稽查记录</el-button>
    <el-alert v-if="editable && openedRole && openedRole !== role" title="角色已变化；恢复原角色或返回列表重新打开工作台后可编辑。" type="warning" :closable="false" show-icon />
    <header>
      <div v-if="task" class="aw-head">
        <div>
          <b>{{ task.taskNo }} · {{ audit.type || '稽查' }}</b>
          <span>{{ task.projectName || task.projectNo }} · {{ audit.auditor || '-' }} · {{ audit.mode || '-' }}</span>
        </div>
        <el-tag :type="statusType(task.status)" effect="plain" size="small">{{ task.status }}</el-tag>
      </div>
    </header>

    <template v-if="available && task">
      <el-tabs v-model="activeTab">
        <!-- ① 概览 -->
        <el-tab-pane label="计划与概览" name="overview">
          <div class="aw-grid">
            <div><span>稽查类型</span><b>{{ audit.type || '-' }}</b></div>
            <div><span>稽查方</span><b>{{ audit.auditor || '-' }}</b></div>
            <div><span>独立性</span><b>{{ audit.independent ? '独立于项目组' : '未声明' }}</b></div>
            <div><span>稽查方式</span><b>{{ audit.mode || '-' }}</b></div>
            <div><span>计划 / 实际</span><b>{{ audit.plannedDate || '-' }} / {{ audit.actualDate || '未执行' }}</b></div>
            <div><span>时长</span><b>{{ audit.duration || '-' }}</b></div>
            <div><span>申办方 / 发起方</span><b>{{ audit.sponsor || '-' }}</b></div>
            <div><span>中心对接人</span><b>{{ task.owner || '-' }}</b></div>
            <div class="aw-span2"><span>稽查依据</span><b>{{ audit.basis || '-' }}</b></div>
            <div class="aw-span2"><span>稽查范围</span><b>{{ audit.scopeStatement || task.scope || '-' }}</b></div>
            <div class="aw-span2"><span>备注</span><b>{{ audit.remark || '-' }}</b></div>
          </div>

          <div class="aw-kpis">
            <div><span>检查表进度</span><b>{{ progress.rate }}%</b><em>{{ progress.done }}/{{ progress.total }} 项</em></div>
            <div><span>不符合 / 部分符合</span><b>{{ progress.bad }}</b><em>项</em></div>
            <div><span>发现项</span><b>{{ findings.length }}</b><em>Critical {{ levelStat[0].count }} · Major {{ levelStat[1].count }} · Minor {{ levelStat[2].count }}</em></div>
            <div><span>CAPA</span><b>{{ capaStat.verified }}/{{ findings.length }}</b><em>已验证 / 待验证 {{ capaStat.submitted }} · 未提交 {{ capaStat.pending }}</em></div>
          </div>

          <div class="aw-level-defs">
            <b>分级口径</b>
            <div v-for="d in AUDIT_LEVEL_DEFS" :key="d.level">
              <el-tag :type="levelType(d.level)" effect="plain" size="small">{{ d.level }}</el-tag>
              <span>{{ d.desc }}</span>
            </div>
          </div>

          <div class="aw-section-title">操作历史</div>
          <el-timeline>
            <el-timeline-item v-for="(h, i) in [...(task.history || [])].reverse()" :key="i" :timestamp="h.time" :type="i === 0 ? 'primary' : ''">
              {{ h.user }} · {{ h.action }}
            </el-timeline-item>
          </el-timeline>
        </el-tab-pane>

        <!-- ② 稽查检查表 -->
        <el-tab-pane :label="`稽查检查表（${progress.done}/${progress.total}）`" name="checklist">
          <div class="aw-bar">
            <span>已评估 <b>{{ progress.done }}</b>/{{ progress.total }} · 符合 {{ items.filter(x => x.result === '符合').length }} · <em class="aw-bad">不符合/部分符合 {{ progress.bad }}</em> · 未评估 {{ items.filter(x => x.result === '未评估').length }}</span>
            <span class="aw-tip">按<b>主题</b>逐项评估，每项注明<b>依据</b>（法规条款 / SOP 编号）—— 这是稽查区别于质控·监查的关键</span>
          </div>
          <div v-if="canEdit" class="aw-actions">
            <el-button size="small" type="primary" @click="saveChecklist">保存检查表</el-button>
            <el-button size="small" type="warning" plain :disabled="!pendingBad.length" @click="toFindings">
              生成发现项（{{ pendingBad.length }}）
            </el-button>
            <span class="aw-tip">生成后进「发现项与 CAPA」页签逐条定级（默认 Minor）</span>
          </div>
          <div v-else class="aw-readonly">
            <el-icon><Warning /></el-icon>
            {{ !canMutate ? '当前角色或工作台上下文不可编辑，检查表为只读。' : `当前状态「${task.status}」下检查表只读；需要修改请先推进状态到「已确认 / 进行中」。` }}
          </div>

          <TableScrollRegion label="稽查检查表">
          <el-table data-ctms-table-id="a52a8d99-1" :data="canEdit ? draft : items" size="small" border class="aw-table">
            <el-table-column prop="topic" label="主题" width="150" />
            <el-table-column prop="item" label="检查项" width="270" fixed="left" />
            <el-table-column prop="basis" label="依据" width="200" />
            <el-table-column label="证据 / 说明" min-width="200">
              <template #default="s">
                <el-input v-if="canEdit" v-model="s.row.evidence" size="small" placeholder="证据、抽样范围或不符合说明" />
                <span v-else>{{ s.row.evidence || '-' }}</span>
              </template>
            </el-table-column>
            <el-table-column label="评估结果" width="118" fixed="right">
              <template #default="s">
                <el-select v-if="canEdit" v-model="s.row.result" size="small" style="width:100%">
                  <el-option v-for="r in ['未评估', '符合', '部分符合', '不符合', '不适用']" :key="r" :label="r" :value="r" />
                </el-select>
                <el-tag v-else :type="resultType(s.row.result)" effect="plain" size="small">{{ s.row.result }}</el-tag>
              </template>
            </el-table-column>
          </el-table>
          </TableScrollRegion>
        </el-tab-pane>

        <!-- ③ 发现项与 CAPA -->
        <el-tab-pane :label="`发现项与 CAPA（${findings.length}）`" name="findings">
          <div class="aw-note">
            发现项写入的是<b>质控问题台账的同一份数据</b>（`issueItems`）—— 整改跟踪、逾期判定、报告与留痕全部复用。
            但稽查的整改是 <b>CAPA</b>：根因分析 → 纠正措施 → 预防措施 → <b>有效性验证</b>（验证人不得是 CAPA 责任人）。
            <el-button v-if="findings.length" link type="primary" @click="goTrack">去整改跟踪查看 →</el-button>
          </div>
          <TableScrollRegion label="稽查发现项与 CAPA">
          <el-table data-ctms-table-id="a52a8d99-2" :data="findings" size="small" border empty-text="本次稽查未发现需整改的问题" class="aw-findings-table">
            <el-table-column label="分级" width="112" fixed="left">
              <template #default="s">
                <el-select
                  :model-value="s.row.auditLevel"
                  :aria-label="`发现项 ${s.row.code || s.row.uid} 的分级`"
                  size="small"
                  style="width:100%"
                  :disabled="!canMutate || s.row.status === '已关闭'"
                  @update:model-value="v => changeLevel(s.row, v)"
                >
                  <el-option v-for="l in auditLevelOptions" :key="l" :label="l" :value="l" />
                </el-select>
              </template>
            </el-table-column>
            <el-table-column prop="item" label="发现项" width="230" fixed="left" show-overflow-tooltip />
            <el-table-column prop="category" label="分类" width="150" />
            <el-table-column prop="status" label="状态" width="78" fixed="right" />
            <el-table-column label="CAPA" width="100" fixed="right">
              <template #default="s"><el-tag :type="capaState(s.row).type" effect="plain" size="small">{{ capaState(s.row).text }}</el-tag></template>
            </el-table-column>
            <el-table-column label="操作" width="200" fixed="right">
              <template #default="s">
                <el-button type="primary" text v-if="canMutate"   :disabled="s.row.status === '已关闭'" :aria-label="`编辑发现项 ${s.row.code || s.row.uid} 的 CAPA`" @click="openCapa(s.row)">编辑 CAPA</el-button>
                <el-button type="primary" text
                  v-if="canMutate"
                   
                  :disabled="!s.row.capa?.submittedAt || s.row.capa?.verified"
                  :aria-label="`验证发现项 ${s.row.code || s.row.uid} 的 CAPA 有效性`"
                  @click="openVerify(s.row)"
                >有效性验证</el-button>
              </template>
            </el-table-column>
          </el-table>
          </TableScrollRegion>

          <div v-if="findings.length" class="aw-capa-cards">
            <div v-for="f in findings" :key="f.uid" class="aw-capa-card">
              <div class="aw-capa-head">
                <el-tag :type="levelType(f.auditLevel)" effect="plain" size="small">{{ f.auditLevel || '未定级' }}</el-tag>
                <b>{{ f.code || f.item.slice(0, 30) }}</b>
                <span>{{ f.status }}</span>
              </div>
              <div class="aw-capa-row"><label>根因</label><span>{{ f.capa?.rootCause || '未填写' }}</span></div>
              <div class="aw-capa-row"><label>纠正</label><span>{{ f.capa?.corrective || '未填写' }}</span></div>
              <div class="aw-capa-row"><label>预防</label><span>{{ f.capa?.preventive || '未填写' }}</span></div>
              <div class="aw-capa-row">
                <label>验证</label>
                <span v-if="f.capa?.verified" class="aw-ok">✓ {{ f.capa.verifiedBy }} · {{ f.capa.verifiedAt }} · {{ f.capa.verifyNote }}</span>
                <span v-else-if="f.capa?.submittedAt">待验证（提交人 {{ f.capa.submittedBy }} · {{ f.capa.submittedAt }}）</span>
                <span v-else>未提交 CAPA</span>
              </div>
            </div>
          </div>
        </el-tab-pane>
      </el-tabs>
    </template>

    <div v-if="available && task" class="aw-footer">
        <span class="aw-footer-tip">
          <el-icon><Document /></el-icon>
          {{ task.status === 'CAPA中' ? 'CAPA 全部验证通过后，稽查会自动收口为「已关闭」' : '检查表评估完成后生成发现项，再逐条定级并提交 CAPA' }}
        </span>
        <el-button :icon="CircleCheck" @click="copyReport">复制报告摘要</el-button>
        <el-button v-if="canMutate && nextAction" type="primary" @click="doAdvance">{{ nextAction }}</el-button>
        <el-button v-else-if="canMutate" disabled>已关闭</el-button>
    </div>
    <el-empty v-if="!available || !task" description="稽查记录不存在、项目无法确认或无权访问" />
  </PageFrame>

  <!-- CAPA 编辑 -->
  <PageFrame kind="workspace" v-if="capaVisible" class="audit-workbench aw-editor">
    <PageHeader title="编辑 CAPA"><template #back><PageBackButton @click="closeEditor">返回稽查工作台</PageBackButton></template></PageHeader>
    <el-empty v-if="!findingAllowed" description="发现项不存在、不唯一或当前项目、角色已变化" />
    <div v-show="findingAllowed" v-if="current" class="aw-capa-dlg">
      <div class="aw-capa-meta">
        <el-tag :type="levelType(current.auditLevel)" effect="plain" size="small">{{ current.auditLevel || '未定级' }}</el-tag>
        <span>{{ current.item }}</span>
        <em v-if="current.remark">证据：{{ current.remark }}</em>
      </div>
      <el-form label-width="96px">
        <el-form-item label="根因分析" required><el-input v-model="capaForm.rootCause" type="textarea" :rows="2" placeholder="为什么会发生（流程 / 模板 / 培训 / 系统哪一环）" /></el-form-item>
        <el-form-item label="纠正措施" required><el-input v-model="capaForm.corrective" type="textarea" :rows="2" placeholder="针对本次问题已做/要做的处置" /></el-form-item>
        <el-form-item label="预防措施" required><el-input v-model="capaForm.preventive" type="textarea" :rows="2" placeholder="如何防止再次发生（改模板 / 改 SOP / 加检查项 / 培训）" /></el-form-item>
        <div class="aw-form-grid">
          <el-form-item label="CAPA 责任人" required><el-input v-model="capaForm.owner" /></el-form-item>
          <el-form-item label="完成期限" required><el-date-picker v-model="capaForm.dueDate" value-format="YYYY-MM-DD" type="date" style="width:100%" /></el-form-item>
        </div>
      </el-form>
      <div class="aw-tip">提交后进入「待验证」，需由<b>非责任人</b>完成有效性验证才算闭环。</div>
    </div>
    <footer v-if="findingAllowed" class="aw-editor-actions"><el-button @click="closeEditor">取消</el-button><el-button type="primary" @click="submitCapa">提交 CAPA</el-button></footer>
  </PageFrame>

  <!-- 有效性验证 -->
  <PageFrame kind="workspace" v-if="verifyVisible" class="audit-workbench aw-editor">
    <PageHeader title="CAPA 有效性验证"><template #back><PageBackButton @click="closeEditor">返回稽查工作台</PageBackButton></template></PageHeader>
    <el-empty v-if="!findingAllowed" description="发现项不存在、不唯一或当前项目、角色已变化" />
    <div v-show="findingAllowed" v-if="current" class="aw-capa-dlg">
      <div class="aw-capa-meta">
        <el-tag :type="levelType(current.auditLevel)" effect="plain" size="small">{{ current.auditLevel || '未定级' }}</el-tag>
        <span>{{ current.item }}</span>
        <em v-if="current.capa?.owner">CAPA 责任人：{{ current.capa.owner }}</em>
      </div>
      <el-form label-width="96px">
        <el-form-item label="验证人" required><el-input v-model="verifyForm.verifiedBy" placeholder="不得与 CAPA 责任人相同（独立性）" /></el-form-item>
        <el-form-item label="验证结论" required><el-input v-model="verifyForm.verifyNote" type="textarea" :rows="3" placeholder="抽查了什么、结果如何、是否确认已防止复发" /></el-form-item>
      </el-form>
      <div class="aw-tip">验证通过后该发现项关闭；全部发现项闭环时稽查状态自动收口为「已关闭」。</div>
    </div>
    <footer v-if="findingAllowed" class="aw-editor-actions"><el-button @click="closeEditor">取消</el-button><el-button type="primary" @click="submitVerify">验证通过并关闭</el-button></footer>
  </PageFrame>
</template>

<style scoped>
.audit-workbench { height: 100%; min-height: 0; overflow: auto; background: var(--ctms-page-bg); }
.audit-workbench > header { margin: 10px 0 18px; }
.aw-editor h1 { margin: 8px 0 20px; font-size: 24px; }
.aw-editor-actions { display: flex; justify-content: flex-end; flex-wrap: wrap; gap: 8px; margin-top: 20px; }
@media (max-width: 767px) { .aw-grid { grid-template-columns: 1fr !important; } .aw-grid > .aw-span2 { grid-column: auto; } .aw-kpis { grid-template-columns: repeat(2, minmax(0, 1fr)) !important; } .aw-footer { flex-wrap: wrap; } .aw-form-grid { grid-template-columns: 1fr !important; } .aw-editor :deep(.el-form-item) { display: block; } .aw-editor :deep(.el-form-item__label) { width: auto !important; justify-content: flex-start; } .aw-editor :deep(.el-form-item__content) { margin-left: 0 !important; } }

.aw-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 12px; }
.aw-head b { display: block; font-size: var(--ctms-fs-section-title); line-height: 24px; color: #24242d; }
.aw-head span { display: block; margin-top: 4px; font-size: 12px; color: var(--ctms-text-2); }

.aw-grid { display: grid; grid-template-columns: 1fr 1fr 1fr; border: 1px solid #e6e6e7; }
.aw-grid > div { padding: 9px 12px; border-right: 1px solid #f1f1f2; border-bottom: 1px solid #f1f1f2; min-width: 0; }
.aw-grid > div:nth-child(3n) { border-right: 0; }
.aw-grid > div span { display: block; color: var(--ctms-text-2); font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); }
.aw-grid > div b { display: block; margin-top: 3px; color: #323a42; font-size: var(--ctms-fs-body); line-height: var(--ctms-lh-body); font-weight: 500; }
.aw-grid > .aw-span2 { grid-column: span 2; }
@media (max-width: 767px) { .aw-grid > .aw-span2 { grid-column: auto; } }

.aw-kpis { display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; margin-top: 12px; }
.aw-kpis > div { padding: 10px 12px; border: 1px solid #e6e6e7; background: #f7f7f8; }
.aw-kpis span { display: block; color: var(--ctms-text-2); font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); }
.aw-kpis b { display: inline-block; margin-top: 4px; color: #24242d; font-size: 19px; font-weight: 500; }
.aw-kpis em { display: block; margin-top: 2px; font-style: normal; color: var(--ctms-text-2); font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); }

.aw-level-defs { margin-top: 12px; padding: 10px 12px; border: 1px solid #e6e6e7; background: #f7f7f8; }
.aw-level-defs > b { display: block; margin-bottom: 8px; color: #323a42; font-size: var(--ctms-fs-body); line-height: var(--ctms-lh-body); }
.aw-level-defs > div { display: flex; align-items: center; gap: 8px; margin-top: 5px; }
.aw-level-defs span { color: #6d7680; font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); }

.aw-section-title { margin: 16px 0 10px; color: #323a42; font-size: 13px; font-weight: 500; }
.aw-bar { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 9px 12px; border: 1px solid #d9e6f5; background: #f0f6ff; font-size: 12px; color: #50505b; flex-wrap: wrap; }
.aw-bad { font-style: normal; color: #a01838; }
.aw-tip { color: #7d8894; font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); }
.aw-tip b { color: #50505b; }
.aw-actions { display: flex; align-items: center; gap: 10px; margin: 10px 0; flex-wrap: wrap; }
.aw-readonly { display: flex; align-items: center; gap: 6px; margin: 10px 0; padding: 8px 10px; border: 1px solid #e6d5a8; background: #fdf8ec; color: #8a6d1f; font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); }
.aw-table :deep(.el-table__cell) { padding: 6px 0; }
.aw-note { margin-bottom: 10px; padding: 8px 10px; border: 1px solid #d9e6f5; background: #f0f6ff; color: #50505b; font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); }
.aw-note b { color: #1a5fb4; }

.aw-capa-cards { margin-top: 14px; }
.aw-capa-card { margin-bottom: 10px; padding: 10px 12px; border: 1px solid #e6e6e7; background: #f7f7f8; }
.aw-capa-head { display: flex; align-items: center; gap: 8px; margin-bottom: 8px; }
.aw-capa-head b { color: #24242d; font-size: var(--ctms-fs-body); line-height: var(--ctms-lh-body); font-weight: 500; }
.aw-capa-head span { margin-left: auto; color: var(--ctms-text-2); font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); }
.aw-capa-row { display: flex; gap: 10px; margin-top: 4px; font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); }
.aw-capa-row label { flex: 0 0 40px; color: var(--ctms-text-2); }
.aw-capa-row span { color: #50505b; min-width: 0; }
.aw-ok { color: #2f7d52; }
.aw-capa-meta { margin-bottom: 12px; padding: 8px 10px; border: 1px solid #e6e6e7; background: #f7f7f8; font-size: 12px; color: #50505b; }
.aw-capa-meta em { display: block; margin-top: 4px; font-style: normal; color: var(--ctms-text-2); font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); }
.aw-capa-dlg .aw-tip { margin-top: 4px; }
.aw-form-grid { display: grid; grid-template-columns: 1fr 1fr; column-gap: 12px; }

.aw-footer { display: flex; align-items: center; justify-content: flex-end; gap: 10px; }
.aw-footer-tip { margin-right: auto; display: inline-flex; align-items: center; gap: 6px; color: var(--ctms-text-2); font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); }
</style>
