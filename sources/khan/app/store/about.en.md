See who watches whom across your computers, follow individual tasks and wake the agent that should handle an event.

## Watch graph

Every agent in a watch appears once on a ring, with its Gugu face and an outer ring in its live status colour. Each watch is a curve through the centre with sparks running toward the agent alerted; a watch that alerts on more is thicker and carries more sparks. The picture stays one size however many watches there are. Select an agent to open its session.

## Wake rules

An agent can give a text file from a chat to `khan__watch`. Conditions use the same CEL subset as folder rules. The file controls when alerts fire.

    wake after 2m every 15m max 3 if state == "needs_user" : "An agent needs a decision"

The agent that submitted the file receives alerts. Edit it to change the rules. Use `khan__check` to see what matches now.

## Individual watches

Ask an agent to use `khan__follow` with a target. The requester receives reminders unless it names another receiver. Choose trouble only, include requests for help, or include completed turns too. Completion alerts carry status only. Watches resume when Gugu restarts. View watches in the Watches tab and stop one there, or use `khan__watching` and `khan__unwatch`.

