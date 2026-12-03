import { expect, test } from '@playwright/test'

test('启动进度条等待胡牌和金币资源，并可单独重试失败的字图', async ({ page }) => {
  test.setTimeout(90_000)
  const title = '/effects/yingzhou/title-self.webp'
  const assets = new Set([
    ...['title-zha', 'title-rob', 'title-bloom', 'title-self',
      'title-indicator', 'title-nine', 'title-standard-rob', 'title-standard-bloom', 'title-standard-self',
      'ring', 'slash', 'shock', 'silk', 'rob-kong-seal', 'rob-ink-landscape', 'rob-oriole', 'rob-gold-clouds',
      'bloom-table', 'bloom-halo', 'bloom-tile', 'bloom-echo', 'bloom-current', 'bloom-storm',
      'self-lacquer', 'self-tile-back', 'self-hand', 'self-clouds', 'self-dragon-gold', 'self-dragon-pearl', 'self-bronze-disc',
      'self-rack-solid', 'self-draw-solid',
      'zha-cloud-hall', 'zha-statue', 'zha-cloud-bank', 'zha-wheel', 'zha-pearl-light',
      'gold-coin-turn'].map(name => `/effects/yingzhou/${name}.webp`),
    '/fonts/archivo-900-italic-digits.woff2',
  ])
  const requests = new Map<string, number>()
  page.on('request', request => {
    const path = new URL(request.url()).pathname
    if (assets.has(path)) requests.set(path, (requests.get(path) ?? 0) + 1)
  })
  let releaseFirstRequest!: () => void
  const holdFirstRequest = new Promise<void>(resolve => { releaseFirstRequest = resolve })
  await page.route(`**${title}`, async route => {
    await holdFirstRequest
    await route.fulfill({ status: 503 })
  }, { times: 1 })
  const firstTitleRequest = page.waitForRequest(`**${title}`)
  const startup = page.locator('#game-startup')
  const progress = startup.getByRole('progressbar')
  const start = page.getByRole('button', { name: /开始对局/ })
  try {
    await page.goto('/', { waitUntil: 'domcontentloaded' })
    await firstTitleRequest
    await expect(progress).toBeVisible()
    await expect(progress).not.toHaveAttribute('value', '100')
    await expect(start).toHaveCount(0)
  } finally {
    releaseFirstRequest()
  }

  const retry = startup.getByRole('button', { name: '重新加载' })
  await expect(retry).toBeVisible({ timeout: 45_000 })
  expect([...requests.keys()].sort()).toEqual([...assets].sort())
  await expect(start).toHaveCount(0)
  await retry.click()
  await expect(start).toBeVisible({ timeout: 30_000 })
  await expect(startup).toHaveCount(0)
  expect(await page.evaluate(() => [...document.fonts].some(face => face.family === 'Archivo' && face.status === 'loaded'))).toBe(true)
  expect([...requests].filter(([, count]) => count !== 1)).toEqual([[title, 2]])
})

