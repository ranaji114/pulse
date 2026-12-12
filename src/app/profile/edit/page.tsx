'use client';

import { useEffect, useState } from 'react';
import { useSession } from 'next-auth/react';
import { useRouter } from 'next/navigation';
import MainLayout from '@/components/layout/MainLayout';
import AvatarUploader from '@/components/profile/AvatarUploader';

interface ProfileForm {
  username: string;
  fullName: string;
  bio: string;
  website: string;
  gender: string;
  profilePicture: string;
}

// Instagram jaisa "Edit profile" page.
export default function EditProfilePage() {
  const { data: session, status } = useSession();
  const router = useRouter();
  const [form, setForm] = useState<ProfileForm>({
    username: '',
    fullName: '',
    bio: '',
    website: '',
    gender: '',
    profilePicture: '',
  });
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  useEffect(() => {
    if (status === 'loading') return;
    if (!session) {
      router.push('/auth/signin');
      return;
    }

    const load = async () => {
      try {
        const response = await fetch('/api/users/me');
        if (response.ok) {
          const data = await response.json();
          setForm({
            username: data.user.username || '',
            fullName: data.user.fullName || '',
            bio: data.user.bio || '',
            website: data.user.website || '',
            gender: data.user.gender || '',
            profilePicture: data.user.profilePicture || '',
          });
        } else {
          setError('Could not load your profile');
        }
      } catch {
        setError('Could not load your profile');
      } finally {
        setIsLoading(false);
      }
    };

    load();
  }, [session, status, router]);

  const handleChange = (
    event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>
  ) => {
    setForm({ ...form, [event.target.name]: event.target.value });
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setIsSaving(true);
    setError('');
    setMessage('');

    try {
      const response = await fetch('/api/users/me', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fullName: form.fullName,
          bio: form.bio,
          website: form.website,
          gender: form.gender,
        }),
      });

      const data = await response.json();

      if (response.ok) {
        setMessage('Profile saved');
        router.refresh();
        setTimeout(() => router.push(`/profile/${session?.user?.id}`), 600);
      } else {
        setError(data.message || 'Could not save your profile');
      }
    } catch {
      setError('Could not save your profile');
    } finally {
      setIsSaving(false);
    }
  };

  if (isLoading) {
    return (
      <MainLayout>
        <div className="max-w-xl mx-auto bg-white rounded-lg p-8 post-shadow animate-pulse space-y-4">
          <div className="w-28 h-28 rounded-full bg-gray-200 mx-auto" />
          <div className="h-10 bg-gray-200 rounded" />
          <div className="h-10 bg-gray-200 rounded" />
          <div className="h-24 bg-gray-200 rounded" />
        </div>
      </MainLayout>
    );
  }

  return (
    <MainLayout>
      <div className="max-w-xl mx-auto bg-white rounded-lg p-6 post-shadow">
        <div className="flex items-center justify-between mb-6">
          <h1 className="text-xl font-semibold text-gray-900">Edit profile</h1>
          <button
            type="button"
            onClick={() => router.push(`/profile/${session?.user?.id}`)}
            className="text-sm text-gray-500 hover:text-gray-700"
          >
            Cancel
          </button>
        </div>

        <AvatarUploader
          src={form.profilePicture}
          username={form.username || 'P'}
          onUpdated={(url) => setForm((current) => ({ ...current, profilePicture: url }))}
        />

        <form onSubmit={handleSubmit} className="mt-8 space-y-4">
          <div>
            <label htmlFor="fullName" className="block text-sm font-medium text-gray-700">
              Name
            </label>
            <input
              id="fullName"
              name="fullName"
              type="text"
              maxLength={60}
              required
              value={form.fullName}
              onChange={handleChange}
              className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-pink-500 focus:border-pink-500"
            />
          </div>

          <div>
            <label htmlFor="username" className="block text-sm font-medium text-gray-700">
              Username
            </label>
            <input
              id="username"
              name="username"
              type="text"
              readOnly
              value={form.username}
              className="mt-1 block w-full px-3 py-2 border border-gray-200 bg-gray-50 text-gray-500 rounded-md"
            />
            <p className="mt-1 text-xs text-gray-500">Username cannot be changed yet.</p>
          </div>

          <div>
            <label htmlFor="bio" className="block text-sm font-medium text-gray-700">
              Bio
            </label>
            <textarea
              id="bio"
              name="bio"
              rows={3}
              maxLength={150}
              value={form.bio}
              onChange={handleChange}
              placeholder="Tell people about yourself..."
              className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-pink-500 focus:border-pink-500"
            />
            <p className="mt-1 text-xs text-gray-500">{form.bio.length}/150 characters</p>
          </div>

          <div>
            <label htmlFor="website" className="block text-sm font-medium text-gray-700">
              Website
            </label>
            <input
              id="website"
              name="website"
              type="url"
              maxLength={100}
              value={form.website}
              onChange={handleChange}
              placeholder="https://example.com"
              className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-pink-500 focus:border-pink-500"
            />
          </div>

          <div>
            <label htmlFor="gender" className="block text-sm font-medium text-gray-700">
              Gender
            </label>
            <select
              id="gender"
              name="gender"
              value={form.gender}
              onChange={handleChange}
              className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-pink-500 focus:border-pink-500"
            >
              <option value="">Prefer not to say</option>
              <option value="male">Male</option>
              <option value="female">Female</option>
              <option value="other">Other</option>
            </select>
          </div>

          {message && <p className="text-sm text-green-600">{message}</p>}
          {error && <p className="text-sm text-red-600">{error}</p>}

          <button
            type="submit"
            disabled={isSaving}
            className="w-full rounded-md bg-pink-600 px-4 py-2 text-sm font-semibold text-white hover:bg-pink-700 disabled:opacity-50"
          >
            {isSaving ? 'Saving...' : 'Save'}
          </button>
        </form>
      </div>
    </MainLayout>
  );
}
