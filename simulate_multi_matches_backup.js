const axios = require("axios");

const MATCH_IDS = [1, 2]; // add more match IDs if needed
const MAX_MINUTE = 90;
const GOAL_CHANCE_PER_MIN = 0.08; // 8% chance per minute per match

async function getPlayers() {
  const res = await axios.get("http://localhost:3000/api/player");
  return res.data;
}

async function placeBet(playerId, matchId, predictedMinute, stake) {
  await axios.post("http://localhost:3000/api/place-bet", {
    player_id: playerId,
    match_id: matchId,
    predicted_minute: predictedMinute,
    stake: stake
  });
}

async function goalEvent(matchId, actualMinute) {
  const res = await axios.post("http://localhost:3000/api/goal-scored", {
    match_id: matchId,
    minute: actualMinute
  });

  console.log(`\n⚽ MATCH ${matchId} GOAL at minute ${actualMinute}`);
  console.table(res.data); // payouts and winners
}

async function simulateMatch(matchId) {
  const players = await getPlayers();

  console.log(`\n--- Starting bets for Match ${matchId} ---`);

  for (let p of players) {
    const predictedMinute = Math.floor(Math.random() * MAX_MINUTE) + 1;
    const stake = Math.floor(Math.random() * 100) + 50;
    console.log(`Player ${p.id} (${p.name}) bets ${stake} on minute ${predictedMinute} for Match ${matchId}`);
    await placeBet(p.id, matchId, predictedMinute, stake);
  }

  console.log(`\n--- Simulating Match ${matchId} ---\n`);

  for (let minute = 1; minute <= MAX_MINUTE; minute++) {
    if (Math.random() < GOAL_CHANCE_PER_MIN) {
      await goalEvent(matchId, minute);
    }
    await new Promise(resolve => setTimeout(resolve, 50)); // speed up simulation
  }

  console.log(`\n--- Match ${matchId} Ended ---\n`);
}

async function simulateAllMatches() {
  // run all matches in parallel
  await Promise.all(MATCH_IDS.map(id => simulateMatch(id)));
  console.log("\n=== ALL MATCHES SIMULATION COMPLETE ===\n");
}

simulateAllMatches();