<script setup>
defineProps({
  kind: { type: String, default: 'management' }
})
</script>

<template>
  <section class="ctms-page-frame" :class="'ctms-page-' + kind">
    <slot />
  </section>
</template>
