import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { getDatabase } from '@/lib/mongodb';
import { ObjectId } from 'mongodb';

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ messageId: string }> }
) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ message: 'Unauthorized' }, { status: 401 });
    }

    const { messageId } = await params;
    if (!ObjectId.isValid(messageId)) {
      return NextResponse.json({ message: 'Invalid message id' }, { status: 400 });
    }

    const { emoji } = await request.json();
    if (!emoji || typeof emoji !== 'string') {
      return NextResponse.json({ message: 'Emoji is required' }, { status: 400 });
    }

    const messageObjectId = new ObjectId(messageId);
    const userId = new ObjectId(session.user.id);
    const db = await getDatabase();

    const message = await db.collection('messages').findOne({ _id: messageObjectId });
    if (!message) {
      return NextResponse.json({ message: 'Message not found' }, { status: 404 });
    }

    const conversation = await db.collection('conversations').findOne({
      _id: message.conversationId,
      participants: userId,
    });

    if (!conversation) {
      return NextResponse.json({ message: 'Access denied' }, { status: 403 });
    }

    const existing = (message.reactions || []).find(
      (reaction: { userId: ObjectId; emoji: string }) =>
        reaction.userId.equals(userId) && reaction.emoji === emoji
    );

    if (existing) {
      await db.collection('messages').updateOne(
        { _id: messageObjectId },
        { $pull: { reactions: { userId, emoji } } } as any
      );
    } else {
      await db.collection('messages').updateOne(
        { _id: messageObjectId },
        {
          $push: {
            reactions: { userId, emoji, createdAt: new Date() },
          },
        } as any
      );
    }

    const updated = await db
      .collection('messages')
      .findOne({ _id: messageObjectId }, { projection: { reactions: 1 } });

    return NextResponse.json({
      reactions: updated?.reactions || [],
      removed: Boolean(existing),
    });
  } catch (error) {
    console.error('Error reacting to message:', error);
    return NextResponse.json({ message: 'Internal server error' }, { status: 500 });
  }
}
