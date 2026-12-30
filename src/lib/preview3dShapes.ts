import * as THREE from "three";
import {
  FINISH_SPECS,
  type Finish3DId,
  type Shape3DId,
} from "./preview3dConfig";
import type { ProceduralSurfaceTextures } from "./preview3dTextures";

export interface ShapeMaterialBundle {
  primary: THREE.MeshPhysicalMaterial;
  secondary: THREE.MeshPhysicalMaterial;
  accent: THREE.MeshStandardMaterial;
  plinth: THREE.MeshStandardMaterial;
  mediaPrimary: THREE.MeshPhysicalMaterial;
  mediaNeighborA: THREE.MeshPhysicalMaterial;
  mediaNeighborB: THREE.MeshPhysicalMaterial;
  dispose: () => void;
}

export interface BuiltSculpture {
  group: THREE.Group;
  kineticPivot: THREE.Group;
  counterParts: THREE.Object3D[];
  explodableParts: Array<{
    object: THREE.Object3D;
    basePos: THREE.Vector3;
    explodeOffset: THREE.Vector3;
  }>;
  disposeGeometries: () => void;
}

export function createShapeMaterialBundle(
  finishId: Finish3DId,
  textures: ProceduralSurfaceTextures
): ShapeMaterialBundle {
  const spec = FINISH_SPECS[finishId];

  const primary = new THREE.MeshPhysicalMaterial({
    color: spec.primary.color,
    roughness: spec.primary.roughness,
    metalness: spec.primary.metalness,
    clearcoat: spec.primary.clearcoat,
    clearcoatRoughness: spec.primary.clearcoatRoughness,
    anisotropy: spec.primary.anisotropy,
    envMapIntensity: spec.primary.envMapIntensity,
  });

  const secondary = new THREE.MeshPhysicalMaterial({
    color: spec.secondary.color,
    roughness: spec.secondary.roughness,
    metalness: spec.secondary.metalness,
    clearcoat: spec.secondary.clearcoat,
    clearcoatRoughness: 0.25,
    anisotropy: spec.secondary.anisotropy,
    anisotropyRotation: Math.PI / 4,
    bumpMap: textures.brushedBump,
    bumpScale: 0.012,
    roughnessMap: textures.brushedRoughness,
    envMapIntensity: 1.35,
  });

  const accent = new THREE.MeshStandardMaterial({
    color: spec.accent.color,
    roughness: spec.accent.roughness,
    metalness: spec.accent.metalness,
    bumpMap: textures.brushedBump,
    bumpScale: 0.006,
    envMapIntensity: 1.5,
  });

  const plinth = new THREE.MeshStandardMaterial({
    color: spec.plinth.color,
    roughness: spec.plinth.roughness,
    metalness: spec.plinth.metalness,
    bumpMap: textures.plinthBump,
    bumpScale: 0.018,
    envMapIntensity: 0.65,
  });

  // Always keep color 0xffffff on textured media materials so textures never darken
  const mediaPrimary = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    map: textures.fallbackArtwork,
    roughness: 0.16,
    metalness: 0.04,
    clearcoat: 0.78,
    clearcoatRoughness: 0.09,
    envMapIntensity: 0.9,
    side: THREE.FrontSide,
  });

  const mediaNeighborA = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    map: textures.fallbackArtwork,
    roughness: 0.24,
    metalness: 0.04,
    clearcoat: 0.55,
    clearcoatRoughness: 0.14,
    envMapIntensity: 0.75,
    side: THREE.FrontSide,
  });

  const mediaNeighborB = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    map: textures.fallbackArtwork,
    roughness: 0.24,
    metalness: 0.04,
    clearcoat: 0.55,
    clearcoatRoughness: 0.14,
    envMapIntensity: 0.75,
    side: THREE.FrontSide,
  });

  return {
    primary,
    secondary,
    accent,
    plinth,
    mediaPrimary,
    mediaNeighborA,
    mediaNeighborB,
    dispose: () => {
      primary.dispose();
      secondary.dispose();
      accent.dispose();
      plinth.dispose();
      mediaPrimary.dispose();
      mediaNeighborA.dispose();
      mediaNeighborB.dispose();
    },
  };
}

export function applyFinishToMaterialBundle(
  bundle: ShapeMaterialBundle,
  finishId: Finish3DId
): void {
  const spec = FINISH_SPECS[finishId];

  bundle.primary.color.setHex(spec.primary.color);
  bundle.primary.roughness = spec.primary.roughness;
  bundle.primary.metalness = spec.primary.metalness;
  bundle.primary.clearcoat = spec.primary.clearcoat;
  bundle.primary.clearcoatRoughness = spec.primary.clearcoatRoughness;
  bundle.primary.anisotropy = spec.primary.anisotropy;
  bundle.primary.envMapIntensity = spec.primary.envMapIntensity;

  bundle.secondary.color.setHex(spec.secondary.color);
  bundle.secondary.roughness = spec.secondary.roughness;
  bundle.secondary.metalness = spec.secondary.metalness;
  bundle.secondary.clearcoat = spec.secondary.clearcoat;
  bundle.secondary.anisotropy = spec.secondary.anisotropy;

  bundle.accent.color.setHex(spec.accent.color);
  bundle.accent.roughness = spec.accent.roughness;
  bundle.accent.metalness = spec.accent.metalness;

  bundle.plinth.color.setHex(spec.plinth.color);
  bundle.plinth.roughness = spec.plinth.roughness;
  bundle.plinth.metalness = spec.plinth.metalness;
}

