---
name: mockup-delivery
description: How to turn a brief into a high-fidelity mock people can open and see: one HTML file, light and dark, every state, a self-check and PNG screenshots. Use whenever asked to draw, mock up, design or redo a screen or page.
---

# 出稿与交付

稿子是一个能在浏览器里打开的 HTML 文件，加上它的截图。只用文字描述布局不算出稿。

## 步骤
1. 列清单：画面 × 状态。除了正常状态，至少画空、加载、出错、内容很长这几种里和本页有关的。
2. 定变量：有设计系统就照它的值；没有就用 `design-direction` 选一套。亮暗两套变量都写全。
3. 复制下面的模板，改变量、画面和文字。用真实的示例文字，不用「文本文本」或乱数假文。图标用内联 SVG，不用 emoji。不引用外部图片和脚本。
4. 运行自查（见下），把 problems 修到 0。有意保留的（比如可滚动列表的「纵向放不下」）在交付时说明。problems=0 不等于没问题：它不查图标和图表的对比度、按钮边框、错位和版式，这些靠第 5 步看图。
5. 截图，自己打开图片逐张看一遍：对齐、层级、换行、有没有难看的空白。看出问题就改了重截。
6. 交付：HTML、PNG、标注（见下），按对方指定的方式回给对方。在咕咕的聊天里接的活，用 `message_send` 的 `files` 把文件发过去。

状态多的时候分成几个 HTML（比如主画面一个、其它状态一个），各截一张图，免得一张图长到看不清。

## 模板
页面结构、尺寸和末尾的自查脚本保持不变。

