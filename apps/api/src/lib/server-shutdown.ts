// Socket.io owns closing the HTTP server. Wait for cleanup before closing media.
export function createServerShutdown(cleanup: { stop(): Promise<void> }, sockets: { stop(): Promise<void> }, listener: () => { stop(): Promise<void> } | undefined, closeMedia: () => Promise<void>) {
  let closing: Promise<void> | undefined;
  return () => closing ??= Promise.all([cleanup.stop(), listener()?.stop(), sockets.stop()]).then(() => closeMedia());
}
