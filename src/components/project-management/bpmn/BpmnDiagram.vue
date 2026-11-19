<script setup>
import { computed } from 'vue'
import { flowableGroups } from '../../../data/flowableWorkflow.js'

/**
 * BPMN 2.0 流程图渲染器（SVG）
 *
 * 对应 Flowable 的流程图接口：
 *   GET /repository/process-definitions/{id}/diagram   → 流程定义图（PNG）
 *   GET /runtime/process-instances/{id}/diagram        → 运行实例图（PNG，含当前节点高亮）
 *
 * 生产环境应直接展示引擎返回的 PNG（本组件已支持 type='png'）；
 * 原型环境无引擎，故按节点定义在前端渲染等效 SVG，节点位置与高亮规则与 BPMN 一致。
 */
const props = defineProps({
  /** 节点定义（来自 flowableNodeConfigs） */
  nodes: { type: Array, default: () => [] },
  /** 当前活动节点 id（实例的 currentActivityId） */
  currentActivityId: { type: String, default: '' },
  /** 已完成节点 id 列表（来自 HistoricTaskInstance） */
  doneKeys: { type: Array, default: () => [] },
  /** 实例状态：RUNNING / COMPLETED */
  state: { type: String, default: '' },
  /** 结论性终止（不通过等） */
  terminated: { type: Boolean, default: false },
  /** 后端返回的图片（生产环境）：{ type:'png', data:'data:image/png;base64,...' } */
  image: { type: Object, default: null }
})

const SLOT = 92          // 每个节点占用的纵向高度
const BOX_W = 236
const BOX_H = 54
const CX = 320           // 主轴 x

const layout = computed(() => {
  const list = props.nodes || []
  return list.map((n, i) => {
    const top = 34 + i * SLOT
    const cy = top + SLOT / 2 - 6
    let status = 'pending'
    if (props.doneKeys.includes(n.id)) status = 'passed'
    else if (n.id === props.currentActivityId && props.state === 'RUNNING') status = 'current'
    // 终止：最后一个已完成节点之后不再有 current
    if (props.terminated && status === 'current') status = 'rejected'
    return { ...n, index: i, top, cy, status }
  })
})

const height = computed(() => 34 + (props.nodes?.length || 0) * SLOT + 10)

const SHAPE = {
  startEvent: 'event', endEvent: 'event',
  userTask: 'task', serviceTask: 'service',
  exclusiveGateway: 'gateway', parallelGateway: 'gateway'
}
function shapeOf(n) { return SHAPE[n.type] || 'task' }

function fillOf(s) {
  if (s === 'passed') return '#f0f9eb'
  if (s === 'current') return '#eef4ff'
  if (s === 'rejected') return '#fef0f0'
  return '#fafbfc'
}
function strokeOf(s) {
  if (s === 'passed') return '#67c23a'
  if (s === 'current') return '#2f6bed'
  if (s === 'rejected') return '#f56c6c'
  return '#d0d5dd'
}
function textOf(s) {
  if (s === 'passed') return '#0d7a54'
  if (s === 'current') return '#1e4fd0'
  if (s === 'rejected') return '#b33438'
  return '#66717c'
}
function statusText(s) {
  return { passed: '已通过', current: '进行中', rejected: '已终止', pending: '待处理' }[s] || ''
}

/** 节点副标题：候选组 / 审批人 / 类型 */
function subtitleOf(n) {
  if (n.type === 'serviceTask') return '系统自动执行'
  if (n.candidateGroups?.length) return n.candidateGroups.map(id => flowableGroups.find(group => group.id === id)?.name || '未识别角色').join(' / ')
  if (n.assignee === '${initiator}') return '申请人'
  if (n.assignee?.startsWith('${')) return '指定审批人'
  if (n.assignee) return n.assignee
  return n.type === 'userTask' ? '用户任务' : ''
}
</script>

