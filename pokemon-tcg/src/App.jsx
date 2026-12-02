import { createBrowserRouter, RouterProvider, redirect } from 'react-router-dom';
import Login from './components/Login';
import { requireUser, loginLoader } from './auth-client';
import Main from './components/Main';
import Homepage from './components/Homepage';
import Cardview from './components/Cardview';
import Deckbuild from './components/Deckbuild';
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

// main data loader. If an error occurs, then it sets the error attribute to
// indicate to the react page, else set data attribute
const fetchCards = async function fetchCards(dataType) {
  try {
    const endpoint = getEndpoint(dataType);
    const response = await fetch(endpoint);
    if (response.status === 401) throw redirect('/');
    const data = await response.json();
    
    if (!response.ok) {
      return {
        data: null,
        error: data.payload,
      };
    }

    return {
      data: data.payload,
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
  const [cards, decks] = await Promise.all([fetchCards('deckbuild'), fetchCards('decks')]);
  if (cards.error) return cards;
  if (decks.error) return decks;
  const knownIds = new Set(cards.data.map((card) => card.identification.id));
  if (Object.values(decks.data).some((ids) => ids.some((id) => !knownIds.has(id)))) {
    return { data: null, error: 'A saved deck contains cards unavailable in the current catalogue.' };
  }
  return { ...cards, decks: decks.data };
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
        loader: async () => { await requireUser(); return fetchCards('cardimgs'); },
        // this is supposed to render during loading events.
        // See https://reactrouter.com/start/framework/route-module#hydratefallback
        HydrateFallback: () => {
          return <p role="status">Loading Cardview Route ...</p>;
        },
      },
      {
        path: 'deckbuild',
        Component: Deckbuild,
        loader: loadDeckBuilder,
        // this is supposed to render during loading events.
        // See https://reactrouter.com/start/framework/route-module#hydratefallback
        HydrateFallback: () => {
          return <p role="status">Loading Deck Builder ...</p>;
        },
      },
    ],
  },
]);

// this is what is actuall exported to main.jsx
export default function App() {
  return <RouterProvider router={router} />;
}
