See how much an agent in each folder reads when it starts work: how much its rules and memory index hold and how much of that is read, how many tokens a new session holds before any work, and how many tasks ran in the last 7 days. One row per folder, with a pixel face and a ten-cell bar; the same folder on several computers is one row.

- The numbers come from pipelines: one finder script per kind of agent (Claude Code and Codex come with the App). A script only finds files and counts sizes; no agent is involved. Its text is on the page. It is commands run on your computer, so each one runs only after you read it and enable it; change one character later and it waits for you again.
- A script can run on this computer, on your other gugu devices, or on a machine named in your ssh config. That machine needs nothing installed, only bash.
- Opening the page shows the last readings and how old they are; scripts run when you press Check again.
- Which old rules a newer one overrides, which memory nobody opened in 30 days, and which two say the same thing or contradict takes reading: press Have an agent check and the agent you pick reads them. Each item says where the original text is, why it counts and how to fix it, and waits for your Fix; a snapshot is kept before anything changes.
- For another kind of agent (Gemini, OpenCode), have an agent write a new script; it waits for you the same way.

Context does not read credentials and sends no messages. It cannot find files on Windows.
