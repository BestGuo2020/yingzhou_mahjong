import type { TileType } from '../../core/contracts/types'
import { TILE_TYPES, tileOrder } from '../../core/rules/tiles'
import { standardShanten } from '../../shared/ai/handProgress'
import { applySeatMeld, decisionSeat, legalActions, ownKongs, type Action, type KongAction, type Round } from './engine'
import { drawWin, isSuited, normalWinFace, supplementFace, zhaWin, type Kong, type Seat, type Settings, type Win } from './rules'
import { completeStandardCounts, handCounts } from './standardHand'
import { visibleOrdinaryCounts } from './waits'

interface View {
  settings: Settings
  indicator: TileType
  supplement: TileType
  wallLeft: number
  unseen: number[]
  robThreat: number
  liveTailDiscount: number
}
interface Choice { action: Action; score: number }

function publicView(round: Round, actor: number): View {
  const seen = visibleOrdinaryCounts(round, actor)
  const unseen = TILE_TYPES.map(face => Math.max(0, 4 - (seen.get(face) ?? 0) - Number(face === round.indicator)))
  let robThreat = 0
  let potentialAddedKongs = 0
  for (const [index, player] of round.players.entries()) {
    if (index === actor) continue
    potentialAddedKongs += player.melds.filter(meld => meld.type === 'peng' && unseen[tileOrder(meld.tile)] > 0).length
    if (player.melds.length === 4) continue
    // 标记的发放和弃出都是公开动作。留有标记的人没有抢杠资格。
    const kongs = player.melds.filter(meld => meld.type === 'gang' || meld.type === 'angang').length
    if (round.settings.mode !== 'live' && kongs > player.markedDiscardIndices.length) continue
    robThreat += 1 + player.melds.length / 3
  }
  return { settings: round.settings, indicator: round.indicator, supplement: supplementFace(round.settings.mode, round.indicator),
    wallLeft: round.wall.length, unseen, robThreat,
    liveTailDiscount: Math.min(0.15, 0.04 + 0.02 * potentialAddedKongs) }
}

/** 第四张普通牌已在补杠者手上，抢胡只能靠另外两张数牌组成顺子。 */
function robPenalty(view: View, kong: KongAction) {
  const face = kong.tile
  if (kong.kong !== 'added' || !isSuited(face) || !normalWinFace(face, view.settings)) return 0
  const index = tileOrder(face)
  const rank = index % 9
  let shapes = 0
  for (let offset = Math.max(-2, -rank); offset <= Math.min(0, 6 - rank); offset++) {
    const neighbors = [index + offset, index + offset + 1, index + offset + 2].filter(i => i !== index)
    shapes += Math.min(view.unseen[neighbors[0]], view.unseen[neighbors[1]]) / 4
  }
  return shapes * view.robThreat
}

function afterMeld(seat: Seat, kind: Kong | 'peng', tile: TileType) {
  const next = { ...seat, hand: [...seat.hand], melds: [...seat.melds] }
  applySeatMeld(next, kind, tile)
  return next
}

function afterKong(view: View, seat: Seat, kong: KongAction) {
  const next = afterMeld(seat, kong.kong, kong.tile)
  next.drawnIndex = next.hand.push({ face: view.supplement, marked: view.settings.mode !== 'live' }) - 1
  return next
}

const SHANTEN_STEP = 100
const WIN_SCORE = 1000
const winScore = (win: Win) => WIN_SCORE + win.multiplier * SHANTEN_STEP

/** 对打完一张后的手牌评分。留杠路线把该杠和公开补牌投影到手中，再数能收尾的普通进张。 */
function shapeScore(view: View, seat: Seat, bloomMultiplier = 0) {
  const shanten = standardShanten(seat.hand.map(tile => tile.face), seat.melds.length)
  const marks = seat.hand.filter(tile => tile.marked).length
  const score = -SHANTEN_STEP * shanten
  if (!bloomMultiplier && marks) return score - SHANTEN_STEP - 15 * (marks - 1)
  if (shanten !== 0) return score
  const counts = handCounts(seat.hand)
  let outs = 0
  for (let i = 0; i < TILE_TYPES.length; i++) {
    if (!view.unseen[i] || (!bloomMultiplier && !normalWinFace(TILE_TYPES[i], view.settings))) continue
    counts[i]++
    if (completeStandardCounts(counts)) outs += view.unseen[i]
    counts[i]--
  }
  // 所有听张都已见尽时，至少还要改一次手。
  if (!outs) return -SHANTEN_STEP
  return Math.min(80, outs * 3 * (bloomMultiplier || 1))
}

