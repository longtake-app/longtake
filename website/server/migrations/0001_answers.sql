-- One voice for each person and text: what they think it should say. Whoever says that it is right
-- as it is gives the same words back. `voter` is a random number that the browser keeps.
CREATE TABLE answers (
  language TEXT NOT NULL,
  name TEXT NOT NULL,
  voter TEXT NOT NULL,
  text TEXT NOT NULL,
  credit TEXT,
  answered_at INTEGER NOT NULL,
  PRIMARY KEY (language, name, voter)
) WITHOUT ROWID;

-- What the maintainer does not take is not shown to others again.
CREATE TABLE declined (
  language TEXT NOT NULL,
  name TEXT NOT NULL,
  text TEXT NOT NULL,
  PRIMARY KEY (language, name, text)
) WITHOUT ROWID;

-- What the maintainer reads (`npm run translations`): the same words from several people are one
-- suggestion, and the name for the credits is that of whoever had the idea first.
CREATE VIEW suggested AS
SELECT language, name, text, COUNT(*) AS agree,
  (SELECT credit FROM answers AS first WHERE first.language = given.language
    AND first.name = given.name AND first.text = given.text
    ORDER BY answered_at LIMIT 1) AS credit
FROM answers AS given
WHERE NOT EXISTS (SELECT 1 FROM declined WHERE declined.language = given.language
  AND declined.name = given.name AND declined.text = given.text)
GROUP BY language, name, text;
