import assert from 'node:assert/strict';
import {writeFileSync} from 'node:fs';

const [server, udid, appPath, reportPath] = process.argv.slice(2);
assert.ok(server && udid && appPath && reportPath, 'Pass server, simulator UDID, fixture path, and report path');

const report = {
  reference: {
    appium: '4.0.2',
    xcuitest: '13.9.3',
    webdriveragent: null,
    expectedRuntime: 'iOS 26.5 on Xcode 26.6',
    targetRuntime: 'x86sim iOS 27.2 (24B8117)',
  },
  app: 'org.apm2xsm.backend-probe',
  scenarios: [],
};
let sessionId;

async function request(path, method = 'GET', body, timeoutMs = 180000, baseUrl = server) {
  const response = await fetch(`${baseUrl}${path}`, {
    method,
    headers: body === undefined ? undefined : {'content-type': 'application/json'},
    body: body === undefined ? undefined : JSON.stringify(body),
    signal: AbortSignal.timeout(timeoutMs),
  });
  const raw = await response.text();
  let payload;
  try {
    payload = JSON.parse(raw);
  } catch (cause) {
    throw new Error(`HTTP ${response.status}: expected JSON, received ${raw.slice(0, 1000)}`, {cause});
  }
  if (!response.ok || payload.value?.error) {
    const error = new Error(`HTTP ${response.status}: ${JSON.stringify(payload)}`);
    error.payload = payload;
    throw error;
  }
  return payload.value;
}

function decodeTrace(value) {
  if (Array.isArray(value)) return value;
  if (typeof value !== 'string') throw new Error(`Expected JSON touch trace string, got ${typeof value}`);
  const parsed = JSON.parse(value);
  if (!Array.isArray(parsed)) throw new Error('Touch trace is not an array');
  return parsed;
}

function analyzeIndependentLift(events) {
  const lifecycles = new Map();
  for (const event of events) {
    for (const touch of event.changed) {
      const state = lifecycles.get(touch.id) ?? {id: touch.id, phases: [], samples: []};
      state.phases.push(event.phase);
      state.samples.push({phase: event.phase, timestamp: touch.timestamp, x: touch.x, y: touch.y, active: event.active});
      lifecycles.set(touch.id, state);
    }
  }
  const overlapped = events.some((event) => event.active.length >= 2 || event.changed.length >= 2);
  const independentLift = events.some((event, index) => {
    if (event.phase !== 'end' || event.active.length !== 1) return false;
    const retainedId = event.active[0];
    return events.slice(index + 1).some((later) =>
      later.phase === 'move' && later.changed.some((touch) => touch.id === retainedId),
    );
  });
  for (const lifecycle of lifecycles.values()) {
    lifecycle.startToEndMs = lifecycle.samples[0]?.phase === 'begin' && lifecycle.samples.at(-1)?.phase === 'end'
      ? Math.round((lifecycle.samples.at(-1).timestamp - lifecycle.samples[0].timestamp) * 1000)
      : null;
  }
  return {
    eventCount: events.length,
    phases: events.map((event) => event.phase),
    overlapObserved: overlapped,
    independentLiftAndSurvivorMoveObserved: independentLift,
    lifecycles: [...lifecycles.values()],
  };
}

async function readTrace(endpoint, elementId) {
  const value = await request(`${endpoint}/element/${encodeURIComponent(elementId)}/attribute/value`);
  return decodeTrace(value);
}

async function waitForTrace(endpoint, elementId, minEvents, timeoutMs = 12000) {
  const deadline = Date.now() + timeoutMs;
  const stableForMs = 750;
  let stableSince = Date.now();
  let previous = '';
  let events = [];
  while (Date.now() < deadline) {
    events = await readTrace(endpoint, elementId);
    const current = JSON.stringify(events);
    if (current !== previous) {
      previous = current;
      stableSince = Date.now();
    } else if (events.length >= minEvents && Date.now() - stableSince >= stableForMs) {
      return events;
    }
    await new Promise((resolve) => setTimeout(resolve, 200));
  }
  return events;
}

