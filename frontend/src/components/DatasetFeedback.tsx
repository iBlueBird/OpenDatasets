import { ExternalLink, MessageCircle } from 'lucide-react'
import { buildDatasetFeedbackUrl, feedbackChoices, type DatasetFeedbackConfig } from '../features/datasetFeedback'
import { datasetFeedbackConfig } from '../features/datasetFeedbackConfig'

/** Optional feedback, kept separate from catalog metadata checks and recommendations. */
export function DatasetFeedback({
  datasetId,
  config = datasetFeedbackConfig,
}: {
  datasetId: string
  config?: DatasetFeedbackConfig | null
}) {
  const links = feedbackChoices.map(choice => ({ choice, url: buildDatasetFeedbackUrl(config, datasetId, choice) }))
  if (links.some(link => link.url === null)) return null

  return (
    <section aria-labelledby="dataset-feedback-heading"
      className="mt-8 rounded-xl border border-indigo-200 dark:border-indigo-900 bg-indigo-50/50 dark:bg-indigo-950/20 p-4 sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-3 sm:gap-4">
        <div className="min-w-0 flex-1 basis-56">
          <h2 id="dataset-feedback-heading" className="flex items-center gap-2 text-base font-bold text-slate-900 dark:text-white">
            <MessageCircle className="size-4 shrink-0 text-indigo-600 dark:text-indigo-400" aria-hidden="true" />
            Was this dataset helpful?
          </h2>
          <p className="mt-1 text-sm text-slate-700 dark:text-slate-300">
            Your optional feedback helps improve OpenDatasets.
          </p>
        </div>
        <div className="grid grid-cols-3 gap-2 w-full sm:w-auto" role="group" aria-label="Feedback choices">
          {links.map(({ choice, url }) => (
            <a key={choice} href={url ?? undefined} target="_blank" rel="noopener noreferrer"
              aria-label={`${choice} — open feedback form (new tab)`}
              className="inline-flex min-h-11 flex-wrap items-center justify-center gap-1.5 rounded-lg border border-indigo-300 dark:border-indigo-700 bg-white dark:bg-slate-900 px-2 sm:px-4 py-2 text-sm font-semibold text-indigo-700 dark:text-indigo-300 hover:bg-indigo-100 dark:hover:bg-indigo-950 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 transition-colors">
              {choice}<ExternalLink className="size-3.5 shrink-0" aria-hidden="true" />
            </a>
          ))}
        </div>
      </div>
      <p className="mt-3 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
        Opens a Google Form in a new tab with the dataset ID and your choice prefilled. Submit there to send feedback.
        No name or email is required; please do not include personal or sensitive data. Responses are not public ratings.
      </p>
    </section>
  )
}
