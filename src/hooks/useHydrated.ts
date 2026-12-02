import { useSyncExternalStore } from "react";

const noop = () => () => {};

/**
 * False on the server and during the first client render, true once the page is interactive.
 * Forms use it to keep the submit button off until their handler exists: a click before that would
 * make the browser submit the form natively (and a GET form would put the password in the address).
 */
export function useHydrated(): boolean {
  return useSyncExternalStore(noop, () => true, () => false);
}
