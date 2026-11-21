<script setup>
import PageBackButton from '../../common/PageBackButton.vue'
import PageFrame from '../../common/PageFrame.vue'
import PageHeader from '../../common/PageHeader.vue'
import { computed, onBeforeUnmount, reactive, ref, shallowRef, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useFormLeaveGuard } from '../../../composables/useFormLeaveGuard.js'
import { keepItem } from '../../../composables/useMenuAccess.js'
import { recruitmentMenuRoles } from '../../../data/sidebarMenus.js'
import { projectRows } from '../../../data/projectManagement.js'
import { criteriaContextUnchanged } from '../../../utils/recruitmentCriteriaContext.js'
import { nowText as fmtNowText } from '../../../utils/datetime.js'
import { ElMessage } from 'element-plus'
import { MagicStick, Plus, Delete, Edit } from '@element-plus/icons-vue'
import { initialCriteriaGroups, recruitmentProjects } from '../../../data/recruitmentManagement.js'
import {
  buildCriteriaRows, CRITERIA_VERSIONS, OP_OPTIONS, opLabel, SOURCE_OPTIONS, MODE_OPTIONS,
  fieldsOfSource, fieldMeta, operatorsOf, suggestField
} from '../../../data/recruitmentCriteria.js'
import { aiExtractFromProtocol } from '../../../data/recruitmentAi.js'
import { standaloneProtos as sharedProtos } from '../../../data/recruitmentProtocol.js'
import { useRecruitmentAudit } from '../../../composables/useRecruitmentAudit.js'
import { useRoleManagement } from '../../../composables/useRoleManagement.js'
import { defaultRolePermissionKeys } from '../../../data/platformManagement.js'
import TableScrollRegion from '../../common/TableScrollRegion.vue'

/** 两个页签：① 纳排标准（标准级维护）② 条件组管理（保留原有能力） */
const activeTab = ref('criteria')

const props = defineProps({
  projectNo: { type: String, default: 'CTMS-2026-001' },
  scopeValid: { type: Boolean, default: true },
  /** 项目外模式：纳排标准不绑定项目（projectNo 为空 = 通用标准，2026-10-26） */
  standalone: { type: Boolean, default: false }
})

/** 生效的项目号：项目外 = 空串（通用标准） */
const effectiveProjectNo = computed(() => (props.standalone ? '' : props.projectNo))
const route = useRoute(), router = useRouter()
const logAudit = useRecruitmentAudit()
const { role } = useRoleManagement()
const allowed = computed(() => props.scopeValid && keepItem(role.value, 'recruitment', { key: 'criteria' }, recruitmentMenuRoles) && (props.standalone || (!!props.projectNo && projectRows.filter(row => row.projectNo === props.projectNo).length === 1)))
const canEdit = computed(() => allowed.value && (defaultRolePermissionKeys[role.value] || []).includes('recruitment.criteria.edit'))

const groups = computed(() => allowed.value ? initialCriteriaGroups.filter(g => g.projectNo === effectiveProjectNo.value) : [])
const activeGroupId = ref(groups.value[0]?.id ?? '')
const dialogVisible = computed(() => route.query.detail === 'recruitment-criteria-rule')
const thresholdVisible = ref(false)
const validGroupId = id => id !== null && id !== undefined && String(id).trim() !== ''
const groupMatches = id => validGroupId(id) ? groups.value.filter(group => validGroupId(group.id) && String(group.id) === String(id)) : []
const groupIsUnique = group => validGroupId(group?.id) && groupMatches(group.id).length === 1

/**
 * 项目外方案列表（与「方案信息」同源 localStorage）
 * 自动抽取必须按**某一套方案**抽：不同方案的入排标准完全不同，混着抽等于抽错 ✗
 */
const standaloneProtos = computed(() => (props.standalone ? sharedProtos.value : []))
/** 当前条件组归属的方案 */
const activeGroupProto = computed(() => {
  const no = activeGroup.value?.protocolNo
  if (!no) return null
  return standaloneProtos.value.find(p => p.protocolNo === no) || { protocolNo: no, title: '', fileName: '' }
})
const activeGroup = computed(() => { const matches = groupMatches(activeGroupId.value); return matches.length === 1 ? matches[0] : null })
watch([groups, dialogVisible, thresholdVisible], ([list, editingRow, editingThreshold]) => {
  if (allowed.value && !editingRow && !editingThreshold && !list.some(group => validGroupId(group.id) && String(group.id) === String(activeGroupId.value))) {
    activeGroupId.value = list.find(groupIsUnique)?.id ?? ''
  }
}, { immediate: true })

/**
 * 匹配阈值范围（条件组配置态）
 *
 * 分流规则见「患者筛选工作台」：
 *   低于下界 → 不进工作台；
 *   达到下界但存在**硬性未满足**（不可豁免项）→ 自动排除；
 *   高于上界且无未命中、无待确认项 → 直接进待审核；
 *   其余 → 进工作台，由人工确认「待确认」项或豁免可豁免项。
 */
