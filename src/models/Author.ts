import { ObjectId } from 'mongodb';

export interface Author {
  _id?: ObjectId;
  username: string;
  fullName?: string;
  profilePicture?: string;
  isVerified?: boolean;
}
