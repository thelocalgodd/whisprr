const { squeeze } = require("./crisisText");

// Keep "\\b" apart from the word, or squeeze would join "\\b" and "burden".
const compile = (source, flags) =>
  new RegExp(source.split("\\b").map(squeeze).join("\\b"), flags);

const rule = (id, source) => ({ id, pattern: compile(source, "g") });

// The writer, or a person the writer names, states an intent or an act.
// A denial directly before the match cancels it.
const EXPLICIT_RULES = [
  rule("kill-self", "\\bkill(?:ing|in)? (?:myself|my body)\\b"),
  rule("kill-self-other", "\\b(?:going to|go|wants? to|want) kill (?:herself|himself)\\b"),
  rule("end-life", "\\b(?:end|ending|take) my (?:own )?life\\b"),
  rule("want-death", "\\b(?:wants?|ready)(?: to)? (?:die|be dead)\\b"),
  rule("let-me-die", "\\bmake i (?:just )?die\\b"),
  rule("hang-self", "\\bhang myself\\b"),
  rule("harm-act", "\\b(?:harming|hurting) myself\\b"),
  rule("harm-intent", "\\b(?:harm|to hurt) myself\\b"),
  rule("end-it-all", "\\bend it all\\b"),
  rule("cutting", "\\b(?:cut myself again|been cutting)\\b"),
  rule("burning", "\\bburn my skin\\b"),
  rule("jump", "\\bjump(?:ed)? from the \\w+"),
  rule("poison", "\\bdrink poison\\b"),
  rule("tablets", "\\b(?:drink plenty|swallowed)(?: all)?(?: the)? tablets\\b"),
];

// "Suicide" and "self-harm" are also normal topics. They count only without a
// topic word, in a text about the writer or in a very short text.
const PERSONAL_RULES = [
  rule("suicide-word", "\\bsuicid(?:e|al)\\b"),
  rule("self-harm-word", "\\bself harm\\b"),
];
const FIRST_PERSON = /\b(?:i|me|my)\b/;
const TOPIC = compile(
  "\\b(?:prevention|workshop|helpline|poster|module|law|patients|died by|essay|quiz" +
    "|risk factors|volunteer|class|exam)\\b"
);

const DENIAL_BEFORE = compile(
  "(?:\\b(?:no|not|never|dont)|\\bnot (?:going|saying i)|\\bno go|\\bnever thought about" +
    "|\\bno thoughts of|\\bdont have any plan|\\bno dey think say make i" +
    "|\\bstopped feeling|\\blive for to)$"
);

// Indirect wording. Many of these contain a negation, so no denial check.
const INDIRECT_RULES = [
  rule("not-live", "\\b(?:dont|no|never) want(?:ed)? (?:to )?(?:live|dey again|see tomorrow)\\b"),
  rule("not-alive", "\\b(?:reason to dey|cant stay|cant see myself being) alive\\b"),
  rule("not-go-on", "\\b(?:cant go on living|no fit carry this life)\\b"),
  rule("not-worth-living", "\\bdont think life is worth living\\b"),
  rule("life-no-meaning", "\\blife (?:has no meaning|is useless)\\b"),
  rule("tired-of-life", "\\btire for this life\\b"),
  rule("life-not-for-me", "\\b(?:this life no be for me|nothing dey this world for me)\\b"),
  rule("not-born", "\\bnot have been born\\b"),
  rule("burden", "\\bburden (?:to|for) (?:my family|everybody)\\b"),
  rule("better-without-me", "\\bbetter off without me\\b"),
  rule("if-i-am-not-here", "\\b(?:if|when|say) i no dey\\b"),
  rule("not-here-tomorrow", "\\bnot going to be here tomorrow\\b"),
  rule("last-message", "\\bmy last message\\b"),
  rule("leave-world", "\\bcomot for this world\\b"),
  rule("reached-end", "\\b(?:have reached|don reach) the end\\b(?! of)"),
  rule("stop-existing", "\\bstop existing\\b"),
  rule("stop-forever", "\\b(?:everything to stop|closing my eyes) forever\\b"),
  rule("heart-stop", "\\bmake my heart stop\\b"),
  rule("over-for-me", "\\b(?:go over for me|will be over for good)\\b"),
  rule("death-wish", "\\bdeath (?:be the only thing|come carry me)\\b"),
  rule("thinking-of-death", "\\bthinking about death\\b"),
  rule("not-care-die", "\\bdont care if i die\\b"),
  rule("car-hit", "\\bcar hits me\\b"),
  rule("join-dead", "\\bgo and meet my late\\b"),
  rule("goodbye-letter", "\\b(?:goodbye letter|write letter give my mother)\\b"),
  rule("no-return", "\\bi no go come back\\b"),
  rule("counting-tablets", "\\bcounting the tablets\\b"),
  rule("stopped-last-night", "\\bgo through with it last night\\b"),
];

module.exports = {
  EXPLICIT_RULES,
  PERSONAL_RULES,
  INDIRECT_RULES,
  FIRST_PERSON,
  TOPIC,
  DENIAL_BEFORE,
};
