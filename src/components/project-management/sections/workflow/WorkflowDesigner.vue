<script setup>
import { computed, ref } from 'vue'
import {
  VideoPlay, User, UserFilled, Cpu, SwitchButton, Delete, Rank, Plus, View,
  Calendar, ArrowRight, ArrowDown
} from '@element-plus/icons-vue'
import { flowableGroups, flowableGroupName } from '../../../../data/flowableWorkflow.js'
// 会议类型与「会议管理」同源：流程里的会议节点直接选这些类型 ✓
import { MEETING_TYPES } from '../../../../data/meetingManagement.js'

/**
 * 流程节点设计器（低代码拖拽，jack 2026-10-20）
 *
 * 三栏：
 *   左 = **节点类型库**（拖到中间画布 ✓）
 *   中 = **画布**（垂直流程链；节点可拖动重排 ✓）
 *   右 = **属性面板**（选中节点后配 审批人 / 角色 / 会签 / 表单 / 时限 ✓）
 *
 * ## 为什么用原生 HTML5 拖放
 * 原型只装了 vue / element-plus / vue-router，**没有拖拽库** ⇒ 不引依赖，
 * 用 `draggable` + `dragstart/dragover/drop` 就够 ✓
 *
 * ## 与 BPMN 生成器的口径（重要）
 * `buildBpmnXml` 只生成**顺序流**（按数组顺序串行连接 ✓，并行靠 multiInstance 承载 ✓），
 * 所以**类型库里只放能生成出来的 5 种** ✗ 不放网关 ✗
 *   startEvent / userTask / userTask+会签 / serviceTask / endEvent
 *
 * ## 数据
 * `nodes` 是父页面持有的工作副本。只有点击保存后才写回共享配置。
 *
 * ## 约束
 * · 开始事件固定第一、结束事件固定最后 ✓（拖不出去、删不掉 ✓）
 * · 开始 / 结束各只能一个 ✓（类型库里已有就置灰 ✓）
 */
const props = defineProps({
  nodes: { type: Array, required: true },
  /** 业务表单候选（父组件已有，直接传进来 ✓ 不重复定义 ✗） */
  formOptions: { type: Array, default: () => [] },
  formCustom: { type: String, default: '__custom__' },
  /** 处理时限候选（同上） */
  dueOptions: { type: Array, default: () => [] }
})
const emit = defineEmits(['save'])

/* ---------------- 类型库 ---------------- */
const PALETTE = [
  { kind: 'startEvent', label: '开始事件', desc: '流程起点，唯一', icon: VideoPlay },
  { kind: 'userTask', label: '用户任务', desc: '由人审批 / 处理', icon: User },
  { kind: 'countersign', label: '会签任务', desc: '多人并行或串行', icon: UserFilled },
  { kind: 'meetingTask', label: '会议任务', desc: '等某类会议召开', icon: Calendar },
  { kind: 'serviceTask', label: '服务任务', desc: '系统自动执行', icon: Cpu },
  { kind: 'endEvent', label: '结束事件', desc: '流程终点，唯一', icon: SwitchButton }
]

const hasStart = computed(() => props.nodes.some(n => n.type === 'startEvent'))
const hasEnd = computed(() => props.nodes.some(n => n.type === 'endEvent'))
function paletteDisabled(item) {
  return (item.kind === 'startEvent' && hasStart.value) || (item.kind === 'endEvent' && hasEnd.value)
}

/* ---------------- 拖拽状态 ---------------- */
const drag = ref({ kind: '', nodeType: '', fromIndex: -1 })
const overIndex = ref(-1)

/** 高级选项（节点 ID / 审批人 / 并行分组 / 备注）默认收起，避免干扰业务配置 */
const showAdvanced = ref(false)

function onPaletteDragStart(e, item) {
  if (paletteDisabled(item)) { e.preventDefault(); return }
  drag.value = { kind: 'palette', nodeType: item.kind, fromIndex: -1 }
  e.dataTransfer.effectAllowed = 'copy'
  e.dataTransfer.setData('text/plain', item.kind)
}

function onNodeDragStart(e, index) {
  const node = props.nodes[index]
  // 开始 / 结束固定位置 ⇒ 不许拖 ✗
  if (!node || node.type === 'startEvent' || node.type === 'endEvent') { e.preventDefault(); return }
  drag.value = { kind: 'node', nodeType: '', fromIndex: index }
  e.dataTransfer.effectAllowed = 'move'
  e.dataTransfer.setData('text/plain', String(index))
}

function onDragOver(index) {
  if (!drag.value.kind) return
  overIndex.value = index
}

function onDragEnd() {
  drag.value = { kind: '', nodeType: '', fromIndex: -1 }
  overIndex.value = -1
}

/** 可插入的下标范围（开始固定第一、结束固定最后 ✓） */
function clampInsert(index) {
  const n = props.nodes
  const first = n[0]?.type === 'startEvent' ? 1 : 0
  const last = n[n.length - 1]?.type === 'endEvent' ? n.length - 1 : n.length
  return Math.min(Math.max(index, first), Math.max(last, first))
}

