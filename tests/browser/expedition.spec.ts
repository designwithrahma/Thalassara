import { test, expect, type Page } from "@playwright/test";
async function boot(page: Page) {
  await page.goto("/?debug");
  await page
    .getByRole("button", { name: /Begin the Descent|Continue Expedition/ })
    .waitFor();
  await page.evaluate(() => {
    const w = (window as any).__world;
    cancelAnimationFrame(w.raf);
    w.applySettings({ ...w.settings, quality: "low" });
  });
}
async function begin(page: Page) {
  await page
    .getByRole("button", { name: /Begin the Descent|Continue Expedition/ })
    .click();
  await page.evaluate(() => {
    const w = (window as any).__world;
    w.skipSequence();
  });
  await page.waitForTimeout(1650);
}
async function advance(page: Page, seconds = 30) {
  await page.evaluate(async (seconds) => {
    const w = (window as any).__world;
    for (let i = 0; i < seconds * 20; i++) {
      w.t += 0.05;
      if (w.flight) w.stepFlight(0.05);
      w.updateVault(0.05, w.t);
      w.updateClam(0.05);
      w.waiters = w.waiters.filter((v: any) => {
        if (v.token !== w.seq || v.test()) {
          v.resolve();
          return false;
        }
        return true;
      });
      await Promise.resolve();
    }
  }, seconds);
}
async function shot(page: Page, name: string) {
  await page.evaluate(() => {
    const w = (window as any).__world;
    w.updateTelemetry(1);
    w.scene.updateMatrixWorld(true);
    w.renderer.render(w.scene, w.camera);
  });
  await page.waitForTimeout(600);
  await page.screenshot({
    path: `artifacts/${name}.png`,
    animations: "disabled",
    timeout: 120000,
  });
}
test("desktop input, overlay isolation, focus, navigation and settings", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console",m=>{if(m.type()==="error" || m.type()==="warning")errors.push(m.text());});
  await boot(page);
  await shot(page, "after-title");
  await page.getByRole("button", { name: /Begin the Descent/ }).click();
  await page.evaluate(()=>{const w=(window as any).__world;for(let i=0;i<30 && w.flight;i++)w.stepFlight(.05);});
  await shot(page,"after-descent");
  await page.evaluate(()=>(window as any).__world.skipSequence());
  await page.waitForTimeout(1650);
  const position = await page.evaluate(() =>
    (window as any).__world.camera.position.toArray(),
  );
  await page.keyboard.down("w");
  await page.evaluate(() => {
    const w = (window as any).__world;
    w.previous.copy(w.camera.position);
    w.handleKeys(0.2);
    w.constrainCamera();
  });
  await page.keyboard.up("w");
  expect(
    await page.evaluate(() =>
      (window as any).__world.camera.position.toArray(),
    ),
  ).not.toEqual(position);
  await shot(page, "after-plaza");
  await page
    .getByRole("button", { name: "Explorer's journal", exact: true })
    .click();
  await expect(page.getByRole("dialog")).toBeVisible();
  expect(await page.evaluate(() => (window as any).__world.mode)).toBe(
    "paused",
  );
  const paused = await page.evaluate(() =>
    (window as any).__world.camera.position.toArray(),
  );
  await page.keyboard.down("w");
  await page.evaluate(() => (window as any).__world.handleKeys(1));
  await page.keyboard.up("w");
  expect(
    await page.evaluate(() =>
      (window as any).__world.camera.position.toArray(),
    ),
  ).toEqual(paused);
  await page.keyboard.press("Shift+Tab");
  expect(
    await page.evaluate(() =>
      document
        .querySelector('[role="dialog"]')!
        .contains(document.activeElement),
    ),
  ).toBe(true);
  await shot(page, "after-journal");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  expect(await page.evaluate(() => (window as any).__world.mode)).toBe(
    "exploration",
  );
  await page.mouse.move(500, 300);
  await page.mouse.down();
  await page.mouse.move(600, 340, { steps: 5 });
  await page.mouse.up();
  expect(
    await page.evaluate(() =>
      (window as any).__world.controls.target.toArray(),
    ),
  ).not.toEqual([0, 4, -8]);
  await page.getByRole("button", { name: "Pause and settings" }).click();
  await page.getByRole("combobox").selectOption("medium");
  expect(
    await page.evaluate(() => (window as any).__world.settings.quality),
  ).toBe("medium");
  await page.getByRole("checkbox",{name:"Reduced motion"}).check();
  await expect(page.locator(".motion-reduced")).toHaveCount(1);
  await shot(page, "after-settings");
  await page.keyboard.press("Escape");
  await page.keyboard.press("m");
  expect(await page.evaluate(() => (window as any).__world.audio.muted)).toBe(
    true,
  );
  expect(errors).toEqual([]);
});
test("unique progression, tour/pearl race, frame-complete vault, treasure and reload", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console",m=>{if(m.type()==="error" || m.type()==="warning")errors.push(m.text());});
  await boot(page);
  await begin(page);
  await page.evaluate(() => {
    const w = (window as any).__world;
    void w.startTour();
    for (let i = 0; i < 12; i++) w.touchCoral(i);
    w.touchCoral(0);
  });
  await advance(page, 12);
  expect(
    await page.evaluate(() => {
      const w = (window as any).__world;
      return {
        corals: w.getProgress().corals,
        pearl: w.pearlUnlocked,
        locked: w.locked,
        touring: w.touring,
        active: w.relics.find((r: any) => r.def.id === "pearl").active,
      };
    }),
  ).toEqual({
    corals: 12,
    pearl: true,
    locked: false,
    touring: false,
    active: true,
  });
  await shot(page, "after-pearl");
  for (let i = 0; i < 8; i++) {
    await page.evaluate((i) => {
      const w = (window as any).__world;
      w.focusRelic(w.relics[i], true);
    }, i);
    await advance(page, 4);
    if (i === 0) await shot(page, "after-relic");
    await page.evaluate(() => {
      const w = (window as any).__world;
      w.dismissReveal(true);
    });
  }
  expect(
    await page.evaluate(
      () => (window as any).__world.getProgress().relics.length,
    ),
  ).toBe(8);
  await page.evaluate(() => {
    const w = (window as any).__world;
    w.focusRelic(w.relics[0], true);
    w.dismissReveal(true);
  });
  await advance(page, 4);
  expect(
    await page.evaluate(
      () => (window as any).__world.getProgress().relics.length,
    ),
  ).toBe(8);
  for (let i = 0; i < 5; i++) {
    await page.evaluate((i) => {
      const w = (window as any).__world;
      w.focusSymbol(w.symbols[i], true);
    }, i);
    await advance(page, 4);
    if (i === 0) await shot(page, "after-seal");
    await page.evaluate(() => {
      const w = (window as any).__world;
      w.dismissReveal(true);
    });
  }
  // Drive actual animation frames until the director is waiting for the door, not wall-clock time.
  await advance(page, 11);
  const state = await page.evaluate(() => {
    const w = (window as any).__world;
    return { door: w.doorT, vault: w.vaultOpen, locked: w.locked };
  });
  expect(state.vault).toBe(false);
  expect(state.locked).toBe(true);
  await advance(page, 20);
  expect(
    await page.evaluate(() => {
      const w = (window as any).__world;
      return { door: w.doorT, vault: w.vaultOpen, locked: w.locked };
    }),
  ).toEqual({ door: 1, vault: true, locked: false });
  await shot(page, "after-vault");
  await page.evaluate(() => { void (window as any).__world.openChest(); });
  await advance(page, 2);
  await shot(page, "after-treasure");
  expect(
    await page.evaluate(() => (window as any).__world.getProgress().treasure),
  ).toBe(true);
  await page.evaluate(() => {
    const w = (window as any).__world;
    w.dismissReveal(true);
    w.persist();
  });
  await boot(page);
  await begin(page);
  expect(
    await page.evaluate(() => {
      const w = (window as any).__world;
      return {
        relics: w.getProgress().relics.length,
        seals: w.getProgress().symbols.length,
        corals: w.getProgress().corals,
        vault: w.vaultOpen,
        door: w.doorT,
        clam: w.clam.lid.rotation.x,
        treasure: w.chestOpen,
        mode: w.mode,
      };
    }),
  ).toEqual({
    relics: 8,
    seals: 5,
    corals: 12,
    vault: true,
    door: 1,
    clam: -1,
    treasure: true,
    mode: "completed",
  });
  await shot(page,"after-completion");
  expect(errors).toEqual([]);
});
test("cancellation settles flights and keeps earned pearl and vault rewards", async ({
  page,
}) => {
  await boot(page);
  await begin(page);
  await page.evaluate(() => {
    const w = (window as any).__world;
    void w.startTour();
    void w.startTour();
  });
  await advance(page, 1);
  expect(await page.evaluate(() => (window as any).__world.touring)).toBe(
    false,
  );
  await page.evaluate(() => {
    const w = (window as any).__world;
    for (let i = 0; i < 12; i++) w.touchCoral(i);
    w.skipSequence();
  });
  await advance(page, 1);
  expect(
    await page.evaluate(() => {
      const w = (window as any).__world;
      return [w.locked, w.pearlUnlocked, w.clamT, w.flight];
    }),
  ).toEqual([false, true, 1, null]);
  const before = await page.evaluate(() =>
    (window as any).__world.getProgress(),
  );
  await page.mouse.click(400, 300, { button: "right" });
  expect(
    await page.evaluate(() => (window as any).__world.getProgress()),
  ).toEqual(before);
  await page.evaluate(() => {
    const w = (window as any).__world;
    w.onContextLost({ preventDefault() {} });
  });
  await expect(page.getByText("Reload saved expedition")).toBeVisible();
});
test("responsive layouts and touch control pointer ownership", async ({
  browser,
}) => {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
  });
  const page = await context.newPage();
  await boot(page);
  await begin(page);
  await page
    .locator(".swim-stick")
    .dispatchEvent("pointerdown", {
      pointerId: 3,
      clientX: 65,
      clientY: 750,
      button: 0,
    });
  await page
    .locator(".swim-stick")
    .dispatchEvent("pointermove", { pointerId: 3, clientX: 90, clientY: 720 });
  expect(
    await page.evaluate(() => (window as any).__world.joystick.x),
  ).toBeGreaterThan(0);
  await page
    .locator(".swim-stick")
    .dispatchEvent("pointercancel", { pointerId: 3 });
  expect(await page.evaluate(() => (window as any).__world.joystick.x)).toBe(0);
  await shot(page, "after-mobile");
  for (const [width, height] of [
    [320, 568],
    [360, 640],
    [360, 800],
    [375, 667],
    [390, 844],
    [414, 896],
    [430, 932],
    [768, 1024],
    [820, 1180],
    [1024, 768],
    [1280, 720],
    [1366, 768],
    [1440, 900],
    [1920, 1080],
    [2560, 1080],
  ]) {
    await page.setViewportSize({ width, height });
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    await page.getByRole("button", { name: "Pause and settings" }).click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await page.getByRole("button", { name: "Close settings" }).click();
  }
  await context.close();
});
test("landmark renders and actual rendering workload", async ({ page }) => {
  await boot(page);
  await begin(page);
  const names = [
    "colossus",
    "temple",
    "eastern-hall",
    "bell-church",
    "reef",
    "southwest-reef",
    "vault-entrance",
    "grotto",
  ];
  for (let i = 0; i < names.length; i++) {
    await page.evaluate((i) => {
      const w = (window as any).__world,
        p = w.tourPois()[i];
      w.camera.position.copy(p.pos);
      w.controls.target.copy(p.target);
      w.camera.lookAt(p.target);
      w.updateTelemetry(1);
    }, i);
    await shot(page, `after-${names[i]}`);
  }
  await page.evaluate(()=>{const w=(window as any).__world;w.camera.position.copy(w.caveB.group.localToWorld(w.caveB.point(.45)));w.controls.target.copy(w.caveB.group.localToWorld(w.caveB.point(.7)));w.camera.lookAt(w.controls.target);w.caveF=1;w.updateCaveFactor(.05);});
  await shot(page,"after-cave-interior");
  console.log(
    "WORKLOAD",
    await page.evaluate(() => {
      const w = (window as any).__world;
      return {
        render: w.renderer.info.render,
        memory: w.renderer.info.memory,
        gpu: w.renderer
          .getContext()
          .getParameter(w.renderer.getContext().RENDERER),
      };
    }),
  );
});
test("real cave geometry admits both centerline routes and closed vault blocks swimming", async ({
  page,
}) => {
  await boot(page);
  await begin(page);
  const result = await page.evaluate(() => {
    const w = (window as any).__world;
    const walk = (c: any, to: number) => {
      let position = c.group.localToWorld(c.point(0).setY(3));
      let largest = 0;
      for (let t = 0.01; t <= to; t += 0.01) {
        const target = c.group.localToWorld(c.point(t).setY(3));
        position = w.navigation.resolve(position, target);
        largest = Math.max(largest, position.distanceTo(target));
      }
      return largest;
    };
    const grotto = walk(w.caveB, 0.88),
      closed = walk(w.caveA, 0.8);
    w.finishVault();
    w.scene.updateMatrixWorld(true);
    return { grotto, closed, open: walk(w.caveA, 0.8) };
  });
  console.log("CAVE_SWEEPS", result);
  expect(result.grotto).toBeLessThan(0.8);
  expect(result.closed).toBeGreaterThan(2);
  expect(result.open).toBeLessThan(0.8);
});
test("aimed keyboard discovery, drag suppression, corrupted save recovery and confirmed restart", async ({
  page,
}) => {
  await page.addInitScript(() => {
    if (!sessionStorage.getItem("seeded")) {
      localStorage.setItem("thalassara.expedition.v2", "{broken");
      sessionStorage.setItem("seeded", "yes");
    }
  });
  await boot(page);
  await begin(page);
  await page.evaluate(() => {
    const w = (window as any).__world;
    const r = w.relics.find((r: any) => r.def.id === "amphora");
    w.camera.position.copy(r.base).add({ x: 0, y: 1, z: 6 });
    w.controls.target.copy(r.base);
    w.camera.lookAt(r.base);
    w.scene.updateMatrixWorld(true);
  });
  await page.mouse.move(480, 300);
  await page.mouse.down();
  await page.mouse.move(500, 300);
  await page.mouse.move(480, 300);
  await page.mouse.up();
  expect(
    await page.evaluate(
      () => (window as any).__world.getProgress().relics.length,
    ),
  ).toBe(0);
  await page.keyboard.press("f");
  expect(
    await page.evaluate(() => (window as any).__world.getProgress().relics),
  ).toContain("amphora");
  await advance(page, 4);
  await page.getByRole("button", { name: "Continue exploring" }).click();
  await advance(page, 4);
  await page.getByRole("button", { name: "Pause and settings" }).click();
  await page.getByRole("button", { name: "Restart expedition…" }).click();
  await expect(
    page.getByText("Erase discoveries and begin a new expedition?"),
  ).toBeVisible();
  await page.getByRole("button", { name: "Keep my expedition" }).click();
  expect(
    await page.evaluate(
      () => (window as any).__world.getProgress().relics.length,
    ),
  ).toBe(1);
  await page.getByRole("button", { name: "Restart expedition…" }).click();
  await page.getByRole("button", { name: "Erase and restart" }).click();
  await page.getByRole("button", { name: "Begin the Descent" }).waitFor();
  expect(
    await page.evaluate(
      () => (window as any).__world.getProgress().relics.length,
    ),
  ).toBe(0);
  await page.evaluate(() => cancelAnimationFrame((window as any).__world.raf));
});
test("every relic has a collision-reachable inspection ray and every seal faces navigable water", async ({
  page,
}) => {
  await boot(page);
  await begin(page);
  const result = await page.evaluate(() => {
    const w = (window as any).__world;
    const outcome: { id: string; reachable: boolean; error?: number }[] = [];
    w.pearlUnlocked = true;
    const pearl = w.relics.find((r: any) => r.def.id === "pearl");
    pearl.active = pearl.holder.visible = true;
    const aim = (pos: any, target: any) => {
      w.camera.position.copy(pos);
      w.controls.target.copy(target);
      w.camera.lookAt(target);
      w.camera.updateMatrixWorld(true);
      w.ndc.set(0, 0);
      return w.pick(true);
    };
    for (const r of w.relics) {
      if (r.def.id === "orb") {
        const pos = w.caveB.group.localToWorld(w.caveB.point(0.74).setY(3));
        outcome.push({ id: r.def.id, reachable: aim(pos, r.base)?.ent === r });
        continue;
      }
      let reachable = false;
      for (let radius = 5; radius <= 15 && !reachable; radius += 5)
        for (let i = 0; i < 16 && !reachable; i++) {
          const target = r.base.clone();
          target.x += Math.cos((i / 16) * Math.PI * 2) * radius;
          target.z += Math.sin((i / 16) * Math.PI * 2) * radius;
          target.y += 2;
          const above = target.clone().setY(50);
          const pos = w.navigation.resolve(above, target);
          reachable = aim(pos, r.base)?.ent === r;
        }
      outcome.push({ id: r.def.id, reachable });
    }
    for (const s of w.symbols) {
      s.prox = 1;
      const target = s.pos.clone().addScaledVector(s.normal, 4.2);
      const above = target.clone().setY(50);
      const pos =
        s.def.id === "trident"
          ? w.caveB.group.localToWorld(w.caveB.point(0.59).setY(3))
          : w.navigation.resolve(above, target);
      outcome.push({
        id: s.def.id,
        reachable: aim(pos, s.pos)?.ent === s,
        error: pos.distanceTo(target),
      });
    }
    return outcome;
  });
  console.log("REACHABLE_DISCOVERIES", result);
  expect(result.filter((r) => !r.reachable)).toEqual([]);
});
test("production single-file build loads, descends and exposes no debug world", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  await page.goto("http://localhost:5174/?debug");
  await page.getByRole("button", { name: "Begin the Descent" }).waitFor();
  expect(await page.evaluate(() => (window as any).__world)).toBeUndefined();
  await page.getByRole("button", { name: "Begin the Descent" }).click();
  await page.getByRole("button", { name: "Skip sequence" }).click();
  await page.getByRole("button", { name: "Pause and settings" }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  expect(errors).toEqual([]);
});
