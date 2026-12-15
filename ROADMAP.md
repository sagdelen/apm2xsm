# Compatibility roadmap

The goal is full Appium XCUITest driver compatibility for existing test suites,
not merely a small proof of concept. This is a goal, not a claim that the
current backend can provide every upstream feature. The reference baseline is
XCUITest 13.9.3 at `827b353ab884172e6a29f02116d51427c992ddcd` and Appium
4.0.2; runtime evidence must name the exact x86sim, iOS and host versions.
Upstream version changes require a new inventory and differential review.

The [per-item inventory](COMPATIBILITY-INVENTORY.md) is the source of truth
for what is known, demonstrated, partial, missing or still unassessed. A unit
test is not a real-device demonstration, and a successful Linux test alone does
not prove parity with stock XCUITest. Do not turn uninvestigated entries into
claims of impossibility or use a blanket coverage percentage.

## What is already done

M1 proved a Safari search through WDIO, Appium and x86sim with a deliberate
negative assertion. M2 demonstrated a public UIKitCatalog scenario. M3
delivered and demonstrated a limited native and read-only Safari Inspector
baseline. The owner approved those demonstrated scopes; that was **not**
approval of complete XCUITest compatibility. See [COMPATIBILITY.md](COMPATIBILITY.md)
for actual M3 evidence and limitations.

## Implementation gate: backend feasibility

[The feasibility review (#34)](https://github.com/sagdelen/apm2xsm/issues/34)
blocks M4 implementation. M4–M8 below are provisional work buckets, not an
approved delivery sequence. Map each pinned contract item to the observable
behavior it needs, a shared backend primitive, platform applicability, and
evidence or a specific blocker. Use a representative probe per shared
primitive, not one redundant device run per alias. Reference-host access
[#13](https://github.com/sagdelen/apm2xsm/issues/13) should be pursued in
parallel rather than waiting until M8.

Initial discovery from the local x86sim 0.12.8 help lists `snapshot`,
`drag`, `swipe`, `pinch`, `inspect`, `push`, `location`, `privacy`, and
`biometric` commands. This establishes candidate primitives only. For
example, a swipe command does not establish W3C action sequencing, and
`inspect` does not establish deterministic attachment to an app WKWebView.
The first architecture probes should distinguish those behaviors on public
fixtures and dedicated devices before choosing an implementation.

Exit with a revised delivery plan and a list of release blockers: every
contract item must map to a disposition, with specific outstanding probes
or named external blockers. A blocker stays visible; it is not permission
to remove the item from the compatibility claim.

## Provisional milestones

The [project board](https://github.com/users/sagdelen/projects/6) and
[milestones](https://github.com/sagdelen/apm2xsm/milestones) track work and
its acceptance. Entries below are planned work, not implemented behavior.
Each milestone ends with an independently reproducible, hands-free WDIO ->
Appium -> x86sim demonstration, including an intentional negative control,
ordered screenshots and explicit limitations; commit and push the work and
obtain explicit owner approval before starting the next milestone.

| Milestone | Outcome | Work | Demo / approval |
| --- | --- | --- | --- |
| M4: inventory and native core | Establish the version-pinned contract and extend native hierarchy, selectors, state and input with evidence. | [#15](https://github.com/sagdelen/apm2xsm/issues/15), [#20](https://github.com/sagdelen/apm2xsm/issues/20), [#17](https://github.com/sagdelen/apm2xsm/issues/17), [#18](https://github.com/sagdelen/apm2xsm/issues/18) | [#16](https://github.com/sagdelen/apm2xsm/issues/16) |
| M5: web and hybrid | Discover and safely attach Safari and app web contexts; expand web actions and build reproducible fixtures. | [#19](https://github.com/sagdelen/apm2xsm/issues/19), [#21](https://github.com/sagdelen/apm2xsm/issues/21), [#14](https://github.com/sagdelen/apm2xsm/issues/14) | [#23](https://github.com/sagdelen/apm2xsm/issues/23) |
| M6: app and simulator lifecycle | Address app installation/reset, device settings, safe session isolation and crash recovery. | [#25](https://github.com/sagdelen/apm2xsm/issues/25), [#22](https://github.com/sagdelen/apm2xsm/issues/22), [#26](https://github.com/sagdelen/apm2xsm/issues/26) | [#29](https://github.com/sagdelen/apm2xsm/issues/29) |
| M7: extended upstream surface | Triage the remaining mobile APIs, settings, attributes, diagnostics and BiDi; implement feasible priorities and retain explicit gaps. | [#24](https://github.com/sagdelen/apm2xsm/issues/24), [#28](https://github.com/sagdelen/apm2xsm/issues/28) | [#27](https://github.com/sagdelen/apm2xsm/issues/27) |
| M8: validation and release readiness | Compare against stock XCUITest, assess reliability/performance, installation, privacy and distribution. | [#13](https://github.com/sagdelen/apm2xsm/issues/13), [#30](https://github.com/sagdelen/apm2xsm/issues/30), [#32](https://github.com/sagdelen/apm2xsm/issues/32), [#31](https://github.com/sagdelen/apm2xsm/issues/31) | [#33](https://github.com/sagdelen/apm2xsm/issues/33) |

Inventory changes can reveal new work; split issues as needed rather than
closing a broad issue because a small subset works. M5 implementation depends
on M4 approval, M6 on M5 approval, M7 on M6 approval and M8 on M7 approval.
The stock reference comparison [#13](https://github.com/sagdelen/apm2xsm/issues/13)
is an external evidence dependency that may be performed earlier if a suitable
Mac becomes available. The reusable differential harness is separate (#30).

## Contract and feasibility

Cover the pinned W3C/Appium HTTP routes and inherited behavior, XCUITest
extensions and `mobile:` commands, capabilities, locators, settings, element
attributes and BiDi. Account for screenshots/recording, file transfer,
permissions, location, notifications, biometrics, logs and performance,
localization/network, XCTest bundles, certificates/keychain/pasteboard,
hardware controls and streaming. Each item needs a precise behavior and
evidence or an honest unresolved status.

The immediate execution target is an iOS simulator on x86sim/Linux/WSL2.
Real-device, tvOS, watchOS, macOS-host-only and WDA-dependent upstream entries
must remain visible and be separately evaluated; no decision that they are
compatible, impossible or outside the final goal is implied by this roadmap.
An unsupported or unknown item is a gap, not full compatibility. A release
or full-parity claim needs an explicit scope, complete evidence against the
pinned contract and owner approval; otherwise publish the remaining gaps.

Stock comparison needs an appropriately licensed Mac, Xcode and compatible
simulator/runtime. Until available, #13 remains unverified. Corporate test
data and proprietary apps must not be shared or committed; a private pilot,
if later authorized, should report only sanitized outcomes. Do not commit Apple
runtime assets, credentials or sensitive logs.
