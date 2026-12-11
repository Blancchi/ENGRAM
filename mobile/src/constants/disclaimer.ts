/**
 * Letter of Wishes legal disclaimer text.
 *
 * Single source of truth: the post-login Disclaimer screen, the "View Disclaimer Details"
 * modal and the Letter editor all read from here so the wording never drifts apart.
 */
export const DISCLAIMER_TITLE = 'Important Legal Disclaimer';

export const DISCLAIMER_SUMMARY =
  'The Letter of Wishes in ENGRAM is a personal message intended to communicate your thoughts, wishes, and instructions to your chosen beneficiaries. It is not a legal will and does not constitute legal advice. It does not replace a legally recognized will or other legal documents.';

export const DISCLAIMER_ACK_LABEL =
  'I understand that my Letter of Wishes is a personal message and is not a legal will or legal advice.';

/** Full disclaimer shown by "View Disclaimer Details". */
export const DISCLAIMER_DETAILS: readonly { heading: string; text: string }[] = [
  {
    heading: 'What a Letter of Wishes is',
    text: 'A Letter of Wishes is a personal message written in your own words. It lets you share your thoughts, memories, wishes, and informal instructions with the beneficiaries you choose.',
  },
  {
    heading: 'What it is not',
    text: 'A Letter of Wishes is not a legal will, testament, trust, power of attorney, or any other legally binding document. It does not transfer property, appoint guardians or executors, or create legal obligations for anyone.',
  },
  {
    heading: 'No legal advice',
    text: 'ENGRAM, including its AI memory assistant and writing modes, does not provide legal advice. Suggestions made while you write are for wording and reflection only.',
  },
  {
    heading: 'Does not replace legal documents',
    text: 'Your Letter of Wishes does not replace or override a legally recognized will or other legal documents. If anything in your letter conflicts with a legal document, the legal document applies.',
  },
  {
    heading: 'How release works',
    text: 'Letters are shared only according to the legacy policy you set. Release conditions must be verified; missed check-ins alone are not enough to release your letters.',
  },
  {
    heading: 'Get professional help',
    text: 'For legally binding arrangements about your estate, property, or dependents, please consult a qualified lawyer in your jurisdiction.',
  },
];
