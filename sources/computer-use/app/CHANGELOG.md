# Changelog

## 0.6.10

- When the window an agent was working closes, the Computer page says "Window closed". Before, it showed the driver's raw error. On macOS this appears when the app quits; a window closed while its app keeps running still shows its last contents.
- 智能体操作的窗口关掉后，“电脑”页会写“窗口已关闭”。以前显示的是驱动的原始报错。macOS 上要到应用退出时才会这样写；应用还在运行时关掉的窗口，仍显示它最后的内容。

## 0.6.9

- 换了新图标。

## 0.6.8

- On a new computer, an agent that only opens web pages no longer waits for the Computer Use driver to download. It is downloaded the first time an agent opens a program on this computer. Before, the first web task could run out of time on a slow network.
- 在新电脑上，智能体只是打开网页时，不用再等 Computer Use 的驱动下载。第一次操作电脑上的程序时才会下载。以前网络慢时，第一次打开网页可能超时。

## 0.6.7

- Pressing Stop or Continue on the bar over an operated window now shows at once. If it does not get through within three seconds, the bar says so and can be pressed again. Before, nothing changed and nothing was said.
- 在被操作窗口的提示条上按“停止”或“继续”，按钮现在会马上变化。三秒内没有生效，提示条会说明，可以再按一次。以前没有任何反应，也没有说明。
- When other windows cover all of the window an agent works, the Computer page says that the picture may be out of date, and the agent is told not to click by its screenshot. It goes away once the window is uncovered.
- 智能体操作的窗口被别的窗口整个挡住时，“电脑”页会说明画面可能不是最新的，也会告诉智能体不要照着截图点。露出来以后，提示自己消失。

## 0.6.6

- On macOS, an agent can now open a right-click menu or a pop-up button menu in a background app when another app's window is above it but nowhere near it. Before, any such window stopped it. A window that overlaps it or sits within about 50 points still does.
- macOS 上，别的应用窗口虽然盖在上层、但离得远时，智能体现在能在后台应用里打开右键菜单和弹出按钮菜单。以前只要上层有别的应用窗口就打不开。重叠或相距约 50 点以内时仍然打不开。

## 0.6.5

- On macOS, when an agent opens an app that is still running but whose window you closed (for example Chrome or Calendar), the window now comes back in the background. Before, it did not come back.
- On macOS, when an agent starts Chrome and Chrome jumps in front of your work, your window is given back in about half a second instead of about two seconds. When Chrome reopens a closed window, your window is also given back in about half a second.
- macOS 上，应用还开着但窗口被你关掉了（比如 Chrome 或日历），智能体打开它时，窗口现在会在后台重新出来。以前窗口不会回来。
- macOS 上，智能体启动 Chrome 时如果它跳到你正在用的窗口前面，约半秒就把前台还给你，以前要两秒左右。Chrome 重新打开被关掉的窗口时，也约半秒还给你。

## 0.6.4

- On macOS, an agent clicking a button in a background Chrome window (for example the new-tab button) no longer leaves Chrome in front of what you are using. Chrome may still flash in front for about 0.2 seconds.
- On macOS, when an agent types or presses keys at a point in a background window and the spot there does not take the keyboard, nothing is sent and the agent is told to pick the field first, instead of being told to retry in the foreground.
- macOS 上，智能体在后台 Chrome 窗口里点按钮（比如新建标签页）后，Chrome 不会再一直挡在你正在用的窗口前面；可能还会闪到前面约 0.2 秒。
- macOS 上，智能体按坐标在后台窗口里打字或按键时，如果那个位置接不住键盘，就什么都不发，并让智能体先选中输入框，而不是让它改到前台重试。

## 0.6.3

- On Windows and Linux, an agent's next step after more than five idle minutes now works the first time instead of failing until ten minutes pass with no calls.
- Windows 和 Linux 上，智能体闲置超过 5 分钟后的下一步现在一次就成功，不会再一直报错，直到连续 10 分钟没有调用才恢复。

## 0.6.2

- Computer Use on macOS now uses Cua Driver 0.76.2. An agent can navigate in a background Chrome window while you keep composing Chinese text in another window.
- macOS 版升级到 Cua Driver 0.76.2。智能体在后台 Chrome 窗口打开网址时，你可以在另一个窗口继续用拼音输入中文。

## 0.6.1

- New store pictures: whole-window captures of an agent reading a Chinese web page and of an agent using the Calculator in the Computer tab, and a new cover.
- 商店图片重拍：整窗截图分别展示智能体读中文网页、在「电脑」标签里用计算器，并换了新封面。

## 0.6.0

- Browser Use is merged into Computer Use. The standalone browser engine's installer source moved here unchanged; it now ships as one self-contained file (`program/lib/install-browser.mjs`) that pins the same Chrome build.
- Browser Use 并入 Computer Use。独立浏览器内核安装程序的源码原样搬到这里，打包成一个自含文件（`program/lib/install-browser.mjs`），钉的 Chrome 版本不变。

