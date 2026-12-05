<script setup lang="ts">
import { QBtn, QSlider, QTable, type QTableProps } from 'quasar'
import { computed, ref } from 'vue'

import ImageEditor from '@/components/ImageEditor'
import TileBlock from '@/components/TileBlock/TileBlock.vue'
import type { Portrait } from '@/domain/Bank/Portraits/Portraits'
import type { Tile } from '@/domain/Bank/graphics'
import { useBankFileStore } from '@/stores/bank'

const store = useBankFileStore()
const portraits = computed(() => store.bank!.regions.portraits)

const selected = ref(0)
const showTiles = ref(0)
const editOpen = ref(false)
const active = computed(() => portraits.value.portraits[selected.value] ?? null)
const rawTiles = computed(() => active.value?.tiles)

const columns: QTableProps['columns'] = [
  { name: 'index', label: 'Index', field: 'index' },
  { name: 'eyes', label: 'Eyes', field: (row: Portrait) => row.eyeMeta.length },
  { name: 'mouths', label: 'Mouths', field: (row: Portrait) => row.mouthMeta.length },
]

function overlayLayout(portrait: Portrait) {
  const layout: number[][] = Array.from({ length: 8 }, () => [])
  for (const overlay of [...portrait.eyeMeta, ...portrait.mouthMeta]) {
    const source = overlay.ySrc * 8 + overlay.xSrc
    layout[overlay.yTgt]![overlay.xTgt] = source
  }
  return layout
}

function onTilesUpdate(tiles: Tile[]): void {
  if (active.value) {
    active.value.tiles = tiles
  }
}
</script>

<template>
  <h2>Portraits</h2>
  <div class="row q-gutter-md">
    <QTable
      :rows="portraits.portraits"
      :columns="columns"
      :rows-per-page-options="[0]"
      class="col"
      row-key="index"
      dense
      hide-bottom
      @row-click="(_, row) => (selected = row.index)"
    />
    <div class="col-auto">
      <div class="row justify-between items-center q-gutter-sm">
        <QBtn label="Edit" dense color="primary" @click="editOpen = true" />
      </div>
      <div class="row justify-between">
        <span>Base</span>
        <span>Anim</span>
      </div>
      <div class="q-mx-md">
        <QSlider v-model="showTiles" :min="0" :max="2" markers snap selection-color="transparent" />
      </div>
      <div v-if="active" class="grid-stack">
        <TileBlock
          :class="{ invisible: showTiles > 1 }"
          :tiles="active.tiles"
          :palette="active.palette"
          :scale="3"
          :layout="[
            '00 01 02 03 04 05',
            '08 09 0A 0B 0C 0D',
            '10 11 12 13 14 15',
            '18 19 1A 1B 1C 1D',
            '20 21 22 23 24 25',
            '28 29 2A 2B 2C 2D',
            '30 31 32 33 34 35',
            '38 39 3A 3B 3C 3D',
          ]"
        />
        <TileBlock
          :class="{ invisible: showTiles < 1 }"
          :tiles="active.tiles"
          :palette="active.palette"
          :scale="3"
          :layout="overlayLayout(active)"
        />
      </div>
      <ImageEditor
        v-if="active"
        v-model="editOpen"
        :tiles="rawTiles!"
        :palette="active.palette"
        :layout="[
          '00 01 02 03 04 05 06 07',
          '08 09 0A 0B 0C 0D 0E 0F',
          '10 11 12 13 14 15 16 17',
          '18 19 1A 1B 1C 1D 1E 1F',
          '20 21 22 23 24 25 26 27',
          '28 29 2A 2B 2C 2D 2E 2F',
          '30 31 32 33 34 35 36 37',
          '38 39 3A 3B 3C 3D 3E 3F',
        ]"
        @update:tiles="onTilesUpdate"
      />
    </div>
  </div>
</template>

<style scoped></style>
