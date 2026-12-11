// One protocol for the local writing model: { id, command, payload } in,
// { id, progress } / { id, result } / { id, error } out. Extension pages reach
// the shared model in the offscreen document over a runtime port (ADR-0030);
// tests can still pass a workerFactory to talk to a worker directly.
export const WRITING_PORT = "jotit-writing";
const STOPPED = "Local model stopped. Your text is unchanged.";

function workerTransport(workerFactory) {
  const worker = workerFactory();
  return {
    send: message => worker.postMessage(message),
    listen(onMessage, onFailure) {
      worker.addEventListener("message", ({ data }) => onMessage(data));
      worker.addEventListener("error", onFailure);
      worker.addEventListener("messageerror", onFailure);
    },
    // Terminating the worker is what stops a running generation.
    stop: () => worker.terminate(),
  };
}

function hostTransport(runtime = globalThis.chrome?.runtime) {
  let port, listeners, queue = [], ready = null, closed = false;
  const connect = () => {
    port = runtime.connect({ name: WRITING_PORT });
    port.onMessage.addListener(data => listeners?.onMessage(data));
    port.onDisconnect.addListener(() => {
      port = null;
      if (!closed) listeners?.onFailure();
    });
    for (const message of queue.splice(0)) port.postMessage(message);
  };
  // The service worker creates the offscreen document on demand.
  ready = new Promise((resolve, reject) => runtime.sendMessage(
    { type: "WRITING_HOST_ENSURE" }, response => {
      const error = runtime.lastError?.message ||
        (!response?.ok && (response?.error || "The local writing model is not available."));
      if (error) reject(new Error(error));
      else resolve();
    }
  )).then(() => {
    if (!closed) connect();
  }, error => {
    if (!closed) listeners?.onFailure(error);
  });
  return {
    send(message) {
      if (port) port.postMessage(message);
      else queue.push(message);
    },
    listen(onMessage, onFailure) {
      listeners = { onMessage, onFailure };
    },
    stop() {
      // Ask the host to terminate the shared worker, then drop this port.
      const message = { id: 0, command: "stop" };
      if (port) port.postMessage(message);
      else queue.push(message);
      void ready.then(() => {
        closed = true;
        port?.disconnect();
        port = null;
      });
    },
  };
}

export function createWritingClient({ workerFactory, runtime } = {}) {
  let transport, sequence = 0;
  const pending = new Map();
  const rejectAll = message => {
    for (const { reject, timer } of pending.values()) {
      clearTimeout(timer);
      reject(new Error(message));
    }
    pending.clear();
  };

  function drop(error) {
    transport = null;
    rejectAll(error?.message || STOPPED);
  }

  function stop() {
    const current = transport;
    transport = null;
    current?.stop();
    rejectAll(STOPPED);
  }

  function ensureTransport() {
    if (transport) return transport;
    const current = workerFactory ? workerTransport(workerFactory) : hostTransport(runtime);
    transport = current;
    current.listen(data => {
      if (transport !== current) return;
      const request = pending.get(data?.id);
      if (!request) return;
      if (data.progress) {
        request.progress?.(data.progress);
        return;
      }
      pending.delete(data.id);
      clearTimeout(request.timer);
      if (data.error) request.reject(new Error(data.error));
      else request.resolve(data.result);
    }, error => {
      if (transport === current) drop(error);
    });
    return current;
  }

  return {
    stop,
    request(command, payload = {}, progress) {
      return new Promise((resolve, reject) => {
        const id = ++sequence;
        const timer = setTimeout(stop, command === "load" ? 20 * 60_000 : 120_000);
        pending.set(id, { resolve, reject, progress, timer });
        try {
          ensureTransport().send({ id, command, payload });
        } catch (error) {
          pending.delete(id);
          clearTimeout(timer);
          reject(error);
        }
      });
    },
  };
}
