import type { ColorIndex, Palette, PixelGrid, Tile } from '@/domain/Bank/graphics'
import { CHANNEL_LEVELS } from '@/utils/color'

export type CachedImage = {
  blob: Blob
  url: string
}

const imageCache = new Map<string, WeakRef<CachedImage>>()

const fallbackImage: CachedImage = { blob: new Blob(), url: '' }

const imageCacheFinalizers = new FinalizationRegistry((held: { key: string; url: string }) => {
  const entry = imageCache.get(held.key)
  if (entry && !entry.deref()) {
    imageCache.delete(held.key)
  }
  if (held.url) URL.revokeObjectURL(held.url)
})

export type TileBlockLayout = {
  grid: number[][]
  cols: number
  rows: number
}

export type PixelMatrix = ColorIndex[] & {
  width: number
  height: number
}

export function parseTileBlockLayout(layout: string | string[] | number[][]): TileBlockLayout {
  const rows = Array.isArray(layout) ? layout : layout.split(',')
  const grid = rows.map((row) =>
    Array.isArray(row)
      ? row
      : row
          .trim()
          .split(/\s+/)
          .filter(Boolean)
          .map((tok) => {
            if (tok === '--' || tok === '..') return -1
            const n = parseInt(tok, 16)
            return Number.isNaN(n) ? -1 : n
          }),
  )
  const rowCount = grid.length || 1
  const colCount = Math.max(...grid.map((row) => row.length)) || 1
  return {
    grid,
    cols: colCount,
    rows: rowCount,
  }
}

export function asPixelMatrix(tiles: Tile[], layout: TileBlockLayout): PixelMatrix {
  const { cols, rows, grid } = layout
  const width = cols * 8
  const height = rows * 8
  const pixels = new Array<ColorIndex>(width * height).fill(0)

  for (let r = 0; r < grid.length; r++) {
    const row = grid[r]!
    for (let c = 0; c < row.length; c++) {
      const idx = row[c]!
      const tile = tiles[idx]
      if (!tile) continue
      const ox = c * 8
      const oy = r * 8
      const tilePixels = tile.pixels
      for (let py = 0; py < 8; py++) {
        for (let px = 0; px < 8; px++) {
          pixels[(oy + py) * width + (ox + px)] = tilePixels[px]![py]!
        }
      }
    }
  }
  return Object.assign(pixels, { width, height })
}

export function asTiles(matrix: PixelMatrix, layout: TileBlockLayout): Tile[] {
  const { grid } = layout
  const tiles: Tile[] = []

  for (let r = 0; r < grid.length; r++) {
    const row = grid[r]!
    for (let c = 0; c < row.length; c++) {
      const idx = row[c]!
      if (idx < 0) continue
      const ox = c * 8
      const oy = r * 8
      const pixels = Array.from({ length: 8 }, (_, px) =>
        Array.from({ length: 8 }, (_, py) => matrix[(oy + py) * matrix.width + (ox + px)]!),
      )
      tiles[idx] = { pixels: pixels as PixelGrid }
    }
  }

  return tiles
}

export function renderImageData(matrix: PixelMatrix, palette: Palette): ImageData {
  const pal = palette.map((color) => {
    const r = CHANNEL_LEVELS[color[0]]
    const g = CHANNEL_LEVELS[color[1]]
    const b = CHANNEL_LEVELS[color[2]]
    return (255 << 24) | (b << 16) | (g << 8) | r
  })
  // Keep base color fully transparent
  pal[0] = 0

  const imageData = new ImageData(matrix.width, matrix.height)
  const buf = new Uint32Array(imageData.data.buffer)

  for (let i = 0; i < matrix.length; i++) {
    buf[i] = pal[matrix[i]!]!
  }
  return imageData
}

export function renderTileBlockImage(
  tiles: Tile[],
  palette: Palette,
  layout: TileBlockLayout,
): CachedImage {
  const key = JSON.stringify({ tiles, palette, layout })
  const cached = imageCache.get(key)?.deref()
  if (cached) {
    return cached
  }

  const canvas = document.createElement('canvas')
  const ctx = canvas.getContext('2d')
  if (!ctx) {
    return fallbackImage
  }

  const matrix = asPixelMatrix(tiles, layout)
  const imageData = renderImageData(matrix, palette)
  canvas.width = imageData.width
  canvas.height = imageData.height
  ctx.putImageData(imageData, 0, 0)

  const dataUrl = canvas.toDataURL('image/png')
  const [, base64] = dataUrl.split(',')
  const bytes = Uint8Array.fromBase64(base64!)
  const blob = new Blob([bytes], { type: 'image/png' })
  const url = URL.createObjectURL(blob)
  const result = { blob, url }
  imageCache.set(key, new WeakRef(result))
  imageCacheFinalizers.register(result, { key, url })
  return result
}
