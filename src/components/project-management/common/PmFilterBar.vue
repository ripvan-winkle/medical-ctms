<script setup>
import { ref, watch } from 'vue'
import { Search, Refresh } from '@element-plus/icons-vue'

const props = defineProps({
  keyword: { type: String, default: '' },
  status: { type: String, default: '' },
  keywordPlaceholder: { type: String, default: '请输入关键词' },
  statusPlaceholder: { type: String, default: '状态' },
  statusOptions: { type: Array, default: () => [] }
})

const emit = defineEmits(['update:keyword', 'update:status', 'reset'])

/**
 * 显式查询模式：输入先落草稿，点「查询」才提交给父组件。
 * 原先为实时筛选，「查询」按钮点了不生效（死交互）；改为显式提交后按钮真实可用，
 * 也符合国内业务系统的操作习惯。
 */
const draftKeyword = ref(props.keyword)
const draftStatus = ref(props.status)

watch(() => props.keyword, v => { draftKeyword.value = v })
watch(() => props.status, v => { draftStatus.value = v })

function search() {
  emit('update:keyword', draftKeyword.value)
  emit('update:status', draftStatus.value)
}

function reset() {
  draftKeyword.value = ''
  draftStatus.value = ''
  emit('update:keyword', '')
  emit('update:status', '')
  emit('reset')
}
</script>

<template>
  <div class="filter-bar">
    <el-input
      v-model="draftKeyword"
      :placeholder="keywordPlaceholder"
      clearable
      @keyup.enter="search"
      @clear="search"
    />
    <el-select
      v-if="statusOptions.length"
      v-model="draftStatus"
      :placeholder="statusPlaceholder"
      clearable
      @change="search"
    >
      <el-option v-for="item in statusOptions" :key="item" :label="item" :value="item" />
    </el-select>
    <el-button type="primary" :icon="Search" @click="search">查询</el-button>
    <el-button :icon="Refresh" @click="reset">重置</el-button>
  </div>
</template>
