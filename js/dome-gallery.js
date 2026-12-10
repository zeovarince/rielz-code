/**
 * DOM/pointer-event adaptation of the provided React Bits DomeGallery component.
 * It preserves the 3D sphere, drag rotation, inertia, and image viewer without
 * adding a React build step to this vanilla JavaScript portfolio.
 */
const DEFAULTS = {
  segments: 35,
  dragSensitivity: 20,
  maxVerticalRotationDeg: 80,
};

const clamp = (value, min, max) => Math.min(Math.max(value, min), max);
const wrapAngle = value => ((value + 180) % 360 + 360) % 360 - 180;

function buildSlots(images, segments) {
  const latitudeRows = Math.ceil(segments / 2);
  const latitudeStep = 180 / latitudeRows;
  const slots = Array.from({ length: segments }, (_, column) => {
    const rotateYDeg = -180 + ((column + 0.5) * 360) / segments;
    return Array.from({ length: latitudeRows }, (_, row) => ({
      column,
      row,
      rotateYDeg,
      rotateXDeg: -90 + (row + 0.5) * latitudeStep,
      sizeX: 2,
      sizeY: 2,
    }));
  }).flat();

  const pool = Array.isArray(images) ? images.filter(image => image?.src) : [];
  return slots.map(slot => ({
    ...slot,
    ...(pool.length ? pool[(slot.column + slot.row) % pool.length] : { src: '', alt: '' }),
  }));
}

function makeTile(image, index) {
  const item = document.createElement('div');
  item.className = 'item';
  item.dataset.src = image.src;
  item.dataset.alt = image.alt || `Foto ${index + 1}`;
  item.dataset.sizeX = image.sizeX;
  item.dataset.sizeY = image.sizeY;
  item.style.setProperty('--base-rotate-y', `${image.rotateYDeg}deg`);
  item.style.setProperty('--base-rotate-x', `${image.rotateXDeg}deg`);

  const button = document.createElement('button');
  button.className = 'item__image';
  button.type = 'button';
  button.setAttribute('aria-label', `Lihat foto: ${image.alt || `Foto ${index + 1}`}`);

  const img = document.createElement('img');
  img.src = image.src;
  img.alt = '';
  img.draggable = false;
  img.decoding = 'async';

  button.appendChild(img);
  item.appendChild(button);
  return item;
}

function createGalleryMarkup() {
  const root = document.createElement('div');
  root.className = 'sphere-root';
  root.style.setProperty('--segments-x', DEFAULTS.segments);
  root.style.setProperty('--segments-y', DEFAULTS.segments);

  root.innerHTML = `
    <div class="sphere-main">
      <div class="stage">
        <div class="sphere" aria-label="Dome gallery"></div>
      </div>
      <div class="overlay" aria-hidden="true"></div>
      <div class="overlay overlay--blur" aria-hidden="true"></div>
      <div class="edge-fade edge-fade--top" aria-hidden="true"></div>
      <div class="edge-fade edge-fade--bottom" aria-hidden="true"></div>
      <div class="viewer" data-open="false" aria-hidden="true" role="dialog" aria-modal="true" aria-label="Pratinjau foto">
        <button class="scrim" type="button" aria-label="Tutup foto"></button>
        <figure class="enlarge"><img alt="" /></figure>
        <button class="viewer-close" type="button" aria-label="Tutup foto">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="m18 6-12 12M6 6l12 12"/></svg>
        </button>
      </div>
    </div>
  `;

  return root;
}

