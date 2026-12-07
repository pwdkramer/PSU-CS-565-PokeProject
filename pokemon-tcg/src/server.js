import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import http from 'http';
import { Server } from 'socket.io';
import socketEvents from './websocket/socketEvents.js';
import { randomUUID } from 'crypto';
import shuffle from './helpers/shuffle.js';
import { GameContext } from './types/gameContext.js';
import Player from './types/player.js';
import { ATTACK_EFFECTS } from './types/attacks.js';
import DB from './database/poke-tcg-db.js';
import { installAuth } from './auth.js';
import { installDeckRoutes } from './decks.js';
import { installApiResponses } from './api-responses.js';
import { getStage } from './types/RawCard.js';

// footer reference: <a target="_blank" href="https://icons8.com/icon/8gTxcIoC22Bp/pokemonball">Pokemonball</a> icon by <a target="_blank" href="https://icons8.com">Icons8</a>
// <a target="_blank" href="https://icons8.com/icon/45657/up-arrow">Up Arrow</a> icon by <a target="_blank" href="https://icons8.com">Icons8</a>
// <a target="_blank" href="https://icons8.com/icon/1X9wUcuHxlS2/pokemon-pointer">Pokemon Pointer</a> icon by <a target="_blank" href="https://icons8.com">Icons8</a>
// <a href="https://www.flaticon.com/free-icons/pokemon" title="pokemon icons">Pokemon icons created by Those Icons - Flaticon</a>

// turns our ES6 does not natively support __dirname so:
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
app.set('trust proxy', 1);
const server = http.createServer(app);
const io = new Server(server);
const port = process.env.PORT || 5001;
const db = new DB(
  process.env.DATABASE_PATH || path.join(__dirname, '..', 'pokemon-tcg.db'),
);
installAuth(app, db);

const Endpoint = 'https://api.tcgdex.net/v2/en';

// cached http response data:
let SET = null;
let CARDS = null;
const ACTIVEBATTLES = new Map();
const WAITINGROOM = 'waiting room';

const getSet = async function getSetDataOnly() {
  if (SET) {
    // already cached
    return SET;
  }

  const response = await fetch(`${Endpoint}/sets/base1`);
  if (!response.ok) {
    throw new Error(
      `HTTP Status Code: ${response.status} - ${response.statusText}`,
    );
  }

  const json = await response.json();
  const total = json.cardCount.total;

  if (json.cards.length !== total) {
    throw new Error(`Expected ${total} cards, received ${json.cards.length}`);
  }

  SET = json.cards;

  return SET;
};

const getCard = async function getSingleCard(id) {
  // gets a full card data object, not the sets summary
  const path = `${Endpoint}/cards/${id}`;

  // ToDO: add retries!

  const response = await fetch(path);
  if (!response.ok) {
    throw new Error(`HTTP ${response.status}`);
  }

  const json = await response.json();

  return json;
};

const getCards = async function getCardsFromSetData() {
  if (CARDS) {
    return CARDS;
  }

  const set = await getSet();
  const cardData = await Promise.all(set.map((card) => getCard(card.id)));

  // The API supplies an evolution name; resolve it once to the matching card ID.
  cardData.forEach((card) => {
    const {
      category: evolveCategory,
      stage: evolveStage = null,
      evolveFrom: evolveName,
    } = card;
    if (evolveCategory === 'Pokemon') {
      if (evolveStage && evolveStage !== 'Basic') {
        cardData.some((evalcard) => {
          const { id, name } = evalcard;
          if (name === evolveName) {
            card['evolveFromId'] = id;
            return true; // early exit
          }
          return false;
        });
      }
    }
  });
  CARDS = cardData;

  return CARDS;
};

installDeckRoutes(app, db, getCards);

app.get('/api/cardimgs', async (req, res) => {
  try {
    const set = await getSet();

    return res.status(200).json({
      payload: set,
    });
  } catch (error) {
    return res.status(500).json({
      payload: `Failed to get cardimgs: ${error}`,
    });
  }
});

