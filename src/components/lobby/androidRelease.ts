export const legacyAndroidReleaseOrigin = 'https://yinzhoumahjong.guoguo-labs.online'
const androidReleaseOrigin = 'https://yingzhoumahjong.guoguo-labs.online'
export const androidReleaseFilename = 'yinzhou-mahjong.apk'
export const androidReleaseUrl = `${androidReleaseOrigin}/downloads/${androidReleaseFilename}`
export const androidReleaseVersionUrl = `${androidReleaseOrigin}/downloads/android-version.json`
export const androidReleasePage = `${androidReleaseOrigin}/?app-update=1`
export const androidWebViewOrigin = 'https://appassets.androidplatform.net'

export function androidWebDownloadLabel(location: Location): string | undefined {
  if (location.origin === legacyAndroidReleaseOrigin) return 'App 更新'
  if (location.origin === androidReleaseOrigin && new URLSearchParams(location.search).get('app-update') === '1') {
    return '下载新版 APK'
  }
}
