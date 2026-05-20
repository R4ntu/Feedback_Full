const SCRIPT_URL = "https://script.google.com/macros/s/AKfycbyGjU3pmRPEgWE_X90VIqGV4Xbt0OCFOPnPDaBcC7kvdW3AZiyorBmjF9TAOzeAFKZE/exec";
  
// Estado do sistema
let usuarioLogado = null;
let isDrawing = false;
let lastX = 0;
let lastY = 0;
let canvas, ctx;
let enviando = false;
let meusFeedbacks = [];
let currentFeedbacksPage = 1;
let feedbacksPerPage = 10;
let visualizacaoAtual = 'cards';

const CANVAS_WIDTH = 400;
const CANVAS_HEIGHT = 150;
const LINE_WIDTH = 2;

// ===== FUNÇÕES DE LOGIN =====

function showLoginLoading() {
  const error = document.getElementById('loginError');
  const success = document.getElementById('loginSuccess');
  const btn = document.querySelector('#loginForm button[type="submit"]');
  if (error) error.style.display = 'none';
  if (success) success.style.display = 'none';
  if (btn) { btn.disabled = true; btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Verificando...'; }
}

function hideLoginLoading() {
  const loading = document.getElementById('loginLoading');
  const btn = document.querySelector('#loginForm button[type="submit"]');
  if (loading) loading.style.display = 'none';
  if (btn) { btn.disabled = false; btn.innerHTML = '<i class="fas fa-sign-in-alt"></i> Acessar Sistema'; }
}

function showLoginError(message) {
  const error = document.getElementById('loginError');
  const errorText = document.getElementById('errorText');
  if (error && errorText) {
    errorText.textContent = message;
    error.style.display = 'block';
    error.style.animation = 'shake 0.5s';
    setTimeout(() => { error.style.animation = ''; }, 500);
  }
}

function showLoginSuccess() {
  const success = document.getElementById('loginSuccess');
  if (success) success.style.display = 'block';
}

async function fazerLogin(email) {
  try {
    showLoginLoading();
    if (!email || !email.includes('@')) { hideLoginLoading(); return { success: false, message: "Email inválido." }; }
    const response = await fetch(SCRIPT_URL, { method: 'POST', body: JSON.stringify({ action: 'login', email: email.trim() }) });
    if (!response.ok) throw new Error(`Erro HTTP: ${response.status}`);
    const resultado = await response.json();
    hideLoginLoading();
    return resultado;
  } catch (error) {
    console.error('Erro no login:', error);
    hideLoginLoading();
    return { success: false, message: "Erro de conexão. Verifique se o Deploy está atualizado." };
  }
}

async function processarLogin(email) {
  if (!email.includes('@') || !email.includes('.')) { showLoginError("Por favor, insira um e-mail válido"); return; }
  const resultado = await fazerLogin(email);
  if (resultado.success) {
    usuarioLogado = { email: email, nome: resultado.nome };
    showLoginSuccess();
    setTimeout(() => {
      document.getElementById('loginScreen').style.display = 'none';
      document.getElementById('appScreen').style.display = 'block';
      document.getElementById('loggedUser').textContent = usuarioLogado.nome;
      initializeSignature();
      carregarColaboradores();
      updateNotaDisplay(document.getElementById('nota').value);
      setupNavigation();
      setupMobileNavigation();
    }, 1000);
  } else {
    showLoginError(resultado.message || "E-mail não autorizado no sistema");
  }
}

async function verificarSessaoAtiva() {
  const usuarioSalvo = sessionStorage.getItem('feedback_usuario');
  if (usuarioSalvo) {
    try {
      usuarioLogado = JSON.parse(usuarioSalvo);
      const resultado = await fazerLogin(usuarioLogado.email);
      if (resultado.success) {
        document.getElementById('loginScreen').style.display = 'none';
        document.getElementById('appScreen').style.display = 'block';
        document.getElementById('loggedUser').textContent = usuarioLogado.nome;
        setTimeout(() => { initializeSignature(); carregarColaboradores(); updateNotaDisplay(document.getElementById('nota').value); setupNavigation(); setupMobileNavigation(); }, 100);
        return true;
      } else {
        sessionStorage.removeItem('feedback_usuario');
        usuarioLogado = null;
        document.getElementById('loginScreen').style.display = 'block';
        document.getElementById('appScreen').style.display = 'none';
        return false;
      }
    } catch (error) {
      sessionStorage.removeItem('feedback_usuario');
      document.getElementById('loginScreen').style.display = 'block';
      document.getElementById('appScreen').style.display = 'none';
      return false;
    }
  }
  return false;
}

// ===== INICIALIZAÇÃO =====

document.getElementById('loginForm').addEventListener('submit', async function(e) {
  e.preventDefault();
  await processarLogin(document.getElementById('loginEmail').value.trim());
});

window.addEventListener('load', async function() {
  const temSessao = await verificarSessaoAtiva();
  if (!temSessao) {
    document.getElementById('loginScreen').style.display = 'block';
    document.getElementById('appScreen').style.display = 'none';
    setTimeout(() => { document.getElementById('loginEmail').focus(); }, 500);
  }
});

// ===== NAVEGAÇÃO MOBILE =====
function setupMobileNavigation() {
  const mobileMenuBtn = document.getElementById('mobileMenuBtn');
  const sidebar = document.getElementById('sidebar');
  const mobileOverlay = document.getElementById('mobileOverlay');
  mobileMenuBtn.addEventListener('click', function() {
    sidebar.classList.toggle('mobile-visible');
    mobileOverlay.classList.toggle('visible');
    document.body.style.overflow = sidebar.classList.contains('mobile-visible') ? 'hidden' : 'auto';
  });
  mobileOverlay.addEventListener('click', function() {
    sidebar.classList.remove('mobile-visible');
    mobileOverlay.classList.remove('visible');
    document.body.style.overflow = 'auto';
  });
  document.querySelectorAll('.nav-link').forEach(link => {
    link.addEventListener('click', function() {
      if (window.innerWidth < 768) {
        sidebar.classList.remove('mobile-visible');
        mobileOverlay.classList.remove('visible');
        document.body.style.overflow = 'auto';
      }
    });
  });
}

function setupNavigation() {
  const navLinks = document.querySelectorAll('.nav-link[data-page]');
  navLinks.forEach(link => {
    link.addEventListener('click', function(e) {
      e.preventDefault();
      const pageId = this.getAttribute('data-page');
      navLinks.forEach(l => l.classList.remove('active'));
      this.classList.add('active');
      document.querySelectorAll('.page-content').forEach(page => { page.style.display = 'none'; page.classList.remove('active'); });
      const targetPage = document.getElementById(`page-${pageId}`);
      if (targetPage) { targetPage.style.display = 'block'; targetPage.classList.add('active'); }
      switch(pageId) {
        case 'meus-feedbacks': carregarMeusFeedbacks(); break;
        case 'relatorios': gerarRelatorios(); break;
      }
    });
  });
  document.getElementById('btnLogout').addEventListener('click', function(e) { e.preventDefault(); logout(); });
}

function logout() {
  Swal.fire({ title: 'Sair do sistema?', text: 'Você será redirecionado para a tela de login.', icon: 'question', showCancelButton: true, confirmButtonColor: '#e53935', cancelButtonColor: '#6c757d', confirmButtonText: 'Sim, sair', cancelButtonText: 'Cancelar' })
  .then((result) => {
    if (result.isConfirmed) {
      sessionStorage.removeItem('feedback_usuario');
      usuarioLogado = null;
      document.getElementById('loginScreen').style.display = 'block';
      document.getElementById('appScreen').style.display = 'none';
      document.getElementById('loginEmail').value = '';
      const error = document.getElementById('loginError');
      const success = document.getElementById('loginSuccess');
      if (error) error.style.display = 'none';
      if (success) success.style.display = 'none';
      setTimeout(() => { document.getElementById('loginEmail').focus(); }, 300);
    }
  });
}

// ===== NOTA =====
function updateNotaDisplay(valor) {
  const notaValue = document.getElementById('notaValue');
  const notaIndicator = document.getElementById('notaIndicator');
  const notaTexto = document.getElementById('notaTexto');
  notaValue.textContent = valor + '/10';
  let cor, texto;
  if (valor <= 3) { cor = 'linear-gradient(135deg, #e53935, #d32f2f)'; texto = 'Baixo - Precisa de Melhoria'; }
  else if (valor <= 5) { cor = 'linear-gradient(135deg, #ff6f00, #f57c00)'; texto = 'Regular - Abaixo do Esperado'; }
  else if (valor <= 7) { cor = 'linear-gradient(135deg, #ff8a00, #ff9800)'; texto = 'Bom - Atende Expectativas'; }
  else if (valor <= 9) { cor = 'linear-gradient(135deg, #ff9100, #ffab00)'; texto = 'Ótimo - Acima da Média'; }
  else { cor = 'linear-gradient(135deg, #ffab00, #ffc400)'; texto = 'Excelente - Fora da Curva'; }
  notaValue.style.background = cor;
  if (notaIndicator) notaIndicator.style.background = valor <= 3 ? 'var(--shoppe-red)' : valor <= 7 ? 'var(--shoppe-orange)' : 'var(--shoppe-yellow)';
  if (notaTexto) notaTexto.textContent = texto;
}

// ===== ASSINATURA =====
function initializeSignature() {
  canvas = document.getElementById('signatureCanvas');
  ctx = canvas.getContext('2d');
  canvas.width = CANVAS_WIDTH;
  canvas.height = CANVAS_HEIGHT;
  ctx.lineWidth = LINE_WIDTH;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = '#e53935';
  clearCanvas();
  canvas.addEventListener('mousedown', startDrawing);
  canvas.addEventListener('mousemove', draw);
  canvas.addEventListener('mouseup', stopDrawing);
  canvas.addEventListener('mouseout', stopDrawing);
  canvas.addEventListener('touchstart', handleTouchStart, { passive: false });
  canvas.addEventListener('touchmove', handleTouchMove, { passive: false });
  canvas.addEventListener('touchend', stopDrawing);
}

function clearCanvas() {
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = '#ffcdd2';
  ctx.font = 'italic 14px Arial';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('Assine aqui', canvas.width / 2, canvas.height / 2);
}

function getMousePos(e) {
  const rect = canvas.getBoundingClientRect();
  return { x: (e.clientX - rect.left) * (canvas.width / rect.width), y: (e.clientY - rect.top) * (canvas.height / rect.height) };
}
function getTouchPos(e) {
  const rect = canvas.getBoundingClientRect();
  return { x: (e.touches[0].clientX - rect.left) * (canvas.width / rect.width), y: (e.touches[0].clientY - rect.top) * (canvas.height / rect.height) };
}
function startDrawing(e) { e.preventDefault(); isDrawing = true; const pos = e.type.includes('mouse') ? getMousePos(e) : getTouchPos(e); [lastX, lastY] = [pos.x, pos.y]; ctx.beginPath(); ctx.moveTo(lastX, lastY); }
function draw(e) { if (!isDrawing) return; e.preventDefault(); const pos = e.type.includes('mouse') ? getMousePos(e) : getTouchPos(e); ctx.lineTo(pos.x, pos.y); ctx.stroke(); [lastX, lastY] = [pos.x, pos.y]; }
function handleTouchStart(e) { if (e.cancelable) e.preventDefault(); startDrawing(e); }
function handleTouchMove(e) { if (e.cancelable) e.preventDefault(); draw(e); }
function stopDrawing() { isDrawing = false; }
function clearSignature() { clearCanvas(); }

function isSignatureEmpty() {
  const blankCanvas = document.createElement('canvas');
  blankCanvas.width = canvas.width; blankCanvas.height = canvas.height;
  const blankCtx = blankCanvas.getContext('2d');
  blankCtx.fillStyle = '#ffffff'; blankCtx.fillRect(0, 0, blankCanvas.width, blankCanvas.height);
  blankCtx.fillStyle = '#ffcdd2'; blankCtx.font = 'italic 14px Arial'; blankCtx.textAlign = 'center'; blankCtx.textBaseline = 'middle';
  blankCtx.fillText('Assine aqui', blankCanvas.width / 2, blankCanvas.height / 2);
  return canvas.toDataURL('image/jpeg', 0.3) === blankCanvas.toDataURL('image/jpeg', 0.3);
}
function getSignatureDataURL() { return canvas.toDataURL('image/jpeg', 0.3); }

// ===== MODAL =====
function preencherModalConfirmacao() {
  const agora = new Date();
  const dataFormatada = agora.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric' }) + ' às ' + agora.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  document.getElementById('confirmDataHora').textContent = dataFormatada;
  document.getElementById('confirmCAD').textContent = document.getElementById('cad').value;
  document.getElementById('confirmGestor').textContent = document.getElementById('gestor').value || "Não informado";
  document.getElementById('confirmColaborador').textContent = document.getElementById('colaborador').value || "Não selecionado";
  document.getElementById('confirmTipo').textContent = document.getElementById('tipo').value || "Não selecionado";
  document.getElementById('confirmEndereco').textContent = document.getElementById('endereco').value || "Não informado";
  document.getElementById('confirmEnderecoTratado').textContent = document.getElementById('enderecoTratado').value || "Não selecionado";
  document.getElementById('confirmNota').textContent = document.getElementById('nota').value + '/10';
  document.getElementById('confirmCausaRaiz').textContent = document.getElementById('causaRaiz').value || "Não informada";
  document.getElementById('confirmAcoesAcordo').textContent = document.getElementById('acoesAcordo').value || "Não informadas";
  document.getElementById('confirmPlanoAcompanhamento').textContent = document.getElementById('planoAcompanhamento').value || "Não informado";
  const signatureImg = document.getElementById('confirmAssinatura');
  const noSignatureText = document.getElementById('noSignatureText');
  if (!isSignatureEmpty()) {
    signatureImg.src = getSignatureDataURL(); signatureImg.style.display = 'block'; noSignatureText.style.display = 'none';
  } else {
    signatureImg.style.display = 'none'; noSignatureText.style.display = 'block';
    noSignatureText.textContent = "Assinatura pendente"; noSignatureText.style.color = "#e53935"; noSignatureText.style.fontWeight = "600";
  }
}

function mostrarModal() { document.getElementById('confirmationModal').style.display = 'flex'; document.body.style.overflow = 'hidden'; }
function esconderModal() { document.getElementById('confirmationModal').style.display = 'none'; document.body.style.overflow = 'auto'; }

// ===== CARREGAR COLABORADORES VIA POST (FIX: evita perda de params no redirect GET) =====
function carregarColaboradores() {
  const select = document.getElementById('colaborador');
  select.innerHTML = '<option value="">Carregando lista de colaboradores...</option>';
  select.disabled = true;

  fetch(SCRIPT_URL, {
    method: 'POST',
    body: JSON.stringify({ action: 'getColaboradores' })
  })
  .then(response => response.json())
  .then(resposta => {
    // Extrai o array da resposta { result: "success", colaboradores: [...] }
    if (!resposta || resposta.result !== 'success' || !Array.isArray(resposta.colaboradores)) {
      console.error("Resposta inesperada:", resposta);
      select.innerHTML = '<option value="">Erro ao carregar. Tente atualizar a página.</option>';
      return;
    }

    const lista = resposta.colaboradores;

    select.innerHTML = '<option value="">Selecione o colaborador...</option>';

    if (lista.length === 0) {
      select.innerHTML = '<option value="">Nenhum colaborador encontrado na planilha.</option>';
      return;
    }

    lista.forEach(item => {
      const opt = document.createElement('option');
      const texto = item.matricula + " - " + item.nome;
      opt.value = texto;
      opt.text = texto;
      select.appendChild(opt);
    });

    select.disabled = false;
    select.style.background = "white";
    select.style.borderColor = "#e0e0e0";
  })
  .catch(err => {
    console.error("Erro ao carregar lista:", err);
    select.innerHTML = '<option value="">Erro ao carregar. Verifique a conexão.</option>';
  });
}

// ===== ENVIO =====
document.getElementById('feedbackForm').addEventListener('submit', function(e) {
  e.preventDefault();
  if (enviando) return;
  if (!usuarioLogado) { mostrarErroSessao(); return; }
  if (isSignatureEmpty()) { mostrarErroAssinatura(); return; }
  preencherModalConfirmacao();
  mostrarModal();
});

document.getElementById('btnCancelar').addEventListener('click', function() {
  esconderModal();
  setTimeout(() => { document.getElementById('cad').focus(); }, 300);
});

document.getElementById('btnConfirmar').addEventListener('click', async function() {
  if (isSignatureEmpty()) {
    Swal.fire({ icon: 'warning', title: 'Assinatura Pendente', text: 'Por favor, solicite ao colaborador que assine antes de enviar.', confirmButtonColor: '#ff6f00' });
    esconderModal(); return;
  }
  esconderModal();
  await enviarFeedback();
});

async function enviarFeedback() {
  if (enviando || !usuarioLogado || isSignatureEmpty()) return;
  enviando = true;
  iniciarEnvio();
  try {
    const formData = {
      cad: document.getElementById('cad').value,
      gestor: document.getElementById('gestor').value,
      colaborador: document.getElementById('colaborador').value,
      tipo: document.getElementById('tipo').value,
      endereco: document.getElementById('endereco').value,
      enderecoTratado: document.getElementById('enderecoTratado').value,
      nota: document.getElementById('nota').value,
      causaRaiz: document.getElementById('causaRaiz').value,
      acoesAcordo: document.getElementById('acoesAcordo').value,
      planoAcompanhamento: document.getElementById('planoAcompanhamento').value,
      assinatura: getSignatureDataURL(),
      usuario: usuarioLogado.email
    };
    const response = await fetch(SCRIPT_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(formData) });
    if (!response.ok) throw new Error(`Erro ${response.status}: ${response.statusText}`);
    const data = await response.json();
    if (data.result === "success") { sucessoEnvio(); } else { throw new Error(data.error || "Erro desconhecido"); }
  } catch (error) {
    erroEnvio(error);
  } finally {
    enviando = false;
  }
}

