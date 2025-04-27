import * as THREE from 'three';
import { scene, getTerrainHeight, findClosestEmptyPlot, createHouse, updateVisibleChunks, findUserPlot, assignPlotToUser } from './scene.js';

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
    // Update terrain chunks based on characters position
    const characterPositions = Object.values(this.characters).map(char => char.position);
    
    if (characterPositions.length > 0) {
      // Find the average position as the camera focus point
      const centerX = characterPositions.reduce((sum, pos) => sum + pos.x, 0) / characterPositions.length;
      const centerZ = characterPositions.reduce((sum, pos) => sum + pos.z, 0) / characterPositions.length;
      
      // Update visible chunks based on center position
      updateVisibleChunks(centerX, centerZ);
    }
    
    // Update all characters
    Object.values(this.characters).forEach(character => {
      character.update(deltaTime);
    });
  }
};

// Character class
export class Character {
  constructor(username, displayName, color) {
    this.username = username;
    this.displayName = displayName;
    
    // Define character properties
    this.color = color || '#' + Math.floor(Math.random()*16777215).toString(16);
    this.state = 'idle';
    this.target = null;
    this.followTarget = null;
    this.buildTarget = null;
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
    
    // Check if user already has a plot
    const userPlot = findUserPlot(username);
    if (userPlot) {
      // If plot exists but no house, set the plot as build target
      if (!userPlot.occupied) {
        this.buildTarget = userPlot;
      }
    }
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
    
    // Face features
    this.addFaceFeatures(head);
    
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
    
    // Add some clothes and accessories for more personality
    this.addClothingAndAccessories();
    
    scene.add(this.mesh);
    
    // Store initial rotations for animation
    this.initialRotations = {
      leftArm: this.leftArm.rotation.clone(),
      rightArm: this.rightArm.rotation.clone(),
      leftLeg: this.leftLeg.rotation.clone(),
      rightLeg: this.rightLeg.rotation.clone()
    };
  }
  
  addFaceFeatures(head) {
    // Eyes
    const eyeGeometry = new THREE.SphereGeometry(0.08, 8, 8);
    const eyeMaterial = new THREE.MeshStandardMaterial({ color: 0x000000 });
    
    const leftEye = new THREE.Mesh(eyeGeometry, eyeMaterial);
    leftEye.position.set(0.15, 0.1, 0.35);
    head.add(leftEye);
    
    const rightEye = new THREE.Mesh(eyeGeometry, eyeMaterial);
    rightEye.position.set(-0.15, 0.1, 0.35);
    head.add(rightEye);
    
    // Eyebrows
    const eyebrowGeometry = new THREE.BoxGeometry(0.15, 0.03, 0.03);
    const eyebrowMaterial = new THREE.MeshStandardMaterial({ color: 0x000000 });
    
    const leftEyebrow = new THREE.Mesh(eyebrowGeometry, eyebrowMaterial);
    leftEyebrow.position.set(0.15, 0.2, 0.35);
    leftEyebrow.rotation.z = Math.PI / 12;
    head.add(leftEyebrow);
    
    const rightEyebrow = new THREE.Mesh(eyebrowGeometry, eyebrowMaterial);
    rightEyebrow.position.set(-0.15, 0.2, 0.35);
    rightEyebrow.rotation.z = -Math.PI / 12;
    head.add(rightEyebrow);
    
    // Mouth (simple line)
    const mouthGeometry = new THREE.BoxGeometry(0.2, 0.03, 0.03);
    const mouthMaterial = new THREE.MeshStandardMaterial({ color: 0xFF0000 });
    const mouth = new THREE.Mesh(mouthGeometry, mouthMaterial);
    mouth.position.set(0, -0.2, 0.35);
    head.add(mouth);
  }
  
  addClothingAndAccessories() {
    // Add a hat (randomly for some characters)
    if (Math.random() > 0.5) {
      const hatColor = Math.random() > 0.5 ? 0x795548 : 0x607D8B;
      const hatGeometry = new THREE.CylinderGeometry(0.5, 0.5, 0.2, 16);
      const hatMaterial = new THREE.MeshStandardMaterial({ color: hatColor });
      const hat = new THREE.Mesh(hatGeometry, hatMaterial);
      hat.position.set(0, 2.3, 0);
      this.mesh.add(hat);
      
      // Hat top
      const hatTopGeometry = new THREE.CylinderGeometry(0.4, 0.5, 0.3, 16);
      const hatTop = new THREE.Mesh(hatTopGeometry, hatMaterial);
      hatTop.position.set(0, 0.25, 0);
      hat.add(hatTop);
    }
    
    // Add a backpack for some characters
    if (Math.random() > 0.7) {
      const backpackGeometry = new THREE.BoxGeometry(0.6, 0.8, 0.3);
      const backpackMaterial = new THREE.MeshStandardMaterial({ 
        color: Math.random() > 0.5 ? 0x4CAF50 : 0xFF5722 
      });
      const backpack = new THREE.Mesh(backpackGeometry, backpackMaterial);
      backpack.position.set(0, 1, -0.4);
      this.mesh.add(backpack);
    }
    
    // Add a belt
    const beltGeometry = new THREE.TorusGeometry(0.5, 0.05, 8, 16);
    const beltMaterial = new THREE.MeshStandardMaterial({ color: 0x795548 });
    const belt = new THREE.Mesh(beltGeometry, beltMaterial);
    belt.position.set(0, 0.8, 0);
    belt.rotation.x = Math.PI / 2;
    this.mesh.add(belt);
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
    if (this.house) {
      // Already has a house, just do a building animation
      this.state = 'building';
      setTimeout(() => {
        if (this.state === 'building') {
          this.state = 'idle';
          this.setRandomTarget();
        }
      }, 3000);
      return;
    }
    
    // Check if user already has a plot assigned
    let userPlot = findUserPlot(this.username);
    
    if (!userPlot) {
      // Find the closest empty plot
      userPlot = findClosestEmptyPlot(this.position.x, this.position.z);
      
      // Assign the plot to this user
      assignPlotToUser(userPlot, this.username);
    }
    
    if (!userPlot) {
      // No available plots
      console.log(`No available plots for ${this.username} to build on`);
      return;
    }
    
    // Move to the plot location
    this.buildTarget = userPlot;
    this.moveTo(userPlot.position.x, userPlot.position.z);
    this.state = 'moving_to_build';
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
      case 'moving_to_build':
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
            if (this.state === 'moving_to_build' && this.buildTarget) {
              // Start building
              this.state = 'building';
              
              // Build for a few seconds, then create the house
              setTimeout(() => {
                if (this.state === 'building' && this.buildTarget) {
                  this.house = createHouse(this.buildTarget);
                  this.buildTarget = null;
                  this.state = 'idle';
                  this.setRandomTarget();
                }
              }, 5000);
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