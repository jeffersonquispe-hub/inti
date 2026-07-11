import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import path from 'path';
import { GoogleGenAI } from '@google/genai';
import {
  initDatabase,
  findTheme,
  findRelatedTheme,
  getCorpus,
  saveCorpus,
  deleteResourceFromDB,
  getFewShotExamples,
  findRelatedOraciones,
  addFeedback,
  getFeedback,
  deleteFeedback
} from './db.js';

dotenv.config();

// Ensure Vertex AI credentials are set
if (!process.env.GOOGLE_APPLICATION_CREDENTIALS) {
  process.env.GOOGLE_APPLICATION_CREDENTIALS = 'C:/Users/user/Make-agents/secrets/credentials.json';
}

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());
app.use(express.static('public'));

// Initialize Gemini Client
const ai = new GoogleGenAI({
  project: process.env.GOOGLE_CLOUD_PROJECT || 'testeducad',
  location: process.env.GOOGLE_CLOUD_REGION || 'us-central1',
  vertexai: true
});

// NLU Schema for structured output
const nluSchema = {
  type: 'OBJECT',
  properties: {
    tema: { 
      type: 'STRING', 
      description: 'El tema o recurso solicitado por el usuario (palabra clave en español o el id_tema del corpus). Si no hay un tema identificable, colocar cadena vacía.' 
    },
    sentimiento: { 
      type: 'STRING', 
      enum: ['neutro', 'positivo', 'negativo'],
      description: 'El sentimiento o estado de ánimo del docente en su mensaje.' 
    },
    idioma: {
      type: 'STRING',
      enum: ['es', 'qu'],
      description: 'El idioma en que está redactado el mensaje principal: "es" para español, "qu" para quechua.'
    }
  },
  required: ['tema', 'sentimiento', 'idioma']
};

/**
 * Genera las instrucciones dinámicas del NLU inyectando el estado actual del corpus y ejemplos few-shot
 */
async function getNLUSystemInstruction() {
  const corpus = await getCorpus();
  let context = 'Temas, alias y vocabularios válidos en el corpus:\n';
  corpus.forEach(item => {
    const aliases = item.alias ? item.alias.join(', ') : '';
    const words = item.vocabulario ? item.vocabulario.map(v => `${v.es}/${v.qu}`).join(', ') : '';
    context += `- id_tema: "${item.id_tema}" (alias: ${aliases}) (vocabulario: ${words})\n`;
  });

  // Fetch Collao Quechua few-shot examples
  const fewShots = await getFewShotExamples();
  let fewShotText = '\nEjemplos de referencia para clasificar sentimiento e idioma (Quechua Collao/Español):\n';
  fewShots.forEach(ex => {
    fewShotText += `- Mensaje: "${ex.quechua}" (Traducción: "${ex.espanol}") -> sentimiento: "${ex.etiqueta_gold.toLowerCase()}", idioma: "qu"\n`;
  });
  
  // Add some Spanish examples
  fewShotText += `- Mensaje: "Muchas gracias por tu ayuda, me sirve bastante" -> sentimiento: "positivo", idioma: "es"\n`;
  fewShotText += `- Mensaje: "necesito con urgencia los animales por favor" -> sentimiento: "negativo", idioma: "es"\n`;
  fewShotText += `- Mensaje: "Hola, me gustaría tener vocabulario sobre el cuerpo" -> sentimiento: "neutro", idioma: "es"\n`;

  return `Eres un analizador NLU experto en bilingüismo español-quechua.
Analiza el mensaje de un docente para extraer el tema solicitado, clasificar el sentimiento e identificar el idioma del mensaje.

${context}
${fewShotText}

INSTRUCCIONES DE EXTRACCIÓN:
1. tema: Extrae el tema de la consulta del usuario. Debe ser el "id_tema" de la lista de arriba si coincide con lo solicitado (por ejemplo, si pide "waka" o "animales de la granja", extrae "animales_granja"). Si es otro tema inexistente, extrae una palabra clave limpia en español (ej. "guitarra eléctrica").
2. sentimiento: Clasifica el sentimiento del docente en una de estas tres categorías:
   - "positivo": expresiones de gran alegría, agradecimiento efusivo o entusiasmo (ej. "muchas gracias", "excelente", "ancha kusisqa").
   - "negativo": expresiones de apuro, urgencia, impaciencia, presión, frustración, cansancio, tristeza o enojo (ej. "urgente", "ya", "necesito ya", "llakisqa", "molesto", "rápido").
   - "neutro": consultas normales, informativas, saludos estándar o sin carga emocional evidente (ej. "Allillanmi yachachiq" es un saludo estándar neutro).
3. idioma: Detecta el idioma principal de la consulta: "es" (español) o "qu" (quechua).

Responde únicamente con el formato JSON solicitado.`;
}

