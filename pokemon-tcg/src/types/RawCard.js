import { statusEffects } from './actions.js';
import { ATTACK_EFFECTS } from './attacks.js';
import { ABILITY_EFFECTS } from './abilities.js';
import { TRAINER_EFFECTS } from './trainers.js';

/* // Replaced to flatten the card objects for serialization 
export class Identification {
  category = '';
  id = '';
  imageLocation = '';
  localId = '';
  rarity = '';

  constructor({ category, id, image, localId, rarity }) {
    this.category = category;
    this.id = id;
    this.imageLocation = image;
    this.localId = localId;
    this.rarity = rarity;
  }
}

export class EvolveFrom {
  id = null;
  name = null;
  stage = 0;

  constructor({ evolveFrom, evolveFromId, stage }) {
    this.name = evolveFrom ?? null;
    this.id = evolveFromId ?? null;
    const lastCharNum = Number(stage?.[stage.length - 1]);

    if (stage === 'Basic') {
      this.stage = 0;
    } else if (Number.isInteger(lastCharNum)) {
      this.stage = lastCharNum;
    } else {
      throw new Error(`Failed to parse EvolveFrom stage. Received: ${stage}`);
    }
  }

  isEvolved() {
    return this.stage > 0;
  }
}*/

// all card types share these identifiation attributes
class BaseCard {
  // identification
  category = '';
  id = '';
  image = '';
  localId = '';
  rarity = '';
  instanceId = ''; // unique value for all cards

  constructor(rawData) {
    ({
      category: this.category,
      id: this.id,
      image: this.image,
      localId: this.localId,
      rarity: this.rarity,
      instanceId: this.instanceId,
    } = rawData);

    this.instanceId ??= crypto.randomUUID();
  }

  isPokemonCard() {
    return this.category === 'Pokemon';
  }

  isTrainerCard() {
    return this.category === 'Trainer';
  }

  isEnergyCard() {
    return this.category === 'Energy';
  }
}

export class RawPokemonCard extends BaseCard {
  // evolve from info
  evolveFrom = '';
  evolveFromId = '';
  stage = 0;

  name = '';
  hp = 0;

  retreat = 1;

  types = [];
  abilities = [];
  attacks = [];
  weaknesses = [];
  resistances = [];

  attachedEnergy = []; // energy cards
  statuses = [];

  constructor(rawData) {
    // only keep info we need
    super(rawData);

    ({
      evolveFrom: this.evolveFrom,
      evolveFromId: this.evolveFromId,
      stage: this.stage,
    } = rawData);
    ({
      name: this.name,
      hp: this.hp,
      types: this.types = [],
      abilities: this.abilities,
      attacks: this.attacks,
      weaknesses: this.weaknesses = [],
      resistances: this.resistances = [],
      retreat: this.retreat,
    } = rawData);

    this.types = rawData.types ?? [];
    this.weaknesses = rawData.weaknesses ?? [];
    this.resistances = rawData.resistances ?? [];

    this.attachedEnergy = []; // energy cards
    this.statuses = [];

    this.setupAttacks();
    this.setupAbilities();
  }

  setupAttacks() {
    // rawAttacks from http get is array of objects, one object for each attack
    const parsedAttacks = ATTACK_EFFECTS[this.id] ?? {};

    this.attacks = this.attacks?.map((attack) => {
      const parsedAttack = parsedAttacks[attack.name] ?? [];
      attack['parsed'] = parsedAttack;
      return attack;
    });
  }

  setupAbilities() {
    // parse abilities into structured form and insert as 'parsed' in this.abilities
    const parsedAbilities = ABILITY_EFFECTS[this.id] ?? {};

    this.abilities = this.abilities?.map((ability) => {
      const parsedAbility = parsedAbilities[ability.name] ?? [];
      ability['parsed'] = parsedAbility;
      return ability;
    });
  }
}

export class RawTrainerCard extends BaseCard {
  name = '';
  effect = '';
  canPlay = null;
  parsed = null;

  constructor(rawData) {
    super(rawData);

    ({ name: this.name, effect: this.effect } = rawData);

    this.setupEffect();
  }

