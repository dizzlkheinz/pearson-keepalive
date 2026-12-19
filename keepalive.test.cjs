const test = require("node:test");
const assert = require("node:assert/strict");
const vm = require("node:vm");
const fs = require("node:fs");

function setup() {
  const event = () => ({addListener(fn) { this.fire = fn; }});
  const active = new Map();
  const state = {
    id: 7, url: "https://qiactive.com/choose-share/dashboard/index",
    reply: new Response("ok"), active, calls: 0
  };
  const browser = {
    action: {onClicked:event(), setBadgeText({text}) {state.badge=text}, setTitle() {}},
    runtime: {onStartup:event(), onInstalled:event()},
    storage: {local: {get:()=>({paused:state.paused}), set:({paused})=>{state.paused=paused}}},
    alarms: {onAlarm:event(), create:(k,v)=>active.set(k,v), clear:k=>active.delete(k),
      get:k=>active.get(k), clearAll:()=>active.clear()},
    tabs: {onUpdated:event(), query:()=>[state], onRemoved:event(), get:()=>state},
    scripting: {async executeScript({target,func}) {
      state.target = target.tabId;
      if (state.navigating) throw Error("document unloaded");
      const check = vm.runInNewContext("("+func.toString()+")", {
        location:new URL(state.url), AbortSignal,
        fetch(url, options) {
          state.calls++;
          state.request={url,options};
          return state.reply;
        }
      });
      return [{result:await check()}];
    }}
  };
  const context = vm.createContext({browser});
  for (const file of require("./extension/manifest.json").background.scripts) {
    vm.runInContext(fs.readFileSync("extension/"+file,"utf8"),context);
  }
  state.open = ()=>browser.tabs.onUpdated.fire(7,{status:"complete"},state);
  state.install = ()=>browser.runtime.onInstalled.fire();
  state.startup = ()=>browser.runtime.onStartup.fire();
  state.click = ()=>browser.action.onClicked.fire({id:7});
  state.tick = ()=>browser.alarms.onAlarm.fire({name:"7"});
  state.close = ()=>browser.tabs.onRemoved.fire(7);
  return state;
}

test("already open tab, authenticated request, manual stop and cleanup", async () => {
  const s = setup();
  await s.install();
  assert.equal(s.badge,"ON");
  assert.equal(s.target,7);
  assert.equal(s.active.get("7").periodInMinutes,1);
  assert.equal(s.request.url,s.url);
  assert.equal(s.request.options.redirect,"manual");
  assert.equal(s.request.options.credentials,"same-origin");
  assert.equal(s.reply.bodyUsed,true);
  await s.click();
  await s.open();
  await s.startup();
  assert.equal(s.calls,1);
  assert.equal(s.badge,"OFF");
  assert.equal(s.active.size,0);
  await s.click();
  assert.equal(s.calls,2);
  s.close();
  assert.equal(s.active.size,0);
});

test("loading, interrupted injection and HTTP errors recover on the next alarm", async () => {
  const s = setup();
  s.status="loading";
  await s.install();
  assert.equal(s.badge,"!");
  s.status="complete";
  s.navigating=true;
  await s.tick();
  assert.equal(s.badge,"!");
  s.navigating=false;
  s.reply=new Response(null,{status:503});
  await s.tick();
  assert.equal(s.badge,"!");
  s.reply=new Response("ok");
  await s.tick();
  assert.equal(s.badge,"ON");
  assert.equal(s.calls,2);
});

test("login redirects and access denials stop with AUTH", async () => {
  for (const reply of [{type:"opaqueredirect"},{status:401},{status:403}]) {
    const s=setup();
    s.reply=reply;
    await s.open();
    assert.equal(s.badge,"AUTH");
    assert.equal(s.active.size,0);
  }
});

test("no requests outside the app, without access or on the login page", async () => {
  for (const url of [undefined,"https://example.org/","https://qiactive.com/choose-share/login/auth"]) {
    const s=setup();
    s.url=url;
    await s.open();
    assert.equal(s.badge,url?.includes("login")?"AUTH":undefined);
    assert.equal(s.calls,0);
    assert.equal(s.active.size,0);
  }
});

test("automatic start after login and no duplicate checks on navigation", async () => {
  const s=setup();
  const dashboard=s.url;
  s.url="https://qiactive.com/choose-share/login/welcome";
  await s.open();
  assert.equal(s.calls,0);
  s.url=dashboard;
  await s.open();
  await s.open();
  assert.equal(s.calls,1);
  assert.equal(s.badge,"ON");
  await s.click();
  await s.tick();
  assert.equal(s.calls,1);
});
