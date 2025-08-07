import eventBus from './eventBus.js';
import { gameState, collectManorResources, recruitKnight, sendKnightOnQuest } from './gameLogic.js';

// 显示/隐藏消息弹窗
function showMessageBox(title, content) {
  document.getElementById('message-box-title').textContent = title;
  document.getElementById('message-box-content').innerHTML = content;
  document.getElementById('message-box').style.display = 'block';
}

function hideMessageBox() {
  document.getElementById('message-box').style.display = 'none';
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
    card.addEventListener('click', () => collectManorResources(manor.id));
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
}

// 渲染任务页面
function renderQuestsPage() {
  const container = document.getElementById('quest-list');
  container.innerHTML = '';
  gameState.quests.forEach(q => {
    const isAssigned = q.knightId !== null;
    const card = document.createElement('div');
    card.className = 'quest-card';
    card.innerHTML = `
      <div class="quest-header">
        <div class="quest-name">${q.name}</div>
        <div class="quest-reward">黄金: ${q.rewardGold} 食物: ${q.rewardFood}</div>
      </div>
      <div class="quest-info">
        <div>耗时: ${q.time/1000}s</div>
        <div>状态: ${isAssigned ? '骑士 #' + q.knightId + ' 远征中' : '可派遣'}</div>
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
  if (pageId === 'knights-page') renderKnightsPage();
  if (pageId === 'quests-page') renderQuestsPage();
}

// 初始化 UI
function initialize() {
  // 初始渲染
  updateResourcesDisplay();
  renderManorsPage();
  renderKnightsPage();
  renderQuestsPage();
  
  // 绑定按钮
  document.getElementById('recruit-knight-button').addEventListener('click', recruitKnight);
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
eventBus.on('stateChanged', updateResourcesDisplay);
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

export { initialize, switchPage };
