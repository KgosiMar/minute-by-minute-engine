// ===============================
// Minute-by-Minute™ API Backend
// Clean & Working Version
// ===============================

const express = require("express");
const cors = require("cors");
const path = require("path");

const matchEngine = require("./match_engine");

const sqlite3 = require("sqlite3").verbose();

const app = express();
const PORT = 3000;

app.get("/", (req, res) => {
    res.send("Minute-by-Minute Engine API is running");
});

let matchState = "PRE_MATCH";
// ===============================
// MATCH CLOCK ENGINE
// ===============================

const matchClocks = {};

function startMatchClock(matchId){

    if(matchClocks[matchId]) return;

    let minute = 1;

    matchClocks[matchId] = setInterval(() => {

        minute++;

        if(minute > 90){
            clearInterval(matchClocks[matchId]);
            console.log("Match finished:", matchId);
            return;
        }

        console.log("Match", matchId, "Minute", minute);

    }, 10000); // 10 seconds per minute

}
app.use(cors());
app.use(express.json());
app.use(express.static(__dirname));
// ===============================
// Debugging - Log incoming requests
// ===============================
app.use((req, res, next) => {
    console.log("Incoming request:", req.method, req.url);
    next();
});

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

// ===============================
// Tables Creation
// ===============================

db.run(`
CREATE TABLE IF NOT EXISTS matches (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    home_team TEXT,
    away_team TEXT,
    current_goal INTEGER DEFAULT 0,
    max_goals INTEGER DEFAULT 10
)
`);

db.run(`
CREATE TABLE IF NOT EXISTS players (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  username TEXT,
  balance REAL DEFAULT 1000
)
`);

db.run(`
CREATE TABLE IF NOT EXISTS bets (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  player_id INTEGER,
  match_id INTEGER,
  goal_number INTEGER,
  predicted_minute INTEGER,
  stake REAL,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
)
`);

// ===============================
// Goal Settlement Logic
// ===============================
function settleGoalBets(matchId, goalNumber, goalMinute) {
    const sql = `
        SELECT * FROM bets
        WHERE match_id = ?
        AND goal_number = ?
    `;

    db.all(sql, [matchId, goalNumber], (err, bets) => {
        if (err) {
            console.error("Error fetching bets:", err);
            return;
        }

        if (bets.length === 0) {
            console.log("No bets placed for this goal.");
            return;
        }

        const totalPool = bets.reduce((sum, bet) => sum + bet.stake, 0);

        // Winners: predicted minute within ±1 of actual goalMinute
        const winners = bets.filter(bet =>
            Math.abs(bet.predicted_minute - goalMinute) <= 1
        );

        if (winners.length === 0) {
            console.log(`No winners this round for Match ${matchId} Goal ${goalNumber} at minute ${goalMinute}.`);
            return;
        }

        // Sum of all winning stakes
        const winnerStakeTotal = winners.reduce((sum, bet) => sum + bet.stake, 0);

        winners.forEach(winner => {
            // Each winner gets their proportion of the total pool
            const payout = (winner.stake / winnerStakeTotal) * totalPool;

            db.run(
                `UPDATE players
                 SET balance = balance + ?
                 WHERE id = ?`,
                [payout, winner.player_id],
                (err) => {
                    if (err) console.error("Failed to update player balance:", err);
                }
            );

            console.log(`Player ${winner.player_id} wins R${payout.toFixed(2)} for Match ${matchId} Goal ${goalNumber}`);
        });

        console.log(`Goal round settled for Match ${matchId} Goal ${goalNumber} at minute ${goalMinute}.`);
    });
}
// ===============================
// Commentary Generator
// ===============================
function generateCommentary() {

    const isHome = Math.random() > 0.5;
    const minute = Math.floor(Math.random() * 90) + 1;

    const commentary = isHome
        ? `GOAL! Arsenal score in the ${minute} minute!`
        : `GOAL! Liverpool score in the ${minute} minute!`;

    return {
        text: commentary,
        minute: minute,
        home_goal: isHome
    };
}

// ===============================
// SSE Live Broadcasting
// ===============================
const clients = [];

function broadcastLiveEvent(event) {

    clients.forEach(client => {
        try {
            client.write(`data: ${JSON.stringify(event)}\n\n`);
        } catch (err) {
            console.error("Broadcast error", err);
        }
    });

}

// ===============================
// GET MATCHES
// ===============================
app.get('/api/matches', (req, res) => {

    db.all(`SELECT * FROM matches`, [], (err, rows) => {

        if (err) {
            console.error(err);
            return res.status(500).json({error: err.message});
        }
    
        rows.forEach(match => {
            startMatchClock(match.id);
        });
        
        res.json(rows);

    });

});

