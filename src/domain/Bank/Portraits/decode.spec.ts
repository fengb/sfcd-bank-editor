import { describe, it, expect } from 'vitest'

import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'

import Portraits from './Portraits'

const REGION_OFFSET = 0x6028e - 0x10000

describe('decodePortraits', () => {
  it('decodes the BANKD0A portraits region without hanging', async () => {
    const buf = await readFile(resolve(import.meta.dirname, 'decode.test.bin'))
    // Re-create the original byteOffset so decodePortraits' pointer math works.
    const buffer = new ArrayBuffer(REGION_OFFSET + buf.byteLength)
    new Uint8Array(buffer, REGION_OFFSET).set(buf)
    const bytes = new Uint8Array(buffer, REGION_OFFSET, buf.byteLength)

    const portraits = Portraits.decode(bytes)!
    expect(portraits.portraits).toHaveLength(33)
    for (const portrait of portraits.portraits) {
      expect(portrait.tiles).toHaveLength(64)
    }
  })
})
