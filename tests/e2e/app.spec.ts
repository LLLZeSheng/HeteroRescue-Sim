import { expect, test } from "@playwright/test";

test("renders the rescue simulation and non-empty canvas", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByText("HeteroRescue-Sim")).toBeVisible();
  await expect(page.getByText("Agents")).toBeVisible();

  const canvas = page.locator("canvas").first();
  await expect(canvas).toBeVisible();

  const dataUrl = await canvas.evaluate((node) => (node as HTMLCanvasElement).toDataURL("image/png"));
  expect(dataUrl.length).toBeGreaterThan(1000);
});

test("can step the simulation and switch to risk map", async ({ page }) => {
  await page.goto("/");
  await page.getByTitle("Step").click();
  await page.getByTitle("Step").click();
  await expect(page.getByText("2/260")).toBeVisible();
  await page.getByRole("button", { name: "Risk" }).click();
  const canvas = page.locator("canvas").first();
  await expect(canvas).toBeVisible();
  const nonBlank = await canvas.evaluate((node) => {
    const canvasElement = node as HTMLCanvasElement;
    const context = canvasElement.getContext("2d");
    if (!context) return false;
    const sample = context.getImageData(0, 0, Math.min(64, canvasElement.width), Math.min(64, canvasElement.height)).data;
    return sample.some((value) => value !== 0);
  });
  expect(nonBlank).toBeTruthy();
});