// ===============================
// LIVE EVENT STREAM
// ===============================
app.get("/api/live", (req, res) => {

    res.setHeader("Content-Type", "text/event-stream");
    res.setHeader("Cache-Control", "no-cache");
    res.setHeader("Connection", "keep-alive");

    clients.push(res);

    req.on("close", () => {
        const index = clients.indexOf(res);
        if (index !== -1) clients.splice(index, 1);
    });

});

// ===============================
// GOAL EVENT
// ===============================
app.post("/api/goal-scored", (req, res) => {

    const { match_id } = req.body;

    db.get("SELECT * FROM matches WHERE id = ?", [match_id], (err, match) => {

        if (!match) {
            return res.status(404).json({error:"Match not found"});
        }

        const newGoal = match.current_goal + 1;

        db.run(
            "UPDATE matches SET current_goal = ? WHERE id = ?",
            [newGoal, match_id],
            function(err){

                if(err){
                    return res.status(500).json({error:"Goal update failed"});
                }

                const commentary = generateCommentary();

                settleGoalBets(match_id, newGoal, commentary.minute);

                broadcastLiveEvent({
                    match_id: match_id,
                    commentary: commentary.text,
                    minute: commentary.minute,
                    home_goal: commentary.home_goal,
                    current_goal: newGoal
                });

                res.json({
                    success:true,
                    commentary: commentary.text
                });

            }
        );

    });

});

// ===============================
// PLACE BET
// ===============================
app.post('/api/place-bet', (req, res) => {
    if (matchState === "LIVE_FIRST_HALF" || matchState === "LIVE_SECOND_HALF") {
        return res.json({
            success: false,
            message: "Betting closed during live play"
        });
    }    
    const { player_id, match_id, predicted_minute, stake } = req.body;

    if (!player_id || !match_id || !predicted_minute || !stake) {
        return res.status(400).json({error:"Missing fields"});
    }

    db.get(`SELECT balance FROM players WHERE id = ?`, [player_id], (err, player) => {

        if(!player){
            return res.status(404).json({error:"Player not found"});
        }

        if(player.balance < stake){
            return res.status(400).json({error:"Insufficient balance"});
        }
        if(
            matchEngine.getMatchState() === "LIVE_FIRST_HALF" ||
            matchEngine.getMatchState() === "LIVE_SECOND_HALF"
        ){
            return res.json({
                success:false,
                message:"Betting closed during live play"
            });
        }

        // deduct stake
        db.run(`UPDATE players SET balance = balance - ? WHERE id = ?`,
        [stake, player_id]);

        // determine next goal automatically
        db.get(
            `SELECT current_goal FROM matches WHERE id = ?`,
            [match_id],
            (err, match) => {

                const goal_number = match.current_goal + 1;

                db.run(
                    `INSERT INTO bets
                    (player_id, match_id, goal_number, predicted_minute, stake)
                    VALUES (?, ?, ?, ?, ?)`,
                    [player_id, match_id, goal_number, predicted_minute, stake],
                    function(err){

                        if(err){
                            return res.status(500).json({error:err.message});
                        }

                        res.json({
                            success:true,
                            bet_id:this.lastID,
                            goal_number:goal_number
                        });

                    }
                );

            }
        );

    });

});

// ===============================
// PLAYER WALLET
// ===============================
app.get("/api/player/:id", (req, res) => {

    const id = req.params.id;

    db.get(`SELECT id, username, balance FROM players WHERE id = ?`,
    [id],
    (err, player) => {

        if(!player){
            return res.status(404).json({error:"Player not found"});
        }

        res.json(player);

    });

});

// ===============================
// BETTING POOL
// ===============================
app.get("/api/pool/:match_id/:goal_number", (req, res) => {

    const { match_id, goal_number } = req.params;

    db.get(
        `SELECT SUM(stake) as pool FROM bets
        WHERE match_id = ?
        AND goal_number = ?`,
        [match_id, goal_number],
        (err, result) => {

            res.json({
                pool: result.pool || 0
            });

        }
    );

});