function reserveScore(view: View, seat: Seat, kongs: KongAction[]): number {
  let best = -Infinity
  for (const kong of kongs) {
    const next = afterKong(view, seat, kong)
    const oldMarks = seat.hand.filter(tile => tile.marked).length
    const multiplier = (kong.kong === 'concealed' ? 3 : 2) + 2 * oldMarks
    const live = view.settings.mode === 'live'
    // 换尾和临近流局都会缩短能兑现这一杠的时间。距离相当时才给留杠加分。
    const reserveBonus = (live ? 6 : 16) * Math.min(1, (view.wallLeft - 2) / 8)
    let score = shapeScore(view, next, multiplier) + reserveBonus
    if (!live) score = Math.max(score, reserveScore(view, next, ownKongs(next, true)))
    best = Math.max(best, score - robPenalty(view, kong))
  }
  return best
}

function positionScore(view: View, seat: Seat, knownTail: boolean) {
  const ordinary = shapeScore(view, seat)
  if (!knownTail || view.wallLeft <= 2) return ordinary
  const reserve = reserveScore(view, seat, ownKongs(seat, true))
  if (reserve <= ordinary) return ordinary
  // 留活杠期间对手可能先换尾；桌上可加杠的碰牌越多，当前补牌越不宜当作已拿到。
  return view.settings.mode === 'live' ? reserve - (reserve - ordinary) * view.liveTailDiscount : reserve
}

function bestDiscard(view: View, seat: Seat, knownTail: boolean): Choice {
  let best: Choice = { action: { kind: 'discard', index: 0 }, score: -Infinity }
  let bestTie = -Infinity
  const tried = new Set<string>()
  for (const [index, tile] of seat.hand.entries()) {
    const key = tile.face + (tile.marked ? '*' : '')
    if (tried.has(key)) continue
    tried.add(key)
    const hand = seat.hand.filter((_, i) => i !== index)
    const score = positionScore(view, { ...seat, hand }, knownTail)
    if (score < best.score) continue
    const target = knownTail && (tile.face === view.indicator || tile.face === view.supplement)
    const neighbors = isSuited(tile.face) ? hand.filter(t => t.face[0] === tile.face[0] && Math.abs(Number(t.face[1]) - Number(tile.face[1])) <= 2).length : 0
    const tie = (tile.marked ? 25 : 0) - neighbors
      - (target && !tile.marked ? 4 * (1 + hand.filter(t => !t.marked && t.face === tile.face).length) : 0)
    if (score > best.score || tie > bestTie) {
      best = { action: { kind: 'discard', index }, score }
      bestTie = tie
    }
  }
  return best
}

function kongScore(view: View, seat: Seat, kong: KongAction): number {
  const next = afterKong(view, seat, kong)
  const oldMarks = seat.hand.filter(tile => tile.marked).length
  const win = drawWin(next, view.settings, view.indicator, { kind: kong.kong, oldMarks })
  const risk = robPenalty(view, kong)
  if (win) return winScore(win) - risk
  // 活杠的新尾尚未翻开。只能评价当前补牌，下一次决策再用实际新尾重算。
  if (view.settings.mode === 'live') {
    // 最后一张可用牌补完就只剩亮牌，不能为之后摸进的牌计算收益。
    if (view.wallLeft === 2) return -Infinity
    return bestDiscard(view, next, false).score - 6 - risk
  }
  const continuation = turnChoice(view, next, ownKongs(next, true), zhaWin(next.hand, view.indicator, view.settings.mode))
  return continuation.score - 1 - risk
}

function turnChoice(view: View, seat: Seat, kongs: KongAction[], win?: Win): Choice {
  let best: Choice = win ? { action: { kind: 'win', win }, score: winScore(win) } : bestDiscard(view, seat, true)
  for (const kong of kongs) {
    const score = kongScore(view, seat, kong)
    if (score > best.score || (score === best.score && best.action.kind === 'kong' && robPenalty(view, kong) < robPenalty(view, best.action))) {
      best = { action: kong, score }
    }
  }
  return best
}

export function chooseAction(round: Round): Action {
  const actions = legalActions(round)
  if (actions.length === 1) return actions[0]
  const wins = actions.filter(action => action.kind === 'win')
  const bestWin = wins.sort((a, b) => b.win.multiplier - a.win.multiplier)[0]
  if (round.window.kind !== 'turn' && round.window.kind !== 'claim') return bestWin ?? actions[0]
  const actor = decisionSeat(round)
  const seat = round.players[actor]
  const view = publicView(round, actor)
  const kongs = actions.filter(action => action.kind === 'kong')
  if (round.window.kind === 'turn') return turnChoice(view, seat, kongs, bestWin?.win).action

  const tile = round.window.tile
  const passed = positionScore(view, seat, true)
  const peng = afterMeld(seat, 'peng', tile)
  const afterPeng = turnChoice(view, peng, ownKongs(peng, false), zhaWin(peng.hand, view.indicator, view.settings.mode))
  let best: Choice = afterPeng.score >= passed ? { action: { kind: 'peng' }, score: afterPeng.score }
    : { action: { kind: 'pass' }, score: passed }
  for (const kong of kongs) {
    const score = kongScore(view, seat, kong)
    if (score > best.score || (score === best.score && score >= WIN_SCORE)) best = { action: kong, score }
  }
  return best.action
}
