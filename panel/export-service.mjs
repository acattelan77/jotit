import { toLocalDateTimeParts } from "./date-time.mjs";

/** Builds deterministic note packages and performs low-level local writes. */
export const createExportService = ({
  noteUtils,
  normalizePageHistory,
  chromeApi = chrome,
  fetchImpl = fetch,
  urlApi = URL,
  BlobCtor = Blob,
  decodeBase64 = atob,
  maxImageBytes = 20 * 1024 * 1024,
  locks = globalThis.navigator?.locks,
}) => {
  const {
    slugify,
    buildFilename,
    normalizeImageSrc,
    getImageExtension,
    sanitizeMeetingName,
    SUPPORTED_IMAGE_TYPES,
  } = noteUtils;

  const toAttachmentSafeName = (value, fallback = "image") =>
    slugify(value || fallback).replace(/^-+|-+$/g, "") || fallback;

  const dataUrlToBlob = (dataUrl) => {
    const match = /^data:(image\/[a-z0-9.+-]+);base64,([a-z0-9+/=]+)$/i.exec(
      dataUrl || ""
    );
    if (!match) throw new Error("Unsupported image data.");
    const mimeType = match[1].toLowerCase();
    if (!SUPPORTED_IMAGE_TYPES.has(mimeType)) {
      throw new Error("Unsupported image type.");
    }
    const binary = decodeBase64(match[2]);
    const bytes = new Uint8Array(binary.length);
    for (let index = 0; index < binary.length; index += 1) {
      bytes[index] = binary.charCodeAt(index);
    }
    return new BlobCtor([bytes], { type: mimeType });
  };

  const fetchRemoteAttachmentBlob = async (url) => {
    const safeUrl = normalizeImageSrc(url);
    if (!safeUrl || /^data:/i.test(safeUrl)) {
      throw new Error("Unsupported image URL.");
    }
    let response;
    try {
      response = await fetchImpl(safeUrl, {
        credentials: "omit",
        referrerPolicy: "no-referrer",
      });
    } catch (error) {
      // Without optional page access (ADR-0026) most hosts refuse a
      // cross-origin read; the caller keeps the web link instead.
      throw Object.assign(new Error("Image is not reachable."), {
        unreachable: true,
        cause: error,
      });
    }
    if (!response.ok) {
      throw Object.assign(
        new Error(`Image download failed (${response.status}).`),
        { unreachable: true }
      );
    }
    const contentLength = Number(response.headers.get("content-length") || 0);
    if (contentLength > maxImageBytes) {
      throw new Error("Image is too large to export.");
    }
    const contentType = (response.headers.get("content-type") || "")
      .split(";")[0]
      .trim()
      .toLowerCase();
    if (!SUPPORTED_IMAGE_TYPES.has(contentType)) {
      throw new Error("Downloaded file is not a supported image.");
    }

    if (response.body?.getReader) {
      const reader = response.body.getReader();
      const chunks = [];
      let receivedBytes = 0;
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        receivedBytes += value.byteLength;
        if (receivedBytes > maxImageBytes) {
          await reader.cancel();
          throw new Error("Image is too large to export.");
        }
        chunks.push(value);
      }
      return new BlobCtor(chunks, { type: contentType });
    }

    const blob = await response.blob();
    if (blob.size <= maxImageBytes) return blob;
    throw new Error("Image is too large to export.");
  };

  const buildObsidianImageExport = async (markdown, noteFilename) => {
    const noteBase = toAttachmentSafeName(
      noteFilename.replace(/\.md$/i, ""),
      "note"
    );
    const attachments = [];
    const remoteBlobCache = new Map();
    let remoteImagesKept = 0;
    const imageRegex = /!\[([^\]]*)\]\(([^)\s]+)\)/g;
    let output = "";
    let lastIndex = 0;
    let match;

    while ((match = imageRegex.exec(markdown))) {
      const [fullMatch, rawAlt, rawSrc] = match;
      const src = normalizeImageSrc(rawSrc);
      if (!src) continue;
      output += markdown.slice(lastIndex, match.index);
      lastIndex = match.index + fullMatch.length;

      let blob;
      if (/^data:/i.test(src)) {
        blob = dataUrlToBlob(src);
        if (blob.size > maxImageBytes) {
          throw new Error("Image is too large to export.");
        }
      } else {
        blob = remoteBlobCache.get(src);
        if (blob === null) {
          output += fullMatch;
          remoteImagesKept += 1;
          continue;
        }
        if (!blob) {
          try {
            blob = await fetchRemoteAttachmentBlob(src);
          } catch (error) {
            if (!error?.unreachable) throw error;
            remoteBlobCache.set(src, null);
            output += fullMatch;
            remoteImagesKept += 1;
            continue;
          }
          remoteBlobCache.set(src, blob);
        }
      }

      const extension = getImageExtension(src, blob.type);
      const filename = `${noteBase}-image-${attachments.length + 1}.${extension}`;
      const relativePath = `attachments/${filename}`;
      const alt = rawAlt?.trim() || "Image";
      output += `![${alt.replace(/[\[\]\n\r]/g, " ")}](${relativePath})`;
      attachments.push({ path: relativePath, blob });
    }
    output += markdown.slice(lastIndex);
    return { markdown: output, attachments, remoteImagesKept };
  };

  const toYamlString = (value) => JSON.stringify(String(value || ""));
  const toYamlLinkListItem = (title, url) => {
    const safeTitle =
      String(title || url || "")
        .replace(/[\[\]\r\n]/g, " ")
        .trim() || url;
    return toYamlString(`[${safeTitle}](${url})`);
  };

  const buildYamlFrontmatter = ({ title, meetingDate, pageHistory }) => {
    const { date, time, datetime } = toLocalDateTimeParts(meetingDate);
    const pages = normalizePageHistory(pageHistory).map((entry) => ({
      title: entry.title,
      url: entry.url,
    }));
    const lines = [
      "---",
      `title: ${toYamlString(title)}`,
      `date: ${date}`,
      `time: ${toYamlString(time)}`,
      `datetime: ${toYamlString(datetime)}`,
    ];
    if (pages.length) {
      lines.push("pages_visited:");
      pages.forEach((page) => {
        lines.push(`  - ${toYamlLinkListItem(page.title, page.url)}`);
      });
    } else {
      lines.push("pages_visited: []");
    }
    lines.push("---");
    return lines.join("\n");
  };

  const buildMarkdown = ({ meetingName, meetingDate, notes, pageHistory }) => {
    const title = sanitizeMeetingName(meetingName);
    const body = notes && !notes.endsWith("\n") ? `${notes}\n` : notes;
    return `${buildYamlFrontmatter({
      title,
      meetingDate,
      pageHistory,
    })}\n\n# ${title}\n\n${body}`;
  };

  const toDownloadFilename = (value) => {
    const fallbackName = "note.md";
    const sanitized = (typeof value === "string" ? value : fallbackName)
      .replace(/[\\/:*?"<>|]/g, "-")
      .replace(/\s+/g, " ")
      .trim();
    if (!sanitized) return fallbackName;
    return /\.md$/i.test(sanitized) ? sanitized : `${sanitized}.md`;
  };

  const prepareNoteExport = async (data, { forceFolder = false } = {}) => {
    const downloadFilename = toDownloadFilename(buildFilename(data));
    const exportData = await buildObsidianImageExport(
      buildMarkdown(data),
      downloadFilename
    );
    const hasAttachments = exportData.attachments.length > 0;
    const exportRoot =
      hasAttachments || forceFolder
        ? toAttachmentSafeName(
            downloadFilename.replace(/\.md$/i, ""),
            "jot-it-note"
          )
        : "";
    return {
      downloadFilename,
      exportData,
      hasAttachments,
      exportRoot,
      noteDownloadFilename: exportRoot
        ? `${exportRoot}/${downloadFilename}`
        : downloadFilename,
    };
  };

  const downloadBlob = (
    blob,
    filename,
    { saveAs = false, conflictAction = "uniquify" } = {}
  ) =>
    new Promise((resolve, reject) => {
      const url = urlApi.createObjectURL(blob);
      chromeApi.downloads.download(
        { url, filename, saveAs, conflictAction },
        (downloadId) => {
          urlApi.revokeObjectURL(url);
          const error = chromeApi.runtime.lastError;
          if (error || !downloadId) {
            reject(error || new Error("Download did not start."));
            return;
          }
          resolve(downloadId);
        }
      );
    });

  const downloadMarkdown = (
    markdown,
    filename,
    { saveAs, conflictAction, mimeType = "text/markdown" }
  ) =>
    downloadBlob(new BlobCtor([markdown], { type: mimeType }), filename, {
      saveAs,
      conflictAction,
    });

  const rewriteAttachmentPaths = (markdown, paths) => markdown.replace(
    /!\[([^\]]*)\]\(([^)\s]+)\)/g,
    (original, alt, src) => paths.has(src)
      ? `![${alt}](${encodeURI(paths.get(src)).replaceAll("(", "%28").replaceAll(")", "%29")})` : original
  );

  const completedDownloadFilename = async (id) => {
    // Chrome chooses the final filename, including any collision suffix. Do
    // not publish Markdown until its attachments have completed at those paths.
    const deadline = Date.now() + 30_000;
    while (Date.now() < deadline) {
      const item = await new Promise((resolve, reject) => {
        chromeApi.downloads.search({ id }, items => {
          const error = chromeApi.runtime.lastError;
          if (error) reject(error);
          else resolve(items?.[0]);
        });
      });
      if (!item || item.state === "interrupted") throw new Error("Image download failed. No Markdown file was exported.");
      if (item.state === "complete" && item.filename) return item.filename.replaceAll("\\", "/").split("/").pop();
      await new Promise(resolve => setTimeout(resolve, 100));
    }
    throw new Error("Image download has not completed. No Markdown file was exported; try again after checking Downloads.");
  };

  const downloadImageAttachments = async (attachments, exportRoot = "") => {
    const paths = new Map();
    for (const attachment of attachments) {
      const id = await downloadBlob(
        attachment.blob,
        exportRoot ? `${exportRoot}/${attachment.path}` : attachment.path,
        { saveAs: false, conflictAction: "uniquify" }
      );
      paths.set(attachment.path, `attachments/${await completedDownloadFilename(id)}`);
    }
    return paths;
  };

  const downloadNote = async (prepared, options) => {
    const { exportData, exportRoot, noteDownloadFilename } = prepared;
    const paths = await downloadImageAttachments(exportData.attachments, exportRoot);
    return downloadMarkdown(rewriteAttachmentPaths(exportData.markdown, paths), noteDownloadFilename, options);
  };

  const writeBlobFile = async (directoryHandle, filename, blob) => {
    const fileHandle = await directoryHandle.getFileHandle(filename, {
      create: true,
    });
    const writable = await fileHandle.createWritable();
    try {
      await writable.write(blob);
      await writable.close();
    } catch (error) {
      await writable.abort().catch(() => {});
      throw error;
    }
  };

  const writeTextFile = (directoryHandle, filename, text, mimeType) =>
    writeBlobFile(
      directoryHandle,
      filename,
      new BlobCtor([text], { type: mimeType })
    );

  const writeAttachmentsToDirectory = async (directoryHandle, attachments) => {
    const paths = new Map();
    if (!attachments.length) return paths;
    const attachmentsDirectory = await directoryHandle.getDirectoryHandle(
      "attachments",
      { create: true }
    );
    for (const attachment of attachments) {
      const basename = attachment.path.split("/").pop();
      if (basename) {
        const filename = await toAvailableFilename(attachmentsDirectory, basename);
        await writeBlobFile(attachmentsDirectory, filename, attachment.blob);
        paths.set(attachment.path, `attachments/${filename}`);
      }
    }
    return paths;
  };

  const fileExists = async (directoryHandle, filename) => {
    try {
      await directoryHandle.getFileHandle(filename);
      return true;
    } catch (error) {
      if (error?.name === "NotFoundError") return false;
      if (error?.name === "TypeMismatchError") return true;
      throw error;
    }
  };

  // Mirrors chrome.downloads' "uniquify": "note.md" -> "note (1).md".
  const toAvailableFilename = async (directoryHandle, filename) => {
    if (!(await fileExists(directoryHandle, filename))) return filename;
    const match = /^(.*?)(\.[^.]*)?$/.exec(filename);
    const base = match[1];
    const extension = match[2] || "";
    for (let index = 1; index < 1000; index += 1) {
      const candidate = `${base} (${index})${extension}`;
      if (!(await fileExists(directoryHandle, candidate))) return candidate;
    }
    throw new Error("Couldn't find a free filename.");
  };

  // Writes a prepared note package with the same layout Save uses in
  // Downloads: a bare .md, or <exportRoot>/<file>.md + attachments/ when
  // the note has images. Both Markdown and attachments get unused filenames.
  const writeNoteToDirectory = async (
    directoryHandle,
    { downloadFilename, exportData, exportRoot },
    { useSubfolder = true } = {}
  ) => {
    const write = async () => {
      const targetDirectory = exportRoot && useSubfolder
        ? await directoryHandle.getDirectoryHandle(exportRoot, { create: true })
        : directoryHandle;
      const filename = await toAvailableFilename(targetDirectory, downloadFilename);
      const paths = await writeAttachmentsToDirectory(targetDirectory, exportData.attachments);
      await writeTextFile(targetDirectory, filename, rewriteAttachmentPaths(exportData.markdown, paths), "text/markdown");
      return exportRoot && useSubfolder ? `${exportRoot}/${filename}` : filename;
    };
    // Serialize this extension's directory exports across panels so two saves
    // cannot both select an unused name before either creates the file.
    return locks ? locks.request("jotit-note-export", write) : write();
  };

  return {
    buildMarkdown,
    buildObsidianImageExport,
    buildYamlFrontmatter,
    downloadImageAttachments,
    downloadMarkdown,
    downloadNote,
    prepareNoteExport,
    writeAttachmentsToDirectory,
    writeNoteToDirectory,
    writeTextFile,
  };
};
