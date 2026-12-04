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

export const checkDamageModifiers = (attacker, defender, baseDamage) => {
  const isCriticalHit = checkForWeakness(attacker, defender); // x2 damage
  const resistanceModifier = checkForResistance(attacker, defender);

  let damage = baseDamage;
  if (damage > 0) {
    damage =
      baseDamage + Number(isCriticalHit) * baseDamage + resistanceModifier;
  }

  const prevhp = defender.hp;
  const newhp = Math.min(defender.maxhp, Math.max(0, defender.hp - damage));

  const totalDamage = newhp - prevhp;

  return {
    isCriticalHit: isCriticalHit,
    resistanceModifier: resistanceModifier,
    baseDamage: baseDamage,
    damage: damage,
    totalDamage: totalDamage,
  };
};

export const inflictDamage = (pokemon, amount) => {
  // amount comes in as negative value for inflicting and positive value for healing
  const prevhp = pokemon.hp;
  const newhp = Math.min(pokemon.maxhp, Math.max(0, pokemon.hp + amount)); // + amount bc amount is neg for dmg
  const totalDamage = newhp - prevhp;
  const damageCounters = Math.round(-totalDamage / 10);

  pokemon.hp = newhp;
  pokemon.damageCounters = Math.max(0, pokemon.damageCounters + damageCounters);

  return {
    totalDamage: totalDamage,
  };
};
