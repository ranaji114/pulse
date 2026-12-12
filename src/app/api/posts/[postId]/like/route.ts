import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { getDatabase } from '@/lib/mongodb';
import { ObjectId } from 'mongodb';

export async function POST(
  _request: NextRequest,
  { params }: { params: Promise<{ postId: string }> }
) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ message: 'Unauthorized' }, { status: 401 });
    }

    const { postId } = await params;
    if (!ObjectId.isValid(postId)) {
      return NextResponse.json({ message: 'Invalid post id' }, { status: 400 });
    }

    const userId = new ObjectId(session.user.id);
    const postObjectId = new ObjectId(postId);

    const db = await getDatabase();

    const post = await db.collection('posts').findOne({ _id: postObjectId });
    if (!post) {
      return NextResponse.json({ message: 'Post not found' }, { status: 404 });
    }

    const isLiked = (post.likes || []).some((like: ObjectId) => like.equals(userId));

    const updateOperation = isLiked
      ? { $pull: { likes: userId }, $inc: { likesCount: -1 } }
      : { $addToSet: { likes: userId }, $inc: { likesCount: 1 } };

    await db.collection('posts').updateOne({ _id: postObjectId }, updateOperation as any);

    // Tell the owner about the like, but never notify yourself.
    if (!isLiked && post.userId.toString() !== session.user.id) {
      const existing = await db.collection('notifications').findOne({
        userId: post.userId,
        fromUserId: userId,
        type: 'like',
        entityId: postObjectId,
        isRead: false,
      });

      if (!existing) {
        const now = new Date();
        await db.collection('notifications').insertOne({
          userId: post.userId,
          fromUserId: userId,
          type: 'like',
          entityId: postObjectId,
          entityType: 'post',
          isRead: false,
          createdAt: now,
          updatedAt: now,
        });
      }
    }

    const updatedPost = await db.collection('posts').findOne({ _id: postObjectId });

    return NextResponse.json({
      isLiked: !isLiked,
      likesCount: Math.max(0, updatedPost?.likesCount || 0),
      likes: updatedPost?.likes || [],
    });
  } catch (error) {
    console.error('Error liking/unliking post:', error);
    return NextResponse.json(
      { message: 'Internal server error' },
      { status: 500 }
    );
  }
}
