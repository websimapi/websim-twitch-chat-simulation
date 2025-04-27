import { CharacterManager } from './simulation.js';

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