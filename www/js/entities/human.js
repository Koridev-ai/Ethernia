import { HUMAN } from '../config.js';
import { randomName } from './names.js';

export class Human {
  constructor(id, x, y, opts = {}) {
    this.id = id;
    this.x = x;
    this.y = y;
    this.female = opts.female ?? Math.random() < 0.5;
    this.age = opts.age ?? 18 + Math.random() * 10;
    this.maxAge = 55 + Math.random() * 35;
    this.name = randomName(this.female);
    this.hp = 100;
    this.hunger = opts.hunger ?? 10 + Math.random() * 20;
    this.wood = 0;
    this.villageId = opts.villageId || 0;
    this.buildKind = 'house';
    this.partnerId = 0;
    this.momId = opts.momId || 0;
    this.dadId = opts.dadId || 0;
    this.cooldown = 5 + Math.random() * 10;
    this.attackCd = 0;
    this.think = Math.random() * 0.5;
    this.busy = 0;
    this.task = 'idle';
    this.tx = x;
    this.ty = y;
    this.targetId = 0;
    this.raidVillage = 0;
    this.tb = -1;
    this.path = null;
    this.pathI = 0;
    this.pathGoal = -1;
    this.repath = 0;
    this.stuck = 0;
    this.kills = 0;
    this.dir = 1;
    this.skin = Math.floor(Math.random() * HUMAN.skins.length);
    this.dead = false;
  }

  get adult() {
    return this.age >= HUMAN.adultAge;
  }
}
