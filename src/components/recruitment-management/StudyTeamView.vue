<script setup>
import TableScrollRegion from '../common/TableScrollRegion.vue'
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { Plus, Download, Search, UserFilled, Switch } from '@element-plus/icons-vue'
import EngineApprovalPanel from '../common/EngineApprovalPanel.vue'
import CreateRecordPage from '../common/CreateRecordPage.vue'
// 研究团队只能「从已有账号中选人」，不能凭空造人；职责取自角色管理
import { userRows, roleRows, currentAccount, defaultRolePermissionKeys } from '../../data/platformManagement.js'
import { useWorkspaceProject } from '../../composables/useWorkspaceProject.js'
import { useRoleManagement } from '../../composables/useRoleManagement.js'
import { useRoleListState } from '../../composables/useRoleListState.js'
import { keepItem } from '../../composables/useMenuAccess.js'
import { useRoutedApprovalDetail } from '../../composables/useRoutedApprovalDetail.js'
import { projectRows } from '../../data/projectManagement.js'
import { hasUniqueMeetingProject } from '../../utils/meetingScope.js'
import { downloadCsv } from '../../utils/csvExport.js'
// ⚠️ 团队数据是**共享源**：人员变更申请审核通过后会写进同一份（见 data/studyTeam.js）
import { teamRowsForProject, GCP_ACTIVITIES, upsertTeamMember, syncProjectRole } from '../../data/studyTeam.js'
// 模块级审计留痕：授权是 GCP 必查动作，必须写留痕（「审计留痕」页读这个 store）
import { logStartupAudit } from '../../data/startupAudit.js'

const { projectId, projectNo } = useWorkspaceProject()
const validScope = computed(() => hasUniqueMeetingProject(projectRows, projectId.value, projectNo.value))
const projectTeam = computed(() => validScope.value ? teamRowsForProject(projectNo.value) : [])
const { role } = useRoleManagement()
const detailAllowed = computed(() => validScope.value && keepItem(role.value, 'startup', { key: 'study-team' }))
const writeAllowed = computed(() => detailAllowed.value && (defaultRolePermissionKeys[role.value] || []).includes('startup.study-team.edit'))
const { open: detailOpen, active: activeMember, show: openDetail, close: closeDetail, panel: approvalPanel } = useRoutedApprovalDetail('startup-team-member', projectTeam, detailAllowed)
const emit = defineEmits(['request-change'])

const keyword = ref('')
useRoleListState(role, computed(() => JSON.stringify([currentAccount, projectNo.value, 'startup', 'study-team'])), { keyword })
const route = useRoute(), router = useRouter()
const createVisible = computed(() => route.query.detail === 'startup-team-create')
const createForm = ref(null)
const createContext = ref(null)
watch([createVisible, writeAllowed], ([open, allowed]) => {
  if (!open) createContext.value = null
  else if (!createContext.value && allowed) createContext.value = { projectNo: projectNo.value, role: role.value, account: localStorage.getItem('ctms_current_account') || '' }
}, { immediate: true, flush: 'sync' })
const createCurrent = computed(() => !!createContext.value && writeAllowed.value && createContext.value.projectNo === projectNo.value && createContext.value.role === role.value && createContext.value.account === (localStorage.getItem('ctms_current_account') || ''))
function openCreate() { if (writeAllowed.value) router.push({ query: { ...route.query, detail: 'startup-team-create' } }) }
function closeCreate() { const { detail, record, tab, mode, ...query } = route.query; router.replace({ query }) }

/** 新增成员表单字段 */
/** 可选账号 —— 来自「系统平台 · 用户管理」，研究团队不能凭空造人 */
const accountOptions = computed(() => userRows
  .filter(u => u.status === '启用')
  .map(u => ({ value: u.account, label: `${u.name}（${u.account}）· ${u.company}` })))

/** 项目职责 —— 取自「系统平台 · 角色管理」的项目级角色，不另立名单 */
const roleOptions = computed(() => roleRows
  .filter(r => r.enabled && r.scope === '项目级')
  .map(r => r.name))

const createFields = computed(() => [
  { key: 'account', label: '系统账号', type: 'select', required: true, options: accountOptions.value, tip: '只能从已有账号中选择；没有账号请先到「系统平台 · 用户管理」创建' },
  { key: 'role', label: '项目职责', type: 'select', required: true, options: roleOptions.value, tip: '取自「系统平台 · 角色管理」的项目级角色' },
  { key: 'gcp', label: 'GCP 证书有效期', type: 'date', tip: '到期前系统会提醒重新培训' },
  { key: 'activities', label: '授权活动', type: 'multiselect', span: 24, options: GCP_ACTIVITIES, tip: 'GCP 授权分工（Delegation Log）：被 PI 授权可开展的试验相关活动，与系统功能权限无关' },
  { key: 'remark', label: '备注', type: 'textarea', span: 24 }
])

