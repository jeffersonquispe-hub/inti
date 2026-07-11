# Inti: Yachachiy Yanapakuq ☀️

**Inti** (del quechua, *Sol*) es un asistente conversacional inteligente y empático diseñado específicamente para apoyar a los docentes de educación primaria que enseñan en quechua o en aulas bilingües. Su propósito es proveer, de manera ágil, confiable y validadas, recursos educativos (vocabularios y micro-actividades) listos para usar en el aula, liberando a los maestros de la carga de buscar y validar materiales.

La aplicación consta de una interfaz web interactiva y moderna conectada a un servidor backend en Node.js, impulsado por los modelos fundacionales de Google Gemini (vía Vertex AI / `@google/genai`) y un sistema de almacenamiento de datos local sobre SQLite.

---

## 🚀 Características Principales

### 1. Orquestación Completa de Respuesta (Capacidad CORE)
* **Análisis NLU Avanzado:** Utiliza `gemini-2.5-flash` para interpretar la consulta del docente, extrayendo dinámicamente el tema solicitado, determinando el sentimiento implícito (positivo, neutro o negativo/urgente/frustrado) y el idioma del mensaje (español o quechua).
* **Fidelidad Absoluta al Quechua (Principio Cardinal):** Para garantizar la corrección lingüística necesaria en las aulas escolares, **Inti tiene estrictamente prohibido generar o traducir libremente palabras en quechua** cuando responde en español. Todo el vocabulario entregado es recuperado literalmente verbatim de un corpus previamente validado por lingüistas y expertos.
* **Respuestas en Quechua Sureño:** Si el docente inicia la conversación en quechua, Inti responde 100% en Quechua Sureño, utilizando saludos y expresiones dinámicas del idioma. En este caso particular, se tiene permitido conversar de manera libre y generativa para la interacción en quechua.
* **Oraciones Complementarias (Quechua Collao):** Al entregar vocabulario, el sistema busca dinámicamente oraciones relacionadas de referencia dentro del corpus de Quechua Collao para complementar la clase del maestro.
* **Adaptación Empática de Tono:** Adapta sutilmente las respuestas en español o quechua según el sentimiento detectado (por ejemplo, respuestas más directas y concisas si se dectecta apuro o urgencia, y respuestas reconfortantes si se detecta frustración), manteniendo la invisibilidad del análisis de sentimiento.
* **Baja Latencia:** Diseñado para responder en un promedio inferior a **2000 ms**.

### 2. Gestor de Corpus Administrativo
* **Visualización de Contenidos:** Un panel completo para explorar, buscar y filtrar temas y alias registrados.
* **CRUD de Recursos:** Interfaz gráfica interactiva con ventanas modales para agregar, editar y eliminar recursos del corpus validado de forma dinámica.
* **Soporte de Formatos:** Admite alias múltiples, vocabularios en formato JSON estructurado `[{"es": "...", "qu": "..."}]` y micro-recursos como frases y adivinanzas.

### 3. Retroalimentación Human-in-the-Loop
* **Envío de Feedback:** Los docentes pueden reportar discrepancias en el análisis de sentimiento, detecciones de temas o errores de quechua directamente desde la burbuja de chat.
* **Buzón de Reportes:** Panel dedicado para la visualización y depuración de feedback de docentes por parte de los lingüistas administradores, facilitando la mejora iterativa del modelo.

---

## 🛠️ Arquitectura Técnica y Stack de Tecnologías

