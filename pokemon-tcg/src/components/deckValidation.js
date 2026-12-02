export const DECK_SIZE = 60;
export const MAX_CARD_COPIES = 4;

export function getDeckValidation(deck) {
  const copiesByName = new Map();
  const overLimitNames = [];

  for (const { name, identification, energyType } of deck) {
    if (identification.category === 'Energy' && energyType === 'Normal') continue;

    const count = (copiesByName.get(name) ?? 0) + 1;
    copiesByName.set(name, count);
    if (count === MAX_CARD_COPIES + 1) {
      overLimitNames.push(name);
    }
  }

  return {
    hasCorrectSize: deck.length === DECK_SIZE,
    hasBasicPokemon: deck.some(
      (card) => card.identification.category === 'Pokemon' && card.evolveFrom?.stage === 0
    ),
    overLimitNames,
  };
}
