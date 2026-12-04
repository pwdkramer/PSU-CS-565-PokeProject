import { DECK_SIZE, getDeckValidation } from './components/deckValidation.js';

// Install after installAuth, so the user comes from the session, never the body.
export function installDeckRoutes(app, db, getCards) {
  app.get('/api/decks', (req, res) => {
    if (!req.user) return res.status(401).json({ payload: 'Please log in.' });
    return res.json({ payload: db.getDecks(req.user) });
  });

  app.post('/api/decks/:deckIndex', async (req, res) => {
    if (!req.user) return res.status(401).json({ payload: 'Please log in.' });
    if (!/^[1-3]$/.test(req.params.deckIndex)) {
      return res.status(400).json({ payload: 'Choose deck slot 1, 2, or 3.' });
    }
    const { cardIds } = req.body ?? {};
    if (!Array.isArray(cardIds) || cardIds.length !== DECK_SIZE ||
        cardIds.some((id) => typeof id !== 'string' || id.length === 0)) {
      return res.status(400).json({ payload: `Submit exactly ${DECK_SIZE} card IDs.` });
    }

    let cards;
    try {
      cards = await getCards();
    } catch {
      return res.status(503).json({ payload: 'Card catalogue unavailable. Please try again.' });
    }
    const cardsById = new Map(cards.map((card) => [card.identification?.id ?? card.id, card]));
    if (cardIds.some((id) => !cardsById.has(id))) {
      return res.status(400).json({ payload: 'The deck contains an unknown card ID.' });
    }
    // Resolve authoritative card metadata instead of trusting client-supplied rules.
    const { hasCorrectSize, hasBasicPokemon, overLimitNames } =
      getDeckValidation(cardIds.map((id) => cardsById.get(id)));
    if (!hasCorrectSize || !hasBasicPokemon || overLimitNames.length > 0) {
      return res.status(400).json({ payload: 'Include a Basic Pokemon and obey the four-copy limit (except Basic Energy).' });
    }
    const deckIndex = Number(req.params.deckIndex);
    if (!db.updateDeck(req.user, deckIndex, cardIds)) {
      return res.status(500).json({ payload: 'Unable to save your deck.' });
    }
    return res.json({ payload: { deckIndex, cardIds } });
  });
}
