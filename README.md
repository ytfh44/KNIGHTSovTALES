# Knights of Tales

## 项目简介

受《Crusader Kings III》（CK3）、[Kittens Game](https://kittensgame.com/) 以及《旅行青蛙》的启发，我们希望打造一个节奏舒缓的挂机养成游戏。在这里，你将管理领地、招募骑士、完成任务，以享受轻松放置与策略规划的乐趣。

## 特性

- 手动点击与自动收集相结合：在庄园中点击收取资源，也可静待资源自然积累。
- 领地与骑士管理：拓展领地规模，招募并养成专属骑士团。
- 轻松放置玩法：游戏节奏舒缓，无需长时间在线，也能随时收获成果。
- 多样任务与事件：清剿野猪、护送商队及年度盛会等活动丰富游戏内容。

## 运行方式

1. 安装依赖（可选）：
   ```bash
   npm install
   ```
2. 启动静态服务：
   ```bash
   npx serve src
   ```
3. 在浏览器中访问 `http://localhost:5000`（默认端口）即可开始游戏。
   > 也可直接打开 `src/index.html` 以离线体验。

## 项目结构

```
├─ src/
│  ├─ index.html   # HTML 入口
│  ├─ styles.css   # 样式
│  └─ app.js       # 游戏逻辑
└─ package.json    # Node.js 配置
```

## 致谢

- [Crusader Kings III](https://www.crusaderkings.com/) 
- [Kittens Game](https://kittensgame.com/) 
- [《旅行青蛙》](https://www.hit-point.co.jp/games/tabikaeru/)

## 许可证

MIT License
