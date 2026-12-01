import type { TileType } from '../../game/core/contracts/types'
import { preloadedTileImages } from '../../game/core/presentation/tileAssets'
import { SELF_DRAW_BEATS as beat } from '../../game/variants/yingzhou/winMotion'
import { artwork, clamp, COIN_SPRITE, KONG_BLOOM_ART, ramp, SELF_DRAW_ART, winArtwork } from './yingzhouCinematic'

type Brush = CanvasRenderingContext2D
const tau = Math.PI * 2
const dust = Array.from({ length: 45 }, (_, i) => ({
  angle: i * 2.399963, depth: .35 + (i * 43 % 79) / 79, travel: 142 + i * 71 % 363, spin: .84 + i % 5 * .31,
}))

function backdrop(ctx: Brush, image: HTMLImageElement | HTMLCanvasElement, w: number, h: number, zoom: number) {
  const scale = Math.max(w / image.width, h / image.height) * zoom
  const width = image.width * scale, height = image.height * scale
  ctx.drawImage(image, -width / 2, -height / 2, width, height)
}

function frontClouds(image: HTMLImageElement) {
  const canvas = document.createElement('canvas')
  canvas.width = 720
  canvas.height = Math.round(canvas.width * image.naturalHeight / image.naturalWidth)
  const ctx = canvas.getContext('2d')!
  ctx.drawImage(image, 0, 0, canvas.width, canvas.height)
  ctx.globalCompositeOperation = 'destination-in'
  const mask = ctx.createLinearGradient(0, canvas.height * .64, 0, canvas.height * .88)
  mask.addColorStop(0, 'transparent'); mask.addColorStop(1, '#000')
  ctx.fillStyle = mask; ctx.fillRect(0, 0, canvas.width, canvas.height)
  return canvas
}

// The fingertips and the six hinges use the same horizontal positions and contact times.
const pitch = 85
const drawnX = 3 * pitch + 20
function paintRack(ctx: Brush, back: HTMLImageElement, floor: number, ms: number) {
  const swept = (drawnX + 3 * pitch) * ramp(ms, beat.touch, beat.turn)
  for (let i = 0; i < 6; i++) {
    const tip = ramp(swept, i * pitch, i * pitch + 100)
    const angle = tip * Math.PI / 2
    const depth = 14 * Math.sin(angle)
    const height = 123 * Math.cos(angle) + 36 * Math.sin(angle)
    ctx.save()
    ctx.translate((i - 3) * pitch + (i - 2.5) * 10 * tip, floor + Math.abs(i - 2.5) * 3 * tip)
    ctx.rotate((i - 2.5) * .074 * tip)
    ctx.save()
    ctx.scale(1, -.48); ctx.globalAlpha *= .13
    ctx.drawImage(back, -44, -height - depth, 88, height)
    ctx.restore()
    if (depth > .1) {
      const side = ctx.createLinearGradient(0, -depth, 0, 0)
      side.addColorStop(0, '#fff0c8'); side.addColorStop(.72, '#d2b387'); side.addColorStop(1, '#79604b')
      ctx.fillStyle = side; ctx.beginPath(); ctx.roundRect(-41, -depth - 5, 82, depth + 5, 4); ctx.fill()
    }
    ctx.drawImage(back, -44, -height - depth, 88, height)
    ctx.restore()
  }
}

function paintHand(ctx: Brush, hand: HTMLImageElement, w: number, floor: number, ms: number) {
  const arrive = ramp(ms, 550, beat.touch)
  const sweep = ramp(ms, beat.touch, beat.turn)
  const lift = ramp(ms, beat.turn + 30, beat.faceUp + 140)
  if (!arrive || lift === 1) return
  const x = -w * .59 + (w * .59 - 3 * pitch) * arrive + (drawnX + 3 * pitch) * sweep - 106 * lift
  const y = floor - 120 - 108 * (1 - arrive) + 24 * sweep - 320 * lift
  const width = Math.max(755, w * .72), height = width * hand.naturalHeight / hand.naturalWidth
  ctx.save()
  ctx.translate(x, y); ctx.rotate(.15 + .31 * sweep - .16 * lift)
  ctx.drawImage(hand, -.94 * width, -.84 * height, width, height)
  ctx.restore()
}