/**
 * 1. NLU extraction using Gemini 2.5 Flash
 */
async function nluExtract(userMessage) {
  try {
    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: `Analiza el siguiente mensaje de un docente:\n\n"${userMessage}"`,
      config: {
        systemInstruction: await getNLUSystemInstruction(),
        responseMimeType: 'application/json',
        responseSchema: nluSchema
      }
    });

    const result = JSON.parse(response.text);
    return {
      tema: result.tema || '',
      sentimiento: result.sentimiento || 'neutro',
      idioma: result.idioma || 'es'
    };
  } catch (err) {
    console.error('NLU Extraction failed, falling back to basic parsing:', err.message);
    let sentimiento = 'neutro';
    let idioma = 'es';
    if (/allillanchu|imaynalla|munani|sutiy|kashani|t'ika|sumaq|anchay|qoway|waka|khuchi/i.test(userMessage)) {
      idioma = 'qu';
    }
    if (/ya|rapido|urgente|ahora|hoy|phiñasqa|llakisqa|cansado|molesto/i.test(userMessage)) {
      sentimiento = 'negativo';
    } else if (/gracias|sulpay|kusisqa|excelente|bien/i.test(userMessage)) {
      sentimiento = 'positivo';
    }
    return { tema: userMessage, sentimiento, idioma };
  }
}

/**
 * 2. Response composition using Gemini 2.5 Flash
 */
