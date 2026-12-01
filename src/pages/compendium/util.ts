import { formatHex } from '@/components/BytesViewer/hex'

function formatOptions(definitions: Record<number, string>): { value: number; label: string }[] {
  return Object.entries(definitions).map(([value, text]) => ({
    value: Number(value),
    label: `${formatHex(Number(value), 2)} - ${text}`,
  }))
}
export const UNIT_TYPE_OPTIONS = formatOptions({
  0x10: 'Walker',
  0x20: 'Centaur',
  0x30: 'Unfettered',
  0x40: 'Gunner',
  0x50: 'Flyer',
  0x60: 'Hover',
  0x80: 'Archer',
  0x90: 'Ranger',
  0xa0: 'Evil archer?',
  0xb0: 'Mage',
  0xc0: 'Healer',
})
