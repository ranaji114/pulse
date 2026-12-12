import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { getDatabase } from '@/lib/mongodb';
import { ObjectId } from 'mongodb';
import { Reel } from '@/models/Reel';
import { uploadBuffer, videoThumbnailUrl } from '@/lib/cloudinary';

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
      { projection: { following: 1, blockedUsers: 1 } }
    );
    const following = (user?.following || []) as ObjectId[];
    const blocked = (user?.blockedUsers || []) as ObjectId[];

    // Public reels show to everyone. Private accounts need a follow.
    const privateUsers = await db
      .collection('users')
      .find(
        { isPrivate: true, _id: { $nin: [userId, ...following] } },
        { projection: { _id: 1 } }
      )
      .toArray();

    const hiddenUserIds = [...privateUsers.map((privateUser) => privateUser._id), ...blocked];

    // Single aggregation: author joined in the database (no N+1 queries).
    const reelsWithUserData = await db
      .collection<Reel>('reels')
      .aggregate([
        { $match: { isPublic: true, userId: { $nin: hiddenUserIds } } },
        { $sort: { createdAt: -1 } },
        { $limit: 50 },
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

    return NextResponse.json(
      { reels: reelsWithUserData },
      { headers: { 'Cache-Control': 'private, max-age=10, stale-while-revalidate=30' } }
    );
  } catch (error) {
    console.error('Error fetching reels:', error);
    return NextResponse.json(
      { message: 'Internal server error' },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ message: 'Unauthorized' }, { status: 401 });
    }

    const formData = await request.formData();
    const video = formData.get('video') as File;
    const caption = formData.get('caption') as string;
    const music = formData.get('music') as string;

    if (!video) {
      return NextResponse.json(
        { message: 'Video file is required' },
        { status: 400 }
      );
    }

    const db = await getDatabase();
    const userId = new ObjectId(session.user.id);

    // Upload the video to Cloudinary. It transcodes and serves it from a CDN.
    const videoBuffer = Buffer.from(await video.arrayBuffer());
    const uploaded = await uploadBuffer(videoBuffer, {
      folder: 'pulse/reels',
      resourceType: 'video',
    });

    const videoUrl = uploaded.url;
    const thumbnailUrl = videoThumbnailUrl(uploaded.url);

    // Extract hashtags from caption
    const hashtags = caption?.match(/#[\w]+/g)?.map(tag => tag.slice(1)) || [];

    // Parse music data if provided
    let musicData = null;
    if (music) {
      try {
        musicData = JSON.parse(music);
      } catch (error) {
        console.error('Invalid music data:', error);
      }
    }

    // Create reel
    const newReel: Omit<Reel, '_id'> = {
      userId,
      videoUrl,
      thumbnailUrl,
      caption: caption || '',
      music: musicData,
      effects: [],
      duration: 30, // Default duration, in production extract from video
      likes: [],
      likesCount: 0,
      commentsCount: 0,
      sharesCount: 0,
      viewsCount: 0,
      tags: hashtags,
      mentions: [],
      isPublic: true,
      allowComments: true,
      allowDuet: true,
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    const result = await db.collection<Reel>('reels').insertOne(newReel);

    // Get the created reel with user data
    const createdReel = await db.collection<Reel>('reels').findOne({ _id: result.insertedId });
    const user = await db.collection('users').findOne(
      { _id: userId },
      { projection: { username: 1, profilePicture: 1, isVerified: 1 } }
    );

    return NextResponse.json({
      message: 'Reel created successfully',
      reel: {
        ...createdReel,
        user,
      },
    });
  } catch (error) {
    console.error('Error creating reel:', error);
    return NextResponse.json(
      { message: 'Internal server error' },
      { status: 500 }
    );
  }
}
