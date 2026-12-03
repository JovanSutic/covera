import { withAuth } from "@/lib/api/api";

/**
 * D37 (pre-launch prep): the claim's evidence archive.
 *
 * Not a generated request function: the endpoint answers `application/zip`, so there is no
 * JSON body to type and nothing for the codegen to emit. It is called with `fetch` through
 * `withAuth()` like every other authed call, so the token is attached the one way the app
 * attaches it (invariant 6).
 *
 * The path is built here rather than through `appPaths`: this is an API route, not an app
 * route, and `appPaths` is the registry of the pages a user can be sent to. Mixing the two
 * would put an endpoint in the router's URL space.
 *
 * Step 7.1 adaptation (recorded): `withAuth()` returns `{ baseUrl, throwOnError, headers }`
 * — there is no `signal` on it. The fetch below passes `baseUrl` and `headers` and nothing
 * else; adding a `signal` would mean inventing an `AbortController` no caller asked for.
 */
export const EVIDENCE_ARCHIVE_SEGMENT = "evidence/archive";

export function evidenceArchivePath(incidentId: string): string {
  return `/incidents/${encodeURIComponent(incidentId)}/${EVIDENCE_ARCHIVE_SEGMENT}`;
}

/**
 * Fetches the archive and returns the blob with the filename the server chose.
 *
 * The filename comes from `Content-Disposition`, NOT from the incident name on the client:
 * the server minted the entry names inside the zip, so the envelope's name is the one that
 * describes what is actually in it. The fallback exists because a proxy can strip the
 * header, and a download with no name is worse than a download with a generic one.
 */
export async function fetchEvidenceArchive(
  incidentId: string,
): Promise<{ blob: Blob; fileName: string }> {
  const config = await withAuth();

  const response = await fetch(
    `${config.baseUrl}${evidenceArchivePath(incidentId)}`,
    { headers: config.headers },
  );

  if (!response.ok) {
    // The API's one error envelope is JSON even on this route, so the message can be
    // lifted from it. Reading it is best-effort: a proxy error has no body.
    const message = await response
      .json()
      .then((body: { error?: { message?: string } }) => body?.error?.message)
      .catch(() => undefined);

    throw new Error(message ?? `EVIDENCE_ARCHIVE_HTTP_${response.status}`);
  }

  const fileName =
    fileNameFromDisposition(response.headers.get("Content-Disposition")) ??
    `${incidentId}.zip`;

  return { blob: await response.blob(), fileName };
}

/** `attachment; filename="x.zip"` → `x.zip`. Also accepts the unquoted and RFC 5987 forms. */
export function fileNameFromDisposition(header: string | null): string | null {
  if (!header) return null;

  const extended = /filename\*=UTF-8''([^;]+)/i.exec(header);
  if (extended) {
    try {
      return decodeURIComponent(extended[1]);
    } catch {
      return null;
    }
  }

  const plain = /filename="?([^";]+)"?/i.exec(header);
  return plain ? plain[1] : null;
}

/**
 * D21: hands the blob to the browser as a download and releases the object URL.
 *
 * The revoke is deferred by a turn rather than done immediately: revoking in the same
 * task as the click races the browser's own read of the URL and produces an empty file
 * in some engines. The `<a>` is never attached to the document, so there is nothing to
 * clean up beyond the URL.
 */
export function saveBlob(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob);

  try {
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = fileName;
    anchor.rel = "noopener";
    anchor.click();
  } finally {
    setTimeout(() => URL.revokeObjectURL(url), 0);
  }
}
