// simulate_multi_matches.js — Final Demo Version

const players = [
  { id: 1, name: "Alice", balance: 1000 },
  { id: 2, name: "Bob", balance: 1000 },
  { id: 3, name: "Charlie", balance: 1000 },
];

const matches = [
  { id: 1, home: "Arsenal", away: "Liverpool", type: "league" },
  { id: 2, home: "Man Utd", away: "Chelsea", type: "cup" },
];

const OPERATOR_FEE = 0.25; // 25% of pool
const SAAS_FEE = 0.25;     // 25% of operator fee

let rolloverPools = {}; // store unclaimed pools

// --- Step 1: Place bets
const placeBets = () => {
  console.log("\n--- Placing bets for all matches ---");
  players.forEach(player => {
    matches.forEach(match => {
      const predictedMinute = Math.floor(Math.random() * 90) + 1;
      const stake = Math.floor(Math.random() * 150) + 50;
      if (!player.bets) player.bets = {};
      player.bets[match.id] = player.bets[match.id] || [];
      player.bets[match.id].push({ minute: predictedMinute, stake });
      console.log(`${player.name} bets R${stake} on minute ${predictedMinute} for Match ${match.id}`);
    });
  });
};

// --- Step 2: Identify winners
const pickWinners = (matchId, actualMinute) => {
  let winners = [];
  players.forEach(player => {
    if (player.bets[matchId].some(b => b.minute === actualMinute)) {
      winners.push(player);
    }
  });
  return winners;
};

// --- Step 3: Simulate one match
const simulateMatch = (match) => {
  console.log(`\n--- Simulating Match ${match.id}: ${match.home} vs ${match.away} ---`);

  // Generate random goals (1–5) and extra time if cup
  const totalGoals = Math.floor(Math.random() * 5) + 1;
  let goalMinutes = [];
  while (goalMinutes.length < totalGoals) {
    let min = Math.floor(Math.random() * (match.type === "cup" ? 120 : 90)) + 1;
    if (min > 90) min = 90; // cap extra time at 90
    if (!goalMinutes.includes(min)) goalMinutes.push(min);
  }
  goalMinutes.sort((a,b) => a-b);

  console.log("--- Betting window closed ---");

  // Process each goal round
  goalMinutes.forEach((goalMinute, roundIndex) => {
    const round = roundIndex + 1;
    console.log(`\n⚽ MATCH ${match.id} — Goal Round ${round} at minute ${goalMinute}`);

    // Calculate total pool for this match
    let totalPool = 0;
    players.forEach(player => {
      player.bets[match.id].forEach(b => totalPool += b.stake);
    });

    // Include rollover from previous unclaimed pool
    if (rolloverPools[match.id]) {
      console.log(`Including rollover from previous rounds: R${rolloverPools[match.id]}`);
      totalPool += rolloverPools[match.id];
      rolloverPools[match.id] = 0;
    }

    const operatorFee = totalPool * OPERATOR_FEE;
    const saasFee = operatorFee * SAAS_FEE;
    const payoutPool = totalPool - operatorFee;

    console.log(`Total pool: R${totalPool}`);
    console.log(`Operator fee (25%): R${operatorFee}`);
    console.log(`SaaS fee (25% of operator): R${saasFee}`);
    console.log(`Payout pool: R${payoutPool}`);

    const winners = pickWinners(match.id, goalMinute);
    if (winners.length === 0) {
      console.log("No winners — pool rolls over to next match.");
      rolloverPools[match.id] = payoutPool;
    } else {
      const share = payoutPool / winners.length;
      winners.forEach(w => {
        w.balance += share;
        console.log(`${w.name} wins R${share.toFixed(2)}, new balance: R${w.balance.toFixed(2)}`);
      });
    }
  });

  console.log(`\n--- Match ${match.id} Ended ---`);
};

// --- Step 4: Run all matches
const runSimulation = () => {
  placeBets();
  matches.forEach(simulateMatch);

  console.log("\n=== ALL MATCHES SIMULATION COMPLETE ===");
  console.log("\nFinal player balances:");
  players.forEach(p => {
    console.log(`${p.name}: R${p.balance.toFixed(2)}`);
  });
};

runSimulation();