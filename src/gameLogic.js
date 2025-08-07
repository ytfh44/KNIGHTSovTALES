import eventBus from './eventBus.js';

function randomNormal(mean = 0, stdDev = 1) {
  let u = 0, v = 0;
  while (u === 0) u = Math.random();
  while (v === 0) v = Math.random();
  return mean + stdDev * Math.sqrt(-2.0 * Math.log(u)) * Math.cos(2.0 * Math.PI * v);
}

const KNIGHT_MAX = 12;

const gameState = {
  gold: 0,
  food: 0,
  influence: 0,
  level: 1,
  lordName: '我的领地',
  knights: [],
  multiplayer: false, // false = 单机模式, true = 联机模式 (stub)
  manors: [
    { id: 1, name: '橡树庄园', goldRate: 1, foodRate: 1, lastCollected: Date.now() },
    { id: 2, name: '麦田庄园', goldRate: 0, foodRate: 2, lastCollected: Date.now() },
    { id: 3, name: '矿山庄园', goldRate: 2, foodRate: 0, lastCollected: Date.now() },
  ],
  quests: [
    { id: 1, name: '清剿野猪', description: '森林里有野猪为患，威胁着农民的安全。', rewardGold: 50, rewardFood: 20, time: 10000, knightId: null },
    { id: 2, name: '护送商队', description: '护送一位贵族商队前往邻近城市，需要一位强壮的骑士。', rewardGold: 100, rewardFood: 50, time: 20000, knightId: null },
  ],

  // 添加装备和比武大会状态
  equipment: {
    inventory: []
  },
  tournament: {
    active: false,
    participants: [],
    npcKnights: [],
    round: 0,
    history: [],
    prizePool: {
      gold: 500,
      influence: 10
    }
  },
};

function collectManorResources(manorId) {
  const manor = gameState.manors.find(m => m.id === manorId);
  if (!manor) return { goldEarned: 0, foodEarned: 0 };

  const now = Date.now();
  const elapsed = now - manor.lastCollected;
  const goldEarned = Math.floor((elapsed / 1000) * manor.goldRate);
  const foodEarned = Math.floor((elapsed / 1000) * manor.foodRate);

  if (goldEarned > 0 || foodEarned > 0) {
    gameState.gold += goldEarned;
    gameState.food += foodEarned;
    manor.lastCollected = now;
    eventBus.emit('resourcesCollected', { manorId, goldEarned, foodEarned });
    eventBus.emit('stateChanged', gameState);
  }

  return { goldEarned, foodEarned };
}

function recruitKnight() {
  const cost = 500;
  if (gameState.knights.length >= KNIGHT_MAX) {
    eventBus.emit('recruitFailed', { reason: 'maxKnights' });
    return;
  }
  if (gameState.gold < cost) {
    eventBus.emit('recruitFailed', { reason: 'notEnoughGold', currentGold: gameState.gold });
    return;
  }

  gameState.gold -= cost;
  const newKnightId = gameState.knights.length + 1;
  const newKnight = {
    id: newKnightId,
    name: `骑士 #${newKnightId}`,
    level: 1,
    status: '闲置',
    assignedQuest: null,
    icon: '⚔️',
  };
  gameState.knights.push(newKnight);
  eventBus.emit('knightRecruited', newKnight);
  eventBus.emit('stateChanged', gameState);
}

function sendKnightOnQuest(questId) {
  const quest = gameState.quests.find(q => q.id === questId);
  if (!quest || quest.knightId !== null) {
    eventBus.emit('questDispatchFailed', { reason: 'invalidQuest' });
    return;
  }

  const knight = gameState.knights.find(k => k.status === '闲置');
  if (!knight) {
    eventBus.emit('questDispatchFailed', { reason: 'noIdleKnight' });
    return;
  }

  knight.status = '远征中';
  knight.assignedQuest = questId;
  quest.knightId = knight.id;
  eventBus.emit('questStarted', { questId, knightId: knight.id });
  eventBus.emit('stateChanged', gameState);

  setTimeout(() => completeQuest(questId), quest.time);
}

