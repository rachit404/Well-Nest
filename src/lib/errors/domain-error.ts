/**
 * An expected failure whose message is safe to show to the user.
 * Anything that is not a DomainError is logged and replaced with a generic message.
 */
export class DomainError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'DomainError';
  }
}
