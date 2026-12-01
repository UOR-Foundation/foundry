Feature: screen-lock-studio

  @FA-99 @build
  Scenario: Studio offers Lock under Help in the Prism ID menu and on Ctrl+Alt+L once the kernel answers lock requests: the first lock binds a platform passkey (Windows Hello, Face ID or a fingerprint) to the visitor's Prism ID and keeps its record sealed to that ID, the locked screen covers every control and survives a reload, five idle minutes lock it as the kernel decides, it unlocks only on the kernel's unlocked for the facts read from a fresh assertion by that passkey, and its theme selector changes Studio's theme without unlocking and keeps the choice for the visitor sealed to their Prism ID
    Given Studio with a Prism ID and a kernel that answers lock requests
    When the visitor chooses Lock, presses Ctrl+Alt+L, or leaves Foundry idle
    Then a passkey is bound to the Prism ID on the first lock and the locked screen is shown as a modal dialog
    And any key or tap asks for the passkey, and the facts of its assertion are what the kernel is asked
    And the screen closes only on the kernel's unlocked, and a forged, replayed, other-device or unverified assertion leaves it locked
    And a reload while locked shows the locked screen again, and a kernel with no answer offers no Lock
    And choosing Immersive, Dark or Light from the selector at the top right sets Foundry's Appearance, leaves the screen locked, and is kept sealed to the Prism ID
