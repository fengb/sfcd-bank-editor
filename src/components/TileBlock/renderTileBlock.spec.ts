import { describe, expect, it } from 'vitest'

import type { PixelGrid, Tile } from '@/domain/Bank/graphics'

import { parseTileBlockLayout, asPixelMatrix, asTiles } from './renderTileBlock'

function makeTile(value: number): Tile {
  const pixels = Array.from({ length: 8 }, () => Array.from({ length: 8 }, () => value))
  return { pixels: pixels as PixelGrid }
}

describe('asPixelMatrix / asTiles', () => {
  it('converts a single tile', () => {
    const tiles = [makeTile(3)]
    const layout = parseTileBlockLayout('00')
    const matrix = asPixelMatrix(tiles, layout)

    expect(matrix.width).toBe(8)
    expect(matrix.height).toBe(8)
    expect(matrix.length).toBe(64)
    expect(Array.from(matrix).every((v) => v === 3)).toBe(true)

    const roundTripped = asTiles(matrix, layout)
    expect(roundTripped).toEqual(tiles)
  })

  it('converts a 2x2 grid of distinct tiles', () => {
    const tiles = [makeTile(1), makeTile(2), makeTile(3), makeTile(4)]
    const layout = parseTileBlockLayout('00 01,02 03')
    const matrix = asPixelMatrix(tiles, layout)

    expect(matrix[0]).toBe(1)
    expect(matrix[8]).toBe(2)
    expect(matrix[8 * 16 + 0]).toBe(3)
    expect(matrix[8 * 16 + 8]).toBe(4)

    const roundTripped = asTiles(matrix, layout)
    expect(roundTripped).toEqual(tiles)
  })

  it('preserves dimensions for multi-tile layout', () => {
    const tiles = [makeTile(0), makeTile(1)]
    const layout = parseTileBlockLayout('00 01')
    const matrix = asPixelMatrix(tiles, layout)

    expect(matrix.width).toBe(16)
    expect(matrix.height).toBe(8)
    expect(matrix.length).toBe(128)
  })
})
