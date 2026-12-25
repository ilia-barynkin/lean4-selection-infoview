# Lean Selection Infoview

Place cursors on at least two different lines of a Lean file. The **Lean Selection Infoview** tab shows the goals or messages at the end of each cursor’s line, including the output of `#eval` and `#check`. An ordinary block selection has just one cursor and stays in the built-in Infoview.

The tab closes when the cursors return to a single line. For larger selections, it initially shows 32 distinct lines. Choose **Show more lines** to see the next group. If you close the tab manually, run **Lean Selection Infoview: Show Selected Lines** to reopen it for the same cursors.

## Pausing and toggling

Use **Pause state** on the live cursor card in Lean’s built-in Infoview to freeze the companion. It holds the displayed results and sends no new goal requests while paused. Choose **Unpause state** to resume with the current cursors. Pinned cards have their own independent pause controls.

The companion reads the cursor card’s pause control from the built-in view. This integration was tested with the official Lean 4 extension versions `0.0.242` and `0.0.244`. The companion waits if the built-in view is closed, its state is unavailable, or the Lean server is stopped.

To toggle the companion in the current workspace, focus a Lean editor and press **Ctrl+K**, then **Ctrl+Shift+I**. On macOS use **Cmd+K**, then **Cmd+Shift+I**. The same action is available as **Lean Selection Infoview: Toggle Automatic View** in the Command Palette. VS Code remembers your choice when you reopen the workspace.

## Installing from a VSIX

Open the VS Code Command Palette (`Ctrl+Shift+P`), run **Extensions: Install from VSIX…**, and select `lean-selection-infoview-0.2.1.vsix`. The Extensions view will list **Lean Selection Infoview** alongside **Lean 4**.

If you previously installed the prototype that used the `leanprover.lean4` identifier, reinstall the official Lean 4 extension and reload the window. [Official Lean 4 VSIX, version 0.0.242](https://open-vsx.org/api/leanprover/lean4/0.0.242/file/leanprover.lean4-0.0.242.vsix)

## Authorship

OpenAI Codex wrote all the code for this companion extension.
