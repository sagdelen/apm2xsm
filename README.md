# apm2xsm

An experimental Appium driver project intended to run WebdriverIO and other
Appium tests against [x86sim](https://github.com/x86sim/x86sim) iOS simulators
on Linux.

> **Status: not implemented.** There is no working driver, installation
> procedure, or compatibility guarantee yet.

## Goal

The long-term goal is compatibility with Appium's XCUITest driver so existing
test suites can run against x86sim with as few changes as possible. The project
will document supported commands, selectors, capabilities, and known
differences; compatibility must be established through testing, not assumed.

The intended path is:

1. Prove the WebdriverIO -> Appium -> x86sim path with a Safari search for `42`,
   including a passing assertion and a deliberately failing assertion.
2. Exercise a public sample app with a more involved 5-7 step scenario.
3. Expand and validate compatibility against a documented XCUITest driver
   compatibility matrix.

The first two milestones are proofs of concept, not evidence of full driver
compatibility or production readiness. An MCP server or browser viewer is not
intended to be required to run tests.

## Project boundaries

This project is independent of Appium and x86sim. It does not contain or
distribute Apple software, simulator runtimes, Xcode, or proprietary application
code. Users are responsible for obtaining third-party components and complying
with their respective licenses and terms. x86sim is the simulator backend;
Simbox is not intended to be required.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md). The project is at the initial planning
stage, so there is no development or test command yet.

## License

[MIT](LICENSE). Third-party software remains subject to its own licenses.
