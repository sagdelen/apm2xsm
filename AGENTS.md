# Agent instructions

- M1 is a partial proof of concept, not full XCUITest compatibility or
  production readiness. Report implemented, verified, unverified, and
  unsupported behavior accurately; never claim a mocked test proves real
  simulator behavior.
- Stop at the end of each milestone and obtain explicit owner approval before
  starting the next milestone. Do not treat a successful test or an earlier
  milestone's approval as approval to continue.
- The M1 acceptance test must exercise the real WebdriverIO → Appium → x86sim
  path, including a Safari search for `42`, a passing assertion, and a
  deliberately failing assertion. Clearly distinguish expected failures from
  failures of the test infrastructure. Do not substitute mocks or a direct
  x86sim invocation for this end-to-end evidence.
- Do not commit Apple software, simulator runtimes, proprietary apps,
  credentials, private test data, or sensitive logs. Use only independently
  obtained, authorized local simulator assets; do not assume Simbox is needed.
- Keep changes focused, add tests for behavior changes, and document verified
  limitations and reproduction requirements.
