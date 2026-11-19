<script setup>
import PageFrame from '../../common/PageFrame.vue'
import PageHeader from '../../common/PageHeader.vue'
import { ref } from 'vue'
import { ElMessage } from 'element-plus'
import { MagicStick, InfoFilled, Warning } from '@element-plus/icons-vue'
import { AI_PIPELINE, AI_ENGINE_KPIS, AI_ENGINE_LOGS, AI_MODEL_INFO } from '../../../data/recruitmentAi.js'

/** 模型特征权重（全局，模型层 —— 与「纳排标准维护」里的标准级权重不是一回事） */
const weights = ref([
  { key: 'gene', label: '基因 / 分子', value: 85 },
  { key: 'path', label: '病理分型', value: 72 },
  { key: 'line', label: '治疗线数', value: 66 },
  { key: 'lab', label: '实验室指标', value: 58 },
  { key: 'ps', label: '体力状态', value: 45 }
])

function saveWeights() {
  ElMessage.info('仅调整本页示例控件，未保存、运行模型或写入日志')
}
</script>

<template>
  <PageFrame class="engine-view">
    <PageHeader title="预筛引擎" />
    <el-alert title="静态合成演示：未连接真实病历或模型，指标和日志均非实测。" type="info" :closable="false" show-icon />
    <!-- 流水线 -->
    <div class="engine-card">
      <div class="engine-card-head">
        <el-icon class="engine-icon"><MagicStick /></el-icon>
        <strong>匹配引擎流水线</strong>
        <el-tag size="small" effect="plain" class="engine-model">示例配置</el-tag>
      </div>
      <div class="engine-card-body">
        <div class="engine-pipeline">
          <div v-for="(step, index) in AI_PIPELINE" :key="index" class="engine-step" :class="{ on: index === 1 || index === 2 }">
            <span class="engine-step-index">{{ index + 1 }}</span>
            <div class="engine-step-body">
              <b>{{ step.title }}</b>
              <span>{{ step.desc }}</span>
            </div>
          </div>
        </div>
      </div>
    </div>

    <div class="engine-grid">
      <!-- 引擎指标 -->
      <div class="engine-card">
        <div class="engine-card-head"><strong>示例指标</strong><span>虚构数据 · 非实测</span></div>
        <div class="engine-card-body">
          <div class="engine-kpis">
            <div v-for="k in AI_ENGINE_KPIS" :key="k.label" class="engine-kpi">
              <span>{{ k.label }}</span>
              <b>{{ k.value }}<em>{{ k.unit }}</em></b>
            </div>
          </div>
        </div>
      </div>

      <!-- 模型特征权重 -->
      <div class="engine-card">
        <div class="engine-card-head"><strong>示例特征权重</strong><span>仅本页示意</span></div>
        <div class="engine-card-body engine-weights">
          <div v-for="w in weights" :key="w.key" class="engine-weight-row">
            <span class="engine-weight-label">{{ w.label }}</span>
            <el-slider v-model="w.value" :min="0" :max="100" class="engine-weight-slider" />
            <b>{{ w.value }}</b>
          </div>
          <div class="engine-note blue">
            <el-icon><InfoFilled /></el-icon>
            <div>这里的数字仅为演示控件，不代表已部署模型或实际项目权重。</div>
          </div>
          <div class="engine-note warn">
            <el-icon><Warning /></el-icon>
            <div>修改只影响本页显示，不会运行匹配或写入审计日志。</div>
          </div>
          <el-button type="primary" size="small" class="engine-save" @click="saveWeights">说明示例控件</el-button>
        </div>
      </div>
    </div>

    <!-- 运行日志 -->
    <div class="engine-card">
      <div class="engine-card-head">
        <strong>示例日志</strong>
        <el-tag type="success" effect="plain" size="small" class="engine-live">虚构示例</el-tag>
      </div>
      <div class="engine-card-body">
        <div class="engine-log">
          <div v-for="(line, index) in AI_ENGINE_LOGS" :key="index">{{ line }}</div>
        </div>
      </div>
    </div>
  </PageFrame>
</template>

<style scoped>
.engine-view { height: 100%; min-height: 0; overflow: auto; display: flex; flex-direction: column; gap: 12px; }
.engine-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; align-items: start; }
.engine-card { background: #fff; border: 1px solid #e6e6e7; border-radius: 6px; overflow: hidden; }
.engine-card-head { display: flex; align-items: center; gap: 9px; padding: 10px 13px; border-bottom: 1px solid #e6e6e7; }
.engine-card-head strong { font-size: 13px; color: #24242d; }
.engine-card-head span { font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); color: var(--ctms-text-2); }
.engine-icon { color: #7c5cf0; font-size: 17px; }
.engine-model { margin-left: auto; }
.engine-live { margin-left: auto; }
.engine-card-body { padding: 13px; }

.engine-pipeline { display: flex; gap: 0; overflow: auto; }
.engine-step { flex: 1; min-width: 150px; display: flex; align-items: flex-start; gap: 9px; padding: 11px 13px; border: 1px solid #e6e6e7; border-radius: 8px; margin-right: 8px; }
.engine-step:last-child { margin-right: 0; }
.engine-step.on { border-color: #d9cffb; background: linear-gradient(180deg, #faf8ff, #fff); }
.engine-step-index { flex: 0 0 22px; width: 22px; height: 22px; border-radius: 6px; background: #f0ecfe; color: #7c5cf0; font-size: 12px; font-weight: 700; display: flex; align-items: center; justify-content: center; }
.engine-step-body b { font-size: var(--ctms-fs-body); line-height: var(--ctms-lh-body); color: #24242d; display: block; }
.engine-step-body span { font-size: var(--ctms-fs-aux); color: var(--ctms-text-2); line-height: var(--ctms-lh-aux); display: block; margin-top: 3px; }

.engine-kpis { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
.engine-kpi { padding: 11px 13px; border: 1px solid #e6e6e7; border-radius: 6px; }
.engine-kpi span { font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); color: var(--ctms-text-2); }
.engine-kpi b { display: block; margin-top: 6px; font-size: 19px; color: #24242d; }
.engine-kpi b em { font-style: normal; font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); color: var(--ctms-text-2); margin-left: 3px; font-weight: 400; }

.engine-weights { display: flex; flex-direction: column; gap: 8px; }
.engine-weight-row { display: flex; align-items: center; gap: 12px; }
.engine-weight-label { width: 78px; font-size: 12px; color: #50505b; flex: 0 0 78px; }
.engine-weight-slider { flex: 1; }
.engine-weight-row b { width: 30px; text-align: right; font-size: var(--ctms-fs-body); line-height: var(--ctms-lh-body); color: #24242d; }
.engine-note { display: flex; gap: 8px; padding: 10px 12px; border-radius: 6px; font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); margin-top: 4px; }
.engine-note .el-icon { margin-top: 3px; }
.engine-note.blue { background: #f0f6ff; color: #0066f2; }
.engine-note.warn { background: #fbf4e2; color: #8a6a00; }
.engine-save { align-self: flex-start; margin-top: 4px; }

.engine-log { padding: 12px 14px; border-radius: 6px; background: #1f2430; color: #c8d0dc; font-family: Menlo, Consolas, monospace; font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); }
</style>
