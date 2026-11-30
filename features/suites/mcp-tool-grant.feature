Feature: mcp-tool-grant

  @FA-96 @build
  Scenario: Foundry's Prism kernel decides every MCP tool call, grant and revocation: a call proceeds only under a live grant the visitor gave that server for that tool, signed by the key whose full fingerprint the grant names, within the grant's scope and effect class, and never reaches the network offline; only the workspace's owner grants, with consent in a live session, and the owner may always revoke
    Given the ToolGrant module in Foundry's Prism kernel, reached by the grant request prefix
    When the kernel is asked to call an MCP tool, to grant a tool to a server, or to revoke a grant
    Then a call is ok only when granted, live, signed, bound to the grant's key, in scope, within the granted effect class and not needing the network offline
    And a grant is ok only for the owning id in a live session with the visitor's consent and a known effect class, and the owner's revocation is always ok
    And every other request is refused by name, a fact word other than 1 counts as no, and a wrong version, a trailing word or an unknown kind is malformedGrantRequest
    And each answer is a theorem Lean proves by evaluation and an acceptance vector the compiled guest replays
