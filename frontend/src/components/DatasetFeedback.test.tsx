import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { DatasetFeedback } from './DatasetFeedback'
import type { DatasetFeedbackConfig } from '../features/datasetFeedback'

const config: DatasetFeedbackConfig = {
  responderUrl: 'https://docs.google.com/forms/d/e/TEST_FORM_ID/viewform',
  datasetEntry: 'entry.123',
  helpfulEntry: 'entry.456',
}

describe('DatasetFeedback', () => {
  it('renders each choice with a prefilled external link and no embedded tracker or form', () => {
    const html = renderToStaticMarkup(<DatasetFeedback datasetId="cifar-10" config={config} />)
    expect(html).toContain('Was this dataset helpful?')
    for (const choice of ['Yes', 'Partially', 'No']) {
      expect(html).toContain(`entry.123=cifar-10&amp;entry.456=${choice}`)
    }
    expect(html.match(/target="_blank"/g)).toHaveLength(3)
    expect(html.match(/rel="noopener noreferrer"/g)).toHaveLength(3)
    expect(html).not.toContain('<iframe')
    expect(html).not.toContain('<form')
    expect(html).toContain('Submit there to send feedback.')
    expect(html).toContain('Responses are not public ratings.')
  })

  it('does not render if the form is unconfigured or the dataset ID is invalid', () => {
    expect(renderToStaticMarkup(<DatasetFeedback datasetId="cifar-10" config={null} />)).toBe('')
    expect(renderToStaticMarkup(<DatasetFeedback datasetId="bad&entry" config={config} />)).toBe('')
  })
})
