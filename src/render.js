import eventBus from './eventBus.js';
import { gameState, collectManorResources, recruitKnight, sendKnightOnQuest, generateEquipment, addEquipmentToInventory, equipKnight, unequipKnight, startTournament, calculateKnightPower, simulateTournamentRound, endTournament } from './gameLogic.js';
import { world } from './ecs/instance.js';
import { KnightComponent } from './ecs/Components.js';

// Add helper to find player knights or tournament NPC by ID
function findKnightById(id) {
  // id here is most often an entityId in tournament context
  const comp = world.getComponent(id, KnightComponent);
  if (comp) return comp;
  // Fallback: try matching by component's optional id field among player knights
  const k = gameState.knights.find(k => k.id === id);
  return k || null;
}

// 显示/隐藏消息弹窗
function showMessageBox(title, content) {
  const box = document.getElementById('message-box');
  document.getElementById('message-box-title').textContent = title;
  document.getElementById('message-box-content').innerHTML = content;
  const footer = document.getElementById('message-box-footer');
  footer.innerHTML = '';
  const okBtn = document.createElement('button');
  okBtn.className = 'win95-button';
  okBtn.textContent = '确定';
  okBtn.addEventListener('click', hideMessageBox);
  footer.appendChild(okBtn);
  footer.style.display = '';
  box.style.display = 'block';
}

function hideMessageBox() {
  const box = document.getElementById('message-box');
  box.style.display = 'none';
}

// 显示领地统计页面
function showDomainStatsPage() {
  const page = document.getElementById('domain-stats-page');
  page.style.display = 'block';
  page.style.zIndex = getHighestZIndex() + 1; // Bring to front
  document.querySelectorAll('.window').forEach(w => w.classList.add('inactive'));
  page.classList.remove('inactive');
}

// 通用确认框，支持自定义确定/取消回调
function showConfirmBox(title, contentHtml, onConfirm, onCancel, confirmText = '确定', cancelText = '取消') {
  const box = document.getElementById('message-box');
  document.getElementById('message-box-title').textContent = title;
  document.getElementById('message-box-content').innerHTML = contentHtml;
  const footer = document.getElementById('message-box-footer');
  footer.innerHTML = '';
  // 取消按钮
  const cancelBtn = document.createElement('button');
  cancelBtn.className = 'win95-button';
  cancelBtn.textContent = cancelText;
  cancelBtn.addEventListener('click', () => {
    hideMessageBox();
    if (onCancel) onCancel();
  });
  // 确定按钮
  const confirmBtn = document.createElement('button');
  confirmBtn.className = 'win95-button';
  confirmBtn.textContent = confirmText;
  confirmBtn.addEventListener('click', () => {
    hideMessageBox();
    if (onConfirm) onConfirm();
  });
  footer.appendChild(cancelBtn);
  footer.appendChild(confirmBtn);
  box.style.display = 'block';
}

// 更新资源显示
function updateResourcesDisplay() {
  document.getElementById('resource-gold').textContent = gameState.gold;
  document.getElementById('resource-food').textContent = gameState.food;
  document.getElementById('profile-lord-level').textContent = gameState.level;
  document.getElementById('profile-lord-influence').textContent = gameState.influence;
  document.getElementById('knight-count').textContent = gameState.knights.length;
}

// 渲染庄园页面
function renderManorsPage() {
  const container = document.getElementById('manors-grid');
  container.innerHTML = '';
  gameState.manors.forEach(manor => {
    const card = document.createElement('div');
    card.className = 'manor-card';
    card.innerHTML = `
      <h4>${manor.name}</h4>
      <p style="font-size:10px;">产出：<br>黄金: ${manor.goldRate}/s, 食物: ${manor.foodRate}/s</p>
    `;
    container.appendChild(card);
  });
}

