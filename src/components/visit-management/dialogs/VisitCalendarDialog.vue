<script setup>
import { computed, ref, watch } from 'vue'

const props = defineProps({ modelValue: Boolean, visits: { type: Array, default: () => [] } })
const emit = defineEmits(['update:modelValue'])
const calendarDate = ref(new Date('2026-09-01T00:00:00'))

watch(() => props.modelValue, (value) => { if (value) calendarDate.value = new Date('2026-09-01T00:00:00') })
const byDate = computed(() => props.visits.reduce((map, item) => {
  if (!map[item.plannedDate]) map[item.plannedDate] = []
  map[item.plannedDate].push(item)
  return map
}, {}))
function events(day) { return byDate.value[day] || [] }
</script>

<template>
  <el-dialog :model-value="modelValue" title="试验参与者访视日历" width="920px" top="5vh" @close="$emit('update:modelValue', false)">
    <el-calendar v-model="calendarDate" class="visit-calendar">
      <template #date-cell="{ data }">
        <div class="calendar-cell">
          <div class="calendar-day">{{ data.day.slice(-2) }}</div>
          <div v-for="item in events(data.day).slice(0, 3)" :key="item.id" class="calendar-event" :class="{ danger: item.windowStatus === '已超窗', warning: item.windowStatus === '即将超窗' }">
            <b>{{ item.screenNo }}</b> {{ item.visitName }}
          </div>
          <small v-if="events(data.day).length > 3">+{{ events(data.day).length - 3 }} 项</small>
        </div>
      </template>
    </el-calendar>
  </el-dialog>
</template>