function completeQuest(questId) {
  const quest = gameState.quests.find(q => q.id === questId);
  const knight = gameState.knights.find(k => k.assignedQuest === questId);
  if (!quest || !knight) return;

  const success = Math.random() > 0.3;
  if (success) {
    gameState.gold += quest.rewardGold;
    gameState.food += quest.rewardFood;
    eventBus.emit('questCompleted', { questId, knightId: knight.id, success, rewardGold: quest.rewardGold, rewardFood: quest.rewardFood });
  } else {
    eventBus.emit('questCompleted', { questId, knightId: knight.id, success });
  }

  knight.status = '闲置';
  knight.assignedQuest = null;
  quest.knightId = null;
  eventBus.emit('stateChanged', gameState);
}

// 装备生成函数
function generateEquipment(type, tier = 1) {
  const equipmentTemplates = {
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

  const templates = equipmentTemplates[type];
  const template = templates[Math.min(tier - 1, templates.length - 1)];
  
  return {
    id: Date.now() + Math.random(),
    type,
    ...template,
    equipped: false,
    equippedTo: null
  };
}

// 装备管理函数
function addEquipmentToInventory(type, tier = 1) {
  const newEquipment = generateEquipment(type, tier);
  gameState.equipment.inventory.push(newEquipment);
  eventBus.emit('equipmentAdded', newEquipment);
  eventBus.emit('stateChanged', gameState);
  return newEquipment;
}

function equipKnight(knightId, equipmentId) {
  const knight = gameState.knights.find(k => k.id === knightId);
  const equipment = gameState.equipment.inventory.find(e => e.id === equipmentId);
  
  if (!knight || !equipment || equipment.equipped) return false;

  // 移除同类型已装备
  const existingEquipped = gameState.equipment.inventory.find(e => 
    e.type === equipment.type && e.equippedTo === knightId
  );
  if (existingEquipped) {
    existingEquipped.equipped = false;
    existingEquipped.equippedTo = null;
  }

  equipment.equipped = true;
  equipment.equippedTo = knightId;
  
  // 更新骑士属性
  if (!knight.equipment) knight.equipment = {};
  knight.equipment[equipment.type] = equipment;
  
  eventBus.emit('knightEquipped', { knightId, equipmentId });
  eventBus.emit('stateChanged', gameState);
  return true;
}

function unequipKnight(knightId, equipmentType) {
  const knight = gameState.knights.find(k => k.id === knightId);
  if (!knight || !knight.equipment || !knight.equipment[equipmentType]) return false;

  const equipment = knight.equipment[equipmentType];
  equipment.equipped = false;
  equipment.equippedTo = null;
  
  delete knight.equipment[equipmentType];
  
  eventBus.emit('knightUnequipped', { knightId, equipmentType });
  eventBus.emit('stateChanged', gameState);
  return true;
}

// 比武大会管理函数
function startTournament() {
  // Reset temporary NPC knights for this tournament
  gameState.tournament.npcKnights = [];
  if (gameState.tournament.active) return false;
  
  const eligibleKnights = gameState.knights.filter(k => k.status === '闲置');
  if (eligibleKnights.length < 2) return false;

  gameState.tournament.active = true;
  // Setup participants: in single-player, include random NPCs; in multiplayer, stub
  if (!gameState.multiplayer) {
    const userIds = eligibleKnights.map(k => k.id);
    const meanNpc = userIds.length * 1.5;
    const stdDevNpc = meanNpc * 0.2;
    const npcCount = Math.max(0, Math.round(randomNormal(meanNpc, stdDevNpc)));
    const npcIds = [];
    for (let i = 1; i <= npcCount; i++) {
      const npcId = -Date.now() - i; // negative ID for NPC
      const npc = {
        id: npcId,
        name: `NPC #${i}`,
        level: 1,
        status: '闲置',
        assignedQuest: null,
        icon: '👤',
        isNPC: true,
        // TODO: implement NPC stats distribution
      };
      gameState.tournament.npcKnights.push(npc);
      npcIds.push(npcId);
    }
    gameState.tournament.participants = [...userIds, ...npcIds];
  } else {
    // TODO: implement multiplayer mode participants
    gameState.tournament.participants = eligibleKnights.map(k => k.id);
  }
  gameState.tournament.round = 1;
  gameState.tournament.history = [];

  eventBus.emit('tournamentStarted', { participants: gameState.tournament.participants });
  eventBus.emit('stateChanged', gameState);
  return true;
}

function calculateKnightPower(knightId) {
  let knight = gameState.knights.find(k => k.id === knightId);
  let isNpc = false;
  if (!knight) {
    knight = gameState.tournament.npcKnights.find(k => k.id === knightId);
    isNpc = true;
  }
  if (!knight) return 0;
  let power = knight.level * 10; // 基础战力
  
  // 装备加成
  if (!isNpc && knight.equipment) {
    Object.values(knight.equipment).forEach(equipment => {
      if (equipment.attack) power += equipment.attack;
      if (equipment.defense) power += equipment.defense * 0.8;
      if (equipment.speed) power += equipment.speed * 0.5;
      if (equipment.luck) power += equipment.luck * 5;
    });
  }
  
  return Math.floor(power);
}

function simulateTournamentRound() {
  if (!gameState.tournament.active) return;

  const participants = gameState.tournament.participants;
  if (participants.length <= 1) {
    endTournament();
    return;
  }

  const matches = [];
  const winners = [];
  
  // 配对比赛
  for (let i = 0; i < participants.length; i += 2) {
    if (i + 1 < participants.length) {
      const knight1 = participants[i];
      const knight2 = participants[i + 1];
      
      const power1 = calculateKnightPower(knight1);
      const power2 = calculateKnightPower(knight2);
      
      const totalPower = power1 + power2;
      const winChance1 = power1 / totalPower;
      
      const winner = Math.random() < winChance1 ? knight1 : knight2;
      const loser = winner === knight1 ? knight2 : knight1;
      
      matches.push({
        knight1, knight2, winner, loser,
        power1, power2
      });
      
      winners.push(winner);
    } else {
      // 轮空晋级
      winners.push(participants[i]);
    }
  }

  gameState.tournament.participants = winners;
  gameState.tournament.history.push({
    round: gameState.tournament.round,
    matches
  });
  
  gameState.tournament.round++;
  
  eventBus.emit('tournamentRoundComplete', { 
    round: gameState.tournament.round - 1, 
    matches, 
    winners 
  });
  
  if (winners.length <= 1) {
    endTournament();
  } else {
    eventBus.emit('stateChanged', gameState);
  }
}

function endTournament() {
  if (!gameState.tournament.active) return;

  const winner = gameState.tournament.participants[0];
  const winnerKnight = gameState.knights.find(k => k.id === winner);
  
  if (winnerKnight) {
    gameState.gold += gameState.tournament.prizePool.gold;
    gameState.influence += gameState.tournament.prizePool.influence;
    winnerKnight.level += 1;
    
    eventBus.emit('tournamentEnded', {
      winner: winnerKnight,
      prize: gameState.tournament.prizePool,
      history: gameState.tournament.history
    });
  }

  // Cleanup temporary NPC knights after tournament end
  gameState.tournament.npcKnights = [];

  gameState.tournament.active = false;
  gameState.tournament.participants = [];
  gameState.tournament.round = 0;
  
  eventBus.emit('stateChanged', gameState);
}

export { 
  gameState, 
  collectManorResources, 
  recruitKnight, 
  sendKnightOnQuest,
  generateEquipment,
  addEquipmentToInventory,
  equipKnight,
  unequipKnight,
  startTournament,
  calculateKnightPower,
  simulateTournamentRound,
  endTournament
};
