import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  GLBBuilder,
  PixelCanvas,
  createBox,
  createBevelBox,
  createCylinder,
  createHollowCylinder,
  createTorus,
  createPrismFromGrid,
  mergeGeoms,
  transformGeom,
} from './glb-builder.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const OUT_DIR = path.resolve(__dirname, '..', 'assets', 'models');

// ============================================================================
// Procedural Texture Generators
// ============================================================================

function makePCBTexture(w = 256, h = 256, baseRGB = [14, 48, 34], traceRGB = [24, 92, 64], padRGB = [212, 175, 55]) {
  const c = new PixelCanvas(w, h, [...baseRGB, 255]);
  // Subtle woven fiberglass micro-grid
  for (let y = 0; y < h; y += 4) {
    c.drawLine(0, y, w, y, [baseRGB[0] + 4, baseRGB[1] + 6, baseRGB[2] + 5, 90], 1);
  }
  // Copper trace buses
  for (let i = 0; i < 18; i++) {
    const x = 14 + (i * 13) % (w - 28);
    const y0 = (i * 23) % (h - 40);
    const mid = y0 + 25;
    c.drawLine(x, y0, x, mid, [...traceRGB, 200], 1);
    c.drawLine(x, mid, x + 16, mid + 16, [...traceRGB, 200], 1);
    c.drawLine(x + 16, mid + 16, x + 16, Math.min(h - 6, mid + 48), [...traceRGB, 200], 1);
    c.fillCircle(x, y0, 2, [...padRGB, 220]);
    c.fillCircle(x + 16, Math.min(h - 6, mid + 48), 2, [...padRGB, 220]);
  }
  return c;
}

function makeCPUIHSTexture() {
  const c = new PixelCanvas(256, 256, [188, 196, 208, 255]);
  // Subtle brushed metal horizontal streaks
  for (let y = 0; y < 256; y += 2) {
    const delta = (y % 6 === 0) ? 10 : -6;
    c.drawLine(0, y, 256, y, [188 + delta, 196 + delta, 208 + delta, 120], 1);
  }
  // Subtle border groove
  c.strokeRect(18, 18, 220, 220, [140, 148, 160, 255], 3);
  // Subtle laser-etched geometric die block & serial barcode (no "CPU" spoiler)
  c.fillRect(64, 70, 128, 6, [120, 128, 140, 255]);
  c.fillRect(64, 86, 92, 4, [132, 140, 152, 255]);
  c.fillRect(64, 98, 110, 4, [132, 140, 152, 255]);
  // Tiny barcode / data matrix square
  for (let r = 0; r < 6; r++) {
    for (let col = 0; col < 6; col++) {
      if ((r * 7 + col * 3) % 2 === 0) {
        c.fillRect(156 + col * 5, 130 + r * 5, 4, 4, [105, 112, 124, 255]);
      }
    }
  }
  // Pin 1 triangle in corner
  for (let i = 0; i < 16; i++) {
    c.drawLine(24, 216 + i, 24 + (16 - i), 216 + i, [218, 178, 56, 255], 1);
  }
  return c;
}

function makeCPULGATexture() {
  const c = new PixelCanvas(256, 256, [18, 84, 58, 255]);
  // Outer ring of gold LGA contact pads
  const padColor = [225, 182, 62, 255];
  for (let y = 14; y < 242; y += 9) {
    for (let x = 14; x < 242; x += 9) {
      // Leave center cavity clear for SMD capacitors
      if (x > 84 && x < 172 && y > 84 && y < 172) continue;
      c.fillRect(x, y, 6, 6, padColor);
    }
  }
  // Center recessed pad zone
  c.fillRect(86, 86, 84, 84, [14, 64, 44, 255]);
  return c;
}

function makeMonitorScreenTexture() {
  const c = new PixelCanvas(512, 288, [10, 14, 28, 255]);
  // Gradient cyber glow background
  for (let y = 0; y < 288; y += 2) {
    const t = y / 288;
    const r = Math.round(14 + 28 * Math.sin(t * Math.PI));
    const g = Math.round(18 + 20 * t);
    const b = Math.round(42 + 46 * (1 - t));
    c.fillRect(0, y, 512, 2, [r, g, b, 255]);
  }
  // Top bar
  c.fillRect(0, 0, 512, 22, [18, 22, 42, 240]);
  c.fillCircle(14, 11, 4, [244, 63, 94, 255]);
  c.fillCircle(28, 11, 4, [245, 158, 11, 255]);
  c.fillCircle(42, 11, 4, [16, 185, 129, 255]);
  // Left code window
  c.fillRect(20, 38, 220, 210, [16, 22, 40, 235]);
  c.strokeRect(20, 38, 220, 210, [99, 102, 241, 180], 2);
  for (let row = 0; row < 12; row++) {
    const w = 50 + ((row * 37) % 130);
    const col = row % 3 === 0 ? [139, 92, 246, 220] : (row % 3 === 1 ? [56, 189, 248, 200] : [148, 163, 184, 170]);
    c.fillRect(34, 56 + row * 15, w, 5, col);
  }
  // Right waveform / telemetry panel
  c.fillRect(256, 38, 236, 120, [16, 22, 40, 235]);
  c.strokeRect(256, 38, 236, 120, [56, 189, 248, 180], 2);
  let prevY = 110;
  for (let x = 270; x < 476; x += 8) {
    const ny = 98 + Math.round(Math.sin((x - 270) * 0.08) * 28);
    c.drawLine(x - 8, prevY, x, ny, [56, 189, 248, 255], 2);
    prevY = ny;
  }
  // Bottom metric bars
  c.fillRect(256, 172, 236, 76, [16, 22, 40, 235]);
  c.strokeRect(256, 172, 236, 76, [139, 92, 246, 180], 2);
  const bars = [0.78, 0.54, 0.88];
  bars.forEach((b, idx) => {
    c.fillRect(272, 190 + idx * 18, 200, 8, [30, 41, 68, 255]);
    c.fillRect(272, 190 + idx * 18, Math.round(200 * b), 8, idx === 1 ? [56, 189, 248, 255] : [139, 92, 246, 255]);
  });
  // Dock
  c.fillRect(166, 260, 180, 18, [28, 36, 62, 230]);
  return c;
}

function makeRGBGradientTexture() {
  const c = new PixelCanvas(256, 32, [120, 80, 255, 255]);
  for (let x = 0; x < 256; x++) {
    const t = x / 255;
    const r = Math.round(130 * (1 - t) + 34 * t);
    const g = Math.round(70 * (1 - t) + 211 * t);
    const b = Math.round(255 * (1 - t) + 238 * t);
    c.fillRect(x, 0, 1, 32, [r, g, b, 255]);
  }
  return c;
}

function makePSUChartTexture() {
  const c = new PixelCanvas(256, 128, [22, 25, 36, 255]);
  c.strokeRect(8, 8, 240, 112, [124, 58, 237, 255], 3);
  c.fillRect(14, 14, 228, 22, [91, 33, 182, 255]);
  // Voltage rail table cells (no "PSU" / "Power Supply" text)
  for (let col = 0; col < 5; col++) {
    c.strokeRect(18 + col * 44, 44, 42, 66, [71, 85, 105, 255], 1);
    c.fillRect(24 + col * 44, 54, 28, 6, [148, 163, 184, 255]);
    c.fillRect(24 + col * 44, 72, 24, 6, [56, 189, 248, 255]);
    c.fillRect(24 + col * 44, 90, 30, 6, [226, 232, 240, 255]);
  }
  return c;
}

function makeCMOSTexture() {
  const c = new PixelCanvas(256, 256, [210, 216, 224, 255]);
  // Radial metallic sheen rings
  for (let r = 124; r > 12; r -= 6) {
    const v = 200 + ((r % 12 === 0) ? 14 : -8);
    c.strokeCircle(128, 128, r, 3, [v, v + 4, v + 8, 255]);
  }
  // Outer bevel ring
  c.strokeCircle(128, 128, 120, 4, [150, 158, 170, 255]);
  // Large subtle "+" polarity symbol
  c.fillRect(118, 68, 20, 68, [120, 128, 142, 255]);
  c.fillRect(94, 92, 68, 20, [120, 128, 142, 255]);
  // Subtle "3V" stylized bars below "+"
  c.fillRect(102, 164, 52, 8, [130, 138, 152, 255]);
  c.fillRect(112, 180, 32, 6, [140, 148, 160, 255]);
  return c;
}

function makeM2SilkscreenTexture() {
  const c = makePCBTexture(512, 256, [16, 21, 32], [32, 48, 72], [212, 175, 55]);
  // White silkscreen boundary lines & length marker dots
  c.strokeRect(48, 42, 420, 172, [190, 200, 220, 180], 2);
  // Standoff rings at 2242, 2260, 2280 positions
  for (const x of [240, 340, 446]) {
    c.strokeCircle(x, 128, 14, 3, [215, 180, 70, 255]);
    c.fillRect(x - 2, 168, 18, 5, [210, 220, 235, 220]);
  }
  return c;
}

// ============================================================================
// Common Helper Builders
// ============================================================================