function paintDrawnTile(ctx: Brush, back: HTMLImageElement, shell: HTMLImageElement, face: HTMLImageElement, floor: number, ms: number) {
  const turn = ramp(ms, beat.turn - 45, beat.faceUp + 30)
  const slide = ramp(ms, beat.turn - 65, beat.faceUp + 212)
  const release = ramp(ms, beat.ascent + 90, beat.dragons + 310)
  if (release === 1) return
  const cosine = Math.cos(turn * Math.PI)
  const w = (88 + 52 * slide) * (1 - .65 * release), h = w * 1.4
  ctx.save()
  ctx.translate(drawnX * (1 - slide), floor - h / 2 - 17 * slide - 41 * Math.sin(slide * Math.PI))
  ctx.rotate(-.11 * Math.sin(slide * Math.PI))
  ctx.scale(.11 + .89 * Math.abs(cosine), 1)
  ctx.globalAlpha *= 1 - release
  ctx.drawImage(cosine > 0 ? back : shell, -w / 2, -h / 2, w, h)
  if (cosine <= 0) {
    const scale = Math.min(.66 * w / face.naturalWidth, .68 * h / face.naturalHeight)
    ctx.globalCompositeOperation = 'multiply'
    ctx.drawImage(face, -w * .025 - face.naturalWidth * scale / 2, -face.naturalHeight * scale / 2,
      face.naturalWidth * scale, face.naturalHeight * scale)
  }
  ctx.restore()
}

function columnTexture(silk: HTMLImageElement | undefined) {
  const canvas = document.createElement('canvas')
  canvas.width = 156; canvas.height = 620
  const ctx = canvas.getContext('2d')!
  const column = ctx.createLinearGradient(0, 0, canvas.width, 0)
  column.addColorStop(0, 'rgba(232,151,42,0)'); column.addColorStop(.24, 'rgba(255,176,54,.19)')
  column.addColorStop(.46, '#ffdf97'); column.addColorStop(.5, '#fff9da'); column.addColorStop(.54, '#ffdf97')
  column.addColorStop(.76, 'rgba(255,176,54,.19)'); column.addColorStop(1, 'rgba(232,151,42,0)')
  ctx.fillStyle = column; ctx.fillRect(0, 0, canvas.width, canvas.height)
  if (silk?.naturalWidth) {
    ctx.globalAlpha = .58
    ctx.drawImage(silk, 0, 0, canvas.width, canvas.height)
    ctx.globalAlpha = 1
  }
  ctx.globalCompositeOperation = 'destination-in'
  const ends = ctx.createLinearGradient(0, 0, 0, canvas.height)
  ends.addColorStop(0, 'transparent'); ends.addColorStop(.14, '#000')
  ends.addColorStop(.94, '#000'); ends.addColorStop(1, 'transparent')
  ctx.fillStyle = ends; ctx.fillRect(0, 0, canvas.width, canvas.height)
  return canvas
}

function paintColumn(ctx: Brush, column: HTMLCanvasElement, floor: number, h: number, ms: number) {
  const rise = ramp(ms, beat.ascent - 140, beat.dragons + 180)
  const close = ramp(ms, beat.impact - 220, beat.impact + 165)
  if (!rise || close === 1) return
  ctx.save()
  ctx.translate(0, floor)
  ctx.globalCompositeOperation = 'lighter'
  const top = -(h * .79 + floor) * rise
  const radius = (30 + 16 * Math.sin(rise * Math.PI)) * (1 - close) + 3
  ctx.globalAlpha = rise * (1 - close)
  ctx.drawImage(column, -radius, top, 2 * radius, -top)
  ctx.scale(1, .17)
  const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, 130)
  glow.addColorStop(0, '#fff6c0'); glow.addColorStop(.16, '#ffd679'); glow.addColorStop(1, 'rgba(227,139,34,0)')
  ctx.fillStyle = glow; ctx.fillRect(-130, -130, 260, 260)
  ctx.restore()
}

