<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import type { WinEffect } from '../../game/core/contracts/gamePort'
import { materializedImageSrc } from '../../game/core/presentation/imagePreload'
import { tileName } from '../../game/core/rules/tiles'
import type { WinKind } from '../../game/variants/yingzhou/rules'
import type { CoinMultiplier } from '../../game/variants/yingzhou/coins'
import { KONG_BLOOM_BEATS, ROB_KONG_BEATS, SELF_DRAW_BEATS, STANDARD_WIN_MOTION, WIN_PLAYBACK_RATE, ZHA_BEATS } from '../../game/variants/yingzhou/winMotion'
import { clamp, ramp, winArtwork, winTitleUrl } from './yingzhouCinematic'
import { createRobKongPainter } from './yingzhouRobKongCinematic'
import { createKongBloomPainter } from './yingzhouKongBloomCinematic'
import { createSelfDrawPainter } from './yingzhouSelfDrawCinematic'
import { createZhaPainter } from './yingzhouZhaCinematic'
import { paintStandardWinFrame } from './yingzhouStandardWinFrame'

const props = withDefaults(defineProps<{ effect: WinEffect; kind: WinKind; label: string; winner: string;
  sourceName?: string; coinMultiplier?: CoinMultiplier }>(), { coinMultiplier: 1 })
const emit = defineEmits<{ tableCovered: [covered: boolean] }>()
const layer = ref<HTMLElement | null>(null)
const canvas = ref<HTMLCanvasElement | null>(null)
const title = ref<HTMLElement | null>(null)
const byline = ref<HTMLElement | null>(null)
const glint = ref<HTMLElement | null>(null)
const titlePixels = ref<HTMLCanvasElement | null>(null)
const paintedTitle = ref(false)
const touch = window.matchMedia('(hover: none) and (pointer: coarse)').matches
let sweepTitle: ((progress: number) => void) | undefined
const failed = ref(false)
const zha = { paint: createZhaPainter, beats: ZHA_BEATS, overscale: .29 }
const cutaways = {
  indicator: zha, nine: zha,
  rob: { paint: createRobKongPainter, beats: ROB_KONG_BEATS, overscale: .67 },
  bloom: { paint: createKongBloomPainter, beats: KONG_BLOOM_BEATS, overscale: .32 },
  self: { paint: createSelfDrawPainter, beats: SELF_DRAW_BEATS, overscale: .28 },
}
const triple = computed(() => props.coinMultiplier === 3)
const zhaCutaway = computed(() => triple.value && (props.kind === 'indicator' || props.kind === 'nine'))
const heading = computed(() => zhaCutaway.value ? '扎杠' : props.label)
const titleSrc = computed(() => winArtwork[props.kind].label === props.label && !failed.value
  ? materializedImageSrc(winTitleUrl(props.kind, props.coinMultiplier)) : null)
