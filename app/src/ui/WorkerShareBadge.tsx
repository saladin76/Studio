import React, { useEffect, useState } from "react";
import { api, type WorkerShareRead } from "../api";
import { OwnerText } from "./OwnerText";

/**
 * D284: «الويندوز مش متصل» في أعلى الاستوديو حين لا يرد المجلد المشترك لجهاز الرندر خلال ١٠ ثوانٍ (غير موصول أو معلّق).
 * الاستوديو يفتح ويعمل بدونه؛ يُعاد التوصيل آليًا كل دقيقة (scripts/share-mount.sh). قراءة فقط، كل ١٥ ث، ولا شيء حين يرد.
 */
export const WORKER_SHARE_POLL_MS = 15_000;

/** السطر الظاهر: فارغ حين يرد المجلد أو لا يعني هذا الجهاز */
export const workerShareLabel = (r: WorkerShareRead | null): string =>
  r && r.relevant && r.state !== "connected" ? (r.label || "الويندوز مش متصل") : "";

export const WorkerShareBadge: React.FC = () => {
  const [r, setR] = useState<WorkerShareRead | null>(null);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    let alive = true;
    const poll = async () => {
      try { const x = await api.workerShare(); if (alive) setR(x); } catch { /* الخادم يُعاد تشغيله */ }
    };
    void poll();
    const t = setInterval(poll, WORKER_SHARE_POLL_MS);
    return () => { alive = false; clearInterval(t); };
  }, []);
  const label = workerShareLabel(r);
  if (!label) return null;
  return (
    <div className="ms-sync is-err" role="status">
      <button type="button" aria-expanded={open} onClick={() => setOpen((o) => !o)} title={r!.message}>{label}</button>
      {open ? <div className="ms-sync-pop" role="dialog" aria-label="جهاز الرندر"><OwnerText text={r!.message} /></div> : null}
    </div>
  );
};
