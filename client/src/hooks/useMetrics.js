/**
 * useMetrics.js — Socket.IO Collaborative Editor Metrics Instrumentation
 *
 * Self-contained ES module hook for measuring propagation delays and
 * collecting per-edit metrics for comparative sync-protocol research.
 *
 * Usage:
 *   import { useMetrics } from './hooks/useMetrics';
 *   import socket from '../socket';
 *
 *   const { logs, logCount, downloadCSV } = useMetrics(socket, {
 *     userId,
 *     username,
 *     peerCount,   // reactive number — update when peer list changes
 *   });
 *
 * How it works:
 *   - Monkey-patches socket.emit to intercept 'code-change' and inject
 *     { eventId, originTimestamp } into the payload before sending.
 *   - Listens for 'code-update' events from the server and computes
 *     propagationDelayMs = Date.now() - originTimestamp.
 *   - Deduplicates via a Set of seen eventIds (local = eventId, remote = recv_<eventId>_<userId>).
 *   - Restores the original socket.emit on cleanup.
 *
 * CSV headers (exact — no additions or omissions):
 *   eventId, sender, receiver, source, originTimestamp, receiveTimestamp,
 *   propagationDelayMs, updateSizeBytes, docSizeBytes, stateVectorSize,
 *   structCount, peerCount, memoryUsageBytes
 */

import { useState, useEffect, useRef, useCallback } from 'react';

// ── Constants ─────────────────────────────────────────────────────────────────

/** Exact CSV column order as specified in the research requirements */
const CSV_HEADERS = [
  'eventId',
  'sender',
  'receiver',
  'source',
  'originTimestamp',
  'receiveTimestamp',
  'propagationDelayMs',
  'updateSizeBytes',
  'docSizeBytes',
  'stateVectorSize',
  'structCount',
  'peerCount',
  'memoryUsageBytes',
];

// ── Utilities ─────────────────────────────────────────────────────────────────

/**
 * djb2 variant checksum — lightweight rolling hash for document consistency.
 * Not stored in CSV (not in the spec headers) but available on each log entry
 * as `contentChecksum` for in-memory inspection.
 * @param {string} str
 * @returns {string} 8-char hex string
 */
function contentChecksum(str) {
  let h = 5381;
  for (let i = 0; i < str.length; i++) {
    h = (((h << 5) + h) ^ str.charCodeAt(i)) >>> 0;
  }
  return h.toString(16).padStart(8, '0');
}

/**
 * UTF-8 byte length of a string.
 * More accurate than str.length for multi-byte characters.
 * @param {string} str
 * @returns {number}
 */
function byteSize(str) {
  try {
    return new TextEncoder().encode(str).length;
  } catch {
    return str.length; // fallback for environments without TextEncoder
  }
}

/**
 * JS heap usage in bytes (Chrome / V8 only).
 * Returns null in other browsers — the CSV cell will be empty.
 * @returns {number|null}
 */
function getMemoryUsage() {
  try {
    return performance?.memory?.usedJSHeapSize ?? null;
  } catch {
    return null;
  }
}

/**
 * Collision-resistant event ID.
 * Format: <userId>_<ms>_<5 random chars>
 * Guaranteed unique per emit within a session.
 * @param {string} userId
 * @returns {string}
 */
function makeEventId(userId) {
  return `${userId}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
}

/**
 * Escapes a value for CSV — wraps in quotes if it contains , " or newlines.
 * @param {*} val
 * @returns {string}
 */
function escapeCSV(val) {
  if (val === null || val === undefined) return '';
  const s = String(val);
  return s.includes(',') || s.includes('"') || s.includes('\n')
    ? `"${s.replace(/"/g, '""')}"`
    : s;
}

// ── Hook ──────────────────────────────────────────────────────────────────────

/**
 * useMetrics — instruments a Socket.IO socket to record propagation delays
 * and per-edit metrics for real-time collaborative editor research.
 *
 * @param {import('socket.io-client').Socket} socket - The Socket.IO client instance
 * @param {{
 *   userId: string,
 *   username: string,
 *   peerCount: number
 * }} opts
 * @returns {{
 *   logs: object[],
 *   logCount: number,
 *   downloadCSV: () => void,
 * }}
 */
