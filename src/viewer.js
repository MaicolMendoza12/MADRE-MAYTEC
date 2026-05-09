import './style.css'
import { initializeApp } from 'firebase/app'
import { getFirestore, doc, getDoc, updateDoc, increment } from 'firebase/firestore'
import * as THREE from 'three'
import { gsap } from 'gsap'

// ─── Firebase ───────────────────────────────────────────────────────────────
const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID
}
const FIREBASE_DATABASE_ID = import.meta.env.VITE_FIREBASE_DATABASE_ID
const app = initializeApp(firebaseConfig)
const db = FIREBASE_DATABASE_ID ? getFirestore(app, FIREBASE_DATABASE_ID) : getFirestore(app)

const SHARE_PAGE_PATH = '/view.html'
let currentShareUrl = window.location.href
let currentMemoryId = null

// ─── Helpers ────────────────────────────────────────────────────────────────
function isFirestoreDatabaseMissing(error) {
  const msg = String(error?.message || '')
  return msg.includes("Database '(default)' not found") || (msg.includes('Database') && msg.includes('not found'))
}

function buildShareUrl(id) {
  return new URL(`${SHARE_PAGE_PATH}?id=${id}`, window.location.origin).toString()
}

function updateGeneratedUrl(url) {
  currentShareUrl = url
  const input = document.getElementById('generatedUrl')
  if (input) input.value = url
}

function getMemoryIdFromPath() {
  const pathSegments = window.location.pathname.split('/').filter(Boolean)
  if (pathSegments[0] === 'm' && pathSegments[1]) return pathSegments[1]
  return new URLSearchParams(window.location.search).get('id')
}

// ─── Error Screens ───────────────────────────────────────────────────────────
function showErrorScreen(title, message) {
  document.getElementById('cinematic-intro')?.classList.add('hidden')
  const exp = document.getElementById('experience')
  exp.classList.remove('hidden')
  exp.innerHTML = `
    <div class="error-screen">
      <div class="error-icon">💫</div>
      <h1 class="error-title">${title}</h1>
      <p class="error-message">${message}</p>
      <button class="expired-btn" onclick="window.location.href='/'">Crear nuevo recuerdo ✨</button>
    </div>`
}

function showNotFoundScreen() {
  showErrorScreen('Recuerdo no encontrado', 'Revisa el enlace o crea un nuevo recuerdo especial.')
}

function showConfigurationErrorScreen(message) {
  showErrorScreen('Configuración de Firestore', message)
}

function showExpiredScreen(data) {
  const visits = data?.visits || 0
  const shares = data?.shares || 0
  document.getElementById('cinematic-intro')?.classList.add('hidden')
  const exp = document.getElementById('experience')
  exp.classList.remove('hidden')
  exp.innerHTML = `
    <div class="error-screen">
      <div class="error-icon">💖</div>
      <h1 class="expired-title">Recuerdo Finalizado</h1>
      <p class="error-message">
        Este recuerdo especial del Día de la Madre ha finalizado,<br>
        pero el amor permanece eterno en nuestros corazones.
      </p>
      <div class="expired-stats">
        <div class="stat-row"><span class="stat-label">Visitas:</span><span class="stat-value">${visits}</span></div>
        <div class="stat-row"><span class="stat-label">Compartidas:</span><span class="stat-value">${shares}</span></div>
      </div>
      <button class="expired-btn" onclick="window.location.href='/'">Crear nuevo recuerdo ✨</button>
    </div>`
}

// ─── Phrases ─────────────────────────────────────────────────────────────────
const phrases = [
  "Tu amor siempre será mi hogar.",
  "Gracias por cada sacrificio silencioso.",
  "Tus abrazos curan el alma.",
  "Eres el corazón de nuestra familia.",
  "Tu amor ilumina mi vida cada día.",
  "Siempre serás mi lugar seguro.",
  "No existen palabras suficientes para agradecerte.",
  "Tus manos trabajaron sin descanso por nosotros.",
  "En tu sonrisa encuentro toda la felicidad.",
  "Gracias mamá por nunca rendirte conmigo."
]

let phraseIndex = 0
let phraseInterval = null

