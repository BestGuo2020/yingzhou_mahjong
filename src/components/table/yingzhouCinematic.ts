import { loadDecodedImage } from '../../game/core/presentation/imagePreload'
import { TILE_ATLASES } from './selfDrawTilePose'
import type { CoinMultiplier } from '../../game/variants/yingzhou/coins'

export const winArtwork = {
  indicator: { texture: 'ring', label: '扎亮牌' }, nine: { texture: 'ring', label: '扎九' },
  rob: { texture: 'slash', label: '抢补杠胡' }, bloom: { texture: 'shock', label: '杠上开花' },
  self: { texture: 'silk', label: '自摸' },
} as const
const assetUrl = (name: string) => `${import.meta.env.BASE_URL}effects/yingzhou/${name}.webp`
function winTitleName(kind: string, multiplier: CoinMultiplier) {
  if (kind === 'indicator' || kind === 'nine') return multiplier === 3 ? 'title-zha' : `title-${kind}`
  return multiplier === 3 ? `title-${kind}` : `title-standard-${kind}`
}
export const winTitleUrl = (kind: string, multiplier: CoinMultiplier) => assetUrl(winTitleName(kind, multiplier))
const titleNames = new Set(Object.keys(winArtwork).flatMap(kind => [winTitleName(kind, 1), winTitleName(kind, 3)]))
export const winTitleUrls = [...titleNames].map(assetUrl)
export const COIN_SPRITE = 'gold-coin-turn'
export const ROB_KONG_ART = {
  seal: 'rob-kong-seal', field: 'rob-ink-landscape', bird: 'rob-oriole', clouds: 'rob-gold-clouds',
} as const
export const KONG_BLOOM_ART = {
  table: 'bloom-table', halo: 'bloom-halo', tile: 'bloom-tile', echo: 'bloom-echo', current: 'bloom-current', storm: 'bloom-storm',
} as const
export const SELF_DRAW_ART = {
  table: 'self-lacquer', back: 'self-tile-back', hand: 'self-hand', clouds: 'self-clouds',
  goldDragon: 'self-dragon-gold', pearlDragon: 'self-dragon-pearl', disc: 'self-bronze-disc',
  rack: TILE_ATLASES.rack.name, draw: TILE_ATLASES.draw.name,
} as const
export const ZHA_ART = {
  hall: 'zha-cloud-hall', statue: 'zha-statue', bank: 'zha-cloud-bank', wheel: 'zha-wheel', light: 'zha-pearl-light',
} as const
export const yingzhouEffectTextures = new Set([
  ...Object.values(winArtwork).map(art => art.texture), ...Object.values(ROB_KONG_ART), ...Object.values(KONG_BLOOM_ART),
  ...Object.values(SELF_DRAW_ART), ...Object.values(ZHA_ART), COIN_SPRITE,
])
export const clamp = (n: number) => Math.min(1, Math.max(0, n))
export function ramp(t: number, from: number, to: number) {
  const k = clamp((t - from) / (to - from))
  return k * k * (3 - 2 * k)
}

export type EffectImage = ImageBitmap | HTMLImageElement
const images = new Map<string, EffectImage>()
export async function preloadEffectTexture(name: string): Promise<void> {
  const image = await loadDecodedImage(assetUrl(name))
  // A bitmap created directly from <img> can still decode its WebP lazily.
  // Snapshot painted pixels so the first enlargement or flash only samples them.
  if (typeof OffscreenCanvas === 'function' && window.matchMedia('(hover: none) and (pointer: coarse)').matches) {
    try {
      const atlas = name === TILE_ATLASES.draw.name || name === TILE_ATLASES.rack.name || name === COIN_SPRITE
      const scale = atlas ? 1 : Math.min(1, 1024 / Math.max(image.naturalWidth, image.naturalHeight))
      const surface = new OffscreenCanvas(Math.round(image.naturalWidth * scale), Math.round(image.naturalHeight * scale))
      const ctx = surface.getContext('2d')
      if (ctx) {
        ctx.drawImage(image, 0, 0, surface.width, surface.height)
        images.set(name, surface.transferToImageBitmap())
        return
      }
    } catch { /* The decoded image can still be drawn on older WebViews. */ }
  }
  images.set(name, image)
}

export function artwork(name: string) {
  return images.get(name)
}
