import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { getDatabase } from '@/lib/mongodb';
import { ObjectId } from 'mongodb';

export async function POST(
  _request: NextRequest,
  { params }: { params: Promise<{ storyId: string }> }
) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ message: 'Unauthorized' }, { status: 401 });
    }

    const { storyId } = await params;
    if (!ObjectId.isValid(storyId)) {
      return NextResponse.json({ message: 'Invalid story id' }, { status: 400 });
    }

    const storyObjectId = new ObjectId(storyId);
    const userId = new ObjectId(session.user.id);
    const db = await getDatabase();

    const story = await db.collection('stories').findOne({ _id: storyObjectId });
    if (!story) {
      return NextResponse.json({ message: 'Story not found' }, { status: 404 });
    }

    const alreadyViewed = (story.viewers || []).some((id: ObjectId) =>
      id.equals(userId)
    );

    if (!alreadyViewed) {
      await db.collection('stories').updateOne(
        { _id: storyObjectId },
        {
          $addToSet: { viewers: userId },
          $inc: { viewsCount: 1 },
        }
      );
    }

    return NextResponse.json({ viewed: true });
  } catch (error) {
    console.error('Error marking story as viewed:', error);
    return NextResponse.json({ message: 'Internal server error' }, { status: 500 });
  }
}