function startPhraseRotation() {
  const el = document.getElementById('randomPhrase')
  if (!el) return
  phraseIndex = Math.floor(Math.random() * phrases.length)
  typewriterEffect(el, phrases[phraseIndex])

  phraseInterval = setInterval(() => {
    phraseIndex = (phraseIndex + 1) % phrases.length
    gsap.to(el, {
      opacity: 0, filter: 'blur(8px)', duration: 0.5,
      onComplete: () => {
        typewriterEffect(el, phrases[phraseIndex])
        gsap.to(el, { opacity: 1, filter: 'blur(0px)', duration: 0.5 })
      }
    })
  }, 5000)
}

function typewriterEffect(el, text) {
  el.textContent = ''
  let i = 0
  const interval = setInterval(() => {
    el.textContent += text[i]
    i++
    if (i >= text.length) clearInterval(interval)
  }, 40)
}

// ─── Gallery Polaroid ─────────────────────────────────────────────────────────
function renderMemoryGallery(urls) {
  const gallery = document.getElementById('gallery')
  if (!gallery) return
  gallery.innerHTML = ''

  if (!urls.length) {
    gallery.innerHTML = '<p class="gallery-placeholder">Este recuerdo fue creado con palabras y amor 🌸</p>'
    return
  }

  urls.forEach((url, index) => {
    const card = document.createElement('div')
    card.className = 'polaroid-card'
    card.style.animationDelay = `${index * 0.4}s`
    card.style.setProperty('--rot', `${(Math.random() - 0.5) * 12}deg`)

    const img = document.createElement('img')
    img.src = url
    img.loading = 'lazy'
    img.alt = 'Foto del recuerdo'
    img.className = 'polaroid-img'

    const caption = document.createElement('p')
    caption.className = 'polaroid-caption'
    caption.textContent = '💖'

    card.appendChild(img)
    card.appendChild(caption)
    gallery.appendChild(card)
  })
}

// ─── Countdown ───────────────────────────────────────────────────────────────
function formatCountdown(targetTime) {
  const diff = targetTime - new Date()
  if (diff <= 0) return '⏳ El recuerdo ha expirado.'
  const days = Math.floor(diff / 86400000)
  const hours = Math.floor((diff % 86400000) / 3600000)
  const minutes = Math.floor((diff % 3600000) / 60000)
  return `⏳ ${days}d ${hours}h ${minutes}m`
}

function startCountdown(expiresAt) {
  const el = document.getElementById('countdown')
  if (!el) return
  el.classList.remove('hidden')
  const target = expiresAt.toDate ? expiresAt.toDate() : new Date(expiresAt)
  el.textContent = formatCountdown(target)
  setInterval(() => { el.textContent = formatCountdown(target) }, 60000)
}

// ─── Share ────────────────────────────────────────────────────────────────────
async function trackShare() {
  if (!currentMemoryId) return
  try {
    await updateDoc(doc(db, 'memories', currentMemoryId), { shares: increment(1) })
  } catch (e) { /* silent */ }
}

async function openShareUrl(platform) {
  const text = `Mira este regalo especial: ${currentShareUrl}`
  await trackShare()
  const urls = {
    whatsapp: `https://wa.me/?text=${encodeURIComponent(text)}`,
    facebook: `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(currentShareUrl)}`,
    twitter: `https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}&url=${encodeURIComponent(currentShareUrl)}`
  }
  if (urls[platform]) window.open(urls[platform])
}

async function copyShareUrl() {
  try {
    await navigator.clipboard.writeText(currentShareUrl)
    const btn = document.getElementById('copyLinkBtn')
    if (btn) { btn.textContent = '¡Copiado!'; setTimeout(() => { btn.textContent = 'Copiar' }, 2000) }
  } catch (e) {
    const input = document.getElementById('generatedUrl')
    if (input) { input.focus(); input.select() }
  }
}

