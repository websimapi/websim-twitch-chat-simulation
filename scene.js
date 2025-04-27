import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

// Scene variables
let scene, camera, renderer, controls;

// Arrays to store terrain and building data
export const housePlots = [];
const terrainChunks = {};
const CHUNK_SIZE = 100; // Size of each terrain chunk
const VIEW_DISTANCE = 3; // Number of chunks visible in each direction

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
  scene.fog = new THREE.Fog(fogColor, 50, 200);

  // Initialize the village center
  createVillageCenter();
  
  // Load data from localStorage if available
  loadFromLocalStorage();
  
  // Generate initial chunks around origin
  updateVisibleChunks(0, 0);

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

// Load saved data from localStorage
function loadFromLocalStorage() {
  try {
    // Load plot data
    const savedPlots = localStorage.getItem('twitchSimPlots');
    if (savedPlots) {
      const plotData = JSON.parse(savedPlots);
      plotData.forEach(plotInfo => {
        restorePlot(plotInfo);
      });
    }
    
    // Load terrain chunks
    const savedChunks = localStorage.getItem('twitchSimChunks');
    if (savedChunks) {
      const chunkKeys = JSON.parse(savedChunks);
      chunkKeys.forEach(key => {
        terrainChunks[key] = { generated: true, loaded: false };
      });
    }
    
    console.log("Data loaded from localStorage");
  } catch (error) {
    console.error("Error loading from localStorage:", error);
    // Clear potentially corrupted data
    localStorage.removeItem('twitchSimChunks');
  }
}

// Save data to localStorage
function saveToLocalStorage() {
  try {
    // Save plot data
    const plotData = housePlots.map(plot => ({
      position: plot.position,
      occupied: plot.occupied,
      ownerUsername: plot.ownerUsername || null
    }));
    localStorage.setItem('twitchSimPlots', JSON.stringify(plotData));
    
    // Save terrain chunks
    const chunkKeys = Object.keys(terrainChunks);
    localStorage.setItem('twitchSimChunks', JSON.stringify(chunkKeys));
    
    console.log("Data saved to localStorage");
  } catch (error) {
    console.error("Error saving to localStorage:", error);
  }
}

// Restore a plot from saved data
function restorePlot(plotInfo) {
  const plot = createEmptyPlot(plotInfo.position.x, plotInfo.position.z);
  plot.occupied = plotInfo.occupied;
  plot.ownerUsername = plotInfo.ownerUsername;
  
  // If the plot was occupied, rebuild the house
  if (plot.occupied && plot.ownerUsername) {
    createHouse(plot);
  }
}

// Check if chunk exists at coordinates
function getChunkKey(chunkX, chunkZ) {
  return `${chunkX},${chunkZ}`;
}

// Update visible chunks based on player position
export function updateVisibleChunks(centerX, centerZ) {
  // Convert world coordinates to chunk coordinates
  const centerChunkX = Math.floor(centerX / CHUNK_SIZE);
  const centerChunkZ = Math.floor(centerZ / CHUNK_SIZE);
  
  // Generate or load chunks within view distance
  for (let x = centerChunkX - VIEW_DISTANCE; x <= centerChunkX + VIEW_DISTANCE; x++) {
    for (let z = centerChunkZ - VIEW_DISTANCE; z <= centerChunkZ + VIEW_DISTANCE; z++) {
      const chunkKey = getChunkKey(x, z);
      
      // If chunk doesn't exist, create it
      if (!terrainChunks[chunkKey]) {
        terrainChunks[chunkKey] = { generated: false, loaded: false };
      }
      
      // If chunk isn't loaded yet, load it
      if (!terrainChunks[chunkKey].loaded) {
        loadChunk(x, z);
      }
    }
  }
  
  // Unload distant chunks
  for (const key in terrainChunks) {
    if (terrainChunks[key].loaded) {
      const [x, z] = key.split(',').map(Number);
      
      if (Math.abs(x - centerChunkX) > VIEW_DISTANCE || 
          Math.abs(z - centerChunkZ) > VIEW_DISTANCE) {
        unloadChunk(x, z);
      }
    }
  }
  
  // Save current state to localStorage
  saveToLocalStorage();
}

