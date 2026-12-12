Lets agents work web pages and the desktop apps on the computer running their task, and shows you what they do. It replaces Browser Use: web pages open in Gugu’s own browser tabs, signed in with the task’s profile, and this App works the computer’s own software.

**Standalone browser engine**: this App carries the installer for Gugu’s standalone browser engine, a pinned Chrome for Testing build. It downloads the engine, checks its pinned sha256 before unpacking, and keeps it in Gugu’s data folder; an engine downloaded earlier stays installed. Web pages still open in Gugu’s built-in browser for now.

**The Computer tab**: one per task. On the first successful use, the tab appears beside the task’s conversation without taking you away from the tab you are reading. It shows the real window, the agent’s actually sampled cursor and its recent steps. Each task sees only its own picture. You can click the picture, enter or paste text, and pause or continue the target app.

This App owns its computer tools and native driver. Switch the App off or uninstall it to withdraw those tools and stop its running program. Human blockers return immediately for the agent to discuss in the existing conversation. A person can stop the target app from the compact control bar; display problems do not authorize or block an operation.

The picture and the agent’s cursor are per task; the machine’s desktop, apps, keyboard and mouse are shared. Two agents working in the same app window still affect each other.

On macOS the running native driver checks Accessibility and Screen Recording permission. The App’s Settings page shows that actual state and opens the corresponding System Settings pane. Opening settings grants nothing; refresh the state after changing access. A missing permission is reported in the operation’s tool result.

Needs Gugu App interface 36. Native operation is supported on macOS and Windows. The Computer tab’s cursor comes from trycua’s cursor-motion (MIT).
