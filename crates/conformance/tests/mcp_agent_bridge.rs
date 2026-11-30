//! The `mcp-agent-bridge` suite: one test per scenario in `features/suites/mcp-agent-bridge.feature`.
use std::path::PathBuf;
use std::process::Command;

/// `FA-97`: Opened with #mcp, Studio lets an agent act through foundry-mcp-bridge on the visitor's computer: the bridge's key is granted once by the visitor's own confirmation, each call is verified as signed, fresh and unseen before Foundry's Prism kernel decides it, nothing runs without the kernel's ok, and every answer is signed by the page's own key, which the bridge pins
#[test]
fn mcp_agent_bridge_fa_97() {
    // The adapter is lifted from host.js as written and driven by a stand-in bridge with real keys.
    let root = PathBuf::from(env!("CARGO_MANIFEST_DIR")).join("../..");
    let output = Command::new("node")
        .args(["--test", "--test-reporter=tap"])
        .arg(root.join("studio/tools/mcp_agent_bridge.test.mjs"))
        .output()
        .expect("the locked SDK supplies Node");
    let report = String::from_utf8_lossy(&output.stdout);
    // A run that skipped, filtered or lost a test is not the oracle.
    assert!(
        output.status.success() && report.lines().any(|l| l == "# pass 5"),
        "{report}"
    );
}
