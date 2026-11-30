import {
  verifyEnergyRequirement,
  getStage,
  checkForWeakness,
  checkForResistance,
} from './RawCard';
import { jest } from '@jest/globals';

describe('check that card costs is satisfied by attached energy', () => {
  it('checks that empty arrays returns true', () => {
    const energy = [];
    const cost = [];
    const result = verifyEnergyRequirement(energy, cost);
    expect(result).toBe(true);
  });
  it('checks that one energy of same type returns true', () => {
    const energy = [{ shortName: 'Water' }];
    const cost = ['Water'];
    const result = verifyEnergyRequirement(energy, cost);
    expect(result).toBe(true);
  });
  it('checks more complicated arrangements are true', () => {
    const energy = [
      { shortName: 'Water' },
      { shortName: 'Water' },
      { shortName: 'Double Colorless' },
    ];
    const cost = ['Water', 'Water', 'Colorless', 'Colorless'];
    const result = verifyEnergyRequirement(energy, cost);
    expect(result).toBe(true);
  });
  it('checks more complicated arrangements are intentionally false', () => {
    const energy = [{ shortName: 'Water' }, { shortName: 'Water' }];
    const cost = ['Water', 'Water', 'Psychic'];
    const result = verifyEnergyRequirement(energy, cost);
    expect(result).toBe(false);
  });
  it('checks that cost Colorless works for any remaining energy type (should be true)', () => {
    const energy = [
      { shortName: 'Water' },
      { shortName: 'Water' },
      { shortName: 'Water' },
    ];
    const cost = ['Water', 'Water', 'Colorless'];
    const result = verifyEnergyRequirement(energy, cost);
    expect(result).toBe(true);
  });
  it('checks that the opposite isnt true: colorless energy does not count for any color cost', () => {
    const energy = [{ shortName: 'Colorless' }, { shortName: 'Colorless' }];
    const cost = ['Water', 'Water'];
    const result = verifyEnergyRequirement(energy, cost);
    expect(result).toBe(false);
  });
});

describe('check that getStage returns a valid integer', () => {
  it('checks that non-pokemon cards return 0', () => {
    const card = { category: 'Trainer' };
    const result = getStage(card);
    expect(result).toBe(0);
  });
  it('checks that pokemon card with stage Basic return 0', () => {
    const card = { category: 'Pokemon', stage: 'Basic' };
    const result = getStage(card);
    expect(result).toBe(0);
  });
  it('checks that pokemon card with stage > 0 return the correct number', () => {
    const card = { category: 'Pokemon', stage: 'Stage1' };
    expect(getStage(card)).toBe(1);
    const card2 = { category: 'Pokemon', stage: 'Stage2' };
    expect(getStage(card2)).toBe(2);
  });
});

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
