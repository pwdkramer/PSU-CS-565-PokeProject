import { inflictDamage, checkDamageModifiers } from '../helpers/damageUtils.js';
import { randGenInt, randGenInt2 } from '../helpers/randGen.js';
import shuffle from '../helpers/shuffle.js';

export const statusEffects = Object.freeze({
  sleep: 'sleep',
  paralyze: 'paralyze',
  confused: 'confused',
  poison: 'poison',
  toxic: 'toxic',
  immune: 'immune', // immue to all status effects
  invincible: 'invincible', // immune to all status effects AND damage
  shield: 'shield', // immune to damage but not other status effects
  revenge: 'revenge',
  amnesia: 'amnesia',
  harden: 'harden',
  blind: 'blind',
  defender: 'defender',
  heal: 'heal', // remove sleep, confused, paralyze, and posion
  plusPower: 'plusPower', // adds 10 damage if damage was done
  energyBurn: 'energyBurn',
});

// computed property names! Cool feature I just discovered
export const STATUS_BADGE_STYLES = Object.freeze({
  [statusEffects.sleep]: {
    backgroundColor: '#3B82F6',
    color: '#FFFFFF',
    text: 'SLP',
  },
  [statusEffects.paralyze]: {
    backgroundColor: '#EAB308',
    color: '#0F172A',
    text: 'PRZ',
  },
  [statusEffects.confused]: {
    backgroundColor: '#EC4899',
    color: '#FFFFFF',
    text: 'CON',
  },
  [statusEffects.poison]: {
    backgroundColor: '#9333EA',
    color: '#FFFFFF',
    text: 'PSN',
  },
  [statusEffects.toxic]: {
    backgroundColor: '#581C87',
    color: '#FFFFFF',
    text: 'TOX',
  },
  [statusEffects.immune]: {
    backgroundColor: '#14B8A6',
    color: '#0F172A',
    text: 'IMN',
  },
  [statusEffects.invincible]: {
    backgroundColor: '#F59E0B',
    color: '#0F172A',
    text: 'INV',
  },
  [statusEffects.shield]: {
    backgroundColor: '#0EA5E9',
    color: '#FFFFFF',
    text: 'SHD',
  },
  [statusEffects.revenge]: {
    backgroundColor: '#DC2626',
    color: '#FFFFFF',
    text: 'RVG',
  },
  [statusEffects.amnesia]: {
    backgroundColor: '#6366F1',
    color: '#FFFFFF',
    text: 'AMN',
  },
  [statusEffects.harden]: {
    backgroundColor: '#64748B',
    color: '#FFFFFF',
    text: 'HRD',
  },
  [statusEffects.blind]: {
    backgroundColor: '#1E293B',
    color: '#FFFFFF',
    text: 'BLD',
  },
  [statusEffects.defender]: {
    backgroundColor: '#475569',
    color: '#FFFFFF',
    text: 'DEF',
  },
  [statusEffects.heal]: {
    backgroundColor: '#22C55E',
    color: '#0F172A',
    text: 'HEA',
  },
  [statusEffects.plusPower]: {
    backgroundColor: '#F97316',
    color: '#FFFFFF',
    text: 'PPR',
  },
  [statusEffects.energyBurn]: {
    backgroundColor: '#EF4444',
    color: '#FFFFFF',
    text: 'EBR',
  },
});

export const targets = Object.freeze({
  self: 'self',
  defender: 'defender',
  benchSelf: 'benchSelf',
  benchAll: 'benchAll',
  opponent: 'opponent',
  both: 'both',
  selected: 'selected', // the selected card

  get: (target, context) => {
    switch (target) {
      case targets.self:
        return [context.player.active];
      case targets.defender:
        return [context.opponent.active];
      case targets.benchSelf:
        return context.player.bench;
      case targets.benchAll:
        return [...context.player.bench, ...context.opponent.bench];
      default:
        throw new Error(`Taget Not Yet Implemented: ${target}`);
    }
  },
});

