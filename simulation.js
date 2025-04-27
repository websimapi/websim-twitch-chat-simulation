import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

// Scene setup
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 1000);
const renderer = new THREE.WebGLRenderer({ 
  canvas: document.getElementById('simulation-canvas'),
  antialias: true 
});

// Set renderer size and pixel ratio
function updateRendererSize() {
  const container = document.querySelector('.simulation-container');
  renderer.setSize(container.clientWidth, container.clientHeight);
  renderer.setPixelRatio(window.devicePixelRatio);
  camera.aspect = container.clientWidth / container.clientHeight;
  camera.updateProjectionMatrix();
}
updateRendererSize();
window.addEventListener('resize', updateRendererSize);

// Setup orbit controls
const controls = new OrbitControls(camera, renderer.domElement);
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

const terrain = createTerrain();

// Create houses
function createHouse(x, z) {
  const house = new THREE.Group();
  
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
  
  house.position.set(x, 0, z);
  scene.add(house);
  
  return house;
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
  
  // Add houses in a circle around the plaza
  const houses = [];
  const numHouses = 10;
  const radius = 25;
  
  for (let i = 0; i < numHouses; i++) {
    const angle = (i / numHouses) * Math.PI * 2;
    const x = Math.cos(angle) * radius;
    const z = Math.sin(angle) * radius;
    houses.push(createHouse(x, z));
  }
  
  // Add some random trees
  for (let i = 0; i < 50; i++) {
    const distance = 30 + Math.random() * 70;
    const angle = Math.random() * Math.PI * 2;
    const x = Math.cos(angle) * distance;
    const z = Math.sin(angle) * distance;
    createTree(x, z);
  }
  
  return { plaza, houses };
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

// Get height at a position on the terrain (simple approximation)
function getTerrainHeight(x, z) {
  const distance = Math.sqrt(x * x + z * z);
  if (distance <= 20) return 0; // Flat village center
  return Math.sin(x * 0.05) * Math.cos(z * 0.05) * 5;
}

const village = createVillage();

// Initialize camera
camera.position.set(0, 20, 40);
controls.update();

// Character Manager
export const CharacterManager = {
  characters: {},
  
  addCharacter: function(username, displayName, color) {
    if (this.characters[username]) return this.characters[username];
    
    const character = new Character(username, displayName, color);
    this.characters[username] = character;
    return character;
  },
  
  removeCharacter: function(username) {
    if (this.characters[username]) {
      this.characters[username].remove();
      delete this.characters[username];
    }
  },
  
  getCharacter: function(username) {
    return this.characters[username];
  },
  
  updateAll: function(deltaTime) {
    Object.values(this.characters).forEach(character => {
      character.update(deltaTime);
    });
  }
};

// Character class
class Character {
  constructor(username, displayName, color) {
    this.username = username;
    this.displayName = displayName;
    
    // Define character properties
    this.color = color || '#' + Math.floor(Math.random()*16777215).toString(16);
    this.state = 'idle';
    this.target = null;
    this.followTarget = null;
    this.buildHouse = false;
    this.house = null;
    
    // Create character mesh
    this.createMesh();
    
    // Place character in a random position near the village center
    const angle = Math.random() * Math.PI * 2;
    const distance = Math.random() * 10 + 5;
    this.position = {
      x: Math.cos(angle) * distance,
      y: 0,
      z: Math.sin(angle) * distance
    };
    this.mesh.position.set(this.position.x, this.position.y + 1, this.position.z);
    
    // Set a random initial target
    this.setRandomTarget();
    
    // Create name label
    this.createNameLabel();
  }
  
  createMesh() {
    this.mesh = new THREE.Group();
    
    // Body
    const bodyGeometry = new THREE.CapsuleGeometry(0.5, 1, 4, 8);
    const bodyMaterial = new THREE.MeshStandardMaterial({ color: this.color });
    const body = new THREE.Mesh(bodyGeometry, bodyMaterial);
    body.position.y = 1;
    this.mesh.add(body);
    
    // Head
    const headGeometry = new THREE.SphereGeometry(0.4, 16, 16);
    const headMaterial = new THREE.MeshStandardMaterial({ color: 0xF5DEB3 });
    const head = new THREE.Mesh(headGeometry, headMaterial);
    head.position.y = 2;
    this.mesh.add(head);
    
    // Arms
    const armGeometry = new THREE.CapsuleGeometry(0.2, 0.8, 4, 8);
    const armMaterial = new THREE.MeshStandardMaterial({ color: this.color });
    
    // Left arm
    this.leftArm = new THREE.Mesh(armGeometry, armMaterial);
    this.leftArm.position.set(0.7, 1.2, 0);
    this.leftArm.rotation.z = -Math.PI / 4;
    this.mesh.add(this.leftArm);
    
    // Right arm
    this.rightArm = new THREE.Mesh(armGeometry, armMaterial);
    this.rightArm.position.set(-0.7, 1.2, 0);
    this.rightArm.rotation.z = Math.PI / 4;
    this.mesh.add(this.rightArm);
    
    // Legs
    const legGeometry = new THREE.CapsuleGeometry(0.2, 0.8, 4, 8);
    const legMaterial = new THREE.MeshStandardMaterial({ color: 0x3F51B5 });
    
    // Left leg
    this.leftLeg = new THREE.Mesh(legGeometry, legMaterial);
    this.leftLeg.position.set(0.3, 0.3, 0);
    this.mesh.add(this.leftLeg);
    
    // Right leg
    this.rightLeg = new THREE.Mesh(legGeometry, legMaterial);
    this.rightLeg.position.set(-0.3, 0.3, 0);
    this.mesh.add(this.rightLeg);
    
    scene.add(this.mesh);
    
    // Store initial rotations for animation
    this.initialRotations = {
      leftArm: this.leftArm.rotation.clone(),
      rightArm: this.rightArm.rotation.clone(),
      leftLeg: this.leftLeg.rotation.clone(),
      rightLeg: this.rightLeg.rotation.clone()
    };
  }
  
  createNameLabel() {
    // Create canvas for the name label
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 64;
    const context = canvas.getContext('2d');
    context.font = 'Bold 24px Arial';
    context.fillStyle = this.color;
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.fillText(this.displayName, 128, 32);
    
    // Create texture from canvas
    const texture = new THREE.CanvasTexture(canvas);
    
    // Create sprite material with the texture
    const spriteMaterial = new THREE.SpriteMaterial({
      map: texture,
      transparent: true
    });
    
    // Create sprite with the material
    this.nameSprite = new THREE.Sprite(spriteMaterial);
    this.nameSprite.scale.set(4, 1, 1);
    this.nameSprite.position.y = 3;
    
    this.mesh.add(this.nameSprite);
  }
  
  setRandomTarget() {
    const angle = Math.random() * Math.PI * 2;
    const distance = Math.random() * 20 + 5;
    
    this.target = {
      x: Math.cos(angle) * distance,
      z: Math.sin(angle) * distance
    };
    
    // 10% chance to decide to build a house when setting a new target
    this.buildHouse = Math.random() < 0.1;
  }
  
  moveTo(x, z) {
    this.target = { x, z };
    this.state = 'moving';
  }
  
  follow(username) {
    const targetChar = CharacterManager.getCharacter(username);
    if (targetChar) {
      this.followTarget = username;
      this.state = 'following';
    }
  }
  
  dance() {
    this.state = 'dancing';
    setTimeout(() => {
      if (this.state === 'dancing') {
        this.state = 'idle';
        this.setRandomTarget();
      }
    }, 5000); // Dance for 5 seconds
  }
  
  wave() {
    this.state = 'waving';
    setTimeout(() => {
      if (this.state === 'waving') {
        this.state = 'idle';
        this.setRandomTarget();
      }
    }, 2000); // Wave for 2 seconds
  }
  
  build() {
    if (this.house) return; // Already has a house
    
    // Find a good location for the house
    const angle = Math.random() * Math.PI * 2;
    const distance = Math.random() * 15 + 30; // Outside the village center
    
    const x = Math.cos(angle) * distance;
    const z = Math.sin(angle) * distance;
    
    // Move to building location
    this.moveTo(x, z);
    this.state = 'building';
    
    // After reaching location, build the house
    setTimeout(() => {
      if (this.state === 'building' && 
          Math.abs(this.position.x - x) < 1 && 
          Math.abs(this.position.z - z) < 1) {
        this.house = createHouse(x, z);
        this.state = 'idle';
        this.setRandomTarget();
      }
    }, 5000);
  }
  
  update(deltaTime) {
    const speed = 3 * deltaTime;
    
    // Handle different states
    switch (this.state) {
      case 'idle':
        // Occasionally set a new random target
        if (Math.random() < 0.01) {
          this.setRandomTarget();
          this.state = 'moving';
        }
        break;
        
      case 'moving':
        if (this.target) {
          // Move towards target
          const dx = this.target.x - this.position.x;
          const dz = this.target.z - this.position.z;
          const distance = Math.sqrt(dx * dx + dz * dz);
          
          if (distance > 0.5) {
            // Move towards target
            this.position.x += (dx / distance) * speed;
            this.position.z += (dz / distance) * speed;
            
            // Rotate to face movement direction
            this.mesh.rotation.y = Math.atan2(dx, dz);
            
            // Animate walking
            this.animateWalking(deltaTime);
          } else {
            // Reached target
            if (this.buildHouse) {
              this.build();
            } else {
              this.state = 'idle';
              this.resetAnimation();
            }
          }
        }
        break;
        
      case 'following':
        if (this.followTarget) {
          const target = CharacterManager.getCharacter(this.followTarget);
          if (target) {
            // Follow at a distance
            const dx = target.position.x - this.position.x;
            const dz = target.position.z - this.position.z;
            const distance = Math.sqrt(dx * dx + dz * dz);
            
            if (distance > 2) {
              // Move towards target
              this.position.x += (dx / distance) * speed;
              this.position.z += (dz / distance) * speed;
              
              // Rotate to face movement direction
              this.mesh.rotation.y = Math.atan2(dx, dz);
              
              // Animate walking
              this.animateWalking(deltaTime);
            } else {
              // Reached target - stay still but keep facing them
              this.mesh.rotation.y = Math.atan2(dx, dz);
              this.resetAnimation();
            }
          } else {
            // Target character no longer exists
            this.followTarget = null;
            this.state = 'idle';
          }
        }
        break;
        
      case 'dancing':
        this.animateDancing(deltaTime);
        break;
        
      case 'waving':
        this.animateWaving(deltaTime);
        break;
        
      case 'building':
        this.animateBuilding(deltaTime);
        break;
    }
    
    // Update mesh position
    const terrainHeight = getTerrainHeight(this.position.x, this.position.z);
    this.position.y = terrainHeight;
    this.mesh.position.set(this.position.x, this.position.y + 1, this.position.z);
  }
  
  animateWalking(deltaTime) {
    const walkSpeed = 5;
    const t = Date.now() * 0.001 * walkSpeed;
    
    // Swing arms and legs
    this.leftArm.rotation.x = Math.sin(t) * 0.5;
    this.rightArm.rotation.x = Math.sin(t + Math.PI) * 0.5;
    this.leftLeg.rotation.x = Math.sin(t + Math.PI) * 0.5;
    this.rightLeg.rotation.x = Math.sin(t) * 0.5;
  }
  
  animateDancing(deltaTime) {
    const danceSpeed = 10;
    const t = Date.now() * 0.001 * danceSpeed;
    
    // Wild arm movements
    this.leftArm.rotation.x = Math.sin(t * 1.5) * 1;
    this.leftArm.rotation.y = Math.cos(t) * 0.5;
    this.rightArm.rotation.x = Math.sin(t * 1.5 + Math.PI) * 1;
    this.rightArm.rotation.y = Math.cos(t + Math.PI) * 0.5;
    
    // Bobbing up and down
    this.mesh.position.y = this.position.y + 1 + Math.sin(t * 2) * 0.2;
    
    // Spinning
    this.mesh.rotation.y += deltaTime * 2;
  }
  
  animateWaving(deltaTime) {
    const waveSpeed = 5;
    const t = Date.now() * 0.001 * waveSpeed;
    
    // Wave right arm
    this.rightArm.rotation.x = 0;
    this.rightArm.rotation.y = 0;
    this.rightArm.rotation.z = Math.PI / 2 + Math.sin(t * 2) * 0.5;
  }
  
  animateBuilding(deltaTime) {
    const buildSpeed = 5;
    const t = Date.now() * 0.001 * buildSpeed;
    
    // Hammer motion
    this.rightArm.rotation.x = Math.PI / 4 + Math.sin(t * 3) * 0.5;
  }
  
  resetAnimation() {
    // Reset limbs to initial position
    this.leftArm.rotation.copy(this.initialRotations.leftArm);
    this.rightArm.rotation.copy(this.initialRotations.rightArm);
    this.leftLeg.rotation.copy(this.initialRotations.leftLeg);
    this.rightLeg.rotation.copy(this.initialRotations.rightLeg);
  }
  
  remove() {
    if (this.mesh) {
      scene.remove(this.mesh);
    }
    if (this.house) {
      scene.remove(this.house);
    }
  }
}

// Command processor
export function processCommand(username, message) {
  const character = CharacterManager.getCharacter(username);
  if (!character) return;
  
  const parts = message.split(' ');
  const command = parts[0].toLowerCase();
  
  switch (command) {
    case '!move':
      const angle = Math.random() * Math.PI * 2;
      const distance = Math.random() * 30 + 5;
      character.moveTo(
        Math.cos(angle) * distance,
        Math.sin(angle) * distance
      );
      break;
      
    case '!build':
      character.build();
      break;
      
    case '!dance':
      character.dance();
      break;
      
    case '!wave':
      character.wave();
      break;
      
    case '!follow':
      if (parts.length > 1) {
        const targetUsername = parts[1].toLowerCase().replace('@', '');
        character.follow(targetUsername);
      }
      break;
  }
}

// Function to add a character when a new chat user is detected
export function addCharacter(username, displayName, color) {
  return CharacterManager.addCharacter(username, displayName, color);
}

// Animation loop
let lastTime = 0;

function animate(time) {
  requestAnimationFrame(animate);
  
  const deltaTime = (time - lastTime) / 1000;
  lastTime = time;
  
  // Update all characters
  CharacterManager.updateAll(deltaTime);
  
  // Render scene
  renderer.render(scene, camera);
}

// Start animation
animate(0);