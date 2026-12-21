import { randomUUID } from "node:crypto";
import { v2 as cloudinary, type UploadApiResponse } from "cloudinary";

function configuredCloudinary() {
  const cloudName = process.env.CLOUDINARY_CLOUD_NAME?.trim();
  const apiKey = process.env.CLOUDINARY_API_KEY?.trim();
  const apiSecret = process.env.CLOUDINARY_SECRET_KEY;
  if (!cloudName || !apiKey || !apiSecret) throw new Error("CLOUDINARY_NOT_CONFIGURED");
  cloudinary.config({ cloud_name: cloudName, api_key: apiKey, api_secret: apiSecret, secure: true });
  return cloudinary;
}

export type UploadFolder = "farmers" | "products" | "profiles" | "categories";

export function uploadImage(buffer: Buffer, folder: UploadFolder): Promise<UploadApiResponse> {
  const client = configuredCloudinary();
  const publicId = randomUUID();
  return new Promise((resolve, reject) => {
    const stream = client.uploader.upload_stream({
      folder: `farmer-to-buyer/${folder}`,
      public_id: publicId,
      resource_type: "image",
      overwrite: false,
      unique_filename: false,
      use_filename: false,
      allowed_formats: ["jpg", "jpeg", "png", "webp", "avif"],
    }, (error, result) => {
      if (error) return reject(error);
      if (!result) return reject(new Error("CLOUDINARY_EMPTY_RESPONSE"));
      resolve(result);
    });
    stream.end(buffer);
  });
}

export async function deleteImage(publicId: string) {
  return configuredCloudinary().uploader.destroy(publicId, { resource_type: "image", invalidate: true });
}

export function getOptimizedImageUrl(publicId: string) {
  const client = configuredCloudinary();
  return client.url(publicId, { secure: true, transformation: [{ width: 1600, crop: "limit", quality: "auto:good", fetch_format: "auto" }] });
}
