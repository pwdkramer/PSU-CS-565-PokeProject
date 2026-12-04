import { useLoaderData } from 'react-router-dom';
import { useRef, useState } from 'react';
import CardContainer from './CardContainer';
import {
  getDeckValidation,
  DECK_SIZE,
  MAX_CARD_COPIES,
} from './deckValidation';

export default function Deckbuild() {
  const { data, error } = useLoaderData();
  const [search, setSearch] = useState('');
  const [deck, setDeck] = useState([]);
  const nextCopyId = useRef(0);

  if (error) {
    return <div>Error: {error.message ?? error}</div>;
  }

  const query = search.trim().toLowerCase();
  const visibleCards = (data ?? [])
    .filter((card) => card.name.toLowerCase().includes(query))
    .map((card) => ({
      ...card,
      //id: card.id,
      //image: card.image,
    }));

  const { hasCorrectSize, hasBasicPokemon, overLimitNames } =
    getDeckValidation(deck);
  const canSubmit =
    hasCorrectSize && hasBasicPokemon && overLimitNames.length === 0;
  console.log(hasCorrectSize, hasBasicPokemon, overLimitNames.length);

  function addCardToDeck(card) {
    console.log('addCardToDeck');
    const newCard = { ...card, copyId: nextCopyId.current++ };
    setDeck((currentDeck) => [...currentDeck, newCard]);
  }

  function removeCardFromDeck(card) {
    console.log('removeCardFromDeck');
    setDeck((currentDeck) =>
      currentDeck.filter((c) => c.copyId !== card.copyId),
    );
  }

  function submitDeck() {
    if (!canSubmit) return;

    const cardIds = deck.map((card) => card.id);
    console.log(cardIds);
  }

  return (
    <>
      <h1>Deck Builder</h1>

      <div className="deck-builder-layout">
        <section className="deck-builder-panel">
          <h2>Available Cards</h2>

          <label htmlFor="card-search">Search by card name: </label>
          <input
            id="card-search"
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />

          <div className="deck-builder-results">
            <CardContainer
              cards={visibleCards}
              onCardClick={addCardToDeck}
              actionLabel="Add"
            />
          </div>
        </section>

        <section className="deck-builder-panel">
          <h2>Your deck</h2>
          <p role="status">
            {deck.length} / {DECK_SIZE} cards
          </p>
          <p>
            {hasBasicPokemon
              ? 'Basic Pokémon included'
              : 'Include at least one Basic Pokémon.'}
          </p>
          <p>
            Maximum {MAX_CARD_COPIES} copies per card name, except Basic Energy.
          </p>
          {overLimitNames.length > 0 && (
            <p role="status">Too many copies of {overLimitNames.join(', ')}.</p>
          )}
          <div className="deck-builder-contents">
            <CardContainer
              cards={deck}
              onCardClick={removeCardFromDeck}
              actionLabel="Remove"
            />
          </div>
          <button
            className="deck-submit-button"
            type="button"
            onClick={submitDeck}
            disabled={!canSubmit}
          >
            Submit Deck
          </button>
        </section>
      </div>
    </>
  );
}
