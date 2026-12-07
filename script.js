const video = document.getElementById("camera");
const canvas = document.getElementById("overlay");
const context = canvas.getContext("2d");
const cameraButton = document.getElementById("camera-button");
const cameraBadge = document.querySelector(".camera-badge");
const cameraStatus = document.getElementById("camera-status");
const placeholder = document.getElementById("camera-placeholder");
const gestureIcon = document.getElementById("gesture-icon");
const gestureLabel = document.getElementById("gesture-label");
const computerGesture = document.getElementById("computer-gesture");
const computerCaption = document.getElementById("computer-caption");
const resultCard = document.getElementById("result-card");
const roundResult = document.getElementById("round-result");
const roundCooldown = document.getElementById("round-cooldown");

const moves = {
  rock: { emoji: "✊", label: "Rock" },
  paper: { emoji: "✋", label: "Paper" },
  scissors: { emoji: "✌️", label: "Scissors" }
};

const beats = { rock: "scissors", paper: "rock", scissors: "paper" };
let playerScore = 0;
let computerScore = 0;
let candidateMove = null;
let candidateSince = 0;
let nextRoundAt = 0;
let hands;
let camera;

function setGesture(move) {
  gestureIcon.textContent = move ? moves[move].emoji : "👋";
  gestureLabel.textContent = move ? moves[move].label : "Waiting for hand";
}

function classifyGesture(landmarks) {
  const fingerIsUp = (tip, pip) => landmarks[tip].y < landmarks[pip].y;
  const indexUp = fingerIsUp(8, 6);
  const middleUp = fingerIsUp(12, 10);
  const ringUp = fingerIsUp(16, 14);
  const pinkyUp = fingerIsUp(20, 18);
  const raised = [indexUp, middleUp, ringUp, pinkyUp].filter(Boolean).length;

  if (indexUp && middleUp && !ringUp && !pinkyUp) return "scissors";
  if (raised >= 3) return "paper";
  if (raised === 0) return "rock";
  return null;
}

function playRound(playerMove) {
  const choices = Object.keys(moves);
  const computerMove = choices[Math.floor(Math.random() * choices.length)];
  computerGesture.textContent = moves[computerMove].emoji;
  computerCaption.textContent = moves[computerMove].label.toUpperCase();
  computerGesture.classList.remove("pop");
  void computerGesture.offsetWidth;
  computerGesture.classList.add("pop");
  resultCard.classList.remove("win", "lose");

  if (playerMove === computerMove) {
    roundResult.textContent = "It's a tie! Same move.";
  } else if (beats[playerMove] === computerMove) {
    playerScore += 1;
    document.getElementById("player-score").textContent = playerScore;
    resultCard.classList.add("win");
    roundResult.textContent = "You win this round!";
  } else {
    computerScore += 1;
    document.getElementById("computer-score").textContent = computerScore;
    resultCard.classList.add("lose");
    roundResult.textContent = "Computer takes this one.";
  }

  nextRoundAt = Date.now() + 5000;
  updateRoundCooldown();
}

function updateRoundCooldown() {
  const remaining = nextRoundAt - Date.now();
  if (remaining > 0) {
    roundCooldown.hidden = false;
    roundCooldown.textContent = `Next round in ${Math.ceil(remaining / 1000)}s`;
  } else {
    roundCooldown.hidden = true;
    nextRoundAt = 0;
  }
}

function onResults(results) {
  const width = video.videoWidth;
  const height = video.videoHeight;
  if (!width || !height) return;

  if (canvas.width !== width || canvas.height !== height) {
    canvas.width = width;
    canvas.height = height;
  }
  context.clearRect(0, 0, width, height);
  updateRoundCooldown();

  const hand = results.multiHandLandmarks && results.multiHandLandmarks[0];
  if (!hand) {
    candidateMove = null;
    setGesture(null);
    return;
  }

  if (window.drawConnectors && window.drawLandmarks) {
    drawConnectors(context, hand, HAND_CONNECTIONS, { color: "#d3f36b", lineWidth: 3 });
    drawLandmarks(context, hand, { color: "#a898ff", lineWidth: 1, radius: 3 });
  }

  const move = classifyGesture(hand);
  setGesture(move);
  if (!move) {
    candidateMove = null;
    return;
  }

  if (move !== candidateMove) {
    candidateMove = move;
    candidateSince = Date.now();
    return;
  }

  if (Date.now() >= Math.max(candidateSince + 900, nextRoundAt)) {
    playRound(move);
  }
}

async function startCamera() {
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    throw new Error("Camera access requires a modern browser and a secure connection (HTTPS or localhost).");
  }
  if (typeof Hands === "undefined") {
    throw new Error("The hand-tracking library could not be loaded. Check your internet connection and try again.");
  }

  hands = new Hands({ locateFile: file => `https://cdn.jsdelivr.net/npm/@mediapipe/hands/${file}` });
  hands.setOptions({
    maxNumHands: 1,
    modelComplexity: 1,
    minDetectionConfidence: 0.65,
    minTrackingConfidence: 0.6
  });
  hands.onResults(onResults);

  camera = new Camera(video, {
    onFrame: async () => { await hands.send({ image: video }); },
    width: 640,
    height: 480,
    facingMode: "user"
  });
  await camera.start();
  placeholder.hidden = true;
  cameraBadge.classList.add("is-live");
  cameraStatus.textContent = "CAMERA LIVE";
  cameraButton.textContent = "✓ Camera enabled";
  cameraButton.disabled = true;
  roundResult.textContent = "Hold a gesture steady to play";
}

cameraButton.addEventListener("click", async () => {
  cameraButton.disabled = true;
  cameraButton.textContent = "Starting camera…";
  try {
    await startCamera();
  } catch (error) {
    console.error("Could not start the camera:", error);
    cameraButton.disabled = false;
    cameraButton.innerHTML = '<span aria-hidden="true">◉</span> Try again';
    roundResult.textContent = error.message || "Could not access the camera. Check browser permissions.";
    resultCard.classList.add("lose");
  }
});

document.getElementById("reset-button").addEventListener("click", () => {
  playerScore = 0;
  computerScore = 0;
  document.getElementById("player-score").textContent = "0";
  document.getElementById("computer-score").textContent = "0";
  resultCard.classList.remove("win", "lose");
  roundResult.textContent = camera ? "Hold a gesture steady to play" : "Enable your camera to play";
  computerGesture.textContent = "🤖";
  computerCaption.textContent = "READY WHEN YOU ARE";
});
