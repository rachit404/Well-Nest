import { z } from 'zod';

export const page = z.enum(['/', '/pb', '/settings', '/finances', '/tasks', '/wardrobe', '/login', '/signup', '/access-denied', 'other']);
export const endpoint = z.enum(['/api/logs', '/api/preferences', '/api/export', '/api/pb/export', '/api/pb/import',
  '/api/pb/review', '/api/pb/ocr', '/api/pb/ocr/eng.traineddata.gz', '/api/wardrobe/photos/[key]']);
export const action = z.enum(['button', 'submit', 'link', 'toggle', 'menu', 'review.open', 'review.save', 'review.export', 'upload']);
const route = page;
export const activity = z.discriminatedUnion('event', [
  z.strictObject({ route, event: z.literal('session'), device: z.enum(['mobile','tablet','desktop']),
    browser: z.enum(['Edge','Firefox','Chrome','Safari','Other']), os: z.enum(['Android','iOS','Windows','Mac','Linux','Other']),
    locale: z.string().regex(/^[a-z]{2,3}(-[A-Z]{2})?$/) }),
  z.strictObject({ route, event: z.literal('location'), lat: z.int().min(-90).max(90), lon: z.int().min(-180).max(180) }),
  z.strictObject({ route, event: z.literal('navigation') }),
  z.strictObject({ route, event: z.literal('activation'), action, input: z.enum(['pointer','keyboard']) }),
  z.strictObject({ route, event: z.enum(['error','rejection']) }),
]);
export type Activity = z.infer<typeof activity>;
export const batch = z.array(activity).min(1).max(20);

export const codes = z.enum(['INVALID_INPUT','UNAUTHENTICATED','FORBIDDEN','NOT_FOUND','CONFLICT','TOO_LARGE',
  'RATE_LIMIT','UNAVAILABLE','TIMEOUT','INTERNAL','CANCELLED']);
export const operation = z.strictObject({
  event: z.enum(['api','action','dependency','warning','render','proxy']),
  route: z.union([endpoint, page]),
  method: z.enum(['GET','POST','HEAD','ACTION']).optional(),
  dependency: z.enum(['ocr','mongodb','photo']).optional(),
  status: z.int().min(100).max(599),
  durationMs: z.int().nonnegative(),
  outcome: z.enum(['success','redirect','rejected','failed']),
  code: codes.optional(),
});
export type Operation = z.infer<typeof operation>;
export type Route = Operation['route'];
