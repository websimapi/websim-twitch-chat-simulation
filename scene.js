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

// Create terrain with improved detail and features
function createTerrain() {
  // Create a more detailed terrain geometry
  const terrainGeometry = new THREE.PlaneGeometry(200, 200, 100, 100);
  terrainGeometry.rotateX(-Math.PI / 2);
  
  // Add some random height variations for hills
  const positions = terrainGeometry.attributes.position;
  const vertex = new THREE.Vector3();
  
  // Create a heightmap with better variation
  for (let i = 0; i < positions.count; i++) {
    vertex.fromBufferAttribute(positions, i);
    // Calculate distance from center
    const distance = Math.sqrt(vertex.x * vertex.x + vertex.z * vertex.z);
    
    if (distance > 20) {
      // Use multiple frequencies for more natural terrain
      const height = 
        Math.sin(vertex.x * 0.05) * Math.cos(vertex.z * 0.05) * 3 +
        Math.sin(vertex.x * 0.1) * Math.cos(vertex.z * 0.1) * 1.5 +
        Math.sin(vertex.x * 0.2 + 0.5) * Math.cos(vertex.z * 0.2) * 0.75;
        
      // Add some small random noise for detail
      const noise = Math.random() * 0.5;
      
      // Apply height with distance-based smoothing at the edge of the village
      const transitionZone = 10;
      const transitionFactor = Math.min(1, (distance - 20) / transitionZone);
      
      vertex.y = height * transitionFactor + noise * transitionFactor;
      positions.setY(i, vertex.y);
    } else {
      // Keep village center completely flat
      positions.setY(i, 0);
    }
  }
  
  // Compute normals for better lighting
  terrainGeometry.computeVertexNormals();
  
  // Create different terrain areas with distinct materials
  const grassMaterial = new THREE.MeshStandardMaterial({
    color: 0x4CAF50,
    roughness: 0.8,
    metalness: 0.2
  });
  
  const terrain = new THREE.Mesh(terrainGeometry, grassMaterial);
  scene.add(terrain);
  
  // Add a water plane
  const waterGeometry = new THREE.PlaneGeometry(400, 400);
  waterGeometry.rotateX(-Math.PI / 2);
  const waterMaterial = new THREE.MeshStandardMaterial({
    color: 0x0288D1,
    transparent: true,
    opacity: 0.7,
    metalness: 0.3,
    roughness: 0.4
  });
  const water = new THREE.Mesh(waterGeometry, waterMaterial);
  water.position.y = -2;
  scene.add(water);
  
  // Add terrain details like rocks and flowers
  addTerrainDetails();
  
  return terrain;
}

// Add detailed elements to the terrain
function addTerrainDetails() {
  // Add some rocks around the terrain
  const rockGeometry = new THREE.DodecahedronGeometry(1, 0);
  const rockMaterial = new THREE.MeshStandardMaterial({ 
    color: 0x808080, 
    roughness: 0.9 
  });
  
  for (let i = 0; i < 30; i++) {
    const rock = new THREE.Mesh(rockGeometry, rockMaterial);
    const angle = Math.random() * Math.PI * 2;
    const distance = 30 + Math.random() * 60;
    const x = Math.cos(angle) * distance;
    const z = Math.sin(angle) * distance;
    const scale = Math.random() * 0.8 + 0.2;
    
    rock.position.set(x, getTerrainHeight(x, z), z);
    rock.scale.set(scale, scale, scale);
    rock.rotation.set(
      Math.random() * Math.PI, 
      Math.random() * Math.PI, 
      Math.random() * Math.PI
    );
    scene.add(rock);
  }
  
  // Add some grass tufts
  const grassTuftGeometry = new THREE.PlaneGeometry(0.5, 0.5);
  const grassTuftMaterial = new THREE.MeshStandardMaterial({
    color: 0x66BB6A,
    alphaTest: 0.5,
    side: THREE.DoubleSide
  });
  
  for (let i = 0; i < 200; i++) {
    const grassTuft = new THREE.Mesh(grassTuftGeometry, grassTuftMaterial);
    const angle = Math.random() * Math.PI * 2;
    const distance = 25 + Math.random() * 60;
    const x = Math.cos(angle) * distance;
    const z = Math.sin(angle) * distance;
    
    grassTuft.position.set(x, getTerrainHeight(x, z) + 0.25, z);
    grassTuft.rotation.x = Math.PI / 2;
    grassTuft.rotation.z = Math.random() * Math.PI;
    scene.add(grassTuft);
  }
}

