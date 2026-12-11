/** Process one bounded batch at startup and then after each delay. */
export function createMediaCleanupWorker(options: {
  run: () => Promise<unknown>;
  onError?: () => void;
  intervalMs?: number;
  schedule?: (callback: () => void, delay: number) => ReturnType<typeof setTimeout>;
  cancel?: (timer: ReturnType<typeof setTimeout>) => void;
}) {
  const interval = options.intervalMs ?? 15 * 60_000;
  if (!Number.isSafeInteger(interval) || interval < 60_000) throw new Error("Invalid cleanup interval");
  const schedule = options.schedule ?? ((callback, delay) => setTimeout(callback, delay));
  const cancel = options.cancel ?? clearTimeout;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let active: Promise<void> | undefined;
  let started = false;
  let stopping = false;

  function launch() {
    if (stopping || active) return;
    timer = undefined;
    active = Promise.resolve().then(options.run).then(() => {}, () => { options.onError?.(); }).finally(() => {
      active = undefined;
      if (!stopping) {
        timer = schedule(launch, interval);
        timer?.unref?.();
      }
    });
  }
  return {
    start() { if (started || stopping) return; started = true; launch(); },
    async stop() { stopping = true; if (timer !== undefined) { cancel(timer); timer = undefined; } await active; },
  };
}
