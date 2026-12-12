import { mkdir, realpath } from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { CallToolRequestSchema, ListRootsRequestSchema, ListToolsRequestSchema } from '@modelcontextprotocol/sdk/types.js';
import { createLeaseTransport, pageBrowserVersion } from './transport.mjs';
import { createBrowserFeedbackViews } from './feedback-view.mjs';

/**
 * Browser Use's tools are `@playwright/mcp`'s own (snapshot / click / type / navigate / screenshot …, Apache-2.0),
 * driving the one page Gugu lends this task. This program adds only the product rules around them:
 *
 * - **which page**: the task's page from `gugu.pages.acquire()` (a lease, never a debugging port or a browser of its own);
 * - **one Playwright per task**: its state (snapshot refs, current page) belongs to one session, never shared;
 * - **closing**: `browser_close` closes the task's page (its tab) through the lease (App interface 78);
 *   tools that reach beyond that page are withheld.
 */

/** Playwright's tool groups (`core*` is always on). No installs, cookies/storage/network rewriting or devtools. */
export const PLAYWRIGHT_CONFIG = Object.freeze({
  capabilities: ['core', 'core-navigation', 'core-input', 'vision'],
  // Tools a page registers itself (WebMCP) are untrusted page content; they never join the agent's toolbox.
  webmcp: false,
  saveSession: false,
});

/**
 * Withheld (Playwright always enables `core*`, so they are filtered here):
 * - `browser_run_code_unsafe`: arbitrary code in this program's process ("RCE-equivalent" in its own words).
 * - `browser_tabs`: a task drives one page; opening or closing tabs is refused at the transport.
 */
const WITHHELD = new Set(['browser_run_code_unsafe', 'browser_tabs']);

const TOOL_TIMEOUT_MS = 120_000;

/** Gugu App interface that lends a named browser tab of the task (`gugu.pages.acquire({ tab })`). */
export const TAB_API_VERSION = 79;

/**
 * Every tool may name the task's browser tab to act on: a `tab_id` from Gugu's own `session_list_tabs`.
 * Browser Use keeps no tab list and no switching of its own; the host lends that tab of this task, or refuses.
 */
const TAB_ID = Object.freeze({ type: 'string', description: "A browser tab of this task to act on, as session_list_tabs gives its tab_id (a page a site opened in a new tab is one). Omit it to stay on the page you are on." });

export function agentVisibleTools(tools) {
  return tools.filter((tool) => !WITHHELD.has(tool.name)).map((tool) => ({
    ...tool,
    inputSchema: { ...tool.inputSchema, properties: { ...(tool.inputSchema?.properties ?? {}), tab_id: TAB_ID } },
  }));
}

const refused = (text) => ({ content: [{ type: 'text', text }], isError: true });

/** Answered here, never by Playwright. */
export function answeredLocally(name) {
  if (WITHHELD.has(name)) return refused(`${name} is not available in Gugu's browser.`);
  return null;
}

/** Gugu App interface that lets a lease close the page it lent (`lease.close({ page: true })`). */
export const CLOSE_PAGE_API_VERSION = 78;

/** Playwright asks for the client's roots: files the agent names land in the task's working copy. */
function toolsClient(root) {
  const client = new Client({ name: 'gugu-browser-use', version: '1.0.0' }, { capabilities: { roots: {} } });
  client.setRequestHandler(ListRootsRequestSchema, () => ({ roots: [{ uri: pathToFileURL(root).href, name: 'task workspace' }] }));
  return client;
}

/** Paths the agent hands a tool must stay inside the task's working copy or this task's own output folder. */
export async function checkFileArguments(args, roots) {
  const allowed = await Promise.all(roots.filter(Boolean).map((root) => realpath(root).catch(() => path.resolve(root))));
  const inside = async (file) => {
    if (typeof file !== 'string' || !file) throw new Error('Invalid browser file path');
    const absolute = path.resolve(roots[0], file);
    const real = await realpath(absolute).catch(() => absolute);
    if (!allowed.some((root) => real === root || real.startsWith(root + path.sep))) {
      throw new Error(`${file} is outside this task's working folder`);
    }
  };
  if (Array.isArray(args?.paths)) for (const file of args.paths) await inside(file);
  if (typeof args?.filename === 'string') await inside(args.filename);
}

