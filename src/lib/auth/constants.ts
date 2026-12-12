export const SESSION_COOKIE = 'wellnest-session';
export const LOGIN_PATH = '/login';
export const SIGNUP_PATH = '/signup';
export const ACCESS_DENIED_PATH = '/access-denied';
export const PUBLIC_AUTH_PATHS = [LOGIN_PATH, SIGNUP_PATH, ACCESS_DENIED_PATH] as const;
