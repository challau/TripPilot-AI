import { loadEnvFile } from 'node:process';
import { fileURLToPath } from 'node:url';
import { z } from 'zod';

const httpOrigin = z.string().refine((value) => {
  if (!URL.canParse(value)) return false;

  const url = new URL(value);
  return ['http:', 'https:'].includes(url.protocol) && url.origin === value;
});

const environmentSchema = z.object({
  HOST: z.string().trim().min(1).default('127.0.0.1'),
  PORT: z.coerce.number().int().min(1).max(65535).default(4000),
  MONGODB_URI: z.string()
    .regex(/^mongodb(?:\+srv)?:\/\/\S+$/)
    .default('mongodb://127.0.0.1:27017/trippilot_ai'),
  CORS_ORIGINS: z.string()
    .default('http://localhost:5173,http://127.0.0.1:5173')
    .transform((value) => value.split(',').map((origin) => origin.trim()))
    .pipe(z.array(httpOrigin).min(1)),
  NODE_ENV: z.enum(['development', 'test', 'production']).optional(),
  JWT_SECRET: z.string().min(32).optional(),
  TRUST_PROXY_HOPS: z.coerce.number().int().min(0).max(5).optional(),
}).superRefine((values, context) => {
  if (values.NODE_ENV === 'production') {
    if (values.CORS_ORIGINS.some(url => !url.startsWith('https://'))) {
      context.addIssue({ code: 'custom', path: ['CORS_ORIGINS'], message: 'Use HTTPS origins in production.' });
    }
  }
  if (values.NODE_ENV === 'production' && !values.JWT_SECRET) {
    context.addIssue({ code: 'custom', path: ['JWT_SECRET'], message: 'Required in production.' });
  }
});

export function parseEnvironment(values) {
  const result = environmentSchema.safeParse(values);

  if (!result.success) {
    const names = new Set(result.error.issues.map((issue) => issue.path[0]));
    throw new Error(`Invalid environment variables: ${[...names].join(', ')}`);
  }

  return result.data;
}

export function loadEnvironment() {
  const envPath = fileURLToPath(new URL('../.env', import.meta.url));

  try {
    loadEnvFile(envPath);
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
  }

  return parseEnvironment(process.env);
}
