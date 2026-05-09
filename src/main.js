import './style.css'
import Compressor from 'compressorjs'
import { initializeApp } from 'firebase/app'
import { getFirestore, collection, addDoc, serverTimestamp, Timestamp, updateDoc, increment, doc } from 'firebase/firestore'
import * as THREE from 'three'
import { gsap } from 'gsap'

// Firebase config
const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID
}

const FIREBASE_DATABASE_ID = import.meta.env.VITE_FIREBASE_DATABASE_ID
const app = initializeApp(firebaseConfig)
const db = FIREBASE_DATABASE_ID ? getFirestore(app, FIREBASE_DATABASE_ID) : getFirestore(app)

const CLOUDINARY_CLOUD_NAME = import.meta.env.VITE_CLOUDINARY_CLOUD_NAME
const CLOUDINARY_UPLOAD_PRESET = import.meta.env.VITE_CLOUDINARY_UPLOAD_PRESET
const CLOUDINARY_UPLOAD_URL = `https://api.cloudinary.com/v1_1/${CLOUDINARY_CLOUD_NAME}/image/upload`

async function uploadImageToCloudinary(file, retries = 3) {
  if (!CLOUDINARY_CLOUD_NAME || !CLOUDINARY_UPLOAD_PRESET) {
    throw new Error('Configuración de Cloudinary incompleta. Contacta al administrador.')
  }

  const compressedFile = await compressImageFile(file)
  
  for (let attempt = 0; attempt < retries; attempt++) {
    try {
      const formData = new FormData()
      formData.append('file', compressedFile)
      formData.append('upload_preset', CLOUDINARY_UPLOAD_PRESET)
      formData.append('folder', 'momlove')

      const response = await fetch(CLOUDINARY_UPLOAD_URL, {
        method: 'POST',
        body: formData,
        signal: AbortSignal.timeout(30000)
      })

      if (!response.ok) {
        const errorBody = await response.json().catch(() => ({}))
        throw new Error(errorBody.error?.message || `Error ${response.status}`)
      }

      const data = await response.json()
      if (!data.secure_url) {
        throw new Error('URL no generada por Cloudinary')
      }
      
      return data.secure_url
    } catch (error) {
      if (attempt === retries - 1) {
        throw new Error(`Fallo al subir imagen después de ${retries} intentos: ${error.message}`)
      }
      // Wait before retry
      await new Promise(resolve => setTimeout(resolve, 1000 * (attempt + 1)))
    }
  }
}

// Phrases array - 10 frases emocionales y extendidas
const phrases = [
  "Gracias mamá por nunca rendirte conmigo. Tu amor me ha dado fuerzas en los momentos más difíciles. Eres mi inspiración diaria y mi ejemplo de fortaleza. Con todo mi corazón, te digo: TE AMO.",
  "Tu amor siempre será mi hogar. No importa dónde esté, en ti encuentro paz y seguridad. Eres el pilar de mi vida. Gracias por cada momento compartido, cada lección enseñada y cada abrazo que cura mis heridas.",
  "Eres el corazón de nuestra familia. Tu generosidad no tiene límites y tu amor es infinito. Cada sacrificio que haces, cada vela que encienden en tus manos, es un acto de puro amor. Te mereces todo lo hermoso del mundo.",
  "Tus abrazos curan el alma. En tus brazos encontré la paz que buscaba. Mamá, eres mi refugio seguro en este mundo caótico. Tu presencia lo cambia todo. Gracias por ser exactamente como eres, perfecta en tu imperfección.",
  "Mamá, gracias por cada sacrificio silencioso. Las noches sin dormir cuidándome, los días de trabajo arduo, cada renuncia personal que hiciste. Ahora entiendo que todo fue por amor. Te honro eternamente.",
  "Tu amor ilumina mi vida cada día. Como la luna ilumina la noche, tú iluminas mi camino. En tus ojos veo un amor tan puro y tan profundo que no hay palabras suficientes. Eres mi heroína favorita.",
  "Siempre serás mi lugar seguro. En un mundo incierto, tú eres lo único que permanece constante. Tu amor es mi anclaje, mi dirección, mi propósito. Contigo todo tiene sentido. Te necesito hoy, mañana y siempre.",
  "No existen palabras suficientes para agradecerte. Mamá, eres el regalo más grande que Dios pudo habernos dado. Tu amor es incondicional, tu fe inquebrantable y tu corazón, infinito. Eres mi leyenda viviente, mi reina coronada de amor.",
  "Tus manos trabajaron sin descanso para darnos lo mejor. Cada cicatriz, cada línea de tu cara cuenta la historia de tu entrega. Mamá, eres la prueba viviente de que el amor verdadero existe. Te amo más de lo que puedo expresar.",
  "En tu sonrisa encuentro toda la felicidad del mundo. Tu risa es música para mis oídos, tu voz es la melodía que me acompaña en la vida. Gracias por cada momento de alegría, por enseñarme a soñar grande y a amar sin miedo."
]

