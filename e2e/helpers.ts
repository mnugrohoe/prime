import { expect, type Page } from "@playwright/test";

/** Fails the test on a browser error, a hydration mismatch included. Call before the first goto. */
export function watchErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  // a failed request is reported by its address, not by the console's nameless "Failed to load resource"
  page.on("console", (message) => {
    if (message.type() === "error" && !message.text().startsWith("Failed to load resource")) errors.push(message.text());
  });
  page.on("response", (response) => {
    // Vercel Speed Insights exists only on Vercel
    if (response.status() >= 400 && !new URL(response.url()).pathname.startsWith("/_vercel/")) errors.push(`${response.status()} ${response.url()}`);
  });
  return errors;
}

/** The Reconcile page of the first account on /accounts. */
export async function reconcilePath(page: Page): Promise<string> {
  await page.goto("/accounts");
  // the list streams in after the frame
  await page.locator("a[href^='/accounts/']:visible").first().waitFor();
  const href = await page
    .locator("a[href^='/accounts/']:visible")
    .evaluateAll((links) => links.map((a) => a.getAttribute("href") ?? "").find((h) => /^\/accounts\/[^/]+$/.test(h)));
  expect(href, "an account on /accounts").toBeTruthy();
  return `${href}/reconcile`;
}

/** No sideways scroll on the page. */
export async function expectNoSidewaysScroll(page: Page) {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(0);
}