// Load a chunk at specified coordinates
function loadChunk(chunkX, chunkZ) {
  try {
    const chunkKey = getChunkKey(chunkX, chunkZ);
    
    // Skip the center chunk (village)
    if (chunkX === 0 && chunkZ === 0) {
      terrainChunks[chunkKey].loaded = true;
      return;
    }
    
    // Generate terrain mesh for this chunk
    const chunkGroup = new THREE.Group();
    
    // Create terrain
    const terrainGeometry = new THREE.PlaneGeometry(CHUNK_SIZE, CHUNK_SIZE, 50, 50);
    terrainGeometry.rotateX(-Math.PI / 2);
    
    // Calculate world position of chunk corner
    const worldX = chunkX * CHUNK_SIZE;
    const worldZ = chunkZ * CHUNK_SIZE;
    
    // Apply terrain height variations based on position
    const positions = terrainGeometry.attributes.position;
    const vertex = new THREE.Vector3();
    
    // Fix: Use consistent seeding for terrain height to ensure chunks connect properly
    const chunkSeed = Math.sin(chunkX * 12.9898 + chunkZ * 78.233) * 43758.5453;
    
    for (let i = 0; i < positions.count; i++) {
      vertex.fromBufferAttribute(positions, i);
      
      // World coordinates
      const x = vertex.x + worldX;
      const z = vertex.z + worldZ;
      
      // Generate coherent height using multiple noise frequencies with improved seeding
      const distance = Math.sqrt(x * x + z * z);
      if (distance > 20) {
        // Fix: Use more consistent height generation with better frequency values
        const height = 
          Math.sin(x * 0.02) * Math.cos(z * 0.02) * 4 +
          Math.sin(x * 0.05) * Math.cos(z * 0.05) * 2 +
          Math.sin(x * 0.1 + 0.5) * Math.cos(z * 0.1) * 1;
        
        // Add some small random noise for detail using a seeded random
        const vertexSeed = Math.sin(x * 12.9898 + z * 78.233) * 43758.5453;
        const noise = (vertexSeed - Math.floor(vertexSeed)) * 0.8;
        
        // Apply height
        vertex.y = height + noise;
      } else {
        vertex.y = 0; // Keep center flat
      }
      
      positions.setY(i, vertex.y);
    }
    
    // Compute normals for better lighting
    terrainGeometry.computeVertexNormals();
    
    // Create the terrain mesh
    const terrainMaterial = new THREE.MeshStandardMaterial({
      color: 0x4CAF50,
      roughness: 0.8,
      metalness: 0.2
    });
    
    const terrain = new THREE.Mesh(terrainGeometry, terrainMaterial);
    
    // Fix: Ensure correct positioning by using offset from chunk corner to center
    terrain.position.set(worldX + CHUNK_SIZE/2, 0, worldZ + CHUNK_SIZE/2);
    chunkGroup.add(terrain);
    
    // Add terrain details
    addChunkDetails(chunkGroup, chunkX, chunkZ);
    
    // Add some plots if it's not too far from center
    const chunkDistance = Math.sqrt(chunkX*chunkX + chunkZ*chunkZ);
    if (chunkDistance <= 3 && chunkDistance > 0) {
      addPlotsToChunk(chunkGroup, chunkX, chunkZ);
    }
    
    // Add the chunk to the scene
    scene.add(chunkGroup);
    
    // Mark chunk as loaded and store reference
    terrainChunks[chunkKey].loaded = true;
    terrainChunks[chunkKey].generated = true;
    terrainChunks[chunkKey].mesh = chunkGroup;
    
  } catch (error) {
    console.error(`Error loading chunk at ${chunkX},${chunkZ}:`, error);
    // Create a simple flat terrain in case of error
    createErrorChunk(chunkX, chunkZ);
  }
}

// Create a simple error chunk when normal generation fails
function createErrorChunk(chunkX, chunkZ) {
  const chunkKey = getChunkKey(chunkX, chunkZ);
  
  // Create a simple flat chunk for error recovery
  const chunkGroup = new THREE.Group();
  const terrainGeometry = new THREE.PlaneGeometry(CHUNK_SIZE, CHUNK_SIZE);
  terrainGeometry.rotateX(-Math.PI / 2);
  
  const worldX = chunkX * CHUNK_SIZE;
  const worldZ = chunkZ * CHUNK_SIZE;
  
  const terrainMaterial = new THREE.MeshStandardMaterial({
    color: 0xA5D6A7, // Slightly different color to indicate error chunk
    roughness: 0.9,
    metalness: 0.1
  });
  
  const terrain = new THREE.Mesh(terrainGeometry, terrainMaterial);
  terrain.position.set(worldX + CHUNK_SIZE/2, 0, worldZ + CHUNK_SIZE/2);
  chunkGroup.add(terrain);
  
  scene.add(chunkGroup);
  
  // Mark chunk as loaded
  terrainChunks[chunkKey].loaded = true;
  terrainChunks[chunkKey].generated = true;
  terrainChunks[chunkKey].mesh = chunkGroup;
}

