"use client";

import { useRef, useState, type ChangeEvent, type DragEvent } from "react";

export type UploadFolder = "farmers" | "products" | "profiles" | "categories";
export type UploadedImage = { id: string; publicId: string; secureUrl: string; optimizedUrl: string; format: string; bytes: number; width: number; height: number };
type ImageItem = UploadedImage & { localUrl?: string; progress?: number; uploading?: boolean };

const MAX_BYTES = 5 * 1024 * 1024;
const MIME_TYPES = ["image/jpeg", "image/png", "image/webp", "image/avif"];

export default function ImageUploader({ folder, multiple = true, maxFiles = 8, initialImages = [], onImagesChange }: {
  folder: UploadFolder;
  multiple?: boolean;
  maxFiles?: number;
  initialImages?: UploadedImage[];
  onImagesChange?: (images: UploadedImage[]) => void;
}) {
  const [images, setImages] = useState<ImageItem[]>(initialImages);
  const [error, setError] = useState("");
  const [dragging, setDragging] = useState(false);
  const [busy, setBusy] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  function publish(next: ImageItem[]) {
    setImages(next);
    onImagesChange?.(next.filter((image) => !image.uploading && !image.localUrl).map(({ id, publicId, secureUrl, optimizedUrl, format, bytes, width, height }) => ({ id, publicId, secureUrl, optimizedUrl, format, bytes, width, height })));
  }

  function uploadOne(file: File, onProgress: (progress: number) => void) {
    return new Promise<UploadedImage>((resolve, reject) => {
      const body = new FormData(); body.append("folder", folder); body.append("files", file);
      const xhr = new XMLHttpRequest();
      xhr.open("POST", "/api/uploads"); xhr.withCredentials = true;
      xhr.upload.onprogress = (event) => { if (event.lengthComputable) onProgress(Math.round((event.loaded / event.total) * 100)); };
      xhr.onerror = () => reject(new Error("নেটওয়ার্ক সমস্যার কারণে ছবি আপলোড হয়নি।"));
      xhr.onload = () => {
        let result: { images?: UploadedImage[]; error?: string } = {};
        try { result = JSON.parse(xhr.responseText) as typeof result; } catch { /* Use the Bengali fallback below. */ }
        if (xhr.status >= 200 && xhr.status < 300 && result.images?.[0]) resolve(result.images[0]);
        else reject(new Error(result.error ?? "ছবি আপলোড করা যায়নি। আবার চেষ্টা করুন।"));
      };
      xhr.send(body);
    });
  }

  async function deleteUploaded(image: UploadedImage) {
    const response = await fetch("/api/uploads", { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ assetId: image.id }) });
    const result = await response.json().catch(() => ({})) as { error?: string };
    if (!response.ok) throw new Error(result.error ?? "ছবি মুছে ফেলা যায়নি।");
  }

  async function acceptFiles(fileList: FileList | File[]) {
    if (busy) return;
    setError("");
    const selected = Array.from(fileList);
    const limit = multiple ? Math.min(8, Math.max(1, maxFiles)) : 1;
    const previous = images;
    let published = images.filter((image) => !image.localUrl);
    const currentCount = multiple ? images.filter((image) => !image.localUrl).length : 0;
    const permitted = selected.slice(0, Math.max(0, limit - currentCount));
    if (!permitted.length) { setError(multiple ? `সর্বোচ্চ ${limit}টি ছবি রাখা যাবে।` : "একটি ছবিই নির্বাচন করা যাবে।"); return; }
    if (permitted.length !== selected.length) setError(`একসঙ্গে সর্বোচ্চ ${limit}টি ছবি রাখা যাবে।`);
    for (const file of permitted) {
      if (!MIME_TYPES.includes(file.type) || file.size < 1 || file.size > MAX_BYTES) {
        setError("শুধু JPEG, PNG, WebP বা AVIF ছবি (সর্বোচ্চ ৫ MB) আপলোড করা যাবে।");
        continue;
      }
      const localUrl = URL.createObjectURL(file);
      const key = crypto.randomUUID();
      const placeholder: ImageItem = { id: key, publicId: "", secureUrl: localUrl, optimizedUrl: localUrl, format: "", bytes: file.size, width: 0, height: 0, localUrl, progress: 0, uploading: true };
      setImages((current) => multiple ? [...current, placeholder] : [...previous, placeholder]);
      setBusy(true);
      try {
        const uploaded = await uploadOne(file, (progress) => setImages((current) => current.map((image) => image.id === key ? { ...image, progress } : image)));
        if (!multiple) {
          try {
            for (const old of previous.filter((image) => !image.localUrl)) await deleteUploaded(old);
          } catch (deleteError) {
            await deleteUploaded(uploaded).catch(() => undefined);
            throw deleteError;
          }
          previous.forEach((image) => { if (image.localUrl) URL.revokeObjectURL(image.localUrl); });
          published = [uploaded];
          publish([uploaded]);
        } else {
          URL.revokeObjectURL(localUrl);
          published = [...published, uploaded];
          setImages((current) => current.map((image) => image.id === key ? uploaded : image));
          onImagesChange?.(published.map(({ id, publicId, secureUrl, optimizedUrl, format, bytes, width, height }) => ({ id, publicId, secureUrl, optimizedUrl, format, bytes, width, height })));
        }
      } catch (uploadError) {
        URL.revokeObjectURL(localUrl);
        setImages((current) => current.filter((image) => image.id !== key));
        setError(uploadError instanceof Error ? uploadError.message : "ছবি আপলোড করা যায়নি।");
      }
    }
    setBusy(false);
    if (inputRef.current) inputRef.current.value = "";
  }

  async function remove(image: ImageItem) {
    setError("");
    if (busy || image.uploading) return;
    setBusy(true);
    try {
      if (!image.localUrl) await deleteUploaded(image);
      if (image.localUrl) URL.revokeObjectURL(image.localUrl);
      const next = images.filter((item) => item.id !== image.id);
      publish(next);
    } catch (removeError) { setError(removeError instanceof Error ? removeError.message : "ছবি মুছে ফেলা যায়নি।"); }
    finally { setBusy(false); }
  }

  function browse(event: ChangeEvent<HTMLInputElement>) { if (event.target.files) void acceptFiles(event.target.files); }
  function drop(event: DragEvent<HTMLDivElement>) { event.preventDefault(); setDragging(false); if (event.dataTransfer.files.length) void acceptFiles(event.dataTransfer.files); }

  return <section className="w-full space-y-4" aria-label="ছবি আপলোড">
    <div onDragEnter={(event) => { event.preventDefault(); setDragging(true); }} onDragOver={(event) => event.preventDefault()} onDragLeave={(event) => { if (!event.currentTarget.contains(event.relatedTarget as Node)) setDragging(false); }} onDrop={drop} className={`rounded-xl border-2 border-dashed px-5 py-8 text-center transition ${dragging ? "border-green-700 bg-green-50" : "border-slate-300 bg-white"}`}>
      <p className="font-semibold text-slate-800">ছবি এখানে টেনে আনুন</p>
      <p className="mt-1 text-sm text-slate-500">JPEG, PNG, WebP বা AVIF · প্রতিটি সর্বোচ্চ ৫ MB</p>
      <input ref={inputRef} type="file" accept={MIME_TYPES.join(",")} multiple={multiple} className="hidden" onChange={browse} />
      <button type="button" disabled={busy} onClick={() => inputRef.current?.click()} className="mt-4 rounded-lg bg-green-800 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">ফাইল বেছে নিন</button>
    </div>
    {!!images.length && <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">{images.map((image) => <div key={image.id} className="overflow-hidden rounded-xl border border-slate-200 bg-white">
      <div className="relative aspect-square bg-slate-100"><img src={image.optimizedUrl} alt="আপলোড করা ছবি" className="h-full w-full object-cover" />
        <button type="button" disabled={busy || image.uploading} aria-label="ছবি সরান" onClick={() => void remove(image)} className="absolute right-2 top-2 rounded-full bg-white/95 px-2.5 py-1 text-sm font-bold text-red-700 shadow disabled:opacity-50">×</button>
      </div>
      {image.uploading && <div className="p-2"><div className="h-1.5 overflow-hidden rounded bg-slate-200"><div className="h-full bg-green-700 transition-all" style={{ width: `${image.progress ?? 0}%` }} /></div><p className="mt-1 text-center text-xs text-slate-600">আপলোড হচ্ছে {image.progress ?? 0}%</p></div>}
    </div>)}</div>}
    {error && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">{error}</p>}
  </section>;
}
