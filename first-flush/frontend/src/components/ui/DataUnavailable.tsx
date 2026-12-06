"use client";
import { AlertCircle, RefreshCw } from "lucide-react";
export function DataUnavailable({ message }: { message: string }) {
  return (
    <section className="p-8" role="alert">
      <div className="glass-panel p-8 max-w-xl mx-auto space-y-4">
        <AlertCircle className="text-risk-moderate" size={28} />
        <h1 className="text-2xl">Data could not be loaded</h1>
        <p className="text-muted-silver">{message}</p>
        <button
          className="btn-secondary"
          onClick={() => window.location.reload()}
        >
          <RefreshCw size={16} /> Retry connection
        </button>
      </div>
    </section>
  );
}
