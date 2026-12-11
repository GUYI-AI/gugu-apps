function installFixtureGugu(chat, indexId) {
  const handles = new Map()
  const pageWindow = window
  pageWindow.fixtureUpdate = (id, data) => {
    for (const handle of handles.get(id) ?? []) handle(data)
  }
  pageWindow.gugu = {
    getContext: async () => ({ chat: { id: chat, groupId: chat, kind: 'group' }, file: { chat, id: indexId },
      capabilities: ['files:read', 'files:write', 'agents:tools'] }),
    files: {
      open: async (ref, options) => {
        if (ref.chat !== chat || !options?.readOnly) throw new Error('Only the fixture group can be read')
        const observers = new Set()
        let data = await pageWindow.fixtureRead(ref.id)
        if (!data) throw new Error('not found')
        let subs = handles.get(ref.id)
        if (!subs) { subs = new Set(); handles.set(ref.id, subs) }
        const apply = (next) => { data = next; for (const listener of observers) listener() }
        subs.add(apply)
        return { type: 'json', saved: true, status: 'online', toJSON: () => structuredClone(data),
          onChange(listener) { observers.add(listener); return () => observers.delete(listener) },
          onStatus() { return () => {} }, close() { subs.delete(apply); observers.clear() } }
      }
    },
    openLink: (url) => pageWindow.fixtureLink(url),
    reportError: (error) => pageWindow.fixtureError(error),
  }
}
