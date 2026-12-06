import { db } from "./firebase-config.js";
import {
  doc,
  updateDoc,
  arrayUnion
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import { appState } from "./lobby.js";

let selectedEnvelopeView = 1;
let initialized = false;
const answeredQuizzesLocal = new Set();

export function initGameView() {
  if (initialized) return;
  initialized = true;

  // Abas principais (Envelopes, Suspeitos, Mandado)
  document.querySelectorAll(".tab-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".tab-btn").forEach((b) => b.classList.remove("active"));
      document.querySelectorAll(".tab-content").forEach((c) => c.classList.add("hidden"));
      btn.classList.add("active");
      document.getElementById(btn.dataset.tab).classList.remove("hidden");
    });
  });

  // Envio de mensagem no Chat da Equipe
  document.getElementById("chat-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const input = document.getElementById("chat-input");
    const texto = input.value.trim();
    if (!texto || !appState.roomCode) return;

    input.value = "";
    const roomRef = doc(db, "salas", appState.roomCode);
    await updateDoc(roomRef, {
      chat: arrayUnion({
        autor: appState.playerName,
        texto,
        hora: new Date().toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })
      })
    });
  });

  // Botão de Consenso para Avançar Envelope
  document.getElementById("btn-vote-next").addEventListener("click", async () => {
    const data = appState.roomData;
    if (!data) return;

    const roomRef = doc(db, "salas", data.codigo);
    const votosAtuais = new Set(data.votosAvanco || []);
    votosAtuais.add(appState.playerId);

    const listaVotos = Array.from(votosAtuais);
    const totalJogadores = data.jogadores.length;

    // Se todos concordaram, destrava o próximo envelope
    if (listaVotos.length >= totalJogadores) {
      const proximo = Math.min(5, data.envelopeAtual + 1);
      const concluidos = Array.from(new Set([...(data.envelopesConcluidos || []), data.envelopeAtual]));
      selectedEnvelopeView = proximo;

      await updateDoc(roomRef, {
        envelopeAtual: proximo,
        envelopesConcluidos: concluidos,
        votosAvanco: [],
        chat: arrayUnion({
          autor: "CENTRAL AJR",
          texto: `Consenso atingido! Envelope 0${proximo} desbloqueado para análise.`,
          hora: new Date().toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })
        })
      });
    } else {
      await updateDoc(roomRef, {
        votosAvanco: listaVotos
      });
    }
  });

  // Finalizar Caso e Revelar Relatório
  document.getElementById("btn-finalize-case").addEventListener("click", async () => {
    const data = appState.roomData;
    if (!data) return;
    const roomRef = doc(db, "salas", data.codigo);
    await updateDoc(roomRef, { status: "finished" });
  });

  // Voltar ao Lobby para Novo Caso
  document.getElementById("btn-back-lobby").addEventListener("click", async () => {
    const data = appState.roomData;
    if (!data) return;
    answeredQuizzesLocal.clear();
    selectedEnvelopeView = 1;

    if (appState.isHost) {
      const roomRef = doc(db, "salas", data.codigo);
      const resetJogadores = data.jogadores.map((j) => ({ ...j, acertosQuiz: 0 }));
      await updateDoc(roomRef, {
        status: "lobby",
        caso: null,
        envelopeAtual: 1,
        envelopesConcluidos: [],
        votosAvanco: [],
        votosFinais: {},
        jogadores: resetJogadores
      });
    } else {
      alert("Aguarde o Chefe de Investigação reabrir a sala para um novo caso.");
    }
  });
}

