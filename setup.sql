-- Drop tables if they exist (safe to rerun)
DROP TABLE IF EXISTS players;
DROP TABLE IF EXISTS bets;
DROP TABLE IF EXISTS matches;

-- Players table
CREATE TABLE players (
    id INTEGER PRIMARY KEY,
    name TEXT,
    balance REAL
);

-- Bets table
CREATE TABLE bets (
    id INTEGER PRIMARY KEY,
    player_id INTEGER,
    match_id INTEGER,
    predicted_minute INTEGER,
    stake REAL
);

-- Matches table
CREATE TABLE matches (
    id INTEGER PRIMARY KEY,
    home TEXT,
    away TEXT,
    minute INTEGER
);

-- Insert test players
INSERT INTO players (name, balance) VALUES ('Alice', 1000);
INSERT INTO players (name, balance) VALUES ('Bob', 1000);
INSERT INTO players (name, balance) VALUES ('Charlie', 1000);

-- Insert test match
INSERT INTO matches (home, away, minute) VALUES ('Team A', 'Team B', 0);