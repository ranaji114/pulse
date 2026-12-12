import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { getDatabase } from '@/lib/mongodb';
import { ObjectId } from 'mongodb';

export async function POST(
  _request: NextRequest,
  { params }: { params: Promise<{ userId: string }> }
) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ message: 'Unauthorized' }, { status: 401 });
    }

    const { userId } = await params;
    if (!ObjectId.isValid(userId)) {
      return NextResponse.json({ message: 'Invalid user id' }, { status: 400 });
    }

    const targetUserId = new ObjectId(userId);
    const currentUserId = new ObjectId(session.user.id);

    if (targetUserId.equals(currentUserId)) {
      return NextResponse.json({ message: 'You cannot follow yourself' }, { status: 400 });
    }

    const db = await getDatabase();
    const targetUser = await db.collection('users').findOne({ _id: targetUserId });
    if (!targetUser) {
      return NextResponse.json({ message: 'User not found' }, { status: 404 });
    }

    const me = await db
      .collection('users')
      .findOne({ _id: currentUserId }, { projection: { following: 1 } });

    const isFollowing = (me?.following || []).some((id: ObjectId) =>
      id.equals(targetUserId)
    );

    if (isFollowing) {
      await db.collection('users').updateOne(
        { _id: currentUserId },
        { $pull: { following: targetUserId } } as any
      );
      await db.collection('users').updateOne(
        { _id: targetUserId },
        { $pull: { followers: currentUserId } } as any
      );
    } else {
      await db.collection('users').updateOne(
        { _id: currentUserId },
        { $addToSet: { following: targetUserId } } as any
      );
      await db.collection('users').updateOne(
        { _id: targetUserId },
        { $addToSet: { followers: currentUserId } } as any
      );

      const existing = await db.collection('notifications').findOne({
        userId: targetUserId,
        fromUserId: currentUserId,
        type: 'follow',
        isRead: false,
      });

      if (!existing) {
        const now = new Date();
        await db.collection('notifications').insertOne({
          userId: targetUserId,
          fromUserId: currentUserId,
          type: 'follow',
          isRead: false,
          createdAt: now,
          updatedAt: now,
        });
      }
    }

    const updatedTarget = await db
      .collection('users')
      .findOne({ _id: targetUserId }, { projection: { followers: 1 } });

    return NextResponse.json({
      isFollowing: !isFollowing,
      followersCount: updatedTarget?.followers?.length || 0,
    });
  } catch (error) {
    console.error('Error toggling follow:', error);
    return NextResponse.json({ message: 'Internal server error' }, { status: 500 });
  }
}