const MAX_IMAGES = 5
const MAX_UPLOAD_SIZE = 300 * 1024
const SHARE_PAGE_PATH = '/view.html'
let currentShareUrl = ''

function isFirestoreDatabaseMissing(error) {
  const message = String(error?.message || '')
  return message.includes("Database '(default)' not found")
    || message.includes('Database')
    && message.includes('not found')
}

function getFriendlyErrorMessage(error) {
  if (isFirestoreDatabaseMissing(error)) {
    const databaseName = FIREBASE_DATABASE_ID || '(default)'
    return `Firestore no está creado o no está disponible para este proyecto. Revisa en Firebase Console si existe la base ${databaseName} para ${firebaseConfig.projectId}. Si tu proyecto usa una base con otro nombre, agrega VITE_FIREBASE_DATABASE_ID en el archivo .env.`
  }

  return error?.message || 'Error al crear el recuerdo. Intenta nuevamente.'
}

function buildShareUrl(id) {
  return new URL(`${SHARE_PAGE_PATH}?id=${id}`, window.location.origin).toString()
}

function updateGeneratedUrl(url) {
  currentShareUrl = url
  const input = document.getElementById('generatedUrl')
  if (input) {
    input.value = url
  }
}

function updateCopyButtonState(text) {
  const button = document.getElementById('copyLinkBtn')
  if (!button) return
  const originalText = button.dataset.defaultText || button.textContent
  if (!button.dataset.defaultText) {
    button.dataset.defaultText = originalText
  }
  button.textContent = text
  window.clearTimeout(button._resetTimer)
  button._resetTimer = window.setTimeout(() => {
    button.textContent = button.dataset.defaultText
  }, 1800)
}

async function copyShareUrl() {
  const urlToCopy = currentShareUrl || document.getElementById('generatedUrl')?.value
  if (!urlToCopy) {
    alert('Aun no hay un enlace para copiar.')
    return
  }

  try {
    await navigator.clipboard.writeText(urlToCopy)
    updateCopyButtonState('Enlace copiado')
  } catch (error) {
    const input = document.getElementById('generatedUrl')
    if (input) {
      input.focus()
      input.select()
    }
    alert('No se pudo copiar automaticamente. El enlace quedo seleccionado para copiarlo manualmente.')
  }
}

function renderMemoryGallery(urls) {
  const gallery = document.getElementById('gallery')
  gallery.innerHTML = ''
  gallery.classList.toggle('empty', urls.length === 0)

  if (!urls.length) {
    const placeholder = document.createElement('div')
    placeholder.className = 'gallery-placeholder animate-in'
    placeholder.textContent = 'Este recuerdo fue creado sin fotos, solo con palabras y amor.'
    gallery.appendChild(placeholder)
    return
  }

  urls.forEach((url, index) => {
    const img = document.createElement('img')
    img.src = url
    img.loading = 'lazy'
    img.decoding = 'async'
    img.alt = 'Foto del recuerdo'
    img.style.animationDelay = `${index * 0.1}s`
    img.classList.add('animate-in')
    gallery.appendChild(img)
  })
}