// A traveling wave bends the serpentine body, tapering to zero at the head and whiskers.
function paintDragon(ctx: Brush, image: HTMLImageElement, side: -1 | 1, w: number, h: number, ms: number) {
  const near = side === -1
  const start = beat.dragons - (near ? 0 : 140)
  const rise = ramp(ms, start, beat.impact - (near ? 130 : 245))
  const exit = ramp(ms, beat.impact - 15, beat.impact + 225)
  if (!rise || exit === 1) return
  const width = (near ? 475 : 447) * (.65 + .35 * rise + .13 * exit)
  const height = width * image.naturalHeight / image.naturalWidth
  const x = side * ((1 - rise) * (w * .41) + rise * (near ? 243 : 240))
  const y = (1 - rise) * h * .59 + (near ? 23 : -27) - Math.sin(rise * Math.PI) * 45 - exit * 75
  ctx.save()
  ctx.translate(x, y); ctx.rotate(side * ((1 - rise) * .42 - .07 + exit * .16))
  ctx.globalAlpha = ramp(rise, 0, .37) * (near ? 1 : .91) * (1 - exit)
  const wave = (u: number) => {
    const tail = near ? 1 - u : u
    return tail * (17 * Math.sin(tail * 5.3 - ms / 186) + 6 * Math.sin(tail * 10 - ms / 124))
  }
  const bands = 20
  for (let i = 0; i < bands; i++) {
    const u = i / bands, dy = wave(u)
    ctx.save()
    ctx.transform(1, (wave((i + 1) / bands) - dy) / (width / bands), 0, 1, (u - .5) * width, dy)
    ctx.drawImage(image, u * image.naturalWidth, 0, image.naturalWidth / bands, image.naturalHeight,
      0, -height / 2, width / bands + .22, height)
    ctx.restore()
  }
  ctx.restore()
}

function paintDust(ctx: Brush, coin: HTMLImageElement | undefined, w: number, h: number, ms: number) {
  const ascent = ramp(ms, beat.ascent, beat.impact)
  const age = clamp((ms - beat.impact) / 1500)
  for (const [i, mote] of dust.entries()) {
    const treasure = i % 6 === 0
    if (treasure && ascent === 0) continue
    const angle = mote.angle + .095 * Math.sin(ms / 1030 + i) + (treasure ? .42 * ascent + .28 * age : 0)
    const radius = 60 + mote.travel * (.68 + .19 * ascent + .43 * (1 - (1 - age) ** 2))
    const x = Math.cos(angle) * radius * w / 1000
    const y = Math.sin(angle) * radius * .65 - 21 * Math.sin(ms / 830 + i) + h * (.07 - .10 * ascent) + age * age * 38
    ctx.save()
    ctx.translate(x, y); ctx.rotate(angle + ms * .00033)
    ctx.globalAlpha = .30 + .42 * mote.depth
    if (treasure && coin?.naturalWidth) {
      ctx.globalAlpha *= ascent
      const phase = Math.floor(ms / 42 * mote.spin + 3 * i) % 48
      const size = (14 + 16 * mote.depth) * (.7 + .33 * ascent)
      ctx.drawImage(coin, phase % 8 * 72, Math.floor(phase / 8) * 72, 72, 72, -size / 2, -size / 2, size, size)
    } else {
      const r = .6 + 1.6 * mote.depth
      ctx.fillStyle = i % 3 ? '#f2c57f' : '#fff0bd'
      ctx.beginPath(); ctx.ellipse(0, 0, r * (1 + .7 * ascent), r * .66, 0, 0, tau); ctx.fill()
    }
    ctx.restore()
  }
}

function paintCrest(ctx: Brush, disc: HTMLImageElement | undefined, h: number, ms: number) {
  const age = ms - beat.impact
  if (age < -140) return
  ctx.save()
  ctx.translate(0, -h * .02)
  const settle = ramp(age, 15, 450)
  if (settle && disc?.naturalWidth) {
    const d = 368 + (1 - settle) * 57
    ctx.save()
    ctx.globalAlpha = ramp(age, 15, 190)
    ctx.scale(.36 + .64 * settle, 1); ctx.rotate(-.22 + .24 * settle + .026 * ramp(age, 450, 1380))
    ctx.drawImage(disc, -d / 2, -d / 2, d, d)
    ctx.restore()
  }
  const light = ramp(age, -140, 0) * (1 - ramp(age, 0, 360))
  if (light) {
    ctx.globalCompositeOperation = 'lighter'
    const sun = ctx.createRadialGradient(0, 0, 0, 0, 0, 165)
    sun.addColorStop(0, '#fffde8'); sun.addColorStop(.10, '#fff2ac')
    sun.addColorStop(.27, 'rgba(255,189,72,.68)'); sun.addColorStop(1, 'rgba(221,134,35,0)')
    ctx.globalAlpha = light; ctx.fillStyle = sun; ctx.fillRect(-165, -165, 330, 330)
    for (let i = 0; i < 18; i++) {
      const length = (95 + i * 71 % 268) * light
      ctx.save(); ctx.rotate(i * 2.399963)
      ctx.fillStyle = i % 3 ? 'rgba(255,216,138,.38)' : '#ffebaa'
      ctx.beginPath(); ctx.moveTo(8, -2); ctx.lineTo(length, 0); ctx.lineTo(8, 2); ctx.fill(); ctx.restore()
    }
    ctx.scale(4.1, .08); ctx.fillStyle = sun; ctx.fillRect(-165, -165, 330, 330)
  }
  ctx.restore()
}

