export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Método não permitido. Use POST.' });
  }

  const GROQ_API_KEY = (process.env.GROQ_API_KEY || '').trim();
  if (!GROQ_API_KEY) {
    return res.status(500).json({ error: 'Chave GROQ_API_KEY não encontrada na Vercel.' });
  }

  try {
    const {
      tema = 'Mistério Urbano Contemporâneo',
      dificuldade = 'Médio',
      crime = 'Homicídio Doloso',
      suspeitos = []
    } = req.body || {};

    if (!Array.isArray(suspeitos) || suspeitos.length < 4 || suspeitos.length > 8) {
      return res.status(400).json({ error: 'É necessário enviar entre 4 e 8 suspeitos.' });
    }

    // 1. Descobre automaticamente qual modelo de texto está ativo na sua chave Groq
    const modelsRes = await fetch('https://api.groq.com/openai/v1/models', {
      headers: { 'Authorization': `Bearer ${GROQ_API_KEY}` }
    });

    if (!modelsRes.ok) {
      const errData = await modelsRes.json().catch(() => ({}));
      return res.status(modelsRes.status).json({
        error: `Groq (Modelos): ${errData?.error?.message || `HTTP ${modelsRes.status}`}`
      });
    }

    const modelsData = await modelsRes.json();
    const modelosDisponiveis = (modelsData.data || [])
      .map(m => m.id)
      .filter(id => !/whisper|tts|guard|embed|vision|playai|orpheus|compound/i.test(id));

    if (modelosDisponiveis.length === 0) {
      return res.status(400).json({
        error: 'Nenhum modelo de texto disponível na sua conta Groq. Verifique suas permissões em console.groq.com.'
      });
    }

    const modeloEscolhido =
      modelosDisponiveis.find(id => /llama-4|llama-3\.3|llama-3\.1|qwen|gpt-oss/i.test(id)) ||
      modelosDisponiveis[0];

    const listaSuspeitosTexto = suspeitos
      .map((s, idx) => `${idx + 1}. ID: "${s.id}" | Nome: "${s.nome}"`)
      .join('\n');

    const systemPrompt = `Você é o escrivão-chefe e compilador de inquéritos da "Central de Investigação AJR".
Sua tarefa é gerar um dossiê criminal extremamente realista em Português do Brasil, estritamente em JSON válido.

REGRAS ABSOLUTAS DE REALISMO E INVESTIGAÇÃO (SIGA RIGOROSAMENTE):
1. REALISMO DE VIDA REAL: O caso deve parecer um inquérito real do Brasil (ex: disputa societária, dívida de jogo, herança, desvio financeiro, traição, chantagem, conflito familiar ou profissional). Nada de clichês cinematográficos, venenos exóticos ou planos mirabolantes.
2. PROIBIDO CONCLUIR OU INTERPRETAR NOS ENVELOPES: Os envelopes (1 a 5) contêm APENAS FATOS BRUTOS, REGISTROS E DEPOIMENTOS.
   - NUNCA escreva nos envelopes o que uma pista "significa", "prova", "sugere" ou "desmente".
   - NUNCA escreva frases como "isso contradiz o álibi de X", "isso aponta para Y" ou "foi confirmado que X é o culpado".
   - Escreva apenas o que foi encontrado, registrado ou dito: ex. "Câmera 03 da garagem registrou um Honda Civic prata saindo às 22h14", "No bolso do casaco havia um recibo de pedágio das 21h40", "Em depoimento, Fulano afirmou: '...'".
   - O jogador deve cruzar horários, locais, valores e falas 100% SOZINHO para descobrir quem está mentindo.
3. ENVELOPE 5 NÃO CONFIRMA O CULPADO: O Envelope 5 NÃO pode nomear o culpado nem declarar o caso resolvido. Ele traz apenas os últimos documentos/registros técnicos brutos (ex: laudo de horário exato, registro de antena/portaria, exame de objeto) que, quando cruzados pelo jogador com os envelopes anteriores, permitem deduzir o culpado.
4. TODOS PARECEM CULPADOS: Cada suspeito inocente deve ter fatos reais, comprometedores e concretos contra si nos envelopes (brigas reais, mentiras por vergonha/outro crime menor, transferências suspeitas, presença perto do local). O jogador deve ficar genuinamente em dúvida entre todos.
5. NARRATIVA RICA E ENVOLVENTE: Os textos devem ser grandes, bem escritos e prender a atenção — com detalhes concretos de ambiente, diálogos naturais no WhatsApp (6 a 8 mensagens), depoimentos longos em primeira pessoa (entre aspas) e relatórios ricos em dados reais (datas, horas, placas, valores, endereços fictícios realistas).
6. QUESTIONÁRIOS SEM SPOILER: As perguntas e explicações dos questionários de cada envelope devem verificar apenas a atenção do jogador aos FATOS lidos naquele envelope, sem jamais revelar quem é o culpado.
7. A RESOLUÇÃO FICA APENAS NO CAMPO "solucao": Somente no objeto final "solucao" você explica quem foi, o motivo e como as pistas dos 5 envelopes se conectam.

FORMATO JSON OBRIGATÓRIO:
{
  "codigoCaso": "AJR-2026-8412",
  "titulo": "Título realista e envolvente do caso",
  "crime": "${crime}",
  "dificuldade": "${dificuldade}",
  "resumoOcorrencia": "Boletim de Ocorrência extenso (3 a 4 parágrafos) narrando de forma envolvente e factual o que aconteceu, quem encontrou a vítima/cena, estado do local, objetos presentes, horário do acionamento e contexto inicial da vítima. Sem teorias policiais.",
  "fichasSuspeitos": [
    {
      "id": "mesmo_id_enviado",
      "nome": "Nome",
      "ocupacao": "Profissão e vínculo real com a vítima",
      "alibiInicial": "Declaração objetiva de onde afirma que estava, com horários e nomes citados",
      "perfilPsicologico": "Descrição factual de histórico, temperamento observado no interrogatório e contexto pessoal com a vítima"
    }
  ],
  "envelopes": [
    {
      "numero": 1,
      "titulo": "Envelope 01 — Registros Iniciais e Cena do Fato",
      "descricaoGeral": "Descrição curta e neutra do que foi anexado neste envelope (sem adiantar conclusões).",
      "documentos": [
        { "tipo": "laudo", "titulo": "Relatório de Levantamento de Local", "conteudo": "Texto extenso (3 parágrafos) descrevendo apenas o que foi encontrado na cena: posição de objetos, marcas, horários de acesso, pertences, detalhes sutis." },
        { "tipo": "depoimento", "titulo": "Termo de Declaração — [Nome]", "conteudo": "Transcrição detalhada (2 a 3 parágrafos) em estilo realista com falas entre aspas, horários citados e detalhes que o depoente menciona casualmente." }
      ],
      "questionario": {
        "pergunta": "Pergunta objetiva sobre um fato/detalhe registrado neste envelope",
        "opcoes": ["Opção A", "Opção B", "Opção C", "Opção D"],
        "indiceCorreto": 0,
        "explicacaoPista": "Confirmação estritamente factual do dado registrado no documento (sem deduzir culpa)."
      }
    },
    {
      "numero": 2,
      "titulo": "Envelope 02 — Mensagens e Depoimentos Complementares",
      "descricaoGeral": "Descrição neutra dos anexos telefônicos e oitivas.",
      "documentos": [
        {
          "tipo": "chat",
          "contato": "Conversa Recuperada",
          "plataforma": "WhatsApp",
          "mensagens": [
            { "remetente": "Nome A", "hora": "21:14", "texto": "Mensagem natural e realista 1", "proprio": false },
            { "remetente": "Nome B", "hora": "21:15", "texto": "Mensagem natural e realista 2", "proprio": true },
            { "remetente": "Nome A", "hora": "21:18", "texto": "Mensagem natural e realista 3", "proprio": false },
            { "remetente": "Nome B", "hora": "21:20", "texto": "Mensagem natural e realista 4", "proprio": true },
            { "remetente": "Nome A", "hora": "21:23", "texto": "Mensagem natural e realista 5", "proprio": false },
            { "remetente": "Nome B", "hora": "21:26", "texto": "Mensagem natural e realista 6", "proprio": true }
          ]
        },
        { "tipo": "depoimento", "titulo": "Termo de Declaração — [Outro Nome]", "conteudo": "Relato extenso (2 a 3 parágrafos) com versão detalhada dos fatos, horários e menções a outros suspeitos." }
      ],
      "questionario": {
        "pergunta": "Pergunta factual sobre um horário, local ou informação presente nas mensagens/depoimento",
        "opcoes": ["Opção A", "Opção B", "Opção C", "Opção D"],
        "indiceCorreto": 1,
        "explicacaoPista": "Registro objetivo do que consta no documento, sem entregar interpretações."
      }
    },
    {
      "numero": 3,
      "titulo": "Envelope 03 — Registros Digitais e Movimentações",
      "descricaoGeral": "Descrição neutra dos dados bancários e postagens coletadas.",
      "documentos": [
        {
          "tipo": "rede_social",
          "usuario": "@suspeito",
          "horarioPost": "23:40",
          "legenda": "Texto natural de postagem contendo algum detalhe de local, objeto ou horário",
          "comentarios": ["@outro1: Comentário natural", "@outro2: Outro comentário"]
        },
        { "tipo": "extrato", "titulo": "Quebra de Sigilo Bancário / Registros Financeiros", "conteudo": "Texto extenso (2 a 3 parágrafos) listando datas, horários, valores exatos, destinatários e movimentações incomuns de diferentes envolvidos, sem opinar sobre o motivo." }
      ],
      "questionario": {
        "pergunta": "Pergunta factual sobre os registros financeiros ou digitais deste envelope",
        "opcoes": ["Opção A", "Opção B", "Opção C", "Opção D"],
        "indiceCorreto": 2,
        "explicacaoPista": "Confirmação objetiva do dado presente no extrato ou postagem."
      }
    },
    {
      "numero": 4,
      "titulo": "Envelope 04 — Câmeras, Acessos e Deslocamentos",
      "descricaoGeral": "Descrição neutra dos registros de videomonitoramento, portaria e telefonia.",
      "documentos": [
        { "tipo": "laudo", "titulo": "Relatório de Imagens e Registros de Acesso", "conteudo": "Texto extenso (3 parágrafos) listando cronologicamente o que câmeras de rua, portarias, pedágios ou antenas de celular registraram de vários suspeitos na noite do fato. Apenas horários, locais e descrições visuais." },
        { "tipo": "depoimento", "titulo": "Oitiva de Testemunha Externa (porteiro, vizinho, garçom, etc.)", "conteudo": "Relato detalhado (2 parágrafos) de alguém de fora narrando exatamente o que viu ou ouviu, com horários aproximados e detalhes marcantes." }
      ],
      "questionario": {
        "pergunta": "Pergunta factual sobre um deslocamento ou registro de câmera deste envelope",
        "opcoes": ["Opção A", "Opção B", "Opção C", "Opção D"],
        "indiceCorreto": 0,
        "explicacaoPista": "Confirmação objetiva do horário/local registrado."
      }
    },
    {
      "numero": 5,
      "titulo": "Envelope 05 — Laudos Técnicos e Anexos Finais",
      "descricaoGeral": "Últimos laudos e registros anexados ao inquérito.",
      "documentos": [
        { "tipo": "laudo", "titulo": "Laudo Técnico Complementar", "conteudo": "Texto extenso (3 parágrafos) contendo dados periciais precisos (horário exato do ocorrido, detalhes de objetos, digitais/vestígios, registros técnicos) SEM nomear o culpado e SEM concluir quem cometeu o crime." },
        { "tipo": "depoimento", "titulo": "Registro Adicional / Nota de Ocorrência", "conteudo": "Texto detalhado (2 parágrafos) com um último fato concreto (ex: recibo, chamada perdida, objeto encontrado) que ajuda a fechar o quebra-cabeça apenas quando cruzado com os envelopes 1 a 4." }
      ],
      "questionario": {
        "pergunta": "Pergunta factual sobre um dado técnico apresentado neste último envelope",
        "opcoes": ["Opção A", "Opção B", "Opção C", "Opção D"],
        "indiceCorreto": 3,
        "explicacaoPista": "Confirmação objetiva do dado técnico, deixando a dedução do culpado para o jogador."
      }
    }
  ],
  "solucao": {
    "culpadoId": "id_exato_do_culpado",
    "culpadoNome": "Nome exato do culpado",
    "motivacao": "Explicação realista e completa da motivação.",
    "dinamicaCrime": "Reconstrução cronológica passo a passo de como o crime aconteceu de verdade.",
    "pistasChave": [
      "Como o detalhe do Envelope X cruza com o detalhe do Envelope Y e desmonta a versão do culpado",
      "Segunda conexão lógica entre documentos",
      "Terceira conexão lógica entre documentos"
    ],
    "porQueInocentes": [
      { "nome": "Nome inocente", "explicacao": "O que essa pessoa realmente estava fazendo e por que as pistas contra ela eram coincidência ou outro segredo." }
    ]
  }
}`;

    const userPrompt = `Monte um inquérito criminal realista, extenso e envolvente para a Central de Investigação AJR:
- Tema: ${tema}
- Crime: ${crime}
- Dificuldade: ${dificuldade}
- Suspeitos (${suspeitos.length}):
${listaSuspeitosTexto}
Lembre-se: nos envelopes 1 a 5 coloque APENAS fatos, registros e depoimentos crus, sem jamais interpretar pistas ou confirmar o culpado no envelope 5. Retorne APENAS o JSON válido.`;

    const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${GROQ_API_KEY}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        model: modeloEscolhido,
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt }
        ],
        temperature: 0.7,
        max_tokens: 7500,
        response_format: { type: 'json_object' }
      })
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      const groqMsg = errorData?.error?.message || `HTTP ${response.status}`;
      return res.status(response.status).json({ error: `Groq (${modeloEscolhido}): ${groqMsg}` });
    }

    const data = await response.json();
    const conteudoJson = JSON.parse(data.choices[0].message.content);

    return res.status(200).json(conteudoJson);
  } catch (error) {
    return res.status(500).json({ error: `Erro interno: ${error.message}` });
  }
}