function makeFanAssembly(radius, bladeCount, matHub, matBlade, matShroud) {
  const parts = [];
  // Shroud ring
  const shroud = createHollowCylinder(radius, radius * 0.88, 0.12, 36);
  parts.push({ geom: shroud, mat: matShroud });
  // Center hub
  const hub = createCylinder(radius * 0.28, radius * 0.28, 0.09, 24);
  parts.push({ geom: hub, mat: matHub });
  // Curved/pitched blades
  for (let i = 0; i < bladeCount; i++) {
    const angle = (i / bladeCount) * Math.PI * 2;
    const bladeLen = radius * 0.56;
    const blade = createBox(bladeLen, 0.014, radius * 0.22);
    const pitched = transformGeom(blade, {
      rotate: [0.42, 0, 0],
      translate: [radius * 0.55, 0, 0],
    });
    const placed = transformGeom(pitched, { rotate: [0, angle, 0] });
    parts.push({ geom: placed, mat: matBlade });
  }
  return parts;
}

// ============================================================================
// 15 Hardware Model Builders
// ============================================================================

function buildRAM() {
  const b = new GLBBuilder('RAM');
  const pcbTex = b.addTexture(makePCBTexture(256, 128, [12, 36, 26], [24, 78, 52]));
  const rgbTex = b.addTexture(makeRGBGradientTexture());

  const matPCB = b.addMaterial({ name: 'PCB', color: [1, 1, 1], metallic: 0.1, roughness: 0.55, textureIdx: pcbTex });
  const matGold = b.addMaterial({ name: 'GoldPins', color: [0.92, 0.74, 0.22], metallic: 0.96, roughness: 0.18 });
  const matHeat = b.addMaterial({ name: 'Heatspreader', color: [0.14, 0.17, 0.24], metallic: 0.85, roughness: 0.30 });
  const matAccent = b.addMaterial({ name: 'MetalAccent', color: [0.68, 0.74, 0.82], metallic: 0.9, roughness: 0.22 });
  const matRGB = b.addMaterial({ name: 'RGBBar', color: [1, 1, 1], metallic: 0.05, roughness: 0.2, emissive: [0.55, 0.45, 1.0], emissiveTextureIdx: rgbTex, textureIdx: rgbTex });
  const matSMD = b.addMaterial({ name: 'SMD', color: [0.55, 0.38, 0.2], metallic: 0.4, roughness: 0.4 });

  // PCB Core
  b.addPart(createBox(2.6, 0.62, 0.036), matPCB, 'PCB');

  // Gold edge pins with off-center alignment notch at x = 0.18
  const pins = [];
  for (let i = 0; i < 44; i++) {
    const x = -1.24 + i * 0.057;
    if (Math.abs(x - 0.16) < 0.05) continue; // DIMM key notch
    pins.push(transformGeom(createBox(0.032, 0.10, 0.044), { translate: [x, -0.29, 0] }));
  }
  b.addPart(mergeGeoms(pins), matGold, 'GoldContacts');

  // Lower SMD capacitors
  const smds = [];
  for (let i = 0; i < 20; i++) {
    const x = -1.16 + i * 0.12;
    smds.push(transformGeom(createBox(0.035, 0.025, 0.06), { translate: [x, -0.19, 0] }));
  }
  b.addPart(mergeGeoms(smds), matSMD, 'SMDCaps');

  // Front & back beveled heatspreader plates
  const plateF = transformGeom(createBevelBox(2.62, 0.56, 0.05, 0.018), { translate: [0, 0.12, 0.045] });
  const plateB = transformGeom(createBevelBox(2.62, 0.56, 0.05, 0.018), { translate: [0, 0.12, -0.045] });
  b.addPart(mergeGeoms([plateF, plateB]), matHeat, 'Heatspreaders');

  // Cooling fin ridges along top edge
  const fins = [];
  for (let i = 0; i < 7; i++) {
    const x = -0.95 + i * 0.315;
    fins.push(transformGeom(createBevelBox(0.24, 0.14, 0.15, 0.012), { translate: [x, 0.38, 0] }));
  }
  b.addPart(mergeGeoms(fins), matHeat, 'TopFins');

  // Metallic diagonal accent bars
  const acc1 = transformGeom(createBox(0.95, 0.045, 0.155), { translate: [-0.55, 0.14, 0], rotate: [0, 0, 0.14] });
  const acc2 = transformGeom(createBox(0.95, 0.045, 0.155), { translate: [0.55, 0.14, 0], rotate: [0, 0, -0.14] });
  b.addPart(mergeGeoms([acc1, acc2]), matAccent, 'SilverAccent');

  // Top RGB Diffuser Strip
  b.addPart(transformGeom(createBevelBox(2.58, 0.075, 0.10, 0.015), { translate: [0, 0.45, 0] }), matRGB, 'RGBDiffuser');

  b.save(path.join(OUT_DIR, 'ram.glb'));
}

function buildCPU() {
  const b = new GLBBuilder('CPU');
  const ihsTex = b.addTexture(makeCPUIHSTexture());
  const lgaTex = b.addTexture(makeCPULGATexture());
  const subTex = b.addTexture(makePCBTexture(128, 128, [16, 90, 62], [28, 120, 82]));

  const matSubstrate = b.addMaterial({ name: 'Substrate', color: [1, 1, 1], metallic: 0.1, roughness: 0.55, textureIdx: subTex });
  const matIHS = b.addMaterial({ name: 'IHS', color: [1, 1, 1], metallic: 0.88, roughness: 0.24, textureIdx: ihsTex });
  const matIHSSide = b.addMaterial({ name: 'IHSSide', color: [0.78, 0.81, 0.86], metallic: 0.92, roughness: 0.20 });
  const matLGA = b.addMaterial({ name: 'LGABottom', color: [1, 1, 1], metallic: 0.72, roughness: 0.28, textureIdx: lgaTex });
  const matCap = b.addMaterial({ name: 'Caps', color: [0.65, 0.46, 0.22], metallic: 0.5, roughness: 0.35 });
  const matGold = b.addMaterial({ name: 'GoldPin1', color: [0.95, 0.78, 0.24], metallic: 0.95, roughness: 0.2 });

  // Main PCB substrate (slightly tilted? Keep axis-aligned, camera isometric shows top + side)
  b.addPart(createBevelBox(1.6, 0.07, 1.6, 0.012), matSubstrate, 'Substrate');

  // Bottom LGA pad plate
  b.addPart(transformGeom(createBox(1.52, 0.006, 1.52), { translate: [0, -0.038, 0] }), matLGA, 'LGAPads');

  // Underside center SMD capacitors
  const underCaps = [];
  for (let ix = -2; ix <= 2; ix++) {
    for (let iz = -2; iz <= 2; iz++) {
      if (Math.abs(ix) + Math.abs(iz) === 0) continue;
      underCaps.push(transformGeom(createBox(0.055, 0.024, 0.032), { translate: [ix * 0.09, -0.05, iz * 0.09] }));
    }
  }
  b.addPart(mergeGeoms(underCaps), matCap, 'CenterSMDCaps');

  // Lower IHS flange
  b.addPart(transformGeom(createBevelBox(1.36, 0.04, 1.36, 0.012), { translate: [0, 0.052, 0] }), matIHSSide, 'IHSFlange');

  // Upper stepped IHS lid with laser markings
  b.addPart(transformGeom(createBevelBox(1.16, 0.11, 1.16, 0.024), { translate: [0, 0.11, 0] }), matIHS, 'IHSLid');

  // Side IHS notched "wings" (classic modern Ryzen/LGA look)
  const wings = [
    transformGeom(createBevelBox(0.18, 0.08, 0.42, 0.01), { translate: [0.64, 0.09, 0] }),
    transformGeom(createBevelBox(0.18, 0.08, 0.42, 0.01), { translate: [-0.64, 0.09, 0] }),
    transformGeom(createBevelBox(0.42, 0.08, 0.18, 0.01), { translate: [0, 0.09, 0.64] }),
    transformGeom(createBevelBox(0.42, 0.08, 0.18, 0.01), { translate: [0, 0.09, -0.64] }),
  ];
  b.addPart(mergeGeoms(wings), matIHSSide, 'IHSWings');

  // Top substrate corner alignment triangle + perimeter SMDs
  b.addPart(transformGeom(createBox(0.09, 0.01, 0.09), { translate: [-0.71, 0.038, 0.71] }), matGold, 'AlignmentMark');

  b.save(path.join(OUT_DIR, 'cpu.glb'));
}

