import { initialize } from './render.js';
import { gameState, addEquipmentToInventory, startTournament, simulateTournamentRound, recruitKnight } from './gameLogic.js';

// Initialize application
window.addEventListener('DOMContentLoaded', () => {
  initialize();

  // Initialize all windows
  const windows = document.querySelectorAll('.window');
  windows.forEach(initWindow);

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

function initWindow(windowEl) {
    const titleBar = windowEl.querySelector('.title-bar');
    const closeButton = windowEl.querySelector('.title-button[aria-label="Close"]');

    let isDragging = false;
    let offsetX, offsetY;

    if (titleBar) {
        titleBar.addEventListener('mousedown', (e) => {
            if (e.target.classList.contains('title-button')) return;

            isDragging = true;
            offsetX = e.clientX - windowEl.offsetLeft;
            offsetY = e.clientY - windowEl.offsetTop;

            document.body.style.cursor = 'move';
            windowEl.style.zIndex = getHighestZIndex() + 1;

            // Focus this window
            document.querySelectorAll('.window').forEach(w => w.classList.add('inactive'));
            windowEl.classList.remove('inactive');
        });
    }

    document.addEventListener('mousemove', (e) => {
        if (isDragging) {
            windowEl.style.left = `${e.clientX - offsetX}px`;
            windowEl.style.top = `${e.clientY - offsetY}px`;
        }
    });

    document.addEventListener('mouseup', () => {
        isDragging = false;
        document.body.style.cursor = 'default';
    });

    if (closeButton) {
        closeButton.addEventListener('click', () => {
            windowEl.style.display = 'none';
        });
    }

    // Window focus logic
    windowEl.addEventListener('mousedown', () => {
        document.querySelectorAll('.window').forEach(w => {
            if (w !== windowEl) {
                w.classList.add('inactive');
            }
        });
        windowEl.classList.remove('inactive');
        windowEl.style.zIndex = getHighestZIndex() + 1;
    });
}

function getHighestZIndex() {
    let highestZ = 0;
    document.querySelectorAll('.window').forEach(w => {
        const z = parseInt(window.getComputedStyle(w).zIndex, 10);
        if (z > highestZ) {
            highestZ = z;
        }
    });
    return highestZ;
}

// Initial focus setup
document.addEventListener('mousedown', (e) => {
    if (!e.target.closest('.window')) {
        document.querySelectorAll('.window').forEach(el => el.classList.add('inactive'));
    }
});

// Add aria-labels to title buttons for accessibility and selection
document.addEventListener('DOMContentLoaded', () => {
    const titleButtons = document.querySelectorAll('.title-bar-controls .title-button');
    if (titleButtons.length === 3) {
        titleButtons[0].setAttribute('aria-label', 'Minimize');
        titleButtons[1].setAttribute('aria-label', 'Maximize');
        titleButtons[2].setAttribute('aria-label', 'Close');
    }
});