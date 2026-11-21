<script setup>
import PageBackButton from '../../common/PageBackButton.vue'
import PageFrame from '../../common/PageFrame.vue'
import PageHeader from '../../common/PageHeader.vue'
import TableScrollRegion from '../../common/TableScrollRegion.vue'
import { computed, ref } from 'vue'
import { ElMessage } from 'element-plus'
import { Download } from '@element-plus/icons-vue'
import { useVisitManagement } from '../../../composables/useVisitManagement.js'
import { useRoleManagement } from '../../../composables/useRoleManagement.js'
import { useFormLeaveGuard } from '../../../composables/useFormLeaveGuard.js'
import { keepItem } from '../../../composables/useMenuAccess.js'
import { visitMenuRoles } from '../../../data/sidebarMenus.js'
import { visitConfigScope, isActiveVisitConfigScope, nextVisitConfigId } from '../../../utils/visitConfigScope.js'
import { logVisitAudit } from '../../../data/visitAudit.js'
import { edcSourcesOf, hisSourcesOf } from '../../../data/visitPlanImport.js'
import { currentAccount, userRows, defaultRolePermissionKeys } from '../../../data/platformManagement.js'

const emit = defineEmits(['close'])

const { groups, schedules, activities, currentVersion, workspaceProjectNo, validScope } = useVisitManagement()
const { role } = useRoleManagement()
const openedScope = ref(visitConfigScope(workspaceProjectNo.value, currentVersion.value))
const openedRole = role.value
const canImport = computed(() => isActiveVisitConfigScope(openedScope.value, workspaceProjectNo.value, currentVersion.value, validScope.value && role.value === openedRole && keepItem(role.value, 'visit', { key: 'config' }, visitMenuRoles) && (defaultRolePermissionKeys[role.value] || []).includes('visit.config.edit')))
/** 操作人取当前账号的姓名，与其它审计留痕一致（不要写死「当前用户」） */
const OPERATOR = userRows.find(u => u.account === currentAccount)?.name || currentAccount || '当前用户'

const activeTab = ref('edc')
const edcSourceId = ref('')
const hisSourceId = ref('')

const pid = () => workspaceProjectNo.value
const ver = () => currentVersion.value || '—'

const edcSources = computed(() => edcSourcesOf(pid()))
const hisSources = computed(() => hisSourcesOf(pid()))
const edcSource = computed(() => edcSources.value.filter(s => s.id === edcSourceId.value).length === 1 ? edcSources.value.find(s => s.id === edcSourceId.value) : null)
const hisSource = computed(() => hisSources.value.filter(s => s.id === hisSourceId.value).length === 1 ? hisSources.value.find(s => s.id === hisSourceId.value) : null)

/** EDC 预览：标记每条访视是否已存在 */
const edcPreview = computed(() => {
  const src = edcSource.value
  if (!src) return []
  return src.visits.map(v => ({
    ...v,
    exists: schedules.value.some(s =>
      s.projectNo === pid() && s.version === ver() && s.group === v.group && s.visit === v.visit
    )
  }))
})

/** HIS 预览：标记活动项是否已存在 / 所属访视是否已存在 */
const hisPreview = computed(() => {
  const src = hisSource.value
  if (!src) return []
  return src.activities.map(a => ({
    ...a,
    visitExists: schedules.value.some(s =>
      s.projectNo === pid() && s.version === ver() && s.group === a.group && s.visit === a.visit
    ),
    exists: activities.value.some(x =>
      x.projectNo === pid() && x.version === ver() && x.group === a.group && x.visit === a.visit
      && x.name === a.name && x.code === a.code
    )
  }))
})

const edcNewCount = computed(() => edcPreview.value.filter(v => !v.exists).length)
const hisNewCount = computed(() => hisPreview.value.filter(a => !a.exists && a.visitExists).length)

const assembled = computed(() => ({
  groups: groups.value.filter(g => g.projectNo === pid() && g.version === ver()).length,
  visits: schedules.value.filter(s => s.projectNo === pid() && s.version === ver()).length,
  acts: activities.value.filter(a => a.projectNo === pid() && a.version === ver()).length
}))

edcSourceId.value = edcSources.value[0]?.id || ''
hisSourceId.value = hisSources.value[0]?.id || ''
const { markBaseline } = useFormLeaveGuard(() => ({ activeTab: activeTab.value, edcSourceId: edcSourceId.value, hisSourceId: hisSourceId.value }), () => true, () => {})
markBaseline()

