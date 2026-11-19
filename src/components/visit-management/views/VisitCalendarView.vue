<script setup>
import PageFrame from '../../common/PageFrame.vue'
import PageHeader from '../../common/PageHeader.vue'
import { computed, ref } from 'vue'
import { ArrowLeft, ArrowRight } from '@element-plus/icons-vue'
import { useVisitManagement } from '../../../composables/useVisitManagement.js'
import { useVisitRecordNavigation } from '../../../composables/useVisitRecordNavigation.js'
import { calendarPeriodVisits, calendarWeekdays, shiftCalendarAnchor } from '../../../utils/visitCalendarDates.js'
import { useRoleManagement } from '../../../composables/useRoleManagement.js'
import { useRoleListState } from '../../../composables/useRoleListState.js'
import { useWorkspaceProject } from '../../../composables/useWorkspaceProject.js'
import { currentAccount } from '../../../data/platformManagement.js'

const { projectVisits, daysText } = useVisitManagement()

/* 日历与其他访视入口使用同一详情路由。 */
const openRecord = useVisitRecordNavigation()
function openDetail(row) { openRecord(row) }

/* ---------------- 方案访视阶段 ---------------- */
/**
 * 方案定义的访视阶段，按流程先后排列。
 * 访视记录里的 visitGroup 就是它 —— 之前只用于详情展示，没有用起来做筛选与分组。
 */
const STAGE_ORDER = ['筛选/基线', '治疗期', '随访期', '结束期']
const STAGE_META = {
  '筛选/基线': { color: '#0065f2', short: '筛选/基线' },
  '治疗期': { color: '#67c23a', short: '治疗期' },
  '随访期': { color: '#e6a23c', short: '随访期' },
  '结束期': { color: '#909399', short: '结束期' }
}
const stageColor = g => (STAGE_META[g] || {}).color || '#0065f2'

/** 当前选中的访视阶段（'' = 全部） */
const stageFilter = ref('')

/* ---------------- 视图状态 ---------------- */
/** 参考起点固定为 2026-09-01，保证演示结果稳定 */
const anchor = ref(new Date('2026-09-01T00:00:00'))
const viewMode = ref('week')   // week | month | stage（阶段泳道）
const ownerFilter = ref('')
const expandedCells = ref(new Set())
const { role } = useRoleManagement()
const { projectId } = useWorkspaceProject()
useRoleListState(role, computed(() => JSON.stringify([currentAccount, String(projectId.value || ''), 'visit-calendar'])), {
  anchor, viewMode, ownerFilter, stageFilter, expandedCells
})
const cellKey = (mode, date, group = '') => JSON.stringify([mode, ymd(date), group])
function toggleCell(key) {
  const next = new Set(expandedCells.value)
  if (next.has(key)) next.delete(key)
  else next.add(key)
  expandedCells.value = next
}

const owners = computed(() => [...new Set(projectVisits.value.map(v => v.owner).filter(Boolean))])

/** 责任人筛选后的集合（阶段数量统计与日历保持同一口径） */
const ownerScoped = computed(() =>
  projectVisits.value.filter(v => !ownerFilter.value || v.owner === ownerFilter.value)
)

/** 各访视阶段的数量 */
const stageCounts = computed(() => {
  const c = {}
  ownerScoped.value.forEach(v => { c[v.visitGroup] = (c[v.visitGroup] || 0) + 1 })
  return c
})

/** 责任人 + 阶段双重筛选后的集合 */
const scoped = computed(() =>
  ownerScoped.value.filter(v => !stageFilter.value || v.visitGroup === stageFilter.value)
)

