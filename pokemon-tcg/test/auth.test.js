import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import DB, { User } from '../src/database/poke-tcg-db.js';
import express from 'express';
import { installAuth } from '../src/auth.js';
import { installApiResponses } from '../src/api-responses.js';
import { hashPassword, verifyPassword } from '../src/passwords.js';

test('salted password verification rejects wrong passwords and malformed stored hashes', () => {
  const { salt, passwordHash } = hashPassword('password123');
  assert.equal(verifyPassword('password123', salt, passwordHash), true);
  assert.equal(verifyPassword('wrongpassword', salt, passwordHash), false);
  assert.equal(verifyPassword('password123', salt, 'invalid'), false);
  assert.equal(verifyPassword('password123', undefined, undefined), false);
});

test('registration and login share a per-IP attempt limit', async () => {
  const db = new DB(':memory:');
  const app = express();
  installAuth(app, db, 2);
  installApiResponses(app);
  const server = app.listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  const base = `http://127.0.0.1:${server.address().port}`;
  const post = (endpoint) => fetch(`${base}/api/auth/${endpoint}`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: 'trainer', password: 'password123', confirmPassword: 'password123' }),
  });
  try {
    assert.equal((await post('register')).status, 201);
    assert.equal((await post('login')).status, 200);
    const limited = await post('login');
    assert.equal(limited.status, 429);
    assert.ok(Number(limited.headers.get('retry-after')) > 0);
    assert.match((await limited.json()).payload, /Too many/);
    assert.equal((await post('register')).status, 429);
  } finally {
    await new Promise((resolve) => server.close(resolve));
    db.database.close();
  }
});

test('registration, credentials, and sessions survive reopening the database', () => {
  const directory = mkdtempSync(path.join(tmpdir(), 'poke-auth-'));
  const filename = path.join(directory, 'test.db');
  let db = new DB(filename);
  try {
    const user = db.insertNewUser('trainer', 'password123');
    assert.ok(user instanceof User);
    assert.equal(user.wins, 0);
    assert.equal(db.insertNewUser('trainer', 'password123'), false);
    assert.equal(db.insertNewUser('bad name', 'password123'), false);
    assert.equal(db.insertNewUser('valid', 'short'), false);
    assert.equal(db.validateLogin('trainer', 'wrongpassword'), false);
    assert.equal(db.validateLogin('missing', 'password123'), false);
    assert.equal(db.validateLogin({}, []), false);
    const credential = db.database.prepare('SELECT * FROM credentials').get();
    assert.match(credential.salt, /^[a-f0-9]{32}$/);
    assert.match(credential.password_hash, /^[a-f0-9]{128}$/);
    assert.deepEqual(Object.keys(credential).sort(), ['password_hash', 'salt', 'user_id']);
    const other = db.insertNewUser('other', 'password123');
    const otherCredential = db.database.prepare('SELECT * FROM credentials WHERE user_id = ?').get(other.id);
    assert.notEqual(credential.salt, otherCredential.salt);
    assert.notEqual(credential.password_hash, otherCredential.password_hash);
    assert.equal(credential.user_id, user.id);
    assert.ok(!db.database.prepare('PRAGMA table_info(users)').all().some((column) => column.name === 'password'));
    const token = db.createSession(user);
    assert.notEqual(db.database.prepare('SELECT token_hash FROM sessions').get().token_hash, token);
    db.database.close();
    db = new DB(filename);
    assert.equal(db.validateLogin('trainer', 'password123').id, user.id);
    assert.equal(db.getSessionUser(token).id, user.id);
    db.database.prepare('UPDATE sessions SET expires_at = 0').run();
    assert.equal(db.getSessionUser(token), null);
    const nextToken = db.createSession(user);
    db.deleteSession(nextToken);
    assert.equal(db.getSessionUser(nextToken), null);
    assert.equal(db.getSessionUser('forged'), null);
  } finally {
    db.database.close();
    rmSync(directory, { recursive: true });
  }
});