function iniciarEnvio() {
  const btn = document.getElementById('btnEnviar');
  btn.disabled = true;
  btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Enviando...';
}

function finalizarEnvio() {
  const btn = document.getElementById('btnEnviar');
  btn.disabled = false;
  btn.innerHTML = '<i class="fas fa-paper-plane"></i> Registrar';
}

function sucessoEnvio() {
  const btn = document.getElementById('btnEnviar');
  btn.innerHTML = '<i class="fas fa-check"></i> Enviado com Sucesso!';
  btn.style.background = 'linear-gradient(135deg, #4caf50, #66bb6a)';
  Swal.fire({ icon: 'success', title: 'Feedback Registrado!', text: 'O feedback foi salvo no sistema com sucesso.', confirmButtonColor: '#4caf50', confirmButtonText: 'OK' });
  setTimeout(() => { limparFormulario(); btn.innerHTML = '<i class="fas fa-paper-plane"></i> Registrar'; btn.style.background = ''; finalizarEnvio(); }, 2000);
}

function erroEnvio(error) {
  console.error('Erro ao enviar:', error);
  Swal.fire({ icon: 'error', title: 'Erro ao Enviar', html: `<p>${error.message || 'Ocorreu um erro ao enviar o feedback.'}</p>`, confirmButtonColor: '#e53935', confirmButtonText: 'Entendi' });
  finalizarEnvio();
}

