# PSU-CS-565-PokeProject


https://github.com/user-attachments/assets/03f1e8d3-9fc7-44c8-ad72-a8390f1a024d


An attempt at creating a browser-based environment to play the Pokemon TCG using React, Socket.io, SQLite, and [The Multilingual Pokemon TCG API](https://tcgdex.dev/)

## What It Is

`PSU-CS-565-PokeProject` began as a term project for a **Full Stack Web Development** course. Using the elements taught during the course, we attempted to re-create the _original_ Pokemon Trading Card Game (TCG) in the browser. To that end, we utilized a React front-end, custom built Express back-end server equipped with Socket.io websocket communication in order to produce a multiplayer battle arena where members can build custom decks and test their skills in battle against each other. At the time of writing this, the final vision has not been completed, however the game is playable along with other features (described next).

## Program Layout

- Users are prompted to log into an account / create an account
  - Account information is stored in a locally hosted SQLite instance
- After login, users are greeted with a user-specific dashboard with navigation links
  - Login credentials are verified on every route load
  - Credentials persist across sessions
- Users can view all 102 cards in the original Pokemon TCG set
- Users can build up to 3 different decks for battling each consisting of 60 cards
  - Original TCG Rules are enforced (see [here](https://www.pokemon.com/static-assets/content-assets/cms2/pdf/trading-card-game/rulebook/par_rulebook_en.pdf) for details about the game rules)
  - Filtering and searching is enabled
  - Submitted decks are stored in SQLite instance and subsequently loaded into the slots on render
- With decks built, users can enter the Battle Arena waiting room where members are paired for battle
  - Drag and drop, animations, and graphic overlays are implemented to add visual appeal
  - Battle rules are enforced
  - Turns are tracked
  - Attacks can be chosen
  - Attach energy cards and evolve Pokemon to best your opponent

## Features

- Express server handles routing and middleware
- SQLite instance stores persistent data
- Login credentials are hashed for protection
- Battle state is stored server-side
- Websockets (socket.io) implemented to asynchronously pass information between battling clients and server
- Web Animations API used to animate actions
- React-router (Data Mode) front end for dynamic UI updates and responsive layouts
- High resolution images thanks to:
  - [tcgdex](https://tcgdex.dev/)
  - [inkarnate](https://www.reddit.com/r/inkarnate/comments/11s0a4a/battle_arena_pokemon/)
  - [bulbagarden](https://archives.bulbagarden.net/wiki/Category:TCG_card_elements)

## How To Run

NPM scripts have been built to compile the JSX and startup the server automatically. From the repo pokemon-tcg directory:

```bash
cd pokemon-tcg
npm install
npm run runprod
```

The server defaults to host on `localhost:5001` and all routes off that domain will initially redirect to the login / create account route. Node `v26.13` was used during development and it is recommend that any future developers use at least this version of Node for the `node:sqlite` dependency.

## To Do

1. Trainer card action implementations
2. Pokemon abilities
3. Custom Pokemon attacks
4. Game over state
5. Win / loss tracking

## Legal Disclaimer

**This project is an unofficial, non-commercial, fan-made project and is not affiliated with, endorsed, or supported by Nintendo, Game Freak, or The Pokémon Company in any way.
Pokémon and Pokémon character names are trademarks of Nintendo. No copyright or trademark infringement is intended. All rights, assets, and intellectual property belong to their respective owners:**

• Nintendo
• Creatures
• Game Freak
• The Pokémon Company

This repository is purely for educational and entertainment purposes and was built as the final project for a `full stack web development class`. If you are the owner of any material used in this project and would like it removed, please contact me immediately.
