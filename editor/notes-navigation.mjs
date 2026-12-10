const timeoutError = () => new Error("The notes sidebar did not become ready. Your editor is kept open.");

function within(promise, milliseconds) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(timeoutError()), milliseconds);
    Promise.resolve(promise).then(value => { clearTimeout(timer); resolve(value); },
      error => { clearTimeout(timer); reject(error); });
  });
}

export async function returnToSidebar({ tab, prepare, openPanel, activate, closeTab, timeoutMs = 10_000 }) {
  if (!Number.isInteger(tab?.id) || !Number.isInteger(tab?.windowId)) {
    throw new Error("Couldn't identify this editor tab. Your editor is kept open.");
  }
  const { id, windowId } = tab;
  // Start in the original click, before persistence can consume activation.
  const opening = Promise.resolve(openPanel({ windowId }))
    .then(() => null, error => error);
  const payload = await prepare();
  const error = await within(opening, timeoutMs);
  if (error) throw error;
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    let response;
    try {
      response = await within(activate({ type: "ACTIVATE_NOTES", windowId, ...payload }),
        Math.max(1, deadline - Date.now()));
    } catch (error) {
      if (Date.now() >= deadline) throw error;
    }
    if (response?.ok) {
      await closeTab(id);
      return;
    }
    if (response?.error) throw new Error(response.error);
    await new Promise(resolve => setTimeout(resolve, 50));
  }
  throw timeoutError();
}
