<script setup>
import PageBackButton from '../common/PageBackButton.vue'
import PageFrame from '../common/PageFrame.vue'
import PageHeader from '../common/PageHeader.vue'
import { useFilterDraft } from '../../composables/useFilterDraft.js'
import TableScrollRegion from '../common/TableScrollRegion.vue'
/**
 * 随访计划维护（2026-10-27）
 *
 * 左边计划列表、右边该计划的随访节点。
 * 计划定义「什么时候该随访」，任务由计划生成 —— 没有计划就只能手工加任务，
 * 也说不清「该随访几次、漏了哪次」。
 */
import { computed, reactive, ref, shallowRef, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useFormLeaveGuard } from '../../composables/useFormLeaveGuard.js'
import { ElMessage, ElMessageBox } from 'element-plus'
import { Plus, EditPen, Delete, Promotion } from '@element-plus/icons-vue'
import {
  followUpPlans, FOLLOWUP_ANCHORS, FOLLOWUP_CATEGORIES, FOLLOWUP_OWNERS, nextNodeId
} from '../../data/followUpPlan.js'
import { useWorkspaceProject } from '../../composables/useWorkspaceProject.js'
import { useFollowUpManagement } from '../../composables/useFollowUpManagement.js'
import { useRoleManagement } from '../../composables/useRoleManagement.js'

const { projectNo: wsProjectNo, projectName } = useWorkspaceProject()
const props = defineProps({ allowed: { type: Boolean, default: true } })
const { plannedTasks, validScope } = useFollowUpManagement()
const { role } = useRoleManagement()
const route = useRoute(), router = useRouter()
const scopeAllowed = computed(() => validScope.value && props.allowed)
const projectPlans = computed(() => scopeAllowed.value ? followUpPlans.filter(plan => plan.projectNo === wsProjectNo.value) : [])

const keyword = ref('')
const activeId = ref('')

const rows = computed(() => {
  const k = keyword.value.trim().toLowerCase()
  return projectPlans.value.filter(p => !k || [p.name, p.remark].some(x => String(x || '').toLowerCase().includes(k)))
})
const activePlan = computed(() => projectPlans.value.find(p => p.id === activeId.value) || rows.value[0] || null)

const stats = computed(() => ({
  total: projectPlans.value.length,
  enabled: projectPlans.value.filter(p => p.status === '启用中').length,
  nodes: projectPlans.value.reduce((s, p) => s + (p.nodes?.length || 0), 0)
}))

/* ---------- 计划编辑 ---------- */
const planVisible = computed(() => route.query.view === 'plan' && route.query.detail === 'followup-plan-edit')
const planForm = reactive({ id: '', name: '', status: '草稿', remark: '' })
const editingNodes = ref([])
const planContext = shallowRef(null)
const selectedPlan = computed(() => {
  const id = route.query.record
  if (!id || Array.isArray(id) || id === 'new') return null
  const matches = projectPlans.value.filter(plan => String(plan.id) === String(id))
  return matches.length === 1 ? matches[0] : null
})
const editorAvailable = computed(() => !!planContext.value && scopeAllowed.value && planContext.value.projectNo === wsProjectNo.value && planContext.value.role === role.value && (planContext.value.creating ? route.query.record === 'new' : selectedPlan.value === planContext.value.source && JSON.stringify(selectedPlan.value) === planContext.value.snapshot))
const { markBaseline } = useFormLeaveGuard(() => ({ form: planForm, nodes: editingNodes.value }), () => planVisible.value, () => {})
function closePlan() { const { detail, record, mode, tab, ...query } = route.query; router.replace({ query }) }
function openCreate() { if (scopeAllowed.value) router.push({ query: { ...route.query, detail: 'followup-plan-edit', record: 'new' } }) }
function openEdit(plan) { if (scopeAllowed.value && plan?.id && projectPlans.value.filter(item => String(item.id) === String(plan.id)).length === 1) router.push({ query: { ...route.query, detail: 'followup-plan-edit', record: String(plan.id) } }) }
let initializedKey = ''
watch([planVisible, () => route.query.record, wsProjectNo, scopeAllowed, editorAvailable], ([open]) => {
  if (!open) { initializedKey = ''; planContext.value = null; return }
  // 项目范围暂时失效不应被视作新编辑器；草稿仍绑定打开时的项目。
  const key = JSON.stringify(route.query.record ?? '')
  if (initializedKey && initializedKey !== key) {
    initializedKey = ''; planContext.value = null
    Object.assign(planForm, { id: '', name: '', status: '草稿', remark: '' })
    editingNodes.value = []
    markBaseline()
  }
  if (initializedKey === key || !scopeAllowed.value || (route.query.record !== 'new' && !selectedPlan.value)) return
  const plan = selectedPlan.value
  initializedKey = key
  planContext.value = { projectNo: wsProjectNo.value, role: role.value, creating: route.query.record === 'new', source: plan, snapshot: plan ? JSON.stringify(plan) : '' }
  Object.assign(planForm, plan ? { id: plan.id, name: plan.name, status: plan.status, remark: plan.remark || '' } : { id: '', name: '', status: '草稿', remark: '' })
  editingNodes.value = (plan?.nodes || []).map(node => ({ ...node }))
  markBaseline()
}, { immediate: true })

