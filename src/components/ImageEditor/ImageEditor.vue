<script setup lang="ts">
import { clone } from 'es-toolkit'
import { QBtn, QCard, QCardActions, QCardSection, QDialog, QSlider } from 'quasar'
import { computed, ref, watch } from 'vue'

import PaletteDisplay from '@/components/PaletteDisplay'
import {
  parseTileBlockLayout,
  asPixelMatrix,
  asTiles,
} from '@/components/TileBlock/renderTileBlock'
import type { PixelMatrix } from '@/components/TileBlock/renderTileBlock'
import { type ColorIndex, type Palette, type Tile } from '@/domain/Bank/graphics'

import PixelCanvas from './PixelCanvas.vue'

const props = defineProps<{
  modelValue?: boolean
  tiles: Tile[]
  palette: Palette
  layout: string | string[] | number[][]
}>()

const emit = defineEmits<{
  'update:modelValue': [value: boolean]
  'update:tiles': [tiles: Tile[]]
}>()

const open = computed({
  get: () => props.modelValue ?? false,
  set: (value: boolean) => emit('update:modelValue', value),
})

const scale = ref(3)
const selectedColor = ref<ColorIndex>(0)
const draftPixels = ref<PixelMatrix>()

const tileLayout = computed(() => parseTileBlockLayout(props.layout))
const pixels = computed(() => draftPixels.value ?? asPixelMatrix([], tileLayout.value))

watch(
  () => props.modelValue,
  (value) => {
    if (value) {
      draftPixels.value = asPixelMatrix(clone(props.tiles), tileLayout.value)
    }
  },
)

function onPixel(x: number, y: number): void {
  const color = selectedColor.value
  const matrix = draftPixels.value
  if (!matrix) return

  const next = Object.assign([...matrix], {
    width: matrix.width,
    height: matrix.height,
  })
  next[x + y * matrix.width] = color
  draftPixels.value = next
}

function save(): void {
  emit('update:tiles', asTiles(pixels.value, tileLayout.value))
}
</script>

<template>
  <QDialog v-model="open">
    <QCard>
      <QCardSection>
        <QSlider v-model="scale" :min="2" :max="6" />
        <PixelCanvas
          :pixels="pixels"
          :palette="props.palette"
          :scale="Math.pow(2, scale)"
          :selected-color="selectedColor"
          @pixel="onPixel"
        />
        <PaletteDisplay :palette="props.palette" selectable :rows="2" v-model="selectedColor" />
      </QCardSection>
      <QCardActions align="right">
        <QBtn label="Cancel" flat v-close-popup />
        <QBtn label="Save" color="primary" @click="save" v-close-popup />
      </QCardActions>
    </QCard>
  </QDialog>
</template>

<style scoped></style>
