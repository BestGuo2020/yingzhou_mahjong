<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { androidReleasePage, androidReleaseVersionUrl } from './androidRelease'

const available = ref(false)
let installedVersion: number | undefined
let request: AbortController | undefined
let refreshTimer: number | undefined

async function readVersion(url: string, signal: AbortSignal): Promise<number> {
  const response = await fetch(url, { cache: 'no-store', signal })
  if (!response.ok) throw new Error('APK version unavailable')
  const { versionCode } = await response.json()
  if (!Number.isSafeInteger(versionCode) || versionCode <= 0) throw new Error('Invalid APK version')
  return versionCode
}

async function check() {
  if (document.hidden || request) return
  const pending = new AbortController()
  request = pending
  const timeout = window.setTimeout(() => pending.abort(), 10000)
  try {
    installedVersion ??= await readVersion('/android/apk-version.json', pending.signal)
    const latest = await readVersion(androidReleaseVersionUrl, pending.signal)
    if (!pending.signal.aborted) available.value = latest > installedVersion
  } catch {
    // An unavailable version check should never interfere with offline play.
  } finally {
    window.clearTimeout(timeout)
    if (request === pending) request = undefined
  }
}

onMounted(() => {
  void check()
  document.addEventListener('visibilitychange', check)
  window.addEventListener('focus', check)
  refreshTimer = window.setInterval(check, 5 * 60 * 1000)
})

onBeforeUnmount(() => {
  request?.abort()
  document.removeEventListener('visibilitychange', check)
  window.removeEventListener('focus', check)
  window.clearInterval(refreshTimer)
})
</script>

<template>
  <a v-if="available" class="text-button release-notice" :href="androidReleasePage">发现新版 · 下载 APK</a>
</template>

<style scoped>
.release-notice { color: var(--theme-accent-text); text-decoration: none; }
</style>
