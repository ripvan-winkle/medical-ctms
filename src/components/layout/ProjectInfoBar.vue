<script setup>
import { computed, ref, watch } from 'vue'
import { ArrowLeft, FolderOpened, Grid } from '@element-plus/icons-vue'

/**
 * 课题信息条（对齐《RP - 科研项目管理》规范）
 *
 * 位置：**主菜单下面**、二级菜单上面，只在项目工作区（/workspace/:id/*）显示。
 * 内容：标题行（返回 + 课题名 + 操作）+ 详情区（关键字段网格 + 进度 + 描述）。
 *
 * ⚠️ **返回按钮必须绑 @click** —— 上一版它是个纯 span，点击无响应，
 * 于是整条信息条被当成「失效功能」删掉了。返回项目列表由父组件 @back 事件接管。
 */
const props = defineProps({
  project: { type: Object, default: null },
  // 团队成员（发起者 / 管理者 / 参与者），由父组件按 projectNo 取好后传入
  team: { type: Array, default: () => [] },
  // 累计支出（由父组件按项目汇总，避免组件内直接依赖财务数据表）
  totalExpense: { type: Number, default: 0 }
})
const emit = defineEmits(['back'])

const STORE_KEY = 'ctms_project_info_bar_v1'

function readStore() {
  try { return JSON.parse(localStorage.getItem(STORE_KEY) || '{}') || {} } catch { return {} }
}
const store = readStore()
const mine = props.project ? (store[String(props.project.id)] || {}) : {}

const collapsed = ref(!!mine.collapsed)
const pinned = ref(!!mine.pinned)

/** 切换项目时读回该项目自己的折叠状态（各项目互不干扰） */
watch(() => props.project && props.project.id, (id) => {
  if (id === undefined || id === null) return
  const s = readStore()[String(id)] || {}
  collapsed.value = !!s.collapsed
  pinned.value = !!s.pinned
})

function persist() {
  if (!props.project) return
  const s = readStore()
  s[String(props.project.id)] = { collapsed: collapsed.value, pinned: pinned.value }
  try { localStorage.setItem(STORE_KEY, JSON.stringify(s)) } catch { /* ignore */ }
}

function toggleCollapse() {
  if (pinned.value) return
  collapsed.value = !collapsed.value
  persist()
}
function togglePin() {
  pinned.value = !pinned.value
  if (pinned.value) collapsed.value = false
  persist()
}

const p = computed(() => props.project || {})

const statusType = computed(() => {
  const s = p.value.status
  if (s === '进行中') return 'primary'
  if (s === '待审批') return 'warning'
  if (s === '已立项') return 'success'
  if (s === '已关中心' || s === '已结题') return 'info'
  return 'info'
})

const money = value => `¥${Number(value || 0).toLocaleString('zh-CN')}`
const dayText = v => (v ? String(v).slice(0, 10) : '—')

/**
 * 团队按角色归类 —— 对应规范里的「发起者 / 管理者 / 参与者」三行
 *   发起者 = 申办方/CRO 侧的项目经理；没有 PM 时退回 PI
 *   管理者 = 主要研究者 (PI)
 *   参与者 = 其余成员
 */
const teamGroups = computed(() => {
  const byRe = re => props.team.filter(m => re.test(m.role || '')).map(m => m.name)
  const pm = byRe(/项目经理 \(PM\)/)
  const pi = byRe(/主要研究者 \(PI\)/)
  const rest = props.team
    .filter(m => !/项目经理 \(PM\)|主要研究者 \(PI\)/.test(m.role || ''))
    .map(m => m.name)
  return {
    initiator: pm.length ? pm : pi,
    manager: pi,
    participants: rest
  }
})
const joinNames = list => (list && list.length ? list.join('、') : '')

/**
 * 信息区分四组（规范版式，组间用竖分隔线隔开）：
 *   ① 状态 + 计划关闭时间
 *   ② 合作方 / 资金支持 / 累计支出
 *   ③ 发起者 / 管理者 / 参与者
 *   ④ 开放时间 / 病例范围 / 课题描述
 */
const groups = computed(() => {
  const q = p.value
  const t = teamGroups.value
  const g1 = [
    { label: '状态', value: q.status, tag: true },
    { label: '计划关闭时间', value: dayText(q.closeDate) }
  ]
  const g2 = [
    { label: '合作方', value: q.cro || '自管项目' },
    { label: '资金支持', value: q.hasFunding ? '有' : '无', ok: q.hasFunding },
    { label: '累计支出', value: money(props.totalExpense) }
  ]
  const g3 = [
    { label: '发起者', value: joinNames(t.initiator) },
    { label: '管理者', value: joinNames(t.manager) },
    { label: '参与者', value: joinNames(t.participants) }
  ]
  const g4 = [
    { label: '开放时间', value: dayText(q.startupDate) },
    { label: '病例范围', value: q.department ? `${q.department}门诊` : '' },
    { label: '课题描述', value: q.name || '' }
  ]
  return [g1, g2, g3, g4]
    .map(rows => rows.filter(r => r.value !== undefined && r.value !== null && r.value !== ''))
    .filter(rows => rows.length)
})
</script>

