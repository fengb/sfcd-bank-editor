import { splitBits } from '@/utils/bits'

import { BitReader } from '../util'
import { convertTiles, tilesToLinear } from './graphics'
import type { Tile } from './graphics'

const VALUE_CODE_TO_INDEX: Record<string, number> = {
  '00': 0,
  '01': 1,
  '100': 2,
  '101': 3,
  '110': 4,
  '11100': 5,
  '11101': 6,
  '11110': 7,
  '1111100': 8,
  '1111101': 9,
  '1111110': 10,
  '111111100': 11,
  '111111101': 12,
  '111111110': 13,
  '1111111110': 14,
  '1111111111': 15,
}

const INDEX_TO_VALUE_CODE: Record<number, string> = {}
for (const [code, index] of Object.entries(VALUE_CODE_TO_INDEX)) {
  INDEX_TO_VALUE_CODE[index] = code
}

const COMMAND_PATTERNS: Record<string, number[]> = {
  '0': [0, 0, 0, 0],
  '100': [0, 0, 0, 1],
  '101': [0, 0, 1, 0],
  '110': [0, 1, 0, 0],
  '1110': [1, 0, 0, 0],
}

class MtfList {
  constructor(private readonly values: number[]) {}

  get(index: number): number {
    if (index === 0) {
      return this.values[0]!
    }
    const [value] = this.values.splice(index, 1)
    this.values.unshift(value!)
    return value!
  }
}

export function decompressHuffman(input: Uint8Array): number[] | null {
  try {
    const reader = new BitReader(input)
    const history = new MtfList([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15])

    function nextWordValue(): number {
      let value = 0
      for (let i = 0; i < 4; i++) {
        const valueIndex = reader.nextPrefixCodeLookup(VALUE_CODE_TO_INDEX)!
        const newValue = history.get(valueIndex)
        value = (value << 4) | newValue
      }
      return value
    }

    const output: number[] = []
    out: while (reader.bitsRemaining()) {
      const commands: number[] = []
      for (let i = 0; i < 4; i++) {
        const command = reader.nextPrefixCodeLookup(COMMAND_PATTERNS) ?? reader.nextBits(4)
        commands.push(...command)
      }

      for (const command of commands) {
        if (command === 0) {
          const value = nextWordValue()
          output.push(...splitBits(value, [8, 8]))
        } else {
          const copyOffset = reader.nextBitsValue(11)
          if (copyOffset === 0) {
            break out
          }
          const copyLength = 2 + reader.nextZeroes()
          for (let j = 0; j < copyLength; j++) {
            const idx = output.length - 2 * copyOffset
            output.push(output[idx]!, output[idx + 1]!)
          }
        }
      }
    }

    return output
  } catch {
    return null
  }
}

export function compressHuffman(input: Uint8Array | number[]): Uint8Array {
  const data = Array.from(input instanceof Uint8Array ? input : input)

  const bits: number[] = []
  const pushCode = (code: string) => {
    for (const ch of code) bits.push(ch === '1' ? 1 : 0)
  }

  const history = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15]

  const words: number[] = []
  for (let i = 0; i + 1 < data.length; i += 2) {
    words.push(((data[i]! & 0xff) << 8) | (data[i + 1]! & 0xff))
  }

  const emitWord = (word: number) => {
    for (let shift = 12; shift >= 0; shift -= 4) {
      const nibble = (word >> shift) & 0x0f
      const idx = history.indexOf(nibble)
      pushCode(INDEX_TO_VALUE_CODE[idx]!)
      if (idx > 0) {
        const [value] = history.splice(idx, 1)
        history.unshift(value!)
      }
    }
  }

  // Build the list of 4-command prefixes. Each prefix covers 4 commands.
  const prefixes: string[] = []
  for (let i = 0; i < words.length; i += 4) {
    const remaining = words.length - i
    if (remaining >= 4) {
      prefixes.push('0')
    } else if (remaining === 3) {
      prefixes.push('100')
    } else if (remaining === 2) {
      prefixes.push('101')
    } else {
      prefixes.push('110')
    }
  }
  if (words.length % 4 === 0) {
    prefixes.push('1110')
  }

  // Pad to a multiple of 4 prefixes (one outer iteration).
  while (prefixes.length % 4 !== 0) {
    prefixes.push('0')
  }

  let wordIndex = 0
  let done = false
  for (let p = 0; p < prefixes.length; p += 4) {
    const block = prefixes.slice(p, p + 4)
    for (const prefix of block) pushCode(prefix)

    for (const prefix of block) {
      if (done) break
      const commands = COMMAND_PATTERNS[prefix]!
      for (const command of commands) {
        if (done) break
        if (command === 0) {
          if (wordIndex < words.length) {
            emitWord(words[wordIndex]!)
            wordIndex++
          }
        } else {
          for (let b = 0; b < 11; b++) bits.push(0)
          done = true
        }
      }
    }
    if (done) break
  }

  const out = new Uint8Array(Math.ceil(bits.length / 8))
  for (let j = 0; j < bits.length; j++) {
    if (bits[j]!) out[j >> 3]! |= 1 << (7 - (j & 7))
  }
  return out
}

export function decompressHuffmanTiles(input: Uint8Array): Tile[] | null {
  const linear = decompressHuffman(input)
  return linear ? convertTiles(linear) : null
}

export function compressHuffmanTiles(tiles: Tile[]): Uint8Array {
  return compressHuffman(tilesToLinear(tiles))
}
