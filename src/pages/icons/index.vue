<script setup lang="ts">
import { chunk } from 'es-toolkit'
import { QTooltip } from 'quasar'
import { computed } from 'vue'

import { formatHex } from '@/components/BytesViewer/hex'
import TileBlock from '@/components/TileBlock'
import { useBankFileStore } from '@/stores/bank'

const store = useBankFileStore()
const icons = computed(() => store.bank!.regions.icons)

const itemNames = computed(() => store.bank!.regions.compendium.names.items)
</script>

<template>
  <h2>Icon graphics</h2>
  <div class="row">
    <div v-for="(group, i) in chunk(icons.actionMenu, 9)" :key="i">
      <TileBlock :tiles="group" :palette="icons.palette" :scale="3" layout="0 1 2,3 4 5,6 7 8" />
    </div>
  </div>
  <div class="row">
    <div v-for="(group, i) in chunk(icons.itemMenu, 9)" :key="i">
      <TileBlock :tiles="group" :palette="icons.palette" :scale="3" layout="0 1 2,3 4 5,6 7 8" />
    </div>
  </div>
  <div class="row">
    <div v-for="(group, i) in chunk(icons.battleMenu, 9)" :key="i">
      <TileBlock :tiles="group" :palette="icons.palette" :scale="3" layout="0 1 2,3 4 5,6 7 8" />
    </div>
  </div>
  <div class="row">
    <div v-for="(group, i) in chunk(icons.shopMenu, 9)" :key="i">
      <TileBlock :tiles="group" :palette="icons.palette" :scale="3" layout="0 1 2,3 4 5,6 7 8" />
    </div>
  </div>
  <div class="row">
    <div v-for="(group, i) in chunk(icons.hqMenu, 9)" :key="i">
      <TileBlock :tiles="group" :palette="icons.palette" :scale="3" layout="0 1 2,3 4 5,6 7 8" />
    </div>
  </div>
  <div class="row">
    <div v-for="(group, i) in chunk(icons.memberMenu, 9)" :key="i">
      <TileBlock :tiles="group" :palette="icons.palette" :scale="3" layout="0 1 2,3 4 5,6 7 8" />
    </div>
  </div>
  <div class="row">
    <div v-for="(group, i) in chunk(icons.items, 6)" :key="i">
      <TileBlock :tiles="group" :palette="icons.palette" :scale="3" layout="0 1,2 3,4 5" />
      <QTooltip v-if="itemNames[i]" :offset="[0, 0]">
        {{ formatHex(i, 2) }} - {{ itemNames[i] }}
      </QTooltip>
    </div>
  </div>
</template>

<style scoped></style>
