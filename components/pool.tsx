"use client";
import { useState } from "react";

const SLOTS = 100, EACH = 10, SHARED = 20, MOST = 14;

/** Why the database ran out of connections, and what a pooler changes. The numbers are examples. */
export function Pool() {
  const [servers, setServers] = useState(12);
  const [pooled, setPooled] = useState(false);
  const wanted = servers * EACH, open = pooled ? Math.min(SHARED, wanted) : Math.min(SLOTS, wanted), refused = pooled ? 0 : Math.max(0, wanted - SLOTS);
  return (
    <div className="pool">
      <div className="dots" role="img" aria-label={`${open} of ${SLOTS} database connections in use, ${refused} refused`}>
        {Array.from({ length: SLOTS }, (_, i) => <i key={i} data-open={i < open || undefined} style={{ gridArea: `${Math.floor(i / 10) + 1} / ${(i % 10) + 1}` }} />)}
        <hr />
        {Array.from({ length: MOST * EACH - SLOTS }, (_, i) => <i key={-1 - i} className="refused" data-open={i < refused || undefined} style={{ gridArea: `${Math.floor(i / 4) + 1} / ${(i % 4) + 12}` }} />)}
      </div>
      <div className="controls">
        <div className="stepper" role="group" aria-label="Servers">
          <button type="button" aria-label="One server fewer" disabled={servers <= 1} onClick={() => setServers(servers - 1)}><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M2 8h12" /></svg></button>
          <span><b>{servers}</b> {servers === 1 ? "server" : "servers"}</span>
          <button type="button" aria-label="One server more" disabled={servers >= MOST} onClick={() => setServers(servers + 1)}><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M2 8h12M8 2v12" /></svg></button>
        </div>
        <div className="switch" role="group" aria-label="Way of connecting">
          <button type="button" aria-pressed={!pooled} onClick={() => setPooled(false)}>Without PgBouncer</button>
          <button type="button" aria-pressed={pooled} onClick={() => setPooled(true)}>With PgBouncer</button>
        </div>
        <p role="status">{refused ? <><b>{refused} connections refused.</b> Requests fail.</> : pooled ? <><b>{wanted} connections share {open}.</b> Every request gets through.</> : <><b>{open} of {SLOTS} in use.</b> Every request gets through.</>}</p>
      </div>
      <p className="note">Example numbers: {EACH} connections for each server. {SLOTS} is PostgreSQL’s default limit.</p>
    </div>
  );
}