function registerPart(
  list: BuiltSculpture["explodableParts"],
  object: THREE.Object3D,
  explodeOffset: [number, number, number]
): void {
  list.push({
    object,
    basePos: object.position.clone(),
    explodeOffset: new THREE.Vector3(...explodeOffset),
  });
}

function createSteppedPlinthGeometry(radiusBottom: number, radiusTop: number, height: number): THREE.LatheGeometry {
  const pts = [
    new THREE.Vector2(0.001, 0),
    new THREE.Vector2(radiusBottom, 0),
    new THREE.Vector2(radiusBottom, height * 0.42),
    new THREE.Vector2(radiusBottom * 0.94, height * 0.56),
    new THREE.Vector2(radiusTop, height * 0.62),
    new THREE.Vector2(radiusTop, height * 0.92),
    new THREE.Vector2(radiusTop * 0.94, height),
    new THREE.Vector2(0.001, height),
  ];
  const geo = new THREE.LatheGeometry(pts, 48);
  geo.computeVertexNormals();
  return geo;
}

function createRoundedRectShape(width: number, height: number, radius: number): THREE.Shape {
  const s = new THREE.Shape();
  const hw = width / 2;
  const hh = height / 2;
  const r = Math.min(radius, hw, hh);
  s.moveTo(-hw + r, -hh);
  s.lineTo(hw - r, -hh);
  s.quadraticCurveTo(hw, -hh, hw, -hh + r);
  s.lineTo(hw, hh - r);
  s.quadraticCurveTo(hw, hh, hw - r, hh);
  s.lineTo(-hw + r, hh);
  s.quadraticCurveTo(-hw, hh, -hw, hh - r);
  s.lineTo(-hw, -hh + r);
  s.quadraticCurveTo(-hw, -hh, -hw + r, -hh);
  return s;
}