function buildMouse() {
  const b = new GLBBuilder('Mouse');
  const matShell = b.addMaterial({ name: 'MatteShell', color: [0.11, 0.12, 0.16], metallic: 0.18, roughness: 0.42 });
  const matClick = b.addMaterial({ name: 'ClickPlates', color: [0.15, 0.17, 0.22], metallic: 0.22, roughness: 0.35 });
  const matRubber = b.addMaterial({ name: 'RubberWheel', color: [0.07, 0.07, 0.09], metallic: 0.05, roughness: 0.85 });
  const matGlow = b.addMaterial({ name: 'RGBAccent', color: [0.48, 0.32, 1.0], metallic: 0.1, roughness: 0.2, emissive: [0.42, 0.25, 0.95] });
  const matSkates = b.addMaterial({ name: 'PTFESkates', color: [0.85, 0.88, 0.92], metallic: 0.05, roughness: 0.25 });
  const matMetal = b.addMaterial({ name: 'ScrollHub', color: [0.75, 0.80, 0.88], metallic: 0.9, roughness: 0.22 });

  // Ergonomic lofted mouse body along Z (-1.05 front to +1.05 back)
  const zProfiles = [
    { z: -0.98, w: 0.30, h: 0.16, yOff: 0.08 },
    { z: -0.75, w: 0.45, h: 0.32, yOff: 0.16 },
    { z: -0.35, w: 0.50, h: 0.48, yOff: 0.24 },
    { z: 0.10, w: 0.52, h: 0.58, yOff: 0.29 },
    { z: 0.55, w: 0.48, h: 0.48, yOff: 0.24 },
    { z: 0.88, w: 0.36, h: 0.28, yOff: 0.14 },
    { z: 1.04, w: 0.18, h: 0.12, yOff: 0.06 },
  ];

  const ringSegs = 20;
  const slices = zProfiles.map((p) => {
    const ring = [];
    for (let i = 0; i < ringSegs; i++) {
      const th = (i / ringSegs) * Math.PI * 2;
      const cx = Math.cos(th);
      const sy = Math.sin(th);
      const rx = cx * p.w;
      // Flatten bottom, arch top smoothly
      const ry = sy >= 0 ? p.yOff + sy * (p.h * 0.55) : Math.max(0.02, p.yOff + sy * p.yOff * 0.9);
      ring.push([rx, ry, p.z]);
    }
    return ring;
  });

  // Note: slices go from -Z to +Z, angle goes CCW in XY -> check outward normal:
  // Reversing ring order or doubleSided guarantees full visibility
  const bodyGeom = createPrismFromGrid(slices, true);
  b.addPart(bodyGeom, matShell, 'ErgonomicBody');

  // Left and right main click button paddles
  const leftBtn = transformGeom(createBevelBox(0.21, 0.055, 0.72, 0.016), {
    translate: [-0.145, 0.39, -0.45],
    rotate: [0.34, 0.03, 0.06],
  });
  const rightBtn = transformGeom(createBevelBox(0.21, 0.055, 0.72, 0.016), {
    translate: [0.145, 0.39, -0.45],
    rotate: [0.34, -0.03, -0.06],
  });
  b.addPart(mergeGeoms([leftBtn, rightBtn]), matClick, 'ClickButtons');

  // Scroll wheel assembly
  const wheelTire = transformGeom(createCylinder(0.115, 0.115, 0.075, 24), {
    translate: [0, 0.42, -0.48],
    rotate: [0, 0, Math.PI / 2],
  });
  const wheelHub = transformGeom(createCylinder(0.075, 0.075, 0.082, 20), {
    translate: [0, 0.42, -0.48],
    rotate: [0, 0, Math.PI / 2],
  });
  const wheelGlow = transformGeom(createTorus(0.095, 0.012, 24, 10), {
    translate: [0, 0.42, -0.48],
    rotate: [0, 0, Math.PI / 2],
  });
  b.addPart(wheelTire, matRubber, 'ScrollWheel');
  b.addPart(wheelHub, matMetal, 'WheelHub');
  b.addPart(wheelGlow, matGlow, 'WheelRGB');

  // DPI button behind wheel
  b.addPart(transformGeom(createBevelBox(0.06, 0.035, 0.11, 0.008), {
    translate: [0, 0.51, -0.22],
    rotate: [0.18, 0, 0],
  }), matMetal, 'DPIButton');

  // Left-side thumb forward/back buttons
  const sideBtns = [
    transformGeom(createBevelBox(0.05, 0.06, 0.22, 0.012), { translate: [-0.50, 0.25, -0.18], rotate: [0, 0.08, 0] }),
    transformGeom(createBevelBox(0.05, 0.06, 0.22, 0.012), { translate: [-0.51, 0.25, 0.08], rotate: [0, -0.04, 0] }),
  ];
  b.addPart(mergeGeoms(sideBtns), matClick, 'SideThumbButtons');

  // Rear palm RGB accent arc
  b.addPart(transformGeom(createBevelBox(0.32, 0.03, 0.05, 0.01), {
    translate: [0, 0.34, 0.72],
    rotate: [-0.45, 0, 0],
  }), matGlow, 'PalmGlow');

  // Underside PTFE glide skates + optical sensor ring
  const skates = [
    transformGeom(createBox(0.46, 0.018, 0.16), { translate: [0, 0.012, -0.68] }),
    transformGeom(createBox(0.42, 0.018, 0.16), { translate: [0, 0.012, 0.72] }),
    createHollowCylinder(0.11, 0.07, 0.022, 24),
  ];
  b.addPart(mergeGeoms(skates), matSkates, 'PTFESkates');

  b.save(path.join(OUT_DIR, 'mouse.glb'));
}

function buildKeyboard() {
  const b = new GLBBuilder('Keyboard');
  const matCase = b.addMaterial({ name: 'AluCase', color: [0.14, 0.16, 0.22], metallic: 0.82, roughness: 0.32 });
  const matPlate = b.addMaterial({ name: 'BacklightPlate', color: [0.35, 0.25, 0.85], metallic: 0.2, roughness: 0.4, emissive: [0.28, 0.18, 0.78] });
  const matKeyDark = b.addMaterial({ name: 'KeyDark', color: [0.10, 0.11, 0.15], metallic: 0.08, roughness: 0.52 });
  const matKeyMod = b.addMaterial({ name: 'KeyMod', color: [0.22, 0.25, 0.34], metallic: 0.1, roughness: 0.48 });
  const matKeyAccent = b.addMaterial({ name: 'KeyAccent', color: [0.46, 0.28, 0.92], metallic: 0.12, roughness: 0.38 });
  const matFeet = b.addMaterial({ name: 'RubberFeet', color: [0.05, 0.05, 0.06], metallic: 0.0, roughness: 0.9 });

  // Base chassis angled slightly toward user (+Z)
  const tilt = 0.08;
  const base = transformGeom(createBevelBox(2.92, 0.16, 1.14, 0.022), { translate: [0, 0.09, 0], rotate: [tilt, 0, 0] });
  b.addPart(base, matCase, 'AluminumChassis');

  // Underglow / key-well backlight plate
  const glow = transformGeom(createBox(2.74, 0.03, 0.96), { translate: [0, 0.165, 0], rotate: [tilt, 0, 0] });
  b.addPart(glow, matPlate, 'RGBBackplate');

  // Realistic 5-row staggered keycap layout
  const rows = [
    // Row 0: Esc + numbers + Backspace
    [
      { w: 1, t: 'accent' }, ...Array(12).fill({ w: 1, t: 'dark' }), { w: 2, t: 'mod' },
    ],
    // Row 1: Tab + QWERTY + backslash
    [
      { w: 1.5, t: 'mod' }, ...Array(12).fill({ w: 1, t: 'dark' }), { w: 1.5, t: 'mod' },
    ],
    // Row 2: Caps + ASDF + Enter
    [
      { w: 1.75, t: 'mod' }, ...Array(11).fill({ w: 1, t: 'dark' }), { w: 2.25, t: 'accent' },
    ],
    // Row 3: Shift + ZXCV + Shift
    [
      { w: 2.25, t: 'mod' }, ...Array(10).fill({ w: 1, t: 'dark' }), { w: 2.75, t: 'mod' },
    ],
    // Row 4: Modifiers + Spacebar + Arrows
    [
      { w: 1.25, t: 'mod' }, { w: 1.25, t: 'mod' }, { w: 1.25, t: 'mod' },
      { w: 6.25, t: 'accent' },
      { w: 1, t: 'mod' }, { w: 1, t: 'mod' }, { w: 1, t: 'mod' }, { w: 1, t: 'mod' }, { w: 1, t: 'mod' },
    ],
  ];

  const unit = 0.178;
  const gap = 0.018;
  const darkKeys = [], modKeys = [], accKeys = [];

  rows.forEach((row, rIdx) => {
    const totalU = row.reduce((s, k) => s + k.w, 0);
    let cursor = -totalU * unit * 0.5;
    const zLocal = -0.37 + rIdx * unit;
    row.forEach((k) => {
      const kw = k.w * unit - gap;
      const kd = unit - gap;
      const cx = cursor + (k.w * unit) * 0.5;
      cursor += k.w * unit;
      // Tapered sculpted keycap (box + smaller top cap)
      const kGeom = transformGeom(createBevelBox(kw, 0.085, kd, 0.018), {
        translate: [cx, 0.21, zLocal],
      });
      const tiltedKey = transformGeom(kGeom, { rotate: [tilt, 0, 0] });
      if (k.t === 'accent') accKeys.push(tiltedKey);
      else if (k.t === 'mod') modKeys.push(tiltedKey);
      else darkKeys.push(tiltedKey);
    });
  });

  b.addPart(mergeGeoms(darkKeys), matKeyDark, 'AlphaKeys');
  b.addPart(mergeGeoms(modKeys), matKeyMod, 'ModifierKeys');
  b.addPart(mergeGeoms(accKeys), matKeyAccent, 'AccentKeys');

  // Rear USB-C port housing & rubber feet
  const usb = transformGeom(createBevelBox(0.20, 0.07, 0.12, 0.01), { translate: [-0.85, 0.14, -0.57], rotate: [tilt, 0, 0] });
  const feet = [
    transformGeom(createCylinder(0.08, 0.09, 0.06, 16), { translate: [-1.15, 0.05, -0.42] }),
    transformGeom(createCylinder(0.08, 0.09, 0.06, 16), { translate: [1.15, 0.05, -0.42] }),
  ];
  b.addPart(mergeGeoms([usb, ...feet]), matFeet, 'FeetAndPort');

  b.save(path.join(OUT_DIR, 'keyboard.glb'));
}

