import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { uploadDataUrl } from '@/lib/cloudinary';

// Uploads a base64 data URL (image, audio or video) to Cloudinary and returns
// the CDN URL. The client uses this for chat media.
export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ message: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();
    const dataUrl = body?.dataUrl;
    const folder = typeof body?.folder === 'string' ? body.folder.slice(0, 60) : 'pulse/chat';
    const resourceType =
      body?.resourceType === 'video' ? 'video' : body?.resourceType === 'image' ? 'image' : 'auto';

    if (typeof dataUrl !== 'string' || !dataUrl.startsWith('data:')) {
      return NextResponse.json({ message: 'A data URL is required' }, { status: 400 });
    }

    // Keep the request small. The chat client resizes images before upload.
    if (dataUrl.length > 8_000_000) {
      return NextResponse.json({ message: 'File is too large' }, { status: 413 });
    }

    const uploaded = await uploadDataUrl(dataUrl, {
      folder: `pulse/${folder.replace(/^pulse\//, '')}`,
      resourceType,
    });

    return NextResponse.json({ url: uploaded.url });
  } catch (error) {
    console.error('Error uploading media:', error);
    return NextResponse.json({ message: 'Upload failed' }, { status: 500 });
  }
}