export function initDomeGallery(container, images, options = {}) {
  if (!container) return;

  const settings = { ...DEFAULTS, ...options };
  const root = createGalleryMarkup();
  const main = root.querySelector('.sphere-main');
  const sphere = root.querySelector('.sphere');
  const viewer = root.querySelector('.viewer');
  const enlarged = root.querySelector('.enlarge');
  const enlargedImage = enlarged.querySelector('img');
  const closeButton = root.querySelector('.viewer-close');
  const scrim = root.querySelector('.scrim');

  const slots = buildSlots(images, settings.segments);
  slots.forEach((slot, index) => sphere.appendChild(makeTile(slot, index)));
  container.replaceChildren(root);

  const rotation = { x: 0, y: 0 };
  let drag = null;
  let inertiaFrame = 0;
  let lastDragAt = 0;
  let focusedTile = null;
  let currentRadius = 520;

  const applyTransform = () => {
    sphere.style.transform = `translateZ(-${currentRadius}px) rotateX(${rotation.x}deg) rotateY(${rotation.y}deg)`;
  };

  const stopInertia = () => {
    if (inertiaFrame) cancelAnimationFrame(inertiaFrame);
    inertiaFrame = 0;
  };

  const startInertia = (vx, vy) => {
    let xVelocity = clamp(vx, -1.4, 1.4) * 80;
    let yVelocity = clamp(vy, -1.4, 1.4) * 80;
    let frames = 0;
    const step = () => {
      xVelocity *= 0.94;
      yVelocity *= 0.94;
      if ((Math.abs(xVelocity) < 0.08 && Math.abs(yVelocity) < 0.08) || frames++ > 180) {
        inertiaFrame = 0;
        return;
      }
      rotation.x = clamp(rotation.x - yVelocity / 200, -settings.maxVerticalRotationDeg, settings.maxVerticalRotationDeg);
      rotation.y = wrapAngle(rotation.y + xVelocity / 200);
      applyTransform();
      inertiaFrame = requestAnimationFrame(step);
    };
    stopInertia();
    inertiaFrame = requestAnimationFrame(step);
  };

  const openViewer = tile => {
    if (!tile || viewer.dataset.open === 'true') return;
    focusedTile = tile;
    const item = tile.closest('.item');
    enlargedImage.src = item.dataset.src;
    enlargedImage.alt = item.dataset.alt;
    const size = Math.min(root.clientWidth * 0.72, root.clientHeight * 0.78, 480);
    enlarged.style.width = `${size}px`;
    enlarged.style.height = `${size}px`;
    enlarged.style.left = `${(root.clientWidth - size) / 2}px`;
    enlarged.style.top = `${(root.clientHeight - size) / 2}px`;
    viewer.dataset.open = 'true';
    viewer.setAttribute('aria-hidden', 'false');
    root.dataset.enlarging = 'true';
    document.body.classList.add('dg-scroll-lock');
    closeButton.focus({ preventScroll: true });
  };

  const closeViewer = () => {
    if (viewer.dataset.open !== 'true') return;
    viewer.dataset.open = 'false';
    viewer.setAttribute('aria-hidden', 'true');
    root.removeAttribute('data-enlarging');
    document.body.classList.remove('dg-scroll-lock');
    const restore = focusedTile;
    focusedTile = null;
    window.setTimeout(() => {
      if (viewer.dataset.open !== 'true') {
        enlargedImage.removeAttribute('src');
        enlargedImage.alt = '';
      }
      restore?.focus({ preventScroll: true });
    }, 320);
  };

  main.addEventListener('pointerdown', event => {
    if (viewer.dataset.open === 'true' || event.target.closest('.viewer')) return;
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    stopInertia();
    const tile = event.target.closest('.item__image');
    drag = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      lastX: event.clientX,
      lastY: event.clientY,
      lastTime: event.timeStamp,
      startRotation: { ...rotation },
      tile,
      moved: false,
      velocityX: 0,
      velocityY: 0,
    };
    main.setPointerCapture(event.pointerId);
  });

  main.addEventListener('pointermove', event => {
    if (!drag || drag.pointerId !== event.pointerId) return;
    const dx = event.clientX - drag.startX;
    const dy = event.clientY - drag.startY;
    if (dx * dx + dy * dy > 16) drag.moved = true;

    const elapsed = Math.max(1, event.timeStamp - drag.lastTime);
    drag.velocityX = ((event.clientX - drag.lastX) / elapsed) * 0.02;
    drag.velocityY = ((event.clientY - drag.lastY) / elapsed) * 0.02;
    drag.lastX = event.clientX;
    drag.lastY = event.clientY;
    drag.lastTime = event.timeStamp;

    rotation.x = clamp(drag.startRotation.x - dy / settings.dragSensitivity, -settings.maxVerticalRotationDeg, settings.maxVerticalRotationDeg);
    rotation.y = wrapAngle(drag.startRotation.y + dx / settings.dragSensitivity);
    applyTransform();
  });

  const finishDrag = event => {
    if (!drag || drag.pointerId !== event.pointerId) return;
    const ended = drag;
    drag = null;
    if (main.hasPointerCapture(event.pointerId)) main.releasePointerCapture(event.pointerId);
    if (ended.moved) {
      lastDragAt = performance.now();
      startInertia(ended.velocityX, ended.velocityY);
    } else if (ended.tile && performance.now() - lastDragAt > 80) {
      openViewer(ended.tile);
    }
  };

  main.addEventListener('pointerup', finishDrag);
  main.addEventListener('pointercancel', finishDrag);
  sphere.addEventListener('keydown', event => {
    if ((event.key === 'Enter' || event.key === ' ') && event.target.matches('.item__image')) {
      event.preventDefault();
      openViewer(event.target);
    }
  });
  scrim.addEventListener('click', closeViewer);
  closeButton.addEventListener('click', closeViewer);
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape') closeViewer();
  });

  const updateRadius = () => {
    const { width, height } = root.getBoundingClientRect();
    if (!width || !height) return;
    const minDimension = Math.min(width, height);
    const basis = width / height >= 1.3 ? width : minDimension;
    const radius = clamp(Math.min(basis * 0.5, height * 1.35), 420, 640);
    currentRadius = Math.round(radius);
    root.style.setProperty('--radius', `${currentRadius}px`);
    root.style.setProperty('--perspective', `${currentRadius * 2}px`);
    root.style.setProperty('--viewer-pad', `${Math.max(16, Math.round(minDimension * 0.12))}px`);
    const itemWidth = (radius * 3.14) / settings.segments;
    sphere.querySelectorAll('.item').forEach(item => {
      item.style.width = `${itemWidth * Number(item.dataset.sizeX)}px`;
      item.style.height = `${itemWidth * Number(item.dataset.sizeY)}px`;
    });
    applyTransform();
  };

  const resizeObserver = new ResizeObserver(updateRadius);
  resizeObserver.observe(root);
  updateRadius();
  window.addEventListener('pagehide', () => {
    stopInertia();
    resizeObserver.disconnect();
    document.body.classList.remove('dg-scroll-lock');
  }, { once: true });
}
