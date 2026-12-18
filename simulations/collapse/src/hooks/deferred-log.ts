import { useLogEvent } from "@concord-consortium/mass-sims-shared";

/** How long keyboard selection must stay on one row before its log event is sent. */
export const KEYBOARD_LOG_DELAY = 1000;

/**
 * The one log event that waits, if any. Arrowing through the rows selects each row in turn, which
 * would send many events each second. So a keyboard selection waits, and each new one replaces the
 * one that waits. Only the row where the student stops is logged.
 *
 * It is kept in the module, not in a component, because the data table and each Compare Trials
 * column are separate components, and the order of events must hold across all of them.
 */
let pending: { name: string; timer: ReturnType<typeof setTimeout>; send: () => void } | null = null;

/**
 * Sends `send` after `KEYBOARD_LOG_DELAY`, unless another call for the same `name` comes first and
 * replaces it. A call for a different `name` sends the waiting event at once, so no event is lost.
 */
export function logLater(name: string, send: () => void) {
  if (pending && pending.name !== name) flushLog();
  if (pending) clearTimeout(pending.timer);
  const timer = setTimeout(() => {
    pending = null;
    send();
  }, KEYBOARD_LOG_DELAY);
  pending = { name, timer, send };
}

/** Sends the waiting event now, if there is one. */
export function flushLog() {
  if (!pending) return;
  clearTimeout(pending.timer);
  const { send } = pending;
  pending = null;
  send();
}

/**
 * `useLogEvent`'s function, but it sends any waiting event first, so the events stay in the order
 * the student did things.
 */
export function useLogEventInOrder(): ReturnType<typeof useLogEvent> {
  const logEvent = useLogEvent();
  return (eventName, parameters) => {
    flushLog();
    logEvent(eventName, parameters);
  };
}
