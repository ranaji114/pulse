import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { getDatabase } from '@/lib/mongodb';
import { ObjectId } from 'mongodb';

// Posts from public accounts are visible to everyone. Private accounts only
// show their posts to followers. Blocked users never show up.
export async function GET(_request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ message: 'Unauthorized' }, { status: 401 });
    }

    const db = await getDatabase();
    const userId = new ObjectId(session.user.id);

    const user = await db.collection('users').findOne(
      { _id: userId },
      { projection: { following: 1, blockedUsers: 1, savedPosts: 1 } }
    );

    const following = (user?.following || []) as ObjectId[];
    const blocked = (user?.blockedUsers || []) as ObjectId[];
    const savedPosts = (user?.savedPosts || []) as ObjectId[];

    // Private accounts stay hidden unless the viewer follows them.
    const privateUsers = await db
      .collection('users')
      .find(
        { isPrivate: true, _id: { $nin: [userId, ...following] } },
        { projection: { _id: 1 } }
      )
      .toArray();

    const hiddenUserIds = [...privateUsers.map((privateUser) => privateUser._id), ...blocked];

    // One aggregation joins the author in the database, so there is no
    // per-post user query (that N+1 loop was the slow part of the feed).
    const posts = await db
      .collection('posts')
      .aggregate([
        { $match: { isArchived: { $ne: true }, userId: { $nin: hiddenUserIds } } },
        { $sort: { createdAt: -1 } },
        { $limit: 20 },
        {
          $lookup: {
            from: 'users',
            localField: 'userId',
            foreignField: '_id',
            as: 'author',
          },
        },
        { $unwind: { path: '$author', preserveNullAndEmptyArrays: true } },
        {
          $addFields: {
            user: {
              _id: '$author._id',
              username: '$author.username',
              profilePicture: '$author.profilePicture',
              isVerified: '$author.isVerified',
            },
          },
        },
        { $project: { author: 0 } },
      ])
      .toArray();

    const postsWithSaved = posts.map((post) => ({
      ...post,
      isSaved: savedPosts.some((id) => id.toString() === post._id.toString()),
    }));

    return NextResponse.json(
      { posts: postsWithSaved, hasMore: posts.length === 20 },
      { headers: { 'Cache-Control': 'private, max-age=5, stale-while-revalidate=30' } }
    );
  } catch (error) {
    console.error('Error fetching feed:', error);
    return NextResponse.json(
      { message: 'Internal server error' },
      { status: 500 }
    );
  }
}