// Add detail objects to a chunk
function addChunkDetails(chunkGroup, chunkX, chunkZ) {
  const worldX = chunkX * CHUNK_SIZE;
  const worldZ = chunkZ * CHUNK_SIZE;
  
  // Skip the center chunk
  if (chunkX === 0 && chunkZ === 0) return;
  
  // Use seeded random for consistent generation
  const seed = Math.sin(chunkX * 12.9898 + chunkZ * 78.233) * 43758.5453;
  const getRandomPos = () => (seed - Math.floor(seed)) * CHUNK_SIZE;
  
  // Add trees
  const treeCount = 10 + Math.floor((seed - Math.floor(seed)) * 15);
  
  for (let i = 0; i < treeCount; i++) {
    // Use a different seed for each tree
    const treeSeed = Math.sin((chunkX + i) * 12.9898 + (chunkZ + i) * 78.233) * 43758.5453;
    const x = worldX + (treeSeed - Math.floor(treeSeed)) * CHUNK_SIZE;
    const z = worldZ + (Math.sin(treeSeed) * 43758.5453 - Math.floor(Math.sin(treeSeed) * 43758.5453)) * CHUNK_SIZE;
    
    // Check distance from center to avoid trees in village
    const distanceFromCenter = Math.sqrt(x*x + z*z);
    if (distanceFromCenter > 30) {
      const tree = createTree(x, z);
      chunkGroup.add(tree);
    }
  }
  
  // Add rocks
  const rockCount = 5 + Math.floor((seed - Math.floor(seed)) * 10);
  
  for (let i = 0; i < rockCount; i++) {
    const rockSeed = Math.sin((chunkX + i * 0.7) * 12.9898 + (chunkZ + i * 0.7) * 78.233) * 43758.5453;
    const x = worldX + (rockSeed - Math.floor(rockSeed)) * CHUNK_SIZE;
    const z = worldZ + (Math.sin(rockSeed) * 43758.5453 - Math.floor(Math.sin(rockSeed) * 43758.5453)) * CHUNK_SIZE;
    
    const distanceFromCenter = Math.sqrt(x*x + z*z);
    if (distanceFromCenter > 25) {
      const rockGeometry = new THREE.DodecahedronGeometry(1, 0);
      const rockMaterial = new THREE.MeshStandardMaterial({ color: 0x808080, roughness: 0.9 });
      const rock = new THREE.Mesh(rockGeometry, rockMaterial);
      
      const scale = 0.3 + (rockSeed - Math.floor(rockSeed)) * 0.8;
      rock.scale.set(scale, scale, scale);
      
      rock.position.set(x, getTerrainHeight(x, z), z);
      rock.rotation.set(
        rockSeed * 10,
        rockSeed * 5,
        rockSeed * 7
      );
      
      chunkGroup.add(rock);
    }
  }
}