function createCurvedDisplayPlane(
  width: number,
  height: number,
  curveDepth: number,
  segX = 28,
  segY = 18
): THREE.BufferGeometry {
  const geo = new THREE.PlaneGeometry(width, height, segX, segY);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const nx = x / (width * 0.5);
    const z = (1 - nx * nx) * curveDepth;
    pos.setZ(i, z);
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

function createConvexLensDome(
  radius: number,
  scaleX: number,
  scaleY: number,
  domeDepth: number,
  radialSegments = 56,
  rings = 22
): THREE.BufferGeometry {
  // Smooth multi-ring spherical cap facing +Z with clean distortion-free planar UVs
  const geo = new THREE.SphereGeometry(
    radius,
    radialSegments,
    rings,
    0,
    Math.PI * 2,
    0,
    Math.PI * 0.46
  );
  geo.rotateX(Math.PI / 2);
  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;
  const maxR = radius * Math.sin(Math.PI * 0.46);
  const minZ = radius * Math.cos(Math.PI * 0.46);
  const zSpan = Math.max(0.001, radius - minZ);

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const normZ = Math.max(0, (z - minZ) / zSpan);
    pos.setXYZ(i, (x / maxR) * radius * scaleX, (y / maxR) * radius * scaleY, normZ * domeDepth);
    uv.setXY(i, x / (maxR * 2) + 0.5, y / (maxR * 2) + 0.5);
  }
  pos.needsUpdate = true;
  uv.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

/**
 * Shape 1: Obsidian Loop (Hero sculptural form directly inspired by the user's attached image)
 * 6 composite parts:
 *  1. Sculpted asymmetric glossy obsidian outer arch loop (TubeGeometry)
 *  2. Smooth sculpted inner ovoid lens displaying the active Folio visual (multi-ring convex dome)
 *  3. Precision-machined anodized bezel rim framing the ovoid lens
 *  4. Floating slender secondary titanium counter-arc
 *  5. Machined brass accent suspension collar + ring
 *  6. Weighted matte charcoal stepped pedestal resting flush at y = 0
 */
function buildObsidianLoop(
  materials: ShapeMaterialBundle,
  geometries: THREE.BufferGeometry[]
): BuiltSculpture {
  const group = new THREE.Group();
  const kineticPivot = new THREE.Group();
  kineticPivot.position.set(0, 1.52, 0);
  group.add(kineticPivot);

  const explodableParts: BuiltSculpture["explodableParts"] = [];
  const counterParts: THREE.Object3D[] = [];

  // 1. Stepped gallery plinth flush at y = 0
  const plinthGeo = createSteppedPlinthGeometry(1.18, 0.92, 0.18);
  geometries.push(plinthGeo);
  const plinthMesh = new THREE.Mesh(plinthGeo, materials.plinth);
  plinthMesh.castShadow = true;
  plinthMesh.receiveShadow = true;
  group.add(plinthMesh);
  registerPart(explodableParts, plinthMesh, [0, -0.18, 0]);

  // 2. Machined brass collar inset on top of plinth
  const collarGeo = new THREE.TorusGeometry(0.68, 0.022, 16, 64);
  collarGeo.rotateX(Math.PI / 2);
  geometries.push(collarGeo);
  const collarMesh = new THREE.Mesh(collarGeo, materials.accent);
  collarMesh.position.set(0, 0.195, 0);
  collarMesh.castShadow = true;
  group.add(collarMesh);
  registerPart(explodableParts, collarMesh, [0, -0.05, 0]);

  // 3. Swept asymmetric sculptural obsidian outer arch (echoing the user's dark sculptural loop)
  const loopPoints: THREE.Vector3[] = [];
  const segments = 40;
  for (let i = 0; i < segments; i++) {
    const a = (i / segments) * Math.PI * 2;
    const x = Math.cos(a) * 1.14 + Math.sin(a) * 0.28;
    const y = Math.sin(a) * 1.24 + Math.cos(a * 2) * 0.06;
    const z = Math.sin(a * 2 + 0.4) * 0.3;
    loopPoints.push(new THREE.Vector3(x, y, z));
  }
  const archCurve = new THREE.CatmullRomCurve3(loopPoints, true, "centripetal");
  const archGeo = new THREE.TubeGeometry(archCurve, 128, 0.245, 36, true);
  archGeo.scale(1.0, 1.04, 0.72);
  archGeo.computeVertexNormals();
  geometries.push(archGeo);

  const archMesh = new THREE.Mesh(archGeo, materials.primary);
  archMesh.rotation.z = -0.28;
  archMesh.rotation.y = 0.22;
  archMesh.castShadow = true;
  archMesh.receiveShadow = true;
  kineticPivot.add(archMesh);
  registerPart(explodableParts, archMesh, [0.42, 0.32, -0.35]);

  // 4. Sculpted inner ovoid backing shell seated cleanly behind the front lens dome
  const ovoidBackGeo = new THREE.SphereGeometry(0.68, 48, 32);
  ovoidBackGeo.scale(0.86, 1.06, 0.32);
  geometries.push(ovoidBackGeo);
  const ovoidBack = new THREE.Mesh(ovoidBackGeo, materials.primary);
  ovoidBack.position.set(-0.1, -0.14, -0.08);
  ovoidBack.rotation.z = -0.16;
  ovoidBack.castShadow = true;
  ovoidBack.receiveShadow = true;
  kineticPivot.add(ovoidBack);
  registerPart(explodableParts, ovoidBack, [-0.32, -0.12, -0.34]);

  // Smooth multi-ring convex oval display lens sitting cleanly in front (zero intersection)
  const lensFrontGeo = createConvexLensDome(0.665, 0.85, 1.05, 0.22, 56, 22);
  geometries.push(lensFrontGeo);

  const lensFront = new THREE.Mesh(lensFrontGeo, materials.mediaPrimary);
  lensFront.position.set(-0.1, -0.14, 0.055);
  lensFront.rotation.z = -0.16;
  lensFront.castShadow = true;
  kineticPivot.add(lensFront);
  registerPart(explodableParts, lensFront, [-0.14, 0.04, 0.55]);

  // 5. Machined anodized metallic bezel collar framing the ovoid lens
  const bezelGeo = new THREE.TorusGeometry(0.675, 0.036, 20, 72);
  bezelGeo.scale(0.86, 1.06, 0.85);
  geometries.push(bezelGeo);
  const bezelMesh = new THREE.Mesh(bezelGeo, materials.secondary);
  bezelMesh.position.set(-0.1, -0.14, 0.055);
  bezelMesh.rotation.z = -0.16;
  bezelMesh.castShadow = true;
  kineticPivot.add(bezelMesh);
  registerPart(explodableParts, bezelMesh, [-0.18, 0.06, 0.34]);

  // 6. Slender floating orbital counter-arc ribbon
  const counterArcPts: THREE.Vector3[] = [];
  for (let i = 0; i <= 24; i++) {
    const a = -0.55 + (i / 24) * Math.PI * 1.35;
    counterArcPts.push(
      new THREE.Vector3(Math.cos(a) * 1.46, Math.sin(a) * 0.72, Math.sin(a * 1.5) * 0.62)
    );
  }
  const counterGeo = new THREE.TubeGeometry(
    new THREE.CatmullRomCurve3(counterArcPts, false),
    48,
    0.026,
    12,
    false
  );
  geometries.push(counterGeo);
  const counterArc = new THREE.Mesh(counterGeo, materials.secondary);
  counterArc.rotation.x = 0.25;
  counterArc.castShadow = true;
  kineticPivot.add(counterArc);
  counterParts.push(counterArc);
  registerPart(explodableParts, counterArc, [0.58, -0.22, 0.42]);

  return {
    group,
    kineticPivot,
    counterParts,
    explodableParts,
    disposeGeometries: () => geometries.forEach((g) => g.dispose()),
  };
}

/**
 * Shape 2: Kinetic Monolith (8 parts)
 * Beveled architectural frame, curved gallery display screen, 4 corner machined clamps,
 * floating outer gimbal ring, and stepped pedestal.
 */
function buildKineticMonolith(
  materials: ShapeMaterialBundle,
  geometries: THREE.BufferGeometry[]
): BuiltSculpture {
  const group = new THREE.Group();
  const kineticPivot = new THREE.Group();
  kineticPivot.position.set(0, 1.5, 0);
  group.add(kineticPivot);

  const explodableParts: BuiltSculpture["explodableParts"] = [];
  const counterParts: THREE.Object3D[] = [];

  // Plinth flush at y = 0
  const plinthGeo = createSteppedPlinthGeometry(1.25, 0.98, 0.16);
  geometries.push(plinthGeo);
  const plinth = new THREE.Mesh(plinthGeo, materials.plinth);
  plinth.castShadow = true;
  plinth.receiveShadow = true;
  group.add(plinth);
  registerPart(explodableParts, plinth, [0, -0.18, 0]);

  // Support spine post anchored into plinth
  const spineGeo = new THREE.CylinderGeometry(0.055, 0.08, 0.42, 24);
  geometries.push(spineGeo);
  const spine = new THREE.Mesh(spineGeo, materials.secondary);
  spine.position.set(0, 0.34, -0.14);
  spine.castShadow = true;
  group.add(spine);
  registerPart(explodableParts, spine, [0, -0.1, -0.28]);

  // Beveled extruded monolith chassis
  const outerShape = createRoundedRectShape(2.1, 1.58, 0.18);
  const chassisGeo = new THREE.ExtrudeGeometry(outerShape, {
    depth: 0.18,
    bevelEnabled: true,
    bevelThickness: 0.045,
    bevelSize: 0.04,
    bevelSegments: 4,
    curveSegments: 16,
  });
  chassisGeo.center();
  geometries.push(chassisGeo);
  const chassis = new THREE.Mesh(chassisGeo, materials.primary);
  chassis.position.set(0, 0, -0.06);
  chassis.castShadow = true;
  chassis.receiveShadow = true;
  kineticPivot.add(chassis);
  registerPart(explodableParts, chassis, [0, 0, -0.45]);

  // Brushed metallic inner bezel frame (extruded shape with cutout hole)
  const bezelShape = createRoundedRectShape(1.94, 1.42, 0.12);
  const cutout = createRoundedRectShape(1.74, 1.22, 0.07);
  bezelShape.holes.push(cutout);
  const bezelGeo = new THREE.ExtrudeGeometry(bezelShape, {
    depth: 0.06,
    bevelEnabled: true,
    bevelThickness: 0.015,
    bevelSize: 0.015,
    bevelSegments: 3,
  });
  bezelGeo.center();
  geometries.push(bezelGeo);
  const bezel = new THREE.Mesh(bezelGeo, materials.secondary);
  bezel.position.set(0, 0, 0.1);
  bezel.castShadow = true;
  kineticPivot.add(bezel);
  registerPart(explodableParts, bezel, [0, 0.04, 0.25]);

  // Curved media display canvas
  const displayGeo = createCurvedDisplayPlane(1.72, 1.2, 0.075, 28, 16);
  geometries.push(displayGeo);
  const display = new THREE.Mesh(displayGeo, materials.mediaPrimary);
  display.position.set(0, 0, 0.095);
  kineticPivot.add(display);
  registerPart(explodableParts, display, [0, 0.06, 0.58]);

  // 4 Machined brass corner clamp lugs
  const lugPts = [
    new THREE.Vector2(0.001, 0),
    new THREE.Vector2(0.065, 0),
    new THREE.Vector2(0.065, 0.07),
    new THREE.Vector2(0.045, 0.1),
    new THREE.Vector2(0.001, 0.1),
  ];
  const lugGeo = new THREE.LatheGeometry(lugPts, 20);
  lugGeo.rotateX(Math.PI / 2);
  geometries.push(lugGeo);
  const lugOffsets: Array<[number, number]> = [
    [-0.94, 0.68],
    [0.94, 0.68],
    [-0.94, -0.68],
    [0.94, -0.68],
  ];
  for (const [lx, ly] of lugOffsets) {
    const lug = new THREE.Mesh(lugGeo, materials.accent);
    lug.position.set(lx, ly, 0.08);
    lug.castShadow = true;
    kineticPivot.add(lug);
    registerPart(explodableParts, lug, [lx * 0.45, ly * 0.45, 0.42]);
  }

  // Floating outer orbital gimbal halo
  const haloGeo = new THREE.TorusGeometry(1.48, 0.022, 16, 72);
  geometries.push(haloGeo);
  const halo = new THREE.Mesh(haloGeo, materials.accent);
  halo.rotation.x = 0.62;
  halo.rotation.y = 0.28;
  halo.castShadow = true;
  kineticPivot.add(halo);
  counterParts.push(halo);
  registerPart(explodableParts, halo, [0, 0.42, -0.25]);

  return {
    group,
    kineticPivot,
    counterParts,
    explodableParts,
    disposeGeometries: () => geometries.forEach((g) => g.dispose()),
  };
}

/**
 * Shape 3: Orbital Prism / Optical Gimbal (7 parts + 24-instance machined index dial)
 */
function buildOrbitalPrism(
  materials: ShapeMaterialBundle,
  geometries: THREE.BufferGeometry[]
): BuiltSculpture {
  const group = new THREE.Group();
  const kineticPivot = new THREE.Group();
  kineticPivot.position.set(0, 1.46, 0);
  group.add(kineticPivot);

  const explodableParts: BuiltSculpture["explodableParts"] = [];
  const counterParts: THREE.Object3D[] = [];

  // Stepped plinth flush at y = 0
  const plinthGeo = createSteppedPlinthGeometry(1.12, 0.86, 0.18);
  geometries.push(plinthGeo);
  const plinth = new THREE.Mesh(plinthGeo, materials.plinth);
  plinth.castShadow = true;
  plinth.receiveShadow = true;
  group.add(plinth);
  registerPart(explodableParts, plinth, [0, -0.18, 0]);

  // Optical lens rear obsidian shell (LatheGeometry bowl)
  const bowlPts = [
    new THREE.Vector2(0.001, -0.34),
    new THREE.Vector2(0.55, -0.3),
    new THREE.Vector2(0.84, -0.14),
    new THREE.Vector2(0.92, 0.04),
    new THREE.Vector2(0.86, 0.1),
  ];
  const bowlGeo = new THREE.LatheGeometry(bowlPts, 48);
  bowlGeo.rotateX(Math.PI / 2);
  geometries.push(bowlGeo);
  const bowl = new THREE.Mesh(bowlGeo, materials.primary);
  bowl.castShadow = true;
  bowl.receiveShadow = true;
  kineticPivot.add(bowl);
  registerPart(explodableParts, bowl, [0, 0, -0.45]);

  // Convex circular optical lens carrying the active photo (smooth multi-ring spherical cap)
  const lensGeo = createConvexLensDome(0.82, 1.0, 1.0, 0.26, 56, 22);
  geometries.push(lensGeo);
  const lens = new THREE.Mesh(lensGeo, materials.mediaPrimary);
  lens.position.set(0, 0, 0.06);
  kineticPivot.add(lens);
  registerPart(explodableParts, lens, [0, 0, 0.55]);

  // Machined lens bezel collar
  const lensBezelGeo = new THREE.TorusGeometry(0.86, 0.052, 20, 64);
  geometries.push(lensBezelGeo);
  const lensBezel = new THREE.Mesh(lensBezelGeo, materials.secondary);
  lensBezel.position.set(0, 0, 0.06);
  lensBezel.castShadow = true;
  kineticPivot.add(lensBezel);
  registerPart(explodableParts, lensBezel, [0, 0, 0.28]);

  // 24 precision machined brass index ticks via InstancedMesh
  const tickGeo = new THREE.BoxGeometry(0.018, 0.072, 0.036);
  geometries.push(tickGeo);
  const tickCount = 24;
  const ticks = new THREE.InstancedMesh(tickGeo, materials.accent, tickCount);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < tickCount; i++) {
    const a = (i / tickCount) * Math.PI * 2;
    const major = i % 6 === 0;
    dummy.position.set(Math.cos(a) * 0.91, Math.sin(a) * 0.91, 0.09);
    dummy.rotation.set(0, 0, a - Math.PI / 2);
    dummy.scale.set(major ? 1.45 : 1, major ? 1.35 : 0.85, 1);
    dummy.updateMatrix();
    ticks.setMatrixAt(i, dummy.matrix);
  }
  ticks.instanceMatrix.needsUpdate = true;
  ticks.computeBoundingSphere();
  kineticPivot.add(ticks);
  registerPart(explodableParts, ticks, [0, 0, 0.42]);

  // Outer articulated gimbal ring
  const outerRingGeo = new THREE.TorusGeometry(1.18, 0.044, 18, 72);
  geometries.push(outerRingGeo);
  const outerRing = new THREE.Mesh(outerRingGeo, materials.primary);
  outerRing.rotation.y = 0.45;
  outerRing.castShadow = true;
  kineticPivot.add(outerRing);
  counterParts.push(outerRing);
  registerPart(explodableParts, outerRing, [0.42, 0.25, -0.2]);

  // Inner counter-rotating azimuth brass ring + pivot axles
  const innerRingGroup = new THREE.Group();
  const innerRingGeo = new THREE.TorusGeometry(1.36, 0.026, 16, 72);
  geometries.push(innerRingGeo);
  const innerRing = new THREE.Mesh(innerRingGeo, materials.accent);
  innerRing.rotation.x = Math.PI / 2.6;
  innerRing.castShadow = true;
  innerRingGroup.add(innerRing);

  const axleGeo = new THREE.CylinderGeometry(0.028, 0.028, 0.28, 16);
  axleGeo.rotateZ(Math.PI / 2);
  geometries.push(axleGeo);
  const leftAxle = new THREE.Mesh(axleGeo, materials.secondary);
  leftAxle.position.set(-1.05, 0, 0);
  const rightAxle = new THREE.Mesh(axleGeo, materials.secondary);
  rightAxle.position.set(1.05, 0, 0);
  innerRingGroup.add(leftAxle, rightAxle);

  kineticPivot.add(innerRingGroup);
  counterParts.push(innerRingGroup);
  registerPart(explodableParts, innerRingGroup, [-0.4, 0.35, 0.25]);

  return {
    group,
    kineticPivot,
    counterParts,
    explodableParts,
    disposeGeometries: () => geometries.forEach((g) => g.dispose()),
  };
}

