import 'dotenv/config';
import fs from 'fs';
import path from 'path';
import { createClient } from '@supabase/supabase-js';

const CSV_PATH = path.resolve('corpus_test_CORREGIDO - corpus_test_CORREGIDO.csv');
const CORPUS_JSON_PATH = path.resolve('corpus.json');

const SUPABASE_URL = (process.env.SUPABASE_URL || '').trim();
const SUPABASE_SERVICE_ROLE_KEY = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();

if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
  throw new Error('Faltan SUPABASE_URL y/o SUPABASE_SERVICE_ROLE_KEY en las variables de entorno. Revisa el archivo .env.');
}

// El backend usa la service_role key (acceso servidor-a-servidor, bypassa RLS).
// Nunca exponer esta clave al cliente/frontend.
const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

// Los errores de PostgREST/supabase-js a veces traen `message` vacío pero
// datos útiles en `details`/`hint`/`code`; se serializa completo para depurar.
function describeError(error) {
  if (!error) return 'error desconocido';
  const { message, details, hint, code } = error;
  return JSON.stringify({ message, details, hint, code });
}

// Setup: siembra datos iniciales desde los archivos locales si las tablas están vacías
export async function initDatabase() {
  await seedCorpusIfEmpty();
  await seedOracionesIfEmpty();
}

async function seedCorpusIfEmpty() {
  const { count, error } = await supabase.from('recursos').select('*', { count: 'exact', head: true });
  if (error) {
    console.error('[DB INIT] Error checking recursos:', describeError(error));
    return;
  }

  if (count === 0 && fs.existsSync(CORPUS_JSON_PATH)) {
    try {
      const rawData = fs.readFileSync(CORPUS_JSON_PATH, 'utf8');
      const data = JSON.parse(rawData);
      const rows = data.map(item => ({
        id_tema: item.id_tema,
        alias: item.alias || [],
        vocabulario: item.vocabulario || [],
        micro_recursos: item.micro_recursos || [],
        fuente: item.fuente
      }));

      const { error: insertError } = await supabase.from('recursos').insert(rows);
      if (insertError) throw insertError;
      console.log(`[DB INIT] Migrated ${rows.length} resources from corpus.json to Supabase.`);
    } catch (err) {
      console.error('[DB INIT] Error migrating corpus.json:', describeError(err));
    }
  }
}

async function seedOracionesIfEmpty() {
  const { count, error } = await supabase.from('oraciones').select('*', { count: 'exact', head: true });
  if (error) {
    console.error('[DB INIT] Error checking oraciones:', describeError(error));
    return;
  }

  if (count === 0 && fs.existsSync(CSV_PATH)) {
    try {
      const csvText = fs.readFileSync(CSV_PATH, 'utf8');
      const records = parseCSV(csvText);

      const { error: insertError } = await supabase.from('oraciones').insert(records);
      if (insertError) throw insertError;
      console.log(`[DB INIT] Ingested ${records.length} sentences from Collao CSV corpus to Supabase.`);
    } catch (err) {
      console.error('[DB INIT] Error ingesting Collao CSV:', describeError(err));
    }
  }
}

// Custom simple CSV parser to handle quotes and commas properly
function parseCSV(csvText) {
  const lines = csvText.split(/\r?\n/);
  const result = [];

  for (let i = 1; i < lines.length; i++) { // Skip header line
    const line = lines[i].trim();
    if (!line) continue;

    const row = [];
    let inQuotes = false;
    let currentVal = '';

    for (let j = 0; j < line.length; j++) {
      const char = line[j];
      if (char === '"') {
        inQuotes = !inQuotes;
      } else if (char === ',' && !inQuotes) {
        row.push(currentVal.trim());
        currentVal = '';
      } else {
        currentVal += char;
      }
    }
    row.push(currentVal.trim());

    if (row.length >= 4) {
      result.push({
        quechua: row[0].replace(/^"|"$/g, '').trim(),
        espanol: row[1].replace(/^"|"$/g, '').trim(),
        emocion_original: row[2].replace(/^"|"$/g, '').trim(),
        etiqueta_gold: row[3].replace(/^"|"$/g, '').trim()
      });
    }
  }
  return result;
}

// Get all resources from Supabase
export async function getCorpus() {
  const { data, error } = await supabase.from('recursos').select('*');
  if (error) {
    console.error('Error fetching resources:', describeError(error));
    return [];
  }
  return data;
}

// Save resources to Supabase (adds or updates by id_tema)
export async function saveCorpus(data) {
  const rows = data.map(item => ({
    id_tema: item.id_tema,
    alias: item.alias || [],
    vocabulario: item.vocabulario || [],
    micro_recursos: item.micro_recursos || [],
    fuente: item.fuente
  }));

  const { error } = await supabase.from('recursos').upsert(rows, { onConflict: 'id_tema' });
  if (error) {
    console.error('Error saving resources:', describeError(error));
    return false;
  }
  return true;
}

// Delete a resource from Supabase
export async function deleteResourceFromDB(idTema) {
  const { error } = await supabase.from('recursos').delete().eq('id_tema', idTema);
  if (error) {
    console.error('Error deleting resource:', describeError(error));
    return false;
  }
  return true;
}

