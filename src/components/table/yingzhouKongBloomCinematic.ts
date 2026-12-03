import type { TileType } from '../../game/core/contracts/types'
import { preloadedTileImages } from '../../game/core/presentation/tileAssets'
import { KONG_BLOOM_BEATS as beat } from '../../game/variants/yingzhou/winMotion'
import { artwork, clamp, COIN_SPRITE, KONG_BLOOM_ART, ramp, winArtwork } from './yingzhouCinematic'

type Brush = CanvasRenderingContext2D
const tau = Math.PI * 2
const flecks = Array.from({ length: 46 }, (_, i) => ({
  angle: i * 2.399963, depth: .32 + (i * 37 % 89) / 89, spin: .8 + i % 5 * .37,
  distance: 200 + i * 73 % 390, size: 1.8 + i * 13 % 7, delay: i * 23 % 135,
}))

function cover(ctx: Brush, image: HTMLImageElement, width: number, height: number, zoom: number) {
  const scale = Math.max(width / image.naturalWidth, height / image.naturalHeight) * zoom
  const w = image.naturalWidth * scale, h = image.naturalHeight * scale
  ctx.drawImage(image, -w / 2, -h / 2, w, h)
}

// Draw the real supplement on the ivory front, preserving the aspect ratio of suit and honor faces.
function paintTile(ctx: Brush, shell: HTMLImageElement, face: HTMLImageElement, ms: number, y: number) {
  const rise = ramp(ms, 140, 1140)
  const open = ramp(ms, 540, 1590)
  const fold = ramp(ms, beat.rush, beat.through - 30)
  ctx.save()
  ctx.translate(0, y)
  ctx.scale((.58 + .42 * rise) * (1 - .91 * fold), 1 - .91 * fold)
  ctx.rotate(-.115 * (1 - rise) + .019 * Math.sin(ms / 490))
  ctx.globalAlpha *= rise * (1 - fold)
  // Four rectangular afterimages hinge out from the base of a single opaque tile.
  const echo = artwork(KONG_BLOOM_ART.echo)
  if (echo?.naturalWidth) for (const wing of [-2, 2, -1, 1]) {
    ctx.save()
    ctx.translate(0, 56)
    ctx.rotate(wing * .46 * open)
    ctx.globalAlpha *= .82
    ctx.drawImage(echo, -39, -153 + 6 * Math.abs(wing), 78, 149 - 6 * Math.abs(wing))
    ctx.restore()
  }
  ctx.drawImage(shell, -60, -82, 120, 160)
  const scale = Math.min(75 / face.naturalWidth, 101 / face.naturalHeight)
  const w = face.naturalWidth * scale, h = face.naturalHeight * scale
  ctx.globalCompositeOperation = 'multiply'
  ctx.drawImage(face, -3 - w / 2, -1 - h / 2, w, h)
  ctx.restore()
}

function paintColumn(ctx: Brush, foot: number, y: number, rise: number, ms: number) {
  ctx.save()
  ctx.globalCompositeOperation = 'lighter'
  const beam = ctx.createLinearGradient(0, y - 65, 0, foot)
  beam.addColorStop(0, 'rgba(255,207,111,0)'); beam.addColorStop(.63, 'rgba(255,190,67,.4)'); beam.addColorStop(1, '#ffe8a1')
  ctx.fillStyle = beam
  for (const breadth of [24, 10, 1.6]) {
    ctx.globalAlpha = rise * (breadth === 24 ? .20 : .75)
    ctx.beginPath()
    ctx.moveTo(-1.2, foot); ctx.lineTo(-breadth, y - 70); ctx.lineTo(breadth, y - 70); ctx.lineTo(1.2, foot); ctx.fill()
  }
  ctx.translate(0, foot)
  ctx.scale(1, .19)
  const light = ctx.createRadialGradient(0, 0, 0, 0, 0, 104)
  light.addColorStop(0, '#fff0b3'); light.addColorStop(.28, 'rgba(255,187,64,.62)'); light.addColorStop(1, 'rgba(210,127,31,0)')
  ctx.globalAlpha = rise * (.82 + .12 * Math.sin(ms / 260))
  ctx.fillStyle = light; ctx.fillRect(-104, -104, 208, 208)
  ctx.restore()
}

// Warp a forked discharge in adjoining strips. Both endpoints stay pinned as the plasma bends.
function paintArc(ctx: Brush, texture: HTMLImageElement, x: number, y: number, endX: number, endY: number,
  ms: number, advance: number, opacity: number, phase: number, gold = false) {
  if (!advance || !opacity) return
  const length = Math.hypot(endX - x, endY - y)
  const row = texture.naturalHeight / 2
  const breadth = length * (.28 + .035 * Math.sin(ms / 160 + phase))
  const bend = (u: number) => Math.sin(u * Math.PI) * (14 * Math.sin(u * 9 + ms / 235 + phase) + 5 * Math.sin(u * 24 - ms / 130))
  ctx.save()
  ctx.translate(x, y); ctx.rotate(Math.atan2(endY - y, endX - x))
  ctx.globalCompositeOperation = 'lighter'
  ctx.globalAlpha = opacity * (.88 + .11 * Math.sin(ms / 103 + phase))
  for (let i = 0; i < Math.ceil(advance * 12); i++) {
    const u = i / 12, next = Math.min((i + 1) / 12, advance)
    const span = length * (next - u), offset = bend(u)
    ctx.save()
    ctx.transform(1, (bend(next) - offset) / span, 0, 1, u * length, offset)
    ctx.drawImage(texture, u * texture.naturalWidth, gold ? row : 0, (next - u) * texture.naturalWidth, row,
      0, -breadth / 2, span + .15, breadth)
    ctx.restore()
  }
  ctx.restore()
}

