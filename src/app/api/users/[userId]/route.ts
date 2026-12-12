import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { getDatabase } from '@/lib/mongodb';
import { ObjectId } from 'mongodb';

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ userId: string }> }
) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ message: 'Unauthorized' }, { status: 401 });
    }

    const { userId } = await params;
    const db = await getDatabase();

    const filter = ObjectId.isValid(userId)
      ? { $or: [{ _id: new ObjectId(userId) }, { username: userId }] }
      : { username: userId };

    const user = await db
      .collection('users')
      .findOne(filter, { projection: { password: 0 } });

    if (!user) {
      return NextResponse.json({ message: 'User not found' }, { status: 404 });
    }

    const currentUserId = new ObjectId(session.user.id);
    const isOwnProfile = user._id.toString() === session.user.id;

    const currentUser = await db
      .collection('users')
      .findOne(
        { _id: currentUserId },
        { projection: { following: 1, savedPosts: 1 } }
      );

    const isFollowing = (currentUser?.following || []).some((id: ObjectId) =>
      id.equals(user._id)
    );

    const isLocked = Boolean(user.isPrivate) && !isOwnProfile && !isFollowing;

    const posts = isLocked
      ? []
      : await db
          .collection('posts')
          .find({ userId: user._id, isArchived: { $ne: true } })
          .sort({ createdAt: -1 })
          .toArray();

    const reels = isLocked
      ? []
      : await db
          .collection('reels')
          .find({ userId: user._id, isPublic: true })
          .sort({ createdAt: -1 })
          .toArray();

    let savedPosts: unknown[] = [];
    if (isOwnProfile && currentUser?.savedPosts?.length) {
      savedPosts = await db
        .collection('posts')
        .find({ _id: { $in: currentUser.savedPosts } })
        .sort({ createdAt: -1 })
        .toArray();
    }

    return NextResponse.json({
      user,
      posts,
      reels,
      savedPosts,
      isFollowing,
      isOwnProfile,
      isLocked,
    });
  } catch (error) {
    console.error('Error fetching user profile:', error);
    return NextResponse.json({ message: 'Internal server error' }, { status: 500 });
  }
}