export class TaskBrowser {
  constructor({ playwright, pages, feedbackViews, sessionId, workspace, outputDir, log, onGone, tab }) {
    Object.assign(this, { playwright, pages, feedbackViews, sessionId, workspace, outputDir, log, onGone, tab });
    this.connecting = null;
    this.lease = null;
    this.server = null;
    this.client = null;
    this.closed = false;
  }

  /** Inside a tool call: the lease and the first page commands need the call's authority. */
  connect(initialUrl) {
    if (this.closed) return Promise.reject(new Error('this task\'s browser connection was closed'));
    this.connecting ??= this.open(initialUrl).catch((error) => { this.connecting = null; throw error; });
    return this.connecting;
  }

  async open(initialUrl) {
    await mkdir(this.outputDir, { recursive: true });
    // A named tab is lent as it is; the tool itself then navigates it if it was asked to.
    const lease = await this.pages.acquire(this.tab ? { tab: this.tab } : initialUrl ? { url: initialUrl } : {});
    this.lease = lease;
    this.feedback = this.feedbackViews.attach(lease);
    const observedLease = { ...lease, send: (method, params = {}, sessionId) => {
      const native = lease.send(method, params, sessionId);
      try { this.feedback.observe(method, params, native, !!sessionId); }
      catch (error) { this.log({ error: String(error) }, 'Browser feedback could not observe an action'); }
      return native;
    } };
    lease.onMessage((method, params) => { if (method === 'Page.frameNavigated' && !params.frame?.parentId) this.feedback.clear(); });
    lease.onClose((reason) => {
      this.log({ sessionId: this.sessionId, reason }, 'task page lease ended');
      void this.close();
    });
    const browser = await pageBrowserVersion(lease);
    const transport = createLeaseTransport(observedLease, browser, { log: (fields, message) => this.log({ sessionId: this.sessionId, ...fields }, message) });
    const { createConnection, chromium } = this.playwright;
    const server = await createConnection({ ...PLAYWRIGHT_CONFIG, outputDir: this.outputDir }, async () => {
      const connected = await chromium.connectOverCDP(transport);
      connected.on('disconnected', () => void this.close());
      const context = connected.contexts()[0];
      if (!context) throw new Error('the browser tab has no page to drive');
      return context;
    });
    const [clientSide, serverSide] = InMemoryTransport.createLinkedPair();
    await server.connect(serverSide);
    const client = toolsClient(this.workspace ?? this.outputDir);
    await client.connect(clientSide);
    this.server = server;
    this.client = client;
    return client;
  }

  async close() {
    if (this.closed) return;
    this.closed = true;
    this.feedback?.close();
    this.onGone();
    await this.client?.close().catch(() => undefined);
    await this.server?.close().catch(() => undefined);
    // Releasing the lease hands the page back; it stays open for the person.
    await this.lease?.close().catch(() => undefined);
  }

  /** `browser_close`: end this connection and close the page itself. Must run inside the tool call. */
  async closePage() {
    const lease = this.connecting ? await this.connecting.then(() => this.lease, () => null) : null;
    if (!lease) { await this.close(); return false; }
    // Detach Playwright first so the page closing is not read as a crash; then close the page through the lease.
    this.lease = null;
    await this.close();
    await lease.close({ page: true });
    return true;
  }
}