function isValidImage(file) {
  // Permitir todos los tipos de imagen
  return file.type.startsWith('image/')
}

function bytesToSize(bytes) {
  const sizes = ['B', 'KB', 'MB']
  if (bytes === 0) return '0 B'
  const i = Math.floor(Math.log(bytes) / Math.log(1024))
  return `${Math.round(bytes / Math.pow(1024, i))} ${sizes[i]}`
}

function createWarningModal() {
  const existing = document.getElementById('warningModal')
  if (existing) return existing
  const modal = document.createElement('div')
  modal.id = 'warningModal'
  modal.className = 'warning-modal hidden'
  modal.innerHTML = `
    <div class="modal-card">
      <div class="modal-icon">⚠️</div>
      <h2>Recuerdo temporal</h2>
      <p>Este recuerdo especial estará disponible temporalmente por el Día de la Madre. Después será eliminado automáticamente para optimizar espacio y mantener una experiencia rápida para todos.</p>
      <div class="modal-actions">
        <button id="modalCancel" class="modal-btn secondary">Volver</button>
        <button id="modalConfirm" class="modal-btn primary">Aceptar y crear</button>
      </div>
    </div>
  `
  document.body.appendChild(modal)
  document.body.classList.add('modal-ready')

  document.getElementById('modalCancel').addEventListener('click', () => closeWarningModal())
  document.getElementById('modalConfirm').addEventListener('click', async () => {
    closeWarningModal()
    await processSubmission()
  })
  return modal
}

function openWarningModal() {
  createWarningModal()
  document.getElementById('warningModal').classList.remove('hidden')
  document.body.classList.add('blurred')
}

function closeWarningModal() {
  const modal = document.getElementById('warningModal')
  if (modal) modal.classList.add('hidden')
  document.body.classList.remove('blurred')
}

function resizeImageBlob(blob, maxSizeBytes = MAX_UPLOAD_SIZE) {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => {
      const canvas = document.createElement('canvas')
      const maxDimension = 1200
      let width = img.width
      let height = img.height
      if (width > height && width > maxDimension) {
        height *= maxDimension / width
        width = maxDimension
      } else if (height > width && height > maxDimension) {
        width *= maxDimension / height
        height = maxDimension
      }
      canvas.width = width
      canvas.height = height
      const ctx = canvas.getContext('2d')
      ctx.drawImage(img, 0, 0, width, height)

      const compress = (quality) => {
        canvas.toBlob((outputBlob) => {
          if (!outputBlob) return reject(new Error('Error al comprimir imagen'))
          if (outputBlob.size <= maxSizeBytes || quality < 0.4) {
            resolve(outputBlob)
          } else {
            compress(quality - 0.1)
          }
        }, 'image/webp', quality)
      }

      compress(0.8)
    }
    img.onerror = () => reject(new Error('No se pudo leer la imagen para comprimir'))
    img.src = URL.createObjectURL(blob)
  })
}

async function compressImageFile(file) {
  if (!isValidImage(file)) {
    throw new Error('Solo se permiten imágenes JPG, PNG o WEBP.')
  }
  if (file.size <= MAX_UPLOAD_SIZE && file.type === 'image/webp') {
    return file
  }

  const compressed = await new Promise((resolve, reject) => {
    new Compressor(file, {
      quality: 0.8,
      convertSize: 0,
      mimeType: 'image/webp',
      maxWidth: 1200,
      maxHeight: 1200,
      success(result) {
        resolve(result)
      },
      error(err) {
        reject(err)
      }
    })
  })

  if (compressed.size <= MAX_UPLOAD_SIZE) {
    return compressed
  }

  const resizedBlob = await resizeImageBlob(compressed, MAX_UPLOAD_SIZE)
  return new File([resizedBlob], file.name.replace(/\.[^/.]+$/, '.webp'), { type: 'image/webp' })
}

