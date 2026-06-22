/**
 * engine-client: pembungkus Promise di atas Web Worker engine.
 * UI memanggil load()/run() tanpa perlu tahu detail postMessage.
 */
import type {
  CellSize,
  LoadedMeta,
  PeriodInput,
  RawFile,
  RunResult,
  WorkerIn,
  WorkerOut,
} from "./protocol.ts";

export class EngineClient {
  private worker: Worker;

  constructor() {
    this.worker = new Worker(new URL("../workers/engine.worker.ts", import.meta.url), {
      type: "module",
    });
  }

  /** Kirim pesan & tunggu balasan dengan `type` tertentu (atau "error"). */
  private request<T>(msg: WorkerIn, expect: WorkerOut["type"], pick: (out: WorkerOut) => T): Promise<T> {
    return new Promise<T>((resolve, reject) => {
      const onMessage = (e: MessageEvent) => {
        const out = e.data as WorkerOut;
        if (out.type === "error") {
          cleanup();
          reject(new Error(out.message));
        } else if (out.type === expect) {
          cleanup();
          resolve(pick(out));
        }
      };
      const onError = (e: ErrorEvent) => {
        cleanup();
        reject(new Error(e.message || "Worker error"));
      };
      const cleanup = () => {
        this.worker.removeEventListener("message", onMessage);
        this.worker.removeEventListener("error", onError);
      };
      this.worker.addEventListener("message", onMessage);
      this.worker.addEventListener("error", onError);
      this.worker.postMessage(msg);
    });
  }

  load(files: RawFile[], sitelist?: RawFile): Promise<LoadedMeta> {
    const transfer = [...files.map((f) => f.buffer), ...(sitelist ? [sitelist.buffer] : [])];
    return new Promise<LoadedMeta>((resolve, reject) => {
      const onMessage = (e: MessageEvent) => {
        const out = e.data as WorkerOut;
        if (out.type === "error") {
          cleanup();
          reject(new Error(out.message));
        } else if (out.type === "loaded") {
          cleanup();
          resolve(out.meta);
        }
      };
      const onError = (e: ErrorEvent) => {
        cleanup();
        reject(new Error(e.message || "Worker error"));
      };
      const cleanup = () => {
        this.worker.removeEventListener("message", onMessage);
        this.worker.removeEventListener("error", onError);
      };
      this.worker.addEventListener("message", onMessage);
      this.worker.addEventListener("error", onError);
      this.worker.postMessage({ type: "load", files, sitelist }, transfer);
    });
  }

  run(site: string, before: PeriodInput, after: PeriodInput, cellSizes?: CellSize[]): Promise<RunResult> {
    return this.request<RunResult>(
      { type: "run", site, before, after, cellSizes },
      "result",
      (out) => (out as Extract<WorkerOut, { type: "result" }>).data,
    );
  }

  dispose(): void {
    this.worker.terminate();
  }
}