function buildMonitor() {
  const b = new GLBBuilder('Monitor');
  const screenTex = b.addTexture(makeMonitorScreenTexture());
  const matFrame = b.addMaterial({ name: 'MatteFrame', color: [0.10, 0.11, 0.15], metallic: 0.25, roughness: 0.45 });
  const matStand = b.addMaterial({ name: 'BrushedStand', color: [0.22, 0.25, 0.32], metallic: 0.82, roughness: 0.28 });
  const matScreen = b.addMaterial({ name: 'DisplayPanel', color: [1, 1, 1], metallic: 0.05, roughness: 0.18, textureIdx: screenTex, emissive: [0.38, 0.38, 0.45], emissiveTextureIdx: screenTex });
  const matGlow = b.addMaterial({ name: 'RearRGBRing', color: [0.45, 0.3, 1.0], metallic: 0.1, roughness: 0.2, emissive: [0.45, 0.3, 1.0] });
  const matLED = b.addMaterial({ name: 'PowerLED', color: [0.2, 0.85, 1.0], metallic: 0.1, roughness: 0.2, emissive: [0.2, 0.85, 1.0] });

  // Display bezel housing
  b.addPart(transformGeom(createBevelBox(2.74, 1.56, 0.065, 0.015), { translate: [0, 0.32, 0] }), matFrame, 'Bezel');
  // Bottom chin
  b.addPart(transformGeom(createBevelBox(2.74, 0.08, 0.072, 0.01), { translate: [0, -0.43, 0.004] }), matFrame, 'BottomChin');
  // Active screen glass plane
  b.addPart(transformGeom(createBox(2.64, 1.44, 0.01), { translate: [0, 0.34, 0.032] }), matScreen, 'ScreenPanel');
  // Power indicator LED
  b.addPart(transformGeom(createBox(0.05, 0.014, 0.015), { translate: [0, -0.43, 0.042] }), matLED, 'PowerLED');

  // Rear VESA electronics hump & RGB ring
  b.addPart(transformGeom(createBevelBox(1.35, 0.85, 0.12, 0.025), { translate: [0, 0.30, -0.07] }), matFrame, 'RearHousing');
  b.addPart(transformGeom(createTorus(0.28, 0.018, 32, 10), { translate: [0, 0.30, -0.132], rotate: [Math.PI / 2, 0, 0] }), matGlow, 'RearRGB');

  // Ergonomic neck & V-shaped base
  const neck = transformGeom(createBevelBox(0.18, 1.05, 0.12, 0.02), { translate: [0, -0.22, -0.22], rotate: [0.16, 0, 0] });
  const hub = transformGeom(createBevelBox(0.28, 0.06, 0.28, 0.015), { translate: [0, -0.72, -0.28] });
  const legL = transformGeom(createBevelBox(0.12, 0.045, 0.88, 0.012), { translate: [-0.46, -0.73, 0.05], rotate: [0, 0.65, 0] });
  const legR = transformGeom(createBevelBox(0.12, 0.045, 0.88, 0.012), { translate: [0.46, -0.73, 0.05], rotate: [0, -0.65, 0] });
  b.addPart(mergeGeoms([neck, hub, legL, legR]), matStand, 'MonitorStand');

  b.save(path.join(OUT_DIR, 'monitor.glb'));
}

function buildGPU() {
  const b = new GLBBuilder('GPU');
  const pcbTex = b.addTexture(makePCBTexture(256, 128, [12, 16, 24], [26, 46, 68]));

  const matShroud = b.addMaterial({ name: 'Shroud', color: [0.14, 0.16, 0.21], metallic: 0.72, roughness: 0.34 });
  const matDarkTrim = b.addMaterial({ name: 'DarkTrim', color: [0.08, 0.09, 0.12], metallic: 0.25, roughness: 0.5 });
  const matBackplate = b.addMaterial({ name: 'Backplate', color: [0.18, 0.20, 0.26], metallic: 0.85, roughness: 0.28 });
  const matFins = b.addMaterial({ name: 'AluFins', color: [0.76, 0.80, 0.86], metallic: 0.92, roughness: 0.24 });
  const matCopper = b.addMaterial({ name: 'CopperPipes', color: [0.82, 0.46, 0.24], metallic: 0.94, roughness: 0.20 });
  const matPCB = b.addMaterial({ name: 'PCB', color: [1, 1, 1], metallic: 0.15, roughness: 0.55, textureIdx: pcbTex });
  const matGold = b.addMaterial({ name: 'GoldEdge', color: [0.94, 0.75, 0.22], metallic: 0.96, roughness: 0.18 });
  const matSteel = b.addMaterial({ name: 'IOBracket', color: [0.78, 0.82, 0.88], metallic: 0.92, roughness: 0.22 });
  const matRGB = b.addMaterial({ name: 'SideRGB', color: [0.45, 0.32, 1.0], metallic: 0.1, roughness: 0.2, emissive: [0.42, 0.28, 0.95] });

  // Main PCB
  b.addPart(transformGeom(createBox(2.55, 0.82, 0.04), { translate: [0.05, 0.04, -0.14] }), matPCB, 'MainPCB');

  // PCIe x16 Gold edge connector at bottom
  b.addPart(transformGeom(createBox(0.88, 0.12, 0.048), { translate: [-0.38, -0.40, -0.14] }), matGold, 'PCIeConnector');
  b.addPart(transformGeom(createBox(0.14, 0.12, 0.048), { translate: [-0.96, -0.40, -0.14] }), matGold, 'PCIeKeyFront');

  // Dense aluminum heatsink fin stack
  const fins = [];
  for (let i = 0; i < 42; i++) {
    const x = -1.16 + i * 0.058;
    fins.push(transformGeom(createBox(0.016, 0.72, 0.24), { translate: [x, 0.04, 0.01] }));
  }
  b.addPart(mergeGeoms(fins), matFins, 'HeatsinkFins');

  // 3 Copper heatpipes running horizontally across fins
  const pipes = [-0.20, 0.04, 0.28].map((y) =>
    transformGeom(createCylinder(0.032, 0.032, 2.52, 16), { translate: [0.05, y, 0.04], rotate: [0, 0, Math.PI / 2] })
  );
  b.addPart(mergeGeoms(pipes), matCopper, 'CopperHeatpipes');

  // Front Shroud frame (top/bottom rails + dividers leaving circular fan cutouts)
  const shroudTop = transformGeom(createBevelBox(2.74, 0.18, 0.22, 0.02), { translate: [0.05, 0.42, 0.14] });
  const shroudBot = transformGeom(createBevelBox(2.74, 0.16, 0.22, 0.02), { translate: [0.05, -0.34, 0.14] });
  const shroudEnd = transformGeom(createBevelBox(0.16, 0.90, 0.24, 0.02), { translate: [1.36, 0.04, 0.14] });
  const shroudStart = transformGeom(createBevelBox(0.16, 0.90, 0.24, 0.02), { translate: [-1.26, 0.04, 0.14] });
  b.addPart(mergeGeoms([shroudTop, shroudBot, shroudEnd, shroudStart]), matShroud, 'FrontShroud');

  // Triple Axial Fans facing +Z
  const fanShrouds = [], fanHubs = [], fanBlades = [];
  [-0.78, 0.06, 0.90].forEach((fx) => {
    const parts = makeFanAssembly(0.37, 9, matSteel, matDarkTrim, matShroud);
    parts.forEach((p, idx) => {
      const g = transformGeom(p.geom, { rotate: [Math.PI / 2, 0, 0], translate: [fx, 0.04, 0.19] });
      if (idx === 0) fanShrouds.push(g);
      else if (idx === 1) fanHubs.push(g);
      else fanBlades.push(g);
    });
  });
  b.addPart(mergeGeoms(fanShrouds), matShroud, 'FanShrouds');
  b.addPart(mergeGeoms(fanHubs), matSteel, 'FanHubs');
  b.addPart(mergeGeoms(fanBlades), matDarkTrim, 'FanBlades');

  // Top RGB accent bar & 16-pin power connector
  b.addPart(transformGeom(createBevelBox(1.15, 0.045, 0.08, 0.01), { translate: [0.10, 0.51, 0.14] }), matRGB, 'TopRGBBar');
  b.addPart(transformGeom(createBox(0.24, 0.10, 0.12), { translate: [0.68, 0.47, -0.06] }), matDarkTrim, 'PowerHeader');

  // Rear ventilated metallic backplate
  b.addPart(transformGeom(createBevelBox(2.58, 0.84, 0.028, 0.008), { translate: [0.05, 0.04, -0.18] }), matBackplate, 'Backplate');

  // Rear PCIe Metal I/O Bracket on -X end
  const ioPlate = transformGeom(createBox(0.035, 1.06, 0.44), { translate: [-1.34, -0.02, -0.02] });
  const ioTab = transformGeom(createBox(0.14, 0.035, 0.44), { translate: [-1.40, 0.50, -0.02] });
  b.addPart(mergeGeoms([ioPlate, ioTab]), matSteel, 'RearIOBracket');

  b.save(path.join(OUT_DIR, 'gpu.glb'));
}

