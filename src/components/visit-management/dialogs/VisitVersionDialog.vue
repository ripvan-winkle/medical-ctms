<script setup>
import PageBackButton from '../../common/PageBackButton.vue'
import PageFrame from '../../common/PageFrame.vue'
import PageHeader from '../../common/PageHeader.vue'
import TableScrollRegion from '../../common/TableScrollRegion.vue'
import { computed, reactive, ref, watch } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { useFormLeaveGuard } from '../../../composables/useFormLeaveGuard.js'
import { validateVisitVersionDraft, visitVersionSourceSnapshot } from '../../../utils/visitVersionDraft.js'
import { nextVisitConfigId } from '../../../utils/visitConfigScope.js'

const props = defineProps({
  versions: { type: Array, default: () => [] },
  groups: { type: Array, default: () => [] },
  schedules: { type: Array, default: () => [] },
  activities: { type: Array, default: () => [] },
  project: { type: Object, default: null },
  allowed: { type: Boolean, default: false }
})
const emit = defineEmits(['close', 'publish'])

const sourceVersion = ref('')
const activeTab = ref('schedule')
const form = reactive({ version: 'V2.1', remark: '' })
const draftGroups = ref([])
const draftSchedules = ref([])
const draftActivities = ref([])
const groupForm = reactive({ name: '', order: 1, remark: '' })
const scheduleForm = reactive({ group: '', visit: '', targetDay: '', windowBefore: 0, windowAfter: 0, remark: '' })
const activityForm = reactive({ group: '', visit: '', name: '', code: '', required: true })
const { markBaseline, dirty } = useFormLeaveGuard(() => ({ sourceVersion: sourceVersion.value, form, groups: draftGroups.value, schedules: draftSchedules.value, activities: draftActivities.value, groupForm, scheduleForm, activityForm }), () => true, () => {})
const projectNo = computed(() => props.project?.projectNo || '')
const openedProjectNo = projectNo.value
const sourceSnapshot = () => visitVersionSourceSnapshot(openedProjectNo, props.versions, props.groups, props.schedules, props.activities)
const openedSnapshot = sourceSnapshot()
const projectVersions = computed(() => props.versions.filter(x => x.projectNo === projectNo.value))
const currentVersion = computed(() => projectVersions.value.find(x => x.status === '当前版本')?.version || projectVersions.value[0]?.version || '')
const draftGroupOptions = computed(() => draftGroups.value.slice().sort((a,b) => a.order - b.order).map(x => x.name))
const draftVisitOptions = computed(() => draftSchedules.value.filter(x => !activityForm.group || x.group === activityForm.group).map(x => x.visit))

function cloneSource(version) {
  sourceVersion.value = version
  const clone = rows => {
    const result = []
    for (const row of rows.filter(x => x.projectNo === projectNo.value && x.version === version)) result.push({ ...row, id: nextVisitConfigId(result) })
    return result
  }
  draftGroups.value = clone(props.groups)
  draftSchedules.value = clone(props.schedules)
  draftActivities.value = clone(props.activities)
  Object.assign(groupForm, { name: '', order: draftGroups.value.length + 1, remark: '' })
  Object.assign(scheduleForm, { group: draftGroupOptions.value[0] || '', visit: '', targetDay: '', windowBefore: 0, windowAfter: 0, remark: '' })
  Object.assign(activityForm, { group: draftGroupOptions.value[0] || '', visit: '', name: '', code: '', required: true })
}

form.version = nextVersion(currentVersion.value)
cloneSource(currentVersion.value)
markBaseline()
async function changeSource(value) {
  if (value === sourceVersion.value) return
  if (dirty.value) {
    try { await ElMessageBox.confirm('切换源版本将替换当前草稿配置，是否继续？', '确认切换', { type: 'warning', confirmButtonText: '切换', cancelButtonText: '继续编辑' }) } catch { return }
  }
  cloneSource(value)
}