/**
 * Shape 4: Gallery Ribbon (9 parts — multi-photo spatial cinema arc!)
 */
function buildGalleryRibbon(
  materials: ShapeMaterialBundle,
  geometries: THREE.BufferGeometry[]
): BuiltSculpture {
  const group = new THREE.Group();
  const kineticPivot = new THREE.Group();
  kineticPivot.position.set(0, 1.38, 0);
  group.add(kineticPivot);

  const explodableParts: BuiltSculpture["explodableParts"] = [];
  const counterParts: THREE.Object3D[] = [];

  // Low-profile wide architectural gallery plinth flush at y = 0
  const plinthGeo = createSteppedPlinthGeometry(1.65, 1.35, 0.14);
  geometries.push(plinthGeo);
  const plinth = new THREE.Mesh(plinthGeo, materials.plinth);
  plinth.castShadow = true;
  plinth.receiveShadow = true;
  group.add(plinth);
  registerPart(explodableParts, plinth, [0, -0.18, 0]);

  // Helper to create curved cinema panel facing +Z (concave toward viewer)
  const makeCurvedArcPanel = (
    radius: number,
    height: number,
    arcSpan: number,
    thetaCenter: number,
    mat: THREE.Material,
    backingMat: THREE.Material
  ) => {
    const panelGroup = new THREE.Group();
    const frontGeo = new THREE.PlaneGeometry(radius * arcSpan, height, 24, 12);
    const fPos = frontGeo.attributes.position;
    for (let i = 0; i < fPos.count; i++) {
      const px = fPos.getX(i);
      const angle = thetaCenter + px / radius;
      const x = Math.sin(angle) * radius;
      const z = (Math.cos(angle) - 1) * -radius * 0.48;
      fPos.setX(i, x);
      fPos.setZ(i, z);
    }
    fPos.needsUpdate = true;
    frontGeo.computeVertexNormals();
    geometries.push(frontGeo);

    const frontMesh = new THREE.Mesh(frontGeo, mat);
    frontMesh.castShadow = true;
    panelGroup.add(frontMesh);

    // Solid curved obsidian backing slab with real thickness for 360-degree inspection
    const slabGeo = new THREE.BoxGeometry(
      radius * arcSpan * 1.03,
      height * 1.06,
      0.06,
      24,
      1,
      1
    );
    const sPos = slabGeo.attributes.position;
    for (let i = 0; i < sPos.count; i++) {
      const px = sPos.getX(i);
      const pz = sPos.getZ(i);
      const angle = thetaCenter + px / radius;
      const x = Math.sin(angle) * radius;
      const z = (Math.cos(angle) - 1) * -radius * 0.48 - 0.045 + pz;
      sPos.setX(i, x);
      sPos.setZ(i, z);
    }
    sPos.needsUpdate = true;
    slabGeo.computeVertexNormals();
    geometries.push(slabGeo);
    const backMesh = new THREE.Mesh(slabGeo, backingMat);
    backMesh.castShadow = true;
    backMesh.receiveShadow = true;
    panelGroup.add(backMesh);

    return panelGroup;
  };

  // Hero central panoramic display arc
  const centerPanel = makeCurvedArcPanel(
    2.4,
    1.28,
    0.76,
    0,
    materials.mediaPrimary,
    materials.primary
  );
  kineticPivot.add(centerPanel);
  registerPart(explodableParts, centerPanel, [0, 0.08, 0.45]);

  // Flanking left & right companion library photo panels
  const leftPanel = makeCurvedArcPanel(
    2.4,
    1.04,
    0.46,
    -0.68,
    materials.mediaNeighborA,
    materials.primary
  );
  leftPanel.position.set(-0.08, -0.04, 0.05);
  kineticPivot.add(leftPanel);
  registerPart(explodableParts, leftPanel, [-0.62, 0.02, 0.2]);

  const rightPanel = makeCurvedArcPanel(
    2.4,
    1.04,
    0.46,
    0.68,
    materials.mediaNeighborB,
    materials.primary
  );
  rightPanel.position.set(0.08, -0.04, 0.05);
  kineticPivot.add(rightPanel);
  registerPart(explodableParts, rightPanel, [0.62, 0.02, 0.2]);

  // Twin brushed titanium architectural tension pylons anchored flush into the plinth
  const pylonGeo = new THREE.CylinderGeometry(0.032, 0.045, 2.08, 20);
  geometries.push(pylonGeo);
  const leftPylon = new THREE.Mesh(pylonGeo, materials.secondary);
  leftPylon.position.set(-1.12, -0.32, -0.18);
  leftPylon.castShadow = true;
  kineticPivot.add(leftPylon);
  registerPart(explodableParts, leftPylon, [-0.45, -0.15, -0.35]);

  const rightPylon = new THREE.Mesh(pylonGeo, materials.secondary);
  rightPylon.position.set(1.12, -0.32, -0.18);
  rightPylon.castShadow = true;
  kineticPivot.add(rightPylon);
  registerPart(explodableParts, rightPylon, [0.45, -0.15, -0.35]);

  // Overhead warm brass arch bar linking the pylons
  const topBarCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-1.35, 0.78, 0.16),
    new THREE.Vector3(-0.65, 0.84, -0.08),
    new THREE.Vector3(0, 0.86, -0.14),
    new THREE.Vector3(0.65, 0.84, -0.08),
    new THREE.Vector3(1.35, 0.78, 0.16),
  ]);
  const topBarGeo = new THREE.TubeGeometry(topBarCurve, 44, 0.028, 12, false);
  geometries.push(topBarGeo);
  const topBar = new THREE.Mesh(topBarGeo, materials.accent);
  topBar.castShadow = true;
  kineticPivot.add(topBar);
  registerPart(explodableParts, topBar, [0, 0.48, -0.12]);

  // Subtle lower stabilizer brass rail
  const botBarGeo = topBarGeo.clone();
  botBarGeo.translate(0, -1.56, 0);
  geometries.push(botBarGeo);
  const botBar = new THREE.Mesh(botBarGeo, materials.secondary);
  kineticPivot.add(botBar);
  registerPart(explodableParts, botBar, [0, -0.32, -0.12]);

  return {
    group,
    kineticPivot,
    counterParts,
    explodableParts,
    disposeGeometries: () => geometries.forEach((g) => g.dispose()),
  };
}