/** 从 EDC 导入方案骨架：访视组 + 访视（已存在则跳过） */
function importEdc() {
  if (!canImport.value) return ElMessage.warning('项目或版本已变化，请重新打开方案导入')
  const src = edcSource.value
  if (!src) return ElMessage.warning('当前项目没有可导入的 EDC 方案')
  const before = { groups: assembled.value.groups, visits: assembled.value.visits }
  let groupAdded = 0
  let visitAdded = 0
  let skipped = 0
  src.groups.forEach(name => {
    if (groups.value.some(g => g.projectNo === pid() && g.version === ver() && g.name === name)) return
    groups.value.push({
      id: nextVisitConfigId(groups.value),
      projectNo: pid(),
      version: ver(),
      name,
      order: groups.value.filter(g => g.projectNo === pid() && g.version === ver()).length + 1,
      remark: 'EDC 导入'
    })
    groupAdded++
  })
  src.visits.forEach(v => {
    if (schedules.value.some(s =>
      s.projectNo === pid() && s.version === ver() && s.group === v.group && s.visit === v.visit
    )) { skipped++; return }
    schedules.value.push({
      id: nextVisitConfigId(schedules.value),
      projectNo: pid(),
      version: ver(),
      group: v.group,
      visit: v.visit,
      targetDay: v.targetDay,
      windowBefore: Number(v.windowBefore) || 0,
      windowAfter: Number(v.windowAfter) || 0,
      remark: v.remark || 'EDC 导入'
    })
    visitAdded++
  })
  logVisitAudit({
    projectNo: pid(),
    action: '方案导入（EDC）',
    target: src.name,
    detail: `新增 ${visitAdded} 条访视、${groupAdded} 个访视组，跳过 ${skipped} 条已存在`,
    operator: OPERATOR,
    role: role.value || 'CRC',
    before: `访视 ${before.visits} 条 / 组 ${before.groups} 个`,
    after: `访视 ${assembled.value.visits} 条 / 组 ${assembled.value.groups} 个`
  })
  ElMessage.success(
    `EDC 方案已导入：新增 ${visitAdded} 条访视${groupAdded ? ` / ${groupAdded} 个访视组` : ''}`
    + `${skipped ? `，跳过 ${skipped} 条已存在` : ''}`
  )
}

/** 从 HIS 导入院内执行内容：活动项（访视不存在则跳过并提示） */
function importHis() {
  if (!canImport.value) return ElMessage.warning('项目或版本已变化，请重新打开方案导入')
  const src = hisSource.value
  if (!src) return ElMessage.warning('当前项目没有可导入的 HIS 内容')
  const beforeActs = assembled.value.acts
  let added = 0
  let skipped = 0
  let orphan = 0
  src.activities.forEach(a => {
    const visitExists = schedules.value.some(s =>
      s.projectNo === pid() && s.version === ver() && s.group === a.group && s.visit === a.visit
    )
    if (!visitExists) { orphan++; return }
    if (activities.value.some(x =>
      x.projectNo === pid() && x.version === ver() && x.group === a.group && x.visit === a.visit
      && x.name === a.name && x.code === a.code
    )) { skipped++; return }
    activities.value.push({
      id: nextVisitConfigId(activities.value),
      projectNo: pid(),
      version: ver(),
      group: a.group,
      visit: a.visit,
      name: a.name,
      code: a.code,
      required: !!a.required
    })
    added++
  })
  logVisitAudit({
    projectNo: pid(),
    action: '方案内容导入（HIS）',
    target: src.name,
    detail: `新增 ${added} 个活动项，跳过 ${skipped} 条已存在${orphan ? `，${orphan} 条因访视不存在未导入` : ''}`,
    operator: OPERATOR,
    role: role.value || 'CRC',
    before: `活动项 ${beforeActs} 个`,
    after: `活动项 ${assembled.value.acts} 个`
  })
  ElMessage.success(
    `HIS 内容已导入：新增 ${added} 个活动项${skipped ? `，跳过 ${skipped} 条已存在` : ''}`
    + `${orphan ? `，${orphan} 条访视不存在` : ''}`
  )
}
</script>

