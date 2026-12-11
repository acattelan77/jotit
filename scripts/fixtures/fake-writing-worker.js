// Deterministic stand-in for editor/dist/writing-worker.js in browser checks.
// It speaks the same protocol, so the offscreen host, ports and review UI run
// unchanged. Tests steer it with "__fake_set" and read it with "__fake_get".
const fake = { cached: false, ready: false, output: "Corrected English text.", hold: false, fail: false, commands: [] };
self.onmessage = ({ data: { id, command, payload } }) => {
  if (command === "__fake_set") { Object.assign(fake, payload); self.postMessage({ id, result: { ...fake } }); return; }
  if (command === "__fake_get") { self.postMessage({ id, result: { ...fake } }); return; }
  fake.commands.push({ command, payload });
  if (fake.hold && command === "generate") return;
  setTimeout(() => {
    let result;
    if (command === "status") result = { cached: fake.cached, ready: fake.ready };
    else if (command === "load") { fake.cached = true; fake.ready = true; result = { ready: true, cached: true }; }
    else if (command === "remove") { fake.cached = false; fake.ready = false; result = { ready: false, cached: false }; }
    else result = { text: fake.output, elapsedMs: 1200 };
    self.postMessage(fake.fail ? { id, error: "Model failed. Text preserved." } : { id, result });
  }, 20);
};
