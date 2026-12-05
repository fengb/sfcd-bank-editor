<script setup lang="ts">
import { computed } from 'vue'

import type { Palette } from '@/domain/Bank/graphics'
import { paletteRgb } from '@/utils/color'

const props = defineProps<{
  palette: Palette
  selectable?: boolean
  modelValue?: number
  rows?: number
}>()

const emit = defineEmits<{
  'update:modelValue': [value: number]
}>()

const selected = computed(() => props.modelValue ?? -1)

const rowCount = computed(() => Math.max(1, props.rows ?? 1))
const columns = computed(() => Math.ceil(props.palette.length / rowCount.value))

function select(i: number): void {
  if (!props.selectable) return
  emit('update:modelValue', i)
}
</script>

<template>
  <div class="grid q-gutter-xs" :style="{ gridTemplateColumns: `repeat(${columns}, 1fr)` }">
    <div
      v-for="(color, i) in props.palette"
      :key="i"
      :style="{
        background: paletteRgb(color),
        cursor: selectable ? 'pointer' : 'default',
        outline: selected === i ? '2px solid #fff' : '2px solid transparent',
      }"
      style="width: 20px; height: 20px"
      @click="select(i)"
    />
  </div>
</template>

<style scoped></style>
