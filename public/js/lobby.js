import { db } from "./firebase-config.js";
import {
  doc,
  setDoc,
  getDoc,
  updateDoc,
  onSnapshot,
  arrayUnion,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import { initGameView, renderGameState, renderFinalReport } from "./jogo.js";

export const appState = {
  playerId: localStorage.getItem("ajr_player_id") || crypto.randomUUID(),
  playerName: localStorage.getItem("ajr_player_name") || "",
  roomCode: null,
  isHost: false,
  unsubscribeRoom: null,
  roomData: null
};

localStorage.setItem("ajr_player_id", appState.playerId);

// Elementos DOM
const views = {
  home: document.getElementById("view-home"),
  lobby: document.getElementById("view-lobby"),
  loading: document.getElementById("view-loading"),
  game: document.getElementById("view-game"),
  report: document.getElementById("view-report")
};

export function showView(viewName) {
  Object.values(views).forEach((v) => v.classList.add("hidden"));
  if (views[viewName]) views[viewName].classList.remove("hidden");
}

function generateRoomCode() {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let code = "";
  for (let i = 0; i < 6; i++) {
    code += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return code;
}

// Preenche nome salvo
const inputPlayerName = document.getElementById("input-player-name");
if (appState.playerName) inputPlayerName.value = appState.playerName;

// Gerenciador de Suspeitos (4 a 8)
const suspectsContainer = document.getElementById("suspects-inputs-container");
const suspectsCounter = document.getElementById("suspects-counter");
const btnAddSuspect = document.getElementById("btn-add-suspect");

function updateSuspectsCount() {
  const count = suspectsContainer.querySelectorAll(".suspect-input-row").length;
  suspectsCounter.textContent = count;
  btnAddSuspect.disabled = count >= 8;
}

function addSuspectField(defaultValue = "") {
  const currentCount = suspectsContainer.querySelectorAll(".suspect-input-row").length;
  if (currentCount >= 8) return;

  const row = document.createElement("div");
  row.className = "suspect-input-row";

  const input = document.createElement("input");
  input.type = "text";
  input.placeholder = `Nome do Suspeito #${currentCount + 1}`;
  input.value = defaultValue;
  input.maxLength = 35;

  const btnRemove = document.createElement("button");
  btnRemove.type = "button";
  btnRemove.className = "btn-remove-suspect";
  btnRemove.textContent = "✕";
  btnRemove.title = "Remover suspeito";
  btnRemove.onclick = () => {
    if (suspectsContainer.querySelectorAll(".suspect-input-row").length > 4) {
      row.remove();
      updateSuspectsCount();
    }
  };

  row.appendChild(input);
  row.appendChild(btnRemove);
  suspectsContainer.appendChild(row);
  updateSuspectsCount();
}

// Inicia com 4 campos vazios
for (let i = 0; i < 4; i++) addSuspectField();
btnAddSuspect.addEventListener("click", () => addSuspectField());

// Copiar código da sala
document.getElementById("btn-copy-code").addEventListener("click", () => {
  if (appState.roomCode) {
    navigator.clipboard.writeText(appState.roomCode);
    alert(`Código ${appState.roomCode} copiado!`);
  }
});

// Criar Sala
document.getElementById("btn-create-room").addEventListener("click", async () => {
  const name = inputPlayerName.value.trim();
  const errorEl = document.getElementById("home-error");
  errorEl.textContent = "";

  if (!name) {
    errorEl.textContent = "Informe seu codinome de agente antes de criar a sala.";
    return;
  }

  localStorage.setItem("ajr_player_name", name);
  appState.playerName = name;
  appState.isHost = true;

  const roomCode = generateRoomCode();
  const roomRef = doc(db, "salas", roomCode);

  await setDoc(roomRef, {
    codigo: roomCode,
    hostId: appState.playerId,
    status: "lobby", // lobby | generating | playing | finished
    criadoEm: serverTimestamp(),
    jogadores: [
      {
        id: appState.playerId,
        nome: name,
        host: true,
        acertosQuiz: 0
      }
    ],
    envelopeAtual: 1,
    envelopesConcluidos: [],
    votosAvanco: [],
    votosFinais: {},
    chat: [
      {
        autor: "CENTRAL AJR",
        texto: `Sala ${roomCode} aberta. Aguardando montagem do dossiê.`,
        hora: new Date().toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })
      }
    ],
    caso: null
  });

  connectToRoom(roomCode);
});