app.get('/api/deck', async (req, res) => {
  try {
    // changed to getCards so that we have the meta data needed to verify the decks
    const cards = await getCards();

    return res.status(200).json({
      payload: cards,
    });
  } catch (error) {
    return res.status(500).json({
      payload: `Failed to get card data: ${error}`,
    });
  }
});

app.get('/api/battle', async (req, res) => {
  try {
    const cards = await getCards();

    return res.status(200).json({
      payload: cards,
    });
  } catch (error) {
    return res.status(500).json({
      payload: `Failed to get card data: ${error}`,
    });
  }
});

app.get('/api/Cardback/*extra', async (req, res) => {
  // this is because the card system wants to put the /high.webp end on it, so lets fool it
  // will force the browser to render the back of the card via the express.static middleware below
  return res.redirect('/Cardback.jpg');
});

// Keep unknown API paths and API errors as JSON responses rather than serving
// the SPA HTML fallback below. This must come after all valid API routes.
installApiResponses(app);

// serve static files in dist dir such as favicon.svg, assets/index.js, assets/index.css
app.use(express.static(path.join(__dirname, '..', 'dist')));

// everything else gets the exact same dist/index.html file
app.use((req, res) => {
  res.sendFile(path.join(__dirname, '..', 'dist', 'index.html'));
});

const getRoomMembers = async function returnAllSocketsInTheGivenRoom(roomName) {
  const sockets = await io.in(roomName).fetchSockets();

  //sockets.forEach((socket) => {
  //  console.log(socket, socket.id, socket.data);
  //})

  return sockets;
};

const getRoom = function getCurrentRoomOfSocket(socket) {
  // socket.rooms is a set and contains the socket.id and the room id
  return [...socket.rooms].find((room) => room !== socket.id);
};

const getBattle = function getBattleIdAndGameContext(socket) {
  const battleId = getRoom(socket);
  const gameContext = ACTIVEBATTLES.get(battleId);

  return [battleId, gameContext];
};

