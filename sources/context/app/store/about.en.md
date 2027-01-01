See the rules, memory and starting token use of your agents. Active shows recently used work folders and the ones you keep. Find older folders, downloads and temporary locations in All. Removing a folder from Active never deletes files or sessions.

Choose the computers to include. Each row belongs to one computer and one absolute path. Open a folder to see which session profiles supplied its readings.

- The numbers come from pipelines: one finder script per kind of agent (Claude Code and Codex come with the App). A script only finds files and counts sizes; no agent is involved. Its text is on the page. It is commands run on your computer, so each one runs only after you read it and enable it; change one character later and it waits for you again.
- A script can run on this computer, on your other gugu devices, or on a machine named in your ssh config. The connection must work under the intended account, with Bash and standard Unix tools available.
- Opening the page shows the last readings and how old they are; scripts run when you press Check again.
- Which old rules a newer one overrides, which memory nobody opened in 30 days, and which two say the same thing or contradict takes reading: press Have an agent check and the agent you pick reads them. Each item says where the original text is, why it counts and how to fix it, and waits for your Fix; a snapshot is kept before anything changes.
- For another kind of agent (Gemini, OpenCode), have an agent write a new script; it waits for you the same way.

Local checks on Windows require a Gugu client with Git Bash support and Git for Windows. Context does not read credentials or send messages.