// Create an empty house plot at specific coordinates
function createEmptyPlot(x, z) {
  const plot = new THREE.Group();
  
  // Get the terrain height at this position
  const terrainHeight = getTerrainHeight(x, z);
  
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
  
  // Position the plot at the correct height
  plot.position.set(x, terrainHeight, z);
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
  const terrainHeight = getTerrainHeight(x, z);
  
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
  
  // Add a small front porch
  const porchGeometry = new THREE.BoxGeometry(3, 0.2, 1);
  const porchMaterial = new THREE.MeshStandardMaterial({ color: 0xA1887F });
  const porch = new THREE.Mesh(porchGeometry, porchMaterial);
  porch.position.set(0, 0, 3);
  house.add(porch);
  
  // Position the house on the plot at the terrain height
  house.position.set(x, terrainHeight, z);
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

// Create a more detailed tree
function createTree(x, z) {
  const treeGroup = new THREE.Group();
  
  // Get terrain height at this position
  const terrainHeight = getTerrainHeight(x, z);
  
  // Trunk
  const trunkGeometry = new THREE.CylinderGeometry(0.5, 0.7, 3, 8);
  const trunkMaterial = new THREE.MeshStandardMaterial({ 
    color: 0x795548,
    roughness: 0.9, 
    metalness: 0.1 
  });
  const trunk = new THREE.Mesh(trunkGeometry, trunkMaterial);
  trunk.position.y = 1.5;
  treeGroup.add(trunk);
  
  // Create multiple leaf clusters for a fuller tree
  const createLeafCluster = (x, y, z, scale) => {
    const leavesGeometry = new THREE.SphereGeometry(1.5, 8, 8);
    const leavesMaterial = new THREE.MeshStandardMaterial({ 
      color: 0x33691E,
      roughness: 0.8
    });
    const leaves = new THREE.Mesh(leavesGeometry, leavesMaterial);
    leaves.position.set(x, y, z);
    leaves.scale.set(scale, scale, scale);
    return leaves;
  };
  
  // Add several leaf clusters
  treeGroup.add(createLeafCluster(0, 4, 0, 1.3));
  treeGroup.add(createLeafCluster(0.8, 3.5, 0.8, 1));
  treeGroup.add(createLeafCluster(-0.8, 3.5, 0.8, 1));
  treeGroup.add(createLeafCluster(0.8, 3.5, -0.8, 1));
  treeGroup.add(createLeafCluster(-0.8, 3.5, -0.8, 1));
  
  // Position the tree on the terrain
  treeGroup.position.set(x, terrainHeight, z);
  
  scene.add(treeGroup);
  return treeGroup;
}

// Create village
function createVillage() {
  // Create central plaza with better styling
  const plazaGeometry = new THREE.CircleGeometry(10, 32);
  plazaGeometry.rotateX(-Math.PI / 2);
  const plazaMaterial = new THREE.MeshStandardMaterial({ 
    color: 0xBDBDBD,
    roughness: 0.7
  });
  const plaza = new THREE.Mesh(plazaGeometry, plazaMaterial);
  plaza.position.y = 0.05;
  scene.add(plaza);
  
  // Add a central feature to the plaza
  const fountainBase = new THREE.CylinderGeometry(3, 3, 0.5, 16);
  const fountainMaterial = new THREE.MeshStandardMaterial({ color: 0x90A4AE });
  const fountain = new THREE.Mesh(fountainBase, fountainMaterial);
  fountain.position.y = 0.25;
  scene.add(fountain);
  
  const waterFeature = new THREE.CylinderGeometry(2.5, 2.5, 0.2, 16);
  const waterFeatureMaterial = new THREE.MeshStandardMaterial({ 
    color: 0x64B5F6,
    metalness: 0.3,
    roughness: 0.4
  });
  const fountainWater = new THREE.Mesh(waterFeature, waterFeatureMaterial);
  fountainWater.position.y = 0.5;
  scene.add(fountainWater);
  
  // Add empty plots in two concentric circles with proper spacing
  const plots = [];
  // Inner ring of plots
  const innerRadius = 25;
  const innerPlots = 8;
  
  for (let i = 0; i < innerPlots; i++) {
    const angle = (i / innerPlots) * Math.PI * 2;
    const x = Math.cos(angle) * innerRadius;
    const z = Math.sin(angle) * innerRadius;
    
    // Check that the plot location is suitable (flat)
    if (Math.abs(getTerrainHeight(x, z)) < 0.1) {
      plots.push(createEmptyPlot(x, z));
    }
  }
  
  // Outer ring of plots
  const outerRadius = 38;
  const outerPlots = 12;
  
  for (let i = 0; i < outerPlots; i++) {
    const angle = (i / outerPlots) * Math.PI * 2 + (Math.PI / outerPlots); // Offset to stagger
    const x = Math.cos(angle) * outerRadius;
    const z = Math.sin(angle) * outerRadius;
    
    // Check that the plot location is suitable (flat)
    if (Math.abs(getTerrainHeight(x, z)) < 0.1) {
      plots.push(createEmptyPlot(x, z));
    }
  }
  
  // Add paths connecting plots to the center
  createVillagePaths();
  
  // Add some random trees with proper spacing from plots
  for (let i = 0; i < 70; i++) {
    const distance = 45 + Math.random() * 50;
    const angle = Math.random() * Math.PI * 2;
    const x = Math.cos(angle) * distance;
    const z = Math.sin(angle) * distance;
    
    // Don't place trees too close to plots
    let tooClose = false;
    for (const plot of housePlots) {
      const dx = plot.position.x - x;
      const dz = plot.position.z - z;
      const distanceToPlot = Math.sqrt(dx * dx + dz * dz);
      if (distanceToPlot < 7) {
        tooClose = true;
        break;
      }
    }
    
    if (!tooClose) {
      createTree(x, z);
    }
  }
  
  return { plaza, plots };
}

// Create paths connecting plots to the center
function createVillagePaths() {
  const pathMaterial = new THREE.MeshStandardMaterial({ 
    color: 0xD7CCC8,
    roughness: 0.9
  });
  
  // Create paths from each plot to the center
  for (const plot of housePlots) {
    const startX = plot.position.x;
    const startZ = plot.position.z;
    const distance = Math.sqrt(startX * startX + startZ * startZ);
    
    // Calculate path points
    const points = [];
    const numSegments = 20;
    
    for (let i = 0; i <= numSegments; i++) {
      const t = i / numSegments;
      const x = startX * (1 - t);
      const z = startZ * (1 - t);
      points.push(new THREE.Vector3(x, getTerrainHeight(x, z) + 0.05, z));
    }
    
    // Create a smooth curve for the path
    const curve = new THREE.CatmullRomCurve3(points);
    const pathGeometry = new THREE.TubeGeometry(curve, 20, 0.6, 8, false);
    const path = new THREE.Mesh(pathGeometry, pathMaterial);
    scene.add(path);
  }
}

// Get height at a position on the terrain (improved for more natural terrain)
export function getTerrainHeight(x, z) {
  const distance = Math.sqrt(x * x + z * z);
  
  if (distance <= 20) {
    return 0; // Flat village center
  }
  
  // Progressive transition to the hilly terrain
  const transitionZone = 10;
  const transitionFactor = Math.min(1, (distance - 20) / transitionZone);
  
  // Multiple frequencies for more natural looking terrain
  const height = 
    Math.sin(x * 0.05) * Math.cos(z * 0.05) * 3 * transitionFactor +
    Math.sin(x * 0.1) * Math.cos(z * 0.1) * 1.5 * transitionFactor +
    Math.sin(x * 0.2 + 0.5) * Math.cos(z * 0.2) * 0.75 * transitionFactor;
  
  return height;
}

// Export scene for use in other modules
export { scene };