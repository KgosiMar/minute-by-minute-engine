// ===============================
// Minute-by-Minute API Backend
// Clean Version - No Duplicates
// ===============================

const express = require("express");
const cors = require("cors");
const sqlite3 = require("sqlite3").verbose();

const app = express();
const PORT = 3000;

app.use(cors());
app.use(express.json());

// ===============================
// Database Connection
// ===============================

const db = new sqlite3.Database("./db/database.sqlite", (err) => {
    if (err) {
        console.error("Database connection error:", err.message);
    } else {
        console.log("Connected to SQLite database");
    }
});

// Create operators table if not exists
db.run(`
CREATE TABLE IF NOT EXISTS operators (
    operatorId TEXT PRIMARY KEY,
    name TEXT,
    apiKey TEXT
)
`);
// ===============================
// Goal Tracking Functions
// ===============================

function updateGoal(matchId) {
    db.run(`
    UPDATE matches
    SET current_goal = current_goal + 1
    WHERE id = ?
    `, [matchId], function(err) {
        if (err) {
            console.error("Goal update error:", err.message);
            return;
        }
        console.log("Goal recorded for match", matchId);
    });
}

function checkGoalLimit(matchId){
    db.get(`
    SELECT current_goal, max_goals
    FROM matches
    WHERE id = ?
    `,[matchId], (err, match)=>{
        if(err){
            console.error(err);
            return;
        }
        if(match.current_goal >= match.max_goals){
            console.log("Maximum goals reached. Betting closed.");
        } else {
            console.log("Next goal market open:", match.current_goal + 1);
        }
    });
}

// ===============================
// Goal Event API
// ===============================

app.post("/goal-scored", (req, res) => {
    const { match_id } = req.body;

    updateGoal(match_id);
    checkGoalLimit(match_id);

    res.json({
        message: "Goal recorded"
    });
});
// ===============================
// Live Event Streaming (SSE)
// ===============================

const clients = [];

app.get("/api/live", (req, res) => {
    res.setHeader("Content-Type", "text/event-stream");
    res.setHeader("Cache-Control", "no-cache");
    res.setHeader("Connection", "keep-alive");

    clients.push(res);

    req.on("close", () => {
        const index = clients.indexOf(res);
        if (index !== -1) {
            clients.splice(index, 1);
        }
    });
});

// Function to broadcast events
function broadcastEvent(event) {
    clients.forEach(client => {
        client.write(`data: ${JSON.stringify(event)}\n\n`);
    });
}

// ===============================
// Test Routes
// ===============================

// Root route
app.get("/", (req, res) => {
    res.send("Minute-by-Minute API Running");
});

// Test event route (simulate goal or card)
app.post("/api/test-event", (req, res) => {
    const { matchId, type, minute } = req.body;

    const event = {
        matchId: matchId || "MATCH1",
        type: type || "GOAL",
        minute: minute || 1
    };

    broadcastEvent(event);

    res.json({
        message: "Event broadcasted successfully",
        event
    });
});

// ===============================
// Start Server
// ===============================
// ===============================
// API ROUTES
// ===============================


// Create Match
app.post("/api/create-match", (req, res) => {

    const { matchId, homeTeam, awayTeam, kickoff } = req.body;

    db.run(
        `INSERT INTO matches (matchId, homeTeam, awayTeam, kickoff, status)
         VALUES (?, ?, ?, ?, 'OPEN')`,
        [matchId, homeTeam, awayTeam, kickoff],
        function(err) {

            if (err) {
                return res.status(500).json({ error: err.message });
            }

            res.json({
                message: "Match created",
                matchId
            });

        }
    );
});


// Place Bet
app.post("/api/place-bet", (req, res) => {

    const { matchId, playerId, goalRound, minute, stake } = req.body;

    db.run(
        `INSERT INTO bets (matchId, playerId, goalRound, minute, stake)
         VALUES (?, ?, ?, ?, ?)`,
        [matchId, playerId, goalRound, minute, stake],
        function(err) {

            if (err) {
                return res.status(500).json({ error: err.message });
            }

            res.json({
                message: "Bet placed",
                betId: this.lastID
            });

        }
    );
});
// ===============================
// GAME API ROUTES
// ===============================