// Add plots to a chunk
function addPlotsToChunk(chunkGroup, chunkX, chunkZ) {
  const worldX = chunkX * CHUNK_SIZE;
  const worldZ = chunkZ * CHUNK_SIZE;
  
  // Use seeded random for consistent generation
  const seed = Math.sin(chunkX * 12.9898 + chunkZ * 78.233) * 43758.5453;
  
  // Determine number of plots based on distance from center
  const chunkDistance = Math.sqrt(chunkX*chunkX + chunkZ*chunkZ);
  const plotCount = chunkDistance <= 1 ? 4 : 2;
  
  const plotPositions = [];
  
  // Generate plot positions with good spacing
  for (let i = 0; i < plotCount; i++) {
    let attempts = 0;
    let validPosition = false;
    let x, z;
    
    while (!validPosition && attempts < 20) {
      // Use a different seed for each plot
      const plotSeed = Math.sin((chunkX + i) * 12.9898 + (chunkZ + i) * 78.233) * 43758.5453;
      
      // Avoid edges of chunk
      const margin = 15;
      x = worldX + margin + (plotSeed - Math.floor(plotSeed)) * (CHUNK_SIZE - 2 * margin);
      z = worldZ + margin + (Math.sin(plotSeed) * 43758.5453 - Math.floor(Math.sin(plotSeed) * 43758.5453)) * (CHUNK_SIZE - 2 * margin);
      
      // Check distance from center and other plots
      const distanceFromCenter = Math.sqrt(x*x + z*z);
      
      // Minimum distance between plots
      const minPlotDistance = 20;
      
      // Check if too close to existing plots
      let tooClose = false;
      for (const pos of plotPositions) {
        const dx = pos.x - x;
        const dz = pos.z - z;
        const distance = Math.sqrt(dx*dx + dz*dz);
        if (distance < minPlotDistance) {
          tooClose = true;
          break;
        }
      }
      
      // Check if too close to existing housePlots
      for (const plot of housePlots) {
        const dx = plot.position.x - x;
        const dz = plot.position.z - z;
        const distance = Math.sqrt(dx*dx + dz*dz);
        if (distance < minPlotDistance) {
          tooClose = true;
          break;
        }
      }
      
      // Make sure the plot is on fairly flat terrain
      const flatnessCheck = checkFlatness(x, z, 8);
      
      if (distanceFromCenter > 25 && !tooClose && flatnessCheck) {
        validPosition = true;
        plotPositions.push({x, z});
      }
      
      attempts++;
    }
    
    if (validPosition) {
      createEmptyPlot(x, z);
    }
  }
}

// Check if an area is flat enough for a plot
function checkFlatness(centerX, centerZ, radius) {
  const sampleCount = 9; // Number of points to check
  const heightSamples = [];
  
  // Sample heights at various points
  for (let i = 0; i < sampleCount; i++) {
    const angle = (i / sampleCount) * Math.PI * 2;
    const x = centerX + Math.cos(angle) * radius;
    const z = centerZ + Math.sin(angle) * radius;
    heightSamples.push(getTerrainHeight(x, z));
  }
  
  // Also check center
  heightSamples.push(getTerrainHeight(centerX, centerZ));
  
  // Find min and max height
  const minHeight = Math.min(...heightSamples);
  const maxHeight = Math.max(...heightSamples);
  
  // If the difference is too large, consider it not flat
  return (maxHeight - minHeight) < 1.0;
}

// Unload a chunk to save memory
function unloadChunk(chunkX, chunkZ) {
  const chunkKey = getChunkKey(chunkX, chunkZ);
  
  if (terrainChunks[chunkKey] && terrainChunks[chunkKey].loaded) {
    scene.remove(terrainChunks[chunkKey].mesh);
    terrainChunks[chunkKey].loaded = false;
    terrainChunks[chunkKey].mesh = null;
  }
}

// Create the village center
function createVillageCenter() {
  // Create a flat central area
  const centralPlatform = new THREE.CircleGeometry(20, 32);
  centralPlatform.rotateX(-Math.PI / 2);
  const platformMaterial = new THREE.MeshStandardMaterial({ 
    color: 0xBDBDBD,
    roughness: 0.7
  });
  const platform = new THREE.Mesh(centralPlatform, platformMaterial);
  platform.position.y = 0.05;
  scene.add(platform);
  
  // Add a central fountain
  const fountainBase = new THREE.CylinderGeometry(4, 4, 0.5, 16);
  const fountainMaterial = new THREE.MeshStandardMaterial({ color: 0x90A4AE });
  const fountain = new THREE.Mesh(fountainBase, fountainMaterial);
  fountain.position.y = 0.25;
  scene.add(fountain);
  
  const waterFeature = new THREE.CylinderGeometry(3, 3, 0.2, 16);
  const waterFeatureMaterial = new THREE.MeshStandardMaterial({ 
    color: 0x64B5F6,
    metalness: 0.3,
    roughness: 0.4
  });
  const fountainWater = new THREE.Mesh(waterFeature, waterFeatureMaterial);
  fountainWater.position.y = 0.5;
  scene.add(fountainWater);
  
  // Add central fountain water jets
  const particleGeometry = new THREE.SphereGeometry(0.1, 8, 8);
  const particleMaterial = new THREE.MeshStandardMaterial({ 
    color: 0xADD8E6,
    transparent: true,
    opacity: 0.7
  });
  
  for (let i = 0; i < 20; i++) {
    const particle = new THREE.Mesh(particleGeometry, particleMaterial);
    const angle = (i / 10) * Math.PI * 2;
    const radius = 1 + Math.random();
    
    particle.position.set(
      Math.cos(angle) * radius,
      2 * Math.random() + 0.5,
      Math.sin(angle) * radius
    );
    
    fountain.add(particle);
  }
  
  // Add paths radiating from center
  const pathMaterial = new THREE.MeshStandardMaterial({ color: 0xD7CCC8, roughness: 0.8 });
  
  for (let i = 0; i < 8; i++) {
    const angle = (i / 8) * Math.PI * 2;
    const pathLength = 20;
    
    const pathGeometry = new THREE.PlaneGeometry(2, pathLength);
    pathGeometry.rotateX(-Math.PI / 2);
    
    const path = new THREE.Mesh(pathGeometry, pathMaterial);
    path.position.set(
      Math.cos(angle) * (pathLength/2 + 10),
      0.06,
      Math.sin(angle) * (pathLength/2 + 10)
    );
    
    path.rotation.y = angle;
    scene.add(path);
  }
  
  // Create initial plots spread around the village
  createInitialPlots();
}

