<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'

import type { Palette } from '@/domain/Bank/graphics'

import { renderImageData, type PixelMatrix } from '../TileBlock/renderTileBlock'

const props = defineProps<{
  pixels: PixelMatrix
  palette: Palette
  scale?: number
  selectedColor?: number
  grid?: boolean
}>()

const emit = defineEmits<{
  pixel: [x: number, y: number]
}>()

const canvasRef = ref<HTMLCanvasElement>()
const scale = computed(() => props.scale ?? 3)
const cellSize = computed(() => scale.value * 8)

function draw(): void {
  const canvas = canvasRef.value
  if (!canvas) return
  const ctx = canvas.getContext('2d')
  if (!ctx) return

  const imageData = renderImageData(props.pixels, props.palette)

  canvas.width = imageData.width
  canvas.height = imageData.height
  ctx.putImageData(imageData, 0, 0)
}

watch([() => props.pixels, () => props.palette], draw, {
  immediate: true,
  deep: true,
})

onMounted(() => {
  draw()
})

function onClick(e: MouseEvent): void {
  const canvas = canvasRef.value
  if (!canvas) return
  const rect = canvas.getBoundingClientRect()
  const x = Math.floor((e.clientX - rect.left) / scale.value)
  const y = Math.floor((e.clientY - rect.top) / scale.value)
  if (x < 0 || y < 0 || x >= props.pixels.width || y >= props.pixels.height) return

  emit('pixel', x, y)
}
</script>

<template>
  <div class="wrapper grid-stack" :style="{ '--grid-size': `${cellSize}px` }">
    <canvas
      class="canvas"
      ref="canvasRef"
      :style="{
        width: `${props.pixels.width * scale}px`,
        height: `${props.pixels.height * scale}px`,
      }"
      @click="onClick"
    />
    <div class="grid-lines" />
  </div>
</template>

<style scoped>
.wrapper {
  border: 2px solid white;
}
.canvas {
  cursor: crosshair;
  image-rendering: pixelated;
}
.grid-lines {
  pointer-events: none;
  background-image:
    linear-gradient(to right, white 4px, transparent 4px),
    linear-gradient(to bottom, white 4px, transparent 4px);
  background-position: -1px -1px;
  background-size: var(--grid-size) var(--grid-size);
  mix-blend-mode: difference;
}
</style>
