import { v2 as cloudinary } from 'cloudinary';

/**
 * Lazy-initialize Cloudinary config once.
 * Using environment variables per spec Section 4.3.
 */
function getCloudinary() {
  if (!process.env.CLOUDINARY_CLOUD_NAME) throw new Error('CLOUDINARY_CLOUD_NAME is missing');
  if (!process.env.CLOUDINARY_API_KEY)    throw new Error('CLOUDINARY_API_KEY is missing');
  if (!process.env.CLOUDINARY_API_SECRET) throw new Error('CLOUDINARY_API_SECRET is missing');

  cloudinary.config({
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    api_key:    process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET,
  });

  return cloudinary;
}

/**
 * Uploads a PNG buffer to Cloudinary and returns the secure CDN URL.
 * @param buffer  PNG image buffer to upload
 * @param folder  Cloudinary folder (e.g. 'qr-codes' | 'qr-logos')
 * @param publicId  Optional deterministic public ID; useful for upsert semantics
 */
export async function uploadBufferToCloudinary(
  buffer: Buffer,
  folder: string,
  publicId?: string
): Promise<string> {
  const cld = getCloudinary();

  // Cloudinary's upload_stream accepts a Node.js stream; we wrap the Buffer.
  const result = await new Promise<{ secure_url: string }>((resolve, reject) => {
    const stream = cld.uploader.upload_stream(
      {
        folder,
        ...(publicId && { public_id: publicId, overwrite: true }),
        resource_type: 'image',
      },
      (error, uploadResult) => {
        if (error || !uploadResult) {
          reject(error ?? new Error('Cloudinary upload returned no result'));
        } else {
          resolve(uploadResult as { secure_url: string });
        }
      }
    );
    stream.end(buffer);
  });

  return result.secure_url;
}

/**
 * Uploads an image provided as a raw Buffer (any format sharp can read) to Cloudinary.
 * Returns the secure CDN URL.
 */
export async function uploadLogoToCloudinary(buffer: Buffer, filename: string): Promise<string> {
  return uploadBufferToCloudinary(buffer, 'talentyug-qr-generator/qr-logos', `logo_${filename}`);
}

export { getCloudinary };
