import { test } from 'node:test'
import assert from 'node:assert/strict'
import events from 'events'
import { AddressInfo } from 'net'
import { WebSocketServer } from 'ws'
import { createDb, migrateToLatest } from '../src/db'
import { JetstreamSubscriptionBase } from '../src/util/jetstream'

class TestSubscription extends JetstreamSubscriptionBase {
  async handleEvent() {}
}

test('reconnects when an open socket goes silent', async () => {
  const db = createDb(':memory:')
  await migrateToLatest(db)
  // Accepts connections, then never sends or closes: a half-open stream
  const server = new WebSocketServer({ port: 0 })
  await events.once(server, 'listening')
  let connections = 0
  server.on('connection', () => connections++)
  const { port } = server.address() as AddressInfo
  const sub = new TestSubscription(db, `ws://localhost:${port}/?x=1`, 100)

  try {
    await sub.run(10)
    await new Promise((resolve) => setTimeout(resolve, 500))
    assert.ok(connections >= 2, `expected a reconnect, got ${connections}`)
  } finally {
    sub.stop()
    server.clients.forEach((client) => client.terminate())
    server.close()
    await db.destroy()
  }
})