// Entrar em Sala Existente
document.getElementById("btn-join-room").addEventListener("click", async () => {
  const name = inputPlayerName.value.trim();
  const code = document.getElementById("input-room-code").value.trim().toUpperCase();
  const errorEl = document.getElementById("home-error");
  errorEl.textContent = "";

  if (!name) {
    errorEl.textContent = "Informe seu codinome de agente.";
    return;
  }
  if (code.length !== 6) {
    errorEl.textContent = "Digite o código válido de 6 caracteres.";
    return;
  }

  const roomRef = doc(db, "salas", code);
  const snap = await getDoc(roomRef);

  if (!snap.exists()) {
    errorEl.textContent = "Sala não encontrada. Verifique o código com o anfitrião.";
    return;
  }

  localStorage.setItem("ajr_player_name", name);
  appState.playerName = name;

  const data = snap.data();
  appState.isHost = data.hostId === appState.playerId;

  const alreadyIn = data.jogadores.some((j) => j.id === appState.playerId);
  if (!alreadyIn) {
    await updateDoc(roomRef, {
      jogadores: arrayUnion({
        id: appState.playerId,
        nome: name,
        host: false,
        acertosQuiz: 0
      }),
      chat: arrayUnion({
        autor: "SISTEMA",
        texto: `${name} ingressou na força-tarefa.`,
        hora: new Date().toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })
      })
    });
  }

  connectToRoom(code);
});

// Escuta em Tempo Real da Sala
function connectToRoom(roomCode) {
  appState.roomCode = roomCode;
  document.getElementById("header-room-info").classList.remove("hidden");
  document.getElementById("display-room-code").textContent = roomCode;
  document.getElementById("lobby-big-code").textContent = roomCode;

  if (appState.unsubscribeRoom) appState.unsubscribeRoom();

  const roomRef = doc(db, "salas", roomCode);
  initGameView();

  appState.unsubscribeRoom = onSnapshot(roomRef, (snapshot) => {
    if (!snapshot.exists()) return;
    const data = snapshot.data();
    appState.roomData = data;
    appState.isHost = data.hostId === appState.playerId;

    // Atualiza lista de jogadores no lobby
    const listEl = document.getElementById("lobby-players-list");
    listEl.innerHTML = "";
    data.jogadores.forEach((j) => {
      const li = document.createElement("li");
      li.innerHTML = `<span>${j.nome}</span> ${j.host ? '<span class="mono-tag">CHEFE</span>' : ""}`;
      listEl.appendChild(li);
    });
    document.getElementById("player-count-badge").textContent =
      `${data.jogadores.length} ${data.jogadores.length === 1 ? "agente" : "agentes"}`;

    // Alterna visão Host vs Convidado no Lobby
    document.getElementById("host-config-area").classList.toggle("hidden", !appState.isHost);
    document.getElementById("guest-waiting-area").classList.toggle("hidden", appState.isHost);

    // Roteamento sincronizado de estado
    if (data.status === "lobby") {
      showView("lobby");
    } else if (data.status === "generating") {
      showView("loading");
    } else if (data.status === "playing") {
      showView("game");
      renderGameState(data);
    } else if (data.status === "finished") {
      showView("report");
      renderFinalReport(data);
    }
  });
}

// Iniciar Investigação (Chama a IA na Vercel)
document.getElementById("btn-start-investigation").addEventListener("click", async () => {
  const errorEl = document.getElementById("lobby-error");
  errorEl.textContent = "";

  const inputs = Array.from(suspectsContainer.querySelectorAll("input"));
  const nomesValidos = inputs.map((i) => i.value.trim()).filter((v) => v.length > 0);

  if (nomesValidos.length < 4) {
    errorEl.textContent = "Preencha pelo menos 4 nomes de suspeitos para iniciar.";
    return;
  }

  const suspeitos = nomesValidos.map((nome, index) => ({
    id: `susp_${index + 1}`,
    nome
  }));

  const tema = document.getElementById("select-theme").value;
  const crime = document.getElementById("select-crime").value;
  const dificuldade = document.getElementById("select-difficulty").value;

  const roomRef = doc(db, "salas", appState.roomCode);
  await updateDoc(roomRef, { status: "generating" });

  try {
    const response = await fetch("/api/gerar-caso", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ tema, crime, dificuldade, suspeitos })
    });

    const resultado = await response.json();

    if (!response.ok) {
      throw new Error(resultado.error || "Erro ao gerar caso com IA.");
    }

    await updateDoc(roomRef, {
      status: "playing",
      caso: resultado,
      envelopeAtual: 1,
      envelopesConcluidos: [],
      votosAvanco: [],
      votosFinais: {},
      chat: arrayUnion({
        autor: "CENTRAL AJR",
        texto: `Dossiê ${resultado.codigoCaso} liberado! Analisem o Envelope 01.`,
        hora: new Date().toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })
      })
    });
  } catch (err) {
    console.error(err);
    await updateDoc(roomRef, { status: "lobby" });
    errorEl.textContent = `Falha na geração: ${err.message}`;
  }
});