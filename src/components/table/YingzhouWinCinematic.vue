<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import type { WinEffect } from '../../game/core/contracts/gamePort'
import { tileName } from '../../game/core/rules/tiles'
import type { WinKind } from '../../game/variants/yingzhou/rules'
import { KONG_BLOOM_BEATS, ROB_KONG_BEATS, SELF_DRAW_BEATS, WIN_PLAYBACK_RATE, ZHA_BEATS } from '../../game/variants/yingzhou/winMotion'
import { clamp, ramp, winArtwork, winTitleUrl } from './yingzhouCinematic'
import { createRobKongPainter } from './yingzhouRobKongCinematic'
import { createKongBloomPainter } from './yingzhouKongBloomCinematic'
import { createSelfDrawPainter } from './yingzhouSelfDrawCinematic'
import { createZhaPainter } from './yingzhouZhaCinematic'

const props = defineProps<{ effect: WinEffect; kind: WinKind; label: string; winner: string;
  sourceName?: string }>()
const layer = ref<HTMLElement | null>(null)
const canvas = ref<HTMLCanvasElement | null>(null)
const failed = ref(false)
const zha = { paint: createZhaPainter, beats: ZHA_BEATS, overscale: .29 }
const cutaways = {
  indicator: zha, nine: zha,
  rob: { paint: createRobKongPainter, beats: ROB_KONG_BEATS, overscale: .67 },
  bloom: { paint: createKongBloomPainter, beats: KONG_BLOOM_BEATS, overscale: .32 },
  self: { paint: createSelfDrawPainter, beats: SELF_DRAW_BEATS, overscale: .28 },
}
const cutaway = computed(() => cutaways[props.kind])
const isZha = computed(() => props.kind === 'indicator' || props.kind === 'nine')
const heading = computed(() => isZha.value ? '扎杠' : props.label)
const titleSrc = computed(() => winArtwork[props.kind].label === props.label && !failed.value
  ? winTitleUrl(props.kind) : '')
let raf = 0
let observer: ResizeObserver | undefined
onMounted(() => {
  const root = layer.value!, surface = canvas.value!
  const ctx = surface.getContext('2d')
  const paintCutaway = ctx && cutaway.value.paint(props.effect.tile)
  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 1.4)
    surface.width = Math.max(1, Math.min(1440, Math.round(surface.clientWidth * dpr)))
    surface.height = Math.max(1, Math.round(surface.width * surface.clientHeight / Math.max(1, surface.clientWidth)))
  }
  resize()
  observer = new ResizeObserver(resize)
  observer.observe(surface)
  const started = performance.now() - Math.max(0, Date.now() - props.effect.id)
  const end = props.effect.duration * WIN_PLAYBACK_RATE
  const { beats, overscale } = cutaway.value
  const fadeAt = beats.fade * WIN_PLAYBACK_RATE
  const tableReturn = isZha.value ? fadeAt + 145 * WIN_PLAYBACK_RATE : fadeAt
  // Let the impact read before bringing the gold lettering into the full-frame shot.
  const titleImpact = beats.impact * WIN_PLAYBACK_RATE + 160
  function frame(time: number) {
    const elapsed = Math.max(0, time - started)
    const ms = elapsed * WIN_PLAYBACK_RATE
    const alpha = ramp(ms, 0, 95) * (1 - ramp(ms, tableReturn, end))
    const lettering = isZha.value ? 1 - ramp(ms, fadeAt, tableReturn) : 1
    const land = ramp(ms, titleImpact - 110, titleImpact + 55)
    const after = clamp((ms - titleImpact) / 300)
    const recoil = Math.sin(after * Math.PI * 2) * (1 - after) * .064
    const tilt = props.kind === 'rob' ? -11 : props.kind === 'self' ? 2 : -4
    root.style.opacity = String(alpha)
    root.style.setProperty('--title-alpha', String(lettering * ramp(ms, titleImpact - 135, titleImpact - 15)))
    root.style.setProperty('--title-scale', String(1 + (1 - land) * overscale + recoil))
    root.style.setProperty('--title-tilt', tilt * (1 - land) + 'deg')
    root.style.setProperty('--title-y', (1 - land) * -22 + 'px')
    root.style.setProperty('--glint-x', (ramp(ms, titleImpact + 40, titleImpact + 650) * 190 - 45) + '%')
    root.style.setProperty('--meta-alpha', String(lettering * ramp(ms, titleImpact + 40, titleImpact + 260)))
    if (ctx && paintCutaway) paintCutaway(ctx, elapsed)
    if (ms < end) raf = requestAnimationFrame(frame)
  }
  frame(performance.now())
})
onBeforeUnmount(() => { cancelAnimationFrame(raf); observer?.disconnect() })
</script>

<template>
  <div ref="layer" class="win-cinematic" :class="{ 'zha-cinematic': isZha }" :data-win-kind="kind" role="status"
    :aria-label="isZha ? [winner, heading, label, '三张' + tileName(effect.tile)].join('，') : [winner, label, sourceName, tileName(effect.tile)].filter(Boolean).join('，')">
    <div class="win-stage">
      <canvas ref="canvas" aria-hidden="true"></canvas>
      <div class="win-lettering">
        <template v-if="titleSrc">
          <img :src="titleSrc" :alt="heading" @error="failed = true" />
          <i aria-hidden="true" :style="{ maskImage: 'url(' + titleSrc + ')' }"></i>
        </template>
        <b v-else>{{ heading }}</b>
      </div>
      <div class="win-byline">{{ winner }}<template v-if="kind === 'rob' && sourceName">抢{{ sourceName }}的{{ tileName(effect.tile) }}</template><template v-else-if="isZha"><span>·</span>{{ label }}<span>·</span>三张{{ tileName(effect.tile) }}</template><template v-else><span>·</span>{{ kind === 'bloom' ? '补得' : kind === 'self' ? '摸得' : '' }}{{ tileName(effect.tile) }}</template></div>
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
  position: absolute; top: 48%; left: 50%; width: min(62%, 110vh, 1080px); opacity: var(--title-alpha, 0);
  transform: translate(-50%, -50%) translateY(var(--title-y)) rotate(var(--title-tilt)) scale(var(--title-scale));
  filter: drop-shadow(0 .3em .24em #180b06cb);
}
.win-lettering img { display: block; width: 100%; height: auto; }
.win-lettering i {
  position: absolute; inset: 0; mask-size: 100% 100%; mix-blend-mode: screen;
  background: linear-gradient(112deg, transparent calc(var(--glint-x) - 9%), #fff4c9ad var(--glint-x), transparent calc(var(--glint-x) + 9%));
}
.win-lettering b { display: block; color: #ffe6a4; text-align: center; white-space: nowrap; font: 900 clamp(26px, 6vw, 88px) KaiTi, serif; }
.win-byline {
  position: absolute; left: 50%; top: calc(48% + min(10vw, 18vh, 175px) + .3em); transform: translateX(-50%); opacity: var(--meta-alpha, 0);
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
.win-cinematic[data-win-kind="self"] .win-lettering { width: min(45%, 80vh, 765px); }
.win-cinematic[data-win-kind="self"] .win-byline {
  top: calc(48% + min(18.4vw, 32.86vh) + .24em);
  padding: .15em 1.3em; color: #ffedc6;
  background: radial-gradient(ellipse at center, #1b110adb 18%, #21160ba6 51%, transparent 74%);
  text-shadow: 0 1px 3px #120c08;
}
</style>
