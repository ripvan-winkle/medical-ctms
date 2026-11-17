<script setup>
import TableScrollRegion from '../common/TableScrollRegion.vue'
import { computed, ref, watch } from 'vue'
import { downloadCsv } from '../../utils/csvExport.js'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { useStartupScope } from '../../composables/useStartupScope.js'
import { uniqueApprovalRecord, approvalRecordContextValid } from '../../utils/approvalRecordContext.js'
import { useRoutedApprovalDetail } from '../../composables/useRoutedApprovalDetail.js'
import { useRoleManagement } from '../../composables/useRoleManagement.js'
import { useRoleListState } from '../../composables/useRoleListState.js'
import { currentAccount, defaultRolePermissionKeys } from '../../data/platformManagement.js'
import { keepItem } from '../../composables/useMenuAccess.js'
import { Plus, Download, Search, Stamp, Warning, Clock, Files } from '@element-plus/icons-vue'
import EngineApprovalPanel from '../common/EngineApprovalPanel.vue'
import CreateRecordPage from '../common/CreateRecordPage.vue'
import ApprovalDocDialog from '../common/ApprovalDocDialog.vue'
import SubmissionMaterialsPanel from './SubmissionMaterialsPanel.vue'
import { hgracRows } from '../../data/startupApprovals.js'
/** 台账抽到 data/startupApprovals.js —— 启动准备页读同一份做批件门槛判定 */
const items = hgracRows

const { projectNo, validScope } = useStartupScope()
const projectRecords = computed(() => validScope.value ? hgracRows.value.filter(row => row.projectNo === projectNo.value) : [])
const { role } = useRoleManagement()
const detailAllowed = computed(() => validScope.value && keepItem(role.value, 'startup', { key: 'hgrac-approval' }))
const writeAllowed = computed(() => detailAllowed.value && (defaultRolePermissionKeys[role.value] || []).includes('startup.hgrac-approval.edit'))
const validateApprovalAction = () => writeAllowed.value && !!active.value && uniqueApprovalRecord(projectRecords.value, projectNo.value, active.value.id) === active.value
const { open: detailOpen, active, show: openDetail, close: closeDetail, panel: approvalPanel } = useRoutedApprovalDetail('startup-hgrac', projectRecords, detailAllowed)
const keyword = ref('')
const typeFilter = ref('')
useRoleListState(role, computed(() => JSON.stringify([currentAccount, projectNo.value, 'startup', 'hgrac-approval'])), { keyword, typeFilter })
const route = useRoute(), router = useRouter()
const createVisible = computed(() => route.query.detail === 'startup-hgrac-create')
const createForm = ref(null)
const createContext = ref(null)
watch([createVisible, writeAllowed], ([open, allowed]) => {
  if (!open) createContext.value = null
  else if (!createContext.value && allowed) createContext.value = { projectNo: projectNo.value, role: role.value }
}, { immediate: true, flush: 'sync' })
const createCurrent = computed(() => !!createContext.value && writeAllowed.value && createContext.value.projectNo === projectNo.value && createContext.value.role === role.value)
function openCreate() { if (writeAllowed.value) router.push({ query: { ...route.query, detail: 'startup-hgrac-create' } }) }
function closeCreate() { const { detail, record, tab, mode, ...query } = route.query; router.replace({ query }) }

/** 新建申报表单字段 */
const createFields = [
  { key: 'type', label: '申报类型', type: 'select', required: true, options: ['国际合作临床试验备案', '采集审批', '保藏审批', '材料出境审批', '信息对外提供备案'] },
  { key: 'basis', label: '依据条款', placeholder: '如：细则 第三十二条' },
  { key: 'subject', label: '申报主体', required: true, span: 24, placeholder: '如：×× 生物医药有限公司（中方）+ ×× Pharma Ltd.（外方）' },
  { key: 'samples', label: '涉及样本例数', type: 'number', tip: '涉及人类遗传资源样本的需填此项' },
  { key: 'submitDate', label: '提交日期', type: 'date', required: true },
  { key: 'remark', label: '申报说明', type: 'textarea', span: 24 }
]

