<script setup>
defineProps({
  items: { type: Array, default: () => [] },
  activePath: { type: String, default: '' }
})
const emit = defineEmits(['navigate'])
</script>

<template>
  <nav class="top-nav-inline">
    <button
      v-for="item in items"
      :key="item.key"
      class="top-nav-item"
      :class="{ active: activePath === item.path }"
      @click="emit('navigate', item.path)"
    >
      <span>{{ item.label }}</span>
    </button>
  </nav>
</template>