/**
 * 新增成员：进入「待授权」状态，等待 PI 审核与机构办备案
 *
 * ⚠️ 写入统一走共享的 `upsertTeamMember`，并**显式传 `authStatus: '待授权'`** ——
 *    与「人员变更申请」机构审核通过（机构已核过资质与权限，直接「已授权」）区分开。
 *    两条入口的审批链不同，这是有意的，不是不一致。
 */
function saveMember(payload) {
  if (!createVisible.value || !createCurrent.value || createContext.value?.account !== (localStorage.getItem('ctms_current_account') || '')) return ElMessage.warning('项目、账号或权限已变化，请重新打开')
  if (!roleOptions.value.includes(payload.role) || !accountOptions.value.some(option => option.value === payload.account)) return ElMessage.warning('账号或项目角色已停用，请重新选择')
  const user = userRows.find(u => u.account === payload.account && u.status === '启用')
  if (!user) return ElMessage.warning('请选择有效的系统账号')
  if (projectTeam.value.some(r => r.account === user.account)) {
    return ElMessage.warning(`${user.name} 已在研究团队中`)
  }
  upsertTeamMember({
    account: user.account,
    name: user.name,          // 姓名 / 单位 / 联系方式都取自账号，不手填
    org: user.company,
    contact: user.phone || '—',
    role: payload.role,
    gcp: payload.gcp,
    center: payload.center,
    activities: payload.activities,
    authStatus: '待授权'
  }, projectNo.value)
  createForm.value?.markBaseline()
  closeCreate()
  logStartupAudit({
    projectNo: projectNo.value,
    action: '研究团队授权',
    target: `${user.name} / ${payload.role}`,
    detail: `新增团队成员并授予「${payload.role}」，授权状态「待授权」，待 PI 审核资质与分工`
      + `${payload.center ? `；授权中心 ${payload.center}` : ''}`
      + `${payload.activities?.length ? `；授权活动 ${payload.activities.join('、')}` : ''}`,
    operator: '研究团队管理员', role: 'PI'
  })
  ElMessage.success(`${user.name} 已加入研究团队，授权状态为「待授权」，待 PI 审核`)
}

const filtered = computed(() => {
  const k = keyword.value.trim().toLowerCase()
  if (!k) return projectTeam.value
  return projectTeam.value.filter(r => [r.name, r.role, r.org, r.center].some(v => String(v || '').toLowerCase().includes(k)))
})
function exportTeam() {
  if (!detailAllowed.value || !filtered.value.length) return ElMessage.warning('当前项目无可导出的团队记录')
  downloadCsv('研究团队授权分工.csv', ['项目编号', '姓名', '系统账号', '角色', '所属机构', '负责中心', '联系方式', 'GCP证书有效期', '授权状态', '授权日期', '授权活动'], filtered.value.map(r => [projectNo.value, r.name, r.account, r.role, r.org, r.center, r.contact, r.gcp, r.authStatus, r.authDate, Array.isArray(r.activities) ? r.activities.join('、') : '']))
  ElMessage.success(`已导出 ${filtered.value.length} 条团队记录`)
}

const kpis = computed(() => {
  const list = projectTeam.value
  const nearGcp = list.filter(r => r.gcp && r.gcp <= '2026-12-31').length
  return [
    { label: '团队成员', value: list.length, unit: '人' },
    { label: '已授权', value: list.filter(r => r.authStatus === '已授权').length, unit: '人' },
    { label: '待授权', value: list.filter(r => r.authStatus !== '已授权').length, unit: '人' },
    { label: 'GCP 证书年内到期', value: nearGcp, unit: '人', warn: true }
  ]
})

