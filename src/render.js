import eventBus from './eventBus.js';
import { gameState, collectManorResources, recruitKnight, sendKnightOnQuest, generateEquipment, addEquipmentToInventory, equipKnight, unequipKnight, startTournament, calculateKnightPower, simulateTournamentRound, endTournament, buildManor, upgradeManor } from './gameLogic.js';
import { world } from './ecs/instance.js';
import { KnightComponent, ManorComponent } from './ecs/Components.js';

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

// 显示领地统计（弹窗）
function showDomainStatsPage() {
  const manors = gameState.manors;
  const totalGold = manors.reduce((sum, m) => sum + (m.goldRate || 0), 0);
  const totalFood = manors.reduce((sum, m) => sum + (m.foodRate || 0), 0);
  const typeStats = manors.reduce((acc, manor) => {
    const type = manor.type || 'basic';
    if (!acc[type]) acc[type] = { count: 0, gold: 0, food: 0 };
    acc[type].count += 1;
    acc[type].gold += manor.goldRate || 0;
    acc[type].food += manor.foodRate || 0;
    return acc;
  }, {});
  const typeListHtml = Object.keys(typeStats).length > 0
    ? Object.entries(typeStats)
        .map(([t, s]) => `<li>${t}：${s.count} 座，黄金 ${s.gold.toFixed(1)}/s，食物 ${s.food.toFixed(1)}/s</li>`)
        .join('')
    : '<li>暂无庄园</li>';
  const contentHtml = `
    <div style="font-size:12px; line-height:1.6;">
      <div>资源：黄金 ${gameState.gold}，食物 ${gameState.food}</div>
      <div>庄园：${manors.length} 座 | 总黄金 ${totalGold.toFixed(1)}/s | 总食物 ${totalFood.toFixed(1)}/s</div>
      <div>按类型：</div>
      <ul style="padding-left:18px; margin:6px 0 0;">${typeListHtml}</ul>
      <div style="margin-top:6px;">骑士：${gameState.knights.length} 名</div>
    </div>
  `;
  showMessageBox('领地统计', contentHtml);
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
  const grid = document.getElementById('manors-grid');
  grid.innerHTML = '';

  // 读取筛选与排序选项
  const filterSelect = document.getElementById('manor-filter-select');
  const sortSelect = document.getElementById('manor-sort-select');
  const filter = filterSelect ? filterSelect.value : 'all';
  const sortBy = sortSelect ? sortSelect.value : 'none';

  let manors = [...gameState.manors];
  if (filter !== 'all') {
    manors = manors.filter(m => (m.type || 'basic') === filter);
  }
  if (sortBy !== 'none') {
    const sorters = {
      gold: (a, b) => (b.goldRate || 0) - (a.goldRate || 0),
      food: (a, b) => (b.foodRate || 0) - (a.foodRate || 0),
      level: (a, b) => (b.level || 1) - (a.level || 1),
      type: (a, b) => String(a.type || 'basic').localeCompare(String(b.type || 'basic'))
    };
    manors.sort(sorters[sortBy] || (() => 0));
  }

  // 汇总
  const totalGold = manors.reduce((s, m) => s + (m.goldRate || 0), 0);
  const totalFood = manors.reduce((s, m) => s + (m.foodRate || 0), 0);
  const summary = document.getElementById('manors-summary');
  if (summary) summary.textContent = `当前显示：${manors.length} 座 | 总黄金产出/s：${totalGold.toFixed(1)} | 总食物产出/s：${totalFood.toFixed(1)}`;

  manors.forEach(manor => {
    const card = document.createElement('div');
    card.className = 'manor-card';
    card.innerHTML = `
      <h4>${manor.name} (Lv.${manor.level || 1})</h4>
      <p style="font-size:10px;">类型: ${manor.type || 'basic'}</p>
      <p style="font-size:10px;">产出：<br>黄金: ${Number(manor.goldRate).toFixed(1)}/s, 食物: ${Number(manor.foodRate).toFixed(1)}/s</p>
      <button class="win95-button upgrade-button" data-manor-id="${manor.id}">升级</button>
    `;
    grid.appendChild(card);
    // 点击卡片收取资源
    card.addEventListener('click', () => collectManorResources(manor.id));
  });
  // 升级按钮事件
  grid.querySelectorAll('.upgrade-button').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const manorId = +e.target.dataset.manorId;
      const manor = gameState.manors.find(m => m.id === manorId);
      const cost = ManorComponent.upgradeCost(manor.type || 'basic');
      showConfirmBox(
        '升级庄园',
        `确定要升级 ${manor.name} 吗？<br>需要黄金: ${cost.gold}, 食物: ${cost.food}`,
        () => {
          const success = upgradeManor(manorId);
          if (!success) {
            showMessageBox('升级失败', '资源不足或无法升级。');
          }
        },
        () => {}
      );
    });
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
  // 庄园建设按钮
  const buildBtn = document.getElementById('build-manor-button');
  if (buildBtn) {
    buildBtn.addEventListener('click', () => {
      const panel = document.getElementById('build-manor-options');
      panel.style.display = panel.style.display === 'none' ? 'block' : 'none';
    });
  }
  const cancelBuildBtn = document.getElementById('cancel-build-button');
  if (cancelBuildBtn) {
    cancelBuildBtn.addEventListener('click', () => {
      const panel = document.getElementById('build-manor-options');
      panel.style.display = 'none';
    });
  }
  // 建设选项事件
  document.querySelectorAll('#build-manor-options .build-option').forEach(opt => {
    opt.addEventListener('click', () => {
      const type = opt.dataset.type;
      const cost = ManorComponent.constructionCost(type);
      showConfirmBox(
        '兴建庄园',
        `确定要兴建 ${type} 庄园吗？<br>需要黄金: ${cost.gold}, 食物: ${cost.food}`,
        () => {
          const eid = buildManor(type);
          if (eid) {
            showMessageBox('建设成功', `成功兴建了 ${type} 庄园！`);
            document.getElementById('build-manor-options').style.display = 'none';
            renderManorsPage();
          }
        },
        () => {}
      );
    });
  });
  // 筛选与排序变更时重渲染
  const filterSelect = document.getElementById('manor-filter-select');
  const sortSelect = document.getElementById('manor-sort-select');
  if (filterSelect) filterSelect.addEventListener('change', renderManorsPage);
  if (sortSelect) sortSelect.addEventListener('change', renderManorsPage);
  document.querySelectorAll('.nav-item').forEach(item => {
    item.addEventListener('click', function() {
      document.querySelectorAll('.nav-item').forEach(nav => nav.classList.remove('active'));
      this.classList.add('active');
      switchPage(this.dataset.page);
    });
  });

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
// 建设与升级事件
eventBus.on('buildFailed', ({ reason, requiredGold, requiredFood }) => {
  showMessageBox('建设失败', `资源不足！需要 黄金: ${requiredGold}，食物: ${requiredFood}`);
});
eventBus.on('manorBuilt', ({ manorId, type }) => {
  showMessageBox('庄园建成', `成功兴建了 ${type} 庄园 #${manorId}！`);
  renderManorsPage();
});
eventBus.on('manorUpgraded', ({ manorId, level }) => {
  showMessageBox('庄园升级', `庄园 #${manorId} 已升级至 Lv.${level}！`);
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

eventBus.on('equipmentAdded', ({ equipment }) => {
  showMessageBox('获得装备', `你获得了新的装备：${equipment.name} (${equipment.type})！`);
  renderEquipmentInventory();
});

eventBus.on('knightEquipped', ({ knightId, equipmentId }) => {
  const knight = gameState.knights.find(k => k.id === knightId);
  // 直接从库存里找不到时，回退到类型匹配（保险）
  const equipment = gameState.equipment.inventory.find(e => e.id === equipmentId) || gameState.equipment.inventory.find(e => e.equipped && e.equippedTo === knightId);
  showMessageBox('装备成功', `${knight ? knight.name : ('骑士 #' + knightId)} 装备了 ${equipment ? equipment.name : '装备'}！`);
  renderKnightsPage();
  renderEquipmentInventory();
});

eventBus.on('knightUnequipped', ({ knightId, equipmentType }) => {
  const knight = gameState.knights.find(k => k.id === knightId);
  showMessageBox('卸下装备', `${knight ? knight.name : ('骑士 #' + knightId)} 卸下了 ${equipmentType}。`);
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
