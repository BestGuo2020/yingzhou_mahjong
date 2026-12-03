// Keep the original title pixels and a narrow, prepainted highlight. Translating
// the strip along X gives the same projection as sliding the gradient along its normal.
export function makeWinTitleArt(image: HTMLImageElement) {
  const width = image.naturalWidth, height = image.naturalHeight
  const base = document.createElement('canvas')
  base.width = width; base.height = height
  const ink = base.getContext('2d')
  if (!ink) return
  ink.drawImage(image, 0, 0)
  const dx = Math.sin(112 * Math.PI / 180), dy = -Math.cos(112 * Math.PI / 180)
  const span = width * dx + height * dy, halfBand = .09 * span
  const band = document.createElement('canvas')
  band.width = Math.ceil((2 * halfBand + height * dy) / dx) + 2
  band.height = height
  const light = band.getContext('2d')
  if (!light) return
  const x = band.width / 2, y = height / 2
  const shine = light.createLinearGradient(x - halfBand * dx, y - halfBand * dy, x + halfBand * dx, y + halfBand * dy)
  shine.addColorStop(0, 'transparent'); shine.addColorStop(.5, '#fff4c9ad'); shine.addColorStop(1, 'transparent')
  light.fillStyle = shine
  light.fillRect(0, 0, band.width, height)
  return { base, band, travel: span / dx }
}

type WinTitleArt = NonNullable<ReturnType<typeof makeWinTitleArt>>

export function bindWinTitle(surface: HTMLCanvasElement, art: WinTitleArt) {
  const ctx = surface.getContext('2d')
  if (!ctx) return
  const { base, band, travel } = art
  surface.width = base.width; surface.height = base.height
  ctx.drawImage(base, 0, 0)
  let last = 0, left = 0, right = 0
  return (progress: number) => {
    if (progress === last) return
    last = progress
    if (right > left) {
      const w = right - left
      ctx.clearRect(left, 0, w, base.height)
      ctx.drawImage(base, left, 0, w, base.height, left, 0, w, base.height)
    }
    const x = (base.width - band.width) / 2 + (progress * 1.9 - .95) * travel
    left = Math.max(0, Math.floor(x) - 1)
    right = Math.min(base.width, Math.ceil(x + band.width) + 1)
    if (right <= left) return
    ctx.globalCompositeOperation = 'source-atop'
    ctx.drawImage(band, x, 0)
    ctx.globalCompositeOperation = 'source-over'
  }
}