// Create initial housing plots around the village
function createInitialPlots() {
  // Two rings of plots around the village center
  createPlotRing(35, 8);
  createPlotRing(55, 12);
}

// Create a ring of plots at given radius
function createPlotRing(radius, count) {
  for (let i = 0; i < count; i++) {
    const angle = (i / count) * Math.PI * 2;
    const x = Math.cos(angle) * radius;
    const z = Math.sin(angle) * radius;
    
    // Check that area is flat enough
    if (checkFlatness(x, z, 8)) {
      createEmptyPlot(x, z);
    }
  }
}

// Create an empty house plot at specific coordinates with improved fencing
function createEmptyPlot(x, z) {
  const plot = new THREE.Group();
  
  // Get the terrain height at this position
  const terrainHeight = getTerrainHeight(x, z);
  
  // Plot ground (slightly raised platform)
  const baseGeometry = new THREE.BoxGeometry(8, 0.2, 8);
  const baseMaterial = new THREE.MeshStandardMaterial({ color: 0xBDBDBD });
  const base = new THREE.Mesh(baseGeometry, baseMaterial);
  base.position.y = 0.1;
  plot.add(base);
  
  // Create wooden fence posts
  const postGeometry = new THREE.BoxGeometry(0.3, 1.2, 0.3);
  const postMaterial = new THREE.MeshStandardMaterial({ color: 0x8D6E63 });
  
  // Position fence posts around the perimeter with gaps for a gate
  const fencePostPositions = [
    // Front posts (with gap for gate)
    [-3.5, 0.6, -3.5],
    [-1.5, 0.6, -3.5],
    [1.5, 0.6, -3.5],
    [3.5, 0.6, -3.5],
    
    // Back posts
    [-3.5, 0.6, 3.5],
    [-1.5, 0.6, 3.5],
    [1.5, 0.6, 3.5],
    [3.5, 0.6, 3.5],
    
    // Left side posts
    [-3.5, 0.6, -1.5],
    [-3.5, 0.6, 1.5],
    
    // Right side posts
    [3.5, 0.6, -1.5],
    [3.5, 0.6, 1.5]
  ];
  
  fencePostPositions.forEach(pos => {
    const post = new THREE.Mesh(postGeometry, postMaterial);
    post.position.set(pos[0], pos[1], pos[2]);
    plot.add(post);
  });
  
  // Add horizontal fence boards
  const boardGeometry = new THREE.BoxGeometry(2.5, 0.2, 0.1);
  const boardMaterial = new THREE.MeshStandardMaterial({ color: 0xA1887F });
  
  // Front fence (with gate)
  addHorizontalFenceBoard(plot, -2.5, 0.4, -3.5, 0, boardGeometry, boardMaterial);
  addHorizontalFenceBoard(plot, -2.5, 0.8, -3.5, 0, boardGeometry, boardMaterial);
  
  addHorizontalFenceBoard(plot, 2.5, 0.4, -3.5, 0, boardGeometry, boardMaterial);
  addHorizontalFenceBoard(plot, 2.5, 0.8, -3.5, 0, boardGeometry, boardMaterial);
  
  // Back fence
  addHorizontalFenceBoard(plot, -2.5, 0.4, 3.5, 0, boardGeometry, boardMaterial);
  addHorizontalFenceBoard(plot, -2.5, 0.8, 3.5, 0, boardGeometry, boardMaterial);
  
  addHorizontalFenceBoard(plot, 2.5, 0.4, 3.5, 0, boardGeometry, boardMaterial);
  addHorizontalFenceBoard(plot, 2.5, 0.8, 3.5, 0, boardGeometry, boardMaterial);
  
  // Left side fence
  addHorizontalFenceBoard(plot, -3.5, 0.4, -2.5, Math.PI/2, boardGeometry, boardMaterial);
  addHorizontalFenceBoard(plot, -3.5, 0.8, -2.5, Math.PI/2, boardGeometry, boardMaterial);
  
  addHorizontalFenceBoard(plot, -3.5, 0.4, 2.5, Math.PI/2, boardGeometry, boardMaterial);
  addHorizontalFenceBoard(plot, -3.5, 0.8, 2.5, Math.PI/2, boardGeometry, boardMaterial);
  
  // Right side fence
  addHorizontalFenceBoard(plot, 3.5, 0.4, -2.5, Math.PI/2, boardGeometry, boardMaterial);
  addHorizontalFenceBoard(plot, 3.5, 0.8, -2.5, Math.PI/2, boardGeometry, boardMaterial);
  
  addHorizontalFenceBoard(plot, 3.5, 0.4, 2.5, Math.PI/2, boardGeometry, boardMaterial);
  addHorizontalFenceBoard(plot, 3.5, 0.8, 2.5, Math.PI/2, boardGeometry, boardMaterial);
  
  // Add a gate
  const gateGeometry = new THREE.BoxGeometry(1.5, 1, 0.1);
  const gateMaterial = new THREE.MeshStandardMaterial({ color: 0x8D6E63 });
  const gate = new THREE.Mesh(gateGeometry, gateMaterial);
  gate.position.set(0, 0.5, -3.5);
  plot.add(gate);
  
  // Add a small sign post
  const signPostGeometry = new THREE.CylinderGeometry(0.1, 0.1, 1.5, 8);
  const signPostMaterial = new THREE.MeshStandardMaterial({ color: 0x5D4037 });
  const signPost = new THREE.Mesh(signPostGeometry, signPostMaterial);
  signPost.position.set(3, 0.75, -3);
  plot.add(signPost);
  
  const signGeometry = new THREE.PlaneGeometry(1.2, 0.8);
  const signMaterial = new THREE.MeshStandardMaterial({ 
    color: 0xD7CCC8,
    side: THREE.DoubleSide
  });
  const sign = new THREE.Mesh(signGeometry, signMaterial);
  sign.position.set(0, 0.8, 0);
  sign.rotation.y = Math.PI/4;
  signPost.add(sign);
  
  // Add small garden details
  addGardenDetails(plot);
  
  // Position the plot at the correct height, following the terrain
  plot.position.set(x, terrainHeight, z);
  scene.add(plot);
  
  // Add to the global list of plots
  const plotInfo = {
    position: { x, z },
    mesh: plot,
    occupied: false,
    house: null,
    ownerUsername: null
  };
  
  housePlots.push(plotInfo);
  
  // Save plot data
  saveToLocalStorage();
  
  return plotInfo;
}

