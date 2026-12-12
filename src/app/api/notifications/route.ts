import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { getDatabase } from '@/lib/mongodb';
import { ObjectId } from 'mongodb';
import { Notification } from '@/models/Notification';

export async function GET() {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ message: 'Unauthorized' }, { status: 401 });
    }

    const db = await getDatabase();
    const userId = new ObjectId(session.user.id);

    const notifications = await db
      .collection<Notification>('notifications')
      .find({ userId })
      .sort({ createdAt: -1 })
      .limit(50)
      .toArray();

    const notificationsWithUserData = await Promise.all(
      notifications.map(async (notification) => {
        const fromUser = await db.collection('users').findOne(
          { _id: notification.fromUserId },
          { projection: { username: 1, profilePicture: 1, isVerified: 1 } }
        );

        return {
          ...notification,
          fromUser,
        };
      })
    );

    const unreadCount = await db
      .collection<Notification>('notifications')
      .countDocuments({ userId, isRead: false });

    return NextResponse.json({
      notifications: notificationsWithUserData,
      unreadCount,
    });
  } catch (error) {
    console.error('Error fetching notifications:', error);
    return NextResponse.json(
      { message: 'Internal server error' },
      { status: 500 }
    );
  }
}