function limparFormulario() {
  document.getElementById('feedbackForm').reset();
  clearSignature();
  updateNotaDisplay(5);
  document.getElementById('colaborador').disabled = false;
  document.getElementById('causaRaiz').value = '';
  document.getElementById('acoesAcordo').value = '';
  document.getElementById('planoAcompanhamento').value = '';
}

function mostrarErroSessao() {
  Swal.fire({ icon: 'error', title: 'Sessão Expirada', text: 'Faça login novamente.', confirmButtonColor: '#e53935' });
  sessionStorage.removeItem('feedback_usuario');
  location.reload();
}

function mostrarErroAssinatura() {
  const sc = document.querySelector('.signature-container');
  sc.style.borderColor = '#e53935';
  sc.style.background = 'linear-gradient(135deg, #ffebee 0%, #ffcdd2 100%)';
  sc.style.animation = 'shake 0.5s';
  setTimeout(() => { sc.style.borderColor = ''; sc.style.background = ''; sc.style.animation = ''; }, 2000);
  Swal.fire({ icon: 'warning', title: 'Assinatura Requerida', text: 'Por favor, solicite ao colaborador que assine antes de enviar.', confirmButtonColor: '#ff6f00' });
}

// ===== ALTERNAR VISUALIZAÇÃO =====
function alternarVisualizacao() {
  const toggleBtn = document.getElementById('toggleViewBtn');
  if (window.innerWidth >= 768) {
    visualizacaoAtual = visualizacaoAtual === 'cards' ? 'tabela' : 'cards';
    if (visualizacaoAtual === 'cards') {
      document.querySelector('.feedbacks-table-container').style.display = 'none';
      document.getElementById('feedbacksCards').style.display = 'flex';
      toggleBtn.innerHTML = '<i class="fas fa-table"></i> Tabela';
    } else {
      document.querySelector('.feedbacks-table-container').style.display = 'block';
      document.getElementById('feedbacksCards').style.display = 'none';
      toggleBtn.innerHTML = '<i class="fas fa-th-list"></i> Cards';
    }
  }
}

