<script setup>
defineProps({
  title: { type: String, required: true }
})
</script>

<template>
  <header class="ctms-page-header">
    <div class="ctms-page-title-row">
      <slot name="back" />
      <div class="ctms-page-heading">
        <h1>{{ title }}</h1>
        <div v-if="$slots.description" class="ctms-page-description"><slot name="description" /></div>
      </div>
    </div>
    <div v-if="$slots.actions" class="ctms-page-actions"><slot name="actions" /></div>
  </header>
</template>

<style scoped>
.ctms-page-title-row { display: flex; align-items: flex-start; gap: var(--space-3); min-width: 0; }
</style>
