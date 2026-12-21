import { NextResponse, type NextRequest } from "next/server";
import { Types } from "mongoose";
import { isSameOriginRequest } from "@/lib/csrf";
import { getCurrentUser } from "@/lib/authorization";
import { connectToDatabase } from "@/lib/mongodb";
import UploadAsset from "@/models/UploadAsset";
import User from "@/models/User";
import Product from "@/models/Product";
import { deleteImage, getOptimizedImageUrl, uploadImage, type UploadFolder } from "@/services/cloudinary-service";
import { checkRateLimit, rateLimitResponse } from "@/lib/rate-limit";

const MAX_FILE_BYTES = 5 * 1024 * 1024;
const MAX_FILES = 8;
const mimeFormats: Record<string, UploadAssetFormat> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/avif": "avif" };
type UploadAssetFormat = "jpg" | "png" | "webp" | "avif";
type UploadedAsset = { id: string; publicId: string; secureUrl: string; optimizedUrl: string; format: string; bytes: number; width: number; height: number };

function allowedFolder(role: string, folder: UploadFolder) {
  if (role === "admin") return true;
  if (folder === "profiles") return role === "buyer" || role === "farmer";
  return role === "farmer" && (folder === "farmers" || folder === "products");
}

function fileMatchesFormat(buffer: Buffer, mime: string) {
  if (mime === "image/jpeg") return buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  if (mime === "image/png") return buffer.length >= 8 && buffer.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
  if (mime === "image/webp") return buffer.length >= 12 && buffer.toString("ascii", 0, 4) === "RIFF" && buffer.toString("ascii", 8, 12) === "WEBP";
  if (mime === "image/avif") return buffer.length >= 12 && buffer.toString("ascii", 4, 8) === "ftyp" && /^(avif|avis)$/.test(buffer.toString("ascii", 8, 12));
  return false;
}

async function rollback(assets: UploadedAsset[]) {
  await Promise.allSettled(assets.map(async (asset) => {
    await deleteImage(asset.publicId);
    await UploadAsset.deleteOne({ _id: asset.id });
  }));
}

