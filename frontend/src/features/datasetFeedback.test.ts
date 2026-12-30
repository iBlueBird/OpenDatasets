import { describe, expect, it } from 'vitest'
import { buildDatasetFeedbackUrl, feedbackChoices, type DatasetFeedbackConfig } from './datasetFeedback'

const config: DatasetFeedbackConfig = {
  responderUrl: 'https://docs.google.com/forms/d/e/TEST_FORM_ID/viewform?unrelated=1#fragment',
  datasetEntry: 'entry.123',
  helpfulEntry: 'entry.456',
}

describe('dataset feedback links', () => {
  it.each(feedbackChoices)('prefills canonical identity and the selected %s option', choice => {
    const href = new URL(buildDatasetFeedbackUrl(config, 'cifar-10', choice)!)
    expect(href.origin).toBe('https://docs.google.com')
    expect(href.pathname).toBe('/forms/d/e/TEST_FORM_ID/viewform')
    expect([...href.searchParams]).toEqual([['usp', 'pp_url'], ['entry.123', 'cifar-10'], ['entry.456', choice]])
    expect(href.hash).toBe('')
  })

  it.each(['https://evil.example/forms/d/e/TEST_FORM_ID/viewform',
    'http://docs.google.com/forms/d/e/TEST_FORM_ID/viewform',
    'https://docs.google.com.evil.example/forms/d/e/TEST_FORM_ID/viewform',
    'https://docs.google.com/forms/d/TEST_FORM_ID/edit',
    'https://user@docs.google.com/forms/d/e/TEST_FORM_ID/viewform',
    'javascript:alert(1)',
  ])('fails closed for an unsafe or non-responder URL %s', responderUrl => {
    expect(buildDatasetFeedbackUrl({ ...config, responderUrl }, 'cifar-10', 'Yes')).toBeNull()
  })

  it('rejects invalid canonical IDs, missing configuration, and invalid or duplicate entry keys', () => {
    expect(buildDatasetFeedbackUrl(config, 'x&entry.123=bad', 'Yes')).toBeNull()
    expect(buildDatasetFeedbackUrl(null, 'cifar-10', 'Yes')).toBeNull()
    expect(buildDatasetFeedbackUrl({ ...config, datasetEntry: 'bad' }, 'cifar-10', 'Yes')).toBeNull()
    expect(buildDatasetFeedbackUrl({ ...config, datasetEntry: config.helpfulEntry }, 'cifar-10', 'Yes')).toBeNull()
  })
})