function nextVersion(value) {
  const match = String(value || 'V1.0').match(/V(\d+)\.(\d+)/i)
  if (!match) return 'V2.0'
  return `V${match[1]}.${Number(match[2]) + 1}`
}
function formatDate() {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`
}
function addGroup() {
  if (!groupForm.name) return
  draftGroups.value.push({ id: nextVisitConfigId(draftGroups.value), ...groupForm })
  draftGroups.value.sort((a,b) => a.order - b.order)
  Object.assign(groupForm, { name: '', order: draftGroups.value.length + 1, remark: '' })
}
function removeGroup(row) {
  draftGroups.value = draftGroups.value.filter(x => x.id !== row.id)
}
function addSchedule() {
  if (!scheduleForm.group || !scheduleForm.visit || !scheduleForm.targetDay) return
  draftSchedules.value.push({ id: nextVisitConfigId(draftSchedules.value), ...scheduleForm })
  Object.assign(scheduleForm, { group: draftGroupOptions.value[0] || '', visit: '', targetDay: '', windowBefore: 0, windowAfter: 0, remark: '' })
}
function removeSchedule(row) { draftSchedules.value = draftSchedules.value.filter(x => x.id !== row.id) }
function addActivity() {
  if (!activityForm.group || !activityForm.visit || !activityForm.name) return
  draftActivities.value.push({ id: nextVisitConfigId(draftActivities.value), ...activityForm })
  Object.assign(activityForm, { group: draftGroupOptions.value[0] || '', visit: '', name: '', code: '', required: true })
}
function removeActivity(row) { draftActivities.value = draftActivities.value.filter(x => x.id !== row.id) }
function activityNames(group, visit) {
  return draftActivities.value.filter(x => x.group === group && x.visit === visit).map(x => x.name).join('、') || '-'
}
function publish() {
  if (!props.allowed || !openedProjectNo || projectNo.value !== openedProjectNo || sourceSnapshot() !== openedSnapshot) return ElMessage.warning('项目、权限或版本配置已变化，请返回后重新打开')
  const error = validateVisitVersionDraft({ projectNo: projectNo.value, version: form.version, remark: form.remark, versions: props.versions, groups: draftGroups.value, schedules: draftSchedules.value, activities: draftActivities.value })
  if (error) return ElMessage.warning(error)
  const version = form.version.trim()
  const versions = props.versions
    .filter(x => !(x.projectNo === projectNo.value && x.version === version))
    .map(x => x.projectNo === projectNo.value && x.status === '当前版本' ? { ...x, status: '历史版本' } : { ...x })
  versions.unshift({ id: nextVisitConfigId(versions), projectNo: projectNo.value, projectName: props.project?.shortName || props.project?.name || '', version, status: '当前版本', publishedAt: formatDate(), sourceVersion: sourceVersion.value, remark: form.remark })
  const keepOld = list => list.filter(x => !(x.projectNo === projectNo.value && x.version === version)).map(x => ({ ...x }))
  const appendDraft = (existing, draft) => {
    const result = keepOld(existing)
    for (const row of draft) result.push({ ...row, id: nextVisitConfigId(result), projectNo: projectNo.value, version })
    return result
  }
  const groups = appendDraft(props.groups, draftGroups.value)
  const schedules = appendDraft(props.schedules, draftSchedules.value)
  const activities = appendDraft(props.activities, draftActivities.value)
  markBaseline()
  emit('publish', { projectNo: projectNo.value, versions, groups, schedules, activities })
  ElMessage.success(`${version} 已发布，访视组、访视节点、时间窗和活动项已形成独立版本快照`)
}
</script>

<template>
  <PageFrame kind="workspace" class="visit-version-page">
    <PageHeader title="访视版本配置"><template #back><PageBackButton @click="emit('close')">返回访视配置</PageBackButton></template></PageHeader>
    <el-alert title="版本配置采用快照机制：发布新版本时复制源版本的访视组、访视节点/时间窗和活动项，历史版本保持不变。" type="info" :closable="false" show-icon class="dialog-info-alert" />
    <div class="version-publish-row version-publish-row-v2">
      <el-select :model-value="sourceVersion" aria-label="源版本" placeholder="源版本" @change="changeSource"><el-option v-for="item in projectVersions" :key="item.version" :label="`${item.version} · ${item.status}`" :value="item.version" /></el-select>
      <el-input v-model="form.version" placeholder="新版本号" />
      <el-input v-model="form.remark" placeholder="版本修改说明" />
      <el-button type="primary" @click="publish">发布新版本</el-button>
    </div>

    <div class="version-binding-summary">
      <div><span>源版本</span><b>{{ sourceVersion || '-' }}</b></div>
      <div><span>访视组</span><b>{{ draftGroups.length }}</b></div>
      <div><span>访视节点</span><b>{{ draftSchedules.length }}</b></div>
      <div><span>活动项</span><b>{{ draftActivities.length }}</b></div>
    </div>

    <el-tabs v-model="activeTab" class="version-config-tabs">
      <el-tab-pane label="访视节点与时间窗" name="schedule">
        <div class="version-config-editor schedule-editor">
          <el-select v-model="scheduleForm.group" aria-label="节点所属访视组" placeholder="访视组"><el-option v-for="item in draftGroupOptions" :key="item" :label="item" :value="item" /></el-select>
          <el-input v-model="scheduleForm.visit" placeholder="访视名称" />
          <el-input v-model="scheduleForm.targetDay" placeholder="目标日，如 D22" />
          <label class="version-number-field"><span>允许提前（天）</span><el-input-number v-model="scheduleForm.windowBefore" aria-label="允许提前天数" :min="0" controls-position="right" /></label>
          <label class="version-number-field"><span>允许延后（天）</span><el-input-number v-model="scheduleForm.windowAfter" aria-label="允许延后天数" :min="0" controls-position="right" /></label>
          <el-input v-model="scheduleForm.remark" placeholder="说明" />
          <el-button type="primary" @click="addSchedule">新增节点</el-button>
        </div>
        <TableScrollRegion label="访视版本节点">
        <el-table data-ctms-table-id="22e62ab1-1" :data="draftSchedules" border size="small">
          <el-table-column prop="group" label="访视组" width="110" />
          <el-table-column prop="visit" label="访视名称" width="140" />
          <el-table-column prop="targetDay" label="目标日" width="90" />
          <el-table-column label="允许时间窗" width="130"><template #default="s">-{{s.row.windowBefore}} / +{{s.row.windowAfter}} 天</template></el-table-column>
          <el-table-column label="绑定活动项" min-width="240" show-overflow-tooltip><template #default="s">{{activityNames(s.row.group, s.row.visit)}}</template></el-table-column>
          <el-table-column prop="remark" label="说明" min-width="180" show-overflow-tooltip />
          <el-table-column label="操作" width="80"><template #default="s"><el-button type="primary" text   :aria-label="`删除 ${s.row.group} 的访视 ${s.row.visit}`" @click="removeSchedule(s.row)">删除</el-button></template></el-table-column>
        </el-table>
        </TableScrollRegion>
      </el-tab-pane>

      <el-tab-pane label="访视组" name="group">
        <div class="version-config-editor group-version-editor">
          <el-input v-model="groupForm.name" placeholder="访视组名称" />
          <label class="version-number-field"><span>访视组顺序</span><el-input-number v-model="groupForm.order" aria-label="访视组顺序" :min="1" controls-position="right" /></label>
          <el-input v-model="groupForm.remark" placeholder="说明" />
          <el-button type="primary" @click="addGroup">新增访视组</el-button>
        </div>
        <TableScrollRegion label="访视版本分组">
        <el-table data-ctms-table-id="22e62ab1-2" :data="draftGroups" border size="small">
          <el-table-column prop="order" label="顺序" width="80" />
          <el-table-column prop="name" label="访视组" width="160" />
          <el-table-column prop="remark" label="说明" min-width="320" />
          <el-table-column label="操作" width="80"><template #default="s"><el-button type="primary" text   :aria-label="`删除访视组 ${s.row.name}`" @click="removeGroup(s.row)">删除</el-button></template></el-table-column>
        </el-table>
        </TableScrollRegion>
      </el-tab-pane>

      <el-tab-pane label="活动项" name="activity">
        <div class="version-config-editor activity-version-editor">
          <el-select v-model="activityForm.group" aria-label="活动项所属访视组" placeholder="访视组"><el-option v-for="item in draftGroupOptions" :key="item" :label="item" :value="item" /></el-select>
          <el-select v-model="activityForm.visit" aria-label="活动项所属访视" filterable allow-create default-first-option placeholder="访视名称"><el-option v-for="item in draftVisitOptions" :key="item" :label="item" :value="item" /></el-select>
          <el-input v-model="activityForm.name" placeholder="活动项" />
          <el-input v-model="activityForm.code" placeholder="代码" />
          <el-checkbox v-model="activityForm.required">必做</el-checkbox>
          <el-button type="primary" @click="addActivity">新增活动项</el-button>
        </div>
        <TableScrollRegion label="访视版本活动项">
        <el-table data-ctms-table-id="22e62ab1-3" :data="draftActivities" border size="small">
          <el-table-column prop="group" label="访视组" width="110" />
          <el-table-column prop="visit" label="访视" width="140" />
          <el-table-column prop="name" label="活动项" min-width="220" />
          <el-table-column prop="code" label="代码" width="100" />
          <el-table-column label="必做" width="80"><template #default="s">{{s.row.required ? '是' : '否'}}</template></el-table-column>
          <el-table-column label="操作" width="80"><template #default="s"><el-button type="primary" text   :aria-label="`删除 ${s.row.group} 的 ${s.row.visit} 活动项 ${s.row.name}`" @click="removeActivity(s.row)">删除</el-button></template></el-table-column>
        </el-table>
        </TableScrollRegion>
      </el-tab-pane>

      <el-tab-pane label="版本记录" name="history">
        <TableScrollRegion label="访视版本记录">
        <el-table data-ctms-table-id="22e62ab1-4" :data="projectVersions" border size="small">
          <el-table-column prop="version" label="版本" width="90" />
          <el-table-column prop="sourceVersion" label="源版本" width="90" />
          <el-table-column prop="publishedAt" label="发布日期" width="110" />
          <el-table-column prop="status" label="状态" width="100"><template #default="scope"><el-tag :type="scope.row.status === '当前版本' ? 'success' : 'info'" effect="plain" size="small">{{ scope.row.status }}</el-tag></template></el-table-column>
          <el-table-column prop="remark" label="修改说明" min-width="300" show-overflow-tooltip />
        </el-table>
        </TableScrollRegion>
      </el-tab-pane>
    </el-tabs>
  </PageFrame>
</template>

<style scoped>
.visit-version-page { height: 100%; min-height: 0; overflow: auto; background: var(--ctms-page-bg); }
.version-number-field { display: flex; flex-direction: column; min-width: 0; gap: 3px; color: var(--ctms-text-2); font-size: 12px; }
.version-number-field :deep(.el-input-number) { width: 100%; }
@media (max-width: 1199px) { .version-publish-row, .version-config-editor { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
@media (max-width: 767px) { .version-publish-row, .version-config-editor { grid-template-columns: minmax(0, 1fr); } }
</style>
