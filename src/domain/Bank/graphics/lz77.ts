import { splitBits } from '@/utils/bits'

import { ByteReader } from '../util'
import { convertTiles } from './graphics'
import type { Tile } from './graphics'

export function decompressLz77Tiles(input: Uint8Array): Tile[] | null {
  try {
    const reader = new ByteReader(input)

    const output: number[] = []
    out: while (reader.bytesRemaining() >= 2) {
      const commands = reader.nextBits(16)

      for (const command of commands) {
        if (command) {
          const repeatCommand = reader.nextU16()
          if (repeatCommand === 0) {
            break out
          }
          const [wordIndex, repeatCode] = splitBits(repeatCommand, [11, 5])
          const repeats = 33 - repeatCode

          if (output.length < wordIndex * 2) return null

          let copyPointer = output.length - wordIndex * 2
          for (let r = 0; r < repeats; r++) {
            if (copyPointer + 1 >= output.length) return null
            output.push(output[copyPointer]!, output[copyPointer + 1]!)
            if (wordIndex !== 1) copyPointer += 2
          }
        } else {
          output.push(...reader.nextBytes(2))
        }
      }
    }

    return convertTiles(output)
  } catch {
    return null
  }
}
