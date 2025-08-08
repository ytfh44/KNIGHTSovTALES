import { initialize } from './render.js';
import { world, resourceSystem, recruitmentSystem, questSystem, equipmentSystem, tournamentSystem } from './ecs/instance.js';
import { tick } from './tick.js';

// Tick manager moved to src/tick.js

// ECS world and systems are provided by instance.js (single source of truth)
// Initialize application
window.addEventListener('DOMContentLoaded', () => {
  initialize();

  // Initialize all windows
  const windows = document.querySelectorAll('.window');
  windows.forEach(initWindow);

  // Test: Add some initial equipment
  equipmentSystem.addToInventory('weapon', 1);
  equipmentSystem.addToInventory('armor', 1);
  equipmentSystem.addToInventory('horse', 1);
  equipmentSystem.addToInventory('accessory', 1);
  equipmentSystem.addToInventory('weapon', 2);
  equipmentSystem.addToInventory('armor', 2);

  // Test: Recruit some knights for the tournament
  recruitmentSystem.recruit();
  recruitmentSystem.recruit();
  recruitmentSystem.recruit();

  // Test: Start and simulate tournament rounds removed to enable UI-triggered start
});

// Start ECS update loop via centralized tick
tick.start((delta) => {
  world.runSystems(delta);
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
            const closeTargetId = closeButton.dataset.closeTarget || windowEl.id; // Determine target to close
            document.getElementById(closeTargetId).style.display = 'none';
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