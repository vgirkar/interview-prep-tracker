# The AI debugging round

A growing number of coding rounds hand you code that a model wrote. It imports, it runs, and its tests pass. Your job is to find what is wrong with it, fix it, prove the fix with a test, and explain the failure mode aloud. Forty-five minutes to an hour, two to four defects, sometimes with an assistant allowed and sometimes not.

The tracker rehearses this round every other Wednesday in the last 45 minutes of the DSA slot (odd weeks; even weeks keep the code comprehension exercise), and once in full on the Saturday of week 17. This page is the method: how to set the exercise without seeing the answer, how to spend the 45 minutes, the checklist of places model-written code goes wrong, and the nine rounds in order.

## The 45 minutes

| Minutes | What you do |
| --- | --- |
| 0 to 5 | Read the task statement, not the code. Say aloud what the program must do and what input would break it. |
| 5 to 10 | Run it. Run the tests. Read the tests and name what they do not cover: the empty case, the boundary, the error path. |
| 10 to 30 | Hunt. Read from the entry point down, one branch at a time, with the checklist below open. Write each suspicion as a failing test before you touch the code. |
| 30 to 40 | Fix. One defect, one test, one commit message in your head: what was wrong, which input exposed it, why the fix is right. |
| 40 to 45 | Explain aloud, as to an interviewer: the defects in order of severity, the test for each, and what you would check next with more time. |
| After | Say REVEAL in the chat that set the exercise. Compare. Record what you missed. |

Rules that make it count:

- The chat that set the exercise is closed until the timer ends. No hints, no reading the diff early.
- Every fix ships with a test that failed before the fix and passes after it. A fix without a test does not count.
- Talk the whole time, even alone. The round is scored on the explanation as much as the fix.
- Train without an assistant. Some companies allow one in this round and some do not; if it is allowed, it is a bonus on top of a method you already have.
- Pass mark: every planted defect found and fixed with a test inside 45 minutes. Anything less is a miss, and a miss is the most useful outcome: note the defect class and it comes back on the Review page.

## Setting the exercise

1. Open a fresh chat (Claude, ChatGPT, or Claude Code in an empty folder). A fresh chat, so the answer is not in the context of anything you use later.
2. Paste the prompt below with the week's spec in place of `<SPEC>`.
3. Save the two files it returns in an empty folder, create a venv, run the tests once to see them pass, and start a 45-minute timer.
4. When the timer ends, type REVEAL in that chat and compare its list with yours.

The prompt:

```text
You are setting a timed debugging exercise for me. Do not explain anything until I say REVEAL.

Write <SPEC> in Python 3.12: one file, app.py, of roughly 150 to 250 lines, plus test_app.py with six to ten pytest tests that pass. Standard library only unless the spec names a package.

Then, without telling me, change the code so that it contains exactly three defects of the kind language models tend to produce: an off-by-one or boundary error, an error path that is swallowed or handled wrongly, a resource, state or time-handling mistake, a wrong assumption about the input, a missing await or a race, or an unsafe default. Each defect must be reachable by a realistic input, must not be caught by the tests you ship, and must not be marked by a comment, a name, a TODO or an unusual style. The code must still import, run and pass its own tests.

Output the two files and nothing else. Do not list, describe or hint at the defects.

When I say REVEAL, list each defect with its line, the input that triggers it, the one-line fix, and the test that would have caught it.
```

Two variants:

- An existing file instead of a fresh one. Replace the second paragraph with: "Here is a file from a real project. Keep its behaviour, structure and style, introduce three defects as described below, and output the whole file and nothing else." Then paste the file. Good for the libraries of the comprehension weeks once you know them.
- A pull request instead of a file (round 9). Replace the second paragraph with: "Write <SPEC> as a small Python project of three files with passing tests. Then output it as a pull request: a four-line description of the change, the base version of each file, and a unified diff that adds the feature and plants four defects inside the diff." You review the diff first, comments before fixes, exactly as in a review round.

## The checklist: where model-written code goes wrong

Go through it group by group. For each line, the question is "does this code have that?", and the way to answer is a test, not a stare.

**Boundaries and control flow**

- Off-by-one in slices, ranges and pagination: check page 0, the last page, and a limit equal to the size.
- Inclusive against exclusive: `<` where `<=` was meant, date ranges that drop the last day, `range(n)` where the last element matters.
- Early return or `break` on the first match when every match matters; cleanup skipped on the early path.
- The empty case: empty list, empty string, zero, `None`. Call every public function with it first.
- Ties and order: equal scores, stable sort assumed, dict or set order assumed, `max()` on equal keys.

**Errors**

- `except Exception: pass`, or a log line and no re-raise, so the caller sees success.
- Retrying everything, including validation errors, authentication errors and anything with a 4xx.
- The wrong status code: 200 with an error body, 500 for bad input, 404 for a forbidden resource.
- Error messages that return the input, the secret or the stack trace to the caller.

**State, resources and time**

- Mutable default arguments and module-level state shared across requests or tests.
- Files, sessions, connections and cursors never closed; no `with`; a pool exhausted by the error path.
- `datetime.now()` without a time zone; naive compared with aware; a month added as 30 days; a sliding window on `time.time()` where a monotonic clock was needed.
- Money in floats; rounding each line before the total; bankers' rounding where half-up was specified.

**Data and types**

