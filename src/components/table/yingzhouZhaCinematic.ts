import type { TileType } from '../../game/core/contracts/types'
import { preloadedTileImages } from '../../game/core/presentation/tileAssets'
import { ZHA_BEATS as beat } from '../../game/variants/yingzhou/winMotion'
import { type EffectImage, artwork, clamp, COIN_SPRITE, KONG_BLOOM_ART, ramp, SELF_DRAW_ART, winArtwork, ZHA_ART } from './yingzhouCinematic'

type Brush = CanvasRenderingContext2D
const tau = Math.PI * 2
const wheelPatterns = new WeakMap<Brush, CanvasPattern>()
const scatterTo = [[-.52, -.55], [.32, -.80], [.55, .16]] as const
const motes = Array.from({ length: 52 }, (_, i) => ({
  angle: i * 2.399963, distance: 115 + i * 71 % 470, depth: .34 + (i * 37 % 91) / 91, delay: i * 17 % 125,
}))

function declaredFace(shell: EffectImage, face: HTMLImageElement) {
  const canvas = document.createElement('canvas')
  canvas.width = 168; canvas.height = 224
  const ctx = canvas.getContext('2d')!
  ctx.shadowColor = '#f6c37c'; ctx.shadowBlur = 5
  ctx.drawImage(shell, 0, 0, canvas.width, canvas.height)
  ctx.shadowBlur = 0; ctx.shadowColor = 'transparent'
  const scale = Math.min(113 / face.naturalWidth, 148 / face.naturalHeight)
  const w = face.naturalWidth * scale, h = face.naturalHeight * scale
  ctx.globalCompositeOperation = 'multiply'
  ctx.drawImage(face, 79 - w / 2, 111 - h / 2, w, h)
  return canvas
}

function cloudBanks(ctx: Brush, bank: EffectImage, w: number, h: number, ms: number, reveal: number) {
  const prologue = ramp(ms, 140, beat.tileLands)
  const release = ramp(ms, beat.impact, beat.impact + 490)
  for (const side of [-1, 1]) {
    const width = Math.min(w * .5, 490) * (side < 0 ? 1 : .91)
    const height = width * bank.height / bank.width
    ctx.save()
    ctx.translate(side * (w / 2 + 48 + 132 * (1 - reveal) + 29 * release), h / 2 - height * .85)
    ctx.scale(-side, 1)
    ctx.rotate(side * .045 + .012 * Math.sin(ms / 1200))
    ctx.globalAlpha = prologue * .18 + reveal * .82
    ctx.drawImage(bank, 7 * Math.sin(ms / 840 + side), side * 12 + 5 * Math.cos(ms / 970), width, height)
    ctx.restore()
  }
}

function seatMist(ctx: Brush, bank: EffectImage, baseY: number, ms: number) {
  for (const side of [-1, 1]) {
    ctx.save()
    ctx.translate(side * (245 + 7 * Math.sin(ms / 680 + side)), baseY - (side < 0 ? 77 : 70))
    ctx.scale(-side, 1)
    ctx.globalAlpha = side < 0 ? .91 : .84
    ctx.drawImage(bank, 0, 0, side < 0 ? 342 : 315, side < 0 ? 118 : 108)
    ctx.restore()
  }
}

function halo(ctx: Brush, y: number, radius: number, ms: number) {
  ctx.save(); ctx.translate(0, y); ctx.globalCompositeOperation = 'lighter'
  const aura = ctx.createRadialGradient(0, 0, 0, 0, 0, radius * 1.18)
  aura.addColorStop(0, 'rgba(255,206,116,.23)'); aura.addColorStop(.50, 'rgba(237,162,62,.11)')
  aura.addColorStop(.72, 'rgba(233,160,56,.05)'); aura.addColorStop(.84, 'rgba(255,199,96,.38)')
  aura.addColorStop(.86, 'rgba(255,229,156,.85)'); aura.addColorStop(.88, 'rgba(255,198,87,.22)')
  aura.addColorStop(1, 'rgba(230,162,75,0)')
  ctx.fillStyle = aura; ctx.fillRect(-radius * 1.2, -radius * 1.2, radius * 2.4, radius * 2.4)
  ctx.lineWidth = 1.2; ctx.strokeStyle = '#ffe9ad'
  ctx.globalAlpha = .68 + .13 * Math.sin(ms / 530)
  ctx.beginPath(); ctx.arc(0, 0, radius * .79, 0, tau); ctx.stroke()
  ctx.restore()
}

