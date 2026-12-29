import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { RectAreaLightUniformsLib } from "three/addons/lights/RectAreaLightUniformsLib.js";
import {
  Camera,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Layers,
  Pause,
  Play,
  RotateCcw,
  Sliders,
  Sparkles,
  Upload,
} from "lucide-react";
import { useI18n } from "../lib/i18n";
import {
  FINISH_SPECS,
  LIGHTING_SPECS,
  SHAPE_SPECS,
  clampExplodeAmount,
  clampMotionSpeed,
  computeSculptureMotion,
  dampValue,
  getCameraPresetForShape,
  stepCircularIndex,
  type CameraPreset3DId,
  type Finish3DId,
  type Lighting3DId,
  type Shape3DId,
} from "../lib/preview3dConfig";
import {
  applyFinishToMaterialBundle,
  buildSculptureById,
  createShapeMaterialBundle,
  type BuiltSculpture,
  type ShapeMaterialBundle,
} from "../lib/preview3dShapes";
import {
  createProceduralSurfaceTextures,
  loadImageToCanvasTexture,
  type ProceduralSurfaceTextures,
} from "../lib/preview3dTextures";
import type { MediaItem } from "../types/media";

// Module-scope scratch helpers (zero per-frame GC allocations)
const _scratchTargetPos = new THREE.Vector3();
const _scratchTargetLook = new THREE.Vector3();

interface Visual3DPreviewerViewProps {
  items: MediaItem[];
  activeId: string | null;
  thumbnailUrls: Map<string, string>;
  loadFullMediaUrl: (item: MediaItem) => Promise<string | null>;
  onSelectActiveId: (id: string) => void;
  onImportFiles: (files: FileList | File[]) => void;
  onOpenTriage: (id: string) => void;
}

type DockTabId = "shape" | "finish" | "motion" | "media";

interface SceneRuntime {
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  controls: OrbitControls;
  textures: ProceduralSurfaceTextures;
  materials: ShapeMaterialBundle;
  sculpture: BuiltSculpture;
  sculptureRoot: THREE.Group;
  keyLight: THREE.DirectionalLight;
  hemiLight: THREE.HemisphereLight;
  rimLight: THREE.DirectionalLight;
  softboxLeft: THREE.RectAreaLight | null;
  softboxRight: THREE.RectAreaLight | null;
  floorMat: THREE.MeshStandardMaterial;
  fog: THREE.FogExp2;
  isSoftwareGl: boolean;
  maxAnisotropy: number;
  currentMediaTex: THREE.Texture | null;
  currentNeighborATex: THREE.Texture | null;
  currentNeighborBTex: THREE.Texture | null;
  requestRender: () => void;
  startCameraPreset: (presetId: CameraPreset3DId, shapeId: Shape3DId) => void;
  captureSnapshot: (filename: string) => void;
}

