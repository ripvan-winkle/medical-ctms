<script setup>
import PageHeader from '../../common/PageHeader.vue'
defineProps({
  title: { type: String, required: true },
  description: { type: String, default: '' }
})
</script>

<template>
  <PageHeader :title="title">
    <template v-if="description" #description>{{ description }}</template>
    <template v-if="$slots.actions" #actions><slot name="actions" /></template>
  </PageHeader>
</template>
