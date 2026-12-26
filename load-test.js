import http from 'k6/http';
import { check, sleep } from 'k6';
import { Trend } from 'k6/metrics';

const deterministicLatency = new Trend('deterministic_latency_ms');
const llmLatency = new Trend('llm_latency_ms');

export const options = {
  stages: [
    { duration: '10s', target: 25 },
    { duration: '20s', target: 75 },
    { duration: '10s', target: 0 },
  ],
  thresholds: {
    http_req_failed: ['rate<0.01'],
    deterministic_latency_ms: ['p(95)<15'],
  },
};

const BASE_URL = __ENV.BASE_URL || 'http://localhost:4000';

const DETERMINISTIC_QUERIES = [
  'order status ORD-1042',
  'reset password for alice@acme.io',
  'pricing for enterprise',
  'download invoice INV-4402',
  'what is the api rate limit',
];

const LLM_QUERIES = [
  'how to configure saml sso for okta',
  'how do I export analytics to csv',
];

export default function () {
  // 80% deterministic rule hits, 20% LLM fallback
  const useDeterministic = Math.random() < 0.8;
  const pool = useDeterministic ? DETERMINISTIC_QUERIES : LLM_QUERIES;
  const query = pool[Math.floor(Math.random() * pool.length)];

  const res = http.post(
    `${BASE_URL}/api/query`,
    JSON.stringify({ query }),
    { headers: { 'Content-Type': 'application/json' } }
  );

  check(res, {
    'status is 200': (r) => r.status === 200,
    'has route metadata': (r) => {
      const body = r.json();
      return body && (body.route === 'deterministic' || body.route === 'llm');
    },
  });

  const body = res.json();
  if (body && body.route === 'deterministic') {
    deterministicLatency.add(body.latencyMs);
  } else if (body && body.route === 'llm') {
    llmLatency.add(body.latencyMs);
  }

  sleep(0.05);
}
