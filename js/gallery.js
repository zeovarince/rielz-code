import { initNavbar } from './components/navbar.js';
import { fetchJSON } from './utils/fetch.js';
import { initSplashCursor } from './utils/splashcursor.js';
import { initDomeGallery } from './dome-gallery.js';

async function bootstrapGallery() {
  const root = document.getElementById('dome-gallery');
  if (!root) return;

  try {
    const [config, images] = await Promise.all([
      fetchJSON('/data/config.json'),
      fetchJSON('/data/gallery.json'),
    ]);

    initNavbar(config);
    initSplashCursor({
      canvas: '#splash-canvas',
      rainbow: false,
      transparent: true,
      color: '#c084fc',
    });
    initDomeGallery(root, images);
  } catch (error) {
    console.error('[gallery] Gagal memuat halaman:', error);
    root.innerHTML = '<p class="gallery-empty">Foto galeri belum dapat dimuat.</p>';
  }
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', bootstrapGallery, { once: true });
} else {
  bootstrapGallery();
}