export function renderGameState(data) {
  const caso = data.caso;
  if (!caso) return;

  // Garante que o jogador veja o envelope atual se ainda não navegou manualmente
  if (selectedEnvelopeView > data.envelopeAtual) {
    selectedEnvelopeView = data.envelopeAtual;
  }

  // Cabeçalho do Caso
  document.getElementById("case-code-tag").textContent = caso.codigoCaso || "AJR-2026";
  document.getElementById("case-title").textContent = caso.titulo;
  document.getElementById("case-meta").textContent = `${caso.crime} • Dificuldade: ${caso.dificuldade}`;
  document.getElementById("envelope-indicator").textContent = `${data.envelopeAtual} / 5`;
  document.getElementById("case-summary").textContent = caso.resumoOcorrencia;

  // Stepper de Envelopes
  const stepperEl = document.getElementById("envelopes-stepper");
  stepperEl.innerHTML = "";
  for (let i = 1; i <= 5; i++) {
    const btn = document.createElement("button");
    const unlocked = i <= data.envelopeAtual;
    btn.className = `step-pill ${unlocked ? "unlocked" : "locked"} ${selectedEnvelopeView === i ? "active" : ""}`;
    btn.textContent = unlocked ? `📁 Envelope 0${i}` : `🔒 Envelope 0${i}`;
    btn.disabled = !unlocked;
    btn.onclick = () => {
      selectedEnvelopeView = i;
      renderGameState(appState.roomData);
    };
    stepperEl.appendChild(btn);
  }

  // Renderiza o Envelope Selecionado
  const envObj = caso.envelopes.find((e) => e.numero === selectedEnvelopeView) || caso.envelopes[0];
  renderEnvelopeContent(envObj, data);

  // Renderiza Fichas dos Suspeitos
  renderSuspectsTab(caso.fichasSuspeitos || []);

  // Renderiza Aba de Mandado Final
  renderVerdictTab(caso.fichasSuspeitos || [], data);

  // Renderiza Chat
  renderChat(data.chat || []);
}

function renderEnvelopeContent(envObj, data) {
  document.getElementById("current-env-title").textContent = envObj.titulo;
  document.getElementById("current-env-desc").textContent = envObj.descricaoGeral;

  const isCurrentActive = envObj.numero === data.envelopeAtual;
  document.getElementById("current-env-status").textContent = isCurrentActive
    ? "Envelope Ativo"
    : "Já Analisado";

  const docsContainer = document.getElementById("documents-container");
  docsContainer.innerHTML = "";

  (envObj.documentos || []).forEach((docItem) => {
    if (docItem.tipo === "chat") {
      const chatCard = document.createElement("div");
      chatCard.className = "phone-chat";
      const msgsHtml = (docItem.mensagens || [])
        .map(
          (m) => `
          <div class="msg-bubble ${m.proprio ? "out" : "in"}">
            <span class="msg-sender">${m.remetente}</span>
            <span>${m.texto}</span>
            <span class="msg-time">${m.hora}</span>
          </div>`
        )
        .join("");

      chatCard.innerHTML = `
        <div class="phone-chat-header">
          <span>📱 ${docItem.contato}</span>
          <span style="font-size:0.75rem;color:#8696a0;">${docItem.plataforma || "WhatsApp"}</span>
        </div>
        <div class="phone-chat-body">${msgsHtml}</div>
      `;
      docsContainer.appendChild(chatCard);
    } else if (docItem.tipo === "rede_social") {
      const socialCard = document.createElement("div");
      socialCard.className = "social-post";
      const commentsHtml = (docItem.comentarios || []).map((c) => `<div>${c}</div>`).join("");
      socialCard.innerHTML = `
        <div class="social-header">
          <span class="social-user">${docItem.usuario}</span>
          <span class="social-time">${docItem.horarioPost}</span>
        </div>
        <p>${docItem.legenda}</p>
        ${commentsHtml ? `<div class="social-comments">${commentsHtml}</div>` : ""}
      `;
      docsContainer.appendChild(socialCard);
    } else {
      const card = document.createElement("div");
      card.className = "doc-card";
      card.innerHTML = `
        <div class="doc-card-header">
          <span>DOCUMENTO // ${(docItem.tipo || "ARQUIVO").toUpperCase()}</span>
          <span>CONFIDENCIAL</span>
        </div>
        <h4>${docItem.titulo}</h4>
        <p>${docItem.conteudo}</p>
      `;
      docsContainer.appendChild(card);
    }
  });

  // Questionário do Envelope
  const quiz = envObj.questionario;
  const quizBox = document.getElementById("quiz-box");
  const optionsEl = document.getElementById("quiz-options");
  const feedbackEl = document.getElementById("quiz-feedback");
  const consensusBox = document.getElementById("consensus-advance-box");

  if (!quiz) {
    quizBox.classList.add("hidden");
    return;
  }

  quizBox.classList.remove("hidden");
  document.getElementById("quiz-question").textContent = quiz.pergunta;
  optionsEl.innerHTML = "";

  const quizKey = `${data.codigo}_env_${envObj.numero}`;
  const alreadyAnswered = answeredQuizzesLocal.has(quizKey) || envObj.numero < data.envelopeAtual;

  quiz.opcoes.forEach((optText, idx) => {
    const btn = document.createElement("button");
    btn.className = "quiz-option-btn";
    btn.textContent = optText;

    if (alreadyAnswered) {
      btn.disabled = true;
      if (idx === quiz.indiceCorreto) btn.classList.add("correct");
    } else {
      btn.onclick = async () => {
        answeredQuizzesLocal.add(quizKey);
        if (idx === quiz.indiceCorreto) {
          const roomRef = doc(db, "salas", data.codigo);
          const updatedPlayers = data.jogadores.map((j) =>
            j.id === appState.playerId ? { ...j, acertosQuiz: (j.acertosQuiz || 0) + 1 } : j
          );
          await updateDoc(roomRef, { jogadores: updatedPlayers });
        }
        renderGameState(appState.roomData);
      };
    }
    optionsEl.appendChild(btn);
  });

  if (alreadyAnswered) {
    feedbackEl.classList.remove("hidden");
    feedbackEl.innerHTML = `<strong>Análise da Central:</strong> ${quiz.explicacaoPista}`;

    if (isCurrentActive && data.envelopeAtual < 5) {
      consensusBox.classList.remove("hidden");
      const votos = data.votosAvanco || [];
      const jaVotou = votos.includes(appState.playerId);
      document.getElementById("consensus-status-text").textContent =
        `Consenso para abrir Envelope 0${data.envelopeAtual + 1}: ${votos.length} de ${data.jogadores.length} agentes concordaram.`;
      const btnNext = document.getElementById("btn-vote-next");
      btnNext.disabled = jaVotou;
      btnNext.textContent = jaVotou ? "Aguardando colegas..." : "Concordar e Avançar Envelope";
    } else if (isCurrentActive && data.envelopeAtual === 5) {
      consensusBox.classList.remove("hidden");
      document.getElementById("consensus-status-text").textContent =
        "Todos os 5 envelopes foram abertos! Vá para a aba '⚖️ Emitir Mandado Final' para acusar o culpado.";
      document.getElementById("btn-vote-next").classList.add("hidden");
    } else {
      consensusBox.classList.add("hidden");
    }
  } else {
    feedbackEl.classList.add("hidden");
    consensusBox.classList.add("hidden");
  }
}