// Find a theme by exact id_tema, alias or vocabulary word
export async function findTheme(topicName) {
  if (!topicName) return null;
  const corpus = await getCorpus();
  const cleanTopic = topicName.toLowerCase().trim();

  // 1. Direct id_tema match
  let match = corpus.find(item => item.id_tema.toLowerCase() === cleanTopic);
  if (match) return match;

  // 2. Alias match
  match = corpus.find(item =>
    item.alias && item.alias.some(a => a.toLowerCase() === cleanTopic)
  );
  if (match) return match;

  // 2.5 Vocabulario match (exact word in Spanish or Quechua)
  match = corpus.find(item =>
    item.vocabulario && item.vocabulario.some(v =>
      v.es.toLowerCase() === cleanTopic || v.qu.toLowerCase() === cleanTopic
    )
  );
  if (match) return match;

  // 3. Bidirectional substring match with word-count constraint
  match = corpus.find(item => {
    const cleanId = item.id_tema.toLowerCase();
    if (cleanId === cleanTopic || cleanId.includes(cleanTopic) && cleanTopic.split(/\s+/).length >= 2) {
      return true;
    }

    return item.alias && item.alias.some(a => {
      const cleanAlias = a.toLowerCase();
      if (cleanAlias === cleanTopic) return true;
      if (cleanTopic.includes(cleanAlias) && cleanAlias.split(/\s+/).length >= 2) return true;
      if (cleanAlias.includes(cleanTopic) && cleanTopic.split(/\s+/).length >= 2) return true;
      return false;
    });
  });

  return match || null;
}

// Find a related theme when the main search fails
export async function findRelatedTheme(topicName) {
  if (!topicName) return null;
  const corpus = await getCorpus();
  const words = topicName.toLowerCase().trim().split(/\s+/);

  for (const word of words) {
    if (word.length <= 3) continue;
    const match = corpus.find(item =>
      item.id_tema.toLowerCase().includes(word) ||
      (item.alias && item.alias.some(a => a.toLowerCase().includes(word)))
    );
    if (match) return match;
  }

  if (topicName.toLowerCase().includes('instrumento') || topicName.toLowerCase().includes('musica')) {
    const match = corpus.find(item => item.id_tema === 'instrumentos_andinos');
    if (match) return match;
  }

  return corpus[0] || null;
}

// --- COLlaO CORPUS SENTENCES ---

// Get few-shot examples for NLU (2 positive, 2 neutral, 2 negative)
export async function getFewShotExamples() {
  try {
    const labels = ['POSITIVO', 'NEUTRO', 'NEGATIVO'];
    const results = await Promise.all(
      labels.map(label =>
        supabase.from('oraciones').select('quechua, espanol, etiqueta_gold').eq('etiqueta_gold', label).limit(2)
      )
    );

    for (const r of results) {
      if (r.error) throw r.error;
    }

    return results.flatMap(r => r.data || []);
  } catch (err) {
    console.error('Error fetching few shot examples:', describeError(err));
    return [];
  }
}

// Find related sentences in Collao corpus based on vocabulary words
export async function findRelatedOraciones(vocabWords) {
  if (!vocabWords || vocabWords.length === 0) return [];

  const corpus = [];
  for (const word of vocabWords) {
    if (word.length <= 2) continue;

    try {
      const [byQuechua, byEspanol] = await Promise.all([
        supabase.from('oraciones').select('quechua, espanol, etiqueta_gold').ilike('quechua', `%${word}%`).limit(1),
        supabase.from('oraciones').select('quechua, espanol, etiqueta_gold').ilike('espanol', `%${word}%`).limit(1)
      ]);

      const match = byQuechua.data?.[0] || byEspanol.data?.[0];
      if (match && !corpus.some(c => c.quechua === match.quechua)) {
        corpus.push(match);
      }
    } catch (err) {
      console.error('Error finding related oraciones:', describeError(err));
    }

    if (corpus.length >= 3) break; // Limit to 3 dynamic sentences
  }
  return corpus;
}

// --- FEEDBACK HUMAN-IN-THE-LOOP ---

// Add human-in-the-loop feedback to Supabase
export async function addFeedback(fb) {
  const { error } = await supabase.from('feedback').insert({
    user_message: fb.user_message,
    ai_response: fb.ai_response,
    detected_sentiment: fb.detected_sentiment,
    detected_topic: fb.detected_topic,
    detected_lang: fb.detected_lang,
    feedback_type: fb.feedback_type,
    feedback_comment: fb.feedback_comment || '',
    corrected_sentiment: fb.corrected_sentiment || '',
    corrected_topic: fb.corrected_topic || ''
  });

  if (error) {
    console.error('Error adding feedback to Supabase:', describeError(error));
    return false;
  }
  return true;
}

// Retrieve all feedback from Supabase
export async function getFeedback() {
  const { data, error } = await supabase.from('feedback').select('*').order('id', { ascending: false });
  if (error) {
    console.error('Error getting feedback:', describeError(error));
    return [];
  }
  return data;
}

// Delete a feedback entry from Supabase
export async function deleteFeedback(id) {
  const { error } = await supabase.from('feedback').delete().eq('id', id);
  if (error) {
    console.error('Error deleting feedback:', describeError(error));
    return false;
  }
  return true;
}
