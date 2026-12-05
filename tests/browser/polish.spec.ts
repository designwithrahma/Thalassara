import { test, expect, type Page } from '@playwright/test';
async function boot(page: Page) {
  await page.goto('/?debug');
  await page.getByRole('button',{name:/Begin the Descent|Continue Expedition/}).waitFor();
  await page.evaluate(()=>{const w=(window as any).__world;cancelAnimationFrame(w.raf);w.applySettings({...w.settings,quality:'low'});});
  await page.getByRole('button',{name:/Begin the Descent|Continue Expedition/}).click();
  await page.evaluate(()=>(window as any).__world.skipSequence());
  await page.waitForTimeout(1650);
}
async function settle(page:Page) { await page.evaluate(()=>{const w=(window as any).__world;for(let i=0;i<200&&w.flight;i++)w.stepFlight(.05);}); }
test('journal Revisit actually opens the selected relic',async({page})=>{
  await boot(page);
  await page.evaluate(()=>{const w=(window as any).__world;w.focusRelic(w.relics.find((r:any)=>r.def.id==='amphora'),true);});
  await settle(page);await page.getByRole('button',{name:'Continue exploring'}).click();await settle(page);
  await page.getByRole('button',{name:"Explorer's journal",exact:true}).click();
  await page.getByRole('button',{name:'Revisit',exact:true}).click();
  await expect(page.getByRole('dialog',{name:'Amphora of Glowing Brine'})).toBeVisible();
});
test('keyboard J from a story never stacks blocking dialogs',async({page})=>{
  await boot(page);await page.evaluate(()=>{const w=(window as any).__world;w.focusRelic(w.relics[0],true);});
  await page.keyboard.press('j');expect(await page.getByRole('dialog').count()).toBe(1);
  await expect(page.getByRole('dialog',{name:'Explorer’s journal'})).toBeVisible();
});
test('blur clears touch swimming and stale drag ownership',async({page})=>{
  await boot(page);await page.evaluate(()=>{const w=(window as any).__world;w.swim(1,-1,1);w.pointers.add(7);w.down={id:7,x:0,y:0,t:performance.now()};window.dispatchEvent(new Event('blur'));});
  expect(await page.evaluate(()=>{const w=(window as any).__world;return [w.joystick.x,w.joystick.y,w.joystick.vertical,w.pointers.size,w.down];})).toEqual([0,0,0,0,null]);
});
test('touch look uses client coordinates when movementX is absent',async({page})=>{
  await boot(page);const before=await page.evaluate(()=>{const w=(window as any).__world;return w.controls.target.clone().sub(w.camera.position).normalize().toArray();});
  await page.locator('canvas').dispatchEvent('pointerdown',{pointerId:12,pointerType:'touch',button:0,clientX:420,clientY:280});
  await page.locator('canvas').dispatchEvent('pointermove',{pointerId:12,pointerType:'touch',buttons:1,clientX:470,clientY:300,movementX:0,movementY:0});
  expect(await page.evaluate(()=>(window as any).__world.controls.target.clone().sub((window as any).__world.camera.position).normalize().toArray())).not.toEqual(before);
  expect(await page.evaluate(()=>{const w=(window as any).__world;return w.controls.target.clone().sub(w.camera.position).normalize().x;})).not.toBeCloseTo(0,3);
});
test('settings do not restart automatic graphics adaptation',async({page})=>{
  await boot(page);
  expect(await page.evaluate(()=>{const w=(window as any).__world;w.applySettings({...w.settings,quality:'auto'});w.pr=.75;w.applySettings({...w.settings,volume:.2});return w.pr;})).toBe(.75);
});
test('pause suspends procedural audio and resume restarts it',async({page})=>{
 await boot(page);await page.getByRole('button',{name:'Pause and settings'}).click();
 await expect.poll(()=>page.evaluate(()=>(window as any).__world.audio.ctx?.state)).toBe('suspended');
 await page.getByRole('button',{name:'Resume expedition'}).click();
 await expect.poll(()=>page.evaluate(()=>(window as any).__world.audio.ctx?.state)).toBe('running');
});

