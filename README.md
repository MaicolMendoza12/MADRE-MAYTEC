# MADRE-MAYTEC 💖

> **Experiencia cinematográfica para el Día de la Madre** — creada con amor por [MayTec](https://www.tiktok.com/@may_tec_)

## ✨ ¿Qué es?

Una aplicación web premium que permite crear y compartir un regalo digital interactivo para mamá. Incluye:

- 🎬 **Intro cinemática** — pantalla negra con partículas y texto animado
- 💥 **Explosión emocional** — corazones 3D con Three.js
- 🌸 **Galería polaroid** — fotos flotantes con efectos 3D
- 💌 **Carta interactiva** — sobre que se abre con animación al tocar
- 🎹 **Música de piano romántica** — generada con Web Audio API
- 📱 **Compartir en WhatsApp, Facebook y Twitter**
- 🎵 **Seguir en TikTok** — [@may_tec_](https://www.tiktok.com/@may_tec_)

## 🚀 Tecnologías

- **Vite** — build tool
- **Firebase Firestore** — base de datos de recuerdos
- **Cloudinary** — almacenamiento de fotos
- **Three.js** — partículas y efectos 3D
- **GSAP** — animaciones cinematográficas
- **Web Audio API** — música sintetizada de piano

## 🔧 Instalación

```bash
# Clona el repositorio
git clone https://github.com/MaicolMendoza12/MADRE-MAYTEC.git
cd MADRE-MAYTEC

# Instala dependencias
npm install

# Crea tu .env con las credenciales de Firebase
cp .env.example .env
# (Edita .env con tus propias claves)

# Inicia el servidor de desarrollo
npm run dev
```

## 🔑 Variables de entorno

Crea un archivo `.env` con:

```
VITE_FIREBASE_API_KEY=tu_api_key
VITE_FIREBASE_AUTH_DOMAIN=tu_proyecto.firebaseapp.com
VITE_FIREBASE_PROJECT_ID=tu_proyecto
VITE_FIREBASE_STORAGE_BUCKET=tu_proyecto.appspot.com
VITE_FIREBASE_MESSAGING_SENDER_ID=123456789
VITE_FIREBASE_APP_ID=tu_app_id
VITE_CLOUDINARY_CLOUD_NAME=tu_cloud
VITE_CLOUDINARY_UPLOAD_PRESET=tu_preset
```

> ⚠️ **Nunca subas el `.env` al repositorio.** Está protegido en `.gitignore`.

## 📱 Sígueme en TikTok

[@may_tec_](https://www.tiktok.com/@may_tec_) para más proyectos especiales 💖

---
Hecho con 💖 por **MayTec**