function buildMotherboard() {
  const b = new GLBBuilder('Motherboard');
  const pcbTex = b.addTexture(makePCBTexture(512, 512, [15, 20, 30], [28, 52, 82], [218, 178, 60]));
  const cmosTex = b.addTexture(makeCMOSTexture());

  const matPCB = b.addMaterial({ name: 'ATXPCB', color: [1, 1, 1], metallic: 0.14, roughness: 0.55, textureIdx: pcbTex });
  const matAlu = b.addMaterial({ name: 'Heatsink', color: [0.22, 0.25, 0.34], metallic: 0.85, roughness: 0.28 });
  const matSilver = b.addMaterial({ name: 'SteelArmor', color: [0.78, 0.82, 0.88], metallic: 0.94, roughness: 0.20 });
  const matBlack = b.addMaterial({ name: 'DarkPlastic', color: [0.09, 0.10, 0.14], metallic: 0.12, roughness: 0.48 });
  const matGold = b.addMaterial({ name: 'GoldPins', color: [0.92, 0.74, 0.22], metallic: 0.95, roughness: 0.2 });
  const matCMOS = b.addMaterial({ name: 'CMOSCoin', color: [1, 1, 1], metallic: 0.9, roughness: 0.18, textureIdx: cmosTex });
  const matRGB = b.addMaterial({ name: 'IOAccent', color: [0.46, 0.32, 1.0], metallic: 0.1, roughness: 0.2, emissive: [0.44, 0.28, 0.95] });

  // Main ATX PCB (2.3 wide X, 2.75 tall Z)
  b.addPart(createBevelBox(2.30, 0.06, 2.75, 0.01), matPCB, 'ATXBoard');

  // Central-Upper CPU Socket + Silver Retention Frame + Lever
  const socketBase = transformGeom(createBox(0.54, 0.05, 0.54), { translate: [-0.14, 0.055, -0.45] });
  b.addPart(socketBase, matBlack, 'CPUSocketBase');
  const ilmFrame = transformGeom(createBevelBox(0.58, 0.03, 0.58, 0.008), { translate: [-0.14, 0.09, -0.45] });
  const lever = transformGeom(createCylinder(0.012, 0.012, 0.56, 12), { translate: [0.20, 0.08, -0.45], rotate: [Math.PI / 2, 0, 0] });
  b.addPart(mergeGeoms([ilmFrame, lever]), matSilver, 'CPUSocketILM');

  // 4 Vertical DIMM RAM Slots (to right of CPU)
  const ramSlots = [];
  for (let i = 0; i < 4; i++) {
    const x = 0.38 + i * 0.11;
    ramSlots.push(transformGeom(createBox(0.055, 0.10, 1.05), { translate: [x, 0.08, -0.45] }));
  }
  b.addPart(mergeGeoms(ramSlots), matBlack, 'DIMMSlots');

  // VRM Heatsinks (top & left of CPU) + Rear IO Shroud
  const vrmTop = transformGeom(createBevelBox(0.74, 0.24, 0.22, 0.025), { translate: [-0.14, 0.15, -1.04] });
  const vrmLeft = transformGeom(createBevelBox(0.28, 0.28, 0.85, 0.025), { translate: [-0.74, 0.17, -0.48] });
  const ioShroud = transformGeom(createBevelBox(0.26, 0.36, 1.25, 0.03), { translate: [-1.01, 0.21, -0.68] });
  const chipsetHS = transformGeom(createBevelBox(0.68, 0.12, 0.62, 0.025), { translate: [0.55, 0.09, 0.72] });
  const m2HS = transformGeom(createBevelBox(0.84, 0.06, 0.22, 0.015), { translate: [-0.28, 0.06, 0.18] });
  b.addPart(mergeGeoms([vrmTop, vrmLeft, ioShroud, chipsetHS, m2HS]), matAlu, 'BoardHeatsinks');

  // Glowing accent strip on I/O shroud & Chipset
  const ioGlow = transformGeom(createBox(0.04, 0.03, 0.90), { translate: [-1.01, 0.39, -0.68] });
  const chipGlow = transformGeom(createBox(0.45, 0.02, 0.04), { translate: [0.55, 0.15, 0.72] });
  b.addPart(mergeGeoms([ioGlow, chipGlow]), matRGB, 'BoardAccents');

  // VRM Chokes + Capacitors around CPU
  const chokes = [];
  for (let i = 0; i < 6; i++) {
    chokes.push(transformGeom(createBevelBox(0.09, 0.08, 0.09, 0.01), { translate: [-0.52, 0.07, -0.78 + i * 0.12] }));
  }
  b.addPart(mergeGeoms(chokes), matBlack, 'VRMChokes');

  // Armored PCIe x16 Slots + PCIe x1 Slot
  const pcieArmor = [
    transformGeom(createBox(1.02, 0.09, 0.10), { translate: [-0.42, 0.075, 0.42] }),
    transformGeom(createBox(1.02, 0.09, 0.10), { translate: [-0.42, 0.075, 0.88] }),
  ];
  b.addPart(mergeGeoms(pcieArmor), matSilver, 'PCIeArmorSlots');
  b.addPart(transformGeom(createBox(0.32, 0.08, 0.08), { translate: [-0.77, 0.07, 0.65] }), matBlack, 'PCIeX1Slot');

  // CMOS Battery + Holder
  b.addPart(transformGeom(createHollowCylinder(0.15, 0.12, 0.05, 24), { translate: [-0.22, 0.055, 0.65] }), matBlack, 'CMOSHolder');
  b.addPart(transformGeom(createCylinder(0.12, 0.12, 0.035, 24), { translate: [-0.22, 0.055, 0.65] }), matCMOS, 'CMOSBattery');

  // 24-pin ATX Power Connector + 4 SATA Ports on right edge
  const atx24 = transformGeom(createBox(0.14, 0.14, 0.56), { translate: [1.02, 0.10, -0.36] });
  const satas = [
    transformGeom(createBox(0.16, 0.11, 0.18), { translate: [1.02, 0.085, 0.52] }),
    transformGeom(createBox(0.16, 0.11, 0.18), { translate: [1.02, 0.085, 0.76] }),
  ];
  b.addPart(mergeGeoms([atx24, ...satas]), matBlack, 'PowerAndSATAHeaders');

  // Gold audio capacitors at bottom-left
  const audioCaps = [];
  for (let i = 0; i < 5; i++) {
    audioCaps.push(transformGeom(createCylinder(0.038, 0.038, 0.11, 16), { translate: [-0.98, 0.085, 0.55 + i * 0.12] }));
  }
  b.addPart(mergeGeoms(audioCaps), matGold, 'AudioCaps');

  b.save(path.join(OUT_DIR, 'motherboard.glb'));
}

function buildSSD() {
  const b = new GLBBuilder('SSD');
  const pcbTex = b.addTexture(makePCBTexture(512, 128, [16, 19, 26], [32, 54, 84], [218, 178, 56]));
  const matPCB = b.addMaterial({ name: 'NVMePCB', color: [1, 1, 1], metallic: 0.15, roughness: 0.5, textureIdx: pcbTex });
  const matGold = b.addMaterial({ name: 'MKeyPins', color: [0.94, 0.75, 0.22], metallic: 0.96, roughness: 0.18 });
  const matNAND = b.addMaterial({ name: 'NANDFlash', color: [0.08, 0.09, 0.11], metallic: 0.15, roughness: 0.42 });
  const matCtrl = b.addMaterial({ name: 'ControllerIC', color: [0.76, 0.80, 0.86], metallic: 0.92, roughness: 0.20 });
  const matCopper = b.addMaterial({ name: 'CopperLabel', color: [0.78, 0.44, 0.22], metallic: 0.86, roughness: 0.28 });
  const matSMD = b.addMaterial({ name: 'SMDs', color: [0.58, 0.42, 0.22], metallic: 0.45, roughness: 0.35 });

  // Main M.2 2280 PCB (two segments so right end has semi-circular mounting notch feel)
  b.addPart(createBox(2.40, 0.055, 0.68), matPCB, 'M2PCB');

  // Gold M-Key Edge Connector Pins on -X end (short 4-pin block + main block with key notch gap)
  const pins = [];
  for (let i = 0; i < 4; i++) {
    pins.push(transformGeom(createBox(0.14, 0.065, 0.028), { translate: [-1.24, 0, -0.27 + i * 0.044] }));
  }
  for (let i = 0; i < 10; i++) {
    pins.push(transformGeom(createBox(0.14, 0.065, 0.028), { translate: [-1.24, 0, -0.05 + i * 0.039] }));
  }
  b.addPart(mergeGeoms(pins), matGold, 'MKeyContacts');

  // Semi-circular gold mounting ring on +X end
  b.addPart(transformGeom(createHollowCylinder(0.085, 0.048, 0.06, 20), { translate: [1.14, 0, 0] }), matGold, 'MountNotch');

  // Nickel-plated Controller IC
  b.addPart(transformGeom(createBevelBox(0.38, 0.05, 0.38, 0.008), { translate: [-0.68, 0.05, 0] }), matCtrl, 'ControllerChip');

  // DRAM Cache package
  b.addPart(transformGeom(createBevelBox(0.24, 0.042, 0.30, 0.006), { translate: [-0.28, 0.045, 0] }), matNAND, 'DRAMCache');

  // 2 Large BGA NAND Flash Memory Chips
  const nands = [
    transformGeom(createBevelBox(0.48, 0.05, 0.52, 0.01), { translate: [0.18, 0.05, 0] }),
    transformGeom(createBevelBox(0.48, 0.05, 0.52, 0.01), { translate: [0.74, 0.05, 0] }),
  ];
  b.addPart(mergeGeoms(nands), matNAND, 'NANDPackages');

  // Sleek copper graphene heatspreader foil band across center
  b.addPart(transformGeom(createBox(0.46, 0.008, 0.56), { translate: [0.46, 0.078, 0] }), matCopper, 'ThermalBand');

  // Tiny ceramic SMD capacitors along PCB edges
  const smds = [];
  for (let i = 0; i < 14; i++) {
    smds.push(transformGeom(createBox(0.04, 0.022, 0.025), { translate: [-0.95 + i * 0.14, 0.036, 0.29] }));
    smds.push(transformGeom(createBox(0.04, 0.022, 0.025), { translate: [-0.95 + i * 0.14, 0.036, -0.29] }));
  }
  b.addPart(mergeGeoms(smds), matSMD, 'SMDCapacitors');

  b.save(path.join(OUT_DIR, 'ssd.glb'));
}