async function processSubmission() {
  const motherName = document.getElementById('motherName').value.trim()
  const dedication = document.getElementById('dedication').value.trim()
  const photos = Array.from(document.getElementById('photos').files)
  const music = document.getElementById('music').value

  if (!motherName || !dedication) {
    alert('Completa el nombre y la dedicatoria antes de continuar.')
    return
  }
  if (photos.length > MAX_IMAGES) {
    alert(`Máximo ${MAX_IMAGES} fotos permitidas.`)
    return
  }

  try {
    const photoUrls = []
    for (const photo of photos) {
      if (!isValidImage(photo)) {
        throw new Error('Solo se permiten imágenes. Sube fotos en cualquier formato: JPG, PNG, GIF, WEBP, SVG, etc.')
      }
      const uploadedUrl = await uploadImageToCloudinary(photo)
      photoUrls.push(uploadedUrl)
    }

    if (photoUrls.length !== photos.length) {
      throw new Error('No se cargaron todas las imágenes correctamente.')
    }

    const expiresDate = new Date(Date.now() + 5 * 24 * 60 * 60 * 1000)
    const docRef = await addDoc(collection(db, 'memories'), {
      motherName,
      dedication,
      imageUrls: photoUrls,
      music,
      createdAt: serverTimestamp(),
      expiresAt: Timestamp.fromDate(expiresDate),
      status: 'active',
      visits: 0,
      shares: 0
    })

    const shareUrl = buildShareUrl(docRef.id)

    // Store docRef for share tracking
    window.currentMemoryId = docRef.id
    window.currentMemoryDocRef = docRef

    document.getElementById('creator').classList.add('hidden')
    document.getElementById('viewer').classList.remove('hidden')
    document.body.classList.add('viewer-active')
    document.getElementById('motherNameDisplay').textContent = motherName
    document.getElementById('dedicationDisplay').textContent = dedication
    document.getElementById('randomPhrase').textContent = phrases[Math.floor(Math.random() * phrases.length)]

    updateGeneratedUrl(shareUrl)
    renderMemoryGallery(photoUrls)

    initThreeJS()

    // Animate entrance with GSAP
    gsap.from('#motherNameDisplay', { duration: 0.6, opacity: 0, y: 20, ease: 'power2.out' })
    gsap.from('#dedicationDisplay', { duration: 0.6, opacity: 0, y: 20, delay: 0.1, ease: 'power2.out' })
    gsap.from('#randomPhrase', { duration: 0.6, opacity: 0, y: 20, delay: 0.2, ease: 'power2.out' })
    gsap.from('.gallery', { duration: 0.6, opacity: 0, y: 20, delay: 0.3, ease: 'power2.out' })
    gsap.from('.link-panel', { duration: 0.6, opacity: 0, y: 20, delay: 0.35, ease: 'power2.out' })
    gsap.from('.share-buttons', { duration: 0.6, opacity: 0, y: 20, delay: 0.4, ease: 'power2.out' })

    document.getElementById('copyLinkBtn').onclick = () => {
      copyShareUrl()
    }

    document.getElementById('changePhraseBtn').addEventListener('click', () => {
      document.getElementById('randomPhrase').textContent = phrases[Math.floor(Math.random() * phrases.length)]
    })

    renderPhotoPreview(photos)
  } catch (error) {
    console.error(error)
    alert(getFriendlyErrorMessage(error))
  }
}

async function trackShare() {
  if (!window.currentMemoryId) return
  try {
    const docRef = doc(db, 'memories', window.currentMemoryId)
    await updateDoc(docRef, {
      shares: increment(1)
    })
  } catch (error) {
    console.warn('No se pudo registrar la compartida:', error)
  }
}

