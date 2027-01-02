-- How often the ways to download and a few links are pressed: one number for each day, button and
-- country. Nothing tells who pressed, and nothing could be put together to tell it.
CREATE TABLE presses (
  day TEXT NOT NULL,
  what TEXT NOT NULL,
  country TEXT NOT NULL,
  count INTEGER NOT NULL,
  PRIMARY KEY (day, what, country)
) WITHOUT ROWID;
