/** Public responder form configuration only; never include editor links or credentials. */
export interface DatasetFeedbackConfig {
  responderUrl: string
  datasetEntry: string
  helpfulEntry: string
}

export const feedbackChoices = ['Yes', 'Partially', 'No'] as const
export type FeedbackChoice = typeof feedbackChoices[number]

/**
 * Construct the Google Forms responder URL without making a network request.
 * Fail closed if configuration or the canonical dataset identity is malformed.
 */
export function buildDatasetFeedbackUrl(
  config: DatasetFeedbackConfig | null,
  datasetId: string,
  choice: FeedbackChoice,
): string | null {
  if (!config || !/^[a-z0-9][a-z0-9_-]{1,62}[a-z0-9]$/.test(datasetId)) return null
  if (!feedbackChoices.includes(choice)) return null
  if (!/^entry\.\d+$/.test(config.datasetEntry) || !/^entry\.\d+$/.test(config.helpfulEntry) ||
      config.datasetEntry === config.helpfulEntry) return null
  try {
    const url = new URL(config.responderUrl)
    if (url.origin !== 'https://docs.google.com' || url.username || url.password ||
        !/^\/forms\/d\/e\/[A-Za-z0-9_-]+\/viewform$/.test(url.pathname)) return null
    // Deliberately drop any unrelated query parameters and fragment.
    url.search = ''
    url.hash = ''
    url.searchParams.set('usp', 'pp_url')
    url.searchParams.set(config.datasetEntry, datasetId)
    url.searchParams.set(config.helpfulEntry, choice)
    return url.toString()
  } catch {
    return null
  }
}