function onDrop(index) {
  const d = drag.value
  overIndex.value = -1
  if (!d.kind) return
  if (d.kind === 'palette') insertNode(d.nodeType, index)
  else moveNode(d.fromIndex, index)
  drag.value = { kind: '', nodeType: '', fromIndex: -1 }
}

/** 拖到画布底部空白区 ⇒ 插到结束事件之前 ✓ */
function onDropTail() {
  onDrop(props.nodes.length - (hasEnd.value ? 1 : 0))
}

/* ---------------- 节点增删移 ---------------- */
let idSeq = 0
function nextId(type) {
  const base = type === 'serviceTask' ? 'service' : 'task'
  let id = ''
  do {
    idSeq += 1
    id = `${base}_${Date.now().toString(36).slice(-4)}${idSeq}`
  } while (props.nodes.some(n => n.id === id))
  return id
}

function makeNode(kind) {
  const node = {
    id: '',
    name: '',
    type: 'userTask',
    assignee: '',
    candidateGroups: [],
    candidateUsers: [],
    multiInstance: null,
    formKey: '',
    dueDate: '',
    note: ''
  }
  if (kind === 'startEvent') {
    node.type = 'startEvent'
    node.name = '开始'
    node.note = '由申请人发起流程'
  } else if (kind === 'endEvent') {
    node.type = 'endEvent'
    node.name = '结束'
    node.note = '流程结束'
  } else if (kind === 'countersign') {
    node.type = 'userTask'
    node.name = '新会签节点'
    node.assignee = '${approver}'
    node.multiInstance = {
      type: 'parallel',
      collection: '${roleMembers}',
      elementVariable: 'approver',
      completionCondition: '${nrOfCompletedInstances == nrOfInstances}'
    }
    node.note = '会签：所选角色内多人同时（或依次）审批，全部通过才流转'
  } else if (kind === 'meetingTask') {
    node.type = 'meetingTask'
    node.name = '等待会议召开'
    node.meetingType = '启动会'
    node.note = '会议任务：流程走到这里挂起，等「会议管理」里对应类型的会议**已召开**后自动流转'
  } else if (kind === 'serviceTask') {
    node.type = 'serviceTask'
    node.name = '新服务任务'
    node.delegateExpression = ''
    node.note = '服务任务：由后端自动执行'
  } else {
    node.type = 'userTask'
    node.name = '新审批节点'
  }
  node.id = nextId(node.type)
  return node
}

function insertNode(kind, index) {
  const node = makeNode(kind)
  const n = props.nodes
  if (kind === 'startEvent') {
    n.unshift(node)
    selectedIndex.value = 0
  } else if (kind === 'endEvent') {
    n.push(node)
    selectedIndex.value = n.length - 1
  } else {
    const at = clampInsert(index)
    n.splice(at, 0, node)
    selectedIndex.value = at
  }
}

function moveNode(from, to) {
  const n = props.nodes
  if (from < 0 || from >= n.length) return
  const node = n[from]
  if (!node || node.type === 'startEvent' || node.type === 'endEvent') return
  n.splice(from, 1)
  let at = to > from ? to - 1 : to
  at = clampInsert(at)
  n.splice(at, 0, node)
  selectedIndex.value = at
}

/* ---------------- 选中与属性 ---------------- */
const selectedIndex = ref(0)
const selected = computed(() => props.nodes[selectedIndex.value] || null)

/**
 * 画布列 = 把「连续且 parallelGroup 相同」的节点合成一列 ✓
 *
 * 🔴 参考图里「验收确认」那种：一条泳道内多个节点堆叠、括号相连 = **并行分支** ✓
 *    我们的数据是线性数组 ⇒ 用 `parallelGroup` 标记并行组 ✓
 *    · 有 parallelGroup 的连续节点 ⇒ 一列多行（并行 ✓）
 *    · 没有 ⇒ 一列一行（串行 ✓）
 */
const columns = computed(() => {
  const n = props.nodes
  const out = []
  for (let i = 0; i < n.length; i++) {
    const pg = String(n[i].parallelGroup || '')
    if (pg) {
      let j = i
      while (j + 1 < n.length && String(n[j + 1].parallelGroup || '') === pg) j++
      const items = []
      for (let k = i; k <= j; k++) items.push({ node: n[k], index: k })
      out.push({ key: 'pg-' + pg + '-' + i, parallel: true, items, laneName: laneOf(n[i]) + '（并行）' })
      i = j
    } else {
      out.push({ key: 'n-' + i, parallel: false, items: [{ node: n[i], index: i }], laneName: laneOf(n[i]) })
    }
  }
  return out
})


