<script setup lang="ts">
import { QSelect, QTable, QTd, type QTableProps } from 'quasar'
import { computed } from 'vue'

import { formatHex } from '@/components/BytesViewer/hex'
import { decodeSpell } from '@/domain/Bank'
import { type CharacterRecord } from '@/domain/Bank/Character/Character'
import { useBankFileStore } from '@/stores/bank'

import InventoryCell from '../compendium/InventoryCell.vue'
import { UNIT_TYPE_OPTIONS } from '../compendium/util.ts'

const store = useBankFileStore()
const character = computed(() => store.bank!.regions.characterData)
const compendium = computed(() => store.bank!.regions.compendium)

const STAT_KEYS = ['hp', 'mp', 'att', 'def', 'agi'] as const

const GROWTH: Record<number, string> = {
  1: '¹',
  2: '²',
  3: '³',
  4: '⁴',
  5: 'ₓ',
  6: 'ₐ',
  7: 'ₙ',
}

const recordColumns: QTableProps['columns'] = [
  {
    name: 'hero',
    label: 'Hero',
    align: 'left',
    field: 'heroId',
    format: (id) => `${formatHex(id, 2)} - ${compendium.value.names.characters[id]}`,
  },
  {
    name: 'class',
    label: 'Class',
    align: 'left',
    field: 'classId',
    format: (id) => compendium.value.names.classes[id],
  },
  ...STAT_KEYS.map((key) => ({
    name: key,
    label: key.toUpperCase(),
    field: (row: CharacterRecord) =>
      row.stats[key].value || row.stats[key].growth
        ? `${row.stats[key].value}${GROWTH[row.stats[key].growth]}`
        : '',
  })),
  {
    name: 'spells',
    label: 'Spells',
    align: 'left',
    field: (row: CharacterRecord) =>
      row.spells.map((s) => `L${s.level}:${decodeSpell(s.spell)}`).join(' '),
  },
  { name: 'term', label: 'Term', field: (row) => formatHex(row.terminator) },
]

const joinDataColumns: QTableProps['columns'] = [
  {
    name: 'hero',
    label: 'Hero',
    align: 'left',
    field: 'heroId',
    format: (id) => `${formatHex(id, 2)} - ${compendium.value.names.characters[id]}`,
  },
  {
    name: 'class',
    label: 'Class',
    align: 'left',
    field: 'classId',
    format: (id) => compendium.value.names.classes[id],
  },
  {
    name: 'level',
    label: 'Level',
    field: 'level',
  },
  {
    name: 'inventory',
    label: 'Inventory',
    field: 'inventory',
  },
]

const classColumns: QTableProps['columns'] = [
  {
    name: 'class',
    label: 'Class',
    field: 'classId',
    format: (id) => `${formatHex(id, 2)} - ${compendium.value.names.classes[id]}`,
    align: 'left',
  },
  { name: 'mov', label: 'MOV', field: 'mov' },
  { name: 'unitType', label: 'Unit Type', field: 'unitType', format: formatHex },
  {
    name: 'unknown04',
    label: 'Unknown 0x04',
    field: 'unknown04',
    format: (val) => formatHex(val, 2),
  },
]
</script>

<template>
  <h3>Character records</h3>
  <QTable
    :rows="character.records"
    :columns="recordColumns"
    :rows-per-page-options="[0]"
    row-key="offset"
    dense
    hide-bottom
  />

  <h3>Join data</h3>
  <QTable
    :rows="character.joinData"
    :columns="joinDataColumns"
    :rows-per-page-options="[0]"
    row-key="index"
    dense
    hide-bottom
  >
    <template #body-cell-inventory="cellProps">
      <InventoryCell :inventory="cellProps.row.inventory" :item-names="compendium.names.items" />
    </template>
  </QTable>

  <h3>Classes</h3>
  <QTable
    :rows="character.classes"
    :columns="classColumns"
    :rows-per-page-options="[0]"
    row-key="classId"
    dense
    hide-bottom
  >
    <template #body-cell-unitType="cellProps">
      <QTd>
        <QSelect
          :model-value="cellProps.row.unitType"
          :options="UNIT_TYPE_OPTIONS"
          emit-value
          map-options
          dense
          hide-dropdown-icon
        />
      </QTd>
    </template>
  </QTable>
</template>

<style scoped></style>