<template>
  <PageFrame kind="workspace" class="vpi-page">
    <PageHeader title="方案导入 · 在 CTMS 组装"><template #back><PageBackButton @click="emit('close')">返回访视配置</PageBackButton></template></PageHeader>
    <el-alert type="info" :closable="false" show-icon class="vpi-note">
      <template #title>
        <b>EDC</b> 提供方案骨架（访视组 / 访视 / 时间窗），<b>HIS</b> 提供院内执行内容（活动项）；
        两者导入后在 CTMS 组装成完整的院内访视方案模版。建议先导 EDC、再导 HIS。
        <span class="vpi-warn">导入写入<b>当前版本</b>；如需保留在跑试验参与者的原口径，请先返回发布新版本，再向新版本导入。</span>
      </template>
    </el-alert>

    <el-tabs v-model="activeTab" class="vpi-tabs">
      <el-tab-pane label="从 EDC 导入方案" name="edc">
        <div class="vpi-bar">
          <span class="vpi-label">EDC 方案</span>
          <el-select v-model="edcSourceId" style="width:320px" placeholder="选择 EDC 方案">
            <el-option v-for="s in edcSources" :key="s.id" :label="s.name" :value="s.id" />
          </el-select>
          <el-tag size="small" effect="plain" type="success">新增 {{ edcNewCount }} 条</el-tag>
          <el-button
            type="primary"
            :icon="Download"
            style="margin-left:auto"
            :disabled="!canImport || !edcSource"
            @click="importEdc"
          >导入方案</el-button>
        </div>
        <TableScrollRegion label="EDC 访视导入预览">
        <el-table data-ctms-table-id="b7992d44-1"
          :data="edcPreview"
          border
          size="small"
          max-height="320"
          class="vpi-table"
          empty-text="当前项目没有 EDC 方案"
        >
          <el-table-column prop="group" label="访视组" width="120" />
          <el-table-column prop="visit" label="访视名称" min-width="130" />
          <el-table-column prop="targetDay" label="目标日" width="100" align="center" />
          <el-table-column label="时间窗" width="120" align="center">
            <template #default="{ row }">{{ row.windowBefore }} / {{ row.windowAfter }} 天</template>
          </el-table-column>
          <el-table-column prop="remark" label="说明" min-width="180" show-overflow-tooltip />
          <el-table-column label="状态" width="80" align="center">
            <template #default="{ row }">
              <el-tag :type="row.exists ? 'info' : 'success'" effect="plain" size="small">
                {{ row.exists ? '已存在' : '新增' }}
              </el-tag>
            </template>
          </el-table-column>
        </el-table>
        </TableScrollRegion>
      </el-tab-pane>

      <el-tab-pane label="从 HIS 导入内容" name="his">
        <div class="vpi-bar">
          <span class="vpi-label">HIS 内容</span>
          <el-select v-model="hisSourceId" style="width:320px" placeholder="选择 HIS 内容模板">
            <el-option v-for="s in hisSources" :key="s.id" :label="s.name" :value="s.id" />
          </el-select>
          <el-tag size="small" effect="plain" type="success">新增 {{ hisNewCount }} 项</el-tag>
          <el-button
            type="primary"
            :icon="Download"
            style="margin-left:auto"
            :disabled="!canImport || !hisSource"
            @click="importHis"
          >导入内容</el-button>
        </div>
        <TableScrollRegion label="HIS 访视导入预览">
        <el-table data-ctms-table-id="b7992d44-2"
          :data="hisPreview"
          border
          size="small"
          max-height="320"
          class="vpi-table"
          empty-text="当前项目没有 HIS 内容模板"
        >
          <el-table-column prop="visit" label="访视" width="150" />
          <el-table-column prop="name" label="活动名称" min-width="150" />
          <el-table-column prop="code" label="代码" width="80" />
          <el-table-column label="必做" width="70" align="center">
            <template #default="{ row }">{{ row.required ? '是' : '否' }}</template>
          </el-table-column>
          <el-table-column label="状态" width="100" align="center">
            <template #default="{ row }">
              <el-tag v-if="!row.visitExists" type="danger" effect="plain" size="small">访视不存在</el-tag>
              <el-tag v-else :type="row.exists ? 'info' : 'success'" effect="plain" size="small">
                {{ row.exists ? '已存在' : '新增' }}
              </el-tag>
            </template>
          </el-table-column>
        </el-table>
        </TableScrollRegion>
      </el-tab-pane>
    </el-tabs>

    <footer class="vpi-footer">
      <span class="vpi-assembled">
        当前版本已组装：{{ assembled.groups }} 个访视组 / {{ assembled.visits }} 条访视 / {{ assembled.acts }} 个活动项
      </span>
      <el-button type="primary" @click="emit('close')">完成</el-button>
    </footer>
  </PageFrame>
</template>

<style scoped>
.vpi-page { height: 100%; min-height: 0; overflow: auto; background: var(--ctms-page-bg); }
.vpi-footer { display: flex; align-items: center; flex-wrap: wrap; gap: 10px; margin-top: 16px; }
@media (max-width: 767px) { .vpi-bar { flex-wrap: wrap; } .vpi-bar :deep(.el-select) { max-width: 100%; } }
.vpi-note { margin-bottom: 8px; }
.vpi-note b { color: #185fa5; }
.vpi-warn { display: block; margin-top: 4px; color: #b26a00; }
.vpi-tabs :deep(.el-tabs__header) { margin-bottom: 10px; }
.vpi-bar { display: flex; align-items: center; gap: 10px; margin-bottom: 8px; }
.vpi-label { font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); color: #50505b; }
.vpi-table { margin-bottom: 4px; }
.vpi-assembled { margin-right: auto; font-size: 12px; color: #6b7785; }
</style>
