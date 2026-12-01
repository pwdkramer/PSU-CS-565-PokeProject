import {
  checkForWeakness,
  checkForResistance,
  inflictDamage,
} from './damageUtils.js';
import { jest } from '@jest/globals';

describe('check that checkForWeakness returns a valid and accurate boolean', () => {
  it('checks that missing fields returns false', () => {
    const attacker = {};
    const defender = {};
    expect(checkForWeakness(attacker, defender)).toBe(false);
  });
  it('checks that matching attack type and weakness returns true', () => {
    const attacker = { types: ['Psychic'] };
    const defender = { weaknesses: [{ type: 'Psychic' }, { type: 'Water' }] };
    expect(checkForWeakness(attacker, defender)).toBe(true);
  });
  it('checks that mismatched attack type and weakness returns false', () => {
    const attacker = { types: ['Fire'] };
    const defender = { weaknesses: [{ type: 'Psychic' }, { type: 'Water' }] };
    expect(checkForWeakness(attacker, defender)).toBe(false);
  });
  it('checks that no weakness returns false', () => {
    const attacker = { types: ['Fire'] };
    const defender = {};
    expect(checkForWeakness(attacker, defender)).toBe(false);
  });
});

describe('check that checkForResistance returns a valid and accurate numeric type', () => {
  it('checks that missing fields returns 0', () => {
    const attacker = {};
    const defender = {};
    expect(checkForResistance(attacker, defender)).toBe(0);
  });
  it('checks that resistance is found and the correct damage modifier is returned', () => {
    const attacker = { types: ['Fire'] };
    const defender = { resistances: [{ type: 'Fire', value: '-30' }] };
    expect(checkForResistance(attacker, defender)).toBe(-30);
  });
  it('checks that nonmatching resistance returns 0', () => {
    const attacker = { types: ['Fire'] };
    const defender = { resistances: [{ type: 'Water', value: '-30' }] };
    expect(checkForResistance(attacker, defender)).toBe(0);
  });
});

describe('check that inflictDamage returns the appropriate value', () => {
  it('checks that damage is applied and pokemon is updated in place', () => {
    const pokemon = {
      hp: 100,
      maxhp: 100,
      damageCounters: 0,
    };

    const result = inflictDamage(pokemon, -20);
    expect(result.totalDamage).toBe(-20);
    expect(pokemon.hp).toBe(80);
    expect(pokemon.maxhp).toBe(100);
    expect(pokemon.damageCounters).toBe(2);
  });
  it('checks that ko damage is properly assigned', () => {
    const pokemon = {
      hp: 100,
      maxhp: 100,
      damageCounters: 0,
    };

    const result = inflictDamage(pokemon, -999);
    expect(result.totalDamage).toBe(-100);
    expect(pokemon.hp).toBe(0);
    expect(pokemon.maxhp).toBe(100);
    expect(pokemon.damageCounters).toBe(10);
  });
  it('checks that healing is properly working', () => {
    const pokemon = {
      hp: 10,
      maxhp: 100,
      damageCounters: 9,
    };

    const result = inflictDamage(pokemon, 10);
    expect(result.totalDamage).toBe(10);
    expect(pokemon.hp).toBe(20);
    expect(pokemon.maxhp).toBe(100);
    expect(pokemon.damageCounters).toBe(8);
  });
  it('checks that full healing is properly working', () => {
    const pokemon = {
      hp: 10,
      maxhp: 100,
      damageCounters: 9,
    };

    const result = inflictDamage(pokemon, 999);
    expect(result.totalDamage).toBe(90);
    expect(pokemon.hp).toBe(100);
    expect(pokemon.maxhp).toBe(100);
    expect(pokemon.damageCounters).toBe(0);
  });
});
