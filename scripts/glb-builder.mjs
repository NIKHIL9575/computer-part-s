import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

// ============================================================================
// Pure-Node PNG Encoder + Mini 2D Pixel Canvas
// ============================================================================

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) {
      c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
    }
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const len = data.length;
  const out = Buffer.alloc(12 + len);
  out.writeUInt32BE(len, 0);
  out.write(type, 4, 4, 'ascii');
  data.copy(out, 8);
  const crc = crc32(out.subarray(4, 8 + len));
  out.writeUInt32BE(crc, 8 + len);
  return out;
}

export class PixelCanvas {
  constructor(width, height, bg = [20, 24, 34, 255]) {
    this.width = width;
    this.height = height;
    this.data = new Uint8Array(width * height * 4);
    this.fillRect(0, 0, width, height, bg);
  }

  setPixel(x, y, rgba) {
    const ix = Math.round(x);
    const iy = Math.round(y);
    if (ix < 0 || ix >= this.width || iy < 0 || iy >= this.height) return;
    const idx = (iy * this.width + ix) * 4;
    const a = rgba[3] ?? 255;
    if (a === 255) {
      this.data[idx] = rgba[0];
      this.data[idx + 1] = rgba[1];
      this.data[idx + 2] = rgba[2];
      this.data[idx + 3] = 255;
    } else if (a > 0) {
      const alpha = a / 255;
      const inv = 1 - alpha;
      this.data[idx] = Math.round(this.data[idx] * inv + rgba[0] * alpha);
      this.data[idx + 1] = Math.round(this.data[idx + 1] * inv + rgba[1] * alpha);
      this.data[idx + 2] = Math.round(this.data[idx + 2] * inv + rgba[2] * alpha);
      this.data[idx + 3] = 255;
    }
  }

  fillRect(x, y, w, h, rgba) {
    const x0 = Math.max(0, Math.floor(x));
    const y0 = Math.max(0, Math.floor(y));
    const x1 = Math.min(this.width, Math.ceil(x + w));
    const y1 = Math.min(this.height, Math.ceil(y + h));
    for (let py = y0; py < y1; py++) {
      for (let px = x0; px < x1; px++) {
        this.setPixel(px, py, rgba);
      }
    }
  }

  strokeRect(x, y, w, h, rgba, thickness = 1) {
    this.fillRect(x, y, w, thickness, rgba);
    this.fillRect(x, y + h - thickness, w, thickness, rgba);
    this.fillRect(x, y, thickness, h, rgba);
    this.fillRect(x + w - thickness, y, thickness, h, rgba);
  }

  fillCircle(cx, cy, r, rgba) {
    const r2 = r * r;
    const x0 = Math.floor(cx - r);
    const x1 = Math.ceil(cx + r);
    const y0 = Math.floor(cy - r);
    const y1 = Math.ceil(cy + r);
    for (let py = y0; py <= y1; py++) {
      for (let px = x0; px <= x1; px++) {
        const dx = px - cx;
        const dy = py - cy;
        if (dx * dx + dy * dy <= r2) {
          this.setPixel(px, py, rgba);
        }
      }
    }
  }

  strokeCircle(cx, cy, r, thickness, rgba) {
    const rOut2 = r * r;
    const rIn = Math.max(0, r - thickness);
    const rIn2 = rIn * rIn;
    const x0 = Math.floor(cx - r);
    const x1 = Math.ceil(cx + r);
    const y0 = Math.floor(cy - r);
    const y1 = Math.ceil(cy + r);
    for (let py = y0; py <= y1; py++) {
      for (let px = x0; px <= x1; px++) {
        const dx = px - cx;
        const dy = py - cy;
        const d2 = dx * dx + dy * dy;
        if (d2 <= rOut2 && d2 >= rIn2) {
          this.setPixel(px, py, rgba);
        }
      }
    }
  }