function buildHDD() {
  const b = new GLBBuilder('HDD');
  const pcbTex = b.addTexture(makePCBTexture(256, 256, [12, 68, 42], [22, 108, 68]));

  const matCast = b.addMaterial({ name: 'CastBody', color: [0.16, 0.18, 0.23], metallic: 0.72, roughness: 0.42 });
  const matCover = b.addMaterial({ name: 'AluCover', color: [0.68, 0.72, 0.78], metallic: 0.88, roughness: 0.26 });
  const matPlatter = b.addMaterial({ name: 'MagneticPlatter', color: [0.88, 0.92, 0.97], metallic: 0.99, roughness: 0.06 });
  const matArm = b.addMaterial({ name: 'ActuatorArm', color: [0.78, 0.82, 0.88], metallic: 0.92, roughness: 0.20 });
  const matCopper = b.addMaterial({ name: 'VoiceCoil', color: [0.82, 0.46, 0.22], metallic: 0.92, roughness: 0.24 });
  const matPCB = b.addMaterial({ name: 'ControllerPCB', color: [1, 1, 1], metallic: 0.15, roughness: 0.55, textureIdx: pcbTex });
  const matDark = b.addMaterial({ name: 'BlackConnectors', color: [0.08, 0.09, 0.11], metallic: 0.1, roughness: 0.5 });
  const matGold = b.addMaterial({ name: 'GoldPins', color: [0.94, 0.75, 0.22], metallic: 0.95, roughness: 0.2 });

  // Lower cast-aluminum drive enclosure with recessed platter well
  b.addPart(transformGeom(createBevelBox(1.85, 0.30, 2.58, 0.025), { translate: [0, 0, 0] }), matCast, 'CastChassis');

  // Top metallic bezel rim around showcase window
  const rimFront = transformGeom(createBevelBox(1.85, 0.08, 0.32, 0.015), { translate: [0, 0.18, -1.12] });
  const rimBack = transformGeom(createBevelBox(1.85, 0.08, 0.54, 0.015), { translate: [0, 0.18, 1.01] });
  const rimLeft = transformGeom(createBevelBox(0.22, 0.08, 1.85, 0.015), { translate: [-0.81, 0.18, -0.05] });
  const rimRight = transformGeom(createBevelBox(0.22, 0.08, 1.85, 0.015), { translate: [0.81, 0.18, -0.05] });
  b.addPart(mergeGeoms([rimFront, rimBack, rimLeft, rimRight]), matCover, 'TopFrame');

  // Mirror-glossy magnetic platter + central spindle motor hub
  b.addPart(transformGeom(createCylinder(0.76, 0.76, 0.035, 48), { translate: [0, 0.155, -0.20] }), matPlatter, 'MagneticPlatter');
  b.addPart(transformGeom(createCylinder(0.22, 0.22, 0.07, 24), { translate: [0, 0.175, -0.20] }), matArm, 'SpindleHub');

  // Screw dots on spindle hub
  const screws = [];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    screws.push(transformGeom(createCylinder(0.022, 0.022, 0.02, 10), {
      translate: [Math.cos(a) * 0.14, 0.212, -0.20 + Math.sin(a) * 0.14],
    }));
  }
  b.addPart(mergeGeoms(screws), matCast, 'SpindleScrews');

  // Pivoting Read/Write Actuator Arm & Voice-Coil Motor
  const pivot = transformGeom(createCylinder(0.15, 0.15, 0.09, 24), { translate: [-0.52, 0.18, 0.78] });
  const arm = transformGeom(createBevelBox(0.11, 0.035, 0.88, 0.008), { translate: [-0.26, 0.20, 0.34], rotate: [0, 0.56, 0] });
  const headTip = transformGeom(createBox(0.05, 0.02, 0.22), { translate: [-0.04, 0.19, -0.04], rotate: [0, 0.56, 0] });
  b.addPart(mergeGeoms([pivot, arm, headTip]), matArm, 'ActuatorArm');
  b.addPart(transformGeom(createBevelBox(0.32, 0.06, 0.22, 0.01), { translate: [-0.60, 0.18, 0.96], rotate: [0, 0.4, 0] }), matCopper, 'VoiceCoil');

  // Underside green controller PCB
  b.addPart(transformGeom(createBox(1.48, 0.04, 1.38), { translate: [0, -0.16, 0.44] }), matPCB, 'UndersidePCB');

  // Rear SATA Data + Power connectors (+Z end)
  b.addPart(transformGeom(createBox(0.95, 0.10, 0.16), { translate: [-0.22, -0.08, 1.24] }), matDark, 'SATAPorts');
  b.addPart(transformGeom(createBox(0.86, 0.02, 0.12), { translate: [-0.22, -0.08, 1.26] }), matGold, 'SATAPins');

  b.save(path.join(OUT_DIR, 'hdd.glb'));
}

function buildPSU() {
  const b = new GLBBuilder('PSU');
  const chartTex = b.addTexture(makePSUChartTexture());

  const matBody = b.addMaterial({ name: 'PSUBody', color: [0.10, 0.11, 0.15], metallic: 0.45, roughness: 0.48 });
  const matGrille = b.addMaterial({ name: 'FanGrille', color: [0.22, 0.25, 0.32], metallic: 0.82, roughness: 0.32 });
  const matBlade = b.addMaterial({ name: 'FanBlade', color: [0.14, 0.15, 0.19], metallic: 0.2, roughness: 0.42 });
  const matChart = b.addMaterial({ name: 'RailChart', color: [1, 1, 1], metallic: 0.15, roughness: 0.4, textureIdx: chartTex });
  const matSwitch = b.addMaterial({ name: 'RedRocker', color: [0.85, 0.18, 0.22], metallic: 0.1, roughness: 0.35 });
  const matBrass = b.addMaterial({ name: 'ACProngs', color: [0.88, 0.78, 0.42], metallic: 0.92, roughness: 0.2 });

  // Main ATX steel housing
  b.addPart(createBevelBox(1.82, 1.05, 1.98, 0.028), matBody, 'SteelHousing');

  // Top cooling fan + circular wire grille rings
  const fanParts = makeFanAssembly(0.68, 7, matGrille, matBlade, matGrille);
  const grilleRings = [
    createTorus(0.68, 0.016, 36, 8),
    createTorus(0.50, 0.012, 32, 8),
    createTorus(0.32, 0.012, 24, 8),
    createBox(1.36, 0.018, 0.02),
    createBox(0.02, 0.018, 1.36),
  ].map((g) => transformGeom(g, { translate: [0, 0.535, 0] }));
  b.addPart(mergeGeoms(grilleRings), matGrille, 'TopGrille');
  b.addPart(mergeGeoms(fanParts.map((p) => transformGeom(p.geom, { translate: [0, 0.47, 0] }))), matBlade, 'InternalFan');

  // Side specification rail chart plate
  b.addPart(transformGeom(createBox(0.012, 0.66, 1.32), { translate: [0.912, 0, 0] }), matChart, 'SpecChart');

  // Rear AC Inlet + Power Rocker Switch (-Z face)
  b.addPart(transformGeom(createBevelBox(0.46, 0.32, 0.06, 0.01), { translate: [-0.42, -0.18, -0.99] }), matGrille, 'ACSocketFrame');
  const prongs = [
    transformGeom(createBox(0.03, 0.08, 0.08), { translate: [-0.50, -0.22, -0.98] }),
    transformGeom(createBox(0.03, 0.08, 0.08), { translate: [-0.34, -0.22, -0.98] }),
    transformGeom(createBox(0.03, 0.08, 0.08), { translate: [-0.42, -0.12, -0.98] }),
  ];
  b.addPart(mergeGeoms(prongs), matBrass, 'ACProngs');
  b.addPart(transformGeom(createBevelBox(0.20, 0.28, 0.08, 0.01), { translate: [0.35, -0.18, -1.00], rotate: [0.15, 0, 0] }), matSwitch, 'PowerSwitch');

  // Front modular socket bank (+Z face)
  const sockets = [];
  for (let row = 0; row < 2; row++) {
    for (let col = 0; col < 4; col++) {
      sockets.push(transformGeom(createBevelBox(0.28, 0.22, 0.06, 0.008), {
        translate: [-0.52 + col * 0.35, 0.18 - row * 0.34, 0.99],
      }));
    }
  }
  b.addPart(mergeGeoms(sockets), matGrille, 'ModularSockets');

  b.save(path.join(OUT_DIR, 'psu.glb'));
}

