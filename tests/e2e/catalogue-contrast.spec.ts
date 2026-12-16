import {test,expect} from "@playwright/test";
for (const [path,label] of [["/","Explore custom tailoring"],["/customise","Browse collections"]]){
 test("Readable "+label,async({page})=>{
  await page.goto(path);
  const link=page.getByRole("link",{name:label,exact:true});
  await expect(link).toHaveCSS("color","rgb(255, 255, 255)");
  await expect(link).toHaveCSS("background-color","rgb(0, 0, 0)");
  await expect(page.getByText("CSS 3D showroom")).toHaveCount(0);
 });
}