  drawLine(x0, y0, x1, y1, rgba, thickness = 1) {
    const steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
    const half = Math.floor(thickness / 2);
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const x = x0 + (x1 - x0) * t;
      const y = y0 + (y1 - y0) * t;
      if (thickness <= 1) {
        this.setPixel(x, y, rgba);
      } else {
        this.fillRect(x - half, y - half, thickness, thickness, rgba);
      }
    }
  }

  toPNG() {
    const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
    const ihdr = Buffer.alloc(13);
    ihdr.writeUInt32BE(this.width, 0);
    ihdr.writeUInt32BE(this.height, 4);
    ihdr[8] = 8; // bit depth
    ihdr[9] = 6; // RGBA
    ihdr[10] = 0;
    ihdr[11] = 0;
    ihdr[12] = 0;

    const stride = this.width * 4;
    const raw = Buffer.alloc((stride + 1) * this.height);
    for (let y = 0; y < this.height; y++) {
      const rowStart = y * (stride + 1);
      raw[rowStart] = 0; // filter none
      Buffer.from(this.data.buffer, y * stride, stride).copy(raw, rowStart + 1);
    }
    const idat = zlib.deflateSync(raw, { level: 6 });
    const iend = Buffer.alloc(0);

    return Buffer.concat([
      signature,
      pngChunk('IHDR', ihdr),
      pngChunk('IDAT', idat),
      pngChunk('IEND', iend),
    ]);
  }
}

// ============================================================================
// Geometry Primitives & Mesh Merging
// ============================================================================

export function createEmptyGeom() {
  return { positions: [], normals: [], uvs: [], indices: [] };
}

export function mergeGeoms(list) {
  const out = createEmptyGeom();
  let offset = 0;
  for (const g of list) {
    for (let i = 0; i < g.positions.length; i++) out.positions.push(g.positions[i]);
    for (let i = 0; i < g.normals.length; i++) out.normals.push(g.normals[i]);
    for (let i = 0; i < g.uvs.length; i++) out.uvs.push(g.uvs[i]);
    for (let i = 0; i < g.indices.length; i++) out.indices.push(g.indices[i] + offset);
    offset += g.positions.length / 3;
  }
  return out;
}

export function transformGeom(geom, { translate = [0, 0, 0], rotate = [0, 0, 0], scale = [1, 1, 1] } = {}) {
  const [tx, ty, tz] = translate;
  const [rx, ry, rz] = rotate;
  const [sx, sy, sz] = scale;

  const cx = Math.cos(rx), sxr = Math.sin(rx);
  const cy = Math.cos(ry), syr = Math.sin(ry);
  const cz = Math.cos(rz), szr = Math.sin(rz);

  const rotateVec = (x, y, z) => {
    // Rotate X -> Y -> Z
    let y1 = y * cx - z * sxr;
    let z1 = y * sxr + z * cx;
    let x1 = x;

    let x2 = x1 * cy + z1 * syr;
    let z2 = -x1 * syr + z1 * cy;
    let y2 = y1;

    let x3 = x2 * cz - y2 * szr;
    let y3 = x2 * szr + y2 * cz;
    let z3 = z2;
    return [x3, y3, z3];
  };

  const out = {
    positions: new Array(geom.positions.length),
    normals: new Array(geom.normals.length),
    uvs: [...geom.uvs],
    indices: [...geom.indices],
  };

  for (let i = 0; i < geom.positions.length; i += 3) {
    const px = geom.positions[i] * sx;
    const py = geom.positions[i + 1] * sy;
    const pz = geom.positions[i + 2] * sz;
    const [rxp, ryp, rzp] = rotateVec(px, py, pz);
    out.positions[i] = rxp + tx;
    out.positions[i + 1] = ryp + ty;
    out.positions[i + 2] = rzp + tz;

    const nx = geom.normals[i] / (sx || 1);
    const ny = geom.normals[i + 1] / (sy || 1);
    const nz = geom.normals[i + 2] / (sz || 1);
    const [rxn, ryn, rzn] = rotateVec(nx, ny, nz);
    const len = Math.hypot(rxn, ryn, rzn) || 1;
    out.normals[i] = rxn / len;
    out.normals[i + 1] = ryn / len;
    out.normals[i + 2] = rzn / len;
  }

  return out;
}

