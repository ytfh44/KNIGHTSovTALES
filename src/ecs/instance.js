// src/ecs/instance.js
/**
 * Singleton ECS world and system instances with initial entities.
 */
import { World } from './ECS.js';
import { ResourceSystem, RecruitmentSystem, QuestSystem, EquipmentSystem, TournamentSystem } from './Systems.js';
import { createGameStateEntity, createManorEntity, createQuestEntity, createTournamentEntity } from './Entities.js';
import { GameStateComponent } from './Components.js';
import { tick } from '../tick.js';

// Create world and systems
const world = new World();
const resourceSystem = new ResourceSystem();
const recruitmentSystem = new RecruitmentSystem();
const questSystem = new QuestSystem();
const equipmentSystem = new EquipmentSystem();
const tournamentSystem = new TournamentSystem();

// Register systems
world.registerSystem(resourceSystem);
world.registerSystem(recruitmentSystem);
world.registerSystem(questSystem);
world.registerSystem(equipmentSystem);
world.registerSystem(tournamentSystem);

// Initialize core entity: game state
const gsEntity = createGameStateEntity(world);

// Initialize manors
[
  { id: 1, name: '橡树庄园', goldRate: 1, foodRate: 1, lastCollected: tick.nowMs },
  { id: 2, name: '麦田庄园', goldRate: 0, foodRate: 2, lastCollected: tick.nowMs },
  { id: 3, name: '矿山庄园', goldRate: 2, foodRate: 0, lastCollected: tick.nowMs }
].forEach(data => createManorEntity(world, data));

// Initialize quests
[
  { id: 1, name: '清剿野猪', description: '森林里有野猪为患，威胁着农民的安全。', rewardGold: 50, rewardFood: 20, time: 10000 },
  { id: 2, name: '护送商队', description: '护送一位贵族商队前往邻近城市，需要一位强壮的骑士。', rewardGold: 100, rewardFood: 50, time: 20000 }
].forEach(data => createQuestEntity(world, data));

// Initialize tournament entity
const tournamentEntity = createTournamentEntity(world);

export { world, resourceSystem, recruitmentSystem, questSystem, equipmentSystem, tournamentSystem, gsEntity, tournamentEntity };
