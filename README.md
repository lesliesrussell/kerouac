# kerouac

A quiet, forward-only Markdown editor built with Bun, TypeScript, and Electrobun 2.0.8. Write a line, press Enter, keep going. No Lisp runtime or extensions.

The active line stays at the center of the window. Enter seals the entire line and starts a blank one. Earlier lines move upward with 80%, 60%, 40%, 20%, then 0% opacity. The fifth line is completely invisible; older text is never sent to the view. The active paragraph soft wraps at the editor margin without horizontal scrolling. Visual wraps do not add newlines to the file; only Enter seals a line. The caret stays vertically centered as the paragraph grows. Committed text keeps the same font, width, and soft wrapping in context. The context area shows its most recent five visual rows without scrollback; older overflow is hidden. Punctuation, Unicode, and Markdown syntax remain plain text.

Backward deletion is disabled by default. The footer’s **Backspace: off/on** button or the **Enable/Disable backspace** palette command toggles it and remembers your choice. While off, Backspace (including word/line variants), Ctrl-u and Ctrl-w cannot delete backward. Forward deletion and macOS autocorrect remain available. You can revise the current line. You cannot move, scroll, undo, or delete into a sealed line. Multiline paste seals all completed lines. Opening a file preserves its content, adds a newline if necessary, shows its fading tail, and starts a blank line at the end.

## Run

Install [Bun](https://bun.sh/) on macOS or Windows, then:

```sh
bun install --frozen-lockfile
bun run prepare:sdk
bun run dev
```

Electrobun downloads its pinned native SDK/toolchain on first preparation. The UI runs in the system webview (WKWebView on macOS, WebView2 on Windows). No server or external account is required at runtime. Windows needs the WebView2 runtime.

```sh
bun run check
bun test tests
bun run build
```

The development bundle appears in `build/dev-<platform>-<architecture>/`. On this Mac: `build/dev-macos-arm64/kerouac-dev.app`. Build on each target OS; the GitHub Actions workflow builds macOS and Windows separately. `bun run package` creates stable-channel installers and SHA-256 checksums. The manual **Package installers (unsigned)** workflow builds Mac Apple Silicon, Mac Intel, and Windows x64 packages. Signing credentials are not configured yet. See [distribution instructions](docs/distribution.md) for downloads, signing, and release checks.

## Commands

`C` means Control; `M` means Alt / Option. These mappings use Control on both platforms. File actions also live in the command palette.

| Keys | Action |
| --- | --- |
| Alt-x / C-Shift-p | Open command palette |
| C-x C-s / Cmd-s | Save |
| C-x C-w | Save as |
| C-x C-f | Open file |
| C-x b | New document |
| C-f / C-b | Forward / backward character |
| M-f / M-b | Forward / backward word |
| C-a / C-e | Start / end of current line |
| C-d / Backspace | Delete forward / backward |
| C-k / C-u / M-d | Kill to end / start / next word |
| C-w | Kill selection or previous word |
| C-y | Yank killed text |
| C-/ / C-z / Cmd-z | Undo within current line |
| C-Shift-z / Cmd-Shift-z | Redo within current line |
| C-g | Cancel prefix / palette |
| C-h | Keyboard guide |
| Cmd-q (macOS) / Alt-F4 (Windows) | Quit |

Enter always seals the complete line, regardless of cursor position. Up/down and page commands do not expose history. C-v keeps its Emacs page-forward meaning (blocked); use the native Paste context menu or Shift-Insert on Windows. On macOS, Cmd-v pastes normally. Palette commands include theme switching and opening the recovery folder.

## Saving and recovery

First save asks for a `.md` filename and opens a native folder picker. Existing unrelated files are never overwritten. Once a file is chosen, Enter writes the completed line and newline to it automatically. Unsaved documents keep their writing in the recovery draft until first save. File saves replace the current file atomically. If the file changed outside kerouac, save is blocked; use Save as to preserve both versions. This protects against ordinary external edits; simultaneous writes from another process during the final save are not locked out.

Each edit is queued and written to a local recovery draft. The status indicates when the draft is protected. On restart, the latest session is restored. Switching away from unsaved writing asks whether to retain an archived Markdown draft first; cancel to save explicitly instead. Choose **Show recovery drafts in Finder / Explorer** in the command palette to locate archived drafts.

Recovery location:

- macOS: `~/Library/Application Support/kerouac/`
- Windows: `%LOCALAPPDATA%\kerouac\`

Drafts are local, unencrypted files. Quitting through the palette or Command-q flushes queued edits to the recovery draft. Closing the window preserves the recovery draft, but does not automatically save the chosen Markdown file. Reopen kerouac and save to update it. The draft protects acknowledged edits; a forced termination before the latest edit reaches disk can lose that edit. Run one app instance at a time; multi-instance draft coordination is not implemented.

## Validation

Bun tests cover sealed text, fading, multiline paste, Unicode, and reopened-file behavior. TypeScript checks and a macOS ARM64 native build were run locally. Windows builds and native visual interaction still need platform testing; CI is configured but has not been run here.

Electrobun is the single desktop host; Buntralino is not needed. See the [Electrobun documentation](https://docs.electrobun.dev/electrobun/) for native packaging and signing.
