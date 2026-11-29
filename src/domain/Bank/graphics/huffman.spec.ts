import { describe, it, expect } from 'vitest'

import { decompressHuffmanTiles } from './huffman'

describe('decompressHuffmanTiles', () => {
  it('returns [] for an empty input', () => {
    expect(decompressHuffmanTiles(new Uint8Array([]))).toEqual([])
  })

  it('terminates on a sentinel copyOffset of 0', () => {
    // command pattern 1110 -> [1,0,0,0]; copyOffset 11 bits of 0 => sentinel
    expect(decompressHuffmanTiles(new Uint8Array([0xe0, 0x00]))).toEqual([])
  })

  it('does not hang when a copy zero-run reaches EOF', () => {
    // command pattern 100 -> [0,0,0,1]; offset=1 followed by EOF zeros
    const result = decompressHuffmanTiles(new Uint8Array([0x80, 0x04]))
    expect(result).not.toBeNull()
  })

  it('does not hang on an all-zero input', () => {
    const result = decompressHuffmanTiles(new Uint8Array(64))
    expect(result).not.toBeNull()
  })
})
