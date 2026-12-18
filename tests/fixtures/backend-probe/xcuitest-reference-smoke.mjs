import assert from 'node:assert/strict';
import {writeFileSync} from 'node:fs';

const [server, udid, appPath, reportPath] = process.argv.slice(2);
assert.ok(server && udid && appPath && reportPath, 'Pass server, simulator UDID, fixture path, and report path');

const report = {
  reference: {
    appium: '4.0.2',
    xcuitest: '13.9.3',
    webdriveragent: process.env.WDA_VERSION ?? null,
    expectedRuntime: 'iOS 26.5 on Xcode 26.6',
    targetRuntime: 'x86sim iOS 27.2 (24B8117)',
  },
  app: 'org.apm2xsm.backend-probe',
  contexts: [],
  outcomes: [],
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
  report.reference.webdriveragent = report.wdaStatus.build?.version ?? process.env.WDA_VERSION ?? null;

  const endpoint = `/session/${encodeURIComponent(sessionId)}`;
  let contexts;
  for (let attempt = 0; attempt < 30; attempt++) {
    contexts = await request(`${endpoint}/contexts`);
    const web = contexts.filter((context) => String(context).startsWith('WEBVIEW'));
    if (web.length) break;
    await new Promise((resolve) => setTimeout(resolve, 1000));
  }
  report.contexts = contexts;

  for (const context of contexts.filter((value) => String(value).startsWith('WEBVIEW'))) {
    const outcome = {context};
    report.outcomes.push(outcome);
    try {
      await request(`${endpoint}/context`, 'POST', {name: context});
      let marker;
      for (let attempt = 0; attempt < 30; attempt++) {
        marker = await request(`${endpoint}/execute/sync`, 'POST', {
          script: "return document.getElementById('marker')?.textContent ?? null",
          args: [],
        });
        if (marker && marker !== 'uninitialized') break;
        await new Promise((resolve) => setTimeout(resolve, 500));
      }
      outcome.marker = marker;

      const element = await request(`${endpoint}/element`, 'POST', {
        using: 'css selector',
        value: '#marker',
      });
      outcome.elementId = element.ELEMENT ?? element['element-6066-11e4-a52e-4f735466cecf'];
      assert.ok(outcome.elementId, 'Element response did not contain a WebDriver element ID');
      outcome.initialText = await request(
        `${endpoint}/element/${encodeURIComponent(outcome.elementId)}/text`,
      );

      await request(`${endpoint}/execute/sync`, 'POST', {
        script: 'location.reload()',
        args: [],
      });
      await new Promise((resolve) => setTimeout(resolve, 1500));
      try {
        outcome.oldHandleAfterReload = await request(
          `${endpoint}/element/${encodeURIComponent(outcome.elementId)}/text`,
        );
        outcome.oldHandleDisposition = 'still-readable';
      } catch (error) {
        outcome.oldHandleDisposition = 'rejected';
        outcome.oldHandleError = error.payload ?? error.message;
      }

      try {
        outcome.freshMarker = await request(`${endpoint}/execute/sync`, 'POST', {
          script: "return document.getElementById('marker')?.textContent ?? null",
          args: [],
        });
      } catch (error) {
        outcome.freshDocumentError = error.payload ?? error.message;
      }
    } catch (error) {
      outcome.error = error.payload ?? error.message;
    }
  }

  if (!report.outcomes.length) {
    report.note = 'Appium returned no WEBVIEW contexts before the observation deadline.';
    report.result = 'no-webview-contexts';
    process.exitCode = 1;
  }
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
