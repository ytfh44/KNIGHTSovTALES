// src/ecs/Systems.js
import { System } from './ECS.js';
import { tick } from '../tick.js';
import {
  GameStateComponent,
  ManorComponent,
  KnightComponent,
  QuestComponent,
  EquipmentComponent,
  TournamentComponent
} from './Components.js';
import eventBus from '../eventBus.js';
import { createKnightEntity } from './Entities.js';
const KNIGHT_MAX = 12;

function randomNormal(mean = 0, stdDev = 1) {
  let u = 0, v = 0;
  while (u === 0) u = Math.random();
  while (v === 0) v = Math.random();
  return mean + stdDev * Math.sqrt(-2.0 * Math.log(u)) * Math.cos(2.0 * Math.PI * v);
}

class ResourceSystem extends System {
  constructor() {
    super();
    // Track fractional remainders so per-tick fractional income is not lost
    this._remainders = new Map(); // entityId => { gold: number, food: number }
  }
  update(delta) {
    // Automatic resource accumulation based on elapsed time (delta milliseconds)
    const deltaSeconds = delta / 1000;
    if (deltaSeconds <= 0) return;

    const gsEntities = this.world.query(GameStateComponent);
    if (!gsEntities.length) return;
    const gsComp = this.world.getComponent(gsEntities[0], GameStateComponent);

    const manorEntities = this.world.query(ManorComponent);
    if (manorEntities.length === 0) return;

    let changed = false;

    const now = tick.nowMs;
    for (const manorEntity of manorEntities) {
      const manorComp = this.world.getComponent(manorEntity, ManorComponent);
      if (!manorComp) continue;

      const rem = this._remainders.get(manorEntity) || { gold: 0, food: 0 };
      const goldAcc = rem.gold + manorComp.goldRate * deltaSeconds;
      const foodAcc = rem.food + manorComp.foodRate * deltaSeconds;
      const goldInt = Math.floor(goldAcc);
      const foodInt = Math.floor(foodAcc);
      rem.gold = goldAcc - goldInt;
      rem.food = foodAcc - foodInt;
      this._remainders.set(manorEntity, rem);

      if (goldInt > 0) {
        gsComp.gold += goldInt;
        changed = true;
      }
      if (foodInt > 0) {
        gsComp.food += foodInt;
        changed = true;
      }

      // Keep lastCollected in sync so any manual collection logic doesn't double-count
      manorComp.lastCollected = now;
    }

    if (changed) {
      // Lightweight event for resource UI updates
      eventBus.emit('resourcesUpdated', { gold: gsComp.gold, food: gsComp.food });
    }
  }
  
  collect(manorEntity) {
    const gameStateEntities = this.world.query(GameStateComponent);
    if (!gameStateEntities.length) return { goldEarned: 0, foodEarned: 0 };
    const gsEntity = gameStateEntities[0];
    const gsComp = this.world.getComponent(gsEntity, GameStateComponent);

    const manorComp = this.world.getComponent(manorEntity, ManorComponent);
    if (!manorComp) return { goldEarned: 0, foodEarned: 0 };

    const now = tick.nowMs;
    const elapsed = now - manorComp.lastCollected;
    const goldEarned = Math.floor((elapsed / 1000) * manorComp.goldRate);
    const foodEarned = Math.floor((elapsed / 1000) * manorComp.foodRate);

    if (goldEarned > 0 || foodEarned > 0) {
      gsComp.gold += goldEarned;
      gsComp.food += foodEarned;
      manorComp.lastCollected = now;
      // Emit events for UI update (manual collection only)
      eventBus.emit('resourcesCollected', { manorId: manorComp.id, goldEarned, foodEarned });
      eventBus.emit('resourcesUpdated', { gold: gsComp.gold, food: gsComp.food });
    }

    return { goldEarned, foodEarned };
  }

  buildManor(type) {
    const gsEntities = this.world.query(GameStateComponent);
    if (!gsEntities.length) return false;
    const gsComp = this.world.getComponent(gsEntities[0], GameStateComponent);
    
    const cost = ManorComponent.constructionCost(type);
    if (gsComp.gold < cost.gold || gsComp.food < cost.food) {
      eventBus.emit('buildFailed', { reason: 'notEnoughResources', requiredGold: cost.gold, requiredFood: cost.food });
      return false;
    }
    
    gsComp.gold -= cost.gold;
    gsComp.food -= cost.food;
    
      const manorId = this.world.query(ManorComponent).length + 1;
    const data = {
      id: manorId,
      name: `${type}庄园 #${manorId}`,
      type,
      goldRate: type === 'mine' ? 2 : type === 'farm' ? 0 : 1,
      foodRate: type === 'farm' ? 2 : type === 'mine' ? 0 : 1,
      lastCollected: tick.nowMs,
      level: 1
    };
    
    const manorEntity = this.world.createEntity();
    this.world.addComponent(manorEntity, new ManorComponent(data));
    
    eventBus.emit('manorBuilt', { manorId, type });
    eventBus.emit('resourcesUpdated', { gold: gsComp.gold, food: gsComp.food });
    return manorEntity;
  }
  
