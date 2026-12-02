# ADR-0007 — Upload one file per request, identified by its hash, capped at 32 MB

**Status:** Accepted · 2026-12-01

## Context

The camera produces files of about 24 MB; a successor body would produce about 26 MB.
A shoot is uploaded as a batch of tens to hundreds of files. The previous design used
a three-call presigned flow per file and polled for status.

A resumable protocol such as tus was considered. Cloudflare's tunnel accepts request
bodies up to 100 MB, so a whole file fits in one request with room to spare, and a
failed 24 MB upload is cheap to send again.

## Decision

- `POST /api/uploads/check` takes a list of SHA-256 hashes and returns the ones the
  server does not hold. The browser hashes files with Web Crypto before uploading.
- `PUT /api/uploads/:sha256` takes the raw file as the request body — no multipart.
  The server streams it to disk while hashing, aborts past **32 MB**, and rejects the
  upload if the computed hash differs from the URL.
- Only `image/jpeg` is accepted, checked from the file's leading bytes and not from
  the declared type.
- The client runs a queue with three uploads in flight, per-file progress and
  per-file retry.

## Consequences

- `PUT` by hash is idempotent: a retry after a dropped connection is safe, and so is
  dropping the same folder twice.
- The cap is a hard number in the server — 32 MiB, 33,554,432 bytes. A camera
  upgrade past it is a code change, deliberately.
- An upload that already exists is answered before its body is read, and one
  whose `Content-Length` is over the cap is refused the same way. Both leave an
  unread body on the connection, which the client and every proxy in between must
  tolerate.
- No resume within a file. On a bad connection a 24 MB upload restarts from zero.
- Hashing 24 MB in the browser reads the whole file into memory. Hashing a large
  batch has to be sequential or it will exhaust the tab.
- Three parallel uploads is a guess at what the home uplink and the tunnel handle
  well. It is a constant to tune, not a derived value.
- Raw request bodies need `XMLHttpRequest` for progress events (ADR-0003).
- A failed upload is retried twice by itself, and holds its place among the three
  while it waits, so a dead connection stalls the batch instead of racing through it.
  After a dropped connection the client asks whether the server kept the file before
  sending it again, because the response may be the part that was lost.
- **Uploading is a dialog of four steps (2026-12-02):** choose, review, upload,
  done. Nothing is sent until the files have been looked over, which is a press more
  than dropping and walking away. Previews are decoded straight to a few hundred
  pixels, two at a time and only when scrolled into view, because a folder of 24 MP
  files decoded whole would stall the tab. Closing the dialog mid-upload hands the
  report to the corner tray; the upload itself is unaffected.
- The queue lives in the page. Closing the tab abandons whatever has not been sent;
  dropping the same folder again skips what did arrive.