function bindShareActions() {
  document.getElementById('whatsappBtn')?.addEventListener('click', () => openShareUrl('whatsapp'))
  document.getElementById('facebookBtn')?.addEventListener('click', () => openShareUrl('facebook'))
  document.getElementById('twitterBtn')?.addEventListener('click', () => openShareUrl('twitter'))
  document.getElementById('copyLinkBtn')?.addEventListener('click', copyShareUrl)
  document.getElementById('changePhraseBtn')?.addEventListener('click', () => {
    const el = document.getElementById('randomPhrase')
    if (!el) return
    phraseIndex = (phraseIndex + 1) % phrases.length
    gsap.to(el, {
      opacity: 0, duration: 0.3,
      onComplete: () => { typewriterEffect(el, phrases[phraseIndex]); gsap.to(el, { opacity: 1, duration: 0.3 }) }
    })
  })
  const urlInput = document.getElementById('generatedUrl')
  urlInput?.addEventListener('click', () => urlInput.select())
}

// ─── Three.js Cinemático ─────────────────────────────────────────────────────
let threeScene, threeCamera, threeRenderer
let threeParticles = []
let threePetals = []
let threeAnimId = null

function initThreeJS() {
  const container = document.getElementById('threejs-container')
  if (!container) return

  threeScene = new THREE.Scene()
  threeCamera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 200)
  threeCamera.position.z = 12

  threeRenderer = new THREE.WebGLRenderer({ alpha: true, antialias: true })
  threeRenderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
  threeRenderer.setSize(window.innerWidth, window.innerHeight)
  threeRenderer.setClearColor(0x000000, 0)
  container.appendChild(threeRenderer.domElement)

  // Lights
  const ambient = new THREE.AmbientLight(0xffeef8, 0.8)
  threeScene.add(ambient)
  const pinkLight = new THREE.PointLight(0xff69b4, 3, 80)
  pinkLight.position.set(8, 8, 8)
  threeScene.add(pinkLight)
  const goldLight = new THREE.PointLight(0xffd700, 2, 60)
  goldLight.position.set(-8, -4, 6)
  threeScene.add(goldLight)

  // Particles (glowing spheres)
  const colors = [0xff69b4, 0xff1493, 0xffb6c1, 0xffd700, 0xffe4e1, 0xffc0cb, 0xff8fab]
  for (let i = 0; i < 80; i++) {
    const size = 0.04 + Math.random() * 0.1
    const geo = new THREE.SphereGeometry(size, 8, 8)
    const mat = new THREE.MeshPhongMaterial({
      color: colors[Math.floor(Math.random() * colors.length)],
      emissive: 0xff69b4,
      emissiveIntensity: 0.6,
      shininess: 120,
      transparent: true,
      opacity: 0.7 + Math.random() * 0.3
    })
    const mesh = new THREE.Mesh(geo, mat)
    mesh.position.set(
      (Math.random() - 0.5) * 30,
      (Math.random() - 0.5) * 20,
      (Math.random() - 0.5) * 15
    )
    mesh.userData = {
      originalX: mesh.position.x,
      originalY: mesh.position.y,
      speed: 0.15 + Math.random() * 0.25,
      angle: Math.random() * Math.PI * 2,
      radius: 1 + Math.random() * 3,
      floatSpeed: 0.3 + Math.random() * 0.5
    }
    threeScene.add(mesh)
    threeParticles.push(mesh)
  }

  // Petals (plane geometry)
  const petalMat = new THREE.MeshBasicMaterial({ color: 0xffb6c1, transparent: true, opacity: 0.6, side: THREE.DoubleSide })
  for (let i = 0; i < 20; i++) {
    const geo = new THREE.PlaneGeometry(0.3, 0.5)
    const mat = petalMat.clone()
    mat.color.setHex([0xffb6c1, 0xff69b4, 0xffd0e8, 0xffe4f0][Math.floor(Math.random() * 4)])
    const mesh = new THREE.Mesh(geo, mat)
    mesh.position.set(
      (Math.random() - 0.5) * 28,
      10 + Math.random() * 10,
      (Math.random() - 0.5) * 10
    )
    mesh.rotation.set(Math.random() * Math.PI, Math.random() * Math.PI, Math.random() * Math.PI)
    mesh.userData = {
      speedY: -(0.01 + Math.random() * 0.015),
      speedX: (Math.random() - 0.5) * 0.008,
      rotSpeedX: (Math.random() - 0.5) * 0.02,
      rotSpeedZ: (Math.random() - 0.5) * 0.015
    }
    threeScene.add(mesh)
    threePetals.push(mesh)
  }

  window.addEventListener('resize', onThreeResize)
  threeAnimate()
}