for (const { device, viewport, mobile } of [
  { device: 'PC', viewport: { width: 1280, height: 720 }, mobile: false },
  { device: '手机横屏', viewport: { width: 844, height: 390 }, mobile: true },
]) {
  test.describe(device, () => {
    test.use({ viewport, isMobile: mobile, hasTouch: mobile, deviceScaleFactor: mobile ? 3 : 1 })
    test('三倍场抢补杠由被抢者独付，输赢数字从左滑入后金币飞向本家', async ({ page }, info) => {
      test.setTimeout(90_000)
      await page.emulateMedia({ reducedMotion: 'no-preference' })
      await page.goto('/?preview=win-effects&effect=rob&coins=3&quality=low&theme=jade')
      const controls = page.getByRole('navigation', { name: '特效预览' })
      const layer = page.getByRole('status', { name: '三倍场金币收付' })
      const firstScene = mobile ? await page.locator('.win-stage > canvas').elementHandle({ timeout: 45_000 }) : null
      await expect(layer).toBeVisible({ timeout: 45_000 })
      await expect(controls.getByRole('button', { name: '三倍场' })).toHaveAttribute('aria-pressed', 'true')
      await expect(layer).toHaveCount(0, { timeout: 10_000 })
      await page.clock.install()
      const sounds = await page.evaluateHandle(() => {
        const played: string[] = []
        const play = HTMLMediaElement.prototype.play
        HTMLMediaElement.prototype.play = function () {
          if (this.dataset.effectName?.startsWith('coin_')) played.push(this.dataset.effectName)
          return play.call(this)
        }
        return played
      })
      const now = await page.evaluate(() => Date.now())
      await page.clock.pauseAt(new Date(now + 500))
      await controls.getByRole('button', { name: '抢杠', exact: true }).click({ force: true })
      if (mobile) {
        await page.clock.fastForward(350)
        const title = page.locator('.painted-title .title-pixels')
        await expect(title).toHaveCount(1)
        expect(await page.locator('.win-stage > canvas').evaluate((canvas, previous) => canvas === previous, firstScene)).toBe(true)
        await firstScene!.dispose()
        const titleSize = await title.evaluate((canvas: HTMLCanvasElement) => {
          const art = canvas.parentElement!.querySelector('img')!
          return { rendered: [canvas.width, canvas.height], source: [art.naturalWidth, art.naturalHeight] }
        })
        expect(titleSize.rendered).toEqual(titleSize.source)
        const stage = await page.locator('.win-stage > canvas').evaluate((canvas: HTMLCanvasElement) =>
          ({ rendered: canvas.width, screen: Math.round(canvas.clientWidth * window.devicePixelRatio) }))
        expect(stage.rendered).toBe(stage.screen)
        const originalTitle = await title.evaluateHandle((el: HTMLCanvasElement) =>
          el.getContext('2d')!.getImageData(0, 0, el.width, el.height).data)
        const changedTitlePixels = () => title.evaluate((el: HTMLCanvasElement, original) => {
          const pixels = el.getContext('2d')!.getImageData(0, 0, el.width, el.height).data
          let changed = 0
          for (let i = 0; i < pixels.length; i += 4) {
            if (pixels[i + 3] > 128 && Math.abs(pixels[i + 2] - original[i + 2]) > 4) changed++
          }
          return changed
        }, originalTitle)
        await page.clock.fastForward(3460)
        await page.clock.runFor(32)
        await expect(page.locator('.win-lettering')).toHaveCSS('opacity', '1')
        expect(await changedTitlePixels()).toBeGreaterThan(100)
        await page.clock.fastForward(750)
        await page.clock.runFor(32)
        expect(await changedTitlePixels()).toBe(0)
        await originalTitle.dispose()
      }
      // 通过实际预览按钮启动演出，让牌桌计时推进到金币层挂载。采样期间保留这一帧。
      for (let elapsed = 0; elapsed < 8000 && !await layer.count(); elapsed += 250) {
        await page.clock.fastForward(250)
      }
      await expect(layer).toBeVisible()
      if (mobile) {
        const coins = await layer.locator('canvas').evaluate(canvas =>
          ({ rendered: canvas.width, screen: Math.round(canvas.getBoundingClientRect().width * window.devicePixelRatio) }))
        expect(coins.rendered).toBe(coins.screen)
      }
      await expect(layer.locator('.effect-number')).toHaveCount(2)
      await expect(layer.getByRole('img', { name: '+18000000' })).toBeVisible()
      await expect(layer.getByRole('img', { name: '−18000000' })).toBeVisible()
      expect(await layer.locator('text').first().evaluate(el => ({
        family: getComputedStyle(el).fontFamily.split(',')[0],
        loaded: [...document.fonts].some(face => face.family === 'Archivo' && face.status === 'loaded'),
      }))).toEqual({ family: 'Archivo', loaded: true })
      const skews = await layer.locator('.effect-number > g').evaluateAll(groups => groups.map(g => {
        const matrix = (g as SVGGraphicsElement).getScreenCTM()!
        return Math.atan2(matrix.c, matrix.d) * 180 / Math.PI
      }))
      expect(skews).toHaveLength(2)
      for (const skew of skews) expect(skew).toBeCloseTo(0)
      const frames = await layer.locator('.coin-slide').evaluateAll(slides => slides.map(el => {
        const animation = el.getAnimations()[0]
        const effect = animation.effect as KeyframeEffect
        animation.pause()
        animation.currentTime = Number(effect.getTiming().duration) / 2
        return effect.getKeyframes()
      })[0])
      expect(frames[0]).toMatchObject({ opacity: '0', transform: 'translateX(-28%)' })
      await expect(layer.locator('.coin-slide').first()).toHaveCSS('opacity', '1')
      await page.screenshot({ path: info.outputPath('payout-digits.png'), scale: 'css' })
      await page.clock.fastForward(850)
      await page.clock.runFor(32)
      expect(await layer.locator('canvas').evaluate(canvas =>
        canvas.getContext('2d')!.getImageData(0, 0, canvas.width, canvas.height).data.some((v, i) => i % 4 === 3 && v > 128)
      )).toBe(true)
      await page.screenshot({ path: info.outputPath('coin-flight.png') })
      await page.clock.fastForward(2000)
      await expect(layer).toHaveCount(0)
      expect(await sounds.jsonValue()).toEqual(['coin_flight.ogg'])
    })
  })
}

