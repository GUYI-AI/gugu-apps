---
name: office
description: "Before reading or changing an Office file in a chat's folder (群文件夹), a .pptx or .xlsx — every attachment in a chat is one: download it, read and change it with this skill's script for its kind, save it back over the same file."
---

# Office files in a chat's folder (咕咕办公)

People open them from the chat's folder in 咕咕办公 (Gugu Office), pick what should change and send it to the chat as
pills — `@[label](gugu-file://<item_id>#<where>)`, one per place: the file's `item_id` and where in it (pptx.md,
xlsx.md). Change only those places; the file may have changed since they were picked: check each place is still there
first. To point someone at a place yourself, write the same pill (copy it as it is).
When you save it back, the file they have open shows the change.

1. Download it (below): the file on this computer and its file link, which holds the moment it was read (`?stamp=`).
2. Read and change it with the script for its kind, in your shell: `gugu-node <this folder>/scripts/pptx.mjs …`
   (pptx.md says how), `gugu-node <this folder>/scripts/xlsx.mjs …` (xlsx.md). `gugu-node` is gugu's own Node, on
   your PATH; where there is none, `node` 22.2 or later.
3. Save it back (below) over the same file — never a new attachment, and no converted copy (a PDF) beside it: people
   open the file itself.
4. Say in the chat what you changed: by slide and shape, by cell address.

Another tool (python-pptx, openpyxl, say) may do it too: pptx.md and xlsx.md say what each keeps.

## Download and save back

- Download: `download_file({ file: "gugu-file://<item_id>" })` (the pill's link without its `#…`; the attachment's
  `gugu-file://` link; `workspace__list({ chat_id })` gives the link too) saves it on this computer and answers
  `file_path` and `file` — the file link with the stamp you read it at (`gugu-file://<item_id>?stamp=…`). The saved file is a shared read-only copy:
  copy it into a new folder of your own (`mktemp -d`) and change that copy; keep your other files of this change beside
  it — the current directory is shared with other agents.
- Save back: `message_send({ chat_id, file: "gugu-file://<item_id>?stamp=…", file_path: <your copy> })` — `file` is
  the file link the download answered, as it is, `file_path` your changed copy. It replaces that file's content, never
  a new file beside it, and its card shows in the chat with your words as the caption (`file_put` with the same two
  does it without a message). This is the only way to save it back.
- Refused because someone changed the file since you read it: download it again and make your change on that (the same
  edits apply again; a shape they changed is refused, read it again).
- A read-only file answers no file link and is never changed: save your copy as a new file (`message_send` with
  `file_path` alone) and say so.
