import { chunk, maxBy, range, sum, sumBy } from 'es-toolkit'

import { splitBits } from '@/utils/bits'

import { BitReader, BitWriter, type Bit } from '../util'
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

const INDEX_TO_VALUE_CODE: Record<number, Bit[]> = {}
for (const [code, index] of Object.entries(VALUE_CODE_TO_INDEX)) {
  INDEX_TO_VALUE_CODE[index] = [...code].map((c) => (c === '1' ? 1 : 0))
}

const COMMAND_PATTERNS: Record<string, number[]> = {
  '0': [0, 0, 0, 0],
  '100': [0, 0, 0, 1],
  '101': [0, 0, 1, 0],
  '110': [0, 1, 0, 0],
  '1110': [1, 0, 0, 0],
}

type Slot = 0 | 1 | 2 | 3
const SLOT_CODE: Record<Slot, Bit[]> = [
  [1, 1, 1, 0],
  [1, 1, 0],
  [1, 0, 1],
  [1, 0, 0],
]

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

  getIndex(value: number): number {
    const idx = this.values.indexOf(value)
    if (idx > 0) {
      const [value] = this.values.splice(idx, 1)
      this.values.unshift(value!)
    }
    return idx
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

type Op =
  | { type: 'lit'; word: number }
  | { type: 'copy'; offset: number; length: number }
  | { type: 'end' }

type Command = {
  code: Bit[]
  ops: Op[]
}

type Plan =
  | { prev: number; type: 'llll' }
  | { prev: number; type: 'copy'; slot: Slot; L: number; copyStart: number }
  | { prev: number; type: 'raw'; pattern: Bit[]; lengths: number[] }
  | { prev: number; type: 'final'; r: 1 | 2 | 3 }

export function compressHuffman(input: Uint8Array | number[]): Uint8Array {
  const data = Array.from(input)

  const words = chunk(data, 2).map((group) => (group[0]! << 8) | (group[1]! & 0xff))

  const bestCopy = words.map((_, i) => {
    const maxDistance = Math.min(2047, i)

    const candidates = range(1, maxDistance + 1).map((d) => {
      const j = i - d
      let l = 0
      while (i + l < words.length && j + l < words.length && words[i + l] === words[j + l]) l++
      return { offset: d, length: l }
    })

    const best = maxBy(candidates, (c) => c.length)
    if ((best?.length ?? 0) >= 2) return best
  })

  const literalCost: number[] = (function calculateCosts(words: number[]) {
    const h = new MtfList([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15])
    return words.map((word) => {
      const nibbles = splitBits(word, [4, 4, 4, 4])
      const indexes = nibbles.map((n) => h.getIndex(n))
      return sumBy(indexes, (idx) => INDEX_TO_VALUE_CODE[idx]!.length)
    })
  })(words)

  const plans: Plan[] = (function generatePlans() {
    const lc = (i: number) => literalCost[i] ?? 0

    const dp: number[] = [0]
    const choice: Plan[] = []

    function relaxPlan(from: number, to: number, cost: number, plan: Plan) {
      if ((dp[from] ?? Infinity) + cost < (dp[to] ?? Infinity)) {
        dp[to] = dp[from]! + cost
        choice[to] = plan
      }
    }

    for (let pos = 0; pos <= words.length; pos++) {
      if (!isFinite(dp[pos]!)) continue

      if (pos + 4 <= words.length) {
        const cost = 1 + lc(pos) + lc(pos + 1) + lc(pos + 2) + lc(pos + 3)
        relaxPlan(pos, pos + 4, cost, { prev: pos, type: 'llll' })
      }

      for (const slot of [0, 1, 2, 3] as const) {
        const copyStart = pos + slot
        if (copyStart >= words.length) break
        const bc = bestCopy[copyStart]
        if (!bc) continue
        const maxL = Math.min(bc.length, words.length - copyStart, words.length - pos - 3)
        if (maxL < 2) continue
        for (let L = 2; L <= maxL; L++) {
          const target = pos + L + 3
          if (target > words.length) break
          const litPositions = {
            0: [pos + L, pos + L + 1, pos + L + 2],
            1: [pos, pos + L + 1, pos + L + 2],
            2: [pos, pos + 1, pos + L + 2],
            3: [pos, pos + 1, pos + 2],
          }[slot]
          const cmdBits = SLOT_CODE[slot].length
          const cost = cmdBits + (L + 10) + sumBy(litPositions, (lp) => lc(lp))
          relaxPlan(pos, target, cost, { prev: pos, type: 'copy', slot, L, copyStart })
        }
      }

      const rawPatterns = range(16)
        .map((mask) => splitBits(mask, [1, 1, 1, 1]) as Bit[])
        .filter((mask) => sum(mask) >= 2)

      for (const pattern of rawPatterns) {
        const dfs = (slot: number, offset: number, lengths: number[], accCost: number) => {
          if (slot === 4) {
            const j = pos + offset
            if (j > words.length) return
            const cost = 8 + accCost
            relaxPlan(pos, j, cost, { prev: pos, type: 'raw', pattern, lengths: [...lengths] })
            return
          }
          if (pattern[slot] === 0) {
            if (pos + offset + 1 > words.length) return
            lengths.push(0)
            dfs(slot + 1, offset + 1, lengths, accCost + lc(pos + offset))
            lengths.pop()
          } else {
            const copyStart = pos + offset
            if (copyStart >= words.length) return
            const bc = bestCopy[copyStart]
            if (!bc) return
            const maxL = Math.min(bc.length, words.length - copyStart, words.length - pos - offset)
            if (maxL < 2) return
            for (let L = 2; L <= maxL; L++) {
              if (offset + L > words.length - pos) break
              lengths.push(L)
              dfs(slot + 1, offset + L, lengths, accCost + (L + 10))
              lengths.pop()
            }
          }
        }
        dfs(0, 0, [], 0)
      }

      if (words.length - pos <= 3 && words.length - pos >= 1) {
        const r = words.length - pos
        const cmdBits = 3
        const cost = cmdBits + 11 + sumBy(range(r), (k) => lc(pos + k))
        relaxPlan(pos, words.length, cost, { prev: pos, type: 'final', r: r as 1 | 2 | 3 })
      }
    }

    const plans: Plan[] = []
    let cur = words.length
    while (cur > 0) {
      const ch = choice[cur]
      if (!ch) break
      plans.unshift(ch)
      cur = ch.prev
    }
    return plans
  })()

  const commands: Command[] = (function asCommands(plans: Plan[]) {
    const convertPlan = (plan: Plan): Command => {
      const pos = plan.prev
      switch (plan.type) {
        case 'llll':
          return {
            code: [0],
            ops: [0, 1, 2, 3].map((k) => ({ type: 'lit' as const, word: words[pos + k]! })),
          }
        case 'copy': {
          const { slot, L, copyStart } = plan
          const bc = bestCopy[copyStart]!
          const copyOp: Op = { type: 'copy', offset: bc.offset, length: L }
          const ops: Op[] = range(4).map((t) => {
            if (t === slot) return copyOp
            else if (t < slot) return { type: 'lit', word: words[pos + t]! }
            else return { type: 'lit', word: words[pos + L + (t - 1)]! }
          })
          return { code: SLOT_CODE[slot]!, ops }
        }
        case 'raw': {
          const { pattern, lengths } = plan
          const ops: Op[] = []
          let off = 0
          for (let t = 0; t < 4; t++) {
            if (pattern[t] === 0) {
              ops.push({ type: 'lit', word: words[pos + off]! })
              off += 1
            } else {
              const L = lengths[t]!
              const copyStart = pos + off
              const bc = bestCopy[copyStart]!
              ops.push({ type: 'copy', offset: bc.offset, length: L })
              off += L
            }
          }
          return { code: [1, 1, 1, 1, ...pattern], ops }
        }
        case 'final': {
          const r = plan.r
          const ops: Op[] = range(r).map((k) => ({ type: 'lit', word: words[pos + k]! }))
          ops.push({ type: 'end' })
          return { code: SLOT_CODE[r]!, ops }
        }
      }
    }

    const commands = plans.map(convertPlan)

    if (plans.at(-1)?.type !== 'final') {
      commands.push({ code: [1, 1, 1, 0], ops: [{ type: 'end' }] })
    }

    while (commands.length % 4 !== 0) {
      commands.push({ code: [0], ops: [] })
    }
    return commands
  })(plans)

  const writer = new BitWriter()
  const history = new MtfList([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15])
  out: for (const group of chunk(commands, 4)) {
    for (const ch of group) writer.writeBits(ch.code)
    for (const ch of group) {
      for (const op of ch.ops) {
        if (op.type === 'end') {
          writer.writeNumber(0, 11)
          break out
        } else if (op.type === 'lit') {
          for (const nibble of splitBits(op.word, [4, 4, 4, 4])) {
            const idx = history.getIndex(nibble)
            writer.writeBits(INDEX_TO_VALUE_CODE[idx!]!)
          }
        } else {
          writer.writeNumber(op.offset, 11)
          writer.writeNumber(0, op.length - 2)
          writer.writeBit(1)
        }
      }
    }
  }

  return writer.toUint8Array()
}

export function decompressHuffmanTiles(input: Uint8Array): Tile[] | null {
  const linear = decompressHuffman(input)
  return linear ? convertTiles(linear) : null
}

export function compressHuffmanTiles(tiles: Tile[]): Uint8Array {
  return compressHuffman(tilesToLinear(tiles))
}
