<script setup>
import PageFrame from '../../common/PageFrame.vue'
import PageHeader from '../../common/PageHeader.vue'
import { computed, toRef } from 'vue'
import { useSampleWorkspace } from '../../../composables/useSampleWorkspace.js'
const props = defineProps({ allowed: { type: Boolean, default: true } })
const { validScope, projectNo, records } = useSampleWorkspace(toRef(props, 'allowed'))
const counts = computed(() => {
  const rows = records.value
  return [
    { label: '样本总数', value: rows.length },
    { label: '在库', value: rows.filter(r => r.status === '在库').length },
    { label: '流转中', value: rows.filter(r => ['已出库', '运输中', '已接收'].includes(r.status)).length },
    { label: '已销毁', value: rows.filter(r => r.status === '已销毁').length },
    { label: '已返还', value: rows.filter(r => r.status === '已返还').length }
  ]
})
const types = computed(() => {
  const grouped = new Map()
  for (const row of records.value) grouped.set(row.type || '未分类', (grouped.get(row.type || '未分类') || 0) + 1)
  return [...grouped].map(([name, value]) => ({ name, value }))
})
const typeMax = computed(() => Math.max(1, ...types.value.map(type => type.value)))
</script>

<template>
  <PageFrame class="so-view">
    <PageHeader title="样本总览">
      <template v-if="validScope" #description>{{ projectNo }} · 样本状态与类型分布</template>
    </PageHeader>
    <el-alert v-if="!validScope" title="当前项目不存在、编号不唯一或无权查看样本。" type="warning" :closable="false" show-icon />
    <template v-else>
      <el-alert title="统计仅包含可通过参与者编号唯一归属当前项目的会话样本；无法归属的历史记录未计入。" type="info" :closable="false" show-icon />
      <div class="so-kpis"><div v-for="item in counts" :key="item.label" class="so-kpi"><span>{{ item.label }}</span><b>{{ item.value }}<em>管</em></b></div></div>
      <div class="so-card"><div class="so-card-head"><strong>样本类型分布</strong></div>
        <div v-if="types.length" class="so-card-body"><div v-for="item in types" :key="item.name" class="so-type-row"><span class="so-type-name">{{ item.name }}</span><div class="so-type-bar"><i :style="{ width: (item.value / typeMax * 100) + '%', background: 'var(--ctms-primary)' }"></i></div><span class="so-type-value">{{ item.value }}</span></div></div>
        <el-empty v-else description="当前项目暂无可归属的样本" />
      </div>
      <el-alert title="接入通道与合规汇总缺少项目归属，暂不展示项目统计。" type="info" :closable="false" show-icon />
    </template>
  </PageFrame>
</template>

<style scoped>
.so-view { height: 100%; min-height: 0; overflow: auto; display: flex; flex-direction: column; gap: 12px; }
.so-view > * { flex: 0 0 auto; min-width: 0; }
.so-kpis { display: grid; grid-template-columns: repeat(5, 1fr); gap: 12px; }
.so-kpi { background: #fff; border: 1px solid #e6e6e7; border-radius: 6px; padding: 12px 14px; }
.so-kpi.warn b { color: var(--ctms-warning); }
.so-kpi span { font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); color: var(--ctms-text-2); }
.so-kpi b { display: block; margin: 6px 0 3px; font-size: 23px; color: #24242d; }
.so-kpi b em { font-style: normal; font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); color: var(--ctms-text-2); margin-left: 3px; font-weight: 400; }
.so-kpi-delta { font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); color: var(--el-color-success); }
.so-kpi.warn .so-kpi-delta { color: #d69e00; }

.so-grid { display: grid; grid-template-columns: 1.4fr 1fr; gap: 12px; }
.so-card { background: #fff; border: 1px solid #e6e6e7; border-radius: 6px; overflow: hidden; }
.so-card-head { display: flex; align-items: center; gap: 9px; padding: 10px 13px; border-bottom: 1px solid #e6e6e7; }
.so-card-head strong { font-size: 13px; color: #24242d; }
.so-card-head span { font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); color: var(--ctms-text-2); margin-left: auto; }
.so-ic { color: #7c5cf0; }
.so-ic.warn { color: #d69e00; }
.so-card-body { padding: 13px; }

.so-flow-row { display: grid; grid-template-columns: 108px 1fr 62px; align-items: center; gap: 11px; margin-bottom: 9px; }
.so-flow-name { font-size: 12px; color: #50505b; text-align: right; }
.so-flow-bar { height: 24px; border-radius: 6px; background: #f1f1f2; overflow: hidden; }
.so-flow-bar i { display: flex; align-items: center; height: 100%; padding-left: 9px; border-radius: 6px; color: #fff; font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); font-weight: 600; font-style: normal; }
.so-flow-conv { font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); color: var(--ctms-text-2); }

.so-type-row { display: grid; grid-template-columns: 70px 1fr 64px; align-items: center; gap: 10px; margin-bottom: 9px; }
.so-type-name { font-size: 12px; color: #50505b; }
.so-type-bar { height: 10px; border-radius: 6px; background: #f1f1f2; overflow: hidden; }
.so-type-bar i { display: block; height: 100%; border-radius: 6px; }
.so-type-value { font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); color: var(--ctms-text-2); text-align: right; }

.so-notes { display: flex; flex-direction: column; gap: 9px; }
.so-note { display: flex; gap: 9px; padding: 10px 12px; border-radius: 6px; font-size: 12px; line-height: 1.6; }
.so-note .el-icon { margin-top: 3px; flex: 0 0 auto; }
.so-note.danger { background: #f4e4e8; color: #b33438; }
.so-note.warn { background: #fbf4e2; color: #8a6a00; }
.so-note.blue { background: #f0f6ff; color: #0066f2; }
.so-note-sub { font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); opacity: 0.85; margin-top: 2px; }
.so-note-tag { margin-left: 6px; transform: scale(0.9); }
@media (max-width: 1280px) { .so-kpis { grid-template-columns: repeat(3, minmax(0, 1fr)); } }
@media (max-width: 1100px) { .so-kpis { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
@media (max-width: 767px) { .so-kpis { grid-template-columns: repeat(2, minmax(0, 1fr)); } .so-grid { grid-template-columns: minmax(0, 1fr); } }
</style>
