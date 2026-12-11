const assert = require("node:assert/strict");
const { describe, it } = require("node:test");

const NoteUtils = require("../lib/note-utils.js");

describe("toLocalDateTimeValue", () => {
  it("returns a string matching YYYY-MM-DDTHH:MM", () => {
    const result = NoteUtils.toLocalDateTimeValue(new Date(2026, 6, 10, 14, 30));
    assert.match(result, /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/);
    assert.equal(result, "2026-07-10T14:30");
  });

  it("defaults to current date when no argument", () => {
    const result = NoteUtils.toLocalDateTimeValue();
    assert.match(result, /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/);
  });

  it("pads single-digit month/day/hour/minute", () => {
    const result = NoteUtils.toLocalDateTimeValue(new Date(2026, 0, 5, 3, 7));
    assert.equal(result, "2026-01-05T03:07");
  });
});

describe("formatDateTime", () => {
  it("formats a date as a human-readable string", () => {
    const result = NoteUtils.formatDateTime(new Date(2026, 6, 10, 14, 30));
    assert.match(result, /Jul/);
    assert.match(result, /2026/);
    assert.match(result, /10/);
    assert.match(result, /30/);
  });
});

describe("sanitizeMeetingName", () => {
  it("returns the trimmed input", () => {
    assert.equal(NoteUtils.sanitizeMeetingName("  My Meeting  "), "My Meeting");
  });

  it('returns "Untitled note" for empty/whitespace input', () => {
    assert.equal(NoteUtils.sanitizeMeetingName(""), "Untitled note");
    assert.equal(NoteUtils.sanitizeMeetingName("   "), "Untitled note");
  });
});

describe("slugify", () => {
  it("lowercases and replaces non-alphanumeric with hyphens", () => {
    assert.equal(NoteUtils.slugify("Hello World"), "hello-world");
  });

  it("collapses multiple separators into one", () => {
    assert.equal(NoteUtils.slugify("foo   bar___baz"), "foo-bar-baz");
  });

  it("strips leading/trailing hyphens", () => {
    assert.equal(NoteUtils.slugify("--hello--"), "hello");
  });

  it("truncates to 48 characters", () => {
    const long = "a".repeat(100);
    assert.equal(NoteUtils.slugify(long).length, 48);
  });

  it('falls back to "note" for entirely non-alphanumeric input', () => {
    assert.equal(NoteUtils.slugify("!!! ___ ???"), "note");
  });
});

describe("buildFilename", () => {
  it("builds a date-title filename", () => {
    const result = NoteUtils.buildFilename({
      meetingName: "Sprint Review",
      meetingDate: "2026-07-10T14:30",
    });
    assert.equal(result, "2026-07-10 - h14:30 - Sprint Review.md");
  });

  it("sanitizes unsafe filename characters", () => {
    const result = NoteUtils.buildFilename({
      meetingName: "Q1: Review? <Budget> | Plan",
      meetingDate: "2026-07-10T14:30",
    });
    assert.equal(
      result,
      "2026-07-10 - h14:30 - Q1 Review Budget Plan.md"
    );
  });

  it('uses "Untitled note" fallback for empty meeting name', () => {
    const result = NoteUtils.buildFilename({
      meetingName: "",
      meetingDate: "2026-07-10T14:30",
    });
    assert.equal(result, "2026-07-10 - h14:30 - Untitled note.md");
  });

  it("generates date from current time when no date provided", () => {
    const result = NoteUtils.buildFilename({ meetingName: "Test" });
    assert.match(result, /^\d{4}-\d{2}-\d{2} - h\d{2}:\d{2} - Test\.md$/);
  });
});

