-- The board's four tables. npm run db:reset builds them from this file.
CREATE TABLE users (id INTEGER PRIMARY KEY, username TEXT NOT NULL UNIQUE, password_hash TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'member', created_at INTEGER NOT NULL);
CREATE TABLE sessions (token TEXT PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id), created_at INTEGER NOT NULL);
CREATE TABLE posts (id INTEGER PRIMARY KEY, title TEXT NOT NULL, body TEXT NOT NULL, category TEXT NOT NULL, tag TEXT,  -- posts
  helped INTEGER NOT NULL DEFAULT 0, status TEXT NOT NULL DEFAULT 'shown', author_id INTEGER REFERENCES users(id), author_name TEXT, created_at INTEGER NOT NULL DEFAULT (unixepoch('subsec') * 1000));  -- posts
CREATE TABLE post_vectors (post_id INTEGER PRIMARY KEY REFERENCES posts(id) ON DELETE CASCADE, vector TEXT NOT NULL);
CREATE INDEX posts_author ON posts(author_id);
