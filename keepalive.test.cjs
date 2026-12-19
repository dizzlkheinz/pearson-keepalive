const test = require("node:test");
const assert = require("node:assert/strict");
const vm = require("node:vm");
const fs = require("node:fs");

test("selected tab, dashboard request, retry, stop and cleanup", async () => {
  const event = () => ({addListener(fn) { this.fire = fn; }});
  let badge, reply, request;
  const active = new Map();
  const browser = {
    action: {onClicked:event(), setBadgeText({text}) {badge=text}, setTitle() {}},
    runtime: {onStartup:event(), onMessage:event()},
    alarms: {onAlarm:event(), create:(k,v)=>active.set(k,v), clear:k=>active.delete(k),
      get:k=>active.get(k), clearAll:()=>active.clear()},
    tabs: {onRemoved:event(), sendMessage(id,msg) {
      assert.equal(id, 7);
      return new Promise(resolve=>browser.runtime.onMessage.fire(msg,{},resolve));
    }}
  };
  for (const file of ["dashboard","background"]) {
    vm.runInNewContext(fs.readFileSync("extension/"+file+".js","utf8"), {
      browser, AbortSignal, fetch(url, options) {request={url, options}; return reply;}
    });
  }
  const click = ()=>browser.action.onClicked.fire({id:7});
  const tick = ()=>browser.alarms.onAlarm.fire({name:"7"});
  reply = new Response("ok");
  await click();
  assert.equal(badge,"ON");
  assert.equal(active.get("7").periodInMinutes,4);
  assert.equal(request.url,"https://qiactive.com/choose-share/dashboard/index");
  assert.equal(request.options.redirect,"manual");
  assert.equal(request.options.credentials,"same-origin");
  assert.equal(reply.bodyUsed,true);
  reply = new Response(null,{status:503});
  await tick();
  assert.equal(badge,"!");
  reply = {type:"opaqueredirect"};
  await tick();
  assert.equal(badge,"OFF");
  assert.equal(active.size,0);
  reply = {ok:true};
  await click();
  await click();
  assert.equal(active.size,0);
  await click();
  browser.tabs.onRemoved.fire(7);
  assert.equal(active.size,0);
  browser.tabs.sendMessage = async ()=>{throw Error("no content script")};
  await click();
  assert.equal(active.size,0);
});
