// src/ecs/Entities.js
/**
 * Entity factory functions for ECS framework.
 */

import { World } from './ECS.js';
import {
  GameStateComponent,
  ManorComponent,
  KnightComponent,
  QuestComponent,
  EquipmentComponent,
  TournamentComponent
} from './Components.js';

function createGameStateEntity(world, initialState = {}) {
  const entity = world.createEntity();
  world.addComponent(entity, new GameStateComponent(initialState));
  return entity;
}

function createManorEntity(world, manorData) {
  const entity = world.createEntity();
  world.addComponent(entity, new ManorComponent(manorData));
  return entity;
}

function createKnightEntity(world, knightData) {
  const entity = world.createEntity();
  // Ensure knights have a stable public id aligned with their entity id for UI interactions
  const dataWithId = { id: knightData.id ?? entity, ...knightData };
  world.addComponent(entity, new KnightComponent(dataWithId));
  return entity;
}

function createQuestEntity(world, questData) {
  const entity = world.createEntity();
  world.addComponent(entity, new QuestComponent(questData));
  return entity;
}

function createEquipmentEntity(world, equipmentData) {
  const entity = world.createEntity();
  world.addComponent(entity, new EquipmentComponent(equipmentData));
  return entity;
}

function createTournamentEntity(world, tournamentData = {}) {
  const entity = world.createEntity();
  world.addComponent(entity, new TournamentComponent(tournamentData));
  return entity;
}

export {
  createGameStateEntity,
  createManorEntity,
  createKnightEntity,
  createQuestEntity,
  createEquipmentEntity,
  createTournamentEntity
};
