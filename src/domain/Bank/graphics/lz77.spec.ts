import { describe, it, expect } from 'vitest'

import { decompressLz77Tiles } from './lz77'

describe('decompressLz77Tiles', () => {
  it('returns [] for an empty input', () => {
    expect(decompressLz77Tiles(new Uint8Array([]))).toEqual([])
  })

  it('terminates on a sentinel repeatCommand of 0', () => {
    // 16-bit command word with a single set bit followed by 0x0000
    expect(decompressLz77Tiles(new Uint8Array([0x80, 0x00, 0x00, 0x00]))).toEqual([])
  })
})
