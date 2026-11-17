<script setup>
import { ref } from 'vue'
import { useTableScrollState } from '../../composables/useTableScrollState.js'

defineProps({ label: { type: String, required: true } })
const root = ref(null)
const { beginUserScroll, saveCurrent } = useTableScrollState(root)

function scrollTable(event) {
  const distance = { ArrowLeft: [-100, 0], ArrowRight: [100, 0], ArrowUp: [0, -100], ArrowDown: [0, 100] }[event.key]
  if (!distance) return
  const target = event.currentTarget.querySelector('.el-table__body-wrapper .el-scrollbar__wrap')
  if (!target) return
  event.preventDefault()
  target.scrollBy({ left: distance[0], top: distance[1] })
  saveCurrent()
}
</script>

<template>
  <div ref="root" class="table-scroll-region" role="region" tabindex="0" :aria-label="`${label}，使用方向键滚动`" @keydown.capture="beginUserScroll" @wheel.capture.passive="beginUserScroll" @pointerdown.capture="beginUserScroll" @keydown.self="scrollTable">
    <slot />
  </div>
</template>
