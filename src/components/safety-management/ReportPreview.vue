<script setup>
import { computed } from 'vue'
import { reportSections } from '../../utils/susarReport.js'

/**
 * 个例安全性报告预览（报告弹窗 / 模板设计器共用）
 *
 * ⚠️ 只负责渲染，**字段从哪来、取什么值都由 `utils/susarReport.js` 决定** ——
 *    预览、打印、导出必须走同一条链路，否则又会出现「两套口径」。
 */
const props = defineProps({
  record: { type: Object, default: null },
  /** 要渲染的字段（reportFieldDict 的子集）；不传则渲染全部 */
  fields: { type: Array, default: null },
  /** 模板的版式信息（标题 / 机构 / 声明 / 落款），不传用默认 */
  header: { type: Object, default: null },
  footer: { type: Object, default: null },
  scrollable: { type: Boolean, default: true }
})

const sections = computed(() => (props.record ? reportSections(props.record, props.fields || undefined) : []))
const total = computed(() => sections.value.reduce((n, s) => n + s.rows.length, 0))
const filled = computed(() => sections.value.reduce((n, s) => n + s.rows.filter(r => r.value).length, 0))
const required = computed(() => sections.value.reduce((n, s) => n + s.rows.filter(r => r.required).length, 0))

const title = computed(() => props.header?.title || 'SAE / SUSAR 个例安全性报告')
const org = computed(() => props.header?.org || '')
const subtitle = computed(() => props.header?.subtitle || '')
</script>

<template>
  <div class="rp">
    <div class="rp-head">
      <div>
        <b>{{ title }}</b>
        <span v-if="org">{{ org }}</span>
        <span v-if="subtitle">{{ subtitle }}</span>
      </div>
      <div class="rp-stat">
        已填 <b>{{ filled }}</b> / {{ total }} 项 · 法规必填 <b>{{ required }}</b> 项
      </div>
    </div>

    <div class="rp-body" :class="{ 'is-scrollable': scrollable }">
      <section v-for="s in sections" :key="s.key" class="rp-section">
        <h4><em>{{ s.key }}</em>{{ s.title || s.label }}<i>{{ s.hint }}</i></h4>
        <div class="rp-rows">
          <div
            v-for="r in s.rows"
            :key="r.key"
            class="rp-row"
            :class="{ wide: r.type === 'textarea' }"
            :data-field="r.key"
          >
            <span class="k">
              {{ r.label }}<em v-if="r.required" class="req">*</em>
              <i v-if="!r.known" class="unk" title="该字段未在 utils/fieldLabels.js 登记，回退显示字段名">?</i>
            </span>
            <span class="v" :class="{ empty: !r.value }">{{ r.value || '—' }}</span>
          </div>
        </div>
      </section>
      <el-empty v-if="!sections.length" description="未选择任何报告字段" :image-size="60" />
    </div>

    <div v-if="footer" class="rp-foot">
      <div class="rp-foot-statement">{{ footer.statement }}</div>
      <div class="rp-foot-sign">{{ footer.signOff }}</div>
    </div>
  </div>
</template>

<style scoped>
.rp-head {
  display: flex; align-items: flex-start; justify-content: space-between; gap: 12px;
  padding-bottom: 10px; margin-bottom: 12px; border-bottom: 1px solid var(--ctms-border);
}
.rp-head b { font-size: var(--ctms-fs-title); color: var(--ctms-text-1); display: block; }
.rp-head span { display: block; margin-top: 4px; font-size: var(--ctms-fs-aux); color: var(--ctms-text-3); }
.rp-stat { flex: 0 0 auto; font-size: var(--ctms-fs-aux); color: var(--ctms-text-3); }
.rp-stat b { display: inline; font-size: var(--ctms-fs-aux); color: var(--ctms-text-1); }

.rp-body.is-scrollable { max-height: 56vh; overflow: auto; padding-right: 4px; }
.rp-section + .rp-section { margin-top: 14px; }
.rp-section h4 {
  display: flex; align-items: baseline; gap: 7px;
  margin: 0 0 7px; padding-bottom: 5px;
  font-size: var(--ctms-fs-body); font-weight: 500; color: var(--ctms-text-1);
  border-bottom: 1px solid #f1f1f2;
}
.rp-section h4 em {
  font-style: normal; font-size: var(--ctms-fs-aux); font-weight: 500;
  width: 16px; height: 16px; line-height: var(--ctms-lh-aux); text-align: center;
  border-radius: var(--ctms-radius); background: var(--ctms-primary-light); color: var(--ctms-primary);
}
.rp-section h4 i { margin-left: auto; font-style: normal; font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); font-weight: 400; color: var(--ctms-text-3); }

.rp-rows { display: grid; grid-template-columns: 1fr 1fr; gap: 1px; background: #f1f1f2; border: 1px solid #f1f1f2; border-radius: var(--ctms-radius-card); overflow: hidden; }
.rp-row { display: flex; gap: 8px; padding: 6px 9px; background: #fff; font-size: var(--ctms-fs-aux); }
.rp-row.wide { grid-column: 1 / -1; }
.rp-row .k { flex: 0 0 118px; color: var(--ctms-text-3); }
.rp-row .k .req { color: var(--ctms-danger); margin-left: 2px; font-style: normal; }
.rp-row .k .unk { margin-left: 3px; font-style: normal; color: var(--ctms-warning); cursor: help; }
.rp-row .v { flex: 1; min-width: 0; color: var(--ctms-text-1); word-break: break-all; }
.rp-row .v.empty { color: var(--ctms-text-3); }
@media (max-width: 767px) {
  .rp-head { flex-wrap: wrap; }
  .rp-rows { grid-template-columns: minmax(0, 1fr); }
  .rp-row.wide { grid-column: auto; }
  .rp-row .k { flex-basis: 90px; }
}

.rp-foot { margin-top: 14px; padding-top: 10px; border-top: 1px dashed var(--ctms-border); display: flex; gap: 16px; justify-content: space-between; }
.rp-foot-statement { flex: 1; font-size: var(--ctms-fs-aux); color: var(--ctms-text-3); line-height: var(--ctms-lh-aux); }
.rp-foot-sign { flex: 0 0 auto; font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); color: var(--ctms-text-3); }
</style>
