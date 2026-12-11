# Claudio

A personal Italian teacher that lives inside Claude: learners talk to it by speaking or writing, and it runs a daily lesson toward the 2,000 most common Italian words.

## People

**Learner**:
One person in the small invited group who studies with Claudio and has their own progress.
_Avoid_: user, student, player

**Maintainer**:
The person who runs Claudio and reviews every lesson and change before it goes live.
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