function addNode() {
  const pseudo = { nodes: editingNodes.value }
  editingNodes.value.push({
    id: nextNodeId(pseudo), anchor: '末次给药', dayOffset: 30, windowBefore: 3, windowAfter: 3,
    category: '安全性随访', content: '', owner: 'CRC'
  })
}

/**
 * 保存计划（2026-10-27：改计划要**提示确认**是否重排已生成任务）
 *
 * 计划是规则、任务是实例。改规则不自动改实例，但也不能默默不管 ——
 * 先把受影响的任务摆出来，让人决定「按新节点重排」还是「保留原日期」。
 */
const impactVisible = ref(false)
watch(() => route.fullPath, () => { impactVisible.value = false })
const impactTasks = ref([])
let impactDraft = ''

function affectedTasksOf(nodes) {
  const cats = new Set(nodes.map(n => n.category))
  return plannedTasks.value.filter(t => t.status === '待随访' && cats.has(t.category))
}

function savePlan() {
  if (!editorAvailable.value) return ElMessage.warning('项目、角色或计划已变化，请重新打开')
  if (!planForm.name.trim()) return ElMessage.warning('请填写计划名称')
  if (!editingNodes.value.length) return ElMessage.warning('至少配置一个随访节点')
  const affected = planForm.id ? affectedTasksOf(editingNodes.value) : []
  if (!affected.length) return doSavePlan(false)
  impactTasks.value = affected.map(t => ({ ...t }))
  impactDraft = JSON.stringify({ form: planForm, nodes: editingNodes.value })
  impactVisible.value = true
}

function confirmImpact() {
  if (!editorAvailable.value || JSON.stringify({ form: planForm, nodes: editingNodes.value }) !== impactDraft || JSON.stringify(affectedTasksOf(editingNodes.value)) !== JSON.stringify(impactTasks.value)) return ElMessage.warning('项目、计划或受影响任务已变化，请重新检查')
  impactVisible.value = false
  doSavePlan()
}