io.on('connection', (socket) => {
  // console.log(`${socket.id}`);

  socket.on('disconnect', () => {
    console.log(`${socket.id} disconnect`);
    socket.rooms.forEach((roomName) => socket.leave(roomName));
  });
  socket.on(socketEvents.helloWorld, (msg) => {
    console.log('hello world received');
    console.log(msg);
  });
  socket.on(socketEvents.matchMakeRequest, async () => {
    const members = await getRoomMembers(WAITINGROOM);

    if (members.length > 0) {
      const [, shuffled] = await shuffle(members);
      const opponent = shuffled[0];

      socket.leave(WAITINGROOM);
      opponent.leave(WAITINGROOM);

      const battleId = randomUUID();
      const gameContext = new GameContext(0, 'active', socket.id, opponent.id);
      ACTIVEBATTLES.set(battleId, gameContext);

      socket.join(battleId);
      opponent.join(battleId);

      // broadcast to room
      io.to(battleId).emit(socketEvents.matchStart);
    } else {
      socket.join(WAITINGROOM);
    }
  });
  socket.on(socketEvents.matchMakeCancel, () => {
    socket.leave(WAITINGROOM);
  });
  socket.on(socketEvents.battleUpdate, (playerJson) => {
    const [battleId, gameContext] = getBattle(socket);
    if (!battleId) return;
    if (!gameContext) return;

    const player = Player.copy(playerJson); // so methods are available
    const playerContext = player.getPlayerContext();
    gameContext.setPlayerData(socket.id, player);
    ACTIVEBATTLES.set(battleId, gameContext); // store actual state

    const payload =
      gameContext.turn < 2 ? playerContext.obfuscate() : playerContext;
    socket.to(battleId).emit(socketEvents.contextUpdate, payload); // broadcast to room except for self
  });
  socket.on(socketEvents.turnEnd, async (playerJson) => {
    const [battleId, gameContext] = getBattle(socket);
    if (!battleId) return;
    if (!gameContext) return;

    const newTurn = gameContext.incrementTurn();

    const player = Player.copy(playerJson); // so methods are available
    gameContext.setPlayerData(socket.id, player);
    ACTIVEBATTLES.set(battleId, gameContext); // store actual state

    if (newTurn === 2) {
      // then prelim is over, time to start battle
      gameContext.randomizeTurn();

      // signal that the prelim stage is over and to
      // update cards of other player with non-obfuscated versions
      io.to(gameContext.member1Name).emit(
        socketEvents.battleStart,
        gameContext.member2Data.getPlayerContext(),
      );
      io.to(gameContext.member2Name).emit(
        socketEvents.battleStart,
        gameContext.member1Data.getPlayerContext(),
      );
    }

    ACTIVEBATTLES.set(battleId, gameContext); // store state

    if (newTurn >= 2) {
      // check for game over option 1) current player is out of cards to draw from
      if (gameContext.player.deck.length === 0) {
        // then out of cards
        io.to(gameContext.currentPlayer).emit(
          socketEvents.gameover,
          false,
          'You Are Out Of Cards',
        ); // win?, explanation
        io.to(gameContext.nextPlayer).emit(
          socketEvents.gameover,
          true,
          'Opponent Out Of Cards',
        );

        return;
      }
      // check for game over option 2) current player pokemon is knocked out and cannot replace after drawing a card (which renders in the socketEvents.yourTurn emit above)
      if (
        !gameContext.player.active ||
        gameContext.player.active.category === 'placeholder' ||
        gameContext.player.active.hp <= 0
      ) {
        const benchCount = gameContext.player.bench.reduce((acc, card) => {
          if (card.category === 'Pokemon' && getStage(card) === 0)
            return acc + 1;
          return acc;
        }, 0);
        const handCount = gameContext.player.hand.reduce((acc, card) => {
          if (card.category === 'Pokemon' && getStage(card) === 0)
            return acc + 1;
          return acc;
        }, 0);

        const nextDraw = gameContext.player.deck[0];
        const isNextDrawOk = Number(
          nextDraw.category === 'Pokemon' && getStage(nextDraw) === 0,
        );

        if (benchCount + handCount + isNextDrawOk === 0) {
          // then game over optoin 2) palyer cannot play a pokemon card
          io.to(gameContext.currentPlayer).emit(
            socketEvents.gameover,
            false,
            'You Cannot Play A Pokemon',
          ); // win?, explanation
          io.to(gameContext.nextPlayer).emit(
            socketEvents.gameover,
            true,
            'Opponent Cannot Play A Pokemon',
          );

          return;
        }
      }

      io.to(gameContext.currentPlayer).emit(socketEvents.yourTurn, true);
      io.to(gameContext.nextPlayer).emit(socketEvents.yourTurn, false);
    }
  });
  socket.on(socketEvents.attack, async (playerJson, attackJson) => {
    // playerJson attacks with playerJson.selected pokemon using attackJson
    const [battleId, gameContext] = getBattle(socket);
    if (!battleId) return;
    if (!gameContext) return;
    if (!playerJson.selected) return;

    const player = Player.copy(playerJson); // so methods are available
    gameContext.setPlayerData(socket.id, player);

    // attack has already been verified to have necessary energy
    const attackDetails = ATTACK_EFFECTS[player.selected.id]?.[attackJson.name];

    const attackResult = [];
    if (attackDetails) {
      attackResult.push(
        ...attackDetails.map((action) => {
          const result = action.execute(gameContext);
          return result;
        }),
      );
    }

    const history = attackResult.flat(Infinity);
    ACTIVEBATTLES.set(battleId, gameContext); // store actual state

    io.to(gameContext.member1Name).emit(
      socketEvents.attack,
      gameContext.member1Data.getPlayerContext(),
      gameContext.member2Data.getPlayerContext(),
      {
        historyType:
          gameContext.member1Name === gameContext.currentPlayer
            ? 'self'
            : 'opponent',
        actions: history,
        attackName: attackJson.name,
      },
    );
    io.to(gameContext.member2Name).emit(
      socketEvents.attack,
      gameContext.member2Data.getPlayerContext(),
      gameContext.member1Data.getPlayerContext(),
      {
        historyType:
          gameContext.member2Name === gameContext.currentPlayer
            ? 'self'
            : 'opponent',
        actions: history,
        attackName: attackJson.name,
      },
    );
  });
});

server.listen(port, () => {
  console.log(`Server running at http://localhost:${port}`);
});
