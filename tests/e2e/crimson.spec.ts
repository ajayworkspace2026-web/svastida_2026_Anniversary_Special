import { expect, test } from "@playwright/test";

test("crimson lehenga rotates and resets without WebGL", async ({ page }) => {
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = new Proxy(original, {
      apply(target, canvas, args) {
        return args[0] === "webgl2" ? null : Reflect.apply(target, canvas, args);
      },
    });
  });
  await page.goto("/");
  const notice = page.getByRole("button", { name: /understand/i });
  await notice.click({ timeout: 10000 });
  const viewer = page.getByLabel(/Crimson lehenga on a mannequin/);
  await expect(viewer).toHaveAttribute("data-ready", "true", {timeout: 12000});
  const frame = () => viewer.evaluate((element) => {
    const canvas = element as HTMLCanvasElement;
    const pixels = canvas.getContext("2d")!.getImageData(0, 0, canvas.width, canvas.height).data;
    let hash = 0;
    for (let i = 0; i < pixels.length; i += 68) hash = (hash * 31 + pixels[i]) | 0;
    return hash;
  });
  const front = await frame();
  expect(front).not.toBe(0);
  await viewer.press("ArrowRight");
  await expect.poll(frame).not.toBe(front);
  await viewer.press("Home");
  await expect.poll(frame).toBe(front);
  await page.getByRole("button", {name:"Back",exact:true}).click();
  await expect.poll(frame).not.toBe(front);
  await page.getByRole("button", {name:"Front",exact:true}).click();
  await expect.poll(frame).toBe(front);
});
