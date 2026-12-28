// Every word this site's own code writes for a visitor — tool labels, states,
// errors, aria-labels and the chrome's words — comes from this file by key.
// Pages pass uiStringsFor(language) into client tools as props; a client
// component never imports lib/site-config.
export type UiStrings = {
  // Chrome
  skipToContent: string;
  menuLabel: string;
  menuOpen: string;
  menuClose: string;
  // Proof-sheet instrument
  reportTitle: string;
  reportHint: string;
  sourceLabel: string;
  sourcePlaceholder: string;
  fileLabel: string;
  fileHelp: string;
  dropHint: string;
  detectButton: string;
  detectReady: string;
  detectNotReady: string;
  detectWorking: string;
  cleanButton: string;
  cleanNotReady: string;
  cleanWorking: string;
  removeButton: string;
  fileChosen: string;
  fileChange: string;
  stageInvisible: string;
  stageMarkup: string;
  stageStylistic: string;
  stageVerdict: string;
  stageReadingFile: string;
  stageStripping: string;
  stageRecheck: string;
  verdictHigh: string;
  verdictMedium: string;
  verdictLow: string;
  contextAfter: string;
  removedSummary: string;
  rewriteServerMissing: string;
  rewriteLoginNeeded: string;
  rewriteQuota: string;
  rewriteTryLater: string;
  matchCount: string;
  rewriteButton: string;
  rewriteWorking: string;
  rewriteLink: string;
  findingsTitle: string;
  findingsHint: string;
  colFinding: string;
  colCount: string;
  colFirstSeen: string;
  colConfidence: string;
  confidenceHigh: string;
  confidenceMedium: string;
  confidenceLow: string;
  noFindings: string;
  noFindingsDetail: string;
  verdictClean: string;
  verdictNotClean: string;
  recheckCleanLine: string;
  recheckLine: string;
  cleanedTitle: string;
  rewriteTitle: string;
  rewriteNotConnected: string;
  rewriteBlocked: string;
  rewriteEmpty: string;
  copyCleaned: string;
  copied: string;
  downloadTxt: string;
  emptyTextError: string;
  emptyFileError: string;
  fileTooLarge: string;
  fileUnsupported: string;
  fileReadError: string;
  pdfLoadError: string;
  words: string;
  chars: string;
  firstSeenAt: string;
  wordCount: string;
  removedLine: string;
  openTool: string;
  toolOnThisPage: string;
  sampleLabel: string;
  trySample: string;
  resetLabel: string;
  moreOptions: string;
  // Workbench states, chrome words and the contact form
  instrumentLabel: string;
  laneEmpty: string;
  occurrenceWord: string;
  occurrencesWord: string;
  styleRemainNote: string;
  mechanicalRemainLine: string;
  mechanicalWord: string;
  stylisticWord: string;
  removeCta: string;
  progressLabel: string;
  paidLine: string;
  headerCta: string;
  formNameLabel: string;
  formEmailLabel: string;
  formMessageLabel: string;
  formSubmit: string;
  formInvalid: string;
  formRateLimited: string;
  pricingBuyNote: string;
  legalUpdated: string;
  legalOpenTool: string;
  tableCheckedDate: string;
  footerTag: string;
  removeNotReady: string;
  fileHelpPlain: string;
  faqTitle: string;
  revealCaption: string;
  billingToggleLabel: string;
  billingMonthly: string;
  billingYearly: string;
  ladderFree: string;
  ladderSubs: string;
  ladderPacks: string;
  recordChecked: string;
  jtbdDetect: string;
  jtbdClean: string;
  jtbdRemove: string;
  jtbdRewrite: string;
  formEmail: string;
  formMessage: string;
  formSend: string;
  formSending: string;
  formSent: string;
  formError: string;
  artifactsWord: string;
  marksCaption: string;
};