// Add a horizontal fence board
function addHorizontalFenceBoard(parent, x, y, z, rotation, geometry, material) {
  const board = new THREE.Mesh(geometry, material);
  board.position.set(x, y, z);
  board.rotation.y = rotation;
  parent.add(board);
}

// Add garden details to plot
function addGardenDetails(plot) {
  // Add some flowers or garden elements
  const flowerColors = [0xFF5252, 0xFFEB3B, 0x9C27B0, 0xFFFFFF];
  
  for (let i = 0; i < 12; i++) {
    const angle = Math.random() * Math.PI * 2;
    const radius = 2 + Math.random() * 2;
    const x = Math.cos(angle) * radius;
    const z = Math.sin(angle) * radius;
    
    // Don't place flowers in the center (where house will go)
    if (Math.sqrt(x*x + z*z) > 1.5) {
      const flowerGeometry = new THREE.SphereGeometry(0.2, 8, 8);
      const flowerColor = flowerColors[Math.floor(Math.random() * flowerColors.length)];
      const flowerMaterial = new THREE.MeshStandardMaterial({ color: flowerColor });
      const flower = new THREE.Mesh(flowerGeometry, flowerMaterial);
      
      flower.position.set(x, 0.2, z);
      
      // Add a stem
      const stemGeometry = new THREE.CylinderGeometry(0.02, 0.02, 0.3, 8);
      const stemMaterial = new THREE.MeshStandardMaterial({ color: 0x4CAF50 });
      const stem = new THREE.Mesh(stemGeometry, stemMaterial);
      stem.position.y = -0.15;
      flower.add(stem);
      
      plot.add(flower);
    }
  }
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
  const baseMaterial = new THREE.MeshStandardMaterial({ color: 0xECEFF1 });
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
  
  // Doorknob
  const knobGeometry = new THREE.SphereGeometry(0.1, 8, 8);
  const knobMaterial = new THREE.MeshStandardMaterial({ color: 0xFFD700, metalness: 0.8 });
  const knob = new THREE.Mesh(knobGeometry, knobMaterial);
  knob.position.set(0.3, 0, 0);
  door.add(knob);
  
  // Windows
  const windowGeometry = new THREE.PlaneGeometry(1, 1);
  const windowMaterial = new THREE.MeshStandardMaterial({ 
    color: 0xAED581, 
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.7
  });
  
  // Front windows
  const window1 = new THREE.Mesh(windowGeometry, windowMaterial);
  window1.position.set(1.5, 1.5, 2.51);
  house.add(window1);
  
  const window2 = new THREE.Mesh(windowGeometry, windowMaterial);
  window2.position.set(-1.5, 1.5, 2.51);
  house.add(window2);
  
  // Add window frames
  addWindowFrame(window1);
  addWindowFrame(window2);
  
  // Side windows
  const sideWindow1 = new THREE.Mesh(windowGeometry, windowMaterial);
  sideWindow1.position.set(-2.51, 1.5, 0);
  sideWindow1.rotation.y = Math.PI/2;
  house.add(sideWindow1);
  addWindowFrame(sideWindow1);
  
  const sideWindow2 = new THREE.Mesh(windowGeometry, windowMaterial);
  sideWindow2.position.set(2.51, 1.5, 0);
  sideWindow2.rotation.y = Math.PI/2;
  house.add(sideWindow2);
  addWindowFrame(sideWindow2);
  
  // Chimney
  const chimneyGeometry = new THREE.BoxGeometry(0.8, 2, 0.8);
  const chimneyMaterial = new THREE.MeshStandardMaterial({ color: 0x8D6E63 });
  const chimney = new THREE.Mesh(chimneyGeometry, chimneyMaterial);
  chimney.position.set(1.5, 5, -1.5);
  house.add(chimney);
  
  // Add a small front porch
  const porchGeometry = new THREE.BoxGeometry(3, 0.2, 1);
  const porchMaterial = new THREE.MeshStandardMaterial({ color: 0xA1887F });
  const porch = new THREE.Mesh(porchGeometry, porchMaterial);
  porch.position.set(0, 0, 3);
  house.add(porch);
  
  // Add porch steps
  const stepsGeometry = new THREE.BoxGeometry(1.5, 0.2, 0.5);
  const steps = new THREE.Mesh(stepsGeometry, porchMaterial);
  steps.position.set(0, -0.1, 3.75);
  house.add(steps);
  
  // Add porch railing
  const railingPostGeometry = new THREE.CylinderGeometry(0.05, 0.05, 0.8, 8);
  const railingMaterial = new THREE.MeshStandardMaterial({ color: 0x8D6E63 });
  
  // Left post
  const leftPost = new THREE.Mesh(railingPostGeometry, railingMaterial);
  leftPost.position.set(1.4, 0.4, 3);
  house.add(leftPost);
  
  // Right post
  const rightPost = new THREE.Mesh(railingPostGeometry, railingMaterial);
  rightPost.position.set(-1.4, 0.4, 3);
  house.add(rightPost);
  
  // Position the house on the plot at the terrain height
  house.position.set(x, terrainHeight, z);
  scene.add(house);
  
  // Mark the plot as occupied
  plot.occupied = true;
  plot.house = house;
  
  // Save updated plot data
  saveToLocalStorage();
  
  return house;
}