async function composeResponse(sentiment, resourceData, requestedTopic, relatedTopicSuggestion, idioma, relatedOraciones = []) {
  try {
    let systemInstruction = `Eres Inti, un asistente conversacional empático y confiable para docentes de primaria que enseñan en quechua.
Misión: Proporcionar recursos en quechua listos para usar (vocabulario y micro-recursos) de manera rápida y estructurada.

IDIOMA DE RESPUESTA Y REGLAS CLAVE:
- Si el idioma del usuario es 'qu' (Quechua): ¡Debes responderle y hablarle 100% en Quechua Sureño! En este caso particular, tienes permitido conversar, explicar y redactar la respuesta en Quechua Sureño de manera libre y generativa sin necesidad de validación del corpus para las partes de conversación/explicación.
- Si el idioma del usuario es 'es' (Español): Debes responder en Español. Tienes prohibido generar, inventar o traducir de forma libre cualquier palabra en quechua (el vocabulario y micro-recursos en quechua que le proporciones deben ser 100% idénticos al corpus validado, copiados verbatim).

REGLAS DE TONO (Para respuestas en Español):
- positivo: Tono muy alegre, agradecido y servicial.
- neutro: Tono amigable, informativo y ligeramente conversacional. Ofrece una pregunta proactiva al final.
- negativo: Tono muy empático, reafirmante, comprensivo y enfocado en solucionar la necesidad rápidamente.

REGLAS DE TONO (Para respuestas en Quechua Sureño):
- positivo: Tono alegre (kusisqa), usando expresiones cálidas.
- neutro: Tono claro, directo y de ayuda (allillan).
- negativo: Tono empático, comprensivo y de apoyo (llakisqa/phiñasqa).

REGLAS GLOBALES:
1. El usuario NO debe saber que analizas su estado de ánimo (está prohibido decir "veo que estás apurado/frustrado/llakisqa").
2. Formatea la respuesta estrictamente en Markdown.`;

    let prompt = '';
    
    if (resourceData) {
      // Success Case
      const vocabStr = resourceData.vocabulario.map(v => `* ${v.es}: ${v.qu}`).join('\n');
      const microStr = resourceData.micro_recursos.map(m => {
        if (m.tipo === 'adivinanza') {
          return `Te dejo una adivinanza: \`${m.contenido}\` (${m.traduccion})`;
        } else {
          return `Y una frase de ejemplo: \`"${m.contenido}"\` (${m.traduccion})`;
        }
      }).join('\n');

      // Collao Dynamic Reference Sentences
      let collaoStr = '';
      if (relatedOraciones && relatedOraciones.length > 0) {
        collaoStr = '\n\n**Oraciones complementarias de referencia (Quechua Collao):**\n' +
          relatedOraciones.map(o => `* "${o.quechua}" (${o.espanol})`).join('\n');
      }
      
      prompt = `Genera la respuesta para el docente en el idioma: ${idioma === 'qu' ? 'Quechua Sureño' : 'Español'}.
Sentimiento detectado: ${sentiment}
Tema solicitado: ${resourceData.id_tema}
Fuente original a citar: ${resourceData.fuente}

Vocabulario que debes incluir exactamente:
${vocabStr}

Micro-recurso que debes incluir exactamente:
${microStr}
${collaoStr}

Instrucción de composición:
Escribe un mensaje de saludo e introducción adaptado al sentimiento del docente y redactado en el idioma de respuesta (${idioma === 'qu' ? 'Quechua Sureño' : 'Español'}). Presenta el vocabulario anterior, el micro-recurso y las oraciones complementarias de referencia (si están disponibles), citando la fuente original. Termina con un cierre adecuado en el mismo idioma.`;
    } else {
      // Not Found Case
      const suggestionTextEs = relatedTopicSuggestion 
        ? `¿Quizás te sirva el vocabulario de '${relatedTopicSuggestion.alias[0]}'?` 
        : '¿Hay algún otro tema en el que te pueda ayudar?';
      
      const suggestionTextQu = relatedTopicSuggestion
        ? `¿Qawariyta munankichu kay yachayta: '${relatedTopicSuggestion.alias[0]}'?`
        : '¿Huk yachaykunata maskhasunchikchu?';

      prompt = `El tema solicitado ("${requestedTopic}") NO está en el corpus.
Idioma de respuesta deseado: ${idioma === 'qu' ? 'Quechua Sureño' : 'Español'}
Sentimiento del docente: ${sentiment}

Instrucción de composición:
Responde de manera honesta, transparente y proactiva. Explica que no tienes ese tema por el momento en el idioma seleccionado. Indica que has registrado la sugerencia para el equipo de lingüistas y ofrece la alternativa sugerida: "${idioma === 'qu' ? suggestionTextQu : suggestionTextEs}".`;
    }

    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: prompt,
      config: {
        systemInstruction,
        temperature: 0.3
      }
    });

    return response.text.trim();
  } catch (err) {
    console.error('Response composition failed:', err.message);
    if (idioma === 'qu') {
      if (resourceData) {
        const vocabStr = resourceData.vocabulario.map(v => `* ${v.es}: ${v.qu}`).join('\n');
        return `¡Allillanchu! Kaypi kapusunki resources yachaymanta ${resourceData.id_tema} (Fuente: ${resourceData.fuente}).\n\n${vocabStr}`;
      } else {
        return `Allillanchu. Manan kapuwan yachaymanta '${requestedTopic}'. Willayta yapasaqku. Huk yachayta munankichu?`;
      }
    } else {
      if (resourceData) {
        const vocabStr = resourceData.vocabulario.map(v => `* ${v.es}: ${v.qu}`).join('\n');
        return `¡Hola! Aquí tienes el material sobre ${resourceData.id_tema} (Fuente: ${resourceData.fuente}).\n\n${vocabStr}`;
      } else {
        return `Hola. Por el momento no tengo un listado para '${requestedTopic}'. He registrado tu sugerencia para que nuestro equipo la evalúe. ¿Quizás te sirva otro tema?`;
      }
    }
  }
}

// --- API ENDPOINTS ---

/**
 * Endpoint principal de chat (CORE: Orquestación)
 */
