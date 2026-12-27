// Both numbers were read on the official pages below on 27 December 2026.
// Check them again before any public use.
const CHECKED_ON = "2026-12-27";

module.exports = Object.freeze({
  country: "Ghana",
  notice:
    "Whisprr is a student prototype. It is not a counselling or emergency service, and nobody monitors it. If you are in danger, call one of these numbers now.",
  immediate: {
    emergency: "112",
    mentalHealth: "0800 678 678",
  },
  hotlines: [
    {
      name: "Mental Health Authority helpline (Ghana)",
      number: "0800 678 678",
      description: "Toll-free, 24 hours",
      source: "https://mha-ghana.com/",
      checkedOn: CHECKED_ON,
    },
    {
      name: "National emergency number (Ghana)",
      number: "112",
      description: "Free, 24 hours",
      source: "https://nas.gov.gh/",
      checkedOn: CHECKED_ON,
    },
  ],
  selfCare: [
    {
      title: "Breathing Exercises",
      description: "4-7-8 breathing technique",
    },
    {
      title: "Grounding Techniques",
      description: "5-4-3-2-1 sensory grounding method",
    },
  ],
});
