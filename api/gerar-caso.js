export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Método não permitido. Use POST.' });
  }

  const GROQ_API_KEY = process.env.GROQ_API_KEY;
  if (!GROQ_API_KEY) {
    return res.status(500).json({ error: 'Chave GROQ_API_KEY não configurada no servidor.' });
  }

  try {
    const {
      tema = 'Mistério Urbano Contemporâneo',
      dificuldade = 'Médio',
      crime = 'Homicídio Doloso',
      suspeitos = []
    } = req.body;

    if (!Array.isArray(suspeitos) || suspeitos.length < 4 || suspeitos.length > 8) {
      return res.status(400).json({ error: 'É necessário enviar entre 4 e 8 suspeitos.' });
    }

    const listaSuspeitosTexto = suspeitos
      .map((s, idx) => `${idx + 1}. ID: "${s.id}" | Nome: "${s.nome}"`)
      .join('\n');

    // =========================================================================
    // ÁREA DO SEU PROMPT PERSONALIZADO (Você poderá editar este texto depois!)
    // =========================================================================
    const systemPrompt = `Você é o Diretor-Chefe de Inteligência Criminal da "Central de Investigação AJR".
Sua missão é criar um caso criminal investigativo denso, realista, lógico e imprevisível em Português do Brasil, estruturado estritamente em JSON válido.

REGRAS DE OURO DO ROTEIRO:
1. O culpado real DEVE ser exatamente UM dos suspeitos fornecidos pelo usuário. Escolha aleatoriamente — nunca favoreça o primeiro ou o último da lista.
2. TODOS os suspeitos devem ter motivos plausíveis, segredos comprometedores e contradições leves para gerar dúvida genuína nos jogadores.
3. A solução NÃO pode ser óbvia nos Envelopes 1 e 2. Nos Envelopes 1 a 3, plante pistas falsas convincentes apontando para inocentes.
4. O Envelope 4 deve conter o "ponto de virada" (uma contradição técnica, horário, registro digital ou laudo forense que derruba o álibi do verdadeiro culpado).
5. O Envelope 5 traz a prova pericial definitiva (exame final, quebra de sigilo ou confissão interceptada).
6. Adapte o nível de sutileza das pistas à dificuldade escolhida ("${dificuldade}").
7. Inclua evidências visuais ricas simulando telas reais: chats de celular (estilo WhatsApp), postagens em redes sociais (estilo Instagram/X), registros bancários e laudos forenses.

FORMATO DE SAÍDA OBRIGATÓRIO (JSON EXATO, SEM MARKDOWN EXTRA):
{
  "codigoCaso": "AJR-2026-XXXX",
  "titulo": "Título cinematográfico do caso",
  "crime": "${crime}",
  "dificuldade": "${dificuldade}",
  "resumoOcorrencia": "Boletim inicial detalhado da cena do crime, data, hora estimada e vítima.",
  "fichasSuspeitos": [
    {
      "id": "mesmo_id_enviado",
      "nome": "Nome do Suspeito",
      "ocupacao": "Profissão e relação com a vítima",
      "alibiInicial": "Versão oficial declarada no primeiro depoimento",
      "perfilPsicologico": "Traços comportamentais e histórico relevante"
    }
  ],
  "envelopes": [
    {
      "numero": 1,
      "titulo": "Envelope 01 — Cena do Crime e Primeiros Depoimentos",
      "descricaoGeral": "Contextualização da abertura deste envelope.",
      "documentos": [
        {
          "tipo": "laudo",
          "titulo": "Relatório Preliminar da Perícia",
          "conteudo": "Texto técnico detalhado com horários, objetos encontrados e vestígios."
        },
        {
          "tipo": "depoimento",
          "titulo": "Transcrição de Oitiva Inicial",
          "conteudo": "Relato com detalhes que serão testados mais adiante."
        }
      ],
      "questionario": {
        "pergunta": "Pergunta investigativa obrigatória sobre as contradições deste envelope",
        "opcoes": ["Opção A", "Opção B", "Opção C", "Opção D"],
        "indiceCorreto": 0,
        "explicacaoPista": "Explicação curta que aparece após o grupo responder."
      }
    },
    {
      "numero": 2,
      "titulo": "Envelope 02 — Quebra de Sigilo Telefônico",
      "descricaoGeral": "Interceptações de mensagens extraídas dos aparelhos apreendidos.",
      "documentos": [
        {
          "tipo": "chat",
          "contato": "Nome do Contato / Grupo",
          "plataforma": "WhatsApp",
          "mensagens": [
            { "remetente": "Nome A", "hora": "21:14", "texto": "Mensagem realista", "proprio": false },
            { "remetente": "Nome B", "hora": "21:16", "texto": "Resposta com detalhe crucial", "proprio": true }
          ]
        }
      ],
      "questionario": {
        "pergunta": "Pergunta analítica sobre os horários ou intenções reveladas nas mensagens",
        "opcoes": ["Opção A", "Opção B", "Opção C", "Opção D"],
        "indiceCorreto": 1,
        "explicacaoPista": "Análise da pista."
      }
    },
    {
      "numero": 3,
      "titulo": "Envelope 03 — Rastro Digital e Redes Sociais",
      "descricaoGeral": "Postagens públicas, stories arquivados e movimentações financeiras.",
      "documentos": [
        {
          "tipo": "rede_social",
          "usuario": "@arroba_suspeito",
          "horarioPost": "Há 2 dias · 23:40",
          "legenda": "Texto da publicação com pista sutil no fundo ou horário",
          "comentarios": ["@outro: Comentário suspeito"]
        },
        {
          "tipo": "extrato",
          "titulo": "Movimentação Bancária / PIX Suspeito",
          "conteudo": "Detalhes de valores, destinatários e horários."
        }
      ],
      "questionario": {
        "pergunta": "Qual inconsistência digital foi detectada neste envelope?",
        "opcoes": ["Opção A", "Opção B", "Opção C", "Opção D"],
        "indiceCorreto": 2,
        "explicacaoPista": "Análise da pista."
      }
    },
    {
      "numero": 4,
      "titulo": "Envelope 04 — O Ponto de Virada",
      "descricaoGeral": "Novas evidências que desmontam o principal álibi da investigação.",
      "documentos": [
        {
          "tipo": "laudo",
          "titulo": "Análise de Antenas ERB e Câmeras de Segurança",
          "conteudo": "Prova técnica que contradiz o depoimento do verdadeiro culpado."
        }
      ],
      "questionario": {
        "pergunta": "Qual álibi foi oficialmente invalidado por esta prova?",
        "opcoes": ["Opção A", "Opção B", "Opção C", "Opção D"],
        "indiceCorreto": 0,
        "explicacaoPista": "Análise da pista."
      }
    },
    {
      "numero": 5,
      "titulo": "Envelope 05 — Laudo Pericial Conclusivo",
      "descricaoGeral": "Material final antes da emissão do Mandado de Prisão.",
      "documentos": [
        {
          "tipo": "laudo",
          "titulo": "Perícia Final de DNA / Balística / Digital",
          "conteudo": "Evidência irrefutável conectando o culpado à cena ou instrumento do crime."
        }
      ],
      "questionario": {
        "pergunta": "Qual elemento conecta definitivamente o autor ao crime?",
        "opcoes": ["Opção A", "Opção B", "Opção C", "Opção D"],
        "indiceCorreto": 3,
        "explicacaoPista": "Análise final."
      }
    }
  ],
  "solucao": {
    "culpadoId": "id_exato_do_culpado",
    "culpadoNome": "Nome exato do culpado",
    "motivacao": "Explicação profunda do porquê o culpado cometeu o crime.",
    "dinamicaCrime": "Passo a passo cronológico de como o crime foi executado e como tentou encobrir.",
    "pistasChave": [
      "Pista decisiva 1 (Envelope X)",
      "Pista decisiva 2 (Envelope Y)",
      "Pista decisiva 3 (Envelope Z)"
    ],
    "porQueInocentes": [
      {
        "nome": "Nome de cada suspeito inocente",
        "explicacao": "Por que parecia suspeito e o que prova sua inocência."
      }
    ]
  }
}`;

    const userPrompt = `Crie agora um caso criminal completo para a Central de Investigação AJR com os seguintes parâmetros:
- Tema / Cenário: ${tema}
- Natureza do Crime: ${crime}
- Nível de Dificuldade: ${dificuldade}
- Suspeitos Cadastrados (${suspeitos.length} pessoas):
${listaSuspeitosTexto}

Garanta que todos os ${suspeitos.length} suspeitos participem ativamente da trama, apareçam nos documentos/chats e tenham suas fichas preenchidas. Retorne APENAS o JSON.`;

    const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${GROQ_API_KEY}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        model: 'llama-3.3-70b-versatile',
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt }
        ],
        temperature: 0.85,
        max_tokens: 7500,
        response_format: { type: 'json_object' }
      })
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error('Erro Groq:', errorText);
      return res.status(response.status).json({ error: 'Falha na geração do caso pela IA.', detalhes: errorText });
    }

    const data = await response.json();
    const conteudoJson = JSON.parse(data.choices[0].message.content);

    return res.status(200).json(conteudoJson);
  } catch (error) {
    console.error('Erro interno:', error);
    return res.status(500).json({ error: 'Erro interno ao processar o dossiê criminal.' });
  }
}