import {test,expect} from "@playwright/test";
test("custom cart retry reuses the checkout key",async({page})=>{
 const keys:string[]=[];
 await page.addInitScript(()=>localStorage.setItem("svastida-cart",JSON.stringify([{productId:"11111111-1111-4111-8111-111111111112",name:"Custom design",slug:"custom",unitPrice:0,size:"M",quantity:1,measurements:{bust:"88"},imageUrl:null,aiDesignUrl:null}])));
 await page.route("**/api/orders",async route=>{
  keys.push(route.request().headers()["idempotency-key"]);
  await route.fulfill(keys.length===1?{status:503,json:{error:"Retry this enquiry"}}:{status:200,json:{orderNumber:"TEST-123"}});
 });
 await page.goto("/cart");
 await page.getByRole("button",{name:/understand/i}).click();
 for(const [label,value] of Object.entries({"Full name":"Test Customer","Phone number":"0000000000","WhatsApp number":"0000000000","Address line":"Sample street","City":"Test","State":"Test","Pincode":"500001"})){
  await page.getByLabel(label,{exact:true}).fill(value);
 }
 const send=page.getByRole("button",{name:"Send enquiry",exact:true});
 await send.click();
 await expect(page.getByText("Retry this enquiry")).toBeVisible();
 await send.click();
 await expect(page.getByText("TEST-123")).toBeVisible();
 expect(keys[0]).toMatch(/^[a-f0-9-]{36}$/);
 expect(keys).toEqual([keys[0],keys[0]]);
});