function prepareTitle(event: Event) {
  const surface = titlePixels.value
  const ctx = surface?.getContext('2d')
  if (!surface || !ctx) return
  const image = event.currentTarget as HTMLImageElement
  const width = Math.min(image.naturalWidth, 720)
  const height = Math.max(1, Math.round(width * image.naturalHeight / image.naturalWidth))
  const base = document.createElement('canvas')
  base.width = surface.width = width
  base.height = surface.height = height
  const ink = base.getContext('2d')
  if (!ink) return
  ink.drawImage(image, 0, 0, width, height)
  let last = -1
  sweepTitle = progress => {
    if (progress === last) return
    last = progress
    ctx.clearRect(0, 0, width, height)
    ctx.drawImage(base, 0, 0)
    if (progress === 0 || progress === 1) return
    const dx = Math.sin(112 * Math.PI / 180), dy = -Math.cos(112 * Math.PI / 180)
    const span = width * dx + height * dy
    const offset = (progress * 1.9 - .95) * span, halfBand = .09 * span
    const x = width / 2 + offset * dx, y = height / 2 + offset * dy
    const shine = ctx.createLinearGradient(x - halfBand * dx, y - halfBand * dy, x + halfBand * dx, y + halfBand * dy)
    shine.addColorStop(0, 'transparent'); shine.addColorStop(.5, '#fff4c9ad'); shine.addColorStop(1, 'transparent')
    ctx.globalCompositeOperation = 'source-atop'
    ctx.fillStyle = shine
    ctx.fillRect(0, 0, width, height)
    ctx.globalCompositeOperation = 'source-over'
  }
  sweepTitle(0)
  paintedTitle.value = true
}
let raf = 0
let observer: ResizeObserver | undefined
let tableCovered = false
function setTableCovered(covered: boolean) {
  if (covered === tableCovered) return
  tableCovered = covered
  emit('tableCovered', covered)
}
onMounted(() => {
  const root = layer.value!, surface = canvas.value!, word = title.value!, meta = byline.value!
  const ctx = surface.getContext('2d')
  const cutaway = triple.value ? cutaways[props.kind] : null
  const standard = STANDARD_WIN_MOTION[props.kind]
  const paintCutaway = ctx && cutaway?.paint(props.effect.tile)
  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, touch ? 1 : 1.4)
    const width = Math.max(1, Math.min(1440, Math.round(surface.clientWidth * dpr)))
    const height = cutaway ? Math.max(1, Math.round(width * surface.clientHeight / Math.max(1, surface.clientWidth)))
      : Math.max(1, Math.round(width * .56))
    if (surface.width !== width) surface.width = width
    if (surface.height !== height) surface.height = height
  }
  resize()
  observer = new ResizeObserver(resize)
  observer.observe(surface)
  const started = performance.now() - Math.max(0, Date.now() - props.effect.id)
  const end = props.effect.duration * WIN_PLAYBACK_RATE
  const start = cutaway ? 0 : standard.cinematicStart
  const fadeAt = cutaway ? cutaway.beats.fade * WIN_PLAYBACK_RATE : end - 230
  const tableReturn = zhaCutaway.value ? fadeAt + 145 * WIN_PLAYBACK_RATE : fadeAt
  const titleImpact = cutaway ? cutaway.beats.impact * WIN_PLAYBACK_RATE + 160 : standard.impact
  const overscale = cutaway?.overscale ?? .67
  function frame(time: number) {
    const elapsed = Math.max(0, time - started)
    const ms = elapsed * WIN_PLAYBACK_RATE
    const alpha = ramp(ms, start, start + (start ? 115 : 95)) * (1 - ramp(ms, tableReturn, end))
    const lettering = zhaCutaway.value ? 1 - ramp(ms, fadeAt, tableReturn) : 1
    const land = ramp(ms, titleImpact - 110, titleImpact + 55)
    const after = clamp((ms - titleImpact) / 300)
    const recoil = Math.sin(after * Math.PI * 2) * (1 - after) * .064
    const tilt = props.kind === 'rob' ? -11 : props.kind === 'self' ? 2 : -4
    root.style.opacity = String(alpha)
    word.style.opacity = String(lettering * ramp(ms, titleImpact - 135, titleImpact - 15))
    const lift = (1 - land) * (start ? -36 : -22)
    word.style.transform = `translate(-50%, -50%) translateY(${lift}px) rotate(${tilt * (1 - land)}deg) scale(${1 + (1 - land) * overscale + recoil})`
    const sweep = ramp(ms, titleImpact + 40, titleImpact + 650)
    if (sweepTitle) sweepTitle(sweep)
    else if (glint.value) glint.value.style.transform = `translateX(${sweep * 190 - 95}%)`
    meta.style.opacity = String(lettering * ramp(ms, titleImpact + 40, titleImpact + 260))
    if (ctx && paintCutaway) {
      const opaque = paintCutaway(ctx, elapsed)
      setTableCovered(opaque && alpha === 1)
    } else if (ctx && !cutaway && ms >= start) {
      ctx.setTransform(surface.width / 1000, 0, 0, surface.height / 560, 0, 0)
      ctx.clearRect(0, 0, 1000, 560)
      paintStandardWinFrame(ctx, props.kind, ms - start, standard.impact - start)
    }
    if (ms < end) raf = requestAnimationFrame(frame)
  }
  frame(performance.now())
})
onBeforeUnmount(() => { cancelAnimationFrame(raf); observer?.disconnect(); setTableCovered(false) })
</script>

<template>
  <div ref="layer" class="win-cinematic" :class="{ 'zha-cinematic': zhaCutaway }" :data-win-kind="kind" :data-coin-multiplier="coinMultiplier"
    :style="{ '--word-width': (label.length * 10 + 4) + '%' }" role="status"
    :aria-label="zhaCutaway ? [winner, heading, label, '三张' + tileName(effect.tile)].join('，') : [winner, label, sourceName, tileName(effect.tile)].filter(Boolean).join('，')">
    <div class="win-stage">
      <canvas ref="canvas" aria-hidden="true"></canvas>
      <div ref="title" class="win-lettering" :class="{ 'painted-title': paintedTitle }">
        <template v-if="titleSrc">
          <img :src="titleSrc" :alt="heading" @load="prepareTitle" @error="failed = true" />
          <canvas v-if="touch && triple" ref="titlePixels" class="title-pixels" aria-hidden="true"></canvas>
          <i v-if="!paintedTitle" aria-hidden="true" :style="{ maskImage: 'url(' + titleSrc + ')' }"><span ref="glint"></span></i>
        </template>
        <b v-else>{{ heading }}</b>
      </div>
      <div ref="byline" class="win-byline">{{ winner }}<template v-if="kind === 'rob' && sourceName">抢{{ sourceName }}的{{ tileName(effect.tile) }}</template><template v-else-if="zhaCutaway"><span>·</span>{{ label }}<span>·</span>三张{{ tileName(effect.tile) }}</template><template v-else><span>·</span><template v-if="triple">{{ kind === 'bloom' ? '补得' : kind === 'self' ? '摸得' : '' }}</template>{{ tileName(effect.tile) }}</template></div>
    </div>
  </div>