test('all guided-tour legs have solid-free swept camera routes',async({page})=>{
  await boot(page);
  const result=await page.evaluate(async()=>{
    const w=(window as any).__world;const rows=[];
    w.dismissReveal(true);w.camera.position.copy(w.home.pos);
    for(const poi of w.tourPois()) {
      let completed=false;void w.fly(poi.pos,poi.target,2,5).then((v:boolean)=>completed=v);
      const path=w.flight?.path;
      const blocked=path?.slice(1).some((p:any,i:number)=>!w.navigation.segmentClear(path[i],p));
      for(let i=0;i<45&&w.flight;i++)w.stepFlight(.05);
      await Promise.resolve();
      rows.push({name:poi.caption,exists:!!path,blocked:!!blocked,completed});
    }
    return rows;
  });
  console.log('AUDITED_TOUR_ROUTES',result);
  for(const row of result){expect(row.exists,row.name).toBe(true);expect(row.blocked,row.name).toBe(false);expect(row.completed,row.name).toBe(true);}
});

test('joystick and depth pointers remain independent and cancel cleanly',async({browser})=>{
  const context=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
  const page=await context.newPage();await boot(page);
  const stick=page.getByRole('group',{name:'Swimming joystick'});
  const ascend=page.getByRole('button',{name:'Ascend',exact:true});
  await stick.dispatchEvent('pointerdown',{pointerId:20,button:0,clientX:80,clientY:700});
  await stick.dispatchEvent('pointermove',{pointerId:20,clientX:95,clientY:675});
  await ascend.dispatchEvent('pointerdown',{pointerId:21,button:0});
  const state=await page.evaluate(()=>(window as any).__world.joystick);
  expect(state.x).toBeGreaterThan(0);expect(state.y).toBeLessThan(0);expect(state.vertical).toBe(1);
  await stick.dispatchEvent('pointerup',{pointerId:20});
  expect(await page.evaluate(()=>(window as any).__world.joystick)).toEqual({x:0,y:0,vertical:1});
  await ascend.dispatchEvent('pointercancel',{pointerId:21});
  expect(await page.evaluate(()=>(window as any).__world.joystick)).toEqual({x:0,y:0,vertical:0});
  await context.close();
});

test('mute preference has one source of truth across keyboard and settings',async({page})=>{
  await boot(page);await page.keyboard.press('m');
  await page.getByRole('button',{name:'Pause and settings'}).click();
  await expect(page.getByRole('checkbox',{name:'Mute sound'})).toBeChecked();
  await page.getByRole('checkbox',{name:'Mute sound'}).uncheck();
  await page.getByRole('button',{name:'Resume expedition'}).click();
  await page.keyboard.press('m');
  expect(await page.evaluate(()=>(window as any).__world.settings.muted)).toBe(true);
  await page.evaluate(()=>{const w=(window as any).__world;w.applySettings({...w.settings,effects:0,ambient:.4});});
  await page.waitForTimeout(800);
  expect(await page.evaluate(()=>(window as any).__world.audio.effectsBus.gain.value)).toBeLessThan(.01);
});

test('blocked saves, obstructed saved views, and denied restart are recoverable',async({page})=>{
  await boot(page);
  await page.evaluate(()=>{const w=(window as any).__world;w.focusRelic(w.relics[0],true);w.dismissReveal(true);w.persist();
    const save=JSON.parse(localStorage.getItem('thalassara.expedition.v2')!);save.pose={position:[170,3,0],target:[0,3,0]};localStorage.setItem('thalassara.expedition.v2',JSON.stringify(save));});
  await boot(page);
  expect(await page.evaluate(()=>{const w=(window as any).__world;return [w.navigation.isSafe(w.camera.position),w.getProgress().relics.length];})).toEqual([true,1]);
  await page.evaluate(()=>{Storage.prototype.setItem=()=>{throw new DOMException('Full','QuotaExceededError');};const w=(window as any).__world;w.persist();});
  await expect(page.getByText('Saving unavailable',{exact:true})).toBeVisible();
  await page.evaluate(()=>{Storage.prototype.removeItem=()=>{throw new DOMException('Denied','SecurityError');};(window as any).__world.restartExpedition();});
  await expect(page.getByText('Could not erase the expedition',{exact:true})).toBeVisible();
  expect(await page.evaluate(()=>(window as any).__world.started)).toBe(true);
});

test('treasure waits for the lid; skipping settles its visual and narrative state',async({page})=>{
  await boot(page);await page.evaluate(()=>{const w=(window as any).__world;w.finishVault();void w.openChest();});
  expect(await page.getByRole('dialog').count()).toBe(0);
  await expect(page.getByRole('button',{name:'Skip sequence'})).toBeVisible();
  await page.getByRole('button',{name:'Skip sequence'}).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  expect(await page.evaluate(()=>{const w=(window as any).__world;return [w.chestT,w.caveA.treasure.lid.rotation.x,w.locked,w.chestOpen];})).toEqual([1,-1.35,false,true]);
  await page.getByRole('button',{name:'Continue exploring'}).click();
  expect(await page.evaluate(()=>(window as any).__world.controls.enabled)).toBe(true);
});

