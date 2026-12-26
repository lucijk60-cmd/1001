export class SpatialMapIndex {
  constructor(cellSize = 25) {
    this.cellSize = cellSize;
    this.cells = new Map();
    this.chunkKeys = new Map();
  }

  addBox(box, chunkKey = null) {
    const minX = Math.floor(box.minX / this.cellSize);
    const maxX = Math.floor(box.maxX / this.cellSize);
    const minZ = Math.floor(box.minZ / this.cellSize);
    const maxZ = Math.floor(box.maxZ / this.cellSize);
    const touched = [];

    for (let x = minX; x <= maxX; x++) {
      for (let z = minZ; z <= maxZ; z++) {
        const key = `${x},${z}`;
        if (!this.cells.has(key)) this.cells.set(key, []);
        this.cells.get(key).push(box);
        touched.push(key);
      }
    }

    if (chunkKey) {
      if (!this.chunkKeys.has(chunkKey)) this.chunkKeys.set(chunkKey, []);
      this.chunkKeys.get(chunkKey).push({ box, touched });
    }
  }

  removeChunk(chunkKey) {
    const entries = this.chunkKeys.get(chunkKey);
    if (!entries) return;
    for (const { box, touched } of entries) {
      for (const cellKey of touched) {
        const list = this.cells.get(cellKey);
        if (!list) continue;
        const idx = list.indexOf(box);
        if (idx >= 0) list.splice(idx, 1);
        if (list.length === 0) this.cells.delete(cellKey);
      }
    }
    this.chunkKeys.delete(chunkKey);
  }

  clear() {
    this.cells.clear();
    this.chunkKeys.clear();
  }

  resolveCircle(x, z, radius = 0.45) {
    const cx = Math.floor(x / this.cellSize);
    const cz = Math.floor(z / this.cellSize);
    let outX = x;
    let outZ = z;
    for (let dx = -1; dx <= 1; dx++) {
      for (let dz = -1; dz <= 1; dz++) {
        const list = this.cells.get(`${cx + dx},${cz + dz}`);
        if (!list) continue;
        for (const b of list) {
          const closestX = Math.max(b.minX, Math.min(outX, b.maxX));
          const closestZ = Math.max(b.minZ, Math.min(outZ, b.maxZ));
          const distX = outX - closestX;
          const distZ = outZ - closestZ;
          const distSq = distX * distX + distZ * distZ;
          if (distSq < radius * radius) {
            const dist = Math.sqrt(distSq) || 0.001;
            const push = radius - dist;
            outX += (distX / dist) * push;
            outZ += (distZ / dist) * push;
          }
        }
      }
    }
    return { x: outX, z: outZ };
  }
}

export function getGroundHeightAt() {
  // Flat OSM base + hook for future heightmap / raycast query
  return 0;
}