export function createBox(w, h, d) {
  const hw = w / 2, hh = h / 2, hd = d / 2;
  const faces = [
    { n: [0, 0, 1], c: [[-hw, -hh, hd], [hw, -hh, hd], [hw, hh, hd], [-hw, hh, hd]] },
    { n: [0, 0, -1], c: [[hw, -hh, -hd], [-hw, -hh, -hd], [-hw, hh, -hd], [hw, hh, -hd]] },
    { n: [0, 1, 0], c: [[-hw, hh, hd], [hw, hh, hd], [hw, hh, -hd], [-hw, hh, -hd]] },
    { n: [0, -1, 0], c: [[-hw, -hh, -hd], [hw, -hh, -hd], [hw, -hh, hd], [-hw, -hh, hd]] },
    { n: [1, 0, 0], c: [[hw, -hh, hd], [hw, -hh, -hd], [hw, hh, -hd], [hw, hh, hd]] },
    { n: [-1, 0, 0], c: [[-hw, -hh, -hd], [-hw, -hh, hd], [-hw, hh, hd], [-hw, hh, -hd]] },
  ];
  const g = createEmptyGeom();
  const faceUV = [[0, 1], [1, 1], [1, 0], [0, 0]];
  for (const f of faces) {
    const base = g.positions.length / 3;
    for (let i = 0; i < 4; i++) {
      g.positions.push(...f.c[i]);
      g.normals.push(...f.n);
      g.uvs.push(...faceUV[i]);
    }
    g.indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }
  return g;
}

export function createCylinder(rTop, rBottom, height, segs = 24, capTop = true, capBottom = true) {
  const g = createEmptyGeom();
  const hh = height / 2;
  const slope = (rBottom - rTop) / height;

  // Side wall
  const sideStart = 0;
  for (let i = 0; i <= segs; i++) {
    const u = i / segs;
    const theta = u * Math.PI * 2;
    const c = Math.cos(theta);
    const s = Math.sin(theta);

    const nLen = Math.hypot(c, slope, s) || 1;
    const nx = c / nLen, ny = slope / nLen, nz = s / nLen;

    // Top vertex
    g.positions.push(rTop * c, hh, rTop * s);
    g.normals.push(nx, ny, nz);
    g.uvs.push(u, 0);

    // Bottom vertex
    g.positions.push(rBottom * c, -hh, rBottom * s);
    g.normals.push(nx, ny, nz);
    g.uvs.push(u, 1);
  }

  for (let i = 0; i < segs; i++) {
    const a = sideStart + i * 2;
    const b = a + 1;
    const c = a + 2;
    const d = a + 3;
    g.indices.push(a, c, d, a, d, b);
  }

  if (capTop && rTop > 0) {
    const center = g.positions.length / 3;
    g.positions.push(0, hh, 0);
    g.normals.push(0, 1, 0);
    g.uvs.push(0.5, 0.5);
    for (let i = 0; i <= segs; i++) {
      const theta = (i / segs) * Math.PI * 2;
      const c = Math.cos(theta), s = Math.sin(theta);
      g.positions.push(rTop * c, hh, rTop * s);
      g.normals.push(0, 1, 0);
      g.uvs.push(0.5 + 0.5 * c, 0.5 + 0.5 * s);
    }
    for (let i = 0; i < segs; i++) {
      g.indices.push(center, center + 1 + i + 1, center + 1 + i);
    }
  }

  if (capBottom && rBottom > 0) {
    const center = g.positions.length / 3;
    g.positions.push(0, -hh, 0);
    g.normals.push(0, -1, 0);
    g.uvs.push(0.5, 0.5);
    for (let i = 0; i <= segs; i++) {
      const theta = (i / segs) * Math.PI * 2;
      const c = Math.cos(theta), s = Math.sin(theta);
      g.positions.push(rBottom * c, -hh, rBottom * s);
      g.normals.push(0, -1, 0);
      g.uvs.push(0.5 + 0.5 * c, 0.5 - 0.5 * s);
    }
    for (let i = 0; i < segs; i++) {
      g.indices.push(center, center + 1 + i, center + 1 + i + 1);
    }
  }

  return g;
}