export const energyTypes = Object.freeze({
  water: 'Water Energy',
  psychic: 'Psychic Energy',
  lightning: 'Lightning Energy',
  grass: 'Grass Energy',
  fire: 'Fire Energy',
  fighting: 'Fighting Energy',
  colorless: 'Colorless Energy',

  getResistanceTypes: () => {
    return [
      'Water',
      'Psychic',
      'Lightning',
      'Grass',
      'Fire',
      'Fighting',
      'Colorless',
    ];
  },

  getWeaknessTypes: () => {
    return [
      'Water',
      'Psychic',
      'Lightning',
      'Grass',
      'Fire',
      'Fighting',
      'Colorless',
    ];
  },
});

export const customActions = Object.freeze({
  metronome: 'Metronome',
  pyschic: 'Psychic',
  mirrorMove: 'Mirror Move',
  dreamEater: 'Dream Eater',
  superFang: 'Super Fang',
  // trainer card actions
  clefairyDoll: 'Clefairy Doll',
  devolutionSpray: 'Devolution Spray',
  lass: 'Lass',
  pokemonBreeder: 'Pokemon Breeder',
  scoopUp: 'Scoop Up',
  pokedex: 'Pokedex',
  revive: 'Revive',
  // ability / pokemon powers
  damageSwap: 'Damage Swap',
  rainDance: 'Rain Dance',
  energyTrans: 'energyTrans',
  buzzap: 'buzzap',
});

export const cardGroups = Object.freeze({
  bench: 'bench',
  hand: 'hand',
  deck: 'deck',
  discard: 'discard',
  deckPlusHand: 'deck+hand',
  benchPlusActive: 'bech+active',
  active: 'active',
});

export const selectionTypes = Object.freeze({
  top: 'top',
  select: 'select',
  random: 'random',
  all: 'all',
});

export const filterTypes = Object.freeze({
  none: null,
  trainer: 'trainer',
  basicPokemon: 'basic',
  anyPokemon: 'pokemon',
  energy: 'energy,',
});

// abstract base class for all actions
class ActionBase {
  /** @param {BattleContext} context */
  execute(context) {
    throw new Error(`${this.constructor.name} must implement execute(context)`);
  }
}

export class DamageAction extends ActionBase {
  target = ''; // self | defender | bench
  amount = 0;
  onHit = [];

  constructor(target, amount, onHit = []) {
    super();

    this.target = target;
    this.amount = amount;
    this.onHit = onHit;
  }

  execute(context) {
    const defenders = targets.get(this.target, context);
    const attacker = context.player.active;
    const results = [];
    results.push(
      ...defenders.map((defender) => {
        const { isCriticalHit, resistanceModifier, totalDamage } =
          checkDamageModifiers(attacker, defender, this.amount);

        inflictDamage(defender, totalDamage);

        const ret = [
          {
            type: 'damageAction',
            attacker: attacker.name,
            defender: defender.name,
            damage: totalDamage,
            isCriticalHit: isCriticalHit,
            resistanceModifier: resistanceModifier,
          },
        ];

        if (totalDamage < 0) {
          ret.push(
            ...(this.onHit?.map((chain) => {
              return chain.execute(context);
            }) ?? [])
          );
        }

        return ret;
      })
    );

    return results.flat(Infinity);
  }
}

export class CoinFlipAction extends ActionBase {
  static heads = 0;
  static tails = 1;

  flip = 1;
  onSuccess = [];
  onFail = [];

  constructor(flip, onSuccess, onFail = []) {
    super();

    this.flip = flip;
    this.onSuccess = onSuccess;
    this.onFail = onFail;
  }

  execute(context) {
    const flipResult = randGenInt();
    const results = [
      {
        type: 'coinFlipAction',
        attacker: context.player.active.name,
        success: flipResult === this.flip,
      },
    ];

    if (flipResult === this.flip) {
      results.push(
        ...(this.onSuccess?.map((chain) => {
          return chain.execute(context);
        }) ?? [])
      );
    } else {
      results.push(
        ...(this.onFail?.map((chain) => {
          return chain.execute(context);
        }) ?? [])
      );
    }

    return results.flat(Infinity);
  }
}

export class CoinDamageAction extends ActionBase {
  static heads = 0;
  static tails = 1;

  flip = 1;
  numberFlips = 2;
  multiplier = 30;

  constructor(flip, numberFlips, multiplier) {
    super();

    this.flip = flip;
    this.numberFlips = numberFlips;
    this.multiplier = multiplier;
  }

