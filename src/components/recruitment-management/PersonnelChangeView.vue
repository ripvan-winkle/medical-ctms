<script setup>
import TableScrollRegion from '../common/TableScrollRegion.vue'
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useRoleManagement } from '../../composables/useRoleManagement.js'
import { useRoleListState } from '../../composables/useRoleListState.js'
import { keepItem } from '../../composables/useMenuAccess.js'
import { useRoutedApprovalDetail } from '../../composables/useRoutedApprovalDetail.js'
import { ElMessage } from 'element-plus'
import { Plus, Download, Search, Back } from '@element-plus/icons-vue'
import EngineApprovalPanel from '../common/EngineApprovalPanel.vue'
import CreateRecordPage from '../common/CreateRecordPage.vue'
// 人员只能从已有账号中选（与「研究团队」同一口径），职责取自角色管理
import { userRows, roleRows, currentAccount, defaultRolePermissionKeys } from '../../data/platformManagement.js'
import { teamRowsForProject } from '../../data/studyTeam.js'
import { projectRows } from '../../data/projectManagement.js'
import { hasUniqueMeetingProject } from '../../utils/meetingScope.js'
import { downloadCsv } from '../../utils/csvExport.js'
import {
  personnelChangeRows, CHANGE_TYPES, CHANGE_STATUS, ORG_ROLE_OPTIONS, BUSINESS_PERMISSIONS,
  submitPersonnelChange, reviewPersonnelChange
} from '../../data/personnelChange.js'
import { useWorkspaceProject } from '../../composables/useWorkspaceProject.js'

/**
 * 人员变更申请是「研究团队」的子页面（入口在研究团队的「发起人员变更」）。
 * 顶部子菜单里没有它，所以必须给一个明确的返回入口，否则用户会困在这一页。
 */
const emit = defineEmits(['back'])
// 机构审核要写模块级审计留痕（「审计留痕」页读这个 store）
import { logStartupAudit } from '../../data/startupAudit.js'

const { projectId, projectNo } = useWorkspaceProject()
const validScope = computed(() => hasUniqueMeetingProject(projectRows, projectId.value, projectNo.value))
const projectTeam = computed(() => validScope.value ? teamRowsForProject(projectNo.value) : [])
const projectChanges = computed(() => validScope.value ? personnelChangeRows.filter(row => row.projectNo === projectNo.value) : [])

const typeFilter = ref('')
const statusFilter = ref('')
const keyword = ref('')
const route = useRoute(), router = useRouter()
const createVisible = computed(() => route.query.detail === 'startup-personnel-create')
const createForm = ref(null)
const createContext = ref(null)
function openCreate() { if (detailAllowed.value) router.push({ query: { ...route.query, detail: 'startup-personnel-create' } }) }
function closeCreate() { const { detail, record, tab, mode, ...query } = route.query; router.replace({ query }) }
const reviewOpinion = ref('')
const { role } = useRoleManagement()
useRoleListState(role, computed(() => JSON.stringify([currentAccount, projectNo.value, 'startup', 'personnel-change'])), { keyword, typeFilter, statusFilter })
const detailAllowed = computed(() => validScope.value && keepItem(role.value, 'startup', { key: 'personnel-change' }))
const reviewAllowed = computed(() => detailAllowed.value && (defaultRolePermissionKeys[role.value] || []).includes('startup.personnel-change.edit'))
const accountId = computed(() => localStorage.getItem('ctms_current_account') || currentAccount)
function canProcessPersonnelTask(task, instance) {
  if (!detailAllowed.value) return false
  if (reviewAllowed.value) return true
  return task?.taskDefinitionKey === 'submitChange' && !!accountId.value && instance?.startUserId === accountId.value && task.assignee === accountId.value
}
watch(createVisible, open => { createContext.value = open && detailAllowed.value ? { projectNo: projectNo.value, role: role.value, account: localStorage.getItem('ctms_current_account') || '' } : null }, { immediate: true, flush: 'sync' })
const createCurrent = computed(() => !!createContext.value && detailAllowed.value && createContext.value.projectNo === projectNo.value && createContext.value.role === role.value && createContext.value.account === (localStorage.getItem('ctms_current_account') || ''))
const { open: detailOpen, active: activeRow, show: openDetail, close: closeDetail, panel: approvalPanel } = useRoutedApprovalDetail('startup-personnel-change', projectChanges, detailAllowed, () => !!reviewOpinion.value.trim())
watch(activeRow, () => { reviewOpinion.value = '' })