// 渲染骑士页面
function renderKnightsPage() {
  const container = document.getElementById('knights-grid');
  container.innerHTML = '';
  gameState.knights.forEach(k => {
    const card = document.createElement('div');
    card.className = `knight-card ${k.status !== '闲置' ? 'disabled' : ''}`;
    card.innerHTML = `
      <div class="knight-status">${k.status}</div>
      <div class="knight-icon">${k.icon}</div>
      <div class="knight-name">${k.name}</div>
      <div class="knight-power">战力: ${calculateKnightPower(k.id)}</div>
      <div class="knight-equipment">
        ${k.equipment ? Object.values(k.equipment).map(eq => `<span class="equipment-tag" data-knight-id="${k.id}" data-equipment-type="${eq.type}">${eq.name} (${eq.type})</span>`).join('') : ''}
      </div>
    `;
    container.appendChild(card);
  });
  // 空位
  for (let i = gameState.knights.length; i < 12; i++) {
    const empty = document.createElement('div');
    empty.className = 'knight-card disabled';
    empty.innerHTML = `
      <div class="knight-icon" style="opacity:0.2;">?</div>
      <div class="knight-name" style="opacity:0.2;">空位</div>
    `;
    container.appendChild(empty);
  }
  container.querySelectorAll('.equipment-tag').forEach(tag => {
    tag.addEventListener('click', (e) => {
      const knightId = +e.target.dataset.knightId;
      const equipmentType = e.target.dataset.equipmentType;
      unequipKnight(knightId, equipmentType);
    });
  });
}

// 渲染装备库存
function renderEquipmentInventory() {
  const container = document.getElementById('equipment-inventory');
  container.innerHTML = '';
  if (gameState.equipment.inventory.length === 0) {
    container.innerHTML = '<p>装备库空空如也。</p>';
    return;
  }
  gameState.equipment.inventory.forEach(eq => {
    const item = document.createElement('div');
    item.className = `equipment-item ${eq.equipped ? 'equipped' : ''}`;
    item.innerHTML = `
      <h4>${eq.name} (${eq.type})</h4>
      <p>等级: ${eq.tier}</p>
      ${eq.attack ? `<p>攻击: ${eq.attack}</p>` : ''}
      ${eq.defense ? `<p>防御: ${eq.defense}</p>` : ''}
      ${eq.speed ? `<p>速度: ${eq.speed}</p>` : ''}
      ${eq.luck ? `<p>幸运: ${eq.luck}</p>` : ''}
      ${eq.equipped ? `<p>已装备给: 骑士 #${eq.equippedTo}</p>` : ''}
    `;
    if (!eq.equipped) {
      const equipButton = document.createElement('button');
      equipButton.className = 'win95-button';
      equipButton.textContent = '装备';
      equipButton.addEventListener('click', () => {
        const knightOptions = gameState.knights.map(k =>
          `<option value="${k.id}">${k.name} (${k.status})</option>`
        ).join('');
        const contentHtml = `
          <p>选择要装备的骑士：</p>
          <select id="equip-knight-select">
            ${knightOptions}
          </select>
        `;
        showConfirmBox('装备骑士', contentHtml,
          () => {
            const selectedId = +document.getElementById('equip-knight-select').value;
            if (equipKnight(selectedId, eq.id)) {
              showMessageBox('装备成功', `已将 ${eq.name} 装备给 骑士 #${selectedId}。`);
            } else {
              showMessageBox('装备失败', '无法装备此物品，请确保骑士存在且未装备同类型物品。');
            }
          },
          () => {
            // 取消，无操作
          }
        );
      });
      item.appendChild(equipButton);
    }
    container.appendChild(item);
  });
}

// 渲染比武大会页面
function renderTournamentPage() {
  const statusDiv = document.getElementById('tournament-status');
  const startButton = document.getElementById('start-tournament-button');
  const simulateButton = document.getElementById('simulate-round-button');
  const historyDiv = document.getElementById('tournament-history');

  if (gameState.tournament.active) {
    statusDiv.innerHTML = `
      <p>比武大会正在进行中！</p>
      <p>当前轮次: ${gameState.tournament.round}</p>
      <p>剩余参赛者: ${gameState.tournament.participants.length} 人</p>
    `;
    startButton.style.display = 'none';
    simulateButton.style.display = 'inline-block';
  } else {
    statusDiv.innerHTML = `
      <p>比武大会未开始。</p>
      <p>需要至少 2 名闲置骑士才能开始。</p>
    `;
    startButton.style.display = 'inline-block';
    simulateButton.style.display = 'none';
  }

  historyDiv.innerHTML = '';
  if (gameState.tournament.history.length > 0) {
    gameState.tournament.history.forEach(round => {
      const roundDiv = document.createElement('div');
      roundDiv.className = 'tournament-round';
      roundDiv.innerHTML = `<h4>第 ${round.round} 轮</h4>`;
      round.matches.forEach(match => {
        const winnerKnight = findKnightById(match.winner);
        const loserKnight = findKnightById(match.loser);
        roundDiv.innerHTML += `<p>${winnerKnight ? winnerKnight.name : '未知骑士'} 击败了 ${loserKnight ? loserKnight.name : '未知骑士'}</p>`;
      });
      historyDiv.appendChild(roundDiv);
    });
  }
}