function buildPCIeSlot() {
  const b = new GLBBuilder('PCIeSlot');
  const pcbTex = b.addTexture(makePCBTexture(512, 256, [15, 20, 30], [34, 62, 96], [218, 178, 60]));

  const matPCB = b.addMaterial({ name: 'CutawayPCB', color: [1, 1, 1], metallic: 0.14, roughness: 0.55, textureIdx: pcbTex });
  const matSteel = b.addMaterial({ name: 'SteelArmor', color: [0.78, 0.82, 0.88], metallic: 0.94, roughness: 0.20 });
  const matPlastic = b.addMaterial({ name: 'SlotPlastic', color: [0.09, 0.10, 0.14], metallic: 0.12, roughness: 0.45 });
  const matLatch = b.addMaterial({ name: 'RetentionLatch', color: [0.22, 0.25, 0.32], metallic: 0.2, roughness: 0.38 });
  const matGold = b.addMaterial({ name: 'GoldContacts', color: [0.95, 0.76, 0.22], metallic: 0.96, roughness: 0.16 });

  // Cutaway motherboard PCB base
  b.addPart(createBevelBox(2.70, 0.09, 1.15, 0.012), matPCB, 'CutawayPCB');

  // Reinforced stainless-steel outer PCIe x16 armor shell (4 thin walls forming open trench)
  const wallF = transformGeom(createBevelBox(2.14, 0.22, 0.03, 0.006), { translate: [-0.10, 0.15, 0.085] });
  const wallB = transformGeom(createBevelBox(2.14, 0.22, 0.03, 0.006), { translate: [-0.10, 0.15, -0.085] });
  const wallL = transformGeom(createBevelBox(0.05, 0.22, 0.20, 0.006), { translate: [-1.15, 0.15, 0] });
  const wallR = transformGeom(createBevelBox(0.05, 0.22, 0.20, 0.006), { translate: [0.95, 0.15, 0] });
  b.addPart(mergeGeoms([wallF, wallB, wallL, wallR]), matSteel, 'SteelArmor');

  // Inner molded plastic slot walls & iconic off-center dividing key bridge
  const innerF = transformGeom(createBox(2.06, 0.20, 0.025), { translate: [-0.10, 0.145, 0.056] });
  const innerB = transformGeom(createBox(2.06, 0.20, 0.025), { translate: [-0.10, 0.145, -0.056] });
  const keyBridge = transformGeom(createBox(0.06, 0.21, 0.14), { translate: [-0.72, 0.15, 0] });
  b.addPart(mergeGeoms([innerF, innerB, keyBridge]), matPlastic, 'SlotChannel');

  // Hinged retention latch clip on +X end
  const latchBase = transformGeom(createBevelBox(0.24, 0.24, 0.22, 0.015), { translate: [1.08, 0.16, 0] });
  const latchWing = transformGeom(createBevelBox(0.18, 0.09, 0.26, 0.012), { translate: [1.14, 0.29, 0], rotate: [0, 0, -0.35] });
  b.addPart(mergeGeoms([latchBase, latchWing]), matLatch, 'RetentionClip');

  // Internal gold spring contact pins inside the channel + underside solder pins
  const pins = [];
  for (let i = 0; i < 38; i++) {
    const x = -1.06 + i * 0.053;
    if (Math.abs(x + 0.72) < 0.045) continue;
    pins.push(transformGeom(createBox(0.022, 0.16, 0.014), { translate: [x, 0.14, 0.026] }));
    pins.push(transformGeom(createBox(0.022, 0.16, 0.014), { translate: [x, 0.14, -0.026] }));
    pins.push(transformGeom(createBox(0.018, 0.05, 0.018), { translate: [x, -0.065, 0.03] }));
    pins.push(transformGeom(createBox(0.018, 0.05, 0.018), { translate: [x, -0.065, -0.03] }));
  }
  b.addPart(mergeGeoms(pins), matGold, 'GoldContacts');

  b.save(path.join(OUT_DIR, 'pcie_slot.glb'));
}

function buildCMOSBattery() {
  const b = new GLBBuilder('CMOSBattery');
  const pcbTex = b.addTexture(makePCBTexture(256, 256, [15, 20, 30], [32, 62, 92], [218, 178, 60]));
  const coinTex = b.addTexture(makeCMOSTexture());

  const matPCB = b.addMaterial({ name: 'CutawayPCB', color: [1, 1, 1], metallic: 0.14, roughness: 0.55, textureIdx: pcbTex });
  const matHolder = b.addMaterial({ name: 'SocketHolder', color: [0.08, 0.09, 0.12], metallic: 0.12, roughness: 0.45 });
  const matCoin = b.addMaterial({ name: 'LithiumCell', color: [1, 1, 1], metallic: 0.94, roughness: 0.16, textureIdx: coinTex });
  const matClip = b.addMaterial({ name: 'SpringClip', color: [0.82, 0.86, 0.90], metallic: 0.96, roughness: 0.18 });
  const matGold = b.addMaterial({ name: 'HeaderPins', color: [0.94, 0.75, 0.22], metallic: 0.95, roughness: 0.2 });

  // Cutaway PCB
  b.addPart(createBevelBox(1.85, 0.09, 1.85, 0.014), matPCB, 'CutawayPCB');

  // Circular battery socket tray & rim
  b.addPart(transformGeom(createHollowCylinder(0.58, 0.48, 0.18, 40), { translate: [0, 0.13, 0] }), matHolder, 'SocketRim');
  b.addPart(transformGeom(createCylinder(0.52, 0.52, 0.05, 36), { translate: [0, 0.06, 0] }), matHolder, 'SocketBase');
  b.addPart(transformGeom(createBevelBox(0.24, 0.20, 0.34, 0.012), { translate: [-0.56, 0.14, 0] }), matHolder, 'EjectLatchHousing');

  // Stainless steel coin cell battery inside
  b.addPart(transformGeom(createCylinder(0.45, 0.45, 0.11, 40), { translate: [0, 0.145, 0] }), matCoin, 'CoinCell');

  // Spring-steel negative/positive contact clip arching over one edge
  const clipTop = transformGeom(createBox(0.28, 0.02, 0.16), { translate: [-0.34, 0.215, 0] });
  const clipSide = transformGeom(createBox(0.03, 0.12, 0.16), { translate: [-0.47, 0.165, 0] });
  b.addPart(mergeGeoms([clipTop, clipSide]), matClip, 'RetentionSpring');

  // Nearby 2-pin reset jumper header + cylindrical RTC crystal oscillator
  const jumperBase = transformGeom(createBox(0.18, 0.06, 0.10), { translate: [0.64, 0.07, 0.56] });
  b.addPart(jumperBase, matHolder, 'JumperBase');
  const pins = [
    transformGeom(createCylinder(0.018, 0.018, 0.18, 10), { translate: [0.60, 0.14, 0.56] }),
    transformGeom(createCylinder(0.018, 0.018, 0.18, 10), { translate: [0.68, 0.14, 0.56] }),
  ];
  b.addPart(mergeGeoms(pins), matGold, 'JumperPins');
  b.addPart(transformGeom(createCylinder(0.055, 0.055, 0.26, 16), { translate: [0.64, 0.10, -0.45], rotate: [Math.PI / 2, 0, 0] }), matClip, 'RTCCrystal');

  b.save(path.join(OUT_DIR, 'cmos_battery.glb'));
}

function buildVRM() {
  const b = new GLBBuilder('VRM');
  const pcbTex = b.addTexture(makePCBTexture(512, 384, [15, 20, 30], [32, 62, 92], [218, 178, 60]));

  const matPCB = b.addMaterial({ name: 'CutawayPCB', color: [1, 1, 1], metallic: 0.14, roughness: 0.55, textureIdx: pcbTex });
  const matChoke = b.addMaterial({ name: 'FerriteChoke', color: [0.22, 0.24, 0.29], metallic: 0.35, roughness: 0.62 });
  const matCap = b.addMaterial({ name: 'SolidCap', color: [0.76, 0.80, 0.86], metallic: 0.92, roughness: 0.20 });
  const matCapBand = b.addMaterial({ name: 'CapBand', color: [0.46, 0.24, 0.92], metallic: 0.2, roughness: 0.35 });
  const matMOSFET = b.addMaterial({ name: 'MOSFET', color: [0.06, 0.07, 0.09], metallic: 0.15, roughness: 0.4 });
  const matHeatsink = b.addMaterial({ name: 'CutawayHeatsink', color: [0.30, 0.34, 0.44], metallic: 0.86, roughness: 0.26 });

  // Cutaway motherboard PCB section
  b.addPart(createBevelBox(2.40, 0.09, 1.75, 0.014), matPCB, 'CutawayPCB');

  // Row of 6 Ferrite-Core Choke Inductors
  const chokes = [];
  for (let i = 0; i < 6; i++) {
    const x = -0.82 + i * 0.33;
    chokes.push(transformGeom(createBevelBox(0.24, 0.21, 0.24, 0.022), { translate: [x, 0.15, 0.02] }));
  }
  b.addPart(mergeGeoms(chokes), matChoke, 'FerriteChokes');

  // Row of 6 Black QFN MOSFET power stages behind chokes
  const mosfets = [];
  for (let i = 0; i < 6; i++) {
    const x = -0.82 + i * 0.33;
    mosfets.push(transformGeom(createBox(0.18, 0.045, 0.18), { translate: [x, 0.065, -0.34] }));
  }
  b.addPart(mergeGeoms(mosfets), matMOSFET, 'MOSFETStages');

  // Row of 7 Cylindrical Solid-State Capacitors in front of chokes
  const caps = [], bands = [];
  for (let i = 0; i < 7; i++) {
    const x = -0.96 + i * 0.32;
    caps.push(transformGeom(createCylinder(0.085, 0.085, 0.24, 20), { translate: [x, 0.165, 0.46] }));
    bands.push(transformGeom(createCylinder(0.088, 0.088, 0.05, 20), { translate: [x, 0.25, 0.46] }));
  }
  b.addPart(mergeGeoms(caps), matCap, 'SolidCapacitors');
  b.addPart(mergeGeoms(bands), matCapBand, 'CapacitorMarkers');

  // Partial cutaway finned aluminum heatsink covering only the left 3 MOSFETs so all parts are inspectable
  const hsBase = transformGeom(createBevelBox(0.95, 0.16, 0.38, 0.02), { translate: [-0.55, 0.18, -0.52] });
  const hsFins = [];
  for (let i = 0; i < 5; i++) {
    hsFins.push(transformGeom(createBevelBox(0.95, 0.18, 0.04, 0.008), { translate: [-0.55, 0.32, -0.68 + i * 0.08] }));
  }
  b.addPart(mergeGeoms([hsBase, ...hsFins]), matHeatsink, 'PartialHeatsink');

  b.save(path.join(OUT_DIR, 'vrm.glb'));
}

