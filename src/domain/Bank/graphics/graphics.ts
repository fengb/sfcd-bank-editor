import { chunk } from 'es-toolkit'

import { splitBits } from '@/utils/bits'

import { readU16be } from '../util'

export type ColorChannel = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7
export type Color = [ColorChannel, ColorChannel, ColorChannel]
export type Palette = [
  Color,
  Color,
  Color,
  Color,

  Color,
  Color,
  Color,
  Color,

  Color,
  Color,
  Color,
  Color,

  Color,
  Color,
  Color,
  Color,
]
export type ColorIndex = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13 | 14 | 15
export type PixelGrid = [
  [ColorIndex, ColorIndex, ColorIndex, ColorIndex, ColorIndex, ColorIndex, ColorIndex, ColorIndex],
  [ColorIndex, ColorIndex, ColorIndex, ColorIndex, ColorIndex, ColorIndex, ColorIndex, ColorIndex],
  [ColorIndex, ColorIndex, ColorIndex, ColorIndex, ColorIndex, ColorIndex, ColorIndex, ColorIndex],
  [ColorIndex, ColorIndex, ColorIndex, ColorIndex, ColorIndex, ColorIndex, ColorIndex, ColorIndex],
  [ColorIndex, ColorIndex, ColorIndex, ColorIndex, ColorIndex, ColorIndex, ColorIndex, ColorIndex],
  [ColorIndex, ColorIndex, ColorIndex, ColorIndex, ColorIndex, ColorIndex, ColorIndex, ColorIndex],
  [ColorIndex, ColorIndex, ColorIndex, ColorIndex, ColorIndex, ColorIndex, ColorIndex, ColorIndex],
  [ColorIndex, ColorIndex, ColorIndex, ColorIndex, ColorIndex, ColorIndex, ColorIndex, ColorIndex],
]

export type Tile = {
  pixels: PixelGrid
}

export function parsePalette(data: Uint8Array | number[]): Palette {
  const colors: Color[] = []
  for (let i = 0; i + 1 < data.length && colors.length < 16; i += 2) {
    const cram = readU16be(data, i)
    const [, b, g, r] = splitBits(cram, [4, 4, 4, 4])
    colors.push([(r >> 1) as ColorChannel, (g >> 1) as ColorChannel, (b >> 1) as ColorChannel])
  }
  while (colors.length < 16) {
    colors.push([0, 0, 0])
  }
  return colors.slice(0, 16) as Palette
}

export function parsePalettes(data: Uint8Array | number[]): Palette[] {
  return chunk([...data], 32).map(parsePalette)
}

export function convertTiles(data: number[]): Tile[] {
  return chunk(data, 32).map((entry) => {
    const pixels = Array.from({ length: 8 }, () => Array(8).fill(0)) as PixelGrid
    for (let y = 0; y < 8; y++) {
      for (let x = 0; x < 8; x += 2) {
        const currentByte = entry[Math.floor((y * 8 + x) / 2)]!
        const [firstPixel, secondPixel] = splitBits(currentByte, [4, 4])
        pixels[x]![y] = firstPixel as ColorIndex
        pixels[x + 1]![y] = secondPixel as ColorIndex
      }
    }
    return { pixels }
  })
}

export function tilesToLinear(tiles: Tile[]): number[] {
  const out: number[] = []
  for (const tile of tiles) {
    const bytes = new Array(32).fill(0)
    for (let y = 0; y < 8; y++) {
      for (let x = 0; x < 8; x += 2) {
        const idx = Math.floor((y * 8 + x) / 2)
        bytes[idx] = ((tile.pixels[x]![y]! & 0x0f) << 4) | (tile.pixels[x + 1]![y]! & 0x0f)
      }
    }
    out.push(...bytes)
  }
  return out
}