/** 新建申报：进入「待受理」，受理后进入技术审核 */
function saveHgrac(payload) {
  if (!createVisible.value || !createCurrent.value) return ElMessage.warning('项目或权限已变化，请重新打开')
  if (payload.samples !== '' && (!Number.isInteger(Number(payload.samples)) || Number(payload.samples) < 0)) return ElMessage.warning('样本例数应为非负整数')
  let index = 1
  let seq = String(index).padStart(3, '0')
  while (items.value.some(row => row.id === `HGRA-2026-${seq}`)) seq = String(++index).padStart(3, '0')
  items.value.push({
    id: `HGRA-2026-${seq}`,
    projectNo: projectNo.value,
    status: '待受理',
    type: payload.type,
    basis: payload.basis || '—',
    subject: payload.subject,
    samples: Number(payload.samples) || 0,
    submitDate: payload.submitDate,
    acceptDate: '',
    techReview: '待审核',
    decision: '待受理',
    validTo: '',
    remark: payload.remark || ''
  })
  createForm.value?.markBaseline()
  closeCreate()
  ElMessage.success(`申报事项已创建，编号 HGRA-2026-${seq}，状态为「待受理」`)
}

/**
 * 人类遗传资源审批 / 备案事项
 * 依据《人类遗传资源管理条例实施细则》（科技部令第 21 号，2023-07-01 施行）
 */

const types = computed(() => [...new Set(projectRecords.value.map(i => i.type))])
const filtered = computed(() => projectRecords.value.filter(i => {
  if (typeFilter.value && i.type !== typeFilter.value) return false
  const k = keyword.value.trim().toLowerCase()
  if (k && ![i.id, i.type, i.subject, i.status].some(v => String(v || '').toLowerCase().includes(k))) return false
  return true
}))
function exportRecords() {
  if (!detailAllowed.value || !filtered.value.length) return ElMessage.warning('当前项目无可导出的申报记录')
  downloadCsv('人遗申报台账.csv', ['项目编号', '申报编号', '事项类型', '法规依据', '申报主体', '涉及例数', '提交日期', '受理日期', '技术评审', '状态', '批件编号', '有效期'], filtered.value.map(r => [projectNo.value, r.id, r.type, r.basis, r.subject, r.samples, r.submitDate, r.acceptDate, r.techReview, r.status, r.approvalNo, r.validTo]))
  ElMessage.success(`已导出 ${filtered.value.length} 条申报记录`)
}

const kpis = computed(() => {
  const list = projectRecords.value
  return [
    { label: '申报 / 备案事项', value: list.length, unit: '项' },
    { label: '已获批 / 已备案', value: list.filter(i => ['已备案', '已批准', '无需申请'].includes(i.status)).length, unit: '项' },
    { label: '审批中', value: list.filter(i => ['技术评审中', '待受理', '已受理'].includes(i.status)).length, unit: '项', warn: true },
    { label: '需评估 / 待办', value: list.filter(i => ['需评估', '待提交'].includes(i.status)).length, unit: '项', warn: true }
  ]
})

function statusType(s) {
  if (['已备案', '已批准', '无需申请'].includes(s)) return 'success'
  if (['技术评审中', '待受理', '已受理'].includes(s)) return 'warning'
  return 'info'
}

/* ---------- 批件登记（2026-10-27） ---------- */
const approvalVisible = computed(() => route.query.detail === 'startup-hgrac-approval')
const approvalRow = ref(null)
const approvalForm = ref(null)
let approvalContext = null
let approvalIdentity = ''
watch([approvalVisible, () => route.fullPath, writeAllowed, projectRecords], ([open, path, allowed, rows]) => {
  if (!open) { approvalIdentity = ''; approvalContext = null; approvalRow.value = null; return }
  if (approvalIdentity && approvalIdentity !== path) { approvalIdentity = ''; approvalContext = null; approvalRow.value = null }
  const id = route.query.record
  const row = typeof id === 'string' ? uniqueApprovalRecord(rows, projectNo.value, id) : null
  if (!approvalIdentity && allowed && row) {
    approvalIdentity = path
    approvalRow.value = row
    approvalContext = { projectNo: projectNo.value, role: role.value, id: row.id, snapshot: JSON.stringify(row), inheritedSnapshot: JSON.stringify(null) }
  }
}, { immediate: true, flush: 'sync' })
const approvalCurrent = computed(() => approvalRecordContextValid({ rows: projectRecords.value, projectNo: projectNo.value, role: role.value, allowed: writeAllowed.value, row: approvalRow.value, context: approvalContext, inherited: null }))
function closeApprovalDoc() {
  if (!approvalVisible.value) return
  const { detail, record, tab, mode, ...query } = route.query
  router.replace({ query })
}
function openApprovalDoc(row) {
  if (!writeAllowed.value || uniqueApprovalRecord(projectRecords.value, projectNo.value, row?.id) !== row) return ElMessage.warning('记录不存在、编号不唯一或当前角色无权操作')
  router.push({ query: { ...route.query, detail: 'startup-hgrac-approval', record: String(row.id) } })
}