- A key read from the wrong place (`item["id"]` when the record has `item_id`), or a parameter or method that does not exist in that library version.
- Encoding: `open()` without an encoding, bytes against str, a CSV with a BOM, quoted newlines or a trailing blank line.
- Coercion: `"10" < "9"`, `int("")`, the truthiness of 0 and of an empty container.
- A de-duplication key built from the wrong fields, or normalised (case, whitespace) on one side only.
- SQL built with f-strings; `LIMIT` without `ORDER BY`; a transaction never committed, or committed per row.

**Concurrency and async**

- A coroutine called without `await`; a task created and never awaited; `gather(return_exceptions=True)` whose results are never inspected.
- A shared counter without a lock; check-then-act races; `cancel()` without handling `CancelledError`; a queue that is never drained on shutdown.
- A blocking call (`requests`, `time.sleep`, a synchronous database driver) inside async code.

**Security and input**

- Path traversal through a file name; `shell=True` with user input; secrets in logs; CORS `*` with credentials.
- A model's or user's text passed straight into a tool call, a query or a file path; no size limit on any input.

**Tests that lie**

- A test that only checks that nothing raised; a test that asserts on its own fixture; a test that mocks the thing under test; `assert result` on a list that is non-empty for the wrong reason.

## The nine rounds

Each round names the spec to paste into the prompt, the packages the model may use, and the defect classes the round is built to exercise. Expect three defects unless it says otherwise.

### Round 1, week 1: an LRU cache with TTL

Spec: "an LRU cache class with a maximum size and a per-entry time to live, with get, put, delete and a stats method". Standard library only.
Expect: eviction order after a get, expiry compared with the wrong clock or the wrong sign, size counted before or after the insert, the empty cache.

### Round 2, week 3: a CSV import into SQLite with de-duplication

Spec: "a command that imports a CSV of customers (id, email, name, country, created_at) into SQLite, skipping duplicates by email and reporting how many rows were inserted, skipped and rejected". Standard library only.
Expect: the header row counted or skipped twice, encoding and BOM, email normalised on one side of the comparison, a transaction committed per row or not at all, a rejected row that is counted as skipped.

### Round 3, week 5: a sliding-window rate limiter and a retry wrapper

Spec: "a sliding-window rate limiter (N requests per window per key) and a retry decorator with exponential backoff and a maximum number of attempts, both with tests". Standard library only.
Expect: the window boundary inclusive on both ends, a wall clock where a monotonic one was needed, a list that grows forever, retrying on every exception, the attempt count off by one.

### Round 4, week 7: a FastAPI service with pagination over SQLite

Spec: "a FastAPI service with create, read, list and delete for notes stored in SQLite, where list takes page and page_size and returns the total count". Packages: fastapi, pydantic, httpx for the tests.
Expect: the pagination offset, a total counted after the limit, a connection opened per request and never closed, a 200 on a missing note, a validation model that still lets an empty title through.

### Round 5, week 9: an async worker pool with a queue and cancellation

Spec: "an asyncio worker pool that takes jobs from a queue, runs them with a concurrency limit and a per-job timeout, collects results and errors, and shuts down cleanly on cancel". Standard library only.
Expect: an exception that vanishes inside a task, a result recorded before the job finished, a timeout that cancels the wrong thing, shutdown that leaves jobs in the queue, a blocking sleep in the worker.

### Round 6, week 11: a RAG retriever

Spec: "a retriever that splits documents into overlapping chunks, scores chunks against a query with BM25, and returns the top k chunks with their document ids and scores". Standard library only, BM25 written by hand.
Expect: the last chunk dropped by the overlap arithmetic, scores from different documents compared without normalisation, ties that change order between runs, an empty query or an empty corpus, a document id attached to the wrong chunk.

### Round 7, week 13: an LLM tool-calling loop with a budget

Spec: "a loop that sends a conversation to a fake chat model, executes the tool calls it returns from a registry of two tools, appends the results, and stops at a final answer, a token budget or a maximum number of steps, with retries on transient errors". Standard library only; the model and the tools are fakes in the same file.
Expect: a budget that is never decremented, a retry on a validation error, a tool result appended under the wrong call id, a loop with no guard when the model keeps calling tools, an error from a tool that becomes a final answer.

### Round 8, week 15: invoice totals and due dates

Spec: "a function that totals an invoice with per-line VAT rates and a discount, and a function that computes the due date from an issue date, a number of days and the customer's time zone". Standard library only (`decimal` and `zoneinfo`).
Expect: money in floats, rounding per line before the total, the discount applied after VAT, a naive datetime, a due date that lands on the wrong day across a time zone or a daylight saving change.

### Round 9, week 17: review the model's pull request

Use the pull request variant of the prompt. Spec: "a small expense-tracking API in three files (models, storage, api) that adds a monthly report endpoint". Four defects, in the diff.
Expect: anything on the checklist, plus a test in the diff that passes for the wrong reason. Review as a reviewer: comments on the diff first, in severity order, then the fixes and tests.

## The full mock, Saturday of week 17

One hour, timed, in the live assignment slot. Use the pull request variant with a larger spec: "a small ticketing service in three files (models, storage, api) with create, assign, close and a daily summary, plus a CLI". Four defects. Review, fix, test and explain as in the round, then spend the rest of the slot on the REVEAL list and on the classes you missed across all nine rounds.

## What to record

- Tick the item only on a pass: every planted defect found and fixed with a test inside the time.
- Run the focus timer on the item so the time is kept with it.
- On a miss, mark the item Revise and write the missed class in its notes. Its two questions come back on the Review page and in the weekly test until you get them.
- Keep the REVEAL lists. By round five you will have your own ranking of which classes you miss, and that ranking is what you read on the morning of the real round.
