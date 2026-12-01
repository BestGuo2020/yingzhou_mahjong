import { DEFAULT_BGM_ASSET, EFFECT_AUDIO_ASSETS } from '../game/core/presentation/audioAssets'
import { TABLE_THEMES } from '../components/table/three/tableTheme'
import { preloadEffectTexture, winTitleUrls, yingzhouEffectTextures } from '../components/table/yingzhouCinematic'
import { DEFAULT_AVATARS } from '../game/core/presentation/avatar'
import { materializeImage } from '../game/core/presentation/imagePreload'
import { preloadTileImages } from '../game/core/presentation/tileAssets'
import { SELECTABLE_TABLE_THEMES, type TableThemeName } from '../theme/themeIdentity'
import { lobbyThemeImageUrl, THEME_PRESENTATIONS } from '../theme/themePresentation'

export class StartupModuleError extends Error {}

async function loadModule<T>(load: () => Promise<T>): Promise<T> {
  try {
    return await load()
  } catch (error) {
    throw new StartupModuleError('游戏模块加载失败', { cause: error })
  }
}

async function preloadCoinDigitsFont() {
  const url = `${import.meta.env.BASE_URL}fonts/archivo-900-italic-digits.woff2`
  const response = await fetch(url, { cache: 'force-cache', signal: AbortSignal.timeout(15_000) })
  if (!response.ok) throw new Error(`金币数字字体加载失败：HTTP ${response.status}`)
  const font = new FontFace('Archivo', await response.arrayBuffer(), { weight: '900', style: 'italic' })
  document.fonts.add(await font.load())
}

export function gameStartupTasks(theme: TableThemeName, preloadAudio: (file: string) => Promise<void>) {
  const imageUrls = new Set([
    ...DEFAULT_AVATARS,
    ...winTitleUrls,
    ...SELECTABLE_TABLE_THEMES.map(({ value }) => THEME_PRESENTATIONS[value].identity.previewUrl),
    ...SELECTABLE_TABLE_THEMES.map(({ value }) => lobbyThemeImageUrl(value)),
    ...SELECTABLE_TABLE_THEMES.flatMap(({ value }) => {
      const surface = TABLE_THEMES[value].tableSurfaceTexture
      return surface ? [surface.url] : []
    }),
  ])

  return [
    () => loadModule(() => import('../components/MahjongTable3D.vue')),
    async () => (await loadModule(() => import('../components/table/three/yaotongWeatherAssets'))).preloadWeatherAssets(),
    () => loadModule(() => import('../components/replay/ReplayViewer.vue')),
    () => loadModule(() => import('../content/yingzhouRulesHtml')),
    () => preloadTileImages(theme),
    preloadCoinDigitsFont,
    ...[...yingzhouEffectTextures].map(name => () => preloadEffectTexture(name)),
    ...[DEFAULT_BGM_ASSET, ...EFFECT_AUDIO_ASSETS].map(file => () => preloadAudio(file)),
    ...[...imageUrls].map(url => () => materializeImage(url)),
  ]
}
