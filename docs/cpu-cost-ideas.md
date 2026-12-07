# Ideas for cutting CPU cost

An unranked brainstorm to analyze later. Nothing here has been profiled or tested.

## What we saw (2026-12-07)

- The `shared` 1 vCPU Fly machine showed 74–92% CPU steal in 20-second samples.
- Replaying a backlog slowed from about 23x real time to under 2x.
- Live consumption sat 65–80 s behind, with Jetstream disconnects about once a minute.
- Guess, unconfirmed: throttling makes us a slow consumer and Jetstream drops us.

## Measure first

- Run `node --cpu-prof` locally against live Jetstream to see where time goes.
- Count events per second by collection and operation.
- Log the WebSocket close code and reason on disconnect.
- Report event age (`now - time_us`) in `/health`, not only time since last message.

## Likes (first suspect)

- Keep an in-memory `Set` of indexed post URIs and skip the `UPDATE` for likes on
  anything else. It has to stay in step with inserts, deletes and retention.
- Do the same for like URIs, so most unlikes skip their `SELECT`.
- Batch like count changes and flush every few seconds in one transaction.
- Stop subscribing to likes and refresh `likeCount` periodically with
  `app.bsky.feed.getPosts` for recent posts. Probably the largest saving.
  Check auth requirements and rate limits.

## Database

- Save the cursor every few seconds instead of every 20 events.
- Use prepared `better-sqlite3` statements on the hot path to skip Kysely's query
  building.
- Check query plans for the feed query. `post.indexedAt` appears to have no index.

## Posts and parsing

- Run one cheap combined regex before the full `isSkaRelated()` chain. It must not
  skip the author affinity path.
- For likes, check the raw message for an indexed rkey or author before
  `JSON.parse`. Fragile, so only if parsing shows up in the profile.

## Backpressure

- `handleEvent` is not awaited, so work can pile up. A bounded queue would make
  overload visible. This is about stability more than CPU.

## Infrastructure

- Move to a larger shared or a performance CPU. Compare prices.
- Run catch-up replays on a temporarily larger machine only.
