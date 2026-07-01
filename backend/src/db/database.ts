import Database from 'better-sqlite3';
import { mkdirSync } from 'fs';
import { dirname } from 'path';
import { config } from '../config.js';
import { logger } from '../utils/logger.js';

let db: Database.Database;

export function getDatabase(): Database.Database {
  if (!db) {
    throw new Error('Database not initialized. Call initDatabase() first.');
  }
  return db;
}

export function initDatabase(): Database.Database {
  // Ensure data directory exists
  mkdirSync(dirname(config.dbPath), { recursive: true });

  db = new Database(config.dbPath, {
    verbose: process.env.LOG_LEVEL === 'debug' ? console.log : undefined,
  });

  // Enable WAL mode for better concurrent read/write performance
  db.pragma('journal_mode = WAL');
  db.pragma('foreign_keys = ON');

  runMigrations(db);
  logger.info('Database initialized', { path: config.dbPath });

  return db;
}

function runMigrations(db: Database.Database): void {
  // Markets table
  db.exec(`
    CREATE TABLE IF NOT EXISTS markets (
      id TEXT PRIMARY KEY,
      question TEXT NOT NULL,
      description TEXT NOT NULL,
      deadline INTEGER NOT NULL,
      resolutionTime INTEGER NOT NULL,
      resolutionSource TEXT NOT NULL DEFAULT 'Crypto-secure RNG coin flip',
      status TEXT NOT NULL DEFAULT 'OPEN',
      outcome TEXT,
      totalYesStake TEXT NOT NULL DEFAULT '0',
      totalNoStake TEXT NOT NULL DEFAULT '0',
      createdAt INTEGER NOT NULL,
      resolvedAt INTEGER,
      resolutionSeed TEXT,
      resolutionLog TEXT,
      intentId TEXT
    );
  `);

  // Bets table
  db.exec(`
    CREATE TABLE IF NOT EXISTS bets (
      id TEXT PRIMARY KEY,
      marketId TEXT NOT NULL REFERENCES markets(id),
      playerNametag TEXT NOT NULL,
      playerAddress TEXT NOT NULL,
      side TEXT NOT NULL CHECK (side IN ('YES', 'NO')),
      amount TEXT NOT NULL,
      paymentRequestId TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'PENDING',
      payoutAmount TEXT,
      payoutTxId TEXT,
      createdAt INTEGER NOT NULL,
      confirmedAt INTEGER,
      paidAt INTEGER
    );

    CREATE INDEX IF NOT EXISTS idx_bets_marketId ON bets(marketId);
    CREATE INDEX IF NOT EXISTS idx_bets_playerNametag ON bets(playerNametag);
    CREATE INDEX IF NOT EXISTS idx_bets_status ON bets(status);
  `);

  // Faucet claims table (rate-limit: 1 claim per address)
  db.exec(`
    CREATE TABLE IF NOT EXISTS faucet_claims (
      playerAddress TEXT PRIMARY KEY,
      claimedAt INTEGER NOT NULL,
      txId TEXT NOT NULL
    );
  `);

  logger.info('Database migrations applied');
}

export function closeDatabase(): void {
  if (db) {
    db.close();
    logger.info('Database closed');
  }
}