  execute(context) {
    // all of these originate from player.active and hit opponent.active, no exceptions
    const defender = context.opponent.active;
    const attacker = context.player.active;

    let damage = 0;
    let count = 0;

    Array.from({ length: this.numberFlips }, (_, i) => {
      const flipResult = randGenInt();
      if (flipResult === this.flip) {
        damage += this.multiplier;
        count += 1;
      }
    });

    const { isCriticalHit, resistanceModifier, totalDamage } =
      checkDamageModifiers(attacker, defender, damage);

    inflictDamage(defender, totalDamage);

    return [
      {
        type: 'coinDamageAction',
        attacker: attacker.name,
        defender: defender.name,
        successCount: count,
        damage: totalDamage,
        totalFlips: this.numberFlips,
        isCriticalHit: isCriticalHit,
        resistanceModifier: resistanceModifier,
      },
    ];
  }
}

export class StatusAction extends ActionBase {
  target = null;
  effect = null;
  duration = 1; //-1 means forever / until explicitly cured

  constructor(target, effect) {
    super();

    this.target = target;
    this.effect = effect;

    if (
      effect === statusEffects.paralyze ||
      effect === statusEffects.immune ||
      effect === statusEffects.invincible ||
      effect === statusEffects.shield ||
      effect === statusEffects.revenge ||
      effect === statusEffects.amnesia ||
      effect === statusEffects.harden ||
      effect === statusEffects.defender
    ) {
      this.duration = 2; // decrement after EVERY turn (so a round is 2 turns)
    } else if (
      effect === statusEffects.heal ||
      effect === statusEffects.plusPower ||
      effect === statusEffects.energyBurn
    ) {
      this.duration = 1;
    } else {
      this.duration = -1; // lasts until cured
    }
  }

  execute(context) {
    const defenders = targets.get(this.target, context);
    const results = [];

    results.push(
      ...defenders.map((defender) => {
        // can't have duplicate status effects
        let curStatuses = defender.statuses.filter((status) => {
          return status.name !== this.effect;
        });

        // asleep, confused, and paralized are mutually exclusive (can't have multiples at once)
        if (
          this.effect === statusEffects.sleep ||
          this.effect === statusEffects.confused ||
          this.effect === statusEffects.paralyze
        ) {
          curStatuses = curStatuses.filter((status) => {
            if (status.name === statusEffects.sleep) return false;
            if (status.name === statusEffects.confused) return false;
            if (status.name === statusEffects.paralyze) return false;
            return true;
          });
        }

        curStatuses.push({
          name: this.effect,
          turnsRemaining: this.duration,
        });

        defender.statuses = curStatuses;

        return {
          type: 'statusAction',
          defender: defender.name,
          name: this.effect,
          turnsRemaining: this.duration,
        };
      })
    );

    return results;
  }
}

export class DiscardEnergyAction extends ActionBase {
  target = null;
  amount = 1;
  onSuccess = [];

  constructor(target, amount, onSuccess = []) {
    super();

    this.target = target;
    this.amount = amount;
    this.onSuccess = onSuccess;
  }

  execute(context) {
    // making the energy discard random for now
    const victim = targets.get(this.target, context)?.[0];
    let energyCount = victim.attachedEnergy.length;
    const removeAmount = Math.min(this.amount, energyCount);

    const results = [];

    Array.from({ length: removeAmount }, (_, i) => {
      const index = randGenInt2(0, energyCount);
      victim.attachedEnergy.splice(index, 1);

      energyCount -= 1;
    });

    results.push({
      type: 'discardEnergyAction',
      victim: victim.name,
      energyRemoved: removeAmount,
    });

    results.push(
      ...(this.onSuccess?.map((chain) => {
        return chain.execute(context);
      }) ?? [])
    );

    return results.flat(Infinity);
  }
}

export class BenchSwap extends ActionBase {
  assignee = null; //target

  constructor(assignee) {
    super();

    this.assignee = assignee;
  }

