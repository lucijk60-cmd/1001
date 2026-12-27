import { FENI_BOUNDS } from './feniConfig';

/**
 * Real-world Digital Elevation Model (DEM) sampler & import pipeline.
 *
 * Accepts:
 *  1. Optional JSON elevation grid placed at /maps/Feni_DEM.json or uploaded by the user:
 *     { width, height, minElevationM, maxElevationM, elevations: number[] }
 *  2. Optional grayscale 8-bit heightmap PNG (uploaded or /maps/Feni_DEM.png) with configurable meter range.
 *
 * Honesty policy: when no DEM dataset is present, hasDemData is false and sampleElevation()
 * returns 0m flat ground — never invents fake hills for real Feni coordinates.
 */
export function createFlatDem() {
  return {
    hasDemData: false,
    sourceLabel: 'Flat 0m (no DEM file loaded)',
    width: 0,
    height: 0,
    minElevationM: 0,
    maxElevationM: 0,
    sampleElevation: () => 0,
  };
}

export function createDemFromGrid(grid, sourceLabel = 'Uploaded DEM JSON') {
  const width = Number(grid?.width) || 0;
  const height = Number(grid?.height) || 0;
  const arr = grid?.elevations;
  if (width < 2 || height < 2 || !Array.isArray(arr) || arr.length < width * height) {
    throw new Error('Invalid DEM grid JSON (requires width >= 2, height >= 2, elevations[])');
  }
  const data = new Float32Array(width * height);
  let minE = Infinity;
  let maxE = -Infinity;
  for (let i = 0; i < data.length; i++) {
    const v = Number(arr[i]);
    const safe = Number.isFinite(v) ? v : 0;
    data[i] = safe;
    if (safe < minE) minE = safe;
    if (safe > maxE) maxE = safe;
  }
  // Baseline relative to min elevation so world Y=0 sits at lowest real mapped ground
  const baseOffset = Number.isFinite(grid.baseOffsetM) ? Number(grid.baseOffsetM) : minE;
  const half = FENI_BOUNDS.sizeMeters * 0.5;
  const size = FENI_BOUNDS.sizeMeters;

  const sampleElevation = (x, z) => {
    const u = Math.max(0, Math.min(1, (x + half) / size));
    const v = Math.max(0, Math.min(1, (z + half) / size));
    const fx = u * (width - 1);
    const fz = v * (height - 1);
    const x0 = Math.floor(fx);
    const z0 = Math.floor(fz);
    const x1 = Math.min(width - 1, x0 + 1);
    const z1 = Math.min(height - 1, z0 + 1);
    const tx = fx - x0;
    const tz = fz - z0;
    const h00 = data[z0 * width + x0];
    const h10 = data[z0 * width + x1];
    const h01 = data[z1 * width + x0];
    const h11 = data[z1 * width + x1];
    const hx0 = h00 + (h10 - h00) * tx;
    const hx1 = h01 + (h11 - h01) * tx;
    return hx0 + (hx1 - hx0) * tz - baseOffset;
  };

  return {
    hasDemData: true,
    sourceLabel,
    width,
    height,
    minElevationM: Math.round(minE * 10) / 10,
    maxElevationM: Math.round(maxE * 10) / 10,
    sampleElevation,
  };
}

export async function loadDemFromImageFile(file, minElevationM = 0, maxElevationM = 35) {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Failed to decode DEM image'));
      el.src = url;
    });
    const w = Math.min(256, img.width);
    const h = Math.min(256, img.height);
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(img, 0, 0, w, h);
    const pixels = ctx.getImageData(0, 0, w, h).data;
    const elevations = new Array(w * h);
    const span = maxElevationM - minElevationM;
    for (let i = 0; i < w * h; i++) {
      elevations[i] = minElevationM + (pixels[i * 4] / 255) * span;
    }
    return createDemFromGrid({ width: w, height: h, elevations, baseOffsetM: minElevationM }, file.name);
  } finally {
    URL.revokeObjectURL(url);
  }
}

export async function loadFeniDem(url = '/maps/Feni_DEM.json') {
  try {
    const res = await fetch(url);
    if (!res.ok) return createFlatDem();
    const ct = res.headers.get('content-type') || '';
    if (ct.includes('text/html')) return createFlatDem();
    const json = await res.json();
    return createDemFromGrid(json, url);
  } catch {
    return createFlatDem();
  }
}
