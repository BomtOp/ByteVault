import { devices } from "@playwright/test";
import { describe, expect, it } from "vitest";
import { insideApp, instagramLink, phoneOf, profileInApp } from "@/features/unlock/instagram-links";

describe("links to Instagram", () => {
  it("knows a phone from a computer, including inside another app", () => {
    expect(phoneOf(devices["Pixel 7"].userAgent)).toBe("android");
    expect(phoneOf(devices["iPhone 15"].userAgent, 5)).toBe("iphone");
    const mac = devices["Desktop Safari"].userAgent;
    expect([phoneOf(mac), phoneOf(mac, 5)]).toEqual([null, "iphone"]);
    expect(phoneOf(`${devices["iPhone 15"].userAgent} Instagram 400.0.0`, 5)).toBe("iphone");
    expect(phoneOf("Mozilla/5.0 (Linux; Android 16; Pixel 9; wv) AppleWebKit/537.36 Chrome/140 Mobile Instagram 400.0.0")).toBe("android");
  });
  it("knows a browser inside another app, which may ignore app addresses", () => {
    const iphone = devices["iPhone 15"].userAgent;
    expect([iphone, devices["Pixel 7"].userAgent, devices["Desktop Safari"].userAgent].map(insideApp)).toEqual([false, false, false]);
    expect(insideApp(`${iphone} Instagram 400.0.0`)).toBe(true);
    expect(insideApp(iphone.replace(/ Safari\/\S+/, ""))).toBe(true);
    expect(insideApp("Mozilla/5.0 (Linux; Android 16; Pixel 9; wv) AppleWebKit/537.36 Chrome/140 Mobile Safari/537.36")).toBe(true);
  });
  it("names the app on Android and falls back to the page", () => {
    const { href, inApp } = instagramLink("chat", "android");
    expect(inApp).toBe(true);
    expect(href).toMatch(/^intent:\/\/ig\.me\/m\/byteclubcse#Intent;scheme=https;.*;package=com\.instagram\.android;/);
    expect(profileInApp("android")).toMatch(/^intent:\/\/user\?username=byteclubcse#Intent;scheme=instagram;/);
    expect(decodeURIComponent(/browser_fallback_url=([^;]+);end$/.exec(href)![1]!)).toBe("https://ig.me/m/byteclubcse");
  });
  it("opens the club in the app on an iPhone, and the website on a computer", () => {
    expect(instagramLink("chat", "iphone")).toEqual({ href: "instagram://user?username=byteclubcse", inApp: true });
    expect(instagramLink("chat", null)).toEqual({ href: "https://ig.me/m/byteclubcse", inApp: false });
  });
});
