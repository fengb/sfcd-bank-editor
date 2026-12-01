import { parsePalette, type Tile, type Palette } from '../graphics'
import { decompressHuffmanTiles } from '../graphics/huffman'
import { ByteReader, extractEntries } from '../util'
import type { OverlayMeta } from './Portraits'
import type Portraits from './Portraits'

const MAX_PORTRAITS = 64

export function decodePortrait(data: Uint8Array): {
  palette: Palette
  tiles: Tile[]
  eyeMeta: OverlayMeta[]
  mouthMeta: OverlayMeta[]
} | null {
  const reader = new ByteReader(data)

  const eyeMeta: OverlayMeta[] = []
  let eyeCount = reader.nextU16()
  while (eyeCount-- > 0) {
    const [xTgt, yTgt, xSrc, ySrc] = reader.nextBytes(4)
    eyeMeta.push({ xTgt, yTgt, xSrc, ySrc })
  }

  const mouthMeta: OverlayMeta[] = []
  let mouthCount = reader.nextU16()
  while (mouthCount-- > 0) {
    const [xTgt, yTgt, xSrc, ySrc] = reader.nextBytes(4)
    mouthMeta.push({ xTgt, yTgt, xSrc, ySrc })
  }

  const palette = parsePalette(reader.nextBytes(32))

  const tiles = decompressHuffmanTiles(reader.rest())
  if (tiles?.length !== 64) {
    return null
  }

  return { palette, tiles, eyeMeta, mouthMeta }
}

export function decode(target: Portraits, bytes: Uint8Array): boolean {
  target.portraits = []
  extractEntries(bytes, 0x10000 + bytes.byteOffset, MAX_PORTRAITS).forEach((entry, i) => {
    const decoded = decodePortrait(entry)
    if (!decoded) return
    target.portraits.push({
      index: i,
      palette: decoded.palette,
      tiles: decoded.tiles,
      eyeMeta: decoded.eyeMeta,
      mouthMeta: decoded.mouthMeta,
    })
  })
  return true
}
