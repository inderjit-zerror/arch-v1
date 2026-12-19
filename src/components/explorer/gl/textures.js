import * as THREE from "three";

// Images are decoded off the main thread (createImageBitmap) so a 1920 px
// plan arriving mid-animation doesn't drop frames. Rows are kept top-first:
// the shaders use the same top-left origin as the DOM.
async function decode(url, maxWidth) {
  if (typeof createImageBitmap === "function") {
    const response = await fetch(url);
    if (!response.ok) throw new Error(`Could not load ${url}`);
    const blob = await response.blob();
    if (maxWidth) {
      try {
        const full = await createImageBitmap(blob);
        if (full.width <= maxWidth) return full;
        const scaled = await createImageBitmap(full, {
          resizeWidth: maxWidth,
          resizeHeight: Math.round((full.height / full.width) * maxWidth),
          resizeQuality: "high",
        });
        full.close();
        return scaled;
      } catch {
        // Older Safari: no resize options. Fall through to the full image.
      }
    }
    return createImageBitmap(blob);
  }

  return new Promise((resolve, reject) => {
    const image = new Image();
    image.decoding = "async";
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error(`Could not load ${url}`));
    image.src = url;
  });
}

export async function loadTexture(url, { maxWidth, anisotropy = 1, mipmaps = true } = {}) {
  const image = await decode(url, maxWidth);
  const texture = new THREE.Texture(image);
  texture.flipY = false;
  texture.wrapS = THREE.MirroredRepeatWrapping;
  texture.wrapT = THREE.MirroredRepeatWrapping;
  texture.generateMipmaps = mipmaps;
  texture.minFilter = mipmaps ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.anisotropy = anisotropy;
  texture.needsUpdate = true;
  return texture;
}

export function disposeTexture(texture) {
  if (!texture) return;
  texture.image?.close?.();
  texture.dispose();
}

// Stands in until the real picture arrives.
export function blankTexture(r = 11, g = 12, b = 16) {
  const texture = new THREE.DataTexture(new Uint8Array([r, g, b, 255]), 1, 1);
  texture.needsUpdate = true;
  return texture;
}

// One triangle that covers the screen: cheaper than a quad, no diagonal seam.
export function screenTriangle() {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
  return geometry;
}
