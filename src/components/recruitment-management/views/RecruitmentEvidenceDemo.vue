<script setup>
import PageBackButton from '../../common/PageBackButton.vue'
import PageFrame from '../../common/PageFrame.vue'
import DemoScopeBadge from '../../common/DemoScopeBadge.vue'
import { computed, reactive, ref } from 'vue'
import { ElMessage } from 'element-plus'
import PageHeader from '../../common/PageHeader.vue'
import { demoCases, demoProtocol, evaluateDemoCase, supplementalEvidence } from '../../../data/recruitmentEvidenceDemo.js'

const emit = defineEmits(['close'])
const selectedId = ref('DEMO-01')
const review = reactive({ supplementVisible: false, note: '', confirmed: false })
const selected = computed(() => demoCases.find(item => item.id === selectedId.value))
const outcome = computed(() => evaluateDemoCase(selected.value, selectedId.value === 'DEMO-04' && review.confirmed))
const evidenceVisible = ref(false), activeEvidence = ref(null), activeClause = ref(null)
function openEvidence(item, clause) { activeEvidence.value = item; activeClause.value = clause; evidenceVisible.value = true }
function confirmReview() {
  if (!review.note.trim()) return ElMessage.warning('请填写模拟复核说明')
  review.confirmed = true
}
function reset() { Object.assign(review, { supplementVisible: false, note: '', confirmed: false }); selectedId.value = 'DEMO-01'; evidenceVisible.value = false; activeEvidence.value = null }
const tagType = result => result === '待复核' ? 'warning' : result === '不支持该条款' ? 'danger' : 'success'
</script>

<template>
  <PageFrame kind="workspace" class="evidence-demo">
    <PageHeader title="预筛证据演示"><template #description><DemoScopeBadge label="合成案例 · 会话模拟" />合成案例 · 仅演示辅助预筛。最终入排判断由研究团队按适用方案完成。</template><template #back><PageBackButton @click="emit('close')">返回筛选工作台</PageBackButton></template>
  <template #actions><el-button @click="reset">重置演示</el-button></template></PageHeader>
    <el-alert title="本页面所有方案、案例和证据均为虚构，不读取真实病历，也不执行临床判断。" type="info" :closable="false" show-icon />
    <div class="demo-context">虚构项目 {{ demoProtocol.project }} · 方案 {{ demoProtocol.version }}</div>
    <div class="demo-layout">
      <nav class="demo-cases ctms-surface" aria-label="合成案例"><strong>合成案例</strong><el-button text v-for="item in demoCases" :key="item.id" type="button" :class="{ active: selectedId === item.id }" :aria-current="selectedId === item.id ? 'true' : undefined" @click="selectedId = item.id"><b>{{ item.id }}</b><span>{{ item.label }}</span></el-button></nav>
      <div class="demo-content">
        <div class="demo-summary ctms-surface"><div><span>当前案例 · {{ selected.id }}</span><h2>{{ selected.label }}</h2></div><el-tag :type="outcome.summary === '待复核' ? 'warning' : outcome.summary === '发现示例规则冲突' ? 'danger' : 'success'" effect="plain">{{ outcome.summary }}</el-tag></div>
        <section v-for="clause in outcome.clauses" :key="clause.clause" class="demo-clause ctms-surface">
          <div class="demo-clause-head"><div><small>{{ demoProtocol.version }} · {{ clause.clause }}</small><h3>{{ clause.text }}</h3></div><el-tag :type="tagType(clause.result)" effect="plain">{{ clause.result }}</el-tag></div>
          <p><b>取值：</b>{{ clause.value }}</p><p><b>原因：</b>{{ clause.reason }}</p>
          <p v-if="selected.id === 'DEMO-04' && clause.clause === 'EXC-01'" class="demo-missing">初始判定：待复核 · 评估记录未填写此项。</p>
          <el-button v-if="clause.evidence" link type="primary" :aria-label="`查看 ${clause.clause} 证据`" @click="openEvidence(clause.evidence, clause)">查看证据</el-button><span v-else class="demo-missing">缺少{{ clause.clause === 'INC-01' ? '检验报告中的 A 结果' : '评估记录中的 B 项' }}，无可查看的条款证据。</span>
          <div v-if="selected.id === 'DEMO-04' && clause.clause === 'EXC-01'" class="demo-review">
            <el-button v-if="!review.supplementVisible" @click="review.supplementVisible = true">模拟补充证据</el-button>
            <template v-else><p><b>补充来源：</b>{{ supplementalEvidence.id }} · {{ supplementalEvidence.type }} · {{ supplementalEvidence.date }}</p><p>{{ supplementalEvidence.excerpt }}</p><el-button link type="primary" @click="openEvidence(supplementalEvidence, clause)">查看补充证据</el-button>
              <el-input v-model="review.note" type="textarea" :rows="3" maxlength="300" show-word-limit aria-label="模拟复核说明" placeholder="填写模拟复核说明" :disabled="review.confirmed" />
              <el-button v-if="!review.confirmed" type="primary" @click="confirmReview">确认模拟复核</el-button><p v-else><b>人工已复核</b> · 复核说明：{{ review.note }}</p>
            </template>
          </div>
        </section>
      </div>
    </div>
    <el-dialog v-model="evidenceVisible" title="合成证据" width="560px" align-center><dl v-if="activeEvidence" class="demo-evidence"><div><dt>对应条款</dt><dd>{{ demoProtocol.version }} · {{ activeClause?.clause }} · {{ activeClause?.text }}</dd></div><div><dt>当前判定</dt><dd>{{ activeClause?.result }} · {{ activeClause?.value }}</dd></div><div><dt>文档编号</dt><dd>{{ activeEvidence.id }}</dd></div><div><dt>来源类型</dt><dd>{{ activeEvidence.type }}</dd></div><div><dt>记录日期</dt><dd>{{ activeEvidence.date }}</dd></div><div><dt>位置</dt><dd>{{ activeEvidence.location }}</dd></div><div><dt>原文摘录</dt><dd>{{ activeEvidence.excerpt }}</dd></div></dl><template #footer><el-button @click="evidenceVisible = false">关闭</el-button></template></el-dialog>
  </PageFrame>
