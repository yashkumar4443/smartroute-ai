import { createApp } from './app';
import { ruleCache } from './cache/ruleCache';
import { env } from './config/env';
import { repository } from './db/repository';
import { seedIfEmpty } from './db/seed';

async function bootstrap() {
  await repository.init();
  const seeded = await seedIfEmpty(repository);
  if (seeded) {
    console.log('[SmartRoute AI] Seeded initial 10 rules and 120 historical logs.');
  }

  const app = createApp();
  const server = app.listen(env.port, () => {
    console.log(`[SmartRoute AI] Gateway listening on http://localhost:${env.port}`);
    console.log(
      `[SmartRoute AI] LLM Mode: ${
        env.llmApiKey ? `${env.llmProvider} (${env.llmModel})` : 'Simulated Mock Fallback (no API key)'
      }`
    );
  });

  const shutdown = async () => {
    console.log('\n[SmartRoute AI] Shutting down gracefully...');
    server.close(async () => {
      await ruleCache.close();
      await repository.close();
      process.exit(0);
    });
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

bootstrap().catch((err) => {
  console.error('[SmartRoute AI] Fatal startup error:', err);
  process.exit(1);
});
