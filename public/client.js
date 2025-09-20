// Conectar ao servidor via Socket.IO
const socket = io();

// Elementos da tela de login
const loginScreen = document.getElementById("login-screen");
const gameScreen = document.getElementById("game-screen");
const usernameInput = document.getElementById("username");
const startGameBtn = document.getElementById("start-game");

// Elementos do jogo
const img = document.getElementById("escudo");
const respostaInput = document.getElementById("resposta");
const enviarBtn = document.getElementById("enviar-resposta");
const rankingList = document.getElementById("ranking-list");

// Elementos dos botões de fim de jogo
const gameOverButtons = document.getElementById("game-over-buttons");
const playAgainBtn = document.getElementById("play-again-btn");
const backToMenuBtn = document.getElementById("back-to-menu-btn");

let currentUsername = "";
let gameTimer = null;
let timeRemaining = 60;
let gameEnded = false;

// Iniciar jogo
startGameBtn.addEventListener("click", () => {
  const username = usernameInput.value.trim();
  if (username) {
    currentUsername = username;

    // Enviar nome do usuário ao servidor
    socket.emit("set-username", username);

    // Trocar para tela do jogo
    loginScreen.classList.add("hidden");
    gameScreen.classList.remove("hidden");
  }
});

// Permitir iniciar com Enter no campo de username
usernameInput.addEventListener("keypress", (e) => {
  if (e.key === "Enter") {
    startGameBtn.click();
  }
});

// Funções do temporizador
function startGameTimer() {
  timeRemaining = 60;
  gameEnded = false;
  updateTimerDisplay();

  gameTimer = setInterval(() => {
    timeRemaining--;
    updateTimerDisplay();

    if (timeRemaining <= 0) {
      endGame();
    }
  }, 1000);
}

function updateTimerDisplay() {
  const timerText = document.getElementById("timer-text");
  const timerCircle = document.querySelector(".timer-circle");

  timerText.textContent = timeRemaining;

  // Adicionar classes visuais baseadas no tempo
  timerCircle.classList.remove("warning", "danger");

  if (timeRemaining <= 10) {
    timerCircle.classList.add("danger");
  } else if (timeRemaining <= 20) {
    timerCircle.classList.add("warning");
  }
}

function endGame() {
  if (gameEnded) return;

  gameEnded = true;
  clearInterval(gameTimer);

  // Desabilitar controles
  respostaInput.disabled = true;
  enviarBtn.disabled = true;
  enviarBtn.textContent = "Tempo Esgotado!";
  enviarBtn.style.background = "#cbd5e0";

  // Notificar servidor que o jogo acabou
  socket.emit("game-ended");

  // Mostrar resultado final e botões
  setTimeout(() => {
    showFinalScore();
    showGameOverButtons();
  }, 1000);
}

function showFinalScore() {
  // Procurar pela pontuação do jogador atual no ranking
  const playerItems = document.querySelectorAll('.player-item');
  let finalScore = "0 pts";
  let playerPosition = "N/A";

  playerItems.forEach((item, index) => {
    const playerName = item.querySelector('.player-name').textContent;
    if (playerName === currentUsername) {
      finalScore = item.querySelector('.player-points').textContent;
      playerPosition = `#${index + 1}`;
    }
  });

  alert(`🏁 Tempo esgotado!\n\n👤 Jogador: ${currentUsername}\n🏆 Posição: ${playerPosition}\n⚽ Pontuação final: ${finalScore}\n\nObrigado por jogar!`);
}

function showGameOverButtons() {
  gameOverButtons.classList.remove('hidden');
}

function hideGameOverButtons() {
  gameOverButtons.classList.add('hidden');
}