export function createSelfDrawPainter(winningTile: TileType) {
  const face = preloadedTileImages().get(winningTile), shell = artwork(KONG_BLOOM_ART.tile)
  const back = artwork(SELF_DRAW_ART.back), hand = artwork(SELF_DRAW_ART.hand), table = artwork(SELF_DRAW_ART.table)
  const sky = artwork(SELF_DRAW_ART.clouds), gold = artwork(SELF_DRAW_ART.goldDragon), pearl = artwork(SELF_DRAW_ART.pearlDragon)
  const disc = artwork(SELF_DRAW_ART.disc), coin = artwork(COIN_SPRITE), silk = artwork(winArtwork.self.texture)
  let mist: HTMLCanvasElement | null = null
  let shaft: HTMLCanvasElement | null = null
  return (ctx: Brush, ms: number) => {
    const scale = Math.min(ctx.canvas.width / 1000, ctx.canvas.height / 560)
    const w = ctx.canvas.width / scale, h = ctx.canvas.height / scale
    ctx.setTransform(scale, 0, 0, scale, ctx.canvas.width / 2, ctx.canvas.height / 2)
    ctx.clearRect(-w / 2, -h / 2, w, h)
    const enter = ramp(ms, 45, 390), floor = h * .215
    const push = ramp(ms, 30, beat.touch), cloud = ramp(ms, beat.ascent - 165, beat.dragons + 210)
    const skyZoom = 1 + .14 * ramp(ms, beat.dragons, beat.end)
    ctx.save()
    if (table?.naturalWidth && cloud < 1) {
      backdrop(ctx, table, w, h, 1 + .048 * push)
    }
    if (cloud && sky?.naturalWidth) {
      ctx.globalAlpha = cloud
      backdrop(ctx, sky, w, h, skyZoom)
    }
    ctx.globalAlpha = 1
    if (back?.naturalWidth && cloud < 1) {
      ctx.save()
      ctx.scale(1 + .072 * push, 1 + .072 * push)
      ctx.globalAlpha = enter * (1 - cloud)
      paintRack(ctx, back, floor, ms)
      ctx.restore()
    }
    if (ms > beat.ascent - 140 && ms < beat.impact + 165) {
      shaft ??= columnTexture(silk)
      paintColumn(ctx, shaft, floor, h, ms)
    }
    if (back?.naturalWidth && shell?.naturalWidth && face?.naturalWidth) {
      ctx.save()
      ctx.scale(1 + .072 * push, 1 + .072 * push)
      ctx.globalAlpha = enter
      paintDrawnTile(ctx, back, shell, face, floor, ms)
      if (hand?.naturalWidth) paintHand(ctx, hand, w, floor, ms)
      ctx.restore()
    }
    if (pearl?.naturalWidth) paintDragon(ctx, pearl, 1, w, h, ms)
    if (gold?.naturalWidth) paintDragon(ctx, gold, -1, w, h, ms)
    if (cloud && ms < beat.impact + 225 && sky?.naturalWidth) {
      mist ??= frontClouds(sky)
      ctx.globalAlpha = cloud; backdrop(ctx, mist, w, h, skyZoom); ctx.globalAlpha = 1
    }
    paintDust(ctx, coin, w, h, ms)
    paintCrest(ctx, disc, h, ms)
    if (enter < 1) {
      const edge = h / 2 - enter * (h + 66)
      const wipe = ctx.createLinearGradient(0, edge, 0, edge + 66)
      wipe.addColorStop(0, 'transparent'); wipe.addColorStop(1, '#000')
      ctx.globalCompositeOperation = 'destination-in'; ctx.fillStyle = wipe
      ctx.fillRect(-w / 2, -h / 2, w, h)
    }
    ctx.restore()
  }
}
