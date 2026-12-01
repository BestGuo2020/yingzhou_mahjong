<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import type { WinEffect } from '../../game/core/contracts/gamePort'
import { tileName } from '../../game/core/rules/tiles'
import type { WinKind } from '../../game/variants/yingzhou/rules'
import { KONG_BLOOM_BEATS, ROB_KONG_BEATS, SELF_DRAW_BEATS, WIN_PLAYBACK_RATE, YINGZHOU_WIN_MOTION } from '../../game/variants/yingzhou/winMotion'
import { assetUrl, clamp, paintZhaFrame, ramp, winArtwork } from './yingzhouCinematic'
import { createRobKongPainter } from './yingzhouRobKongCinematic'
import { createKongBloomPainter } from './yingzhouKongBloomCinematic'
import { createSelfDrawPainter } from './yingzhouSelfDrawCinematic'

const props = defineProps<{ effect: WinEffect; kind: WinKind; label: string; winner: string;
  sourceName?: string }>()
const layer = ref<HTMLElement | null>(null)
const canvas = ref<HTMLCanvasElement | null>(null)
const failed = ref(false)
const cutaways = {
  rob: { paint: createRobKongPainter, beats: ROB_KONG_BEATS, overscale: .67 },
  bloom: { paint: createKongBloomPainter, beats: KONG_BLOOM_BEATS, overscale: .32 },
  self: { paint: createSelfDrawPainter, beats: SELF_DRAW_BEATS, overscale: .28 },
}
const cutaway = computed(() => props.kind === 'indicator' || props.kind === 'nine' ? null : cutaways[props.kind])
const titleSrc = computed(() => winArtwork[props.kind].label === props.label && !failed.value
  ? assetUrl('title-' + props.kind) : '')
let raf = 0
let observer: ResizeObserver | undefined
onMounted(() => {
  const root = layer.value!, surface = canvas.value!
  const ctx = surface.getContext('2d')
  const paintCutaway = ctx && cutaway.value?.paint(props.effect.tile)
  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 1.4)
    surface.width = Math.max(1, Math.min(1440, Math.round(surface.clientWidth * dpr)))
    surface.height = cutaway.value ? Math.max(1, Math.round(surface.width * surface.clientHeight / Math.max(1, surface.clientWidth)))
      : Math.round(surface.width * .56)
  }
  resize()
  observer = new ResizeObserver(resize)
  observer.observe(surface)
  const started = performance.now() - Math.max(0, Date.now() - props.effect.id)
  const { cinematicStart, impact } = YINGZHOU_WIN_MOTION[props.kind]
  const end = props.effect.duration * WIN_PLAYBACK_RATE
  const beats = cutaway.value?.beats
  const fadeAt = beats ? beats.fade * WIN_PLAYBACK_RATE : end - 230
  // Let the impact read before bringing the gold lettering into the full-frame shot.
  const titleImpact = beats ? impact + 160 : impact
  const titleOverscale = cutaway.value?.overscale ?? .67
  function frame(time: number) {
    const elapsed = Math.max(0, time - started)
    const ms = elapsed * WIN_PLAYBACK_RATE
    const alpha = ramp(ms, cinematicStart, cinematicStart + (cinematicStart ? 115 : 95)) * (1 - ramp(ms, fadeAt, end))
    const land = ramp(ms, titleImpact - 110, titleImpact + 55)
    const after = clamp((ms - titleImpact) / 300)
    const recoil = Math.sin(after * Math.PI * 2) * (1 - after) * .064
    const tilt = props.kind === 'rob' ? -11 : props.kind === 'self' ? 2 : -4
    root.style.opacity = String(alpha)
    root.style.setProperty('--title-alpha', String(ramp(ms, titleImpact - 135, titleImpact - 15)))
    root.style.setProperty('--title-scale', String(1 + (1 - land) * titleOverscale + recoil))
    root.style.setProperty('--title-tilt', tilt * (1 - land) + 'deg')
    root.style.setProperty('--title-y', (1 - land) * (cinematicStart ? -36 : -22) + 'px')
    root.style.setProperty('--glint-x', (ramp(ms, titleImpact + 40, titleImpact + 650) * 190 - 45) + '%')
    root.style.setProperty('--meta-alpha', String(ramp(ms, titleImpact + 40, titleImpact + 260)))
    if (ctx && paintCutaway) paintCutaway(ctx, elapsed)
    else if (ctx && (props.kind === 'indicator' || props.kind === 'nine') && ms >= cinematicStart) {
      ctx.setTransform(surface.width / 1000, 0, 0, surface.height / 560, 0, 0)
      ctx.clearRect(0, 0, 1000, 560)
      paintZhaFrame(ctx, props.kind, ms - cinematicStart, impact - cinematicStart)
    }
    if (ms < end) raf = requestAnimationFrame(frame)
  }
  frame(performance.now())
})
onBeforeUnmount(() => { cancelAnimationFrame(raf); observer?.disconnect() })
</script>