/** 当前登录账号（申请人的姓名） */
const currentName = computed(() => {
  const acc = localStorage.getItem('ctms_current_account') || ''
  return userRows.find(u => u.account === acc)?.name || '当前用户'
})

/** 可选账号 —— 来自「系统平台 · 用户管理」 */
const accountOptions = computed(() => userRows
  .filter(u => u.status === '启用')
  .map(u => ({ value: u.account, label: `${u.name}（${u.account}）· ${u.company}` })))

/** 人员角色 —— 取自「系统平台 · 角色管理」的项目级角色 */
const roleOptions = computed(() => roleRows
  .filter(r => r.enabled && r.scope === '项目级')
  .map(r => r.name))

/** 交接人候选 —— 只能在现有研究团队内指定 */
const handoverOptions = computed(() => projectTeam.value
  .map(r => ({ value: r.name, label: `${r.name}（${r.role}）` })))

/**
 * 选中账号后带出该账号绑定的邮箱 / 单位 / 电话
 *
 * ⚠️ 邮箱必须与账号绑定邮箱一致 —— 手册原文：「人员信息中的邮箱一定要为
 *    注册账号绑定的邮箱」。项目权限是按邮箱匹配账号后授予的，填错就授不到人。
 *    提交时 personnelChange.js 还会再校验一次（防止手改）。
 */
function onAccountChange(form, account) {
  const u = userRows.find(x => x.account === account)
  if (!u) return
  form.email = u.email || ''
  form.org = u.company || ''
  form.contact = u.phone || ''
}

const createFields = computed(() => [
  { key: 'type', label: '变更类型', type: 'select', required: true, options: CHANGE_TYPES, tip: '新增人员 / 信息变更 / 离职交接' },
  { key: 'account', label: '人员', type: 'select', required: true, options: accountOptions.value, tip: '只能从已有系统账号中选择；没有账号请先到「系统平台 · 用户管理」创建', onChange: onAccountChange },
  { key: 'role', label: '人员角色', type: 'select', required: true, options: roleOptions.value, tip: '取自「系统平台 · 角色管理」的项目级角色' },
  { key: 'orgRole', label: '组织角色', type: 'select', required: true, options: ORG_ROLE_OPTIONS },
  { key: 'org', label: '组织名称', type: 'text', required: true },
  { key: 'email', label: '人员邮箱', type: 'text', required: true, tip: '必须为该账号绑定的邮箱，选人后自动带出' },
  { key: 'contact', label: '联系电话', type: 'text' },
  { key: 'startDate', label: '开始参与项目日期', type: 'date' },
  { key: 'permissions', label: '业务权限', type: 'multiselect', required: true, span: 24, options: BUSINESS_PERMISSIONS, tip: '只有分配了业务权限，该人员才可登录系统（手册原文）' },
  { key: 'handoverTo', label: '交接人', type: 'select', span: 24, options: handoverOptions.value, tip: '仅「离职交接」需要填写；未交接的须联系机构授权' },
  { key: 'reason', label: '申请原因', type: 'textarea', required: true, span: 24 },
  { key: 'attachment', label: '相关附件', type: 'text', span: 24, tip: '原型中以文件名示意，正式版为上传控件' }
])

function save(payload) {
  // ⚠️ 必须判 === true 才关弹窗：校验没过时返回 false，
  //    无条件关闭会让用户填的内容全丢（此前在稽查 CAPA 上踩过）
  if (!createVisible.value || !createCurrent.value || createContext.value?.account !== (localStorage.getItem('ctms_current_account') || '')) return ElMessage.warning('项目、账号或权限已变化，请重新打开')
  if (!roleOptions.value.includes(payload.role) || !accountOptions.value.some(option => option.value === payload.account)) return ElMessage.warning('账号或项目角色已停用，请重新选择')
  if (submitPersonnelChange({ ...payload, applicant: currentName.value }, projectNo.value) === true) {
    createForm.value?.markBaseline()
    closeCreate()
    ElMessage.success('变更申请已提交，等待机构办审核')
  }
}