/** One MCP server per App program; one TaskBrowser per calling session. */
export function createBrowserUse({ playwright, gugu, dataDir, settings, log }) {
  const browsers = new Map();
  const feedbackViews = createBrowserFeedbackViews({ surfaces: gugu.surfaces, log });
  let schemas = null;

  /** Listing must not acquire a page. */
  async function listTools() {
    schemas ??= (async () => {
      const server = await playwright.createConnection(PLAYWRIGHT_CONFIG, async () => { throw new Error('Tool listing cannot open a browser page'); });
      const [clientSide, serverSide] = InMemoryTransport.createLinkedPair();
      const client = toolsClient(dataDir);
      try {
        await server.connect(serverSide);
        await client.connect(clientSide);
        return agentVisibleTools((await client.listTools()).tools);
      } finally {
        await client.close().catch(() => undefined);
        await server.close().catch(() => undefined);
      }
    })().catch((error) => { schemas = null; throw error; });
    return schemas;
  }

  /** The task's connection; naming another tab hands the current page back (it stays open) and borrows that one. */
  async function browserOf(sessionId, workspace, tab) {
    let browser = browsers.get(sessionId);
    if (browser && tab !== undefined && browser.tab !== tab) {
      await browser.close();
      browser = undefined;
    }
    if (!browser) {
      const created = new TaskBrowser({ playwright, pages: gugu.pages, feedbackViews, sessionId, workspace, log, tab,
        outputDir: path.join(dataDir, 'sessions', sessionId.replace(/[^\w.-]/g, '_')),
        onGone: () => { if (browsers.get(sessionId) === created) browsers.delete(sessionId); } });
      browsers.set(sessionId, created);
      browser = created;
    }
    return browser;
  }

  async function callTool(params, signal) {
    const meta = params._meta ?? {};
    const sessionId = meta['gugu/sessionId'];
    if (typeof sessionId !== 'string' || !sessionId) return refused('Browser Use needs a Gugu task to drive its page.');
    if (signal?.aborted) return refused('This browser action was cancelled with the Agent turn.');
    const local = answeredLocally(params.name);
    if (local) return local;
    const { tab_id: tab, ...args } = params.arguments ?? {};
    if (tab !== undefined && (typeof tab !== 'string' || !tab)) return refused('tab_id must be a tab_id from session_list_tabs.');
    if (tab !== undefined && !(gugu.apiVersion >= TAB_API_VERSION)) {
      return refused('This Gugu version cannot lend a named tab to Browser Use. Update Gugu; without tab_id the tools act on the page you are on.');
    }
    if (params.name === 'browser_close') return closePage(sessionId, meta, tab);
    const workspace = typeof meta['gugu/workspaceRoot'] === 'string' && meta['gugu/workspaceRoot'] ? meta['gugu/workspaceRoot'] : null;
    return gugu.withCall(meta, async () => {
      const browser = await browserOf(sessionId, workspace, tab);
      try {
        await checkFileArguments(args, [workspace ?? browser.outputDir, browser.outputDir]);
        // The App's default startUrl is about:blank, not an instruction to navigate on reconnect.
        const navigate = params.name === 'browser_navigate' && typeof args.url === 'string' ? args.url : undefined;
        const start = typeof settings.startUrl === 'string' && settings.startUrl !== 'about:blank' ? settings.startUrl : undefined;
        const client = await browser.connect(navigate ?? start);
        signal?.throwIfAborted();
        const activity = Symbol(params.name);
        browser.feedback?.activity('正在操作网页', 'running', activity);
        try {
          return await client.callTool({ name: params.name, arguments: args }, undefined, { signal, timeout: TOOL_TIMEOUT_MS });
        } finally { browser.feedback?.activity(null, undefined, activity); }
      } catch (error) {
        log({ sessionId, tool: params.name, error: error instanceof Error ? error.message : String(error) }, 'browser tool failed');
        return refused(`The browser tool could not run: ${error instanceof Error ? error.message : String(error)}`);
      }
    });
  }

  async function closePage(sessionId, meta, tab) {
    if (!(gugu.apiVersion >= CLOSE_PAGE_API_VERSION)) {
      return refused('This Gugu version cannot close the page from Browser Use. Update Gugu; the person can close the tab.');
    }
    return gugu.withCall(meta, async () => {
      try {
        // A named tab is borrowed first, so that tab is the one closed.
        if (tab !== undefined) await (await browserOf(sessionId, null, tab)).connect();
        const browser = browsers.get(sessionId);
        const closed = browser ? await browser.closePage() : false;
        return { content: [{ type: 'text', text: closed ? 'Closed the page.' : 'No page is open in this task.' }] };
      } catch (error) {
        log({ sessionId, tool: 'browser_close', error: error instanceof Error ? error.message : String(error) }, 'browser tool failed');
        return refused(`The page could not be closed: ${error instanceof Error ? error.message : String(error)}`);
      }
    });
  }

  async function closeAll() {
    await Promise.allSettled([...browsers.values()].map((browser) => browser.close()));
    feedbackViews.dispose();
  }

  return { listTools, callTool, closeAll, browsers };
}

export async function startBrowserUseStdio({ version, ...options }) {
  const browserUse = createBrowserUse(options);
  const server = new Server({ name: 'browser-use', version }, { capabilities: { tools: {} } });
  server.setRequestHandler(ListToolsRequestSchema, async () => ({ tools: await browserUse.listTools() }));
  server.setRequestHandler(CallToolRequestSchema, async (request, extra) => browserUse.callTool(request.params, extra.signal));
  server.onclose = () => void browserUse.closeAll();
  await server.connect(new StdioServerTransport());
  return { server, browserUse };
}