// ===== MEUS FEEDBACKS =====
async function carregarMeusFeedbacks() {
  if (!usuarioLogado) { Swal.fire({ icon: 'error', title: 'Acesso Restrito', text: 'Você precisa estar logado.', confirmButtonColor: '#e53935' }); return; }
  const feedbacksCards = document.getElementById('feedbacksCards');
  const feedbacksTableBody = document.getElementById('feedbacksTableBody');
  const loadingHTML = `<div style="text-align:center;padding:30px;"><i class="fas fa-circle-notch fa-spin" style="font-size:24px;color:#e53935;"></i><p style="margin-top:10px;">Carregando...</p></div>`;
  feedbacksCards.innerHTML = loadingHTML;
  feedbacksTableBody.innerHTML = `<tr><td colspan="10" style="text-align:center;padding:30px;">${loadingHTML}</td></tr>`;
  try {
    const response = await fetch(SCRIPT_URL + "?getMeusFeedbacks=" + encodeURIComponent(usuarioLogado.email));
    if (!response.ok) throw new Error(`Erro ${response.status}`);
    const data = await response.json();
    if (data.result === "success" && data.feedbacks && data.feedbacks.length > 0) {
      meusFeedbacks = data.feedbacks;
      renderizarFeedbacksMobile();
      renderizarFeedbacksDesktop();
    } else { mostrarFeedbacksVazios(); }
  } catch (error) { console.error('Erro:', error); mostrarErroFeedbacks(error); }
}

function renderizarFeedbacksMobile() {
  const startIndex = (currentFeedbacksPage - 1) * feedbacksPerPage;
  const endIndex = Math.min(startIndex + feedbacksPerPage, meusFeedbacks.length);
  const pageFeedbacks = meusFeedbacks.slice(startIndex, endIndex);
  const totalPages = Math.ceil(meusFeedbacks.length / feedbacksPerPage);
  let html = '';
  pageFeedbacks.forEach((feedback, index) => {
    const globalIndex = startIndex + index;
    const dataFormatada = new Date(feedback.data).toLocaleDateString('pt-BR');
    const horaFormatada = new Date(feedback.data).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
    let colaboradorNome = feedback.colaborador;
    if (feedback.colaborador && feedback.colaborador.includes('-')) { const p = feedback.colaborador.split('-'); if (p.length > 1) colaboradorNome = p.slice(1).join('-').trim(); }
    html += `
      <div class="feedback-card">
        <div class="feedback-header">
          <div><div class="feedback-date">${dataFormatada}</div><div class="feedback-time">${horaFormatada}</div></div>
          <div class="feedback-number">#${globalIndex + 1}</div>
        </div>
        <div class="feedback-info-grid">
          <div class="info-item"><div class="info-label">CAD</div><div class="info-value">${feedback.cad || 'N/A'}</div></div>
          <div class="info-item"><div class="info-label">Colaborador</div><div class="info-value">${colaboradorNome}</div></div>
          <div class="info-item"><div class="info-label">Tipo</div><span class="feedback-badge" style="background:${getCorPorTipo(feedback.tipo)};">${feedback.tipo}</span></div>
          <div class="info-item"><div class="info-label">Nota</div><span class="nota-display-small" style="background:${getCorPorNotaCSS(feedback.nota)};">${feedback.nota}/10</span></div>
          <div class="info-item"><div class="info-label">Endereço WMS</div><div class="info-value">${feedback.endereco || 'N/A'}</div></div>
          <div class="info-item"><div class="info-label">Status</div><span class="status-badge" style="background:${getCorPorStatus(feedback.status)};">${feedback.status || 'N/A'}</span></div>
        </div>
        <div class="feedback-message"><div class="info-label" style="margin-bottom:4px;">🔍 Causa Raiz</div><div class="message-preview">${feedback.causaRaiz || 'Não informada'}</div></div>
        <div class="feedback-message" style="margin-top:8px;"><div class="info-label" style="margin-bottom:4px;">🤝 Ações e Acordo</div><div class="message-preview">${feedback.acoesAcordo || 'Não informadas'}</div></div>
        <div class="feedback-message" style="margin-top:8px;"><div class="info-label" style="margin-bottom:4px;">📋 Plano de Acompanhamento</div><div class="message-preview">${feedback.planoAcompanhamento || 'Não informado'}</div></div>
      </div>`;
  });
  document.getElementById('feedbacksCards').innerHTML = html;
  renderizarPaginacao(totalPages);
}

