// Run with node scripts/render-self-draw-tiles.mjs after changing the table mould or the shot angles.
// Baking the moving bodies keeps the in-game cutaway on its existing 2D canvas on phones.
import { writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { chromium } from '@playwright/test'
import { createServer } from 'vite'

function renderTiles() {
  const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true })
  renderer.setClearColor(0, 0)
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  const scene = new THREE.Scene()
  const room = new RoomEnvironment()
  const pmrem = new THREE.PMREMGenerator(renderer)
  const environment = pmrem.fromScene(room)
  scene.environment = environment.texture
  scene.environmentIntensity = .44
  scene.add(new THREE.HemisphereLight(0xfff3dd, 0x68533a, .75))
  const key = new THREE.DirectionalLight(0xffeaca, 1.95)
  key.position.set(-3, 5, 4); scene.add(key)
  const rim = new THREE.DirectionalLight(0xffefce, 1.25)
  rim.position.set(3, 3, -4); scene.add(rim)
  const tile = new THREE.Group()
  scene.add(tile)
  for (const [body, color] of [[TILE_BASE, 0x10583f], [TILE_CAP, 0xffe9c8]]) {
    const material = new THREE.MeshPhysicalMaterial({ color, roughness: .38, clearcoat: .3, clearcoatRoughness: .29 })
    let sides = material
    if (body === TILE_BASE) {
      const enamel = document.createElement('canvas')
      enamel.width = 128; enamel.height = 176
      const brush = enamel.getContext('2d'), glaze = brush.createLinearGradient(0, 0, 120, 176)
      glaze.addColorStop(0, '#307c5a'); glaze.addColorStop(.53, '#1a664a'); glaze.addColorStop(1, '#124c38')
      brush.fillStyle = glaze; brush.fillRect(0, 0, 128, 176)
      const back = material.clone()
      back.color.set(0xffffff); back.map = new THREE.CanvasTexture(enamel); back.map.colorSpace = THREE.SRGBColorSpace
      sides = [material, material, material, back, material, material]
    }
    const mesh = new THREE.Mesh(new RoundedBoxGeometry(body.width, body.height, body.length, 6, body.radius),
      sides)
    mesh.position.y = body.y - TILE_BODY_MID
    tile.add(mesh)
  }
  const half = TILE_CAMERA_SPAN / 2
  const camera = new THREE.OrthographicCamera(-half, half, half, -half, .1, 12)
  camera.position.set(0, 5 * Math.sin(TILE_CAMERA_ELEVATION), 5 * Math.cos(TILE_CAMERA_ELEVATION))
  camera.lookAt(0, 0, 0)
  const reflectedTile = tile.clone()
  const mirror = new THREE.Group()
  mirror.scale.y = -1; mirror.add(reflectedTile); scene.add(mirror)
  const result = {}
  for (const [shot, atlas] of Object.entries(TILE_ATLASES)) {
    const canvas = document.createElement('canvas')
    canvas.width = atlas.columns * atlas.cell
    canvas.height = Math.ceil(atlas.frames / atlas.columns) * atlas.cell
    const ctx = canvas.getContext('2d')
    ctx.imageSmoothingQuality = 'high'
    const reflected = document.createElement('canvas')
    reflected.width = reflected.height = atlas.cell
    const surface = reflected.getContext('2d')
    renderer.setSize(atlas.cell * 2, atlas.cell * 2, false)
    for (let frame = 0; frame < atlas.frames; frame++) {
      const { pitch, yaw } = tilePose(shot, frame)
      tile.rotation.set(pitch, yaw, 0, 'YXZ')
      const x = frame % atlas.columns * atlas.cell, y = Math.floor(frame / atlas.columns) * atlas.cell
      if (shot === 'rack') {
        const { groundHeight } = tileProjection(pitch, yaw)
        reflectedTile.rotation.copy(tile.rotation)
        mirror.position.y = -2 * groundHeight
        tile.visible = false; mirror.visible = true
        renderer.render(scene, camera)
        surface.clearRect(0, 0, atlas.cell, atlas.cell)
        surface.drawImage(renderer.domElement, 0, 0, atlas.cell, atlas.cell)
        const floor = atlas.cell * (.5 + groundHeight * Math.cos(TILE_CAMERA_ELEVATION) / TILE_CAMERA_SPAN)
        const fade = surface.createLinearGradient(0, floor, 0, Math.min(atlas.cell - 2, floor + atlas.cell * .23))
        fade.addColorStop(0, 'rgba(0,0,0,.22)'); fade.addColorStop(.55, 'rgba(0,0,0,.11)'); fade.addColorStop(1, 'transparent')
        surface.globalCompositeOperation = 'destination-in'; surface.fillStyle = fade
        surface.fillRect(0, 0, atlas.cell, atlas.cell)
        surface.globalCompositeOperation = 'source-over'; ctx.drawImage(reflected, x, y)
      }
      tile.visible = true; mirror.visible = false
      renderer.render(scene, camera)
      ctx.drawImage(renderer.domElement, x, y, atlas.cell, atlas.cell)
    }
    result[atlas.name] = canvas.toDataURL('image/webp', .92).split(',')[1]
  }
  environment.dispose(); pmrem.dispose(); room.dispose(); renderer.dispose()
  return result
}

const root = fileURLToPath(new URL('../', import.meta.url))
const entry = '/self-draw-tile-baker.js'
const server = await createServer({ root, configFile: false, logLevel: 'error', server: { host: '127.0.0.1', port: 0 },
  plugins: [{ name: 'tile-baker', resolveId: id => id === entry ? entry : null, load: id => id === entry ? `
    import * as THREE from 'three'
    import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
    import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
    import { TILE_BASE, TILE_CAP } from '/src/components/table/three/tableTileBody.ts'
    import { TILE_ATLASES, TILE_CAMERA_SPAN, TILE_CAMERA_ELEVATION, TILE_BODY_MID, tilePose, tileProjection } from '/src/components/table/selfDrawTilePose.ts'
    export const bake = ${renderTiles.toString()}
  ` : null }] })
let browser
try {
  await server.listen()
  browser = await chromium.launch({ channel: 'chromium', args: ['--enable-gpu'] })
  const page = await browser.newPage()
  await page.route('**/bake.html', route => route.fulfill({ contentType: 'text/html', body: '<!doctype html><title>Tile studio</title>' }))
  await page.goto(server.resolvedUrls.local[0] + 'bake.html')
  const images = await page.evaluate(async url => (await import(url)).bake(), entry)
  for (const [name, data] of Object.entries(images)) {
    await writeFile(new URL(`../public/effects/yingzhou/${name}.webp`, import.meta.url), Buffer.from(data, 'base64'))
  }
} finally {
  await browser?.close()
  await server.close()
}