function buildSATAConnector() {
  const b = new GLBBuilder('SATAConnector');
  const pcbTex = b.addTexture(makePCBTexture(256, 256, [15, 20, 30], [32, 64, 96], [218, 178, 60]));

  const matPCB = b.addMaterial({ name: 'CutawayPCB', color: [1, 1, 1], metallic: 0.14, roughness: 0.55, textureIdx: pcbTex });
  const matHousing = b.addMaterial({ name: 'SATAHousing', color: [0.10, 0.11, 0.15], metallic: 0.15, roughness: 0.42 });
  const matGold = b.addMaterial({ name: 'GoldPins', color: [0.95, 0.76, 0.22], metallic: 0.96, roughness: 0.16 });
  const matSMD = b.addMaterial({ name: 'CouplingCaps', color: [0.62, 0.44, 0.22], metallic: 0.4, roughness: 0.38 });

  // Cutaway PCB
  b.addPart(createBevelBox(1.85, 0.09, 1.45, 0.014), matPCB, 'CutawayPCB');

  // Build 2 side-by-side 7-pin SATA III Connectors facing +Z with unmistakable L-shaped key tongue!
  const housings = [], pins = [];
  [-0.42, 0.42].forEach((cx) => {
    // Outer shroud walls (top, bottom, left, right, back) leaving front (+Z) open for inspection
    housings.push(transformGeom(createBox(0.62, 0.045, 0.48), { translate: [cx, 0.28, 0.32] })); // top
    housings.push(transformGeom(createBox(0.62, 0.045, 0.48), { translate: [cx, 0.065, 0.32] })); // bottom
    housings.push(transformGeom(createBox(0.045, 0.26, 0.48), { translate: [cx - 0.288, 0.17, 0.32] })); // left
    housings.push(transformGeom(createBox(0.045, 0.26, 0.48), { translate: [cx + 0.288, 0.17, 0.32] })); // right
    housings.push(transformGeom(createBox(0.62, 0.26, 0.06), { translate: [cx, 0.17, 0.10] })); // back

    // Iconic L-shaped key tongue inside the cavity
    housings.push(transformGeom(createBox(0.42, 0.036, 0.36), { translate: [cx - 0.02, 0.165, 0.32] }));
    housings.push(transformGeom(createBox(0.036, 0.085, 0.36), { translate: [cx - 0.21, 0.195, 0.32] }));

    // 7 distinct flat gold contact pins along the L-tongue
    for (let p = 0; p < 7; p++) {
      pins.push(transformGeom(createBox(0.028, 0.015, 0.30), {
        translate: [cx - 0.15 + p * 0.052, 0.188, 0.34],
      }));
    }
  });
  b.addPart(mergeGeoms(housings), matHousing, 'SATAHousings');
  b.addPart(mergeGeoms(pins), matGold, 'SATAGoldPins');

  // Coupling SMD capacitors behind ports
  const caps = [];
  for (let i = 0; i < 8; i++) {
    caps.push(transformGeom(createBox(0.05, 0.03, 0.08), { translate: [-0.62 + i * 0.18, 0.06, -0.18] }));
  }
  b.addPart(mergeGeoms(caps), matSMD, 'CouplingCaps');

  b.save(path.join(OUT_DIR, 'sata_connector.glb'));
}

function buildM2Slot() {
  const b = new GLBBuilder('M2Slot');
  const pcbTex = b.addTexture(makeM2SilkscreenTexture());

  const matPCB = b.addMaterial({ name: 'M2ZonePCB', color: [1, 1, 1], metallic: 0.14, roughness: 0.55, textureIdx: pcbTex });
  const matSocket = b.addMaterial({ name: 'NGFFSocket', color: [0.09, 0.10, 0.14], metallic: 0.15, roughness: 0.42 });
  const matShield = b.addMaterial({ name: 'SocketShield', color: [0.76, 0.80, 0.86], metallic: 0.92, roughness: 0.22 });
  const matGold = b.addMaterial({ name: 'GoldPins', color: [0.95, 0.76, 0.22], metallic: 0.96, roughness: 0.18 });
  const matBrass = b.addMaterial({ name: 'HexStandoff', color: [0.84, 0.68, 0.28], metallic: 0.92, roughness: 0.24 });

  // Cutaway PCB with 2242/2260/2280 silkscreen mounting rings
  b.addPart(createBevelBox(2.65, 0.09, 1.15, 0.014), matPCB, 'CutawayPCB');

  // Low-profile horizontal M.2 connector housing at -X end (x = -1.04)
  const topLip = transformGeom(createBevelBox(0.24, 0.04, 0.78, 0.008), { translate: [-1.04, 0.175, 0] });
  const botLip = transformGeom(createBox(0.24, 0.04, 0.78), { translate: [-1.04, 0.065, 0] });
  const backWall = transformGeom(createBevelBox(0.10, 0.15, 0.78, 0.008), { translate: [-1.12, 0.12, 0] });
  const endL = transformGeom(createBox(0.24, 0.15, 0.05), { translate: [-1.04, 0.12, -0.365] });
  const endR = transformGeom(createBox(0.24, 0.15, 0.05), { translate: [-1.04, 0.12, 0.365] });
  // M-key offset plastic divider key inside the horizontal slot
  const mKey = transformGeom(createBox(0.18, 0.08, 0.042), { translate: [-1.03, 0.12, -0.17] });
  b.addPart(mergeGeoms([topLip, botLip, backWall, endL, endR, mKey]), matSocket, 'M2ConnectorSocket');

  // Metallic retention tabs on socket flanks
  const tabs = [
    transformGeom(createBox(0.18, 0.10, 0.06), { translate: [-1.04, 0.10, -0.40] }),
    transformGeom(createBox(0.18, 0.10, 0.06), { translate: [-1.04, 0.10, 0.40] }),
  ];
  b.addPart(mergeGeoms(tabs), matShield, 'SocketTabs');

  // Gold spring pins visible inside the horizontal M.2 mouth
  const pins = [];
  for (let i = 0; i < 14; i++) {
    const z = -0.30 + i * 0.046;
    if (Math.abs(z + 0.17) < 0.03) continue;
    pins.push(transformGeom(createBox(0.14, 0.015, 0.022), { translate: [-1.00, 0.105, z] }));
    pins.push(transformGeom(createBox(0.14, 0.015, 0.022), { translate: [-1.00, 0.135, z] }));
  }
  b.addPart(mergeGeoms(pins), matGold, 'M2SocketPins');

  // Brass hexagonal mounting standoff + silver screw at 2280 position (+X end)
  b.addPart(transformGeom(createCylinder(0.068, 0.068, 0.12, 6), { translate: [0.98, 0.10, 0] }), matBrass, 'HexStandoff');
  b.addPart(transformGeom(createCylinder(0.082, 0.072, 0.026, 20), { translate: [0.98, 0.172, 0] }), matShield, 'RetainingScrew');

  b.save(path.join(OUT_DIR, 'm2_slot.glb'));
}

// ============================================================================
// Execute All Builders
// ============================================================================

const builders = [
  ['ram', buildRAM],
  ['cpu', buildCPU],
  ['mouse', buildMouse],
  ['keyboard', buildKeyboard],
  ['monitor', buildMonitor],
  ['gpu', buildGPU],
  ['motherboard', buildMotherboard],
  ['ssd', buildSSD],
  ['hdd', buildHDD],
  ['psu', buildPSU],
  ['pcie_slot', buildPCIeSlot],
  ['cmos_battery', buildCMOSBattery],
  ['vrm', buildVRM],
  ['sata_connector', buildSATAConnector],
  ['m2_slot', buildM2Slot],
];

for (const [name, fn] of builders) {
  fn();
  console.log(`Generated ${name}.glb`);
}
console.log(`All ${builders.length} GLB hardware models generated in ${OUT_DIR}`);