test('WebGL startup failure offers recovery rather than an infinite loading screen',async({page})=>{
  await page.addInitScript(()=>{const original=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(kind:string,...args:any[]){if(kind.startsWith('webgl'))return null;return (original as any).call(this,kind,...args);} as any;});
  await page.goto('/');
  await expect(page.getByRole('alert')).toContainText('WebGL');
  await expect(page.getByRole('button',{name:'Reload expedition'})).toBeVisible();
});

test('DOM accessibility smoke: title, HUD, journal, settings and story',async({page})=>{
  const {default:AxeBuilder}=await import('@axe-core/playwright');
  await page.goto('/?debug');await page.getByRole('button',{name:/Begin the Descent/}).waitFor();
  await page.evaluate(()=>cancelAnimationFrame((window as any).__world.raf));
  const results=[];
  const check=async(state:string)=>{await page.waitForTimeout(600);const r=await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa','wcag21aa']).analyze();results.push({state,violations:r.violations.map(v=>({id:v.id,impact:v.impact,nodes:v.nodes.map(n=>({target:n.target,summary:n.failureSummary}))}))});};
  await check('title');await page.getByRole('button',{name:'Begin the Descent'}).click();await page.evaluate(()=>(window as any).__world.skipSequence());await page.waitForTimeout(1650);
  await check('HUD');await page.getByRole('button',{name:"Explorer's journal",exact:true}).click();await check('journal');await page.keyboard.press('Escape');
  await page.getByRole('button',{name:'Pause and settings'}).click();await check('settings');await page.keyboard.press('Escape');
  await page.evaluate(()=>{const w=(window as any).__world;w.focusRelic(w.relics[0],true);});await check('story');
  console.log('AXE_AUDIT',JSON.stringify(results));
  for(const result of results)expect(result.violations,result.state).toEqual([]);
});

test('production restore and journal revisit use real controls without debug hooks',async({page})=>{
  await page.addInitScript(()=>localStorage.setItem('thalassara.expedition.v2',JSON.stringify({version:2,relics:['tablet','astrolabe','chalice','crown','mask','amphora','orb','pearl'],symbols:['wave','eye','spiral','sun','trident'],corals:Array.from({length:12},(_,i)=>i),treasure:true,locations:['Central Plaza'],pose:{position:[0,15,58],target:[0,4,-8]},settings:{quality:'low',muted:true,volume:.7,ambient:.7,effects:.8,reducedMotion:true,sensitivity:1}})));
  const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  await page.goto('http://localhost:5174/?debug');await page.getByRole('button',{name:'Continue Expedition'}).click();
  await page.getByRole('button',{name:"Explorer's journal",exact:true}).click();
  await expect(page.getByText('Treasure claimed',{exact:true})).toBeVisible();
  await expect(page.getByRole('button',{name:'Revisit',exact:true})).toHaveCount(13);
  await page.getByRole('button',{name:'Revisit',exact:true}).first().click();
  await expect(page.getByRole('dialog',{name:"The Oracle's Tablet"})).toBeVisible();
  await page.getByRole('button',{name:'Continue exploring'}).click();
  await page.getByRole('button',{name:'Pause and settings'}).click();await expect(page.getByRole('dialog')).toBeVisible();
  await page.screenshot({path:'artifacts/after-production-settings.png',animations:'disabled'});
  expect(await page.evaluate(()=>(window as any).__world)).toBeUndefined();expect(errors).toEqual([]);
});

test('quality presets and live collision/path CPU samples are recorded without claiming FPS',async({page})=>{
  await boot(page);
  const measurements=await page.evaluate(async()=>{
    const w=(window as any).__world;w.camera.position.copy(w.home.pos);w.controls.target.copy(w.home.target);w.camera.lookAt(w.controls.target);
    const presets=[];
    for(const quality of ['auto','low','medium','high','ultra']) {
      w.applySettings({...w.settings,quality});w.scene.updateMatrixWorld(true);w.renderer.render(w.scene,w.camera);w.renderer.render(w.scene,w.camera);
      presets.push({quality,dpr:w.renderer.getPixelRatio(),drawCalls:w.renderer.info.render.calls,triangles:w.renderer.info.render.triangles,points:w.renderer.info.render.points,lines:w.renderer.info.render.lines,shadows:w.renderer.shadowMap.enabled,shafts:w.rays.group.visible});
    }
    const from=w.home.pos.clone(),to=from.clone().add({x:.2,y:0,z:-.2});
    const start=performance.now();for(let i=0;i<500;i++)w.navigation.resolve(from,to);const navigationMs=(performance.now()-start)/500;
    const paths=[];
    for(const poi of w.tourPois()){const t=performance.now();const path=w.routes.plan(from,poi.pos);paths.push({name:poi.caption,milliseconds:performance.now()-t,waypoints:path?.length??0});}
    const gl=w.renderer.getContext();const extension=gl.getExtension('WEBGL_debug_renderer_info');
    return {userAgent:navigator.userAgent,viewport:[innerWidth,innerHeight],gpu:extension?gl.getParameter(extension.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER),presets,navigationMs,paths};
  });
  const fs=await import('node:fs/promises');await fs.mkdir('artifacts/polish',{recursive:true});await fs.writeFile('artifacts/polish/measurements.json',JSON.stringify(measurements,null,2));
  console.log('POLISH_MEASUREMENTS',JSON.stringify(measurements));
  expect(measurements.presets.map(p=>p.dpr)).toEqual([1,.7,1,1,1]);
  expect(measurements.presets[1].shadows).toBe(false);expect(measurements.paths.every(p=>p.waypoints>1)).toBe(true);
});

test('tablet inspection shows its inscribed face instead of the thin edge',async({page})=>{
  await boot(page);await page.evaluate(()=>{const w=(window as any).__world;w.focusRelic(w.relics.find((r:any)=>r.def.id==='tablet'),true);});await settle(page);
  const facing=await page.evaluate(()=>{const w=(window as any).__world;const r=w.relics.find((r:any)=>r.def.id==='tablet');const before=r.model.group.rotation.y;w.updateRelics(.05,w.t);const direction=w.camera.position.clone().sub(r.base).setY(0).normalize();return {dot:Math.sin(before)*direction.x+Math.cos(before)*direction.z,stable:before===r.model.group.rotation.y};});
  expect(facing.dot).toBeGreaterThan(.95);expect(facing.stable).toBe(true);
});

test('context loss exposes reload recovery and disposal settles pending resources',async({page})=>{
  await boot(page);
  await page.locator('canvas').dispatchEvent('webglcontextlost',{});
  await expect(page.getByRole('alert')).toContainText('graphics context was lost');
  await expect(page.getByRole('button',{name:'Reload saved expedition'})).toBeVisible();
  const disposed=await page.evaluate(async()=>{const w=(window as any).__world;let finished=false;void w.fly(w.home.pos,w.home.target,10).then(()=>finished=true);const context=w.audio.ctx;w.dispose();await Promise.resolve();return {mode:w.mode,canvases:document.querySelectorAll('canvas').length,flight:w.flight,waiters:w.waiters.length,finished,state:context.state};});
  expect(disposed).toMatchObject({mode:'disposed',canvases:0,flight:null,waiters:0,finished:true});
  expect(['closed','suspended']).toContain(disposed.state);
});

test('camera routing remains connected across twelve exploration starting views',async({page})=>{
  await boot(page);
  const matrix=await page.evaluate(()=>{
    const w=(window as any).__world;w.finishVault();w.navigation.sync();
    const origins=[{name:'plaza',pos:w.home.pos},...w.tourPois().map((p:any)=>({name:p.caption,pos:p.pos})),{name:'vault tunnel',pos:w.caveA.group.localToWorld(w.caveA.point(.4))},{name:'grotto interior',pos:w.caveB.group.localToWorld(w.caveB.point(.5))},{name:'treasure chamber',pos:w.caveA.group.localToWorld(w.caveA.point(.85))}];
    const failures=[];let count=0;let maxMs=0;
    for(const origin of origins) {
      w.camera.position.copy(origin.pos);
      const targets=[{name:'home',pos:w.home.pos},...w.relics.map((r:any)=>({name:r.def.id,pos:w.relicView(r).pos})),...w.symbols.map((s:any)=>({name:s.def.id,pos:w.symbolView(s).pos}))];
      for(const target of targets) {
        const begin=performance.now();const path=w.routes.plan(origin.pos,target.pos);maxMs=Math.max(maxMs,performance.now()-begin);count++;
        if(!path || path.slice(1).some((p:any,i:number)=>!w.navigation.segmentClear(path[i],p)))failures.push({from:origin.name,to:target.name});
      }
    }
    return {count,failures,maxMs};
  });
  console.log('ROUTE_MATRIX',matrix);expect(matrix.count).toBe(168);expect(matrix.failures).toEqual([]);
});