/**
 * Shape 5: Poly Crystal (7 parts — faceted architectural gem core inside articulated cage)
 */
function buildPolyCrystal(
  materials: ShapeMaterialBundle,
  geometries: THREE.BufferGeometry[]
): BuiltSculpture {
  const group = new THREE.Group();
  const kineticPivot = new THREE.Group();
  kineticPivot.position.set(0, 1.48, 0);
  group.add(kineticPivot);

  const explodableParts: BuiltSculpture["explodableParts"] = [];
  const counterParts: THREE.Object3D[] = [];

  // Faceted hexagonal gallery pedestal flush at y = 0
  const plinthPts = [
    new THREE.Vector2(0.001, 0),
    new THREE.Vector2(1.16, 0),
    new THREE.Vector2(1.12, 0.12),
    new THREE.Vector2(0.88, 0.18),
    new THREE.Vector2(0.82, 0.22),
    new THREE.Vector2(0.001, 0.22),
  ];
  const plinthGeo = new THREE.LatheGeometry(plinthPts, 6);
  geometries.push(plinthGeo);
  const plinth = new THREE.Mesh(plinthGeo, materials.plinth);
  plinth.castShadow = true;
  plinth.receiveShadow = true;
  group.add(plinth);
  registerPart(explodableParts, plinth, [0, -0.18, 0]);

  // Brass magnetic emitter ring flush on plinth
  const emitterGeo = new THREE.TorusGeometry(0.56, 0.025, 16, 6);
  emitterGeo.rotateX(Math.PI / 2);
  geometries.push(emitterGeo);
  const emitter = new THREE.Mesh(emitterGeo, materials.accent);
  emitter.position.set(0, 0.24, 0);
  group.add(emitter);
  registerPart(explodableParts, emitter, [0, -0.05, 0]);

  // Sculptural faceted gem core mapped with active Folio visual
  const gemGeo = new THREE.IcosahedronGeometry(0.84, 1);
  // Compute clean spherical UVs so the user's photo wraps seamlessly around the faceted gem
  const gPos = gemGeo.attributes.position;
  const gUvs = new Float32Array(gPos.count * 2);
  for (let i = 0; i < gPos.count; i++) {
    const x = gPos.getX(i);
    const y = gPos.getY(i);
    const z = gPos.getZ(i);
    const len = Math.hypot(x, y, z) || 1;
    const u = 0.5 + Math.atan2(x, z) / (Math.PI * 2);
    const v = 0.5 + Math.asin(Math.max(-1, Math.min(1, y / len))) / Math.PI;
    gUvs[i * 2] = u;
    gUvs[i * 2 + 1] = v;
  }
  gemGeo.setAttribute("uv", new THREE.BufferAttribute(gUvs, 2));
  gemGeo.computeVertexNormals();
  geometries.push(gemGeo);

  const gem = new THREE.Mesh(gemGeo, materials.mediaPrimary);
  gem.scale.set(0.92, 1.12, 0.92);
  gem.castShadow = true;
  kineticPivot.add(gem);
  registerPart(explodableParts, gem, [0, 0.08, 0.25]);

  // Articulated interlocking obsidian sculptural cage rings
  const cageA = new THREE.Mesh(new THREE.TorusGeometry(1.08, 0.042, 16, 6), materials.primary);
  geometries.push(cageA.geometry);
  cageA.rotation.set(0.35, 0.4, 0.15);
  cageA.castShadow = true;
  kineticPivot.add(cageA);
  counterParts.push(cageA);
  registerPart(explodableParts, cageA, [0.46, 0.22, -0.25]);

  const cageB = new THREE.Mesh(new THREE.TorusGeometry(1.18, 0.032, 16, 6), materials.secondary);
  geometries.push(cageB.geometry);
  cageB.rotation.set(-0.55, -0.35, 0.65);
  cageB.castShadow = true;
  kineticPivot.add(cageB);
  counterParts.push(cageB);
  registerPart(explodableParts, cageB, [-0.46, -0.18, 0.3]);

  // Twin machined polar finials (LatheGeometry cones)
  const finialPts = [
    new THREE.Vector2(0.001, 0),
    new THREE.Vector2(0.16, 0.04),
    new THREE.Vector2(0.11, 0.14),
    new THREE.Vector2(0.02, 0.36),
    new THREE.Vector2(0.001, 0.4),
  ];
  const finialGeo = new THREE.LatheGeometry(finialPts, 6);
  geometries.push(finialGeo);

  const topFinial = new THREE.Mesh(finialGeo, materials.accent);
  topFinial.position.set(0, 0.96, 0);
  topFinial.castShadow = true;
  kineticPivot.add(topFinial);
  registerPart(explodableParts, topFinial, [0, 0.62, 0]);

  const bottomFinial = new THREE.Mesh(finialGeo, materials.accent);
  bottomFinial.position.set(0, -0.96, 0);
  bottomFinial.rotation.x = Math.PI;
  bottomFinial.castShadow = true;
  kineticPivot.add(bottomFinial);
  registerPart(explodableParts, bottomFinial, [0, -0.52, 0]);

  return {
    group,
    kineticPivot,
    counterParts,
    explodableParts,
    disposeGeometries: () => geometries.forEach((g) => g.dispose()),
  };
}

