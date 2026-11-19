<script setup>
import PageFrame from '../../common/PageFrame.vue'
import PageHeader from '../../common/PageHeader.vue'
import { computed, ref, watch } from 'vue'
import { ElMessage } from 'element-plus'
import { Download } from '@element-plus/icons-vue'
import { useRoute, useRouter } from 'vue-router'
import { useVisitManagement } from '../../../composables/useVisitManagement.js'
import { useVisitRecordNavigation } from '../../../composables/useVisitRecordNavigation.js'
import { useRoleManagement } from '../../../composables/useRoleManagement.js'
import { keepItem } from '../../../composables/useMenuAccess.js'
import { visitMenuRoles } from '../../../data/sidebarMenus.js'
import { defaultRolePermissionKeys } from '../../../data/platformManagement.js'

const {
  projectVisits, complete, exportCsv, alertType, statusType, daysText, validScope
} = useVisitManagement()
const { role } = useRoleManagement()
const canEditVisit = computed(() => validScope.value && keepItem(role.value, 'visit', { key: 'timeline' }, visitMenuRoles) && (defaultRolePermissionKeys[role.value] || []).includes('visit.schedule.edit'))

/** 试验参与者列表（带汇总，供左侧选择） */
const subjects = computed(() => {
  const map = new Map()
  projectVisits.value.forEach(v => {
    if (!map.has(v.screenNo)) {
      map.set(v.screenNo, { screenNo: v.screenNo, subjectName: v.subjectName, total: 0, done: 0, risk: 0 })
    }
    const r = map.get(v.screenNo)
    r.total++
    if (v.status === '已完成') r.done++
    if (v.status !== '已完成' && v.windowStatus !== '正常') r.risk++
  })
  return [...map.values()].map(r => ({ ...r, rate: r.total ? Math.round(r.done / r.total * 100) : 0 }))
    .sort((a, b) => b.risk - a.risk || a.screenNo.localeCompare(b.screenNo))
})

/** 由其他视图跳转过来时预选的试验参与者（如从日历点「查看试验参与者轨迹」） */
const props = defineProps({
  initialScreenNo: { type: String, default: '' }
})
const route = useRoute()
const router = useRouter()
function scrollSubjects(event) {
  const distances = { ArrowRight: [160, 0], ArrowLeft: [-160, 0], ArrowDown: [0, 100], ArrowUp: [0, -100] }
  const distance = distances[event.key]
  if (!distance) return
  event.preventDefault()
  event.currentTarget.scrollBy({ left: distance[0], top: distance[1] })
}
function selectSubject(screenNo) {
  if (screenNo === activeScreenNo.value) return
  router.replace({ query: { ...route.query, visitScreenNo: screenNo } })
}

const activeScreenNo = ref(props.initialScreenNo)
watch(subjects, list => { if (!activeScreenNo.value && list.length) activeScreenNo.value = list[0].screenNo }, { immediate: true })
// 保留指定筛选号，即使当前项目中找不到，也不能继续显示先前选中的参与者。
watch(() => props.initialScreenNo, v => {
  if (v) activeScreenNo.value = v
})

const activeSubject = computed(() => subjects.value.find(s => s.screenNo === activeScreenNo.value) || null)

/** 该试验参与者的访视，按计划日期排序 —— 形成时间轴 */
const timeline = computed(() =>
  projectVisits.value
    .filter(v => v.screenNo === activeScreenNo.value)
    .slice()
    .sort((a, b) => String(a.plannedDate).localeCompare(String(b.plannedDate)))
)

const openRecord = useVisitRecordNavigation()
function doComplete(row) {
  if (!canEditVisit.value || !complete(row)) return ElMessage.warning('项目、权限或访视状态不可用')
  ElMessage.success(`${row.visitName} 已登记完成`)
}
function exportTimeline() {
  if (!timeline.value.length) return ElMessage.warning('请先选择试验参与者')
  exportCsv(
    `访视轨迹_${activeScreenNo.value}_${new Date().toISOString().slice(0, 10)}.csv`,
    ['访视组', '访视名称', '计划日期', '实际日期', '允许时间窗', '状态', '时间窗', '责任CRC', '备注'],
    timeline.value.map(r => [r.visitGroup, r.visitName, r.plannedDate, r.actualDate || '—',
      `${r.windowStart} ~ ${r.windowEnd}`, r.status, r.windowStatus, r.owner, r.remark || ''])
  )
  ElMessage.success(`已导出 ${timeline.value.length} 条访视记录（CSV）`)
}
</script>