function renderSuspectsTab(fichas) {
  const grid = document.getElementById("suspects-cards-grid");
  grid.innerHTML = "";
  fichas.forEach((s) => {
    const card = document.createElement("div");
    card.className = "suspect-card";
    card.innerHTML = `
      <h4>${s.nome}</h4>
      <div class="suspect-role">${s.ocupacao}</div>
      <p><strong>Álibi Declarado:</strong> ${s.alibiInicial}</p>
      <p><strong>Perfil:</strong> ${s.perfilPsicologico}</p>
    `;
    grid.appendChild(card);
  });
}

function renderVerdictTab(fichas, data) {
  const listEl = document.getElementById("verdict-suspects-list");
  listEl.innerHTML = "";
  const votosFinais = data.votosFinais || {};
  const meuVoto = votosFinais[appState.playerId];

  fichas.forEach((s) => {
    const card = document.createElement("div");
    card.className = `verdict-card ${meuVoto === s.id ? "selected" : ""}`;
    const votosNeste = Object.values(votosFinais).filter((v) => v === s.id).length;

    card.innerHTML = `
      <h4>${s.nome}</h4>
      <p style="font-size:0.82rem;color:var(--text-muted);">${s.ocupacao}</p>
      <p style="margin-top:0.6rem;font-size:0.8rem;color:var(--amber);">
        Votos recebidos: <strong>${votosNeste}</strong>
      </p>
    `;

    card.onclick = async () => {
      const roomRef = doc(db, "salas", data.codigo);
      await updateDoc(roomRef, {
        [`votosFinais.${appState.playerId}`]: s.id
      });
    };

    listEl.appendChild(card);
  });

  const totalVotos = Object.keys(votosFinais).length;
  const totalJogadores = data.jogadores.length;
  document.getElementById("verdict-votes-status").textContent =
    `Votos registrados: ${totalVotos} / ${totalJogadores}`;

  const btnFinalize = document.getElementById("btn-finalize-case");
  if (appState.isHost && totalVotos > 0) {
    btnFinalize.classList.remove("hidden");
  } else {
    btnFinalize.classList.add("hidden");
  }
}

