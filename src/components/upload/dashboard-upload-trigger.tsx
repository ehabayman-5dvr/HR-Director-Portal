'use client';

import * as React from 'react';
import { Upload } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { HrUploadModal } from '@/components/upload/hr-upload-modal';

export function DashboardUploadTrigger() {
  const router = useRouter();
  const [open, setOpen] = React.useState(false);

  return (
    <>
      <Button type="button" variant="primary" size="md" onClick={() => setOpen(true)}>
        <Upload className="h-4 w-4" aria-hidden="true" />
        Upload CVs
      </Button>
      <HrUploadModal
        open={open}
        onOpenChange={setOpen}
        onDocumentsChanged={() => router.refresh()}
      />
    </>
  );
}
