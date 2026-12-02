import { http, HttpResponse } from 'msw';

interface SentWrite {
  body: unknown;
  id: string;
  method: string;
}

const sent: SentWrite[] = [];

/**
 * A fake back-end write route that records what reached it and answers
 * `status`. A 500 keeps RxDB replication retrying, so a story can read what
 * the app sent without the server ever accepting it.
 */
function recordWrites(method: 'delete' | 'patch' | 'post', path: string, status = 500) {
  return http[method](path, async ({ params, request }) => {
    const text = await request.text();
    sent.push({ body: text ? (JSON.parse(text) as unknown) : undefined, id: String(params['id'] ?? ''), method });
    return new HttpResponse(null, { status });
  });
}

/** What was sent for one record, oldest first. */
function sentFor(id: string): SentWrite[] {
  return sent.filter((write) => write.id === id);
}

function clearSentWrites(): void {
  sent.length = 0;
}

export { clearSentWrites, recordWrites, sentFor };
