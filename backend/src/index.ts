import { initMarketAgent } from './sphere/agent.js';
import { initDatabase } from './db/database.js';
import { startResolverAgent } from './services/ResolverAgent.js';
import { createServer } from './api/server.js';
import { config } from './config.js';
import { logger } from './utils/logger.js';

async function main() {
  logger.info('========================================');
  logger.info('  Sphere Predict — Starting up...');
  logger.info('========================================');

  // Step 1: Initialize the database
  logger.info('Initializing database...');
  initDatabase();

  // Step 2: Initialize the Market Agent wallet
  // This connects to Unicity Testnet v2 and ensures the agent wallet exists
  logger.info('Initializing Market Agent wallet...');
  await initMarketAgent();

  // Step 3: Start the autonomous Resolver Agent
  // This cron daemon will automatically lock and settle markets
  logger.info('Starting autonomous Resolver Agent...');
  startResolverAgent();

  // Step 4: Start the HTTP API server
  const app = createServer();
  app.listen(config.port, () => {
    logger.info(`API server running on port ${config.port}`);
    logger.info(`Frontend origin: ${config.corsOrigin}`);
    logger.info('========================================');
    logger.info('  Sphere Predict is live!');
    logger.info('  Market Agent is watching for markets to resolve...');
    logger.info('========================================');
  });

  // Graceful shutdown
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

async function shutdown() {
  logger.info('Shutting down Sphere Predict...');
  const { stopResolverAgent } = await import('./services/ResolverAgent.js');
  stopResolverAgent();
  const { closeDatabase } = await import('./db/database.js');
  closeDatabase();
  process.exit(0);
}

main().catch(err => {
  logger.error('Fatal startup error', { error: err.message, stack: err.stack });
  process.exit(1);
});