</template>

<style scoped>
.evidence-demo { height: 100%; min-height: 0; overflow: auto; display: flex; flex-direction: column; gap: 16px; background: var(--ctms-page-bg); }
.demo-context { color: var(--ctms-text-2); font-size: 12px; overflow-wrap: anywhere; }
.demo-layout { display: grid; grid-template-columns: 220px minmax(0,1fr); gap: 16px; align-items: start; }
.demo-cases { display: flex; flex-direction: column; gap: 4px; padding: 12px; }.demo-cases strong { padding: 6px 8px; font-size: 13px; }.demo-cases .el-button { display: flex; flex-direction: column; gap: 3px; align-items: flex-start; border: 0; border-radius: 6px; background: transparent; padding: 10px 8px; text-align: left; cursor: pointer; color: var(--ctms-text-2); }.demo-cases .el-button.active { background: var(--ctms-primary-light); color: var(--ctms-primary); }.demo-cases .el-button:focus-visible { outline: 2px solid var(--ctms-primary); }
.demo-content { display: flex; flex-direction: column; gap: 12px; min-width: 0; }.demo-summary,.demo-clause { padding: 16px; }.demo-summary,.demo-clause-head { display: flex; justify-content: space-between; align-items: flex-start; flex-wrap: wrap; gap: 10px; }.demo-summary span,.demo-clause small { color: var(--ctms-text-2); font-size: 12px; }.demo-summary h2,.demo-clause h3 { margin: 6px 0; font-size: 16px; }.demo-clause p,.demo-review p { line-height: 1.6; overflow-wrap: anywhere; }.demo-missing { color: var(--el-color-warning-dark-2); font-size: 12px; }.demo-review { margin-top: 12px; padding-top: 12px; border-top: 1px solid var(--ctms-border); }.demo-review :deep(.el-textarea) { margin: 8px 0 12px; }.demo-evidence { display: grid; gap: 12px; }.demo-evidence dt { color: var(--ctms-text-2); font-size: 12px; }.demo-evidence dd { margin: 4px 0 0; overflow-wrap: anywhere; }
@media (max-width: 767px) {.demo-layout { grid-template-columns: 1fr; }.demo-cases { display: grid; grid-template-columns: repeat(2,minmax(0,1fr)); }.demo-cases strong { grid-column: 1 / -1; }.demo-cases .el-button { min-width: 0; overflow-wrap: anywhere; } }
</style>