  upgradeManor(manorEntity) {
    const manorComp = this.world.getComponent(manorEntity, ManorComponent);
    if (!manorComp) return false;
    
    const gsEntities = this.world.query(GameStateComponent);
    if (!gsEntities.length) return false;
    const gsComp = this.world.getComponent(gsEntities[0], GameStateComponent);
    
    const cost = ManorComponent.upgradeCost(manorComp.type);
    if (gsComp.gold < cost.gold || gsComp.food < cost.food) {
      eventBus.emit('upgradeFailed', { reason: 'notEnoughResources', requiredGold: cost.gold, requiredFood: cost.food });
      return false;
    }
    
    gsComp.gold -= cost.gold;
    gsComp.food -= cost.food;
    manorComp.level += 1;
    manorComp.goldRate *= 1.2;
    manorComp.foodRate *= 1.2;
    
    eventBus.emit('manorUpgraded', { manorId: manorComp.id, level: manorComp.level });
    eventBus.emit('resourcesUpdated', { gold: gsComp.gold, food: gsComp.food });
    return true;
  }
}

class RecruitmentSystem extends System {
  update(delta) {
    // No automatic recruitment; use recruit() to manually recruit knights.
  }

  recruit() {
    const gsEntities = this.world.query(GameStateComponent);
    if (!gsEntities.length) return false;
    const gsEntity = gsEntities[0];
    const gsComp = this.world.getComponent(gsEntity, GameStateComponent);

    const knightEntities = this.world.query(KnightComponent);
    if (knightEntities.length >= KNIGHT_MAX) {
      eventBus.emit('recruitFailed', { reason: 'maxKnights' });
      return false;
    }
    const cost = 500;
    if (gsComp.gold < cost) {
      eventBus.emit('recruitFailed', { reason: 'notEnoughGold', currentGold: gsComp.gold });
      return false;
    }

    gsComp.gold -= cost;
    const newId = knightEntities.length + 1;
    const data = { name: `骑士 #${newId}`, level: 1, status: '闲置', assignedQuest: null, icon: '⚔️' };
    const entityId = createKnightEntity(this.world, data);
    const knightComp = this.world.getComponent(entityId, KnightComponent);
    eventBus.emit('knightRecruited', { entityId, knight: knightComp });
    eventBus.emit('stateChanged', gsComp);
    return entityId;
  }
}

class QuestSystem extends System {
  update(delta) {
    // No automatic quest processing; use dispatch and complete manually.
  }

  dispatch(questEntity) {
    const questComp = this.world.getComponent(questEntity, QuestComponent);
    if (!questComp || questComp.assignedKnight !== null) {
      eventBus.emit('questDispatchFailed', { reason: 'invalidQuest' });
      return false;
    }
    const idleKnights = this.world.query(KnightComponent).filter(e => {
      const kc = this.world.getComponent(e, KnightComponent);
      return kc.status === '闲置';
    });
    if (idleKnights.length === 0) {
      eventBus.emit('questDispatchFailed', { reason: 'noIdleKnight' });
      return false;
    }
    const knightEntity = idleKnights[0];
    const knightComp = this.world.getComponent(knightEntity, KnightComponent);
    knightComp.status = '远征中';
    knightComp.assignedQuest = questComp.id;
    questComp.assignedKnight = knightEntity;
    eventBus.emit('questStarted', { questId: questComp.id, knightId: knightEntity });
    // schedule completion via centralized tick
    tick.schedule(() => this.complete(questEntity), questComp.time);
    return true;
  }

  complete(questEntity) {
    const questComp = this.world.getComponent(questEntity, QuestComponent);
    const knightEntity = questComp ? questComp.assignedKnight : null;
    if (!questComp || knightEntity === null) return;
    const knightComp = this.world.getComponent(knightEntity, KnightComponent);
    const success = Math.random() > 0.3;
    const gsEntities = this.world.query(GameStateComponent);
    if (!gsEntities.length) return;
    const gsComp = this.world.getComponent(gsEntities[0], GameStateComponent);
    if (success) {
      gsComp.gold += questComp.rewardGold;
      gsComp.food += questComp.rewardFood;
      eventBus.emit('questCompleted', { questId: questComp.id, knightId: knightEntity, success, rewardGold: questComp.rewardGold, rewardFood: questComp.rewardFood });
    } else {
      eventBus.emit('questCompleted', { questId: questComp.id, knightId: knightEntity, success });
    }
    knightComp.status = '闲置';
    knightComp.assignedQuest = null;
    questComp.assignedKnight = null;
    eventBus.emit('stateChanged', gsComp);
  }
}

