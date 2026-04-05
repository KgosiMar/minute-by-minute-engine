function loadWallet(){

    fetch("get_wallet.php")
    .then(response => response.json())
    .then(data => {
    
    document.getElementById("wallet").innerText =
    "Wallet: R" + data.wallet;
    
    });
    
    }
    
    function calculatePayout(){
    
    let stake = document.getElementById("stake").value;
    let minute = document.getElementById("minute").value;
    
    if(stake && minute){
    
    let payout = stake * (minute / 10);
    
    document.getElementById("payout").innerText =
    "Possible payout: R" + payout.toFixed(2);
    
    }
    
    }
    
    function placeBet(){
    
    let playerId = document.getElementById("playerId").value;
    let stake = document.getElementById("stake").value;
    let minute = document.getElementById("minute").value;
    
    fetch("place_bet.php",{
    
    method:"POST",
    headers:{
    "Content-Type":"application/json"
    },
    
    body:JSON.stringify({
    player_id:playerId,
    stake:stake,
    minute:minute
    })
    
    })
    .then(response=>response.json())
    .then(data=>{
    
    alert(data.message);
    
    loadWallet();
    
    });
    
    }
    
    window.onload = function(){
    
    loadWallet();
    
    };