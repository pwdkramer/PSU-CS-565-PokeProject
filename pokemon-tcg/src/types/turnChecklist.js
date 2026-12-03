// tracks actions of user and verifies all requirements are meant to end a turn
// also tracks things like number of attacks this turn so that multiple attacks cannot occur
export default class TurnChecklist {
  attachedEnergy = false; // 1 per turn
  retreated = false; // 1 per turn
  attacked = false; // 1 per turn

  constructor() {
    this.attachedEnergy = false; // 1 per turn
    this.retreated = false; // 1 per turn
    this.attacked = false;
  }

  attack() {
    if (!this.attacked) {
      this.attacked = true;
      return true;
    }
    return false;
  }

  retreat() {
    if (!this.retreated) {
      this.retreated = true;
      return true;
    }
    return false;
  }

  attachEnergy() {
    if (!this.attachedEnergy) {
      this.attachedEnergy = true;
      return true;
    }
    return false;
  }
}
