import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  Bug,
  Droplets,
  FlaskConical,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Sprout,
  Sun,
  Sunrise,
  Sunset,
  Wind,
} from 'lucide-react';
import { PLANTS } from '../data/plants';
import { Plant } from '../types';
import { audioEngine } from '../utils/audio';

type SimSpecies = 'supari' | 'coconut' | 'mango' | 'lemon' | 'monstera';

interface SimSpeciesConfig {
  id: SimSpecies;
  label: string;
  plantId: string;
  hint: string;
  fruitColor: string;
  leafColor: string;
  trunkColor: string;
}

const SPECIES_LIST: SimSpeciesConfig[] = [
  { id: 'supari', label: 'Supari Palm', plantId: 'supari-areca-palm', hint: 'Loves steady moisture & bright sun', fruitColor: '#F4A236', leafColor: '#3A8A45', trunkColor: '#8B9A68' },
  { id: 'coconut', label: 'Coconut Tree', plantId: 'govardhan-coconut', hint: 'Thrives in strong sun & warm breeze', fruitColor: '#76B947', leafColor: '#2F7D3E', trunkColor: '#8A6242' },
  { id: 'mango', label: 'Mango Tree', plantId: 'mango-tree', hint: 'Needs full sun & seasonal feed', fruitColor: '#FFB703', leafColor: '#2A6D35', trunkColor: '#69452C' },
  { id: 'lemon', label: 'Lemon Tree', plantId: 'lemon-tree', hint: 'Spray neem if tiny bugs visit buds', fruitColor: '#FFE047', leafColor: '#337E40', trunkColor: '#735035' },
  { id: 'monstera', label: 'Monstera', plantId: 'monstera-deliciosa', hint: 'Prefers softer morning sun', fruitColor: '#C6FF3D', leafColor: '#235E3A', trunkColor: '#2A6440' },
];

interface PlantSimulatorHeroProps {
  isNight: boolean;
  onExploreShop: () => void;
  onInspectPlant: (plant: Plant) => void;
}

