import { TILE_ATLASES } from './selfDrawTilePose'

export const winArtwork = {
  indicator: { texture: 'ring', label: '扎亮牌' }, nine: { texture: 'ring', label: '扎九' },
  rob: { texture: 'slash', label: '抢补杠胡' }, bloom: { texture: 'shock', label: '杠上开花' },
  self: { texture: 'silk', label: '自摸' },
} as const
export const assetUrl = (name: string) => `${import.meta.env.BASE_URL}effects/yingzhou/${name}.webp`
const winTitleName = (kind: string) => kind === 'indicator' || kind === 'nine' ? 'title-zha' : `title-${kind}`
export const winTitleUrl = (kind: string) => assetUrl(winTitleName(kind))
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
export const clamp = (n: number) => Math.min(1, Math.max(0, n))
export function ramp(t: number, from: number, to: number) {
  const k = clamp((t - from) / (to - from))
  return k * k * (3 - 2 * k)
}

const images = new Map<string, HTMLImageElement>()
export function artwork(name: string) {
  let image = images.get(name)
  if (!image) {
    image = new Image()
    image.src = assetUrl(name)
    images.set(name, image)
  }
  return image
}
export function warmWinArtwork() {
  for (const texture of [...Object.values(ROB_KONG_ART), ...Object.values(KONG_BLOOM_ART), ...Object.values(SELF_DRAW_ART), ...Object.values(ZHA_ART), COIN_SPRITE]) artwork(texture)
  for (const [kind, art] of Object.entries(winArtwork)) {
    artwork(art.texture)
    artwork(winTitleName(kind))
  }
}

export function warmCoinPayout() {
  artwork(COIN_SPRITE)
  void document.fonts?.load('italic 900 24px Archivo', '+−0123456789').catch(() => {})
}