function paintDebris(ctx: Brush, coin: HTMLImageElement | undefined, ms: number, width: number, height: number) {
  const released = ms >= beat.impact
  const passage = ramp(ms, beat.rush, beat.through)
  for (const [i, f] of flecks.entries()) {
    const angle = f.angle + .1 * Math.sin(ms / 1150 + i)
    const age = clamp((ms - beat.impact - f.delay) / (950 + 850 * f.depth))
    const outward = 1 - (1 - age) ** 2
    const opacity = released ? ramp(age, 0, .07) * (1 - ramp(age, .66, 1))
      : ramp(ms, 160 + i * 9, 780 + i * 8) * (1 - passage)
    if (!opacity) continue
    const distance = released ? 36 + (f.distance + 80) * outward : (224 + f.distance * .64) * (1 + .48 * passage)
    const x = Math.cos(angle) * distance * (width / 1000)
    const y = Math.sin(angle) * distance * .61 + (released ? age * age * 66 : Math.cos(i + ms / 1100) * 22 - height * .035)
    ctx.save()
    ctx.translate(x, y); ctx.rotate(f.angle * .8 + ms * .00027 * f.spin)
    ctx.globalAlpha = opacity * Math.min(1, .48 + f.depth * .46)
    if (coin?.naturalWidth && i % 5 === 0) {
      const phase = Math.floor(ms / 33 * f.spin + i * 5) % 48
      const size = (16 + 26 * f.depth) * (released ? .72 + age * .8 : 1)
      ctx.drawImage(coin, (phase % 8) * 72, Math.floor(phase / 8) * 72, 72, 72, -size / 2, -size / 2, size, size)
    } else if (i % 7 === 2) {
      const size = f.size * (1.5 + f.depth)
      ctx.scale(1, .58 + .3 * Math.sin(ms * .002 + i))
      ctx.fillStyle = i % 2 ? '#c49a59' : '#b64c31'
      ctx.beginPath(); ctx.moveTo(-size, -size * .26); ctx.lineTo(size * .12, -size * .48)
      ctx.lineTo(size * .38, size * .18); ctx.lineTo(-size * .78, size * .34); ctx.fill()
      ctx.fillStyle = i % 2 ? '#f9df96' : '#eab17a'
      ctx.beginPath(); ctx.moveTo(size * .12, -size * .48); ctx.lineTo(size, -size * .1)
      ctx.lineTo(size * .92, size * .23); ctx.lineTo(size * .38, size * .18); ctx.fill()
    } else {
      const fold = Math.sin(ms * .0024 * f.spin + i)
      const size = f.size * f.depth * (i % 4 === 1 ? 1.9 : .8)
      ctx.scale(1, .25 + .75 * Math.abs(fold))
      ctx.fillStyle = fold > 0 ? '#f8dc98' : '#a76a2d'
      ctx.beginPath(); ctx.moveTo(-size, -size * .18); ctx.lineTo(size * .4, -size * .31)
      ctx.lineTo(size, size * .06); ctx.lineTo(-size * .48, size * .4); ctx.fill()
    }
    ctx.restore()
  }
}

function paintStrike(ctx: Brush, ms: number, y: number, shock: HTMLImageElement | undefined) {
  const age = ms - beat.impact
  if (ms < beat.through - 220 || age > 900) return
  const flash = ramp(ms, beat.through - 220, beat.impact) * (1 - ramp(age, 0, 330))
  ctx.save()
  ctx.translate(0, y)
  ctx.globalCompositeOperation = 'lighter'
  if (age >= 0 && shock?.naturalWidth) {
    const spread = 1 - (1 - clamp(age / 820)) ** 3
    const w = 55 + spread * 1010, h = 45 + spread * 535
    ctx.globalAlpha = (1 - ramp(age, 180, 900)) * .87
    ctx.drawImage(shock, -w / 2, -h / 2, w, h)
  }
  const radius = 12 + 95 * flash
  const light = ctx.createRadialGradient(0, 0, 0, 0, 0, radius)
  light.addColorStop(0, '#ffffed'); light.addColorStop(.065, '#fff4c6')
  light.addColorStop(.21, 'rgba(255,202,110,.65)'); light.addColorStop(.55, 'rgba(244,158,51,.12)'); light.addColorStop(1, 'rgba(238,154,37,0)')
  ctx.fillStyle = light; ctx.globalAlpha = flash
  ctx.fillRect(-radius, -radius, radius * 2, radius * 2)
  for (let i = 0; i < 11; i++) {
    const length = (48 + i * 57 % 135) * flash
    ctx.save(); ctx.rotate(i * 2.399963 + age * .00012)
    ctx.fillStyle = i % 3 ? 'rgba(255,203,114,.33)' : 'rgba(255,235,173,.72)'
    ctx.beginPath(); ctx.moveTo(0, -1.3); ctx.lineTo(length, 0); ctx.lineTo(0, 1.3); ctx.fill(); ctx.restore()
  }
  ctx.scale(4.6, .09); ctx.fillStyle = light; ctx.fillRect(-radius, -radius, radius * 2, radius * 2)
  ctx.restore()
}

