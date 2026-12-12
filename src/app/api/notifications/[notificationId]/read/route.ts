import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { getDatabase } from '@/lib/mongodb';
import { ObjectId } from 'mongodb';

export async function POST(
  _request: NextRequest,
  { params }: { params: Promise<{ notificationId: string }> }
) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ message: 'Unauthorized' }, { status: 401 });
    }

    const { notificationId } = await params;
    if (!ObjectId.isValid(notificationId)) {
      return NextResponse.json({ message: 'Invalid notification id' }, { status: 400 });
    }

    const db = await getDatabase();
    const result = await db.collection('notifications').updateOne(
      {
        _id: new ObjectId(notificationId),
        userId: new ObjectId(session.user.id),
      },
      { $set: { isRead: true, updatedAt: new Date() } }
    );

    if (result.matchedCount === 0) {
      return NextResponse.json({ message: 'Notification not found' }, { status: 404 });
    }

    return NextResponse.json({ message: 'Notification marked as read' });
  } catch (error) {
    console.error('Error marking notification as read:', error);
    return NextResponse.json({ message: 'Internal server error' }, { status: 500 });
  }
}