// 渲染任务页面
function renderQuestsPage() {
  const container = document.getElementById('quest-list');
  container.innerHTML = '';
  gameState.quests.forEach(q => {
    const isAssigned = q.assignedKnight !== null;
    const card = document.createElement('div');
    card.className = 'quest-card';
    card.innerHTML = `
      <div class="quest-header">
        <div class="quest-name">${q.name}</div>
        <div class="quest-reward">黄金: ${q.rewardGold} 食物: ${q.rewardFood}</div>
      </div>
      <div class="quest-info">
        <div>耗时: ${q.time/1000}s</div>
        <div>状态: ${isAssigned ? '骑士 #' + q.assignedKnight + ' 远征中' : '可派遣'}</div>
      </div>
      <div class="quest-action">
        <button class="win95-button" ${isAssigned ? 'disabled' : ''} data-quest-id="${q.id}">
          ${isAssigned ? '远征中' : '派遣骑士'}
        </button>
      </div>
    `;
    container.appendChild(card);
  });
  // 挂载派遣按钮事件
  container.querySelectorAll('button[data-quest-id]').forEach(btn => {
    btn.addEventListener('click', e => sendKnightOnQuest(+e.target.dataset.questId));
  });
}

// 页面切换
function switchPage(pageId) {
  document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
  document.getElementById(pageId).classList.add('active');
  if (pageId === 'domain-page') renderManorsPage();
  if (pageId === 'knights-page') {
    renderKnightsPage();
    renderEquipmentInventory();
  }
  if (pageId === 'quests-page') renderQuestsPage();
  if (pageId === 'events-page') renderTournamentPage();
}

// 初始化 UI
function initialize() {
  // 初始渲染
  updateResourcesDisplay();
  renderManorsPage();
  renderKnightsPage();
  renderQuestsPage();
  renderEquipmentInventory();
  renderTournamentPage();
  
  // 绑定按钮
  document.getElementById('recruit-knight-button').addEventListener('click', recruitKnight);
  document.getElementById('start-tournament-button').addEventListener('click', startTournament);
  document.getElementById('simulate-round-button').addEventListener('click', simulateTournamentRound);
  document.getElementById('domain-stats-button').addEventListener('click', showDomainStatsPage);
  document.getElementById('family-tree-button').addEventListener('click', () => showMessageBox('TODO', '家族谱系功能待开发。'));
  document.querySelectorAll('.nav-item').forEach(item => {
    item.addEventListener('click', function() {
      document.querySelectorAll('.nav-item').forEach(nav => nav.classList.remove('active'));
      this.classList.add('active');
      switchPage(this.dataset.page);
    });
  });

  // 消息框关闭
  document.querySelector('#message-box-footer button').addEventListener('click', hideMessageBox);

  // 按钮按压效果
  document.querySelectorAll('.win95-button, .manor-card, .quest-card').forEach(el => {
    el.addEventListener('mousedown', () => el.classList.add('active'));
    el.addEventListener('mouseup', () => el.classList.remove('active'));
    el.addEventListener('mouseleave', () => el.classList.remove('active'));
  });
}

