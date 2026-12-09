import { create } from 'zustand';
import { errorText } from '../api';
import { updateUi } from './ui';

/**
 * What a dialog hands over when you confirm: Submit review, Commit changes and Merge close straight away, and the
 * button that opened them shows the job until it's done.
 */
export type JobKind = 'submit' | 'commit' | 'merge';

/** A job running (what it's doing), or one that failed: why, and whether its dialog can try again. */
export type Job = { state: 'running'; label: string } | { state: 'failed'; error: string; reopen: boolean };

/** A job that's done: a short notice, with the pull request on GitHub to look at. */
export interface JobNotice {
  id: number;
  text: string;
  url: string | null;
}

/** A failure the dialog can't fix by trying again (it committed, but pushing failed: Push is in the checkout bar). */
export class FinalJobError extends Error {}

interface JobsState {
  jobs: Record<string, Partial<Record<JobKind, Job>>>;
  notices: Record<string, JobNotice | undefined>;
}

const useJobsStore = create<JobsState>(() => ({ jobs: {}, notices: {} }));

function setJob(key: string, kind: JobKind, job: Job | undefined): void {
  useJobsStore.setState((s) => ({ jobs: { ...s.jobs, [key]: { ...s.jobs[key], [kind]: job } } }));
}

export function useJob(key: string, kind: JobKind): Job | undefined {
  return useJobsStore((s) => s.jobs[key]?.[kind]);
}

/** Pull request `key`'s jobs (the same object until one changes). */
export function useJobs(key: string): Partial<Record<JobKind, Job>> | undefined {
  return useJobsStore((s) => s.jobs[key]);
}

export function useJobNotice(key: string): JobNotice | undefined {
  return useJobsStore((s) => s.notices[key]);
}

let lastNotice = 0;

/**
 * Runs `work` for pull request `key` once its dialog has closed: `label` shows on the button meanwhile, then the notice
 * `work` gives, or the error in the pull request's banner.
 */
export function runJob(key: string, kind: JobKind, label: string, work: () => Promise<{ text: string; url?: string | null }>): void {
  setJob(key, kind, { state: 'running', label });
  work().then(
    (done) => {
      setJob(key, kind, undefined);
      useJobsStore.setState((s) => ({ notices: { ...s.notices, [key]: { id: ++lastNotice, text: done.text, url: done.url ?? null } } }));
    },
    (err: unknown) => setJob(key, kind, { state: 'failed', error: errorText(err), reopen: !(err instanceof FinalJobError) }),
  );
}

/** Each job's dialog, in the pull request's view state. */
const DIALOG_FLAGS = { submit: 'showSubmit', commit: 'showCommit', merge: 'showMerge' } as const satisfies Record<JobKind, string>;

/** Opens a job's dialog (Submit review, Commit changes, Merge); an error left by its last try goes, as it's tried again. */
export function openJobDialog(key: string, kind: JobKind): void {
  clearJob(key, kind);
  updateUi(key, { [DIALOG_FLAGS[kind]]: true });
}

/** Puts a failed job's error away (dismissed, or its dialog opened again). */
export function clearJob(key: string, kind: JobKind): void {
  if (useJobsStore.getState().jobs[key]?.[kind]?.state === 'failed') setJob(key, kind, undefined);
}

export function dismissNotice(key: string, id: number): void {
  useJobsStore.setState((s) => (s.notices[key]?.id === id ? { notices: { ...s.notices, [key]: undefined } } : s));
}