export function useMetrics(socket, { userId, username, peerCount = 0 }) {
  // Keep the latest peerCount available inside async event handlers via ref.
  // This avoids stale closure issues without reopening the useEffect on every
  // peer join/leave.
  const peerCountRef = useRef(peerCount);
  useEffect(() => {
    peerCountRef.current = peerCount;
  }, [peerCount]);

  // Logs stored in a ref (skip re-renders for every edit) + logCount as state
  // (drives the UI counter). React state is only updated once per push.
  const logsRef = useRef([]);
  const seenRef = useRef(new Set()); // de-duplication: Set<eventId string>
  const [logCount, setLogCount] = useState(0);

  /**
   * Append a log entry — silently drops duplicates.
   * Does NOT cause a re-render of the editor; only increments the counter.
   */
  const push = useCallback((entry) => {
    if (seenRef.current.has(entry.eventId)) return;
    seenRef.current.add(entry.eventId);
    logsRef.current = [...logsRef.current, entry];
    setLogCount(logsRef.current.length);
  }, []);

  useEffect(() => {
    if (!socket || !userId) return;

    // ── 1. Intercept socket.emit to tag outgoing 'code-change' events ─────────
    //
    // We save the original emit, replace it with a wrapper, and restore it on
    // cleanup. Only 'code-change' payloads are enriched; all other events pass
    // through unchanged.
    const originalEmit = socket.emit.bind(socket);

    socket.emit = function patchedEmit(event, payload, ...rest) {
      if (event === 'code-change' && payload && typeof payload === 'object') {
        const eventId = makeEventId(userId);
        const originTimestamp = Date.now();
        const code = payload.code ?? '';

        // Enrich the payload with metrics metadata before sending
        const enriched = { ...payload, eventId, originTimestamp };

        // Log the local (outgoing) edit
        push({
          // ── CSV columns ──────────────────────────────────────────────────
          eventId,
          sender: userId,
          receiver: userId,           // local edit: sender = receiver
          source: 'Local',
          originTimestamp,
          receiveTimestamp: originTimestamp, // no network hop
          propagationDelayMs: 0,
          updateSizeBytes: byteSize(code),  // full doc sent each time in this protocol
          docSizeBytes: byteSize(code),
          stateVectorSize: null,            // N/A for Socket.IO (no CRDT vector)
          structCount: null,                // N/A for Socket.IO
          peerCount: peerCountRef.current,
          memoryUsageBytes: getMemoryUsage(),
          // ── In-memory only (not in CSV headers) ──────────────────────────
          contentChecksum: contentChecksum(code),
        });

        return originalEmit(event, enriched, ...rest);
      }
      return originalEmit(event, payload, ...rest);
    };

    // ── 2. Listen for remote 'code-update' events ─────────────────────────────
    //
    // The server must forward { eventId, originTimestamp } in the broadcast.
    // If these fields are absent (pre-instrumented server), the handler skips
    // logging so the existing editor still functions normally.
    const handleCodeUpdate = ({ code, userId: senderId, eventId, originTimestamp }) => {
      if (!eventId || originTimestamp === undefined) return;

      const receiveTimestamp = Date.now();
      const propagationDelayMs = receiveTimestamp - originTimestamp;
      const docStr = code ?? '';

      // Each log entry for a remote event is unique per receiver.
      // key = recv_<eventId>_<thisUserId> prevents double-logging if the
      // 'code-update' handler fires more than once for the same event.
      push({
        eventId: `recv_${eventId}_${userId}`,
        sender: senderId ?? 'unknown',
        receiver: userId,
        source: 'Remote',
        originTimestamp,
        receiveTimestamp,
        propagationDelayMs,
        updateSizeBytes: byteSize(docStr),
        docSizeBytes: byteSize(docStr),
        stateVectorSize: null,
        structCount: null,
        peerCount: peerCountRef.current,
        memoryUsageBytes: getMemoryUsage(),
        contentChecksum: contentChecksum(docStr),
      });
    };

    socket.on('code-update', handleCodeUpdate);

    // ── Cleanup: restore original emit and unregister listener ───────────────
    return () => {
      socket.emit = originalEmit;
      socket.off('code-update', handleCodeUpdate);
    };
  }, [socket, userId, push]); // stable refs — only runs once per mount

  // ── downloadCSV ─────────────────────────────────────────────────────────────

  /**
   * Serialises the in-memory log to a CSV file and triggers a browser download.
   * Columns follow the exact order specified in CSV_HEADERS.
   * `contentChecksum` is deliberately excluded from the CSV (not in spec headers)
   * but remains accessible via the `logs` array for programmatic use.
   */
  const downloadCSV = useCallback(() => {
    if (logsRef.current.length === 0) {
      console.warn('[useMetrics] No log entries to export.');
      return;
    }

    const rows = [
      CSV_HEADERS.join(','),
      ...logsRef.current.map((entry) =>
        CSV_HEADERS.map((col) => escapeCSV(entry[col])).join(','),
      ),
    ];

    const blob = new Blob([rows.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `collab-metrics-${new Date().toISOString().replace(/[:.]/g, '-')}.csv`;
    anchor.style.display = 'none';
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
    URL.revokeObjectURL(url);

    console.info(`[useMetrics] Exported ${logsRef.current.length} log entries.`);
  }, []);

  return {
    /** Full in-memory log array — each entry has all CSV columns + contentChecksum */
    logs: logsRef.current,
    /** Reactive count — safe to render in UI without accessing logs.length */
    logCount,
    /** Triggers a CSV file download with the exact spec headers */
    downloadCSV,
  };
}
