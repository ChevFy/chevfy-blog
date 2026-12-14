import { describe, it, expect } from "vitest";
import { detectImageType } from "@/lib/upload/validate";

const bytes = (...b: number[]) => new Uint8Array(b);
// pad to a realistic header length
const pad = (head: number[], len = 32) => {
  const a = new Uint8Array(len);
  a.set(head);
  return a;
};

describe("detectImageType — accepts valid magic bytes", () => {
  it("JPEG (FF D8 FF)", () => {
    expect(detectImageType(pad([0xff, 0xd8, 0xff, 0xe0]))).toEqual({
      mime: "image/jpeg",
      ext: "jpg",
    });
  });

  it("PNG (89 50 4E 47 0D 0A 1A 0A)", () => {
    expect(
      detectImageType(pad([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])),
    ).toEqual({ mime: "image/png", ext: "png" });
  });

  it("GIF87a", () => {
    expect(
      detectImageType(pad([0x47, 0x49, 0x46, 0x38, 0x37, 0x61])),
    ).toEqual({ mime: "image/gif", ext: "gif" });
  });

  it("GIF89a", () => {
    expect(
      detectImageType(pad([0x47, 0x49, 0x46, 0x38, 0x39, 0x61])),
    ).toEqual({ mime: "image/gif", ext: "gif" });
  });

  it("WEBP (RIFF....WEBP)", () => {
    const webp = pad([0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50]);
    expect(detectImageType(webp)).toEqual({ mime: "image/webp", ext: "webp" });
  });
});

describe("detectImageType — rejects spoofed / unsupported", () => {
  it("rejects SVG (<svg / <?xml text)", () => {
    const svg = new TextEncoder().encode('<svg xmlns="http://www.w3.org/2000/svg">');
    expect(detectImageType(svg)).toBeNull();
  });

  it("rejects HTML", () => {
    const html = new TextEncoder().encode("<!DOCTYPE html><html></html>");
    expect(detectImageType(html)).toBeNull();
  });

  it("rejects plain text", () => {
    expect(detectImageType(new TextEncoder().encode("hello"))).toBeNull();
  });

  it("rejects RIFF without WEBP (e.g. a WAV spoof)", () => {
    const wav = pad([0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x41, 0x56, 0x45]);
    expect(detectImageType(wav)).toBeNull();
  });

  it("rejects too-short buffers that only partially match", () => {
    expect(detectImageType(bytes(0xff, 0xd8))).toBeNull();
    expect(detectImageType(bytes())).toBeNull();
  });
});