## 0.5.8

- The action caption over a shared computer window follows Gugu’s display language.
- 共享电脑窗口上的动作提示会跟随咕咕的界面语言。

## 0.5.7

- Asking which windows are open on this computer no longer opens the Computer tab or a small picture. They come up when a window is actually read or worked, so a task that only uses web pages keeps its page in view.
- On Windows every call first listed all processes through PowerShell, which took about 3 seconds and failed the call when it passed 5. The program now looks up what started it once.

## 0.5.6

- A read that supplies a process ID can omit the window ID once the task has successfully used that exact window. If the task has no current window or that window has closed, Computer Use reports it instead of choosing a different window. Explicit window IDs, input actions, and screenshots saved to disk are unchanged.

## 0.5.5

- A click on the window picture, from another computer or in the small window, reaches the window. Before, the driver refused it ("The current screenshot of window … belongs to another session"): the read taken just before the click was a display-only read, which returns no capture to click with, so the click fell back to the screenshot the agent had taken. That read is now an ordinary screenshot read on the person's own lane, without the accessibility tree, so the agent's rows and tokens stay valid.
- After a person's click, an agent that clicks by pixels is asked by the driver to read the window again first.

## 0.5.4

- A window picture watched from another computer, or in the small window while this App's page is off screen, keeps updating while someone looks at it, so typing on it is accepted. Clicks from another computer were still refused (fixed in 0.5.5). Before, it stopped changing after the agent's last action, and input on a picture older than 15 seconds was refused as stale. A capture asked for within the capture interval now runs when the interval ends instead of being dropped.
- Needs a Gugu that asks for the next picture after each one is shown. With an older Gugu the picture behaves as before.
- Chinese text says 智能体 instead of "agent".

## 0.5.3

- The agent's name on the 「正在操作」 bar over an operated window is clickable (hand cursor, underline on hover; the bar looks the same): it brings Gugu forward and opens the session the agent works in, or its private chat when that session is not on this computer. The rest of the window stays usable as before.
- Needs Gugu with App interface 66 to bring Gugu forward and to open the private chat. An older Gugu still opens the session in its window, without bringing it forward.

## 0.5.0 (unreleased)

- Move native tools, permission checks, driver preparation and target-specific Stop into the ordinary App program (App interface 36).
- Accept direct window-picture clicks, committed Chinese input and paste through the authorized projection channel. Stale frames and changed targets reject input; uncertain native results are never replayed.
- Show on the settings page and the task page whether macOS really allows Gugu Accessibility and Screen Recording. Only a missing permission offers Allow (macOS then asks and lists Gugu), and the page updates by itself once it is on. A call refused for a missing permission opens the task page beside the task.
- The task page says it is getting a new window's picture in its own language, instead of an English line.
- Keep human input lanes separate from agent calls and other viewers. Disconnect cancels only that viewer's pending input, without leaving native keys or buttons held.

## 0.4.1

The task page's tab is titled Computer in English (it read 电脑 to everyone); Chinese keeps 电脑 through `localized.zh-CN`.

## 0.4.0

App interface 25: the preview follows `ctx.workspace.sessionId` (was `ctx.session.id`).

## 0.3.0

App model v2 (App interface 24): `description` gives way to `subtitle` and `contributes.instructions`; the market page reads `store/` (about, screenshots, whats-new); README.md and this file are for the repository only.

## 0.2.5

- The market images show the current settings page in Chinese: `screenshots/settings.jpg` is retaken in 0.2.4, and the promo frames it in place of the 0.2.1 English page.

## 0.2.4

- Declare desktop support for the human interface (App API 12).

## 0.2.3

- Add promotional artwork as the first market image; preserve the existing screenshots.

## 0.2.2

- Add a screenshot of the installed App to the market page.

## 0.2.1

市场上名字下面加一句副标题；App 协议版本改为 8（只发给支持副标题的咕咕）。

## 0.2.0

本 App 成为电脑控制的开关：装着、启用着，Agent 才能经咕咕自带的电脑控制操作这台电脑；停用或卸载就没有。系统授权在本 App 的页面里办。不再托管外部 Computer Use 程序，「MCP 程序」「启动参数」两项设置随之去掉。新增「电脑」页签：每个任务一份，agent 第一次操作电脑时自动出现在那个任务旁边，显示它正在操作的窗口的真实画面、它的光标和每一步。

## 0.1.3

找不到 Computer Use 客户端时，说明缺的是哪个客户端、去哪里安装，以及如何改填本机其他 MCP 程序。

## 0.1.2

换用轻透玻璃质感图标，保留渐变、高光与折射层次。

## 0.1.1

增加正式 App 图标：深青色显示器与指针。

## 0.1.0

首次发布：本机 Computer Use MCP 程序托管、自动发现已安装客户端、统一配置与真实错误状态。
