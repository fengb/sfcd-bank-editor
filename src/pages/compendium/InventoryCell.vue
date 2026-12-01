<script setup lang="ts">
import { QTd, QMenu } from 'quasar'
import { computed } from 'vue'

import { formatHex } from '@/components/BytesViewer/hex'
import { splitBits } from '@/utils/bits'

const props = defineProps<{ inventory: number[]; itemNames: string[] }>()

const items = computed(() => {
  return props.inventory.map((value) => {
    if (value === 0x7f) return null
    const [equippedBit, idx] = splitBits(value, [1, 7])
    return {
      equipped: equippedBit !== 0,
      idx,
      name: props.itemNames[idx],
      shortHand: `${formatHex(idx, 2)}${equippedBit ? '+' : ' '}`,
    }
  })
})
</script>

<template>
  <QTd class="cell-trigger">
    {{ items.map((i) => i?.shortHand ?? ' --').join('') }}
    <QMenu class="q-pa-sm">
      <div v-for="(item, i) in items" :key="i">
        {{ item?.shortHand ?? '--' }}
        {{ item?.name }}
      </div>
    </QMenu>
  </QTd>
</template>

<style scoped>
.cell-trigger {
  text-decoration: underline dotted;
  cursor: pointer;
}
</style>
