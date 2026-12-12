import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { getDatabase } from '@/lib/mongodb';
import { ObjectId } from 'mongodb';

export async function GET(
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
      return NextResponse.json({ message: 'Reel not found' }, { status: 404 });
    }

    const db = await getDatabase();
    const reelObjectId = new ObjectId(reelId);
    const userId = new ObjectId(session.user.id);

    const reel = await db.collection('reels').findOne({ _id: reelObjectId });
    if (!reel) {
      return NextResponse.json({ message: 'Reel not found' }, { status: 404 });
    }

    const [user, me] = await Promise.all([
      db.collection('users').findOne(
        { _id: reel.userId },
        { projection: { username: 1, profilePicture: 1, isVerified: 1, isPrivate: 1 } }
      ),
      db
        .collection('users')
        .findOne({ _id: userId }, { projection: { following: 1, savedReels: 1 } }),
    ]);

    const isOwnReel = reel.userId.toString() === session.user.id;
    const isFollowing = (me?.following || []).some((id: ObjectId) =>
      id.equals(reel.userId)
    );

    if (user?.isPrivate && !isOwnReel && !isFollowing) {
      return NextResponse.json({ message: 'This account is private' }, { status: 403 });
    }

    return NextResponse.json({
      reel: { ...reel, user },
      isLiked: (reel.likes || []).some((id: ObjectId) => id.equals(userId)),
      isSaved: (me?.savedReels || []).some((id: ObjectId) => id.equals(reelObjectId)),
    });
  } catch (error) {
    console.error('Error fetching reel:', error);
    return NextResponse.json({ message: 'Internal server error' }, { status: 500 });
  }
}