// Add window frame
function addWindowFrame(windowMesh) {
  const frameGeometry = new THREE.BoxGeometry(1.2, 0.1, 0.1);
  const frameMaterial = new THREE.MeshStandardMaterial({ color: 0x8D6E63 });
  
  // Top
  const topFrame = new THREE.Mesh(frameGeometry, frameMaterial);
  topFrame.position.set(0, 0.55, 0.06);
  windowMesh.add(topFrame);
  
  // Bottom
  const bottomFrame = new THREE.Mesh(frameGeometry, frameMaterial);
  bottomFrame.position.set(0, -0.55, 0.06);
  windowMesh.add(bottomFrame);
  
  // Left and right (rotated)
  const sideFrameGeometry = new THREE.BoxGeometry(1.2, 0.1, 0.1);
  sideFrameGeometry.rotateZ(Math.PI/2);
  
  const leftFrame = new THREE.Mesh(sideFrameGeometry, frameMaterial);
  leftFrame.position.set(-0.55, 0, 0.06);
  windowMesh.add(leftFrame);
  
  const rightFrame = new THREE.Mesh(sideFrameGeometry, frameMaterial);
  rightFrame.position.set(0.55, 0, 0.06);
  windowMesh.add(rightFrame);
  
  // Crossbar
  const crossbarGeometry = new THREE.BoxGeometry(1, 0.05, 0.05);
  const crossbar = new THREE.Mesh(crossbarGeometry, frameMaterial);
  crossbar.position.set(0, 0, 0.06);
  windowMesh.add(crossbar);
  
  // Vertical bar
  const verticalBarGeometry = new THREE.BoxGeometry(0.05, 1, 0.05);
  const verticalBar = new THREE.Mesh(verticalBarGeometry, frameMaterial);
  verticalBar.position.set(0, 0, 0.06);
  windowMesh.add(verticalBar);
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
  
  return treeGroup;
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
  
  // If no empty plots were found, create new ones
  if (!closestPlot) {
    closestPlot = createNewPlot(x, z);
  }
  
  return closestPlot;
}