<template>
  <section v-if="project" class="pinfo" :class="{ 'is-collapsed': collapsed }">
    <!-- 常驻的标题行：折叠后只剩它 -->
    <div class="pinfo__bar">
      <button type="button" class="pinfo__back" title="返回项目列表" @click="emit('back')">
        <el-icon><ArrowLeft /></el-icon>
      </button>
      <h2 class="pinfo__title">
        <span class="pinfo__label">课题：</span>{{ p.name || p.shortName }}
        <span v-if="p.shortName" class="pinfo__code">{{ p.shortName }}</span>
      </h2>

      <div class="pinfo__ops">
        <button
          type="button"
          class="pinfo__op"
          :class="{ 'is-on': pinned }"
          :title="pinned ? '已固定：不允许折叠' : '固定（锁定展开）'"
          @click="togglePin"
        >
          <el-icon><FolderOpened /></el-icon>
          <span>{{ pinned ? '已固定' : '固定' }}</span>
        </button>
        <button
          type="button"
          class="pinfo__op"
          :class="{ 'is-on': collapsed, 'is-disabled': pinned }"
          :title="pinned ? '已固定，先取消固定才能折叠' : collapsed ? '展开项目信息' : '折叠项目信息'"
          @click="toggleCollapse"
        >
          <el-icon :class="{ 'is-flip': collapsed }"><Grid /></el-icon>
          <span>{{ collapsed ? '展开' : '折叠' }}</span>
        </button>
      </div>
    </div>

    <!-- 详情区：折叠时隐藏 -->
    <div v-show="!collapsed" class="pinfo__body">
      <div class="pinfo__groups">
        <div v-for="(rows, gi) in groups" :key="gi" class="pinfo__group">
          <div v-for="f in rows" :key="f.label" class="pinfo__row">
            <span class="pinfo__label">{{ f.label }}</span>
            <span class="pinfo__value" :class="{ 'is-tag': f.tag, 'is-ok': f.ok }">
              <el-tag v-if="f.tag" :type="statusType" size="small" effect="plain">{{ f.value }}</el-tag>
              <template v-else>{{ f.value }}</template>
            </span>
          </div>
        </div>
      </div>

      <div class="pinfo__foot">
        <div class="pinfo__progress">
          <span class="pinfo__label">整体进度</span>
          <el-progress :percentage="Number(p.progress) || 0" :stroke-width="8" style="flex:1;max-width:280px" />
        </div>
      </div>
    </div>
  </section>
</template>

<style scoped>
.pinfo {
  background: #fff;
  border-bottom: 1px solid var(--ctms-border-light);
}
.pinfo__bar {
  display: flex;
  align-items: center;
  gap: 10px;
  height: 44px;
  /* 🔴 跟内容区用同一个令牌 ⇒ 返回箭头与下方内容左边缘对齐 */
  padding: 0 var(--ctms-pad);
}
.pinfo__back {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 24px;
  height: 24px;
  padding: 0;
  border: none;
  background: transparent;
  border-radius: var(--ctms-radius);
  color: var(--ctms-text-2);
  cursor: pointer;
}
.pinfo__back:hover { background: var(--ctms-fill-weak); color: var(--ctms-primary); }
.pinfo__title {
  margin: 0;
  font-size: var(--ctms-fs-title);
  font-weight: 600;
  color: var(--ctms-text-1);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.pinfo__label {
  font-weight: 400;
  color: var(--ctms-text-2);
}
.pinfo__code {
  margin-left: 8px;
  font-size: var(--ctms-fs-aux);
  font-weight: 400;
  color: var(--ctms-text-3);
}
.pinfo__ops {
  margin-left: auto;
  display: flex;
  align-items: center;
  gap: 6px;
  flex: 0 0 auto;
}
.pinfo__op {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  height: 26px;
  padding: 0 8px;
  border: 1px solid var(--ctms-border-light);
  border-radius: var(--ctms-radius);
  background: #fff;
  color: var(--ctms-text-2);
  font-size: var(--ctms-fs-aux);
  cursor: pointer;
  transition: color .15s, background .15s, border-color .15s;
}
.pinfo__op:hover {
  color: var(--ctms-primary);
  border-color: var(--ctms-primary-light);
  background: var(--ctms-primary-lighter);
}
.pinfo__op.is-on {
  color: var(--ctms-primary);
  border-color: var(--ctms-primary-light);
  background: var(--ctms-primary-lighter);
}
.pinfo__op.is-disabled { opacity: .55; cursor: not-allowed; }
.pinfo__op .is-flip { transform: rotate(180deg); }
.pinfo__body {
  padding: 10px var(--ctms-pad) 12px;
  border-top: 1px dashed var(--ctms-border-light);
}
/* 四组并排，组间竖分隔线（对齐规范版式） */
.pinfo__groups {
  display: flex;
  align-items: stretch;
  flex-wrap: wrap;
  gap: 0;
}
.pinfo__group {
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: 5px;
  padding: 0 20px;
  min-width: 0;
  flex: 1 1 0;
}
.pinfo__group:first-child { padding-left: 0; }
.pinfo__group:last-child { padding-right: 0; }
/* 组间竖线（用 border 而非 border-left，避免首组多一条线） */
.pinfo__group + .pinfo__group { border-left: 1px solid var(--ctms-border-light); }
.pinfo__row {
  display: flex;
  align-items: baseline;
  gap: 8px;
  min-width: 0;
  font-size: 13px;
  line-height: 1.5;
}
.pinfo__label {
  color: var(--ctms-text-3);
  flex: 0 0 auto;
  white-space: nowrap;
}
.pinfo__label::after { content: '：'; }
.pinfo__value {
  color: var(--ctms-text-1);
  font-weight: 500;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.pinfo__value.is-ok { color: #2e7d52; }
/* 发起者/管理者/参与者 三行允许换行（名单可能很长） */
.pinfo__group:nth-child(3) .pinfo__value,
.pinfo__group:nth-child(4) .pinfo__value {
  white-space: normal;
  overflow: hidden;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
}
.pinfo__foot {
  display: flex;
  align-items: center;
  gap: 18px;
  margin-top: 10px;
}
.pinfo__progress {
  display: flex;
  align-items: center;
  gap: 8px;
  flex: 0 0 auto;
}
</style>