export function createHollowCylinder(rOuter, rInner, height, segs = 32) {
  const g = createEmptyGeom();
  const hh = height / 2;

  // Outer wall
  const oStart = 0;
  for (let i = 0; i <= segs; i++) {
    const u = i / segs;
    const th = u * Math.PI * 2;
    const c = Math.cos(th), s = Math.sin(th);
    g.positions.push(rOuter * c, hh, rOuter * s);
    g.normals.push(c, 0, s);
    g.uvs.push(u, 0);
    g.positions.push(rOuter * c, -hh, rOuter * s);
    g.normals.push(c, 0, s);
    g.uvs.push(u, 1);
  }
  for (let i = 0; i < segs; i++) {
    const a = oStart + i * 2;
    g.indices.push(a, a + 2, a + 3, a, a + 3, a + 1);
  }

  // Inner wall
  const iStart = g.positions.length / 3;
  for (let i = 0; i <= segs; i++) {
    const u = i / segs;
    const th = u * Math.PI * 2;
    const c = Math.cos(th), s = Math.sin(th);
    g.positions.push(rInner * c, hh, rInner * s);
    g.normals.push(-c, 0, -s);
    g.uvs.push(u, 0);
    g.positions.push(rInner * c, -hh, rInner * s);
    g.normals.push(-c, 0, -s);
    g.uvs.push(u, 1);
  }
  for (let i = 0; i < segs; i++) {
    const a = iStart + i * 2;
    g.indices.push(a, a + 1, a + 3, a, a + 3, a + 2);
  }

  // Top ring
  const tStart = g.positions.length / 3;
  for (let i = 0; i <= segs; i++) {
    const u = i / segs;
    const th = u * Math.PI * 2;
    const c = Math.cos(th), s = Math.sin(th);
    g.positions.push(rOuter * c, hh, rOuter * s);
    g.normals.push(0, 1, 0);
    g.uvs.push(0.5 + 0.5 * c, 0.5 + 0.5 * s);
    g.positions.push(rInner * c, hh, rInner * s);
    g.normals.push(0, 1, 0);
    g.uvs.push(0.5 + 0.5 * (rInner / rOuter) * c, 0.5 + 0.5 * (rInner / rOuter) * s);
  }
  for (let i = 0; i < segs; i++) {
    const a = tStart + i * 2;
    g.indices.push(a, a + 3, a + 2, a, a + 1, a + 3);
  }

  // Bottom ring
  const bStart = g.positions.length / 3;
  for (let i = 0; i <= segs; i++) {
    const u = i / segs;
    const th = u * Math.PI * 2;
    const c = Math.cos(th), s = Math.sin(th);
    g.positions.push(rOuter * c, -hh, rOuter * s);
    g.normals.push(0, -1, 0);
    g.uvs.push(0.5 + 0.5 * c, 0.5 + 0.5 * s);
    g.positions.push(rInner * c, -hh, rInner * s);
    g.normals.push(0, -1, 0);
    g.uvs.push(0.5 + 0.5 * (rInner / rOuter) * c, 0.5 + 0.5 * (rInner / rOuter) * s);
  }
  for (let i = 0; i < segs; i++) {
    const a = bStart + i * 2;
    g.indices.push(a, a + 2, a + 3, a, a + 3, a + 1);
  }

  return g;
}

export function createTorus(R, r, segsR = 32, segsTube = 12) {
  const g = createEmptyGeom();
  for (let j = 0; j <= segsR; j++) {
    const u = j / segsR;
    const phi = u * Math.PI * 2;
    const cp = Math.cos(phi), sp = Math.sin(phi);
    for (let i = 0; i <= segsTube; i++) {
      const v = i / segsTube;
      const theta = v * Math.PI * 2;
      const ct = Math.cos(theta), st = Math.sin(theta);

      const x = (R + r * ct) * cp;
      const y = r * st;
      const z = (R + r * ct) * sp;

      g.positions.push(x, y, z);
      g.normals.push(ct * cp, st, ct * sp);
      g.uvs.push(u, v);
    }
  }
  const stride = segsTube + 1;
  for (let j = 0; j < segsR; j++) {
    for (let i = 0; i < segsTube; i++) {
      const a = j * stride + i;
      const b = (j + 1) * stride + i;
      const c = (j + 1) * stride + i + 1;
      const d = j * stride + i + 1;
      g.indices.push(a, d, b, b, d, c);
    }
  }
  return g;
}