<template>
  <PageFrame class="management-table-wrap visit-timeline-view">
    <PageHeader title="试验参与者访视时间线" />
    <div class="vt-layout">
      <!-- 左：试验参与者列表 -->
      <aside class="vt-subjects" tabindex="0" aria-label="选择试验参与者，使用方向键滚动列表" @keydown.self="scrollSubjects">
        <div class="vt-subjects-head">试验参与者（{{ subjects.length }}）</div>
        <button
          v-for="s in subjects"
          :key="s.screenNo"
          class="vt-subject"
          :class="{ active: s.screenNo === activeScreenNo }"
          :aria-pressed="s.screenNo === activeScreenNo"
          @click="selectSubject(s.screenNo)"
        >
          <div class="vt-subject-main">
            <b>{{ s.screenNo }}</b>
            <span>{{ s.subjectName }}</span>
          </div>
          <div class="vt-subject-meta">
            <span>{{ s.done }}/{{ s.total }} 次</span>
            <el-tag v-if="s.risk" type="danger" effect="plain" size="small">{{ s.risk }} 待处理</el-tag>
            <el-tag v-else type="success" effect="plain" size="small">正常</el-tag>
          </div>
        </button>
      </aside>

      <!-- 右：访视轨迹 -->
      <section class="vt-main">
        <div class="vt-main-head">
          <div>
            <strong>{{ activeSubject?.screenNo || '—' }} {{ activeSubject?.subjectName || '' }}</strong>
            <span>共 {{ timeline.length }} 次访视 · 已完成 {{ activeSubject?.done || 0 }} 次 · 完成率 {{ activeSubject?.rate || 0 }}%</span>
          </div>
          <el-button size="small" :icon="Download" :disabled="!timeline.length" @click="exportTimeline" style="margin-left:auto">导出轨迹</el-button>
        </div>

        <div class="vt-track">
          <div v-for="(v, i) in timeline" :key="v.id" class="vt-node">
            <div class="vt-rail">
              <div class="vt-dot" :class="v.status === '已完成' ? 'done' : v.windowStatus === '已超窗' ? 'danger' : v.windowStatus === '即将超窗' ? 'warn' : 'idle'"></div>
              <div v-if="i < timeline.length - 1" class="vt-line"></div>
            </div>
            <div class="vt-card">
              <div class="vt-card-head">
                <b>{{ v.visitName }}</b>
                <el-tag effect="plain" size="small" type="info">{{ v.visitGroup }}</el-tag>
                <el-tag :type="statusType(v.status)" effect="plain" size="small">{{ v.status }}</el-tag>
                <el-tag v-if="v.unplanned" type="warning" effect="plain" size="small">计划外</el-tag>
              </div>
              <div class="vt-card-body">
                <div class="vt-field"><label>计划日期</label><span>{{ v.plannedDate }}</span></div>
                <div class="vt-field"><label>实际日期</label><span>{{ v.actualDate || '—' }}</span></div>
                <div class="vt-field"><label>允许时间窗</label><span>{{ v.windowStart }} ~ {{ v.windowEnd }}</span></div>
                <div class="vt-field">
                  <label>时间窗</label>
                  <el-tag :type="alertType(v.windowStatus)" effect="plain" size="small">{{ v.windowStatus }}</el-tag>
                  <em :class="['visit-days', { danger: v.windowStatus === '已超窗', warn: v.windowStatus === '即将超窗' }]">{{ daysText(v) }}</em>
                </div>
                <div class="vt-field"><label>责任CRC</label><span>{{ v.owner }}</span></div>
                <div class="vt-field"><label>方案版本</label><span>{{ v.version }}</span></div>
              </div>
              <div v-if="v.remark" class="vt-card-note">{{ v.remark }}</div>
              <div class="vt-card-actions">
                <el-button link type="primary" :aria-label="`查看 ${v.screenNo} 的 ${v.visitName}，计划日期 ${v.plannedDate}`" @click="openRecord(v, 'view')">查看</el-button>
                <el-button v-if="canEditVisit && v.status !== '已完成'" link type="primary" :aria-label="`登记完成 ${v.screenNo} 的 ${v.visitName}，计划日期 ${v.plannedDate}`" @click="doComplete(v)">登记完成</el-button>
                <el-button v-if="canEditVisit" link type="primary" :aria-label="`修改 ${v.screenNo} 的 ${v.visitName}，计划日期 ${v.plannedDate}`" @click="openRecord(v, 'edit')">修改</el-button>
              </div>
            </div>
          </div>
          <div v-if="!timeline.length" class="vt-empty">{{ activeScreenNo && !activeSubject ? `未找到筛选号 ${activeScreenNo} 对应的访视记录` : '当前项目暂无访视记录' }}</div>
        </div>
      </section>
    </div>

  </PageFrame>
</template>

