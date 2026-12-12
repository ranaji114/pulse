import { v2 as cloudinary } from 'cloudinary';

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
  secure: true,
});

export { cloudinary };

export interface UploadResult {
  url: string;
  publicId: string;
  width?: number;
  height?: number;
  duration?: number;
}

// Upload a Buffer to Cloudinary through an upload stream.
export function uploadBuffer(
  buffer: Buffer,
  options: { folder: string; resourceType?: 'image' | 'video' | 'auto' }
): Promise<UploadResult> {
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      {
        folder: options.folder,
        resource_type: options.resourceType || 'image',
      },
      (error, result) => {
        if (error || !result) {
          reject(error || new Error('Cloudinary upload failed'));
          return;
        }

        resolve({
          url: result.secure_url,
          publicId: result.public_id,
          width: result.width,
          height: result.height,
          duration: result.duration,
        });
      }
    );

    stream.end(buffer);
  });
}

// Upload a base64 data URL (used by client-side resized images and audio).
export async function uploadDataUrl(
  dataUrl: string,
  options: { folder: string; resourceType?: 'image' | 'video' | 'auto' }
): Promise<UploadResult> {
  const result = await cloudinary.uploader.upload(dataUrl, {
    folder: options.folder,
    resource_type: options.resourceType || 'auto',
  });

  return {
    url: result.secure_url,
    publicId: result.public_id,
    width: result.width,
    height: result.height,
    duration: result.duration,
  };
}

// Cloudinary can deliver any video frame as an image. Offset 0 gives us a
// poster for the reel feed.
export function videoThumbnailUrl(videoUrl: string): string {
  return videoUrl
    .replace('/video/upload/', '/video/upload/so_0/')
    .replace(/\.(mp4|webm|mov|ogg|m4v)$/i, '.jpg');
}