test('从大厅切换普通场与三倍场，五种胡法分别按原版和五秒新版亮牌', async ({ page }) => {
  // 实桌渲染与截图使用浏览器，演出进度由页面时钟控制。
  test.setTimeout(180_000)
  const errors: string[] = []
  page.on('pageerror', error => errors.push(error.message))
  await page.goto('/?theme=jade')
  const preview = page.getByRole('link', { name: '特效预览 →' })
  await page.getByRole('button', { name: '三倍场', exact: true }).click({ timeout: 35_000 })
  await expect(preview).toHaveAttribute('href', /coins=3/)
  await page.getByRole('button', { name: '普通场', exact: true }).click()
  await preview.click()
  const controls = page.getByRole('navigation', { name: '特效预览' })
  const hud = page.locator('.game-table-hud')
  await expect(controls.getByRole('button', { name: '扎杠' })).toBeEnabled({ timeout: 30_000 })
  // Install the clock once the initial automatic example has finished.
  await expect(hud).toHaveAttribute('data-phase', 'settled', { timeout: 15_000 })
  const now = Date.now()
  await page.clock.install({ time: new Date(now) })
  await page.clock.pauseAt(new Date(now + 500))
  const tier = controls.getByRole('button', { name: '三倍场', exact: true })
  await expect(tier).toHaveAttribute('aria-pressed', 'false')
  for (const [action, title, frame, duration] of [
    ['扎杠', '扎亮牌', 1890, 2800], ['扎九', '扎九', 1890, 2800], ['抢杠', '抢补杠胡', 850, 2075],
    ['杠开', '杠上开花', 875, 2313], ['自摸', '自摸', 715, 1875],
  ] as const) {
    await controls.getByRole('button', { name: action, exact: true }).click({ force: true })
    await page.clock.fastForward(350)
    const effect = hud.locator('.win-cinematic')
    await expect(effect).toHaveAttribute('data-coin-multiplier', '1')
    await page.clock.fastForward(180)
    await page.clock.runFor(32)
    if (action === '扎杠' || action === '扎九') await expect(effect).toHaveCSS('opacity', '0')
    await page.clock.fastForward(frame - 212 - 32)
    await page.clock.runFor(32)
    await expect(effect.getByRole('img', { name: title, exact: true })).toBeInViewport()
    await expect(effect.locator('.win-stage canvas')).toHaveCSS('mix-blend-mode', 'screen')
    expect(await effect.locator('canvas').evaluate(canvas =>
      canvas.getContext('2d')!.getImageData(0, 0, canvas.width, canvas.height).data.some((v, i) => i % 4 === 3 && v > 100)
    )).toBe(true)
    await test.info().attach('普通场-' + title, { body: await page.screenshot(), contentType: 'image/png' })
    await page.clock.fastForward(duration - frame - 1)
    await expect(hud).toHaveAttribute('data-phase', 'win-effect')
    await page.clock.fastForward(1)
    await expect(hud).toHaveAttribute('data-phase', 'revealing')
  }
  await tier.click({ force: true })
  await expect(tier).toHaveAttribute('aria-pressed', 'true')
  for (const [action, title, frame, beforeImpact] of [
    ['扎杠', '扎杠', 4290, 3790], ['扎九', '扎杠', 4290, 3790], ['抢杠', '抢补杠胡', 3250, 2800],
    ['杠开', '杠上开花', 3890, 3390], ['自摸', '自摸', 3810, 3280],
  ] as const) {
    await controls.getByRole('button', { name: action }).click({ force: true })
    await page.clock.fastForward(350)
    await expect(hud.locator('.win-cinematic')).toHaveAttribute('data-coin-multiplier', '3')
    const isZha = action === '扎杠' || action === '扎九'
    await expect(hud.locator('.hand-tile-slot.in-flight')).toHaveCount(isZha ? 3 : 0)
    await page.clock.fastForward(180)
    await page.clock.runFor(32)
    const opacity = await hud.locator('.win-cinematic').evaluate(el => Number(getComputedStyle(el).opacity))
    expect(opacity).toBeGreaterThan(.9)
    if (action === '抢杠') await expect(hud.locator('.rob-source-tag')).toHaveCount(0)
    let elapsed = 212
    if (action === '自摸') {
      // At the edge-on turn, measure the fallen ivory wall and the lifted tile in the actual composited shot.
      await page.clock.fastForward(1600 - elapsed - 32)
      await page.clock.runFor(32)
      elapsed = 1600
      const [wall, edge] = await hud.locator('.win-stage canvas').evaluate(element => {
        const canvas = element as HTMLCanvasElement
        const { width, height } = canvas, unit = Math.min(width / 1000, height / 560)
        const { data } = canvas.getContext('2d')!.getImageData(0, 0, width, height)
        function thickness(x: number, y: number, dx: number, dy: number, length: number, includeJade: boolean) {
          let run = 0, longest = 0
          for (let i = 0; i < length * unit; i++) {
            const col = Math.round(width / 2 + x * unit + i * dx), row = Math.round(height / 2 + y * unit + i * dy)
            const offset = 4 * (row * width + col)
            const r = data[offset], g = data[offset + 1], b = data[offset + 2]
            const ivory = r > 155 && g > 145 && b > 122 && r - b < 65 && r - g < 36
            const jade = g > 68 && g > r * 1.28 && g > b * 1.12
            run = ivory || (includeJade && jade) ? run + 1 : 0
            longest = Math.max(longest, run)
          }
          return longest / unit
        }
        return [thickness(-330, 14, 0, 1, 122, false), thickness(100, -49, 1, 0, 220, true)]
      })
      expect(wall).toBeGreaterThan(25)
      expect(edge).toBeGreaterThan(48)
    }
    await page.clock.fastForward(beforeImpact - elapsed - 32)
    await page.clock.runFor(32)
    await expect(hud.locator('.win-lettering')).toHaveCSS('opacity', '0')
    await page.clock.fastForward(frame - beforeImpact - 32)
    await page.clock.runFor(32)
    const label = hud.getByRole('img', { name: title, exact: true })
    await expect(label).toBeInViewport()
    await expect(label).toHaveAttribute('src', /^blob:/)
    const stage = (await hud.locator('.win-stage').boundingBox())!
    const table = (await hud.locator('.mahjong-scene').boundingBox())!
    expect(Math.abs(stage.x + stage.width / 2 - table.x - table.width / 2)).toBeLessThan(1)
    expect(Math.abs(stage.y + stage.height / 2 - table.y - table.height / 2)).toBeLessThan(1)
    expect(await label.evaluate(el => (el as HTMLImageElement).naturalWidth)).toBeGreaterThan(100)
    expect(await hud.locator('.win-lettering').evaluate(el => Number(getComputedStyle(el).opacity))).toBeGreaterThan(.5)
    await expect(hud.locator('canvas[data-win-effect-seats]')).toHaveAttribute('data-win-effect-seats', '[0]')
    if (action === '抢杠') await expect(hud.locator('.win-byline')).toHaveText('你抢上家的五筒')
    if (action === '杠开') await expect(hud.locator('.win-byline')).toHaveText('你·补得六筒')
    if (action === '自摸') await expect(hud.locator('.win-byline')).toHaveText('你·摸得五筒')
    if (isZha) await expect(hud.locator('.win-byline')).toHaveText(action === '扎九' ? '你·扎九·三张九筒' : '你·扎亮牌·三张六筒')
    await test.info().attach(action, { body: await page.screenshot(), contentType: 'image/png' })
    // The illustrated background now covers every table pixel. Only its canvas
    // should draw until the fade reveals the live WebGL table again.
    const tableFrames = () => page.evaluate(() =>
      (window as Window & { __tableRenderedFrames: () => number }).__tableRenderedFrames())
    const coveredFrames = await tableFrames()
    await page.clock.runFor(64)
    expect(await tableFrames()).toBe(coveredFrames)
    await page.clock.fastForward(4870 - frame - 64)
    await page.clock.runFor(64)
    expect(await tableFrames()).toBeGreaterThan(coveredFrames)
    await page.clock.fastForward(4999 - 4934)
    await expect(hud).toHaveAttribute('data-phase', 'win-effect')
    await page.clock.fastForward(1)
    await expect(hud).toHaveAttribute('data-phase', 'revealing')
    await expect(hud.locator('.win-cinematic')).toHaveCount(0)
    if (action === '自摸') {
      await expect(hud.locator('.hand-rack')).toHaveClass(/yingzhou-tip/)
      await expect(hud.locator('.hand-rack .hand-tile-slot').first()).toHaveCSS('animation-duration', '0.3s')
    }
  }
  await tier.click({ force: true })
  await page.clock.fastForward(350)
  await expect(hud.locator('.win-cinematic')).toHaveAttribute('data-coin-multiplier', '1')
  await page.clock.fastForward(1875)
  await expect(hud).toHaveAttribute('data-phase', 'revealing')
  expect(errors).toEqual([])
})

test('减少动态效果时保留各胡法的静态结果', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/?preview=win-effects&effect=rob')
  const hud = page.locator('.game-table-hud')
  await expect(hud).toHaveAttribute('data-phase', 'settled', { timeout: 30_000 })
  const now = Date.now()
  await page.clock.install({ time: new Date(now) })
  await page.clock.pauseAt(new Date(now + 300))
  await page.getByRole('button', { name: '抢杠', exact: true }).click({ force: true })
  await page.clock.fastForward(350)
  await expect(hud.locator('.win-detail')).toHaveText('你抢上家的五筒')
  await expect(hud.locator('.win-cinematic')).toHaveCount(0)
  for (const [action, label] of [['杠开', '杠上开花'], ['自摸', '自摸'], ['扎杠', '扎亮牌'], ['扎九', '扎九']]) {
    await page.getByRole('button', { name: action, exact: true }).click({ force: true })
    await page.clock.fastForward(350)
    await expect(hud.locator('.yaotong-win-patterns')).toContainText(label)
    await expect(hud.locator('.win-cinematic')).toHaveCount(0)
    await page.clock.fastForward(420)
    await expect(hud).toHaveAttribute('data-phase', 'revealing')
  }
})