export const PlantSimulatorHero: React.FC<PlantSimulatorHeroProps> = ({
  isNight,
  onExploreShop,
  onInspectPlant,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [use2D, setUse2D] = useState(false);

  // Live Plant Simulator state
  const [species, setSpecies] = useState<SimSpecies>('coconut');
  const [water, setWater] = useState(62);
  const [sunHeight, setSunHeight] = useState(isNight ? 18 : 68); // 0 = night/horizon, 100 = high noon
  const [nutrients, setNutrients] = useState(58);
  const [pestCount, setPestCount] = useState(2); // start with 2 tiny pests so user can immediately spray insecticide!
  const [growth, setGrowth] = useState(54); // 10..100
  const [statusMsg, setStatusMsg] = useState('Try watering, raising the sun, or spraying insecticide!');

  // Refs synced into the Three.js loop so the WebGL canvas never tears down
  const simRef = useRef({
    species: 'coconut' as SimSpecies,
    water: 62,
    sunHeight: isNight ? 18 : 68,
    nutrients: 58,
    pestCount: 2,
    growth: 54,
    waterBurst: 0,
    sprayBurst: 0,
    fertBurst: 0,
    mistBurst: 0,
  });

  useEffect(() => {
    simRef.current.species = species;
    simRef.current.water = water;
    simRef.current.sunHeight = sunHeight;
    simRef.current.nutrients = nutrients;
    simRef.current.pestCount = pestCount;
    simRef.current.growth = growth;
  }, [species, water, sunHeight, nutrients, pestCount, growth]);

  // Sync sun angle subtly when user flips Day/Night in the taskbar
  useEffect(() => {
    setSunHeight((prev) => (isNight ? Math.min(prev, 22) : Math.max(prev, 65)));
  }, [isNight]);

  // Gentle real-time decay tick (drying soil, slow growth when cared for)
  useEffect(() => {
    const timer = window.setInterval(() => {
      const sunFactor = simRef.current.sunHeight / 100;
      setWater((w) => Math.max(8, Number((w - (0.35 + sunFactor * 0.55)).toFixed(1))));
      setNutrients((n) => Math.max(15, Number((n - 0.18).toFixed(1))));

      const wellFed =
        simRef.current.water >= 38 &&
        simRef.current.water <= 88 &&
        simRef.current.sunHeight >= 30 &&
        simRef.current.pestCount === 0;
      if (wellFed) {
        setGrowth((g) => Math.min(100, Number((g + 0.55).toFixed(1))));
      }
    }, 1800);
    return () => window.clearInterval(timer);
  }, []);

  const health = Math.round(
    Math.max(
      12,
      Math.min(
        100,
        (100 - Math.abs(water - 66) * 1.15) * 0.36 +
          (100 - Math.abs(sunHeight - (species === 'monstera' ? 48 : 72)) * 0.85) * 0.24 +
          nutrients * 0.22 +
          Math.max(0, 100 - pestCount * 20) * 0.18,
      ),
    ),
  );

  const stageLabel =
    growth < 30 ? 'Seedling' : growth < 60 ? 'Sapling' : growth < 85 ? 'Young Tree' : 'Thriving Giant';

  const currentSpeciesCfg = SPECIES_LIST.find((s) => s.id === species) ?? SPECIES_LIST[0];

  // Action handlers
  const handleWater = () => {
    audioEngine.playDrop();
    simRef.current.waterBurst = 1.6;
    setWater((w) => Math.min(100, w + 22));
    setGrowth((g) => Math.min(100, g + 2.5));
    setStatusMsg('Splash! Cool water soaked into the soil.');
  };

  const handleInsecticide = () => {
    audioEngine.playPop();
    simRef.current.sprayBurst = 1.8;
    setPestCount(0);
    setStatusMsg('Neem insecticide mist cleared every leaf bug! Pest shield 100%.');
  };

  const handleFertilise = () => {
    audioEngine.playBloom();
    simRef.current.fertBurst = 1.7;
    setNutrients((n) => Math.min(100, n + 28));
    setGrowth((g) => Math.min(100, g + 5.5));
    setStatusMsg('Organic compost boost! Watch your plant grow taller.');
  };

  const handleMist = () => {
    audioEngine.playDrop();
    simRef.current.mistBurst = 1.4;
    setWater((w) => Math.min(100, w + 8));
    setStatusMsg('Fresh leaf mist cleared dust and perked up drooping fronds!');
  };

  const handleSpawnPests = () => {
    audioEngine.playClick();
    setPestCount((c) => Math.min(6, Math.max(3, c + 2)));
    setStatusMsg('Oh no! Tiny pests landed on the leaves—spray Insecticide to clear them!');
  };

  const handleReset = () => {
    audioEngine.playClick();
    setWater(60);
    setSunHeight(70);
    setNutrients(55);
    setPestCount(2);
    setGrowth(45);
    setStatusMsg('Fresh sapling potted and ready for your care!');
  };

  // Three.js 3D Simulator Scene
  useEffect(() => {
    if (use2D) return;
    const container = mountRef.current;
    if (!container) return;

    const probeCanvas = document.createElement('canvas');
    const gl = probeCanvas.getContext('webgl2') || probeCanvas.getContext('webgl');
    if (!gl) {
      setUse2D(true);
      return;
    }
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpuStr = String(gl.getParameter(param) || '');
    const isSoftwareGl = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpuStr);
    gl.getExtension('WEBGL_lose_context')?.loseContext();

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        alpha: false,
        powerPreference: 'high-performance',
      });
    } catch {
      setUse2D(true);
      return;
    }

    const width = container.clientWidth || 640;
    const height = container.clientHeight || 500;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.replaceChildren();
    container.appendChild(renderer.domElement);

    const onLost = (e: Event) => {
      e.preventDefault();
      setUse2D(true);
    };
    renderer.domElement.addEventListener('webglcontextlost', onLost);

    const scene = new THREE.Scene();
    const skyColor = new THREE.Color('#244738');
    scene.background = skyColor;
    scene.fog = new THREE.Fog('#244738', 11, 26);

    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 60);
    camera.position.set(0.3, 2.9, 7.6);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enablePan = false;
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.06;
    controls.target.set(0, 1.5, 0);
    controls.minDistance = 4.5;
    controls.maxDistance = 12;
    controls.maxPolarAngle = Math.PI * 0.49;

    // 3-point warm/cool lighting rig
    const hemi = new THREE.HemisphereLight(0xdff7ec, 0x193125, 1.1);
    scene.add(hemi);
    const sunLight = new THREE.DirectionalLight(0xffe9b0, 2.6);
    sunLight.position.set(3.5, 5.5, 4);
    if (!isSoftwareGl) {
      sunLight.castShadow = true;
      sunLight.shadow.mapSize.set(1024, 1024);
      sunLight.shadow.bias = -0.0005;
      sunLight.shadow.normalBias = 0.02;
    }
    scene.add(sunLight);
    const rimLight = new THREE.DirectionalLight(0xc8b6ff, 0.9);
    rimLight.position.set(-5, 3, -5);
    scene.add(rimLight);

    // Ground terrace disc
    const groundMat = new THREE.MeshStandardMaterial({ color: '#1F3F30', roughness: 0.95 });
    const ground = new THREE.Mesh(new THREE.CylinderGeometry(7.2, 7.5, 0.3, 48), groundMat);
    ground.position.y = -0.15;
    ground.receiveShadow = true;
    scene.add(ground);

    // Soft glowing Sun sphere on an arc
    const sunMat = new THREE.MeshBasicMaterial({ color: '#FFE066' });
    const sunMesh = new THREE.Mesh(new THREE.SphereGeometry(0.55, 24, 24), sunMat);
    const sunHalo = new THREE.Mesh(
      new THREE.SphereGeometry(0.88, 20, 20),
      new THREE.MeshBasicMaterial({ color: '#FFB703', transparent: true, opacity: 0.28, depthWrite: false }),
    );
    sunMesh.add(sunHalo);
    scene.add(sunMesh);

    // Stars for night / dusk
    const starPos = new Float32Array(120 * 3);
    for (let i = 0; i < 120; i++) {
      const ang = Math.random() * Math.PI * 2;
      const rad = 7 + Math.random() * 6;
      starPos[i * 3] = Math.cos(ang) * rad;
      starPos[i * 3 + 1] = 3.5 + Math.random() * 5;
      starPos[i * 3 + 2] = Math.sin(ang) * rad;
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
    const starMat = new THREE.PointsMaterial({ color: '#F4EFE6', size: 0.08, transparent: true, opacity: 0 });
    scene.add(new THREE.Points(starGeo, starMat));

    // Composite Terracotta Pot Group
    const potGroup = new THREE.Group();
    const potMat = new THREE.MeshStandardMaterial({ color: '#C6744B', roughness: 0.78 });
    const potBody = new THREE.Mesh(new THREE.CylinderGeometry(1.12, 0.82, 1.32, 32), potMat);
    potBody.position.y = 0.66;
    potBody.castShadow = true;
    potBody.receiveShadow = true;
    potGroup.add(potBody);

    const potRim = new THREE.Mesh(new THREE.TorusGeometry(1.14, 0.11, 14, 36), potMat);
    potRim.rotation.x = Math.PI / 2;
    potRim.position.y = 1.3;
    potGroup.add(potRim);

    const soilMat = new THREE.MeshStandardMaterial({ color: '#5A3A24', roughness: 0.96 });
    const soilDisc = new THREE.Mesh(new THREE.CylinderGeometry(1.04, 1.0, 0.1, 32), soilMat);
    soilDisc.position.y = 1.28;
    soilDisc.receiveShadow = true;
    potGroup.add(soilDisc);
    scene.add(potGroup);

    // Plant Root Group (pivots from soil top)
    const plantRoot = new THREE.Group();
    plantRoot.position.y = 1.3;
    scene.add(plantRoot);

    const disposePlantTree = () => {
      const disposedGeos = new Set<THREE.BufferGeometry>();
      const disposedMats = new Set<THREE.Material>();
      plantRoot.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          if (obj.geometry && !disposedGeos.has(obj.geometry)) {
            disposedGeos.add(obj.geometry);
            obj.geometry.dispose();
          }
          const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
          mats.forEach((m) => {
            if (m && !disposedMats.has(m)) {
              disposedMats.add(m);
              m.dispose();
            }
          });
        }
      });
      while (plantRoot.children.length > 0) {
        plantRoot.remove(plantRoot.children[0]);
      }
    };

    const buildPlantMesh = (sp: SimSpecies) => {
      disposePlantTree();
      const cfg = SPECIES_LIST.find((s) => s.id === sp) ?? SPECIES_LIST[0];
      const trunkMat = new THREE.MeshStandardMaterial({ color: cfg.trunkColor, roughness: 0.86 });
      const leafMat = new THREE.MeshStandardMaterial({ color: cfg.leafColor, roughness: 0.56 });
      const leafDarkMat = new THREE.MeshStandardMaterial({ color: '#1B4B2A', roughness: 0.62 });
      const fruitMat = new THREE.MeshStandardMaterial({ color: cfg.fruitColor, roughness: 0.34 });

      if (sp === 'supari' || sp === 'coconut') {
        const h = sp === 'supari' ? 2.55 : 2.3;
        const rTop = sp === 'supari' ? 0.1 : 0.13;
        const rBot = sp === 'supari' ? 0.16 : 0.22;
        const trunk = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBot, h, 14), trunkMat);
        trunk.position.y = h / 2;
        trunk.castShadow = true;
        plantRoot.add(trunk);

        // Ring ridges on palm trunk
        for (let i = 1; i <= 6; i++) {
          const ring = new THREE.Mesh(new THREE.TorusGeometry(rBot - (i * (rBot - rTop)) / 7 + 0.01, 0.018, 6, 16), leafDarkMat);
          ring.rotation.x = Math.PI / 2;
          ring.position.y = (h / 7) * i;
          plantRoot.add(ring);
        }

        // Arching feather fronds
        const frondCount = 8;
        for (let i = 0; i < frondCount; i++) {
          const ang = (Math.PI * 2 * i) / frondCount;
          const frondHolder = new THREE.Group();
          frondHolder.position.y = h - 0.05;
          frondHolder.rotation.y = ang;

          const stem = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.05, 1.35), leafDarkMat);
          stem.position.set(0, 0.18, 0.62);
          stem.rotation.x = -0.35;
          frondHolder.add(stem);

          const blade = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.03, 1.4), i % 2 === 0 ? leafMat : leafDarkMat);
          blade.position.set(0, 0.15, 0.72);
          blade.rotation.x = 0.25;
          blade.castShadow = true;
          frondHolder.add(blade);
          plantRoot.add(frondHolder);
        }

        // Hanging Coconut or Supari nut cluster
        const nutCount = sp === 'coconut' ? 4 : 7;
        for (let i = 0; i < nutCount; i++) {
          const a = (Math.PI * 2 * i) / nutCount;
          const r = sp === 'coconut' ? 0.16 : 0.085;
          const dist = sp === 'coconut' ? 0.24 : 0.19;
          const nut = new THREE.Mesh(new THREE.SphereGeometry(r, 14, 12), fruitMat);
          nut.position.set(Math.cos(a) * dist, h - (sp === 'coconut' ? 0.24 : 0.34), Math.sin(a) * dist);
          plantRoot.add(nut);
        }
      } else if (sp === 'mango' || sp === 'lemon') {
        const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.18, 1.5, 12), trunkMat);
        trunk.position.y = 0.75;
        trunk.castShadow = true;
        plantRoot.add(trunk);

        const puffs: [number, number, number, number][] = [
          [0, 1.95, 0, 0.92],
          [-0.58, 1.68, 0.28, 0.68],
          [0.62, 1.72, -0.22, 0.66],
          [0.12, 1.75, 0.56, 0.62],
          [-0.18, 1.7, -0.58, 0.6],
        ];
        puffs.forEach(([px, py, pz, pr], idx) => {
          const bush = new THREE.Mesh(new THREE.IcosahedronGeometry(pr, 1), idx % 2 === 0 ? leafMat : leafDarkMat);
          bush.position.set(px, py, pz);
          bush.castShadow = true;
          plantRoot.add(bush);
        });

        // Fruits
        const fruitPos: [number, number, number][] = [
          [0.52, 1.48, 0.42],
          [-0.54, 1.56, 0.36],
          [0.24, 2.02, 0.76],
          [-0.25, 1.42, -0.45],
          [0.68, 1.88, -0.15],
        ];
        fruitPos.forEach(([fx, fy, fz]) => {
          const f = new THREE.Mesh(
            sp === 'mango' ? new THREE.SphereGeometry(0.13, 14, 12) : new THREE.SphereGeometry(0.1, 14, 12),
            fruitMat,
          );
          if (sp === 'mango') f.scale.set(0.88, 1.18, 0.88);
          f.position.set(fx, fy, fz);
          plantRoot.add(f);
        });
      } else {
        // Monstera lush sculptural leaves
        for (let i = 0; i < 6; i++) {
          const ang = (Math.PI * 2 * i) / 6;
          const h = 1.05 + (i % 3) * 0.35;
          const g = new THREE.Group();
          g.rotation.y = ang;
          const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.05, h, 8), trunkMat);
          stem.position.set(0, h / 2, 0.25);
          stem.rotation.x = 0.28;
          g.add(stem);
          const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.54, 14, 10), i % 2 === 0 ? leafMat : leafDarkMat);
          leaf.scale.set(1.0, 0.12, 1.25);
          leaf.position.set(0, h + 0.05, 0.65);
          leaf.rotation.x = 0.42;
          leaf.castShadow = true;
          g.add(leaf);
          plantRoot.add(g);
        }
      }
    };

    let currentBuiltSpecies = simRef.current.species;
    buildPlantMesh(currentBuiltSpecies);

    // Animated tiny buzzing Pest Bugs (up to 6)
    const bugs: { mesh: THREE.Group; phase: number; radius: number; height: number }[] = [];
    const bugBodyMat = new THREE.MeshStandardMaterial({ color: '#2B1F1B', roughness: 0.45 });
    const wingMat = new THREE.MeshBasicMaterial({ color: '#FDE8EF', transparent: true, opacity: 0.72, side: THREE.DoubleSide });
    for (let i = 0; i < 6; i++) {
      const bg = new THREE.Group();
      const body = new THREE.Mesh(new THREE.SphereGeometry(0.08, 10, 8), bugBodyMat);
      bg.add(body);
      const wingL = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 0.08), wingMat);
      wingL.position.set(-0.09, 0.05, 0);
      wingL.rotation.x = Math.PI / 2.4;
      bg.add(wingL);
      const wingR = wingL.clone();
      wingR.position.x = 0.09;
      bg.add(wingR);
      scene.add(bg);
      bugs.push({ mesh: bg, phase: i * 1.15, radius: 0.95 + (i % 3) * 0.28, height: 2.3 + (i % 3) * 0.45 });
    }

    // Water Droplets, Insecticide Mist, & Fertiliser Sparkle Particles
    const waterDrops = new THREE.Group();
    const dropMat = new THREE.MeshBasicMaterial({ color: '#58C4FF' });
    const dropItems: THREE.Mesh[] = [];
    for (let i = 0; i < 24; i++) {
      const d = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 8), dropMat);
      d.scale.set(0.75, 1.45, 0.75);
      d.visible = false;
      d.userData = { angle: (i * 1.7) % (Math.PI * 2), r: 0.2 + (i % 5) * 0.19, yOff: (i % 6) * 0.35 };
      waterDrops.add(d);
      dropItems.push(d);
    }
    scene.add(waterDrops);

    const sprayMat = new THREE.MeshBasicMaterial({ color: '#C6FF3D', transparent: true, opacity: 0.45, depthWrite: false });
    const sprayPuffs: THREE.Mesh[] = [];
    for (let i = 0; i < 16; i++) {
      const p = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 10), sprayMat);
      p.visible = false;
      p.userData = { angle: (i * Math.PI * 2) / 16, r: 0.55 + (i % 3) * 0.28, yOff: (i % 4) * 0.32 };
      scene.add(p);
      sprayPuffs.push(p);
    }

    const fertMat = new THREE.MeshBasicMaterial({ color: '#FFD166' });
    const fertOrbs: THREE.Mesh[] = [];
    for (let i = 0; i < 16; i++) {
      const o = new THREE.Mesh(new THREE.OctahedronGeometry(0.065), fertMat);
      o.visible = false;
      o.userData = { angle: (i * 1.9) % (Math.PI * 2), r: 0.35 + (i % 4) * 0.25, yOff: (i % 5) * 0.3 };
      scene.add(o);
      fertOrbs.push(o);
    }

    if (!isSoftwareGl) renderer.compile(scene, camera);

    const onResize = () => {
      if (!container) return;
      const w = container.clientWidth || 640;
      const h = container.clientHeight || 500;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);

    // Pre-allocated color helpers (zero GC inside tick)
    const cDry = new THREE.Color('#9E7A58');
    const cWet = new THREE.Color('#2E1B10');
    const cSkyNight = new THREE.Color('#0E1D21');
    const cSkyDawn = new THREE.Color('#4B334E');
    const cSkyDay = new THREE.Color('#2F6F65');
    const tmpSky = new THREE.Color();

    let frameId = 0;
    let disposed = false;
    const clock = new THREE.Clock();

    function afterDraw(cb: () => void) {
      const ctxGl = renderer.getContext() as WebGL2RenderingContext;
      const sync = ctxGl.fenceSync ? ctxGl.fenceSync(ctxGl.SYNC_GPU_COMMANDS_COMPLETE, 0) : null;
      ctxGl.flush();
      const poll = () => {
        if (disposed) return;
        const st = sync && ctxGl.getSyncParameter(sync, ctxGl.SYNC_STATUS);
        if (sync && st === ctxGl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) ctxGl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    const tick = () => {
      if (disposed) return;
      const dt = Math.min(clock.getDelta(), 0.08);
      const t = clock.elapsedTime;
      const st = simRef.current;

      // Rebuild plant silhouette smoothly if user switches species
      if (st.species !== currentBuiltSpecies) {
        currentBuiltSpecies = st.species;
        buildPlantMesh(currentBuiltSpecies);
      }

      // Move Sun along a dramatic sky arc
      const sunNorm = st.sunHeight / 100;
      const sunAngle = THREE.MathUtils.lerp(-0.2, Math.PI * 0.44, sunNorm);
      sunMesh.position.set(Math.cos(sunAngle) * 5.6 - 0.6, Math.sin(sunAngle) * 5.1 + 0.6, -2.5);
      sunLight.position.set(sunMesh.position.x, Math.max(1.5, sunMesh.position.y), 4.0);
      sunLight.intensity = THREE.MathUtils.lerp(0.35, 3.1, sunNorm);
      sunMesh.visible = sunNorm > 0.06;

      // Sky color interpolation (Night -> Dawn/Dusk -> Lush Daylight)
      if (sunNorm < 0.38) {
        tmpSky.lerpColors(cSkyNight, cSkyDawn, sunNorm / 0.38);
      } else {
        tmpSky.lerpColors(cSkyDawn, cSkyDay, (sunNorm - 0.38) / 0.62);
      }
      skyColor.copy(tmpSky);
      if (scene.fog) scene.fog.color.copy(tmpSky);
      starMat.opacity = Math.max(0, (0.45 - sunNorm) * 2.0);

      // Soil darkens physically as water increases
      soilMat.color.lerpColors(cDry, cWet, THREE.MathUtils.clamp(st.water / 100, 0, 1));

      // Plant scale follows Growth & gentle droop/sway follows water stress
      const targetScale = 0.52 + (st.growth / 100) * 0.66;
      const curScale = THREE.MathUtils.damp(plantRoot.scale.y, targetScale, 4.0, dt);
      plantRoot.scale.set(curScale, curScale, curScale);
      const droop = st.water < 32 ? (32 - st.water) * 0.008 : 0;
      plantRoot.rotation.z = Math.sin(t * 1.4) * 0.025 + droop;

      // Animated pest bugs orbiting leaves
      bugs.forEach((b, i) => {
        b.mesh.visible = i < st.pestCount;
        if (b.mesh.visible) {
          const ang = t * 1.8 + b.phase;
          b.mesh.position.set(
            Math.cos(ang) * b.radius,
            b.height * curScale + Math.sin(t * 4 + b.phase) * 0.14,
            Math.sin(ang) * b.radius,
          );
          b.mesh.rotation.y = -ang;
        }
      });

      // Water droplets particle burst
      if (st.waterBurst > 0 || st.mistBurst > 0) {
        const activeTimer = Math.max(st.waterBurst, st.mistBurst);
        dropItems.forEach((d) => {
          d.visible = true;
          const progress = ((1.6 - activeTimer) * 2.6 + d.userData.yOff) % 1;
          d.position.set(
            Math.cos(d.userData.angle) * d.userData.r,
            3.6 - progress * 2.45,
            Math.sin(d.userData.angle) * d.userData.r,
          );
        });
        st.waterBurst = Math.max(0, st.waterBurst - dt);
        st.mistBurst = Math.max(0, st.mistBurst - dt);
      } else {
        dropItems.forEach((d) => {
          d.visible = false;
        });
      }

      // Insecticide mist burst
      if (st.sprayBurst > 0) {
        const prog = 1 - st.sprayBurst / 1.8;
        sprayMat.opacity = (1 - prog) * 0.55;
        sprayPuffs.forEach((p) => {
          p.visible = true;
          const spread = p.userData.r * (0.4 + prog * 1.45);
          p.position.set(
            Math.cos(p.userData.angle + prog * 1.5) * spread,
            1.7 + p.userData.yOff + prog * 0.75,
            Math.sin(p.userData.angle + prog * 1.5) * spread,
          );
          const sc = 0.65 + prog * 1.3;
          p.scale.set(sc, sc, sc);
        });
        st.sprayBurst = Math.max(0, st.sprayBurst - dt);
      } else {
        sprayPuffs.forEach((p) => {
          p.visible = false;
        });
      }

      // Fertiliser rising sparkle orbs
      if (st.fertBurst > 0) {
        const prog = 1 - st.fertBurst / 1.7;
        fertOrbs.forEach((o) => {
          o.visible = true;
          o.position.set(
            Math.cos(o.userData.angle + t * 2) * o.userData.r,
            1.25 + o.userData.yOff + prog * 2.1,
            Math.sin(o.userData.angle + t * 2) * o.userData.r,
          );
          o.rotation.y += dt * 4;
        });
        st.fertBurst = Math.max(0, st.fertBurst - dt);
      } else {
        fertOrbs.forEach((o) => {
          o.visible = false;
        });
      }

      controls.update();
      renderer.render(scene, camera);

      if (isSoftwareGl) afterDraw(tick);
      else frameId = requestAnimationFrame(tick);
    };

    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener('resize', onResize);
      renderer.domElement.removeEventListener('webglcontextlost', onLost);
      controls.dispose();
      disposePlantTree();
      starGeo.dispose();
      starMat.dispose();
      potMat.dispose();
      soilMat.dispose();
      groundMat.dispose();
      sunMat.dispose();
      bugBodyMat.dispose();
      wingMat.dispose();
      dropMat.dispose();
      sprayMat.dispose();
      fertMat.dispose();
      renderer.dispose();
    };
  }, [use2D]);

  const handleOpenSpeciesInShop = () => {
    const match = PLANTS.find((p) => p.id === currentSpeciesCfg.plantId);
    if (match) onInspectPlant(match);
  };

  return (
    <section
      id="hero"
      className="relative min-h-[90vh] w-full overflow-hidden pt-20 pb-12 px-4 sm:px-6 lg:px-10 flex items-center"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 left-1/4 h-[420px] w-[420px] rounded-full blur-[110px]"
        style={{ background: isNight ? 'rgba(198,255,61,0.12)' : 'rgba(198,255,61,0.3)' }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute bottom-10 right-10 h-[360px] w-[360px] rounded-full blur-[110px]"
        style={{ background: isNight ? 'rgba(255,127,168,0.14)' : 'rgba(200,182,255,0.4)' }}
      />

      <div className="relative z-10 mx-auto w-full max-w-[1380px] grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
        {/* Left Copy & Interactive Plant Care Controls */}
        <div className="lg:col-span-5 space-y-5 text-left">
          <div className="inline-flex items-center gap-2 text-xs font-medium text-[var(--pb-ink-muted)]">
            <span className="pb-font-pixel text-[10px] tracking-wider text-forest-900 dark:text-lime-neon">
              3D PLANT CARE SIMULATOR
            </span>
            <span aria-hidden="true">·</span>
            <span>Raghurampur, West Bengal</span>
          </div>

          <h1 className="pb-font-display text-[clamp(2.4rem,4.6vw,4.1rem)] font-extrabold leading-[1.0] tracking-tight text-[var(--pb-ink)] [text-wrap:balance]">
            Water, raise the sun &amp; grow your tree live.
          </h1>

          <p className="text-[15px] leading-relaxed text-[var(--pb-ink-muted)] max-w-[46ch]">
            Practice caring for Supari, Coconut, Mango, Lemon, or Monstera in 3D before adopting your real sapling.
          </p>

          {/* Species Picker */}
          <div className="flex flex-wrap gap-1.5">
            {SPECIES_LIST.map((sp) => {
              const active = species === sp.id;
              return (
                <button
                  key={sp.id}
                  type="button"
                  onClick={() => {
                    audioEngine.playClick();
                    setSpecies(sp.id);
                    setStatusMsg(`Switched to ${sp.label} — ${sp.hint}.`);
                  }}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-all cursor-pointer whitespace-nowrap ${
                    active
                      ? 'bg-forest-900 text-lime-neon border-forest-900 dark:bg-lime-neon dark:text-forest-950 dark:border-lime-neon'
                      : 'bg-[var(--pb-surface-solid)] text-[var(--pb-ink)] border-[var(--pb-border)] hover:border-lime-neon'
                  }`}
                >
                  {sp.label}
                </button>
              );
            })}
          </div>

          {/* Care Action Buttons */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            <button
              type="button"
              onClick={handleWater}
              className="p-2.5 rounded-xl bg-[#38BDF8] text-[#0A1913] font-bold text-xs flex flex-col items-center gap-1 hover:brightness-95 active:scale-95 transition-all cursor-pointer"
            >
              <Droplets className="w-4 h-4" />
              Water
            </button>
            <button
              type="button"
              onClick={handleInsecticide}
              className="p-2.5 rounded-xl bg-lime-neon text-forest-950 font-bold text-xs flex flex-col items-center gap-1 hover:brightness-95 active:scale-95 transition-all cursor-pointer"
            >
              <ShieldCheck className="w-4 h-4" />
              Insecticide
            </button>
            <button
              type="button"
              onClick={handleFertilise}
              className="p-2.5 rounded-xl bg-[#FFD166] text-forest-950 font-bold text-xs flex flex-col items-center gap-1 hover:brightness-95 active:scale-95 transition-all cursor-pointer"
            >
              <FlaskConical className="w-4 h-4" />
              Fertilise
            </button>
            <button
              type="button"
              onClick={handleMist}
              className="p-2.5 rounded-xl bg-lavender text-forest-950 font-bold text-xs flex flex-col items-center gap-1 hover:brightness-95 active:scale-95 transition-all cursor-pointer"
            >
              <Wind className="w-4 h-4" />
              Mist
            </button>
          </div>

          {/* Rise / Lower Sun Slider */}
          <div className="rounded-2xl bg-[var(--pb-surface-solid)] border border-[var(--pb-border)] p-3.5 space-y-2">
            <div className="flex items-center justify-between text-xs font-bold">
              <span className="flex items-center gap-1.5">
                <Sun className="w-4 h-4 text-amber-500" />
                Sun Height
              </span>
              <span className="tabular-nums">{sunHeight}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              value={sunHeight}
              onChange={(e) => setSunHeight(Number(e.target.value))}
              aria-label="Adjust sun height"
              className="w-full accent-amber-500 cursor-pointer"
            />
            <div className="flex items-center justify-between gap-2 text-[11px]">
              <button type="button" onClick={() => setSunHeight(12)} className="flex items-center gap-1 text-[var(--pb-ink-muted)] hover:text-[var(--pb-ink)] cursor-pointer">
                <Sunset className="w-3.5 h-3.5" /> Dusk
              </button>
              <button type="button" onClick={() => setSunHeight(48)} className="flex items-center gap-1 text-[var(--pb-ink-muted)] hover:text-[var(--pb-ink)] cursor-pointer">
                <Sunrise className="w-3.5 h-3.5" /> Morning
              </button>
              <button type="button" onClick={() => setSunHeight(94)} className="flex items-center gap-1 text-[var(--pb-ink-muted)] hover:text-[var(--pb-ink)] cursor-pointer">
                <Sun className="w-3.5 h-3.5" /> High Noon
              </button>
              <button type="button" onClick={handleSpawnPests} className="flex items-center gap-1 text-sunset-deep dark:text-sunset font-semibold cursor-pointer">
                <Bug className="w-3.5 h-3.5" /> Test Bug
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button
              type="button"
              onClick={onExploreShop}
              className="px-5 py-2.5 rounded-xl bg-forest-900 text-lime-neon dark:bg-lime-neon dark:text-forest-950 font-bold text-sm hover:opacity-92 cursor-pointer whitespace-nowrap"
            >
              Shop All 37 Plants
            </button>
            <button
              type="button"
              onClick={handleOpenSpeciesInShop}
              className="px-4 py-2.5 rounded-xl border border-[var(--pb-border)] bg-[var(--pb-surface-solid)] text-[var(--pb-ink)] font-semibold text-xs hover:border-lime-neon cursor-pointer whitespace-nowrap"
            >
              Buy This {currentSpeciesCfg.label}
            </button>
          </div>
        </div>

        {/* Right 3D Simulator Viewport */}
        <div className="lg:col-span-7 flex flex-col gap-3">
          <div className="relative min-h-[400px] sm:min-h-[480px] rounded-3xl overflow-hidden border border-[var(--pb-border)] bg-[#1A352A] shadow-2xl">
            {!use2D ? (
              <div ref={mountRef} className="w-full h-[400px] sm:h-[480px]" />
            ) : (
              /* Interactive 2D SVG Fallback Simulator */
              <div
                className="w-full h-[400px] sm:h-[480px] flex items-center justify-center p-4 transition-colors duration-500"
                style={{
                  background:
                    sunHeight < 30
                      ? 'linear-gradient(180deg, #0E1D21 0%, #1F3931 100%)'
                      : 'linear-gradient(180deg, #2F6F65 0%, #1D4533 100%)',
                }}
              >
                <svg viewBox="0 0 360 320" className="w-full max-w-[380px] h-auto">
                  <circle cx={60 + sunHeight * 2.4} cy={175 - sunHeight * 1.25} r="28" fill="#FFE066" />
                  <g transform={`translate(180,235) scale(${0.62 + (growth / 100) * 0.52})`}>
                    <rect x="-10" y="-120" width="20" height="120" rx="8" fill={currentSpeciesCfg.trunkColor} />
                    <ellipse cx="-44" cy="-120" rx="46" ry="16" fill={currentSpeciesCfg.leafColor} transform="rotate(-18 -44 -120)" />
                    <ellipse cx="44" cy="-120" rx="46" ry="16" fill={currentSpeciesCfg.leafColor} transform="rotate(18 44 -120)" />
                    <ellipse cx="0" cy="-140" rx="42" ry="18" fill={currentSpeciesCfg.leafColor} />
                    <circle cx="-14" cy="-108" r="10" fill={currentSpeciesCfg.fruitColor} />
                    <circle cx="14" cy="-108" r="10" fill={currentSpeciesCfg.fruitColor} />
                  </g>
                  <path d="M132 232 H228 L216 296 H144 Z" fill="#C6744B" />
                  <rect x="126" y="226" width="108" height="12" rx="6" fill="#B8643D" />
                  {pestCount > 0 &&
                    Array.from({ length: pestCount }).map((_, i) => (
                      <text key={i} x={140 + i * 20} y={120 + (i % 2) * 18} fontSize="16">
                        🐛
                      </text>
                    ))}
                </svg>
              </div>
            )}

            {/* Top-left Reset & 2D toggle (no backdrop-blur over WebGL) */}
            <div className="absolute top-3 left-3 flex items-center gap-2 z-20">
              <button
                type="button"
                onClick={handleReset}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0A1913]/85 border border-white/15 text-cream text-xs font-medium hover:border-lime-neon cursor-pointer whitespace-nowrap"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Reset
              </button>
              <button
                type="button"
                onClick={() => setUse2D((v) => !v)}
                className="px-3 py-1.5 rounded-lg bg-[#0A1913]/85 border border-white/15 text-cream text-xs font-medium hover:border-lavender cursor-pointer whitespace-nowrap"
              >
                {use2D ? '3D View' : '2D View'}
              </button>
            </div>

            {/* Live Stage Label */}
            <div className="absolute top-3 right-3 px-3 py-1.5 rounded-lg bg-[#0A1913]/85 border border-lime-neon/40 text-lime-neon text-xs font-bold flex items-center gap-1.5">
              <Sprout className="w-3.5 h-3.5" />
              {stageLabel} · {Math.round(growth)}%
            </div>

            {/* Live feedback banner */}
            <div className="pointer-events-none absolute bottom-3 left-3 right-3 flex justify-center">
              <p className="px-3.5 py-1.5 rounded-lg bg-[#0A1913]/88 border border-white/15 text-cream text-xs font-medium text-center">
                {statusMsg}
              </p>
            </div>
          </div>

          {/* 4-Meter Vital Stats Strip (below canvas, unobstructed viewport!) */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            {[
              { label: 'Water', val: Math.round(water), color: '#38BDF8', icon: Droplets },
              { label: 'Health', val: health, color: '#C6FF3D', icon: Sparkles },
              { label: 'Nutrients', val: Math.round(nutrients), color: '#FFD166', icon: FlaskConical },
              { label: pestCount > 0 ? `Pests (${pestCount})` : 'Pest Free', val: Math.max(0, 100 - pestCount * 20), color: pestCount > 0 ? '#FF7FA8' : '#4ADE80', icon: pestCount > 0 ? Bug : ShieldCheck },
            ].map((m) => {
              const Icon = m.icon;
              return (
                <div
                  key={m.label}
                  className="rounded-xl bg-[var(--pb-surface-solid)] border border-[var(--pb-border)] p-3 space-y-1.5"
                >
                  <div className="flex items-center justify-between text-xs font-bold">
                    <span className="flex items-center gap-1 text-[var(--pb-ink-muted)]">
                      <Icon className="w-3.5 h-3.5" style={{ color: m.color }} />
                      {m.label}
                    </span>
                    <span className="tabular-nums">{m.val}%</span>
                  </div>
                  <div className="w-full h-2 rounded-full bg-[var(--pb-surface-muted)] overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-300"
                      style={{ width: `${m.val}%`, backgroundColor: m.color }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
};
