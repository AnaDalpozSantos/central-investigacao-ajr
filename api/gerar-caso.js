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

    const systemPrompt = `Você é o Diretor-Chefe de Inteligência Criminal e Roteirista Principal da "Central de Investigação AJR".
Crie um caso criminal investigativo profundo, imersivo, realista e lógico em Português do Brasil, estritamente em JSON válido.

DIRETRIZES DE PROFUNDIDADE E NARRATIVA:
1. O culpado real DEVE ser exatamente UM dos suspeitos fornecidos.
2. ESCALA E RITMO: Escreva textos bem desenvolvidos, cinematográficos e ricos em detalhes concretos (horários exatos, locais, objetos, relações pessoais, segredos financeiros ou afetivos). Evite enrolação genérica — cada parágrafo deve trazer um fato, tensão ou pista útil.
3. DÚVIDA REAL (PISTAS FALSAS): TODOS os suspeitos inocentes devem ter segredos comprometedores, motivos fortes e atitudes suspeitas (ex.: mentir sobre onde estavam por outro motivo, apagar mensagens, ter dívidas ou brigas recentes com a vítima).
4. PROGRESSÃO DOS ENVELOPES:
   - Resumo da Ocorrência: Mínimo de 3 parágrafos bem detalhados descrevendo a cena do crime, quem encontrou, condições do local, horário estimado e o clima do caso.
   - Envelopes 1, 2 e 3: Devem incriminar fortemente 2 ou 3 suspeitos INOCENTES, criando teorias plausíveis que façam o jogador duvidar de quem é o verdadeiro culpado.
   - Envelope 2 (Chat): Deve conter de 6 a 8 mensagens naturais e tensas, revelando conflitos, ameaças veladas ou horários contraditórios.
   - Envelope 4 (Ponto de Virada): Evidência robusta que derruba o álibi aparentemente perfeito do verdadeiro culpado e começa a inocentar os suspeitos errados.
   - Envelope 5 (Prova Definitiva): Laudo técnico/pericial detalhado que amarra todas as pontas soltas e aponta sem sombra de dúvida para o culpado.
5. DOCUMENTOS RICOS: Cada laudo, depoimento ou extrato deve ter pelo menos 2 a 3 parágrafos substanciais com falas diretas (entre aspas) ou dados técnicos realistas.

FORMATO JSON OBRIGATÓRIO:
{
  "codigoCaso": "AJR-2026-8412",
  "titulo": "Título marcante do caso",
  "crime": "${crime}",
  "dificuldade": "${dificuldade}",
  "resumoOcorrencia": "Boletim inicial extenso (3+ parágrafos) detalhando a cena do crime, vítima, contexto, horários e primeiros achados.",
  "fichasSuspeitos": [
    {
      "id": "mesmo_id_enviado",
      "nome": "Nome",
      "ocupacao": "Profissão e relação detalhada com a vítima",
      "alibiInicial": "Álibi declarado com horários, locais e possíveis testemunhas",
      "perfilPsicologico": "Perfil detalhado, comportamento no interrogatório e um segredo ou tensão conhecida"
    }
  ],
  "envelopes": [
    {
      "numero": 1,
      "titulo": "Envelope 01 — Cena do Crime e Primeiros Depoimentos",
      "descricaoGeral": "Contexto envolvente do que foi coletado nas primeiras horas.",
      "documentos": [
        { "tipo": "laudo", "titulo": "Relatório da Perícia Criminal", "conteudo": "Texto extenso (2-3 parágrafos) com detalhes técnicos, objetos encontrados, horários e indícios que parecem apontar para um inocente." },
        { "tipo": "depoimento", "titulo": "Depoimento de Testemunha / Suspeito", "conteudo": "Relato detalhado (2-3 parágrafos) com falas entre aspas, tensões e uma contradição chamativa." }
      ],
      "questionario": {
        "pergunta": "Pergunta investigativa sobre a principal contradição deste envelope",
        "opcoes": ["Opção A", "Opção B", "Opção C", "Opção D"],
        "indiceCorreto": 0,
        "explicacaoPista": "Explicação clara conectando os detalhes do envelope."
      }
    },
    {
      "numero": 2,
      "titulo": "Envelope 02 — Quebra de Sigilo Telefônico",
      "descricaoGeral": "Contexto da interceptação das mensagens e por que elas chamam atenção.",
      "documentos": [
        {
          "tipo": "chat",
          "contato": "Conversa Interceptada",
          "plataforma": "WhatsApp",
          "mensagens": [
            { "remetente": "Nome A", "hora": "21:14", "texto": "Mensagem detalhada 1", "proprio": false },
            { "remetente": "Nome B", "hora": "21:15", "texto": "Mensagem detalhada 2", "proprio": true },
            { "remetente": "Nome A", "hora": "21:17", "texto": "Mensagem detalhada 3", "proprio": false },
            { "remetente": "Nome B", "hora": "21:19", "texto": "Mensagem detalhada 4", "proprio": true },
            { "remetente": "Nome A", "hora": "21:22", "texto": "Mensagem detalhada 5", "proprio": false },
            { "remetente": "Nome B", "hora": "21:25", "texto": "Mensagem detalhada 6", "proprio": true }
          ]
        },
        { "tipo": "depoimento", "titulo": "Termo de Declaração Complementar", "conteudo": "Texto desenvolvido (2 parágrafos) de outro suspeito tentando justificar um segredo que o faz parecer culpado." }
      ],
      "questionario": {
        "pergunta": "Pergunta sobre as mensagens e o conflito revelado",
        "opcoes": ["Opção A", "Opção B", "Opção C", "Opção D"],
        "indiceCorreto": 1,
        "explicacaoPista": "Análise aprofundada da pista."
      }
    },
    {
      "numero": 3,
      "titulo": "Envelope 03 — Rastro Digital e Financeiro",
      "descricaoGeral": "Análise de movimentações bancárias e rastros em redes sociais.",
      "documentos": [
        {
          "tipo": "rede_social",
          "usuario": "@suspeito",
          "horarioPost": "23:40",
          "legenda": "Postagem detalhada com detalhe sutil de fundo ou horário suspeito",
          "comentarios": ["@outro1: Comentário revelador", "@outro2: Resposta que aumenta a suspeita"]
        },
        { "tipo": "extrato", "titulo": "Relatório de Movimentação Financeira Suspeita", "conteudo": "Texto extenso (2-3 parágrafos) detalhando transferências, valores, datas e um motivo financeiro forte contra um suspeito inocente (ou pista oculta do culpado)." }
      ],
      "questionario": {
        "pergunta": "Qual inconsistência digital ou financeira foi detectada?",
        "opcoes": ["Opção A", "Opção B", "Opção C", "Opção D"],
        "indiceCorreto": 2,
        "explicacaoPista": "Análise da pista."
      }
    },
    {
      "numero": 4,
      "titulo": "Envelope 04 — O Ponto de Virada",
      "descricaoGeral": "Evidência decisiva que muda completamente o rumo da investigação.",
      "documentos": [
        { "tipo": "laudo", "titulo": "Análise de Câmeras e Antenas ERB", "conteudo": "Relatório extenso (2-3 parágrafos) cruzando horários, geolocalização e imagens que desmontam o álibi do verdadeiro culpado." },
        { "tipo": "depoimento", "titulo": "Reinterrogatório sob Pressão", "conteudo": "Trecho detalhado (2 parágrafos) onde um inocente confessa seu segredo paralelo, explicando por que parecia culpado mas provando que não cometeu o crime." }
      ],
      "questionario": {
        "pergunta": "Qual álibi foi invalidado pelas novas evidências?",
        "opcoes": ["Opção A", "Opção B", "Opção C", "Opção D"],
        "indiceCorreto": 0,
        "explicacaoPista": "Análise da pista."
      }
    },
    {
      "numero": 5,
      "titulo": "Envelope 05 — Laudo Pericial Conclusivo",
      "descricaoGeral": "A peça final que fecha o cerco contra o verdadeiro responsável.",
      "documentos": [
        { "tipo": "laudo", "titulo": "Perícia Forense Definitiva", "conteudo": "Relatório completo e detalhado (3 parágrafos) apresentando a prova material irrefutável que conecta o culpado à execução do crime." }
      ],
      "questionario": {
        "pergunta": "Qual elemento liga definitivamente o culpado ao crime?",
        "opcoes": ["Opção A", "Opção B", "Opção C", "Opção D"],
        "indiceCorreto": 3,
        "explicacaoPista": "Análise final."
      }
    }
  ],
  "solucao": {
    "culpadoId": "id_exato_do_culpado",
    "culpadoNome": "Nome exato do culpado",
    "motivacao": "Explicação completa e psicológica da motivação.",
    "dinamicaCrime": "Reconstrução passo a passo de como o crime foi planejado e executado.",
    "pistasChave": ["Pista 1 detalhada", "Pista 2 detalhada", "Pista 3 detalhada"],
    "porQueInocentes": [
      { "nome": "Nome inocente", "explicacao": "Explicação do segredo que o fazia parecer suspeito e por que é inocente." }
    ]
  }
}`;

    const userPrompt = `Crie um caso criminal completo, extenso e envolvente para a Central de Investigação AJR:
- Tema: ${tema}
- Crime: ${crime}
- Dificuldade: ${dificuldade}
- Suspeitos (${suspeitos.length}):
${listaSuspeitosTexto}
Capriche nos detalhes narrativos e nas pistas falsas contra inocentes. Retorne APENAS o JSON válido.`;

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
        temperature: 0.75,
        max_tokens: 7000,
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
