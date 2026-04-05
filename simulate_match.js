const axios = require("axios");

const MATCH_ID = 1;
const MAX_MINUTE = 90;
const GOAL_CHANCE_PER_MIN = 0.08; // 8% chance per minute

async function getPlayers() {
  const res = await axios.get("http://localhost:3000/api/player");
  return res.data;
}

async function placeBet(playerId, predictedMinute, stake) {
  await axios.post("http://localhost:3000/api/place-bet", {
    player_id: playerId,
    match_id: MATCH_ID,
    predicted_minute: predictedMinute,
    stake: stake
  });
}

async function goalEvent(actualMinute) {
  const res = await axios.post("http://localhost:3000/api/goal-scored", {
    match_id: MATCH_ID,
    minute: actualMinute
  });

  console.log("\n⚽ GOAL EVENT at minute", actualMinute);
  console.table(res.data); // payouts and winners
}

async function simulateFullMatch() {
  console.log("\n--- FULL MATCH SIMULATION START ---\n");

  const players = await getPlayers();

  // Place random bets for all players
  console.log("Players placing bets:");
  for (let p of players) {
    const predictedMinute = Math.floor(Math.random() * MAX_MINUTE) + 1;
    const stake = Math.floor(Math.random() * 100) + 50;

    console.log(`Player ${p.id} (${p.name}) bets ${stake} on minute ${predictedMinute}`);
    await placeBet(p.id, predictedMinute, stake);
  }

  console.log("\nStarting match simulation for 90 minutes...\n");

  for (let minute = 1; minute <= MAX_MINUTE; minute++) {
    // small chance for a goal each minute
    if (Math.random() < GOAL_CHANCE_PER_MIN) {
      await goalEvent(minute);
    }

    // Optional: wait a tiny bit to simulate real-time progress
    await new Promise(resolve => setTimeout(resolve, 100)); // 100ms per minute for simulation speed
  }

  console.log("\n--- FULL MATCH SIMULATION END ---\n");
}

simulateFullMatch();