function renderizarFeedbacksDesktop() {
  const startIndex = (currentFeedbacksPage - 1) * feedbacksPerPage;
  const pageFeedbacks = meusFeedbacks.slice(startIndex, Math.min(startIndex + feedbacksPerPage, meusFeedbacks.length));
  let html = '';
  pageFeedbacks.forEach(feedback => {
    const dataFormatada = new Date(feedback.data).toLocaleDateString('pt-BR');
    const horaFormatada = new Date(feedback.data).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
    let colaboradorNome = feedback.colaborador;
    if (feedback.colaborador && feedback.colaborador.includes('-')) { const p = feedback.colaborador.split('-'); if (p.length > 1) colaboradorNome = p.slice(1).join('-').trim(); }
    html += `<tr>
      <td><div style="font-weight:500;">${dataFormatada}</div><div style="font-size:12px;color:var(--text-light);">${horaFormatada}</div></td>
      <td>${feedback.cad || 'N/A'}</td>
      <td>${colaboradorNome}</td>
      <td><span class="feedback-badge" style="background:${getCorPorTipo(feedback.tipo)};">${feedback.tipo}</span></td>
      <td><span class="nota-display-small" style="background:${getCorPorNotaCSS(feedback.nota)};">${feedback.nota}/10</span></td>
      <td>${feedback.endereco || 'N/A'}</td>
      <td><span class="status-badge" style="background:${getCorPorStatus(feedback.status)};">${feedback.status || 'N/A'}</span></td>
      <td style="font-size:12px;max-width:150px;">${feedback.causaRaiz || 'N/A'}</td>
      <td style="font-size:12px;max-width:150px;">${feedback.acoesAcordo || 'N/A'}</td>
      <td style="font-size:12px;max-width:150px;">${feedback.planoAcompanhamento || 'N/A'}</td>
    </tr>`;
  });
  document.getElementById('feedbacksTableBody').innerHTML = html;
}

function mostrarFeedbacksVazios() {
  const msg = `<div style="text-align:center;padding:40px 20px;color:var(--text-light);"><i class="fas fa-inbox" style="font-size:40px;margin-bottom:15px;color:#e0e0e0;"></i><h4>Nenhum feedback encontrado</h4><p>Você ainda não registrou nenhum feedback.</p></div>`;
  document.getElementById('feedbacksCards').innerHTML = msg;
  document.getElementById('feedbacksTableBody').innerHTML = `<tr><td colspan="10">${msg}</td></tr>`;
  document.getElementById('paginationControls').style.display = 'none';
}

function mostrarErroFeedbacks(error) {
  const msg = `<div style="text-align:center;padding:40px 20px;color:var(--shoppe-red);"><i class="fas fa-exclamation-triangle" style="font-size:40px;margin-bottom:15px;"></i><h4>Erro ao carregar feedbacks</h4><p>${error.message || 'Não foi possível carregar.'}</p><button class="btn-submit" onclick="carregarMeusFeedbacks()" style="max-width:200px;margin:10px auto 0;">Tentar Novamente</button></div>`;
  document.getElementById('feedbacksCards').innerHTML = msg;
  document.getElementById('feedbacksTableBody').innerHTML = `<tr><td colspan="10">${msg}</td></tr>`;
  document.getElementById('paginationControls').style.display = 'none';
}

function renderizarPaginacao(totalPages) {
  const paginationControls = document.getElementById('paginationControls');
  if (totalPages <= 1) { paginationControls.style.display = 'none'; return; }
  const maxVisible = window.innerWidth < 480 ? 3 : 5;
  let startPage = Math.max(1, currentFeedbacksPage - Math.floor(maxVisible / 2));
  let endPage = Math.min(totalPages, startPage + maxVisible - 1);
  if (endPage - startPage + 1 < maxVisible) startPage = Math.max(1, endPage - maxVisible + 1);
  let pageNumbers = '';
  if (startPage > 1) { pageNumbers += `<span class="page-number" onclick="mudarPagina(1)">1</span>`; if (startPage > 2) pageNumbers += `<span class="page-ellipsis">...</span>`; }
  for (let i = startPage; i <= endPage; i++) pageNumbers += `<span class="page-number ${i === currentFeedbacksPage ? 'active' : ''}" onclick="mudarPagina(${i})">${i}</span>`;
  if (endPage < totalPages) { if (endPage < totalPages - 1) pageNumbers += `<span class="page-ellipsis">...</span>`; pageNumbers += `<span class="page-number" onclick="mudarPagina(${totalPages})">${totalPages}</span>`; }
  paginationControls.innerHTML = `
    <div class="pagination-info">Mostrando ${(currentFeedbacksPage-1)*feedbacksPerPage+1} - ${Math.min(currentFeedbacksPage*feedbacksPerPage, meusFeedbacks.length)} de ${meusFeedbacks.length}</div>
    <div class="pagination-controls">
      <div class="items-per-page"><span>Itens por página:</span>
        <select onchange="mudarItensPorPagina(this.value)">
          <option value="5" ${feedbacksPerPage===5?'selected':''}>5</option>
          <option value="10" ${feedbacksPerPage===10?'selected':''}>10</option>
          <option value="15" ${feedbacksPerPage===15?'selected':''}>15</option>
          <option value="20" ${feedbacksPerPage===20?'selected':''}>20</option>
        </select>
      </div>
      <div class="pagination-buttons">
        <button class="pagination-button" onclick="mudarPagina(1)" ${currentFeedbacksPage===1?'disabled':''}><i class="fas fa-angle-double-left"></i></button>
        <button class="pagination-button" onclick="mudarPagina(${currentFeedbacksPage-1})" ${currentFeedbacksPage===1?'disabled':''}><i class="fas fa-angle-left"></i></button>
        <div class="page-numbers">${pageNumbers}</div>
        <button class="pagination-button" onclick="mudarPagina(${currentFeedbacksPage+1})" ${currentFeedbacksPage===totalPages?'disabled':''}><i class="fas fa-angle-right"></i></button>
        <button class="pagination-button" onclick="mudarPagina(${totalPages})" ${currentFeedbacksPage===totalPages?'disabled':''}><i class="fas fa-angle-double-right"></i></button>
      </div>
    </div>`;
  paginationControls.style.display = 'flex';
}

