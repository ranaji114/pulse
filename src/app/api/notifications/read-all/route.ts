import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { getDatabase } from '@/lib/mongodb';
import { ObjectId } from 'mongodb';

export async function POST(_request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ message: 'Unauthorized' }, { status: 401 });
    }

    const db = await getDatabase();
    const result = await db.collection('notifications').updateMany(
      { userId: new ObjectId(session.user.id), isRead: false },
      { $set: { isRead: true, updatedAt: new Date() } }
    );

    return NextResponse.json({ message: 'All notifications marked as read', modified: result.modifiedCount });
  } catch (error) {
    console.error('Error marking all notifications as read:', error);
    return NextResponse.json({ message: 'Internal server error' }, { status: 500 });
  }
}
