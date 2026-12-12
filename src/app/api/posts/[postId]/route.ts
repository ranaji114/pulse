import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { getDatabase } from '@/lib/mongodb';
import { ObjectId } from 'mongodb';

export async function GET(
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
      return NextResponse.json({ message: 'Post not found' }, { status: 404 });
    }

    const db = await getDatabase();
    const postObjectId = new ObjectId(postId);
    const userId = new ObjectId(session.user.id);

    const post = await db.collection('posts').findOne({ _id: postObjectId });
    if (!post) {
      return NextResponse.json({ message: 'Post not found' }, { status: 404 });
    }

    const [user, me] = await Promise.all([
      db.collection('users').findOne(
        { _id: post.userId },
        { projection: { username: 1, profilePicture: 1, isVerified: 1, isPrivate: 1 } }
      ),
      db
        .collection('users')
        .findOne({ _id: userId }, { projection: { following: 1, savedPosts: 1 } }),
    ]);

    const isOwnPost = post.userId.toString() === session.user.id;
    const isFollowing = (me?.following || []).some((id: ObjectId) =>
      id.equals(post.userId)
    );

    if (user?.isPrivate && !isOwnPost && !isFollowing) {
      return NextResponse.json(
        { message: 'This account is private' },
        { status: 403 }
      );
    }

    return NextResponse.json({
      post: { ...post, user },
      isSaved: (me?.savedPosts || []).some((id: ObjectId) => id.equals(postObjectId)),
    });
  } catch (error) {
    console.error('Error fetching post:', error);
    return NextResponse.json({ message: 'Internal server error' }, { status: 500 });
  }
}
