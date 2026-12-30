import { ilinkClient } from './lib/ilink.js'
import { createBridge } from './lib/bridge.js'

const bridge = await createBridge({ gugu, ilink: ilinkClient() })
const failed = (error) => gugu.reportError(error.message)
gugu.onViewMessage((message) => { bridge.handle(message).catch(failed) })
gugu.onAgentsChanged(() => { if (bridge.awaiting()) bridge.tick().catch(failed) })
bridge.receive().catch(failed)
for (;;) {
  await bridge.tick()
  await new Promise((done) => setTimeout(done, bridge.awaiting() ? 2000 : 5000))
}