function saveApprovalDoc(p) {
  const r = approvalRow.value
  if (!approvalRecordContextValid({ rows: projectRecords.value, projectNo: projectNo.value, role: role.value, allowed: writeAllowed.value, row: r, context: approvalContext, inherited: null })) return ElMessage.warning('项目、权限、记录或继承批件已变化，请重新打开')
  Object.assign(r, {
    approvalName: p.approvalName,
    approvalNo: p.approvalNo,
    issuer: p.issuer,
    approvalDate: p.approvalDate,
    validTo: p.validTo,
    approvalFile: p.fileName
  })
  approvalForm.value?.markBaseline()
  closeApprovalDoc()
  ElMessage.success(`批件 ${p.approvalNo} 已登记`)
}

function validToState(row) {
  if (!row?.validTo || row.validTo === '—') return ''
  const d = new Date(row.validTo + 'T00:00:00')
  const now = new Date(); now.setHours(0, 0, 0, 0)
  const days = Math.round((d - now) / 86400000)
  if (days < 0) return 'expired'
  if (days <= 90) return 'soon'
  return 'ok'
}



/* ================= 人遗备案 =================
 * 依据《GCP 运行指南》（六）人类遗传资源管理的申报和备案流程：
 *   第 1 次备案 —— 备案时间：**领取合同前**，必须完成院内备案（本中心牵头申报除外）
 *   第 2 次备案 —— 备案时间：**计划在本中心结题，请立即发送**
 *   研究者文件夹备案 —— 每次获批/备案后立即将纸质版存入研究者文件夹并持续更新
 */

/** 两次备案的状态 */
const filings = ref({
  first: {
    done: true, date: '2026-07-20', mailbox: 'wangfei****@126.com',
    gate: '领取合同前必须完成',
    summary: '按《备案文件目录》将电子版资料以压缩包形式发送（不用等回复）'
  },
  second: {
    done: false, date: '', mailbox: '63023****@qq.com',
    gate: '计划在本中心结题时立即发送',
    summary: '《人类遗传资源管理情况汇总表》（通用模板 9）+ 所有人遗《申请书》《决定书》/《备案信息表》+ 导出 EDC 数据（含人遗相关检查项目）+ 人遗总结报告（仅限本中心为人遗组长单位）'
  }
})

/** 备案文件目录（按申报类型） */
const FILING_DOCS = [
  {
    group: '采集审批 / 保藏审批 / 国际科学研究合作审批 / 材料出境审批',
    docs: [
      '①《人遗申请书》',
      '② 人类遗传资源审批受理单',
      '③《人类遗传资源审批决定书》',
      '④【参与医疗机构备案】审核意见截图（包括伦理批件、承诺书和接收状态）（如适用）',
      '⑤ 本中心《合作单位意见》或《承诺书》（已签章）扫描件'
    ]
  },
  {
    group: '国际合作临床试验备案 / 信息备案及备份',
    docs: [
      '①《备案信息表》',
      '②《合作单位意见》或《承诺书》（已签章）扫描件',
      '③ 2 张全屏截图：【国合备案完成列表】截图（含申报编号、通知书号和状态）',
      '④ 2 张全屏截图：【参与医疗机构备案】审核意见截图'
    ]
  }
]

const filingDocVisible = ref(false)
watch([projectNo, validScope], () => { filingDocVisible.value = false })
</script>

