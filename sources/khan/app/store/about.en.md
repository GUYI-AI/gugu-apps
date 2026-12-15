See your agents across computers, follow individual tasks and wake the agent that should handle an event.

## Fleet board and rules

The board shows each agent’s status, last activity and pending approvals. An agent can give a text file from a chat to `khan__watch`. Conditions use the same CEL subset as folder rules. The file controls the board’s columns, groups and filters as well as when alerts fire.

    wake after 2m every 15m max 3 if state == "needs_user" : "An agent needs a decision"

The agent that submitted the file receives alerts. Edit it to change the rules. Use `khan__check` to see what matches now.

## Individual watches

Ask an agent to use `khan__follow` with a target. The requester receives reminders unless it names another receiver. Choose trouble only, include requests for help, or include completed turns too. Completion alerts carry status only. Watches resume when Gugu restarts. View watches in the Watches tab and stop one there, or use `khan__watching` and `khan__unwatch`.

## Moving from Radar

Export watches on the original computer and switch Radar off to avoid duplicate alerts. Keep it installed. Paste the snapshot into Watches → Import from Radar. Bring the agents online before importing. Existing watches and rules are preserved.
