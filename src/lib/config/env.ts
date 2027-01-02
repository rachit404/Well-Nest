import 'server-only';
import { z } from 'zod';

const blankToUndefined = (value: unknown) =>
  typeof value === 'string' && value.trim() === '' ? undefined : value;

const optionalText = z.preprocess(blankToUndefined, z.string().trim().min(1).optional());
const optionalLocalOcrUrl = z
  .preprocess(blankToUndefined, z.url().optional())
  .refine((value) => {
    if (!value) return true;
    const url = new URL(value);
    return (
      url.protocol === 'http:' &&
      ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname) &&
      url.pathname === '/' &&
      !url.username &&
      !url.password &&
      !url.search &&
      !url.hash
    );
  }, 'Must be an HTTP loopback URL without a path or credentials');

const serverEnvSchema = z.object({
  NODE_ENV: z.preprocess(
    blankToUndefined,
    z.enum(['development', 'test', 'production']).default('development'),
  ),
  APP_URL: z.preprocess(blankToUndefined, z.url().optional()),
  OCR_SERVICE_URL: optionalLocalOcrUrl,
  DEV_MODE: z.enum(['true', 'false']).default('false'),
  PB_OCR_RAW_LOG: z.enum(['true', 'false']).default('false'),
  PB_OCR_MODEL: z.enum(['tesseract', 'rapidocr']).default('tesseract'),
  PB_OCR_MODE: z.enum(['auto', 'service', 'tesseract']).default('auto'),
  PB_OCR_FORCE: z.enum(['true', 'false']).default('false'),
  MONGODB_URI: z.preprocess(
    blankToUndefined,
    z
      .string()
      .regex(/^mongodb(\+srv)?:\/\//, 'Must start with mongodb:// or mongodb+srv://')
      .optional(),
  ),
  MONGODB_DB_NAME: z.preprocess(
    blankToUndefined,
    z.string().regex(/^[A-Za-z0-9_-]{1,64}$/).default('wellnest'),
  ),
  AUTH_SECRET: z.preprocess(
    blankToUndefined,
    z.string().min(32, 'Must be at least 32 characters').optional(),
  ),
  SESSION_MAX_AGE_MINUTES: z.preprocess(
    blankToUndefined,
    z.coerce.number().int().min(1).max(129_600).default(5),
  ),
  STORAGE_DRIVER: z.preprocess(blankToUndefined, z.enum(['local']).default('local')),
  LOCAL_STORAGE_PATH: z.preprocess(blankToUndefined, z.string().min(1).default('./storage')),
  AI_PROVIDER: optionalText,
  AI_API_KEY: optionalText,
  AI_MODEL: optionalText,
});

export type ServerEnv = z.infer<typeof serverEnvSchema>;

export class EnvironmentConfigurationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'EnvironmentConfigurationError';
  }
}

let cachedEnv: ServerEnv | undefined;

/**
 * The only module that reads process.env for server configuration.
 * Error messages name the variables that failed validation, never their values.
 */
export function getServerEnv(): ServerEnv {
  if (cachedEnv) return cachedEnv;

  const result = serverEnvSchema.safeParse(process.env);
  if (!result.success) {
    const fields = [...new Set(result.error.issues.map((issue) => issue.path.join('.') || 'environment'))];
    throw new EnvironmentConfigurationError(
      `Invalid server environment variables: ${fields.join(', ')}. Values are hidden on purpose. See docs/ENVIRONMENT_SETUP.md.`,
    );
  }

  cachedEnv = result.data;
  return cachedEnv;
}

export type SetupStatus = {
  nodeEnv: ServerEnv['NODE_ENV'];
  databaseConfigured: boolean;
  authSecretConfigured: boolean;
  storageDriver: ServerEnv['STORAGE_DRIVER'];
};

export function getSetupStatus(): SetupStatus {
  const env = getServerEnv();
  return {
    nodeEnv: env.NODE_ENV,
    databaseConfigured: env.MONGODB_URI !== undefined,
    authSecretConfigured: env.AUTH_SECRET !== undefined,
    storageDriver: env.STORAGE_DRIVER,
  };
}

export function getLocalOcrServiceUrl(): string | undefined {
  const env = getServerEnv();
  return env.OCR_SERVICE_URL ?? (env.NODE_ENV === 'development' ? 'http://127.0.0.1:8000' : undefined);
}

export function getPbDevOcr(host: string | null) {
  const env = getServerEnv();
  if (env.NODE_ENV !== 'development' || env.DEV_MODE !== 'true' ||
      !host || !/^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/i.test(host)) return undefined;
  return { mode: env.PB_OCR_MODE, force: env.PB_OCR_FORCE === 'true' };
}