export function createBevelBox(w, h, d, bevel = 0.02) {
  // Creates a stepped chamfered prism by merging inner core + 6 sloped face plates
  const b = Math.min(bevel, w * 0.25, h * 0.25, d * 0.25);
  const hw = w / 2, hh = h / 2, hd = d / 2;
  const iw = hw - b, ih = hh - b, id = hd - b;
  // Build as 8 corner-beveled polyhedron with flat-shaded crisp bevels
  const corners = [
    // Front (+Z) face inset
    [-iw, -ih, hd], [iw, -ih, hd], [iw, ih, hd], [-iw, ih, hd],
    // Back (-Z) face inset
    [iw, -ih, -hd], [-iw, -ih, -hd], [-iw, ih, -hd], [iw, ih, -hd],
    // Top (+Y) face inset
    [-iw, hh, id], [iw, hh, id], [iw, hh, -id], [-iw, hh, -id],
    // Bottom (-Y) face inset
    [-iw, -hh, -id], [iw, -hh, -id], [iw, -hh, id], [-iw, -hh, id],
    // Right (+X) face inset
    [hw, -ih, id], [hw, -ih, -id], [hw, ih, -id], [hw, ih, id],
    // Left (-X) face inset
    [-hw, -ih, -id], [-hw, -ih, id], [-hw, ih, id], [-hw, ih, -id],
  ];

  const g = createEmptyGeom();
  const addQuad = (p0, p1, p2, p3, uvScale = 1) => {
    const ux = p1[0] - p0[0], uy = p1[1] - p0[1], uz = p1[2] - p0[2];
    const vx = p3[0] - p0[0], vy = p3[1] - p0[1], vz = p3[2] - p0[2];
    let nx = uy * vz - uz * vy;
    let ny = uz * vx - ux * vz;
    let nz = ux * vy - uy * vx;
    const len = Math.hypot(nx, ny, nz) || 1;
    nx /= len; ny /= len; nz /= len;

    const base = g.positions.length / 3;
    const pts = [p0, p1, p2, p3];
    const uvs = [[0, 1], [uvScale, 1], [uvScale, 0], [0, 0]];
    for (let i = 0; i < 4; i++) {
      g.positions.push(...pts[i]);
      g.normals.push(nx, ny, nz);
      g.uvs.push(...uvs[i]);
    }
    g.indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
  };

  const addTri = (p0, p1, p2) => {
    const ux = p1[0] - p0[0], uy = p1[1] - p0[1], uz = p1[2] - p0[2];
    const vx = p2[0] - p0[0], vy = p2[1] - p0[1], vz = p2[2] - p0[2];
    let nx = uy * vz - uz * vy;
    let ny = uz * vx - ux * vz;
    let nz = ux * vy - uy * vx;
    const len = Math.hypot(nx, ny, nz) || 1;
    nx /= len; ny /= len; nz /= len;

    const base = g.positions.length / 3;
    for (const p of [p0, p1, p2]) {
      g.positions.push(...p);
      g.normals.push(nx, ny, nz);
      g.uvs.push(0.5, 0.5);
    }
    g.indices.push(base, base + 1, base + 2);
  };

  // 6 Main faces
  addQuad(corners[0], corners[1], corners[2], corners[3]); // +Z
  addQuad(corners[4], corners[5], corners[6], corners[7]); // -Z
  addQuad(corners[8], corners[9], corners[10], corners[11]); // +Y
  addQuad(corners[12], corners[13], corners[14], corners[15]); // -Y
  addQuad(corners[16], corners[17], corners[18], corners[19]); // +X
  addQuad(corners[20], corners[21], corners[22], corners[23]); // -X

  // 12 Edge bevel quads
  addQuad(corners[3], corners[2], corners[9], corners[8]); // +Z/+Y
  addQuad(corners[15], corners[14], corners[1], corners[0]); // +Z/-Y
  addQuad(corners[7], corners[6], corners[11], corners[10]); // -Z/+Y
  addQuad(corners[13], corners[12], corners[5], corners[4]); // -Z/-Y

  addQuad(corners[1], corners[16], corners[19], corners[2]); // +Z/+X
  addQuad(corners[21], corners[0], corners[3], corners[22]); // +Z/-X
  addQuad(corners[17], corners[4], corners[7], corners[18]); // -Z/+X
  addQuad(corners[5], corners[20], corners[23], corners[6]); // -Z/-X

  addQuad(corners[19], corners[18], corners[10], corners[9]); // +Y/+X
  addQuad(corners[8], corners[11], corners[23], corners[22]); // +Y/-X
  addQuad(corners[14], corners[13], corners[17], corners[16]); // -Y/+X
  addQuad(corners[12], corners[15], corners[21], corners[20]); // -Y/-X

  // 8 Corner triangles
  addTri(corners[2], corners[19], corners[9]);   // +X+Y+Z
  addTri(corners[3], corners[8], corners[22]);   // -X+Y+Z
  addTri(corners[1], corners[14], corners[16]);  // +X-Y+Z
  addTri(corners[0], corners[21], corners[15]);  // -X-Y+Z
  addTri(corners[7], corners[10], corners[18]);  // +X+Y-Z
  addTri(corners[6], corners[23], corners[11]);  // -X+Y-Z
  addTri(corners[4], corners[17], corners[13]);  // +X-Y-Z
  addTri(corners[5], corners[12], corners[20]);  // -X-Y-Z

  return g;
}