function mudarPagina(pagina) {
  if (pagina >= 1 && pagina <= Math.ceil(meusFeedbacks.length / feedbacksPerPage)) {
    currentFeedbacksPage = pagina;
    renderizarFeedbacksMobile();
    renderizarFeedbacksDesktop();
    document.querySelector('.feedbacks-container').scrollIntoView({ behavior: 'smooth' });
  }
}
function mudarItensPorPagina(valor) { feedbacksPerPage = parseInt(valor); currentFeedbacksPage = 1; renderizarFeedbacksMobile(); renderizarFeedbacksDesktop(); }

// ===== RELATÓRIOS =====
async function gerarRelatorios() {
  if (!usuarioLogado) return;
  const chartsGrid = document.getElementById('chartsGrid');
  chartsGrid.innerHTML = `<div style="text-align:center;padding:30px;grid-column:1/-1;"><i class="fas fa-circle-notch fa-spin" style="font-size:24px;color:#e53935;"></i><p>Gerando relatórios...</p></div>`;
  try {
    const response = await fetch(SCRIPT_URL + "?getMeusFeedbacks=" + encodeURIComponent(usuarioLogado.email));
    if (!response.ok) throw new Error(`Erro ${response.status}`);
    const data = await response.json();
    if (data.result === "success" && data.feedbacks && data.feedbacks.length > 0) {
      meusFeedbacks = data.feedbacks;
      atualizarEstatisticas();
      renderizarGraficos();
    } else {
      chartsGrid.innerHTML = `<div style="text-align:center;padding:40px;grid-column:1/-1;"><i class="fas fa-chart-bar" style="font-size:40px;color:#e0e0e0;"></i><h4>Sem dados suficientes</h4><p>Registre feedbacks para gerar gráficos.</p></div>`;
    }
  } catch (error) {
    chartsGrid.innerHTML = `<div style="text-align:center;padding:40px;color:var(--shoppe-red);grid-column:1/-1;"><h4>Erro ao carregar relatórios</h4><button class="btn-submit" onclick="gerarRelatorios()">Tentar Novamente</button></div>`;
  }
}

function atualizarEstatisticas() {
  if (!meusFeedbacks || meusFeedbacks.length === 0) return;
  document.getElementById('totalFeedbacks').textContent = meusFeedbacks.length;
  const avg = (meusFeedbacks.reduce((s, f) => s + parseFloat(f.nota || 0), 0) / meusFeedbacks.length).toFixed(1);
  document.getElementById('avgNota').textContent = avg;
  const tipoCounts = {};
  meusFeedbacks.forEach(f => { tipoCounts[f.tipo] = (tipoCounts[f.tipo] || 0) + 1; });
  let topTipo = '', maxCount = 0;
  Object.entries(tipoCounts).forEach(([t, c]) => { if (c > maxCount) { maxCount = c; topTipo = t; } });
  document.getElementById('topTipo').textContent = topTipo.substring(0, 12) + (topTipo.length > 12 ? '...' : '');
  const concluidos = meusFeedbacks.filter(f => f.status === 'Concluido' || f.status === 'Concluído').length;
  document.getElementById('completionRate').textContent = `${Math.round((concluidos / meusFeedbacks.length) * 100)}%`;
}

