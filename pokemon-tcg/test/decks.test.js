import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import express from 'express';
import DB from '../src/database/poke-tcg-db.js';
import { installAuth } from '../src/auth.js';
import { installDeckRoutes } from '../src/decks.js';
import { getDeckValidation } from '../src/components/deckValidation.js';

// Same metadata shape as the server's RawCard objects sent to Deckbuild.
const basic = { name: 'Pikachu', identification: { id: 'base1-58', category: 'Pokemon' }, evolveFrom: { stage: 0 } };
const evolved = { name: 'Raichu', identification: { id: 'base1-14', category: 'Pokemon' }, evolveFrom: { stage: 1 } };
const energy = { name: 'Lightning Energy', identification: { id: 'base1-100', category: 'Energy' }, energyType: 'Normal' };
const special = { name: 'Double Colorless Energy', identification: { id: 'base1-96', category: 'Energy' }, energyType: 'Special' };
const alternate = { ...basic, identification: { ...basic.identification, id: 'alternate-pikachu' } };
const catalogue = [basic, evolved, energy, special, alternate];
const validIds = [basic.identification.id, ...Array(59).fill(energy.identification.id)];

test('shared deck validation uses card metadata, counts by name, and exempts only Basic Energy', () => {
  const valid = [basic, ...Array(59).fill(energy)];
  assert.deepEqual(getDeckValidation(valid), { hasCorrectSize: true, hasBasicPokemon: true, overLimitNames: [] });
  assert.equal(getDeckValidation(valid.slice(1)).hasCorrectSize, false);
  assert.equal(getDeckValidation([...valid, energy]).hasCorrectSize, false);
  assert.equal(getDeckValidation([evolved, ...Array(59).fill(energy)]).hasBasicPokemon, false);
  assert.deepEqual(getDeckValidation([basic, ...Array(5).fill(special)]).overLimitNames, [special.name]);
  assert.deepEqual(getDeckValidation([basic, basic, basic, basic, alternate]).overLimitNames, [basic.name]);
});

test('shared validation also accepts the flattened card shape returned by the current API', () => {
  const flatBasic = { id: 'base1-58', name: 'Pikachu', category: 'Pokemon', stage: 'Basic' };
  const flatEnergy = { id: 'base1-100', name: 'Lightning Energy', category: 'Energy', energyType: 'Normal' };
  const flatSpecial = { id: 'base1-96', name: 'Double Colorless Energy', category: 'Energy', energyType: 'Special' };
  const deck = [flatBasic, ...Array(59).fill(flatEnergy)];
  assert.deepEqual(getDeckValidation(deck), { hasCorrectSize: true, hasBasicPokemon: true, overLimitNames: [] });
  assert.deepEqual(getDeckValidation([flatBasic, ...Array(5).fill(flatSpecial)]).overLimitNames, [flatSpecial.name]);
});

test('deck slots persist across reopening, preserve duplicates, and keep users and other slots separate', () => {
  const directory = mkdtempSync(path.join(tmpdir(), 'poke-decks-'));
  const filename = path.join(directory, 'test.db');
  let db = new DB(filename);
  try {
    const user = db.insertNewUser('trainer', 'password123');
    const other = db.insertNewUser('other', 'password123');
    assert.deepEqual({ ...db.getDecks(user) }, { deck1: [], deck2: [], deck3: [] });
    assert.equal(db.updateDeck(user, 1, validIds), true);
    assert.deepEqual({ ...db.getDecks(user) }, { deck1: validIds, deck2: [], deck3: [] });
    const second = [basic.identification.id, special.identification.id, ...Array(58).fill(energy.identification.id)];
    assert.equal(db.updateDeck(user, 2, second), true);
    for (const slot of [0, 4, 1.5, '1', undefined]) assert.equal(db.updateDeck(user, slot, validIds), false);
    assert.equal(db.updateDeck(user, 1, []), false);
    assert.equal(db.updateDeck(user, 1, Array(60).fill(null)), false);
    db.database.close();
    db = new DB(filename);
    assert.deepEqual({ ...db.getDecks(user) }, { deck1: validIds, deck2: second, deck3: [] });
    assert.deepEqual({ ...db.getDecks(other) }, { deck1: [], deck2: [], deck3: [] });
  } finally {
    db.database.close();
    rmSync(directory, { recursive: true });
  }
});