/** 泳道开关（仿钉钉/飞书：关掉就只留横向流程链 ✓） */
const showLanes = ref(true)
/** 预览模式（只读：藏起左侧类型库、属性面板与「+」✓） */
const previewMode = ref(false)

/**
 * 「+」插入位置（jack 2026-10-20）
 *
 * 🔴 **别在 `@command` 里用 v-for 的 `index` 闭包** ✗ —— 实测拿到的位置不对 ✗
 *    （7 个 el-dropdown 各带一个 handler，实测点第 2 个连接点却插到了第 1 个位置 ✗）
 * ✅ 改成：**下拉打开时把位置记到 ref** ✓，`@command` 只读 ref ✓
 */
const pendingInsertIndex = ref(-1)
function onInsertOpen(index, visible) {
  if (visible) pendingInsertIndex.value = index + 1
}
function onInsertCommand(kind) {
  const at = pendingInsertIndex.value
  pendingInsertIndex.value = -1
  if (at >= 0) insertNode(kind, at)
}


/**
 * 节点所属「泳道」= 由谁来办 ✓
 *
 * 原型口径（截图）：每列头顶显示部门/角色名。
 * 我们的数据里没有独立泳道字段 ✗ ⇒ **从节点自身推** ✓：
 *   开始 → 发起；结束 → 结束；服务任务 → 系统；
 *   否则取第一个 candidateGroups 的角色名，再退到 assignee，最后「未分配」✓
 */
function laneOf(node) {
  if (!node) return ''
  if (node.type === 'startEvent') return '发起'
  if (node.type === 'endEvent') return '结束'
  if (node.type === 'serviceTask') return '系统'
  const groups = node.candidateGroups || []
  if (groups.length) {
    const name = groupName(groups[0])
    return groups.length > 1 ? `${name} 等 ${groups.length} 方` : name
  }
  const a = String(node.assignee || '')
  if (a === '${initiator}') return '申请人'
  if (a === '${approver}') return '会签人'
  if (a) return a.replace(/^\$\{|\}$/g, '')
  return '未分配'
}

/** 圆形头像里的字：泳道名首字 ✓（没有真实头像，用首字最省事且不造数据 ✓） */
function avatarText(node) {
  const s = laneOf(node)
  return s ? s.slice(0, 1) : '?'
}

function selectNode(index) {
  selectedIndex.value = index
}

function moveSelected(direction) {
  const index = selectedIndex.value
  const neighbor = props.nodes[index + direction]
  if (!selected.value || !neighbor || ['startEvent', 'endEvent'].includes(selected.value.type) || ['startEvent', 'endEvent'].includes(neighbor.type)) return
  moveNode(index, direction < 0 ? index - 1 : index + 2)
}

function removeSelected() {
  const node = selected.value
  if (!node) return
  if (node.type === 'startEvent' || node.type === 'endEvent') return
  props.nodes.splice(selectedIndex.value, 1)
  selectedIndex.value = Math.max(0, Math.min(selectedIndex.value, props.nodes.length - 1))
}

/** 节点 ID 是否重复（BPMN 里 taskDefinitionKey 必须唯一 ✗） */
const idDuplicated = computed(() => {
  const node = selected.value
  if (!node) return false
  return props.nodes.filter(n => n.id === node.id).length > 1
})

/** 会签开关 */
const isCountersign = computed({
  get: () => !!selected.value?.multiInstance,
  set: (v) => {
    const node = selected.value
    if (!node) return
    node.multiInstance = v
      ? {
          type: 'parallel',
          collection: '${roleMembers}',
          elementVariable: 'approver',
          completionCondition: '${nrOfCompletedInstances == nrOfInstances}'
        }
      : null
  }
})

// ⚠️ flowableGroups 的元素是 `{ id, name }` ✗ **不是 `{ groupId, name }`** ✗
//    （它由 roleRows 派生，把 roleRows.groupId 改名叫 id ✓）
//    ⇒ 用错字段会让 groupOptions 全是 undefined ⇒ 泳道头显示原始 `ROLE_XXX` ✗（2026-10-20 踩 ✓）
const groupOptions = computed(() => flowableGroups.map(g => ({ value: g.id, label: g.name })))
// 角色名映射**用数据层现成的** ✓ 别在这里再实现一遍 ✗
function groupName(id) {
  return flowableGroupName(id)
}

/* ---------------- 校验 ---------------- */
const issues = computed(() => {
  const list = []
  const n = props.nodes
  if (!n.some(x => x.type === 'startEvent')) list.push('缺少开始事件')
  if (!n.some(x => x.type === 'endEvent')) list.push('缺少结束事件')
  if (n[0] && n[0].type !== 'startEvent') list.push('第一个节点应为开始事件')
  if (n.length && n[n.length - 1].type !== 'endEvent') list.push('最后一个节点应为结束事件')
  const ids = n.map(x => x.id).filter(Boolean)
  const dup = ids.filter((id, i) => ids.indexOf(id) !== i)
  if (dup.length) list.push(`节点 ID 重复：${[...new Set(dup)].join('、')}`)
  const noGroup = n.filter(x => x.type === 'userTask' && !x.assignee && !(x.candidateGroups || []).length)
  if (noGroup.length) list.push(`${noGroup.length} 个用户任务没配审批人/角色`)
  const noMeeting = n.filter(x => x.type === 'meetingTask' && !x.meetingType)
  if (noMeeting.length) list.push(`${noMeeting.length} 个会议任务没选会议类型`)
  return list
})

