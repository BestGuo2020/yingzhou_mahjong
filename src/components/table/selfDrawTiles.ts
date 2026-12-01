import type { TileType } from '../../game/core/contracts/types'
import { preloadedTileImages } from '../../game/core/presentation/tileAssets'
import { TILE_CAP } from './three/tableTileBody'
import { TILE_ATLASES, TILE_BODY_DEPTH, TILE_CAMERA_ELEVATION, TILE_CAMERA_SPAN, tilePose, tileProjection, type TileShot } from './selfDrawTilePose'
import { artwork } from './yingzhouCinematic'

type Brush = CanvasRenderingContext2D

export function createSelfDrawTiles(winningTile: TileType) {
  const face = preloadedTileImages().get(winningTile)
  const bodies = { rack: artwork(TILE_ATLASES.rack.name), draw: artwork(TILE_ATLASES.draw.name) }
  const { cell } = TILE_ATLASES.draw
  const printed = document.createElement('canvas')
  printed.width = printed.height = cell
  const ink = printed.getContext('2d')!
  const contact = document.createElement('canvas')
  contact.width = contact.height = 128
  const shadow = contact.getContext('2d')!
  shadow.filter = 'blur(8px)'; shadow.fillStyle = 'rgba(18,11,6,.64)'
  shadow.beginPath(); shadow.roundRect(12, 12, 104, 104, 13); shadow.fill()
  let printedFrame = -1

  return function drawTile(ctx: Brush, shot: TileShot, turn: number, x: number, floor: number, width: number, lift = 0) {
    const image = bodies[shot]
    if (!image?.naturalWidth) return
    const atlas = TILE_ATLASES[shot]
    const frame = Math.round(turn * (atlas.frames - 1))
    const sx = frame % atlas.columns * atlas.cell, sy = Math.floor(frame / atlas.columns) * atlas.cell
    const { pitch, yaw } = tilePose(shot, frame)
    const p = tileProjection(pitch, yaw)
    const unit = width / TILE_CAP.width
    // Roll away around the rear contact edge. The bottom support of the rigid body stays on the felt.
    const heel = TILE_BODY_DEPTH / 2 - TILE_CAP.radius
    const toe = TILE_CAP.length / 2 - TILE_CAP.radius
    const travel = shot === 'rack' ? -heel * (1 + Math.sin(pitch)) + toe * Math.cos(pitch) : 0
    const cx = x + travel * Math.sin(yaw) * unit
    const groundY = floor + (travel * Math.cos(yaw) - TILE_BODY_DEPTH / 2) * Math.sin(TILE_CAMERA_ELEVATION) * unit
    const cy = groundY - (p.groundHeight * unit + lift) * Math.cos(TILE_CAMERA_ELEVATION)
    const span = TILE_CAMERA_SPAN * unit
    const footprint = Math.abs(Math.cos(pitch)) * TILE_CAP.length + Math.abs(Math.sin(pitch)) * TILE_BODY_DEPTH
    ctx.save()
    ctx.translate(cx + width * .075, groundY + width * .065)
    const e = Math.sin(TILE_CAMERA_ELEVATION)
    ctx.transform(Math.cos(yaw), -e * Math.sin(yaw), Math.sin(yaw), e * Math.cos(yaw), 0, 0)
    const sw = width * 1.27 + lift * .23, sh = footprint * unit * 1.30 + lift * .26
    ctx.globalAlpha *= 1 / (1 + lift / 30)
    ctx.drawImage(contact, -sw / 2, -sh / 2, sw, sh)
    ctx.restore()

    if (shot === 'draw' && p.facing > 0 && face?.naturalWidth) {
      if (printedFrame !== frame) {
        ink.clearRect(0, 0, cell, cell)
        ink.drawImage(image, sx, sy, cell, cell, 0, 0, cell, cell)
        // Print onto the real +Y surface of this exact baked pose before fading the whole tile.
        const px = cell / TILE_CAMERA_SPAN, front = TILE_BODY_DEPTH / 2 * px
        const fit = px * Math.min(TILE_CAP.width * .69 / face.naturalWidth, TILE_CAP.length * .72 / face.naturalHeight)
        const w = face.naturalWidth * fit, h = face.naturalHeight * fit
        ink.save()
        ink.transform(p.rightX, p.rightY, p.downX, p.downY, cell / 2 + p.faceX * front, cell / 2 + p.faceY * front)
        ink.globalCompositeOperation = 'multiply'; ink.drawImage(face, -w / 2, -h / 2, w, h)
        ink.restore()
        printedFrame = frame
      }
      ctx.drawImage(printed, cx - span / 2, cy - span / 2, span, span)
    } else {
      ctx.drawImage(image, sx, sy, atlas.cell, atlas.cell, cx - span / 2, cy - span / 2, span, span)
    }
  }
}