function onThreeResize() {
  if (!threeCamera || !threeRenderer) return
  threeCamera.aspect = window.innerWidth / window.innerHeight
  threeCamera.updateProjectionMatrix()
  threeRenderer.setSize(window.innerWidth, window.innerHeight)
}

function threeAnimate() {
  threeAnimId = requestAnimationFrame(threeAnimate)
  const t = Date.now() * 0.001

  threeParticles.forEach((p, i) => {
    p.position.x = p.userData.originalX + Math.sin(t * p.userData.speed + i) * p.userData.radius
    p.position.y = p.userData.originalY + Math.cos(t * p.userData.floatSpeed + i * 0.5) * 1.5
    p.rotation.y += 0.008
    p.rotation.x += 0.005
    const pulse = 1 + Math.sin(t * 1.5 + i * 0.3) * 0.12
    p.scale.setScalar(pulse)
  })

  threePetals.forEach(petal => {
    petal.position.y += petal.userData.speedY
    petal.position.x += petal.userData.speedX
    petal.rotation.x += petal.userData.rotSpeedX
    petal.rotation.z += petal.userData.rotSpeedZ
    if (petal.position.y < -14) {
      petal.position.y = 14
      petal.position.x = (Math.random() - 0.5) * 28
    }
  })

  threeRenderer.render(threeScene, threeCamera)
}

// ─── Partículas CSS ───────────────────────────────────────────────────────────
function createCSSParticles() {
  const container = document.getElementById('particles')
  if (!container) return
  container.innerHTML = ''
  const emojis = ['💖', '✨', '🌸', '💕', '⭐', '🌺', '💫']
  for (let i = 0; i < 25; i++) {
    const p = document.createElement('div')
    p.className = 'particle'
    p.textContent = Math.random() > 0.5 ? '' : emojis[Math.floor(Math.random() * emojis.length)]
    p.style.left = Math.random() * 100 + '%'
    p.style.animationDelay = Math.random() * 20 + 's'
    p.style.animationDuration = (14 + Math.random() * 12) + 's'
    p.style.fontSize = (0.5 + Math.random() * 0.8) + 'rem'
    container.appendChild(p)
  }
}

// ─── Pétalos CSS cayendo ──────────────────────────────────────────────────────
function createCSSPetals() {
  const container = document.getElementById('petals-container')
  if (!container) return
  for (let i = 0; i < 18; i++) {
    const p = document.createElement('div')
    p.className = 'petal'
    p.style.left = Math.random() * 100 + '%'
    p.style.animationDelay = Math.random() * 15 + 's'
    p.style.animationDuration = (10 + Math.random() * 10) + 's'
    p.style.setProperty('--drift', (Math.random() - 0.5) * 120 + 'px')
    container.appendChild(p)
  }
}

// ─── Burst de corazones al tocar ─────────────────────────────────────────────
function spawnBurst(x, y) {
  const layer = document.getElementById('burst-layer')
  if (!layer) return
  const items = ['💖', '✨', '🌸', '💕', '⭐']
  for (let i = 0; i < 6; i++) {
    const el = document.createElement('span')
    el.className = 'burst-item'
    el.textContent = items[Math.floor(Math.random() * items.length)]
    el.style.left = x + 'px'
    el.style.top = y + 'px'
    const angle = (Math.PI * 2 * i) / 6
    const dist = 40 + Math.random() * 60
    el.style.setProperty('--tx', Math.cos(angle) * dist + 'px')
    el.style.setProperty('--ty', Math.sin(angle) * dist + 'px')
    layer.appendChild(el)
    setTimeout(() => el.remove(), 1200)
  }
}

// ─── Música Piano Romántico (Web Audio API) ──────────────────────────────────
let audioCtx = null
let musicGainNode = null
let musicStarted = false
let musicMuted = false
let musicTimers = []