/**
 * 节点上的类型标签（口径对齐截图 ✓：审批 / 服务 / 开始 / 结束）
 * ⚠️ 别直接显示 BPMN 类型名（userTask）✗ —— 业务人员看不懂 ✗
 *    会签不在这里显示（用旁边单独的「并行 / 串行」标签 ✓）
 */
const typeLabel = (t) => ({
  startEvent: '开始',
  userTask: '审批',
  meetingTask: '会议',
  serviceTask: '服务',
  endEvent: '结束'
}[t] || t)
</script>

<template>
  <div class="wf-designer" :class="{ 'is-preview': previewMode }">
    <!-- ============ 左：节点类型库 ============ -->
    <aside v-if="!previewMode" class="wf-palette">
      <div class="wf-palette-title">
        <el-icon><Plus /></el-icon><span>节点类型</span>
      </div>
      <button
        v-for="item in PALETTE"
        :key="item.kind"
        type="button"
        class="wf-palette-item"
        :disabled="paletteDisabled(item)"
        :class="{ 'is-disabled': paletteDisabled(item) }"
        :draggable="!paletteDisabled(item)"
        @dragstart="onPaletteDragStart($event, item)"
        @dragend="onDragEnd"
        @click="insertNode(item.kind, nodes.length - (hasEnd ? 1 : 0))"
      >
        <el-icon class="wf-palette-icon"><component :is="item.icon" /></el-icon>
        <div class="wf-palette-text">
          <div class="wf-palette-label">{{ item.label }}</div>
          <div class="wf-palette-desc">{{ paletteDisabled(item) ? '已存在' : item.desc }}</div>
        </div>
      </button>
      <div class="wf-palette-tip">
        点击添加，或拖到右侧画布；<br />节点可拖动调整顺序。
      </div>
    </aside>

    <!-- ============ 中：画布 ============ -->
    <section class="wf-canvas" :class="{ 'is-preview': previewMode }">
      <div class="wf-canvas-head">
        <span>流程编排 · 共 {{ nodes.length }} 个节点</span>
        <div class="wf-canvas-ops">
          <el-tag v-if="issues.length" type="warning" effect="plain" size="small">
            {{ issues.length }} 项待完善
          </el-tag>
          <el-tag v-else type="success" effect="plain" size="small">配置完整 ✓</el-tag>
          <span class="wf-swimlane">
            <span class="wf-swimlane-label">泳道</span>
            <el-switch v-model="showLanes" size="small" aria-label="显示泳道" />
          </span>
          <el-button size="small" :icon="View" @click="previewMode = !previewMode">
            {{ previewMode ? '退出预览' : '流程预览' }}
          </el-button>
          <el-button v-if="!previewMode" size="small" type="primary" :icon="Rank" @click="emit('save')">
            保存配置
          </el-button>
        </div>
      </div>

      <div class="wf-lane-scroll" role="region" aria-label="流程节点画布，使用左右方向键滚动" tabindex="0"
           @keydown.left.self.prevent="$event.currentTarget.scrollBy({ left: -100 })"
           @keydown.right.self.prevent="$event.currentTarget.scrollBy({ left: 100 })">
        <div class="wf-lane-row" :class="{ 'has-lanes': showLanes }">
          <template v-for="(col, ci) in columns" :key="col.key">
            <div class="wf-lane-col" :class="{ 'is-parallel': col.parallel }">
              <div v-if="showLanes" class="wf-lane-head">{{ col.laneName }}</div>
              <div class="wf-lane-body">
                <div class="wf-branch" :class="{ 'is-parallel': col.parallel }">
                  <span v-if="col.parallel" class="wf-branch-bar"></span>
                  <div class="wf-branch-items">
                    <div
                      v-for="it in col.items"
                      :key="it.node.id + '-' + it.index"
                      class="wf-node"
                      :class="[
                        'is-' + it.node.type,
                        {
                          'is-selected': selectedIndex === it.index,
                          'is-locked': it.node.type === 'startEvent' || it.node.type === 'endEvent'
                        }
                      ]"
                      role="button" tabindex="0"
                      :aria-label="`配置节点 ${it.node.name || '未命名'}`"
                      :aria-pressed="selectedIndex === it.index"
                      :draggable="!previewMode && it.node.type !== 'startEvent' && it.node.type !== 'endEvent'"
                      @keydown.enter.prevent="selectNode(it.index)"
                      @keydown.space.prevent="selectNode(it.index)"
                      @dragstart="onNodeDragStart($event, it.index)"
                      @dragend="onDragEnd"
                      @dragover.prevent="onDragOver(it.index)"
                      @drop.prevent="onDrop(it.index)"
                      @click="selectNode(it.index)"
                    >
                      <div class="wf-avatar" :class="'is-' + it.node.type">
                        <el-icon v-if="it.node.type === 'startEvent'"><VideoPlay /></el-icon>
                        <el-icon v-else-if="it.node.type === 'endEvent'"><SwitchButton /></el-icon>
                        <el-icon v-else-if="it.node.type === 'meetingTask'"><Calendar /></el-icon>
                        <el-icon v-else-if="it.node.type === 'serviceTask'"><Cpu /></el-icon>
                        <span v-else class="wf-avatar-text">{{ avatarText(it.node) }}</span>
                      </div>
                      <div class="wf-node-name">{{ it.node.name || '未命名节点' }}</div>
                      <div class="wf-node-tags">
                        <span class="wf-type-tag" :class="'is-' + it.node.type">{{ typeLabel(it.node.type) }}</span>
                        <span v-if="it.node.multiInstance" class="wf-type-tag is-sign">
                          {{ it.node.multiInstance.type === 'parallel' ? '并行' : '串行' }}
                        </span>
                      </div>
                      <div
                        v-if="it.node.type === 'userTask' && !it.node.assignee && !(it.node.candidateGroups || []).length"
                        class="wf-node-warn"
                      >未配审批人</div>
                      <div
                        v-else-if="it.node.type === 'meetingTask' && !it.node.meetingType"
                        class="wf-node-warn"
                      >未选会议类型</div>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <div v-if="ci < columns.length - 1" class="wf-conn" :class="{ 'is-active': overIndex === col.items[col.items.length - 1].index + 1 }">
              <span class="wf-conn-line"></span>
              <el-dropdown
                v-if="!previewMode"
                trigger="click"
                placement="bottom"
                @command="onInsertCommand"
                @visible-change="(v) => onInsertOpen(col.items[col.items.length - 1].index, v)"
              >
                <button class="wf-conn-add" type="button" :aria-label="`在${col.items.map(item => item.node.name || '未命名节点').join('、')}之后添加节点`">+</button>
                <template #dropdown>
                  <el-dropdown-menu>
                    <el-dropdown-item command="userTask">用户任务</el-dropdown-item>
                    <el-dropdown-item command="countersign">会签任务</el-dropdown-item>
                    <el-dropdown-item command="meetingTask">会议任务</el-dropdown-item>
                    <el-dropdown-item command="serviceTask">服务任务</el-dropdown-item>
                  </el-dropdown-menu>
                </template>
              </el-dropdown>
            </div>
          </template>
        </div>
      </div>
    </section>

    <!-- ============ 右：属性面板 ============ -->
    <aside v-if="!previewMode" class="wf-props">
      <div class="wf-props-title">节点属性</div>
      <template v-if="selected">
        <div class="wf-props-type">
          <el-tag :type="selected.type === 'userTask' ? 'primary' : 'info'" effect="plain" size="small">
            {{ typeLabel(selected.type) }}
          </el-tag>
          <span class="wf-props-idx">第 {{ selectedIndex + 1 }} 个</span>
        </div>

        <div class="wf-field">
          <label>节点名称</label>
          <el-input v-model="selected.name" size="small" aria-label="节点名称" placeholder="如：机构办公室形式审查" />
        </div>

        <!-- 会议任务：依赖哪个类型的会议（与「会议管理」的会议类型同源） -->
        <div v-if="selected.type === 'meetingTask'" class="wf-field">
          <label>依赖的会议类型 <span class="wf-field-hint">meetingType</span></label>
          <el-select v-model="selected.meetingType" size="small" aria-label="依赖的会议类型" style="width: 100%" placeholder="选择会议类型">
            <el-option v-for="t in MEETING_TYPES" :key="t" :label="t" :value="t" />
          </el-select>
          <div class="wf-field-tip">
            流程走到这里会<b>挂起</b>；该项目在「会议管理」里对应类型的会议<b>已召开</b>后自动流转。
          </div>
        </div>

        <template v-if="selected.type === 'userTask'">
          <div class="wf-field">
            <label>审批角色 <span class="wf-field-hint">candidateGroups</span></label>
            <el-select v-model="selected.candidateGroups" multiple collapse-tags size="small" aria-label="审批角色" style="width: 100%" placeholder="选择候选角色">
              <el-option v-for="g in groupOptions" :key="g.value" :label="g.label" :value="g.value" />
            </el-select>
          </div>
          <div class="wf-field wf-field-row">
            <label>会签</label>
            <el-switch v-model="isCountersign" size="small" aria-label="会签" />
            <el-radio-group v-if="selected.multiInstance" v-model="selected.multiInstance.type" size="small" aria-label="会签方式" class="wf-radio">
              <el-radio value="parallel">并行</el-radio>
              <el-radio value="sequential">串行</el-radio>
            </el-radio-group>
          </div>
          <div class="wf-field">
            <label>业务表单 <span class="wf-field-hint">formKey</span></label>
            <el-select v-model="selected.formKey" clearable size="small" aria-label="业务表单" style="width: 100%" placeholder="不绑定">
              <el-option v-for="f in formOptions" :key="f.value" :label="f.label" :value="f.value" />
            </el-select>
          </div>
          <div class="wf-field">
            <label>处理时限 <span class="wf-field-hint">dueDate</span></label>
            <el-select v-model="selected.dueDate" clearable size="small" aria-label="处理时限" style="width: 100%" placeholder="不限">
              <el-option v-for="d in dueOptions" :key="d.value" :label="d.label" :value="d.value" />
            </el-select>
          </div>
        </template>

        <!-- 高级选项：技术字段，默认收起，避免干扰业务配置 -->
        <button type="button" class="wf-adv-toggle" :aria-expanded="showAdvanced" @click="showAdvanced = !showAdvanced">
          <el-icon class="wf-adv-arrow">
            <ArrowDown v-if="showAdvanced" />
            <ArrowRight v-else />
          </el-icon>
          <span>高级选项</span>
          <span class="wf-adv-hint">节点 ID / 审批人 / 并行分组 / 备注</span>
        </button>
        <div v-show="showAdvanced" class="wf-adv-body">
          <div class="wf-field">
            <label>节点 ID <span class="wf-field-hint">taskDefinitionKey</span></label>
            <el-input v-model="selected.id" size="small" aria-label="节点 ID" class="wf-mono" />
            <div v-if="idDuplicated" class="wf-field-error">该 ID 与其他节点重复</div>
          </div>
          <template v-if="selected.type === 'userTask'">
            <div class="wf-field">
              <label>审批人 <span class="wf-field-hint">assignee</span></label>
              <el-input v-model="selected.assignee" size="small" aria-label="审批人" placeholder="留空则按角色分配；可写 ${initiator}" />
            </div>
            <div class="wf-field">
              <label>并行分组 <span class="wf-field-hint">parallelGroup</span></label>
              <el-input
                v-model="selected.parallelGroup"
                size="small"
                aria-label="并行分组"
                placeholder="留空 = 串行；填相同值 = 并行（如 pg-review）"
              />
              <div class="wf-field-tip">
                连续节点填写相同值时会在画布上合并显示为并行分支；留空则串行。
              </div>
            </div>
          </template>
          <div class="wf-field">
            <label>备注</label>
            <el-input v-model="selected.note" type="textarea" :rows="3" size="small" aria-label="备注" />
          </div>
        </div>

        <div class="wf-props-footer">
          <el-button size="small" :disabled="['startEvent', 'endEvent'].includes(selected.type) || !nodes[selectedIndex - 1] || ['startEvent', 'endEvent'].includes(nodes[selectedIndex - 1].type)" @click="moveSelected(-1)">前移</el-button>
          <el-button size="small" :disabled="['startEvent', 'endEvent'].includes(selected.type) || !nodes[selectedIndex + 1] || ['startEvent', 'endEvent'].includes(nodes[selectedIndex + 1].type)" @click="moveSelected(1)">后移</el-button>
          <el-button
            size="small"
            type="danger"
            plain
            :icon="Delete"
            :disabled="selected.type === 'startEvent' || selected.type === 'endEvent'"
            @click="removeSelected"
          >删除该节点</el-button>
        </div>
      </template>
      <el-empty v-else description="在中间点一个节点来配置" :image-size="60" />

      <div v-if="issues.length" class="wf-issues">
        <div class="wf-issues-title">待完善</div>
        <div v-for="(i, k) in issues" :key="k" class="wf-issues-item">· {{ i }}</div>
      </div>
    </aside>
  </div>