  execute(context) {
    // random swap for now. It's always the defending pokemon swapped with one from that player's bench
    const defender = context.opponent.active;
    const bench = context.opponent.bench;
    const results = [];

    const options = bench.filter((card) => {
      return card.category !== 'placeholder';
    });

    const count = options.length;
    if (count > 0) {
      const index = randGenInt2(0, count);
      const benchCard = options[index];
      const position = bench.findIndex(
        (item) => item.instanceId === benchCard.instanceId
      );

      results.push({
        type: 'benchSwap',
        success: true,
        attacker: context.player.active,
        swap: defender.name,
        with: benchCard.name,
      });

      context.opponent.bench[position] = defender;
      context.opponent.active = benchCard;
    } else {
      results.push({
        type: 'benchSwap',
        success: false,
        swap: null,
        with: null,
      });
    }

    return results;
  }
}

export class DamageCounterMultiplier extends ActionBase {
  // <damageMultiplier> x number of damage counters on <counterTarget> + <baseDamage> to <target>
  target = null;
  counterTarget = null;
  damageMultiplier = 0;
  baseDamage = 0;

  constructor(target, counterTarget, damageMultiplier, baseDamage = 0) {
    super();

    this.target = target;
    this.counterTarget = counterTarget;
    this.damageMultiplier = damageMultiplier;
    this.baseDamage = baseDamage;
  }

  execute(context) {
    const attacker = context.player.active;
    const victim = targets.get(this.target, context);
    const counterSrc = targets.get(this.counterTarget, context);
    const counterCount = counterSrc.damageCounters;

    // - sign used to set extraDamage as negative bc damage is always negative
    const extraDamage = -counterCount * this.damageMultiplier;
    const { isCriticalHit, resistanceModifier, totalDamage } =
      checkDamageModifiers(attacker, victim, this.baseDamage);

    const { finalDamage } = inflictDamage(victim, totalDamage + extraDamage);

    return [
      {
        type: 'damageCounterMultiplier',
        attacker: attacker.name,
        defender: victim.name,
        counterSrc: counterSrc.name,
        extraDamage: extraDamage,
        counterCount: counterCount,
        damage: finalDamage,
        isCriticalHit: isCriticalHit,
        resistanceModifier: resistanceModifier,
      },
    ];
  }
}

export class ChangeAttributeAction extends ActionBase {
  target = null;
  changeType = null; // 'weakness' || 'resistance'

  constructor(target, changeType) {
    super();

    this.target = target;
    this.changeType = changeType;
  }

  execute(context) {
    // random change for now
    const victim = targets.get(this.target, context)?.[0];
    const results = [];

    if (this.changeType === 'weakness') {
      const options = energyTypes.getWeaknessTypes();
      const count = options.length;
      const index = randGenInt2(0, count);
      const newWeakness = options[index];

      victim.weaknesses = victim.weaknesses.map((weakness) => {
        return {
          type: newWeakness,
          value: weakness.value,
        };
      });

      results.push({
        type: 'changeAttributeAction',
        victim: victim.name,
        attribute: 'weakness',
        to: newWeakness,
      });
    } else if (this.changeType === 'resistance') {
      const options = energyTypes.getResistanceTypes;
      const count = options.length;
      const index = randGenInt2(0, count);
      const newResistance = options[index];

      victim.resistances = victim.resistances.map((resistance) => {
        return {
          type: newResistance,
          value: resistance.value,
        };
      });

      results.push({
        type: 'changeAttributeAction',
        victim: victim.name,
        attribute: 'resistance',
        to: newResistance,
      });
    }

    return results;
  }
}

export class ExtraEnergyDamage extends ActionBase {
  target = null;
  energyType = null;
  damagePer = 0;
  energyCap = 2;
  baseDamage = 0;
  originalCost = 0;

  constructor(
    target,
    energyType,
    damagePer,
    energyCap,
    baseDamage,
    originalCost
  ) {
    super();

    this.target = target;
    this.energyType = energyType;
    this.damagePer = damagePer;
    this.energyCap = energyCap;
    this.baseDamage = baseDamage;
    this.originalCost = originalCost;
  }

  execute(context) {
    // baseDamage + damagePer * Math.min((attachedEnergy count of energyType - originalCost), energyCap)
    const attacker = context.player.active;
    const defender = context.opponent.active;

    const { isCriticalHit, resistanceModifier, totalDamage } =
      checkDamageModifiers(attacker, defender, this.baseDamage);

    const filteredEnergy = attacker.attachedEnergy.filter((energy) => {
      return energy.name === this.energyType;
    });

    const extraDamage = Math.min(
      filteredEnergy.length - this.originalCost,
      this.energyCap
    );
    const inflictedDamage = totalDamage + extraDamage;
    const { finalDamage } = inflictDamage(defender, inflictedDamage);

    return [
      {
        type: 'extraEnergyDamage',
        attacker: attacker.name,
        defender: defender.name,
        extraDamage: extraDamage,
        damage: finalDamage,
        isCriticalHit: isCriticalHit,
        resistanceModifier: resistanceModifier,
      },
    ];
  }
}