test('HTTP registration → session → logout → login, with protected APIs', async () => {
  const db = new DB(':memory:');
  const app = express();
  installAuth(app, db, 100);
  app.get('/api/private', (req, res) => res.json({ payload: req.user }));
  installApiResponses(app);
  const server = app.listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  const base = `http://127.0.0.1:${server.address().port}`;
  const post = (endpoint, body, cookie, origin) => fetch(`${base}/api/auth/${endpoint}`, {
    method: 'POST', headers: { 'Content-Type': 'application/json', ...(cookie ? { Cookie: cookie } : {}), ...(origin ? { Origin: origin } : {}) },
    body: JSON.stringify(body),
  });
  try {
    for (const endpoint of ['auth/me', 'private']) {
      assert.equal((await fetch(`${base}/api/${endpoint}`)).status, 401);
    }
    assert.equal((await post('register', { username: 'invalid', password: 'short' })).status, 400);
    assert.equal((await post('register', { username: {}, password: [] })).status, 400);
    assert.equal((await post('register', { username: 'trainer', password: 'password123', confirmPassword: 'different123' })).status, 400);
    assert.equal((await post('register', { username: 'trainer', password: 'password123' })).status, 400);
    assert.equal(db.usernameExists('trainer'), false);
    const response = await post('register', { username: 'trainer', password: 'password123', confirmPassword: 'password123' });
    assert.equal(response.status, 201);
    const user = (await response.json()).payload;
    assert.deepEqual(Object.keys(user).sort(), ['id', 'losses', 'username', 'wins']);
    const cookie = response.headers.get('set-cookie');
    assert.match(cookie, /HttpOnly/i);
    assert.match(cookie, /SameSite=Strict/i);
    const sessionCookie = cookie.split(';')[0];
    const me = await fetch(`${base}/api/auth/me`, { headers: { Cookie: sessionCookie } });
    assert.equal((await me.json()).payload.id, user.id);
    const privateResponse = await fetch(`${base}/api/private`, { headers: { Cookie: sessionCookie } });
    assert.equal(privateResponse.status, 200);
    assert.equal((await privateResponse.json()).payload.id, user.id);
    assert.equal((await post('register', { username: 'trainer', password: 'password123', confirmPassword: 'password123' })).status, 409);
    assert.equal((await post('logout', {}, sessionCookie, 'https://other.example')).status, 403);
    assert.equal((await post('logout', {}, sessionCookie)).status, 200);
    assert.equal((await fetch(`${base}/api/auth/me`, { headers: { Cookie: sessionCookie } })).status, 401);
    assert.equal((await fetch(`${base}/api/private`, { headers: { Cookie: sessionCookie } })).status, 401);
    assert.equal((await post('login', { username: 'trainer', password: 'incorrect' })).status, 401);
    const login = await post('login', { username: 'trainer', password: 'password123' });
    assert.equal(login.status, 200);
    assert.notEqual(login.headers.get('set-cookie').split(';')[0], sessionCookie);
    const currentCookie = login.headers.get('set-cookie').split(';')[0];
    const secondSession = db.createSession(user);
    const otherUser = db.insertNewUser('other', 'password123');
    const otherSession = db.createSession(otherUser);
    const originalCredential = db.database.prepare('SELECT * FROM credentials WHERE user_id = ?').get(user.id);

    assert.equal((await post('reset-password', { username: 'trainer', password: 'newpassword', confirmPassword: 'different' })).status, 400);
    assert.equal((await post('reset-password', { username: 'trainer', password: 'newpassword' })).status, 400);
    assert.equal((await post('reset-password', { username: 'trainer', password: 'short', confirmPassword: 'short' })).status, 400);
    assert.equal((await post('reset-password', { username: {}, password: [] })).status, 400);
    assert.equal((await post('reset-password', { username: 'missing', password: 'newpassword', confirmPassword: 'newpassword' })).status, 404);
    assert.equal((await post('reset-password', { username: 'trainer', password: 'newpassword', confirmPassword: 'newpassword' }, undefined, 'https://other.example')).status, 403);
    assert.ok(db.validateLogin('trainer', 'password123'));
    assert.ok(db.getSessionUser(secondSession));

    const reset = await post('reset-password', { username: 'trainer', password: 'newpassword', confirmPassword: 'newpassword' });
    assert.equal(reset.status, 200);
    assert.equal(reset.headers.get('set-cookie'), null);
    assert.equal((await fetch(`${base}/api/auth/me`, { headers: { Cookie: currentCookie } })).status, 401);
    assert.equal(db.getSessionUser(secondSession), null);
    assert.equal(db.getSessionUser(otherSession).id, otherUser.id);
    assert.equal((await post('login', { username: 'trainer', password: 'password123' })).status, 401);
    const newLogin = await post('login', { username: 'trainer', password: 'newpassword' });
    assert.equal(newLogin.status, 200);
    assert.deepEqual((await newLogin.json()).payload, user);
    const updatedCredential = db.database.prepare('SELECT * FROM credentials WHERE user_id = ?').get(user.id);
    assert.notEqual(updatedCredential.password_hash, originalCredential.password_hash);
    assert.notEqual(updatedCredential.salt, originalCredential.salt);
    assert.equal(verifyPassword('newpassword', updatedCredential.salt, updatedCredential.password_hash), true);
    assert.equal('password' in updatedCredential, false);
    const invalid = await fetch(`${base}/api/auth/register`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{broken',
    });
    assert.equal(invalid.status, 400);
    assert.equal((await invalid.json()).payload, 'Invalid JSON request body.');
    const missing = await fetch(`${base}/api/missing`, { headers: { Cookie: newLogin.headers.get('set-cookie').split(';')[0] } });
    assert.equal(missing.status, 404);
    assert.equal((await missing.json()).payload, 'API endpoint not found.');
  } finally {
    await new Promise((resolve) => server.close(resolve));
    db.database.close();
  }
});
