# Claudio

A personal Italian teacher that lives inside Claude: learners talk to it by speaking or writing, and it runs a daily lesson toward the 2,000 most common Italian words.

## People

**Learner**:
One person in the small invited group who studies with Claudio and has their own progress.
_Avoid_: user, student, player

**Maintainer**:
The person who runs Claudio and approves every code change before it goes live. Does not proofread lessons.
_Avoid_: admin, owner

**Learner link**:
A learner's private connector URL; holding it is what identifies the learner.
_Avoid_: token, password, login

## Time

**Day**:
One UTC calendar date. Everything shared or counted per day (word of the day, spin, streak, points) uses it.
_Avoid_: local day, session day

## Words

**Word**:
One dictionary form (lemma) counted toward the 2,000, such as *essere*; all its shapes count as that one word.
_Avoid_: lemma, vocabulary item, term

**Form**:
One shape a word takes in a sentence, such as *sono* or *è* for *essere*; forms are shown in context but never counted separately.
_Avoid_: inflection, conjugation (as a count)

## Practice

**Review**:
Claudio asking a learner a word they met before, at the time the scheduler says it's due.
_Avoid_: flashcard, quiz, test

**Grade**:
Claudio's judgement of one review answer: again, hard, good or easy. Only Claudio grades; learners don't grade themselves.
_Avoid_: rating, score, self-assessment

**Review day**:
A session with reviews and no new lesson, because more than 20 reviews are due. The path waits until they are back under control.
_Avoid_: catch-up day, backlog

## Lessons

**Lesson**:
One prepared step of the path: about 8 new words, a phrase frame, drills and a short dialogue, written in Italian by the writer and passed by the checker.
_Avoid_: path day, unit, chapter

**Position**:
The next lesson a learner will get. Each learner moves at their own pace, so a missed day never skips a lesson.
_Avoid_: current day, level

**Pace**:
How many lessons a learner takes per session: 1 or 2.
_Avoid_: daily new words, speed

**Leniency**:
Claudio grades on meaning: small spelling or accent slips and voice mishearings still count as right.
_Avoid_: strictness, tolerance

**Path**:
The never-ending ordered sequence of lessons, following word frequency past 2,000 for as long as anyone keeps learning.
_Avoid_: course, curriculum

**Writer**:
The AI step that composes a lesson directly in Italian.
_Avoid_: generator, author

**Checker**:
A separate AI step that judges a written lesson as a strict Italian teacher would, and passes or rejects it.
_Avoid_: reviewer, validator, proofreader

**Flag**:
A learner telling Claudio that something in a lesson sounds wrong; a flagged lesson is withdrawn and replaced.
_Avoid_: report, complaint

**Buffer**:
The lessons already written and passed ahead of the furthest learner's position, kept at about 30.
_Avoid_: queue, backlog
