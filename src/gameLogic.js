// src/gameLogic.js
/**
 * @deprecated Use ECS-based logic in src/ecs/instance.js
 */
import { world, resourceSystem, recruitmentSystem, questSystem, equipmentSystem, tournamentSystem, gsEntity, tournamentEntity } from './ecs/instance.js';
import { GameStateComponent, ManorComponent, KnightComponent, QuestComponent, EquipmentComponent, TournamentComponent } from './ecs/Components.js';

// Aggregated game state for rendering compatibility
export const gameState = {
  get gold() { return world.getComponent(gsEntity, GameStateComponent).gold; },
  get food() { return world.getComponent(gsEntity, GameStateComponent).food; },
  get influence() { return world.getComponent(gsEntity, GameStateComponent).influence; },
  get level() { return world.getComponent(gsEntity, GameStateComponent).level; },
  get lordName() { return world.getComponent(gsEntity, GameStateComponent).lordName; },
  get manors() { return world.query(ManorComponent).map(eid => world.getComponent(eid, ManorComponent)); },
  get knights() { return world.query(KnightComponent).map(eid => world.getComponent(eid, KnightComponent)); },
  get quests() { return world.query(QuestComponent).map(eid => world.getComponent(eid, QuestComponent)); },
  get equipment() { return { inventory: world.query(EquipmentComponent).map(eid => world.getComponent(eid, EquipmentComponent)) }; },
  get tournament() { return world.getComponent(tournamentEntity, TournamentComponent); },
};

// Resource collection
export function collectManorResources(manorId) {
  const manorEid = world.query(ManorComponent).find(e => world.getComponent(e, ManorComponent).id === manorId);
  return resourceSystem.collect(manorEid);
}

// Recruitment
export function recruitKnight() {
  return recruitmentSystem.recruit();
}

// Quests
export function sendKnightOnQuest(questId) {
  const questEid = world.query(QuestComponent).find(e => world.getComponent(e, QuestComponent).id === questId);
  return questSystem.dispatch(questEid);
}

// Equipment
export function generateEquipment(type, tier = 1) {
  return equipmentSystem.generate(type, tier);
}

export function addEquipmentToInventory(type, tier = 1) {
  return equipmentSystem.addToInventory(type, tier);
}

export function equipKnight(knightId, equipmentId) {
  const knightEid = world.query(KnightComponent).find(e => world.getComponent(e, KnightComponent).id === knightId);
  const equipEid = world.query(EquipmentComponent).find(e => world.getComponent(e, EquipmentComponent).id === equipmentId);
  return equipmentSystem.equip(knightEid, equipEid);
}

export function unequipKnight(knightId, equipmentType) {
  const knightEid = world.query(KnightComponent).find(e => world.getComponent(e, KnightComponent).id === knightId);
  return equipmentSystem.unequip(knightEid, equipmentType);
}

// Tournament
export function startTournament() {
  return tournamentSystem.start();
}

export function simulateTournamentRound() {
  return tournamentSystem.simulateRound();
}

export function endTournament() {
  return tournamentSystem.end();
}

export function calculateKnightPower(knightId) {
  // Try player knights first, then NPCs
  const knightEid = world.query(KnightComponent).find(e => world.getComponent(e, KnightComponent).id === knightId);
  return tournamentSystem.calculatePower(knightEid);
}

export function buildManor(type) {
  return resourceSystem.buildManor(type);
}

export function upgradeManor(manorId) {
  const manorEid = world.query(ManorComponent).find(e => world.getComponent(e, ManorComponent).id === manorId);
  return resourceSystem.upgradeManor(manorEid);
}