// Create a new plot when no empty ones are available
function createNewPlot(x, z) {
  // Determine a good location for the new plot, at least 50 units away from the character
  const angle = Math.random() * Math.PI * 2;
  const distance = 50 + Math.random() * 25;
  
  const newX = x + Math.cos(angle) * distance;
  const newZ = z + Math.sin(angle) * distance;
  
  // Update chunk system to ensure the area is loaded
  updateVisibleChunks(newX, newZ);
  
  // Create the plot
  const plot = createEmptyPlot(newX, newZ);
  
  console.log("Created new plot at", newX, newZ);
  return plot;
}

// Get height at a position on the terrain (improved for the chunked terrain)
export function getTerrainHeight(x, z) {
  // Get chunk coordinates
  const chunkX = Math.floor(x / CHUNK_SIZE);
  const chunkZ = Math.floor(z / CHUNK_SIZE);
  
  // Distance from center
  const distance = Math.sqrt(x * x + z * z);
  
  if (distance <= 20) {
    return 0; // Flat village center
  }
  
  // Progressive transition to the hilly terrain
  const transitionZone = 10;
  const transitionFactor = Math.min(1, (distance - 20) / transitionZone);
  
  // Use seeded random for consistent height generation
  const seed = (x * 12.9898 + z * 78.233) % 1;
  
  // Multiple frequencies for more natural looking terrain with improved consistency
  const height = 
    Math.sin(x * 0.02) * Math.cos(z * 0.02) * 4 * transitionFactor +
    Math.sin(x * 0.05) * Math.cos(z * 0.05) * 2 * transitionFactor +
    Math.sin(x * 0.1 + 0.5) * Math.cos(z * 0.1) * 1 * transitionFactor;
  
  // Add some small random noise based on seed
  const noise = (seed - Math.floor(seed)) * 0.8 * transitionFactor;
  
  return height + noise;
}

// Assign a plot to a specific user
export function assignPlotToUser(plot, username) {
  if (plot && !plot.occupied) {
    plot.ownerUsername = username;
    saveToLocalStorage();
  }
}

// Find a plot owned by a specific user
export function findUserPlot(username) {
  return housePlots.find(plot => plot.ownerUsername === username);
}

// Export scene for use in other modules
export { scene };