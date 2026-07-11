

const testCases = [
  {
    name: "Quechua input, positive sentiment, requesting farm animals (via 'waka')",
    message: "Ancha kusisqa kashani, waka recurso necesitani",
    expectedLang: "qu",
    expectedSentiment: "positivo",
    expectedMatch: true
  },
  {
    name: "Quechua input, neutral sentiment, requesting body parts (via 'maki')",
    message: "Allillanmi yachachiq. Maki vocabulary qoway",
    expectedLang: "qu",
    expectedSentiment: "neutro",
    expectedMatch: true
  },
  {
    name: "Quechua input, negative sentiment, requesting unavailable resource",
    message: "Llakisqa kashani, mana tarinichu guitarra electrica",
    expectedLang: "qu",
    expectedSentiment: "negativo",
    expectedMatch: false
  },
  {
    name: "Spanish input, positive sentiment, requesting body parts",
    message: "Muchas gracias por tu ayuda, ¿me darías el vocabulario de partes del cuerpo?",
    expectedLang: "es",
    expectedSentiment: "positivo",
    expectedMatch: true
  },
  {
    name: "Spanish input, negative sentiment (urgent/frustrated), requesting farm animals",
    message: "necesito con urgencia el vocabulario de animales de la granja",
    expectedLang: "es",
    expectedSentiment: "negativo",
    expectedMatch: true
  }
];

async function runTests() {
  console.log("=== INICIANDO VALIDACIÓN BILINGÜE INTI ===");
  let passedCount = 0;

  for (let i = 0; i < testCases.length; i++) {
    const tc = testCases[i];
    console.log(`\nTest #${i + 1}: ${tc.name}`);
    console.log(`Input: "${tc.message}"`);

    try {
      const res = await fetch('http://localhost:3000/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: tc.message })
      });
      const data = await res.json();

      console.log(`- Idioma detectado: ${data.idioma} (Esperado: ${tc.expectedLang})`);
      console.log(`- Sentimiento: ${data.sentimiento} (Esperado: ${tc.expectedSentiment})`);
      console.log(`- Corpus match: ${data.corpusMatched} (Esperado: ${tc.expectedMatch})`);
      console.log(`- Latencia: ${data.latency}ms`);
      console.log(`- Muestra de respuesta (primeras 3 líneas):\n${data.response.split('\n').slice(0, 3).join('\n')}\n`);

      const langPass = data.idioma === tc.expectedLang;
      const sentimentPass = data.sentimiento === tc.expectedSentiment;
      const matchPass = data.corpusMatched === tc.expectedMatch;
      
      // If language is Quechua, let's verify if the response has Quechua greeting/conversational markers
      let responseLangPass = true;
      if (tc.expectedLang === 'qu') {
        const hasQuechuaGreeting = /allillanchu|allillanmi|allinllachu|imaynalla|yachachiq|sulpay|kusisqa|llakisqa|kachkani|manaraq/i.test(data.response);
        console.log(`- ¿Contiene respuestas/saludos conversacionales en Quechua?: ${hasQuechuaGreeting ? 'SÍ' : 'NO'}`);
        responseLangPass = hasQuechuaGreeting;
      }

      if (langPass && sentimentPass && matchPass && responseLangPass) {
        console.log("Result: PASS \u2705");
        passedCount++;
      } else {
        console.log("Result: FAIL \u274C");
      }
    } catch (err) {
      console.error(`Result: ERROR \u274C (${err.message})`);
    }
  }

  console.log(`\n=== RESUMEN DE PRUEBAS ===`);
  console.log(`Aprobados: ${passedCount} / ${testCases.length}`);
  if (passedCount === testCases.length) {
    console.log("¡Todos los criterios de validación bilingüe han sido aprobados con éxito! \ud83c\udf89");
    process.exit(0);
  } else {
    console.log("Algunos criterios fallaron. Revisa los logs.");
    process.exit(1);
  }
}

runTests();
