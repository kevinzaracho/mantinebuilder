/**
 * Logger that writes to console (Workers logs). Same level names as the Node server.
 * Every call takes a prefix string such as "[sign-in] message".
 */
export const logger = {
  debug: (...args: unknown[]): void => {
    console.debug(...args);
  },
  info: (...args: unknown[]): void => {
    console.info(...args);
  },
  warn: (...args: unknown[]): void => {
    console.warn(...args);
  },
  error: (...args: unknown[]): void => {
    console.error(...args);
  },
};