function detectSoftwareWebGL(): boolean {
  try {
    const probeCanvas = document.createElement("canvas");
    const gl = probeCanvas.getContext("webgl2") || probeCanvas.getContext("webgl");
    if (!gl) return true;
    const ext = gl.getExtension("WEBGL_debug_renderer_info");
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) ?? "");
    gl.getExtension("WEBGL_lose_context")?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export function Visual3DPreviewerView({
  items,
  activeId,
  thumbnailUrls,
  loadFullMediaUrl,
  onSelectActiveId,
  onImportFiles,
  onOpenTriage,
}: Visual3DPreviewerViewProps) {
  const { t } = useI18n();
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const uploadInputRef = useRef<HTMLInputElement | null>(null);
  const runtimeRef = useRef<SceneRuntime | null>(null);

  // Filter image items (or fallback to all items if library has videos with thumbnails)
  const previewableItems = useMemo(() => {
    const nonArchived = items.filter((item) => item.status !== "archive");
    return nonArchived.length > 0 ? nonArchived : items;
  }, [items]);

  const activeIndex = useMemo(() => {
    if (previewableItems.length === 0) return -1;
    const idx = activeId ? previewableItems.findIndex((i) => i.id === activeId) : -1;
    return idx >= 0 ? idx : 0;
  }, [activeId, previewableItems]);

  const activeItem = activeIndex >= 0 ? previewableItems[activeIndex] : null;

  const [shapeId, setShapeId] = useState<Shape3DId>("obsidian-loop");
  const [finishId, setFinishId] = useState<Finish3DId>("obsidian");
  const [lightingId, setLightingId] = useState<Lighting3DId>("darkroom");
  const [cameraPreset, setCameraPreset] = useState<CameraPreset3DId>("hero");
  const [explodeAmount, setExplodeAmount] = useState<number>(0);
  const [isPlaying, setIsPlaying] = useState<boolean>(true);
  const [motionSpeed, setMotionSpeed] = useState<number>(1.0);
  const [organicMorph, setOrganicMorph] = useState<boolean>(true);
  const [activeTab, setActiveTab] = useState<DockTabId>("shape");
  const [hudCollapsed, setHudCollapsed] = useState<boolean>(false);
  const [webglLost, setWebglLost] = useState<boolean>(false);
  const [webglUnsupported, setWebglUnsupported] = useState<boolean>(false);

  // Mutable animation state read by the 60fps / afterDraw loop without re-creating the canvas
  const animStateRef = useRef({
    shapeId: "obsidian-loop" as Shape3DId,
    targetExplode: 0,
    currentExplode: 0,
    isPlaying: true,
    motionSpeed: 1.0,
    organicMorph: true,
    elapsedMotion: 0,
    cameraTransitionActive: false,
    cameraTargetFov: 38,
  });

  useEffect(() => {
    animStateRef.current.shapeId = shapeId;
  }, [shapeId]);

  useEffect(() => {
    animStateRef.current.targetExplode = clampExplodeAmount(explodeAmount);
    runtimeRef.current?.requestRender();
  }, [explodeAmount]);

  useEffect(() => {
    animStateRef.current.isPlaying = isPlaying;
    runtimeRef.current?.requestRender();
  }, [isPlaying]);

  useEffect(() => {
    animStateRef.current.motionSpeed = clampMotionSpeed(motionSpeed);
  }, [motionSpeed]);

  useEffect(() => {
    animStateRef.current.organicMorph = organicMorph;
  }, [organicMorph]);

  const handleStepMedia = useCallback(
    (delta: number) => {
      if (previewableItems.length === 0) return;
      const nextIdx = stepCircularIndex(activeIndex, delta, previewableItems.length);
      if (nextIdx >= 0 && previewableItems[nextIdx]) {
        onSelectActiveId(previewableItems[nextIdx].id);
      }
    },
    [activeIndex, onSelectActiveId, previewableItems]
  );

  // Mount Three.js WebGL stage once
  useEffect(() => {
    const mount = canvasMountRef.current;
    if (!mount) return;

    const isSoftwareGl = detectSoftwareWebGL();
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: "high-performance",
        alpha: false,
      });
    } catch {
      setWebglUnsupported(true);
      return;
    }

    const width = Math.max(1, mount.clientWidth);
    const height = Math.max(1, mount.clientHeight);
    renderer.setSize(width, height);
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = LIGHTING_SPECS.darkroom.exposure;
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.domElement.style.display = "block";
    renderer.domElement.style.width = "100%";
    renderer.domElement.style.height = "100%";
    renderer.domElement.setAttribute("aria-label", "Interactive 3D sculptural media preview");

    mount.innerHTML = "";
    mount.appendChild(renderer.domElement);

    const handleContextLost = (e: Event) => {
      e.preventDefault();
      setWebglLost(true);
    };
    const handleContextRestored = () => {
      setWebglLost(false);
    };
    renderer.domElement.addEventListener("webglcontextlost", handleContextLost);
    renderer.domElement.addEventListener("webglcontextrestored", handleContextRestored);

    const scene = new THREE.Scene();
    const initialLightSpec = LIGHTING_SPECS.darkroom;
    scene.background = new THREE.Color(initialLightSpec.backgroundHex);
    const fog = new THREE.FogExp2(initialLightSpec.backgroundHex, initialLightSpec.fogDensity);
    scene.fog = fog;

    // Mandatory RoomEnvironment PBR reflections on every device
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTarget = pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envTarget.texture;
    pmremGenerator.dispose();

    const initialCamera = getCameraPresetForShape("obsidian-loop", "hero");
    const camera = new THREE.PerspectiveCamera(
      initialCamera.fov,
      width / height,
      0.1,
      60
    );
    camera.position.set(...initialCamera.position);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(...initialCamera.target);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.065;
    controls.enablePan = false;
    controls.minDistance = 2.0;
    controls.maxDistance = 9.5;
    controls.minPolarAngle = 0.16;
    controls.maxPolarAngle = Math.PI / 2 - 0.04;
    controls.update();

    // Cancel scripted camera presets as soon as user interacts
    const handleControlsStart = () => {
      animStateRef.current.cameraTransitionActive = false;
    };
    controls.addEventListener("start", handleControlsStart);

    // Three-point warm/cool studio lighting rig
    const keyLight = new THREE.DirectionalLight(
      initialLightSpec.keyColor,
      initialLightSpec.keyIntensity
    );
    keyLight.position.set(...initialLightSpec.keyPos);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.width = 1024;
    keyLight.shadow.mapSize.height = 1024;
    keyLight.shadow.camera.near = 1;
    keyLight.shadow.camera.far = 20;
    const shadowBound = 3.2;
    keyLight.shadow.camera.left = -shadowBound;
    keyLight.shadow.camera.right = shadowBound;
    keyLight.shadow.camera.top = shadowBound;
    keyLight.shadow.camera.bottom = -shadowBound;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const hemiLight = new THREE.HemisphereLight(
      initialLightSpec.hemiSkyColor,
      initialLightSpec.hemiGroundColor,
      initialLightSpec.hemiIntensity
    );
    scene.add(hemiLight);

    const rimLight = new THREE.DirectionalLight(
      initialLightSpec.rimColor,
      initialLightSpec.rimIntensity
    );
    rimLight.position.set(...initialLightSpec.rimPos);
    scene.add(rimLight);

    // Elongated studio softbox panels (GPU only; skipped on software WebGL)
    let softboxLeft: THREE.RectAreaLight | null = null;
    let softboxRight: THREE.RectAreaLight | null = null;
    if (!isSoftwareGl) {
      RectAreaLightUniformsLib.init();
      softboxLeft = new THREE.RectAreaLight(
        initialLightSpec.softboxColor,
        initialLightSpec.softboxIntensity,
        1.8,
        5.5
      );
      softboxLeft.position.set(-4.0, 2.8, 2.8);
      softboxLeft.lookAt(0, 1.4, 0);
      scene.add(softboxLeft);

      softboxRight = new THREE.RectAreaLight(
        initialLightSpec.softboxColor,
        initialLightSpec.softboxIntensity * 0.85,
        2.2,
        4.2
      );
      softboxRight.position.set(4.2, 3.1, 2.2);
      softboxRight.lookAt(0, 1.4, 0);
      scene.add(softboxRight);
    }

    const maxAnisotropy = renderer.capabilities.getMaxAnisotropy();
    const textures = createProceduralSurfaceTextures(maxAnisotropy);
    const materials = createShapeMaterialBundle("obsidian", textures);

    // Seamless matte darkroom infinity-cove floor + radial contact shadow + calibration stage ring
    const floorGeo = new THREE.CircleGeometry(28, 64);
    floorGeo.rotateX(-Math.PI / 2);
    const floorMat = new THREE.MeshStandardMaterial({
      color: 0x0e0f12,
      roughness: 0.94,
      metalness: 0.04,
      bumpMap: textures.plinthBump,
      bumpScale: 0.004,
      envMapIntensity: 0.14,
    });
    const floorMesh = new THREE.Mesh(floorGeo, floorMat);
    floorMesh.receiveShadow = true;
    scene.add(floorMesh);

    const contactGeo = new THREE.CircleGeometry(2.15, 48);
    contactGeo.rotateX(-Math.PI / 2);
    const contactMat = new THREE.MeshBasicMaterial({
      map: textures.contactShadow,
      transparent: true,
      opacity: 0.56,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const contactDisc = new THREE.Mesh(contactGeo, contactMat);
    contactDisc.position.y = 0.015;
    scene.add(contactDisc);

    const ringGeo = new THREE.PlaneGeometry(4.4, 4.4);
    ringGeo.rotateX(-Math.PI / 2);
    const ringMat = new THREE.MeshBasicMaterial({
      map: textures.stageRingMap,
      transparent: true,
      opacity: 0.65,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
    const stageRing = new THREE.Mesh(ringGeo, ringMat);
    stageRing.position.y = 0.02;
    scene.add(stageRing);

    const sculptureRoot = new THREE.Group();
    scene.add(sculptureRoot);

    const initialSculpture = buildSculptureById("obsidian-loop", materials);
    sculptureRoot.add(initialSculpture.group);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // Frame loop with software-WebGL fenceSync pacing (afterDraw)
    let disposed = false;
    let frameId = 0;
    let lastTimestamp = performance.now();
    let loopRunning = false;
    let renderPending = false;

    const afterDraw = (cb: () => void) => {
      if (disposed) return;
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (typeof gl.fenceSync === "function") {
        const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl.flush();
        const poll = () => {
          if (disposed) {
            if (sync) gl.deleteSync(sync);
            return;
          }
          const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
          if (state === gl.UNSIGNALED) {
            frameId = window.setTimeout(poll, 5);
          } else {
            if (sync) gl.deleteSync(sync);
            frameId = window.setTimeout(cb, 80);
          }
        };
        frameId = window.setTimeout(poll, 5);
      } else {
        frameId = window.setTimeout(cb, 80);
      }
    };

    const stepAndRender = (now: number): boolean => {
      const dt = Math.min(0.1, Math.max(0.001, (now - lastTimestamp) / 1000));
      lastTimestamp = now;

      const state = animStateRef.current;
      const runtime = runtimeRef.current;
      if (!runtime) return false;

      const reducedMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
      const activeMotion = state.isPlaying && !reducedMotion && state.motionSpeed > 0;

      if (activeMotion) {
        state.elapsedMotion += dt;
      }

      const motion = computeSculptureMotion(
        state.elapsedMotion,
        activeMotion ? state.motionSpeed : 0,
        state.organicMorph
      );

      // Update kinetic pivot smoothly
      const pivot = runtime.sculpture.kineticPivot;
      if (activeMotion) {
        pivot.rotation.y = motion.yaw;
        pivot.rotation.x = motion.pitch;
        pivot.rotation.z = motion.roll;
        const baseY =
          state.shapeId === "obsidian-loop"
            ? 1.52
            : state.shapeId === "kinetic-monolith"
              ? 1.56
              : state.shapeId === "orbital-prism"
                ? 1.54
                : state.shapeId === "gallery-ribbon"
                  ? 1.44
                  : 1.56;
        pivot.position.y = baseY + motion.floatY;
        pivot.scale.setScalar(motion.breathScale);

        for (let i = 0; i < runtime.sculpture.counterParts.length; i++) {
          const part = runtime.sculpture.counterParts[i];
          part.rotation.y = motion.counterArcYaw * (i % 2 === 0 ? 1 : -0.75);
          part.rotation.x = Math.sin(state.elapsedMotion * 0.6 + i) * 0.16;
        }
      }

      // Smoothly damp Exploded View layer separation
      const explodeDiff = Math.abs(state.currentExplode - state.targetExplode);
      let stillAnimating = activeMotion;
      if (explodeDiff > 0.0005) {
        state.currentExplode = dampValue(state.currentExplode, state.targetExplode, 7.5, dt);
        stillAnimating = true;
      } else {
        state.currentExplode = state.targetExplode;
      }

      const parts = runtime.sculpture.explodableParts;
      for (let i = 0; i < parts.length; i++) {
        const p = parts[i];
        p.object.position.set(
          p.basePos.x + p.explodeOffset.x * state.currentExplode,
          p.basePos.y + p.explodeOffset.y * state.currentExplode,
          p.basePos.z + p.explodeOffset.z * state.currentExplode
        );
      }

      // Smoothly damp scripted camera preset transitions
      if (state.cameraTransitionActive) {
        const lambda = 6.5;
        camera.position.x = dampValue(camera.position.x, _scratchTargetPos.x, lambda, dt);
        camera.position.y = dampValue(camera.position.y, _scratchTargetPos.y, lambda, dt);
        camera.position.z = dampValue(camera.position.z, _scratchTargetPos.z, lambda, dt);
        controls.target.x = dampValue(controls.target.x, _scratchTargetLook.x, lambda, dt);
        controls.target.y = dampValue(controls.target.y, _scratchTargetLook.y, lambda, dt);
        controls.target.z = dampValue(controls.target.z, _scratchTargetLook.z, lambda, dt);

        if (Math.abs(camera.fov - state.cameraTargetFov) > 0.05) {
          camera.fov = dampValue(camera.fov, state.cameraTargetFov, lambda, dt);
          camera.updateProjectionMatrix();
        }

        const posDist = camera.position.distanceTo(_scratchTargetPos);
        const tgtDist = controls.target.distanceTo(_scratchTargetLook);
        if (posDist < 0.015 && tgtDist < 0.015) {
          camera.position.copy(_scratchTargetPos);
          controls.target.copy(_scratchTargetLook);
          camera.fov = state.cameraTargetFov;
          camera.updateProjectionMatrix();
          state.cameraTransitionActive = false;
        } else {
          stillAnimating = true;
        }
      }

      controls.update();
      renderer.render(scene, camera);
      return stillAnimating;
    };

    const tick = () => {
      if (disposed) return;
      renderPending = false;
      const keepLooping = stepAndRender(performance.now());
      if (keepLooping || renderPending) {
        if (isSoftwareGl) {
          afterDraw(tick);
        } else {
          frameId = requestAnimationFrame(tick);
        }
      } else {
        loopRunning = false;
      }
    };

    const requestRender = () => {
      if (disposed) return;
      if (loopRunning) {
        renderPending = true;
        return;
      }
      loopRunning = true;
      lastTimestamp = performance.now();
      frameId = requestAnimationFrame(tick);
    };

    const handleControlsChange = () => {
      requestRender();
    };
    controls.addEventListener("change", handleControlsChange);

    const startCameraPreset = (presetId: CameraPreset3DId, targetShapeId: Shape3DId) => {
      const preset = getCameraPresetForShape(targetShapeId, presetId);
      _scratchTargetPos.set(...preset.position);
      _scratchTargetLook.set(...preset.target);
      animStateRef.current.cameraTargetFov = preset.fov;
      animStateRef.current.cameraTransitionActive = true;
      requestRender();
    };

    const captureSnapshot = (filename: string) => {
      renderer.render(scene, camera);
      renderer.domElement.toBlob((blob) => {
        if (!blob) return;
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        a.remove();
        window.setTimeout(() => URL.revokeObjectURL(url), 1500);
      }, "image/png");
    };

    runtimeRef.current = {
      renderer,
      scene,
      camera,
      controls,
      textures,
      materials,
      sculpture: initialSculpture,
      sculptureRoot,
      keyLight,
      hemiLight,
      rimLight,
      softboxLeft,
      softboxRight,
      floorMat,
      fog,
      isSoftwareGl,
      maxAnisotropy,
      currentMediaTex: null,
      currentNeighborATex: null,
      currentNeighborBTex: null,
      requestRender,
      startCameraPreset,
      captureSnapshot,
    };

    const resizeObserver = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      const w = Math.max(1, Math.floor(entry.contentRect.width));
      const h = Math.max(1, Math.floor(entry.contentRect.height));
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      requestRender();
    });
    resizeObserver.observe(mount);

    requestRender();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      resizeObserver.disconnect();
      controls.removeEventListener("start", handleControlsStart);
      controls.removeEventListener("change", handleControlsChange);
      controls.dispose();
      renderer.domElement.removeEventListener("webglcontextlost", handleContextLost);
      renderer.domElement.removeEventListener("webglcontextrestored", handleContextRestored);

      const rt = runtimeRef.current;
      if (rt) {
        rt.sculpture.disposeGeometries();
        rt.currentMediaTex?.dispose();
        rt.currentNeighborATex?.dispose();
        rt.currentNeighborBTex?.dispose();
        rt.materials.dispose();
        rt.textures.dispose();
      }
      floorGeo.dispose();
      floorMat.dispose();
      contactGeo.dispose();
      contactMat.dispose();
      ringGeo.dispose();
      ringMat.dispose();
      envTarget.dispose();
      renderer.dispose();
      mount.innerHTML = "";
      runtimeRef.current = null;
    };
  }, []);

  // Swap composite 3D sculpture when shapeId changes (never tears down WebGL)
  useEffect(() => {
    const rt = runtimeRef.current;
    if (!rt) return;

    rt.sculptureRoot.remove(rt.sculpture.group);
    rt.sculpture.disposeGeometries();

    const nextSculpture = buildSculptureById(shapeId, rt.materials);
    rt.sculpture = nextSculpture;
    rt.sculptureRoot.add(nextSculpture.group);
    rt.startCameraPreset(cameraPreset, shapeId);
    rt.requestRender();
  }, [shapeId]);

  // Apply PBR finish changes live
  useEffect(() => {
    const rt = runtimeRef.current;
    if (!rt) return;
    applyFinishToMaterialBundle(rt.materials, finishId);
    rt.requestRender();
  }, [finishId]);

  // Apply studio lighting rig live
  useEffect(() => {
    const rt = runtimeRef.current;
    if (!rt) return;
    const rig = LIGHTING_SPECS[lightingId];
    rt.scene.background = new THREE.Color(rig.backgroundHex);
    rt.fog.color.setHex(rig.backgroundHex);
    rt.fog.density = rig.fogDensity;
    rt.renderer.toneMappingExposure = rig.exposure;
    rt.keyLight.color.setHex(rig.keyColor);
    rt.keyLight.intensity = rig.keyIntensity;
    rt.keyLight.position.set(...rig.keyPos);
    rt.hemiLight.color.setHex(rig.hemiSkyColor);
    rt.hemiLight.groundColor.setHex(rig.hemiGroundColor);
    rt.hemiLight.intensity = rig.hemiIntensity;
    rt.rimLight.color.setHex(rig.rimColor);
    rt.rimLight.intensity = rig.rimIntensity;
    rt.rimLight.position.set(...rig.rimPos);
    if (rt.softboxLeft && rt.softboxRight) {
      rt.softboxLeft.color.setHex(rig.softboxColor);
      rt.softboxLeft.intensity = rig.softboxIntensity;
      rt.softboxRight.color.setHex(rig.softboxColor);
      rt.softboxRight.intensity = rig.softboxIntensity * 0.85;
    }
    rt.floorMat.color.setHex(rig.backgroundHex).multiplyScalar(0.88);
    rt.requestRender();
  }, [lightingId]);

  // Load active photo + two flanking library photos into PBR media textures
  useEffect(() => {
    const rt = runtimeRef.current;
    if (!rt || !activeItem) return;

    let cancelled = false;
    const resolveUrl = async (item: MediaItem): Promise<string | null> => {
      if (item.mediaType === "image") {
        const full = await loadFullMediaUrl(item);
        if (full) return full;
      }
      return thumbnailUrls.get(item.id) ?? item.sampleUrl ?? null;
    };

    const loadAll = async () => {
      try {
        const primaryUrl = await resolveUrl(activeItem);
        if (primaryUrl && !cancelled) {
          const aspect = shapeId === "gallery-ribbon" ? 1.45 : shapeId === "kinetic-monolith" ? 1.42 : 1;
          const tex = await loadImageToCanvasTexture(primaryUrl, rt.maxAnisotropy, aspect);
          if (cancelled) {
            tex.dispose();
            return;
          }
          rt.currentMediaTex?.dispose();
          rt.currentMediaTex = tex;
          rt.materials.mediaPrimary.map = tex;
          rt.materials.mediaPrimary.needsUpdate = true;
          rt.requestRender();
        }
      } catch {
        // Keep fallback studio texture cleanly if decoding fails
      }

      // Flanking neighbor photos for multi-panel spatial ribbon
      if (previewableItems.length > 1 && !cancelled) {
        const prevItem =
          previewableItems[stepCircularIndex(activeIndex, -1, previewableItems.length)];
        const nextItem =
          previewableItems[stepCircularIndex(activeIndex, 1, previewableItems.length)];

        try {
          const prevUrl = prevItem ? await resolveUrl(prevItem) : null;
          if (prevUrl && !cancelled) {
            const texA = await loadImageToCanvasTexture(prevUrl, rt.maxAnisotropy, 1.05);
            if (cancelled) {
              texA.dispose();
            } else {
              rt.currentNeighborATex?.dispose();
              rt.currentNeighborATex = texA;
              rt.materials.mediaNeighborA.map = texA;
              rt.materials.mediaNeighborA.needsUpdate = true;
              rt.requestRender();
            }
          }
        } catch {
          // Ignore neighbor texture load failure
        }

        try {
          const nextUrl = nextItem ? await resolveUrl(nextItem) : null;
          if (nextUrl && !cancelled) {
            const texB = await loadImageToCanvasTexture(nextUrl, rt.maxAnisotropy, 1.05);
            if (cancelled) {
              texB.dispose();
            } else {
              rt.currentNeighborBTex?.dispose();
              rt.currentNeighborBTex = texB;
              rt.materials.mediaNeighborB.map = texB;
              rt.materials.mediaNeighborB.needsUpdate = true;
              rt.requestRender();
            }
          }
        } catch {
          // Ignore neighbor texture load failure
        }
      }
    };

    void loadAll();
    return () => {
      cancelled = true;
    };
  }, [activeId, activeIndex, activeItem, loadFullMediaUrl, previewableItems, shapeId, thumbnailUrls]);

  // Keyboard shortcuts (H zen mode, Space play/pause, Left/Right media, R reset camera, 1-5 shapes)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable)
      ) {
        return;
      }

      if (e.key === "h" || e.key === "H") {
        e.preventDefault();
        setHudCollapsed((v) => !v);
      } else if (e.key === " ") {
        e.preventDefault();
        setIsPlaying((v) => !v);
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        handleStepMedia(-1);
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        handleStepMedia(1);
      } else if (e.key === "r" || e.key === "R") {
        e.preventDefault();
        setCameraPreset("hero");
        runtimeRef.current?.startCameraPreset("hero", shapeId);
      } else if (/^[1-5]$/.test(e.key)) {
        const idx = Number(e.key) - 1;
        if (SHAPE_SPECS[idx]) {
          e.preventDefault();
          setShapeId(SHAPE_SPECS[idx].id);
        }
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [handleStepMedia, shapeId]);

  const shapeLabel = (id: Shape3DId): string => {
    switch (id) {
      case "obsidian-loop":
        return t.preview3dShapeObsidian;
      case "kinetic-monolith":
        return t.preview3dShapeMonolith;
      case "orbital-prism":
        return t.preview3dShapeOrbital;
      case "gallery-ribbon":
        return t.preview3dShapeRibbon;
      case "poly-crystal":
        return t.preview3dShapeCrystal;
    }
  };

  const finishLabel = (id: Finish3DId): string => {
    switch (id) {
      case "obsidian":
        return t.preview3dFinishObsidian;
      case "titanium":
        return t.preview3dFinishTitanium;
      case "studio-glass":
        return t.preview3dFinishGlass;
      case "warm-brass":
        return t.preview3dFinishBrass;
    }
  };

  const lightingLabel = (id: Lighting3DId): string => {
    switch (id) {
      case "darkroom":
        return t.preview3dLightDarkroom;
      case "gallery":
        return t.preview3dLightGallery;
      case "silver":
        return t.preview3dLightSilver;
    }
  };

  const cameraLabel = (id: CameraPreset3DId): string => {
    switch (id) {
      case "hero":
        return t.preview3dCamHero;
      case "closeup":
        return t.preview3dCamCloseup;
      case "top":
        return t.preview3dCamTop;
      case "side":
        return t.preview3dCamSide;
    }
  };

  const handleSelectCameraPreset = (preset: CameraPreset3DId) => {
    setCameraPreset(preset);
    runtimeRef.current?.startCameraPreset(preset, shapeId);
  };

  const handleCapturePng = () => {
    const slug = (activeItem?.title ?? shapeId)
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");
    runtimeRef.current?.captureSnapshot(`folio-3d-${slug || "render"}.png`);
  };

  const fallbackThumb = activeItem
    ? thumbnailUrls.get(activeItem.id) ?? activeItem.sampleUrl ?? null
    : null;

  return (
    <section
      data-testid="preview3d-stage"
      data-shape={shapeId}
      data-finish={finishId}
      data-lighting={lightingId}
      data-playing={String(isPlaying)}
      data-explode={explodeAmount.toFixed(2)}
      data-hud-collapsed={String(hudCollapsed)}
      data-media-id={activeItem?.id ?? ""}
      className="relative flex min-h-0 flex-1 flex-col overflow-hidden bg-[#111214]"
    >
      {/* Dedicated empty container for the Three.js WebGL canvas */}
      <div ref={canvasMountRef} className="absolute inset-0 h-full w-full" />

      {/* Graceful fallback if WebGL is unavailable or context is lost */}
      {(webglUnsupported || webglLost) && (
        <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-[#111214] p-6 text-center">
          {fallbackThumb && (
            <img
              src={fallbackThumb}
              alt={activeItem?.title ?? "Preview"}
              referrerPolicy="no-referrer"
              className="mb-4 max-h-64 rounded-xl border border-[#262930] object-contain"
            />
          )}
          <p className="font-display text-base font-semibold text-[#F2F3F5]">
            {t.preview3dFallbackTitle}
          </p>
          <p className="mt-1 max-w-md text-xs text-[#9499A3]">
            {t.preview3dFallbackBody}
          </p>
        </div>
      )}

      {/* Hidden quick local upload input */}
      <input
        ref={uploadInputRef}
        type="file"
        accept="image/*"
        multiple
        className="hidden"
        onChange={(e) => {
          if (e.target.files && e.target.files.length > 0) {
            onImportFiles(e.target.files);
          }
          e.target.value = "";
        }}
      />

      {/* Minimal Top-Left Spec Badge (solid/rgba surface, zero backdrop-blur over WebGL) */}
      <div className="pointer-events-none absolute left-4 top-4 z-10 flex max-w-[calc(100%-2rem)] items-start justify-between gap-3 sm:left-5 sm:top-5">
        <div className="pointer-events-auto flex items-center gap-3 rounded-xl border border-[#262930] bg-[#141518]/92 px-3.5 py-2.5 shadow-xl">
          <div className="min-w-0">
            <h1 className="truncate font-display text-sm font-semibold text-[#F2F3F5] sm:text-base">
              {activeItem?.title ?? t.preview3dTitle}
            </h1>
            <div className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-xs text-[#9499A3] tabular-nums">
              <span>{shapeLabel(shapeId)}</span>
              <span aria-hidden="true">·</span>
              <span>{finishLabel(finishId)}</span>
              {activeItem && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono text-[11px]">
                    {activeIndex + 1}/{previewableItems.length}
                  </span>
                </>
              )}
            </div>
          </div>

          <div className="flex items-center gap-1 border-l border-[#262930] pl-2.5 shrink-0">
            <button
              type="button"
              onClick={() => handleStepMedia(-1)}
              aria-label={t.previousItem}
              title={t.previousItem}
              className="flex h-8 w-8 items-center justify-center rounded-lg text-[#9499A3] transition-colors hover:bg-[#1F2229] hover:text-[#F2F3F5] cursor-pointer"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => handleStepMedia(1)}
              aria-label={t.nextItem}
              title={t.nextItem}
              className="flex h-8 w-8 items-center justify-center rounded-lg text-[#9499A3] transition-colors hover:bg-[#1F2229] hover:text-[#F2F3F5] cursor-pointer"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={handleCapturePng}
              aria-label={t.preview3dCapturePng}
              title={t.preview3dCapturePng}
              className="flex h-8 w-8 items-center justify-center rounded-lg text-[#9499A3] transition-colors hover:bg-[#1F2229] hover:text-[#F2B705] cursor-pointer"
            >
              <Camera className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Unified Collapsible Bottom Control Dock (Centered cleanly, zero side-panel occlusion, no backdrop-blur) */}
      <div className="pointer-events-none fixed inset-x-0 bottom-4 z-20 flex justify-center px-3">
        <div className="flex w-full max-w-[860px] flex-col items-center">
          {/* Collapse / Expand Cinema Mode Toggle Handle */}
          <button
            type="button"
            onClick={() => setHudCollapsed((v) => !v)}
            aria-expanded={!hudCollapsed}
            className="pointer-events-auto mb-1.5 inline-flex items-center gap-1.5 rounded-lg border border-[#262930] bg-[#141518]/95 px-3 py-1 text-[11px] font-medium text-[#C8CDD6] shadow-lg transition-colors hover:border-[#3A3F4B] hover:text-[#F2F3F5] cursor-pointer whitespace-nowrap"
          >
            {hudCollapsed ? (
              <>
                <ChevronUp className="h-3.5 w-3.5 text-[#F2B705]" />
                <span>{t.preview3dShowControls}</span>
              </>
            ) : (
              <>
                <ChevronDown className="h-3.5 w-3.5 text-[#9499A3]" />
                <span>{t.preview3dHideControls}</span>
              </>
            )}
          </button>

          {/* Main Consolidated Bottom Dock */}
          {!hudCollapsed && (
            <div className="pointer-events-auto w-full rounded-2xl border border-[#262930] bg-[#141518]/95 p-3 shadow-2xl">
          {/* Top row: Tab selector + Play/Pause + Reset Camera */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#262930] pb-2.5">
            <div role="tablist" aria-label={t.preview3dControlsLabel} className="flex items-center gap-1">
              {(
                [
                  { id: "shape", label: t.preview3dTabShape, icon: Layers },
                  { id: "finish", label: t.preview3dTabFinish, icon: Sparkles },
                  { id: "motion", label: t.preview3dTabMotion, icon: Sliders },
                  { id: "media", label: t.preview3dTabMedia, icon: Camera },
                ] as Array<{ id: DockTabId; label: string; icon: typeof Layers }>
              ).map((tab) => {
                const active = activeTab === tab.id;
                const Icon = tab.icon;
                return (
                  <button
                    key={tab.id}
                    role="tab"
                    type="button"
                    aria-selected={active}
                    onClick={() => setActiveTab(tab.id)}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                      active
                        ? "bg-[#252831] text-[#F2B705]"
                        : "text-[#9499A3] hover:bg-[#1F2229] hover:text-[#F2F3F5]"
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => setIsPlaying((v) => !v)}
                aria-pressed={isPlaying}
                className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  isPlaying
                    ? "bg-[#F2B705] text-[#111214] hover:bg-[#F5C533]"
                    : "border border-[#2E323C] bg-[#1B1E24] text-[#F2F3F5] hover:bg-[#252831]"
                }`}
              >
                {isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                <span>{isPlaying ? t.preview3dPause : t.preview3dPlay}</span>
              </button>
              <button
                type="button"
                onClick={() => handleSelectCameraPreset("hero")}
                aria-label={t.preview3dResetView}
                title={t.preview3dResetView}
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#262930] bg-[#181A1F] text-[#9499A3] transition-colors hover:text-[#F2F3F5] cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          {/* Tab Panel Content */}
          <div className="pt-2.5">
            {activeTab === "shape" && (
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  {SHAPE_SPECS.map((spec) => {
                    const active = shapeId === spec.id;
                    return (
                      <button
                        key={spec.id}
                        type="button"
                        aria-pressed={active}
                        onClick={() => setShapeId(spec.id)}
                        className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                          active
                            ? "border-[#F2B705] bg-[#F2B705]/15 text-[#F2B705]"
                            : "border-[#262930] bg-[#181A1F] text-[#C8CDD6] hover:border-[#3A3F4B] hover:text-[#F2F3F5]"
                        }`}
                      >
                        {shapeLabel(spec.id)}
                      </button>
                    );
                  })}
                </div>
                <div className="flex items-center gap-2.5">
                  <label
                    htmlFor="preview3d-explode-quick"
                    className="text-xs text-[#9499A3] whitespace-nowrap"
                  >
                    {t.preview3dExplode}
                  </label>
                  <input
                    id="preview3d-explode-quick"
                    type="range"
                    min={0}
                    max={100}
                    value={Math.round(explodeAmount * 100)}
                    onChange={(e) => setExplodeAmount(Number(e.target.value) / 100)}
                    className="darkroom-range w-24 sm:w-28"
                  />
                  <span className="w-8 text-right font-mono text-[11px] text-[#C8CDD6] tabular-nums">
                    {Math.round(explodeAmount * 100)}%
                  </span>
                </div>
              </div>
            )}

            {activeTab === "finish" && (
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-1.5">
                  {(Object.keys(FINISH_SPECS) as Finish3DId[]).map((fid) => {
                    const spec = FINISH_SPECS[fid];
                    const active = finishId === fid;
                    return (
                      <button
                        key={fid}
                        type="button"
                        aria-pressed={active}
                        onClick={() => setFinishId(fid)}
                        className={`inline-flex items-center gap-2 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                          active
                            ? "border-[#F2B705] bg-[#252831] text-[#F2F3F5]"
                            : "border-[#262930] bg-[#181A1F] text-[#9499A3] hover:border-[#3A3F4B] hover:text-[#F2F3F5]"
                        }`}
                      >
                        <span
                          aria-hidden="true"
                          className="h-3 w-3 rounded-sm border border-white/20"
                          style={{ backgroundColor: spec.swatchHex }}
                        />
                        <span>{finishLabel(fid)}</span>
                      </button>
                    );
                  })}
                </div>

                <div className="flex items-center gap-1.5">
                  <span className="text-xs text-[#9499A3] whitespace-nowrap">{t.preview3dLighting}:</span>
                  {(Object.keys(LIGHTING_SPECS) as Lighting3DId[]).map((lid) => {
                    const active = lightingId === lid;
                    return (
                      <button
                        key={lid}
                        type="button"
                        aria-pressed={active}
                        onClick={() => setLightingId(lid)}
                        className={`rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                          active
                            ? "border-[#F2B705] bg-[#F2B705]/15 text-[#F2B705]"
                            : "border-[#262930] bg-[#181A1F] text-[#9499A3] hover:text-[#F2F3F5]"
                        }`}
                      >
                        {lightingLabel(lid)}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {activeTab === "motion" && (
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-3">
                  <div className="flex items-center gap-2">
                    <label htmlFor="preview3d-speed" className="text-xs text-[#9499A3] whitespace-nowrap">
                      {t.preview3dSpeed}
                    </label>
                    <input
                      id="preview3d-speed"
                      type="range"
                      min={0}
                      max={250}
                      step={10}
                      value={Math.round(motionSpeed * 100)}
                      onChange={(e) => setMotionSpeed(Number(e.target.value) / 100)}
                      className="darkroom-range w-24"
                    />
                    <span className="w-9 font-mono text-[11px] text-[#C8CDD6] tabular-nums">
                      {motionSpeed.toFixed(1)}×
                    </span>
                  </div>

                  <button
                    type="button"
                    aria-pressed={organicMorph}
                    onClick={() => setOrganicMorph((v) => !v)}
                    className={`rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                      organicMorph
                        ? "border-[#F2B705] bg-[#F2B705]/15 text-[#F2B705]"
                        : "border-[#262930] bg-[#181A1F] text-[#9499A3] hover:text-[#F2F3F5]"
                    }`}
                  >
                    {t.preview3dOrganicPulse}
                  </button>
                </div>

                <div className="flex items-center gap-1.5">
                  <span className="text-xs text-[#9499A3] whitespace-nowrap">{t.preview3dCamera}:</span>
                  {(["hero", "closeup", "top", "side"] as CameraPreset3DId[]).map((cam) => {
                    const active = cameraPreset === cam;
                    return (
                      <button
                        key={cam}
                        type="button"
                        aria-pressed={active}
                        onClick={() => handleSelectCameraPreset(cam)}
                        className={`rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                          active
                            ? "border-[#F2B705] bg-[#252831] text-[#F2B705]"
                            : "border-[#262930] bg-[#181A1F] text-[#9499A3] hover:text-[#F2F3F5]"
                        }`}
                      >
                        {cameraLabel(cam)}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {activeTab === "media" && (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => uploadInputRef.current?.click()}
                  className="flex h-12 shrink-0 items-center gap-1.5 rounded-lg border border-dashed border-[#3A3F4B] bg-[#181A1F] px-3 text-xs font-medium text-[#C8CDD6] transition-colors hover:border-[#F2B705] hover:text-[#F2B705] cursor-pointer whitespace-nowrap"
                >
                  <Upload className="h-3.5 w-3.5" />
                  <span>{t.preview3dUploadPhoto}</span>
                </button>
                <div className="flex min-w-0 flex-1 items-center gap-2 overflow-x-auto pb-0.5">
                  {previewableItems.map((item) => {
                    const thumb = thumbnailUrls.get(item.id) ?? item.sampleUrl ?? null;
                    const active = item.id === activeItem?.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => onSelectActiveId(item.id)}
                        aria-label={item.title}
                        aria-pressed={active}
                        className={`relative h-12 w-16 shrink-0 overflow-hidden rounded-lg border transition-colors cursor-pointer ${
                          active
                            ? "border-[#F2B705] ring-1 ring-[#F2B705]"
                            : "border-[#262930] opacity-75 hover:opacity-100"
                        }`}
                      >
                        {thumb ? (
                          <img
                            src={thumb}
                            alt={item.title}
                            referrerPolicy="no-referrer"
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <div className="flex h-full w-full items-center justify-center bg-[#1B1E24] text-[10px] text-[#9499A3]">
                            {item.title.slice(0, 6)}
                          </div>
                        )}
                      </button>
                    );
                  })}
                </div>
                {activeItem && (
                  <button
                    type="button"
                    onClick={() => onOpenTriage(activeItem.id)}
                    className="hidden sm:inline-flex h-12 shrink-0 items-center rounded-lg border border-[#262930] bg-[#181A1F] px-3 text-xs font-medium text-[#C8CDD6] transition-colors hover:border-[#3A3F4B] hover:text-[#F2F3F5] cursor-pointer whitespace-nowrap"
                  >
                    {t.tileInspect}
                  </button>
                )}
              </div>
            )}
          </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