const filtered = computed(() => {
  const k = keyword.value.trim().toLowerCase()
  return projectChanges.value.filter(r => {
    if (typeFilter.value && r.type !== typeFilter.value) return false
    if (statusFilter.value && r.status !== statusFilter.value) return false
    if (k && ![r.name, r.role, r.org, r.no, r.email].some(v => String(v || '').toLowerCase().includes(k))) return false
    return true
  })
})
function exportChanges() {
  if (!detailAllowed.value || !filtered.value.length) return ElMessage.warning('当前项目无可导出的人员变更记录')
  downloadCsv('人员变更记录.csv', ['项目编号', '申请编号', '变更类型', '人员姓名', '人员角色', '所属机构', '人员邮箱', '业务权限', '申请日期', '审核状态'], filtered.value.map(r => [projectNo.value, r.no, r.type, r.name, r.role, r.org, r.email, Array.isArray(r.permissions) ? r.permissions.join('、') : '', r.applyDate, r.status]))
  ElMessage.success(`已导出 ${filtered.value.length} 条人员变更记录`)
}

const kpis = computed(() => {
  const list = projectChanges.value
  return [
    { label: '变更申请', value: list.length, unit: '条' },
    { label: '待机构审核', value: list.filter(r => r.status === '待机构审核').length, unit: '条', warn: true },
    { label: '审核通过', value: list.filter(r => r.status === '审核通过').length, unit: '条' },
    { label: '已驳回', value: list.filter(r => r.status === '已驳回').length, unit: '条' }
  ]
})

const statusTagType = s => (s === '审核通过' ? 'success' : s === '已驳回' ? 'danger' : 'warning')
const typeTagType = t => (t === '新增人员' ? 'primary' : t === '离职交接' ? 'warning' : 'info')

/** 机构审核：通过后由 personnelChange.js 真正写入 / 更新 / 移出研究团队 */
function doReview(approved) {
  const row = activeRow.value
  if (!reviewAllowed.value) return ElMessage.warning('当前角色没有审核权限')
  if (!validScope.value || !row || !projectChanges.value.includes(row)) return ElMessage.warning('当前项目中没有该申请')
  if (row.status !== '待机构审核') {
    return ElMessage.warning(`该申请已是「${row.status}」，不可重复审核`)
  }
  if (!approved && !reviewOpinion.value.trim()) {
    return ElMessage.warning('驳回时必须填写审核意见')
  }
  const msg = reviewPersonnelChange(row, approved, reviewOpinion.value, projectNo.value)
  logStartupAudit({
    projectNo: projectNo.value,
    action: '项目人员变更',
    target: `${row.no} / ${row.name} / ${row.role}`,
    detail: `变更类型「${row.type}」；审核结果：${approved ? '通过' : '驳回'}；`
      + `业务权限 ${row.permissions.join('、')}`
      + `${row.handoverTo ? `；交接人 ${row.handoverTo}` : ''}`
      + `；审核意见：${row.opinion}`,
    operator: '机构办', role: '机构办'
  })
  ElMessage.success(msg)
  reviewOpinion.value = ''
  closeDetail()
}
</script>

