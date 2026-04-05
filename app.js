// Minute-by-Minute MVP Simulation - Full Expanded Engine

// -------------------------
// 1. Operators Setup
// -------------------------
const operators = [
    { operatorId: "OP001", name: "OperatorA" },
    { operatorId: "OP002", name: "OperatorB" }
];

// -------------------------
// 2. Match Setup
// -------------------------
const match = {
    matchId: "MATCH001",
    homeTeam: "Team A",
    awayTeam: "Team B",
    totalMinutes: 90,
    extraTimeMinutes: 30,
    halftimeMinute: 45
};

// -------------------------
// 3. Pools Setup
// -------------------------
let pools = {};

// Create pools for each operator
operators.forEach(op => {
    pools[op.operatorId] = {
        goalPool: {},
        yellowCardPool: {},
        redCardPool: {},
        extraTimeGoalPool: {},
    };

    // 90 minutes pools
    for (let i = 1; i <= match.totalMinutes; i++) {
        pools[op.operatorId].goalPool[i] = { prize: 45000 - (i-1)*500, bets: [] }; // R45k declining
        pools[op.operatorId].yellowCardPool[i] = { prize: 4000, bets: [] }; // R4k fixed
        pools[op.operatorId].redCardPool[i] = { prize: 8000, bets: [] };    // R8k fixed
    }

    // Extra time pools (1-30)
    for (let i = 1; i <= match.extraTimeMinutes; i++) {
        pools[op.operatorId].extraTimeGoalPool[i] = { prize: 30000 - (i-1)*1000, bets: [] }; // R30k declining
    }
});

// -------------------------
// 4. Place a Bet
// -------------------------
function placeBet(operatorId, type, minute, playerId, stake = 2) {
    let pool;
    const opPools = pools[operatorId];

    if (!opPools) {
        console.log("Invalid operator!");
        return;
    }

    if (type === "goal") {
        pool = minute <= match.totalMinutes ? opPools.goalPool[minute] : opPools.extraTimeGoalPool[minute - match.totalMinutes];
    } else if (type === "yellow") pool = opPools.yellowCardPool[minute];
    else if (type === "red") pool = opPools.redCardPool[minute];
    else {
        console.log("Invalid bet type!");
        return;
    }

    pool.bets.push({ playerId, stake });
    console.log(`${playerId} placed R${stake} on ${type} at minute ${minute} with ${operatorId}`);
}

// -------------------------
// 5. Trigger Event & Settlement
// -------------------------
function triggerEvent(operatorId, type, minute) {
    const opPools = pools[operatorId];
    if (!opPools) { console.log("Invalid operator!"); return; }

    let pool;
    if (type === "goal") pool = minute <= match.totalMinutes ? opPools.goalPool[minute] : opPools.extraTimeGoalPool[minute - match.totalMinutes];
    else if (type === "yellow") pool = opPools.yellowCardPool[minute];
    else if (type === "red") pool = opPools.redCardPool[minute];
    else { console.log("Invalid event type!"); return; }

    if(pool.bets.length === 0) {
        console.log(`No bets on ${type} at minute ${minute} for ${operatorId}. Prize R${pool.prize}`);
        return;
    }

    const totalStakes = pool.bets.reduce((sum, b) => sum + b.stake, 0);
    pool.bets.forEach(bet => {
        const payout = (bet.stake / totalStakes) * pool.prize;
        console.log(`${bet.playerId} wins R${payout.toFixed(2)} for ${type} at minute ${minute} with ${operatorId}`);
    });
}

// -------------------------
// 6. Timer Simulation (match clock)
// -------------------------
function startMatchTimer() {
    let currentMinute = 0;

    const interval = setInterval(() => {
        currentMinute++;
        console.log(`--- Match Minute: ${currentMinute} ---`);

        if (currentMinute === match.halftimeMinute) {
            console.log("=== HALF-TIME === Bets for 2nd half open now ===");
        }

        if (currentMinute >= match.totalMinutes + match.extraTimeMinutes) {
            console.log("=== MATCH ENDED ===");
            clearInterval(interval);
        }
    }, 1000); // 1 second = 1 minute simulation
}

// -------------------------
// 7. Example Bets
// -------------------------
placeBet("OP001", "goal", 10, "Player1");
placeBet("OP001", "goal", 10, "Player2");
placeBet("OP001", "yellow", 24, "Player3");
placeBet("OP001", "red", 24, "Player4");
placeBet("OP001", "goal", 95, "Player5"); // Extra time

placeBet("OP002", "goal", 5, "PlayerA");
placeBet("OP002", "yellow", 20, "PlayerB");

// -------------------------
// 8. Trigger Example Events
// -------------------------
console.log("\n--- MATCH EVENTS ---\n");

triggerEvent("OP001", "goal", 10);
triggerEvent("OP001", "yellow", 24);
triggerEvent("OP001", "red", 24);
triggerEvent("OP001", "goal", 95); // Extra time

triggerEvent("OP002", "goal", 5);
triggerEvent("OP002", "yellow", 20);

// -------------------------
// 9. Start Timer Simulation
// -------------------------
startMatchTimer();

// Match state storage
let matchState = {
    minute: 0,
    home: "Arsenal",
    away: "Liverpool",
    homeScore: 0,
    awayScore: 0,
    pool: 6500
}

// API for live_view
app.get('/api/match-status', (req, res) => {
    res.json(matchState)
})

const matchEngine = require('./match_engine')

setInterval(() => {

    const update = matchEngine.nextMinute()

    matchState.minute = update.minute
    matchState.homeScore = update.homeScore
    matchState.awayScore = update.awayScore

}, 5000) // every 5 seconds