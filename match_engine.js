// ===============================
// match_engine.js (with betting windows)
// ===============================

const db = require("./db");
let minute = 0;
let matchState = "PRE_MATCH";
let events = [];
let currentGoalNumber = 1;

// Operator commission
const OPERATOR_FEE = 0.25;

// Betting windows
let preMatchOpen = true;
let firstHalfOpen = false;
let halfTimeWindowOpen = false;
let secondHalfOpen = false;
let extraTimeOpen = false;

// Match settings
let matchId = 1;       // Default match id
let isCupMatch = false; // Set true for cup matches with extra time

// ===============================
// START MATCH CLOCK
// ===============================
function startMatch(cupMatch = false) {
    minute = 0;
    matchState = "PRE_MATCH";
    events = [];
    currentGoalNumber = 1;
    preMatchOpen = true;
    firstHalfOpen = false;
    halfTimeWindowOpen = false;
    secondHalfOpen = false;
    extraTimeOpen = false;
    isCupMatch = cupMatch;

    console.log("Match starting...");

    const clockInterval = setInterval(() => {
        minute++;

        // Update match state & windows
        if (minute === 0) {
            preMatchOpen = false;
            firstHalfOpen = true;
            matchState = "FIRST_HALF";
        }
        if (minute === 45) {
            firstHalfOpen = false;
            halfTimeWindowOpen = true;
            matchState = "HALF_TIME";
            console.log("=== HALF TIME ===");
        }
        if (minute === 46) {
            halfTimeWindowOpen = false;
            secondHalfOpen = true;
            matchState = "SECOND_HALF";
            console.log("=== SECOND HALF START ===");
        }

        // Extra time logic for cup matches
        if (minute === 91 && isCupMatch) {
            secondHalfOpen = false;
            extraTimeOpen = true;
            console.log("=== EXTRA TIME WINDOW OPEN ===");
        }

        // Match end logic
        if (minute > 120 || (minute >= 90 && !isCupMatch)) {
            secondHalfOpen = false;
            extraTimeOpen = false;
            matchState = "FULL_TIME";
            clearInterval(clockInterval);
            console.log("=== FULL TIME ===");
        }

        // Generate goal event
        const event = generateEvent();
        if (event) {
            events.push({ minute, text: event });
            if (event.includes("GOAL")) {
                settleGoalRound(currentGoalNumber);
                currentGoalNumber++;
            }
            console.log(`⚽ Minute ${minute}: ${event}`);
        }

    }, 1000); // 1 second = 1 minute
}

// ===============================
// RANDOM EVENT GENERATOR
// ===============================
function generateEvent() {
    if (Math.random() < 0.1) {
        const team = Math.random() < 0.5 ? "Arsenal" : "Liverpool";
        return `GOAL! ${team} score in the ${minute} minute!`;
    }
    return null;
}

// ===============================
// GETTERS
// ===============================
function getMinute() {
    return minute;
}
function getMatchState() {
    return matchState;
}
function getEvents() {
    return events;
}
function getBettingWindows() {
    return {
        preMatchOpen,
        firstHalfOpen,
        halfTimeWindowOpen,
        secondHalfOpen,
        extraTimeOpen
    };
}

// ===============================
// SETTLE GOAL ROUND
// ===============================
function settleGoalRound(goalNumber) {
    console.log(`Settling Goal Round ${goalNumber}...`);

    db.all(
        `SELECT * FROM bets WHERE predicted_minute = ? AND match_id = ?`,
        [goalNumber, matchId],
        (err, rows) => {
            if (err) return console.error(err);
            if (!rows.length) {
                console.log(`No winning bets for goal ${goalNumber}. Pool will roll over.`);
                return;
            }

            const totalPool = rows.reduce((sum, bet) => sum + bet.stake, 0);
            const operatorTake = totalPool * OPERATOR_FEE;
            const remainingPool = totalPool - operatorTake;
            const perWinner = remainingPool / rows.length;

            rows.forEach((bet) => {
                db.run(
                    `UPDATE players SET balance = balance + ? WHERE id = ?`,
                    [perWinner, bet.player_id],
                    (err2) => { if (err2) console.error(err2); }
                );
            });

            console.log(
                `Goal ${goalNumber}: Total Pool R${totalPool}, Operator R${operatorTake}, Winners ${rows.length}, Each Wins R${perWinner}`
            );
        }
    );
}

// ===============================
// EXPORTS
// ===============================
module.exports = {
    startMatch,
    getMinute,
    getMatchState,
    getEvents,
    getBettingWindows,
    settleGoalRound
};