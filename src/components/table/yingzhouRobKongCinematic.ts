import type { TileType } from '../../game/core/contracts/types'
import { preloadedTileImages } from '../../game/core/presentation/tileAssets'
import { ROB_KONG_BEATS as beat } from '../../game/variants/yingzhou/winMotion'
import { type EffectImage, artwork, clamp, ramp, ROB_KONG_ART, winArtwork } from './yingzhouCinematic'

type Brush = CanvasRenderingContext2D
const sparks = Array.from({ length: 48 }, (_, i) => ({
  angle: i * 2.399963, speed: 180 + i * 67 % 410, depth: .4 + (i * 37 % 100) / 100,
  delay: i * 19 % 155, size: 1.1 + (i * 13 % 23) / 7,
}))

// Make one lacquer-and-gold impression of the actual contested face. Both shots reuse it.
function lacquerTile(face: HTMLImageElement) {
  const tile = document.createElement('canvas')
  tile.width = 92
  tile.height = 112
  const ctx = tile.getContext('2d')!
  const w = Math.min(62, 78 * face.naturalWidth / face.naturalHeight)
  const h = w * face.naturalHeight / face.naturalWidth
  ctx.drawImage(face, (92 - w) / 2, (101 - h) / 2, w, h)
  const ink = ctx.getImageData(0, 0, 92, 112)
  for (let i = 0; i < ink.data.length; i += 4) {
    const light = (.30 * ink.data[i] + .59 * ink.data[i + 1] + .11 * ink.data[i + 2]) / 255
    ink.data[i] = 252
    ink.data[i + 1] = 212
    ink.data[i + 2] = 140
    ink.data[i + 3] *= 1 - light * .9
  }
  ctx.putImageData(ink, 0, 0)
  ctx.globalCompositeOperation = 'destination-over'
  const enamel = ctx.createLinearGradient(8, 0, 75, 102)
  enamel.addColorStop(0, '#76604b'); enamel.addColorStop(.29, '#403126'); enamel.addColorStop(1, '#140e0b')
  const rim = ctx.createLinearGradient(0, 0, 80, 98)
  rim.addColorStop(0, '#fff3c8'); rim.addColorStop(.34, '#e6bd7c'); rim.addColorStop(.58, '#81532c'); rim.addColorStop(1, '#bc884a')
  ctx.beginPath(); ctx.roundRect(4, 2, 77, 91, 9)
  ctx.strokeStyle = rim; ctx.lineWidth = 3; ctx.stroke()
  ctx.fillStyle = enamel; ctx.fill()
  const bevel = ctx.createLinearGradient(4, 102, 87, 84)
  bevel.addColorStop(0, '#b98c55'); bevel.addColorStop(.14, '#61412b'); bevel.addColorStop(.86, '#251810'); bevel.addColorStop(1, '#8e6943')
  for (let depth = 1; depth <= 10; depth++) {
    ctx.beginPath(); ctx.roundRect(4 + depth * .53, 2 + depth * 1.43, 77, 91, 9)
    ctx.fillStyle = bevel; ctx.fill()
  }
  return tile
}

const formation = [[-176, 4, -.23], [-8, -105, .08], [13, 107, .13], [179, -5, .26]] as const

function paintFormation(ctx: Brush, tile: HTMLCanvasElement, ms: number) {
  const breakUp = ramp(ms, beat.takeoff, beat.tileLands - 55)
  const alpha = 1 - breakUp
  if (alpha <= 0) return
  const settle = ramp(ms, 30, beat.takeoff)
  ctx.save()
  ctx.translate(0, 6)
  ctx.scale(.85 + settle * .15, .85 + settle * .15)
  ctx.save()
  // A local pool of lacquer hides the wall counter while the fourth tile is poised.
  ctx.scale(1, .73)
  const pool = ctx.createRadialGradient(0, 0, 0, 0, 0, 320)
  pool.addColorStop(0, '#372319'); pool.addColorStop(.45, '#23170e')
  pool.addColorStop(.68, 'rgba(39,25,16,.81)'); pool.addColorStop(1, 'rgba(30,18,9,0)')
  ctx.globalAlpha = alpha
  ctx.fillStyle = pool; ctx.fillRect(-320, -320, 640, 640)
  ctx.restore()
  const seal = artwork(ROB_KONG_ART.seal)
  if (seal?.width) {
    ctx.save()
    ctx.transform(1, -.07, .12, .61, 0, 0)
    ctx.globalAlpha = alpha
    const inscribe = ramp(ms, 30, 665)
    ctx.beginPath(); ctx.moveTo(0, 0)
    ctx.arc(0, 0, 330, -2.5, -2.5 + Math.PI * 2 * inscribe); ctx.closePath(); ctx.clip()
    ctx.drawImage(seal, -200, -200, 400, 400)
    ctx.restore()
  }
  formation.forEach(([x, y, roll], i) => {
    const arrival = ramp(ms, i * 65, 345 + i * 80)
    const fourth = i === 3
    ctx.save()
    ctx.translate(x + (fourth ? breakUp * 88 : 0), y - (1 - arrival) * 39 - (fourth ? 26 + breakUp * 69 : 0))
    ctx.rotate(roll + (fourth ? breakUp * .57 : 0))
    ctx.globalAlpha = alpha * arrival
    ctx.drawImage(tile, -27, -32, 54, fourth ? 66 : 58)
    ctx.restore()
  })
  ctx.restore()
}

