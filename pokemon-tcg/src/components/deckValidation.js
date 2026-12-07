export const DECK_SIZE = 60;
export const MAX_CARD_COPIES = 4;

export function getDeckValidation(deck) {
  const copiesByName = new Map();
  const overLimitNames = [];

  for (const card of deck) {
    const { name, energyType } = card;
    const category = card.identification?.category ?? card.category;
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
      const category = card.identification?.category ?? card.category;
      if (category !== 'Pokemon') return false;

      // API/buildRawCard cards use a flat stage string; older stored/test
      // objects used an evolveFrom object with a numeric stage.
      const evolveStage = card.evolveFrom?.stage;
      if (evolveStage === 0 || evolveStage === 'Basic') return true;
      const stage = card.stage;
      return stage === 0 || stage === 'Basic';
    }),
    overLimitNames,
  };
}