function doSavePlan() {
  if (!editorAvailable.value) return ElMessage.warning('项目、角色或计划已变化，请重新打开')
  const now = new Date()
  const p2 = n => String(n).padStart(2, '0')
  const ts = `${now.getFullYear()}-${p2(now.getMonth() + 1)}-${p2(now.getDate())} ${p2(now.getHours())}:${p2(now.getMinutes())}`
  const payload = {
    name: planForm.name.trim(),
    status: planForm.status,
    remark: planForm.remark.trim(),
    nodes: editingNodes.value.map(n => ({ ...n })),
    updatedAt: ts,
    by: '钱某'
  }
  if (planForm.id) {
    const t = selectedPlan.value
    if (!t) return ElMessage.warning('当前项目中没有该计划')
    Object.assign(t, payload)
    ElMessage.success('随访计划已更新')
  } else {
    let seq = followUpPlans.length + 1
    let id = 'FUP-' + String(seq).padStart(3, '0')
    while (followUpPlans.some(plan => plan.id === id)) id = 'FUP-' + String(++seq).padStart(3, '0')
    followUpPlans.push({ id, projectNo: wsProjectNo.value, ...payload })
    activeId.value = id
    ElMessage.success('随访计划已新增')
  }
  markBaseline()
  closePlan()
}

function removePlan(plan) {
  if (!scopeAllowed.value || !plan?.id || projectPlans.value.filter(item => String(item.id) === String(plan.id)).length !== 1) return
  const project = wsProjectNo.value, openedRole = role.value, snapshot = JSON.stringify(plan)
  ElMessageBox.confirm(`确认删除计划「${plan.name}」？已生成的随访任务不受影响。`, '删除计划', { type: 'warning' })
    .then(() => {
      if (!scopeAllowed.value || wsProjectNo.value !== project || role.value !== openedRole || projectPlans.value.filter(item => String(item.id) === String(plan.id)).length !== 1 || !projectPlans.value.includes(plan) || JSON.stringify(plan) !== snapshot) return ElMessage.warning('项目、角色或计划已变化')
      const i = followUpPlans.findIndex(p => p.id === plan.id && p.projectNo === project)
      if (i >= 0) followUpPlans.splice(i, 1)
      activeId.value = projectPlans.value[0]?.id || ''
      ElMessage.success('计划已删除')
    })
    .catch(() => {})
}

/** 生成任务：按计划节点为项目内受试者批量生成随访任务（原型给提示） */
function generateTasks(plan) {
  if (!scopeAllowed.value || !projectPlans.value.includes(plan)) return
  ElMessage.info('当前原型尚未连接按计划生成任务的功能，请在任务列表手工登记。')
}

function anchorText(n) {
  return `${n.anchor}后第 ${n.dayOffset} 天`
}
function windowText(n) {
  return `-${n.windowBefore} / +${n.windowAfter} 天`
}

const { draft: tableFilterDraft, apply: confirmTableFilters } = useFilterDraft({ keyword })
</script>