class EquipmentSystem extends System {
  update(delta) {
    // No automatic equipment processing
  }

  generate(type, tier = 1) {
    const templates = {
      weapon: [
        { name: '铁剑', attack: 5, tier: 1 },
        { name: '钢剑', attack: 8, tier: 2 },
        { name: '骑士长剑', attack: 12, tier: 3 },
        { name: '符文之剑', attack: 18, tier: 4 }
      ],
      armor: [
        { name: '皮甲', defense: 3, tier: 1 },
        { name: '锁子甲', defense: 6, tier: 2 },
        { name: '板甲', defense: 10, tier: 3 },
        { name: '魔法护甲', defense: 15, tier: 4 }
      ],
      horse: [
        { name: '农场马', speed: 2, tier: 1 },
        { name: '战马', speed: 4, tier: 2 },
        { name: '纯种马', speed: 6, tier: 3 },
        { name: '飞马', speed: 10, tier: 4 }
      ],
      accessory: [
        { name: '铜戒指', luck: 1, tier: 1 },
        { name: '银戒指', luck: 2, tier: 2 },
        { name: '金项链', luck: 3, tier: 3 },
        { name: '王冠', luck: 5, tier: 4 }
      ]
    };
    const template = templates[type][Math.min(tier - 1, templates[type].length - 1)];
    return {
      id: tick.nowMs + Math.random(),
      type,
      ...template,
      equipped: false,
      equippedTo: null
    };
  }

  addToInventory(type, tier = 1) {
    const newEquipment = this.generate(type, tier);
    const gsEntities = this.world.query(GameStateComponent);
    if (!gsEntities.length) return null;
    const gsComp = this.world.getComponent(gsEntities[0], GameStateComponent);
    
    const equipmentEntity = this.world.createEntity();
    this.world.addComponent(equipmentEntity, new EquipmentComponent(newEquipment));
    eventBus.emit('equipmentAdded', { entityId: equipmentEntity, equipment: newEquipment });
    eventBus.emit('stateChanged', gsComp);
    return equipmentEntity;
  }

  equip(knightEntity, equipmentEntity) {
    const knightComp = this.world.getComponent(knightEntity, KnightComponent);
    const equipmentComp = this.world.getComponent(equipmentEntity, EquipmentComponent);
    if (!knightComp || !equipmentComp || equipmentComp.equipped) return false;

    // Unequip existing equipment of same type
    const existingEquipped = this.world.query(EquipmentComponent).find(e => {
      const ec = this.world.getComponent(e, EquipmentComponent);
      return ec.type === equipmentComp.type && ec.equippedTo === knightEntity;
    });
    if (existingEquipped) {
      const existingComp = this.world.getComponent(existingEquipped, EquipmentComponent);
      existingComp.equipped = false;
      existingComp.equippedTo = null;
    }

    // Equip new item
    equipmentComp.equipped = true;
    equipmentComp.equippedTo = knightEntity;
    if (!knightComp.equipment) knightComp.equipment = {};
    knightComp.equipment[equipmentComp.type] = equipmentComp;
    
    eventBus.emit('knightEquipped', { knightId: knightEntity, equipmentId: equipmentEntity });
    eventBus.emit('stateChanged', this.world.getComponent(
      this.world.query(GameStateComponent)[0], 
      GameStateComponent
    ));
    return true;
  }

  unequip(knightEntity, type) {
    const knightComp = this.world.getComponent(knightEntity, KnightComponent);
    if (!knightComp || !knightComp.equipment || !knightComp.equipment[type]) return false;
    
    const equipmentEntity = this.world.query(EquipmentComponent).find(e => {
      const ec = this.world.getComponent(e, EquipmentComponent);
      return ec.equippedTo === knightEntity && ec.type === type;
    });
    if (!equipmentEntity) return false;
    
    const equipmentComp = this.world.getComponent(equipmentEntity, EquipmentComponent);
    equipmentComp.equipped = false;
    equipmentComp.equippedTo = null;
    delete knightComp.equipment[type];
    
    eventBus.emit('knightUnequipped', { knightId: knightEntity, equipmentType: type });
    eventBus.emit('stateChanged', this.world.getComponent(
      this.world.query(GameStateComponent)[0], 
      GameStateComponent
    ));
    return true;
  }
}