function renderChat(messages) {
  const chatEl = document.getElementById("chat-messages");
  chatEl.innerHTML = "";
  messages.forEach((msg) => {
    const item = document.createElement("div");
    item.className = "chat-item";
    item.innerHTML = `
      <strong>${msg.autor} <span style="font-weight:400;color:var(--text-muted);">(${msg.hora || ""})</span></strong>
      <span>${msg.texto}</span>
    `;
    chatEl.appendChild(item);
  });
  chatEl.scrollTop = chatEl.scrollHeight;
}

export function renderFinalReport(data) {
  const caso = data.caso;
  if (!caso || !caso.solucao) return;

  const sol = caso.solucao;
  const votosFinais = data.votosFinais || {};

  // Calcula quem foi o mais votado pela equipe
  const contagem = {};
  Object.values(votosFinais).forEach((id) => {
    contagem[id] = (contagem[id] || 0) + 1;
  });

  let maisVotadoId = null;
  let maxVotos = 0;
  for (const [id, qtd] of Object.entries(contagem)) {
    if (qtd > maxVotos) {
      maxVotos = qtd;
      maisVotadoId = id;
    }
  }

  const venceu = maisVotadoId === sol.culpadoId;
  const banner = document.getElementById("report-result-banner");
  banner.className = `result-banner ${venceu ? "win" : "lose"}`;

  document.getElementById("report-headline").textContent = venceu
    ? "CASO SOLUCIONADO — MANDADO CUMPRIDO COM SUCESSO!"
    : "CASO ARQUIVADO COM ERRO — O VERDADEIRO CULPADO ESCAPOU!";

  document.getElementById("report-subheadline").textContent = venceu
    ? `A força-tarefa identificou corretamente ${sol.culpadoNome} como autor(a) do crime.`
    : `A equipe acusou o suspeito errado. O verdadeiro responsável era ${sol.culpadoNome}.`;

  document.getElementById("report-culprit-name").textContent = `Culpado Real: ${sol.culpadoNome}`;
  document.getElementById("report-motivation").textContent = sol.motivacao;
  document.getElementById("report-dynamics").textContent = sol.dinamicaCrime;

  const cluesEl = document.getElementById("report-key-clues");
  cluesEl.innerHTML = "";
  (sol.pistasChave || []).forEach((pista) => {
    const li = document.createElement("li");
    li.textContent = pista;
    cluesEl.appendChild(li);
  });

  const innocentsEl = document.getElementById("report-innocents");
  innocentsEl.innerHTML = "";
  (sol.porQueInocentes || []).forEach((ino) => {
    const div = document.createElement("div");
    div.className = "innocent-item";
    div.innerHTML = `<strong>${ino.nome}:</strong> ${ino.explicacao}`;
    innocentsEl.appendChild(div);
  });

  // Placar individual
  const scoreboardEl = document.getElementById("report-scoreboard");
  scoreboardEl.innerHTML = "";
  data.jogadores.forEach((j) => {
    const acertouCulpado = votosFinais[j.id] === sol.culpadoId;
    const div = document.createElement("div");
    div.className = "innocent-item";
    div.innerHTML = `
      <strong>${j.nome}</strong> —
      Acertos nos Envelopes: <strong>${j.acertosQuiz || 0}/5</strong> |
      Veredito Final: <strong>${acertouCulpado ? "✅ Acertou o Culpado" : "❌ Errou o Culpado"}</strong>
    `;
    scoreboardEl.appendChild(div);
  });
}