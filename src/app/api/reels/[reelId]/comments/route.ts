import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { getDatabase } from '@/lib/mongodb';
import { ObjectId } from 'mongodb';
import { ReelComment } from '@/models/Reel';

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
    const comments = await db
      .collection<ReelComment>('reelComments')
      .find({ reelId: new ObjectId(reelId) })
      .sort({ createdAt: 1 })
      .toArray();

    const withUsers = await Promise.all(
      comments.map(async (comment) => {
        const user = await db.collection('users').findOne(
          { _id: comment.userId },
          { projection: { username: 1, profilePicture: 1, isVerified: 1 } }
        );
        return { ...comment, user };
      })
    );

    return NextResponse.json({ comments: withUsers });
  } catch (error) {
    console.error('Error fetching reel comments:', error);
    return NextResponse.json({ message: 'Internal server error' }, { status: 500 });
  }
}

export async function POST(
  request: NextRequest,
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

    const { content } = await request.json();
    if (!content?.trim()) {
      return NextResponse.json({ message: 'Comment is required' }, { status: 400 });
    }

    const db = await getDatabase();
    const reelObjectId = new ObjectId(reelId);
    const reel = await db.collection('reels').findOne({ _id: reelObjectId });
    if (!reel) {
      return NextResponse.json({ message: 'Reel not found' }, { status: 404 });
    }

    const userId = new ObjectId(session.user.id);
    const now = new Date();

    const comment: Omit<ReelComment, '_id'> = {
      reelId: reelObjectId,
      userId,
      content: content.trim().slice(0, 500),
      likes: [],
      likesCount: 0,
      repliesCount: 0,
      createdAt: now,
      updatedAt: now,
    };

    const result = await db.collection<ReelComment>('reelComments').insertOne(comment);

    await db
      .collection('reels')
      .updateOne({ _id: reelObjectId }, { $inc: { commentsCount: 1 } });

    if (reel.userId.toString() !== session.user.id) {
      await db.collection('notifications').insertOne({
        userId: reel.userId,
        fromUserId: userId,
        type: 'comment',
        entityId: reelObjectId,
        entityType: 'reel',
        content: comment.content.slice(0, 80),
        isRead: false,
        createdAt: now,
        updatedAt: now,
      });
    }

    const user = await db.collection('users').findOne(
      { _id: userId },
      { projection: { username: 1, profilePicture: 1, isVerified: 1 } }
    );

    return NextResponse.json({
      comment: { ...comment, _id: result.insertedId, user },
      commentsCount: (reel.commentsCount || 0) + 1,
    });
  } catch (error) {
    console.error('Error creating reel comment:', error);
    return NextResponse.json({ message: 'Internal server error' }, { status: 500 });
  }
}
