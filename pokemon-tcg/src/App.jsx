import {
  createBrowserRouter,
  RouterProvider,
  redirect,
} from 'react-router-dom';
import Login from './components/Login';
import { requireUser, loginLoader } from './auth-client';
import Main from './components/Main';
import Homepage from './components/Homepage';
import Cardview from './components/Cardview';
import Deckbuild from './components/Deckbuild';
import BattleArena from './components/BattleArena';
import shuffle from './helpers/shuffle.js';
import ErrorPage from './components/ErrorPage.jsx';
import { buildRawCard } from './types/RawCard.js';

import './App.css';

// internal routes sent to server.js
const getEndpoint = (dataType) => {
  switch (dataType) {
    case 'cardimgs':
      return '/api/cardimgs';
    case 'deckbuild':
      return '/api/deck';
    case 'decks':
      return '/api/decks';
  }
};

const parseData = async function parseAnyRawHttpData(dataType, data) {
  if (dataType === 'deckbuild') {
    return data.map((card) => buildRawCard(card));
  }

  return data;
};

// main data loader. If an error occurs, then it sets the error attribute to
// indicate to the react page, else set data attribute
const fetchCards = async function fetchCards(dataType) {
  try {
    const endpoint = getEndpoint(dataType);
    const response = await fetch(endpoint);
    if (response.status === 401) throw redirect('/');
    const rawdata = await response.json();

    if (!response.ok) {
      return {
        data: null,
        error: rawdata.payload,
      };
    }

    const data = await parseData(dataType, rawdata.payload);

    return {
      data: data,
      error: null,
    };
  } catch (err) {
    if (err instanceof Response) throw err;
    return {
      data: null,
      error: `${err}`,
    };
  }
};

async function loadDeckBuilder() {
  await requireUser();
  const [cards, decks] = await Promise.all([
    fetchCards('deckbuild'),
    fetchCards('decks'),
  ]);
  if (cards.error) return cards;
  if (decks.error) return decks;
  const knownIds = new Set(
    cards.data.map((card) => card.identification?.id ?? card.id),
  );
  if (
    Object.values(decks.data).some((ids) => ids.some((id) => !knownIds.has(id)))
  ) {
    return {
      data: null,
      error:
        'A saved deck contains cards unavailable in the current catalogue.',
    };
  }
  return { ...cards, decks: decks.data };
}

async function loadBattleArena() {
  await requireUser();
  const [catalogue, savedDecks] = await Promise.all([
    fetchCards('deckbuild'),
    fetchCards('decks'),
  ]);
  if (catalogue.error) return catalogue;
  if (savedDecks.error) return savedDecks;

  const selectedIds = savedDecks.data.deck1;
  if (!Array.isArray(selectedIds) || selectedIds.length !== 60) {
    return {
      data: null,
      error:
        'Save a complete 60-card deck in Deck 1 before entering the battle arena.',
    };
  }

  const cardsById = new Map(
    catalogue.data.map((card) => [card.identification?.id ?? card.id, card]),
  );
  const deck = selectedIds.map((id, index) => {
    const card = buildRawCard(cardsById.get(id));
    return card
      ? { ...card, instanceId: `${card.instanceId ?? id}-${index}` }
      : null;
  });
  if (deck.some((card) => !card)) {
    return {
      data: null,
      error:
        'Deck 1 contains cards missing from the current catalogue. Open the deck builder and save it again.',
    };
  }

  const [, shuffled] = await shuffle(deck, true);
  return { data: shuffled, error: null };
}

// reactrouter's way of handling routes. See https://reactrouter.com/start/data/routing
// loaders get called by react framework when page requested
const router = createBrowserRouter([
  {
    path: '/',
    Component: Login,
    loader: loginLoader,
    HydrateFallback: () => <p role="status">Loading…</p>,
  },
  {
    Component: Main,
    ErrorBoundary: ErrorPage,
    loader: requireUser,
    HydrateFallback: () => <p role="status">Loading…</p>,
    children: [
      {
        path: '/home',
        Component: Homepage,
        loader: requireUser,
      },
      {
        path: 'cardview',
        Component: Cardview,
        loader: async () => {
          await requireUser();
          return fetchCards('cardimgs');
        },
        // this is supposed to render during loading events.
        // See https://reactrouter.com/start/framework/route-module#hydratefallback
        HydrateFallback: () => {
          return <p role="status">Loading Cardview Route ...</p>;
        },
      },
      {
        path: 'deckbuild',
        Component: Deckbuild,
        // Load the catalogue and saved deck slots together. The simpler
        // catalogue-only loader dropped persisted decks after the main merge.
        loader: loadDeckBuilder,
        // this is supposed to render during loading events.
        // See https://reactrouter.com/start/framework/route-module#hydratefallback
        HydrateFallback: () => {
          return <p role="status">Loading Deck Builder ...</p>;
        },
      },
      {
        path: 'battleArena',
        Component: BattleArena,
        loader: loadBattleArena,
        // this is supposed to render during loading events.
        // See https://reactrouter.com/start/framework/route-module#hydratefallback
        HydrateFallback: () => {
          return <p role="status">Loading Battle Arena ...</p>;
        },
      },
    ],
  },
]);

// this is what is actuall exported to main.jsx
export default function App() {
  return <RouterProvider router={router} />;
}
