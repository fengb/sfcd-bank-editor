import { describe, it, expect } from 'vitest'

import { convertTiles, type Tile } from './graphics'
import {
  compressHuffman,
  decompressHuffman,
  compressHuffmanTiles,
  decompressHuffmanTiles,
} from './huffman'

describe('compress round trip', () => {
  it('empty', () => {
    expect(decompressHuffman(compressHuffman([]))).toEqual([])
  })

  it('linear', () => {
    const data = Array.from({ length: 40 }, (_, i) => (i * 37) % 256)
    const c = compressHuffman(data)
    expect(decompressHuffman(c)).toEqual(data)
  })

  it('tiles', () => {
    const tiles: Tile[] = convertTiles(Array.from({ length: 32 * 3 }, (_, i) => i % 256))
    const out = compressHuffmanTiles(tiles)
    expect(decompressHuffmanTiles(out)).toEqual(tiles)
  })
})
