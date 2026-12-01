import type { HeldTile, Win } from './rules'
import type { CoinMultiplier } from './coins'

export const WIN_PLAYBACK_RATE = .8
export const SELF_DRAW_BEATS = {
  touch: 1040, turn: 1460, faceUp: 1730, ascent: 2040, dragons: 2230, impact: 3320, fade: 4580, end: 5000,
} as const
// Wall-clock milliseconds shared by the table flight, the illustrated cutaway and the settlement cue.
export const ROB_KONG_BEATS = {
  takeoff: 820, cut: 1120, tileLands: 1430, painting: 1710, dive: 2130,
  impact: 2850, fade: 4510, end: 5000,
} as const
// The supplement settles on the real table before the gold ring charges and the title strikes.
export const KONG_BLOOM_BEATS = {
  tileLands: 700, charge: 1720, rush: 2680, through: 3180, impact: 3430, fade: 4580, end: 5000,
} as const
export const ZHA_BEATS = { tileLands: 1460, cardsIn: 1660, wheel: 2420, focus: 3240, impact: 3820, fade: 4640, end: 5000 } as const
const zhaMotion = { beamStart: ZHA_BEATS.tileLands * WIN_PLAYBACK_RATE,
  impact: ZHA_BEATS.impact * WIN_PLAYBACK_RATE, duration: ZHA_BEATS.end * WIN_PLAYBACK_RATE } as const
// Table geometry is sampled in animation time; the painters and audio use wall-clock beats.
const TRIPLE_WIN_MOTION = {
  self: { beamStart: SELF_DRAW_BEATS.ascent * WIN_PLAYBACK_RATE,
    impact: SELF_DRAW_BEATS.impact * WIN_PLAYBACK_RATE, duration: SELF_DRAW_BEATS.end * WIN_PLAYBACK_RATE },
  rob: { beamStart: ROB_KONG_BEATS.tileLands * WIN_PLAYBACK_RATE,
    impact: ROB_KONG_BEATS.impact * WIN_PLAYBACK_RATE, duration: ROB_KONG_BEATS.end * WIN_PLAYBACK_RATE },
  indicator: zhaMotion,
  nine: zhaMotion,
  bloom: { beamStart: KONG_BLOOM_BEATS.tileLands * WIN_PLAYBACK_RATE,
    impact: KONG_BLOOM_BEATS.impact * WIN_PLAYBACK_RATE, duration: KONG_BLOOM_BEATS.end * WIN_PLAYBACK_RATE },
} as const

export const STANDARD_WIN_MOTION = {
  self: { cinematicStart: 0, beamStart: 0, impact: 430, duration: 1500 },
  rob: { cinematicStart: 0, beamStart: 640, impact: 540, duration: 1660 },
  indicator: { cinematicStart: 1170, beamStart: 1170, impact: 1370, duration: 2240 },
  nine: { cinematicStart: 1170, beamStart: 1170, impact: 1370, duration: 2240 },
  bloom: { cinematicStart: 0, beamStart: 560, impact: 560, duration: 1850 },
} as const

export function winMotion(kind: Win['kind'], multiplier: CoinMultiplier = 1) {
  return multiplier === 3 ? TRIPLE_WIN_MOTION[kind] : STANDARD_WIN_MOTION[kind]
}

// The settlement scheduler and audio player take wall-clock milliseconds.
export function winPlaybackTiming(kind: Win['kind'], multiplier: CoinMultiplier = 1) {
  const { impact, duration } = winMotion(kind, multiplier)
  return { cue: 0, impact: Math.round(impact / WIN_PLAYBACK_RATE), duration: Math.round(duration / WIN_PLAYBACK_RATE) }
}
export const HAND_REVEAL_MS = Math.round(240 / WIN_PLAYBACK_RATE)

export interface YingzhouWinDisplay {
  kind: Win['kind']
  coinMultiplier?: CoinMultiplier
  zhaIndices: number[]
  revealAt: number | null
}

export function zhaTileIndices(win: Win, hand: readonly HeldTile[]) {
  if (win.kind !== 'indicator' && win.kind !== 'nine') return []
  return hand.flatMap((tile, index) => tile.face === win.tile && !tile.marked ? [index] : []).slice(-3)
}