function playPianoNote(freq, time, duration = 1.4, vol = 0.12) {
  if (!audioCtx || musicMuted) return
  // Piano timbre = fundamental + harmonics with decay
  const harmonics = [1, 2, 3, 4, 6]
  const ampRatios  = [1, 0.5, 0.25, 0.12, 0.06]

  harmonics.forEach((h, i) => {
    const osc  = audioCtx.createOscillator()
    const gain = audioCtx.createGain()
    const filter = audioCtx.createBiquadFilter()

    osc.type = 'sine'
    osc.frequency.setValueAtTime(freq * h, time)

    filter.type = 'lowpass'
    filter.frequency.setValueAtTime(2000 - (i * 300), time)

    // Piano ADSR: sharp attack, fast decay, low sustain
    const peakVol = vol * ampRatios[i]
    gain.gain.setValueAtTime(0, time)
    gain.gain.linearRampToValueAtTime(peakVol, time + 0.015)
    gain.gain.exponentialRampToValueAtTime(peakVol * 0.3, time + 0.3)
    gain.gain.exponentialRampToValueAtTime(0.0001, time + duration)

    osc.connect(filter)
    filter.connect(gain)
    gain.connect(musicGainNode)
    osc.start(time)
    osc.stop(time + duration + 0.05)
  })
}

function createAmbientMusic() {
  if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)()

  const masterGain = audioCtx.createGain()
  masterGain.gain.setValueAtTime(0, audioCtx.currentTime)
  masterGain.gain.linearRampToValueAtTime(0.55, audioCtx.currentTime + 4)
  masterGain.connect(audioCtx.destination)
  musicGainNode = masterGain

  // Melodía romántica en Do mayor — suave como lullaby
  // Frecuencias: C4 D4 E4 F4 G4 A4 B4 C5
  const scale = [261.63, 293.66, 329.63, 349.23, 392.00, 440.00, 493.88, 523.25]
  // Melodía: patrón de vals lento romántico
  const melodyNotes = [
    [scale[4], 1.6],  // G4 larga
    [scale[4], 0.8],  // G4
    [scale[3], 0.8],  // F4
    [scale[2], 1.6],  // E4 larga
    [scale[1], 0.8],  // D4
    [scale[0], 0.8],  // C4
    [scale[2], 1.6],  // E4
    [scale[4], 1.6],  // G4
    [scale[5], 1.6],  // A4 larga
    [scale[5], 0.8],  // A4
    [scale[4], 0.8],  // G4
    [scale[3], 1.6],  // F4
    [scale[2], 0.8],  // E4
    [scale[1], 0.8],  // D4
    [scale[0], 3.2],  // C4 muy larga
  ]

  // Acordes de acompañamiento suaves (pad)
  function schedulePad(time) {
    const chords = [
      [261.63, 329.63, 392.00], // C maj
      [261.63, 329.63, 392.00],
      [220.00, 261.63, 329.63], // A min
      [174.61, 220.00, 261.63], // F maj
      [196.00, 246.94, 293.66], // G maj
    ]
    let t = time
    chords.forEach(chord => {
      chord.forEach(freq => {
        const osc = audioCtx.createOscillator()
        const gain = audioCtx.createGain()
        const filter = audioCtx.createBiquadFilter()
        osc.type = 'sine'
        osc.frequency.setValueAtTime(freq * 0.5, t) // octava baja
        filter.type = 'lowpass'
        filter.frequency.setValueAtTime(500, t)
        gain.gain.setValueAtTime(0, t)
        gain.gain.linearRampToValueAtTime(0.04, t + 0.3)
        gain.gain.linearRampToValueAtTime(0.04, t + 3.2)
        gain.gain.linearRampToValueAtTime(0, t + 3.8)
        osc.connect(filter)
        filter.connect(gain)
        gain.connect(masterGain)
        osc.start(t)
        osc.stop(t + 4)
      })
      t += 3.6
    })
  }

  // Programa secuencia de melodía en loop
  function scheduleMelody(startTime) {
    let t = startTime
    melodyNotes.forEach(([freq, dur]) => {
      playPianoNote(freq, t, dur * 1.1, 0.14)
      t += dur
    })
    return t // devuelve el tiempo total de la secuencia
  }

  const now = audioCtx.currentTime + 0.5
  schedulePad(now)
  const loopLen = scheduleMelody(now) - now

  // Loop de la melodía cada ~22 segundos
  const loopTimer = setInterval(() => {
    if (!audioCtx || musicMuted) return
    const t = audioCtx.currentTime + 0.1
    schedulePad(t)
    scheduleMelody(t)
  }, (loopLen + 2) * 1000)

  musicTimers.push(loopTimer)
}