app.post('/api/chat', async (req, res) => {
  const startTime = Date.now();
  const { message } = req.body;

  if (!message || message.trim() === '') {
    return res.status(400).json({ error: 'El mensaje no puede estar vacío.' });
  }

  try {
    // 1. NLU Extraction (Tema, Sentimiento e Idioma)
    const { tema, sentimiento, idioma } = await nluExtract(message);

    // 2. Retrieval from Corpus
    let resourceData = await findTheme(tema);
    let relatedTopicSuggestion = null;
    let relatedOraciones = [];

    // 3. Fallback / Suggestion if not found
    if (!resourceData && tema) {
      relatedTopicSuggestion = await findRelatedTheme(tema);
    }

    // 4. Retrieve contextual sentences from Collao corpus if resource is found
    if (resourceData) {
      const vocabWords = resourceData.vocabulario.flatMap(v => [v.es, v.qu]);
      relatedOraciones = await findRelatedOraciones(vocabWords);
    }

    // 5. Response Composition
    const responseText = await composeResponse(
      sentimiento, 
      resourceData, 
      tema, 
      relatedTopicSuggestion, 
      idioma,
      relatedOraciones
    );

    const latency = Date.now() - startTime;

    // Log internally
    console.log(`[CHAT LOG] Message: "${message}" | Sentiment: ${sentimiento} | Lang: ${idioma} | Topic: "${tema}" | Match: ${!!resourceData} | Latency: ${latency}ms`);

    res.json({
      response: responseText,
      sentimiento,
      tema,
      idioma,
      corpusMatched: !!resourceData,
      latency
    });
  } catch (err) {
    console.error('Error processing chat message:', err);
    res.status(500).json({ error: 'Ocurrió un error al procesar el mensaje.' });
  }
});

/**
 * Endpoints del Corpus Manager (CRUD)
 */
app.get('/api/corpus', async (req, res) => {
  res.json(await getCorpus());
});

app.post('/api/corpus', async (req, res) => {
  const resource = req.body;

  if (!resource.id_tema || !resource.fuente || !resource.vocabulario) {
    return res.status(400).json({ error: 'id_tema, fuente y vocabulario son campos requeridos.' });
  }

  const corpus = await getCorpus();
  const updatedList = corpus.filter(item => item.id_tema !== resource.id_tema);
  updatedList.push(resource);

  if (await saveCorpus(updatedList)) {
    res.json({ success: true, message: 'Recurso guardado correctamente.' });
  } else {
    res.status(500).json({ error: 'No se pudo escribir en el corpus.' });
  }
});

app.delete('/api/corpus/:id', async (req, res) => {
  const { id } = req.params;
  if (await deleteResourceFromDB(id)) {
    res.json({ success: true, message: 'Recurso eliminado correctamente.' });
  } else {
    res.status(500).json({ error: 'No se pudo eliminar el recurso.' });
  }
});

/**
 * Endpoints de Feedback Human-in-the-Loop
 */
app.post('/api/feedback', async (req, res) => {
  const fb = req.body;
  if (!fb.user_message || !fb.ai_response || !fb.feedback_type) {
    return res.status(400).json({ error: 'Faltan campos obligatorios para guardar el feedback.' });
  }

  if (await addFeedback(fb)) {
    res.json({ success: true, message: 'Feedback registrado con éxito. ¡Gracias por ayudarnos!' });
  } else {
    res.status(500).json({ error: 'No se pudo almacenar el feedback.' });
  }
});

app.get('/api/feedback', async (req, res) => {
  res.json(await getFeedback());
});

app.delete('/api/feedback/:id', async (req, res) => {
  const { id } = req.params;
  if (await deleteFeedback(id)) {
    res.json({ success: true, message: 'Registro de feedback eliminado correctamente.' });
  } else {
    res.status(500).json({ error: 'No se pudo eliminar el registro de feedback.' });
  }
});

// Start Server
initDatabase()
  .then(() => {
    app.listen(PORT, () => {
      console.log(`Inti Server running on http://localhost:${PORT}`);
    });
  })
  .catch(err => {
    console.error('Error inicializando la base de datos:', err.message);
    process.exit(1);
  });