function wheel(ctx: Brush, metal: CanvasPattern, x: number, y: number, diameter: number,
  angle: number, inscribed: number, opacity: number) {
  if (inscribed <= 0 || opacity <= 0) return
  ctx.save()
  ctx.translate(x, y); ctx.rotate(angle); ctx.scale(diameter, diameter)
  const start = -Math.PI / 2, end = start + tau * inscribed
  ctx.beginPath()
  if (inscribed < 1) {
    ctx.moveTo(0, 0); ctx.arc(0, 0, .72, start, end); ctx.closePath()
  } else ctx.rect(-.5, -.5, 1, 1)
  // Fill the sector directly. Clipping two large image draws to a rotating arc
  // makes Android WebView compile a mask shader in the middle of the charge.
  ctx.fillStyle = metal
  ctx.globalAlpha = opacity
  ctx.fill()
  ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha *= .56
  ctx.fill()
  ctx.strokeStyle = '#ffda87'; ctx.lineWidth = 1 / diameter
  ctx.beginPath(); ctx.arc(0, 0, .486, start, end); ctx.stroke()
  ctx.restore()
}

function pearlLight(ctx: Brush, light: EffectImage, x: number, y: number, width: number, opacity: number) {
  if (opacity <= 0) return
  const h = width * light.height / light.width
  ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = opacity
  ctx.drawImage(light, x - width / 2, y - h / 2, width, h)
  ctx.restore()
}

function traceToPalm(ctx: Brush, light: EffectImage | undefined, x: number, y: number, px: number, py: number,
  side: number, t: number) {
  if (t <= 0 || t >= 1) return
  const cx = x + (side || 1) * 21, cy = py + (y - py) * .24
  const u = 1 - t
  const tipX = u * u * x + 2 * u * t * cx + t * t * px
  const tipY = u * u * y + 2 * u * t * cy + t * t * py
  const alpha = Math.sin(Math.PI * t)
  ctx.save(); ctx.globalCompositeOperation = 'lighter'
  const thread = ctx.createLinearGradient(x, y, px, py)
  thread.addColorStop(0, 'rgba(230,146,41,.08)'); thread.addColorStop(.52, '#f4b956'); thread.addColorStop(1, '#fff4ba')
  ctx.beginPath(); ctx.moveTo(x, y)
  ctx.quadraticCurveTo(x + (cx - x) * t, y + (cy - y) * t, tipX, tipY)
  ctx.strokeStyle = thread; ctx.globalAlpha = alpha * .2; ctx.lineWidth = 5; ctx.stroke()
  ctx.globalAlpha = alpha; ctx.lineWidth = 1.2; ctx.stroke()
  ctx.restore()
  if (light?.width) pearlLight(ctx, light, tipX, tipY, 65, alpha)
}

function triplet(ctx: Brush, front: HTMLCanvasElement, back: EffectImage | undefined, light: EffectImage | undefined,
  w: number, h: number, px: number, py: number, ms: number) {
  const scatter = clamp((ms - beat.impact) / 740)
  const launch = 1 - (1 - scatter) ** 2
  if (scatter === 1) return
  for (let i = 0; i < 3; i++) {
    const side = i - 1, start = beat.cardsIn + i * 81
    const arrive = ramp(ms, start, start + 450)
    if (!arrive) continue
    const [dx, dy] = scatterTo[i]
    const x = side * (91 + 77 * (1 - arrive)) + w * dx * launch
    const y = h * .24 - Math.abs(side) * 21 + (1 - arrive) * 119 - Math.sin(arrive * Math.PI) * 19 + h * dy * launch
    const size = (84 + 35 * (1 - arrive)) * (1 + (side < 0 ? .42 : -.27) * scatter)
    const turn = (1 - arrive) * 1.24 + scatter * (i + 1.5) * Math.PI
    ctx.save()
    ctx.translate(x, y)
    ctx.rotate(side * (.19 + (1 - arrive) * .27) + launch * (i % 2 ? 1.1 : -.95))
    ctx.transform(.17 + .83 * Math.abs(Math.cos(turn)), .065 * side, -.09 * side, .8 + .08 * arrive, 0, 0)
    ctx.globalAlpha = ramp(arrive, 0, .23) * (1 - ramp(scatter, .64, 1))
    const image = Math.cos(turn) < 0 && back?.width ? back : front
    ctx.drawImage(image, -size / 2, -size * .67, size, size * 1.34)
    ctx.restore()
    const flow = ramp(ms, beat.wheel + i * 125, beat.focus + i * 105)
    traceToPalm(ctx, light, x - side * 3, y - size * .56, px, py, side, flow)
  }
}