export function createKongBloomPainter(supplement: TileType) {
  const face = preloadedTileImages().get(supplement)
  const table = artwork(KONG_BLOOM_ART.table), shell = artwork(KONG_BLOOM_ART.tile)
  const halo = artwork(KONG_BLOOM_ART.halo), storm = artwork(KONG_BLOOM_ART.storm)
  const arc = artwork(KONG_BLOOM_ART.current)
  const coin = artwork(COIN_SPRITE), shock = artwork(winArtwork.bloom.texture)
  return (ctx: Brush, ms: number) => {
    const scale = Math.min(ctx.canvas.width / 1000, ctx.canvas.height / 560)
    const w = ctx.canvas.width / scale, h = ctx.canvas.height / scale
    ctx.setTransform(scale, 0, 0, scale, ctx.canvas.width / 2, ctx.canvas.height / 2)
    ctx.clearRect(-w / 2, -h / 2, w, h)
    const rise = ramp(ms, 160, 1170)
    const rush = ramp(ms, beat.rush, beat.through)
    const change = ramp(ms, beat.rush + 190, beat.through + 40)
    const zoom = 1 + .045 * rise + .11 * ramp(ms, beat.charge, beat.rush) + 1.78 * rush * rush
    const eye = -h * .115, eyeY = eye * (1 - rush)
    const foot = h * .295 - eye
    const tileY = (1 - rise) * foot * .65 + Math.sin(ms / 465) * 2.5
    ctx.save()
    if (table?.naturalWidth && change < 1) {
      ctx.save()
      ctx.translate(0, eyeY); ctx.scale(zoom, zoom); ctx.translate(0, -eye)
      cover(ctx, table, w, h, 1)
      ctx.restore()
    }
    if (storm?.naturalWidth && change > 0) {
      ctx.globalAlpha = change
      cover(ctx, storm, w, h, 1.09 - .08 * ramp(ms, beat.impact, beat.end))
      ctx.globalAlpha = 1
    }
    if (change < 1) {
      ctx.save()
      ctx.translate(0, eyeY); ctx.scale(zoom, zoom)
      if (halo?.naturalWidth) {
        ctx.save()
        const size = 190 + 132 * rise + 48 * ramp(ms, beat.charge, beat.rush)
        ctx.globalAlpha = ramp(ms, 200, 860) * (1 - change)
        ctx.scale(1, .88); ctx.rotate(-.17 + ms * .00023)
        ctx.drawImage(halo, -size / 2, -size / 2, size, size)
        ctx.restore()
      }
      paintColumn(ctx, foot, tileY, rise * (1 - change), ms)
      if (shell?.naturalWidth && face?.naturalWidth) paintTile(ctx, shell, face, ms, tileY)
      ctx.restore()
    }
    const current = ramp(ms, beat.charge, beat.charge + 330) * (1 - ramp(ms, beat.impact, beat.impact + 230))
    if (current > 0 && arc?.naturalWidth) {
      const catchEdge = 1 - ramp(ms, beat.rush - 120, beat.through - 90)
      const target = eyeY + tileY * zoom * catchEdge
      for (const side of [-1, 1]) {
        const start = beat.charge + (side > 0 ? 210 : 0)
        paintArc(ctx, arc, side * w * .55, eyeY - (side > 0 ? 120 : 62), side * 51 * catchEdge, target,
          ms, ramp(ms, start, start + 510), current, side * 3.6)
      }
      paintArc(ctx, arc, w * .032, -h * .55, 0, target - 65 * catchEdge, ms,
        ramp(ms, beat.rush - 260, beat.rush + 150), current, 1.8, true)
    }
    paintDebris(ctx, coin, ms, w, h)
    paintStrike(ctx, ms, eyeY, shock)
    // Rise off the live felt into the low camera angle without superimposing two sets of tiles.
    const lift = ramp(ms, 170, 630)
    if (lift < 1) {
      const edge = h / 2 - lift * (h + 58)
      const wipe = ctx.createLinearGradient(0, edge, 0, edge + 58)
      wipe.addColorStop(0, 'transparent'); wipe.addColorStop(1, '#000')
      ctx.globalCompositeOperation = 'destination-in'
      ctx.fillStyle = wipe; ctx.fillRect(-w / 2, -h / 2, w, h)
    }
    ctx.restore()
    return lift === 1 && !!table?.naturalWidth && !!storm?.naturalWidth
  }
}
