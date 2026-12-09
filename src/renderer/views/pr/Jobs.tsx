import { useEffect } from 'react';
import { api } from '../../api';
import { Button, ErrorBox, Icon } from '../../components/ui';
import { clearJob, dismissNotice, openJobDialog, useJobNotice, useJobs, type Job, type JobKind } from '../../state/jobs';

/** The button that opens each job's dialog again after a failure. */
const REOPEN: Record<JobKind, string> = { submit: 'Open the review', commit: 'Open Commit changes', merge: 'Open Merge' };

/** How long a job's notice stays. */
const NOTICE_MS = 6000;

/** A button's text while its job runs: a spinner and what it's doing ("Submitting review…"). */
export function JobBusy({ job }: { job: Extract<Job, { state: 'running' }> }) {
  return (
    <>
      <span className="w-3.5 h-3.5 rounded-full border-2 border-line-2 border-t-accent animate-spin" aria-hidden="true" />
      {job.label}
    </>
  );
}

/** The pull request's jobs that failed, each with its dialog to try again (what you wrote there is kept). */
export function JobErrors({ prKey }: { prKey: string }) {
  const jobs = useJobs(prKey);
  const failed = (Object.keys(REOPEN) as JobKind[]).flatMap((kind) => {
    const job = jobs?.[kind];
    return job?.state === 'failed' ? [{ kind, job }] : [];
  });
  if (failed.length === 0) return null;
  return (
    <>
      {failed.map(({ kind, job }) => (
        <div key={kind} className="px-4 py-2 bg-del-subtle border-b border-del-line">
          <ErrorBox
            message={job.error}
            onRetry={job.reopen ? () => openJobDialog(prKey, kind) : undefined}
            retryLabel={REOPEN[kind]}
            onDismiss={() => clearJob(prKey, kind)}
          />
        </div>
      ))}
    </>
  );
}

/** A short notice that a job is done ("Review submitted · View on GitHub"), for a few seconds. */
export function JobNoticeToast({ prKey }: { prKey: string }) {
  const notice = useJobNotice(prKey);
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => dismissNotice(prKey, notice.id), NOTICE_MS);
    return () => clearTimeout(timer);
  }, [prKey, notice]);
  if (!notice) return null;
  return (
    <div role="status" className="absolute bottom-10 left-1/2 -translate-x-1/2 z-40 flex items-center gap-2.5 pl-3.5 pr-1.5 py-1.5 rounded-lg bg-raised border border-line-2 shadow-xl text-[12.5px]">
      <Icon name="check" size={14} className="text-add" />
      <span className="text-fg">{notice.text}</span>
      {notice.url && (
        <Button size="sm" variant="ghost" onClick={() => void api.openExternal(notice.url!)}>
          View on GitHub
        </Button>
      )}
      <button type="button" aria-label="Dismiss" onClick={() => dismissNotice(prKey, notice.id)} className="grid place-items-center w-6 h-6 rounded-md text-muted hover:text-fg cursor-pointer">
        <Icon name="close" size={12} />
      </button>
    </div>
  );
}
