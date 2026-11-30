"use client";

import { useState } from 'react';
import { supabase } from '@/src/integrations/supabase/client';
import { useAuth } from '@/src/hooks/useAuth';
import { Button } from '@/src/components/ui/button';
import { Camera, Loader2, User } from 'lucide-react';
import { toast } from '@/src/components/ui/sonner';
import { errorMessage } from '@/src/lib/errors';
import Image from 'next/image';
import { useLanguage } from '@/src/i18n/LanguageContext';

interface Props {
  value?: string | null;
  onChange: (url: string) => void;
}

export default function AvatarUpload({ value, onChange }: Props) {
  const { tr } = useLanguage();
  const { user } = useAuth();
  const [uploading, setUploading] = useState(false);

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !user) return;
    if (file.size > 5 * 1024 * 1024) {
      toast.error(tr("Image trop volumineuse (max 5MB)", tr("Image trop volumineuse (max 5 Mo)", "Image too large (max 5 MB)")));
      return;
    }
    setUploading(true);
    try {
      const ext = file.name.split('.').pop();
      const path = `${user.id}/avatar-${Date.now()}.${ext}`;
      const { error } = await supabase.storage.from('avatars').upload(path, file, { upsert: true });
      if (error) throw error;
      const { data } = supabase.storage.from('avatars').getPublicUrl(path);
      onChange(data.publicUrl);
      toast.success(tr("Photo téléchargée", tr("Photo téléchargée", "Photo uploaded")));
    } catch (err: unknown) {
      toast.error(errorMessage(err, tr("Erreur lors du téléchargement", "Error while uploading")));
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="flex items-center gap-4">
      <div className="relative h-20 w-20 overflow-hidden rounded-full border-2 border-border bg-muted">
        {value ? (
          <Image src={value} alt="Avatar" width={80} height={80} unoptimized className="h-full w-full object-cover" />
        ) : (
          <div className="flex h-full w-full items-center justify-center">
            <User className="h-8 w-8 text-muted-foreground" />
          </div>
        )}
      </div>
      <label>
        <input type="file" accept="image/*" className="hidden" onChange={handleUpload} disabled={uploading} />
        <Button type="button" variant="outline" size="sm" asChild disabled={uploading}>
          <span className="cursor-pointer">
            {uploading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Camera className="mr-2 h-4 w-4" />}
            {value ? 'Changer' : 'Ajouter une photo'}
          </span>
        </Button>
      </label>
    </div>
  );
}
