import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { getDatabase } from '@/lib/mongodb';
import { ObjectId } from 'mongodb';
import { uploadDataUrl } from '@/lib/cloudinary';

const MAX_IMAGE_LENGTH = 1_500_000;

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
      { projection: { password: 0 } }
    );

    if (!user) {
      return NextResponse.json({ message: 'User not found' }, { status: 404 });
    }

    const posts = await db
      .collection('posts')
      .find({ userId, isArchived: { $ne: true } })
      .sort({ createdAt: -1 })
      .toArray();

    return NextResponse.json({ user, posts });
  } catch (error) {
    console.error('Error fetching user profile:', error);
    return NextResponse.json({ message: 'Internal server error' }, { status: 500 });
  }
}

export async function PUT(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ message: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();
    const { fullName, bio, website, phoneNumber, gender, profilePicture } = body;

    const updateData: Record<string, string | Date> = { updatedAt: new Date() };

    if (fullName !== undefined) {
      if (typeof fullName !== 'string' || !fullName.trim()) {
        return NextResponse.json({ message: 'Full name is required' }, { status: 400 });
      }
      updateData.fullName = fullName.trim().slice(0, 60);
    }

    if (bio !== undefined) {
      updateData.bio = String(bio).slice(0, 150);
    }

    if (website !== undefined) {
      updateData.website = String(website).slice(0, 100);
    }

    if (phoneNumber !== undefined) {
      updateData.phoneNumber = String(phoneNumber).slice(0, 20);
    }

    if (gender !== undefined) {
      const allowed = ['', 'male', 'female', 'other'];
      if (!allowed.includes(String(gender))) {
        return NextResponse.json({ message: 'Invalid gender' }, { status: 400 });
      }
      updateData.gender = String(gender);
    }

    if (profilePicture !== undefined) {
      if (
        typeof profilePicture !== 'string' ||
        !profilePicture.startsWith('data:image/') ||
        profilePicture.length > MAX_IMAGE_LENGTH
      ) {
        return NextResponse.json(
          { message: 'Profile picture is too large. Use an image under 1 MB.' },
          { status: 400 }
        );
      }
      const uploaded = await uploadDataUrl(profilePicture, { folder: 'pulse/avatars' });
      updateData.profilePicture = uploaded.url;
    }

    const userId = new ObjectId(session.user.id);
    const db = await getDatabase();

    await db.collection('users').updateOne({ _id: userId }, { $set: updateData });

    const updatedUser = await db
      .collection('users')
      .findOne({ _id: userId }, { projection: { password: 0 } });

    return NextResponse.json({
      message: 'Profile updated successfully',
      user: updatedUser,
    });
  } catch (error) {
    console.error('Error updating user profile:', error);
    return NextResponse.json({ message: 'Internal server error' }, { status: 500 });
  }
}