<style scoped>
.visit-timeline-view { height: 100%; min-height: 0; }
.vt-layout { display: grid; grid-template-columns: 236px minmax(0, 1fr); gap: 12px; height: 100%; min-height: 0; }

.vt-subjects {
  background: #fff; border: 1px solid #e6e6e7; border-radius: 6px;
  overflow: auto; padding: 6px;
}
.vt-subjects-head { padding: 8px 10px; font-size: 12px; color: var(--ctms-text-2); }
.vt-subjects:focus-visible { outline: 2px solid var(--ctms-primary); outline-offset: -2px; }
.vt-subject {
  width: 100%; display: flex; flex-direction: column; gap: 5px;
  padding: 9px 10px; margin-bottom: 4px; border: 1px solid transparent;
  border-radius: 5px; background: #f7f7f8; cursor: pointer; text-align: left;
  transition: all .15s;
}
.vt-subject:hover { background: #f2f6fb; }
.vt-subject.active { background: #e2edfe; border-color: #b3d8ff; }
.vt-subject-main { display: flex; align-items: baseline; gap: 8px; }
.vt-subject-main b { font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); color: #24242d; }
.vt-subject-main span { font-size: 12px; color: #6b7785; }
.vt-subject-meta { display: flex; align-items: center; gap: 8px; font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); color: var(--ctms-text-2); }

.vt-main { background: #fff; border: 1px solid #e6e6e7; border-radius: 6px; display: flex; flex-direction: column; min-height: 0; }
.vt-main-head {
  display: flex; align-items: center; gap: 10px;
  padding: 10px 13px; border-bottom: 1px solid #e6e6e7;
}
.vt-main-head strong { font-size: var(--ctms-fs-section-title); line-height: 24px; }
.vt-main-head span { display: block; margin-top: 2px; font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); color: var(--ctms-text-2); }
.vt-track { padding: 16px 18px; overflow: auto; flex: 1; min-height: 0; }

.vt-node { display: grid; grid-template-columns: 26px 1fr; gap: 12px; }
.vt-rail { display: flex; flex-direction: column; align-items: center; }
.vt-dot { width: 12px; height: 12px; border-radius: 50%; margin-top: 12px; flex: none; }
.vt-dot.done { background: var(--el-color-success); }
.vt-dot.danger { background: #a01838; }
.vt-dot.warn { background: #d69e00; }
.vt-dot.idle { background: #b4b7be; }
.vt-line { flex: 1; width: 2px; background: #e6e6e7; margin: 4px 0; }

.vt-card { border: 1px solid #e9edf2; border-radius: 6px; padding: 10px 12px; margin-bottom: 12px; background: #fcfdfe; }
.vt-card-head { display: flex; align-items: center; gap: 8px; margin-bottom: 8px; }
.vt-card-head b { font-size: 13px; color: #24242d; }
.vt-card-body { display: grid; grid-template-columns: repeat(3, 1fr); gap: 6px 14px; }
.vt-field { display: flex; align-items: center; gap: 7px; font-size: var(--ctms-fs-body); line-height: var(--ctms-lh-body); }
.vt-field label { color: var(--ctms-text-2); flex: none; }
.vt-field span { color: #3c4450; }
.vt-card-note {
  margin-top: 8px; padding: 7px 9px; border-radius: 4px;
  background: #f7f7f8; color: #6b7785; font-size: 12px; line-height: 1.6;
}
.vt-card-actions { margin-top: 8px; display: flex; gap: 4px; }
.vt-empty { padding: 40px; text-align: center; color: var(--ctms-text-2); font-size: 13px; }
.visit-days { font-style: normal; font-size: 12px; color: #50505b; }
.visit-days.warn { color: #d69e00; font-weight: 600; }
.visit-days.danger { color: #a01838; font-weight: 600; }
@media (max-width: 1100px) {
  .vt-card-body { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .vt-field { flex-wrap: wrap; }
}
@media (max-width: 767px) {
  .vt-layout { grid-template-columns: minmax(0, 1fr); grid-template-rows: auto minmax(0, 1fr); }
  .vt-subjects { display: flex; align-items: stretch; gap: 6px; overflow-x: auto; max-width: 100%; }
  .vt-subjects-head { flex: none; align-self: center; }
  .vt-subject { flex: 0 0 155px; margin: 0; }
  .vt-main { min-width: 0; }
  .vt-main-head, .vt-card-head, .vt-card-actions { flex-wrap: wrap; }
  .vt-track { padding: 12px; }
  .vt-node { grid-template-columns: 16px minmax(0, 1fr); gap: 8px; }
  .vt-card { min-width: 0; overflow-wrap: anywhere; }
  .vt-card-body { grid-template-columns: minmax(0, 1fr); }
  .vt-field { flex-wrap: wrap; }
}
</style>