// ===============================
// RESET PLAYER BALANCE
// ===============================
app.patch("/api/player/:id", (req, res) => {

    const id = req.params.id;
    const { balance } = req.body;

    db.run(
        "UPDATE players SET balance = ? WHERE id = ?",
        [balance, id],
        function(err){

            if(err){
                return res.status(500).json({error:err.message});
            }

            res.json({
                success:true,
                new_balance:balance
            });

        }
    );

});
// ===============================
// Automatic Match Engine with Max Goals
// ===============================
// ===============================
// Automatic Match Engine with Wallet Reset and Max Minute
// ===============================
function startMatchSimulation() {
    const MAX_MINUTE = 90;  // Stop simulation after 90 minutes

    // Reset all player balances to 1000 before starting
    db.run("UPDATE players SET balance = 1000", (err) => {
        if (err) console.error("Failed to reset player balances:", err);
        else console.log("All player balances reset to R1000");
    });

    db.all("SELECT * FROM matches", [], (err, matches) => {
        if (err) {
            console.error("Error fetching matches for simulation:", err);
            return;
        }

        matches.forEach(match => {
            match.current_goal_minute = 0;

            const matchInterval = setInterval(() => {
                // Stop simulation if max goals reached
                if (match.current_goal >= match.max_goals) {
                    console.log(`Match ${match.id} reached max goals (${match.max_goals}). Stopping simulation.`);
                    clearInterval(matchInterval);
                    return;
                }

                // Increment match minute
                match.current_goal_minute++;
                const currentMinute = match.current_goal_minute;

                // Stop if max minute reached
                if (currentMinute > MAX_MINUTE) {
                    console.log(`Match ${match.id} reached MAX MINUTE (${MAX_MINUTE}). Stopping simulation.`);
                    clearInterval(matchInterval);
                    return;
                }

                console.log(`Match ${match.id} Minute ${currentMinute}`);

                // Goal probability: 10-15% per minute
                const goalHappens = Math.random() < 0.12;

                if (goalHappens) {
                    const newGoalNumber = match.current_goal + 1;

                    db.run(
                        "UPDATE matches SET current_goal = ? WHERE id = ?",
                        [newGoalNumber, match.id],
                        function(err) {
                            if (err) return console.error("Goal update failed:", err);

                            const goalMinute = currentMinute;

                            // Settle bets for this goal
                            settleGoalBets(match.id, newGoalNumber, goalMinute);

                            // Generate commentary
                            const commentaryObj = generateCommentary(match.id);

                            // Broadcast live event
                            broadcastLiveEvent({
                                match_id: match.id,
                                commentary: commentaryObj.text,
                                home_goal: commentaryObj.home_goal
                            });

                            console.log(`Match ${match.id} Minute ${goalMinute} → GOAL!`);
                        }
                    );
                }

            }, 1000); // 1 second = 1 simulated minute
        });
    });
}

// Start automatic match simulation
startMatchSimulation();

app.post("/api/start-match", (req,res)=>{

    matchEngine.startMatch();

    res.json({status:"match started"});

});

app.get("/api/player", (req, res) => {
    const db = new sqlite3.Database("./database.sqlite");

    db.all("SELECT * FROM players", [], (err, rows) => {
        if (err) {
            return res.status(500).json({ error: err.message });
        }
        res.json(rows);
    });

    db.close();
});
// Start a single match
app.post("/api/start-match", (req, res) => {
    matchEngine.startMatch();
    res.json({ status: "match started" });
});

// Get all players
app.get("/api/player", (req, res) => {
    const db = new sqlite3.Database("./database.sqlite");
    db.all("SELECT * FROM players", [], (err, rows) => {
        if (err) {
            return res.status(500).json({ error: err.message });
        }
        res.json(rows);
    });
    db.close();
});

// Server-Sent Events for live updates
app.get("/api/live", (req, res) => {
    res.setHeader("Content-Type", "text/event-stream");
    res.setHeader("Cache-Control", "no-cache");
    res.setHeader("Connection", "keep-alive");

    const sendUpdate = (data) => {
        res.write(`data: ${JSON.stringify(data)}\n\n`);
    };

    // Send match state every second
    const interval = setInterval(() => {
        const db = new sqlite3.Database("./database.sqlite");
        db.all("SELECT * FROM matches", [], (err, matches) => {
            if (!err) sendUpdate({ matches });
        });
        db.all("SELECT * FROM players", [], (err, players) => {
            if (!err) sendUpdate({ players });
        });
        db.all("SELECT match_id, predicted_minute, SUM(stake) as pool_total FROM bets GROUP BY match_id, predicted_minute", [], (err, pools) => {
            if (!err) sendUpdate({ pools });
        });
        db.close();
    }, 1000);

    req.on("close", () => clearInterval(interval));
});

app.get("/api/match-status", (req, res) => {

    res.json({
        minute: matchEngine.getMinute(),
        state: matchEngine.getMatchState()
    });

});

// ===============================
// GET CURRENT MATCH STATUS (for live view)
// ===============================
app.get("/api/match-status", (req, res) => {
    res.json({
        minute: matchEngine.getMinute(),
        state: matchEngine.getMatchState(),
        events: matchEngine.getEvents(),
        bettingWindows: matchEngine.getBettingWindows()
    });
});

app.get("/api/player/:id", (req, res) => {
    const playerId = req.params.id;
    db.get("SELECT * FROM players WHERE id = ?", [playerId], (err, row) => {
        if (err) return res.status(500).json({error: err.message});
        res.json(row);
    });
});

// ===============================
// START SERVER
// ===============================
app.listen(PORT, () => {
    console.log(`API running on http://localhost:${PORT}`);
});