function renderizarGraficos() {
  const chartsGrid = document.getElementById('chartsGrid');
  chartsGrid.innerHTML = '';
  const tipoCounts = {}, notaCounts = {}, statusCounts = {}, notasPorMes = {};
  meusFeedbacks.forEach(f => {
    tipoCounts[f.tipo] = (tipoCounts[f.tipo] || 0) + 1;
    const nota = parseInt(f.nota); notaCounts[nota] = (notaCounts[nota] || 0) + 1;
    const status = f.status || 'Não informado'; statusCounts[status] = (statusCounts[status] || 0) + 1;
    const d = new Date(f.data); const mesAno = `${d.getMonth()+1}/${d.getFullYear()}`;
    if (!notasPorMes[mesAno]) notasPorMes[mesAno] = { total: 0, count: 0 };
    notasPorMes[mesAno].total += nota; notasPorMes[mesAno].count += 1;
  });
  const paletaExtra = ['#3366cc','#dc3912','#ff9900','#109618','#990099','#0099c6','#dd4477','#66aa00','#b82e2e','#316395'];
  const tiposLabels = Object.keys(tipoCounts);
  const tiposCores = tiposLabels.map((t, i) => { const c = getCorPorTipo(t); return c === '#757575' ? paletaExtra[i % paletaExtra.length] : c; });
  const notasLabels = Object.keys(notaCounts).sort((a, b) => a - b);
  const statusLabels = Object.keys(statusCounts);
  const mesesLabels = Object.keys(notasPorMes).sort((a, b) => { const [mA,aA] = a.split('/').map(Number), [mB,aB] = b.split('/').map(Number); return new Date(aA,mA-1) - new Date(aB,mB-1); });
  chartsGrid.innerHTML = `
    <div class="chart-container"><div class="chart-header"><h4><i class="fas fa-chart-pie"></i> Tipo de Feedback</h4></div><div class="chart-wrapper"><canvas id="chartTipos"></canvas></div></div>
    <div class="chart-container"><div class="chart-header"><h4><i class="fas fa-star"></i> Distribuição por Nota</h4></div><div class="chart-wrapper"><canvas id="chartNotas"></canvas></div></div>
    <div class="chart-container"><div class="chart-header"><h4><i class="fas fa-check-circle"></i> Endereço Tratado?</h4></div><div class="chart-wrapper"><canvas id="chartStatus"></canvas></div></div>
    <div class="chart-container" style="grid-column:1/-1;"><div class="chart-header"><h4><i class="fas fa-chart-line"></i> Evolução da Nota Média</h4></div><div class="chart-wrapper"><canvas id="chartEvolucao"></canvas></div></div>`;
  setTimeout(() => {
    new Chart(document.getElementById('chartTipos'), { type: 'pie', data: { labels: tiposLabels, datasets: [{ data: Object.values(tipoCounts), backgroundColor: tiposCores, borderWidth: 1, borderColor: '#fff' }] }, options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { position: window.innerWidth < 768 ? 'bottom' : 'right' } } } });
    new Chart(document.getElementById('chartNotas'), { type: 'bar', data: { labels: notasLabels.map(n => `${n}/10`), datasets: [{ label: 'Quantidade', data: notasLabels.map(n => notaCounts[n]), backgroundColor: notasLabels.map(n => getCorPorNotaCSS(parseInt(n))), borderWidth: 0 }] }, options: { responsive: true, maintainAspectRatio: false, scales: { y: { beginAtZero: true, ticks: { stepSize: 1 } } }, plugins: { legend: { display: false } } } });
    new Chart(document.getElementById('chartStatus'), { type: 'doughnut', data: { labels: statusLabels, datasets: [{ data: Object.values(statusCounts), backgroundColor: statusLabels.map(s => getCorPorStatus(s)), borderWidth: 1, borderColor: '#fff' }] }, options: { responsive: true, maintainAspectRatio: false, cutout: '50%', plugins: { legend: { position: window.innerWidth < 768 ? 'bottom' : 'right' } } } });
    new Chart(document.getElementById('chartEvolucao'), { type: 'line', data: { labels: mesesLabels, datasets: [{ label: 'Nota Média', data: mesesLabels.map(m => (notasPorMes[m].total / notasPorMes[m].count).toFixed(1)), borderColor: '#e53935', backgroundColor: 'rgba(229,57,53,0.1)', borderWidth: 2, tension: 0.3, fill: true, pointBackgroundColor: '#e53935', pointBorderColor: '#fff', pointBorderWidth: 2, pointRadius: 4 }] }, options: { responsive: true, maintainAspectRatio: false, scales: { y: { min: 0, max: 10, ticks: { stepSize: 1 } } }, plugins: { legend: { position: 'top' } } } });
  }, 100);
}

// ===== CORES =====
function getCorPorTipo(tipo) {
  const cores = { 'Qualidade Putaway': '#9c27b0', 'Sugestão de Melhoria': '#009688', "Limite de SKU's": '#2196f3', 'Sobra': '#ff9800', 'Falta': '#f44336', 'Embalagens': '#795548', 'OB Verdadeiro - PNE': '#4caf50', 'OB Verdadeiro - PE': '#4caf50', 'OB Falso': '#757575' };
  return cores[tipo] || '#757575';
}
function getCorPorNotaCSS(nota) {
  if (nota <= 3) return '#e53935'; if (nota <= 5) return '#ff6f00'; if (nota <= 7) return '#ff9800'; if (nota <= 9) return '#ffab00'; return '#ffc400';
}
function getCorPorStatus(status) {
  if (status === 'Concluido' || status === 'Concluído') return '#4caf50'; if (status === 'Pendente') return '#ff6f00'; if (status === 'NA') return '#757575'; return '#9e9e9e';
}

