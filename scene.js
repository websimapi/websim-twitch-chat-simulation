import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

// Scene variables
let scene, camera, renderer, controls;

// Array to store house plots
export const housePlots = [];

// Initialize the 3D scene and return key components
export function initScene() {
  // Create scene
  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 1000);
  renderer = new THREE.WebGLRenderer({ 
    canvas: document.getElementById('simulation-canvas'),
    antialias: true 
  });

  // Set renderer size and pixel ratio
  updateRendererSize();
  
  // Setup orbit controls
  controls = new OrbitControls(camera, renderer.domElement);
  controls.target.set(0, 5, 0);
  controls.update();

  // Add lighting
  const ambientLight = new THREE.AmbientLight(0x404040);
  scene.add(ambientLight);

  const directionalLight = new THREE.DirectionalLight(0xffffff, 0.8);
  directionalLight.position.set(1, 1, 1);
  scene.add(directionalLight);

  // Add sky
  scene.background = new THREE.Color(0x87CEEB);
  const fogColor = new THREE.Color(0xCCE0FF);
  scene.fog = new THREE.Fog(fogColor, 50, 150);

  // Create terrain and village
  createTerrain();
  createVillage();

  // Initialize camera
  camera.position.set(0, 20, 40);
  controls.update();

  return { scene, camera, renderer, controls };
}

// Handle renderer resizing
export function updateRendererSize() {
  const container = document.querySelector('.simulation-container');
  renderer.setSize(container.clientWidth, container.clientHeight);
  renderer.setPixelRatio(window.devicePixelRatio);
  camera.aspect = container.clientWidth / container.clientHeight;
  camera.updateProjectionMatrix();
}

// Create terrain
function createTerrain() {
  const terrainGeometry = new THREE.PlaneGeometry(200, 200, 50, 50);
  terrainGeometry.rotateX(-Math.PI / 2);
  
  // Add some random height variations for hills
  const positions = terrainGeometry.attributes.position;
  const vertex = new THREE.Vector3();
  
  for (let i = 0; i < positions.count; i++) {
    vertex.fromBufferAttribute(positions, i);
    // Don't modify the central area to keep it flat for the village
    const distance = Math.sqrt(vertex.x * vertex.x + vertex.z * vertex.z);
    if (distance > 20) {
      // Perlin noise would be better, but using simple noise for now
      const height = Math.sin(vertex.x * 0.05) * Math.cos(vertex.z * 0.05) * 5;
      vertex.y = height;
      positions.setY(i, vertex.y);
    }
  }
  
  const terrainMaterial = new THREE.MeshStandardMaterial({
    color: 0x4CAF50,
    flatShading: true,
  });
  
  const terrain = new THREE.Mesh(terrainGeometry, terrainMaterial);
  scene.add(terrain);
  
  // Add a water plane
  const waterGeometry = new THREE.PlaneGeometry(400, 400);
  waterGeometry.rotateX(-Math.PI / 2);
  const waterMaterial = new THREE.MeshStandardMaterial({
    color: 0x0288D1,
    transparent: true,
    opacity: 0.7,
  });
  const water = new THREE.Mesh(waterGeometry, waterMaterial);
  water.position.y = -2;
  scene.add(water);
  
  return terrain;
}

// Create an empty house plot at specific coordinates
function createEmptyPlot(x, z) {
  const plot = new THREE.Group();
  
  // Plot ground (slightly raised platform)
  const baseGeometry = new THREE.BoxGeometry(6, 0.2, 6);
  const baseMaterial = new THREE.MeshStandardMaterial({ color: 0xBDBDBD });
  const base = new THREE.Mesh(baseGeometry, baseMaterial);
  base.position.y = 0.1;
  plot.add(base);
  
  // Corner markers
  const markerGeometry = new THREE.CylinderGeometry(0.1, 0.1, 0.5, 8);
  const markerMaterial = new THREE.MeshStandardMaterial({ color: 0xFFFFFF });
  
  const cornerPositions = [
    [-2.5, 0.25, -2.5],
    [2.5, 0.25, -2.5],
    [-2.5, 0.25, 2.5],
    [2.5, 0.25, 2.5]
  ];
  
  cornerPositions.forEach(pos => {
    const marker = new THREE.Mesh(markerGeometry, markerMaterial);
    marker.position.set(pos[0], pos[1], pos[2]);
    plot.add(marker);
  });
  
  // Add a small sign
  const signGeometry = new THREE.BoxGeometry(1, 1, 0.1);
  const signMaterial = new THREE.MeshStandardMaterial({ color: 0x8D6E63 });
  const sign = new THREE.Mesh(signGeometry, signMaterial);
  sign.position.set(0, 0.5, 2.8);
  plot.add(sign);
  
  // Position the plot
  plot.position.set(x, 0, z);
  scene.add(plot);
  
  // Add to the global list of plots
  const plotInfo = {
    position: { x, z },
    mesh: plot,
    occupied: false,
    house: null
  };
  
  housePlots.push(plotInfo);
  return plotInfo;
}

