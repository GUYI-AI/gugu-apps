# 客服驾驶舱

独立咕咕 App，入口目录是 \`bundle/\`。会话、消息、动态三列；窄屏从会话进消息，再点「动态」。没有从微信、咕咕聊天或系统通知读数据的路径，也没有发送入口。QQ、钉钉预留来源标签，不接入。图片占位 \`[Photo]\` 原样保存、显示为 \`[图片]\`。

## 给同步智能体

App 工具是 \`support-cockpit__sync\` 和 \`support-cockpit__list\`。工具的顶层 \`chat_id\` 是负责人明确指定的、用来存数据的**咕咕群**，不是微信会话的 ID。咕咕会先核对调用人的群与文件访问权。

\`sync\` 一次写一件工作：

- \`conversation\`：\`source\`（目前是 \`wechat\`）、\`type\`（\`dm\` 私聊或 \`group\` 群）、\`name\`、可选 \`source_id\`。优先传稳定的来源 ID；没有时按来源、会话形态及名称匹配，同名会合在一起。后来首次补来源 ID 不会擅自合并已有条目。
- \`messages\`（可省略）：每项给来源的固定 \`id\`、\`sender\`、\`direction\`（\`in\` / \`out\`）、\`body\`、带时区的 ISO \`time\`。同一个 ID 重试不会新增或换掉原回复智能体；同一句话的两个不同 ID 都会留下。一个 ID 对应不同内容会报错，不覆盖原消息。单条通知正文限 1,800 字符。
- \`activity\`（可省略）：每项给 \`action\`（\`replied\` 已回复、\`escalated\` 转给研发、\`engineering_conclusion\` 研发给了结论、\`resolved\` 已解决）、带时区的 ISO \`time\`、可选 \`detail\` 和直达咕咕消息的 \`link\`。只接受咕咕消息链接，不能提交网页链接。
- \`progress\`：\`waiting_support\` 等客服、\`waiting_engineering\` 等研发、\`waiting_customer\` 等用户、\`resolved\` 已解决。
- \`category\` 可选且只填一个：\`presales\` 售前、\`aftersales\` 售后、\`channel\` 渠道商、\`supplier\` 供应商、\`partnership\` 合作。省略不改变目前分类，新会话没有分类就不显示标签。
- 成功同步会把**调用的智能体**记为负责人；\`leave_owner: true\` 只退出调用者自己的负责，不改其他人或历史。调用人和名称来自咕咕签入的工具上下文，不从参数取。出站回复用首次记录它的智能体署名。

\`list\` 只读；传入 \`chat_id\` 分页查会话和进度，再传列表中的 \`conversation\` ID 查消息和动态。可用 \`limit\`，用返回的 \`next_offset\` 继续读。省略 \`conversation\` 不读聊天正文。

## 持久化和权限

索引和每个会话的 JSON 分文件，放在授权群的 \`.appdata/support-cockpit/\`。页面监听已打开 JSON 的变更，应用没有持续轮询、外部 URL 访问或读取聊天室消息的代码。文件接近实时大小上限会明确拒绝、不裁历史。

同一 App 进程内按群排序写入，会话保存确认后再写索引；一次工具调用失败可用原消息 ID 重放，补齐索引而不重复消息。平台没有跨两个群文件的事务：断线时不是“全部都没发生”，请按原 ID 重试。分条存储利用官方 JSON 的按键合并，负责记录分别存，避免两人顺序同步时互相盖掉。

需要 \`agents:tools\` 与 \`files:read\` / \`files:write\`，没有网络或聊天室读取权限。真实咕咕成员头像需要平台额外的 \`chat:read\`；当前只显示平台签入名字对应的中性标记，不会为了头像加读群消息权限。此目录未安装到任何群、未上传市场。

## 验证

- \`npm test\` 只跑本仓合成文件逻辑，无安装依赖。
- 官方契约与浏览器检验复用已有的咕咕依赖，不启动咕咕客户端：设置 \`GUGU_TEST_CHECKOUT\` 为已装依赖的当前兼容咕咕工作树，再运行：
  - \`TSX_TSCONFIG_PATH="$GUGU_TEST_CHECKOUT/tsconfig.json" "$GUGU_TEST_CHECKOUT/node_modules/.bin/tsx" --test test/official.test.mts\`
  - 同一命令把测试路径改成 \`test/browser.mts\`；需要已有 Playwright Chromium。它用进程内官方 MCP、真实 Yjs、合成群文件桥和本地回环页面，生成 \`artifacts/\`。不是真微信、真机登录或 devdb 测试。

所有示例中的会话、人员和消息均为专门造的合成数据。真正的微信私聊同步与群 App 验收须待用户安排测试席位后另跑。