// Create a smooth trapezoidal/angled prism (for RAM fins, mouse silhouette, etc.)
export function createPrismFromGrid(slices, closedCaps = true) {
  // slices: array of rings of [x, y, z] points (same length per slice)
  const g = createEmptyGeom();
  const numSlices = slices.length;
  const ringLen = slices[0].length;

  for (let s = 0; s < numSlices - 1; s++) {
    const r0 = slices[s];
    const r1 = slices[s + 1];
    for (let i = 0; i < ringLen; i++) {
      const ni = (i + 1) % ringLen;
      const p00 = r0[i], p01 = r0[ni], p10 = r1[i], p11 = r1[ni];
      const ux = p01[0] - p00[0], uy = p01[1] - p00[1], uz = p01[2] - p00[2];
      const vx = p10[0] - p00[0], vy = p10[1] - p00[1], vz = p10[2] - p00[2];
      let nx = uy * vz - uz * vy;
      let ny = uz * vx - ux * vz;
      let nz = ux * vy - uy * vx;
      const len = Math.hypot(nx, ny, nz) || 1;
      nx /= len; ny /= len; nz /= len;

      const base = g.positions.length / 3;
      const pts = [p00, p01, p11, p10];
      const u0 = i / ringLen, u1 = (i + 1) / ringLen;
      const v0 = s / (numSlices - 1), v1 = (s + 1) / (numSlices - 1);
      const uvs = [[u0, v0], [u1, v0], [u1, v1], [u0, v1]];
      for (let k = 0; k < 4; k++) {
        g.positions.push(...pts[k]);
        g.normals.push(nx, ny, nz);
        g.uvs.push(...uvs[k]);
      }
      g.indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
    }
  }

  if (closedCaps) {
    const addCap = (ring, flip) => {
      const cx = ring.reduce((a, p) => a + p[0], 0) / ringLen;
      const cy = ring.reduce((a, p) => a + p[1], 0) / ringLen;
      const cz = ring.reduce((a, p) => a + p[2], 0) / ringLen;
      const p0 = ring[0], p1 = ring[1];
      const ux = p0[0] - cx, uy = p0[1] - cy, uz = p0[2] - cz;
      const vx = p1[0] - cx, vy = p1[1] - cy, vz = p1[2] - cz;
      let nx = uy * vz - uz * vy;
      let ny = uz * vx - ux * vz;
      let nz = ux * vy - uy * vx;
      if (flip) { nx = -nx; ny = -ny; nz = -nz; }
      const len = Math.hypot(nx, ny, nz) || 1;
      nx /= len; ny /= len; nz /= len;

      const center = g.positions.length / 3;
      g.positions.push(cx, cy, cz);
      g.normals.push(nx, ny, nz);
      g.uvs.push(0.5, 0.5);
      for (let i = 0; i < ringLen; i++) {
        g.positions.push(...ring[i]);
        g.normals.push(nx, ny, nz);
        g.uvs.push(0.5, 0.5);
      }
      for (let i = 0; i < ringLen; i++) {
        const a = center + 1 + i;
        const b = center + 1 + ((i + 1) % ringLen);
        if (flip) g.indices.push(center, b, a);
        else g.indices.push(center, a, b);
      }
    };
    addCap(slices[0], true);
    addCap(slices[numSlices - 1], false);
  }

  return g;
}