async function runScenario(endpoint, elementId, scenario) {
  const before = await readTrace(endpoint, elementId);
  const result = {name: scenario.name, actions: scenario.actions, beforeEventCount: before.length};
  report.scenarios.push(result);
  try {
    result.commandResult = await request(`${endpoint}/actions`, 'POST', {actions: scenario.actions}, 120000);
    result.commandAccepted = true;
  } catch (error) {
    result.commandAccepted = false;
    result.commandError = error.payload ?? error.message;
    return;
  }
  const events = await waitForTrace(endpoint, elementId, before.length + 1);
  result.trace = events.slice(before.length);
  result.analysis = analyzeIndependentLift(result.trace);
  result.traceObserved = result.trace.length > 0;
}

async function save() {
  writeFileSync(reportPath, `${JSON.stringify(report, null, 2)}\n`);
}

try {
  const created = await request('/session', 'POST', {
    capabilities: {
      alwaysMatch: {
        platformName: 'iOS',
        'appium:automationName': 'XCUITest',
        'appium:deviceName': 'iPhone 17 Pro',
        'appium:platformVersion': '26.5',
        'appium:udid': udid,
        'appium:app': appPath,
        'appium:processArguments': {args: ['--native-touch']},
        'appium:isHeadless': true,
        'appium:showXcodeLog': true,
        'appium:usePrebuiltWDA': true,
        'appium:wdaLocalPort': 8100,
        'appium:wdaLaunchTimeout': 300000,
        'appium:wdaStartupRetries': 1,
        'appium:noReset': false,
        'appium:newCommandTimeout': 90,
      },
    },
  }, 600000);
  sessionId = created.sessionId;
  report.session = {created: true, sessionId, capabilities: created.capabilities};
  report.wdaStatus = await request('/status', 'GET', undefined, 10000, 'http://127.0.0.1:8100');
  report.reference.webdriveragent = report.wdaStatus.build?.version ?? null;

  const endpoint = `/session/${encodeURIComponent(sessionId)}`;
  const element = await request(`${endpoint}/element`, 'POST', {
    using: 'accessibility id',
    value: 'native-touch-surface',
  });
  const elementId = element.ELEMENT ?? element['element-6066-11e4-a52e-4f735466cecf'];
  assert.ok(elementId, 'Native touch surface was not exposed as an accessibility element');
  report.surfaceElementId = elementId;
  const initialTrace = await readTrace(endpoint, elementId);
  assert.equal(initialTrace.length, 0, 'Native touch trace must start empty');

  await runScenario(endpoint, elementId, {
    name: 'single-pointer-move-control',
    actions: [
      {
        type: 'pointer',
        id: 'single-finger',
        parameters: {pointerType: 'touch'},
        actions: [
          {type: 'pointerMove', duration: 0, origin: 'viewport', x: 120, y: 350},
          {type: 'pointerDown', button: 0},
          {type: 'pause', duration: 150},
          {type: 'pointerMove', duration: 200, origin: 'pointer', x: 40, y: 0},
          {type: 'pause', duration: 150},
          {type: 'pointerUp', button: 0},
        ],
      },
    ],
  });

  await runScenario(endpoint, elementId, {
    name: 'symmetric-two-pointer-control',
    actions: [
      {
        type: 'pointer',
        id: 'symmetric-a',
        parameters: {pointerType: 'touch'},
        actions: [
          {type: 'pointerMove', duration: 0, origin: 'viewport', x: 120, y: 350},
          {type: 'pointerDown', button: 0},
          {type: 'pause', duration: 200},
          {type: 'pointerUp', button: 0},
        ],
      },
      {
        type: 'pointer',
        id: 'symmetric-b',
        parameters: {pointerType: 'touch'},
        actions: [
          {type: 'pointerMove', duration: 0, origin: 'viewport', x: 260, y: 350},
          {type: 'pointerDown', button: 0},
          {type: 'pause', duration: 200},
          {type: 'pointerUp', button: 0},
        ],
      },
    ],
  });

  await runScenario(endpoint, elementId, {
    name: 'staggered-two-pointer-equal-end-control',
    actions: [
      {
        type: 'pointer',
        id: 'staggered-a',
        parameters: {pointerType: 'touch'},
        actions: [
          {type: 'pointerMove', duration: 0, origin: 'viewport', x: 120, y: 350},
          {type: 'pointerDown', button: 0},
          {type: 'pause', duration: 300},
          {type: 'pointerUp', button: 0},
        ],
      },
      {
        type: 'pointer',
        id: 'staggered-b',
        parameters: {pointerType: 'touch'},
        actions: [
          {type: 'pause', duration: 100},
          {type: 'pointerMove', duration: 0, origin: 'viewport', x: 260, y: 350},
          {type: 'pointerDown', button: 0},
          {type: 'pause', duration: 200},
          {type: 'pointerUp', button: 0},
        ],
      },
    ],
  });

  await runScenario(endpoint, elementId, {
    name: 'simultaneous-two-pointer-one-moves-control',
    actions: [
      {
        type: 'pointer',
        id: 'moving-a',
        parameters: {pointerType: 'touch'},
        actions: [
          {type: 'pointerMove', duration: 0, origin: 'viewport', x: 120, y: 350},
          {type: 'pointerDown', button: 0},
          {type: 'pause', duration: 400},
          {type: 'pointerUp', button: 0},
        ],
      },
      {
        type: 'pointer',
        id: 'moving-b',
        parameters: {pointerType: 'touch'},
        actions: [
          {type: 'pointerMove', duration: 0, origin: 'viewport', x: 260, y: 350},
          {type: 'pointerDown', button: 0},
          {type: 'pause', duration: 200},
          {type: 'pointerMove', duration: 100, origin: 'pointer', x: 40, y: 0},
          {type: 'pause', duration: 100},
          {type: 'pointerUp', button: 0},
        ],
      },
    ],
  });

  await runScenario(endpoint, elementId, {
    name: 'overlapping-two-pointers-unequal-lifetimes',
    actions: [
      {
        type: 'pointer',
        id: 'finger-a',
        parameters: {pointerType: 'touch'},
        actions: [
          {type: 'pointerMove', duration: 0, origin: 'viewport', x: 120, y: 350},
          {type: 'pointerDown', button: 0},
          {type: 'pause', duration: 250},
          {type: 'pointerUp', button: 0},
        ],
      },
      {
        type: 'pointer',
        id: 'finger-b',
        parameters: {pointerType: 'touch'},
        actions: [
          {type: 'pause', duration: 100},
          {type: 'pointerMove', duration: 0, origin: 'viewport', x: 260, y: 350},
          {type: 'pointerDown', button: 0},
          {type: 'pause', duration: 250},
          {type: 'pointerMove', duration: 100, origin: 'pointer', x: 20, y: 0},
          {type: 'pause', duration: 200},
          {type: 'pointerUp', button: 0},
        ],
      },
    ],
  });

  await runScenario(endpoint, elementId, {
    name: 'single-pointer-cancel',
    actions: [
      {
        type: 'pointer',
        id: 'cancel-finger',
        parameters: {pointerType: 'touch'},
        actions: [
          {type: 'pointerMove', duration: 0, origin: 'viewport', x: 190, y: 500},
          {type: 'pointerDown', button: 0},
          {type: 'pause', duration: 100},
          {type: 'pointerCancel'},
        ],
      },
    ],
  });
} catch (error) {
  report.error = error.payload ?? error.stack ?? error.message;
  process.exitCode = 1;
} finally {
  if (sessionId) {
    try {
      await request(`/session/${encodeURIComponent(sessionId)}`, 'DELETE');
      report.session.deleted = true;
    } catch (error) {
      report.session.deleted = false;
      report.session.deleteError = error.payload ?? error.message;
      process.exitCode = 1;
    }
  }
  await save();
  console.log(JSON.stringify(report, null, 2));
}