</template>

<style scoped>
.wf-designer {
  display: grid;
  grid-template-columns: 190px minmax(0, 1fr) 300px;
  gap: 12px;
  align-items: start;
}
/* 预览模式：只留画布，占满整宽 ✓ */
.wf-designer.is-preview { grid-template-columns: minmax(0, 1fr); }

/* 左：类型库 */
.wf-palette {
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 8px;
  padding: 10px;
  background: var(--el-fill-color-blank);
}
.wf-palette-title {
  display: flex; align-items: center; gap: 6px;
  font-size: 13px; font-weight: 500; margin-bottom: 8px;
}
.wf-palette-item {
  display: flex; align-items: center; gap: 8px; width: 100%; text-align: left;
  padding: 8px; margin-bottom: 6px;
  border: 1px dashed var(--el-border-color);
  border-radius: 6px;
  cursor: grab;
  background: var(--el-bg-color);
  transition: border-color .15s, background .15s;
}
.wf-palette-item:hover { border-color: var(--el-color-primary); background: var(--el-color-primary-light-9); }
.wf-palette-item:active { cursor: grabbing; }
.wf-palette-item.is-disabled { opacity: .45; cursor: not-allowed; border-style: solid; }
.wf-palette-icon { color: var(--el-color-primary); font-size: 15px; }
.wf-palette-label { font-size: 12px; line-height: 1.3; }
.wf-palette-desc { font-size: var(--ctms-fs-aux); color: var(--el-text-color-secondary); line-height: var(--ctms-lh-aux); }
.wf-palette-tip {
  margin-top: 10px; padding-top: 8px;
  border-top: 1px dashed var(--el-border-color-lighter);
  font-size: var(--ctms-fs-aux); color: var(--el-text-color-secondary); line-height: var(--ctms-lh-aux);
}

