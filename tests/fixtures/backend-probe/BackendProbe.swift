import UIKit
import WebKit

@main
final class BackendProbe: UIResponder, UIApplicationDelegate {
    var window: UIWindow?

    func application(
        _ application: UIApplication,
        didFinishLaunchingWithOptions options: [UIApplication.LaunchOptionsKey: Any]? = nil
    ) -> Bool {
        let window = UIWindow(frame: UIScreen.main.bounds)
        window.rootViewController = ProbeController()
        window.makeKeyAndVisible()
        self.window = window
        return true
    }
}

private final class ProbeController: UIViewController {
    private let selector = UISegmentedControl(items: ["Web Views", "Native Touch"])
    private let content = UIView()
    private lazy var webViews = UIStackView(arrangedSubviews: [
        makeWebView(marker: "fixture-A"),
        makeWebView(marker: "fixture-B")
    ])
    private let touchSurface = TouchSurface()

    override func viewDidLoad() {
        super.viewDidLoad()
        view.backgroundColor = .systemBackground
        webViews.axis = .vertical
        webViews.distribution = .fillEqually
        selector.selectedSegmentIndex = ProcessInfo.processInfo.arguments.contains("--native-touch") ? 1 : 0
        selector.addTarget(self, action: #selector(selectProbe), for: .valueChanged)
        let layout = UIStackView(arrangedSubviews: [selector, content])
        layout.axis = .vertical
        layout.spacing = 12
        layout.translatesAutoresizingMaskIntoConstraints = false
        view.addSubview(layout)
        let safe = view.safeAreaLayoutGuide
        NSLayoutConstraint.activate([
            layout.topAnchor.constraint(equalTo: safe.topAnchor, constant: 12),
            layout.bottomAnchor.constraint(equalTo: safe.bottomAnchor, constant: -12),
            layout.leadingAnchor.constraint(equalTo: safe.leadingAnchor, constant: 12),
            layout.trailingAnchor.constraint(equalTo: safe.trailingAnchor, constant: -12)
        ])
        selectProbe()
    }

    @objc private func selectProbe() {
        content.subviews.forEach { $0.removeFromSuperview() }
        let probe: UIView = selector.selectedSegmentIndex == 0 ? webViews : touchSurface
        probe.translatesAutoresizingMaskIntoConstraints = false
        content.addSubview(probe)
        NSLayoutConstraint.activate([
            probe.topAnchor.constraint(equalTo: content.topAnchor),
            probe.bottomAnchor.constraint(equalTo: content.bottomAnchor),
            probe.leadingAnchor.constraint(equalTo: content.leadingAnchor),
            probe.trailingAnchor.constraint(equalTo: content.trailingAnchor)
        ])
    }

    private func makeWebView(marker: String) -> WKWebView {
        let configuration = WKWebViewConfiguration()
        configuration.userContentController.addUserScript(WKUserScript(
            source: "document.getElementById('marker').textContent = '\(marker)';",
            injectionTime: .atDocumentEnd,
            forMainFrameOnly: true
        ))
        let webView = WKWebView(frame: .zero, configuration: configuration)
        webView.isInspectable = true
        guard let url = Bundle.main.url(forResource: "probe", withExtension: "html") else {
            preconditionFailure("Missing probe.html")
        }
        webView.loadFileURL(url, allowingReadAccessTo: url)
        return webView
    }
}

private final class TouchSurface: UIView {
    private var ids: [ObjectIdentifier: Int] = [:]
    private var nextId = 0
    private var sequence = 0
    private var recordedEvents: [TouchEvent] = []
    private let trace = TouchTrace()

    init() {
        super.init(frame: .zero)
        isMultipleTouchEnabled = true
        backgroundColor = .secondarySystemBackground
        isAccessibilityElement = true
        accessibilityLabel = "Native touch surface"
        accessibilityIdentifier = "native-touch-surface"
        accessibilityValue = "[]"
    }

    required init?(coder: NSCoder) { fatalError("Unsupported initializer") }

    override func touchesBegan(_ touches: Set<UITouch>, with event: UIEvent?) {
        for touch in touches {
            ids[ObjectIdentifier(touch)] = nextId
            nextId += 1
        }
        record("begin", touches)
    }

    override func touchesMoved(_ touches: Set<UITouch>, with event: UIEvent?) {
        record("move", touches)
    }

    override func touchesEnded(_ touches: Set<UITouch>, with event: UIEvent?) {
        finish("end", touches)
    }

    override func touchesCancelled(_ touches: Set<UITouch>, with event: UIEvent?) {
        finish("cancel", touches)
    }

    private func finish(_ phase: String, _ touches: Set<UITouch>) {
        record(phase, touches, ending: true)
        for touch in touches {
            ids.removeValue(forKey: ObjectIdentifier(touch))
        }
    }

    private func record(_ phase: String, _ touches: Set<UITouch>, ending: Bool = false) {
        let changed = touches.map { touch -> TouchSample in
            guard let id = ids[ObjectIdentifier(touch)] else {
                preconditionFailure("Touch callback without a corresponding begin")
            }
            let point = touch.location(in: self)
            return TouchSample(id: id, timestamp: touch.timestamp, x: point.x, y: point.y)
        }.sorted { $0.id < $1.id }
        let ended = ending ? Set(changed.map(\.id)) : []
        let active = ids.values.filter { !ended.contains($0) }.sorted()
        let event = TouchEvent(sequence: sequence, phase: phase, active: active, changed: changed)
        recordedEvents.append(event)
        do {
            let data = try JSONEncoder().encode(recordedEvents)
            accessibilityValue = String(decoding: data, as: UTF8.self)
        } catch {
            preconditionFailure("Could not encode native touch trace: \(error)")
        }
        trace.append(event)
        sequence += 1
    }
}

private struct TouchSample: Encodable, Sendable {
    let id: Int
    let timestamp: TimeInterval
    let x: CGFloat
    let y: CGFloat
}

private struct TouchEvent: Encodable, Sendable {
    let sequence: Int
    let phase: String
    let active: [Int]
    let changed: [TouchSample]
}

private final class TouchTrace: Sendable {
    private let queue = DispatchQueue(label: "touch-trace")
    private let url = URL.documentsDirectory.appendingPathComponent("touch-events.jsonl")

    init() {
        do {
            try Data().write(to: url)
        } catch {
            fatalError("Could not initialize native touch trace: \(error)")
        }
    }

    func append(_ event: TouchEvent) {
        queue.async { [url] in
            do {
                let handle = try FileHandle(forWritingTo: url)
                try handle.seekToEnd()
                let data = try JSONEncoder().encode(event) + Data([10])
                try handle.write(contentsOf: data)
                try handle.close()
            } catch {
                fatalError("Could not record native touch event: \(error)")
            }
        }
    }
}
