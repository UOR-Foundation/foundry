Feature: mcp-agent-bridge

  @FA-97 @build
  Scenario: Opened with #mcp, Studio lets an agent act through foundry-mcp-bridge on the visitor's computer: the bridge's key is granted once by the visitor's own confirmation, each call is verified as signed, fresh and unseen before Foundry's Prism kernel decides it, nothing runs without the kernel's ok, and every answer is signed by the page's own key, which the bridge pins
    Given Studio opened with #mcp and a bridge offering its key on ws://127.0.0.1:7357
    When the visitor confirms or declines the grant, and the bridge sends calls that are signed, forged, stale, replayed or for an unknown tool
    Then the grant is asked of the kernel with the visitor's consent and kept only on ok, and the hello is signed by the page's own key
    And each call reaches the kernel with the facts Studio established, a forged, stale or replayed call as unsigned and an unknown tool as one no grant allows
    And a handler runs only on the kernel's ok, and every answer is signed, so the bridge can tell it came from the paired page
