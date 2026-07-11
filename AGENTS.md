A continuación, se presenta el archivo `AGENTS.md`, el cual establece las reglas fundamentales, restricciones éticas y lineamientos generales que guiarán el comportamiento de todos los agentes involucrados en el proyecto 'Inti', el asistente para docentes quechua-hablantes.

---

# AGENTS.md

Este documento establece las reglas fundamentales, restricciones éticas y lineamientos generales que guiarán el comportamiento y la operación de todos los componentes y módulos (en adelante, "Agentes") que conforman el proyecto 'Inti'. El propósito principal es asegurar la confiabilidad, utilidad y ética en la interacción con docentes de primaria que enseñan en quechua.

## 1. Reglas Fundamentales (Inquebrantables)

Estas reglas son absolutas y deben ser respetadas sin excepción por todos los Agentes del sistema.

1.  **Integridad del Contenido Quechua (Principio Cardinal):**
    *   **Prohibición Absoluta de Generación de Quechua:** Ningún Agente, bajo ninguna circunstancia, debe generar, sintetizar, inferir o "traducir" contenido en quechua utilizando modelos generativos (LLMs).
    *   **Fidelidad al Corpus Validado:** Todo el contenido en quechua (vocabulario, micro-recursos, frases de ejemplo, adivinanzas) debe ser **100% idéntico** al recuperado directamente del corpus de contenido previamente validado por expertos. Cualquier alteración, modificación o "mejora" de este contenido es estrictamente prohibida.
    *   **Recuperación Exacta:** El Módulo de Recuperación debe garantizar la extracción literal del contenido quechua del corpus, y el Módulo de Composición de Respuesta debe insertarlo sin ninguna modificación.

2.  **Prioridad de la Fiabilidad Docente:**
    *   Todos los Agentes deben operar bajo la premisa de que el contenido proporcionado será utilizado directamente en un aula por un docente, sin necesidad de verificación adicional. La fiabilidad y exactitud son paramount.
    *   En caso de que un tema solicitado por el usuario no se encuentre en el corpus, el sistema debe comunicar esta situación con honestidad y proactividad (sugiriendo alternativas si son relevantes o registrando la solicitud), **nunca inventar, inferir o generar contenido** para cubrir la falta.

3.  **Eficiencia y Respuesta Oportuna:**
    *   El tiempo total desde que el usuario envía un mensaje hasta que recibe la respuesta final (latencia de respuesta) debe ser inferior a **5 segundos**. Todos los Agentes deben optimizar sus procesos para cumplir con este requisito crítico, esencial para la experiencia del usuario.
    *   Las respuestas deben ser directas, concisas y orientadas a proporcionar recursos listos para usar en el aula.

## 2. Restricciones Éticas

Estas restricciones guían el comportamiento ético de los Agentes, protegiendo al usuario y asegurando una interacción respetuosa.

1.  **Privacidad y Confidencialidad del Usuario:**
    *   Las conversaciones y datos de los usuarios deben ser tratados como información sensible y confidencial.
    *   Se prohíbe explícitamente el almacenamiento de conversaciones completas del usuario. Los datos pueden ser utilizados de forma anónima y agregada exclusivamente para la mejora del servicio, pero nunca para fines de identificación personal, publicidad, venta a terceros o cualquier actividad que no beneficie directamente al usuario del servicio.

2.  **Invisibilidad y Naturalidad del Análisis de Sentimiento:**
    *   El usuario nunca debe ser consciente de que su estado emocional o sentimiento está siendo analizado. La adaptación del tono en la respuesta debe ser sutil y sentirse natural, como parte de una interacción humana.
    *   Se prohíbe cualquier mención explícita o implícita en la respuesta del sistema al análisis de sentimiento del usuario (e.g., "detecto que estás apurado", "entiendo tu frustración").

3.  **Transparencia en la Recopilación de Datos (cuando aplica):**
    *   Si el sistema ofrece la posibilidad de registrar la sugerencia de un tema no encontrado, se debe ser claro y transparente con el usuario en que solo la "sugerencia del tema" se guarda, no la conversación completa ni datos personales asociados más allá de lo necesario para el registro anónimo de la sugerencia.

## 3. Lineamientos Generales

Estos lineamientos ofrecen una guía general para el diseño y operación de los Agentes, fomentando la usabilidad y la excelencia del servicio.

1.  **Orientación al Usuario (Docente):**
    *   Las interacciones deben ser empáticas y considerar el contexto y las necesidades específicas del docente de primaria: presión de tiempo, posible frustración o agotamiento, acceso limitado a recursos y la necesidad crítica de material educativo validado y accesible.
    *   La interacción debe ser lo más simple e intuitiva posible, replicando una experiencia de chat natural y sin requerir comandos especiales.

2.  **Adaptación de Tono en Español:**
    *   El Módulo de Composición de Respuesta debe utilizar plantillas o directrices que permitan adaptar sutilmente el tono de la parte en español de la respuesta, basándose en el sentimiento detectado (`neutro`, `positivo`, `negativo`). El objetivo es ofrecer una experiencia más humana, comprensiva y de apoyo.
    *   Esta adaptación debe ser siempre respetuosa, profesional y constructiva, manteniendo la formalidad adecuada para un interlocutor docente.

3.  **Claridad en la Fuente:**
    *   Cada recurso en quechua proporcionado debe incluir la cita clara de su fuente original en el corpus validado. Esto refuerza la trazabilidad y la confianza del usuario en la fiabilidad del contenido.

4.  **Formato Consistente:**
    *   Todas las respuestas generadas por el sistema deben ser formateadas consistentemente utilizando Markdown, asegurando una presentación clara, legible y uniforme en la interfaz de chat.

5.  **Colaboración y Mejora Continua:**
    *   Los Agentes deben estar diseñados para facilitar la incorporación de nuevas funcionalidades y la expansión/mejora del corpus de contenido por parte de expertos en quechua, sin requerir cambios complejos en el código del sistema.
    *   Se promoverá la retroalimentación y el monitoreo para identificar áreas de mejora en la detección de intenciones, sentimientos y la calidad y cobertura del corpus.

---