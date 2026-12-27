# Claims to check before publication

The author must check these points. An AI assistant drafted the paper.

## Only the author can confirm

- [ ] Author name and order: "Kpemlie Vincent Kwaku". It comes from the public GitHub profile.
- [ ] "Third-year student project". No university is named. Add an affiliation if you want one.
- [ ] No acknowledgements are included. Add a supervisor or helpers if there are any.
- [ ] No person has used Whisprr, and no human participants took part.
- [ ] A project without participants needs no ethics review at your university.
- [ ] The "Use of AI tools" section is correct and follows the rules of your university.
- [ ] The database credential has been replaced (section 4, Table 1).
- [ ] You accept that the paper describes the defects of the first version, including that credential.

## Check again on the day of publication

- [ ] Call 0800 678 678. Confirm that it answers and is the Mental Health Authority helpline.
- [ ] Confirm 112 on the National Ambulance Service website.
- [ ] The Data Protection Act, 2012 (Act 843). A 2025 bill proposed to replace it. Its present status was not confirmed.
- [ ] The repository link. The evaluation folder must be on GitHub, or the "Availability" section is false.

## Claims with evidence in this repository

| Claim | Evidence |
| --- | --- |
| Detector results, Table 3, Figure 2 | `server/evaluation/crisis/results/*.json` |
| Response and delivery times, Table 4 | `server/evaluation/performance/results/*.json` |
| Data and split came before the new rules | Order of commits on `phase-3-evaluation` |
| 261 server tests pass | `npm test -w server` |
| First version: administrator sign-up, alerts to an empty channel, false claims | Code on `main` |
| First version: 3 of 88 routes needed sign-in, 3 of 190 tests passed, builds failed | Phase 1 audit runs. The output is not saved in the repository. |
| "About 2 in 100 alerts would be correct" | Calculation: 0.289 x 0.01 / (0.289 x 0.01 + 0.122 x 0.99) = 0.023 |

## Judgements, not measurements

- [ ] The labels of all 360 sentences. No clinician checked them.
- [ ] All Pidgin sentences. No Pidgin speaker checked them.
- [ ] "Phrase rules of this kind are not safe as the only protection."
- [ ] "We found no public crisis dataset for Ghanaian Pidgin." The search was short.

## References

All 24 records were checked against Crossref, PubMed, the ACL Anthology, arXiv or GhaLII on 27 December 2026.
Only abstracts were read for most papers. Read each paper before you defend a claim about it.

- [ ] Huber 1999: only the catalogue record and publisher summary were read.
- [ ] Wilson 1927 and McNemar 1947: only the catalogue records were read. They support standard methods.
- [ ] Unger et al. 2015: only the first page was read.