<template>
  <div class="followup-plan-root">
  <PageFrame v-show="!planVisible" class="management-table-wrap fup-view">
    <PageHeader title="随访计划" />
    <el-alert v-if="!scopeAllowed" title="当前项目无法唯一确认或无权访问随访计划。" type="warning" :closable="false" show-icon />
    <template v-else>
    <div class="fup-kpis">
      <div class="fup-kpi"><span>随访计划</span><b>{{ stats.total }}<em>个</em></b></div>
      <div class="fup-kpi ok"><span>启用中</span><b>{{ stats.enabled }}<em>个</em></b></div>
      <div class="fup-kpi"><span>随访节点</span><b>{{ stats.nodes }}<em>个</em></b></div>
    </div>

    <div class="fup-toolbar ctms-filter-strip">
      <span class="fup-toolbar-tip">
        计划定义随访节点；当前原型的任务需手工登记。当前项目：{{ projectName || wsProjectNo || '—' }}
      </span>
      <el-input v-model="tableFilterDraft.keyword" clearable placeholder="搜索计划" style="width: 200px" size="small" />
      <el-button type="primary" @click="confirmTableFilters">确定</el-button>
      <el-button type="primary" size="small" :icon="Plus" @click="openCreate">新增计划</el-button>
    </div>

    <div class="fup-split">
      <!-- 左：计划列表 -->
      <div class="fup-col-left">
        <div class="fup-col-head">计划列表</div>
        <el-button text
          v-for="p in rows"
          :key="p.id"
          class="fup-plan-item"
          :class="{ active: activePlan && activePlan.id === p.id }"
          @click="activeId = p.id"
        >
          <div class="fup-plan-name">
            <b>{{ p.name }}</b>
            <el-tag size="small" effect="plain" :type="p.status === '启用中' ? 'success' : 'info'">{{ p.status }}</el-tag>
          </div>
          <div class="fup-plan-meta">{{ p.nodes.length }} 个节点 · {{ p.updatedAt }} · {{ p.by }}</div>
        </el-button>
        <el-empty v-if="!rows.length" description="暂无随访计划" :image-size="60" />
      </div>

      <!-- 右：节点明细 -->
      <div class="fup-col-right">
        <template v-if="activePlan">
          <div class="fup-col-head">
            <span>
              <b>{{ activePlan.name }}</b>
              <em>{{ activePlan.remark || '—' }}</em>
            </span>
            <span class="fup-col-ops">
              <el-button size="small" :icon="Promotion" @click="generateTasks(activePlan)">生成任务</el-button>
              <el-button size="small" :icon="EditPen" @click="openEdit(activePlan)">编辑计划</el-button>
              <el-button size="small" type="danger" plain :icon="Delete" @click="removePlan(activePlan)">删除</el-button>
            </span>
          </div>
          <TableScrollRegion label="随访计划节点">
          <el-table data-ctms-table-id="88b2ef2c-1" :data-ctms-table-variant="String(activePlan.id)" :data="activePlan.nodes" border stripe size="small" class="project-display-table">
            <el-table-column prop="id" label="节点" width="70" fixed="left" align="center" />
            <el-table-column label="随访时点" width="150" fixed="left">
              <template #default="s">{{ anchorText(s.row) }}</template>
            </el-table-column>
            <el-table-column prop="category" label="随访类别" width="130" />
            <el-table-column prop="content" label="随访内容" min-width="220" show-overflow-tooltip />
            <el-table-column label="允许时间窗" width="120" align="center" fixed="right">
              <template #default="s">{{ windowText(s.row) }}</template>
            </el-table-column>
            <el-table-column prop="owner" label="执行人" width="100" align="center" fixed="right" />
          </el-table>
          </TableScrollRegion>
          <div class="fup-note">
            计划节点以「{{ activePlan.nodes[0]?.anchor || '末次给药' }}」等事件为锚点；自动生成任务功能尚未连接。
          </div>
        </template>
        <el-empty v-else description="请选择左侧计划" />
      </div>
    </div>
    </template>

    <!-- 计划编辑 -->
    </PageFrame>
    <!-- 改计划的受影响任务确认 -->
    <el-dialog v-model="impactVisible" title="本次修改影响已生成的随访任务" width="760px" destroy-on-close>
      <el-alert v-if="!editorAvailable" title="项目、角色或计划已变化，请返回检查" type="warning" :closable="false" />
      <div v-show="editorAvailable">
      <div class="fup-impact-tip">
        按随访类别找到 <b>{{ impactTasks.length }}</b> 条可能相关的待随访任务。由于缺少计划节点与锚点关联，保存时不会自动重排，请人工核对。
      </div>
      <TableScrollRegion label="受影响的随访任务">
      <el-table data-ctms-table-id="88b2ef2c-2" :data="impactTasks" border size="small" max-height="280">
        <el-table-column prop="taskNo" label="任务编号" width="130" />
        <el-table-column prop="screenNo" label="筛选号" width="110" />
        <el-table-column prop="subjectName" label="试验参与者" width="110" />
        <el-table-column prop="category" label="随访类别" width="130" />
        <el-table-column prop="plannedDate" label="原计划日期" width="120" align="center" />
        <el-table-column prop="owner" label="执行人" min-width="90" align="center" />
      </el-table>
      </TableScrollRegion>
      </div>

      <template #footer>
        <el-button @click="impactVisible = false">取消</el-button>
        <el-button type="primary" :disabled="!editorAvailable" @click="confirmImpact()">确认</el-button>
      </template>
    </el-dialog>

    <PageFrame kind="workspace" v-if="planVisible" class="followup-plan-editor">
      <PageHeader :title="planForm.id ? '编辑随访计划' : '新增随访计划'"><template #back><PageBackButton @click="closePlan">返回随访计划</PageBackButton></template></PageHeader>
      <div v-show="editorAvailable">
      <el-form label-width="88px">
        <div class="fup-form-grid">
          <el-form-item label="计划名称" required>
            <el-input v-model="planForm.name" placeholder="如 CT-101 安全性随访计划" />
          </el-form-item>
          <el-form-item label="状态">
            <el-select v-model="planForm.status" style="width: 100%">
              <el-option label="草稿" value="草稿" />
              <el-option label="启用中" value="启用中" />
              <el-option label="已停用" value="已停用" />
            </el-select>
          </el-form-item>
        </div>
        <el-form-item label="说明">
          <el-input v-model="planForm.remark" placeholder="如 末次给药后按 7/30/90 天三次安全性随访" />
        </el-form-item>
      </el-form>

      <div class="fup-nodes-head">
        <span>随访节点（{{ editingNodes.length }}）</span>
        <el-button link type="primary" size="small" :icon="Plus" @click="addNode">添加节点</el-button>
      </div>
      <TableScrollRegion label="随访计划节点编辑">
      <el-table data-ctms-table-id="88b2ef2c-3" :data="editingNodes" border size="small" max-height="320">
        <el-table-column label="锚点" width="130" fixed="left">
          <template #default="s">
            <el-select v-model="s.row.anchor" size="small" style="width: 100%">
              <el-option v-for="a in FOLLOWUP_ANCHORS" :key="a" :label="a" :value="a" />
            </el-select>
          </template>
        </el-table-column>
        <el-table-column label="第 N 天" width="110">
          <template #default="s">
            <el-input-number v-model="s.row.dayOffset" :min="0" :max="720" size="small" controls-position="right" style="width: 100%" />
          </template>
        </el-table-column>
        <el-table-column label="窗(前/后)" width="150">
          <template #default="s">
            <div class="fup-win">
              <el-input-number v-model="s.row.windowBefore" :min="0" :max="60" size="small" controls-position="right" style="width: 62px" />
              <span>/</span>
              <el-input-number v-model="s.row.windowAfter" :min="0" :max="60" size="small" controls-position="right" style="width: 62px" />
            </div>
          </template>
        </el-table-column>
        <el-table-column label="类别" width="140">
          <template #default="s">
            <el-select v-model="s.row.category" size="small" style="width: 100%">
              <el-option v-for="c in FOLLOWUP_CATEGORIES" :key="c" :label="c" :value="c" />
            </el-select>
          </template>
        </el-table-column>
        <el-table-column label="随访内容" min-width="200">
          <template #default="s"><el-input v-model="s.row.content" size="small" placeholder="如 生命体征、AE 评估" /></template>
        </el-table-column>
        <el-table-column label="执行人" width="120">
          <template #default="s">
            <el-select v-model="s.row.owner" size="small" style="width: 100%">
              <el-option v-for="o in FOLLOWUP_OWNERS" :key="o" :label="o" :value="o" />
            </el-select>
          </template>
        </el-table-column>
        <el-table-column label="操作" width="64" align="center" fixed="right">
          <template #default="s">
            <el-button type="primary" text   size="small" :aria-label="`删除随访节点 ${s.row.id}`" @click="editingNodes.splice(s.$index, 1)">删除</el-button>
          </template>
        </el-table-column>
      </el-table>
      </TableScrollRegion>

      <div class="followup-editor-actions">
        <el-button @click="closePlan">取消</el-button>
        <el-button type="primary" @click="savePlan">保存计划</el-button>
      </div>
      </div>
      <el-empty v-if="!editorAvailable" :description="planContext ? '项目、角色或计划已变化，草稿已保留；恢复原上下文后可继续。' : '计划不存在或当前无权访问'" />
    </PageFrame>
  </div>
