// src/tick.js
// Centralized tick manager and lightweight scheduler

class TickManager {
  constructor({ tps = 5 } = {}) {
    this.tps = tps;
    this.intervalMs = Math.max(1, Math.floor(1000 / tps));
    this._timer = null;
    this._lastPerfNow = null;
    this._running = false;
    this._loopCallback = null;
    // Initialize the game clock to wall-clock time so elapsed calculations remain intuitive
    this._timeMs = Date.now();
    // Simple task scheduler (timeouts) driven by tick
    this._nextTaskId = 1;
    this._tasks = []; // { id, due, cb, canceled }
  }

  get nowMs() {
    return this._timeMs;
  }

  setTPS(tps) {
    this.tps = tps;
    const wasRunning = this._running;
    const callback = this._loopCallback;
    if (wasRunning) this.stop();
    this.intervalMs = Math.max(1, Math.floor(1000 / tps));
    if (wasRunning) this.start(callback);
  }

  start(loopCallback) {
    if (this._running) return;
    this._running = true;
    this._lastPerfNow = performance.now();
    this._loopCallback = loopCallback;
    this._timer = setInterval(() => {
      const nowPerf = performance.now();
      const delta = nowPerf - this._lastPerfNow;
      this._lastPerfNow = nowPerf;
      this._timeMs += delta;

      // Run due scheduled tasks before the loop callback
      if (this._tasks.length > 0) {
        const dueNow = this._timeMs;
        const tasksToRun = [];
        const remaining = [];
        for (const task of this._tasks) {
          if (!task.canceled && task.due <= dueNow) tasksToRun.push(task);
          else if (!task.canceled) remaining.push(task);
        }
        this._tasks = remaining;
        for (const task of tasksToRun) {
          try { task.cb(); } catch (err) { console.error('Tick task error:', err); }
        }
      }

      if (this._loopCallback) this._loopCallback(delta);
    }, this.intervalMs);
  }

  stop() {
    if (this._timer) clearInterval(this._timer);
    this._timer = null;
    this._running = false;
    this._lastPerfNow = null;
  }

  schedule(callback, delayMs = 0) {
    const id = this._nextTaskId++;
    const due = this._timeMs + Math.max(0, delayMs);
    this._tasks.push({ id, due, cb: callback, canceled: false });
    return id;
  }

  cancel(taskId) {
    for (const task of this._tasks) {
      if (task.id === taskId) {
        task.canceled = true;
        break;
      }
    }
  }
}

const tick = new TickManager({ tps: 5 });

export { TickManager, tick };