<template>
  <div class="startup-detail-root">
  <div v-show="!detailOpen && !createVisible" class="startup-page">
    <el-alert :type="validScope ? 'info' : 'warning'" :title="validScope ? '仅显示明确归属当前项目的申请，历史未归属记录不显示。' : '当前项目无法唯一确认。'" :closable="false" show-icon />
    <div class="page-header">
      <div class="page-title">
        <span class="breadcrumb">
          <span>启动管理</span><span class="sep">/</span>
          <a class="crumb-link" @click="emit('back')">研究团队</a><span class="sep">/</span>
          <span class="current">人员变更申请</span>
        </span>
        <h2>人员变更申请</h2>
        <p class="page-desc">项目人员的新增、信息变更与离职交接均须发起变更申请，经机构办审核通过后该人员方获得项目权限</p>
      </div>
      <div class="page-actions">
        <el-button :icon="Back" @click="emit('back')">返回研究团队</el-button>
        <el-button @click="exportChanges"><el-icon><Download /></el-icon>导出</el-button>
        <el-button type="primary" @click="openCreate" :disabled="!detailAllowed"><el-icon><Plus /></el-icon>发起变更</el-button>
      </div>
    </div>

    <div class="st-kpis">
      <div v-for="k in kpis" :key="k.label" class="st-kpi" :class="{ warn: k.warn }">
        <span>{{ k.label }}</span><b>{{ k.value }}<em>{{ k.unit }}</em></b>
      </div>
    </div>

    <div class="file-section">
      <div class="section-header">
        <span class="section-title">变更申请台账</span>
        <div class="pc-filters">
          <el-select v-model="typeFilter" clearable placeholder="变更类型" style="width:130px">
            <el-option v-for="t in CHANGE_TYPES" :key="t" :label="t" :value="t" />
          </el-select>
          <el-select v-model="statusFilter" clearable placeholder="审核状态" style="width:130px">
            <el-option v-for="s in CHANGE_STATUS" :key="s" :label="s" :value="s" />
          </el-select>
          <el-input v-model="keyword" clearable placeholder="搜索姓名 / 编号 / 机构" :prefix-icon="Search" style="width:210px" />
        </div>
      </div>
      <TableScrollRegion label="人员变更申请">
      <el-table data-ctms-table-id="5841b8a3-1" :data="filtered" border stripe size="small" class="project-display-table">
        <el-table-column prop="no" label="申请编号" width="118" fixed="left" />
        <el-table-column label="变更类型" width="100" align="center">
          <template #default="scope">
            <el-tag :type="typeTagType(scope.row.type)" effect="plain" size="small">{{ scope.row.type }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="name" label="人员姓名" width="90" />
        <el-table-column prop="role" label="人员角色" width="110" show-overflow-tooltip />
        <el-table-column prop="org" label="所属机构" min-width="170" show-overflow-tooltip />
        <el-table-column prop="email" label="人员邮箱" min-width="180" show-overflow-tooltip />
        <el-table-column label="业务权限" min-width="160">
          <template #default="scope">
            <span class="pc-perms">
              <el-tag v-if="scope.row.permissions[0]" effect="plain" size="small" class="pc-perm">{{ scope.row.permissions[0] }}</el-tag>
              <span v-if="scope.row.permissions.length > 1" class="pc-more">+{{ scope.row.permissions.length - 1 }}</span>
            </span>
          </template>
        </el-table-column>
        <el-table-column prop="applyDate" label="申请日期" width="108" align="center" fixed="right" />
        <el-table-column label="审核状态" width="108" align="center" fixed="right">
          <template #default="scope">
            <el-tag :type="statusTagType(scope.row.status)" effect="plain" size="small">{{ scope.row.status }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column label="操作" width="140" align="center" fixed="right">
          <template #default="scope">
            <el-button type="primary" text   size="small" @click="openDetail(scope.row)">详情</el-button>
            <el-button type="primary" text v-if="scope.row.status === '待机构审核'"   size="small" @click="openDetail(scope.row)">机构审核</el-button>
          </template>
        </el-table-column>
      </el-table>
      </TableScrollRegion>
    </div>




  </div>
    <CreateRecordPage v-if="createVisible" :key="projectNo" ref="createForm" :model-value="true" :available="createCurrent" :unavailable-text="createContext ? '项目、账号或角色已变化，草稿已保留；恢复原上下文后可继续，或返回并重新打开。' : '当前项目不存在或无权操作'" title="发起人员变更申请" intro="人员变更须经机构办审核；邮箱须与系统账号绑定的邮箱一致。" :fields="createFields" confirm-text="提交机构审核" @update:model-value="closeCreate" @save="save" />
    <section v-if="detailOpen" class="startup-detail-page">
      <header><el-button link type="primary" @click="closeDetail">← 返回人员变更列表</el-button><h1>人员变更申请</h1></header>
      <template v-if="activeRow">
        <div class="pc-head">
          <div>
            <strong>{{ activeRow.name }} <em>{{ activeRow.role }}</em></strong>
            <span>{{ activeRow.org }} · 申请人 {{ activeRow.applicant }} · {{ activeRow.applyDate }}</span>
          </div>
          <div class="pc-head-tags">
            <el-tag :type="typeTagType(activeRow.type)" effect="plain" size="small">{{ activeRow.type }}</el-tag>
            <el-tag :type="statusTagType(activeRow.status)" effect="plain" size="small">{{ activeRow.status }}</el-tag>
          </div>
        </div>

        <div class="pc-block-title">变更内容</div>
        <el-descriptions :column="2" border size="small">
          <el-descriptions-item label="申请编号">{{ activeRow.no }}</el-descriptions-item>
          <el-descriptions-item label="变更类型">{{ activeRow.type }}</el-descriptions-item>
          <el-descriptions-item label="组织角色">{{ activeRow.orgRole }}</el-descriptions-item>
          <el-descriptions-item label="组织名称">{{ activeRow.org }}</el-descriptions-item>
          <el-descriptions-item label="人员姓名">{{ activeRow.name }}</el-descriptions-item>
          <el-descriptions-item label="人员角色">{{ activeRow.role }}</el-descriptions-item>
          <el-descriptions-item label="人员邮箱">{{ activeRow.email }}</el-descriptions-item>
          <el-descriptions-item label="联系电话">{{ activeRow.contact }}</el-descriptions-item>
          <el-descriptions-item label="开始参与项目日期">{{ activeRow.startDate || '—' }}</el-descriptions-item>
          <el-descriptions-item label="交接人">{{ activeRow.handoverTo || '—' }}</el-descriptions-item>
          <el-descriptions-item label="业务权限" :span="2">
            <el-tag v-for="p in activeRow.permissions" :key="p" effect="plain" size="small" class="pc-perm">{{ p }}</el-tag>
          </el-descriptions-item>
          <el-descriptions-item label="相关附件" :span="2">{{ activeRow.attachment || '—' }}</el-descriptions-item>
          <el-descriptions-item label="申请原因" :span="2">{{ activeRow.reason }}</el-descriptions-item>
        </el-descriptions>

        <div class="pc-block-title">机构审核</div>
        <el-descriptions v-if="activeRow.status !== '待机构审核'" :column="2" border size="small">
          <el-descriptions-item label="审核人">{{ activeRow.reviewer }}</el-descriptions-item>
          <el-descriptions-item label="审核日期">{{ activeRow.reviewDate }}</el-descriptions-item>
          <el-descriptions-item label="审核意见" :span="2">{{ activeRow.opinion || '—' }}</el-descriptions-item>
        </el-descriptions>
        <template v-else-if="reviewAllowed">
          <el-input v-model="reviewOpinion" type="textarea" :rows="3" maxlength="200" show-word-limit
                    placeholder="审核意见（驳回时必填）" />
          <div class="pc-hint">
            审核通过后该人员即获得<b>项目权限</b>，并同步写入「研究团队」；
            GCP 授权活动（Delegation Log）仍需由 PI 在研究团队中维护。
          </div>
        </template>

        <div class="pc-block-title">审批流</div>
        <EngineApprovalPanel ref="approvalPanel"
          process-definition-key="CTMS_PersonnelChange"
          :business-key="`${projectNo}:${activeRow.no || activeRow.id}`"
          :business-name="activeRow.name"
          :record="activeRow"
          :start-variables="{ initiator: accountId }"
          :can-process-task="canProcessPersonnelTask"
          :validate-action="() => detailAllowed && !!activeRow && projectChanges.filter(row => String(row.id) === String(activeRow.id)).length === 1"
          :summary-fields="['type', 'name', 'role', 'org', 'email', 'status']"
        />
      </template>
      <div v-if="activeRow" class="detail-actions">
        <el-button @click="closeDetail">返回</el-button>
        <el-button v-if="reviewAllowed && activeRow.status === '待机构审核'" @click="doReview(false)">驳回</el-button>
        <el-button v-if="reviewAllowed && activeRow.status === '待机构审核'" type="primary" @click="doReview(true)">审核通过</el-button>
      </div>
      <el-empty v-if="!activeRow" description="申请不存在、所属项目不匹配或无权访问" />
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
.breadcrumb .crumb-link { color: #0066f2; cursor: pointer; }
.breadcrumb .crumb-link:hover { text-decoration: underline; }
.page-title h2 { font-size: var(--ctms-fs-page-title); font-weight: 600; margin: 0 0 4px; color: var(--ctms-text-1); }
.page-desc { font-size: 13px; color: #898C95; margin: 0; }
.page-actions { display: flex; gap: 10px; }
.file-section { background: #fff; border-radius: 8px; padding: 16px 20px; box-shadow: 0 1px 4px rgba(0,0,0,0.06); }
.section-header { display: flex; align-items: center; justify-content: space-between; margin-bottom: 12px; }
.section-title { font-size: var(--ctms-fs-section-title); font-weight: 600; color: var(--ctms-text-1); }
.pc-filters { display: flex; gap: 10px; }

.st-kpis { display: grid; grid-template-columns: repeat(4, 1fr); gap: 12px; }
.st-kpi { background: #fff; border-radius: 8px; padding: 14px 18px; box-shadow: 0 1px 4px rgba(0,0,0,0.06); }
.st-kpi.warn b { color: var(--ctms-warning); }
.st-kpi span { font-size: 12px; color: #898C95; }
.st-kpi b { display: block; margin-top: 6px; font-size: 22px; color: #24242d; }
.st-kpi b em { font-style: normal; font-size: 12px; color: #898C95; margin-left: 3px; font-weight: 400; }

/* 业务权限只显示首个 + 计数：两个 tag 会把单元格撑到换行（实测 cellH 46px），
   换行仍落在「行高 44~52px」区间内，令牌校验抓不到，只能靠 cellH 探针发现 */
.pc-perms { display: inline-flex; align-items: center; gap: 4px; flex-wrap: nowrap; white-space: nowrap; }
.pc-perm { margin: 0 4px 0 0; }
.pc-more { font-size: 11px; color: #898C95; }

.pc-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 12px; padding-bottom: 14px; border-bottom: 1px solid #e6e6e7; }
.pc-head strong { font-size: 15px; color: #24242d; }
.pc-head strong em { font-style: normal; font-size: 12px; color: #898C95; margin-left: 6px; }
.pc-head span { display: block; font-size: 12px; color: #898C95; margin-top: 3px; }
.pc-head-tags { display: flex; gap: 6px; flex-shrink: 0; }
.pc-block-title { font-size: 13px; font-weight: 600; color: #24242d; margin: 18px 0 10px; }
.pc-hint { margin-top: 10px; padding: 10px 12px; border-radius: 6px; background: #fbf4e2; color: #8a6a00; font-size: 12px; line-height: 1.65; }

@media (max-width: 1280px) { .st-kpis { grid-template-columns: repeat(3, minmax(0, 1fr)); } }
@media (max-width: 1100px) {
  .page-header { flex-direction: column; gap: 14px; }
  .page-actions { flex-wrap: wrap; }
  .page-actions :deep(.el-button + .el-button) { margin-left: 0; }
}
@media (max-width: 767px) {
  .startup-page { min-width: 0; padding: 12px; }
  .page-header { padding: 16px; }
  .breadcrumb, .section-header, .pc-filters { flex-wrap: wrap; gap: 8px; }
  .pc-filters { width: 100%; }
  .pc-filters :deep(.el-input), .pc-filters :deep(.el-select) { max-width: 100%; }
  .file-section { min-width: 0; padding: 12px; }
  .st-kpis { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}
</style>