function initMusic() {
  const control = document.getElementById('music-control')
  const icon = document.getElementById('music-icon')
  const waves = document.getElementById('music-waves')
  if (!control) return

  control.classList.remove('hidden')

  const tryPlay = () => {
    if (musicStarted) return
    musicStarted = true
    control.classList.add('started')
    try {
      createAmbientMusic()
      if (audioCtx && audioCtx.state === 'suspended') audioCtx.resume()
      waves.classList.add('playing')
      icon.textContent = '\uD83C\uDFB5'
    } catch (e) {
      console.warn('Web Audio no disponible:', e)
    }
  }

  document.addEventListener('click', tryPlay, { once: true })
  document.addEventListener('touchstart', tryPlay, { once: true })

  control.addEventListener('click', () => {
    musicMuted = !musicMuted
    icon.textContent = musicMuted ? '\uD83D\uDD07' : '\uD83C\uDFB5'
    waves.classList.toggle('playing', !musicMuted)
    if (musicGainNode && audioCtx) {
      if (musicMuted) {
        musicGainNode.gain.linearRampToValueAtTime(0, audioCtx.currentTime + 0.5)
      } else {
        musicGainNode.gain.linearRampToValueAtTime(0.55, audioCtx.currentTime + 0.5)
      }
    }
    if (!musicMuted && !musicStarted) tryPlay()
  })
}

// ─── Intro Cinemática ─────────────────────────────────────────────────────────
function runCinematicIntro(data) {
  const intro = document.getElementById('cinematic-intro')
  const introText = document.getElementById('intro-text')
  const introSub = document.getElementById('intro-sub')

  // Inicializa el canvas de partículas del intro
  initIntroParticles()

  // Anima texto
  gsap.fromTo(introText, { opacity: 0, y: 20, filter: 'blur(12px)' }, { opacity: 1, y: 0, filter: 'blur(0px)', duration: 2, delay: 0.8 })
  gsap.fromTo(introSub, { opacity: 0 }, { opacity: 0.6, duration: 1.5, delay: 2.2 })

  // Después de 3.5s → transición a experiencia
  setTimeout(() => {
    gsap.to(intro, {
      opacity: 0, duration: 1.2,
      onComplete: () => {
        intro.classList.add('hidden')
        showExperience(data)
      }
    })
  }, 3800)
}

function initIntroParticles() {
  const canvas = document.getElementById('intro-particles-canvas')
  if (!canvas) return
  const ctx = canvas.getContext('2d')
  canvas.width = window.innerWidth
  canvas.height = window.innerHeight

  const particles = Array.from({ length: 80 }, () => ({
    x: Math.random() * canvas.width,
    y: Math.random() * canvas.height,
    r: 0.5 + Math.random() * 2,
    speed: 0.1 + Math.random() * 0.3,
    opacity: Math.random(),
    color: ['#ff69b4', '#ffd700', '#ffb6c1', '#ffffff', '#ffe4e1'][Math.floor(Math.random() * 5)]
  }))

  function draw() {
    ctx.clearRect(0, 0, canvas.width, canvas.height)
    particles.forEach(p => {
      p.y -= p.speed
      p.opacity += (Math.random() - 0.5) * 0.02
      p.opacity = Math.max(0.1, Math.min(0.9, p.opacity))
      if (p.y < 0) { p.y = canvas.height; p.x = Math.random() * canvas.width }
      ctx.beginPath()
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2)
      ctx.fillStyle = p.color
      ctx.globalAlpha = p.opacity * 0.6
      ctx.fill()
    })
    ctx.globalAlpha = 1
    requestAnimationFrame(draw)
  }
  draw()
}