  setupEffect() {
    const { canPlay = () => true, actions = [] } =
      TRAINER_EFFECTS[this.id] ?? {};

    this.canPlay = canPlay;
    this.parsed = actions;
  }
}

export class RawEnergyCard extends BaseCard {
  name = '';
  energyType = ''; // Base or Special (only base1-96)
  shortName = ''; // trimmed off the ' Energy' part for xomparison across other metrics

  constructor(rawData) {
    super(rawData);

    ({ name: this.name, energyType: this.energyType } = rawData);
    this.shortName = this.name.replace(' Energy', '');
  }
}

export const buildRawCard = function buildRawCardFromHttpData(rawData) {
  const { category } = rawData;
  switch (category) {
    case 'Pokemon':
      return JSON.parse(JSON.stringify(new RawPokemonCard(rawData))); // turns out having methods attached to obj doesn't work well with react
    case 'Trainer':
      return JSON.parse(JSON.stringify(new RawTrainerCard(rawData)));
    case 'Energy':
      return JSON.parse(JSON.stringify(new RawEnergyCard(rawData)));
  }
};

export const hasPokemonPower = (card) => {
  return card.abilities ? true : false;
};

export const canUsePokemonPower = (card) => {
  // blocked if asleep, confused, or paralyzed

  if (!hasPokemonPower(card)) return false;

  const current = card.statuses;
  return (
    !current.includes(statusEffects.sleep) &&
    !current.includes(statusEffects.confused) &&
    !current.includes(statusEffects.paralyze)
  );
};

export const getStage = (card) => {
  // return integer representation
  if (card.category !== 'Pokemon') return 0;
  if (card.stage === 'Basic') return 0;
  return Number(card.stage.replace('Stage', ''));
};

export const verifyEnergyRequirement = (energy, cost) => {
  // cost comes as 'Water' while energy.name = 'Water Energy'
  // cost of type Colorless is satisfied by any energy card
  let isValid = true;
  const ehistogram = {};
  energy.forEach(({ shortName }) => {
    if (shortName === 'Double Colorless') {
      const newName = 'Colorless';
      Object.hasOwn(ehistogram, newName)
        ? (ehistogram[newName] += 2)
        : (ehistogram[newName] = 2);
    } else {
      Object.hasOwn(ehistogram, shortName)
        ? (ehistogram[shortName] += 1)
        : (ehistogram[shortName] = 1);
    }
  });

  const chistogram = {};
  cost.forEach((e) => {
    Object.hasOwn(chistogram, e) ? (chistogram[e] += 1) : (chistogram[e] = 1);
  });

  Object.entries(chistogram).forEach(([key, value]) => {
    if (key !== 'Colorless') {
      const valid = Object.hasOwn(ehistogram, key)
        ? ehistogram[key] >= value
        : false;

      valid && (ehistogram[key] -= value);

      isValid &&= valid;
    }
  });

  console.log(chistogram, ehistogram);

  if (isValid && Object.hasOwn(chistogram, 'Colorless')) {
    // now check for colorless requirement (any card that's left over)
    const sum = Object.entries(ehistogram).reduce((acc, [key, value]) => {
      return acc + value;
    }, 0);

    isValid &&= sum >= chistogram['Colorless'];
  }

  return isValid;
};

export const checkForWeakness = (attacker, defender) => {
  const { types = [] } = attacker;
  const { weaknesses = [] } = defender;

  // all weakness imply 2x damage
  return types.some((type) => {
    return weaknesses.some(({ type: weak }) => {
      if (type === weak) {
        return true;
      }
      return false;
    });
  });
};

export const checkForResistance = (attacker, defender) => {
  const { types = [] } = attacker;
  const { resistances = [] } = defender;

  // resistances have a value param that is a string of damage change: eg "-30"
  let resistAmount = 0;
  const hasResitance = types.some((type) => {
    return resistances.some(({ type: resist, value }) => {
      if (type === resist) {
        resistAmount = Number(value);
        return true;
      }
      return false;
    });
  });

  return resistAmount;
};