// Create Match
app.post("/api/create-match", (req, res) => {

    const { matchId, homeTeam, awayTeam, kickoff } = req.body;

    db.run(
        `INSERT INTO matches (matchId, homeTeam, awayTeam, kickoff, status)
         VALUES (?, ?, ?, ?, 'OPEN')`,
        [matchId, homeTeam, awayTeam, kickoff],
        function(err) {

            if (err) {
                return res.status(500).json({ error: err.message });
            }

            res.json({
                message: "Match created",
                matchId
            });

        }
    );
});


// Place Bet
app.post("/api/place-bet", (req, res) => {

    const { matchId, playerId, goalRound, minute, stake } = req.body;

    db.run(
        `INSERT INTO bets (matchId, playerId, goalRound, minute, stake)
         VALUES (?, ?, ?, ?, ?)`,
        [matchId, playerId, goalRound, minute, stake],
        function(err) {

            if (err) {
                return res.status(500).json({ error: err.message });
            }

            res.json({
                message: "Bet placed",
                betId: this.lastID
            });

        }
    );
});
// ===============================
// GOAL SETTLEMENT ENGINE
// ===============================

app.post("/api/settle-goal", (req, res) => {

    const { matchId, goalRound, goalMinute } = req.body;

    // Get all bets for this round
    db.all(
        `SELECT * FROM bets WHERE matchId=? AND goalRound=?`,
        [matchId, goalRound],
        (err, bets) => {

            if (err) {
                return res.status(500).json({ error: err.message });
            }

            if (bets.length === 0) {
                return res.json({ message: "No bets for this round" });
            }

            let totalPool = 0;

            bets.forEach(b => {
                totalPool += b.stake;
            });

            // operator fee
            const operatorFee = totalPool * 0.20;

            const payoutPool = totalPool - operatorFee;

            const winners = bets.filter(b => b.minute === goalMinute);

            if (winners.length === 0) {

                return res.json({
                    message: "No winners",
                    pool: payoutPool
                });

            }

            const payoutPerWinner = payoutPool / winners.length;

            res.json({
                goalMinute,
                totalPool,
                operatorFee,
                payoutPool,
                winners: winners.length,
                payoutPerWinner
            });

        }
    );

});
// ===============================
// POOL MONITOR
// ===============================

app.get("/api/pools/:matchId/:goalRound", (req, res) => {

    const { matchId, goalRound } = req.params;

    db.all(
        `SELECT minute, SUM(stake) as totalStake, COUNT(*) as bets
         FROM bets
         WHERE matchId=? AND goalRound=?
         GROUP BY minute
         ORDER BY minute`,
        [matchId, goalRound],
        (err, rows) => {

            if (err) {
                return res.status(500).json({ error: err.message });
            }

            let totalPool = 0;

            rows.forEach(r => {
                totalPool += r.totalStake;
            });

            res.json({
                matchId,
                goalRound,
                totalPool,
                minutes: rows
            });

        }
    );

});
// ===============================
// MATCH DASHBOARD
// ===============================

app.get("/api/match-dashboard/:matchId", (req, res) => {

    const { matchId } = req.params;

    db.all(
        `SELECT playerId, stake FROM bets WHERE matchId=?`,
        [matchId],
        (err, rows) => {

            if (err) {
                return res.status(500).json({ error: err.message });
            }

            let totalPool = 0;
            let players = new Set();

            rows.forEach(r => {
                totalPool += r.stake;
                players.add(r.playerId);
            });

            const operatorRevenue = totalPool * 0.20;

            res.json({
                matchId,
                totalBets: rows.length,
                uniquePlayers: players.size,
                totalPool,
                operatorRevenue
            });

        }
    );

});
app.listen(PORT, () => {
    console.log(`API running on http://localhost:${PORT}`);
});