// Create a house on a plot
export function createHouse(plot) {
  if (!plot || plot.occupied) return null;
  
  const house = new THREE.Group();
  const x = plot.position.x;
  const z = plot.position.z;
  
  // House base
  const baseGeometry = new THREE.BoxGeometry(5, 3, 5);
  const baseMaterial = new THREE.MeshStandardMaterial({ color: 0xD7CCC8 });
  const base = new THREE.Mesh(baseGeometry, baseMaterial);
  base.position.y = 1.5;
  house.add(base);
  
  // Roof
  const roofGeometry = new THREE.ConeGeometry(4, 3, 4);
  const roofMaterial = new THREE.MeshStandardMaterial({ color: 0x795548 });
  const roof = new THREE.Mesh(roofGeometry, roofMaterial);
  roof.position.y = 4.5;
  roof.rotation.y = Math.PI / 4;
  house.add(roof);
  
  // Door
  const doorGeometry = new THREE.PlaneGeometry(1, 2);
  const doorMaterial = new THREE.MeshStandardMaterial({ color: 0x4E342E, side: THREE.DoubleSide });
  const door = new THREE.Mesh(doorGeometry, doorMaterial);
  door.position.set(0, 1, 2.51);
  house.add(door);
  
  // Windows
  const windowGeometry = new THREE.PlaneGeometry(1, 1);
  const windowMaterial = new THREE.MeshStandardMaterial({ color: 0xAED581, side: THREE.DoubleSide });
  
  const window1 = new THREE.Mesh(windowGeometry, windowMaterial);
  window1.position.set(1.5, 1.5, 2.51);
  house.add(window1);
  
  const window2 = new THREE.Mesh(windowGeometry, windowMaterial);
  window2.position.set(-1.5, 1.5, 2.51);
  house.add(window2);
  
  // Position the house on the plot
  house.position.set(x, 0, z);
  scene.add(house);
  
  // Mark the plot as occupied
  plot.occupied = true;
  plot.house = house;
  
  // Remove the plot mesh from the scene
  scene.remove(plot.mesh);
  
  return house;
}

// Find the closest empty plot to a position
export function findClosestEmptyPlot(x, z) {
  let closestPlot = null;
  let closestDistance = Infinity;
  
  for (const plot of housePlots) {
    if (!plot.occupied) {
      const dx = plot.position.x - x;
      const dz = plot.position.z - z;
      const distance = Math.sqrt(dx * dx + dz * dz);
      
      if (distance < closestDistance) {
        closestDistance = distance;
        closestPlot = plot;
      }
    }
  }
  
  return closestPlot;
}

// Create a simple tree
function createTree(x, z) {
  const tree = new THREE.Group();
  
  // Trunk
  const trunkGeometry = new THREE.CylinderGeometry(0.5, 0.7, 3, 8);
  const trunkMaterial = new THREE.MeshStandardMaterial({ color: 0x795548 });
  const trunk = new THREE.Mesh(trunkGeometry, trunkMaterial);
  trunk.position.y = 1.5;
  tree.add(trunk);
  
  // Leaves
  const leavesGeometry = new THREE.SphereGeometry(2, 8, 8);
  const leavesMaterial = new THREE.MeshStandardMaterial({ color: 0x33691E });
  const leaves = new THREE.Mesh(leavesGeometry, leavesMaterial);
  leaves.position.y = 4;
  tree.add(leaves);
  
  // Position the tree
  const y = getTerrainHeight(x, z);
  tree.position.set(x, y, z);
  
  scene.add(tree);
  return tree;
}

// Create village
function createVillage() {
  // Create central plaza
  const plazaGeometry = new THREE.CircleGeometry(10, 32);
  plazaGeometry.rotateX(-Math.PI / 2);
  const plazaMaterial = new THREE.MeshStandardMaterial({ color: 0xBDBDBD });
  const plaza = new THREE.Mesh(plazaGeometry, plazaMaterial);
  plaza.position.y = 0.05;
  scene.add(plaza);
  
  // Add empty plots in a circle around the plaza
  const plots = [];
  const numPlots = 10;
  const radius = 25;
  
  for (let i = 0; i < numPlots; i++) {
    const angle = (i / numPlots) * Math.PI * 2;
    const x = Math.cos(angle) * radius;
    const z = Math.sin(angle) * radius;
    plots.push(createEmptyPlot(x, z));
  }
  
  // Add some random trees
  for (let i = 0; i < 50; i++) {
    const distance = 30 + Math.random() * 70;
    const angle = Math.random() * Math.PI * 2;
    const x = Math.cos(angle) * distance;
    const z = Math.sin(angle) * distance;
    createTree(x, z);
  }
  
  return { plaza, plots };
}

// Get height at a position on the terrain (simple approximation)
export function getTerrainHeight(x, z) {
  const distance = Math.sqrt(x * x + z * z);
  if (distance <= 20) return 0; // Flat village center
  return Math.sin(x * 0.05) * Math.cos(z * 0.05) * 5;
}

// Export scene for use in other modules
export { scene };