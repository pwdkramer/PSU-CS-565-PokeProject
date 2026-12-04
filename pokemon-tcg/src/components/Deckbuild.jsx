import { useLoaderData, useNavigate } from 'react-router-dom';
import { useRef, useState } from 'react';
import CardContainer from './CardContainer';
import {
  getDeckValidation,
  DECK_SIZE,
  MAX_CARD_COPIES,
} from './deckValidation';

export default function Deckbuild() {
  const { data, error, decks } = useLoaderData();
  const navigate = useNavigate();
  const availableCards = (data ?? []).map((card) => ({
    ...card,
    // buildRawCard currently returns flattened card fields; support older
    // nested Identification-shaped payloads while routes migrate.
    id: card.identification?.id ?? card.id,
    image: card.identification?.imageLocation ?? card.image,
  }));
  const [search, setSearch] = useState('');
  const [savedDecks, setSavedDecks] = useState(decks ?? {});
  const [deckIndex, setDeckIndex] = useState(1);
  const [deck, setDeck] = useState(() => restoreDeck(decks?.deck1 ?? [], availableCards));
  const [isSaving, setIsSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState('');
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
    if (isSaving) return;
    setSaveMessage('');
    const newCard = { ...card, copyId: nextCopyId.current++ };
    setDeck((currentDeck) => [...currentDeck, newCard]);
  }

  function removeCardFromDeck(card) {
    if (isSaving) return;
    setSaveMessage('');
    setDeck((currentDeck) =>
      currentDeck.filter((c) => c.copyId !== card.copyId),
    );
  }

  function selectDeck(event) {
    const index = Number(event.target.value);
    setDeckIndex(index);
    setDeck(restoreDeck(savedDecks[`deck${index}`] ?? [], availableCards));
    setSaveMessage('');
  }

  async function submitDeck() {
    if (!canSubmit || isSaving) return;
    setIsSaving(true);
    setSaveMessage('');
    const cardIds = deck.map((card) => card.id);
    try {
      const response = await fetch(`/api/decks/${deckIndex}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ cardIds }),
      });
      if (response.status === 401) {
        navigate('/');
        return;
      }
      const result = await response.json();
      if (!response.ok) throw new Error(result.payload ?? 'Unable to save your deck.');
      setSavedDecks((current) => ({ ...current, [`deck${deckIndex}`]: result.payload.cardIds }));
      setSaveMessage(`Deck ${deckIndex} saved.`);
    } catch (error) {
      setSaveMessage(error.message ?? 'Unable to save your deck. Please try again.');
    } finally {
      setIsSaving(false);
    }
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
          <label htmlFor="deck-slot">Saved deck: </label>
          <select id="deck-slot" value={deckIndex} onChange={selectDeck} disabled={isSaving}>
            {[1, 2, 3].map((index) => <option key={index} value={index}>Deck {index}</option>)}
          </select>
          <p>Switching slots loads that saved deck and discards unsaved edits.</p>
          <p role="status">{deck.length} / {DECK_SIZE} cards</p>
          <p>{hasBasicPokemon ? 'Basic Pokémon included' : 'Include at least one Basic Pokémon.'}</p>
          <p>Maximum {MAX_CARD_COPIES} copies per card name, except Basic Energy.</p>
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
          <button className="deck-submit-button" type="button" onClick={submitDeck} disabled={!canSubmit || isSaving}>
            {isSaving ? 'Saving...' : 'Submit Deck'}
          </button>
          {saveMessage && <p role="status">{saveMessage}</p>}
        </section>
      </div>
    </>
  );
}

function restoreDeck(cardIds, availableCards) {
  const cardsById = new Map(availableCards.map((card) => [card.id, card]));
  return cardIds.map((id, index) => ({ ...cardsById.get(id), copyId: `saved-${index}` }));
}