describe("normalizeUrl", () => {
  it("returns a valid https URL as-is", () => {
    assert.equal(
      NoteUtils.normalizeUrl("https://example.com/page"),
      "https://example.com/page"
    );
  });

  it("prepends https:// for bare hostnames", () => {
    assert.equal(
      NoteUtils.normalizeUrl("example.com"),
      "https://example.com/"
    );
  });

  it("accepts http:// protocol", () => {
    assert.equal(
      NoteUtils.normalizeUrl("http://example.com"),
      "http://example.com/"
    );
  });

  it("returns null for chrome:// URLs", () => {
    assert.equal(NoteUtils.normalizeUrl("chrome://extensions"), null);
  });

  it("returns null for chrome-extension:// URLs", () => {
    assert.equal(
      NoteUtils.normalizeUrl("chrome-extension://abc123/sidepanel.html"),
      null
    );
  });

  it("returns null for about: pages", () => {
    assert.equal(NoteUtils.normalizeUrl("about:blank"), null);
  });

  it("returns null for file:// URLs", () => {
    assert.equal(NoteUtils.normalizeUrl("file:///tmp/note.md"), null);
  });

  it("accepts mailto: links", () => {
    assert.equal(
      NoteUtils.normalizeUrl("mailto:test@example.com"),
      "mailto:test@example.com"
    );
  });

  it("returns null for empty/whitespace input", () => {
    assert.equal(NoteUtils.normalizeUrl(""), null);
    assert.equal(NoteUtils.normalizeUrl("   "), null);
  });

  it("returns null for null input", () => {
    assert.equal(NoteUtils.normalizeUrl(null), null);
  });

  it("handles URLs with query params and fragments", () => {
    assert.equal(
      NoteUtils.normalizeUrl("https://example.com/path?a=1&b=2#section"),
      "https://example.com/path?a=1&b=2#section"
    );
  });
});

describe("normalizeImageSrc", () => {
  it("accepts a valid data URI", () => {
    const dataUri = "data:image/png;base64,iVBORw0KGgo=";
    assert.equal(NoteUtils.normalizeImageSrc(dataUri), dataUri);
  });

  it("rejects unsupported image types", () => {
    assert.equal(
      NoteUtils.normalizeImageSrc("data:image/svg+xml;base64,PHN2Zw=="),
      null
    );
  });

  it("accepts a valid https image URL", () => {
    assert.equal(
      NoteUtils.normalizeImageSrc("https://example.com/photo.png"),
      "https://example.com/photo.png"
    );
  });

  it("returns null for empty input", () => {
    assert.equal(NoteUtils.normalizeImageSrc(""), null);
  });

  it("strips whitespace from data URIs", () => {
    const raw = "data:image/png;base64,iVBORw0KGgo=";
    const withSpace = "data:image/png;base64,iVBORw0KGgo=  ";
    assert.equal(NoteUtils.normalizeImageSrc(withSpace), raw);
  });
});

describe("image export metadata", () => {
  it("maps supported MIME types to canonical extensions", () => {
    assert.equal(NoteUtils.getImageExtension("anything", "image/jpeg"), "jpg");
    assert.equal(NoteUtils.getImageExtension("data:image/webp;base64,AAAA"), "webp");
  });

  it("uses a URL extension only when no supported MIME type is available", () => {
    assert.equal(
      NoteUtils.getImageExtension("https://example.com/photo.avif"),
      "avif"
    );
    assert.equal(
      NoteUtils.getImageExtension("https://example.com/photo.jpeg", "image/png"),
      "png"
    );
  });
});

describe("buildLibraryEntry", () => {
  it("preserves pin and creation metadata while updating note content", () => {
    const result = NoteUtils.buildLibraryEntry({
      id: "note-1",
      now: 200,
      existing: {
        id: "note-1",
        pinned: true,
        createdAt: 100,
        updatedAt: 150,
      },
      data: {
        meetingName: "  Updated  ",
        meetingDate: "2026-07-11T10:00",
        notes: "Body",
        pageHistory: [{ url: "https://example.com/" }],
      },
    });

    assert.equal(result.title, "Updated");
    assert.equal(result.createdAt, 100);
    assert.equal(result.updatedAt, 200);
    assert.equal(result.pinned, true);
    assert.equal(result.notes, "Body");
  });

  it("creates defaults for a new entry", () => {
    const result = NoteUtils.buildLibraryEntry({
      id: "note-2",
      now: 300,
      data: { meetingName: "", notes: "" },
    });
    assert.equal(result.title, "Untitled note");
    assert.equal(result.createdAt, 300);
    assert.equal(result.updatedAt, 300);
    assert.equal(result.pinned, false);
  });
});