export class CustomAction extends ActionBase {
  name = '';

  constructor(name) {
    super();
    // options: Metronome, Psychic, Mirror Move, Dream Eater, Super Fang
    this.name = name;
  }

  execute(context) {
    switch (this.name) {
      case customActions.metronome:
        break;
      case customActions.pyschic:
        break;
      case customActions.mirrorMove:
        break;
      case customActions.dreamEater:
        break;
      case customActions.superFang:
        break;
      case customActions.clefairyDoll:
        break;
      case customActions.lass:
        break;
      case customActions.pokemonBreeder:
        break;
      case customActions.scoopUp:
        break;
      case customActions.pokedex:
        break;
      case customActions.revive:
        break;
      case customActions.damageSwap:
        break;
      case customActions.rainDance:
        break;
      case customActions.energyTrans:
        break;
      case customActions.buzzap:
        break;
      default:
        throw new Error(
          `Unexpected attack passed to CustomAction: ${this.name}`
        );
    }
  }
}

export class MoveCardsAction extends ActionBase {
  player = null; // 'self' | 'opponent' | 'both'
  from = null; // 'deck' | 'hand' | 'discard'
  to = null; // 'hand' | 'deck' | 'discard' | 'bench'
  count = 0; // number
  upTo = false; // true for "up to 2" (Energy Retrieval)
  selection = null; // selectionTypes
  filter = null; // filterTypes

  constructor(
    player,
    from,
    to,
    count,
    upTo = false,
    selection = 'top',
    filter = null
  ) {
    super();

    this.player = player; // 'self' | 'opponent' | 'both'
    this.from = from; // 'deck' | 'hand' | 'discard'
    this.to = to; // 'hand' | 'deck' | 'discard' | 'bench'
    this.count = count; // number
    this.upTo = upTo; // true for "up to 2" (Energy Retrieval)
    this.selection = selection; // 'selectionTypes
    this.filter = filter; //filterTypes
  }

  execute(context) {}
}

export class Shuffle extends ActionBase {
  target = null;
  what = null; // cardGroups

  constructor(target, what = cardGroups.deck) {
    super();

    this.target = target;
    this.what = what; // cardgroup
  }

  execute(context) {
    let shuffleCards = [];
    let victims = [];
    const ret = {type: shuffle};
    
    if (this.target === targets.self) {
      victims = [context.player];
    } else if (this.target === targets.opponent) {
      victims = [context.opponent];
    } else if (this.target === targets.both) {
      victims = [context.player, context.opponent];
    }

    if (this.what === cardGroups.deck) {
      shuffleCards = victims.map((victim) => {
        return victim.deck;
      });
    } else if (this.what === cardGroups.deckPlusHand) {
      shuffleCards = victims.map((victim) => {
        return [...victim.deck, ...victim.hand];
      });
    }

    shuffleCards = shuffleCards.flat(Infinity); // just in case
    const out = shuffle(shuffleCards, false);


  }
}

export class Show extends ActionBase {
  target = null;
  what = null; // cardGroups

  constructor(target, what = cardGroups.hand) {
    super();

    this.target = target;
    this.what = what;
  }

  execute(context) {}
}

export class Attach extends ActionBase {
  target = null;
  onAttach = [];

  constructor(target, onAttach = []) {
    super();

    this.target = target;
    this.onAttach = onAttach;
  }

  execute(context) {}
}

export class Select extends ActionBase {
  target = null;
  cardGroups = [];
  onSelect = [];

  constructor(target, cardGroups, onSelect = []) {
    super();

    this.target = target;
    this.cardGroups = cardGroups;
    this.onSelect = onSelect;
  }

  execute(context) {}
}

export class Swap extends ActionBase {
  one = null;
  two = null;

  constructor(one, two) {
    super();

    this.one = one;
    this.two = two;
  }

  execute(context) {}
}
