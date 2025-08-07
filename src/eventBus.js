// Simple Pub/Sub event bus
const eventBus = {
  _events: {},
  on(event, handler) {
    if (!this._events[event]) this._events[event] = [];
    this._events[event].push(handler);
  },
  off(event, handler) {
    if (!this._events[event]) return;
    this._events[event] = this._events[event].filter(h => h !== handler);
  },
  emit(event, payload) {
    const handlers = this._events[event] || [];
    handlers.forEach(h => h(payload));
  }
};

export default eventBus;