const thresholdForm = reactive({ low: 40, high: 80 })
const thresholdContext = shallowRef(null)
const thresholdAllowed = computed(() => {
  const context = thresholdContext.value
  const group = activeGroup.value
  return !!context && canEdit.value && role.value === context.role &&
    group === context.group && effectiveProjectNo.value === context.projectNo &&
    JSON.stringify(group) === context.snapshot
})
const { markBaseline: markThreshold, close: closeThreshold, dirty: thresholdDirty } = useFormLeaveGuard(thresholdForm, () => thresholdVisible.value, () => { thresholdVisible.value = false })
function openThreshold() {
  const group = activeGroup.value
  if (!canEdit.value || !group) return ElMessage.warning('请先选择可用条件组')
  thresholdContext.value = {
    group,
    snapshot: JSON.stringify(group),
    projectNo: effectiveProjectNo.value,
    role: role.value
  }
  const c = group.criteria || {}
  thresholdForm.low = Number(c.scoreLow ?? 40)
  thresholdForm.high = Number(c.scoreHigh ?? 80)
  thresholdVisible.value = true
  markThreshold()
}
function saveThreshold() {
  const g = activeGroup.value
  if (!thresholdAllowed.value || !g) return ElMessage.warning('条件组或权限已变化，请重新打开')
  if (!Number.isFinite(thresholdForm.low) || !Number.isFinite(thresholdForm.high) || thresholdForm.low < 0 || thresholdForm.high > 100 || thresholdForm.low >= thresholdForm.high) {
    return ElMessage.warning('下界必须小于上界')
  }
  g.criteria = { ...g.criteria, scoreLow: Number(thresholdForm.low), scoreHigh: Number(thresholdForm.high) }
  markThreshold(); thresholdVisible.value = false
  ElMessage.success(`匹配阈值已更新为 ${thresholdForm.low}% ~ ${thresholdForm.high}%，工作台分流将按新阈值执行`)
}
const project = computed(() => (props.standalone ? null : (recruitmentProjects.find(p => p.projectNo === props.projectNo) || null)))

const versions = ref(CRITERIA_VERSIONS.map(v => ({ ...v })))
const currentVersion = computed(() => versions.value[0])
const versionDetail = ref(null)
watch([effectiveProjectNo, activeGroupId, role, allowed], () => { versionDetail.value = null })

