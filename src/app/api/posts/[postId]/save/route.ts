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

    const postObjectId = new ObjectId(postId);
    const userId = new ObjectId(session.user.id);
    const db = await getDatabase();

    const post = await db.collection('posts').findOne({ _id: postObjectId });
    if (!post) {
      return NextResponse.json({ message: 'Post not found' }, { status: 404 });
    }

    const me = await db
      .collection('users')
      .findOne({ _id: userId }, { projection: { savedPosts: 1 } });

    const isSaved = (me?.savedPosts || []).some((id: ObjectId) =>
      id.equals(postObjectId)
    );

    const update = isSaved
      ? { $pull: { savedPosts: postObjectId } }
      : { $addToSet: { savedPosts: postObjectId } };

    await db.collection('users').updateOne({ _id: userId }, update as any);

    return NextResponse.json({ isSaved: !isSaved });
  } catch (error) {
    console.error('Error toggling saved post:', error);
    return NextResponse.json({ message: 'Internal server error' }, { status: 500 });
  }
}
