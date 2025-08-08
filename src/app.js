import { initialize } from './render.js';
import { World } from './ecs/ECS.js';
import { createGameStateEntity, createManorEntity, createKnightEntity, createQuestEntity, createEquipmentEntity, createTournamentEntity } from './ecs/Entities.js';
import { ResourceSystem, RecruitmentSystem, QuestSystem, EquipmentSystem, TournamentSystem } from './ecs/Systems.js';
import { GameStateComponent, ManorComponent, KnightComponent, QuestComponent, EquipmentComponent, TournamentComponent } from './ecs/Components.js';

// ECS world and systems initialization
const world = new World();
const resourceSystem = new ResourceSystem();
const recruitmentSystem = new RecruitmentSystem();
const questSystem = new QuestSystem();
const equipmentSystem = new EquipmentSystem();
const tournamentSystem = new TournamentSystem();
world.registerSystem(resourceSystem);
world.registerSystem(recruitmentSystem);
world.registerSystem(questSystem);
world.registerSystem(equipmentSystem);
world.registerSystem(tournamentSystem);
// Create initial entities
const gsEntity = createGameStateEntity(world);
// Initial manors
[ { id:1, name:'橡树庄园', goldRate:1, foodRate:1, lastCollected:Date.now() },
  { id:2, name:'麦田庄园', goldRate:0, foodRate:2, lastCollected:Date.now() },
  { id:3, name:'矿山庄园', goldRate:2, foodRate:0, lastCollected:Date.now() } ]
  .forEach(data => createManorEntity(world, data));
// Initial quests
[ { id:1, name:'清剿野猪', description:'森林里有野猪为患，威胁着农民的安全。', rewardGold:50, rewardFood:20, time:10000 },
  { id:2, name:'护送商队', description:'护送一位贵族商队前往邻近城市，需要一位强壮的骑士。', rewardGold:100, rewardFood:50, time:20000 } ]
  .forEach(data => createQuestEntity(world, data));
const tournamentEntity = createTournamentEntity(world);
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