import { getStage } from '../types/RawCard.js';

export const DECK_SIZE = 60;
export const MAX_CARD_COPIES = 4;

export function getDeckValidation(deck) {
  const copiesByName = new Map();
  const overLimitNames = [];

  for (const { name, category, energyType } of deck) {
    if (category === 'Energy' && energyType === 'Normal') continue;

    const count = (copiesByName.get(name) ?? 0) + 1;
    copiesByName.set(name, count);
    if (count === MAX_CARD_COPIES + 1) {
      overLimitNames.push(name);
    }
  }

  return {
    hasCorrectSize: deck.length === DECK_SIZE,
    hasBasicPokemon: deck.some((card) => {
      console.log(card.category, card.stage);
      return card.category === 'Pokemon' && getStage(card) === 0;
    }),
    overLimitNames,
  };
}