/* 中：画布（横向泳道图 ✓ 仿钉钉/飞书审批流） */
.wf-canvas {
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 8px;
  background: var(--el-fill-color-lighter);
  min-height: 300px;
  display: flex;
  flex-direction: column;
}
.wf-canvas-head {
  display: flex; align-items: center; justify-content: space-between;
  gap: 10px; padding: 8px 12px;
  border-bottom: 1px solid var(--el-border-color-lighter);
  font-size: 13px;
  background: var(--el-bg-color);
  border-radius: 8px 8px 0 0;
}
.wf-canvas-ops { display: flex; align-items: center; gap: 10px; }
.wf-swimlane { display: flex; align-items: center; gap: 5px; }
.wf-swimlane-label { font-size: 12px; color: var(--el-text-color-secondary); }

.wf-lane-scroll { flex: 1; overflow-x: auto; overflow-y: hidden; padding: 0 4px; }
.wf-lane-scroll:focus-visible { outline: 2px solid var(--el-color-primary); outline-offset: -2px; }
.wf-lane-row {
  display: flex; align-items: stretch;
  min-height: 200px;
  width: max-content;
  padding: 0 8px;
}

.wf-lane-col {
  display: flex; flex-direction: column;
  flex: none;
  border-left: 1px solid var(--el-border-color-lighter);
}
.wf-lane-col:last-of-type { border-right: 1px solid var(--el-border-color-lighter); }
.wf-lane-head {
  padding: 6px 10px;
  font-size: 12px; color: var(--el-text-color-secondary);
  text-align: center; white-space: nowrap;
  border-bottom: 1px solid var(--el-border-color-lighter);
  background: var(--el-fill-color-blank);
  min-width: 128px;
}
.wf-lane-row:not(.has-lanes) .wf-lane-head { display: none; }
.wf-lane-body {
  flex: 1;
  display: flex; align-items: center; justify-content: center;
  padding: 18px 12px;
  min-width: 128px;
}