export async function POST(request: NextRequest) {
  if (!isSameOriginRequest(request)) return NextResponse.json({ error: "Cross-origin request rejected." }, { status: 403 });
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "অনুমতি নেই। আবার সাইন ইন করুন।" }, { status: 401 });
  const rate = await checkRateLimit(request, "image-upload", 30, 60 * 60 * 1000, user.id);
  if (!rate.allowed) return rateLimitResponse(rate.retryAfterSeconds, "Too many image uploads. Try again later.");
  const contentLength = Number(request.headers.get("content-length"));
  if (Number.isFinite(contentLength) && contentLength > MAX_FILES * MAX_FILE_BYTES + 512_000) return NextResponse.json({ error: "একবারে সর্বোচ্চ ৮টি ছবি আপলোড করা যাবে।" }, { status: 413 });
  let form: FormData;
  try { form = await request.formData(); }
  catch { return NextResponse.json({ error: "ছবির ফাইল পড়া যায়নি।" }, { status: 400 }); }
  const folderValue = form.get("folder");
  if (typeof folderValue !== "string" || !["farmers", "products", "profiles", "categories"].includes(folderValue)) return NextResponse.json({ error: "ছবির ধরন সঠিক নয়।" }, { status: 400 });
  const folder = folderValue as UploadFolder;
  if (!allowedFolder(user.role, folder)) return NextResponse.json({ error: "এই ধরনের ছবি আপলোড করার অনুমতি নেই।" }, { status: 403 });
  const files = form.getAll("files").filter((entry): entry is File => entry instanceof File);
  if (files.length < 1 || files.length > MAX_FILES || (folder === "profiles" && files.length !== 1)) return NextResponse.json({ error: folder === "profiles" ? "প্রোফাইলে একবারে একটি ছবি দিন।" : "১ থেকে ৮টি ছবি নির্বাচন করুন।" }, { status: 400 });
  for (const file of files) {
    if (!mimeFormats[file.type] || file.size < 1 || file.size > MAX_FILE_BYTES) return NextResponse.json({ error: "শুধু JPEG, PNG, WebP বা AVIF ছবি (সর্বোচ্চ ৫ MB) আপলোড করা যাবে।" }, { status: 400 });
  }

  await connectToDatabase();
  const created: UploadedAsset[] = [];
  try {
    for (const file of files) {
      const buffer = Buffer.from(await file.arrayBuffer());
      if (buffer.length > MAX_FILE_BYTES || !fileMatchesFormat(buffer, file.type)) throw new Error("INVALID_IMAGE");
      const uploaded = await uploadImage(buffer, folder);
      try {
        const optimizedUrl = getOptimizedImageUrl(uploaded.public_id);
        const asset = await UploadAsset.create({ ownerId: user._id, folder, publicId: uploaded.public_id, secureUrl: uploaded.secure_url, optimizedUrl, format: uploaded.format, bytes: uploaded.bytes, width: uploaded.width, height: uploaded.height });
        const result: UploadedAsset = { id: asset.id, publicId: asset.publicId, secureUrl: asset.secureUrl, optimizedUrl: asset.optimizedUrl, format: asset.format, bytes: asset.bytes, width: asset.width, height: asset.height };
        created.push(result);
        if (folder === "profiles") await User.updateOne({ _id: user._id }, { $set: { profileImage: asset.optimizedUrl, profileImagePublicId: asset.publicId, profileImageAssetId: asset._id } });
      } catch (error) {
        await deleteImage(uploaded.public_id).catch(() => undefined);
        throw error;
      }
    }
    return NextResponse.json({ images: created }, { status: 201, headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    await rollback(created);
    if (error instanceof Error && error.message === "INVALID_IMAGE") return NextResponse.json({ error: "ছবির ফাইলটি সঠিক ফরম্যাটের নয়।" }, { status: 400 });
    if (error instanceof Error && error.message === "CLOUDINARY_NOT_CONFIGURED") return NextResponse.json({ error: "ছবি আপলোড সেবা এখন প্রস্তুত নয়।" }, { status: 503 });
    return NextResponse.json({ error: "ছবি আপলোড করা যায়নি। আবার চেষ্টা করুন।" }, { status: 502 });
  }
}

export async function DELETE(request: NextRequest) {
  if (!isSameOriginRequest(request)) return NextResponse.json({ error: "Cross-origin request rejected." }, { status: 403 });
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "অনুমতি নেই। আবার সাইন ইন করুন।" }, { status: 401 });
  const rate = await checkRateLimit(request, "image-delete", 60, 60 * 60 * 1000, user.id);
  if (!rate.allowed) return rateLimitResponse(rate.retryAfterSeconds, "Too many image deletion requests. Try again later.");
  let body: unknown;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "অনুরোধটি সঠিক নয়।" }, { status: 400 }); }
  const assetId = body && typeof body === "object" && !Array.isArray(body) && "assetId" in body && typeof body.assetId === "string" ? body.assetId : "";
  if (!Types.ObjectId.isValid(assetId)) return NextResponse.json({ error: "ছবিটি পাওয়া যায়নি।" }, { status: 404 });
  await connectToDatabase();
  const asset = await UploadAsset.findOne({ _id: assetId, ownerId: user._id });
  if (!asset) return NextResponse.json({ error: "ছবিটি পাওয়া যায়নি বা মুছে ফেলার অনুমতি নেই।" }, { status: 404 });
  if (asset.folder === "products") {
    const linkedProduct = await Product.findOne({ "imageAssets.assetId": asset._id }).select("_id farmerId");
    if (linkedProduct && String(linkedProduct.farmerId) !== String(user._id)) return NextResponse.json({ error: "এই পণ্যের ছবি মুছতে অনুমতি নেই।" }, { status: 403 });
    if (linkedProduct) await Product.updateOne({ _id: linkedProduct._id, farmerId: user._id }, { $pull: { imageAssets: { assetId: asset._id } } });
  }
  try {
    const result = await deleteImage(asset.publicId);
    if (result.result !== "ok" && result.result !== "not found") throw new Error("CLOUDINARY_DELETE_FAILED");
    await UploadAsset.deleteOne({ _id: asset._id, ownerId: user._id });
    if (asset.folder === "profiles") await User.updateOne({ _id: user._id, profileImageAssetId: asset._id }, { $unset: { profileImage: 1, profileImagePublicId: 1, profileImageAssetId: 1 } });
    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ error: "ছবিটি মুছে ফেলা যায়নি। আবার চেষ্টা করুন।" }, { status: 502 });
  }
}
