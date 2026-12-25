"use client";

import { Printer } from "lucide-react";

export function PrintReportButton() {
  return (
    <button
      type="button"
      onClick={() => window.print()}
      className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
    >
      <Printer className="h-3.5 w-3.5" />
      <span>PDF Olarak Yazdır / Kaydet</span>
    </button>
  );
}
