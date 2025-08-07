import { initialize } from './render.js';
import { gameState, addEquipmentToInventory, startTournament, simulateTournamentRound, recruitKnight } from './gameLogic.js';

// Initialize application
window.addEventListener('DOMContentLoaded', () => {
  initialize();

  // Test: Add some initial equipment
  addEquipmentToInventory('weapon', 1);
  addEquipmentToInventory('armor', 1);
  addEquipmentToInventory('horse', 1);
  addEquipmentToInventory('accessory', 1);
  addEquipmentToInventory('weapon', 2);
  addEquipmentToInventory('armor', 2);

  // Test: Recruit some knights for the tournament
  recruitKnight();
  recruitKnight();
  recruitKnight();

  // Test: Start and simulate tournament rounds after a delay
  setTimeout(() => {
    if (startTournament()) {
      console.log('Tournament started!');
      // Simulate a few rounds
      let roundInterval = setInterval(() => {
        if (gameState.tournament.active && gameState.tournament.participants.length > 1) {
          simulateTournamentRound();
        } else {
          clearInterval(roundInterval);
          console.log('Tournament ended or no more participants.');
        }
      }, 5000); // Simulate a round every 5 seconds
    } else {
      console.log('Failed to start tournament (not enough knights or already active).');
    }
  }, 3000); // Start tournament after 3 seconds
});