// 订阅游戏事件
eventBus.on('stateChanged', () => {
  updateResourcesDisplay();
  renderManorsPage();
  renderKnightsPage();
  renderQuestsPage();
  renderEquipmentInventory();
  renderTournamentPage();
});
// Lightweight resource updates from tick system
eventBus.on('resourcesUpdated', ({ gold, food }) => {
  document.getElementById('resource-gold').textContent = gold;
  document.getElementById('resource-food').textContent = food;
});
eventBus.on('resourcesCollected', ({ manorId, goldEarned, foodEarned }) => {
  const name = gameState.manors.find(m => m.id === manorId).name;
  showMessageBox('资源已收取', `从${name}收获了 ${goldEarned} 黄金和 ${foodEarned} 食物！`);
  renderManorsPage();
});
eventBus.on('recruitFailed', ({ reason, currentGold }) => {
  if (reason === 'maxKnights') showMessageBox('招募失败', '你的骑士团已满，无法招募更多骑士。');
  else showMessageBox('招募失败', `招募新骑士需要 500 黄金，但你只有 ${currentGold} 黄金。`);
});
eventBus.on('knightRecruited', knight => {
  renderKnightsPage();
  showMessageBox('新骑士加入！', `骑士 ${knight.name} 加入了你的骑士团！`);
});
eventBus.on('questStarted', ({ questId, knightId }) => {
  renderQuestsPage();
  renderKnightsPage();
  const quest = gameState.quests.find(q => q.id === questId);
  showMessageBox('任务开始', `已派遣 骑士 #${knightId} 前往执行 “${quest.name}” 任务！`);
});
eventBus.on('questCompleted', ({ questId, knightId, success, rewardGold, rewardFood }) => {
  if (success) showMessageBox('任务成功！', `骑士 #${knightId} 成功完成了任务，获得 ${rewardGold} 黄金 和 ${rewardFood} 食物。`);
  else showMessageBox('任务失败...', `骑士 #${knightId} 在执行任务时失败了，他平安归来，但没有获得任何奖励。`);
  renderQuestsPage();
  renderKnightsPage();
});

// Handle dispatch failures
eventBus.on('questDispatchFailed', ({ reason }) => {
  if (reason === 'noIdleKnight') {
    showMessageBox('派遣失败', '没有闲置的骑士可以执行此任务。');
  } else if (reason === 'invalidQuest') {
    showMessageBox('派遣失败', '无法派遣该任务。');
  }
});

eventBus.on('equipmentAdded', (equipment) => {
  showMessageBox('获得装备', `你获得了新的装备：${equipment.name} (${equipment.type})！`);
  renderEquipmentInventory();
});

eventBus.on('knightEquipped', ({ knightId, equipmentId }) => {
  const knight = gameState.knights.find(k => k.id === knightId);
  const equipment = gameState.equipment.inventory.find(e => e.id === equipmentId);
  showMessageBox('装备成功', `${knight.name} 装备了 ${equipment.name}！`);
  renderKnightsPage();
  renderEquipmentInventory();
});

eventBus.on('knightUnequipped', ({ knightId, equipmentType }) => {
  const knight = gameState.knights.find(k => k.id === knightId);
  showMessageBox('卸下装备', `${knight.name} 卸下了 ${equipmentType}。`);
  renderKnightsPage();
  renderEquipmentInventory();
});

eventBus.on('tournamentStarted', ({ participants }) => {
  showMessageBox('比武大会开始！', `共有 ${participants.length} 位骑士参加比武大会。`);
  renderTournamentPage();
});

eventBus.on('tournamentRoundComplete', ({ round, matches, winners }) => {
  let message = `第 ${round} 轮比赛结束！<br>`;
  matches.forEach(match => {
    const k1 = findKnightById(match.knight1);
    const k2 = findKnightById(match.knight2);
    const winner = findKnightById(match.winner);
    const k1Name = k1 ? k1.name : `#${match.knight1}`;
    const k2Name = k2 ? k2.name : `#${match.knight2}`;
    const wName = winner ? winner.name : `#${match.winner}`;
    message += `${k1Name} VS ${k2Name}，胜者：${wName}<br>`;
  });
  const winnersNames = winners.map(id => {
    const k = findKnightById(id);
    return k ? k.name : `#${id}`;
  }).join(', ');
  message += `本轮晋级者：${winnersNames}`;
  showMessageBox('比武大会', message);
  renderTournamentPage();
});

eventBus.on('tournamentEnded', ({ winner, prize }) => {
  showMessageBox('比武大会结束！', `恭喜 ${winner.name} 赢得比武大会！他获得了 ${prize.gold} 黄金， ${prize.influence} 影响力，并提升了等级！`);
  renderTournamentPage();
  renderKnightsPage();
});

export { initialize, switchPage };
