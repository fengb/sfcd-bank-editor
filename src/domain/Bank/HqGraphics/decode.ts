import { parsePalettes } from '../graphics'
import { decompressHuffmanTiles } from '../graphics/huffman'
import { extractSections } from '../util'
import type HqGraphics from './HqGraphics'

const BASE = 0x236e00

export function decode(target: HqGraphics, data: Uint8Array): boolean {
  const sections = extractSections(data, BASE, {
    palettes: 0x00,
    camp: 0x04,
    noShop: 0x08,
    shop: 0x0c,
    text: 0x10,
  })

  target.palettes = parsePalettes(sections.palettes)

  target.camp = decompressHuffmanTiles(sections.camp)!
  target.noShop = decompressHuffmanTiles(sections.noShop)!
  target.shop = decompressHuffmanTiles(sections.shop)!
  target.text = decompressHuffmanTiles(sections.text)!

  return true
}