/** 每个条件组维护一份可编辑的标准行（首次访问时由条件组推导） */
const rowsByGroup = reactive({})
let nextRuleId = 0
const ruleSession = globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(36).slice(2)}`
// Rules generated from mock criteria have no source ID. Use their complete original
// content so a reordered source cannot make an old link point at a different rule.
const sourceRuleId = row => `source:${JSON.stringify([row.text, row.field, row.op, row.value, row.source, row.hard, row.weight, row.mode])}`
const newRuleId = () => `session:${ruleSession}:${++nextRuleId}`
function rowsOf(groupId) {
  if (!rowsByGroup[groupId]) {
    const g = groups.value.find(x => x.id === groupId)
    const built = buildCriteriaRows(g)
    rowsByGroup[groupId] = { inc: built.inc.map(r => ({ ...r, __ruleId: sourceRuleId(r) })), exc: built.exc.map(r => ({ ...r, __ruleId: sourceRuleId(r) })) }
  }
  return rowsByGroup[groupId]
}
const rows = computed(() => (activeGroup.value ? rowsOf(activeGroup.value.id) : { inc: [], exc: [] }))

/**
 * 当前使用哪套纳排标准（2026-10-27 补）
 *
 * 原来筛选页是「取第一条 status=实时监听 的条件组」⇒ 谁先建谁生效，没有地方能指定 ✗
 * 现在在条件组上显式维护：**同一方案下只能有一套处于「实时监听」**，
 * 启用新的会自动把同方案的其它组置为「已停用」。
 */
const isActiveGroup = computed(() => activeGroup.value?.status === '实时监听')

function toggleActiveGroup() {
  const g = activeGroup.value
  if (!canEdit.value || !g) return
  if (g.status === '实时监听') {
    g.status = '已停用'
    ElMessage.success(`已停用「${g.name}」，该方案下暂无生效的纳排标准`)
    return
  }
  // 启用：同方案其它组一律停用（一套方案只允许一套生效）
  const same = groups.value.filter(x => x.protocolNo === g.protocolNo)
  same.forEach(x => { if (x.id !== g.id) x.status = '已停用' })
  g.status = '实时监听'
  logAudit({
    operator: '钱某',
    role: role.value || '业务管理员',
    action: '启用纳排标准',
    target: `${g.protocolNo || '—'} / ${g.name}`,
    detail: `启用条件组「${g.name}」为当前使用的纳排标准；同方案其它条件组已停用`
  })
  ElMessage.success(`已启用「${g.name}」为当前使用的纳排标准`)
}

const hardCount = side => rows.value[side].filter(r => r.hard).length

/* ---------- 编辑 ---------- */
const editing = ref(null)   // { side, index, data }
const revision = ref(0)
function listQuery(query) { const { detail, criteriaGroup, criteriaSide, criteriaRule, ...rest } = query; return rest }
function closeRuleRoute() { return router.replace({ query: listQuery(route.query) }) }
let discardingRule = false
async function discardRule() {
  discardingRule = true
  try { return await closeRuleRoute() } finally { discardingRule = false }
}
const { markBaseline: markRow, close: closeRow, dirty: rowDirty } = useFormLeaveGuard(() => editing.value?.data || null, () => dialogVisible.value, discardRule, undefined, { closeOnRoute: false, shouldConfirm: () => !discardingRule })
const { markBaseline: markSession } = useFormLeaveGuard(() => revision.value, () => !rowDirty.value && !thresholdDirty.value, () => {}, undefined, {
  shouldConfirm: (to, from) => to.path !== from.path || JSON.stringify(listQuery(to.query)) !== JSON.stringify(listQuery(from.query))
})
markSession()
let editGroup = null, editGroupSnapshot = '', editProject = '', editSnapshot = '', editRole = ''
const rowAllowed = computed(() => {
  const e = editing.value
  return !!e && canEdit.value && role.value === editRole && activeGroup.value === editGroup && JSON.stringify(activeGroup.value) === editGroupSnapshot && effectiveProjectNo.value === editProject && (e.index < 0 || (rows.value[e.side].filter(row => row.__ruleId === e.data.__ruleId).length === 1 && JSON.stringify(rows.value[e.side]?.[e.index]) === editSnapshot))
})

/* ---------- 结构化字段：数据源 → 字段 → 操作符 ---------- */

/** 当前数据源下的可选字段（字段不能手输，只能从字典里选） */
const fieldOptions = computed(() => {
  const src = editing.value && editing.value.data.source
  return src ? fieldsOfSource(src) : []
})

/** 当前字段的元信息（类型 / 单位） */
const currentFieldMeta = computed(() => {
  const d = editing.value && editing.value.data
  return d ? fieldMeta(d.source, d.field) : null
})

/** 字段不在字典里 = 自定义字段，需要提示引擎侧能否取到 */
const isCustomField = computed(() => {
  const d = editing.value && editing.value.data
  return !!(d && d.field && !currentFieldMeta.value)
})

/** 操作符按字段类型过滤：数值型不该出现 contains / startsWith */
const opOptions = computed(() => {
  const d = editing.value && editing.value.data
  return d && d.field ? operatorsOf(d.source, d.field) : OP_OPTIONS
})

/** 阈值输入提示随字段类型变化 */
const valuePlaceholder = computed(() => {
  const t = currentFieldMeta.value && currentFieldMeta.value.type
  if (t === 'number') return '如：18，或 18~75'
  if (t === 'date') return '如：2026-01-01'
  if (t === 'enum') return '如：阳性 / 阴性'
  return '如：慢性淋巴细胞白血病'
})

/** 切换数据源：字段若不属于新数据源则清空（避免源与字段不匹配） */
function onSourceChange() {
  if (!rowAllowed.value) return
  const d = editing.value && editing.value.data
  if (!d) return
  if (!fieldsOfSource(d.source).some(f => f.name === d.field)) d.field = ''
}

/** 标准原文失焦：按关键词推荐字段（仅在字段为空时推荐，不覆盖人工选择） */
function onTextBlur() {
  if (!rowAllowed.value) return
  const d = editing.value && editing.value.data
  if (!d || d.field) return
  const hit = suggestField(d.text)
  if (!hit) return
  d.source = hit.source
  d.field = hit.field
  ElMessage.info(`已按原文关键词「${hit.matched}」推荐字段：${hit.field}（数据来源：${hit.source}），可手动调整`)
}

function openRule(side, rule) {
  if (!canEdit.value || !activeGroup.value || !['inc', 'exc'].includes(side)) return ElMessage.warning('请先选择可用条件组')
  return router.push({ query: { ...route.query, detail: 'recruitment-criteria-rule', criteriaGroup: String(activeGroup.value.id), criteriaSide: side, criteriaRule: rule } })
}
function openCreate(side) { return openRule(side, 'new') }
function openEdit(side, index) {
  const row = rows.value[side]?.[index]
  if (!row) return
  if (rows.value[side].filter(item => item.__ruleId === row.__ruleId).length !== 1) return ElMessage.warning('标准标识不唯一，请先核对重复标准')
  return openRule(side, row.__ruleId)
}
function initialiseRule() {
  if (!dialogVisible.value || editing.value || !canEdit.value) return
  const { criteriaGroup, criteriaSide, criteriaRule } = route.query
  if (typeof criteriaGroup !== 'string' || !['inc', 'exc'].includes(criteriaSide) || typeof criteriaRule !== 'string') return
  const matches = groupMatches(criteriaGroup)
  if (matches.length !== 1) return
  activeGroupId.value = matches[0].id
  const entries = rows.value[criteriaSide]
  const indexes = entries.map((row, index) => row.__ruleId === criteriaRule ? index : -1).filter(index => index >= 0)
  if (criteriaRule !== 'new' && indexes.length !== 1) return
  const index = criteriaRule === 'new' ? -1 : indexes[0]
  editGroup = activeGroup.value; editGroupSnapshot = JSON.stringify(editGroup); editProject = effectiveProjectNo.value; editRole = role.value
  editSnapshot = index < 0 ? '' : JSON.stringify(entries[index])
  editing.value = { side: criteriaSide, index, data: index < 0 ? { text: '', field: '', op: '≥', value: '', source: '病历文本', hard: true, weight: 100, mode: '规则' } : { ...entries[index] } }
  markRow()
}
watch(() => route.fullPath, () => { editing.value = null; markRow(); initialiseRule() }, { immediate: true })
watch([canEdit, groups], () => { if (!editing.value) initialiseRule() })
function saveRow() {
  const e = editing.value
  if (!e || !rowAllowed.value) return ElMessage.warning('项目、权限或标准已变化，请重新打开')
  if (!e.data.text.trim()) return ElMessage.warning('请填写标准原文')
  if (!e.data.field) return ElMessage.warning('请选择结构化字段（引擎据此从数据源取值）')
  if (e.index >= 0) rows.value[e.side][e.index] = { ...e.data }
  else rows.value[e.side].push({ ...e.data, __ruleId: newRuleId() })
  markRow(); closeRuleRoute()
  markDirty()
  ElMessage.success(e.index >= 0 ? '标准已更新' : '标准已新增')
}
function removeRow(side, index) {
  if (!canEdit.value || !activeGroup.value || !rows.value[side]?.[index]) return
  rows.value[side].splice(index, 1)
  markDirty()
}
function markDirty() {
  revision.value++
  if (currentVersion.value.status !== '草稿') {
    versions.value.unshift({ v: 'v2.2', status: '草稿', date: nowText(), by: '谢某（医学）', note: '基于 ' + currentVersion.value.v + ' 的新草稿' })
  }
}

/* ---------- 从方案抽取 ---------- */
const extracting = ref(false)
const extractProgress = ref(0)
const extractStage = ref('')
let extractTimer = null
onBeforeUnmount(() => { if (extractTimer) window.clearInterval(extractTimer) })
watch(effectiveProjectNo, () => {
  if (extractTimer) window.clearInterval(extractTimer)
  extractTimer = null; extracting.value = false; lastExtract.value = null
  Object.keys(rowsByGroup).forEach(key => delete rowsByGroup[key])
  versions.value = CRITERIA_VERSIONS.map(version => ({ ...version }))
  revision.value = 0; markSession()
})
const STAGES = ['正在识别方案文档结构…', '正在抽取纳入 / 排除标准条文…', '正在生成结构化规则…', '正在与既有条件组比对差异…']
const lastExtract = ref(null)

function aiExtract() {
  if (!canEdit.value || !activeGroup.value || extracting.value) return ElMessage.warning('请先选择可用条件组')
  const group = activeGroup.value, context = effectiveProjectNo.value, openedRole = role.value, source = activeGroupProto.value, snapshot = JSON.stringify(group), sourceSnapshot = JSON.stringify(source)
  extracting.value = true
  extractProgress.value = 0
  let i = 0
  extractStage.value = STAGES[0]
  extractTimer = window.setInterval(() => {
    extractProgress.value = Math.min(100, extractProgress.value + 14)
    i = Math.min(STAGES.length - 1, Math.floor(extractProgress.value / 26))
    extractStage.value = STAGES[i]
    if (extractProgress.value >= 100) {
      window.clearInterval(extractTimer); extractTimer = null
      if (!criteriaContextUnchanged({ allowed: canEdit.value && role.value === openedRole, projectNo: effectiveProjectNo.value, openedProject: context, group: activeGroup.value, openedGroup: group, groupSnapshot: snapshot, source: activeGroupProto.value, sourceSnapshot })) { extracting.value = false; return ElMessage.warning('项目、方案或条件组已变化，已取消模拟抽取') }
      const srcProto = source
      const res = aiExtractFromProtocol(props.projectNo, srcProto?.fileName || '方案文档.pdf')
      lastExtract.value = res
      // 把 抽取到的、当前没有的标准补进列表
      const existing = rows.value.inc.concat(rows.value.exc).map(r => r.text)
      res.rules.forEach(rule => {
        if (existing.includes(rule.text)) return
        const row = { text: rule.text, field: rule.field, op: rule.op, value: rule.value, source: rule.source, hard: rule.hard, weight: rule.weight, mode: rule.conf < 80 ? '人工确认' : '规则' }
        ;(rule.side === 'inc' ? rows.value.inc : rows.value.exc).push({ ...row, __ruleId: newRuleId() })
      })
      extracting.value = false
      markDirty()
      logAudit({
        operator: '钱某',
        role: role.value || '业务管理员',
        action: '解析方案',
        target: srcProto?.protocolNo ? `${srcProto.protocolNo} · ${srcProto.fileName || '方案文档'}` : '方案文档',
        detail: `按方案 ${srcProto?.protocolNo || '—'} 抽取 ${res.rules.length} 条纳排标准，综合置信度 ${res.confidence}%，${res.manual.length} 条待人工校对`
      })
      ElMessage.info(`已按文件名加载 ${res.rules.length} 条固定预设；未读取文件内容或调用模型，置信度为虚构数值`)
    }
  }, 220)
}

/* ---------- 发布 ---------- */
function publish() {
  const cur = versions.value[0]
  if (cur.status === '已发布') return ElMessage.info('当前版本已发布，无需重复发布')
  if (!canEdit.value || !activeGroup.value) return ElMessage.warning('请先选择可用条件组')
  versions.value.filter(v => v.status === '已发布').forEach(v => { v.status = '已归档' })
  cur.status = '已发布'; revision.value++
  const next = 'v' + (parseFloat(cur.v.replace('v', '')) + 0.1).toFixed(1)
  versions.value.unshift({ v: next, status: '草稿', date: nowText(), by: '谢某（医学）', note: '基于 ' + cur.v + ' 新建草稿' })
  ElMessage.info(`已记录演示版本 ${cur.v}；当前规则未连接匹配引擎，离开页面后不会保存`)
}

/** 统一时间格式，见 utils/datetime.js —— 不要用 toLocaleString('zh-CN')，它产出斜杠且不补零 */
function nowText() { return fmtNowText() }
function verTagType(s) {
  return s === '草稿' ? 'warning' : (s === '已发布' ? 'success' : 'info')
}
</script>

<template>
  <div class="cm-view">
    <PageFrame v-show="!dialogVisible" class="cm-list">
    <PageHeader title="纳排标准维护" />
    <!-- 顶部：方案 + 版本 + 操作 -->
    <div class="cm-head">
      <div class="cm-head-left">
        <strong v-if="project">方案 {{ project.projectNo }}（本试验）</strong>
        <strong v-else-if="activeGroup && activeGroup.protocolNo">方案 {{ activeGroup.protocolNo }} · 纳排标准</strong>
        <strong v-else-if="standalone">通用纳排标准（不绑定项目）</strong>
        <strong v-else>当前项目暂无可确认的方案数据</strong>
        <el-tag :type="verTagType(currentVersion.status)" effect="plain" size="small">{{ currentVersion.v }} · {{ currentVersion.status }}</el-tag>
        <span class="cm-head-meta">{{ currentVersion.date }} · {{ currentVersion.by }}</span>
      </div>
      <div class="cm-head-right">
        <el-select v-model="activeGroupId" size="small" style="width: 240px" placeholder="选择条件组">
          <el-option v-for="(g, index) in groups" :key="`${String(g.id)}-${index}`" :label="g.name" :value="g.id" :disabled="!groupIsUnique(g)">
            <span>{{ g.name }}</span>
            <span style="float:right;font-size:var(--ctms-fs-aux);line-height:var(--ctms-lh-aux);color:var(--ctms-text-2)">{{ g.status === '实时监听' ? '使用中' : '已停用' }}</span>
          </el-option>
        </el-select>
        <el-tag v-if="isActiveGroup" type="success" effect="plain" size="small">当前使用</el-tag>
        <el-tag v-else type="info" effect="plain" size="small">未启用</el-tag>
        <el-button v-if="canEdit" size="small" :type="isActiveGroup ? 'default' : 'success'" plain @click="toggleActiveGroup">
          {{ isActiveGroup ? '停用' : '设为当前使用' }}
        </el-button>
        <el-tooltip v-if="canEdit" :content="'按文件名选择固定预设，不读取方案内容，不调用模型'" placement="top" :show-after="200">
          <el-button size="small" :icon="MagicStick" :loading="extracting" @click="aiExtract">
            加载示例预设
          </el-button>
        </el-tooltip>
        <el-button v-if="canEdit" size="small" @click="openThreshold">
          匹配阈值 {{ activeGroup?.criteria?.scoreLow ?? '待配置' }} ~ {{ activeGroup?.criteria?.scoreHigh ?? '待配置' }}
        </el-button>
        <el-button v-if="canEdit" size="small" :icon="Plus" @click="openCreate('inc')">新增纳入</el-button>
        <el-button v-if="canEdit" size="small" :icon="Plus" @click="openCreate('exc')">新增排除</el-button>
        <el-button v-if="canEdit" size="small" type="primary" @click="publish">记录演示版本</el-button>
      </div>
    </div>

    <el-alert v-if="allowed && groups.length && !activeGroup" title="条件组编号缺失或不唯一，请选择可唯一确认的条件组；未保存草稿会保留。" type="warning" :closable="false" show-icon />
    <div class="cm-note">
      <el-icon><MagicStick /></el-icon>
      <div>
        <b>配置态</b>：本页定义「什么样的患者算合格」。纳排标准以<b>方案原文</b>为准，
        按文件名加载固定预设，不读取方案内容，也不调用模型；示例置信度为虚构数值。记录演示版本不会发布业务规则。
        匹配阈值和条件组启停仍按现有模拟数据生效。
      </div>
    </div>

    <div v-if="extracting" class="cm-progress">
      <div class="cm-progress-text">{{ extractStage }}（{{ extractProgress }}%）</div>
      <el-progress :percentage="extractProgress" :stroke-width="5" :show-text="false" />
    </div>

    <!-- 双栏标准 -->
    <div class="cm-columns">
      <div v-for="side in ['inc', 'exc']" :key="side" class="cm-card">
        <div class="cm-card-head">
          <el-tag :type="side === 'inc' ? 'success' : 'danger'" effect="plain" size="small">
            {{ side === 'inc' ? '纳入' : '排除' }}
          </el-tag>
          <strong>{{ side === 'inc' ? '纳入标准' : '排除标准' }}</strong>
          <span>{{ rows[side].length }} 条 · 硬性 {{ hardCount(side) }}</span>
        </div>
        <TableScrollRegion :label="`${side === 'inc' ? '纳入' : '排除'}标准`">
        <el-table data-ctms-table-id="39c317a8-1" :data-ctms-table-variant="side" :data="rows[side]" border stripe size="small" class="project-display-table" max-height="380" empty-text="暂无标准">
          <el-table-column type="index" label="#" width="46" align="center" />
          <el-table-column prop="text" label="标准原文" min-width="176" show-overflow-tooltip />
          <el-table-column label="结构化规则" min-width="158">
            <template #default="scope">
              <code class="cm-rule">{{ scope.row.field }} {{ opLabel(scope.row.op) }} {{ scope.row.value }}</code>
              <div class="cm-rule-sub">{{ scope.row.mode }}判定 · 权重 {{ scope.row.weight }}</div>
            </template>
          </el-table-column>
          <el-table-column prop="source" label="来源" width="112" show-overflow-tooltip />
          <el-table-column label="硬性" width="72" align="center">
            <template #default="scope">
              <span :class="scope.row.hard ? 'cm-hard on' : 'cm-hard off'">{{ scope.row.hard ? '● 硬性' : '○ 否' }}</span>
            </template>
          </el-table-column>
          <el-table-column v-if="canEdit" label="操作" width="96" align="center" fixed="right">
            <template #default="scope">
              <el-button type="primary" text   size="small" :aria-label="`编辑${side === 'inc' ? '纳入' : '排除'}标准 ${scope.row.text}`" @click="openEdit(side, scope.$index)">编辑</el-button>
              <el-button type="primary" text   size="small" :aria-label="`删除${side === 'inc' ? '纳入' : '排除'}标准 ${scope.row.text}`" @click="removeRow(side, scope.$index)">删除</el-button>
            </template>
          </el-table-column>
        </el-table>
        </TableScrollRegion>
      </div>
    </div>

    <!-- 版本历史 -->
    <div class="cm-card">
      <div class="cm-card-head"><strong>演示版本记录</strong><span>仅展示示例信息，不保存规则快照</span></div>
      <TableScrollRegion label="纳排标准版本历史">
      <el-table data-ctms-table-id="39c317a8-2" :data="versions" border stripe size="small" class="project-display-table">
        <el-table-column prop="v" label="版本" width="90" />
        <el-table-column label="状态" width="100" align="center">
          <template #default="scope">
            <el-tag :type="verTagType(scope.row.status)" effect="plain" size="small">{{ scope.row.status }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="date" label="修订时间" width="170" />
        <el-table-column prop="by" label="修订人" width="130" />
        <el-table-column prop="note" label="变更说明" min-width="300" show-overflow-tooltip />
        <el-table-column label="操作" width="80" align="center">
          <template #default="scope"><el-button type="primary" text   size="small" :aria-label="`查看演示版本 ${scope.row.v}`" @click="versionDetail = { ...scope.row }">查看</el-button></template>
        </el-table-column>
      </el-table>
      </TableScrollRegion>
    </div>

    </PageFrame>
    <PageFrame kind="workspace" v-if="dialogVisible" class="cm-editor">
      <PageHeader :title="!editing ? '标准不可用' : (editing.index >= 0 ? '编辑标准' : '新增标准')"><template #back><PageBackButton @click="closeRow()">返回标准列表</PageBackButton></template></PageHeader>
      <el-alert v-if="!rowAllowed" :title="editing ? '项目、角色或标准已变化，草稿已保留；恢复原上下文后可继续。' : '项目、角色或标准不可用，请返回列表重新选择。'" type="warning" :closable="false" show-icon />
      <el-form v-if="editing && rowAllowed" label-position="top">
        <el-form-item label="标准原文（方案语言，面向医生）" required>
          <el-input
            v-model="editing.data.text"
            placeholder="如：年龄 ≥ 18 岁，性别不限"
            @blur="onTextBlur"
          />
          <div class="cm-tip">填写后离开输入框，系统会按关键词自动推荐结构化字段</div>
        </el-form-item>

        <!-- 先定数据来源，再从中选字段：字段是引擎取值的键，不能手输 -->
        <div class="cm-form-row">
          <el-form-item label="数据来源" required>
            <el-select v-model="editing.data.source" @change="onSourceChange">
              <el-option v-for="s in SOURCE_OPTIONS" :key="s" :label="s" :value="s" />
            </el-select>
          </el-form-item>
          <el-form-item label="结构化字段（供引擎取值）" required>
            <el-select
              v-model="editing.data.field"
              filterable clearable
              :placeholder="fieldOptions.length ? `从「${editing.data.source}」的字段中选择` : '请先选择数据来源'"
            >
              <el-option
                v-for="f in fieldOptions"
                :key="f.name"
                :label="f.unit ? `${f.name}（${f.unit}）` : f.name"
                :value="f.name"
              />
            </el-select>
            <div v-if="currentFieldMeta" class="cm-tip">
              类型：{{ currentFieldMeta.type }}<template v-if="currentFieldMeta.unit"> · 单位：{{ currentFieldMeta.unit }}</template>
            </div>
            <div v-else-if="isCustomField" class="cm-tip warn">
              「{{ editing.data.field }}」不在「{{ editing.data.source }}」的字段字典中，请确认引擎侧能取到该字段
            </div>
          </el-form-item>
        </div>

        <div class="cm-form-row">
          <el-form-item label="操作符" required>
            <el-select v-model="editing.data.op">
              <el-option v-for="o in opOptions" :key="o" :label="opLabel(o)" :value="o" />
            </el-select>
          </el-form-item>
          <el-form-item label="阈值 / 取值" required>
            <el-input v-model="editing.data.value" :placeholder="valuePlaceholder" />
          </el-form-item>
        </div>

        <el-form-item label="判定方式">
          <el-select v-model="editing.data.mode">
            <el-option v-for="m in MODE_OPTIONS" :key="m" :label="m" :value="m" />
          </el-select>
        </el-form-item>
        <el-form-item :label="`权重（影响匹配度排序）：${editing.data.weight}`">
          <el-slider v-model="editing.data.weight" :min="0" :max="100" />
        </el-form-item>
        <el-form-item>
          <el-checkbox v-model="editing.data.hard">硬性标准 —— 不满足则直接判定为不匹配</el-checkbox>
        </el-form-item>
      </el-form>
      <div v-if="rowAllowed" class="cm-editor-actions">
        <el-button @click="closeRow()">取消</el-button>
        <el-button type="primary" @click="saveRow">保存</el-button>
      </div>
    </PageFrame>

    <el-dialog :model-value="!!versionDetail" title="演示版本信息" width="560px" align-center @close="versionDetail = null">
      <el-alert title="此记录仅供演示，未保存规则快照，不能用于版本比对或追溯。" type="info" :closable="false" show-icon />
      <dl v-if="versionDetail" class="cm-version-detail">
        <dt>版本</dt><dd>{{ versionDetail.v }}</dd>
        <dt>状态</dt><dd>{{ versionDetail.status }}</dd>
        <dt>修订时间</dt><dd>{{ versionDetail.date }}</dd>
        <dt>修订人</dt><dd>{{ versionDetail.by }}</dd>
        <dt>变更说明</dt><dd>{{ versionDetail.note || '—' }}</dd>
      </dl>
      <template #footer><el-button @click="versionDetail = null">关闭</el-button></template>
    </el-dialog>

    <!--
      匹配阈值范围：决定患者分流到「不进工作台 / 进工作台 / 直接待审核 / 自动排除」

      ⚠️ 必须放在**模板根节点**。曾误写在 `<el-table-column>` 的 `#default` 插槽里 ——
      表格有几行就渲染几个弹窗，而它们共享同一个 `thresholdVisible`，
      于是点一次同时打开 N 个，遮罩叠 N 层（背景越来越黑）且弹窗互相错位变形。
    -->
    <el-alert v-if="thresholdVisible && !thresholdAllowed" title="项目、角色或条件组已变化，草稿已保留；恢复原上下文后可继续。" type="warning" :closable="false" />
    <el-dialog v-if="thresholdAllowed" :model-value="thresholdVisible" :before-close="closeThreshold" @update:model-value="value => { if (thresholdAllowed) thresholdVisible = value }" title="匹配阈值范围" width="560px">
      <el-alert type="info" :closable="false" show-icon class="th-tip">
        <template #title>阈值决定患者如何分流</template>
        <span>
          符合度 <b>低于下界</b>：默认不进入筛选工作台；<br>
          符合度 <b>达到下界但存在硬性未满足</b>（年龄、ICD-10 等不可豁免项）：自动排除；<br>
          符合度 <b>高于上界且无未命中、无待确认项</b>：默认直接进入「待我审核」；<br>
          <b>其余</b>：进入筛选工作台，由人工确认「待确认」项或豁免可豁免项后再决定。
        </span>
      </el-alert>
      <el-form label-width="110px" style="margin-top:14px">
        <el-form-item label="阈值下界（%）">
          <el-input-number v-model="thresholdForm.low" :min="0" :max="100" />
        </el-form-item>
        <el-form-item label="阈值上界（%）">
          <el-input-number v-model="thresholdForm.high" :min="0" :max="100" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="closeThreshold()">取消</el-button>
        <el-button type="primary" @click="saveThreshold">保存阈值</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<style scoped>
