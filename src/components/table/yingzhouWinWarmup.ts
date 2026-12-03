import { loadDecodedImage, materializedImageSrc } from '../../game/core/presentation/imagePreload'
import { ROB_KONG_BEATS, ZHA_BEATS } from '../../game/variants/yingzhou/winMotion'
import { winTitleUrl } from './yingzhouCinematic'
import { createRobKongPainter } from './yingzhouRobKongCinematic'
import { createZhaPainter } from './yingzhouZhaCinematic'
import { bindWinTitle, makeWinTitleArt } from './yingzhouWinTitle'

export interface PreparedWinGraphics {
  scene: HTMLCanvasElement
  titles: Map<string, { surface: HTMLCanvasElement; sweep(progress: number): void }>
}

// The WebView defers rasterization even after image.decode(). Submit a few stills
// using the real HD brushes while the table is loading. No animation clock is started.
export async function prepareTripleWinGraphics(owner: HTMLElement): Promise<PreparedWinGraphics | undefined> {
  // The HUD uses display: contents. The viewport supplies dimensions, while
  // owning the staging node under the HUD removes it immediately on table exit.
  const host = owner.closest<HTMLElement>('.game-app')
  if (!host?.clientWidth || !host.clientHeight) return
  const dpr = window.devicePixelRatio || 1
  const scene = document.createElement('canvas')
  scene.width = Math.round(host.clientWidth * dpr); scene.height = Math.round(host.clientHeight * dpr)
  scene.setAttribute('aria-hidden', 'true')
  const ctx = scene.getContext('2d', { willReadFrequently: false })
  if (!ctx) return
  const titles: PreparedWinGraphics['titles'] = new Map()
  // A detached canvas can use a different backing store until Android first
  // composites it. Clip the staging layer behind the table during loading,
  // keeping the same canvas and pixel scale that will be used at playback.
  const dock = document.createElement('div')
  dock.setAttribute('aria-hidden', 'true')
  dock.style.cssText = 'position:absolute;left:0;top:0;width:1px;height:1px;overflow:hidden;pointer-events:none;z-index:-1'
  scene.style.cssText = `position:absolute;width:${host.clientWidth}px;height:${host.clientHeight}px;transform:translateZ(0)`
  dock.append(scene)
  owner.append(dock)
  const present = () => new Promise<void>(resolve =>
    requestAnimationFrame(() => requestAnimationFrame(() => resolve())))
  try {
    for (const kind of ['indicator', 'rob'] as const) {
      const paint = kind === 'rob' ? createRobKongPainter('p1') : createZhaPainter('p1')
      // The opening wedge, the nearly complete wheel and the rectangular full
      // texture take different raster paths. The slash also crosses from a
      // minified texture to a magnified one before it fills the screen.
      const times = kind === 'rob'
        ? [ROB_KONG_BEATS.cut + 50, ROB_KONG_BEATS.cut + 150, ROB_KONG_BEATS.tileLands - 45,
          ROB_KONG_BEATS.dive, ROB_KONG_BEATS.impact - 40, ROB_KONG_BEATS.impact + 120, ROB_KONG_BEATS.impact + 340]
        : [ZHA_BEATS.wheel + 50, ZHA_BEATS.wheel + 350, ZHA_BEATS.focus - 120,
          ZHA_BEATS.focus + 270, ZHA_BEATS.impact + 35, ZHA_BEATS.impact + 160, ZHA_BEATS.impact + 340]
      for (const ms of times) {
        if (!dock.isConnected) return
        paint(ctx, ms)
        await present()
      }
      const src = materializedImageSrc(winTitleUrl(kind, 3))
      if (!src) continue
      const art = makeWinTitleArt(await loadDecodedImage(src))
      if (!dock.isConnected) return
      if (!art) continue
      const title = document.createElement('canvas')
      title.className = 'title-pixels'
      title.setAttribute('aria-hidden', 'true')
      title.style.cssText = 'position:absolute;left:0;top:0;transform:translateZ(0);filter:drop-shadow(0 .3em .24em #180b06cb)'
      dock.append(title)
      const sweep = bindWinTitle(title, art)
      if (sweep) {
        for (const progress of [.23, .5]) {
          sweep(progress)
          await present()
        }
        sweep(0)
        titles.set(src, { surface: title, sweep })
      }
      title.removeAttribute('style')
      title.remove()
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0)
    ctx.clearRect(0, 0, scene.width, scene.height)
    return { scene, titles }
  } finally {
    scene.removeAttribute('style')
    scene.remove()
    dock.remove()
  }
}
