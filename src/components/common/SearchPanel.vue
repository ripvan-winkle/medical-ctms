<script setup>
/**
 * 可折叠搜索面板（对齐《RP - 科研项目管理》规范 p6）
 *
 * 形态：字段横排 + 展开/收起 + 查询/重置；筛选是**显式提交**。
 *
 * 用法：
 *   <SearchPanel v-model:open="searchOpen" @query="apply" @reset="reset">
 *     <el-input v-model="draft.keyword" placeholder="关键词：" />
 *     <el-select v-if="searchOpen" v-model="draft.phase" ... />
 *   </SearchPanel>
 *
 * ⚠️ 折叠时**第一个字段常驻**，其余字段由各页面自己用 v-if 控制 ——
 *    组件不知道哪个字段是「主要的」，交给调用方决定。
 * ⚠️ 草稿/已应用两段式也在调用方：面板改 draft，点查询才写 applied。
 */
import { ArrowDown, ArrowUp, RefreshLeft } from '@element-plus/icons-vue'

defineProps({
  collapsible: { type: Boolean, default: true },
  open: { type: Boolean, default: true }
})
const emit = defineEmits(['update:open', 'query', 'reset'])
</script>

<template>
  <div class="ctms-search-panel ctms-filter-strip" :class="{ 'is-collapsed': !open }">
    <div class="ctms-search-panel__fields">
      <slot />
    </div>

    <div class="ctms-search-panel__ops">
      <el-button v-if="collapsible" type="primary" text :icon="open ? ArrowUp : ArrowDown" :aria-expanded="open" @click="emit('update:open', !open)">
        {{ open ? '收起' : '展开' }}
      </el-button>
      <el-button type="primary" @click="emit('query')">确定</el-button>
      <el-button :icon="RefreshLeft" @click="emit('reset')">重置</el-button>
    </div>
  </div>
</template>
