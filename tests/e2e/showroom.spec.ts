import { test, expect } from "@playwright/test";

test("showroom loads all six looks individually and supports keyboard rotation", async ({page})=>{
  test.setTimeout(90000);
  await page.goto("/");
  await page.getByRole("button",{name:/understand/i}).click({timeout:10000});
  const room=page.locator("#showroom");
  await room.scrollIntoViewIfNeeded();
  for(const name of ["Neelambari","Sundari","Radha","Lime & Plum","Vermilion","Crimson"]){
    const button=room.getByRole("button",{name:new RegExp(name,"i")});
    await button.click();
    await expect(button).toHaveAttribute("aria-pressed","true");
    const view=room.locator("canvas");
    await view.scrollIntoViewIfNeeded();
    await expect(view).toHaveAttribute("data-ready","true",{timeout:15000});
    await view.press("ArrowRight");
    await room.getByRole("button",{name:/view back/i}).click();
    await room.getByRole("button",{name:/view front/i}).click();
  }
});