<template>
  <div ref="layer" class="win-cinematic" :class="{ 'full-frame': cutaway }" :data-win-kind="kind" :style="{ '--word-width': (label.length * 10 + 4) + '%' }" role="status"
    :aria-label="[winner, label, sourceName, tileName(effect.tile)].filter(Boolean).join('，')">
    <div class="win-stage">
      <canvas ref="canvas" aria-hidden="true"></canvas>
      <div class="win-lettering">
        <template v-if="titleSrc">
          <img :src="titleSrc" :alt="label" @error="failed = true" />
          <i aria-hidden="true" :style="{ maskImage: 'url(' + titleSrc + ')' }"></i>
        </template>
        <b v-else>{{ label }}</b>
      </div>
      <div class="win-byline">{{ winner }}<template v-if="kind === 'rob' && sourceName">抢{{ sourceName }}的{{ tileName(effect.tile) }}</template><template v-else><span>·</span>{{ kind === 'bloom' ? '补得' : kind === 'self' ? '摸得' : '' }}{{ tileName(effect.tile) }}</template></div>
    </div>
  </div>
</template>

<style scoped>
.win-cinematic {
  position: absolute; inset: 0; z-index: 42; pointer-events: none; overflow: hidden; opacity: 0;
  background: radial-gradient(ellipse 56% 48% at center, #100b08ed 0%, #130d0bd6 27%, #11100cb3 50%, #15100955 73%, transparent 100%);
}
.win-stage {
  width: min(89%, 146vh, 1150px); aspect-ratio: 1000 / 560;
  position: absolute; top: 50%; left: 50%; transform: translate(-50%, -50%);
}
.win-stage canvas {
  width: 100%; height: 100%; display: block; mix-blend-mode: screen;
  mask-image: radial-gradient(ellipse 64% 70% at 50% 50%, black 63%, transparent 100%);
}
.win-lettering {
  position: absolute; top: 50%; left: 50%; width: var(--word-width); opacity: var(--title-alpha, 0);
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
  position: absolute; left: 50%; top: 64%; transform: translateX(-50%); opacity: var(--meta-alpha, 0);
  display: flex; align-items: center; gap: .55em; white-space: nowrap; color: #ffe8b9;
  text-shadow: 0 2px 4px #150a00; font: 600 clamp(12px, 1.55vw, 20px) KaiTi, serif; letter-spacing: .12em;
}
.win-byline::before, .win-byline::after { content: ''; width: 2em; height: 1px; background: linear-gradient(90deg, transparent, #f5cf8e); }
.win-byline::after { transform: rotate(180deg); }
[data-table-theme="llm"] .win-stage canvas { filter: hue-rotate(150deg) saturate(.86); }
[data-table-theme="rosewood"] .win-stage canvas { filter: hue-rotate(-10deg); }
.win-cinematic.full-frame { background: transparent; }
.win-cinematic.full-frame .win-stage {
  inset: 0; width: 100%; height: 100%; aspect-ratio: auto; transform: none;
}
.win-cinematic.full-frame canvas { height: 100%; mask-image: none; mix-blend-mode: normal; filter: none; }
.win-cinematic.full-frame .win-lettering { width: min(62%, 110vh, 1080px); top: 48%; }
.win-cinematic.full-frame .win-byline {
  top: calc(48% + min(10vw, 18vh, 175px) + .3em);
  font-size: clamp(14px, 1.65vw, 24px); letter-spacing: .16em;
}
.win-cinematic[data-win-kind="self"] .win-lettering { width: min(45%, 80vh, 765px); }
.win-cinematic[data-win-kind="self"] .win-byline {
  top: calc(48% + min(18.4vw, 32.86vh) + .24em);
  padding: .15em 1.3em; color: #ffedc6;
  background: radial-gradient(ellipse at center, #1b110adb 18%, #21160ba6 51%, transparent 74%);
  text-shadow: 0 1px 3px #120c08;
}
</style>