function goldDust(ctx: Brush, coin: EffectImage | undefined, w: number, h: number, ms: number, visible: number) {
  for (const [i, f] of motes.entries()) {
    const flying = i % 5 === 0
    const age = clamp((ms - beat.impact - f.delay) / (960 + 560 * f.depth))
    if (flying && (!coin?.width || age <= 0 || age >= 1)) continue
    const drift = .07 * Math.sin(ms / 840 + i)
    const radius = flying ? 50 + (w * .27 + f.distance) * (1 - (1 - age) ** 2) : f.distance
    const x = Math.cos(f.angle + drift) * radius * w / 1000
    const y = Math.sin(f.angle + drift) * radius * .64 + (flying ? h * .06 + age * age * 60 : 14 * Math.sin(ms / 710 + i))
    ctx.save(); ctx.translate(x, y); ctx.rotate(f.angle + ms * .0005)
    if (flying && coin) {
      const phase = Math.floor(ms / 36 * f.depth + i * 3) % 48
      const size = 16 + f.depth * 20 + age * 9
      ctx.globalAlpha = ramp(age, 0, .08) * (1 - ramp(age, .6, 1))
      ctx.drawImage(coin, phase % 8 * 72, Math.floor(phase / 8) * 72, 72, 72, -size / 2, -size / 2, size, size)
    } else {
      const r = .6 + 1.9 * f.depth
      ctx.globalAlpha = visible * (.34 + .29 * Math.sin(ms / 420 + i))
      ctx.fillStyle = i % 3 ? '#eeb36b' : '#ffe8ae'
      ctx.beginPath(); ctx.ellipse(0, 0, r * 1.3, r * .59, 0, 0, tau); ctx.fill()
    }
    ctx.restore()
  }
}

