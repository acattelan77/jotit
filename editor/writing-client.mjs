export function createWritingClient({ workerFactory = () => new Worker("./editor/dist/writing-worker.js", { type: "module" }) } = {}) {
  let worker, sequence = 0;
  const pending = new Map();
  function stop() {
    worker?.terminate(); worker = null;
    for (const { reject, timer } of pending.values()) { clearTimeout(timer); reject(new Error("Local model stopped. Your text is unchanged.")); }
    pending.clear();
  }
  function ensureWorker() {
    if (worker) return worker;
    worker = workerFactory();
    worker.addEventListener("message", ({ data }) => {
      const request = pending.get(data.id);
      if (!request) return;
      if (data.progress) { request.progress?.(data.progress); return; }
      pending.delete(data.id); clearTimeout(request.timer);
      if (data.error) request.reject(new Error(data.error)); else request.resolve(data.result);
    });
    worker.addEventListener("error", stop);
    worker.addEventListener("messageerror", stop);
    return worker;
  }
  return { stop, request(command, payload = {}, progress) {
    return new Promise((resolve, reject) => {
      const id = ++sequence;
      const timer = setTimeout(stop, command === "load" ? 20 * 60_000 : 120_000);
      pending.set(id, { resolve, reject, progress, timer });
      try { ensureWorker().postMessage({ id, command, payload }); }
      catch (error) { pending.delete(id); clearTimeout(timer); reject(error); }
    });
  } };
}
