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

    const me = await db
      .collection('users')
      .findOne({ _id: userId }, { projection: { savedReels: 1 } });

    const isSaved = (me?.savedReels || []).some((id: ObjectId) =>
      id.equals(reelObjectId)
    );

    const update = isSaved
      ? { $pull: { savedReels: reelObjectId } }
      : { $addToSet: { savedReels: reelObjectId } };

    await db.collection('users').updateOne({ _id: userId }, update as any);

    return NextResponse.json({ isSaved: !isSaved });
  } catch (error) {
    console.error('Error toggling saved reel:', error);
    return NextResponse.json({ message: 'Internal server error' }, { status: 500 });
  }
}
