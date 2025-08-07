import eventBus from './eventBus.js';

const KNIGHT_MAX = 12;

const gameState = {
  gold: 0,
  food: 0,
  influence: 0,
  level: 1,
  lordName: '我的领地',
  knights: [],
  manors: [
    { id: 1, name: '橡树庄园', goldRate: 1, foodRate: 1, lastCollected: Date.now() },
    { id: 2, name: '麦田庄园', goldRate: 0, foodRate: 2, lastCollected: Date.now() },
    { id: 3, name: '矿山庄园', goldRate: 2, foodRate: 0, lastCollected: Date.now() },
  ],
  quests: [
    { id: 1, name: '清剿野猪', description: '森林里有野猪为患，威胁着农民的安全。', rewardGold: 50, rewardFood: 20, time: 10000, knightId: null },
    { id: 2, name: '护送商队', description: '护送一位贵族商队前往邻近城市，需要一位强壮的骑士。', rewardGold: 100, rewardFood: 50, time: 20000, knightId: null },
  ],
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

export { gameState, collectManorResources, recruitKnight, sendKnightOnQuest };
