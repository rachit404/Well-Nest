export type UserRecord = {
  id: string;
  username: string;
  passwordHash: string;
  timezone: string;
  createdAt: Date;
  updatedAt: Date;
};

export type SessionRecord = {
  /** HMAC of the session token. The raw token only ever lives in the browser cookie. */
  id: string;
  userId: string;
  createdAt: Date;
  expiresAt: Date;
};
