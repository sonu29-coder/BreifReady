import { ShieldCheck } from 'lucide-react';

export function ResponsibleBanner() {
  return (
    <div role="note" className="br-privacy-note">
      <div className="mx-auto flex max-w-7xl items-start gap-2.5 px-4 py-2 text-xs text-[#4f6974] sm:items-center sm:px-6 lg:px-8">
        <ShieldCheck
          className="mt-0.5 h-4 w-4 shrink-0 text-[#3b9b8b] sm:mt-0"
          aria-hidden="true"
        />
        <p>
          <strong className="font-semibold text-[#244e54]">Quick safety tip:</strong>{' '}
          Please leave out passwords, card numbers, or private details. Everything stays
          right inside your browser, and you can delete it anytime.
        </p>
      </div>
    </div>
  );
}