// Open the painting out of the same diagonal as the intercepting stroke.
const cutAngle = -.265
function paintCut(ctx: Brush, ms: number, width: number) {
  const draw = ramp(ms, beat.cut, beat.tileLands)
  const fade = 1 - ramp(ms, beat.tileLands, beat.painting + 90)
  if (!draw || !fade) return
  ctx.save()
  ctx.rotate(cutAngle)
  const length = width * 1.25
  const head = length * (draw - .5)
  const line = ctx.createLinearGradient(-length / 2, 0, head, 0)
  line.addColorStop(0, 'rgba(242,151,56,0)')
  line.addColorStop(.46, '#edac57'); line.addColorStop(1, '#fff9d3')
  ctx.fillStyle = line
  for (const [height, opacity] of [[23, .1], [9, .28], [2.8, 1]] as const) {
    ctx.globalAlpha = fade * opacity
    ctx.beginPath()
    ctx.moveTo(-length / 2, 0); ctx.lineTo(head - length * .22, -height / 2)
    ctx.lineTo(head, 0); ctx.lineTo(head - length * .26, height / 2); ctx.fill()
  }
  const slash = artwork(winArtwork.rob.texture)
  if (slash?.width) {
    ctx.globalAlpha = fade * draw * .72
    ctx.drawImage(slash, -length / 2, -87, length * draw, 174)
  }
  ctx.restore()
}

function paintFable(ctx: Brush, ms: number, width: number, height: number, field: EffectImage, bird: EffectImage) {
  const open = ramp(ms, beat.tileLands - 70, beat.painting)
  const fade = 1 - ramp(ms, beat.impact - 35, beat.impact + 125)
  if (!open || !fade) return
  ctx.save()
  ctx.globalAlpha = fade
  if (open < 1) {
    ctx.rotate(cutAngle)
    const aperture = (height * Math.cos(cutAngle) + width * Math.abs(Math.sin(cutAngle))) * open
    ctx.beginPath(); ctx.rect(-width, -aperture / 2, width * 2, aperture); ctx.clip()
    ctx.rotate(-cutAngle)
  }
  const pan = ramp(ms, beat.tileLands - 70, beat.impact + 100)
  const fieldWidth = Math.max(width, height * field.width / field.height) * (1.09 - .09 * pan)
  const fieldHeight = fieldWidth * field.height / field.width
  const left = -(fieldWidth - width) * .30 - width / 2
  const top = -(fieldHeight - height) * .58 - height / 2
  ctx.drawImage(field, left, top, fieldWidth, fieldHeight)

  // Pivot at the beak. The foreground travels faster than the painted branch and hills.
  const approach = ramp(ms, beat.tileLands + 80, beat.dive)
  const dive = clamp((ms - beat.dive) / (beat.impact - beat.dive))
  const pounce = dive * dive
  const beakX = left + fieldWidth * (.99 - .31 * approach - .33 * pounce)
  const beakY = top + fieldHeight * (.07 + .24 * approach + .25 * pounce)
  const birdWidth = fieldWidth * (.36 + .14 * approach + .23 * pounce)
  const birdHeight = birdWidth * bird.height / bird.width
  ctx.translate(beakX, beakY)
  ctx.rotate(-.16 + .22 * approach - .12 * pounce)
  ctx.drawImage(bird, -birdWidth * .024, -birdHeight * .9, birdWidth, birdHeight)
  ctx.restore()
}

