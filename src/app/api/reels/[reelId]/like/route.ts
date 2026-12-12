import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { getDatabase } from '@/lib/mongodb';
import { ObjectId } from 'mongodb';

export async function POST(
  _request: NextRequest,
  { params }: { params: Promise<{ reelId: string }> }
) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ message: 'Unauthorized' }, { status: 401 });
    }

    const { reelId } = await params;
    if (!ObjectId.isValid(reelId)) {
      return NextResponse.json({ message: 'Invalid reel id' }, { status: 400 });
    }

    const reelObjectId = new ObjectId(reelId);
    const userId = new ObjectId(session.user.id);
    const db = await getDatabase();

    const reel = await db.collection('reels').findOne({ _id: reelObjectId });
    if (!reel) {
      return NextResponse.json({ message: 'Reel not found' }, { status: 404 });
    }

    const isLiked = (reel.likes || []).some((id: ObjectId) => id.equals(userId));

    const update = isLiked
      ? { $pull: { likes: userId }, $inc: { likesCount: -1 } }
      : { $addToSet: { likes: userId }, $inc: { likesCount: 1 } };

    await db.collection('reels').updateOne({ _id: reelObjectId }, update as any);

    const updated = await db
      .collection('reels')
      .findOne({ _id: reelObjectId }, { projection: { likesCount: 1 } });

    return NextResponse.json({
      isLiked: !isLiked,
      likesCount: Math.max(0, updated?.likesCount || 0),
    });
  } catch (error) {
    console.error('Error toggling reel like:', error);
    return NextResponse.json({ message: 'Internal server error' }, { status: 500 });
  }
}