<template>
  <div class="startup-detail-root">
  <div v-show="!detailOpen && !createVisible && !approvalVisible" class="startup-page">
    <el-alert :type="validScope ? 'info' : 'warning'" :title="validScope ? '仅显示明确归属当前项目的审查记录；历史未归属记录不显示。' : '当前项目无法唯一确认。'" :closable="false" show-icon />
    <div class="page-header">
      <div class="page-title">
        <span class="breadcrumb"><span>启动管理</span><span class="sep">/</span><span class="current">遗传办审批</span></span>
        <h2>遗传办审批</h2>
        <p class="page-desc">人类遗传资源采集 / 保藏 / 国际合作审批与备案、信息对外提供事先报告与安全审查（科技部 · 人类遗传资源管理办公室）</p>
      </div>
      <div class="page-actions">
        <el-button @click="exportRecords"><el-icon><Download /></el-icon>导出</el-button>
        <el-button type="primary" v-if="writeAllowed" @click="openCreate"><el-icon><Plus /></el-icon>新建申报</el-button>
      </div>
    </div>

    <div class="hg-kpis">
      <div v-for="k in kpis" :key="k.label" class="hg-kpi" :class="{ warn: k.warn }">
        <span>{{ k.label }}</span><b>{{ k.value }}<em>{{ k.unit }}</em></b>
      </div>
    </div>

    <div class="hg-note">
      <el-icon><Warning /></el-icon>
      <div>
        依据《人类遗传资源管理条例实施细则》（科学技术部令第 21 号，<b>2023-07-01 施行</b>）：
        为取得药品/器械<b>上市许可的临床试验</b>涉及的采集<b>无需采集许可</b>；国际合作临床试验<b>不涉及材料出境免批准但须备案</b>；
        <b>探索性研究部分须申请国际合作许可</b>；向境外提供信息须<b>事先报告 + 信息备份</b>，触发第三十七条情形的须通过<b>安全审查</b>。
      </div>
    </div>

    <SubmissionMaterialsPanel />

    <div class="file-section">
      <div class="section-header">
        <span class="section-title">申报 / 备案事项</span>
        <div class="hg-filters">
          <el-input v-model="keyword" clearable placeholder="搜索编号 / 事项 / 主体" :prefix-icon="Search" style="width:210px" />
          <el-select v-model="typeFilter" clearable placeholder="事项类型" style="width:230px">
            <el-option v-for="t in types" :key="t" :label="t" :value="t" />
          </el-select>
        </div>
      </div>
      <TableScrollRegion label="人遗审批记录">
      <el-table data-ctms-table-id="bba87093-1" :data="filtered" border stripe size="small" class="project-display-table">
        <el-table-column prop="id" label="申报编号" width="140" fixed="left" />
        <el-table-column prop="type" label="事项类型" min-width="220" show-overflow-tooltip />
        <el-table-column prop="basis" label="法规依据" width="150" show-overflow-tooltip />
        <el-table-column prop="subject" label="申报主体" min-width="220" show-overflow-tooltip />
        <el-table-column prop="samples" label="涉及例数" width="90" align="right" />
        <el-table-column prop="submitDate" label="提交日期" width="110" align="center" />
        <el-table-column prop="acceptDate" label="受理日期" width="110" align="center"><template #default="{ row }">{{ row.acceptDate || '未登记' }}</template></el-table-column>
        <el-table-column label="技术评审" width="100" align="center">
          <template #default="scope">{{ scope.row.techReview }}</template>
        </el-table-column>
        <el-table-column label="状态" width="110" align="center" fixed="right">
          <template #default="scope"><el-tag :type="statusType(scope.row.status)" effect="plain" size="small">{{ scope.row.status }}</el-tag></template>
        </el-table-column>
        <el-table-column label="批件 / 有效期" width="180" align="center" fixed="right">
          <template #default="{ row }">
            <div v-if="row.approvalNo" class="apd-no">{{ row.approvalNo }}</div>
            <el-tag v-if="row.validTo && row.validTo !== '—'" size="small" effect="plain" :type="validToState(row) === 'expired' ? 'danger' : validToState(row) === 'soon' ? 'warning' : 'success'">
              {{ row.validTo }}
            </el-tag>
            <span v-else class="apd-none">未登记</span>
          </template>
        </el-table-column>
        <el-table-column label="操作" width="160" align="center" fixed="right">
          <template #default="scope">
            <span class="startup-action-context">{{ scope.row.id }}</span>
            <el-button type="primary" text   size="small" :aria-label="`查看人遗申报 ${scope.row.id} 的审批流程`" @click="openDetail(scope.row)">审批流程</el-button>
            <el-button type="primary" text   size="small" v-if="writeAllowed" :aria-label="`登记人遗申报 ${scope.row.id} 的批件`" @click="openApprovalDoc(scope.row)">批件登记</el-button>
          </template>
        </el-table-column>
      </el-table>
      </TableScrollRegion>
    </div>

    <!-- ================= 人遗备案 ================= -->
    <div class="file-section">
      <div class="section-header">
        <span class="section-title">人遗备案</span>
        <span class="hg-filing-sub">依据《GCP 运行指南》（六）人类遗传资源管理的申报和备案流程 · 机构办共 2 次备案</span>
      </div>

      <div v-for="(f, key) in filings" :key="key" class="hg-filing" :class="{ done: f.done }">
        <div class="hg-filing-head">
          <span class="hg-filing-no">{{ key === 'first' ? '①' : '②' }}</span>
          <strong>{{ key === 'first' ? '第 1 次备案（机构办）' : '第 2 次备案（机构办）' }}</strong>
          <span class="hg-filing-gate">
            <el-icon><Clock /></el-icon>卡点：{{ f.gate }}
          </span>
          <el-tag :type="f.done ? 'success' : 'warning'" effect="plain" size="small" style="margin-left:auto">
            {{ f.done ? '已完成' : '未开始' }}
          </el-tag>
        </div>
        <div class="hg-filing-body">
          <span class="k">{{ f.done ? '备案日期' : '备案时间' }}</span>
          <span class="v">{{ f.done ? f.date : f.gate }}</span>
          <span class="k">接收邮箱</span>
          <span class="v">{{ f.mailbox }}</span>
          <span class="k">所需资料</span>
          <span class="v">{{ f.summary }}</span>
        </div>
        <div v-if="key === 'first'" class="hg-filing-actions">
          <el-button link type="primary" size="small" @click="filingDocVisible = true">查看备案文件目录</el-button>
        </div>
      </div>

      <div class="hg-filing-folder">
        <el-icon><Files /></el-icon>
        <div>
          <strong>研究者文件夹备案</strong>
          <span>每次获批 / 备案后，应立即按《备案文件目录》将<b>纸质版</b>保存于研究者文件夹并持续更新；
          本中心牵头申报的项目，<b>《审批决定书》必须保存原件</b>。</span>
        </div>
      </div>
    </div>

    <!-- 备案文件目录 -->
    <el-dialog v-model="filingDocVisible" title="备案文件目录" width="680px" destroy-on-close>
      <div class="hg-filing-tip">按申报类型准备，电子版以压缩包形式发送至机构办邮箱（不用等回复）。</div>
      <div v-for="g in FILING_DOCS" :key="g.group" class="hg-doc-group">
        <div class="hg-doc-group-title">{{ g.group }}</div>
        <ol class="hg-doc-list">
          <li v-for="(x, i) in g.docs" :key="i">{{ x.replace(/^[①-⑨]\s*/, '') }}</li>
        </ol>
      </div>
      <template #footer><el-button @click="filingDocVisible = false">关闭</el-button></template>
    </el-dialog>




  </div>
    <CreateRecordPage v-if="createVisible" :key="projectNo" ref="createForm" :model-value="true" :available="createCurrent" :unavailable-text="createContext ? '项目或角色已变化，草稿已保留；恢复原上下文后可继续，或返回并重新打开。' : '当前项目不存在或无权操作'" title="新建遗传办申报" intro="依据《人类遗传资源管理条例实施细则》申报。创建后进入待受理。" :fields="createFields" confirm-text="创建申报" @update:model-value="closeCreate" @save="saveHgrac" />
    <section v-if="detailOpen" class="startup-detail-page">
      <header><el-button link type="primary" @click="closeDetail">← 返回申报列表</el-button><h1>遗传办审批流程</h1></header>
      <template v-if="active">
        <div class="hg-head">
          <el-icon class="hg-ic"><Stamp /></el-icon>
          <div>
            <strong>{{ active.type }}</strong>
            <span>{{ active.basis }} · {{ active.subject }}</span>
          </div>
          <el-tag :type="statusType(active.status)" effect="plain" size="small">{{ active.status }}</el-tag>
        </div>

        <div class="hg-kv">
          <span class="k">申报编号</span><span class="v">{{ active.id }}</span>
          <span class="k">涉及例数</span><span class="v">{{ active.samples }} 例</span>
          <span class="k">提交日期</span><span class="v">{{ active.submitDate }}</span>
          <span class="k">受理日期</span><span class="v">{{ active.acceptDate || '未登记' }}</span>
          <span class="k">技术评审</span><span class="v">{{ active.techReview }}</span>
          <span class="k">审批决定</span><span class="v">{{ active.decision }}</span>
          <span class="k">有效期至</span><span class="v">{{ active.validTo || '未登记' }}</span>
        </div>

        <div class="hg-block-title">审批流程</div>
        <EngineApprovalPanel :actionable="writeAllowed" :validate-action="validateApprovalAction" ref="approvalPanel"
          process-definition-key="CTMS_HgracApproval"
          :business-key="`${projectNo}:${active.id}`"
          :business-name="active.type || ''"
          :record="active"
          :summary-fields="['type', 'basis', 'samples', 'submitDate', 'techReview', 'decision']"
        />

        <div class="hg-block-title">说明</div>
        <div class="hg-note-inline">{{ active.note }}</div>

        <div class="hg-note-inline blue">
          多中心临床研究<b>不得拆分申请</b>（第三十三条）；组长单位通过伦理审查后即可由申办方或组长单位申请（第三十四条）；
          取得许可或完成备案后，应在有效期届满后 <b>6 个月内</b>共同提交合作研究情况报告（第三十五条）。
        </div>
      </template>
      <el-empty v-if="!active" description="申报记录不存在、所属项目不匹配或无权访问" />
    </section>
    <ApprovalDocDialog v-if="approvalVisible && approvalRow" ref="approvalForm" page :model-value="true" :available="approvalCurrent" :record="approvalRow" scope="遗传办" issuer-key="issuer" @update:model-value="closeApprovalDoc" @save="saveApprovalDoc" />
    <section v-else-if="approvalVisible" class="startup-detail-page"><el-button link type="primary" @click="closeApprovalDoc">← 返回审批列表</el-button><el-empty description="记录不存在、编号不唯一或当前角色无权操作" /></section>
  </div>