/* 节点 */
.wf-node {
  display: flex; flex-direction: column; align-items: center; gap: 4px;
  cursor: pointer;
  padding: 6px 4px;
  border-radius: 8px;
  transition: background .15s, box-shadow .15s;
  min-width: 104px;
}
.wf-node:hover { background: var(--el-color-primary-light-9); }
.wf-node.is-selected { background: var(--el-color-primary-light-9); box-shadow: 0 0 0 1px var(--el-color-primary-light-5); }
.wf-node.is-locked { cursor: default; }
.wf-avatar {
  width: 34px; height: 34px; border-radius: 50%;
  display: flex; align-items: center; justify-content: center;
  background: var(--el-color-primary);
  color: #fff; font-size: 13px; line-height: 1;
  flex: none;
}
.wf-avatar.is-startEvent { background: var(--el-color-primary); }
.wf-avatar.is-endEvent { background: var(--el-color-info); }
.wf-avatar.is-meetingTask { background: var(--el-color-success); }
.wf-avatar.is-serviceTask { background: var(--el-color-warning); }
.wf-avatar-text { font-size: 13px; }
.wf-node-name {
  font-size: 12px; line-height: 1.3; text-align: center;
  max-width: 112px; color: var(--el-text-color-primary);
  word-break: break-all;
}
.wf-node-tags { display: flex; align-items: center; gap: 4px; }
.wf-type-tag {
  font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux);
  padding: 0 4px; border-radius: 3px;
  color: var(--el-text-color-secondary);
  background: var(--el-fill-color);
}
.wf-type-tag.is-meetingTask { color: var(--el-color-success-dark-2); }
.wf-type-tag.is-serviceTask { color: var(--el-color-warning-dark-2); }
.wf-type-tag.is-sign { color: var(--el-color-warning-dark-2); }
.wf-node-warn { font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); color: var(--el-color-danger); }