function resetGameState() {
  // Limpar timer
  if (gameTimer) {
    clearInterval(gameTimer);
  }

  // Resetar variáveis do jogo
  timeRemaining = 60;
  gameEnded = false;

  // Resetar interface
  respostaInput.disabled = false;
  respostaInput.value = "";
  enviarBtn.disabled = false;
  enviarBtn.textContent = "Enviar";
  enviarBtn.style.background = "#48bb78";

  // Esconder botões de fim de jogo
  hideGameOverButtons();

  // Resetar timer display
  updateTimerDisplay();

  // Limpar imagem do escudo
  img.src = "";
}

// Event listeners para os botões de fim de jogo
playAgainBtn.addEventListener("click", () => {
  console.log("Iniciando novo jogo...");

  // Resetar estado do jogo
  resetGameState();

  // Solicitar novo jogo ao servidor
  socket.emit("request-new-game");
});

backToMenuBtn.addEventListener("click", () => {
  console.log("Voltando ao menu...");

  // Resetar estado do jogo
  resetGameState();

  // Limpar ranking
  rankingList.innerHTML = "";

  // Notificar servidor que jogador saiu
  socket.emit("leave-game");

  // Voltar para tela de login
  gameScreen.classList.add("hidden");
  loginScreen.classList.remove("hidden");

  // Limpar campo de nome (opcional - usuário pode querer trocar nome)
  usernameInput.value = "";
  currentUsername = "";
});

// Quando receber um objeto "escudo", atualizar a imagem (primeira vez ou novo jogo)
socket.on("escudo", (data) => {
  console.log("Escudo inicial recebido:", data);
  img.src = data.url;

  // Se não há timer rodando, iniciar novo jogo
  if (!gameTimer) {
    startGameTimer();
  }

  // Animação suave na troca de escudo
  img.style.opacity = "0";
  setTimeout(() => {
    img.style.opacity = "1";
  }, 100);
});

// Quando receber um novo escudo (após acertar ou timeout)
socket.on("novo-escudo", (data) => {
  console.log("Novo escudo recebido:", data);
  img.src = data.url;

  // Animação suave na troca de escudo
  img.style.opacity = "0";
  setTimeout(() => {
    img.style.opacity = "1";
  }, 100);
});

// Enviar resposta ao servidor
function enviarResposta() {
  if (gameEnded) return;

  const resposta = respostaInput.value.trim();
  if (resposta) {
    socket.emit("resposta", resposta);
    respostaInput.value = "";

    // Feedback visual
    enviarBtn.style.background = "#38a169";
    enviarBtn.textContent = "Enviado!";
    setTimeout(() => {
      if (!gameEnded) {
        enviarBtn.style.background = "#48bb78";
        enviarBtn.textContent = "Enviar";
      }
    }, 1000);
  }
}

enviarBtn.addEventListener("click", enviarResposta);

// Permitir envio com Enter
respostaInput.addEventListener("keypress", (e) => {
  if (e.key === "Enter") {
    enviarResposta();
  }
});

// Exibir ranking atualizado
socket.on("ranking", (ranking) => {
  rankingList.innerHTML = "";
  ranking.forEach((item, idx) => {
    const playerDiv = document.createElement("div");
    playerDiv.className = "player-item";

    // Adicionar classes especiais para o pódio
    if (idx === 0) playerDiv.classList.add("first");
    else if (idx === 1) playerDiv.classList.add("second");
    else if (idx === 2) playerDiv.classList.add("third");

    const rankSpan = document.createElement("span");
    rankSpan.className = "player-rank";
    rankSpan.textContent = `#${idx + 1}`;

    const nameSpan = document.createElement("span");
    nameSpan.className = "player-name";
    nameSpan.textContent = item.nome || `Jogador ${item.jogador.substring(0, 8)}...`;

    const pointsSpan = document.createElement("span");
    pointsSpan.className = "player-points";
    pointsSpan.textContent = `${item.pontos} pts`;

    playerDiv.appendChild(rankSpan);
    playerDiv.appendChild(nameSpan);
    playerDiv.appendChild(pointsSpan);

    rankingList.appendChild(playerDiv);
  });
});
