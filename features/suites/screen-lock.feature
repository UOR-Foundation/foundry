Feature: screen-lock

  @FA-98 @build
  Scenario: Foundry's Prism kernel decides the screen lock: whoever is at the screen may lock it, five minutes without input locks it and less never does, and it unlocks only for a passkey bound to the visitor's Prism ID on this device whose assertion saw and verified the person, answers this lock's fresh challenge and verifies under the bound key
    Given the ScreenLock module in Foundry's Prism kernel, reached by the lock request prefix
    When the kernel is asked to lock now, whether an idle time locks, or to unlock with the facts the shell established about a passkey assertion
    Then lock now is always locked, an idle time of 300 seconds or more is locked and less is awake
    And unlock is unlocked only when a passkey is bound, the person was present and verified, the assertion answers this lock's challenge, its signature verifies and the challenge is fresh
    And every other unlock is refused by name, a fact word other than 1 counts as no, and a wrong version, a missing or trailing word or an unknown kind is malformedLockRequest
    And each answer is a theorem Lean proves by evaluation and an acceptance vector the compiled guest replays