// ─── Mostrar Experiencia (Escenas 2-5) ────────────────────────────────────────
function showExperience(data) {
  const exp = document.getElementById('experience')
  exp.classList.remove('hidden')

  // Inicio Three.js y efectos CSS
  initThreeJS()
  createCSSParticles()
  createCSSPetals()

  // Escena 2: Explosión emocional
  const sceneExplosion = document.getElementById('scene-explosion')
  sceneExplosion.classList.remove('hidden')
  gsap.from('.explosion-hearts span', {
    scale: 0, opacity: 0, duration: 0.6, stagger: 0.08, ease: 'back.out(2)'
  })
  gsap.from('.explosion-title', { opacity: 0, y: 30, duration: 1, delay: 0.8 })
  gsap.from('.explosion-heart-big', { scale: 0, opacity: 0, duration: 0.8, delay: 1.2, ease: 'elastic.out(1, 0.5)' })

  // Escena 3: Nombre de la madre (después de 2s)
  setTimeout(() => {
    const sceneName = document.getElementById('scene-name')
    sceneName.classList.remove('hidden')
    const nameEl = document.getElementById('motherNameDisplay')
    const dedEl = document.getElementById('dedicationDisplay')
    nameEl.textContent = data.motherName || 'Mamá'
    dedEl.textContent = data.dedication || ''
    gsap.from(nameEl, { opacity: 0, scale: 0.5, filter: 'blur(20px)', duration: 1.5, ease: 'power3.out' })
    gsap.from(dedEl, { opacity: 0, y: 20, duration: 1, delay: 0.8 })
  }, 2000)

  // Escena 4: Galería (después de 3.5s)
  setTimeout(() => {
    const sceneGallery = document.getElementById('scene-gallery')
    sceneGallery.classList.remove('hidden')
    renderMemoryGallery(data.imageUrls || [])
    // Animamos DESPUÉS de renderizar (requestAnimationFrame asegura que el DOM esté listo)
    requestAnimationFrame(() => {
      const cards = document.querySelectorAll('.polaroid-card')
      if (cards.length > 0) {
        gsap.from(cards, { opacity: 0, y: 80, scale: 0.7, stagger: 0.2, duration: 0.9, ease: 'back.out(1.4)' })
      }
    })
  }, 3500)

  // Escena 5: Frases (después de 5s)
  setTimeout(() => {
    const scenePhrases = document.getElementById('scene-phrases')
    scenePhrases.classList.remove('hidden')
    gsap.from('.phrase-container', { opacity: 0, y: 40, duration: 1 })
    startPhraseRotation()
  }, 5000)

  // Escena 6: Carta interactiva (después de 6.5s)
  setTimeout(() => {
    initCartaInteractiva(data.dedication || '', data.motherName || 'Mamá')
  }, 6500)

  // Panel compartir + TikTok (después de 8s)
  setTimeout(() => {
    const sharePanel = document.getElementById('share-panel')
    if (sharePanel) {
      sharePanel.classList.remove('hidden')
      gsap.from(sharePanel, { opacity: 0, y: 20, duration: 0.8 })
    }
    const tiktok = document.getElementById('tiktok-section')
    if (tiktok) {
      tiktok.classList.remove('hidden')
      gsap.from(tiktok, { opacity: 0, y: 30, duration: 1, delay: 0.5 })
    }
    bindShareActions()
  }, 8000)

  // Countdown
  const expiresAt = data.expiresAt?.toDate ? data.expiresAt.toDate() : data.expiresAt ? new Date(data.expiresAt) : null
  if (expiresAt) startCountdown(expiresAt)

  // Interactividad: burst al tocar
  document.addEventListener('click', e => spawnBurst(e.clientX, e.clientY))
  document.addEventListener('touchstart', e => {
    const t = e.touches[0]
    spawnBurst(t.clientX, t.clientY)
  })
}

// ─── Carga de memoria desde Firebase ─────────────────────────────────────────
async function loadMemory(id) {
  try {
    currentMemoryId = id
    updateGeneratedUrl(buildShareUrl(id))
    const docRef = doc(db, 'memories', id)
    const docSnap = await getDoc(docRef)

    if (!docSnap.exists()) { showNotFoundScreen(); return }

    const data = docSnap.data()

    try {
      await updateDoc(docRef, { visits: increment(1), lastVisit: new Date() })
    } catch (e) { /* silent */ }

    const now = new Date()
    const expiresAt = data.expiresAt?.toDate ? data.expiresAt.toDate() : data.expiresAt ? new Date(data.expiresAt) : null
    const isExpired = data.status === 'expired' || (expiresAt && expiresAt <= now)

    if (isExpired) {
      showExpiredScreen(data)
    } else {
      runCinematicIntro(data)
    }
  } catch (error) {
    console.error('Error loading memory:', error)
    if (isFirestoreDatabaseMissing(error)) {
      showConfigurationErrorScreen(`La base de datos no está disponible. Verifica la configuración de Firebase.`)
      return
    }
    showNotFoundScreen()
  }
}