// ============================================================================
// GLB 2.0 Serializer
// ============================================================================

export class GLBBuilder {
  constructor(name = 'HardwareModel') {
    this.name = name;
    this.materials = [];
    this.textures = [];
    this.images = [];
    this.meshes = [];
    this.nodes = [];
    this.pngBuffers = [];
  }

  addTexture(pixelCanvas) {
    const pngBuf = pixelCanvas.toPNG();
    const imgIdx = this.images.length;
    this.pngBuffers.push(pngBuf);
    this.images.push({ mimeType: 'image/png', bufferView: -1 }); // filled at build
    const texIdx = this.textures.length;
    this.textures.push({ sampler: 0, source: imgIdx });
    return texIdx;
  }

  addMaterial({
    name = 'mat',
    color = [0.5, 0.5, 0.5, 1.0],
    metallic = 0.2,
    roughness = 0.5,
    emissive = null,
    textureIdx = null,
    emissiveTextureIdx = null,
    doubleSided = false,
    alphaMode = null,
  }) {
    const mat = {
      name,
      pbrMetallicRoughness: {
        baseColorFactor: color.length === 3 ? [...color, 1.0] : color,
        metallicFactor: metallic,
        roughnessFactor: roughness,
      },
      doubleSided,
    };
    if (textureIdx !== null && textureIdx !== undefined) {
      mat.pbrMetallicRoughness.baseColorTexture = { index: textureIdx };
    }
    if (emissive) {
      mat.emissiveFactor = emissive;
    }
    if (emissiveTextureIdx !== null && emissiveTextureIdx !== undefined) {
      mat.emissiveTexture = { index: emissiveTextureIdx };
      if (!emissive) mat.emissiveFactor = [1, 1, 1];
    }
    if (alphaMode) {
      mat.alphaMode = alphaMode;
    }
    const idx = this.materials.length;
    this.materials.push(mat);
    return idx;
  }

  addPart(geom, materialIdx, nodeName = 'Part') {
    const meshIdx = this.meshes.length;
    this.meshes.push({ geom, materialIdx, name: nodeName });
    this.nodes.push({ name: nodeName, mesh: meshIdx });
  }