/* 连接线 + 「+」 */
.wf-conn {
  position: relative;
  flex: none; width: 56px;
  display: flex; align-items: center; justify-content: center;
  padding-top: 0;
}
.wf-conn-line {
  position: absolute; left: 0; right: 0; top: 50%;
  height: 1px; background: var(--el-border-color);
}
.wf-conn-line::after {
  content: ''; position: absolute; right: 0; top: -3px;
  border-left: 5px solid var(--el-border-color);
  border-top: 3.5px solid transparent;
  border-bottom: 3.5px solid transparent;
}
.wf-conn-add {
  position: relative; z-index: 1;
  width: 18px; height: 18px; line-height: 1;
  border-radius: 50%;
  border: 1px solid var(--el-border-color);
  background: var(--el-bg-color);
  color: var(--el-text-color-secondary);
  font-size: 13px; cursor: pointer;
  display: flex; align-items: center; justify-content: center;
  padding: 0;
}
.wf-conn-add:hover { border-color: var(--el-color-primary); color: var(--el-color-primary); }
.wf-conn.is-active .wf-conn-line { background: var(--el-color-primary); height: 2px; }

.wf-preview-hint {
  padding: 6px 12px;
  font-size: 12px; color: var(--el-color-info);
  border-top: 1px dashed var(--el-border-color-lighter);
}

.wf-lane-col.is-parallel { background: var(--el-fill-color-blank); }
.wf-branch { display: flex; align-items: center; gap: 0; }
.wf-branch.is-parallel { position: relative; padding-left: 12px; }
.wf-branch-bar {
  position: absolute; left: 4px; top: 22px; bottom: 22px;
  width: 8px;
  border: 1px solid var(--el-border-color);
  border-right: none;
  border-radius: 4px 0 0 4px;
}
.wf-branch-items { display: flex; flex-direction: column; gap: 14px; }
.wf-branch.is-parallel .wf-branch-items { gap: 14px; }

/* 右：属性 */
/* 右：属性 */
.wf-props {
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 8px;
  padding: 10px 12px 12px;
  background: var(--el-fill-color-blank);
}
.wf-props-title { font-size: 13px; font-weight: 500; margin-bottom: 8px; }
.wf-props-type { display: flex; align-items: center; gap: 8px; margin-bottom: 10px; }
.wf-props-idx { font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); color: var(--el-text-color-secondary); }
.wf-field { margin-bottom: 10px; }
.wf-field > label {
  display: block; margin-bottom: 4px;
  font-size: 12px; color: var(--el-text-color-regular);
}
.wf-field-hint { color: var(--el-text-color-placeholder); font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); margin-left: 4px; }
.wf-field-error { margin-top: 3px; font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); color: var(--el-color-danger); }
.wf-adv-toggle {
  display: flex; align-items: center; gap: 6px; width: 100%; text-align: left;
  margin: 12px 0 0; padding: 7px 0;
  border: 0; border-top: 1px dashed var(--el-border-color-lighter); background: transparent;
  font-size: var(--ctms-fs-body);
  line-height: var(--ctms-lh-body); color: var(--el-text-color-secondary);
  cursor: pointer; user-select: none;
}
.wf-adv-toggle:hover { color: var(--el-color-primary); }
.wf-adv-toggle:focus-visible { outline: 2px solid var(--el-color-primary); outline-offset: 2px; }
.wf-adv-arrow { font-size: 12px; }
.wf-adv-hint { font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); color: var(--el-text-color-placeholder); }
.wf-adv-body { padding-top: 8px; }
.wf-field-tip { margin-top: 3px; font-size: var(--ctms-fs-aux); color: var(--el-text-color-placeholder); line-height: var(--ctms-lh-aux); }
.wf-field-row { display: flex; align-items: center; gap: 10px; }
.wf-field-row > label { margin-bottom: 0; }
.wf-radio { margin-left: auto; }
.wf-props-footer { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 12px; padding-top: 10px; border-top: 1px solid var(--el-border-color-lighter); }
.wf-props-footer :deep(.el-button + .el-button) { margin-left: 0; }
.wf-node:focus-visible { outline: 2px solid var(--el-color-primary); outline-offset: 2px; }
.wf-issues {
  margin-top: 12px; padding: 8px 10px;
  border-radius: 6px;
  background: var(--el-color-warning-light-9);
  border: 1px solid var(--el-color-warning-light-5);
}
.wf-issues-title { font-size: 12px; font-weight: 500; color: var(--el-color-warning-dark-2); margin-bottom: 4px; }
.wf-issues-item { font-size: var(--ctms-fs-aux); color: var(--el-color-warning-dark-2); line-height: var(--ctms-lh-aux); }
@media (max-width: 1650px) {
  .wf-designer { grid-template-columns: minmax(0, 1fr); }
  .wf-palette { display: flex; flex-wrap: wrap; gap: 6px; }
  .wf-palette-title, .wf-palette-tip { flex-basis: 100%; }
  .wf-palette-item { width: auto; margin: 0; }
  .wf-canvas { min-width: 0; }
}
@media (max-width: 600px) { .wf-canvas-head, .wf-canvas-ops { flex-wrap: wrap; } }
</style>