@media (max-width: 767px) { .cm-columns { grid-template-columns: 1fr !important; } .cm-form-row { flex-wrap: wrap; } }

.cm-tip { margin-top: 3px; font-size: var(--ctms-fs-aux); color: var(--ctms-text-2); line-height: var(--ctms-lh-aux); }
.cm-tip.warn { color: #d69e00; }
.cm-view { height: 100%; min-height: 0; overflow: auto; padding: 12px; display: flex; flex-direction: column; gap: 12px; }
.cm-list { display: flex; flex-direction: column; gap: 12px; }
.cm-editor { width: min(100%, 860px); margin: 0 auto; background: var(--ctms-surface, #fff); border: 1px solid var(--ctms-border, #e4e7ed); border-radius: 8px; }
.cm-editor-head { margin-bottom: 20px; }
.cm-editor-head p { margin: 0; color: var(--ctms-text-2, #667085); }
.cm-editor-actions { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 20px; }
.cm-head { display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap; }
.cm-head-left { display: flex; align-items: center; gap: 9px; }
.cm-head-left strong { font-size: 14px; color: #24242d; }
.cm-head-meta { font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); color: var(--ctms-text-2); }
.cm-head-right { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }

.cm-note {
  display: flex; gap: 9px; padding: 11px 13px; border-radius: 6px;
  background: #f0f6ff; border: 1px solid #dbe6ff; color: #0066f2;
  font-size: var(--ctms-fs-body); line-height: var(--ctms-lh-body);
}
.cm-note .el-icon { margin-top: 3px; }
.cm-progress { padding: 0 2px; }
.cm-progress-text { font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); color: var(--ctms-text-2); margin-bottom: 6px; }

.cm-columns { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; }
@media (max-width: 1600px) { .cm-columns { grid-template-columns: minmax(0, 1fr); } }
.cm-card { background: #fff; border: 1px solid #e6e6e7; border-radius: 6px; overflow: hidden; }
.cm-card-head { display: flex; align-items: center; gap: 9px; padding: 10px 13px; border-bottom: 1px solid #e6e6e7; }
.cm-card-head strong { font-size: 13px; color: #24242d; }
.cm-card-head span { font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); color: var(--ctms-text-2); margin-left: auto; }

.cm-rule {
  font-family: Menlo, Consolas, monospace; font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); color: #5b3fd0;
  background: #f0ecfe; padding: 1px 6px; border-radius: 4px; display: inline-block;
}
.cm-rule-sub { font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); color: var(--ctms-text-2); margin-top: 3px; }
.cm-hard { font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); font-weight: 600; }
.cm-hard.on { color: #0d7a54; }
.cm-hard.off { color: var(--ctms-text-2); }

.cm-form-row { display: flex; gap: 12px; }
.cm-form-row .el-form-item { flex: 1; }
.cm-version-detail { display: grid; grid-template-columns: 80px minmax(0, 1fr); gap: 10px 12px; margin: 16px 0 0; }
.cm-version-detail dt { color: var(--ctms-text-2); }
.cm-version-detail dd { margin: 0; overflow-wrap: anywhere; }
@media (max-width: 767px) {
  .cm-form-row { display: block; }
}
</style>
