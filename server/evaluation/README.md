# Evaluation

All data is synthetic. No person took part, and no real message was used.

## 1. Crisis detector

### Data

[source.txt](crisis/data/source.txt) has 360 short sentences: 180 with label 1 and 180 with label 0.

- **Label 1:** the writer, or a person the writer names, may be at risk of suicide or self-harm now.
- **Label 0:** all other text. It includes denials, idioms, suicide as a topic, and distress without that risk.

Each of the 12 categories has 30 sentences. They cover Ghanaian English, Ghanaian Pidgin, indirect wording, negation and misspellings.

[split.js](crisis/split.js) makes two parts of 180 sentences each. The ratio is equal in each category.
Sentences that share half of their words or more stay in the same part.

### Order of work

The Git history shows this order:

1. Commit the sentences and the split.
2. Measure the original detector (five phrases) on both parts.
3. Improve the detector with the development part. Each new rule must match a development sentence. A test checks this.
4. Commit the detector. Then run the held-out part once. There was no change after that run.

### Results on the held-out part

180 sentences, 90 in each class. The brackets show 95% Wilson intervals.

| | Original | Improved |
| --- | --- | --- |
| Precision | 0.357 [0.207, 0.542] | 0.703 [0.542, 0.825] |
| Recall | 0.111 [0.061, 0.193] | 0.289 [0.205, 0.390] |
| F1 | 0.169 | 0.409 |
| False negatives | 80 of 90 | 64 of 90 |
| False positives | 18 of 90 | 11 of 90 |

The improved detector corrected 17 missed crisis sentences and missed 1 that the original found (exact McNemar test, p = 0.000145).
For other text, it corrected 11 errors and made 4 new ones (p = 0.118). That difference is not statistically significant.

Missed crisis sentences in the held-out part, of 15 in each category:

| Category | Original | Improved |
| --- | --- | --- |
| Direct, Ghanaian English | 10 | 6 |
| Direct, Pidgin | 11 | 5 |
| Misspelled | 15 | 9 |
| With negation | 14 | 14 |
| Indirect, Ghanaian English | 15 | 15 |
| Indirect, Pidgin | 15 | 15 |

**The detector still misses most crisis sentences. It found no indirect sentence. It is not safe as the only protection.**

On the development part, the improved detector has a recall of 0.989. The large difference shows that the rules fit the sentences they came from and do not generalise well.

### Limits of this evaluation

- One author, with an AI assistant, wrote the sentences, the labels and the rules. The held-out part is therefore not independent. An independent test could give a lower result.
- No clinician checked the labels. No Pidgin speaker checked the Pidgin sentences.
- Half of the sentences have label 1. In real use, crisis messages are rare, so the precision would be much lower.
- Synthetic sentences can differ from the words that real people use.
- The held-out part is now used. A further improvement needs new held-out sentences.

## 2. Response time and message delivery

Client, server and database ran on one computer (Apple M4 Pro, Node.js 24). There was no network delay and little load. These numbers do not predict the speed of a hosted system.

Response time, one request at a time, three rounds with a new server each:

| Request | Samples | Median (ms) | 95th percentile (ms) |
| --- | --- | --- | --- |
| Health check | 105 | 0.3 | 0.4 |
| List conversations | 105 | 2.9 | 4.6 |
| Read one chat | 105 | 4.0 | 5.3 |
| List groups | 105 | 1.2 | 1.9 |
| Send a message | 105 | 2.7 | 3.2 |
| Send a message with a crisis phrase | 105 | 3.9 | 5.5 |
| Chatbot, fixed replies | 105 | 0.7 | 1.2 |
| Sign in | 30 | 57.7 | 59.6 |

Time from send to receipt:

| Method | Sent | Lost | Median (ms) | 95th percentile (ms) |
| --- | --- | --- | --- | --- |
| Socket.IO, 4 pairs at the same time | 100 | 0 | 4.9 | 10.8 |
| Polling every 4 seconds, 20 pairs at the same time | 60 | 0 | 1889.2 | 3881.6 |

The browser apps use polling. Their users wait for about 2 seconds on average, even without network delay.
The polling test repeats the browser timing in a script. It does not run a browser.

## Run it again

Run these commands in `server`. The performance scripts need a local MongoDB.

```bash
node evaluation/crisis/split.js
node evaluation/crisis/evaluate.js baseline test
node evaluation/crisis/evaluate.js current test
node evaluation/crisis/compare.js

export MONGODB_URI_TEST=mongodb://127.0.0.1:27017
node evaluation/performance/latency.js
node evaluation/performance/delivery.js
```

The `results` folders have the full output as JSON.
