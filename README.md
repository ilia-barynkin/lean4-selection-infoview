# Lean Selection Infoview

**Lean Selection Infoview** is a VS Code extension that works alongside the official **Lean 4** extension. Place cursors on two or more different lines in a Lean file to see their results in a separate tab. Pausing the cursor card in the built-in Infoview freezes the companion view.

Open the Command Palette, run **Extensions: Install from VSIX…**, and select `lean-selection-infoview-0.2.0.vsix` from the repository root. [Companion extension guide](companion/README.md)

OpenAI Codex wrote all the code for this companion extension.

## Earlier prototype in the built-in Infoview

The earlier prototype adds per-line results to the built-in Lean Infoview. Select a block of text or place cursors on several lines. The panel shows the state at the end of each selected line, in source order. For tactics, it shows the remaining goals. For `#eval` and `#check`, it shows Lean’s messages. Click once in the editor to return to the current cursor position. Cards you pinned manually stay at the top.

To try the built prototype, run this command from the repository root. It opens the example in a new VS Code window.

```sh
code --new-window --extensionDevelopmentPath="$PWD/vscode-lean4" "$PWD/examples/Selection.lean"
```

Select the two `#eval` lines in the example. The first card shows `42` and the second shows `[3, 2, 1]`. Then select the three lines from `intro hp` through `exact hp` to follow the proof as its goals change. If the panel is closed, run **Lean 4: InfoView: Toggle InfoView** from the Command Palette.

For large selections, the Infoview initially displays 32 cards. Choose **Show more lines** to see the next group.

To build the prototype from a fresh clone, use Node.js 24 and npm. Run `npm ci`, then `npm run build`. The prototype is based on `leanprover/vscode-lean4` version `v0.0.242`.

## Upstream extension

This extension provides VS Code support for the Lean 4 theorem prover and programming language.

## Installing Lean 4

After installing this extension, a 'Welcome' page with a setup guide should open automatically. The setup guide provides platform-specific information on the following topics:
- Books and documentation resources
- Installing Lean 4
- Setting up a Lean 4 project
- Troubleshooting issues

If the setup guide does not open automatically, you can still open it manually by opening an empty file, clicking on the ∀-symbol in the top right and selecting 'Documentation…' > 'Show Setup Guide'.

  ![Setup guide with instructions for how to re-open the setup guide manually](https://github.com/leanprover/vscode-lean4/raw/HEAD/vscode-lean4/images/setup_guide.png)

## Using this extension

The [Lean 4 VS Code extension manual](https://github.com/leanprover/vscode-lean4/blob/master/vscode-lean4/manual/manual.md) provides a complete and detailed overview over all features provided by this VS Code extension. If you are new to Lean, you may find the first five subsections of the 'Interacting with Lean files' section in the manual to be very helpful.


## Developing the Lean 4 VS Code extension

See [Development](docs/dev.md).