test('authenticated deck API validates authoritative cards before saving to SQLite', async () => {
  const db = new DB(':memory:');
  const app = express();
  installAuth(app, db);
  let catalogueUnavailable = false;
  installDeckRoutes(app, db, async () => {
    if (catalogueUnavailable) throw new Error('offline');
    return catalogue;
  });
  const server = app.listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  const base = `http://127.0.0.1:${server.address().port}`;
  const user = db.insertNewUser('trainer', 'password123');
  const other = db.insertNewUser('other', 'password123');
  const cookie = `poke_session=${db.createSession(user)}`;
  const otherCookie = `poke_session=${db.createSession(other)}`;
  const save = (cardIds, slot = 1, session = cookie, extra = {}) => fetch(`${base}/api/decks/${slot}`, {
    method: 'POST', headers: { 'Content-Type': 'application/json', Cookie: session },
    body: JSON.stringify({ cardIds, ...extra }),
  });
  const load = (session = cookie) => fetch(`${base}/api/decks`, { headers: { Cookie: session } });
  try {
    assert.equal((await load('')).status, 401);
    assert.equal((await save(validIds, 1, '')).status, 401);
    assert.deepEqual((await (await load()).json()).payload, { deck1: [], deck2: [], deck3: [] });
    for (const slot of [0, 4, '1.5', '01']) assert.equal((await save(validIds, slot)).status, 400);
    for (const ids of [null, {}, [], validIds.slice(1), [...validIds, energy.identification.id], Array(60).fill(null)]) {
      assert.equal((await save(ids)).status, 400);
    }
    const unknown = [...validIds];
    unknown[0] = 'unknown';
    assert.equal((await save(unknown)).status, 400);
    assert.equal((await save(Array(60).fill(energy.identification.id))).status, 400);
    const evolvedOnly = [evolved.identification.id, ...Array(59).fill(energy.identification.id)];
    assert.equal((await save(evolvedOnly)).status, 400);
    const tooMany = [...Array(4).fill(basic.identification.id), alternate.identification.id, ...Array(55).fill(energy.identification.id)];
    assert.equal((await save(tooMany)).status, 400);
    const tooManySpecial = [basic.identification.id, ...Array(5).fill(special.identification.id), ...Array(54).fill(energy.identification.id)];
    assert.equal((await save(tooManySpecial)).status, 400);
    assert.deepEqual((await (await load()).json()).payload, { deck1: [], deck2: [], deck3: [] });
    const response = await save(validIds, 1, cookie, { userId: other.id });
    assert.equal(response.status, 200);
    assert.deepEqual((await response.json()).payload, { deckIndex: 1, cardIds: validIds });
    assert.deepEqual((await (await load()).json()).payload, { deck1: validIds, deck2: [], deck3: [] });
    assert.deepEqual((await (await load(otherCookie)).json()).payload, { deck1: [], deck2: [], deck3: [] });
    assert.equal((await save(validIds, 3)).status, 200);
    assert.deepEqual(db.getDecks(user).deck1, validIds);
    assert.deepEqual(db.getDecks(user).deck3, validIds);
    assert.equal((await save(unknown, 1)).status, 400);
    assert.deepEqual(db.getDecks(user).deck1, validIds);
    catalogueUnavailable = true;
    assert.equal((await save(validIds)).status, 503);
    assert.deepEqual(db.getDecks(user).deck1, validIds);
  } finally {
    await new Promise((resolve) => server.close(resolve));
    db.database.close();
  }
});
