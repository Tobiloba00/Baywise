"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Camera } from "lucide-react";
import { browserClient } from "@/lib/supabase/browser";
import { setVehiclePhoto } from "../../actions";

const BUCKET = "vehicle-photos";

/** Shrinks the picture to at most 1800px wide and saves it as a JPEG, so phone photos stay well under the 5 MB limit. */
async function toJpeg(file: File): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, 1800 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("unreadable"))), "image/jpeg", 0.85));
}

/** "Use our own photo": the desk uploads a picture of this exact car into the shop's private folder. */
export function OwnPhoto({ shopId, vehicleId, current }: { shopId: string; vehicleId: string; current: string | null }) {
  const input = useRef<HTMLInputElement>(null);
  const router = useRouter();
  const [busy, setBusy] = useState<"" | "upload" | "remove">("");
  const [error, setError] = useState("");

  async function upload(file: File) {
    setError("");
    if (!file.type.startsWith("image/")) return setError("Choose a photo (JPEG, PNG or WebP).");
    setBusy("upload");
    try {
      const blob = await toJpeg(file);
      const path = `${shopId}/${vehicleId}/${crypto.randomUUID()}.jpg`;
      const storage = browserClient().storage.from(BUCKET);
      const put = await storage.upload(path, blob, { contentType: "image/jpeg", upsert: false });
      if (put.error) throw put.error;
      const saved = await setVehiclePhoto(vehicleId, path);
      if (saved.error) {
        await storage.remove([path]);
        return setError(saved.error);
      }
      if (current) await storage.remove([current]);
      router.refresh();
    } catch {
      setError("The photo could not be uploaded. Please try again.");
    } finally {
      setBusy("");
      if (input.current) input.current.value = "";
    }
  }

  async function remove() {
    if (!current) return;
    setError("");
    setBusy("remove");
    const saved = await setVehiclePhoto(vehicleId, null);
    if (saved.error) setError(saved.error);
    else {
      await browserClient().storage.from(BUCKET).remove([current]);
      router.refresh();
    }
    setBusy("");
  }

  return (
    <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
      <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={(e) => e.target.files?.[0] && upload(e.target.files[0])} />
      <button type="button" className="btn btn-secondary" disabled={busy !== ""} onClick={() => input.current?.click()}>
        <Camera size={16} aria-hidden="true" />
        {busy === "upload" ? "Uploading…" : current ? "Replace our photo" : "Use our own photo"}
      </button>
      {current && (
        <button type="button" className="btn btn-quiet" disabled={busy !== ""} onClick={remove}>
          {busy === "remove" ? "Removing…" : "Use the stock photo"}
        </button>
      )}
      {error && <p role="alert" className="basis-full text-center text-sm text-bad-strong">{error}</p>}
    </div>
  );
}
