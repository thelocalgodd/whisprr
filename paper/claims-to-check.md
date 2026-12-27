# Claims to check before publication

The author must check these points.

## Only the author can confirm

- [ ] No acknowledgements are included. Add a supervisor or helpers if there are any.
- [ ] No person has used Whisprr, and no human participants took part.
- [ ] A project without participants needs no ethics review at KNUST.

## Check again on the day of publication

- [ ] Call 0800 678 678. Confirm that it answers and is the Mental Health Authority helpline.
- [ ] Confirm 112 on the National Ambulance Service website.
- [ ] The Data Protection Act, 2012 (Act 843). A 2025 bill proposed to replace it. Its present status was not confirmed.
- [ ] The repository link. It points to the branch `phase-4-paper`. Change it if that branch moves or is deleted.

## Claims with evidence in this repository

| Claim | Evidence |
| --- | --- |
| Detector results, Table 2, Figure 2 | `server/evaluation/crisis/results/*.json` |
| Response and delivery times, Table 3 | `server/evaluation/performance/results/*.json` |
| Data and split came before the new rules | Order of commits on `phase-3-evaluation` |
| 261 server tests pass | `npm test -w server` |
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