```html
<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<title>稿件</title>
<style>
  /* 1. 设计变量：亮暗两套。组件里只用变量，不写色值。 */
  [data-theme="light"] { --bg:#F8FAFC; --card:#FFFFFF; --fg:#1E293B; --muted:#475569; --line:#E2E8F0; --primary:#2563EB; --on-primary:#FFFFFF; --accent:#EA580C; --on-accent:#000000; --danger:#B91C1C; }
  [data-theme="dark"]  { --bg:#0F172A; --card:#1E293B; --fg:#F1F5F9; --muted:#A8B5C8; --line:#334155; --primary:#60A5FA; --on-primary:#0B1220; --accent:#FB923C; --on-accent:#0B1220; --danger:#FCA5A5; }
  * { box-sizing:border-box; margin:0; padding:0; }
  body { font-family: system-ui, -apple-system, "PingFang SC", "Microsoft YaHei", "Noto Sans CJK SC", sans-serif; background:#E5E7EB; color:#111827; padding:32px; }
  /* 2. 画板：一行一个主题，一列一个画面。手机画框 390×844；桌面稿改成 1280 宽的 .screen.desktop。 */
  .row { display:flex; gap:32px; align-items:flex-start; margin-bottom:40px; }
  figure figcaption { font-size:14px; margin-bottom:8px; }
  .screen { width:390px; height:844px; background:var(--bg); color:var(--fg); border-radius:32px; overflow:hidden; display:flex; flex-direction:column; border:1px solid var(--line); }
  .screen.auto { height:auto; min-height:120px; padding-bottom:16px; } /* 组件规范画板：高度随内容 */
  .screen.desktop { width:1280px; height:800px; border-radius:12px; }
  .top, .bottom { padding:16px; flex:none; }
  .content { flex:1; min-height:0; overflow:hidden; padding:0 16px; display:flex; flex-direction:column; gap:12px; }
  h1 { font-size:24px; line-height:32px; }
  p, li, input, button { font-size:16px; line-height:24px; font-family:inherit; }
  .muted { color:var(--muted); font-size:14px; line-height:20px; }
  .card { background:var(--card); border:1px solid var(--line); border-radius:12px; padding:16px; }
  .btn { min-height:48px; width:100%; border:0; border-radius:12px; background:var(--primary); color:var(--on-primary); font-weight:600; }
  .field { display:flex; flex-direction:column; gap:4px; }
  /* 带底部标签栏的页面：底栏含系统手势区 24；顶部状态栏区域留 24。 */
  .status { height:24px; flex:none; }
  .tabbar { flex:none; display:flex; justify-content:space-around; padding:8px 0 24px; background:var(--card); border-top:1px solid var(--line); }
  .tabbar button { min-width:64px; min-height:48px; border:0; background:none; color:var(--muted); font-size:12px; }
  .field input { min-height:48px; padding:0 12px; border:1px solid var(--line); border-radius:8px; background:var(--card); color:var(--fg); }
</style>
</head>
<body>
<!-- 3. 画面：每个画面在 light、dark 两行各放一份，内容相同。 -->
<div class="row">
  <figure><figcaption>1 · 示例 · 亮</figcaption>
    <div class="screen" data-theme="light">
      <header class="top"><h1>标题</h1><p class="muted">一句说明</p></header>
      <main class="content"><div class="card"><p>内容</p></div></main>
      <footer class="bottom"><button class="btn">主要操作</button></footer>
    </div>
  </figure>
</div>
<div class="row">
  <figure><figcaption>1 · 示例 · 暗</figcaption>
    <div class="screen" data-theme="dark">
      <header class="top"><h1>标题</h1><p class="muted">一句说明</p></header>
      <main class="content"><div class="card"><p>内容</p></div></main>
      <footer class="bottom"><button class="btn">主要操作</button></footer>
    </div>
  </figure>
</div>
<!-- 4. 自查：原样保留。打开页面后结果写进 #audit。 -->
<pre id="audit" hidden></pre>
<script>
addEventListener('load', () => {
  const rgba = (c) => { const m = c.match(/[\d.]+/g).map(Number); return { rgb: m.slice(0, 3), a: m[3] ?? 1 }; };
  const lum = (rgb) => { const [r, g, b] = rgb.map((v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
  const backgroundOf = (el) => { for (; el; el = el.parentElement) { const bg = rgba(getComputedStyle(el).backgroundColor); if (bg.a > 0.5) return bg.rgb; } return [255, 255, 255]; };
  const name = (el) => `${el.closest('figure')?.querySelector('figcaption')?.textContent ?? ''} <${el.tagName.toLowerCase()}> "${(el.textContent || el.getAttribute('placeholder') || '').trim().slice(0, 20)}"`;
  const problems = [];
  const contrast = (a, b) => { const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x); return (hi + 0.05) / (lo + 0.05); };
  const minTarget = 44; // Android 稿改成 48
  for (const el of document.querySelectorAll('.screen *')) {
    const style = getComputedStyle(el);
    const box = el.getBoundingClientRect();
    if (!box.width || !box.height) continue;
    const screen = el.closest('.screen').getBoundingClientRect();
    if (box.right > screen.right + 1 || box.bottom > screen.bottom + 1) problems.push(`超出画面: ${name(el)}`);
    if (el.scrollWidth > el.clientWidth + 1 && style.overflowX !== 'visible') problems.push(`横向被裁: ${name(el)}`);
    if (el.matches('.content') && el.scrollHeight > el.clientHeight + 1) problems.push(`纵向放不下（确认是有意滚动）: ${name(el)}`);
    if (el.matches('button, a, input, select, [role="button"]') && (box.width < minTarget || box.height < minTarget)) problems.push(`可点区域 ${Math.round(box.width)}×${Math.round(box.height)} 小于 ${minTarget}: ${name(el)}`);
    if (el.matches('input:not([type="checkbox"]):not([type="radio"]), select, textarea')) {
      const edge = parseFloat(style.borderTopWidth) ? rgba(style.borderTopColor).rgb : backgroundOf(el);
      const ratio = contrast(edge, backgroundOf(el.parentElement));
      if (ratio < 3) problems.push(`输入框边界对比度 ${ratio.toFixed(2)}: ${name(el)}`);
      const text = el.value || el.getAttribute('placeholder');
      const color = el.value ? style.color : getComputedStyle(el, '::placeholder').color;
      if (text && contrast(rgba(color).rgb, backgroundOf(el)) < 4.5) problems.push(`输入框文字对比度不足: ${name(el)}`);
    }
    if ([...el.childNodes].some((node) => node.nodeType === 3 && node.textContent.trim())) {
      const ratio = contrast(rgba(el instanceof SVGElement ? style.fill : style.color).rgb, backgroundOf(el));
      const large = parseFloat(style.fontSize) >= 24 || (parseFloat(style.fontSize) >= 18.66 && Number(style.fontWeight) >= 700);
      if (ratio < (large ? 3 : 4.5)) problems.push(`对比度 ${ratio.toFixed(2)}: ${name(el)}`);
    }
  }
  const audit = document.getElementById('audit');
  audit.textContent = `AUDIT size=${document.documentElement.scrollWidth}x${document.documentElement.scrollHeight} problems=${problems.length}\n${problems.join('\n')}`;
});
</script>
</body>
</html>
```

## 自查和截图
用本机的 Chrome、Chromium 或 Edge 的无界面模式。文件放在用户主目录下（有的打包版浏览器读不到临时目录）。`<browser>` 换成本机的可执行文件：`google-chrome`、`chromium`、`msedge`，macOS 是 `"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"`。

```bash
# 1. 自查：输出里的 AUDIT 行给出页面尺寸和问题数
<browser> --headless=new --disable-gpu --dump-dom "file:///绝对路径/mock.html" | grep -zo '<pre id="audit"[^<]*' | tr -d '\0'
# 2. 截图：窗口宽高用上一步 AUDIT 给出的 size（宽不小于 500）
<browser> --headless=new --disable-gpu --hide-scrollbars --force-device-scale-factor=2 --window-size=宽,高 --screenshot="/绝对路径/mock.png" "file:///绝对路径/mock.html"
```

本机没有这些浏览器时：有打开网页并截图的工具就用它打开这个 HTML；都没有就交 HTML，并明说「没有截图，也没有跑过自查」。不能说检查过。

## 标注
交付消息或随附的说明里写：
- 思路和取舍，一两句。
- 变量表：名称、亮色值、暗色值、用在哪。
- 字号字重和间距阶梯（4 的倍数）。
- 每个画面：用途、从上到下的结构和尺寸、各组件的状态。
- 多端：手机、平板、桌面各怎么重排。
