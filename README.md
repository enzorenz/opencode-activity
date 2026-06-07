# opencode-activity

OpenCode TUI plugin that shows a live activity indicator in `session_prompt_right`. Know at a glance whether the current session is active, idle, waiting on input, stalled — and which agent or subagent is doing the work.

## Features

- **Activity state** — `active now`, `last activity 8s ago`, `retrying`, `possibly stalled`
- **Agent & tool indicator** — see which agent is active and what tool it's running
- **Subagent delegation tracking** — when the orchestrator delegates to `fixer`/`explorer`/`oracle`/etc., the indicator shows `orchestrator → fixer` with the task description
- **Session duration & token counter** — optional display of uptime, token usage, and cost
- **Agent-specific colors** — each agent type gets a distinct color (orchestrator=blue, fixer=green, explorer=cyan, oracle=purple, etc.), overridable via config
- **Input-blocking detection** — `waiting on permission` and `waiting on question`
- **Zero token consumption** — runs entirely client-side in the TUI

## How It Looks

```
Minimal (defaults):
  active now

With agent + tool:
  orchestrator • Edit • active now

Subagent delegation (orchestrator → fixer):
  orchestrator → fixer • fix bug in src/tui.tsx • active now

All options enabled:
  orchestrator → oracle • reviewing PR #42 • 5m 12s • ↑12.3k ↓8.1k • ¢42 • active now

Idle session:
  orchestrator • last activity 30s ago

Waiting on user:
  waiting on permission
  waiting on question

Error / stalled:
  possibly stalled 2m ago
  retrying 12s ago
```

State colors: **green** (active), **yellow** (waiting/retry), **red** (stalled), **gray** (idle). Agent labels use agent-specific colors when the status tone is neutral.

## Install

```sh
opencode plugin install opencode-activity
```

## Configuration

Add to `~/.config/opencode/tui.json`:

```json
{
  "$schema": "https://opencode.ai/tui.json",
  "plugin": [
    [
      "opencode-activity",
      {
        "showAgent": true,
        "showTool": true,
        "showDuration": true,
        "showTokens": true,
        "showCost": true
      }
    ]
  ]
}
```

Or in `~/.config/opencode/opencode.json`:

```json
{
  "plugin": [
    [
      "opencode-activity",
      {
        "showAgent": true,
        "showTool": true
      }
    ]
  ]
}
```

## Options

| Option | Type | Default | Description |
|--------|------|---------|-------------|
| `activeWindowMs` | `number` | `5000` | Activity age (ms) still considered "active now" |
| `stalledWindowMs` | `number` | `60000` | Activity age (ms) that triggers "possibly stalled" |
| `showAgent` | `boolean` | `false` | Show active agent name and delegation chains (`orchestrator → fixer`) |
| `showTool` | `boolean` | `false` | Show running tool name or subtask description |
| `showDuration` | `boolean` | `false` | Show session duration (`3m 45s`) |
| `showTokens` | `boolean` | `false` | Show token usage (`↑12.3k ↓8.1k`) |
| `showCost` | `boolean` | `false` | Show session cost (`$0.42`) |
| `agentColors` | `object` | _see below_ | Override agent-to-color mapping (key = agent name, value = theme color) |

If `stalledWindowMs` is set lower than `activeWindowMs`, the plugin automatically pushes it above the active window.

## Agent Colors

The following agent colors are used by default and can be overridden with the `agentColors` option (keys map to theme color tokens):

| Agent | Default Color |
|-------|---------------|
| `orchestrator` | `primary` |
| `fixer` | `success` |
| `explorer` | `info` |
| `oracle` | `secondary` |
| `designer` | `accent` |
| `general` | `success` |
| `librarian` | `textMuted` |

To override:

```json
{
  "plugin": [
    [
      "opencode-activity",
      {
        "showAgent": true,
        "agentColors": {
          "fixer": "accent",
          "explorer": "warning"
        }
      }
    ]
  ]
}
```

## License

MIT