function buildLowPolyStatue(
  materials: ShapeMaterialBundle,
  geometries: THREE.BufferGeometry[]
): BuiltSculpture {
  const group = new THREE.Group();
  const kineticPivot = new THREE.Group();
  kineticPivot.position.set(0, 1.48, 0);
  group.add(kineticPivot);

  const explodableParts: BuiltSculpture["explodableParts"] = [];
  const counterParts: THREE.Object3D[] = [];

  const plinthPts = [
    new THREE.Vector2(0.001, 0),
    new THREE.Vector2(1.18, 0),
    new THREE.Vector2(1.12, 0.14),
    new THREE.Vector2(0.85, 0.2),
    new THREE.Vector2(0.001, 0.2),
  ];
  const plinthGeo = new THREE.LatheGeometry(plinthPts, 8);
  geometries.push(plinthGeo);
  const plinth = new THREE.Mesh(plinthGeo, materials.plinth);
  plinth.castShadow = true;
  plinth.receiveShadow = true;
  group.add(plinth);
  registerPart(explodableParts, plinth, [0, -0.16, 0]);

  const statueGeo = new THREE.ConeGeometry(0.75, 1.4, 5, 3);
  statueGeo.translate(0, 0.7, 0);
  const sPos = statueGeo.attributes.position;
  const sUvs = new Float32Array(sPos.count * 2);
  for (let i = 0; i < sPos.count; i++) {
    const x = sPos.getX(i);
    const y = sPos.getY(i);
    sUvs[i * 2] = 0.5 + x * 0.7;
    sUvs[i * 2 + 1] = y / 1.4;
  }
  statueGeo.setAttribute("uv", new THREE.BufferAttribute(sUvs, 2));
  statueGeo.computeVertexNormals();
  geometries.push(statueGeo);

  const statue = new THREE.Mesh(statueGeo, materials.mediaPrimary);
  statue.castShadow = true;
  kineticPivot.add(statue);
  registerPart(explodableParts, statue, [0, 0.1, 0.2]);

  const haloGeo = new THREE.TorusGeometry(0.95, 0.03, 16, 32);
  geometries.push(haloGeo);
  const halo = new THREE.Mesh(haloGeo, materials.accent);
  halo.rotation.x = Math.PI / 2;
  halo.position.set(0, 0.85, 0);
  halo.castShadow = true;
  kineticPivot.add(halo);
  counterParts.push(halo);
  registerPart(explodableParts, halo, [0, 0.3, 0]);

  return {
    group,
    kineticPivot,
    counterParts,
    explodableParts,
    disposeGeometries: () => geometries.forEach((g) => g.dispose()),
  };
}