// ===== EXPORTAR PDF =====
async function exportarFeedbacksPDF() {
  if (!meusFeedbacks || meusFeedbacks.length === 0) {
    Swal.fire({ icon: 'info', title: 'Nada para Exportar', text: 'Carregue seus feedbacks primeiro.', confirmButtonColor: '#2196f3' }); return;
  }
  const { value: exportType } = await Swal.fire({ title: 'Exportar Feedbacks', icon: 'question', showCancelButton: true, confirmButtonText: 'Exportar', cancelButtonText: 'Cancelar', confirmButtonColor: '#2196f3', cancelButtonColor: '#6c757d', input: 'radio', inputOptions: { 'current': 'Página atual', 'all': 'Todos os feedbacks' }, inputValue: 'current', inputValidator: v => !v && 'Escolha uma opção!' });
  if (!exportType) return;
  const loadingSwal = Swal.fire({ title: 'Gerando PDF...', html: '<i class="fas fa-circle-notch fa-spin"></i> Preparando...', showConfirmButton: false, allowOutsideClick: false });
  try {
    if (typeof jspdf === 'undefined') throw new Error('Biblioteca jsPDF não carregada');
    const { jsPDF } = window.jspdf;
    const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
    const pageWidth = doc.internal.pageSize.width, pageHeight = doc.internal.pageSize.height, margin = 15, contentWidth = pageWidth - margin * 2;
    const safeText = v => { if (v == null || v === '') return 'N/A'; if (typeof v === 'object') { try { return JSON.stringify(v); } catch { return '[Objeto]'; } } return String(v).trim(); };
    const currentPage = currentFeedbacksPage || 1, perPage = feedbacksPerPage || 10;
    let feedbacksToExport, exportInfo, startIndex = 0, endIndex = 0;
    if (exportType === 'current') { startIndex = (currentPage-1)*perPage; endIndex = Math.min(startIndex+perPage, meusFeedbacks.length); feedbacksToExport = meusFeedbacks.slice(startIndex, endIndex); exportInfo = `Página ${currentPage} (${feedbacksToExport.length})`; }
    else { feedbacksToExport = meusFeedbacks; exportInfo = `Todos (${meusFeedbacks.length})`; }
    const addHeader = () => {
      doc.setFontSize(18); doc.setFont('helvetica','bold'); doc.setTextColor(229,57,53); doc.text('RELATÓRIO DE FEEDBACKS', pageWidth/2, margin, { align: 'center' });
      doc.setFontSize(9); doc.setFont('helvetica','normal'); doc.setTextColor(100,100,100);
      doc.text(`Data: ${new Date().toLocaleDateString('pt-BR')}`, margin, margin+8);
      doc.text(`Usuário: ${safeText(usuarioLogado?.nome)}`, margin, margin+13);
      doc.text(safeText(exportInfo), pageWidth-margin, margin+8, { align: 'right' });
      doc.setDrawColor(229,57,53); doc.setLineWidth(0.5); doc.line(margin, margin+18, pageWidth-margin, margin+18);
    };
    addHeader();
    let y = margin + 25;
    for (let i = 0; i < feedbacksToExport.length; i++) {
      const f = feedbacksToExport[i];
      if (y > pageHeight - 60) { doc.addPage(); addHeader(); y = margin + 25; }
      let dataStr = 'N/A';
      try { const d = new Date(f.data); if (!isNaN(d)) dataStr = d.toLocaleDateString('pt-BR') + ' ' + d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }); } catch(e) {}
      let colabNome = safeText(f.colaborador);
      if (f.colaborador && f.colaborador.includes('-')) { const p = f.colaborador.split('-'); if (p.length > 1) colabNome = p.slice(1).join('-').trim(); }
      doc.setFontSize(11); doc.setFont('helvetica','bold'); doc.setTextColor(33,33,33); doc.text(`Feedback #${exportType==='current'?startIndex+i+1:i+1}`, margin, y);
      doc.setFontSize(8); doc.setFont('helvetica','normal'); doc.setTextColor(100,100,100); doc.text(dataStr, pageWidth-margin, y, { align: 'right' }); y += 7;
      doc.setFontSize(9); doc.setTextColor(33,33,33);
      doc.setFont('helvetica','bold'); doc.text('Colaborador:', margin, y); doc.setFont('helvetica','normal');
      const cLines = doc.splitTextToSize(colabNome, contentWidth/2); doc.text(cLines, margin+22, y);
      doc.setFont('helvetica','bold'); doc.text('Tipo:', margin+contentWidth/2, y); doc.setFont('helvetica','normal'); doc.text(safeText(f.tipo), margin+contentWidth/2+12, y);
      y += Math.max(cLines.length*4, 6);
      doc.setFont('helvetica','bold'); doc.text('Endereço:', margin, y); doc.setFont('helvetica','normal'); doc.text(safeText(f.endereco), margin+18, y);
      doc.setFont('helvetica','bold'); doc.text('Status:', margin+contentWidth/2, y); doc.setFont('helvetica','normal'); doc.text(safeText(f.status), margin+contentWidth/2+15, y); y += 6;
      doc.setFont('helvetica','bold'); doc.text('Nota:', margin, y); doc.setFont('helvetica','bold'); doc.setTextColor(229,57,53); doc.text(`${Number(f.nota)||0}/10`, margin+15, y); doc.setTextColor(33,33,33); y += 7;
      [['1. Causa Raiz:', f.causaRaiz], ['2. Ações e Acordo:', f.acoesAcordo], ['3. Plano de Acompanhamento:', f.planoAcompanhamento]].forEach(([label, valor]) => {
        doc.setFontSize(8); doc.setFont('helvetica','bold'); doc.setTextColor(60,60,60); doc.text(label, margin, y); y += 4;
        doc.setFont('helvetica','normal'); doc.setTextColor(80,80,80);
        const lines = doc.splitTextToSize(safeText(valor), contentWidth-5);
        if (y + lines.length * 4 > pageHeight - 20) { doc.addPage(); addHeader(); y = margin + 25; }
        doc.text(lines, margin+5, y); y += lines.length * 4 + 4;
      });
      doc.setDrawColor(224,224,224); doc.setLineWidth(0.2); doc.line(margin, y, pageWidth-margin, y); y += 6;
    }
    const totalPages = doc.internal.getNumberOfPages();
    for (let i = 1; i <= totalPages; i++) { doc.setPage(i); doc.setFontSize(7); doc.setTextColor(150,150,150); doc.text(`Página ${i} de ${totalPages}`, pageWidth/2, pageHeight-10, { align: 'center' }); }
    loadingSwal.close();
    const now = new Date(); const ds = now.toISOString().split('T')[0]; const ts = now.getHours().toString().padStart(2,'0')+now.getMinutes().toString().padStart(2,'0');
    const safeUser = safeText(usuarioLogado?.nome||'usuario').replace(/\s+/g,'_').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^\w]/g,'');
    doc.save(exportType==='current'?`feedbacks_p${currentPage}_${safeUser}_${ds}_${ts}.pdf`:`feedbacks_todos_${safeUser}_${ds}_${ts}.pdf`);
    Swal.fire({ icon: 'success', title: 'PDF Gerado!', html: `<p><strong>Feedbacks exportados:</strong> ${feedbacksToExport.length}</p>`, confirmButtonColor: '#4caf50' });
  } catch (error) {
    console.error('Erro PDF:', error); loadingSwal.close();
    Swal.fire({ icon: 'error', title: 'Erro ao Gerar PDF', html: `<p>${error.message}</p>`, confirmButtonColor: '#e53935' });
  }
}

// ===== EVENTOS ADICIONAIS =====
document.addEventListener('keydown', e => { if (e.key === 'Escape' && document.getElementById('confirmationModal').style.display === 'flex') esconderModal(); });
document.getElementById('confirmationModal').addEventListener('click', function(e) { if (e.target === this) esconderModal(); });
document.getElementById('gestor').addEventListener('focus', function() { if (usuarioLogado && !this.value) this.placeholder = `Ex: ${usuarioLogado.nome}`; });
document.getElementById('gestor').addEventListener('blur', function() { this.placeholder = "Quem está aplicando o feedback?"; });
document.getElementById('loginEmail').addEventListener('keypress', function(e) { if (e.key === 'Enter') { e.preventDefault(); const email = this.value.trim(); if (email) processarLogin(email); } });
