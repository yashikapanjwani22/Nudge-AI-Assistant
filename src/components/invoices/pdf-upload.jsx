'use client';

import { useRef, useState } from 'react';
import { FileText, Loader2, Upload } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { extractInvoiceAction } from '@/server/actions/invoices';
import { PDF_MAX_BYTES } from '@/lib/validation';
import { cn } from '@/lib/utils';
import { track } from '@/lib/analytics/client';

/**
 * @typedef {{ pdfPath: string, fileName: string, values: Record<string, string>, confidence: Record<string, number> }} Extracted
 */

/**
 * F4a – drop or pick an invoice PDF. The browser uploads it straight to the user's
 * private storage folder (no size-limited hop through our server), then the server
 * reads it with the LLM and the form is prefilled.
 * @param {{ userId: string, onExtracted: (e: Extracted) => void }} props
 */
export function PdfUpload({ userId, onExtracted }) {
  const inputRef = useRef(/** @type {HTMLInputElement | null} */ (null));
  const [status, setStatus] = useState(/** @type {'idle' | 'uploading' | 'reading' | 'done'} */ ('idle'));
  const [message, setMessage] = useState(/** @type {string | null} */ (null));
  const [fileName, setFileName] = useState('');
  const [dragging, setDragging] = useState(false);
  const busy = status === 'uploading' || status === 'reading';

  /** @param {File | undefined} file */
  async function handle(file) {
    if (!file || busy) return;
    setMessage(null);
    if (file.type !== 'application/pdf') return setMessage('Please choose a PDF file.');
    if (file.size > PDF_MAX_BYTES)
      return setMessage('That PDF is over 5 MB. Please type the details in instead.');

    setFileName(file.name);
    setStatus('uploading');
    track('invoice_upload_started');
    const pdfPath = `${userId}/${crypto.randomUUID()}.pdf`;
    const { error } = await createClient()
      .storage.from('invoices')
      .upload(pdfPath, file, { contentType: 'application/pdf' });
    if (error) {
      setStatus('idle');
      return setMessage('Upload failed. Please try again or type the details in.');
    }

    setStatus('reading');
    const result = await extractInvoiceAction(pdfPath).catch(() => null);
    if (!result?.ok) {
      setStatus('idle');
      return setMessage(
        result?.message ?? 'We couldn’t read this PDF right now. Please type the details in.',
      );
    }
    setStatus('done');
    onExtracted({ pdfPath, fileName: file.name, values: result.values, confidence: result.confidence });
  }

  return (
    <div className="grid gap-2">
      <button
        type="button"
        disabled={busy}
        onClick={() => inputRef.current?.click()}
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          handle(e.dataTransfer.files[0]);
        }}
        className={cn(
          'flex w-full flex-col items-center gap-2 rounded-lg border-2 border-dashed p-6 text-center text-sm transition-colors',
          'hover:bg-muted/50 focus-visible:ring-ring focus-visible:ring-2 focus-visible:outline-none',
          dragging && 'border-primary bg-muted/50',
          busy && 'cursor-wait opacity-80',
        )}
      >
        {busy ? (
          <Loader2 className="text-muted-foreground size-6 animate-spin" aria-hidden />
        ) : status === 'done' ? (
          <FileText className="text-primary size-6" aria-hidden />
        ) : (
          <Upload className="text-muted-foreground size-6" aria-hidden />
        )}
        <span className="font-medium" aria-live="polite">
          {status === 'uploading'
            ? `Uploading ${fileName}…`
            : status === 'reading'
              ? 'Reading your invoice…'
              : status === 'done'
                ? `Filled in from ${fileName}. Check the details below.`
                : 'Upload the invoice PDF'}
        </span>
        {!busy && (
          <span className="text-muted-foreground text-xs">
            {status === 'done' ? 'Upload a different PDF' : 'Drop it here or click to choose · max 5 MB'}
          </span>
        )}
      </button>
      <input
        ref={inputRef}
        type="file"
        accept="application/pdf"
        className="sr-only"
        tabIndex={-1}
        aria-hidden
        onChange={(e) => {
          handle(e.target.files?.[0]);
          e.target.value = '';
        }}
      />
      {message && (
        <p role="alert" className="text-destructive text-xs">
          {message}
        </p>
      )}
    </div>
  );
}