function ymd(d) {
  const x = new Date(d)
  return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`
}

/** 生成日历格：周/阶段视图 7 天，月视图补齐前后整周 */
const cells = computed(() => {
  const d = new Date(anchor.value)
  if (viewMode.value !== 'month') {
    return Array.from({ length: 7 }, (_, i) => {
      const x = new Date(d); x.setDate(d.getDate() + i); return x
    })
  }
  const first = new Date(d.getFullYear(), d.getMonth(), 1)
  const start = new Date(first)
  start.setDate(first.getDate() - first.getDay())   // 回退到周日
  return Array.from({ length: 42 }, (_, i) => {
    const x = new Date(start); x.setDate(start.getDate() + i); return x
  })
})

const byDate = computed(() => {
  const map = {}
  scoped.value.forEach(v => {
    ;(map[v.plannedDate] ||= []).push(v)
  })
  return map
})
const periodVisits = computed(() => calendarPeriodVisits(scoped.value, viewMode.value, anchor.value, cells.value))

/**
 * 阶段泳道：每行一个访视阶段，横向是当前周内 7 天。
 * 这是「按项目方案访视阶段查看试验参与者访视日历」最直观的呈现 ——
 * 一眼看出各阶段的访视密度与分布，而不只是混在一起的一堆条目。
 */
const stageLanes = computed(() => {
  const days = cells.value
  return STAGE_ORDER.map(g => ({
    group: g,
    short: STAGE_META[g] ? STAGE_META[g].short : g,
    color: stageColor(g),
    total: periodVisits.value.filter(v => v.visitGroup === g).length,
    cells: days.map(c => (byDate.value[ymd(c)] || []).filter(v => v.visitGroup === g))
  }))
})

const rangeText = computed(() => {
  const c = cells.value
  if (!c.length) return ''
  const a = c[0], b = c[c.length - 1]
  return viewMode.value === 'month'
    ? `${anchor.value.getFullYear()} 年 ${anchor.value.getMonth() + 1} 月`
    : `${ymd(a)} ~ ${ymd(b)}`
})

function shift(step) {
  anchor.value = shiftCalendarAnchor(anchor.value, viewMode.value, step)
}
function goToday() { anchor.value = new Date('2026-09-01T00:00:00') }

const today = '2026-09-03'
const weekDays = computed(() => calendarWeekdays(cells.value))
</script>

<template>
  <PageFrame class="management-table-wrap visit-calendar-view">
    <PageHeader title="试验参与者访视日历" />
    <div class="project-table-toolbar visit-toolbar">
      <div class="project-table-toolbar-left">
        <span>{{ rangeText }} · {{ viewMode === 'month' ? '本月' : '本时段' }} {{ periodVisits.length }} 次访视</span>
      </div>
      <div class="project-table-toolbar-right wrap-actions">
        <el-radio-group v-model="viewMode" size="small" aria-label="日历视图">
          <el-radio-button value="week">周</el-radio-button>
          <el-radio-button value="month">月</el-radio-button>
          <el-radio-button value="stage">按访视阶段</el-radio-button>
        </el-radio-group>
        <el-select v-model="ownerFilter" clearable placeholder="责任CRC" class="management-select">
          <el-option v-for="o in owners" :key="o" :label="o" :value="o" />
        </el-select>
        <el-button :icon="ArrowLeft" aria-label="上一时段" @click="shift(-1)" />
        <el-button @click="goToday">回到演示周</el-button>
        <el-button :icon="ArrowRight" aria-label="下一时段" @click="shift(1)" />
      </div>
    </div>

    <!-- ① 访视阶段筛选条：按项目方案访视阶段查看 -->
    <div class="vc-stages">
      <span class="vc-stages-hint">全部日期：</span>
      <button class="vc-stage-chip" :class="{ on: stageFilter === '' }" :aria-pressed="stageFilter === ''" @click="stageFilter = ''">
        全部
        <em>{{ ownerScoped.length }}</em>
      </button>
      <button
        v-for="g in STAGE_ORDER"
        :key="g"
        class="vc-stage-chip"
        :aria-pressed="stageFilter === g"
        :class="{ on: stageFilter === g }"
        :style="stageFilter === g ? { borderColor: stageColor(g), background: '#fff' } : {}"
        @click="stageFilter = stageFilter === g ? '' : g"
      >
        <i :style="{ background: stageColor(g) }"></i>
        {{ g }}
        <em>{{ stageCounts[g] || 0 }}</em>
      </button>
      <span v-if="stageFilter" class="vc-stages-hint">
        已按「{{ stageFilter }}」筛选 · 共 {{ scoped.length }} 次访视
        <el-button link type="primary" size="small" @click="stageFilter = ''">显示全部</el-button>
      </span>
    </div>

    <!-- ② 阶段泳道视图 -->
    <div v-if="viewMode === 'stage'" class="vc-calendar-scroll" role="region" tabindex="0" aria-label="访视阶段日历，左右滚动查看更多日期" @keydown.left.self.prevent="$event.currentTarget.scrollBy({ left: -100 })" @keydown.right.self.prevent="$event.currentTarget.scrollBy({ left: 100 })">
    <div class="vc-lanes">
      <div class="vc-lane vc-lane-head">
        <div class="vc-lane-label">访视阶段</div>
        <div v-for="(d, i) in weekDays" :key="'h' + i" class="vc-lane-day">{{ d }}</div>
      </div>
      <div v-for="row in stageLanes" :key="row.group" class="vc-lane" :class="{ dim: stageFilter && stageFilter !== row.group }">
        <div class="vc-lane-label" :style="{ borderLeftColor: row.color }">
          <b>{{ row.short }}</b>
          <span>{{ row.total }} 次</span>
        </div>
        <div
          v-for="(items, i) in row.cells"
          :key="i"
          class="vc-lane-cell"
          :class="{ today: ymd(cells[i]) === today }"
        >
          <div class="vc-lane-date">{{ cells[i].getDate() }}</div>
          <button
            v-for="v in (expandedCells.has(cellKey('stage', cells[i], row.group)) ? items : items.slice(0, 4))"
            :key="v.id"
            class="vc-item"
            :class="v.windowStatus === '已超窗' ? 'danger' : v.windowStatus === '即将超窗' ? 'warn' : ''"
            :title="`${v.screenNo} ${v.visitName} · ${v.visitGroup} · ${v.status} · ${daysText(v)}（点击查看详情）`"
            :aria-label="`${v.plannedDate || '日期未知'}，${v.screenNo || '参与者未知'}，${v.visitName || '访视未知'}，${v.visitGroup || '阶段未知'}，${v.status || '状态未知'}，${v.windowStatus || '窗口状态未知'}，查看访视详情`"
            @click="openDetail(v)"
          >
            <b>{{ v.screenNo }}</b>
            <span>{{ v.visitName }}</span>
          </button>
          <button v-if="items.length > 4" type="button" class="vc-more" :aria-expanded="expandedCells.has(cellKey('stage', cells[i], row.group))" @click="toggleCell(cellKey('stage', cells[i], row.group))">{{ expandedCells.has(cellKey('stage', cells[i], row.group)) ? '收起' : `还有 ${items.length - 4} 条` }}</button>
        </div>
      </div>
    </div>
    </div>

    <!-- ③ 周 / 月视图 -->
    <div v-else class="vc-calendar-scroll" role="region" tabindex="0" aria-label="访视日历，左右滚动查看更多日期" @keydown.left.self.prevent="$event.currentTarget.scrollBy({ left: -100 })" @keydown.right.self.prevent="$event.currentTarget.scrollBy({ left: 100 })">
    <div class="vc-grid" :class="{ month: viewMode === 'month' }">
      <div v-for="(d, i) in weekDays" :key="'h' + i" class="vc-head">{{ d }}</div>
      <div
        v-for="(c, i) in cells"
        :key="i"
        class="vc-cell"
        :class="{ today: ymd(c) === today, dim: viewMode === 'month' && c.getMonth() !== anchor.getMonth() }"
      >
        <div class="vc-date">{{ c.getDate() }}</div>
        <div class="vc-items">
          <button
            v-for="v in (expandedCells.has(cellKey(viewMode, c)) ? (byDate[ymd(c)] || []) : (byDate[ymd(c)] || []).slice(0, viewMode === 'month' ? 3 : 12))"
            :key="v.id"
            class="vc-item"
            :class="v.windowStatus === '已超窗' ? 'danger' : v.windowStatus === '即将超窗' ? 'warn' : ''"
            :title="`${v.screenNo} ${v.visitName} · ${v.visitGroup} · ${v.status} · ${daysText(v)}（点击查看详情）`"
            :aria-label="`${v.plannedDate || '日期未知'}，${v.screenNo || '参与者未知'}，${v.visitName || '访视未知'}，${v.visitGroup || '阶段未知'}，${v.status || '状态未知'}，${v.windowStatus || '窗口状态未知'}，查看访视详情`"
            @click="openDetail(v)"
          >
            <b>{{ v.screenNo }}</b>
            <span>{{ v.visitName }}</span>
            <i class="vc-stage-dot" :style="{ background: stageColor(v.visitGroup) }" :title="v.visitGroup"></i>
          </button>
          <button v-if="(byDate[ymd(c)] || []).length > (viewMode === 'month' ? 3 : 12)" type="button" class="vc-more" :aria-expanded="expandedCells.has(cellKey(viewMode, c))" @click="toggleCell(cellKey(viewMode, c))">
            {{ expandedCells.has(cellKey(viewMode, c)) ? '收起' : `还有 ${(byDate[ymd(c)] || []).length - (viewMode === 'month' ? 3 : 12)} 条` }}
          </button>
        </div>
      </div>
    </div>
    </div>

    <div class="vc-legend">
      <span class="vc-dot normal"></span>正常
      <span class="vc-dot warn"></span>即将超窗
      <span class="vc-dot danger"></span>已超窗
      <span class="vc-sep"></span>
      <template v-for="g in STAGE_ORDER" :key="g">
        <span class="vc-dot" :style="{ background: stageColor(g) }"></span>{{ g }}
      </template>
      <span class="vc-legend-hint">条目右上角的色点表示访视阶段；点击可查看访视详情</span>
    </div>

    <!-- 访视详情：查看 + 跳转到轨迹/计划 -->



  </PageFrame>
</template>

<style scoped>
.visit-calendar-view { display: flex; flex-direction: column; gap: 10px; }
@media (max-width: 767px) { .visit-calendar-view .project-table-toolbar-left { height: auto; min-width: 0; flex: 1 1 100%; flex-wrap: wrap; white-space: normal; gap: 2px 10px; } }
.vc-calendar-scroll { max-width: 100%; overflow-x: auto; }
.vc-lanes, .vc-grid { min-width: 840px; }

/* ---------- 访视阶段筛选条 ---------- */
.vc-stages {
  display: flex; align-items: center; gap: 8px; flex-wrap: wrap;
  padding: 10px 12px; background: #fff; border: 1px solid #e6e6e7; border-radius: 6px;
}
.vc-stage-chip {
  display: inline-flex; align-items: center; gap: 6px;
  padding: 6px 12px; border-radius: 16px; cursor: pointer;
  background: #f7f7f8; border: 1px solid #e6e6e7;
  font-size: var(--ctms-fs-aux); color: #50505b; transition: all .15s;
}
.vc-stage-chip:hover { border-color: #b8cdf5; }
.vc-stage-chip.on { color: #1d64b8; font-weight: 600; border-color: #0066f2; background: #fff; }
.vc-stage-chip i { width: 8px; height: 8px; border-radius: 50%; flex: 0 0 auto; }
.vc-stage-chip em { font-style: normal; font-size: var(--ctms-fs-aux); color: var(--ctms-text-2); }
.vc-stage-chip.on em { color: #1d64b8; }
.vc-stages-hint { margin-left: auto; font-size: 12px; color: var(--ctms-text-2); }

/* ---------- 阶段泳道 ---------- */
.vc-lanes { display: flex; flex-direction: column; gap: 1px; background: #e6e6e7; border: 1px solid #e6e6e7; border-radius: 6px; overflow: hidden; }
.vc-lane { display: grid; grid-template-columns: 132px repeat(7, 1fr); gap: 1px; background: #e6e6e7; }
.vc-lane.dim { opacity: .45; }
.vc-lane-head { background: #f7f7f8; }
.vc-lane-head .vc-lane-label, .vc-lane-head .vc-lane-day {
  background: #f7f7f8; padding: 7px 0; text-align: center;
  font-size: 12px; color: #50505b; font-weight: 600;
}
.vc-lane-label {
  background: #fff; padding: 8px 10px; border-left: 3px solid #0066f2;
  display: flex; flex-direction: column; gap: 2px; justify-content: center;
}
.vc-lane-label b { font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); color: #24242d; }
.vc-lane-label span { font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); color: var(--ctms-text-2); }
.vc-lane-cell {
  background: #fff; min-height: 78px; padding: 5px 6px;
  display: flex; flex-direction: column; gap: 3px;
}
.vc-lane-cell.today { background: #f0f7ff; }
.vc-lane-date { font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); color: var(--ctms-text-2); font-weight: 600; }

/* ---------- 周 / 月视图 ---------- */
.vc-grid {
  display: grid; grid-template-columns: repeat(7, 1fr);
  gap: 1px; background: #e6e6e7; border: 1px solid #e6e6e7; border-radius: 6px; overflow: hidden;
}
.vc-head {
  background: #f7f7f8; padding: 7px 0; text-align: center;
  font-size: 12px; color: #50505b; font-weight: 600;
}
.vc-cell {
  background: #fff; min-height: 148px; padding: 6px 7px;
  display: flex; flex-direction: column; gap: 4px;
}
.vc-grid.month .vc-cell { min-height: 104px; }
.vc-cell.dim { background: #f7f7f8; }
.vc-cell.today { background: #f0f7ff; box-shadow: inset 0 0 0 2px #0066f2; }
.vc-date { font-size: 12px; color: #50505b; font-weight: 600; }
.vc-cell.today .vc-date { color: #1d64b8; }
.vc-items { display: flex; flex-direction: column; gap: 3px; }
.vc-item {
  position: relative;
  display: flex; flex-direction: column; gap: 0;
  width: 100%; text-align: left;
  padding: 3px 6px; border-radius: 3px; font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux);
  background: #f0f6ff; border: none; border-left: 3px solid #0066f2;
  cursor: pointer; transition: box-shadow .15s, transform .1s;
}
.vc-item:hover { box-shadow: 0 0 0 2px #b3d8ff; }
.vc-item:active { transform: scale(0.98); }
.vc-legend-hint { margin-left: auto; font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); color: var(--ctms-text-2); }
.vc-detail-head { display: flex; align-items: center; gap: 8px; margin-bottom: 12px; }
.vc-detail-head b { font-size: 14px; color: #24242d; }
.vc-detail-desc :deep(.el-descriptions__label) { width: 92px; }
.vc-item b { font-weight: 600; color: #24242d; }
.vc-item span { color: #6b7785; }
.vc-item.warn { background: #fbf4e2; border-left-color: #d69e00; }
.vc-item.danger { background: #f4e4e8; border-left-color: #a01838; }
.vc-stage-dot {
  position: absolute; right: 4px; top: 4px;
  width: 6px; height: 6px; border-radius: 50%;
}
.vc-more { align-self: flex-start; padding: 3px 4px; border: 0; background: transparent; font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); color: var(--ctms-primary, #0066f2); cursor: pointer; }
.vc-more:focus-visible { outline: 2px solid currentColor; outline-offset: 1px; }
.vc-legend { display: flex; align-items: center; gap: 6px; font-size: 12px; color: #6b7785; flex-wrap: wrap; }
.vc-dot { width: 9px; height: 9px; border-radius: 2px; display: inline-block; margin-left: 10px; }
.vc-dot:first-child { margin-left: 0; }
.vc-dot.normal { background: #0066f2; }
.vc-dot.warn { background: #d69e00; }
.vc-dot.danger { background: #a01838; }
.vc-sep { width: 1px; height: 12px; background: #e6e6e7; margin: 0 4px; }
</style>
