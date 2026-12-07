import { describe, expect, it } from "vite-plus/test";
import { langOfTag, rememberLang, startLang, storedLang } from "./language";

/** In-memory stand-in for localStorage. */
function fakeStorage(initial: Record<string, string> = {}) {
  const data = new Map(Object.entries(initial));
  return {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => {
      data.set(key, value);
    },
  };
}

describe("langOfTag", () => {
  it("treats every Spanish tag as Spanish and everything else as English", () => {
    expect(langOfTag("es")).toBe("es");
    expect(langOfTag("es-AR")).toBe("es");
    expect(langOfTag("ES-mx")).toBe("es");
    expect(langOfTag("en-US")).toBe("en");
    expect(langOfTag("pt-BR")).toBe("en");
    expect(langOfTag(undefined)).toBe("en");
  });
});

describe("startLang", () => {
  it("honors a stored choice over the browser language", () => {
    expect(startLang("en", "es-AR")).toBe("en");
    expect(startLang("es", "en-US")).toBe("es");
  });

  it("follows the browser when nothing was chosen", () => {
    expect(startLang(null, "es-AR")).toBe("es");
    expect(startLang(null, "en-GB")).toBe("en");
    expect(startLang(null, undefined)).toBe("en");
  });
});

describe("storedLang and rememberLang", () => {
  it("reads only the two supported values", () => {
    expect(storedLang(fakeStorage({ "mantinebuilder.landing.lang": "es" }))).toBe("es");
    expect(storedLang(fakeStorage({ "mantinebuilder.landing.lang": "fr" }))).toBeNull();
    expect(storedLang(fakeStorage())).toBeNull();
    expect(storedLang(null)).toBeNull();
  });

  it("remembers a choice and ignores storage that is missing or blocked", () => {
    const storage = fakeStorage();
    rememberLang("es", storage);
    expect(storedLang(storage)).toBe("es");

    const blocked = {
      getItem: () => {
        throw new Error("blocked");
      },
      setItem: () => {
        throw new Error("blocked");
      },
    };
    expect(storedLang(blocked)).toBeNull();
    expect(() => rememberLang("en", blocked)).not.toThrow();
    expect(() => rememberLang("en", null)).not.toThrow();
  });
});