async function openShareUrl(platform) {
  if (!currentShareUrl) {
    alert('Crea el recuerdo primero para obtener el enlace.')
    return
  }

  const text = `Mira este regalo especial para ti: ${currentShareUrl}`
  await trackShare()

  if (platform === 'whatsapp') {
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`)
    return
  }
  if (platform === 'facebook') {
    window.open(`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(currentShareUrl)}&quote=${encodeURIComponent(text)}`)
    return
  }
  if (platform === 'twitter') {
    window.open(`https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}&url=${encodeURIComponent(currentShareUrl)}`)
  }
}

function bindViewerShareActions() {
  if (document.body.dataset.viewerActionsBound === 'true') {
    return
  }
  document.body.dataset.viewerActionsBound = 'true'
  document.getElementById('whatsappBtn').addEventListener('click', () => openShareUrl('whatsapp'))
  document.getElementById('facebookBtn').addEventListener('click', () => openShareUrl('facebook'))
  document.getElementById('twitterBtn').addEventListener('click', () => openShareUrl('twitter'))
  document.getElementById('instagramBtn').addEventListener('click', () => {
    window.open('https://instagram.com/maytec')
  })
  const generatedUrl = document.getElementById('generatedUrl')
  generatedUrl.addEventListener('focus', () => generatedUrl.select())
  generatedUrl.addEventListener('click', () => generatedUrl.select())
}

function renderPhotoPreview(files) {
  const preview = document.getElementById('photoPreview')
  preview.innerHTML = ''
  files.forEach(file => {
    const img = document.createElement('img')
    img.src = URL.createObjectURL(file)
    img.loading = 'lazy'
    img.alt = 'Vista previa de la foto'
    img.className = 'preview-image'
    preview.appendChild(img)
  })
}

function showImagesWarningIfNeeded() {
  const photos = Array.from(document.getElementById('photos').files)
  if (photos.length > MAX_IMAGES) {
    alert(`Solo se permiten ${MAX_IMAGES} fotos. Elimina algunas para continuar.`)
  }
}

// Main app
document.querySelector('#app').innerHTML = `
  <div id="intro" class="intro">
    <div class="intro-content">
      <div class="logo-container">
        <img src="/maytec-logo.svg" alt="MayTec" class="maytec-logo">
        <h1 class="intro-title">Día de la Madre</h1>
        <p class="intro-subtitle">Crea un regalo inolvidable</p>
      </div>
      <button id="startBtn" class="start-btn">Comenzar</button>
    </div>
  </div>

  <div id="creator" class="creator hidden">
    <div class="glass-container">
      <div class="header-brand">
        <img src="/maytec-logo.svg" alt="MayTec" class="maytec-logo-small">
        <h2>Crea tu mensaje especial</h2>
      </div>
      <form id="messageForm">
        <div class="form-group">
          <label for="motherName">Nombre de tu madre</label>
          <input type="text" id="motherName" placeholder="Ej: María" required>
        </div>
        <div class="form-group">
          <label for="dedication">Dedicatoria personal</label>
          <textarea id="dedication" rows="4" placeholder="Ej: Mamá, gracias por ser mi ejemplo de amor y fortaleza..." required></textarea>
          <div class="examples">
            <button type="button" class="example-btn" data-text="Mamá, tu amor es mi mayor tesoro. Gracias por enseñarme a ser fuerte y amable.">Ejemplo 1</button>
            <button type="button" class="example-btn" data-text="Gracias por cada abrazo, cada consejo y cada sacrificio. Te amo infinitamente.">Ejemplo 2</button>
            <button type="button" class="example-btn" data-text="Eres el corazón de nuestra familia. Tu amor ilumina mi vida cada día.">Ejemplo 3</button>
          </div>
        </div>
        <div class="form-group">
          <label for="photos">Fotos (opcional, máximo 5)</label>
          <input type="file" id="photos" multiple accept="image/*">
          <div id="photoPreview"></div>
        </div>
        <div class="form-group">
          <label for="music">Música</label>
          <select id="music">
            <option value="romantic">Romántica</option>
            <option value="instrumental">Instrumental</option>
          </select>
        </div>
        <button type="submit" class="submit-btn">Crear regalo</button>
      </form>
    </div>
    
    <!-- TIKTOK SECTION FOR CREATOR -->
    <div class="tiktok-section" style="margin-bottom: 3rem;">
      <div class="tiktok-card">
        <div class="tiktok-logo-wrap">
          <svg class="tiktok-svg" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
            <path d="M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 0 1-2.88 2.5 2.89 2.89 0 0 1-2.89-2.89 2.89 2.89 0 0 1 2.89-2.89c.28 0 .54.04.79.1V9.01a6.33 6.33 0 0 0-.79-.05 6.34 6.34 0 0 0-6.34 6.34 6.34 6.34 0 0 0 6.34 6.34 6.34 6.34 0 0 0 6.33-6.34V8.83a8.17 8.17 0 0 0 4.78 1.52V6.9a4.84 4.84 0 0 1-1.01-.21z"/>
          </svg>
        </div>
        <div class="tiktok-text">
          <p class="tiktok-title">Hecho por MayTec</p>
          <p class="tiktok-sub">Sígueme en TikTok para más proyectos y recursos 💖</p>
        </div>
        <a href="https://www.tiktok.com/@may_tec_" target="_blank" rel="noopener noreferrer" class="tiktok-btn" aria-label="Seguir en TikTok">
          <svg viewBox="0 0 24 24" fill="currentColor" width="16" height="16"><path d="M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 0 1-2.88 2.5 2.89 2.89 0 0 1-2.89-2.89 2.89 2.89 0 0 1 2.89-2.89c.28 0 .54.04.79.1V9.01a6.33 6.33 0 0 0-.79-.05 6.34 6.34 0 0 0-6.34 6.34 6.34 6.34 0 0 0 6.34 6.34 6.34 6.34 0 0 0 6.33-6.34V8.83a8.17 8.17 0 0 0 4.78 1.52V6.9a4.84 4.84 0 0 1-1.01-.21z"/></svg>
          Seguir @may_tec_
        </a>
      </div>
    </div>

  </div>

  <div id="viewer" class="viewer hidden">
    <div id="threejs-container"></div>
    <div class="viewer-content">
    <div class="message-overlay">
      <div class="viewer-header">
        <img src="/maytec-logo.svg" alt="MayTec" class="maytec-logo-viewer">
      </div>
      <h1 id="motherNameDisplay"></h1>
      <p id="dedicationDisplay"></p>
      <div id="randomPhrase"></div>
      <div id="countdown" class="countdown">⏳ Tiempo restante del recuerdo</div>
      <button id="changePhraseBtn" class="change-phrase-btn">Cambiar frase</button>
    </div>
    <div class="gallery" id="gallery"></div>
    <div class="link-panel">
      <label class="link-label" for="generatedUrl">Enlace del recuerdo</label>
      <div class="link-row">
        <input id="generatedUrl" class="link-input" type="text" readonly value="">
        <button id="copyLinkBtn" class="share-btn copy-btn">Copiar enlace</button>
      </div>
    </div>
    <div class="share-buttons">
      <button id="whatsappBtn" class="share-btn whatsapp">📱 WhatsApp</button>
      <button id="facebookBtn" class="share-btn facebook">📘 Facebook</button>
      <button id="twitterBtn" class="share-btn twitter">🐦 Twitter</button>
      <button id="instagramBtn" class="share-btn instagram">📷 Instagram</button>
    </div>
    <div class="footer-brand">
      <p>Creado con ❤️ por MayTec</p>
    </div>
    </div>
  </div>

  <div id="particles"></div>
