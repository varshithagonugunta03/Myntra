import fs from 'node:fs';
import path from 'node:path';

function loadDotEnvIfPresent(): void {
  const envPath = path.resolve(process.cwd(), '.env');
  if (!fs.existsSync(envPath)) return;

  const content = fs.readFileSync(envPath, 'utf-8');
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const eqIndex = line.indexOf('=');
    if (eqIndex <= 0) continue;
    const key = line.slice(0, eqIndex).trim();
    const val = line.slice(eqIndex + 1).trim().replace(/^['"]|['"]$/g, '');
    if (!(key in process.env)) {
      process.env[key] = val;
    }
  }
}

loadDotEnvIfPresent();

export interface HighlightRuntimeConfig {
  enabled: boolean;
  durationMs: number;
  toastDurationMs: number;
  highlightAssertions: boolean;
}

export interface EnvConfig {
  baseUrl: string;
  viewport: { width: number; height: number };
  headless: boolean;
  slowMo: number;
  timeouts: {
    navigation: number;
    action: number;
    assertion: number;
    test: number;
  };
  highlight: HighlightRuntimeConfig;
}

const isHeadedCliFlag = process.argv.includes('--headed');

export const envConfig: EnvConfig = {
  baseUrl: process.env.BASE_URL ?? 'https://www.myntra.com',
  viewport: {
    width: 1440,
    height: 900,
  },
  headless: isHeadedCliFlag ? false : process.env.HEADLESS === 'true' || Boolean(process.env.CI),
  slowMo: Number(process.env.SLOW_MO ?? 0),
  timeouts: {
    navigation: 45_000,
    action: 15_000,
    assertion: 15_000,
    test: 300_000,
  },
  highlight: {
    enabled: process.env.HIGHLIGHT_ENABLED !== 'false',
    durationMs: Number(process.env.HIGHLIGHT_DURATION_MS ?? 320),
    toastDurationMs: Number(process.env.HIGHLIGHT_TOAST_DURATION_MS ?? 800),
    highlightAssertions: process.env.HIGHLIGHT_ASSERTIONS !== 'false',
  },
};
