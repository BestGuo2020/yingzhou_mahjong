import { TILE_BASE, TILE_CAP } from './three/tableTileBody'

// The atlas baker and the 2D compositor use the same orthographic camera and rigid poses.
export const TILE_CAMERA_ELEVATION = 22 * Math.PI / 180
export const TILE_CAMERA_SPAN = 1.34
const front = TILE_CAP.y + TILE_CAP.height / 2
const back = TILE_BASE.y - TILE_BASE.height / 2
export const TILE_BODY_MID = (front + back) / 2
export const TILE_BODY_DEPTH = front - back
export const TILE_ATLASES = {
  rack: { name: 'self-rack-solid', frames: 25, columns: 5, cell: 176 },
  draw: { name: 'self-draw-solid', frames: 41, columns: 7, cell: 256 },
} as const
export type TileShot = keyof typeof TILE_ATLASES

export function tilePose(shot: TileShot, frame: number) {
  const t = frame / (TILE_ATLASES[shot].frames - 1)
  return shot === 'rack'
    ? { pitch: -(1 + t) * Math.PI / 2, yaw: .025 + .17 * t }
    : { pitch: -Math.PI / 2 + .06 * t, yaw: .025 - 2.76 * t }
}

export function tileProjection(pitch: number, yaw: number) {
  const cp = Math.cos(pitch), sp = Math.sin(pitch), cy = Math.cos(yaw), sy = Math.sin(yaw)
  const up = Math.cos(TILE_CAMERA_ELEVATION), depth = Math.sin(TILE_CAMERA_ELEVATION)
  // Lowest support point of each rounded box, including the curved edge it rolls on.
  const support = (body: typeof TILE_BASE | typeof TILE_CAP) => Math.abs(cp) * (body.height / 2 - body.radius)
    + Math.abs(sp) * (body.length / 2 - body.radius) + body.radius - cp * (body.y - TILE_BODY_MID)
  return {
    groundHeight: Math.max(support(TILE_BASE), support(TILE_CAP)),
    // Screen vectors of local -X (right on the print), -Z (down on the print), and +Y (face normal).
    rightX: -cy, rightY: depth * sy,
    downX: -sy * cp, downY: -up * sp - depth * cy * cp,
    faceX: sy * sp, faceY: -up * cp + depth * cy * sp,
    facing: depth * cp + up * cy * sp,
  }
}
