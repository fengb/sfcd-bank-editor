import type { Palette, Tile } from '../graphics'
import { decode } from './decode'

export interface OverlayMeta {
  xTgt: number
  yTgt: number
  xSrc: number
  ySrc: number
}

export interface Portrait {
  index: number
  palette: Palette
  tiles: Tile[]
  eyeMeta: OverlayMeta[]
  mouthMeta: OverlayMeta[]
}

export default class Portraits {
  portraits: Portrait[] = []

  private constructor() {}

  static decode(bytes: Uint8Array): Portraits | null {
    const r = new Portraits()
    try {
      if (!decode(r, bytes)) return null
    } catch {
      return null
    }
    return r
  }
}
