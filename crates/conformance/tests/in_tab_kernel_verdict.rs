//! The `in-tab-kernel-verdict` suite: one test per scenario in `features/suites/in-tab-kernel-verdict.feature`.
use std::path::PathBuf;
use std::process::Command;

/// `FA-86`: A proof verdict is decided by the Prism guest from addresses the tab derived and the result of a kernel run in the tab, never from a server reply
#[test]
fn in_tab_kernel_verdict_fa_86() {
    let root = PathBuf::from(env!("CARGO_MANIFEST_DIR")).join("../..");
    let output = Command::new("node")
        .args(["--test", "--test-reporter=tap"])
        .arg(root.join("studio/tools/in_tab_kernel_verdict.test.mjs"))
        .output()
        .expect("the locked SDK supplies Node");
    let report = String::from_utf8_lossy(&output.stdout);
    assert!(
        output.status.success(),
        "{report}\n{}",
        String::from_utf8_lossy(&output.stderr)
    );
    // A run that skipped, filtered or lost a test is not the oracle.
    for required in [
        "# tests 9",
        "# pass 9",
        "# fail 0",
        "# cancelled 0",
        "# skipped 0",
        "# todo 0",
    ] {
        assert!(
            report.lines().any(|line| line == required),
            "incomplete oracle: {report}"
        );
    }
}

/// `FA-90`: A published app's answer is decided by the rule judge in Foundry's Prism kernel: the first rule whose conditions all hold decides, otherwise decides when none does, and a request outside the fields' bounds is refused
#[test]
fn rule_judge_fa_90() {
    // Lean proves every ruleWords theorem by evaluation (`just app`), and the kernel gate replays each
    // as an acceptance vector in the compiled guest; this holds the two to each other and to dispatch.
    let judge = include_str!("../../../app/src/RuleJudge.lex.tex");
    let kernel = include_str!("../../../app/src/ForgeKernel.lex.tex");
    assert!(
        kernel.contains("(RuleJudge::dispatchRule (sliceOf value 5")
            && kernel.contains("(ruleAcceptance))")
    );
    let theorems = judge.matches("name: ruleWords_").count();
    let vectors = kernel.matches("request := 0x72756c6520").count();
    assert_eq!(theorems, vectors);
    assert!(theorems >= 9);
}

/// `FA-91`: A private workspace opens only for the Prism id that owns it, on a device with a live session and its current boundary key; a record is read only when authentic and in place and stored only sealed; the workspace kept before an id moves in once; and Foundry's Prism kernel names every refusal
#[test]
fn private_workspace_fa_91() {
    // Lean proves every workspaceWords theorem by evaluation (`just app`) and the kernel gate replays
    // each as an acceptance vector in the compiled guest; this holds the two to each other and to dispatch.
    let workspace = include_str!("../../../app/src/WorkspaceProofs.lex.tex");
    let kernel = include_str!("../../../app/src/ForgeKernel.lex.tex");
    assert!(kernel.contains("(Workspace::dispatchWorkspace (sliceOf value 10"));
    let theorems = workspace.matches("name: workspaceWords_").count();
    assert_eq!(
        theorems,
        kernel.matches("request := 0x776f726b737061636520").count()
    );
    assert!(theorems >= 19 && kernel.contains("(workspaceAcceptance))))"));
}

/// `FA-93`: Studio keeps a visitor's work sealed to their Prism ID: each record is sealed as it is stored and opened as it is read, only as Foundry's Prism kernel answers; the work kept before moves in once; a removed device's work is cleared; and the visitor is told each outcome in one sentence
///
/// Here, every request Studio's sealed store makes, asked of the guest Studio pins; the sealing itself runs in
/// Chromium in Studio CI (`studio/tools/storage_request_browser.mjs`), where the shell is built.
#[test]
fn private_workspace_fa_93() {
    pinned_guest_passes("the pinned guest answers every workspace request Studio makes, as Studio acts on it (FA-93)");
}

/// `FA-94`: Foundry's Prism kernel decides each record another device of the visitor's Prism ID sends: the newer copy wins, a tie goes the same way on both devices so they converge, and nothing unauthentic, misplaced, device-local or over quota enters
#[test]
fn private_workspace_fa_94() {
    // Lean proves the three merge theorems and every merge word by evaluation (`just app`), and the kernel
    // gate replays each word as an acceptance vector; this holds them to each other and to dispatch.
    let workspace = include_str!("../../../app/src/Workspace.lex.tex");
    let proofs = include_str!("../../../app/src/WorkspaceProofs.lex.tex");
    let kernel = include_str!("../../../app/src/ForgeKernel.lex.tex");
    assert!(
        workspace.contains("name: mergeCode,")
            && workspace.contains("=? 5) && ((prim length words : Nat) =? 14)")
    );
    for theorem in [
        "mergeNeverTakesOlderHolds",
        "mergeConvergesHolds",
        "mergeTakesOnlyWhatMayEnterHolds",
    ] {
        assert!(proofs.contains(&format!("name: {theorem},")), "{theorem}");
    }
    let words = proofs.matches("name: workspaceWords_merge").count();
    // "workspace 0100000005000000": version 1, kind 5.
    let vectors = kernel
        .matches("request := 0x776f726b73706163652030313030303030303035303030303030")
        .count();
    assert_eq!(words, vectors);
    assert!(words >= 13);
}

