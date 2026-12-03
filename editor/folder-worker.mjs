import { scanFolder, indexFolder } from "./folder-files.mjs";

self.onmessage = async event => {
  try { self.postMessage({ type: "done", ...await (event.data.action === "index" ? indexFolder(event.data, value => self.postMessage(value)) : scanFolder(event.data, value => self.postMessage(value))) }); }
  catch (error) { self.postMessage({ type: "error", message: error.message }); }
};
