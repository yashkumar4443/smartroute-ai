import { env } from '../config/env';

export interface LlmResult {
  answer: string;
  estimatedTokens: number;
  estimatedCostUsd: number;
  providerUsed: 'gemini' | 'openai' | 'mock';
}

function estimateTokens(text: string): number {
  return Math.max(12, Math.ceil(text.length / 4));
}

function calculateCost(tokens: number): number {
  return Number(((tokens / 1000) * env.llmCostPer1kTokens).toFixed(6));
}

async function callGemini(query: string): Promise<string> {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    env.llmModel
  )}:generateContent?key=${encodeURIComponent(env.llmApiKey)}`;

  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [
        {
          parts: [
            {
              text: `You are SmartRoute AI's helpful customer support assistant. Answer concisely:\n\n${query}`,
            },
          ],
        },
      ],
    }),
  });

  if (!res.ok) {
    throw new Error(`Gemini API error: ${res.status} ${res.statusText}`);
  }

  const data = (await res.json()) as {
    candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
  };

  return (
    data.candidates?.[0]?.content?.parts?.[0]?.text?.trim() ||
    'I could not generate a response at this moment.'
  );
}

async function callOpenAI(query: string): Promise<string> {
  const model = env.llmModel.startsWith('gpt-') ? env.llmModel : 'gpt-4o-mini';
  const res = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${env.llmApiKey}`,
    },
    body: JSON.stringify({
      model,
      messages: [
        {
          role: 'system',
          content: 'You are SmartRoute AI customer support assistant. Keep answers concise and helpful.',
        },
        { role: 'user', content: query },
      ],
      max_tokens: 220,
    }),
  });

  if (!res.ok) {
    throw new Error(`OpenAI API error: ${res.status} ${res.statusText}`);
  }

  const data = (await res.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };

  return (
    data.choices?.[0]?.message?.content?.trim() ||
    'I could not generate a response at this moment.'
  );
}

async function callMockLlm(query: string): Promise<string> {
  // Simulate realistic LLM network + inference latency in non-test environments
  if (env.nodeEnv !== 'test') {
    const simulatedMs = 280 + Math.floor(Math.random() * 240);
    await new Promise((resolve) => setTimeout(resolve, simulatedMs));
  }

  const lower = query.toLowerCase();
  if (lower.includes('refund')) {
    return 'Our standard refund policy allows full refunds within 14 days of purchase. Please share your invoice ID to initiate a request.';
  }
  if (lower.includes('upgrade') || lower.includes('plan')) {
    return 'You can upgrade or downgrade your subscription anytime from Billing > Plan Settings. Changes are prorated automatically.';
  }
  if (lower.includes('sso') || lower.includes('saml')) {
    return 'SAML 2.0 SSO is available on Enterprise plans. You can configure your IdP metadata XML under Security > Single Sign-On.';
  }
  if (lower.includes('export') || lower.includes('csv')) {
    return 'To export your analytics data, navigate to Reports > Export and choose CSV or JSON format.';
  }

  return `[Simulated ${env.llmModel}] Here is the AI-generated answer for "${query.trim()}". Consider promoting recurring queries like this to a deterministic rule to save ~98% latency.`;
}

export async function generateLlmResponse(query: string): Promise<LlmResult> {
  let answer: string;
  let providerUsed: 'gemini' | 'openai' | 'mock' = 'mock';

  if (env.llmApiKey && env.llmProvider === 'gemini') {
    try {
      answer = await callGemini(query);
      providerUsed = 'gemini';
    } catch {
      answer = await callMockLlm(query);
      providerUsed = 'mock';
    }
  } else if (env.llmApiKey && env.llmProvider === 'openai') {
    try {
      answer = await callOpenAI(query);
      providerUsed = 'openai';
    } catch {
      answer = await callMockLlm(query);
      providerUsed = 'mock';
    }
  } else {
    answer = await callMockLlm(query);
    providerUsed = 'mock';
  }

  const totalTokens = estimateTokens(query) + estimateTokens(answer) + 45; // +45 system prompt overhead
  return {
    answer,
    estimatedTokens: totalTokens,
    estimatedCostUsd: calculateCost(totalTokens),
    providerUsed,
  };
}

/**
 * Estimates what an equivalent LLM call would have cost when a deterministic rule hits.
 */
export function estimateSavedLlmCost(query: string, renderedAnswer: string): number {
  const equivalentTokens = estimateTokens(query) + estimateTokens(renderedAnswer) + 60;
  return calculateCost(equivalentTokens);
}
