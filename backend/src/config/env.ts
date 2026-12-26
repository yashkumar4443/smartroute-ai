import dotenv from 'dotenv';

dotenv.config();

export const env = {
  port: Number(process.env.PORT || 4000),
  nodeEnv: process.env.NODE_ENV || 'development',
  databaseUrl: process.env.DATABASE_URL || '',
  redisUrl: process.env.REDIS_URL || '',
  jwtSecret: process.env.JWT_SECRET || 'smartroute-dev-secret-change-in-production',
  llmProvider: (process.env.LLM_PROVIDER || 'gemini').toLowerCase(),
  llmApiKey: process.env.LLM_API_KEY || '',
  llmModel: process.env.LLM_MODEL || 'gemini-2.0-flash',
  llmCostPer1kTokens: Number(process.env.LLM_COST_PER_1K_TOKENS || 0.0025),
};