function approveAuth() {
  const m = activeMember.value
  if (!writeAllowed.value || !m || !projectTeam.value.includes(m) || m.authStatus === '已授权') return ElMessage.warning('团队成员不存在或状态已变化')
  m.authStatus = '已授权'
  m.authDate = new Date().toLocaleDateString('zh-CN').replace(/\//g, '-')
  syncProjectRole(userRows.find(user => user.account === m.account), m.role, projectNo.value)
  logStartupAudit({
    projectNo: projectNo.value,
    action: '研究团队授权',
    target: `${m.name} / ${m.role}`,
    detail: `授权审核通过，授权状态由「待授权」变更为「已授权」，授权日期 ${m.authDate}；`
      + `授权活动：${m.activities?.length ? m.activities.join('、') : '未指定'}`,
    operator: 'PI', role: 'PI'
  })
  ElMessage.success(`${m.name} 授权已生效`)
  closeDetail()
}
</script>

<template>
  <div class="startup-detail-root">
  <div v-show="!detailOpen && !createVisible" class="startup-page">
    <el-alert :type="validScope ? 'info' : 'warning'" :title="validScope ? '仅显示明确归属当前项目的团队成员，历史未归属记录不显示。' : '当前项目无法唯一确认。'" :closable="false" show-icon />
    <div class="page-header">
      <div class="page-title">
        <span class="breadcrumb"><span>启动管理</span><span class="sep">/</span><span class="current">研究团队</span></span>
        <h2>研究团队</h2>
        <p class="page-desc">维护研究团队人员、角色分工与授权（Delegation Log），授权须经 PI 审核并机构备案后生效</p>
      </div>
      <div class="page-actions">
        <el-button @click="emit('request-change')"><el-icon><Switch /></el-icon>发起人员变更</el-button>
        <el-button @click="exportTeam"><el-icon><Download /></el-icon>导出授权分工表</el-button>
        <el-button v-if="writeAllowed" type="primary" @click="openCreate"><el-icon><Plus /></el-icon>新增成员</el-button>
      </div>
    </div>

    <div class="st-kpis">
      <div v-for="k in kpis" :key="k.label" class="st-kpi" :class="{ warn: k.warn }">
        <span>{{ k.label }}</span><b>{{ k.value }}<em>{{ k.unit }}</em></b>
      </div>
    </div>

    <div class="file-section">
      <div class="section-header">
        <span class="section-title">团队成员与授权状态</span>
        <el-input v-model="keyword" clearable placeholder="搜索姓名 / 角色 / 机构" :prefix-icon="Search" style="width:220px" />
      </div>
      <TableScrollRegion label="团队成员与授权状态">
      <el-table data-ctms-table-id="3aba723b-1" :data="filtered" border stripe size="small" class="project-display-table">
        <el-table-column type="index" label="序号" width="58" align="center" />
        <el-table-column prop="name" label="姓名" width="90" fixed="left" />
        <el-table-column prop="account" label="系统账号" width="110" />
        <el-table-column prop="role" label="角色" width="150" />
        <el-table-column prop="org" label="所属机构" min-width="180" show-overflow-tooltip />
        <el-table-column prop="center" label="负责中心" width="140" show-overflow-tooltip />
        <el-table-column prop="contact" label="联系方式" width="120" />
        <el-table-column label="GCP 证书有效期" width="140" align="center" fixed="right">
          <template #default="scope">
            <span :class="{ 'st-warn': scope.row.gcp && scope.row.gcp <= '2026-12-31' }">{{ scope.row.gcp || '未登记' }}</span>
          </template>
        </el-table-column>
        <el-table-column label="授权状态" width="100" align="center" fixed="right">
          <template #default="scope">
            <el-tag :type="scope.row.authStatus === '已授权' ? 'success' : 'warning'" effect="plain" size="small">{{ scope.row.authStatus }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="authDate" label="授权日期" width="110" align="center" fixed="right">
          <template #default="scope">{{ scope.row.authDate || '—' }}</template>
        </el-table-column>
        <el-table-column label="操作" width="100" align="center" fixed="right">
          <template #default="scope"><el-button type="primary" text   size="small" @click="openDetail(scope.row)">授权详情</el-button></template>
        </el-table-column>
      </el-table>
      </TableScrollRegion>
    </div>




  </div>
    <CreateRecordPage v-if="createVisible" :key="projectNo" ref="createForm" :model-value="true" :available="createCurrent" :unavailable-text="createContext ? '项目、账号或角色已变化，草稿已保留；恢复原上下文后可继续，或返回并重新打开。' : '当前项目不存在或无权操作'" title="新增团队成员" intro="新增成员默认待授权，需经 PI 审核资质与分工、机构办备案。" :fields="createFields" confirm-text="加入团队" @update:model-value="closeCreate" @save="saveMember" />
    <section v-if="detailOpen" class="startup-detail-page">
      <header><el-button link type="primary" @click="closeDetail">← 返回研究团队</el-button><h1>授权详情</h1></header>
      <template v-if="activeMember">
        <div class="st-head">
          <el-icon class="st-ic"><UserFilled /></el-icon>
          <div>
            <strong>{{ activeMember.name }} <em>{{ activeMember.role }}</em></strong>
            <span>{{ activeMember.org }} · {{ activeMember.center }}</span>
          </div>
          <el-tag :type="activeMember.authStatus === '已授权' ? 'success' : 'warning'" effect="plain" size="small">{{ activeMember.authStatus }}</el-tag>
        </div>

        <div class="st-block-title">授权任务范围（Delegation Log）</div>
        <div class="st-tasks">
          <el-tag v-for="t in activeMember.activities" :key="t" effect="plain" size="small" class="st-task">{{ t }}</el-tag>
          <span v-if="!activeMember.activities?.length" class="st-none">未授权任何活动</span>
        </div>

        <div class="st-block-title">授权审批流</div>
        <EngineApprovalPanel ref="approvalPanel" :actionable="writeAllowed" :validate-action="() => writeAllowed && !!activeMember && projectTeam.filter(member => String(member.id) === String(activeMember.id)).length === 1"
          process-definition-key="CTMS_TeamAuthorization"
          :business-key="`${projectNo}:${activeMember.no || activeMember.id}`"
          :business-name="activeMember.name || ''"
          :record="activeMember"
          :summary-fields="['role', 'org', 'center', 'gcp', 'authStatus', 'authDate']"
        />

        <div class="st-note">GCP 证书有效期：<b>{{ activeMember.gcp || '未登记' }}</b>；证书过期或未完成 GCP 培训的人员不得承担授权任务（GCP 2020 第二十二条）。</div>
      </template>
      <div v-if="activeMember" class="detail-actions">
        <el-button @click="closeDetail">返回</el-button>
        <el-button v-if="writeAllowed && activeMember && activeMember.authStatus !== '已授权'" type="primary" @click="approveAuth">批准授权</el-button>
      </div>
      <el-empty v-if="!activeMember" description="团队成员不存在、所属项目不匹配或无权访问" />
    </section>
  </div>
</template>

<style scoped>
.startup-detail-root { height: 100%; min-height: 0; }
.startup-detail-page { height: 100%; overflow: auto; padding: 20px 24px; background: var(--ctms-page-bg); }
.startup-detail-page h1 { margin: 8px 0 18px; font-size: 24px; color: var(--ctms-text-1); }
.detail-actions { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 16px; }
@media (max-width: 767px) { .startup-detail-page { padding: 12px; } }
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

.st-kpis { display: grid; grid-template-columns: repeat(4, 1fr); gap: 12px; }
.st-kpi { background: #fff; border-radius: 8px; padding: 14px 18px; box-shadow: 0 1px 4px rgba(0,0,0,0.06); }
.st-kpi.warn b { color: var(--ctms-warning); }
.st-kpi span { font-size: 12px; color: #898C95; }
.st-kpi b { display: block; margin-top: 6px; font-size: 22px; color: #24242d; }
.st-kpi b em { font-style: normal; font-size: 12px; color: #898C95; margin-left: 3px; font-weight: 400; }
.st-warn { color: #d69e00; font-weight: 600; }

.st-head { display: flex; align-items: center; gap: 12px; padding-bottom: 14px; border-bottom: 1px solid #e6e6e7; }
.st-ic { font-size: 26px; color: #0066f2; }
.st-head strong { font-size: 15px; color: #24242d; }
.st-head strong em { font-style: normal; font-size: 12px; color: #898C95; margin-left: 6px; }
.st-head span { display: block; font-size: 12px; color: #898C95; margin-top: 3px; }
.st-head .el-tag { margin-left: auto; }
.st-block-title { font-size: 13px; font-weight: 600; color: #24242d; margin: 16px 0 10px; }
.st-tasks { display: flex; flex-wrap: wrap; gap: 8px; }
.st-task { padding: 4px 10px; }
.st-note { margin-top: 16px; padding: 10px 12px; border-radius: 6px; background: #fbf4e2; color: #8a6a00; font-size: 12px; line-height: 1.65; }

@media (max-width: 1280px) { .st-kpis { grid-template-columns: repeat(3, minmax(0, 1fr)); } }
@media (max-width: 1100px) {
  .page-header { flex-direction: column; gap: 14px; }
  .page-actions { flex-wrap: wrap; }
  .page-actions :deep(.el-button + .el-button) { margin-left: 0; }
}
@media (max-width: 767px) {
  .startup-page { min-width: 0; padding: 12px; }
  .page-header { padding: 16px; }
  .breadcrumb, .section-header { flex-wrap: wrap; gap: 8px; }
  .section-header :deep(.el-input) { max-width: 100%; }
  .file-section { min-width: 0; padding: 12px; }
  .st-kpis { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}
</style>