</template>

<style scoped>
.win-cinematic {
  position: absolute; inset: 0; z-index: 42; pointer-events: none; overflow: hidden; opacity: 0;
}
.win-stage {
  position: absolute; inset: 0;
}
.win-stage canvas {
  width: 100%; height: 100%; display: block;
}
.win-lettering {
  position: absolute; top: 48%; left: 50%; width: min(62%, 110vh, 1080px); opacity: 0;
  transform: translate(-50%, -50%); will-change: transform, opacity;
}
.win-lettering img, .win-lettering b, .title-pixels { filter: drop-shadow(0 .3em .24em #180b06cb); }
.win-lettering img { display: block; width: 100%; height: auto; }
.title-pixels { position: absolute; inset: 0; }
.painted-title img { opacity: 0; filter: none; }
.win-lettering i {
  position: absolute; inset: 0; overflow: hidden; mask-size: 100% 100%; mix-blend-mode: screen;
}
.win-lettering i span {
  position: absolute; inset: 0; will-change: transform;
  background: linear-gradient(112deg, transparent 41%, #fff4c9ad 50%, transparent 59%);
}
.win-lettering b { display: block; color: #ffe6a4; text-align: center; white-space: nowrap; font: 900 clamp(26px, 6vw, 88px) KaiTi, serif; }
.win-byline {
  position: absolute; left: 50%; top: calc(48% + min(10vw, 18vh, 175px) + .3em); transform: translateX(-50%); opacity: 0;
  display: flex; align-items: center; gap: .55em; white-space: nowrap; color: #ffe8b9;
  text-shadow: 0 2px 4px #150a00; font: 600 clamp(14px, 1.65vw, 24px) KaiTi, serif; letter-spacing: .16em;
}
.win-byline::before, .win-byline::after { content: ''; width: 2em; height: 1px; background: linear-gradient(90deg, transparent, #f5cf8e); }
.win-byline::after { transform: rotate(180deg); }
.zha-cinematic .win-lettering { top: 59%; width: min(48%, 84vh, 830px); }
.zha-cinematic .win-byline {
  top: calc(59% + min(12vw, 21vh, 208px) + .4em);
  padding: .18em 1.3em; color: #fff0c8;
  background: radial-gradient(ellipse at center, #27160ce8 15%, #311e10ae 52%, transparent 75%);
}
.win-cinematic[data-coin-multiplier="3"][data-win-kind="self"] .win-lettering { width: min(45%, 80vh, 765px); }
.win-cinematic[data-coin-multiplier="3"][data-win-kind="self"] .win-byline {
  top: calc(48% + min(18.4vw, 32.86vh) + .24em);
  padding: .15em 1.3em; color: #ffedc6;
  background: radial-gradient(ellipse at center, #1b110adb 18%, #21160ba6 51%, transparent 74%);
  text-shadow: 0 1px 3px #120c08;
}
[data-coin-multiplier="1"].win-cinematic {
  background: radial-gradient(ellipse 56% 48% at center, #100b08ed 0%, #130d0bd6 27%, #11100cb3 50%, #15100955 73%, transparent 100%);
}
[data-coin-multiplier="1"] .win-stage {
  inset: 50% auto auto 50%; width: min(89%, 146vh, 1150px); aspect-ratio: 1000 / 560; transform: translate(-50%, -50%);
}
[data-coin-multiplier="1"][data-win-kind="rob"] .win-stage { width: min(70%, 116vh, 920px); }
[data-coin-multiplier="1"] .win-stage canvas {
  mix-blend-mode: screen; mask-image: radial-gradient(ellipse 64% 70% at 50% 50%, black 63%, transparent 100%);
}
[data-coin-multiplier="1"] .win-lettering { top: 50%; width: var(--word-width); }
[data-coin-multiplier="1"] .win-byline { top: 64%; font-size: clamp(12px, 1.55vw, 20px); letter-spacing: .12em; }
[data-table-theme="llm"] [data-coin-multiplier="1"] .win-stage canvas { filter: hue-rotate(150deg) saturate(.86); }
[data-table-theme="rosewood"] [data-coin-multiplier="1"] .win-stage canvas { filter: hue-rotate(-10deg); }
</style>
