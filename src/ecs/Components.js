// src/ecs/Components.js
/**
 * Component definitions for ECS framework.
 */

class GameStateComponent {
  constructor({ gold = 0, food = 0, influence = 0, level = 1, lordName = '我的领地' } = {}) {
    this.gold = gold;
    this.food = food;
    this.influence = influence;
    this.level = level;
    this.lordName = lordName;
  }
}

import { tick } from '../tick.js';

class ManorComponent {
  static constructionCost(type) {
    const costs = {
      basic: { gold: 1000, food: 500 },
      farm: { gold: 800, food: 800 },
      mine: { gold: 1200, food: 300 },
      castle: { gold: 2000, food: 1000 }
    };
    return costs[type] || costs.basic;
  }

  static upgradeCost(currentType) {
    const costs = {
      basic: { gold: 500, food: 250 },
      farm: { gold: 400, food: 400 },
      mine: { gold: 600, food: 150 },
      castle: { gold: 1000, food: 500 }
    };
    return costs[currentType] || costs.basic;
  }

  constructor({ id, name, type = 'basic', goldRate = 1, foodRate = 1, lastCollected = tick.nowMs, level = 1 } = {}) {
    this.id = id;
    this.name = name;
    this.type = type;
    this.goldRate = goldRate;
    this.foodRate = foodRate;
    this.lastCollected = lastCollected;
    this.level = level;
  }
}

class KnightComponent {
  constructor({ id, name, level = 1, status = '闲置', assignedQuest = null, isNPC = false, icon = '⚔️' } = {}) {
    this.id = id;
    this.name = name;
    this.level = level;
    this.status = status;
    this.assignedQuest = assignedQuest;
    this.isNPC = isNPC;
    this.icon = icon;
  }
}

class QuestComponent {
  constructor({ id, name, description, rewardGold = 0, rewardFood = 0, time = 10000, assignedKnight = null } = {}) {
    this.id = id;
    this.name = name;
    this.description = description;
    this.rewardGold = rewardGold;
    this.rewardFood = rewardFood;
    this.time = time;
    this.assignedKnight = assignedKnight;
  }
}

class EquipmentComponent {
  constructor({ id, name, type, tier = 1, attack = 0, defense = 0, speed = 0, luck = 0, equipped = false, equippedTo = null } = {}) {
    this.id = id;
    this.name = name;
    this.type = type;
    this.tier = tier;
    this.attack = attack;
    this.defense = defense;
    this.speed = speed;
    this.luck = luck;
    this.equipped = equipped;
    this.equippedTo = equippedTo;
  }
}

class TournamentComponent {
  constructor({ active = false, participants = [], round = 0, history = [], prizePool = { gold: 500, influence: 10 } } = {}) {
    this.active = active;
    this.participants = participants;
    this.npcEntities = [];
    this.round = round;
    this.history = history;
    this.prizePool = prizePool;
  }
}

export {
  GameStateComponent,
  ManorComponent,
  KnightComponent,
  QuestComponent,
  EquipmentComponent,
  TournamentComponent
};
