"use client";

import { useState } from 'react';
import { useAuth } from '@/src/hooks/useAuth';
import { supabase } from '@/src/integrations/supabase/client';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Button } from '@/src/components/ui/button';
import { Input } from '@/src/components/ui/input';
import { Upload } from 'lucide-react';
import { useLanguage } from '@/src/i18n/LanguageContext';
import { toast } from '@/src/components/ui/sonner';
import { validateHomeworkFile } from '@/lib/assessment/files';
import { errorMessage } from '@/src/lib/errors';

interface HomeworkUploadProps {
  assignmentId: string;
  onUploaded?: () => void;
}

export default function HomeworkUpload({ assignmentId, onUploaded }: HomeworkUploadProps) {
  const { user } = useAuth();
  const qc = useQueryClient();
  const [file, setFile] = useState<File | null>(null);
  const { t } = useLanguage();

  const upload = useMutation({
    mutationFn: async () => {
      if (!file || !user) throw new Error(t.homework.chooseFile);

      const extension = file.name.split('.').pop()?.toLowerCase() ?? 'pdf';
      const decision = validateHomeworkFile({
        fileName: file.name,
        size: file.size,
        contentType: file.type,
        ownerId: user.id,
        callerId: user.id,
        assignmentId,
        objectName: `${Date.now()}.${extension}`,
      });
      if (!decision.ok) throw new Error(t.homework.chooseFile);

      const { error: uploadErr } = await supabase.storage
        .from('homework-files')
        .upload(decision.path, file);
      if (uploadErr) {
        // The storage policy refuses uploads for an assignment whose deadline has passed.
        if (/row-level security|violates|not authorized|403|Unauthorized/i.test(uploadErr.message)) throw new Error(t.homework.closedError);
        throw uploadErr;
      }

      const { error } = await supabase.from('homework_submissions').insert({
        assignment_id: assignmentId,
        user_id: user.id,
        file_url: decision.path,
        file_name: file.name,
      });
      if (error) {
        if (/submissions are closed/i.test(error.message)) throw new Error(t.homework.closedError);
        const { data: saved } = await supabase
          .from('homework_submissions')
          .select('id')
          .eq('user_id', user.id)
          .eq('file_url', decision.path)
          .maybeSingle();
        if (!saved) await supabase.storage.from('homework-files').remove([decision.path]);
        throw error;
      }
    },
    onSuccess: () => {
      toast.success(t.homework.success);
      setFile(null);
      qc.invalidateQueries({ queryKey: ['homework-submissions'] });
      onUploaded?.();
    },
    onError: (e: unknown) => toast.error(errorMessage(e)),
  });

  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
      <div className="relative flex-1">
        <Input
          type="file"
          accept=".pdf,.jpg,.jpeg,.png,.webp"
          onChange={(e) => setFile(e.target.files?.[0] ?? null)}
          className="cursor-pointer"
        />
      </div>
      <Button
        onClick={() => upload.mutate()}
        disabled={!file}
        loading={upload.isPending}
        className="gap-2 shrink-0"
      >
        {upload.isPending ? null : <Upload className="h-4 w-4" />}
        {upload.isPending ? t.loadState.uploading : t.homework.send}
      </Button>
    </div>
  );
}