export function createZhaPainter(declared: TileType) {
  const face = preloadedTileImages().get(declared), shell = artwork(KONG_BLOOM_ART.tile)
  const back = artwork(SELF_DRAW_ART.back), coin = artwork(COIN_SPRITE)
  const hall = artwork(ZHA_ART.hall), statue = artwork(ZHA_ART.statue), bank = artwork(ZHA_ART.bank)
  const metal = artwork(ZHA_ART.wheel), light = artwork(ZHA_ART.light), corona = artwork(winArtwork.indicator.texture)
  let front: HTMLCanvasElement | null = null
  let wheelPattern: CanvasPattern | null = null
  return (ctx: Brush, ms: number) => {
    if (metal?.width && !wheelPattern) {
      wheelPattern = wheelPatterns.get(ctx) ?? null
      if (!wheelPattern) {
        wheelPattern = ctx.createPattern(metal, 'no-repeat')
        if (wheelPattern) {
          wheelPattern.setTransform(new DOMMatrix().translate(-.5, -.5).scale(1 / metal.width, 1 / metal.height))
          wheelPatterns.set(ctx, wheelPattern)
        }
      }
    }
    const scale = Math.min(ctx.canvas.width / 1000, ctx.canvas.height / 560)
    const w = ctx.canvas.width / scale, h = ctx.canvas.height / scale
    ctx.setTransform(scale, 0, 0, scale, ctx.canvas.width / 2, ctx.canvas.height / 2)
    ctx.clearRect(-w / 2, -h / 2, w, h)
    const reveal = ramp(ms, beat.tileLands, beat.tileLands + 320)
    ctx.save()
    if (reveal > 0) {
      const push = ramp(ms, beat.tileLands, beat.impact), after = ramp(ms, beat.impact, beat.fade)
      const age = ms - beat.impact
      if (hall?.width) {
        const s = Math.max(w / hall.width, h / hall.height) * (1.045 + .025 * push)
        const width = hall.width * s, height = hall.height * s
        ctx.drawImage(hall, -width / 2, -height / 2, width, height)
      }
      const height = h * (.775 + .055 * push - .025 * after)
      const width = height * (statue?.width ? statue.width / statue.height : .8)
      const top = -h * .438 + (1 - reveal) * 23
      // The pearl is at (51%, 54.3%) of the sculpture. Parallax, rings and flare share this anchor.
      const px = width * .01, py = top + height * .543
      const haloY = top + height * .20
      const charge = ramp(ms, beat.wheel, beat.focus + 260)
      const dissolve = 1 - ramp(age, -20, 370)
      halo(ctx, haloY, height * .216, ms)
      if (wheelPattern) {
        wheel(ctx, wheelPattern, px, py, 340 + 150 * charge, .36 - charge * 1.18, ramp(ms, beat.wheel, beat.focus), dissolve)
        wheel(ctx, wheelPattern, px, py, 260 + 135 * charge, -.5 + charge * .86, ramp(ms, beat.wheel + 110, beat.focus + 120), dissolve * .8)
      }
      if (statue?.width) {
        ctx.globalAlpha = .5 + .5 * ramp(ms, beat.tileLands, beat.cardsIn + 280)
        ctx.drawImage(statue, -width / 2, top, width, height); ctx.globalAlpha = 1
      }
      if (bank?.width) seatMist(ctx, bank, top + height, ms)
      if (wheelPattern) {
        wheel(ctx, wheelPattern, px, py, 142 + 132 * charge, .48 - charge * .77, ramp(ms, beat.wheel + 230, beat.focus + 170), .77 * dissolve)
        wheel(ctx, wheelPattern, px, py, 61 + 27 * charge, -.44 + charge * 1.52, charge, dissolve)
      }
      // Keep the carved face lit while letting the title read against the lower robes.
      if (age > -90) {
        const shade = ctx.createLinearGradient(0, -h * .19, 0, h * .45)
        shade.addColorStop(0, 'rgba(27,13,10,0)'); shade.addColorStop(.50, 'rgba(30,15,10,.70)')
        shade.addColorStop(1, 'rgba(29,13,11,.54)')
        ctx.globalAlpha = ramp(age, -90, 270); ctx.fillStyle = shade; ctx.fillRect(-w / 2, -h / 2, w, h); ctx.globalAlpha = 1
      }
      if (!front && face?.naturalWidth && shell?.width) front = declaredFace(shell, face)
      if (front) triplet(ctx, front, back, light, w, h, px, py, ms)
      goldDust(ctx, coin, w, h, ms, reveal)
      if (light?.width) {
        const focus = ramp(ms, beat.focus - 300, beat.impact)
        const flash = ramp(age, -125, 0) * (1 - ramp(age, 0, 360))
        pearlLight(ctx, light, px, py, 32 + 145 * charge + 220 * focus + w * 1.32 * flash,
          (.36 + .58 * focus) * (1 - ramp(age, 150, 520)))
      }
      if (corona?.width && age >= 0 && age < 670) {
        const spread = 1 - (1 - clamp(age / 670)) ** 3, size = 82 + spread * w * 1.16
        ctx.save(); ctx.globalCompositeOperation = 'lighter'
        ctx.globalAlpha = .50 * (1 - ramp(age, 115, 670))
        ctx.drawImage(corona, px - size / 2, py - size * .28, size, size * .56); ctx.restore()
      }
    }
    if (bank?.width) cloudBanks(ctx, bank, w, h, ms, reveal)
    // Dip through the same warm shadow at either cut; the wall counter never shows through the sculpture.
    const shade = '#21120e'
    if (reveal < 1) {
      if (reveal > 0) {
        ctx.globalCompositeOperation = 'destination-in'; ctx.globalAlpha = reveal
        ctx.fillStyle = '#000'; ctx.fillRect(-w / 2, -h / 2, w, h)
      }
      ctx.globalCompositeOperation = 'destination-over'
      ctx.globalAlpha = .17 * ramp(ms, 100, 950) + .81 * ramp(ms, beat.tileLands - 120, beat.tileLands + 24)
      ctx.fillStyle = shade; ctx.fillRect(-w / 2, -h / 2, w, h)
    } else if (ms > beat.fade) {
      ctx.globalAlpha = .92 * ramp(ms, beat.fade, beat.fade + 145)
      ctx.fillStyle = shade; ctx.fillRect(-w / 2, -h / 2, w, h)
    }
    ctx.restore()
    return reveal === 1 && !!hall?.width
  }
}
