# Optional dataset feedback

The detail page provides a small optional **Was this dataset helpful?** control (Yes, Partially, No). Clicking a choice opens a separate Google Forms responder tab using a fixed HTTPS responder URL. The canonical dataset ID and chosen answer are prefilled; the visitor can review or change those values and submit on the form. Simply clicking a choice is not a submitted response.

## Privacy and scope

- OpenDatasets does not require a name, email address, account or file upload for feedback, nor does this feature introduce website cookies, analytics, backend services or automatic submission.
- The external form is hosted by Google and is subject to Google's service and privacy terms. The form asks for the dataset ID, usefulness, and optionally a comment. Do not include personal details, participant records, credentials, or confidential research data.
- The form owner reviews responses privately. Do not enable public response summaries, publish individual feedback, or export responses to this repository.
- Feedback is a self-selected, unverified opinion. It is not scientific quality certification, source verification, a dataset ranking signal, a unique visitor count, or evidence of adoption by itself.
- Anonymous submissions may contain duplicates, spam or changed dataset IDs. Review manually; the prefilled ID is a convenience, not a security guarantee. Report only genuine aggregate findings with clear denominators and no personal information.

## Maintenance

The public responder URL and Google-generated field identifiers are configured in `frontend/src/features/datasetFeedbackConfig.ts`. The URL builder accepts only the HTTPS `docs.google.com/forms/d/e/.../viewform` path; it discards unrelated parameters, validates identifiers and encodes values. The config contains no editor link, API key, credential or personal data. If the config is unavailable or invalid, the control is hidden.

If the form owner changes questions or stops accepting responses, verify the responder link and generate a new prefilled link in the editor before updating the configuration. Review the exact required fields, choice spellings and privacy settings. Never change permissions on original datasets.

The site does not load an external iframe, POST data automatically, store submissions locally, or call a Google API while browsing. Existing catalog records, search, API/SDK and deploy architecture remain independent of the optional feedback service.

## Initial form verification (2026-12-30)

The form was published with anyone-with-link responder access. Email collection,
one-response sign-in restriction, file upload, and public response summaries are
disabled. The owner retained private editor/results access. Google's prefill
feature generated links for the actual CIFAR-10 ID and Yes/Partially choices;
both rendered correctly. No test response was submitted during configuration.

A separate signed-out HTTP check returned the public responder page (HTTP 200)
for Yes/CIFAR-10, Partially/SQuAD 2.0 and No/NCBI Disease. Each response's
prefill payload matched the supplied dataset ID and choice exactly. This test
did not submit a form response or alter the response count.
