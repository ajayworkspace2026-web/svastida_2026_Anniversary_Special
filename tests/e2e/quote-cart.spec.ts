import {test,expect} from "@playwright/test";
for(const mixed of [false,true]){
 test(mixed?"mixed cart separates pending quotes":"custom cart shows price on request",async({page})=>{
  await page.addInitScript((mixed)=>{
   const line={productId:"custom",name:"Custom design",slug:"custom",unitPrice:0,size:"M",quantity:1,measurements:{},imageUrl:null,aiDesignUrl:null};
   localStorage.setItem("svastida-cart",JSON.stringify(mixed?[line,{...line,name:"Fixed design",productId:"fixed",slug:"fixed",unitPrice:1500}]:[line]));
  },mixed);
  await page.goto("/cart");
  await expect(page.getByText("Quote pending",{exact:true})).toBeVisible();
  await expect(page.getByText("Price on request",{exact:true})).toHaveCount(mixed?1:3);
  if(mixed)await expect(page.getByText(/1,500.*custom quote/)).toHaveCount(2);
  await expect(page.getByText(/₹\s*0/)).toHaveCount(0);
 });
}