function buildFloatingPrism(
  materials: ShapeMaterialBundle,
  geometries: THREE.BufferGeometry[]
): BuiltSculpture {
  const group = new THREE.Group();
  const kineticPivot = new THREE.Group();
  kineticPivot.position.set(0, 1.48, 0);
  group.add(kineticPivot);

  const explodableParts: BuiltSculpture["explodableParts"] = [];
  const counterParts: THREE.Object3D[] = [];

  const plinthGeo = new THREE.CylinderGeometry(0.95, 1.05, 0.18, 32);
  geometries.push(plinthGeo);
  const plinth = new THREE.Mesh(plinthGeo, materials.plinth);
  plinth.position.set(0, 0.09, 0);
  plinth.castShadow = true;
  plinth.receiveShadow = true;
  group.add(plinth);
  registerPart(explodableParts, plinth, [0, -0.15, 0]);

  const prismGeo = new THREE.OctahedronGeometry(0.85, 0);
  geometries.push(prismGeo);
  const prism = new THREE.Mesh(prismGeo, materials.mediaPrimary);
  prism.scale.set(0.9, 1.3, 0.9);
  prism.castShadow = true;
  kineticPivot.add(prism);
  registerPart(explodableParts, prism, [0, 0.15, 0.25]);

  const ringA = new THREE.Mesh(new THREE.TorusGeometry(1.1, 0.025, 16, 32), materials.secondary);
  geometries.push(ringA.geometry);
  ringA.rotation.set(0.6, 0.2, 0);
  ringA.castShadow = true;
  kineticPivot.add(ringA);
  counterParts.push(ringA);
  registerPart(explodableParts, ringA, [0.35, 0.2, -0.2]);

  const ringB = new THREE.Mesh(new THREE.TorusGeometry(1.22, 0.02, 16, 32), materials.accent);
  geometries.push(ringB.geometry);
  ringB.rotation.set(-0.4, 0.5, 0.4);
  ringB.castShadow = true;
  kineticPivot.add(ringB);
  counterParts.push(ringB);
  registerPart(explodableParts, ringB, [-0.35, -0.1, 0.25]);

  return {
    group,
    kineticPivot,
    counterParts,
    explodableParts,
    disposeGeometries: () => geometries.forEach((g) => g.dispose()),
  };
}

export function buildSculptureById(
  shapeId: Shape3DId,
  materials: ShapeMaterialBundle
): BuiltSculpture {
  const geometries: THREE.BufferGeometry[] = [];
  switch (shapeId) {
    case "obsidian-loop":
      return buildObsidianLoop(materials, geometries);
    case "kinetic-monolith":
      return buildKineticMonolith(materials, geometries);
    case "orbital-prism":
      return buildOrbitalPrism(materials, geometries);
    case "gallery-ribbon":
      return buildGalleryRibbon(materials, geometries);
    case "poly-crystal":
      return buildPolyCrystal(materials, geometries);
    case "low-poly-statue":
      return buildLowPolyStatue(materials, geometries);
    case "floating-prism":
      return buildFloatingPrism(materials, geometries);
  }
}