const en: UiStrings = {
  skipToContent: "Skip to the tool",
  menuLabel: "Menu",
  menuOpen: "Open menu",
  menuClose: "Close menu",

  reportTitle: "Proof sheet",
  reportHint: "Paste text, drop a file, or take the sample below — the check runs entirely on your device.",
  sourceLabel: "Paste your text",
  sourcePlaceholder: "Paste the text you want to check…",
  fileLabel: "Choose file",
  fileHelp: ".txt, .md or .pdf — up to 10 MB",
  dropHint: "Drop a file to check it",
  detectButton: "Check my text",
  detectReady: "Detect",
  detectNotReady: "Paste text to detect",
  detectWorking: "Checking…",
  cleanButton: "Clean & re-check",
  cleanNotReady: "Paste text or choose a file to clean",
  cleanWorking: "Cleaning…",
  removeButton: "Remove artifacts",
  fileChosen: "{name} · {size}",
  fileChange: "Choose another file",
  stageInvisible: "Scanning for zero-width characters…",
  stageMarkup: "Checking for leftover markup…",
  stageStylistic: "Scoring stylistic signals…",
  stageVerdict: "Writing the report…",
  stageReadingFile: "Reading your file on this device…",
  stageStripping: "Stripping flagged artifacts…",
  stageRecheck: "Re-checking the cleaned text…",
  verdictHigh: "High confidence",
  verdictMedium: "Medium confidence",
  verdictLow: "Low confidence",
  contextAfter: "after “{word}”",
  removedSummary: "{count} removed",
  rewriteServerMissing: "The rewrite service isn't connected yet, so the deep rewrite can't run. The check and cleanup on this page keep working fully offline.",
  rewriteLoginNeeded: "Deep rewrite is a paid feature and needs a sign-in that isn't connected on this site yet. The check and cleanup above keep working fully offline.",
  rewriteQuota: "This account is out of rewrite credits right now.",
  rewriteTryLater: "The rewrite service is busy — try again in a moment.",
  matchCount: "{count} found",
  rewriteButton: "Deep rewrite (Pro)",
  rewriteWorking: "Rewriting…",
  rewriteLink: "Deep rewrite (Pro)",
  findingsTitle: "Findings",
  findingsHint: "What the scan saw, artifact by artifact",
  colFinding: "Finding",
  colCount: "Count",
  colFirstSeen: "First seen",
  colConfidence: "Confidence",
  confidenceHigh: "High",
  confidenceMedium: "Medium",
  confidenceLow: "Low",
  noFindings: "No watermark artifacts",
  noFindingsDetail: "No invisible characters, leftover markup or signature phrases in this text.",
  verdictClean: "Verified clean",
  verdictNotClean: "Not yet clean",
  recheckCleanLine: "Cleanup done; the re-check found nothing left behind.",
  recheckLine: "Re-check after cleanup:",
  cleanedTitle: "Cleaned text",
  rewriteTitle: "Rewritten text",
  rewriteNotConnected: "Deep rewrite isn't connected yet — the rewrite key hasn't been added by the owner. The detector and cleanup above keep working fully offline.",
  rewriteBlocked: "Deep rewrite is unavailable right now. Your text is untouched.",
  rewriteEmpty: "Check your text first — the rewrite works on the passages the detector flags.",
  copyCleaned: "Copy cleaned text",
  copied: "Copied",
  downloadTxt: "Download cleaned .txt",
  emptyTextError: "Paste some text",
  emptyFileError: "Paste text or choose a file",
  fileTooLarge: "That file is over 10 MB. Try a smaller one.",
  fileUnsupported: "Unsupported file type. Use .txt, .md or .pdf.",
  fileReadError: "Couldn't read that file. Try again or paste the text instead.",
  pdfLoadError: "Couldn't extract text from this PDF (the reader failed to load). Check your connection and try again.",
  words: "words",
  chars: "chars",
  firstSeenAt: "line {line}, col {col}",
  wordCount: "{words} words",
  removedLine: "Removed {count} {what}.",
  openTool: "Open the detector",
  toolOnThisPage: "Check your text above",
  sampleLabel: "Sample",
  trySample: "Load the sample",
  resetLabel: "Clear",
  moreOptions: "More options",
  instrumentLabel: "Watermark detector and remover",
  laneEmpty: "Nothing checked yet.",
  occurrenceWord: "occurrence",
  occurrencesWord: "occurrences",
  styleRemainNote: "Stylistic signals remain — patterns rather than characters. A manual pass, or the paid deep rewrite, can address them.",
  mechanicalRemainLine: "The re-check still found mechanical artifacts — run the cleanup again.",
  mechanicalWord: "mechanical",
  stylisticWord: "stylistic",
  removeCta: "Remove artifacts now",
  progressLabel: "Checking progress",
  paidLine: "Detection and cleanup run entirely on your device. Deep rewrite runs in the cloud and is part of the paid plans.",
  headerCta: "Clean your text",
  footerTag: "Find the invisible marks AI text carries. Clean them. Prove it.",
  removeNotReady: "Paste text to remove",
  fileHelpPlain: ".txt or .md — read in your browser, never uploaded",
  faqTitle: "Frequently asked questions",
  revealCaption: "Invisible characters drawn as marks where they sit in a line of text.",
  billingToggleLabel: "Billing period",
  billingMonthly: "Monthly",
  billingYearly: "Yearly",
  ladderFree: "Free",
  ladderSubs: "Subscriptions",
  ladderPacks: "Rewrite packs",
  recordChecked: "Checked",
  jtbdDetect: "Check pasted text for hidden watermark artifacts and leftover markup",
  jtbdClean: "Strip flagged artifacts on this device and re-check the result",
  jtbdRemove: "Strip watermark artifacts from the text and re-check what is left",
  jtbdRewrite: "Rewrite flagged sentences in the cloud, then re-check",
  formEmail: "Your email",
  formMessage: "Your message",
  formSend: "Send message",
  artifactsWord: "artifacts",
  marksCaption: "The tool's sample line: every place a hidden character sits is drawn as a magenta sliver between the words — exactly where the detector reports one.",
  // Contact form
  formNameLabel: "Your name",
  formInvalid: "Check the form: a valid email and at least a sentence of message.",
  formRateLimited: "Too many messages from here just now — try again in a little while.",
  // Pricing / legal
  pricingBuyNote: "Nothing to buy today: buying opens with the paid launch, and until then every tool on this site runs free.",
  legalUpdated: "Last updated",
  legalOpenTool: "Open the detector",
  tableCheckedDate: "Prices checked {date}.",
  formEmailLabel: "Your email",
  formMessageLabel: "Your message",
  formSubmit: "Send the message",
  formSending: "Sending…",
  formSent: "Thanks — the message reached the site's owner. Replies go to the address you gave.",
  formError: "That didn't send — check your connection and try again.",
};

// Single-language site (English): every language resolves to this set until a
// locale ships.
export function uiStringsFor(_language?: string): UiStrings {
  return en;
}
