(() => {
  const toLocalDateTimeValue = (date = new Date()) => {
    const pad = (num) => String(num).padStart(2, "0");
    const year = date.getFullYear();
    const month = pad(date.getMonth() + 1);
    const day = pad(date.getDate());
    const hours = pad(date.getHours());
    const minutes = pad(date.getMinutes());
    return `${year}-${month}-${day}T${hours}:${minutes}`;
  };

  const formatDateTime = (date) =>
    new Intl.DateTimeFormat(undefined, {
      year: "numeric",
      month: "short",
      day: "numeric",
      hour: "numeric",
      minute: "2-digit",
    }).format(date);

  const sanitizeMeetingName = (name) => name.trim() || "Untitled note";

  const slugify = (value) =>
    value
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/(^-|-$)+/g, "")
      .slice(0, 48) || "note";

  const FILENAME_DATETIME_REGEX = /^(\d{4}-\d{2}-\d{2})T(\d{2}):(\d{2})$/;

  const toSafeFilenameText = (value, fallback = "Untitled note") => {
    const base = typeof value === "string" ? value.trim() : "";
    const withFallback = base || fallback;
    return (
      withFallback
        .replace(/[\\/:*?"<>|]/g, " ")
        .replace(/\s+/g, " ")
        .trim() || fallback
    );
  };

  const buildFilename = ({ meetingName, meetingDate }) => {
    const dateValue = meetingDate || toLocalDateTimeValue();
    const matched = FILENAME_DATETIME_REGEX.exec(dateValue);
    const fallback = toLocalDateTimeValue();
    const fallbackMatched = FILENAME_DATETIME_REGEX.exec(fallback);
    const datePart = matched?.[1] || fallbackMatched?.[1] || "0000-00-00";
    const hourPart = matched?.[2] || fallbackMatched?.[2] || "00";
    const minutePart = matched?.[3] || fallbackMatched?.[3] || "00";
    const safeTitle = toSafeFilenameText(sanitizeMeetingName(meetingName || ""));
    return `${datePart} - h${hourPart}:${minutePart} - ${safeTitle}.md`;
  };

  const getActiveTab = () =>
    new Promise((resolve) => {
      if (typeof chrome === "undefined" || !chrome?.tabs) {
        resolve(null);
        return;
      }
      chrome.tabs.query({ active: true, lastFocusedWindow: true }, (tabs) => {
        if (chrome.runtime.lastError) {
          resolve(null);
          return;
        }
        if (tabs && tabs.length) {
          resolve(tabs[0]);
          return;
        }
        chrome.tabs.query({ active: true }, (fallbackTabs) => {
          if (chrome.runtime.lastError) {
            resolve(null);
            return;
          }
          resolve(fallbackTabs && fallbackTabs.length ? fallbackTabs[0] : null);
        });
      });
    });

  const normalizeUrl = (value) => {
    if (!value) return null;
    const trimmed = value.trim();
    if (!trimmed) return null;
    if (/^(chrome|chrome-extension|edge|about|file|view-source):/i.test(trimmed)) {
      return null;
    }
    if (/^mailto:/i.test(trimmed)) return trimmed;
    try {
      const parsed = new URL(trimmed);
      if (["http:", "https:"].includes(parsed.protocol)) {
        return parsed.toString();
      }
      return null;
    } catch (error) {
      // fall through
    }

    try {
      if (trimmed.includes("://")) return null;
      const parsed = new URL(`https://${trimmed}`);
      return parsed.toString();
    } catch (error) {
      return null;
    }
  };

  const SUPPORTED_IMAGE_TYPES = new Map([
    ["image/png", "png"],
    ["image/jpeg", "jpg"],
    ["image/gif", "gif"],
    ["image/webp", "webp"],
    ["image/avif", "avif"],
  ]);

  const SUPPORTED_IMAGE_EXTENSIONS = new Set([
    "png",
    "jpg",
    "jpeg",
    "gif",
    "webp",
    "avif",
  ]);

  const getImageExtensionFromUrl = (value) => {
    try {
      const parsed = new URL(value);
      const extension = parsed.pathname.split(".").pop()?.toLowerCase() || "";
      return SUPPORTED_IMAGE_EXTENSIONS.has(extension) ? extension : "";
    } catch (error) {
      return "";
    }
  };

  const getImageExtension = (src, fallbackType = "") => {
    const dataMatch = /^data:(image\/[a-z0-9.+-]+);base64,/i.exec(src || "");
    const dataType = dataMatch?.[1]?.toLowerCase() || "";
    if (SUPPORTED_IMAGE_TYPES.has(dataType)) {
      return SUPPORTED_IMAGE_TYPES.get(dataType);
    }
    const normalizedFallbackType = String(fallbackType || "").toLowerCase();
    if (SUPPORTED_IMAGE_TYPES.has(normalizedFallbackType)) {
      return SUPPORTED_IMAGE_TYPES.get(normalizedFallbackType);
    }
    return getImageExtensionFromUrl(src) || "png";
  };

  const buildLibraryEntry = ({ data, existing = null, id, now = Date.now() }) => ({
    ...(existing || {}),
    id,
    title: sanitizeMeetingName(data?.meetingName || ""),
    meetingDate: data?.meetingDate || "",
    notes: data?.notes || "",
    pageHistory: Array.isArray(data?.pageHistory) ? data.pageHistory : [],
    createdAt: Number.isFinite(existing?.createdAt) ? existing.createdAt : now,
    updatedAt: now,
    pinned: Boolean(existing?.pinned),
  });

  const normalizeImageSrc = (value) => {
    if (!value) return null;
    const trimmed = String(value).trim();
    if (!trimmed) return null;
    const dataMatch = /^data:(image\/[a-z0-9.+-]+);base64,[a-z0-9+/=\s]+$/i.exec(trimmed);
    if (dataMatch) {
      const mimeType = dataMatch[1].toLowerCase();
      return SUPPORTED_IMAGE_TYPES.has(mimeType) ? trimmed.replace(/\s/g, "") : null;
    }
    const normalized = normalizeUrl(trimmed);
    if (!normalized) return null;
    return normalized;
  };

  const api = {
    toLocalDateTimeValue,
    formatDateTime,
    sanitizeMeetingName,
    slugify,
    buildFilename,
    normalizeUrl,
    normalizeImageSrc,
    SUPPORTED_IMAGE_TYPES,
    getImageExtensionFromUrl,
    getImageExtension,
    buildLibraryEntry,
    getActiveTab,
  };

  if (typeof window !== "undefined") {
    window.NoteUtils = api;
  }

  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }
})();