<template>
  <div class="bpmn-wrap">
    <!-- 生产环境：直接展示引擎返回的流程图 -->
    <img v-if="image && image.type === 'png'" :src="image.data" class="bpmn-img" alt="BPMN 流程图" />

    <!-- 原型环境：按节点定义渲染等效 SVG -->
    <svg v-else :viewBox="`140 0 370 ${height}`" class="bpmn-svg" aria-hidden="true">
      <defs>
        <marker id="bpmn-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
          <path d="M 0 0 L 10 5 L 0 10 z" fill="#b9c2cc" />
        </marker>
        <marker id="bpmn-arrow-done" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
          <path d="M 0 0 L 10 5 L 0 10 z" fill="#67c23a" />
        </marker>
      </defs>

      <g v-for="(n, i) in layout" :key="n.id">
        <!-- 连线 -->
        <line
          v-if="i < layout.length - 1"
          :x1="CX" :y1="n.cy + (shapeOf(n) === 'event' ? 22 : 30)"
          :x2="CX" :y2="layout[i + 1].cy - (shapeOf(layout[i + 1]) === 'event' ? 22 : 30)"
          :stroke="n.status === 'passed' ? '#67c23a' : '#d0d5dd'"
          stroke-width="2"
          :marker-end="n.status === 'passed' ? 'url(#bpmn-arrow-done)' : 'url(#bpmn-arrow)'"
        />

        <!-- 开始 / 结束事件 -->
        <template v-if="shapeOf(n) === 'event'">
          <circle :cx="CX" :cy="n.cy" r="20" :fill="fillOf(n.status)" :stroke="strokeOf(n.status)" stroke-width="2.5" />
          <text :x="CX" :y="n.cy + 4" text-anchor="middle" :fill="textOf(n.status)" font-size="11">{{ n.type === 'startEvent' ? '起' : '止' }}</text>
          <text :x="CX + 32" :y="n.cy + 4" :fill="textOf(n.status)" font-size="12">{{ n.name }}</text>
        </template>

        <!-- 网关 -->
        <template v-else-if="shapeOf(n) === 'gateway'">
          <polygon
            :points="`${CX},${n.cy - 24} ${CX + 30},${n.cy} ${CX},${n.cy + 24} ${CX - 30},${n.cy}`"
            :fill="fillOf(n.status)" :stroke="strokeOf(n.status)" stroke-width="2"
          />
          <text :x="CX" :y="n.cy + 4" text-anchor="middle" :fill="textOf(n.status)" font-size="14">{{ n.type === 'parallelGateway' ? '+' : '×' }}</text>
          <text :x="CX + 44" :y="n.cy + 4" :fill="textOf(n.status)" font-size="12">{{ n.name }}</text>
        </template>

        <!-- 用户任务 / 服务任务 -->
        <template v-else>
          <rect
            :x="CX - BOX_W / 2" :y="n.cy - BOX_H / 2" :width="BOX_W" :height="BOX_H" rx="8"
            :fill="fillOf(n.status)" :stroke="strokeOf(n.status)" stroke-width="2"
            :stroke-dasharray="n.type === 'serviceTask' ? '5 4' : '0'"
          />
          <!-- 类型标记（左上角小图标位） -->
          <circle :cx="CX - BOX_W / 2 + 16" :cy="n.cy" r="9" :fill="strokeOf(n.status)" opacity="0.85" />
          <text :x="CX - BOX_W / 2 + 16" :y="n.cy + 3.5" text-anchor="middle" fill="#fff" font-size="9">
            {{ n.type === 'serviceTask' ? 'S' : 'U' }}
          </text>

          <text :x="CX - BOX_W / 2 + 32" :y="n.cy - 4" :fill="textOf(n.status)" font-size="12.5" font-weight="600">{{ n.name }}</text>
          <text :x="CX - BOX_W / 2 + 32" :y="n.cy + 13" fill="#8a929a" font-size="10.5">{{ subtitleOf(n) }}</text>

          <!-- 会签标记 -->
          <g v-if="n.multiInstance">
            <rect :x="CX + BOX_W / 2 - 44" :y="n.cy - 30" width="40" height="15" rx="7" fill="#e6a23c" opacity="0.9" />
            <text :x="CX + BOX_W / 2 - 24" :y="n.cy - 19" text-anchor="middle" fill="#fff" font-size="9">
              {{ n.multiInstance.type === 'parallel' ? '并行会签' : '串行会签' }}
            </text>
          </g>
        </template>

        <!-- 状态标签 -->
        <g v-if="n.status !== 'pending'">
          <rect :x="CX + BOX_W / 2 + 10" :y="n.cy - 11" width="52" height="22" rx="11" :fill="strokeOf(n.status)" opacity="0.12" />
          <text :x="CX + BOX_W / 2 + 36" :y="n.cy + 4" text-anchor="middle" :fill="textOf(n.status)" font-size="11">{{ statusText(n.status) }}</text>
        </g>

        <!-- 序号 -->
        <text :x="CX - BOX_W / 2 - 14" :y="n.cy + 4" text-anchor="end" fill="#c0c4cc" font-size="11">{{ i + 1 }}</text>
      </g>
    </svg>

    <p v-if="image?.type !== 'png' && !layout.length" class="bpmn-empty">暂无流程节点</p>
    <ol v-if="image?.type !== 'png' && layout.length" class="bpmn-accessible" aria-label="流程节点及状态">
      <li v-for="n in layout" :key="n.id">{{ n.name || '未命名节点' }}<template v-if="subtitleOf(n)">，{{ subtitleOf(n) }}</template>，{{ statusText(n.status) }}</li>
    </ol>
    <div class="bpmn-legend">
      <span><i class="lg passed"></i>已通过</span>
      <span><i class="lg current"></i>进行中</span>
      <span><i class="lg rejected"></i>已终止</span>
      <span><i class="lg pending"></i>待处理</span>
      <span class="bpmn-legend-note">U 用户任务 · S 服务任务 · 虚线框为系统自动执行</span>
    </div>
  </div>
</template>

<style scoped>
.bpmn-wrap { display: flex; flex-direction: column; gap: 10px; }
.bpmn-svg { width: 100%; max-width: 370px; height: auto; margin: 0 auto; background: #fff; border: 1px solid #e6e6e7; border-radius: 8px; }
.bpmn-accessible { position: absolute; width: 1px; height: 1px; padding: 0; margin: -1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; border: 0; }
.bpmn-empty { margin: 0; text-align: center; color: var(--el-text-color-secondary); font-size: 13px; }
.bpmn-img { width: 100%; border: 1px solid #e6e6e7; border-radius: 8px; }
.bpmn-legend { display: flex; align-items: center; gap: 14px; font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); color: #50505b; flex-wrap: wrap; }
.bpmn-legend span { display: inline-flex; align-items: center; gap: 5px; }
.lg { width: 12px; height: 12px; border-radius: 3px; border: 2px solid; display: inline-block; }
.lg.passed { background: #e6f1e4; border-color: var(--el-color-success); }
.lg.current { background: #f0f6ff; border-color: #0066f2; }
.lg.rejected { background: #f4e4e8; border-color: #a01838; }
.lg.pending { background: #f7f7f8; border-color: #d0d5dd; }
.bpmn-legend-note { margin-left: auto; color: #a0a8b4; }
</style>
