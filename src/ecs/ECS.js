// src/ecs/ECS.js
/**
 * Core ECS framework: World, System, and Entity management.
 */

class Entity {
  constructor(id) {
    this.id = id;
  }
}

class System {
  constructor() {
    this.world = null;
  }
  update(delta /* in milliseconds */) {
    // To be implemented by concrete systems
  }
}

class World {
  constructor() {
    this.nextEntityId = 1;
    this.entities = new Set();
    this.components = new Map(); // componentClass => Map<entityId, componentInstance>
    this.systems = [];
  }

  createEntity() {
    const id = this.nextEntityId++;
    this.entities.add(id);
    return id;
  }

  removeEntity(entity) {
    this.entities.delete(entity);
    for (const compMap of this.components.values()) {
      compMap.delete(entity);
    }
  }

  addComponent(entity, component) {
    const compClass = component.constructor;
    if (!this.components.has(compClass)) {
      this.components.set(compClass, new Map());
    }
    this.components.get(compClass).set(entity, component);
  }

  removeComponent(entity, componentClass) {
    const compMap = this.components.get(componentClass);
    if (compMap) {
      compMap.delete(entity);
    }
  }

  getComponent(entity, componentClass) {
    const compMap = this.components.get(componentClass);
    return compMap ? compMap.get(entity) : undefined;
  }

  query(...componentClasses) {
    if (componentClasses.length === 0) {
      return Array.from(this.entities);
    }
    const [firstClass, ...restClasses] = componentClasses;
    const firstMap = this.components.get(firstClass);
    if (!firstMap) return [];
    let entities = Array.from(firstMap.keys());
    for (const cls of restClasses) {
      const map = this.components.get(cls);
      if (!map) return [];
      entities = entities.filter(entity => map.has(entity));
    }
    return entities;
  }

  registerSystem(system) {
    system.world = this;
    this.systems.push(system);
  }

  runSystems(delta) {
    for (const system of this.systems) {
      system.update(delta);
    }
  }
}

export { Entity, System, World };