function paintImpact(ctx: Brush, ms: number, width: number, height: number) {
  const age = ms - beat.impact
  if (age < -90 || age >= 610) return
  const t = clamp(age / 610)
  const light = ramp(age, -90, 0) * (1 - ramp(age, 0, 300))
  ctx.save()
  ctx.translate(-width * .12, height * .035)
  ctx.globalCompositeOperation = 'lighter'
  const radius = 12 + width * .86 * (1 - (1 - t) ** 2)
  const ring = ctx.createRadialGradient(0, 0, radius * .8, 0, 0, radius)
  ring.addColorStop(0, 'rgba(236,148,48,0)'); ring.addColorStop(.65, 'rgba(239,157,63,.18)')
  ring.addColorStop(.85, '#ffe4a4'); ring.addColorStop(1, 'rgba(243,174,74,0)')
  ctx.globalAlpha = (1 - t) * ramp(age, -90, 0)
  ctx.fillStyle = ring; ctx.fillRect(-radius, -radius, radius * 2, radius * 2)
  if (light > 0) {
    ctx.globalAlpha = light
    for (let i = 0; i < 14; i++) {
      const angle = i * 2.399963
      const length = 90 + (i * 71 % 185) + t * 280
      ctx.save(); ctx.rotate(angle)
      ctx.fillStyle = i % 3 ? 'rgba(255,211,130,.45)' : 'rgba(255,225,160,.8)'
      ctx.beginPath(); ctx.moveTo(10, -1.3); ctx.lineTo(length, 0); ctx.lineTo(12, 2.4); ctx.fill()
      ctx.restore()
    }
    const sun = ctx.createRadialGradient(0, 0, 0, 0, 0, 175)
    sun.addColorStop(0, '#fffae6'); sun.addColorStop(.12, '#ffe8b3')
    sun.addColorStop(.4, 'rgba(251,178,72,.56)'); sun.addColorStop(1, 'rgba(221,143,49,0)')
    ctx.fillStyle = sun; ctx.fillRect(-175, -175, 350, 350)
    ctx.scale(3.4, .12); ctx.fillRect(-175, -175, 350, 350)
  }
  ctx.restore()
}

function paintAfterglow(ctx: Brush, tile: HTMLCanvasElement, age: number) {
  if (age <= 0) return
  ctx.save()
  for (const [i, spark] of sparks.entries()) {
    const t = clamp((age - spark.delay) / (1230 + spark.depth * 1040))
    if (t <= 0 || t >= 1) continue
    const travel = 1 - (1 - t) ** 3
    const radius = 39 + spark.speed * travel
    const x = Math.cos(spark.angle) * radius
    const y = Math.sin(spark.angle) * radius * .71 + 44 * t * t
    ctx.save()
    ctx.translate(x, y)
    ctx.rotate(spark.angle + t * (i % 2 ? 1.5 : -1.8))
    ctx.globalAlpha = ramp(t, 0, .06) * (1 - ramp(t, .43, 1))
    if (i % 6 === 0) {
      const size = 17 + spark.depth * 12
      ctx.scale(.40 + .60 * Math.abs(Math.cos(4 * t + i)), 1)
      ctx.drawImage(tile, -size / 2, -size * .6, size, size * 1.2)
    } else {
      ctx.fillStyle = i % 3 ? '#ecc279' : '#fff3cd'
      const size = spark.size * spark.depth
      ctx.beginPath()
      ctx.moveTo(-size * (1 + 5 * (1 - t) ** 4), 0); ctx.lineTo(0, -size / 2)
      ctx.lineTo(size, 0); ctx.lineTo(0, size / 2); ctx.fill()
    }
    ctx.restore()
  }
  ctx.restore()
}

export function createRobKongPainter(contested: TileType) {
  const face = preloadedTileImages().get(contested)
  const tile = face && lacquerTile(face)
  const clouds = artwork(ROB_KONG_ART.clouds)
  const field = artwork(ROB_KONG_ART.field)
  const bird = artwork(ROB_KONG_ART.bird)
  return (ctx: Brush, ms: number) => {
    const { width: pixelsX, height: pixelsY } = ctx.canvas
    const scale = Math.min(pixelsX / 1000, pixelsY / 560)
    const width = pixelsX / scale, height = pixelsY / scale
    ctx.setTransform(scale, 0, 0, scale, pixelsX / 2, pixelsY / 2)
    ctx.clearRect(-width / 2, -height / 2, width, height)
    ctx.save()
    const opaquePainting = field?.width && bird?.width && ms >= beat.painting && ms <= beat.impact - 35
    if (clouds?.width && !opaquePainting) {
      const release = ramp(ms, beat.impact, beat.fade)
      const cover = Math.max(width / clouds.width, height / clouds.height) * (1.1 - .08 * release)
      const w = clouds.width * cover, h = clouds.height * cover
      // Let the real fourth tile read against the felt as it crosses between the seats.
      ctx.globalAlpha = .72 - .43 * ramp(ms, beat.takeoff - 120, beat.cut) + .71 * ramp(ms, beat.tileLands, beat.painting)
      ctx.drawImage(clouds, -w / 2, -h / 2, w, h)
      ctx.globalAlpha = 1
    }
    if (tile) paintFormation(ctx, tile, ms)
    if (field?.width && bird?.width) paintFable(ctx, ms, width, height, field, bird)
    paintCut(ctx, ms, width)
    paintImpact(ctx, ms, width, height)
    if (tile) paintAfterglow(ctx, tile, ms - beat.impact)
    ctx.restore()
    return ms >= beat.painting && !!clouds?.width
  }
}
