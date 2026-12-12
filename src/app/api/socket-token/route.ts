import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import jwt from 'jsonwebtoken';

export async function GET(_request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ message: 'Unauthorized' }, { status: 401 });
    }

    const secret = process.env.NEXTAUTH_SECRET || process.env.JWT_SECRET;
    if (!secret) {
      return NextResponse.json(
        { message: 'Server is missing NEXTAUTH_SECRET' },
        { status: 500 }
      );
    }

    const token = jwt.sign({ sub: session.user.id }, secret, { expiresIn: '2h' });

    return NextResponse.json({ token });
  } catch (error) {
    console.error('Error creating socket token:', error);
    return NextResponse.json({ message: 'Internal server error' }, { status: 500 });
  }
}