`

// Three.js setup for viewer
let scene, camera, renderer, hearts = []

function initThreeJS() {
  scene = new THREE.Scene()
  camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 1000)
  renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true })
  hearts = []
  document.getElementById('threejs-container').innerHTML = ''
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75))
  renderer.setSize(window.innerWidth, window.innerHeight)
  renderer.setClearColor(0x000000, 0.05)
  document.getElementById('threejs-container').appendChild(renderer.domElement)

  window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight
    camera.updateProjectionMatrix()
    renderer.setSize(window.innerWidth, window.innerHeight)
  })

  // Colores románticos
  const colors = [0xff69b4, 0xff1493, 0xffb6c1, 0xffc0cb, 0xff69b4, 0xffd700, 0xffe4e1]
  
  // Crear más partículas con movimientos dinámicos
  for (let i = 0; i < 60; i++) {
    const geometry = new THREE.SphereGeometry(0.08 + Math.random() * 0.08, 16, 16)
    const material = new THREE.MeshPhongMaterial({
      color: colors[Math.floor(Math.random() * colors.length)],
      emissive: 0xff69b4,
      emissiveIntensity: 0.3,
      shininess: 100
    })
    const heart = new THREE.Mesh(geometry, material)
    heart.position.set(
      (Math.random() - 0.5) * 18,
      (Math.random() - 0.5) * 18,
      (Math.random() - 0.5) * 18
    )
    heart.userData.originalPos = heart.position.clone()
    heart.userData.speed = 0.2 + Math.random() * 0.18
    heart.userData.angle = Math.random() * Math.PI * 2
    heart.userData.radius = 2.5 + Math.random() * 4.5
    scene.add(heart)
    hearts.push(heart)
  }

  // Añadir iluminación romántica
  const light = new THREE.PointLight(0xff69b4, 1.5, 100)
  light.position.set(10, 10, 10)
  scene.add(light)
  
  const light2 = new THREE.PointLight(0xffb6c1, 1, 80)
  light2.position.set(-10, -10, 10)
  scene.add(light2)
  
  const ambientLight = new THREE.AmbientLight(0xffffff, 0.6)
  scene.add(ambientLight)

  camera.position.z = 8

  animate()
}

function animate() {
  requestAnimationFrame(animate)
  const time = Date.now() * 0.001
  hearts.forEach((heart, i) => {
    // Rotación suave
    heart.rotation.x += 0.0018
    heart.rotation.y += 0.0025
    heart.rotation.z += 0.0012
    
    // Movimiento orbital alrededor del centro
    heart.position.x = heart.userData.originalPos.x + Math.sin(time * heart.userData.speed + i) * heart.userData.radius
    heart.position.y = heart.userData.originalPos.y + Math.cos(time * heart.userData.speed * 0.8 + i) * heart.userData.radius
    heart.position.z = heart.userData.originalPos.z + Math.sin(time * heart.userData.speed * 0.6 + i) * 1.5
    
    // Efecto de pulsación
    const pulse = 1 + Math.sin(time * 1.3 + i * 0.1) * 0.08
    heart.scale.set(pulse, pulse, pulse)
  })
  renderer.render(scene, camera)
}

// Event listeners
document.getElementById('startBtn').addEventListener('click', () => {
  gsap.to('#intro', { opacity: 0, duration: 1, onComplete: () => {
    document.getElementById('intro').classList.add('hidden')
    document.getElementById('creator').classList.remove('hidden')
    document.body.classList.remove('viewer-active')
    gsap.from('#creator', { opacity: 0, y: 50, duration: 1 })
  }})
})

document.getElementById('messageForm').addEventListener('submit', (e) => {
  e.preventDefault()
  openWarningModal()
})

document.getElementById('photos').addEventListener('change', (e) => {
  if (e.target.files.length > MAX_IMAGES) {
    showImagesWarningIfNeeded()
  }
  renderPhotoPreview(Array.from(e.target.files))
})

// Example buttons
document.querySelectorAll('.example-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    document.getElementById('dedication').value = btn.dataset.text
  })
})

bindViewerShareActions()

// Particles animation
function createParticles() {
  const particlesContainer = document.getElementById('particles')
  particlesContainer.innerHTML = ''
  for (let i = 0; i < 36; i++) {
    const particle = document.createElement('div')
    particle.className = 'particle'
    particle.style.left = Math.random() * 100 + '%'
    particle.style.animationDelay = Math.random() * 18 + 's'
    particle.style.animationDuration = 14 + Math.random() * 10 + 's'
    particle.style.opacity = 0.15 + Math.random() * 0.3
    particlesContainer.appendChild(particle)
  }
}

createParticles()
