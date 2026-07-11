document.addEventListener('DOMContentLoaded', () => {
  // Initialize Lucide icons
  lucide.createIcons();

  // Navigation: Main Tabs switching
  const tabButtons = document.querySelectorAll('.tab-btn');
  const tabContents = document.querySelectorAll('.tab-content');

  tabButtons.forEach(btn => {
    btn.addEventListener('click', () => {
      const tabId = btn.getAttribute('data-tab');
      
      tabButtons.forEach(b => b.classList.remove('active'));
      tabContents.forEach(c => c.classList.remove('active'));
      
      btn.classList.add('active');
      document.getElementById(`tab-${tabId}`).classList.add('active');

      if (tabId === 'corpus') {
        // Default to resources subtab
        document.querySelector('.subtab-btn[data-subtab="resources"]').click();
      }
    });
  });

  // Navigation: Corpus Sub-Tabs switching (Resources vs Feedbacks)
  const subtabButtons = document.querySelectorAll('.subtab-btn');
  const subtabContents = document.querySelectorAll('.subtab-content');

  subtabButtons.forEach(btn => {
    btn.addEventListener('click', () => {
      const subtabId = btn.getAttribute('data-subtab');
      
      subtabButtons.forEach(b => b.classList.remove('active'));
      subtabContents.forEach(c => c.classList.remove('active'));
      
      btn.classList.add('active');
      document.getElementById(`subtab-${subtabId}`).classList.add('active');

      if (subtabId === 'resources') {
        loadCorpus();
      } else if (subtabId === 'feedbacks') {
        loadFeedback();
      }
    });
  });

  // --- CHAT MODULE ---
  const chatForm = document.getElementById('chat-form');
  const chatInput = document.getElementById('chat-input');
  const messagesContainer = document.getElementById('chat-messages-container');
  const sendButton = document.getElementById('send-button');

  // Metrics elements
  const metricLatency = document.getElementById('metric-latency');
  const metricSentiment = document.getElementById('metric-sentiment');
  const metricTopic = document.getElementById('metric-topic');
  const metricCorpus = document.getElementById('metric-corpus');

  // Keep track of last message details for human-in-the-loop feedback
  let lastUserMessage = "";
  let activeFeedbackContext = null;

  // Handle Quick Suggestions
  document.querySelectorAll('.suggestion-chip').forEach(chip => {
    chip.addEventListener('click', () => {
      const query = chip.getAttribute('data-query');
      chatInput.value = query;
      chatForm.dispatchEvent(new Event('submit'));
    });
  });

  // Render a chat message
  function appendMessage(sender, text, meta = null) {
    const msgDiv = document.createElement('div');
    msgDiv.classList.add('message', sender);

    if (sender === 'system' && meta) {
      // System message wrapping with feedback trigger
      const bubbleWrapper = document.createElement('div');
      bubbleWrapper.classList.add('message-bubble-wrapper');

      const bubble = document.createElement('div');
      bubble.classList.add('message-bubble');
      bubble.innerHTML = marked.parse(text);
      bubbleWrapper.appendChild(bubble);

      // Feedback button
      const fbBtn = document.createElement('button');
      fbBtn.classList.add('btn-feedback-trigger');
      fbBtn.setAttribute('title', 'Reportar un error de la IA en esta respuesta');
      fbBtn.innerHTML = '<i data-lucide="alert-triangle"></i>';
      
      fbBtn.addEventListener('click', () => {
        openFeedbackModal(text, meta);
      });

      bubbleWrapper.appendChild(fbBtn);
      msgDiv.appendChild(bubbleWrapper);
    } else {
      // User or general message bubble
      const bubble = document.createElement('div');
      bubble.classList.add('message-bubble');
      if (sender === 'system') {
        bubble.innerHTML = marked.parse(text);
      } else {
        bubble.textContent = text;
      }
      msgDiv.appendChild(bubble);
    }

    messagesContainer.appendChild(msgDiv);
    lucide.createIcons();
    
    // Smooth scroll to bottom
    const wrapper = document.querySelector('.chat-messages-wrapper');
    wrapper.scrollTop = wrapper.scrollHeight;
  }

  // Handle Chat Form Submit
  chatForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const query = chatInput.value.trim();
    if (!query) return;

    lastUserMessage = query;

    // Append user message
    appendMessage('user', query);
    chatInput.value = '';
    chatInput.disabled = true;
    sendButton.disabled = true;

    // Loading indicator
    const loadingDiv = document.createElement('div');
    loadingDiv.classList.add('message', 'system', 'loading-msg');
    loadingDiv.innerHTML = '<div class="message-bubble loading-bubble"><span class="sun-loader" aria-hidden="true"></span> Buscando tu recurso en el corpus validado...</div>';
    messagesContainer.appendChild(loadingDiv);
    lucide.createIcons();
    const wrapper = document.querySelector('.chat-messages-wrapper');
    wrapper.scrollTop = wrapper.scrollHeight;

    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: query })
      });

      const data = await res.json();
      
      // Remove loading
      loadingDiv.remove();

      if (data.error) {
        appendMessage('system', `Error: ${data.error}`);
      } else {
        // Output response with metadata context
        appendMessage('system', data.response, {
          user_message: lastUserMessage,
          sentimiento: data.sentimiento,
          tema: data.tema,
          idioma: data.idioma
        });

        // Update telemetry metrics
        metricLatency.textContent = `${data.latency} ms`;
        
        // Style latency based on threshold (2000 ms)
        if (data.latency < 1500) {
          metricLatency.className = 'metric-value success';
        } else if (data.latency < 2000) {
          metricLatency.className = 'metric-value warning';
        } else {
          metricLatency.className = 'metric-value danger';
        }

        // Sentiment format
        metricSentiment.textContent = data.sentimiento.toUpperCase() + (data.idioma === 'qu' ? ' (QU)' : ' (ES)');
        if (data.sentimiento === 'positivo') {
          metricSentiment.className = 'metric-value success';
        } else if (data.sentimiento === 'neutro') {
          metricSentiment.className = 'metric-value info';
        } else {
          metricSentiment.className = 'metric-value danger';
        }

        // Topic format
        metricTopic.textContent = data.tema || 'Desconocido';
        metricTopic.className = 'metric-value info';

        // Corpus status format
        metricCorpus.textContent = data.corpusMatched ? 'ENCONTRADO' : 'NO ENCONTRADO';
        metricCorpus.className = data.corpusMatched ? 'metric-value success' : 'metric-value danger';
      }
    } catch (err) {
      console.error(err);
      loadingDiv.remove();
      appendMessage('system', 'Error al conectarse con el servidor de Inti. Verifica que la consola no tenga errores.');
    } finally {
      chatInput.disabled = false;
      sendButton.disabled = false;
      chatInput.focus();
    }
  });


  // --- CORPUS MANAGER MODULE (Resources List) ---
  const resourcesContainer = document.getElementById('resources-container');
  const corpusSearchInput = document.getElementById('corpus-search-input');
  
  // Modal Elements
  const resourceModal = document.getElementById('resource-modal');
  const btnAddResource = document.getElementById('btn-add-resource');
  const btnCloseModal = document.getElementById('btn-close-modal');
  const btnCancelModal = document.getElementById('btn-cancel-modal');
  const resourceForm = document.getElementById('resource-form');
  const modalTitle = document.getElementById('modal-title');
  
  // Form fields
  const formIdTema = document.getElementById('form-id-tema');
  const formAlias = document.getElementById('form-alias');
  const formFuente = document.getElementById('form-fuente');
  const formVocabulario = document.getElementById('form-vocabulario');
  const formMicroRecursos = document.getElementById('form-micro-recursos');

  let editingId = null; // Tracks if editing an existing resource

  // Load and Render Corpus
  async function loadCorpus() {
    try {
      const res = await fetch('/api/corpus');
      const data = await res.json();
      renderCorpus(data);
    } catch (err) {
      console.error(err);
      resourcesContainer.innerHTML = '<div class="glass-card" style="grid-column: 1/-1; padding: 2rem; text-align: center;">Error al cargar el corpus.</div>';
    }
  }

  function renderCorpus(resources) {
    resourcesContainer.innerHTML = '';
    
    if (resources.length === 0) {
      resourcesContainer.innerHTML = '<div class="glass-card" style="grid-column: 1/-1; padding: 2rem; text-align: center; color: var(--ink-soft);">No hay recursos en el corpus.</div>';
      return;
    }

    resources.forEach(res => {
      const card = document.createElement('div');
      card.classList.add('resource-card');

      const cleanAlias = res.alias ? res.alias.map(a => `<span class="alias-tag">${a}</span>`).join('') : '';
      const vocabList = res.vocabulario.map(v => `<li><span>${v.es}:</span> <strong>${v.qu}</strong></li>`).join('');
      
      const microDesc = res.micro_recursos.map(m => `
        <div style="margin-top: 0.5rem; font-size: 0.8rem; border-left: 2px solid var(--anil); padding-left: 0.5rem;">
          <span style="font-weight: 600; color: var(--anil); text-transform: uppercase;">${m.tipo}:</span><br>
          <code>${m.contenido}</code><br>
          <span style="color: var(--ink-soft); font-style: italic;">(${m.traduccion})</span>
        </div>
      `).join('');

      card.innerHTML = `
        <div class="res-header">
          <div class="res-title">
            <h3>${res.id_tema}</h3>
          </div>
          <span class="res-fuente">${res.fuente}</span>
        </div>
        <div class="res-aliases">
          ${cleanAlias}
        </div>
        <div class="res-vocab">
          <h4>Vocabulario</h4>
          <ul>
            ${vocabList}
          </ul>
        </div>
        <div class="res-micro">
          <h4 style="font-size: 0.8rem; color: var(--ink-soft); text-transform: uppercase; margin-bottom: 0.2rem;">Micro Recursos</h4>
          ${microDesc}
        </div>
        <div class="res-actions">
          <button class="btn-edit-icon" data-id="${res.id_tema}" title="Editar"><i data-lucide="edit"></i></button>
          <button class="btn-danger-icon" data-id="${res.id_tema}" title="Eliminar"><i data-lucide="trash-2"></i></button>
        </div>
      `;

      card.querySelector('.btn-edit-icon').addEventListener('click', () => openEditModal(res));
      card.querySelector('.btn-danger-icon').addEventListener('click', () => deleteResource(res.id_tema));

      resourcesContainer.appendChild(card);
    });

    lucide.createIcons();
  }

  // Filter Corpus cards on search input
  corpusSearchInput.addEventListener('input', (e) => {
    const q = e.target.value.toLowerCase().trim();
    const cards = resourcesContainer.querySelectorAll('.resource-card');

    cards.forEach(card => {
      const text = card.textContent.toLowerCase();
      if (text.includes(q)) {
        card.style.display = 'flex';
      } else {
        card.style.display = 'none';
      }
    });
  });

  // Modal open / close handlers
  btnAddResource.addEventListener('click', () => {
    editingId = null;
    modalTitle.textContent = 'Agregar Recurso al Corpus';
    resourceForm.reset();
    formIdTema.disabled = false;
    
    // Set placeholder defaults
    formVocabulario.value = JSON.stringify([
      { "es": "Palabra", "qu": "Simi" }
    ], null, 2);
    formMicroRecursos.value = JSON.stringify([
      { "tipo": "frase", "contenido": "...", "traduccion": "..." }
    ], null, 2);

    resourceModal.classList.add('active');
  });

  function closeModal() {
    resourceModal.classList.remove('active');
  }

  btnCloseModal.addEventListener('click', closeModal);
  btnCancelModal.addEventListener('click', closeModal);

  // Open Edit Modal
  function openEditModal(resource) {
    editingId = resource.id_tema;
    modalTitle.textContent = `Editar Recurso: ${resource.id_tema}`;
    
    formIdTema.value = resource.id_tema;
    formIdTema.disabled = true; // Cannot edit unique ID
    formAlias.value = resource.alias ? resource.alias.join(', ') : '';
    formFuente.value = resource.fuente;
    formVocabulario.value = JSON.stringify(resource.vocabulario, null, 2);
    formMicroRecursos.value = JSON.stringify(resource.micro_recursos, null, 2);

    resourceModal.classList.add('active');
  }

  // Handle Form Submit (Save Resource)
  resourceForm.addEventListener('submit', async (e) => {
    e.preventDefault();

    let vocabData, microData;
    try {
      vocabData = JSON.parse(formVocabulario.value);
      if (!Array.isArray(vocabData)) throw new Error('El vocabulario debe ser un arreglo.');
    } catch (err) {
      alert('Error en formato de Vocabulario (debe ser JSON válido): ' + err.message);
      formVocabulario.focus();
      return;
    }

    try {
      microData = JSON.parse(formMicroRecursos.value);
      if (!Array.isArray(microData)) throw new Error('Los micro recursos deben ser un arreglo.');
    } catch (err) {
      alert('Error en formato de Micro Recursos (debe ser JSON válido): ' + err.message);
      formMicroRecursos.focus();
      return;
    }

    const cleanAlias = formAlias.value
      .split(',')
      .map(a => a.trim())
      .filter(a => a.length > 0);

    const payload = {
      id_tema: formIdTema.value.trim(),
      alias: cleanAlias,
      fuente: formFuente.value.trim(),
      vocabulario: vocabData,
      micro_recursos: microData
    };

    try {
      const res = await fetch('/api/corpus', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      if (data.success) {
        closeModal();
        loadCorpus();
      } else {
        alert('Error: ' + data.error);
      }
    } catch (err) {
      console.error(err);
      alert('Error al guardar el recurso.');
    }
  });

  // Handle Delete Resource
  async function deleteResource(id) {
    if (!confirm(`¿Estás seguro de que deseas eliminar el recurso "${id}"?`)) return;

    try {
      const res = await fetch(`/api/corpus/${id}`, { method: 'DELETE' });
      const data = await res.json();
      if (data.success) {
        loadCorpus();
      } else {
        alert('Error: ' + data.error);
      }
    } catch (err) {
      console.error(err);
      alert('Error al eliminar el recurso.');
    }
  }


  // --- HUMAN-IN-THE-LOOP FEEDBACK MODULE ---
  const feedbackModal = document.getElementById('feedback-modal');
  const btnCloseFbModal = document.getElementById('btn-close-fb-modal');
  const btnCancelFbModal = document.getElementById('btn-cancel-fb-modal');
  const feedbackForm = document.getElementById('feedback-form');
  const fbContextMsg = document.getElementById('fb-context-msg');
  const feedbackTableBody = document.getElementById('feedback-table-body');
  
  // Fields in feedback form
  const formFbType = document.getElementById('form-fb-type');
  const formCorrectedSentiment = document.getElementById('form-corrected-sentiment');
  const formCorrectedTopic = document.getElementById('form-corrected-topic');
  const formFbComment = document.getElementById('form-fb-comment');

  // Open feedback modal and store details
  function openFeedbackModal(aiResponse, meta) {
    activeFeedbackContext = {
      user_message: meta.user_message,
      ai_response: aiResponse,
      detected_sentiment: meta.sentimiento,
      detected_topic: meta.tema,
      detected_lang: meta.idioma
    };

    // Show message context
    fbContextMsg.innerHTML = `
      <strong>Mensaje enviado:</strong> "${meta.user_message}"<br>
      <strong>Telemetría IA:</strong> Idioma: <code>${meta.idioma.toUpperCase()}</code>, Tema: <code>${meta.tema || 'ninguno'}</code>, Sentimiento: <code>${meta.sentimiento.toUpperCase()}</code>
    `;
    
    // Clear inputs
    feedbackForm.reset();
    
    feedbackModal.classList.add('active');
  }

  function closeFeedbackModal() {
    feedbackModal.classList.remove('active');
    activeFeedbackContext = null;
  }

  btnCloseFbModal.addEventListener('click', closeFeedbackModal);
  btnCancelFbModal.addEventListener('click', closeFeedbackModal);

  // Submit Feedback Form
  feedbackForm.addEventListener('submit', async (e) => {
    e.preventDefault();

    if (!activeFeedbackContext) return;

    const payload = {
      ...activeFeedbackContext,
      feedback_type: formFbType.value,
      corrected_sentiment: formCorrectedSentiment.value || null,
      corrected_topic: formCorrectedTopic.value.trim() || null,
      feedback_comment: formFbComment.value.trim() || null
    };

    try {
      const res = await fetch('/api/feedback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      if (data.success) {
        alert('¡Reporte enviado! Los expertos revisarán este caso en el SQLite para mejorar las respuestas.');
        closeFeedbackModal();
      } else {
        alert('Error: ' + data.error);
      }
    } catch (err) {
      console.error(err);
      alert('Error al enviar la sugerencia.');
    }
  });

  // Load and Render Feedback entries (for review)
  async function loadFeedback() {
    try {
      const res = await fetch('/api/feedback');
      const data = await res.json();
      renderFeedback(data);
    } catch (err) {
      console.error(err);
      feedbackTableBody.innerHTML = '<tr><td colspan="7" style="text-align:center;">Error al cargar feedback.</td></tr>';
    }
  }

  function renderFeedback(feedbacks) {
    feedbackTableBody.innerHTML = '';

    if (feedbacks.length === 0) {
      feedbackTableBody.innerHTML = `
        <tr>
          <td colspan="7" style="text-align: center; color: var(--ink-soft); padding: 2rem;">
            No hay reportes de docentes registrados en la base de datos por el momento.
          </td>
        </tr>
      `;
      return;
    }

    feedbacks.forEach(fb => {
      const tr = document.createElement('tr');
      const date = new Date(fb.timestamp).toLocaleString();
      
      const correctionDetails = [];
      if (fb.corrected_sentiment) correctionDetails.push(`Sentimiento: <b>${fb.corrected_sentiment}</b>`);
      if (fb.corrected_topic) correctionDetails.push(`Tema: <b>${fb.corrected_topic}</b>`);
      const correctionHtml = correctionDetails.length > 0 ? correctionDetails.join('<br>') : '<span style="color:var(--ink-soft);">Sin especificar</span>';

      tr.innerHTML = `
        <td><span style="font-size:0.75rem; color:var(--ink-soft);">${date}</span></td>
        <td><span style="font-weight:600;">"${fb.user_message}"</span></td>
        <td><div style="max-height:100px; overflow-y:auto; font-size:0.8rem; white-space:pre-wrap;">${fb.ai_response}</div></td>
        <td class="feedback-meta-cell">
          <span>Idioma: <b>${fb.detected_lang.toUpperCase()}</b></span>
          <span>Tema: <b>${fb.detected_topic || 'N/A'}</b></span>
          <span>Sentimiento: <b>${fb.detected_sentiment}</b></span>
        </td>
        <td>
          <span style="color: var(--sun); font-size:0.8rem;">
            <b>${fb.feedback_type.replace('_', ' ').toUpperCase()}</b>
          </span><br>
          ${correctionHtml}
        </td>
        <td><span style="font-style:italic;">"${fb.feedback_comment || 'N/A'}"</span></td>
        <td>
          <button class="btn-danger-icon" data-fbid="${fb.id}" title="Archivar/Eliminar"><i data-lucide="check"></i></button>
        </td>
      `;

      tr.querySelector('.btn-danger-icon').addEventListener('click', () => deleteFeedbackEntry(fb.id));

      feedbackTableBody.appendChild(tr);
    });

    lucide.createIcons();
  }

  // Delete/Archive Feedback entry
  async function deleteFeedbackEntry(id) {
    if (!confirm('¿Deseas marcar este reporte como resuelto y eliminarlo de la base de datos?')) return;

    try {
      const res = await fetch(`/api/feedback/${id}`, { method: 'DELETE' });
      const data = await res.json();
      if (data.success) {
        loadFeedback();
      } else {
        alert('Error: ' + data.error);
      }
    } catch (err) {
      console.error(err);
      alert('Error al procesar la solicitud.');
    }
  }

  // Load initial data
  loadCorpus();
});
