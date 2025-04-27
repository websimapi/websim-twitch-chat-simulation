import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { initScene, updateRendererSize, getTerrainHeight } from './scene.js';
import { CharacterManager, Character } from './character.js';
import { processCommand } from './commands.js';

// Initialize the scene, camera, renderer, and controls
const { scene, camera, renderer, controls } = initScene();

// Handle window resize
window.addEventListener('resize', updateRendererSize);

// Re-export for external use
export { CharacterManager, processCommand };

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