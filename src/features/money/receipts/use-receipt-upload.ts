"use client";
import { useCallback, useRef } from "react";
import { uploadReceipt } from "./upload";

export type UploadedReceipt = { file: File; path: string };

/** Uploads the picked photo once; a retry after a failed save reuses the same upload (also one handed over as `done`). Undefined when there is no photo. */
export function useReceiptUpload(done?: UploadedReceipt) {
  const last = useRef<UploadedReceipt | null>(done ?? null);
  return useCallback(async (file: File | null | undefined): Promise<string | undefined> => {
    if (!file) return undefined;
    if (last.current?.file === file) return last.current.path;
    const path = await uploadReceipt(file);
    last.current = { file, path };
    return path;
  }, []);
}
