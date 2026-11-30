/**
 * D262: the live state of each scene sent to the render worker (waiting to save → queue → N% → import → ready / failed),
 * read once on opening, then every 5 s ONLY while something is on its way, and again after each press (`bump`). A scene
 * that arrives (or fails) calls `onLanded` so its card reads its new draft without a reload. A failed read stops quietly.
 * Read only (`GET /scene-worker`): no decision, no approval, nothing sent from here (like PrepareAll's progress poll).
 */
import { useEffect, useRef, useState } from "react";
import { api, type SceneWorkerRead } from "../api";

export const SCENE_WORKER_POLL_MS = 5_000;

export const useSceneWorker = (episodeId: string, channelId: string, onLanded: () => void) => {
  const [worker, setWorker] = useState<SceneWorkerRead | null>(null);
  const [round, setRound] = useState(0);
  const landed = useRef(onLanded);
  landed.current = onLanded;
  useEffect(() => { setWorker(null); }, [episodeId, channelId]);
  useEffect(() => {
    let alive = true;
    let timer: ReturnType<typeof setTimeout> | null = null;
    let moving = new Set<string>();
    const poll = async () => {
      let r: SceneWorkerRead;
      try { r = await api.sceneWorker(episodeId, channelId); } catch { return; }
      if (!alive) return;
      setWorker(r);
      const arrived = Object.entries(r.scenes).some(([id, x]) => moving.has(id) && (x.stage === "ready" || x.stage === "failed"));
      moving = new Set(Object.entries(r.scenes).filter(([, x]) => x.stage !== "ready" && x.stage !== "failed").map(([id]) => id));
      if (arrived) landed.current();
      if (r.inFlight) timer = setTimeout(() => void poll(), SCENE_WORKER_POLL_MS);
    };
    void poll();
    return () => { alive = false; if (timer) clearTimeout(timer); };
  }, [episodeId, channelId, round]);
  return {
    worker,
    workerOf: (id: string | null | undefined) => (id && worker?.scenes[id]) || null,
    /** after «أنتج هذا المشهد»: read again now and keep polling while in flight */
    bump: () => setRound((n) => n + 1),
  };
};