class TournamentSystem extends System {
  update(delta) {
    // No automatic tournament processing
  }

  start() {
    const tEntities = this.world.query(TournamentComponent);
    if (!tEntities.length) return false;
    const tEntity = tEntities[0];
    const tComp = this.world.getComponent(tEntity, TournamentComponent);
    if (tComp.active) return false;
    const eligible = this.world.query(KnightComponent).filter(e => {
      const kc = this.world.getComponent(e, KnightComponent);
      return kc.status === '闲置' && !kc.isNPC;
    });
    if (eligible.length < 2) return false;
    tComp.active = true;
    tComp.npcEntities = [];
    const meanNpc = eligible.length * 1.5;
    const stdDevNpc = meanNpc * 0.2;
    const npcCount = Math.max(0, Math.round(randomNormal(meanNpc, stdDevNpc)));
    for (let i = 1; i <= npcCount; i++) {
      const npcEntity = this.world.createEntity();
      this.world.addComponent(npcEntity, new KnightComponent({ name: `NPC #${i}`, level: 1, status: '闲置', assignedQuest: null, isNPC: true, icon: '👤' }));
      tComp.npcEntities.push(npcEntity);
    }
    tComp.participants = eligible.concat(tComp.npcEntities);
    tComp.round = 1;
    tComp.history = [];
    eventBus.emit('tournamentStarted', { participants: tComp.participants });
    eventBus.emit('stateChanged', this.world.getComponent(this.world.query(GameStateComponent)[0], GameStateComponent));
    return true;
  }

  simulateRound() {
    const tEntity = this.world.query(TournamentComponent)[0];
    const tComp = this.world.getComponent(tEntity, TournamentComponent);
    if (!tComp.active) return;
    const participants = tComp.participants;
    if (participants.length <= 1) {
      return this.end();
    }
    const matches = [];
    const winners = [];
    for (let i = 0; i < participants.length; i += 2) {
      if (i + 1 < participants.length) {
        const k1 = participants[i], k2 = participants[i + 1];
        const p1 = this.calculatePower(k1);
        const p2 = this.calculatePower(k2);
        const total = p1 + p2;
        const winChance1 = total === 0 ? 0.5 : p1 / total;
        const winner = Math.random() < winChance1 ? k1 : k2;
        const loser = winner === k1 ? k2 : k1;
        matches.push({ knight1: k1, knight2: k2, winner, loser, power1: p1, power2: p2 });
        winners.push(winner);
      } else {
        winners.push(participants[i]);
      }
    }
    tComp.participants = winners;
    tComp.history.push({ round: tComp.round, matches });
    tComp.round++;
    eventBus.emit('tournamentRoundComplete', { round: tComp.round - 1, matches, winners });
    if (winners.length <= 1) {
      this.end();
    } else {
      eventBus.emit('stateChanged', this.world.getComponent(this.world.query(GameStateComponent)[0], GameStateComponent));
    }
  }

  end() {
    const tEntity = this.world.query(TournamentComponent)[0];
    const tComp = this.world.getComponent(tEntity, TournamentComponent);
    if (!tComp.active) return false;
    const winnerEntity = tComp.participants[0];
    const winnerComp = this.world.getComponent(winnerEntity, KnightComponent);
    if (winnerComp && !winnerComp.isNPC) {
      const gsComp = this.world.getComponent(this.world.query(GameStateComponent)[0], GameStateComponent);
      gsComp.gold += tComp.prizePool.gold;
      gsComp.influence += tComp.prizePool.influence;
      winnerComp.level += 1;
      eventBus.emit('tournamentEnded', { winner: winnerComp, prize: tComp.prizePool, history: tComp.history });
    }
    for (const npc of tComp.npcEntities) {
      this.world.removeEntity(npc);
    }
    tComp.npcEntities = [];
    tComp.active = false;
    tComp.participants = [];
    tComp.round = 0;
    tComp.history = [];
    eventBus.emit('stateChanged', this.world.getComponent(this.world.query(GameStateComponent)[0], GameStateComponent));
  }

  calculatePower(entity) {
    const kc = this.world.getComponent(entity, KnightComponent) || {};
    let power = (kc.level || 1) * 10;
    if (!kc.isNPC && kc.equipment) {
      Object.values(kc.equipment).forEach(e => {
        if (e.attack) power += e.attack;
        if (e.defense) power += e.defense * 0.8;
        if (e.speed) power += e.speed * 0.5;
        if (e.luck) power += e.luck * 5;
      });
    }
    return Math.floor(power);
  }
}

export {
  ResourceSystem,
  RecruitmentSystem,
  QuestSystem,
  EquipmentSystem,
  TournamentSystem
};
