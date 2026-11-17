<script setup>
defineProps({
  title: { type: String, required: true }
})
</script>

<template>
  <header class="ctms-page-header">
    <div class="ctms-page-heading">
      <h1>{{ title }}</h1>
      <div v-if="$slots.description" class="ctms-page-description"><slot name="description" /></div>
    </div>
    <div v-if="$slots.actions" class="ctms-page-actions"><slot name="actions" /></div>
  </header>
</template>
