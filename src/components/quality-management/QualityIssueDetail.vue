<script setup>
defineProps({ issue: { type: Object, required: true } })
defineEmits(['view-task'])
</script>

<template>
  <article class="issue-detail">
    <header class="issue-head">
      <div>
        <h1>质控问题详情</h1>
        <p>{{ issue.taskNo }} · {{ issue.sourceLabel }}<template v-if="issue.code"> · {{ issue.code }}</template></p>
      </div>
      <el-tag effect="plain">{{ issue.status }}</el-tag>
    </header>

    <section class="issue-section">
      <h2>问题信息</h2>
      <dl class="issue-grid">
        <div><dt>所属质控任务</dt><dd>{{ issue.taskNo }}</dd></div>
        <div><dt>质控类型</dt><dd>{{ issue.qualityType || '—' }}</dd></div>
        <div><dt>核查阶段</dt><dd>{{ issue.checkStage || '—' }}</dd></div>
        <div><dt>问题等级</dt><dd>{{ issue.displayLevel || '—' }}</dd></div>
        <div><dt>问题来源</dt><dd>{{ issue.sourceLabel }}</dd></div>
        <div><dt>问题类别</dt><dd>{{ issue.category || '—' }}</dd></div>
        <div><dt>整改责任人</dt><dd>{{ issue.owner || '—' }}</dd></div>
        <div><dt>完成期限</dt><dd>{{ issue.dueDate || '—' }}</dd></div>
      </dl>
      <h3>问题描述</h3><p class="issue-text">{{ issue.issueContent || '暂无描述' }}</p>
      <h3>建议整改</h3><p class="issue-text">{{ issue.suggestedAction || '暂无建议' }}</p>
      <template v-if="issue.remark"><h3>备注</h3><p class="issue-text">{{ issue.remark }}</p></template>
    </section>

    <section class="issue-section">
      <h2>整改记录</h2>
      <p class="issue-text">{{ issue.response || '尚未提交整改回复' }}</p>
      <p v-if="issue.replyBy || issue.replyAt" class="issue-meta">{{ issue.replyBy || '—' }} · {{ issue.replyAt || '时间未记录' }}</p>
      <template v-if="issue.capa">
        <h3>根因分析</h3><p class="issue-text">{{ issue.capa.rootCause || '尚未填写' }}</p>
        <h3>纠正措施</h3><p class="issue-text">{{ issue.capa.corrective || '尚未填写' }}</p>
        <h3>预防措施</h3><p class="issue-text">{{ issue.capa.preventive || '尚未填写' }}</p>
        <h3>有效性验证</h3>
        <p class="issue-text">{{ issue.capa.verified ? '已验证' : '尚未验证' }}<template v-if="issue.capa.verifyNote"> · {{ issue.capa.verifyNote }}</template></p>
        <p v-if="issue.capa.verifiedBy || issue.capa.verifiedAt" class="issue-meta">{{ issue.capa.verifiedBy || '—' }} · {{ issue.capa.verifiedAt || '时间未记录' }}</p>
      </template>
    </section>
    <el-button @click="$emit('view-task')">查看所属质控任务</el-button>
  </article>
</template>

<style scoped>
.issue-detail { max-width: 1440px; margin: 12px auto 0; }
.issue-head { display: flex; flex-wrap: wrap; align-items: flex-start; justify-content: space-between; gap: 12px; margin-bottom: 18px; }
.issue-head h1 { margin: 0 0 6px; font-size: 24px; color: var(--ctms-text-1, #0f172a); }
.issue-head p, .issue-meta { margin: 0; font-size: 13px; color: var(--ctms-text-2, #64748b); }
.issue-section { padding: 20px 24px; margin-bottom: 16px; background: #fff; border: 1px solid var(--ctms-border, #e6edf5); border-radius: 12px; }
.issue-section h2 { margin: 0 0 16px; font-size: 16px; }
.issue-section h3 { margin: 18px 0 6px; font-size: 14px; }
.issue-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); gap: 16px; margin: 0; }
.issue-grid dt { color: var(--ctms-text-2, #64748b); font-size: 12px; }
.issue-grid dd { margin: 5px 0 0; overflow-wrap: anywhere; }
.issue-text { margin: 0; white-space: pre-wrap; overflow-wrap: anywhere; line-height: 1.6; }
.issue-meta { margin-top: 8px; }
@media (max-width: 767px) { .issue-section { padding: 16px; } .issue-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
</style>