  buildBuffer() {
    const binChunks = [];
    let byteOffset = 0;
    const bufferViews = [];
    const accessors = [];

    const appendBytes = (buf, target = undefined) => {
      const pad = (4 - (buf.length % 4)) % 4;
      const padded = pad ? Buffer.concat([buf, Buffer.alloc(pad)]) : buf;
      const bvIdx = bufferViews.length;
      const bv = { buffer: 0, byteOffset, byteLength: buf.length };
      if (target) bv.target = target;
      bufferViews.push(bv);
      binChunks.push(padded);
      byteOffset += padded.length;
      return bvIdx;
    };

    // Pack PNG images first
    for (let i = 0; i < this.pngBuffers.length; i++) {
      const bvIdx = appendBytes(this.pngBuffers[i]);
      this.images[i].bufferView = bvIdx;
    }

    // Pack meshes
    const gltfMeshes = [];
    for (const m of this.meshes) {
      const { geom, materialIdx, name } = m;
      const vertCount = geom.positions.length / 3;

      const posArr = new Float32Array(geom.positions);
      const normArr = new Float32Array(geom.normals);
      const uvArr = new Float32Array(geom.uvs);

      const min = [Infinity, Infinity, Infinity];
      const max = [-Infinity, -Infinity, -Infinity];
      for (let i = 0; i < posArr.length; i += 3) {
        if (posArr[i] < min[0]) min[0] = posArr[i];
        if (posArr[i + 1] < min[1]) min[1] = posArr[i + 1];
        if (posArr[i + 2] < min[2]) min[2] = posArr[i + 2];
        if (posArr[i] > max[0]) max[0] = posArr[i];
        if (posArr[i + 1] > max[1]) max[1] = posArr[i + 1];
        if (posArr[i + 2] > max[2]) max[2] = posArr[i + 2];
      }

      const use32 = vertCount > 65535;
      const idxArr = use32 ? new Uint32Array(geom.indices) : new Uint16Array(geom.indices);

      const posBV = appendBytes(Buffer.from(posArr.buffer), 34962);
      const normBV = appendBytes(Buffer.from(normArr.buffer), 34962);
      const uvBV = appendBytes(Buffer.from(uvArr.buffer), 34962);
      const idxBV = appendBytes(Buffer.from(idxArr.buffer), 34963);

      const posAcc = accessors.length;
      accessors.push({ bufferView: posBV, componentType: 5126, count: vertCount, type: 'VEC3', min, max });
      const normAcc = accessors.length;
      accessors.push({ bufferView: normBV, componentType: 5126, count: vertCount, type: 'VEC3' });
      const uvAcc = accessors.length;
      accessors.push({ bufferView: uvBV, componentType: 5126, count: vertCount, type: 'VEC2' });
      const idxAcc = accessors.length;
      accessors.push({ bufferView: idxBV, componentType: use32 ? 5125 : 5123, count: idxArr.length, type: 'SCALAR' });

      gltfMeshes.push({
        name,
        primitives: [{
          attributes: { POSITION: posAcc, NORMAL: normAcc, TEXCOORD_0: uvAcc },
          indices: idxAcc,
          material: materialIdx,
        }],
      });
    }

    const binBuffer = Buffer.concat(binChunks);

    const gltf = {
      asset: { version: '2.0', generator: 'CompParts-3D-GLB-Builder' },
      scene: 0,
      scenes: [{ name: this.name, nodes: this.nodes.map((_, i) => i) }],
      nodes: this.nodes,
      meshes: gltfMeshes,
      materials: this.materials,
      buffers: [{ byteLength: binBuffer.length }],
      bufferViews,
      accessors,
    };

    if (this.textures.length > 0) {
      gltf.samplers = [{ magFilter: 9729, minFilter: 9987, wrapS: 10497, wrapT: 10497 }];
      gltf.images = this.images;
      gltf.textures = this.textures;
    }

    const jsonStr = JSON.stringify(gltf);
    const jsonBufRaw = Buffer.from(jsonStr, 'utf8');
    const jsonPad = (4 - (jsonBufRaw.length % 4)) % 4;
    const jsonBuf = jsonPad ? Buffer.concat([jsonBufRaw, Buffer.alloc(jsonPad, 0x20)]) : jsonBufRaw;

    const totalLength = 12 + 8 + jsonBuf.length + 8 + binBuffer.length;
    const header = Buffer.alloc(12);
    header.writeUInt32LE(0x46546c67, 0); // 'glTF'
    header.writeUInt32LE(2, 4);
    header.writeUInt32LE(totalLength, 8);

    const jsonHeader = Buffer.alloc(8);
    jsonHeader.writeUInt32LE(jsonBuf.length, 0);
    jsonHeader.writeUInt32LE(0x4e4f534a, 4); // 'JSON'

    const binHeader = Buffer.alloc(8);
    binHeader.writeUInt32LE(binBuffer.length, 0);
    binHeader.writeUInt32LE(0x004e4942, 4); // 'BIN\0'

    return Buffer.concat([header, jsonHeader, jsonBuf, binHeader, binBuffer]);
  }

  save(outPath) {
    fs.mkdirSync(path.dirname(outPath), { recursive: true });
    fs.writeFileSync(outPath, this.buildBuffer());
  }
}
