import { scanFolder } from "./folder-files.mjs";

self.onmessage = async event => {
  try { self.postMessage({ type: "done", ...await scanFolder(event.data, value => self.postMessage(value)) }); }
  catch (error) { self.postMessage({ type: "error", message: error.message }); }
};
