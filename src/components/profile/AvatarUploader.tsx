'use client';

import { useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import AvatarCropModal from '@/components/profile/AvatarCropModal';

interface AvatarUploaderProps {
  src?: string;
  username: string;
  onUpdated?: (url: string) => void;
}

// Instagram jaisa avatar editor: photo par tap -> picker -> crop -> upload.
export default function AvatarUploader({ src = '', username, onUpdated }: AvatarUploaderProps) {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [avatar, setAvatar] = useState(src);
  const [cropSrc, setCropSrc] = useState('');
  const [isUploading, setIsUploading] = useState(false);
  const [error, setError] = useState('');

  const openPicker = () => fileInputRef.current?.click();

  const handleFilePicked = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    if (file.size > 10_000_000) {
      setError('Pick an image under 10 MB');
      return;
    }

    setError('');
    setCropSrc(URL.createObjectURL(file));
  };

  const closeCropper = () => {
    if (cropSrc) URL.revokeObjectURL(cropSrc);
    setCropSrc('');
  };

  const handleCropped = async (dataUrl: string) => {
    closeCropper();
    setIsUploading(true);
    setError('');

    try {
      const response = await fetch('/api/users/me', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ profilePicture: dataUrl }),
      });

      const data = await response.json();

      if (response.ok) {
        const url = data.user?.profilePicture || dataUrl;
        setAvatar(url);
        onUpdated?.(url);
        router.refresh();
      } else {
        setError(data.message || 'Could not update your photo');
      }
    } catch (caught) {
      console.error('Error updating profile picture:', caught);
      setError('Could not update your photo');
    } finally {
      setIsUploading(false);
    }
  };

  return (
    <div className="flex flex-col items-center">
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        onChange={handleFilePicked}
        className="hidden"
      />

      <button
        type="button"
        onClick={openPicker}
        disabled={isUploading}
        title="Change profile photo"
        className="group relative w-28 h-28 rounded-full bg-gray-300 flex items-center justify-center overflow-hidden focus:outline-none focus:ring-2 focus:ring-pink-500 focus:ring-offset-2"
      >
        {avatar ? (
          <img className="w-full h-full object-cover" src={avatar} alt={username} />
        ) : (
          <span className="text-4xl font-semibold text-gray-600">
            {username.charAt(0).toUpperCase()}
          </span>
        )}
        <span className="absolute inset-0 flex items-center justify-center bg-black/40 text-white opacity-0 transition-opacity group-hover:opacity-100">
          <span className="text-xs font-semibold">Change</span>
        </span>
      </button>

      <button
        type="button"
        onClick={openPicker}
        disabled={isUploading}
        className="mt-3 text-sm font-semibold text-sky-600 hover:text-sky-700 disabled:opacity-50"
      >
        {isUploading ? 'Uploading...' : 'Change profile photo'}
      </button>

      {error && <p className="mt-1 text-xs text-red-600">{error}</p>}

      {cropSrc && (
        <AvatarCropModal src={cropSrc} onCancel={closeCropper} onSave={handleCropped} />
      )}
    </div>
  );
}
