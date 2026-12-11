// A stand-in for gugu's page runtime, for test/browser.test.mjs: getContext from window.__setup, chat files from the
// test server's /__fixture/<name>, and a record (window.__seen) of what the page asked for.
;(() => {
  const setup = window.__setup ?? {}
  const seen = { violations: [], dispatched: [], openedWith: [], reads: 0, evalRefused: undefined }
  window.__seen = seen
  // The colours the host's ui.css gives every App page (light theme): the pages read them, and draw nothing of their own.
  document.documentElement.style.cssText = '--em-foreground: rgb(10, 10, 10); --em-foreground-muted: rgb(100, 100, 100); ' +
    '--em-border: rgb(220, 220, 220); --em-background: rgb(255, 255, 255); --em-background-1: rgb(255, 255, 255); --em-background-3: rgb(240, 240, 240); ' +
    '--em-file-blue: rgb(47, 111, 222); --em-file-orange: rgb(192, 88, 0); --em-file-green: rgb(36, 131, 76); --em-file-purple: rgb(122, 85, 214); ' +
    '--em-file-red: rgb(210, 51, 75); --em-file-cyan: rgb(11, 125, 142); --em-file-amber: rgb(150, 121, 0); --em-file-pink: rgb(194, 64, 143); --em-file-brown: rgb(142, 90, 70)'
  document.addEventListener('securitypolicyviolation', (e) => {
    if (e.blockedURI !== 'eval') seen.violations.push(`${e.violatedDirective} ${e.blockedURI}`)
  })
  try {
    // eslint-disable-next-line no-eval
    ;(0, eval)('"probe"')
    seen.evalRefused = false
  } catch {
    seen.evalRefused = true
  }
  const file = (ref) => {
    const f = setup.files?.[ref.id]
    if (!f) throw Object.assign(new Error('gone'), { code: 'not-found' })
    return f
  }
  const bytes = async (name) => (await fetch(`/__fixture/${encodeURIComponent(name)}`)).arrayBuffer()
  window.gugu = {
    async getContext() {
      return { chat: { id: 'chat:1' }, locale: 'en', ...(setup.widget ? { widget: setup.widget } : {}), ...(setup.file ? { file: setup.file } : {}) }
    },
    files: {
      async open(ref) {
        const f = file(ref)
        // A file's content is the fixture it names now (`fixture`, else its name): a test changes it by naming another.
        const entry = { id: ref.id, chat: 'chat:1', name: f.name, updatedAt: f.updatedAt ?? '2026-12-01T00:00:00Z' }
        seen.reads++
        if (f.text) return { entry, text: new TextDecoder().decode(await bytes(f.fixture ?? f.name)), close() {} }
        const content = await bytes(f.fixture ?? f.name)
        return { entry, type: 'binary', blob: async () => new Blob([content]), close() {} }
      },
      async list() {
        return Object.entries(setup.files ?? {}).map(([id, f]) => ({ id, name: f.name, type: 'file' }))
      },
      onChanged(place, fn) {
        seen.listeners = (seen.listeners ?? 0) + 1
        window.__change = (change) => fn(change)
        return () => {}
      },
      async openWith(entry) {
        seen.openedWith.push(entry)
      },
    },
    async dispatch(text, options) {
      // The host's rule: a draft names its chat once, by `to` or by its refs.
      if (options.draft && Boolean(options.to?.chat) === Boolean(options.refs)) throw new Error("A draft goes into one chat's composer: to { chat }, or the chat its refs point into")
      seen.dispatched.push({ text, options })
    },
    reportError(text) {
      seen.reported = text
    },
    ready() {
      seen.ready = (seen.ready ?? 0) + 1
    },
  }
})()
