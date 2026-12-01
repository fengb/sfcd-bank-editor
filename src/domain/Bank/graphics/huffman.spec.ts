import { describe, it, expect, beforeAll } from 'vitest'

import { readFile } from 'fs/promises'
import { createHash } from 'node:crypto'
import { resolve } from 'node:path'

import { decompressHuffmanTiles, decompressHuffman, compressHuffman } from './huffman'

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

describe('huffman.test.bin', () => {
  let huffmanContents!: Buffer
  beforeAll(async () => {
    huffmanContents = await readFile(resolve(import.meta.dirname, 'huffman.test.bin'))
  })

  it('decompresses to the correct content hash', async () => {
    const decoded = decompressHuffman(new Uint8Array(huffmanContents))
    expect(decoded).not.toBeNull()
    expect(decoded!.length).toBe(8192)
    const hash = createHash('sha256').update(Buffer.from(decoded!)).digest('hex')
    expect(hash).toBe('0dcfd998c869f1cdb630d8b498a84c654349867f8f5165a8bb847edcb3c6b223')
  })

  it('round trips the bundled sample', () => {
    const decoded = decompressHuffman(new Uint8Array(huffmanContents))
    const recompressed = compressHuffman(decoded!)
    const redecoded = decompressHuffman(recompressed)
    expect(redecoded).toEqual(decoded)
  })

  it('compresses to an exact known size', () => {
    const decoded = decompressHuffman(new Uint8Array(huffmanContents))
    const recompressed = compressHuffman(decoded!)
    expect(recompressed.length).toEqual(3801)
  })
})