</template>

<style scoped>
.followup-plan-root { height: 100%; min-height: 0; }
.followup-plan-editor { height: 100%; min-height: 0; overflow: auto; background: var(--ctms-page-bg); }
.followup-editor-actions { display: flex; justify-content: flex-end; gap: 8px; margin-top: 16px; }
@media (max-width: 767px) { .fup-kpis { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
.fup-kpis { display: grid; grid-template-columns: repeat(auto-fit, minmax(140px, 1fr)); gap: 10px; margin-bottom: 12px; }
.fup-kpi { background: #fff; border: 1px solid #e6e6e7; border-radius: 6px; padding: 10px 12px; }
.fup-kpi span { display: block; font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); color: var(--ctms-text-2); }
.fup-kpi b { display: block; margin-top: 4px; font-size: 20px; color: #24242d; }
.fup-kpi b em { font-style: normal; font-size: 12px; color: var(--ctms-text-2); margin-left: 2px; }
.fup-kpi.ok b { color: #2e7d32; }

.fup-toolbar { display: flex; align-items: center; gap: 10px; margin-bottom: 12px; }
.fup-toolbar-tip { flex: 1; font-size: 12px; color: var(--ctms-text-2); }

.fup-split { display: grid; grid-template-columns: 320px 1fr; gap: 14px; }
.fup-col-left, .fup-col-right { background: #fff; border: 1px solid #e6e6e7; border-radius: 6px; padding: 12px; min-width: 0; }
.fup-col-head {
  display: flex; align-items: center; justify-content: space-between; gap: 10px;
  margin-bottom: 10px; font-size: 13px; color: #24242d;
}
.fup-col-head b { font-weight: 600; }
.fup-col-head em { display: block; margin-top: 3px; font-style: normal; font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); color: var(--ctms-text-2); }
.fup-col-ops { display: flex; gap: 6px; flex: none; }

.fup-plan-item {
  display: block; width: 100%; text-align: left; cursor: pointer;
  padding: 10px 12px; margin-bottom: 8px;
  border: 1px solid #e6e6e7; border-radius: 6px; background: #fff;
  transition: all .15s;
}
.fup-plan-item:hover { border-color: #b9d4ff; }
.fup-plan-item.active { border-color: #0065f2; background: #f0f6ff; }
.fup-plan-name { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
.fup-plan-name b { font-size: 13px; color: #24242d; }
.fup-plan-meta { margin-top: 5px; font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); color: var(--ctms-text-2); }

.fup-note { margin-top: 10px; padding: 10px 12px; border-radius: 6px; background: #f7f8fa; font-size: 12px; line-height: 1.7; color: #50505b; }

.fup-form-grid { display: grid; grid-template-columns: 1fr 200px; column-gap: 14px; }
.fup-nodes-head { display: flex; align-items: center; justify-content: space-between; margin: 6px 0 8px; font-size: 13px; color: #24242d; }
.fup-win { display: flex; align-items: center; gap: 4px; }
.fup-impact-tip { font-size: 13px; color: #24242d; margin-bottom: 12px; line-height: 1.7; }
.fup-impact-tip b { color: #c45656; }
.fup-impact-opt { display: flex; flex-direction: column; gap: 8px; margin-top: 14px; }
@media (max-width: 767px) {
  .fup-kpis { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .fup-toolbar { flex-wrap: wrap; }
  .fup-toolbar-tip { flex: 0 0 100%; }
  .fup-toolbar :deep(.el-input) { flex: 1 1 150px; min-width: 0; }
  .fup-split { grid-template-columns: minmax(0, 1fr); }
  .fup-col-head, .fup-col-ops { flex-wrap: wrap; }
  .fup-form-grid { grid-template-columns: minmax(0, 1fr); }
}
</style>
