An agent finishes the code and posts the PR in your chat; you read the changes, review and merge on that one card. Only a person can press Merge. An agent cannot.

**Read**: the card says how many files changed, where the checks are and whether anyone has approved. "View changes" opens the diff file by file.

**Review**: approve, request changes or leave a comment, as on GitHub. Nobody reviews their own PR.

**Merge**: while a check is failing, there is a conflict or an approval is missing, the button stays off and says why. When it can merge, the confirmation checks the latest commit, the checks and your GitHub identity once more, then merges as you. If someone pushes after you confirm, GitHub refuses the merge and the card reads the PR again.

The side panel lists the PR cards and links sent in the chat, whether open, draft, merged or closed, with the most recently updated first. Outside a chat, paste a PR link to open it.

**Before you install**

- The list needs permission to read the chat's messages. That permission can read the whole chat as you see it. The App searches only for its own cards and for github.com, and keeps only PR cards and links; other text is neither kept nor shown.
- It uses one GitHub credential from your password vault, by default the one the GitHub connector uses; you can change it in the App's permissions. The credential is sent only to api.github.com and the App never sees it. Without one, the card tells you what token to make.
- The card reads GitHub when it opens and again before a merge or a review. It does not refresh by itself.
- On a phone it shows only the PR title and a way to GitHub; review and merge on a computer.
