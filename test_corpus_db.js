import assert from 'assert';
import { initDatabase, getCorpus, getFewShotExamples, findRelatedOraciones, addFeedback, getFeedback, deleteFeedback } from './db.js';

async function test() {
  console.log("=== INICIANDO TEST DE BASE DE DATOS SUPABASE INTI ===");

  await initDatabase();

  // 1. Check resources
  const resources = await getCorpus();
  console.log(`- Recursos cargados en la BD: ${resources.length}`);
  assert(resources.length > 0, "Debe haber recursos en la tabla de recursos");

  // 2. Check Collao few shots
  const fewShots = await getFewShotExamples();
  console.log(`- Ejemplos Few-Shot cargados (del CSV): ${fewShots.length}`);
  assert(fewShots.length > 0, "Debe haber oraciones del CSV cargadas");
  assert(fewShots.some(f => f.etiqueta_gold === 'POSITIVO'), "Debe haber oraciones con etiqueta POSITIVO");

  // 3. Test findRelatedOraciones
  const matchedSents = await findRelatedOraciones(["wawa", "wasita"]);
  console.log(`- Oraciones relacionadas encontradas para ['wawa', 'wasita']: ${matchedSents.length}`);
  assert(matchedSents.length > 0, "Debe retornar al menos una oración relacionada para los términos del vocabulario");

  // 4. Test feedback CRUD
  console.log("- Probando inserción de feedback...");
  const initialFeedbackLength = (await getFeedback()).length;

  const testFb = {
    user_message: "Test message",
    ai_response: "Test response",
    detected_sentiment: "positivo",
    detected_topic: "test_topic",
    detected_lang: "es",
    feedback_type: "sentimiento_incorrecto",
    feedback_comment: "Debería ser neutro",
    corrected_sentiment: "neutro",
    corrected_topic: ""
  };

  const addSuccess = await addFeedback(testFb);
  assert(addSuccess, "Debe retornar verdadero tras insertar feedback");

  const feedbackList = await getFeedback();
  console.log(`- Feedback registrado en la BD. Total actual: ${feedbackList.length}`);
  assert(feedbackList.length === initialFeedbackLength + 1, "La cantidad de feedbacks debe haber aumentado en 1");

  const insertedFb = feedbackList[0];
  assert(insertedFb.user_message === "Test message", "El mensaje debe coincidir");

  console.log("- Probando eliminación de feedback...");
  const deleteSuccess = await deleteFeedback(insertedFb.id);
  assert(deleteSuccess, "Debe retornar verdadero tras eliminar");

  const postDeleteFeedbackLength = (await getFeedback()).length;
  assert(postDeleteFeedbackLength === initialFeedbackLength, "La cantidad de feedbacks debe volver a su tamaño inicial");

  console.log("\n=== ¡TODAS LAS PRUEBAS DE SUPABASE Y CORPUS PASARON CORRECTAMENTE! ✅ ===");
}

test().catch(err => {
  console.error("Fallo de validación:", err);
  process.exit(1);
});
