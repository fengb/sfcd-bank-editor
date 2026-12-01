import { mapValues, uniq, windowed } from 'es-toolkit'

export type Bit = 0 | 1

export class ByteReader {
  pos: number

  constructor(readonly data: Uint8Array) {
    this.data = data
    this.pos = 0
  }

  bytesRemaining(): number {
    return Math.max(0, this.data.length - this.pos)
  }

  nextBytes(n: 1): [number]
  nextBytes(n: 2): [number, number]
  nextBytes(n: 3): [number, number, number]
  nextBytes(n: 4): [number, number, number, number]
  nextBytes(n: number): number[]
  nextBytes(n: number): number[] {
    const out = Array.from(this.data.subarray(this.pos, this.pos + n))
    this.pos += n
    return out
  }

  nextBits(n: number): number[] {
    if (n % 8 != 0) {
      throw new Error('nextBits must be divisible by 8')
    }
    const bytes = this.nextBytes(n / 8)
    return Array.from({ length: n }, (_, i) => {
      const byte = bytes[i >> 3]!
      return (byte >> (7 - (i % 8))) & 1
    })
  }

  nextU8(): number {
    if (this.pos + 1 > this.data.length) {
      throw new RangeError('Unexpected end of input')
    }
    const value = this.data[this.pos]!
    this.pos += 1
    return value
  }

  nextU16(): number {
    const [high, low] = this.nextBytes(2)
    return (high << 8) | low
  }

  nextU32(): number {
    const bytes = this.nextBytes(4)
    return ((bytes[0] << 24) | (bytes[1] << 16) | (bytes[2] << 8) | (bytes[3] << 0)) >>> 0
  }

  rest(): Uint8Array {
    return this.data.subarray(this.pos)
  }
}

export function readU32be(data: Uint8Array | number[], offset: number): number | null {
  if (offset < 0 || offset + 4 > data.length) return null
  return (
    ((data[offset + 0]! << 24) |
      (data[offset + 1]! << 16) |
      (data[offset + 2]! << 8) |
      data[offset + 3]!) >>>
    0
  )
}

export function readU16be(data: Uint8Array | number[], offset: number): number {
  return ((data[offset]! << 8) | data[offset + 1]!) >>> 0
}

export class BitWriter {
  private readonly bytes: number[] = []
  private bitNumber = 7

  writeBit(bit: Bit): void {
    if (this.bitNumber === 7) {
      this.bytes.push(bit << this.bitNumber)
    } else {
      const last = this.bytes.length - 1
      this.bytes[last] = this.bytes[last]! | (bit << this.bitNumber)
    }
    this.bitNumber = (this.bitNumber + 7) % 8
  }

  writeBits(bits: readonly Bit[]): void {
    for (const bit of bits) this.writeBit(bit)
  }

  writeNumber(value: number, width: number): void {
    while (width-- > 0) {
      this.writeBit(((value >>> width) & 1) as Bit)
    }
  }

  toUint8Array(): Uint8Array {
    return new Uint8Array(this.bytes)
  }
}

export class BitReader {
  private pos = 0

  constructor(private readonly data: ArrayLike<number>) {}

  bitsRemaining(): number {
    return Math.max(0, this.data.length * 8 - this.pos)
  }

  nextBit(): number {
    if (this.pos >= this.data.length * 8) return 0
    const byte = this.data[this.pos >> 3]!
    const bit = (byte >> (7 - (this.pos & 7))) & 1
    this.pos++
    return bit
  }

  nextBits(count: number): number[] {
    const result = []
    while (count-- > 0) {
      result.push(this.nextBit())
    }
    return result
  }

  skipBits(n: number): void {
    this.pos += n
  }

  nextBitsValue(n: number): number {
    let value = 0
    for (let i = 0; i < n; i++) value = (value << 1) | this.nextBit()
    return value
  }

  nextZeroes(maxZeros: number = Infinity): number {
    let count = 0
    while (count < maxZeros && this.bitsRemaining() > 0 && this.nextBit() === 0) {
      count++
    }
    return count
  }

  nextPrefixCodeLookup<T>(mapping: Record<string, T>): T | undefined {
    const max = Math.max(...Object.keys(mapping).map((key) => key.length))

    let code = ''
    while (code.length < max) {
      code += this.nextBit()
      if (Object.prototype.hasOwnProperty.call(mapping, code)) {
        return mapping[code]
      }
    }
    return undefined
  }
}

export function extractSections<T extends Record<string, number>>(
  bytes: Uint8Array,
  baseOffset: number,
  headerMapping: T,
): { [K in keyof T]: Uint8Array & { segmentOffset: number } } {
  const offsets = mapValues(headerMapping, (headerOffset) => {
    const offset = (readU32be(bytes, headerOffset) ?? 0) - baseOffset
    return offset < 0 || offset > bytes.length ? bytes.length : offset
  })
  const sortedOffsets = uniq(Object.values<number>(offsets)).sort((a, b) => a - b)

  const result = {} as { [K in keyof T]: Uint8Array & { segmentOffset: number } }
  for (const key in offsets) {
    const offset = offsets[key]

    const at = sortedOffsets.indexOf(offset)
    const nextOffset = sortedOffsets[at + 1]
    result[key] = Object.assign(bytes.subarray(offset, nextOffset), { segmentOffset: offset })
  }
  return result
}

export function extractEntries(
  bytes: Uint8Array,
  baseOffset: number,
  maxItems?: number,
): Uint8Array[] {
  const dataStart = (readU32be(bytes, 0) ?? 0) - baseOffset
  const possibleItems = dataStart / 4
  const endIter = Math.min(possibleItems, maxItems ?? Infinity)

  const offsets: number[] = []
  for (let i = 0; i < endIter; i++) {
    const offset = readU32be(bytes, i * 4)! - baseOffset

    if (offset < 0 || offset >= bytes.length) {
      break
    }
    offsets.push(offset)
  }

  const nexts = Object.fromEntries(
    windowed(
      uniq(offsets).sort((a, b) => a - b),
      2,
    ),
  )

  return offsets.map((offset) => bytes.subarray(offset, nexts[offset]))
}

export function readRelative(block: Uint8Array, lookup: number): number {
  return lookup + readU16be(block, lookup)
}
