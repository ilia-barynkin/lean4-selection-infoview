# Lean Selection Infoview

Select a block of Lean code or place cursors on several lines. The **Lean Selection Infoview** tab shows each line of source code alongside its proof goals or messages, including the output of `#eval` and `#check`. It uses the server started by the official **Lean 4** extension.

The tab closes when you return to a single cursor. For large selections, it initially shows 32 lines. Choose **Show more lines** to see the next group. If you close the tab while several lines are still selected, run **Lean Selection Infoview: Show Selected Lines** to reopen it.

## Installing from a VSIX

Open the VS Code Command Palette (`Ctrl+Shift+P`), run **Extensions: Install from VSIX…**, and select `lean-selection-infoview-0.1.1.vsix`. The Extensions view will list **Lean Selection Infoview** alongside **Lean 4**.

If you previously installed the prototype that used the `leanprover.lean4` identifier, reinstall the official Lean 4 extension and reload the window. [Official Lean 4 VSIX, version 0.0.242](https://open-vsx.org/api/leanprover/lean4/0.0.242/file/leanprover.lean4-0.0.242.vsix)

## Authorship

OpenAI Codex wrote all the code for this companion extension.
