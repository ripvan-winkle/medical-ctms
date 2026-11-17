<script setup>
defineProps({ label: { type: String, required: true } })

function scrollPagination(event) {
  const distance = { ArrowLeft: -100, ArrowRight: 100 }[event.key]
  if (!distance) return
  event.preventDefault()
  event.currentTarget.scrollBy({ left: distance })
}
</script>

<template>
  <div class="list-pagination-bar" role="region" tabindex="0" :aria-label="`${label}分页，使用方向键横向滚动`" @keydown.self="scrollPagination">
    <slot />
  </div>
</template>
