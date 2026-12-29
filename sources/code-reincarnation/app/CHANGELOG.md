# Changelog

## 0.3.8

- New icon.

## 0.3.7
- A category's description is read from the folder the data file names (`skill.folder`), not from a fixed one. A chat
  that moved the folder saw every description as missing.

## 0.3.6
- The page is in English when Gugu is in English. Its words are in `lib/words.js`; the Chinese ones are unchanged.
  File and folder names stay as they are, because the loop agent finds them by name.

## 0.3.5
- If the main file or archive cannot be read, the page shows the error and offers a manual retry. A failed archive read does not hide cards already loaded.

## 0.3.4
- Closed cards can live in a second chat file named by `archive: { folder, name }` in the data file. It is read
  when 已超度 is first opened (the folder listed afresh, then `gugu.files.open`, as a category's description is read),
  and followed for changes; until then the 已超度 tab shows no count.

## 0.3.3
- A category's configuration takes the right column in place of the card (no overlay); closing it or picking a card
  brings the card back. Its header no longer repeats the category name.
- The card list has a fixed width (300–400 px) and the card takes the rest; field labels sit above their content,
  paths stay whole and scroll sideways, quoted code fills the column; names on one line with the full name on hover.
- Category names and the four status filters each fit on one line.
- The descriptions folder is read when a configuration opens (no cache): a description added later is found.

## 0.3.2
- First market version: categories, the category's cards and the chosen card side by side; a configuration drawer per
  category for its description; 做 / 不做 on a card; @ the people on a card into the chat's composer.
