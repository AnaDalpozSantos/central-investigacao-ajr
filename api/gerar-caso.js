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

    // Prioriza modelos mais rápidos/modernos disponíveis na conta
    const modeloEscolhido =
      modelosDisponiveis.find(id => /llama-4|llama-3\.3|llama-3\.1|qwen|gpt-oss/i.test(id)) ||
      modelosDisponiveis[0];

    const listaSuspeitosTexto = suspeitos
      .map((s, idx) => `${idx + 1}. ID: "${s.id}" | Nome: "${s.nome}"`)
      .join('\n');

    const systemPrompt = `Você é o Diretor-Chefe de Inteligência Criminal da "Central de Investigação AJR".
Crie um caso criminal investigativo realista e lógico em Português do Brasil, estritamente em JSON válido.

REGRAS:
1. O culpado real DEVE ser exatamente UM dos suspeitos fornecidos.
2. TODOS os suspeitos devem ter motivos e contradições leves.
3. Envelopes 1 a 3: pistas falsas apontando para inocentes.
4. Envelope 4: ponto de virada que derruba o álibi do culpado.
5. Envelope 5: prova pericial definitiva.

FORMATO JSON OBRIGATÓRIO:
{
  "codigoCaso": "AJR-2026-8412",
  "titulo": "Título do caso",
  "crime": "${crime}",
  "dificuldade": "${dificuldade}",
  "resumoOcorrencia": "Boletim inicial detalhado da cena do crime, data, hora e vítima.",
  "fichasSuspeitos": [
    {
      "id": "mesmo_id_enviado",
      "nome": "Nome",
      "ocupacao": "Profissão e relação com a vítima",
      "alibiInicial": "Álibi declarado",
      "perfilPsicologico": "Perfil resumido"
    }
  ],
  "envelopes": [
    {
      "numero": 1,
      "titulo": "Envelope 01 — Cena do Crime e Primeiros Depoimentos",
      "descricaoGeral": "Contexto do envelope.",
      "documentos": [
        { "tipo": "laudo", "titulo": "Relatório da Perícia", "conteudo": "Detalhes técnicos e horários." },
        { "tipo": "depoimento", "titulo": "Depoimento Inicial", "conteudo": "Relato com detalhe importante." }
      ],
      "questionario": {
        "pergunta": "Pergunta sobre contradição deste envelope",
        "opcoes": ["Opção A", "Opção B", "Opção C", "Opção D"],
        "indiceCorreto": 0,
        "explicacaoPista": "Explicação curta."
      }
    },
    {
      "numero": 2,
      "titulo": "Envelope 02 — Quebra de Sigilo Telefônico",
      "descricaoGeral": "Mensagens interceptadas.",
      "documentos": [
        {
          "tipo": "chat",
          "contato": "Conversa Interceptada",
          "plataforma": "WhatsApp",
          "mensagens": [
            { "remetente": "Nome A", "hora": "21:14", "texto": "Mensagem 1", "proprio": false },
            { "remetente": "Nome B", "hora": "21:16", "texto": "Mensagem 2", "proprio": true }
          ]
        }
      ],
      "questionario": {
        "pergunta": "Pergunta sobre as mensagens",
        "opcoes": ["Opção A", "Opção B", "Opção C", "Opção D"],
        "indiceCorreto": 1,
        "explicacaoPista": "Análise da pista."
      }
    },
    {
      "numero": 3,
      "titulo": "Envelope 03 — Rastro Digital e Financeiro",
      "descricaoGeral": "Redes sociais e transações.",
      "documentos": [
        {
          "tipo": "rede_social",
          "usuario": "@suspeito",
          "horarioPost": "23:40",
          "legenda": "Texto da postagem com pista",
          "comentarios": ["@outro: Comentário"]
        },
        { "tipo": "extrato", "titulo": "Transferência PIX Suspeita", "conteudo": "Detalhes da transação." }
      ],
      "questionario": {
        "pergunta": "Qual inconsistência digital foi detectada?",
        "opcoes": ["Opção A", "Opção B", "Opção C", "Opção D"],
        "indiceCorreto": 2,
        "explicacaoPista": "Análise da pista."
      }
    },
    {
      "numero": 4,
      "titulo": "Envelope 04 — O Ponto de Virada",
      "descricaoGeral": "Evidência que desmonta o álibi principal.",
      "documentos": [
        { "tipo": "laudo", "titulo": "Câmeras e Antenas ERB", "conteudo": "Prova que contraria o álibi do culpado." }
      ],
      "questionario": {
        "pergunta": "Qual álibi foi invalidado?",
        "opcoes": ["Opção A", "Opção B", "Opção C", "Opção D"],
        "indiceCorreto": 0,
        "explicacaoPista": "Análise da pista."
      }
    },
    {
      "numero": 5,
      "titulo": "Envelope 05 — Laudo Pericial Conclusivo",
      "descricaoGeral": "Prova final.",
      "documentos": [
        { "tipo": "laudo", "titulo": "Perícia Definitiva", "conteudo": "Evidência irrefutável contra o culpado." }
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
    "motivacao": "Motivação completa.",
    "dinamicaCrime": "Como o crime ocorreu.",
    "pistasChave": ["Pista 1", "Pista 2", "Pista 3"],
    "porQueInocentes": [
      { "nome": "Nome inocente", "explicacao": "Por que é inocente." }
    ]
  }
}`;

    const userPrompt = `Crie um caso criminal completo para a Central de Investigação AJR:
- Tema: ${tema}
- Crime: ${crime}
- Dificuldade: ${dificuldade}
- Suspeitos (${suspeitos.length}):
${listaSuspeitosTexto}
Retorne APENAS o JSON válido.`;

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
        max_tokens: 4000,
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