/// `FA-95`: Studio brings the visitor's work to their other devices app by app: the pages of one Prism ID meet on the frame's sealed channel, connect directly, take the newer copy of each app as Foundry's Prism kernel decides, check every byte through Import before replacing anything, keep an app a window shows until it closes, follow deletions, and keep what arrives sealed
///
/// Here, the merge requests Studio sends, asked of the guest it pins; two browsers sync in Studio CI
/// (`studio/tools/storage_request_browser.mjs`).
#[test]
fn private_workspace_fa_95() {
    pinned_guest_passes("the pinned guest decides the merge requests Studio sync sends (FA-95)");
}

/// `FA-96`: Foundry's Prism kernel decides every MCP tool call, grant and revocation: a call proceeds only under a live grant the visitor gave that server for that tool, signed by the key whose full fingerprint the grant names, within the grant's scope and effect class, and never reaches the network offline; only the workspace's owner grants, with consent in a live session, and the owner may always revoke
#[test]
fn mcp_tool_grant_fa_96() {
    // Lean proves the eleven ToolGrant theorems and every grantWords answer by evaluation (`just app`),
    // and the kernel gate replays each answer as an acceptance vector; this holds them to each other and
    // to dispatch. "grant " is 0x6772616e7420. `p` is the proofs, `k` the kernel.
    let p = include_str!("../../../app/src/ToolGrantProofs.lex.tex");
    let k = include_str!("../../../app/src/ForgeKernel.lex.tex");
    let words = p.matches("name: grantWords_").count();
    assert!(
        k.contains("ToolGrant::dispatchGrant (sliceOf value 6") && k.contains("(grantAcceptance))")
    );
    assert_eq!(words, k.matches("request := 0x6772616e7420").count());
    assert!(words >= 23 && p.matches("Holds,").count() == 11);
}

/// `FA-98`: Foundry's Prism kernel decides the screen lock: whoever is at the screen may lock it, five minutes without input locks it and less never does, and it unlocks only for a passkey bound to the visitor's Prism ID on this device whose assertion saw and verified the person, answers this lock's fresh challenge and verifies under the bound key
#[test]
fn screen_lock_fa_98() {
    // As FA-96: every lockWords answer is a vector the kernel replays, and the six unlock facts and the
    // idle limit each have their theorem. "lock " is 0x6c6f636b20; the two extra vectors are shapes words cannot reach.
    let p = include_str!("../../../app/src/ScreenLockProofs.lex.tex");
    let k = include_str!("../../../app/src/ForgeKernel.lex.tex");
    let words = p.matches("name: lockWords_").count();
    assert!(k.contains("dispatchLock (sliceOf value 5") && k.contains("(lockAcceptance))"));
    assert_eq!(words + 2, k.matches("request := 0x6c6f636b20").count());
    assert!(words >= 13 && p.matches("Holds,").count() == 8);
}

/// The named test of `studio/tools/in_tab_kernel_verdict.test.mjs` passed, asked of the guest Studio pins.
fn pinned_guest_passes(name: &str) {
    node_test_passes("in_tab_kernel_verdict", |l| {
        l.starts_with("ok ") && l.ends_with(name)
    });
}

/// `FA-97`: Opened with #mcp, Studio lets an agent act through foundry-mcp-bridge on the visitor's computer: the bridge's key is granted once by the visitor's own confirmation, each call is verified as signed, fresh and unseen before Foundry's Prism kernel decides it, nothing runs without the kernel's ok, and every answer is signed by the page's own key, which the bridge pins
#[test]
fn mcp_agent_bridge_fa_97() {
    // The adapter is lifted from host.js as written and driven by a stand-in bridge with real keys. A run that skipped,
    // filtered or lost a test is not the oracle.
    node_test_passes("mcp_agent_bridge", |l| l == "# pass 5");
}

/// `FA-99`: Studio offers Lock under Help in the Prism ID menu and on Ctrl+Alt+L once the kernel answers lock requests: the first lock binds a platform passkey (Windows Hello, Face ID or a fingerprint) to the visitor's Prism ID and keeps its record sealed to that ID, the locked screen covers every control and survives a reload, five idle minutes lock it as the kernel decides, it unlocks only on the kernel's unlocked for the facts read from a fresh assertion by that passkey, and its theme selector changes Studio's theme without unlocking and keeps the choice for the visitor sealed to their Prism ID
#[test]
fn screen_lock_studio_fa_99() {
    // The lock is lifted from host.js as written and driven by a stand-in authenticator that signs real assertions.
    node_test_passes("screen_lock", |l| l == "# pass 6");
}

/// `studio/tools/<file>.test.mjs` passed under Node, and some line of its TAP report meets `wanted`.
fn node_test_passes(file: &str, wanted: impl Fn(&str) -> bool) {
    let root = PathBuf::from(env!("CARGO_MANIFEST_DIR")).join("../..");
    let output = Command::new("node")
        .args(["--test", "--test-reporter=tap"])
        .arg(root.join(format!("studio/tools/{file}.test.mjs")))
        .output()
        .expect("the locked SDK supplies Node");
    let report = String::from_utf8_lossy(&output.stdout);
    assert!(
        output.status.success() && report.lines().any(wanted),
        "{report}"
    );
}