</template>

<style scoped>
.startup-detail-root { height: 100%; min-height: 0; }
.startup-detail-page { height: 100%; overflow: auto; padding: 20px 24px; background: var(--ctms-page-bg); }
.startup-detail-page h1 { margin: 8px 0 18px; font-size: 24px; color: var(--ctms-text-1); }
@media (max-width: 767px) { .startup-detail-page { padding: 12px; } }
.apd-no { font-size: 12px; color: #24242d; font-weight: 600; margin-bottom: 2px; }
.apd-none { font-size: 12px; color: #b4b7be; }
.startup-page { display: flex; flex-direction: column; gap: 16px; padding: 16px; min-height: 100%; }
.page-header { display: flex; align-items: flex-start; justify-content: space-between; background: #fff; border-radius: 8px; padding: 20px 24px; box-shadow: 0 1px 4px rgba(0,0,0,0.06); }
.breadcrumb { display: flex; align-items: center; gap: 6px; font-size: 13px; color: #898C95; margin-bottom: 6px; }
.breadcrumb .sep { color: #b4b7be; }
.breadcrumb .current { color: #0066f2; }
.page-title h2 { font-size: var(--ctms-fs-page-title); font-weight: 600; margin: 0 0 4px; color: var(--ctms-text-1); }
.page-desc { font-size: 13px; color: #898C95; margin: 0; }
.page-actions { display: flex; gap: 10px; }
.section-header { display: flex; align-items: center; justify-content: space-between; margin-bottom: 12px; }
.section-title { font-size: var(--ctms-fs-section-title); font-weight: 600; color: var(--ctms-text-1); }
.file-section { background: #fff; border-radius: 8px; padding: 16px 20px; box-shadow: 0 1px 4px rgba(0,0,0,0.06); }
@media (max-width: 767px) {
  .startup-page { padding: 12px; }
  .page-header { flex-direction: column; gap: 12px; padding: 16px; }
  .page-title { min-width: 0; }
  .page-actions, .hg-filters { flex-wrap: wrap; }
  .page-actions :deep(.el-button + .el-button) { margin-left: 0; }
  .section-header { align-items: flex-start; flex-wrap: wrap; gap: 8px; }
}
.hg-filters { display: flex; gap: 10px; }

.hg-kpis { display: grid; grid-template-columns: repeat(4, 1fr); gap: 12px; }
.hg-kpi { background: #fff; border-radius: 8px; padding: 14px 18px; box-shadow: 0 1px 4px rgba(0,0,0,0.06); }
.hg-kpi.warn b { color: var(--ctms-warning); }
.hg-kpi span { font-size: 12px; color: #898C95; }
.hg-kpi b { display: block; margin-top: 6px; font-size: 22px; color: #24242d; }
.hg-kpi b em { font-style: normal; font-size: 12px; color: #898C95; margin-left: 3px; font-weight: 400; }

.hg-note { display: flex; gap: 9px; padding: 12px 16px; border-radius: 8px; background: #fbf4e2; color: #8a6a00; font-size: 12.5px; line-height: 1.7; box-shadow: 0 1px 4px rgba(0,0,0,0.06); }
.hg-note .el-icon { margin-top: 3px; flex: 0 0 auto; }

.hg-head { display: flex; align-items: center; gap: 12px; padding-bottom: 14px; border-bottom: 1px solid #e6e6e7; }
.hg-ic { font-size: 26px; color: #0066f2; }
.hg-head strong { font-size: 15px; color: #24242d; display: block; }
.hg-head span { display: block; font-size: 12px; color: #898C95; margin-top: 3px; }
.hg-head .el-tag { margin-left: auto; }
.hg-kv { display: grid; grid-template-columns: 100px 1fr; gap: 8px 12px; font-size: 12.5px; margin: 14px 0; }
.hg-kv .k { color: #898C95; }
.hg-kv .v { color: #24242d; }
.hg-block-title { font-size: 13px; font-weight: 600; color: #24242d; margin: 16px 0 10px; }
.hg-note-inline { padding: 10px 12px; border-radius: 6px; background: #f7f7f8; color: #50505b; font-size: 12px; line-height: 1.7; margin-bottom: 10px; }
.hg-note-inline.blue { background: #f0f6ff; color: #0066f2; }
.hg-filing-sub { font-size: 12px; color: #898C95; }
.hg-filing { border: 1px solid #e6e6e7; border-radius: 8px; padding: 13px 15px; margin-bottom: 12px; }
.hg-filing.done { border-color: #d6ead9; background: #fbfefc; }
.hg-filing-head { display: flex; align-items: center; gap: 9px; margin-bottom: 10px; flex-wrap: wrap; }
.hg-filing-no { font-size: 14px; color: #0066f2; }
.hg-filing-head strong { font-size: 13.5px; color: #24242d; }
.hg-filing-gate { display: inline-flex; align-items: center; gap: 4px; font-size: 12px; color: #b8801f; background: #fbf4e2; padding: 3px 9px; border-radius: 5px; }
.hg-filing-body { display: grid; grid-template-columns: 78px 1fr 78px 1fr; gap: 7px 12px; font-size: 12.5px; }
.hg-filing-body .k { color: #898C95; }
.hg-filing-body .v { color: #24242d; line-height: 1.7; }
.hg-filing-actions { margin-top: 8px; }
.hg-filing-folder { display: flex; gap: 9px; padding: 11px 13px; border-radius: 7px; background: #f0f6ff; color: #0066f2; font-size: 12.5px; line-height: 1.75; }
.hg-filing-folder .el-icon { margin-top: 3px; flex: 0 0 auto; }
.hg-filing-folder strong { display: block; margin-bottom: 3px; }
.hg-filing-tip { font-size: 12.5px; color: #50505b; margin-bottom: 12px; }
.hg-doc-group { margin-bottom: 14px; }
.hg-doc-group-title { font-size: 13px; font-weight: 600; color: #24242d; margin-bottom: 7px; padding-left: 8px; border-left: 3px solid #0066f2; }
.hg-doc-list { margin: 0; padding-left: 24px; font-size: 12.5px; color: #50505b; line-height: 1.9; }

@media (max-width: 1280px) { .hg-kpis { grid-template-columns: repeat(3, minmax(0, 1fr)); } }
@media (max-width: 767px) { .hg-kpis { grid-template-columns: repeat(2, minmax(0, 1fr)); } .hg-filing-body { grid-template-columns: 78px minmax(0, 1fr); } }
</style>