### Frontend (Cliente)
* **Interfaz de Usuario:** Diseñada con una estética ciberpunk premium, utilizando gradientes dinámicos, fondos con desenfoque de cristal (glassmorphism) y orbes animados.
* **Tipografía:** *Outfit* (para títulos elegantes y limpios) y *Space Grotesk* (para elementos métricos y de interfaz).
* **Librerías:**
  * [Lucide Icons](https://lucide.dev/) para la iconografía interactiva del sistema.
  * [Marked.js](https://marked.js.org/) para renderizar las respuestas de la IA directamente en formato Markdown de manera limpia.

### Backend (Servidor)
* **Plataforma:** Node.js + Express (módulos ES6).
* **Integración IA:** `@google/genai` conectado a Vertex AI (usando por defecto `gemini-2.5-flash`).
* **Base de Datos:** [Supabase](https://supabase.com) (Postgres administrado), vía `@supabase/supabase-js` con la `service_role` key (acceso servidor-a-servidor).

### Base de Datos (Supabase / Postgres)
Las tablas se crean a partir de las migraciones en [supabase/migrations/](file:///c:/Users/user/Desktop/Inti/supabase/migrations):
1. **`recursos`:** Contiene los vocabularios oficiales validados, alias de búsqueda y micro-recursos (columnas `jsonb`). Se auto-siembra a partir de [corpus.json](file:///c:/Users/user/Desktop/Inti/corpus.json) si la tabla está vacía.
2. **`oraciones`:** Contiene el dataset de oraciones de referencia (Quechua Collao), importado automáticamente desde el archivo CSV si la tabla está vacía. Incluye índices GIN (`pg_trgm`) para búsquedas por substring.
3. **`feedback`:** Registra el histórico de telemetría de errores y comentarios reportados por los docentes.

Todas las tablas tienen Row Level Security (RLS) habilitado sin políticas públicas: solo el backend (con la `service_role` key) puede leer/escribir. Nunca expongas esa key al frontend.

---

## 📋 Requisitos Previos

* **Node.js:** Versión 18 o superior.
* **Cuenta de Supabase:** Un proyecto creado en [supabase.com](https://supabase.com) (plan gratuito es suficiente).
* **Google Cloud SDK / Vertex AI:** Credenciales de Vertex AI configuradas.
* **Archivo de Credenciales:** Un archivo JSON con las credenciales de servicio de Google Cloud guardado en la ruta local correspondiente, o bien configurando la variable de entorno `GOOGLE_APPLICATION_CREDENTIALS`.

---

## ⚙️ Instalación y Configuración

1. **Clonar el repositorio** e ingresar al directorio del proyecto:
   ```bash
   cd Inti
   ```

2. **Instalar las dependencias:**
   ```bash
   npm install
   ```

3. **Crear el proyecto en Supabase:**
   1. Entra a [supabase.com](https://supabase.com), crea una cuenta/organización y luego **New Project**.
   2. Elige un nombre, una contraseña de base de datos (guárdala) y una región cercana.
   3. Cuando el proyecto esté listo, ve a **Project Settings -> API** y copia la **Project URL** y la **`service_role` secret key** (no la `anon` key: el backend necesita bypassar RLS).
   4. Ve a **SQL Editor** en el dashboard y ejecuta, en orden, el contenido de cada archivo en [supabase/migrations/](file:///c:/Users/user/Desktop/Inti/supabase/migrations) (pega el SQL y dale a Run). Esto crea las tablas `recursos`, `oraciones` y `feedback`.
      * Alternativa con CLI: `supabase link --project-ref <tu-ref>` y luego `supabase db push` desde la raíz del proyecto.

4. **Configurar el archivo `.env`:**
   Crea o edita un archivo `.env` en la raíz del proyecto con la siguiente estructura:
   ```env
   PORT=3000
   GOOGLE_CLOUD_PROJECT=tu-proyecto-de-google-cloud
   GOOGLE_CLOUD_REGION=us-central1
   GOOGLE_APPLICATION_CREDENTIALS=C:/ruta/a/tus/credenciales/credentials.json
   SUPABASE_URL=https://tu-proyecto.supabase.co
   SUPABASE_SERVICE_ROLE_KEY=tu-service-role-key
   ```

5. **Verificación de Base de Datos:**
   Al arrancar por primera vez, el servidor detecta que las tablas `recursos` y `oraciones` están vacías en Supabase y las siembra automáticamente con el contenido de `corpus.json` y del archivo CSV de oraciones de referencia.

---

## 🚀 Ejecución del Proyecto

* **Modo Desarrollo (con auto-recarga):**
  ```bash
  npm run dev
  ```
* **Modo Producción / Inicio estándar:**
  ```bash
  npm start
  ```

El servidor estará disponible en [http://localhost:3000](http://localhost:3000).

> [!TIP]
> **Error de Script Execution Policy en Windows (PowerShell):**
> Si al ejecutar `npm` obtienes un error del tipo *"File C:\Program Files\nodejs\npm.ps1 cannot be loaded because running scripts is disabled on this system"*, puedes usar una de las siguientes alternativas:
> 1. **Usar la extensión `.cmd` directamente:** ejecuta `npm.cmd run dev` o `npm.cmd start`.
> 2. **Ejecutar Node directamente:** ejecuta `node --watch server.js` (desarrollo) o `node server.js` (producción).
> 3. **Bypasear temporalmente en PowerShell:** ejecuta `Set-ExecutionPolicy -ExecutionPolicy Bypass -Scope Process` en tu terminal y vuelve a intentar el comando.


---

## 🧪 Ejecución de Pruebas y Validación

El proyecto cuenta con suites de pruebas automatizadas para verificar el correcto funcionamiento del backend, la base de datos y la consistencia en el comportamiento del NLU:

1. **Validación del Motor de Base de Datos y CRUD:**
   Prueba la conexión a SQLite, las consultas del corpus, la recuperación de oraciones y el correcto guardado y borrado de feedbacks.
   ```bash
   node test_corpus_db.js
   ```

2. **Pruebas de Orquestación y Respuestas Bilingües:**
   Ejecuta simulaciones de mensajes en español y quechua con sentimientos variados y evalúa si el NLU del modelo extrae el idioma, tema y sentimiento esperado, además de verificar la latencia y la estructura en quechua de la respuesta.
   ```bash
   node test_quechua.js
   ```

---

## 📜 Directrices y Principios Fundamentales del Sistema

Para el desarrollo o extensión de este software, es obligatorio consultar y regirse bajo los siguientes documentos incluidos en el repositorio:
* **[AGENTS.md](file:///c:/Users/user/Desktop/Inti/AGENTS.md):** Reglas inquebrantables de ética y comportamiento del sistema, incluyendo el **Principio Cardinal** de fidelidad al corpus quechua y las limitaciones del análisis de sentimiento.
* **[PERSONA.md](file:///c:/Users/user/Desktop/Inti/PERSONA.md):** Especificación del tono de voz, la actitud empática y la personalidad de Inti ante las diferentes necesidades de los docentes.
* **[001.spec.md](file:///c:/Users/user/Desktop/Inti/001.spec.md):** Especificación funcional y de arquitectura de la capacidad CORE.
* **[001.evals.md](file:///c:/Users/user/Desktop/Inti/001.evals.md):** Umbrales numéricos de rendimiento y latencia para la validación automática.
