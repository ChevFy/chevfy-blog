import { defineCloudflareConfig } from "@opennextjs/cloudflare";
import kvIncrementalCache from "@opennextjs/cloudflare/overrides/incremental-cache/kv-incremental-cache";
import memoryQueue from "@opennextjs/cloudflare/overrides/queue/memory-queue";
import kvTagCache from "@opennextjs/cloudflare/overrides/tag-cache/kv-next-tag-cache";

export default defineCloudflareConfig({
  incrementalCache: kvIncrementalCache,
  // ISR + on-demand revalidation. Without these, OpenNext falls back to the
  // "dummy" queue/tag-cache which throws ("Dummy queue is not implemented") —
  // breaking publish (revalidatePath) and stale-page regeneration.
  // memoryQueue uses the WORKER_SELF_REFERENCE service binding (in wrangler.jsonc).
  queue: memoryQueue,
  // kvTagCache backs revalidatePath/revalidateTag via the NEXT_TAG_CACHE_KV binding.
  tagCache: kvTagCache,
});