// ─── Carta Interactiva ────────────────────────────────────────────────────────
function initCartaInteractiva(dedication, motherName) {
  const sceneCarta = document.getElementById('scene-carta')
  const envelope = document.getElementById('envelope')
  const envFlap = document.getElementById('env-flap')
  const cartaPaper = document.getElementById('carta-paper')
  const cartaDear = document.getElementById('carta-dear')
  const cartaBody = document.getElementById('carta-body')
  if (!sceneCarta || !envelope) return

  // Personalizar la carta con el nombre
  if (cartaDear) cartaDear.textContent = `Querida ${motherName},`
  if (cartaBody && dedication) {
    // Dividir la dedicatoria en párrafos
    const paragraphs = dedication.split(/[.!?]+/).filter(s => s.trim().length > 5)
    cartaBody.innerHTML = paragraphs.map(p => `<p>${p.trim()}.</p>`).join('')
    if (cartaBody.innerHTML === '<p>.</p>' || !cartaBody.innerHTML.includes('</p>')) {
      cartaBody.innerHTML = `<p>${dedication}</p>`
    }
  }

  // Mostrar con animación
  sceneCarta.classList.remove('hidden')
  gsap.from('.carta-wrapper', { opacity: 0, y: 50, scale: 0.8, duration: 1, ease: 'back.out(1.4)' })

  // Animar el sobre flotando
  gsap.to(envelope, { y: -10, duration: 2, repeat: -1, yoyo: true, ease: 'sine.inOut' })

  let isOpen = false

  const openCarta = () => {
    if (isOpen) return
    isOpen = true

    // Burst de corazones desde el sobre
    const rect = envelope.getBoundingClientRect()
    const cx = rect.left + rect.width / 2
    const cy = rect.top + rect.height / 2
    for (let i = 0; i < 12; i++) spawnBurst(cx + (Math.random() - 0.5) * 60, cy + (Math.random() - 0.5) * 40)

    // Animar apertura del sobre (flap hacia arriba)
    gsap.to(envFlap, { rotateX: -180, duration: 0.6, ease: 'power2.inOut' })
    gsap.to(envelope, { scale: 0.85, opacity: 0, duration: 0.5, delay: 0.5, ease: 'power2.in',
      onComplete: () => {
        envelope.classList.add('hidden')
        cartaPaper.classList.remove('hidden')

        // Animar carta apareciendo
        gsap.from(cartaPaper, {
          y: -40, scale: 0.7, opacity: 0, rotateY: -15,
          duration: 0.9, ease: 'back.out(1.5)'
        })

        // Efecto de escritura en los párrafos de la carta
        const ps = cartaPaper.querySelectorAll('.carta-body p')
        ps.forEach((p, i) => {
          gsap.from(p, { opacity: 0, y: 15, duration: 0.5, delay: 0.6 + i * 0.25 })
        })
      }
    })

    // Añadir lluvia de pétalos extra
    for (let i = 0; i < 8; i++) {
      setTimeout(() => {
        const petal = document.createElement('div')
        petal.className = 'petal'
        petal.style.left = Math.random() * 100 + '%'
        petal.style.animationDuration = (6 + Math.random() * 4) + 's'
        petal.style.setProperty('--drift', (Math.random() - 0.5) * 100 + 'px')
        document.getElementById('petals-container')?.appendChild(petal)
        setTimeout(() => petal.remove(), 12000)
      }, i * 200)
    }
  }

  envelope.addEventListener('click', openCarta)
  envelope.addEventListener('touchend', e => { e.preventDefault(); openCarta() })
  envelope.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') openCarta() })
}

// ─── Bootstrap ────────────────────────────────────────────────────────────────
initMusic()

const memoryId = getMemoryIdFromPath()
if (memoryId) {
  loadMemory(memoryId)
} else {
  showNotFoundScreen()
}
